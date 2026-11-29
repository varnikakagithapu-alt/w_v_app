import { driveVideoPreviewUrl, driveVideoSourceUrl } from './video-source.js';
import {
  AUDIT_CONCURRENCY,
  createAuditCsv,
  createAuditJson,
  getAuditProgress,
  loadAuditState,
  probeDrivePreview,
  runFullAudit,
  saveAuditState,
} from './library-audit.js';

export const STORAGE_KEY = 'signbridge.library-verification.v1';
export const PLAYBACK_STATUSES = [
  'not-tested',
  'verified-working',
  'not-playing',
  'access-restricted',
  'needs-retesting',
];
export const RELEVANCE_STATUSES = ['not-checked', 'correct-sign', 'incorrect-sign'];

const PREVIOUSLY_CONFIRMED = new Set(['HELLO', 'THANK-YOU', 'PLEASE', 'HELP']);
const STATUS_LABELS = {
  'not-tested': 'Not tested',
  'verified-working': 'Verified working',
  'not-playing': 'Not playing',
  'access-restricted': 'Access restricted',
  'needs-retesting': 'Needs retesting',
  'not-checked': 'Not checked',
  'correct-sign': 'Correct sign',
  'incorrect-sign': 'Incorrect sign',
};

export function createDefaultRecord(entry) {
  return {
    playbackStatus: PREVIOUSLY_CONFIRMED.has(entry.gloss) ? 'verified-working' : 'not-tested',
    relevanceStatus: 'not-checked',
    updatedAt: '',
  };
}

export function loadVerificationState(storage, entries) {
  const state = Object.fromEntries(
    entries.map(entry => [entry.driveVideoId, createDefaultRecord(entry)]),
  );
  const stored = storage.getItem(STORAGE_KEY);
  if (stored === null) return state;

  const parsed = JSON.parse(stored);
  if (!parsed || parsed.version !== 1 || !parsed.records || typeof parsed.records !== 'object') {
    throw new Error('Saved verification data has an unsupported format.');
  }

  for (const entry of entries) {
    const record = parsed.records[entry.driveVideoId];
    if (!record || typeof record !== 'object') continue;
    if (PLAYBACK_STATUSES.includes(record.playbackStatus)) {
      state[entry.driveVideoId].playbackStatus = record.playbackStatus;
    }
    if (RELEVANCE_STATUSES.includes(record.relevanceStatus)) {
      state[entry.driveVideoId].relevanceStatus = record.relevanceStatus;
    }
    if (typeof record.updatedAt === 'string') {
      state[entry.driveVideoId].updatedAt = record.updatedAt;
    }
  }
  return state;
}

export function saveVerificationState(storage, state) {
  storage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, records: state }));
}

export function getProgress(entries, state) {
  const counts = {
    total: entries.length,
    verifiedWorking: 0,
    notPlaying: 0,
    accessRestricted: 0,
    incorrectSign: 0,
    notYetTested: 0,
    needsRetesting: 0,
    correctSign: 0,
    relevanceNotChecked: 0,
  };

  for (const entry of entries) {
    const record = state[entry.driveVideoId] ?? createDefaultRecord(entry);
    if (record.playbackStatus === 'verified-working') counts.verifiedWorking += 1;
    if (record.playbackStatus === 'not-playing') counts.notPlaying += 1;
    if (record.playbackStatus === 'access-restricted') counts.accessRestricted += 1;
    if (record.playbackStatus === 'not-tested') counts.notYetTested += 1;
    if (record.playbackStatus === 'needs-retesting') counts.needsRetesting += 1;
    if (record.relevanceStatus === 'incorrect-sign') counts.incorrectSign += 1;
    if (record.relevanceStatus === 'correct-sign') counts.correctSign += 1;
    if (record.relevanceStatus === 'not-checked') counts.relevanceNotChecked += 1;
  }
  return counts;
}

function csvCell(value) {
  const text = String(value ?? '');
  const safeText = /^[=+\-@]/.test(text) ? `'${text}` : text;
  return `"${safeText.replaceAll('"', '""')}"`;
}

export function createVerificationCsv(entries, state) {
  const headers = [
    'sign_name',
    'video_source',
    'drive_video_id',
    'playback_status',
    'sign_relevance_status',
    'last_updated',
    'preview_url',
    'external_video_url',
  ];
  const rows = entries.map(entry => {
    const record = state[entry.driveVideoId] ?? createDefaultRecord(entry);
    return [
      entry.gloss,
      entry.driveSource,
      entry.driveVideoId,
      STATUS_LABELS[record.playbackStatus] ?? STATUS_LABELS['not-tested'],
      STATUS_LABELS[record.relevanceStatus] ?? STATUS_LABELS['not-checked'],
      record.updatedAt,
      driveVideoPreviewUrl(entry.driveVideoId),
      driveVideoSourceUrl(entry.driveVideoId),
    ];
  });
  return [headers, ...rows].map(row => row.map(csvCell).join(',')).join('\r\n');
}

function setPressed(buttons, selectedValue, valueAttribute) {
  for (const button of buttons) {
    button.setAttribute('aria-pressed', String(button.dataset[valueAttribute] === selectedValue));
  }
}

function initDashboard() {
  const entries = window.SIGN_LIBRARY.filter(entry => entry.driveVideoId);
  const signList = document.getElementById('signList');
  const progressStats = document.getElementById('progressStats');
  const selector = document.getElementById('signSelector');
  const position = document.getElementById('position');
  const storageNotice = document.getElementById('storageNotice');
  const auditStatus = document.getElementById('auditStatus');
  const auditProgress = document.getElementById('auditProgress');
  const auditStats = document.getElementById('auditStats');
  const startAuditButton = document.getElementById('startAudit');
  const playbackLabels = [
    ['total', 'Total signs'],
    ['verifiedWorking', 'Playback verified working'],
    ['notPlaying', 'Not playing'],
    ['accessRestricted', 'Access restricted'],
    ['incorrectSign', 'Incorrect sign'],
    ['notYetTested', 'Not yet tested'],
    ['needsRetesting', 'Needs retesting'],
    ['correctSign', 'Sign relevance confirmed'],
    ['relevanceNotChecked', 'Sign relevance not checked'],
  ];
  let state;
  let auditState;
  let currentIndex = 0;

  try {
    state = loadVerificationState(localStorage, entries);
  } catch (error) {
    state = Object.fromEntries(entries.map(entry => [entry.driveVideoId, createDefaultRecord(entry)]));
    storageNotice.textContent = `Saved progress could not be loaded: ${error.message}`;
  }

  try {
    auditState = loadAuditState(localStorage, entries);
  } catch (error) {
    auditState = loadAuditState({ getItem: () => null }, entries);
    storageNotice.textContent = `Saved audit data could not be loaded: ${error.message}`;
  }

  const cards = [];

  function updateProgress() {
    const progress = getProgress(entries, state);
    progressStats.replaceChildren(...playbackLabels.map(([key, label]) => {
      const wrapper = document.createElement('div');
      const term = document.createElement('dt');
      const value = document.createElement('dd');
      wrapper.className = 'stat';
      term.textContent = label;
      value.textContent = String(progress[key]);
      wrapper.append(term, value);
      return wrapper;
    }));
  }

  function updateAuditProgress() {
    const progress = getAuditProgress(entries, auditState);
    auditProgress.max = progress.total;
    auditProgress.value = progress.audited;
    const labels = [
      ['total', 'Total signs'],
      ['audited', 'Preview checks completed'],
      ['accessible', 'Accessible confirmed'],
      ['accessRestricted', 'Access restricted'],
      ['notFound', 'Not found'],
      ['requestFailed', 'Request failed'],
      ['timedOut', 'Timed out'],
      ['unknown', 'Unknown'],
      ['playbackConfirmed', 'Playback confirmed in current audit'],
      ['previouslyReportedConfirmed', 'Previously reported playback confirmations'],
      ['playbackFailed', 'Playback failed'],
      ['playbackUnverified', 'Attempted, playback unconfirmed'],
      ['playerInaccessible', 'Player inaccessible'],
      ['playbackNotTested', 'Playback not tested'],
      ['possibleMismatch', 'Possible mismatch'],
      ['expertValidation', 'Needs ISL expert validation'],
      ['sourceReview', 'Source/provenance review'],
    ];
    auditStats.replaceChildren(...labels.map(([key, label]) => {
      const wrapper = document.createElement('div');
      const term = document.createElement('dt');
      const value = document.createElement('dd');
      wrapper.className = 'stat';
      term.textContent = label;
      value.textContent = String(progress[key]);
      wrapper.append(term, value);
      return wrapper;
    }));
    if (auditState.runStatus === 'complete') {
      auditStatus.textContent = `Preview audit complete: ${progress.audited} of ${progress.total} entries processed. Loading does not verify playback.`;
      startAuditButton.textContent = 'Run Audit Again';
    } else if (auditState.runStatus === 'in-progress') {
      auditStatus.textContent = `Audit interrupted or incomplete: ${progress.audited} of ${progress.total} entries finished. Start Full Audit resumes unfinished entries.`;
      startAuditButton.textContent = 'Resume Full Audit';
    } else {
      auditStatus.textContent = 'Audit has not run yet.';
      startAuditButton.textContent = 'Start Full Audit';
    }
  }

  function downloadReport(filename, content, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function updateCard(entry, card) {
    const record = state[entry.driveVideoId];
    const status = card.querySelector('.sign-status');
    status.textContent = `Playback: ${STATUS_LABELS[record.playbackStatus]} · Sign relevance: ${STATUS_LABELS[record.relevanceStatus]}${record.updatedAt ? ` · Updated ${record.updatedAt}` : ''}`;
    setPressed(card.querySelectorAll('[data-playback-status]'), record.playbackStatus, 'playbackStatus');
    setPressed(card.querySelectorAll('[data-relevance-status]'), record.relevanceStatus, 'relevanceStatus');
  }

  function recordChange(entry, card, key, value) {
    const record = state[entry.driveVideoId];
    record[key] = value;
    record.updatedAt = new Date().toISOString();
    updateCard(entry, card);
    updateProgress();
    try {
      saveVerificationState(localStorage, state);
      storageNotice.textContent = 'Verification progress saved on this device.';
    } catch (error) {
      storageNotice.textContent = `Progress changed for this session but could not be saved: ${error.message}`;
    }
  }

  function focusSign(index) {
    currentIndex = (index + entries.length) % entries.length;
    const card = cards[currentIndex];
    for (const item of cards) item.classList.remove('is-current');
    card.classList.add('is-current');
    position.textContent = `${currentIndex + 1} of ${entries.length}: ${entries[currentIndex].gloss}`;
    selector.value = String(currentIndex);
    card.scrollIntoView({ behavior: 'smooth', block: 'start' });
    card.focus({ preventScroll: true });
  }

  for (const [index, entry] of entries.entries()) {
    const card = document.createElement('article');
    const title = document.createElement('h3');
    const source = document.createElement('p');
    const preview = document.createElement('div');
    const loadPreview = document.createElement('button');
    const frame = document.createElement('iframe');
    const links = document.createElement('p');
    const externalLink = document.createElement('a');
    const status = document.createElement('p');
    const controls = document.createElement('div');
    const playbackGroup = document.createElement('div');
    const playbackTitle = document.createElement('strong');
    const relevanceGroup = document.createElement('div');
    const relevanceTitle = document.createElement('strong');

    card.className = 'sign-card';
    card.tabIndex = -1;
    card.dataset.signIndex = String(index);
    title.textContent = entry.gloss;
    source.className = 'sign-meta';
    source.textContent = `Video source: ${entry.driveSource === 'islrtc' ? 'ISLRTC (project metadata)' : 'Community-shared (project metadata)'}`;

    preview.className = 'sign-preview';
    frame.title = `Google Drive ISL video preview for ${entry.gloss}`;
    frame.loading = 'lazy';
    frame.referrerPolicy = 'no-referrer';
    frame.allow = 'autoplay; picture-in-picture';
    frame.allowFullscreen = true;
    frame.hidden = true;
    loadPreview.type = 'button';
    loadPreview.className = 'load-preview';
    loadPreview.textContent = 'Load embedded preview';
    loadPreview.addEventListener('click', () => {
      if (!frame.src || frame.src === 'about:blank') frame.src = driveVideoPreviewUrl(entry.driveVideoId);
      frame.hidden = false;
      loadPreview.hidden = true;
    });
    preview.append(loadPreview);
    preview.append(frame);

    links.className = 'sign-links';
    externalLink.href = driveVideoSourceUrl(entry.driveVideoId);
    externalLink.target = '_blank';
    externalLink.rel = 'noopener noreferrer';
    externalLink.textContent = `Open ${entry.gloss} in Google Drive ↗`;
    links.append(externalLink);

    status.className = 'sign-status';
    controls.className = 'verification-controls';
    playbackGroup.className = 'control-group';
    playbackTitle.textContent = 'Playback result';
    playbackGroup.append(playbackTitle);
    for (const [value, label] of [
      ['verified-working', 'Verified Working'],
      ['not-playing', 'Not Playing'],
      ['access-restricted', 'Access Restricted'],
      ['needs-retesting', 'Needs Retesting'],
    ]) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = label;
      button.dataset.playbackStatus = value;
      button.addEventListener('click', () => recordChange(entry, card, 'playbackStatus', value));
      playbackGroup.append(button);
    }

    relevanceGroup.className = 'control-group';
    relevanceTitle.textContent = 'Sign relevance';
    relevanceGroup.append(relevanceTitle);
    for (const [value, label] of [
      ['correct-sign', 'Correct Sign'],
      ['incorrect-sign', 'Incorrect Sign'],
    ]) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = label;
      button.dataset.relevanceStatus = value;
      button.addEventListener('click', () => recordChange(entry, card, 'relevanceStatus', value));
      relevanceGroup.append(button);
    }
    controls.append(playbackGroup, relevanceGroup);
    card.append(title, source, preview, links, status, controls);
    signList.append(card);
    cards.push(card);

    const option = document.createElement('option');
    option.value = String(index);
    option.textContent = `${String(index + 1).padStart(3, '0')} — ${entry.gloss}`;
    selector.append(option);
    updateCard(entry, card);
  }

  updateProgress();
  updateAuditProgress();
  document.getElementById('previousSign').addEventListener('click', () => focusSign(currentIndex - 1));
  document.getElementById('nextSign').addEventListener('click', () => focusSign(currentIndex + 1));
  selector.addEventListener('change', () => focusSign(Number(selector.value)));
  document.getElementById('exportCsv').addEventListener('click', () => {
    downloadReport('signbridge-library-manual-verification.csv', createVerificationCsv(entries, state), 'text/csv;charset=utf-8');
  });
  document.getElementById('exportAuditCsv').addEventListener('click', () => {
    downloadReport('signbridge-library-audit.csv', createAuditCsv(entries, auditState, state), 'text/csv;charset=utf-8');
  });
  document.getElementById('exportJson').addEventListener('click', () => {
    downloadReport('signbridge-library-audit.json', createAuditJson(entries, auditState, state), 'application/json;charset=utf-8');
  });
  startAuditButton.addEventListener('click', async () => {
    startAuditButton.disabled = true;
    auditStatus.textContent = 'Running preview-only checks. Results will be saved after each sign.';
    try {
      const result = await runFullAudit(entries, auditState, {
        concurrency: AUDIT_CONCURRENCY,
        force: auditState.runStatus === 'complete',
        checkEntry: probeDrivePreview,
        persist: currentState => {
          saveAuditState(localStorage, currentState);
          updateAuditProgress();
        },
        onProgress: ({ entry, completedThisRun, total }) => {
          auditStatus.textContent = `Checked ${completedThisRun} this run; ${auditProgress.value} of ${total} total completed. Latest: ${entry.gloss}.`;
        },
      });
      auditStatus.textContent = result.runStatus === 'complete'
        ? `Preview-only audit completed for all ${result.total} entries. No automated playback or sign correctness was claimed.`
        : `Audit paused after ${result.completedThisRun} completed checks. Select Resume Full Audit to continue.`;
      updateAuditProgress();
    } catch (error) {
      auditStatus.textContent = `Audit stopped: ${error.message}`;
    } finally {
      startAuditButton.disabled = false;
    }
  });
  focusSign(0);
}

if (typeof document !== 'undefined') initDashboard();

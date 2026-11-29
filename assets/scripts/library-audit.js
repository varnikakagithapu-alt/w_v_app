import { driveVideoPreviewUrl, driveVideoSourceUrl } from './video-source.js';

export const AUDIT_STORAGE_KEY = 'signbridge.library-audit.v1';
export const AUDIT_TIMEOUT_MS = 12000;
export const AUDIT_CONCURRENCY = 3;
export const AUDIT_RETRIES = 1;

const PREVIOUSLY_CONFIRMED = new Set(['HELLO', 'THANK-YOU', 'PLEASE', 'HELP']);
const ACCESS_STATUSES = [
  'unknown',
  'accessible',
  'access-restricted',
  'not-found',
  'request-failed',
  'timed-out',
];
const PLAYBACK_STATUSES = [
  'not-tested',
  'playback-confirmed',
  'playback-failed',
  'playback-attempted-but-unconfirmed',
];
const CORRECTNESS_STATUSES = [
  'not-assessed',
  'verified-against-trusted-reference',
  'possible-mismatch',
  'needs-isl-expert-validation',
];
const PLAYBACK_ATTEMPT_STATUSES = [
  'not-attempted',
  'playback-confirmed',
  'playback-failed',
  'attempted-but-unconfirmed',
  'player-inaccessible',
];

export function createDefaultAuditRecord(entry) {
  const previouslyConfirmed = PREVIOUSLY_CONFIRMED.has(entry.gloss);
  return {
    accessibilityStatus: 'unknown',
    playbackStatus: 'not-tested',
    playbackAttemptStatus: 'not-attempted',
    playbackAttemptEvidence: '',
    playbackAttemptedAt: '',
    previouslyReportedPlaybackConfirmation: previouslyConfirmed,
    playbackEvidence: previouslyConfirmed
      ? 'Previously reported as manually confirmed by the project owner; the current automated audit did not confirm playback.'
      : '',
    correctnessStatus: 'needs-isl-expert-validation',
    correctnessEvidence: 'No trusted sign-level reference was available to this browser audit.',
    sourceQualityStatus: entry.driveSource ? 'source-information-available' : 'source-information-incomplete',
    provenanceStatus: 'requires-review',
    auditStatus: 'not-started',
    attempts: 0,
    startedAt: '',
    completedAt: '',
    evidence: [],
    diagnostic: '',
  };
}

export function loadAuditState(storage, entries) {
  const state = Object.fromEntries(
    entries.map(entry => [entry.driveVideoId, createDefaultAuditRecord(entry)]),
  );
  const saved = storage.getItem(AUDIT_STORAGE_KEY);
  if (saved === null) return { version: 1, runStatus: 'not-started', records: state };

  const parsed = JSON.parse(saved);
  if (!parsed || parsed.version !== 1 || !parsed.records || typeof parsed.records !== 'object') {
    throw new Error('Saved audit data has an unsupported format.');
  }
  for (const entry of entries) {
    const savedRecord = parsed.records[entry.driveVideoId];
    if (!savedRecord || typeof savedRecord !== 'object') continue;
    const target = state[entry.driveVideoId];
    if (ACCESS_STATUSES.includes(savedRecord.accessibilityStatus)) {
      target.accessibilityStatus = savedRecord.accessibilityStatus;
    }
    if (PLAYBACK_STATUSES.includes(savedRecord.playbackStatus)) {
      target.playbackStatus = savedRecord.playbackStatus === 'playback-confirmed'
        && target.previouslyReportedPlaybackConfirmation
        ? 'not-tested'
        : savedRecord.playbackStatus;
    }
    if (PLAYBACK_ATTEMPT_STATUSES.includes(savedRecord.playbackAttemptStatus)) {
      target.playbackAttemptStatus = savedRecord.playbackAttemptStatus;
    }
    if (typeof savedRecord.previouslyReportedPlaybackConfirmation === 'boolean') {
      target.previouslyReportedPlaybackConfirmation = savedRecord.previouslyReportedPlaybackConfirmation;
    }
    if (CORRECTNESS_STATUSES.includes(savedRecord.correctnessStatus)) {
      target.correctnessStatus = savedRecord.correctnessStatus;
    }
    if (['source-information-available', 'source-information-incomplete'].includes(savedRecord.sourceQualityStatus)) {
      target.sourceQualityStatus = savedRecord.sourceQualityStatus;
    }
    if (savedRecord.provenanceStatus === 'requires-review') target.provenanceStatus = savedRecord.provenanceStatus;
    if (['not-started', 'in-progress', 'complete'].includes(savedRecord.auditStatus)) {
      target.auditStatus = savedRecord.auditStatus;
    }
    if (Number.isInteger(savedRecord.attempts) && savedRecord.attempts >= 0) target.attempts = savedRecord.attempts;
    for (const key of [
      'startedAt', 'completedAt', 'diagnostic', 'playbackEvidence', 'playbackAttemptEvidence',
      'playbackAttemptedAt', 'correctnessEvidence',
    ]) {
      if (typeof savedRecord[key] === 'string') target[key] = savedRecord[key];
    }
    if (Array.isArray(savedRecord.evidence)) target.evidence = savedRecord.evidence.filter(item => item && typeof item === 'object');
  }
  return {
    version: 1,
    runStatus: ['not-started', 'in-progress', 'complete'].includes(parsed.runStatus) ? parsed.runStatus : 'not-started',
    records: state,
  };
}

export function classifyPlaybackObservation(observation) {
  const advanced = Number.isFinite(observation.currentTimeBefore)
    && Number.isFinite(observation.currentTimeAfter)
    && observation.currentTimeAfter - observation.currentTimeBefore >= 0.25;
  if (advanced && observation.readyStateAfter >= 2
    && observation.videoWidthAfter > 0 && observation.videoHeightAfter > 0) {
    return {
      playbackStatus: 'playback-confirmed',
      playbackAttemptStatus: 'playback-confirmed',
      details: 'Nested media time advanced during the attempt and the media element reported decoded video dimensions.',
    };
  }
  if (observation.playerAccessible === false) {
    return {
      playbackStatus: 'player-inaccessible',
      playbackAttemptStatus: 'player-inaccessible',
      details: 'Playwright could not access the embedded player or its play control.',
    };
  }
  if (observation.explicitPlaybackFailure === true) {
    return {
      playbackStatus: 'playback-failed',
      playbackAttemptStatus: 'playback-failed',
      details: 'The player exposed an explicit playback failure during the attempt.',
    };
  }
  if (observation.attempted === true) {
    return {
      playbackStatus: 'playback-attempted-but-unconfirmed',
      playbackAttemptStatus: 'attempted-but-unconfirmed',
      details: 'A playback action was attempted, but no advancing media time was observed.',
    };
  }
  return {
    playbackStatus: 'not-tested',
    playbackAttemptStatus: 'not-attempted',
    details: 'No playback action was possible for this entry.',
  };
}

export function recordPlaybackAttempt(auditState, entry, observation, {
  timestamp = new Date().toISOString(),
  method = 'Playwright interaction with Google Drive embedded player',
  screenshot = null,
} = {}) {
  const record = auditState.records[entry.driveVideoId];
  const classification = classifyPlaybackObservation(observation);
  record.playbackStatus = classification.playbackStatus;
  record.playbackAttemptStatus = classification.playbackAttemptStatus;
  record.playbackAttemptedAt = timestamp;
  record.playbackAttemptEvidence = classification.details;
  record.diagnostic = observation.diagnostic ?? classification.details;
  record.evidence.push({
    type: 'browser-playback-attempt',
    timestamp,
    method,
    classification: classification.playbackStatus,
    observation,
    screenshot,
  });
  return classification;
}

export function saveAuditState(storage, state) {
  storage.setItem(AUDIT_STORAGE_KEY, JSON.stringify(state));
}

export function classifyPreviewResult(result) {
  if (result.kind === 'load') {
    return {
      accessibilityStatus: 'unknown',
      playbackStatus: 'not-tested',
      retryable: false,
      diagnostic: 'The outer Drive preview iframe emitted load. The audit did not attempt playback because Drive player controls and media state are cross-origin and cannot be reliably inspected by this static-page check.',
      evidence: {
        type: 'iframe-load',
        details: 'Outer preview response only; playback was not attempted and no sign content was verified.',
      },
    };
  }
  if (result.kind === 'error') {
    return {
      accessibilityStatus: 'request-failed',
      playbackStatus: 'not-tested',
      retryable: true,
      diagnostic: 'The browser iframe emitted an error. It does not expose a reliable HTTP status or distinguish a missing file from access restrictions.',
      evidence: {
        type: 'iframe-error',
        details: 'Browser iframe error event; exact remote failure reason unavailable.',
      },
    };
  }
  return {
    accessibilityStatus: 'timed-out',
    playbackStatus: 'not-tested',
    retryable: true,
    diagnostic: `No iframe load/error event arrived within ${result.timeoutMs} ms.`,
    evidence: {
      type: 'iframe-timeout',
      details: `No outer preview event within ${result.timeoutMs} ms.`,
    },
  };
}

export async function probeDrivePreview(entry, {
  document: doc = document,
  timeoutMs = AUDIT_TIMEOUT_MS,
  signal,
} = {}) {
  if (signal?.aborted) throw new DOMException('Audit cancelled.', 'AbortError');
  const frame = doc.createElement('iframe');
  frame.title = `Automated access check for ${entry.gloss}`;
  frame.referrerPolicy = 'no-referrer';
  frame.setAttribute('aria-hidden', 'true');
  frame.tabIndex = -1;
  Object.assign(frame.style, {
    position: 'fixed',
    left: '-2000px',
    top: '0',
    width: '640px',
    height: '360px',
    border: '0',
  });
  try {
    return await new Promise((resolve, reject) => {
      const finish = result => {
        clearTimeout(timer);
        frame.removeEventListener('load', onLoad);
        frame.removeEventListener('error', onError);
        signal?.removeEventListener('abort', onAbort);
        resolve(result);
      };
      const onLoad = () => finish(classifyPreviewResult({ kind: 'load' }));
      const onError = () => finish(classifyPreviewResult({ kind: 'error' }));
      const onAbort = () => {
        clearTimeout(timer);
        frame.remove();
        reject(new DOMException('Audit cancelled.', 'AbortError'));
      };
      const timer = setTimeout(
        () => finish(classifyPreviewResult({ kind: 'timeout', timeoutMs })),
        timeoutMs,
      );
      frame.addEventListener('load', onLoad, { once: true });
      frame.addEventListener('error', onError, { once: true });
      signal?.addEventListener('abort', onAbort, { once: true });
      frame.src = driveVideoPreviewUrl(entry.driveVideoId);
      doc.body.append(frame);
    });
  } finally {
    frame.remove();
  }
}

export async function runFullAudit(entries, auditState, {
  checkEntry = probeDrivePreview,
  persist = () => {},
  onProgress = () => {},
  concurrency = AUDIT_CONCURRENCY,
  retries = AUDIT_RETRIES,
  force = false,
  signal,
  now = () => new Date().toISOString(),
} = {}) {
  if (!Number.isInteger(concurrency) || concurrency < 1) throw new RangeError('Concurrency must be a positive integer.');
  const pending = force
    ? entries
    : entries.filter(entry => auditState.records[entry.driveVideoId].auditStatus !== 'complete');
  auditState.runStatus = 'in-progress';
  persist(auditState);
  let nextIndex = 0;
  let completedThisRun = 0;

  async function processNext() {
    while (nextIndex < pending.length && !signal?.aborted) {
      const entry = pending[nextIndex++];
      const record = auditState.records[entry.driveVideoId];
      record.auditStatus = 'in-progress';
      record.startedAt = now();
      record.attempts = 0;
      persist(auditState);
      let outcome;

      for (let attempt = 0; attempt <= retries; attempt += 1) {
        record.attempts = attempt + 1;
        try {
          outcome = await checkEntry(entry, { signal, timeoutMs: AUDIT_TIMEOUT_MS });
        } catch (error) {
          outcome = {
            accessibilityStatus: error?.name === 'AbortError' ? 'unknown' : 'request-failed',
            playbackStatus: 'not-tested',
            retryable: error?.name !== 'AbortError',
            diagnostic: `Preview check failed: ${error?.message ?? String(error)}`,
            evidence: { type: 'check-exception', details: error?.message ?? String(error) },
          };
        }
        if (!outcome.retryable || attempt === retries || signal?.aborted) break;
      }

      if (!signal?.aborted && outcome) {
        record.accessibilityStatus = ACCESS_STATUSES.includes(outcome.accessibilityStatus)
          ? outcome.accessibilityStatus
          : 'unknown';
        record.playbackStatus = PLAYBACK_STATUSES.includes(outcome.playbackStatus)
          ? outcome.playbackStatus
          : 'not-tested';
        record.diagnostic = outcome.diagnostic ?? '';
        record.completedAt = now();
        record.auditStatus = 'complete';
        record.evidence.push({
          ...outcome.evidence,
          timestamp: record.completedAt,
          attempt: record.attempts,
        });
        completedThisRun += 1;
        persist(auditState);
        onProgress({ entry, completedThisRun, total: entries.length, record });
      }
    }
  }

  await Promise.all(Array.from({ length: Math.min(concurrency, pending.length) }, () => processNext()));
  auditState.runStatus = entries.every(entry => auditState.records[entry.driveVideoId].auditStatus === 'complete')
    ? 'complete'
    : 'in-progress';
  persist(auditState);
  return { completedThisRun, total: entries.length, runStatus: auditState.runStatus };
}

export function getAuditProgress(entries, auditState) {
  const progress = {
    total: entries.length,
    audited: 0,
    accessible: 0,
    accessRestricted: 0,
    notFound: 0,
    requestFailed: 0,
    timedOut: 0,
    unknown: 0,
    playbackConfirmed: 0,
    previouslyReportedConfirmed: 0,
    playbackFailed: 0,
    playbackUnverified: 0,
    playerInaccessible: 0,
    playbackNotTested: 0,
    possibleMismatch: 0,
    expertValidation: 0,
    sourceReview: 0,
  };
  const accessKeys = {
    accessible: 'accessible',
    'access-restricted': 'accessRestricted',
    'not-found': 'notFound',
    'request-failed': 'requestFailed',
    'timed-out': 'timedOut',
    unknown: 'unknown',
  };
  for (const entry of entries) {
    const record = auditState.records[entry.driveVideoId];
    if (record.auditStatus === 'complete') progress.audited += 1;
    progress[accessKeys[record.accessibilityStatus] ?? 'unknown'] += 1;
    if (record.playbackStatus === 'playback-confirmed') progress.playbackConfirmed += 1;
    if (record.previouslyReportedPlaybackConfirmation) progress.previouslyReportedConfirmed += 1;
    if (record.playbackStatus === 'playback-failed' || record.playbackAttemptStatus === 'playback-failed') {
      progress.playbackFailed += 1;
    }
    if (record.playbackAttemptStatus === 'attempted-but-unconfirmed') progress.playbackUnverified += 1;
    if (record.playbackAttemptStatus === 'player-inaccessible') progress.playerInaccessible += 1;
    if (record.playbackAttemptStatus === 'not-attempted') progress.playbackNotTested += 1;
    if (record.correctnessStatus === 'possible-mismatch') progress.possibleMismatch += 1;
    if (record.correctnessStatus === 'needs-isl-expert-validation') progress.expertValidation += 1;
    if (record.provenanceStatus === 'requires-review') progress.sourceReview += 1;
  }
  return progress;
}

function csvCell(value) {
  const text = String(value ?? '');
  const safeText = /^[=+\-@]/.test(text) ? `'${text}` : text;
  return `"${safeText.replaceAll('"', '""')}"`;
}

export function createAuditCsv(entries, auditState, manualState = {}) {
  const headers = [
    'sign_name', 'drive_video_id', 'source_label', 'source_quality', 'provenance',
    'accessibility', 'playback', 'playback_attempt', 'playback_attempted_at',
    'previously_reported_playback_confirmation', 'playback_evidence',
    'playback_attempt_evidence', 'sign_correctness',
    'correctness_evidence', 'manual_playback_assessment', 'manual_sign_relevance_assessment',
    'manual_assessment_updated_at', 'audit_status', 'attempts', 'started_at', 'completed_at',
    'diagnostic', 'evidence_json', 'preview_url', 'external_video_url',
  ];
  const rows = entries.map(entry => {
    const record = auditState.records[entry.driveVideoId];
    return [
      entry.gloss, entry.driveVideoId, entry.driveSource, record.sourceQualityStatus,
      record.provenanceStatus, record.accessibilityStatus, record.playbackStatus,
      record.playbackAttemptStatus, record.playbackAttemptedAt,
      record.previouslyReportedPlaybackConfirmation,
      record.playbackEvidence, record.playbackAttemptEvidence,
      record.correctnessStatus, record.correctnessEvidence,
      manualState[entry.driveVideoId]?.playbackStatus ?? 'not recorded',
      manualState[entry.driveVideoId]?.relevanceStatus ?? 'not recorded',
      manualState[entry.driveVideoId]?.updatedAt ?? '',
      record.auditStatus, record.attempts, record.startedAt, record.completedAt,
      record.diagnostic, JSON.stringify(record.evidence),
      driveVideoPreviewUrl(entry.driveVideoId), driveVideoSourceUrl(entry.driveVideoId),
    ];
  });
  return [headers, ...rows].map(row => row.map(csvCell).join(',')).join('\r\n');
}

export function createAuditJson(entries, auditState, manualState = {}) {
  return JSON.stringify({
    reportVersion: 1,
    generatedAt: new Date().toISOString(),
    runStatus: auditState.runStatus,
    summary: getAuditProgress(entries, auditState),
    results: entries.map(entry => ({
      sign: entry.gloss,
      driveVideoId: entry.driveVideoId,
      sourceLabel: entry.driveSource,
      previewUrl: driveVideoPreviewUrl(entry.driveVideoId),
      externalUrl: driveVideoSourceUrl(entry.driveVideoId),
      manualAssessment: manualState[entry.driveVideoId] ?? null,
      ...auditState.records[entry.driveVideoId],
    })),
    limitations: [
      'An iframe load event records only an outer preview response; it does not prove that the media is accessible or plays.',
      'Browser same-origin policy prevents inspection of Drive player internals and media state.',
      'The dashboard batch does not attempt playback or capture frames. Any separate browser attempt is inconclusive unless playback time advances.',
      'Sign correctness requires a trusted reference and ISL expert validation.',
    ],
  }, null, 2);
}

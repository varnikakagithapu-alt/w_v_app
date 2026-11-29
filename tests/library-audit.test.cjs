const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const helperSource = fs.readFileSync(path.join(root, 'assets/scripts/video-source.js'), 'utf8');
const helperUrl = `data:text/javascript;base64,${Buffer.from(helperSource).toString('base64')}`;
const auditSource = fs.readFileSync(path.join(root, 'assets/scripts/library-audit.js'), 'utf8')
  .replace("from './video-source.js';", `from '${helperUrl}';`);
const auditUrl = `data:text/javascript;base64,${Buffer.from(auditSource).toString('base64')}`;
const context = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(root, 'assets/scripts/sign-library.js'), 'utf8'), context);
const entries = context.window.SIGN_LIBRARY.filter(entry => entry.driveVideoId);

test('default audit state preserves the four reported playback confirmations and separates expert validation', async () => {
  const { createDefaultAuditRecord } = await import(auditUrl);
  const known = entries.filter(entry => ['HELLO', 'THANK-YOU', 'PLEASE', 'HELP'].includes(entry.gloss));
  const other = entries.find(entry => entry.gloss === 'WAIT');

  assert.equal(known.length, 4);
  for (const entry of known) {
    const record = createDefaultAuditRecord(entry);
    assert.equal(record.playbackStatus, 'not-tested');
    assert.equal(record.previouslyReportedPlaybackConfirmation, true);
    assert.match(record.playbackEvidence, /Previously reported/);
    assert.equal(record.correctnessStatus, 'needs-isl-expert-validation');
  }
  assert.equal(createDefaultAuditRecord(other).playbackStatus, 'not-tested');
});

test('iframe load remains unknown and never confirms media playback or ISL correctness', async () => {
  const { classifyPreviewResult, createDefaultAuditRecord } = await import(auditUrl);
  const result = classifyPreviewResult({ kind: 'load' });
  const record = createDefaultAuditRecord(entries[4]);

  assert.equal(result.accessibilityStatus, 'unknown');
  assert.equal(result.playbackStatus, 'not-tested');
  assert.match(result.diagnostic, /did not attempt playback/i);
  assert.equal(record.correctnessStatus, 'needs-isl-expert-validation');
});

test('iframe errors and timeouts do not guess whether Drive denied or removed a file', async () => {
  const { classifyPreviewResult } = await import(auditUrl);
  const failed = classifyPreviewResult({ kind: 'error' });
  const timedOut = classifyPreviewResult({ kind: 'timeout', timeoutMs: 12000 });

  assert.equal(failed.accessibilityStatus, 'request-failed');
  assert.equal(failed.retryable, true);
  assert.match(failed.diagnostic, /does not expose a reliable HTTP status/);
  assert.equal(timedOut.accessibilityStatus, 'timed-out');
  assert.equal(timedOut.retryable, true);
});

test('playback classification requires media-time advancement and preserves diagnostics', async () => {
  const { classifyPlaybackObservation, loadAuditState, recordPlaybackAttempt } = await import(auditUrl);
  const confirmation = classifyPlaybackObservation({
    attempted: true,
    currentTimeBefore: 0,
    currentTimeAfter: 0.6,
    readyStateAfter: 3,
    videoWidthAfter: 640,
    videoHeightAfter: 360,
  });
  const inconclusive = classifyPlaybackObservation({
    attempted: true,
    currentTimeBefore: 0,
    currentTimeAfter: 0,
    readyStateAfter: 1,
    videoWidthAfter: 640,
    videoHeightAfter: 360,
    mediaErrorCode: 4,
  });
  const auditState = loadAuditState({ getItem: () => null }, entries);
  recordPlaybackAttempt(auditState, entries[0], {
    attempted: true,
    currentTimeBefore: 0,
    currentTimeAfter: 0,
    readyStateAfter: 1,
    videoWidthAfter: 0,
    videoHeightAfter: 0,
  }, { timestamp: '2026-11-27T00:00:00.000Z' });

  assert.equal(confirmation.playbackStatus, 'playback-confirmed');
  assert.equal(inconclusive.playbackStatus, 'playback-attempted-but-unconfirmed');
  assert.equal(auditState.records[entries[0].driveVideoId].previouslyReportedPlaybackConfirmation, true);
  assert.equal(auditState.records[entries[0].driveVideoId].playbackStatus, 'playback-attempted-but-unconfirmed');
  assert.equal(auditState.records[entries[0].driveVideoId].evidence[0].timestamp, '2026-11-27T00:00:00.000Z');
});

test('full audit continues after individual errors, retries temporary errors, and saves each result', async () => {
  const {
    createDefaultAuditRecord,
    loadAuditState,
    runFullAudit,
  } = await import(auditUrl);
  const store = { value: null, getItem() { return this.value; }, setItem(_key, value) { this.value = value; } };
  const auditState = loadAuditState(store, entries);
  let persisted = 0;
  let active = 0;
  let maxActive = 0;
  const tries = new Map();
  const result = await runFullAudit(entries, auditState, {
    concurrency: 3,
    retries: 1,
    now: () => '2026-11-27T00:00:00.000Z',
    persist: state => { persisted += 1; store.setItem('audit', JSON.stringify(state)); },
    checkEntry: async entry => {
      active += 1;
      maxActive = Math.max(maxActive, active);
      await new Promise(resolve => setTimeout(resolve, 1));
      active -= 1;
      const attempts = (tries.get(entry.driveVideoId) ?? 0) + 1;
      tries.set(entry.driveVideoId, attempts);
      if (entry.gloss === 'WAIT' && attempts === 1) {
        return { accessibilityStatus: 'timed-out', playbackStatus: 'not-tested', retryable: true };
      }
      if (entry.gloss === 'YES') throw new Error('test-only isolated failure');
      return {
        accessibilityStatus: 'unknown',
        playbackStatus: 'playback-attempted-but-unconfirmed',
        diagnostic: 'outer load only',
        evidence: { type: 'iframe-load' },
      };
    },
  });

  assert.equal(result.completedThisRun, 135);
  assert.equal(result.runStatus, 'complete');
  assert.ok(maxActive <= 3);
  assert.ok(persisted > entries.length);
  assert.equal(tries.get(entries.find(entry => entry.gloss === 'WAIT').driveVideoId), 2);
  assert.equal(auditState.records[entries.find(entry => entry.gloss === 'YES').driveVideoId].accessibilityStatus, 'request-failed');
  assert.equal(auditState.records[entries[0].driveVideoId].previouslyReportedPlaybackConfirmation, true);
  assert.equal(auditState.records[entries[0].driveVideoId].playbackStatus, 'playback-attempted-but-unconfirmed');
});

test('interrupted audits resume unfinished entries and do not repeat completed entries', async () => {
  const { loadAuditState, runFullAudit, saveAuditState } = await import(auditUrl);
  const store = { value: null, getItem() { return this.value; }, setItem(_key, value) { this.value = value; } };
  const auditState = loadAuditState(store, entries);
  const completedEntries = entries.slice(0, 10);
  for (const entry of completedEntries) {
    auditState.records[entry.driveVideoId].auditStatus = 'complete';
  }
  auditState.records[entries[10].driveVideoId].auditStatus = 'in-progress';
  saveAuditState(store, auditState);
  const resumedState = loadAuditState(store, entries);
  let calls = 0;
  const result = await runFullAudit(entries, resumedState, {
    concurrency: 2,
    checkEntry: async () => {
      calls += 1;
      return { accessibilityStatus: 'unknown', playbackStatus: 'playback-attempted-but-unconfirmed' };
    },
  });

  assert.equal(calls, 125);
  assert.equal(result.completedThisRun, 125);
  assert.equal(result.runStatus, 'complete');
});

test('audit CSV and JSON reports include all entries, manual assessments, evidence, and limitations', async () => {
  const { createAuditCsv, createAuditJson, loadAuditState } = await import(auditUrl);
  const auditState = loadAuditState({ getItem: () => null }, entries);
  const manualState = {
    [entries[0].driveVideoId]: {
      playbackStatus: 'verified-working',
      relevanceStatus: 'correct-sign',
      updatedAt: '2026-11-27T00:00:00.000Z',
    },
  };
  const csv = createAuditCsv(entries, auditState, manualState);
  const json = JSON.parse(createAuditJson(entries, auditState, manualState));

  assert.equal(csv.split('\r\n').length, 136);
  assert.equal(json.results.length, 135);
  assert.ok(json.results.some(item => item.sign === 'HELLO'));
  assert.match(csv, /manual_playback_assessment/);
  assert.equal(json.results[0].manualAssessment.relevanceStatus, 'correct-sign');
  assert.ok(json.results.every(item => item.evidence && item.correctnessStatus === 'needs-isl-expert-validation'));
  assert.match(json.limitations.join(' '), /same-origin policy/);
});

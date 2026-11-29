const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const context = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(root, 'assets/scripts/sign-library.js'), 'utf8'), context);
const library = context.window.SIGN_LIBRARY;
const report = JSON.parse(fs.readFileSync(path.join(root, 'docs/sign-library-playback-qa-2026-11-29.json'), 'utf8'));
const playbackCsv = fs.readFileSync(path.join(root, 'docs/sign-library-playback-qa-2026-11-29.csv'), 'utf8');
const reviewCsv = fs.readFileSync(path.join(root, 'docs/isl-human-review-sheet-2026-11-29.csv'), 'utf8');

test('playback report preserves all source IDs and distinguishes inconclusive results from causes', () => {
  assert.equal(report.records.length, 135);
  assert.equal(new Set(report.records.map(record => record.driveVideoId)).size, 135);
  assert.deepEqual(
    [...report.records.map(record => record.driveVideoId)].sort(),
    [...library.map(entry => entry.driveVideoId)].sort(),
  );
  assert.equal(report.investigation.driveViewerHttp200, 135);
  assert.equal(report.investigation.playbackConfirmedByMediaTime, 73);
  assert.equal(report.investigation.playbackNotVerified, 62);
  assert.equal(report.investigation.playbackUnavailableConfirmed, 0);
  assert.deepEqual(report.investigation.unverifiedEvidenceBreakdown, {
    firstAttemptNoInspectableVideoElement: 9,
    firstAttemptReadyState0: 50,
    firstAttemptReadyState1: 1,
    firstAttemptReadyState4: 2,
    slowerRetryReadyState0: 62,
  });
  assert.equal(report.investigation.permissionCauseDetermined, false);
  assert.equal(report.investigation.embeddingRestrictionCauseDetermined, false);
  for (const record of report.records.filter(item => item.status === 'playback-not-verified')) {
    assert.match(record.causeAssessment, /^INCONCLUSIVE/);
    assert.equal(record.permissionAssessment, 'NOT_DETERMINED');
    assert.equal(record.embeddingRestrictionAssessment, 'NOT_DETERMINED');
  }
  for (const entry of library) assert.ok(playbackCsv.includes(entry.driveVideoId));
});

test('ISL human review sheet includes all 135 entries and leaves reviewer judgments unfilled', () => {
  const rows = reviewCsv.trim().split(/\r?\n/);
  const headings = rows[0];
  assert.equal(rows.length, 136);
  for (const field of [
    'gloss', 'video_reference', 'drive_video_id', 'reviewer_confirmation',
    'linguistic_accuracy', 'context_and_meaning', 'corrections_required', 'review_status',
  ]) assert.ok(headings.includes(`"${field}"`), `${field} column exists`);
  for (const entry of library) assert.ok(reviewCsv.includes(entry.driveVideoId));
  assert.ok(rows.slice(1).every(row => row.endsWith('"NOT_REVIEWED"')));
});

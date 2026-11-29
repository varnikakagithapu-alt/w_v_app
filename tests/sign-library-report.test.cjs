const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const { auditLibrary } = require('../tools/audit_sign_library.cjs');

test('library audit validates all 135 entries without claiming external playback', () => {
  const report = auditLibrary();
  assert.equal(report.counts.totalEntries, 135);
  assert.equal(report.counts.uniqueDriveIds, 135);
  assert.equal(report.counts.duplicateDriveIds, 0);
  assert.equal(report.counts.duplicateGlosses, 0);
  assert.equal(report.counts.structurallyInvalid, 0);
  assert.equal(report.counts.independentlyPlaybackVerified, 0);
  assert.equal(report.entries.filter(entry => entry.sourceAccessStatus === 'OWNER_REPORTED_DIRECT_PLAYBACK; NOT_INDEPENDENTLY_RETESTED').length, 4);
  assert.ok(report.entries.every(entry => entry.embeddedPlaybackStatus === 'NOT_TESTED'));
  assert.ok(report.entries.every(entry => entry.semanticStatus === 'NEEDS_DEAF_ISL_USER_OR_QUALIFIED_INTERPRETER_REVIEW'));
});

test('generated CSV and JSON reports cover all entries and state their limits', () => {
  const root = path.join(__dirname, '..');
  const csv = fs.readFileSync(path.join(root, 'docs/sign-library-audit.csv'), 'utf8');
  const json = JSON.parse(fs.readFileSync(path.join(root, 'docs/sign-library-audit.json'), 'utf8'));
  assert.equal(csv.trimEnd().split(/\r?\n/).length, 136);
  assert.equal(json.entries.length, 135);
  assert.match(json.scope, /No external URLs were opened/);
});

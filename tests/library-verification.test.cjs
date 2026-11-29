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
const dashboardSource = fs.readFileSync(path.join(root, 'assets/scripts/library-verification.js'), 'utf8')
  .replace("from './library-audit.js';", `from '${auditUrl}';`)
  .replace("from './video-source.js';", `from '${helperUrl}';`);
const dashboardUrl = `data:text/javascript;base64,${Buffer.from(dashboardSource).toString('base64')}`;
const libraryContext = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(root, 'assets/scripts/sign-library.js'), 'utf8'), libraryContext);
const entries = libraryContext.window.SIGN_LIBRARY.filter(entry => entry.driveVideoId);

test('dashboard uses all 135 unchanged library entries and seeds the four known confirmations', async () => {
  const { createDefaultRecord, getProgress } = await import(dashboardUrl);
  assert.equal(entries.length, 135);
  assert.equal(new Set(entries.map(entry => entry.driveVideoId)).size, 135);

  const state = Object.fromEntries(entries.map(entry => [entry.driveVideoId, createDefaultRecord(entry)]));
  const progress = getProgress(entries, state);
  assert.equal(progress.total, 135);
  assert.equal(progress.verifiedWorking, 4);
  assert.equal(progress.notYetTested, 131);
  assert.equal(progress.relevanceNotChecked, 135);
});

test('verification progress persists and reloads by video ID', async () => {
  const { STORAGE_KEY, createDefaultRecord, loadVerificationState, saveVerificationState } = await import(dashboardUrl);
  const storage = {
    values: new Map(),
    getItem(key) { return this.values.get(key) ?? null; },
    setItem(key, value) { this.values.set(key, value); },
  };
  const state = Object.fromEntries(entries.map(entry => [entry.driveVideoId, createDefaultRecord(entry)]));
  state[entries[4].driveVideoId] = {
    playbackStatus: 'access-restricted',
    relevanceStatus: 'not-checked',
    updatedAt: '2026-11-27T00:00:00.000Z',
  };
  saveVerificationState(storage, state);
  const loaded = loadVerificationState(storage, entries);

  assert.ok(storage.getItem(STORAGE_KEY));
  assert.equal(loaded[entries[4].driveVideoId].playbackStatus, 'access-restricted');
  assert.equal(loaded[entries[0].driveVideoId].playbackStatus, 'verified-working');
});

test('CSV export includes every sign, both Drive URLs, and separate verification fields', async () => {
  const { createDefaultRecord, createVerificationCsv } = await import(dashboardUrl);
  const state = Object.fromEntries(entries.map(entry => [entry.driveVideoId, createDefaultRecord(entry)]));
  const csv = createVerificationCsv(entries, state);
  const rows = csv.split('\r\n');

  assert.equal(rows.length, 136);
  assert.match(rows[0], /sign_name.*video_source.*drive_video_id.*playback_status.*sign_relevance_status/);
  assert.ok(csv.includes('https://drive.google.com/file/d/1q25_z8OFiFiWlSAKuESn4mw9Cytpxmr3/preview'));
  assert.ok(csv.includes('https://drive.google.com/file/d/1q25_z8OFiFiWlSAKuESn4mw9Cytpxmr3/view'));
  assert.ok(rows.some(row => row.includes('"HELLO"')));
});

test('dashboard builds a lazy preview per entry and never treats iframe events as verification', () => {
  const source = fs.readFileSync(path.join(root, 'assets/scripts/library-verification.js'), 'utf8');
  const html = fs.readFileSync(path.join(root, 'library-verification.html'), 'utf8');
  assert.match(source, /for \(const \[index, entry\] of entries\.entries\(\)\)/);
  assert.match(source, /frame\.src = driveVideoPreviewUrl\(entry\.driveVideoId\)/);
  assert.match(source, /frame\.loading = 'lazy'/);
  assert.match(source, /button\.addEventListener\('click', \(\) => recordChange/);
  assert.match(source, /document\.body\.append\(link\)[\s\S]*?link\.click\(\)[\s\S]*?setTimeout\(\(\) => URL\.revokeObjectURL\(url\), 1000\)/);
  assert.doesNotMatch(source, /frame\.addEventListener\(['"](?:load|error)['"]/);
  assert.match(html, /Verify playback and sign relevance separately/);
  assert.match(html, /iframe loading only means its preview page responded/);
});

test('dashboard exposes a resumable automatic audit and both machine-readable reports', () => {
  const source = fs.readFileSync(path.join(root, 'assets/scripts/library-verification.js'), 'utf8');
  const html = fs.readFileSync(path.join(root, 'library-verification.html'), 'utf8');
  assert.match(html, /id="startAudit"/);
  assert.match(html, /id="exportJson"/);
  assert.match(html, /id="exportAuditCsv"/);
  assert.match(source, /loadAuditState\(localStorage, entries\)/);
  assert.match(source, /runFullAudit\(entries, auditState/);
  assert.match(source, /checkEntry: probeDrivePreview/);
  assert.match(source, /createAuditJson\(entries, auditState, state\)/);
});

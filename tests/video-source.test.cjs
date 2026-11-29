const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const root = path.resolve(__dirname, '..');
const source = fs.readFileSync(path.join(root, 'assets/scripts/video-source.js'), 'utf8');
const moduleUrl = `data:text/javascript;base64,${Buffer.from(source).toString('base64')}`;

test('Drive URL helpers generate the preview and source-page endpoints', async () => {
  const { driveVideoPreviewUrl, driveVideoSourceUrl } = await import(moduleUrl);
  const fileId = '1q25_z8OFiFiWlSAKuESn4mw9Cytpxmr3';

  assert.equal(driveVideoPreviewUrl(fileId), `https://drive.google.com/file/d/${fileId}/preview`);
  assert.equal(driveVideoSourceUrl(fileId), `https://drive.google.com/file/d/${fileId}/view`);
});

test('every library Drive ID forms a Drive viewer URL without changing the supplied ID', async () => {
  const librarySource = fs.readFileSync(path.join(root, 'assets/scripts/sign-library.js'), 'utf8');
  const context = { window: {} };
  require('node:vm').runInNewContext(librarySource, context);
  const { driveVideoSourceUrl } = await import(moduleUrl);
  const entries = context.window.SIGN_LIBRARY.filter(entry => entry.driveVideoId);

  assert.equal(entries.length, 135);
  for (const { driveVideoId, gloss } of entries) {
    assert.match(driveVideoId, /^[A-Za-z0-9_-]+$/, `${gloss} has a Drive-compatible ID`);
    assert.equal(driveVideoSourceUrl(driveVideoId), `https://drive.google.com/file/d/${driveVideoId}/view`);
  }
});

test('video cards embed Drive previews and offer accessible external and dictionary fallbacks', () => {
  const renderer = fs.readFileSync(path.join(root, 'assets/scripts/sign-render.js'), 'utf8');
  const styles = fs.readFileSync(path.join(root, 'assets/styles/main.css'), 'utf8');
  assert.match(renderer, /status\.setAttribute\('aria-live', 'polite'\)/);
  assert.match(renderer, /driveVideoPreviewUrl, driveVideoSourceUrl/);
  assert.match(renderer, /frame\.src = sign\.driveVideoId\s*\?\s*driveVideoPreviewUrl\(sign\.driveVideoId\)\s*:\s*officialSearch\(sign\.gloss\)/);
  assert.match(renderer, /frame\.loading = 'lazy'/);
  assert.match(renderer, /Google Drive ISL sign video preview for \$\{sign\.gloss\}/);
  assert.match(renderer, /frame\.allow = 'autoplay; fullscreen; picture-in-picture'/);
  assert.match(renderer, /frame\.allowFullscreen = true/);
  assert.match(styles, /\.sign-preview-frame\{display:block;width:100%;height:180px;border:0\}/);
  assert.match(styles, /\.quiz-video \.sign-preview-frame\{height:260px\}/);
  assert.match(renderer, /Loading Google Drive ISL video preview/);
  assert.match(renderer, /Open Google Drive source \(access may vary\)/);
  assert.match(renderer, /Search official ISLRTC dictionary for \$\{sign\.gloss\}/);
  assert.match(renderer, /sign accuracy has not been independently reviewed/);
  assert.match(renderer, /favoriteButton\.dataset\.favoriteGloss = sign\.gloss/);
  assert.match(renderer, /driveVideoSourceUrl\(sign\.driveVideoId\)/);
  assert.match(renderer, /if \(sign\.driveVideoId\) \{[\s\S]*?link\.href = driveVideoSourceUrl\(sign\.driveVideoId\)/);
  assert.match(renderer, /PREVIEW_TIMEOUT_MS/);
  assert.match(renderer, /frame\.addEventListener\('error'/);
  assert.match(renderer, /The Google Drive preview did not load in time/);
  assert.match(renderer, /The Google Drive preview could not be loaded/);
  assert.match(renderer, /Cross-origin frame load does not confirm that its nested video is playing/);
  assert.match(renderer, /sign\.fallback\s*\?\s*'The official dictionary search did not load in time/);
  assert.match(renderer, /sign\.fallback\s*\?\s*'The official dictionary search could not be loaded/);
  assert.match(renderer, /Official dictionary search page loaded/);
  assert.match(renderer, /: 'Preview page loaded\. If it stays blank or loading, use the source link below\.'/);
  assert.match(renderer, /: 'The official preview did not load in time/);
  assert.match(renderer, /: 'The official preview could not be loaded/);
});

test('official dictionary search cards and favorites do not claim to play a video', () => {
  const renderer = fs.readFileSync(path.join(root, 'assets/scripts/sign-render.js'), 'utf8');
  const app = fs.readFileSync(path.join(root, 'assets/scripts/app.js'), 'utf8');
  const learning = fs.readFileSync(path.join(root, 'assets/scripts/learning.js'), 'utf8');
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

  assert.match(renderer, /link\.textContent = 'Search official ISLRTC dictionary/);
  assert.match(renderer, /link\.textContent = 'Search official ISLRTC dictionary ↗'/);
  assert.doesNotMatch(renderer, /Search official ISL dictionary/);
  assert.match(app, /: 'Search official ISLRTC dictionary/);
  assert.doesNotMatch(app, /Sign videos ready/);
  assert.match(app, /Sign lookups ready/);
  assert.match(app, /source links, fingerspelling, or dictionary searches/);
  assert.doesNotMatch(renderer, /Watch official ISL sign/);
  assert.match(learning, /: 'Look up sign'/);
  assert.match(learning, /Open the source link or search the official dictionary for this word/);
  assert.doesNotMatch(learning, /Watch sign|Video preview or official dictionary lookup/);
  assert.match(html, /id="watchSignButton"[^>]*>Look up sign</);
  assert.match(html, /Results link to source pages or official dictionary searches; sign accuracy has not been independently reviewed/);
  assert.match(html, /Official dictionary:[\s\S]*Curated videos also include community-shared sources/);
  assert.doesNotMatch(html, /Sign sources: <a[^>]*>Indian Sign Language Research and Training Centre/);
  assert.doesNotMatch(html, /Open each ISL sign video/);
});

test('all sign-library video IDs are unique, URL-safe, and have source metadata semantics', () => {
  const librarySource = fs.readFileSync(path.join(root, 'assets/scripts/sign-library.js'), 'utf8');
  const context = { window: {} };
  require('node:vm').runInNewContext(librarySource, context);
  const entries = context.window.SIGN_LIBRARY;
  const videoEntries = entries.filter(entry => entry.driveVideoId);
  const ids = videoEntries.map(entry => entry.driveVideoId);
  const communityEntries = videoEntries.filter(entry => entry.driveSource === 'community');
  const attributedEntries = videoEntries.filter(entry => entry.driveSource === 'islrtc');

  assert.equal(videoEntries.length, 135);
  assert.equal(new Set(ids).size, ids.length, 'video IDs must not be reused');
  assert.equal(communityEntries.length, 12, 'the documented community entries use the default community attribution');
  assert.equal(attributedEntries.length, 123, 'the remaining video entries carry ISLRTC collection metadata');
  assert.deepEqual(Array.from(communityEntries, entry => entry.gloss).sort(), [
    'DOCTOR', 'FOOD', 'HELLO', 'HELP', 'NAME', 'NO', 'PLEASE', 'SORRY',
    'THANK-YOU', 'WAIT', 'WATER', 'YES',
  ]);
  for (const entry of entries) {
    assert.ok(entry.gloss, 'every entry needs a gloss');
    assert.ok(entry.category, `${entry.gloss} needs a category`);
    assert.ok(entry.aliases && Object.values(entry.aliases).some(values => Array.isArray(values) && values.length), `${entry.gloss} needs an alias`);
    if (entry.driveVideoId) {
      assert.match(entry.driveVideoId, /^[A-Za-z0-9_-]+$/, `${entry.gloss} has a malformed Drive ID`);
      assert.ok(['islrtc', 'community'].includes(entry.driveSource), `${entry.gloss} needs an explicit supported source label`);
    }
  }
});

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const root = path.resolve(__dirname, '..');
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'manifest.json'), 'utf8'));

test('manifest icon paths exist and declared PNG dimensions match their files', () => {
  for (const icon of manifest.icons) {
    const iconPath = path.join(root, icon.src);
    assert.ok(fs.existsSync(iconPath), `Missing manifest icon: ${icon.src}`);

    const png = fs.readFileSync(iconPath);
    assert.equal(png.toString('hex', 0, 8), '89504e470d0a1a0a', `${icon.src} is not a PNG`);
    const width = png.readUInt32BE(16);
    const height = png.readUInt32BE(20);
    assert.equal(icon.sizes, `${width}x${height}`, `${icon.src} has inaccurate sizes metadata`);
    assert.equal(width, height, `${icon.src} must be square`);
  }
});

test('manifest startup and scope paths remain relative for GitHub Pages subpaths', () => {
  assert.equal(manifest.start_url, './');
  assert.equal(manifest.scope, './');
});

test('the homepage has unique IDs, valid in-page anchors, and existing local resources', () => {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const ids = [...html.matchAll(/\bid=["']([^"']+)["']/g)].map((match) => match[1]);
  const idSet = new Set(ids);
  assert.equal(idSet.size, ids.length, 'HTML IDs must be unique');

  const anchors = [...html.matchAll(/\bhref=["']#([^"']+)["']/g)].map((match) => match[1]);
  for (const anchor of anchors) assert.ok(idSet.has(anchor), `Missing in-page target: #${anchor}`);

  const localReferences = [...html.matchAll(/\b(?:href|src)=["']([^"']+)["']/g)]
    .map((match) => match[1])
    .filter((reference) => !/^(?:https?:|mailto:|tel:|#|data:|javascript:)/i.test(reference))
    .map((reference) => reference.split(/[?#]/)[0]);
  for (const reference of localReferences) {
    assert.ok(fs.existsSync(path.join(root, reference)), `Missing local HTML resource: ${reference}`);
  }
});

test('app registers the service worker relative to the GitHub Pages project path', () => {
  const app = fs.readFileSync(path.join(root, 'assets/scripts/app.js'), 'utf8');
  assert.match(app, /serviceWorker\.register\('\.\/service-worker\.js'\)/);
  assert.match(app, /Offline support could not be enabled/);
  assert.match(app, /Offline support is unavailable in this browser session/);
});

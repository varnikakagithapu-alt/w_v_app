const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const lookupSource = fs.readFileSync(path.join(root, 'assets/scripts/sign-lookup.js'), 'utf8');
const signLibrarySource = fs.readFileSync(path.join(root, 'assets/scripts/sign-library.js'), 'utf8');
const lookupModuleUrl = `data:text/javascript;base64,${Buffer.from(lookupSource).toString('base64')}`;

test('repeated exact matches and aliases produce one result card per sign', async () => {
  global.window = {
    SIGN_LIBRARY: [{
      gloss: 'HELLO',
      aliases: { en: ['hello', 'hi'] },
      category: 'Greetings',
      driveVideoId: 'verified-video-id',
    }],
  };

  const { findSignLookups } = await import(lookupModuleUrl);
  const results = findSignLookups('hello hi hello');

  assert.deepEqual(results.map(({ gloss, kind }) => ({ gloss, kind })), [
    { gloss: 'HELLO', kind: 'match' },
  ]);
});

test('a word with no fuzzy candidate safely falls back to fingerspelling', async () => {
  global.window = {
    SIGN_LIBRARY: [{ gloss: 'HELLO', aliases: { en: ['hello'] }, category: 'Greetings' }],
  };

  const { findSignLookups } = await import(lookupModuleUrl);

  assert.equal(findSignLookups('xyzq')[0].kind, 'fingerspell');
});

test('unknown fingerspelling status and result note name the query instead of showing a blank gloss', () => {
  const appSource = fs.readFileSync(path.join(__dirname, '..', 'assets/scripts/app.js'), 'utf8');
  assert.match(appSource, /signLookups\.map\(sign => sign\.gloss \|\| sign\.word\)/);
  assert.match(appSource, /No curated sign match for .*Showing fingerspelling letter references, not a whole-word sign/);
  assert.match(appSource, /No curated whole-word sign match for .*letter-by-letter references/);
});

test('Send click invokes the standard lookup path without passing the click event as a mode flag', () => {
  const appSource = fs.readFileSync(path.join(__dirname, '..', 'assets/scripts/app.js'), 'utf8');
  assert.match(appSource, /showButton'\)\.addEventListener\('click',\s*\(\)\s*=>\s*showSigns\(\)\)/);
  assert.doesNotMatch(appSource, /showButton'\)\.addEventListener\('click',\s*showSigns\)/);
});

test('HELLO and thankyou resolve to their existing curated video IDs', async () => {
  const context = { window: {} };
  vm.runInNewContext(signLibrarySource, context);
  global.window = context.window;

  const { findSignLookups } = await import(lookupModuleUrl);
  assert.equal(findSignLookups('hello')[0].driveVideoId, '1q25_z8OFiFiWlSAKuESn4mw9Cytpxmr3');
  assert.equal(findSignLookups('thankyou')[0].driveVideoId, '1cZR2VpPZqc_DUKYBQAk2VBi_nkv9RcKG');
});

test('the four reported Drive links retain their exact IDs and community source metadata', () => {
  const context = { window: {} };
  vm.runInNewContext(signLibrarySource, context);
  const entries = new Map(context.window.SIGN_LIBRARY.map(entry => [entry.gloss, entry]));

  assert.equal(entries.get('HELLO').driveVideoId, '1q25_z8OFiFiWlSAKuESn4mw9Cytpxmr3');
  assert.equal(entries.get('THANK-YOU').driveVideoId, '1cZR2VpPZqc_DUKYBQAk2VBi_nkv9RcKG');
  assert.equal(entries.get('PLEASE').driveVideoId, '12PBqhCNHBw2uG8UArKmyoMeNFGjor3mH');
  assert.equal(entries.get('HELP').driveVideoId, '1gOcGWvH7K9KADpVCQL27auAbzFl3OrG8');
  for (const gloss of ['HELLO', 'THANK-YOU', 'PLEASE', 'HELP']) {
    assert.equal(entries.get(gloss).driveSource, 'community', `${gloss} is documented as community-sourced`);
  }
});

test('every curated gloss and alias resolves to the exact corresponding library entry', async () => {
  const context = { window: {} };
  vm.runInNewContext(signLibrarySource, context);
  global.window = context.window;

  const { findSignLookups } = await import(lookupModuleUrl);
  for (const sign of context.window.SIGN_LIBRARY) {
    const queries = new Set([sign.gloss, ...Object.values(sign.aliases).flat()]);
    for (const query of queries) {
      const matches = findSignLookups(query).filter(result =>
        result.kind === 'match' && result.gloss === sign.gloss
      );
      assert.equal(matches.length, 1, `${sign.gloss} must resolve once for query "${query}"`);
      assert.equal(matches[0].driveVideoId, sign.driveVideoId, `${sign.gloss} must preserve its Drive ID`);
    }
  }
});

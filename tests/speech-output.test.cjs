const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

test('speech output is explicit, draft-dependent, and uses the selected language', () => {
  const root = path.join(__dirname, '..');
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const app = fs.readFileSync(path.join(root, 'assets/scripts/app.js'), 'utf8');

  assert.match(html, /id="speakTextButton"[^>]*disabled>Speak message/);
  assert.match(app, /speakTextButton\.disabled = !textInput\.value\.trim\(\)/);
  assert.match(app, /speakTextButton\.addEventListener\('click', speakMessage\)/);
  assert.match(app, /utterance\.lang = languageSelect\.value/);
  assert.match(app, /window\.speechSynthesis\.speak\(utterance\)/);
  assert.match(app, /Text-to-speech is unavailable in this browser/);
  assert.match(app, /The message could not be spoken/);
});

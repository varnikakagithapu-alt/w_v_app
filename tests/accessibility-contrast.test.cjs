const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const css = fs.readFileSync(path.join(__dirname, '..', 'assets/styles/main.css'), 'utf8');

function luminance(hex) {
  const channels = hex.match(/[0-9a-f]{2}/gi).map(value => parseInt(value, 16) / 255);
  const linear = channels.map(channel => channel <= 0.04045
    ? channel / 12.92
    : ((channel + 0.055) / 1.055) ** 2.4);
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
}

function contrastRatio(first, second) {
  const values = [luminance(first), luminance(second)].sort((a, b) => b - a);
  return (values[0] + 0.05) / (values[1] + 0.05);
}

test('small status and counter text use a readable muted color on the app background', () => {
  const muted = css.match(/--muted:\s*#([0-9a-f]{6})/i)?.[1];
  const background = css.match(/html,body\{[^}]*background:#([0-9a-f]{6})/i)?.[1];

  assert.ok(muted, 'the theme defines a muted text color');
  assert.ok(background, 'the page defines a solid background color');
  assert.ok(contrastRatio(muted, background) >= 4.5, 'normal-size muted text has at least 4.5:1 contrast');
  assert.match(css, /\.card-number,\.word-count\{color:var\(--muted\)\}/);
  assert.match(css, /:focus-visible/);
});

test('quiz answers remain hidden until the learner confirms viewing the source', () => {
  assert.match(css, /\.quiz-options\[hidden\]\{display:none\}/);
});

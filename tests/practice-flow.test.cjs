const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const root = path.resolve(__dirname, '..');
const practice = fs.readFileSync(path.join(root, 'assets/scripts/practice.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const app = fs.readFileSync(path.join(root, 'assets/scripts/app.js'), 'utf8');

test('quiz questions embed the shared sign video card and keep answer confirmation', () => {
  const driveQuestion = practice.match(/} else if \(sign\.driveVideoId\) \{([\s\S]*?)\n  \} else \{/);
  assert.ok(driveQuestion);
  assert.match(driveQuestion[1], /createSignCard\(\{ \.\.\.sign, kind: 'match' \}, quizQuestionIndex\)/);
  assert.match(driveQuestion[1], /videoCard\.querySelector\('iframe'\)/);
  assert.match(driveQuestion[1], /frame\.title = `ISL sign video for quiz question/);
  assert.match(driveQuestion[1], /currentQuestionConfirmed = true/);
  assert.match(driveQuestion[1], /quizOptions\.hidden = false/);
  assert.doesNotMatch(driveQuestion[1], /driveVideoSourceUrl|quiz-external-btn/);
  assert.match(practice, /function answerQuizQuestion[\s\S]*?if \(!currentQuestionConfirmed/);
});

test('Drive-backed quiz videos use the same preview iframe at every viewport size', () => {
  const renderer = fs.readFileSync(path.join(root, 'assets/scripts/sign-render.js'), 'utf8');
  const source = fs.readFileSync(path.join(root, 'assets/scripts/video-source.js'), 'utf8');
  assert.match(renderer, /frame\.src = sign\.driveVideoId\s*\? driveVideoPreviewUrl\(sign\.driveVideoId\)/);
  assert.match(source, /return `\$\{GOOGLE_DRIVE_FILE_URL\}\$\{encodeURIComponent\(fileId\)\}\/preview`/);
  assert.match(renderer, /frame\.hidden = true/);
  assert.match(renderer, /frame\.hidden = false/);
});

test('panel selection does not request the camera; Start camera is the explicit action', () => {
  const selectorHandler = practice.match(/toggleU1\.addEventListener\('click',[\s\S]*?toggleU2\.addEventListener\('click',[^\n]+/);
  const startHandler = practice.match(/startCameraButton\.addEventListener\('click', async \(\) => \{[\s\S]*?\n\}\);/);
  assert.ok(selectorHandler);
  assert.doesNotMatch(selectorHandler[0], /startCamera\(/);
  assert.match(startHandler[0], /await startCamera\(\)/);
  assert.match(startHandler[0], /await startLiveRecognition\(\)/);
  assert.match(html, /Panel selection does not start the camera/);
});

test('recognition only accepts five-sample curated glosses and requires explicit confirmation', () => {
  assert.match(practice, /if \(samples\.length < SAMPLES_PER_WORD\) map\.delete\(gloss\)/);
  assert.match(practice, /calibratedGlosses\.has\(best\.gloss\)/);
  assert.match(practice, /smoother\(best && calibratedGlosses\.has\(best\.gloss\) \? best : null\)/);
  assert.match(practice, /u1UseWordButton\.addEventListener\('click', \(\) => handleU1Word\(u1ManualWordSelect\.value\)\)/);
  assert.match(practice, /Press “Use this word” to send it/);
  assert.doesNotMatch(practice, /appendPracticeTurn\('u1',[\s\S]{0,80}startLiveRecognition/);
});

test('calibration captures at most five validated samples per press and supports retaking', () => {
  assert.match(practice, /if \(!currentCalibrationGloss \|\| captureInProgress\) return/);
  assert.match(practice, /if \(count >= SAMPLES_PER_WORD\)/);
  assert.match(practice, /if \(!isValidLandmarks\(landmarks\)\)/);
  assert.match(practice, /await addSample\(gloss, landmarks\)/);
  assert.match(practice, /await clearSamples\(gloss\)/);
  assert.match(html, /id="clearCalibrationButton"/);
  assert.match(html, /id="calibrationCameraStatus" aria-live="polite"/);
  assert.match(html, /id="calibrationProgressBar"/);
});

test('dynamically rendered calibration words use delegated selection and show the active target', () => {
  assert.match(practice, /button\.dataset\.gloss = gloss/);
  assert.match(practice, /calibrationWordList\.addEventListener\('click', event => \{[\s\S]*?button\[data-gloss\][\s\S]*?selectCalibrationWord\(button\.dataset\.gloss\)/);
  assert.match(practice, /button\.classList\.toggle\('is-selected', gloss === currentCalibrationGloss\)/);
  assert.match(html, /id="calibrationSelectedWord"/);
  assert.match(practice, /calibrationSelectedWord\.textContent = `Selected word: \$\{gloss\}`/);
  assert.match(html, /class="calibration-dialog"[^>]*aria-labelledby="calibrationTitle"/);
});

test('calibration uses fresh detector output and closes the camera when its dialog closes', () => {
  assert.match(practice, /latestCalibrationDetectionAt = latestCalibrationLandmarks \? performance\.now\(\) : 0/);
  assert.match(practice, /detectionAge > 500/);
  assert.match(practice, /await addSample\(gloss, landmarks\)/);
  assert.match(practice, /function cleanupCalibrationDialog\(\)[\s\S]*?stopCamera\(\)/);
  assert.match(practice, /Loading hand detection/);
  assert.match(practice, /Show your hand/);
});

test('manual U1 and typed or spoken U2 turns preserve transcript order', () => {
  assert.match(practice, /function handleU1Word\(gloss\)/);
  assert.match(practice, /appendPracticeTurn\('u1', wrap\)/);
  assert.match(practice, /function handleU2Reply\(\)/);
  assert.match(practice, /response\.append\(reply, cards\)/);
  assert.match(practice, /appendPracticeTurn\('u2', response\)/);
  assert.match(practice, /u2LanguageSelect/);
  assert.match(practice, /replaySpeechAudio\(u2TextInput, u2Status\)/);
  assert.match(practice, /clearSpeechInput\(\{[\s\S]*?input: u2TextInput/);
  assert.match(app, /Live speech recognition is not available in this browser/);
  assert.match(app, /Microphone permission was denied/);
});

test('camera stops on U2 selection and when the practice view exits', () => {
  const selectU2 = practice.match(/if \(panel === 'u2'\) \{[\s\S]*?\n  \}/);
  assert.match(selectU2[0], /stopCamera\(\)/);
  assert.match(practice, /practiceExitButton\.addEventListener\('click', \(\) => \{\s*stopCamera\(\)/);
  assert.match(practice, /if \(u2MicButton\.getAttribute\('aria-pressed'\) !== 'true'[\s\S]*?setActivePanel\('u2'\)/);
});

test('practice tabs support roving focus and arrow, Home, and End navigation', () => {
  assert.match(html, /id="quizTab"[^>]*aria-selected="true"[^>]*tabindex="0"/);
  assert.match(html, /id="conversationTab"[^>]*aria-selected="false"[^>]*tabindex="-1"/);
  assert.match(practice, /quizTab\.tabIndex = showQuiz \? 0 : -1/);
  assert.match(practice, /conversationTab\.tabIndex = showQuiz \? -1 : 0/);
  assert.match(practice, /event\.key === 'ArrowRight'/);
  assert.match(practice, /event\.key === 'ArrowLeft'/);
  assert.match(practice, /event\.key === 'Home'/);
  assert.match(practice, /event\.key === 'End'/);
});

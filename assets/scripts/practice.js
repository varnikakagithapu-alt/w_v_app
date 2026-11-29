import { findSignLookups, getAliasForLanguage, officialSearch } from './sign-lookup.js';
import { driveVideoSourceUrl } from './video-source.js';
import { createSignCard } from './sign-render.js';
import { clearSpeechInput, replaySpeechAudio, startListening } from './app.js?v=55';
import { addSample, clearSamples, getAllSamples, getCalibrationStatus } from './calibration-store.js';
import { cameraErrorMessage, createCameraController, waitForVideoReady } from './camera-controller.js';

const SAMPLES_PER_WORD = 5;
const LANDMARK_COUNT = 21;

const practiceModeButton = document.querySelector('#practiceModeButton');
const quizLaunchButton = document.querySelector('#quizLaunchButton');
const practiceMode = document.querySelector('#practiceMode');
const practiceExitButton = document.querySelector('#practiceExitButton');
const hero = document.querySelector('#top');
const chat = document.querySelector('#chat');
const learningMode = document.querySelector('#learningMode');
const quizTab = document.querySelector('#quizTab');
const conversationTab = document.querySelector('#conversationTab');
const practiceTabList = document.querySelector('.practice-tabs');
const quizPanel = document.querySelector('#quizPanel');
const practiceConversationPanel = document.querySelector('#practiceConversationPanel');
const quizQuestion = document.querySelector('#quizQuestion');
const quizScore = document.querySelector('#quizScore');
const quizProgress = document.querySelector('#quizProgress');
const quizVideo = document.querySelector('#quizVideo');
const quizOptions = document.querySelector('#quizOptions');
const quizFeedback = document.querySelector('#quizFeedback');
const quizNextButton = document.querySelector('#quizNextButton');
const quizRestartButton = document.querySelector('#quizRestartButton');

const videoWrap = document.querySelector('#videoWrap');
const sharedCameraVideo = document.querySelector('#sharedCameraVideo');

const toggleU1 = document.querySelector('#toggleU1');
const toggleU2 = document.querySelector('#toggleU2');
const panelU1 = document.querySelector('#panelU1');
const panelU2 = document.querySelector('#panelU2');
const u1Status = document.querySelector('#u1Status');
const u2Status = document.querySelector('#u2Status');
const startCameraButton = document.querySelector('#startCameraButton');
const u1Suggestions = document.querySelector('#u1Suggestions');
const u1ManualWordSelect = document.querySelector('#u1ManualWordSelect');
const u1UseWordButton = document.querySelector('#u1UseWordButton');

const u2TextInput = document.querySelector('#u2TextInput');
const u2LanguageSelect = document.querySelector('#u2LanguageSelect');
const u2MicButton = document.querySelector('#u2MicButton');
const u2MicLabel = document.querySelector('#u2MicLabel');
const u2ReplayAudioButton = document.querySelector('#u2ReplayAudioButton');
const u2ClearTextButton = document.querySelector('#u2ClearTextButton');
const u2SendButton = document.querySelector('#u2SendButton');

const calibrateButton = document.querySelector('#calibrateButton');
const calibrationStatus = document.querySelector('#calibrationStatus');
const calibrationDialog = document.querySelector('#calibrationDialog');
const calibrationCloseButton = document.querySelector('#calibrationCloseButton');
const calibrationWordList = document.querySelector('#calibrationWordList');
const calibrationCapture = document.querySelector('#calibrationCapture');
const calibrationVideo = document.querySelector('#calibrationVideo');
const calibrationProgress = document.querySelector('#calibrationProgress');
const calibrationSelectedWord = document.querySelector('#calibrationSelectedWord');
const calibrationCameraStatus = document.querySelector('#calibrationCameraStatus');
const captureSampleButton = document.querySelector('#captureSampleButton');
const clearCalibrationButton = document.querySelector('#clearCalibrationButton');
const calibrationProgressBar = document.querySelector('#calibrationProgressBar');
const calibrationProgressLabel = document.querySelector('#calibrationProgressLabel');

const practiceTranscript = document.querySelector('#practiceTranscript');

let mediaStream = null;
let activePanel = 'u1';
let recognitionEnginePromise = null;
let stopDetectionLoop = null;
let stopCalibrationDetectionLoop = null;
let recognitionStartPromise = null;
let recognitionGeneration = 0;
let recognitionRequested = false;
let captureInProgress = false;
let calibrationSelectionLoading = false;
let calibrationGeneration = 0;
let latestCalibrationLandmarks = null;
let latestCalibrationDetectionAt = 0;
let samplesByGloss = new Map();
let currentCalibrationGloss = null;
let quizQuestions = [];
let quizQuestionIndex = 0;
let quizCorrectAnswers = 0;
let currentQuestionHadIncorrectAnswer = false;
let currentQuestionConfirmed = false;
let lastRecognitionStatus = '';
let lastCandidateSignature = '';

const cameraController = createCameraController({
  mediaDevices: navigator.mediaDevices,
  video: sharedCameraVideo,
  preview: videoWrap,
  onPermissionRequested: () => {
    u1Status.textContent = 'Requesting camera permission. Approve access if your browser prompts.';
    startCameraButton.disabled = true;
  },
  onReady: () => {
    mediaStream = cameraController.stream;
    startCameraButton.disabled = false;
    u1Status.textContent = 'Camera preview active.';
  },
  onStopped: reason => {
    mediaStream = null;
    if (stopDetectionLoop) { stopDetectionLoop(); stopDetectionLoop = null; }
    if (stopCalibrationDetectionLoop) { stopCalibrationDetectionLoop(); stopCalibrationDetectionLoop = null; }
    recognitionGeneration += 1;
    recognitionStartPromise = null;
    recognitionRequested = false;
    renderSuggestions([]);
    lastRecognitionStatus = '';
    calibrationVideo.pause();
    calibrationVideo.srcObject = null;
    u1Status.textContent = reason === 'ended'
      ? 'Camera stopped by the browser or device.'
      : 'Camera stopped.';
  },
});

const QUIZ_LENGTH = 10;
const QUIZ_OPTION_COUNT = 4;

function shuffle(items) {
  const shuffled = [...items];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
  }
  return shuffled;
}

function getQuizLabel(sign) {
  const label = getAliasForLanguage(sign.gloss, 'en') || sign.gloss.replaceAll('-', ' ');
  return label.replace(/\b\w/g, character => character.toLocaleUpperCase());
}

function renderQuizQuestion() {
  const sign = quizQuestions[quizQuestionIndex];
  quizProgress.textContent = `Question ${quizQuestionIndex + 1} of ${QUIZ_LENGTH}`;
  quizScore.textContent = `Score: ${quizCorrectAnswers}/${QUIZ_LENGTH}`;
  quizFeedback.textContent = '';
  quizFeedback.className = 'quiz-feedback';
  quizNextButton.disabled = true;
  quizNextButton.hidden = false;
  quizNextButton.textContent = quizQuestionIndex === QUIZ_LENGTH - 1 ? 'See my score' : 'Next question';
  quizRestartButton.hidden = true;
  quizOptions.hidden = true;
  currentQuestionHadIncorrectAnswer = false;
  currentQuestionConfirmed = false;

  const card = document.createElement('article');
  card.className = 'quiz-sign-card';

  const candidateLocalImage = sign.src || sign.image || (sign.letters && sign.letters[0]?.src);
  const localImageSrc = sign.verifiedLocalVisual === true
    && typeof candidateLocalImage === 'string'
    && !/^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(candidateLocalImage)
    ? candidateLocalImage
    : null;
  if (localImageSrc) {
    quizQuestion.textContent = 'What does this sign mean?';
    const img = document.createElement('img');
    img.className = 'quiz-sign-visual';
    img.src = localImageSrc;
    img.alt = `ISL sign demonstration visual for question ${quizQuestionIndex + 1}`;
    img.addEventListener('load', () => {
      currentQuestionConfirmed = true;
      quizOptions.hidden = false;
    }, { once: true });
    img.addEventListener('error', () => {
      quizQuestion.textContent = 'Sign visual unavailable';
      card.replaceChildren();
      const message = document.createElement('p');
      message.className = 'quiz-card-instruction';
      message.textContent = 'This local visual could not be loaded, so this question cannot be answered.';
      const fallback = document.createElement('a');
      fallback.className = 'quiz-dict-fallback';
      fallback.href = officialSearch(sign.gloss);
      fallback.target = '_blank';
      fallback.rel = 'noopener noreferrer';
      fallback.textContent = 'Search official ISLRTC dictionary ↗';
      card.append(message, fallback);
      quizOptions.replaceChildren();
      quizNextButton.textContent = 'Skip unavailable question';
      quizNextButton.disabled = false;
    }, { once: true });
    card.append(img);
  } else if (sign.driveVideoId) {
    quizQuestion.textContent = 'Watch the sign demonstration, then choose its meaning:';

    const cardHead = document.createElement('div');
    cardHead.className = 'quiz-card-head';
    cardHead.textContent = 'External video demonstration';

    const instruction = document.createElement('p');
    instruction.className = 'quiz-card-instruction';
    instruction.textContent = 'No sign visual is shown in this card. This demonstration is hosted on Google Drive; open the source and watch it before selecting your answer below.';

    const externalBtn = document.createElement('a');
    externalBtn.className = 'quiz-external-btn';
    externalBtn.href = driveVideoSourceUrl(sign.driveVideoId);
    externalBtn.target = '_blank';
    externalBtn.rel = 'noopener noreferrer';
    externalBtn.textContent = '▶ Open sign video on Google Drive ↗';

    const viewedConfirm = document.createElement('button');
    viewedConfirm.type = 'button';
    viewedConfirm.className = 'quiz-viewed-confirm';
    viewedConfirm.textContent = 'I watched the sign video — show answer choices';
    viewedConfirm.setAttribute('aria-describedby', 'quizExternalNote');
    viewedConfirm.addEventListener('click', () => {
      currentQuestionConfirmed = true;
      quizOptions.hidden = false;
      viewedConfirm.hidden = true;
      quizOptions.querySelector('.quiz-option')?.focus();
    });

    const dictFallback = document.createElement('a');
    dictFallback.className = 'quiz-dict-fallback';
    dictFallback.href = officialSearch(sign.gloss);
    dictFallback.target = '_blank';
    dictFallback.rel = 'noopener noreferrer';
    dictFallback.textContent = 'Search official ISLRTC dictionary ↗';

    const note = document.createElement('p');
    note.className = 'quiz-card-note';
    note.id = 'quizExternalNote';
    const sourceLabel = sign.driveSource === 'islrtc' ? 'ISLRTC collection metadata' : 'Community dictionary';
    note.textContent = `The app cannot verify playback. Confirm only after watching the source. Project metadata: ${sourceLabel}; sign accuracy has not been independently reviewed.`;

    card.append(cardHead, instruction, externalBtn, viewedConfirm, dictFallback, note);
  } else {
    quizQuestion.textContent = 'Content unavailable';
    const msg = document.createElement('p');
    msg.className = 'quiz-card-instruction';
    msg.textContent = 'No visual demonstration is currently available for this sign entry.';

    const dictFallback = document.createElement('a');
    dictFallback.className = 'quiz-dict-fallback';
    dictFallback.href = officialSearch(sign.gloss);
    dictFallback.target = '_blank';
    dictFallback.rel = 'noopener noreferrer';
    dictFallback.textContent = 'Search official ISLRTC dictionary ↗';

    card.append(msg, dictFallback);
    quizNextButton.textContent = 'Skip unavailable question';
    quizNextButton.disabled = false;
  }

  quizVideo.replaceChildren(card);

  const correctOption = getQuizLabel(sign);
  const optionLabels = new Set([correctOption]);
  const distractors = [];
  for (const entry of shuffle(window.SIGN_LIBRARY.filter(item => item.gloss !== sign.gloss))) {
    const label = getQuizLabel(entry);
    if (optionLabels.has(label)) continue;
    optionLabels.add(label);
    distractors.push(label);
    if (distractors.length === QUIZ_OPTION_COUNT - 1) break;
  }
  const options = shuffle([correctOption, ...distractors]);
  quizOptions.replaceChildren();
  options.forEach(option => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'quiz-option';
    button.textContent = option;
    button.addEventListener('click', () => answerQuizQuestion(button, option === correctOption, correctOption));
    quizOptions.append(button);
  });
}

function answerQuizQuestion(selectedButton, isCorrect, correctOption) {
  if (!currentQuestionConfirmed || quizNextButton.disabled === false || quizNextButton.hidden) return;

  if (!isCorrect) {
    currentQuestionHadIncorrectAnswer = true;
    selectedButton.disabled = true;
    selectedButton.classList.add('is-incorrect');
    quizFeedback.textContent = 'Try again.';
    quizFeedback.classList.add('is-incorrect');
    return;
  }

  quizOptions.querySelectorAll('.quiz-option').forEach(button => {
    button.disabled = true;
    if (button.textContent === correctOption) button.classList.add('is-correct');
  });
  if (!currentQuestionHadIncorrectAnswer) quizCorrectAnswers += 1;
  quizFeedback.textContent = 'Correct! 🎉';
  quizFeedback.classList.add('is-correct');
  quizScore.textContent = `Score: ${quizCorrectAnswers}/${QUIZ_LENGTH}`;
  quizNextButton.disabled = false;
}

function finishQuiz() {
  quizQuestion.textContent = 'Quiz complete!';
  quizProgress.textContent = 'You completed the 10-question quiz.';
  quizVideo.replaceChildren();
  quizOptions.replaceChildren();
  quizOptions.hidden = false;
  quizFeedback.textContent = `Final score: ${quizCorrectAnswers}/${QUIZ_LENGTH}`;
  quizFeedback.className = 'quiz-feedback quiz-final-score';
  quizNextButton.hidden = true;
  quizRestartButton.hidden = false;
}

function startQuiz() {
  const availableSigns = (window.SIGN_LIBRARY || []).filter(item => Boolean(item.driveVideoId || item.src || item.image));
  const pool = availableSigns.length >= QUIZ_LENGTH ? availableSigns : (window.SIGN_LIBRARY || []);
  quizQuestions = shuffle(pool).slice(0, QUIZ_LENGTH);
  quizQuestionIndex = 0;
  quizCorrectAnswers = 0;
  renderQuizQuestion();
}

function activatePracticeTab(tab) {
  const showQuiz = tab === 'quiz';
  quizTab.classList.toggle('is-active', showQuiz);
  quizTab.setAttribute('aria-selected', String(showQuiz));
  quizTab.tabIndex = showQuiz ? 0 : -1;
  conversationTab.classList.toggle('is-active', !showQuiz);
  conversationTab.setAttribute('aria-selected', String(!showQuiz));
  conversationTab.tabIndex = showQuiz ? -1 : 0;
  quizPanel.hidden = !showQuiz;
  practiceConversationPanel.hidden = showQuiz;
  refreshCalibrationStatus();

  if (showQuiz) {
    if (mediaStream) {
      stopCamera();
      u1Status.textContent = 'Camera stopped while the quiz is active.';
    }
    return;
  }
  populateManualSelect();
}

function glossList() {
  return window.SIGN_LIBRARY.map(sign => sign.gloss);
}

function populateManualSelect() {
  u1ManualWordSelect.innerHTML = '<option value="">Select a word…</option>';
  for (const gloss of glossList()) {
    const option = document.createElement('option');
    option.value = gloss;
    option.textContent = gloss;
    u1ManualWordSelect.append(option);
  }
}

async function refreshCalibrationStatus() {
  try {
    const status = await getCalibrationStatus(glossList());
    const calibrated = status.filter(entry => entry.count >= SAMPLES_PER_WORD).length;
    calibrationStatus.textContent = `Calibrated: ${calibrated} / ${status.length} words (${SAMPLES_PER_WORD} samples each)`;
    calibrationProgressBar.max = status.length;
    calibrationProgressBar.value = calibrated;
    calibrationProgressLabel.textContent = `${calibrated} of ${status.length} curated words ready for recognition`;
    return status;
  } catch (error) {
    calibrationStatus.textContent = `Calibration storage unavailable: ${error.message}`;
    calibrationProgressBar.value = 0;
    calibrationProgressLabel.textContent = 'Calibration progress could not be loaded.';
    u1Status.textContent = `Calibration storage error: ${error.message} Manual word selection remains available.`;
    return null;
  }
}

async function loadSamplesByGloss() {
  const all = await getAllSamples();
  const map = new Map();
  const curatedGlosses = new Set(glossList());
  for (const sample of all) {
    if (!sample || typeof sample !== 'object') continue;
    if (!curatedGlosses.has(sample.gloss) || !isValidLandmarks(sample.landmarks)) continue;
    if (!map.has(sample.gloss)) map.set(sample.gloss, []);
    map.get(sample.gloss).push(sample.landmarks);
  }
  for (const [gloss, samples] of map) {
    if (samples.length < SAMPLES_PER_WORD) map.delete(gloss);
    else map.set(gloss, samples.slice(0, SAMPLES_PER_WORD));
  }
  samplesByGloss = map;
  return map;
}

function isValidLandmarks(landmarks) {
  return Array.isArray(landmarks)
    && landmarks.length === LANDMARK_COUNT
    && landmarks.every(point => Array.isArray(point)
      && point.length === 3
      && point.every(Number.isFinite));
}

function isValidSampleForGloss(sample, gloss) {
  return Boolean(sample)
    && sample.gloss === gloss
    && isValidLandmarks(sample.landmarks);
}

function ensureRecognitionEngine() {
  if (!recognitionEnginePromise) {
    recognitionEnginePromise = import('./hand-recognition.js').catch(error => {
      recognitionEnginePromise = null;
      throw error;
    });
  }
  return recognitionEnginePromise;
}

async function startCamera() {
  try {
    mediaStream = await cameraController.start();
    return mediaStream;
  } catch (error) {
    startCameraButton.disabled = false;
    throw new Error(cameraErrorMessage(error, window.isSecureContext !== false));
  }
}

function stopCamera() {
  cameraController.stop();
}

function renderSuggestions(candidates) {
  const signature = candidates.map(({ gloss, dist }) => `${gloss}:${dist.toFixed(3)}`).join('|');
  if (signature === lastCandidateSignature) return;
  lastCandidateSignature = signature;
  u1Suggestions.innerHTML = '';
  for (const { gloss, dist } of candidates) {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.textContent = `${gloss} · distance ${dist.toFixed(3)}`;
    chip.setAttribute('aria-label', `Select candidate ${gloss}, match distance ${dist.toFixed(3)}. This is not a probability.`);
    chip.addEventListener('click', () => {
      u1ManualWordSelect.value = gloss;
      u1Status.textContent = `Selected ${gloss} from suggestions. Press "Use this word" to confirm.`;
    });
    u1Suggestions.append(chip);
  }
}

async function startLiveRecognition() {
  if (!recognitionRequested || !mediaStream || activePanel !== 'u1' || stopDetectionLoop || recognitionStartPromise) return recognitionStartPromise;
  const generation = ++recognitionGeneration;
  const isCurrent = () => generation === recognitionGeneration
    && recognitionRequested
    && Boolean(mediaStream)
    && activePanel === 'u1';
  const pendingStart = (async () => {
    try {
      u1Status.textContent = 'Camera preview active. Loading calibration samples…';
      await loadSamplesByGloss();
      if (!isCurrent()) return;
      if (!samplesByGloss.size) {
        u1Status.textContent = 'Camera active, no calibrated words yet. Record five reference samples for a word, or choose one manually.';
        return;
      }

      u1Status.textContent = 'Camera preview active. Loading the hand-recognition model…';
      const engine = await ensureRecognitionEngine();
      await engine.initHandLandmarker();
      if (!isCurrent()) return;

      const calibratedGlosses = new Set(samplesByGloss.keys());
      const smoother = engine.createSmoother((gloss, dist) => {
        if (!calibratedGlosses.has(gloss)) return;
        u1ManualWordSelect.value = gloss;
        u1Status.textContent = `Confirmed candidate: ${gloss}. Match distance ${dist.toFixed(3)} (threshold ≤ ${engine.MATCH_DISTANCE_THRESHOLD.toFixed(3)}; not a probability). Press “Use this word” to send it, or choose another word.`;
      });

      lastRecognitionStatus = '';
      u1Status.textContent = 'Recognition running. Hold a calibrated hand pose steady in the camera view.';
      stopDetectionLoop = engine.startDetectionLoop(sharedCameraVideo, normalized => {
        if (!normalized) {
          renderSuggestions([]);
          smoother(null);
          if (lastRecognitionStatus !== 'no-hand') {
            lastRecognitionStatus = 'no-hand';
            u1Status.textContent = 'Recognition running. No clear hand detected — place one hand fully in view.';
          }
          return;
        }

        const { candidates, best } = engine.matchAgainstSamples(normalized, samplesByGloss);
        const eligibleCandidates = candidates.filter(candidate =>
          candidate.dist <= engine.MATCH_DISTANCE_THRESHOLD && calibratedGlosses.has(candidate.gloss));
        renderSuggestions(eligibleCandidates);
        smoother(best && calibratedGlosses.has(best.gloss) ? best : null);
        if (!best) {
          if (lastRecognitionStatus !== 'no-match') {
            lastRecognitionStatus = 'no-match';
            u1Status.textContent = 'Hand detected, but no calibrated pose is within the matcher threshold. Adjust the pose or use manual selection.';
          }
          return;
        }
        if (lastRecognitionStatus !== `candidate:${best.gloss}`) {
          lastRecognitionStatus = `candidate:${best.gloss}`;
          u1Status.textContent = `Candidate: ${best.gloss}. Match distance ${best.dist.toFixed(3)} (threshold ≤ ${engine.MATCH_DISTANCE_THRESHOLD.toFixed(3)}; not a probability). Hold steady for confirmation.`;
        }
      }, error => {
        stopDetectionLoop = null;
        renderSuggestions([]);
            u1Status.textContent = `Recognition stopped because frame processing failed: ${error.message}. Press Start camera to retry or use manual selection.`;
      });
    } catch (error) {
      stopDetectionLoop = null;
      u1Status.textContent = `Recognition unavailable: ${error.message}. Manual word selection remains available.`;
    }
  })().finally(() => {
    if (recognitionStartPromise === pendingStart) recognitionStartPromise = null;
  });
  recognitionStartPromise = pendingStart;
  return pendingStart;
}

function setActivePanel(panel) {
  activePanel = panel;
  toggleU1.classList.toggle('is-active', panel === 'u1');
  toggleU1.setAttribute('aria-pressed', String(panel === 'u1'));
  toggleU2.classList.toggle('is-active', panel === 'u2');
  toggleU2.setAttribute('aria-pressed', String(panel === 'u2'));
  panelU1.classList.toggle('is-active', panel === 'u1');
  panelU2.classList.toggle('is-active', panel === 'u2');

  if (panel === 'u2') {
    stopCamera();
    u1Status.textContent = 'Camera stopped while U2 is active.';
    u2Status.textContent = 'Type or speak a reply in your language.';
    return;
  }

  if (u2MicButton.getAttribute('aria-pressed') === 'true') {
    u2MicButton.click();
    u2Status.textContent = 'Stopped the U2 microphone before returning to camera practice.';
  }
  u2Status.textContent = 'Waiting — switch back to U2 to reply.';
  u1Status.textContent = mediaStream
    ? 'U1 selected. Camera preview remains active.'
    : 'U1 selected. Press Start camera when you are ready.';
}

function appendPracticeTurn(role, node) {
  const msg = document.createElement('article');
  msg.className = role === 'u1' ? 'msg msg-user' : 'msg msg-assistant';
  msg.append(node);
  practiceTranscript.append(msg);
  requestAnimationFrame(() => {
    practiceTranscript.scrollTo({ top: practiceTranscript.scrollHeight, behavior: 'smooth' });
  });
}

function handleU1Word(gloss) {
  if (!gloss) {
    u1Status.textContent = 'Pick a recognized or manual word first.';
    return;
  }
  const langCode = u2LanguageSelect.value.split('-')[0];
  const alias = getAliasForLanguage(gloss, langCode) || gloss;

  const wrap = document.createElement('div');
  const label = document.createElement('p');
  label.className = 'msg-text';
  label.textContent = alias;
  const sub = document.createElement('p');
  sub.className = 'msg-note';
  sub.textContent = `U1 signed: ${gloss}`;
  wrap.append(label, sub);
  appendPracticeTurn('u1', wrap);

  u1Status.textContent = `Sent "${gloss}" to U2.`;
  u1ManualWordSelect.value = '';
  u1Suggestions.innerHTML = '';
}

function handleU2Reply() {
  if (u2MicButton.getAttribute('aria-pressed') === 'true') {
    u2MicButton.click();
    u2Status.textContent = 'Stopping the microphone. Press Send again when transcription is finished.';
    return;
  }

  const message = u2TextInput.value.trim();
  if (!message) {
    u2Status.textContent = 'Type or speak a reply first.';
    return;
  }
  const signLookups = findSignLookups(message);
  const reply = document.createElement('p');
  reply.className = 'msg-text';
  reply.textContent = message;
  const cards = document.createElement('div');
  cards.className = 'msg-cards';
  cards.append(...signLookups.map(createSignCard));
  const response = document.createElement('div');
  response.append(reply, cards);
  appendPracticeTurn('u2', response);

  u2Status.textContent = `${signLookups.length} ISL ${signLookups.length === 1 ? 'lookup' : 'lookups'} shown to U1.`;
  u2TextInput.value = '';
}

// Calibration dialog

async function openCalibrationDialog() {
  const generation = ++calibrationGeneration;
  try {
    recognitionRequested = false;
    recognitionGeneration += 1;
    recognitionStartPromise = null;
    if (stopDetectionLoop) { stopDetectionLoop(); stopDetectionLoop = null; }
    latestCalibrationLandmarks = null;
    latestCalibrationDetectionAt = 0;
    calibrationCameraStatus.textContent = 'Starting camera...';
    await startCamera();
    calibrationVideo.muted = true;
    calibrationVideo.playsInline = true;
    calibrationVideo.srcObject = mediaStream;
    await waitForVideoReady(calibrationVideo);
    await calibrationVideo.play();
    if (generation !== calibrationGeneration) return;
    calibrationDialog.showModal();
    const status = await refreshCalibrationStatus();
    if (!status) {
      calibrationWordList.textContent = 'Calibration storage is unavailable. You can still use manual word selection.';
      calibrationCapture.hidden = true;
      calibrationCameraStatus.textContent = 'Calibration cannot continue until local browser storage is available.';
      return;
    }
    renderCalibrationWords(status);
    calibrationCapture.hidden = true;
    calibrationCameraStatus.textContent = 'Camera ready. Select a word to begin calibration.';
  } catch (error) {
    calibrationStatus.textContent = error.message;
    calibrationCameraStatus.textContent = `Camera or model error: ${error.message}`;
    u1Status.textContent = `${error.message} Manual word selection remains available.`;
  }
}

function renderCalibrationWords(status) {
  calibrationWordList.replaceChildren();
  for (const { gloss, count } of status) {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.gloss = gloss;
    button.textContent = `${gloss} · ${Math.min(count, SAMPLES_PER_WORD)}/${SAMPLES_PER_WORD}${count >= SAMPLES_PER_WORD ? ' ✓' : ' · uncalibrated'}`;
    button.classList.toggle('is-calibrated', count >= SAMPLES_PER_WORD);
    button.classList.toggle('is-selected', gloss === currentCalibrationGloss);
    button.setAttribute('aria-pressed', String(gloss === currentCalibrationGloss));
    button.setAttribute('aria-label', `${gloss}, ${Math.min(count, SAMPLES_PER_WORD)} of ${SAMPLES_PER_WORD} samples`);
    button.disabled = captureInProgress || calibrationSelectionLoading;
    calibrationWordList.append(button);
  }
}

async function selectCalibrationWord(gloss) {
  if (!glossList().includes(gloss)) {
    calibrationCameraStatus.textContent = 'Choose a curated word from the list.';
    return;
  }
  currentCalibrationGloss = gloss;
  const generation = calibrationGeneration;
  const isCurrentSelection = () => generation === calibrationGeneration && calibrationDialog.open;
  latestCalibrationLandmarks = null;
  latestCalibrationDetectionAt = 0;
  calibrationSelectedWord.textContent = `Selected word: ${gloss}`;
  calibrationSelectionLoading = true;
  recognitionGeneration += 1;
  recognitionStartPromise = null;
  calibrationWordList.querySelectorAll('button').forEach(button => { button.disabled = true; });
  calibrationCapture.hidden = false;
  calibrationCapture.scrollIntoView({ block: 'nearest' });
  captureSampleButton.disabled = true;
  if (stopDetectionLoop) { stopDetectionLoop(); stopDetectionLoop = null; }
  if (stopCalibrationDetectionLoop) { stopCalibrationDetectionLoop(); stopCalibrationDetectionLoop = null; }
  calibrationCameraStatus.textContent = `Loading hand detection for ${gloss}...`;

  try {
    const existing = await getAllSamples();
    if (!isCurrentSelection()) return;
    const count = existing.filter(sample => isValidSampleForGloss(sample, gloss)).length;
    updateCalibrationProgress(count);
    calibrationVideo.muted = true;
    calibrationVideo.playsInline = true;
    calibrationVideo.srcObject = mediaStream;
    await waitForVideoReady(calibrationVideo);
    await calibrationVideo.play();
    const engine = await ensureRecognitionEngine();
    await engine.initHandLandmarker();
    if (!isCurrentSelection() || currentCalibrationGloss !== gloss) return;
    calibrationCameraStatus.textContent = count >= SAMPLES_PER_WORD
      ? `${gloss} is calibrated. Clear its samples below to record a fresh set.`
      : `Hand detection ready. Position one hand fully in view and hold ${gloss} steadily.`;
    captureSampleButton.disabled = count >= SAMPLES_PER_WORD;
    stopCalibrationDetectionLoop = engine.startDetectionLoop(calibrationVideo, normalized => {
      latestCalibrationLandmarks = isValidLandmarks(normalized) ? normalized : null;
      latestCalibrationDetectionAt = latestCalibrationLandmarks ? performance.now() : 0;
      if (!currentCalibrationGloss || captureInProgress) return;
      calibrationCameraStatus.textContent = normalized
        ? `Hand detected. Hold ${currentCalibrationGloss} steady, then capture a sample.`
        : 'Show your hand. No clear hand detected; keep one hand fully in the preview.';
    }, error => {
      stopCalibrationDetectionLoop = null;
      latestCalibrationLandmarks = null;
      latestCalibrationDetectionAt = 0;
      calibrationCameraStatus.textContent = `Live hand detection stopped: ${error.message}. Retry selecting the word.`;
    });
  } catch (error) {
    captureSampleButton.disabled = true;
    calibrationCameraStatus.textContent = `Calibration could not start: ${error.message}. Camera preview and manual selection remain available.`;
  } finally {
    calibrationSelectionLoading = false;
    calibrationWordList.querySelectorAll('button').forEach(button => { button.disabled = false; });
  }
  if (!isCurrentSelection() || currentCalibrationGloss !== gloss) return;
  const status = await refreshCalibrationStatus();
  if (status) renderCalibrationWords(status);
}

function updateCalibrationProgress(count) {
  const progress = Math.min(count, SAMPLES_PER_WORD);
  calibrationProgress.textContent = `Samples captured: ${progress} / ${SAMPLES_PER_WORD}${progress === SAMPLES_PER_WORD ? ' — calibration complete.' : ''}`;
}

async function captureSample() {
  if (!currentCalibrationGloss || captureInProgress) return;
  captureInProgress = true;
  captureSampleButton.disabled = true;
  calibrationWordList.querySelectorAll('button').forEach(button => { button.disabled = true; });
  try {
    const gloss = currentCalibrationGloss;
    const existing = await getAllSamples();
    const count = existing.filter(sample => isValidSampleForGloss(sample, gloss)).length;
    if (count >= SAMPLES_PER_WORD) {
      updateCalibrationProgress(count);
      calibrationCameraStatus.textContent = `${gloss} already has five valid samples. Clear the set to retake it.`;
      return;
    }
    const landmarks = latestCalibrationLandmarks;
    const detectionAge = performance.now() - latestCalibrationDetectionAt;
    if (!landmarks || detectionAge < 0 || detectionAge > 500) {
      calibrationCameraStatus.textContent = 'No hand detected. Show one hand clearly and wait for “Hand detected” before capturing.';
      return;
    }
    if (!isValidLandmarks(landmarks)) {
      calibrationCameraStatus.textContent = 'The hand pose is incomplete or invalid. Adjust your hand and try again.';
      return;
    }
    await addSample(gloss, landmarks);
    const updated = await getAllSamples();
    const nextCount = updated.filter(sample => isValidSampleForGloss(sample, gloss)).length;
    updateCalibrationProgress(nextCount);
    const status = await refreshCalibrationStatus();
    if (status) renderCalibrationWords(status);
    calibrationCameraStatus.textContent = nextCount >= SAMPLES_PER_WORD
      ? `Calibration complete: five valid ${gloss} samples saved on this device.`
      : `Sample captured successfully (${nextCount}/${SAMPLES_PER_WORD}). Hold the same sign steadily; small natural variations are useful.`;
  } catch (error) {
    calibrationCameraStatus.textContent = `Could not save this sample: ${error.message}. No camera image or video was stored.`;
  } finally {
    captureInProgress = false;
    const count = await getAllSamples().then(all =>
      all.filter(sample => isValidSampleForGloss(sample, currentCalibrationGloss)).length
    ).catch(() => 0);
    captureSampleButton.disabled = !currentCalibrationGloss || count >= SAMPLES_PER_WORD;
    calibrationWordList.querySelectorAll('button').forEach(button => { button.disabled = false; });
  }
}

async function clearSelectedCalibration() {
  if (!currentCalibrationGloss || captureInProgress) return;
  const gloss = currentCalibrationGloss;
  if (!window.confirm(`Clear all saved calibration samples for ${gloss}? This cannot be undone.`)) return;
  captureSampleButton.disabled = true;
  clearCalibrationButton.disabled = true;
  calibrationWordList.querySelectorAll('button').forEach(button => { button.disabled = true; });
  try {
    await clearSamples(gloss);
    updateCalibrationProgress(0);
    calibrationCameraStatus.textContent = `Samples for ${gloss} cleared. Hold the sign and capture five new samples.`;
    const status = await refreshCalibrationStatus();
    if (status) renderCalibrationWords(status);
    await loadSamplesByGloss();
  } catch (error) {
    calibrationCameraStatus.textContent = `Could not clear samples for ${gloss}: ${error.message}`;
  } finally {
    clearCalibrationButton.disabled = false;
    captureSampleButton.disabled = false;
    calibrationWordList.querySelectorAll('button').forEach(button => { button.disabled = false; });
  }
}

function closeCalibrationDialog() {
  if (calibrationDialog.open) calibrationDialog.close();
}

function cleanupCalibrationDialog() {
  calibrationGeneration += 1;
  if (stopCalibrationDetectionLoop) { stopCalibrationDetectionLoop(); stopCalibrationDetectionLoop = null; }
  calibrationVideo.pause();
  calibrationVideo.srcObject = null;
  currentCalibrationGloss = null;
  latestCalibrationLandmarks = null;
  latestCalibrationDetectionAt = 0;
  recognitionRequested = false;
  stopCamera();
  refreshCalibrationStatus();
}

// Wiring

function openPracticeQuiz(event) {
  practiceReturnFocus = event?.currentTarget || null;
  hero.hidden = true;
  chat.hidden = true;
  learningMode.hidden = true;
  practiceMode.hidden = false;
  startQuiz();
  activatePracticeTab('quiz');
  document.querySelector('#practice-title').focus({ preventScroll: true });
  const behavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
  practiceMode.scrollIntoView({ behavior, block: 'start', inline: 'nearest' });
}

let practiceReturnFocus = null;

practiceModeButton.addEventListener('click', openPracticeQuiz);
quizLaunchButton.addEventListener('click', openPracticeQuiz);

practiceExitButton.addEventListener('click', () => {
  stopCamera();
  u1Status.textContent = 'Camera stopped.';
  practiceMode.hidden = true;
  hero.hidden = false;
  chat.hidden = false;
  const focusTarget = practiceReturnFocus?.closest('[hidden]') ? practiceModeButton : practiceReturnFocus;
  focusTarget?.focus({ preventScroll: true });
  window.scrollTo({ left: 0, behavior: 'instant' });
});

quizTab.addEventListener('click', () => activatePracticeTab('quiz'));
conversationTab.addEventListener('click', () => activatePracticeTab('conversation'));
practiceTabList.addEventListener('keydown', event => {
  const tabs = [quizTab, conversationTab];
  const currentIndex = tabs.indexOf(event.target.closest('[role="tab"]'));
  if (currentIndex === -1) return;

  let nextIndex;
  if (event.key === 'ArrowRight') nextIndex = (currentIndex + 1) % tabs.length;
  else if (event.key === 'ArrowLeft') nextIndex = (currentIndex + tabs.length - 1) % tabs.length;
  else if (event.key === 'Home') nextIndex = 0;
  else if (event.key === 'End') nextIndex = tabs.length - 1;
  else return;

  event.preventDefault();
  tabs[nextIndex].focus();
  activatePracticeTab(nextIndex === 0 ? 'quiz' : 'conversation');
});
quizNextButton.addEventListener('click', () => {
  if (quizQuestionIndex === QUIZ_LENGTH - 1) {
    finishQuiz();
    return;
  }
  quizQuestionIndex += 1;
  renderQuizQuestion();
});
quizRestartButton.addEventListener('click', startQuiz);

toggleU1.addEventListener('click', () => setActivePanel('u1'));
toggleU2.addEventListener('click', () => setActivePanel('u2'));

startCameraButton.addEventListener('click', async () => {
  setActivePanel('u1');
  recognitionRequested = true;
  try {
    await startCamera();
    await startLiveRecognition();
  } catch (error) {
    recognitionRequested = false;
    u1Status.textContent = `${error.message} Manual word selection remains available.`;
  }
});

u1UseWordButton.addEventListener('click', () => handleU1Word(u1ManualWordSelect.value));

u2SendButton.addEventListener('click', handleU2Reply);
u2TextInput.addEventListener('keydown', event => {
  if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') handleU2Reply();
});
u2MicButton.addEventListener('click', () => {
  if (u2MicButton.getAttribute('aria-pressed') !== 'true' && (activePanel !== 'u2' || mediaStream)) {
    setActivePanel('u2');
  }
  startListening({
    input: u2TextInput,
    micButton: u2MicButton,
    micLabel: u2MicLabel,
    replayButton: u2ReplayAudioButton,
    languageSelect: u2LanguageSelect,
    statusEl: u2Status,
  });
});
u2ReplayAudioButton.addEventListener('click', () => replaySpeechAudio(u2TextInput, u2Status));
u2ClearTextButton.addEventListener('click', () => clearSpeechInput({
  input: u2TextInput,
  micButton: u2MicButton,
  micLabel: u2MicLabel,
  replayButton: u2ReplayAudioButton,
  statusEl: u2Status,
}));

calibrateButton.addEventListener('click', openCalibrationDialog);
calibrationCloseButton.addEventListener('click', closeCalibrationDialog);
calibrationDialog.addEventListener('close', cleanupCalibrationDialog);
calibrationWordList.addEventListener('click', event => {
  const button = event.target?.closest?.('button[data-gloss]');
  if (!button || button.disabled) return;
  selectCalibrationWord(button.dataset.gloss);
});
captureSampleButton.addEventListener('click', captureSample);
clearCalibrationButton.addEventListener('click', clearSelectedCalibration);

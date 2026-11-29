# Speech input and output device checks

**Current result: NOT TESTED on a normal physical device.** The prior headless Chrome run could not produce audible speech and speech recognition ended with `audio-capture`. A test double only confirmed that the Speak message control calls Web Speech with the draft and selected language; it did not test sound.

## Set up a local test

1. Open PowerShell in the isolated `signbridge-restoration-work-20261129` directory.
2. Start a local HTTP server with `python -m http.server 8769 --bind 127.0.0.1`.
3. Open `http://127.0.0.1:8769/` in the browser under test. Do not use `file://`; microphone permission requires a secure context such as localhost or HTTPS.
4. Record the device/OS, browser and version, language, microphone, speaker/headphones, and the test date. Do not record private speech.

## Text-to-speech

- **NOT TESTED** - With a draft such as “Hello, please help me,” select English and press **Speak message**. Confirm audible speech begins, uses the selected language, and stops or completes without unexpectedly sending a lookup.
- **NOT TESTED** - Repeat with each language the device/browser offers. Record unavailable voices or incorrect language pronunciation; do not infer language support from the selector alone.
- **NOT TESTED** - Clear the draft. Confirm **Speak message** is disabled. Type again and keyboard-activate the button with Enter/Space.
- **NOT TESTED** - In a test browser where either `speechSynthesis` or `SpeechSynthesisUtterance` is absent, activate Speak message and confirm the live status says: “Text-to-speech is unavailable in this browser. You can still send the message for sign lookup.”
- **NOT TESTED** - If the speech engine raises an error, confirm the live status says: “The message could not be spoken. You can still send it for sign lookup.”
- **NOT TESTED** - Confirm the completion status is announced and the draft remains available for editing or Send.

## Speech recognition

- **NOT TESTED** - Check capability in DevTools: `Boolean(window.SpeechRecognition || window.webkitSpeechRecognition)`. If false, press **Start microphone** and confirm the fallback says: “Live speech recognition is not available in this browser. Please type your message.”
- **NOT TESTED** - With a real microphone connected, grant the site microphone permission, press **Start microphone**, speak a short phrase in the selected language, and confirm recognized words appear in the message field. Stop listening, edit the transcript, then use Send. Recognition quality and spelling must be judged by the tester.
- **NOT TESTED** - Reset the site's microphone permission, deny the prompt, and press Start microphone. Confirm the polite live status says: “Microphone permission was denied. Allow microphone access in your browser settings, or type your message.” Confirm typing and Send still work.
- **NOT TESTED** - Grant permission but remain silent. Confirm the “No speech was detected. Try again and speak clearly.” message appears and typing remains available.
- **NOT TESTED** - Repeat with a temporarily unavailable/disconnected microphone. Record the browser error and confirm the app exposes an understandable status rather than silently losing the message.
- **NOT TESTED** - Repeat in Practice conversation for U2; check its language selector, microphone status, transcript ordering, replay control, and permission-denied fallback.

## Recording results

For each row record: **PASS / FAIL / BLOCKED / NOT TESTED**, device/OS, browser/version, selected language, exact observed message, and a short non-private note. Keep all cases NOT TESTED until run on the physical device. A simulated browser API is useful for code-path checks but is not evidence of audible speech or real transcription.

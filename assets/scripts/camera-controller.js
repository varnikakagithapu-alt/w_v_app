export function waitForVideoReady(video) {
  if (video.readyState >= 2 && video.videoWidth > 0 && video.videoHeight > 0) return Promise.resolve();

  return new Promise((resolve, reject) => {
    let timeout;
    const finish = error => {
      if (timeout !== undefined) clearTimeout(timeout);
      video.removeEventListener('loadedmetadata', checkReady);
      video.removeEventListener('canplay', checkReady);
      video.removeEventListener('error', onError);
      if (error) reject(error);
      else resolve();
    };
    const checkReady = () => {
      if (video.readyState >= 2 && video.videoWidth > 0 && video.videoHeight > 0) finish();
    };
    const onError = () => finish(new Error('The browser could not decode camera video.'));
    timeout = setTimeout(() => finish(new Error('Timed out waiting for camera video to become ready.')), 10000);
    video.addEventListener('loadedmetadata', checkReady);
    video.addEventListener('canplay', checkReady);
    video.addEventListener('error', onError);
    checkReady();
  });
}

export function cameraErrorMessage(error, secureContext = true) {
  if (error?.name === 'NotAllowedError' || error?.name === 'SecurityError') {
    return 'Camera permission was denied or blocked. Allow camera access for this site, then try again.';
  }
  if (error?.name === 'NotFoundError' || error?.name === 'DevicesNotFoundError') {
    return 'No camera was found. Connect a camera or use manual word selection.';
  }
  if (error?.name === 'NotReadableError' || error?.name === 'TrackStartError') {
    return 'The camera is already in use or could not start. Close other camera apps and try again.';
  }
  if (error?.name === 'OverconstrainedError') {
    return 'This camera cannot satisfy the requested video settings. Try another camera or browser.';
  }
  if (error?.name === 'AbortError') return 'Camera startup was interrupted. Please try again.';
  if (!secureContext || error?.name === 'TypeError') {
    return 'Camera access requires a secure context such as HTTPS or localhost.';
  }
  return `Camera could not start: ${error?.message || 'an unexpected error occurred'}.`;
}

export function createCameraController({ mediaDevices, video, preview, onPermissionRequested, onReady, onStopped }) {
  let stream = null;
  let startPromise = null;
  let generation = 0;

  function detach() {
    video.pause();
    video.srcObject = null;
    preview.hidden = true;
  }

  async function start() {
    if (stream) return stream;
    if (startPromise) return startPromise;
    if (!mediaDevices || typeof mediaDevices.getUserMedia !== 'function') {
      throw new Error('Camera access is unsupported in this browser.');
    }

    const currentGeneration = ++generation;
    onPermissionRequested?.();
    startPromise = (async () => {
      const acquiredStream = await mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'user' } },
        audio: false,
      });
      if (currentGeneration !== generation) {
        acquiredStream.getTracks().forEach(track => track.stop());
        throw new Error('Camera startup was cancelled.');
      }

      stream = acquiredStream;
      video.muted = true;
      video.playsInline = true;
      video.srcObject = acquiredStream;
      preview.hidden = false;
      try {
        await waitForVideoReady(video);
        await video.play();
        if (!video.videoWidth || !video.videoHeight) {
          throw new Error('The camera started but returned no video frames.');
        }
      } catch (error) {
        stop();
        throw error;
      }

      acquiredStream.getVideoTracks().forEach(track => {
        track.addEventListener('ended', () => {
          if (stream !== acquiredStream) return;
          stop('ended');
        }, { once: true });
      });
      onReady?.();
      return acquiredStream;
    })().catch(error => {
      if (currentGeneration === generation) {
        stream = null;
        detach();
      }
      throw error;
    }).finally(() => {
      startPromise = null;
    });
    return startPromise;
  }

  function stop(reason = 'stopped') {
    generation += 1;
    const activeStream = stream;
    stream = null;
    if (activeStream) activeStream.getTracks().forEach(track => track.stop());
    detach();
    onStopped?.(reason);
  }

  return {
    start,
    stop,
    get stream() {
      return stream;
    },
  };
}

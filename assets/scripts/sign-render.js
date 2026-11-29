/*
 * Shared sign-result rendering: builds the DOM cards shown for a lookup
 * result (video preview / fingerspelling tiles / search fallback). Used by
 * both the main chat flow (app.js) and practice mode (practice.js).
 */
import { officialSearch } from './sign-lookup.js';
import { driveVideoPreviewUrl, driveVideoSourceUrl } from './video-source.js';

const PREVIEW_TIMEOUT_MS = 15000;

function createPreviewFrame(sign) {
  const wrap = document.createElement('div');
  wrap.className = 'sign-preview';

  const status = document.createElement('p');
  status.className = 'sign-preview-status';
  status.setAttribute('role', 'status');
  status.setAttribute('aria-live', 'polite');
  status.textContent = sign.driveVideoId
    ? 'Loading Google Drive ISL video preview…'
    : sign.fallback
      ? 'Loading official dictionary search…'
      : 'Loading official ISL preview…';

  const frame = document.createElement('iframe');
  frame.className = 'sign-preview-frame';
  frame.src = sign.driveVideoId
    ? driveVideoPreviewUrl(sign.driveVideoId)
    : officialSearch(sign.gloss);
  frame.loading = 'lazy';
  frame.title = sign.driveVideoId
    ? `Google Drive ISL sign video preview for ${sign.gloss}`
    : sign.fallback
      ? `Official ISLRTC dictionary search for ${sign.gloss}`
      : `Official ISLRTC preview for ${sign.gloss}`;
  frame.referrerPolicy = 'no-referrer';
  frame.allow = 'autoplay; fullscreen; picture-in-picture';
  frame.allowFullscreen = true;
  frame.hidden = true;

  let settled = false;
  const timeout = setTimeout(() => {
    if (settled) return;
    settled = true;
    frame.remove();
    status.textContent = sign.driveVideoId
      ? 'The Google Drive preview did not load in time. Use the source link or dictionary search below.'
      : sign.fallback
        ? 'The official dictionary search did not load in time. Use the search link below to continue.'
        : 'The official preview did not load in time. Use the source link below to continue.';
  }, PREVIEW_TIMEOUT_MS);

  frame.addEventListener('load', () => {
    if (settled) return;
    settled = true;
    clearTimeout(timeout);
    frame.hidden = false;
    // Cross-origin frame load does not confirm that its nested video is playing.
    status.textContent = sign.fallback
      ? 'Official dictionary search page loaded. If it stays blank or loading, use the search link below.'
      : 'Preview page loaded. If it stays blank or loading, use the source link below.';
  });

  frame.addEventListener('error', () => {
    if (settled) return;
    settled = true;
    clearTimeout(timeout);
    frame.remove();
    status.textContent = sign.driveVideoId
      ? 'The Google Drive preview could not be loaded. Use the source link or dictionary search below.'
      : sign.fallback
        ? 'The official dictionary search could not be loaded. Use the search link below to continue.'
        : 'The official preview could not be loaded. Use the source link below to continue.';
  });

  wrap.append(status, frame);
  return wrap;
}

function createFingerspellCard(entry, index) {
  const card = document.createElement('article');
  const number = document.createElement('span');
  const title = document.createElement('h3');
  const description = document.createElement('p');
  const row = document.createElement('div');
  const link = document.createElement('a');

  card.className = 'sign-card';
  number.className = 'card-number';
  number.textContent = `SIGN ${String(index + 1).padStart(2, '0')}`;
  title.textContent = entry.word.toUpperCase();
  description.textContent = 'No curated whole-word match. Spelled letter-by-letter using an unverified public ISL alphabet dataset — not an official standard.';

  row.className = 'fingerspell-row';
  for (const { letter, available, src } of entry.letters) {
    const tile = document.createElement('div');
    tile.className = 'fingerspell-tile';
    if (available) {
      const img = document.createElement('img');
      img.src = src;
      img.alt = `ISL fingerspelling hand shape for the letter ${letter.toUpperCase()}`;
      img.loading = 'lazy';
      tile.append(img);
    } else {
      tile.classList.add('fingerspell-tile-missing');
    }
    const label = document.createElement('span');
    label.textContent = letter.toUpperCase();
    tile.append(label);
    row.append(tile);
  }

  link.className = 'source-link';
  link.href = officialSearch(entry.word);
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.textContent = 'Search official ISLRTC dictionary ↗';

  card.append(number, title, description, row, link);
  return card;
}

export function createSignCard(sign, index) {
  if (sign.kind === 'fingerspell') return createFingerspellCard(sign, index);

  const card = document.createElement('article');
  const number = document.createElement('span');
  const title = document.createElement('h3');
  const description = document.createElement('p');
  const link = document.createElement('a');
  const favoriteButton = document.createElement('button');

  card.className = 'sign-card';
  number.className = 'card-number';
  number.textContent = `SIGN ${String(index + 1).padStart(2, '0')}`;
  title.textContent = sign.gloss;
  description.textContent = sign.fallback
    ? 'No curated match yet. Use the official search to find the closest ISL sign or fingerspelling.'
    : sign.kind === 'fuzzy'
      ? `Closest match to "${sign.matchedWord}". ${sign.category}`
      : sign.category;
  link.className = 'source-link';
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  if (sign.driveVideoId) {
    link.href = driveVideoSourceUrl(sign.driveVideoId);
    link.textContent = 'Open Google Drive source (access may vary) ↗';
  } else {
    link.href = officialSearch(sign.gloss);
    link.textContent = 'Search official ISLRTC dictionary ↗';
  }

  card.append(number, title, createPreviewFrame(sign), description);

  if (sign.kind === 'match' || sign.kind === 'fuzzy' || sign.kind === 'search') {
    favoriteButton.className = 'favorite-toggle';
    favoriteButton.type = 'button';
    favoriteButton.dataset.favoriteGloss = sign.gloss;
    favoriteButton.setAttribute('aria-pressed', 'false');
    favoriteButton.setAttribute('aria-label', `Save ${sign.gloss} to My Signs`);
    favoriteButton.textContent = '☆ Save to My Signs';
    card.append(favoriteButton);
  }

  card.append(link);

  if (sign.driveVideoId) {
    const dictionaryLink = document.createElement('a');
    dictionaryLink.className = 'source-link';
    dictionaryLink.href = officialSearch(sign.gloss);
    dictionaryLink.target = '_blank';
    dictionaryLink.rel = 'noopener noreferrer';
    dictionaryLink.textContent = `Search official ISLRTC dictionary for ${sign.gloss} ↗`;
    card.append(dictionaryLink);

    const note = document.createElement('p');
    note.className = 'sign-card-note';
    note.textContent = sign.driveSource === 'islrtc'
      ? 'Project metadata labels this as an ISLRTC 300 video; sign accuracy has not been independently reviewed.'
      : 'Community-shared video, not the official ISLRTC source; sign accuracy has not been independently reviewed.';
    card.append(note);
  }

  return card;
}

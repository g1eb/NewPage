// Background: a random photo (Lorem Picsum, no API key), a built-in gradient, or the user's own picture.
// The gradient is always painted underneath, so there is never a blank screen while a photo loads.

import { state, update } from './store.js';
import { blobs, shrinkImage } from './idb.js';
import { $, h, toast } from './ui.js';

export const PRESETS = {
  dusk:    'linear-gradient(160deg, #1b2440 0%, #4a3368 45%, #c0607a 80%, #f2a65a 100%)',
  aurora:  'linear-gradient(200deg, #06141f 0%, #0e3b4a 40%, #1f8a70 75%, #9be3b0 100%)',
  ocean:   'linear-gradient(180deg, #0b1d3a 0%, #14457a 50%, #3f9ec9 100%)',
  forest:  'linear-gradient(170deg, #0f1f17 0%, #1f4a35 55%, #7aa35c 100%)',
  sand:    'linear-gradient(165deg, #f3e3c8 0%, #e2b98c 50%, #c0785a 100%)',
  mist:    'linear-gradient(180deg, #dfe6ee 0%, #b8c6d6 55%, #8496ad 100%)',
  ember:   'linear-gradient(150deg, #1a0f14 0%, #5c1f2b 50%, #d9603b 100%)',
  slate:   'linear-gradient(180deg, #16181d 0%, #2a2f3a 100%)',
};

const newSeed = () => Math.random().toString(36).slice(2, 10);
const today = () => new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD, local time

// Two fixed sizes keep URLs stable so the browser cache can serve repeat views instantly.
function size() {
  const px = Math.max(screen.width, screen.height) * Math.min(devicePixelRatio || 1, 2);
  return px > 2200 ? '2560/1440' : '1920/1080';
}
const photoUrl = (seed) => `https://picsum.photos/seed/${seed}/${size()}`;

let objectUrl;

function showPhoto(url) {
  const el = $('#bg-photo');
  const img = new Image();
  img.onload = () => {
    el.style.backgroundImage = `url("${url}")`;
    el.classList.add('on');
  };
  img.onerror = () => el.classList.remove('on'); // offline: the gradient stays
  img.src = url;
}

async function showCredit(seed) {
  const el = $('#credit');
  el.replaceChildren();
  try {
    const info = await (await fetch(`https://picsum.photos/seed/${seed}/info`)).json();
    if (seed !== state.background.current || state.background.mode !== 'random') return;
    const safe = /^https:\/\//.test(info.url || '');
    el.append('Photo: ', safe
      ? h('a', { href: info.url, target: '_blank', rel: 'noopener noreferrer' }, info.author)
      : info.author, ' / Unsplash');
  } catch { /* credit is best-effort */ }
}

/** Paint the background described by the current settings. */
export async function renderBackground() {
  const bg = state.background;
  const photo = $('#bg-photo');
  $('#bg').style.backgroundImage = PRESETS[bg.preset] || PRESETS.dusk;
  $('#bg-dim').style.opacity = bg.dim / 100;
  $('#shuffle-bg').hidden = bg.mode !== 'random';
  if (bg.mode !== 'random') $('#credit').replaceChildren();

  if (bg.mode === 'preset') {
    photo.classList.remove('on');
  } else if (bg.mode === 'upload') {
    const blob = await blobs.get('bg');
    if (!blob) return photo.classList.remove('on');
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    objectUrl = URL.createObjectURL(blob);
    showPhoto(objectUrl);
  } else {
    if (!bg.current) bg.current = newSeed();
    showPhoto(photoUrl(bg.current));
    showCredit(bg.current);
  }
}

// Download the next visit's photo now, so it is already cached when the next tab opens.
function prefetchNext() {
  const idle = window.requestIdleCallback || ((fn) => setTimeout(fn, 1500));
  idle(() => { new Image().src = photoUrl(state.background.next); });
}

/** Called once per page load: pick which photo this visit shows. */
export function initBackground() {
  const bg = state.background;
  if (bg.mode === 'random') {
    if (bg.refresh === 'daily') {
      state.background.current = 'day-' + today();
    } else {
      update('background-seed', (s) => {
        s.background.current = bg.next || newSeed();
        s.background.next = newSeed();
      });
      prefetchNext();
    }
  }
  renderBackground();

  $('#shuffle-bg').addEventListener('click', () => {
    update('background', (s) => {
      s.background.current = newSeed();
      s.background.next = newSeed();
    });
  });
}

export async function setUploadedBackground(file) {
  try {
    await blobs.set('bg', await shrinkImage(file, 2560));
    update('background', (s) => { s.background.mode = 'upload'; });
  } catch {
    toast('That picture could not be used. Try a JPG or PNG.');
  }
}

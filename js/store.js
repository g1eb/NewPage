// Settings live in localStorage (small, synchronous, available before first paint).
// Images live in IndexedDB (see idb.js).

export const KEY = 'new-page:v1';

const uid = () => Math.random().toString(36).slice(2, 10);

export const defaults = () => ({
  version: 1,
  firstRun: true,
  theme: 'auto',                    // auto | dark | light
  affirmations: true,
  background: {
    mode: 'random',                 // random | preset | upload
    refresh: 'visit',               // visit | daily
    preset: 'dusk',
    dim: 30,                        // percent
    current: null,                  // seed of the photo on screen
    next: null,                     // seed already prefetched for the next visit
  },
  clock: { timezone: 'auto', hour12: false, seconds: false },
  weather: { name: '', lat: null, lon: null, unit: 'f' },
  links: [
    { id: uid(), url: 'https://github.com', title: 'GitHub', desc: 'Code and pull requests', icon: false },
    { id: uid(), url: 'https://mail.google.com', title: 'Mail', desc: 'Inbox', icon: false },
    { id: uid(), url: 'https://calendar.google.com', title: 'Calendar', desc: 'Today and upcoming', icon: false },
    { id: uid(), url: 'https://en.wikipedia.org', title: 'Wikipedia', desc: 'Look something up', icon: false },
    { id: uid(), url: 'https://news.ycombinator.com', title: 'Hacker News', desc: 'Tech headlines', icon: false },
  ],
  notes: '',
  // Position and size in grid cells (12 columns x 7 rows).
  layout: {
    clock:   { x: 0, y: 0, w: 4, h: 2 },
    weather: { x: 9, y: 0, w: 3, h: 2 },
    links:   { x: 2, y: 2, w: 6, h: 4 },
    notes:   { x: 9, y: 2, w: 3, h: 4 },
  },
});

const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);

// Saved values win; anything missing (e.g. after an update adds a setting) falls back to defaults.
function merge(base, saved) {
  if (!isObj(saved)) return base;
  for (const k of Object.keys(base)) {
    if (!(k in saved)) continue;
    base[k] = isObj(base[k]) ? merge(base[k], saved[k]) : saved[k];
  }
  return base;
}

function load() {
  try {
    return merge(defaults(), JSON.parse(localStorage.getItem(KEY)));
  } catch {
    return defaults();
  }
}

export const state = load();

const listeners = new Set();

/** Listen for changes. `fn(topic)` gets the name of the top-level area that changed. */
export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
    return true;
  } catch {
    return false; // storage full or blocked; the page keeps working for this visit
  }
}

/** Change state, persist it, and tell listeners which area changed. */
export function update(topic, fn) {
  fn(state);
  save();
  for (const l of listeners) l(topic);
}

export { uid };

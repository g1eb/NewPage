// The settings panel. Every control writes straight to the store; widgets react on their own.

import { state, update, subscribe } from './store.js';
import { blobs } from './idb.js';
import { PRESETS, setUploadedBackground } from './background.js';
import { searchPlaces } from './widgets/weather.js';
import { $, h, toast, confirmDialog, wireDialog } from './ui.js';

export function applyTheme() {
  const t = state.theme === 'auto'
    ? (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark')
    : state.theme;
  document.documentElement.dataset.theme = t;
}

export function initSettings() {
  const dlg = $('#settings');
  wireDialog(dlg);
  $('#open-settings').addEventListener('click', () => {
    sync();
    dlg.showModal();
    $('.settings-scroll').scrollTop = 0;
  });
  // Closing leaves nothing half-done behind: no search text, no result list.
  dlg.addEventListener('close', () => {
    $('#loc-query').value = '';
    $('#loc-results').replaceChildren();
  });
  matchMedia('(prefers-color-scheme: light)').addEventListener('change', applyTheme);

  // Bind a control to one setting.
  const bind = (sel, topic, get, set, event = 'change') => {
    const el = $(sel);
    el.addEventListener(event, () => update(topic, (s) => set(s, el.type === 'checkbox' ? el.checked : el.value)));
    return () => { el.type === 'checkbox' ? (el.checked = get(state)) : (el.value = get(state)); };
  };

  const syncers = [
    bind('#set-theme', 'theme', (s) => s.theme, (s, v) => { s.theme = v; }),
    bind('#set-bg-mode', 'background', (s) => s.background.mode, (s, v) => { s.background.mode = v; }),
    bind('#set-bg-refresh', 'background', (s) => s.background.refresh, (s, v) => { s.background.refresh = v; }),
    bind('#set-bg-dim', 'background', (s) => s.background.dim, (s, v) => { s.background.dim = +v; }, 'input'),
    bind('#set-tz', 'clock', (s) => s.clock.timezone, (s, v) => { s.clock.timezone = v; }),
    bind('#set-hour12', 'clock', (s) => s.clock.hour12, (s, v) => { s.clock.hour12 = v; }),
    bind('#set-seconds', 'clock', (s) => s.clock.seconds, (s, v) => { s.clock.seconds = v; }),
    bind('#set-unit', 'weather', (s) => s.weather.unit, (s, v) => { s.weather.unit = v; }),
    bind('#set-affirm', 'affirmations', (s) => s.affirmations, (s, v) => { s.affirmations = v; }),
  ];

  // Time zones known to this browser.
  const zones = Intl.supportedValuesOf?.('timeZone') || [];
  $('#set-tz').append(...zones.map((z) => h('option', { value: z }, z.replace(/_/g, ' '))));

  // Built-in backgrounds.
  const presets = $('#presets');
  for (const [name, css] of Object.entries(PRESETS)) {
    presets.append(h('button', {
      class: 'swatch', type: 'button', title: name, 'aria-label': name, 'data-preset': name, style: `background:${css}`,
      onclick: () => update('background', (s) => { s.background.preset = name; s.background.mode = 'preset'; }),
    }));
  }

  $('#set-bg-file').addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (file) setUploadedBackground(file);
    e.target.value = '';
  });

  // Weather location.
  const results = $('#loc-results');
  const setPlace = (p) => {
    update('weather', (s) => Object.assign(s.weather, { name: p.name, lat: p.lat, lon: p.lon }));
    results.replaceChildren();
    $('#loc-query').value = '';
  };
  $('#loc-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const q = $('#loc-query').value.trim();
    if (!q) return;
    results.replaceChildren(h('p', { class: 'hint' }, 'Searching…'));
    try {
      const places = await searchPlaces(q);
      results.replaceChildren(...(places.length
        ? places.map((p) => h('button', { class: 'result', type: 'button', onclick: () => setPlace(p) }, p.label))
        : [h('p', { class: 'hint' }, 'No places found. Try a nearby city.')]));
    } catch {
      results.replaceChildren(h('p', { class: 'hint' }, 'Search is unavailable right now.'));
    }
  });
  $('#loc-geo').addEventListener('click', () => {
    if (!navigator.geolocation) return toast('This browser cannot share a location.');
    navigator.geolocation.getCurrentPosition(
      (pos) => setPlace({
        name: 'My location',
        lat: +pos.coords.latitude.toFixed(2), // about 1 km precision is plenty for weather
        lon: +pos.coords.longitude.toFixed(2),
      }),
      () => toast('Location was not shared. You can search for a city instead.'));
  });

  $('#reset-all').addEventListener('click', async () => {
    const yes = await confirmDialog({
      title: 'Reset everything?',
      text: 'Your links, notes, pictures and settings in this browser will be deleted. This cannot be undone.',
      ok: 'Reset',
    });
    if (!yes) return;
    await blobs.clear();
    Object.keys(localStorage).filter((k) => k.startsWith('new-page:')).forEach((k) => localStorage.removeItem(k));
    location.reload();
  });

  function sync() {
    syncers.forEach((fn) => fn());
    const bg = state.background;
    for (const el of dlg.querySelectorAll('[data-show]')) el.hidden = el.dataset.show !== bg.mode;
    for (const el of presets.children) el.classList.toggle('on', el.dataset.preset === bg.preset);
    const w = state.weather;
    $('#weather-current-loc').textContent = w.lat == null
      ? 'No location set yet.'
      : `Showing weather for ${w.name || 'your location'}.`;
  }

  subscribe((topic) => {
    if (topic === 'theme') applyTheme();
    if (dlg.open) sync();
  });
}

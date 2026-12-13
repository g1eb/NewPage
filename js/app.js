import { state, update, subscribe } from './store.js';
import { initBackground, renderBackground } from './background.js';
import { initGrid, cancelGesture } from './grid.js';
import { initSettings, applyTheme } from './settings.js';
import { mountClock } from './widgets/clock.js';
import { mountWeather } from './widgets/weather.js';
import { mountLinks } from './widgets/links.js';
import { mountNotes } from './widgets/notes.js';
import { pickAffirmation } from './affirmations.js';
import { $, toast, hideToast, wireDialog } from './ui.js';

const body = (name) => $(`.widget[data-widget="${name}"] .widget-body`);

applyTheme();
initGrid();
initBackground();
mountClock(body('clock'));
mountWeather(body('weather'));
mountLinks(body('links'));
mountNotes(body('notes'));
initSettings();
wireDialog($('#confirm'));

subscribe((topic) => topic === 'background' && renderBackground());

// Esc gets you back to the plain page: every dialog closed (unsaved edits dropped), any move or
// resize in progress undone, the toast gone and nothing focused. Saved data is not touched.
addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  document.querySelectorAll('dialog[open]').forEach((dlg) => dlg.close());
  cancelGesture();
  hideToast();
  document.activeElement?.blur?.();
});

if (state.firstRun) {
  // First visit: point out the two things worth knowing, then never again.
  document.body.classList.add('first-run');
  toast('Welcome! Drag any widget by its handle, and open ⚙ to make this page yours.', 9000);
  update('firstRun', (s) => { s.firstRun = false; });
} else if (state.affirmations) {
  toast(pickAffirmation());
}

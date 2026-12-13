// Snap grid: widgets sit on a 12 x 7 board of square cells. Drag the handle (top right) to move a
// widget, or its bottom-right corner to resize it.
// While dragging, the grid lines appear and a ghost shows where the widget will land.

import { state, update, defaults } from './store.js';
import { $, h } from './ui.js';

export const COLS = 12;
export const ROWS = 7;
// Below 760px wide the stylesheet stacks widgets in one column (see the media query in
// style.css) and dragging is off. A media query is used, not innerWidth, because mobile
// browsers report a larger innerWidth whenever something on the page is too wide.
const NARROW = matchMedia('(max-width: 759px)');

let board, cell = 0;
let cancelActive = null; // undoes the move or resize in progress, if there is one

/** Abandon a move or resize that is under way and put the widget back. */
export const cancelGesture = () => cancelActive?.();

const widgets = () => [...board.querySelectorAll('.widget')];
const box = (name) => state.layout[name];

function place(el, b = box(el.dataset.widget)) {
  el.style.setProperty('--x', b.x);
  el.style.setProperty('--y', b.y);
  el.style.setProperty('--w', b.w);
  el.style.setProperty('--h', b.h);
}

function measure() {
  if (NARROW.matches) return board.style.removeProperty('--cell'); // the stylesheet sets it
  const root = document.documentElement;
  const pad = 24, bottom = 56; // leave room for the footer buttons
  cell = Math.floor(Math.min((root.clientWidth - pad * 2) / COLS, (root.clientHeight - pad - bottom) / ROWS));
  board.style.setProperty('--cell', cell + 'px');
}

const overlaps = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

function isFree(name, target) {
  return Object.entries(state.layout).every(([other, b]) => other === name || !overlaps(target, b));
}

// Smallest useful size for each widget, in cells.
const MIN = {
  clock:   { w: 3, h: 1 },
  weather: { w: 3, h: 2 },
  links:   { w: 2, h: 2 },
  notes:   { w: 2, h: 2 },
};

const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

/**
 * One pointer gesture on a widget. `mode` is "move" (drag by the handle) or
 * "resize" (drag the bottom-right corner). Both snap to cells and refuse to overlap.
 */
function startGesture(el, e, mode) {
  if (NARROW.matches) return;
  e.preventDefault();
  const name = el.dataset.widget;
  const start = { ...box(name) };
  const min = MIN[name] || { w: 1, h: 1 };
  const ghost = $('#drop-ghost');
  const grip = e.currentTarget;
  const origin = { x: e.clientX, y: e.clientY };
  let target = { ...start }, ok = true, lastGood = { ...start };

  grip.setPointerCapture?.(e.pointerId);
  el.classList.add(mode === 'move' ? 'dragging' : 'resizing');
  board.classList.add('arranging');
  place(ghost, start);

  const move = (ev) => {
    const dx = ev.clientX - origin.x, dy = ev.clientY - origin.y;
    const cx = Math.round(dx / cell), cy = Math.round(dy / cell);
    if (mode === 'move') {
      el.style.transform = `translate(${dx}px, ${dy}px)`;
      target = { ...start, x: clamp(start.x + cx, 0, COLS - start.w), y: clamp(start.y + cy, 0, ROWS - start.h) };
    } else {
      target = { ...start, w: clamp(start.w + cx, min.w, COLS - start.x), h: clamp(start.h + cy, min.h, ROWS - start.y) };
    }
    ok = isFree(name, target);
    ghost.classList.toggle('blocked', !ok);
    place(ghost, target);
    if (mode === 'resize' && ok) { lastGood = target; place(el, target); } // live preview of the new size
  };

  const end = () => {
    cancelActive = null;
    grip.removeEventListener('pointermove', move);
    grip.removeEventListener('pointerup', end);
    grip.removeEventListener('pointercancel', end);
    el.classList.remove('dragging', 'resizing');
    board.classList.remove('arranging');
    ghost.classList.remove('blocked');
    el.style.transform = '';
    // A move onto a taken spot snaps back; a resize keeps the largest size that fitted.
    const result = mode === 'move' ? (ok ? target : start) : lastGood;
    if (['x', 'y', 'w', 'h'].some((k) => result[k] !== start[k])) {
      update('layout', (s) => { s.layout[name] = result; });
    }
    place(el);
  };

  cancelActive = () => { target = { ...start }; lastGood = { ...start }; ok = true; end(); };
  grip.addEventListener('pointermove', move);
  grip.addEventListener('pointerup', end);
  grip.addEventListener('pointercancel', end);
}

export function initGrid() {
  board = $('#board');
  // A saved layout from another screen could be out of bounds; fall back to the default spot.
  for (const [name, b] of Object.entries(state.layout)) {
    if (b.x < 0 || b.y < 0 || b.w < 1 || b.h < 1 || b.x + b.w > COLS || b.y + b.h > ROWS) {
      state.layout[name] = defaults().layout[name];
    }
  }
  measure();
  for (const el of widgets()) {
    place(el);
    el.querySelector('.handle').addEventListener('pointerdown', (e) => startGesture(el, e, 'move'));
    const resizer = h('button', { class: 'resizer', title: 'Drag to resize', 'aria-label': `Resize ${el.dataset.widget}` });
    resizer.addEventListener('pointerdown', (e) => startGesture(el, e, 'resize'));
    el.append(resizer);
  }
  addEventListener('resize', measure);
  NARROW.addEventListener('change', measure);
  board.classList.add('ready');
}

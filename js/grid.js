// Snap grid: widgets sit on a 12 x 7 board of square cells and can be dragged by their handle.
// While dragging, the grid lines appear and a ghost shows where the widget will land.

import { state, update, defaults } from './store.js';
import { $ } from './ui.js';

export const COLS = 12;
export const ROWS = 7;
const NARROW = 760; // below this width widgets stack in a single column and dragging is off

let board, cell = 0;

const widgets = () => [...board.querySelectorAll('.widget')];
const box = (name) => state.layout[name];

function place(el, b = box(el.dataset.widget)) {
  el.style.setProperty('--x', b.x);
  el.style.setProperty('--y', b.y);
  el.style.setProperty('--w', b.w);
  el.style.setProperty('--h', b.h);
}

function measure() {
  const stacked = innerWidth < NARROW;
  board.classList.toggle('stacked', stacked);
  if (stacked) return;
  const pad = 24, bottom = 56; // leave room for the footer buttons
  cell = Math.floor(Math.min((innerWidth - pad * 2) / COLS, (innerHeight - pad - bottom) / ROWS));
  board.style.setProperty('--cell', cell + 'px');
}

const overlaps = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

function isFree(name, target) {
  return Object.entries(state.layout).every(([other, b]) => other === name || !overlaps(target, b));
}

function startDrag(el, e) {
  if (board.classList.contains('stacked')) return;
  e.preventDefault();
  const name = el.dataset.widget;
  const start = { ...box(name) };
  const ghost = $('#drop-ghost');
  const origin = { x: e.clientX, y: e.clientY };
  let target = { ...start }, ok = true;

  el.setPointerCapture?.(e.pointerId);
  el.classList.add('dragging');
  board.classList.add('arranging');
  place(ghost, start);

  const move = (ev) => {
    const dx = ev.clientX - origin.x, dy = ev.clientY - origin.y;
    el.style.transform = `translate(${dx}px, ${dy}px)`;
    target = {
      ...start,
      x: Math.max(0, Math.min(COLS - start.w, start.x + Math.round(dx / cell))),
      y: Math.max(0, Math.min(ROWS - start.h, start.y + Math.round(dy / cell))),
    };
    ok = isFree(name, target);
    ghost.classList.toggle('blocked', !ok);
    place(ghost, target);
  };

  const end = () => {
    el.removeEventListener('pointermove', move);
    el.removeEventListener('pointerup', end);
    el.removeEventListener('pointercancel', end);
    el.classList.remove('dragging');
    board.classList.remove('arranging');
    ghost.classList.remove('blocked');
    el.style.transform = '';
    if (ok && (target.x !== start.x || target.y !== start.y)) {
      update('layout', (s) => { s.layout[name] = target; });
    }
    place(el);
  };

  el.addEventListener('pointermove', move);
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
}

export function initGrid() {
  board = $('#board');
  // A saved layout from another screen could be out of bounds; fall back to the default spot.
  for (const [name, b] of Object.entries(state.layout)) {
    if (b.x < 0 || b.y < 0 || b.x + b.w > COLS || b.y + b.h > ROWS) state.layout[name] = defaults().layout[name];
  }
  measure();
  for (const el of widgets()) {
    place(el);
    el.querySelector('.handle').addEventListener('pointerdown', (e) => startDrag(el, e));
  }
  addEventListener('resize', measure);
  board.classList.add('ready');
}

import { state, update } from '../store.js';
import { h } from '../ui.js';

export function mountNotes(root) {
  let timer;
  const area = h('textarea', {
    class: 'notes',
    placeholder: 'You can take notes here, they are automatically saved on your device',
    'aria-label': 'Notes',
    spellcheck: 'true',
  });
  area.value = state.notes;
  const flush = () => update('notes', (s) => { s.notes = area.value; });
  area.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(flush, 400); });
  area.addEventListener('blur', () => { clearTimeout(timer); flush(); });
  root.append(h('h2', { class: 'widget-title' }, 'Notes'), area);
}

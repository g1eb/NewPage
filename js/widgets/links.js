// Link tiles. Title and description are typed by the user; the icon comes from a public favicon
// service unless the user uploads their own (kept in IndexedDB).

import { state, update, subscribe, uid } from '../store.js';
import { blobs, shrinkImage } from '../idb.js';
import { $, h, toast, confirmDialog, wireDialog } from '../ui.js';

export function normalizeUrl(raw) {
  const text = raw.trim();
  if (!text) return null;
  try {
    const url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(text) ? text : 'https://' + text);
    return ['http:', 'https:'].includes(url.protocol) && url.hostname.includes('.') ? url : null;
  } catch {
    return null;
  }
}

const host = (url) => { try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return ''; } };
const faviconUrl = (url) => `https://icons.duckduckgo.com/ip3/${encodeURIComponent(new URL(url).hostname)}.ico`;

const iconUrls = new Map(); // link id -> object URL of a custom icon

async function fillIcon(el, link, customBlob) {
  const letter = () => {
    el.replaceChildren((link.title || host(link.url) || '?').trim().charAt(0).toUpperCase());
    el.classList.add('letter');
  };
  const img = h('img', { alt: '', loading: 'lazy', referrerpolicy: 'no-referrer', draggable: 'false' });
  img.onerror = letter;
  el.classList.remove('letter');
  let src;
  if (customBlob) src = URL.createObjectURL(customBlob);
  else if (link.icon) {
    if (!iconUrls.has(link.id)) {
      const blob = await blobs.get('icon:' + link.id);
      if (blob) iconUrls.set(link.id, URL.createObjectURL(blob));
    }
    src = iconUrls.get(link.id);
  }
  if (!src) { try { src = faviconUrl(link.url); } catch { return letter(); } }
  img.src = src;
  el.replaceChildren(img);
}

export function mountLinks(root) {
  const dlg = $('#link-dialog');
  const form = $('#link-form');
  const preview = $('#link-icon-preview');
  const clearBtn = $('#link-icon-clear');
  const deleteBtn = $('#link-delete');
  wireDialog(dlg);

  let editing = null;      // the link being edited, or null when adding
  let pendingIcon = null;  // Blob picked in the dialog, not saved yet
  let removeIcon = false;

  const draft = () => ({
    id: editing?.id,
    url: normalizeUrl(form.url.value)?.href || '',
    title: form.title.value,
    icon: editing?.icon && !removeIcon,
  });
  const refreshPreview = () => {
    fillIcon(preview, draft(), pendingIcon);
    clearBtn.hidden = !(pendingIcon || draft().icon);
  };

  function open(link) {
    editing = link || null;
    pendingIcon = null;
    removeIcon = false;
    form.reset();
    $('#link-title').textContent = link ? 'Edit link' : 'Add link';
    deleteBtn.hidden = !link;
    if (link) {
      form.url.value = link.url;
      form.title.value = link.title;
      form.desc.value = link.desc;
    }
    else form.url.value = 'https://'; // saves typing the scheme; anything after it is the address
    refreshPreview();
    dlg.showModal();
    form.url.focus();
    form.url.setSelectionRange(form.url.value.length, form.url.value.length);
  }

  form.url.addEventListener('change', () => {
    const url = normalizeUrl(form.url.value);
    form.url.setCustomValidity(url ? '' : 'Enter a web address, like example.com');
    if (url && !form.title.value) {
      const name = host(url.href).split('.').slice(-2, -1)[0] || host(url.href);
      form.title.value = name.charAt(0).toUpperCase() + name.slice(1);
    }
    refreshPreview();
  });
  form.url.addEventListener('input', () => form.url.setCustomValidity(''));

  form.icon.addEventListener('change', async () => {
    const file = form.icon.files[0];
    if (!file) return;
    try {
      pendingIcon = await shrinkImage(file, 128, 'image/png');
      removeIcon = false;
      refreshPreview();
    } catch {
      toast('That image could not be used. Try a PNG or JPG.');
    }
  });

  clearBtn.addEventListener('click', () => { pendingIcon = null; removeIcon = true; form.icon.value = ''; refreshPreview(); });

  form.addEventListener('submit', async (e) => {
    const url = normalizeUrl(form.url.value);
    if (!url) {
      e.preventDefault();
      form.url.setCustomValidity('Enter a web address, like example.com');
      form.url.reportValidity();
      return;
    }
    const id = editing?.id || uid();
    if (pendingIcon) {
      await blobs.set('icon:' + id, pendingIcon);
    } else if (removeIcon) {
      await blobs.del('icon:' + id);
    }
    if (pendingIcon || removeIcon) {
      URL.revokeObjectURL(iconUrls.get(id));
      iconUrls.delete(id);
    }
    const link = {
      id, url: url.href,
      title: form.title.value.trim() || host(url.href),
      desc: form.desc.value.trim(),
      icon: pendingIcon ? true : !!editing?.icon && !removeIcon,
    };
    update('links', (s) => {
      const i = s.links.findIndex((l) => l.id === id);
      if (i >= 0) s.links[i] = link; else s.links.push(link);
    });
  });

  deleteBtn.addEventListener('click', async () => {
    const link = editing;
    dlg.close();
    const yes = await confirmDialog({ title: `Delete “${link.title}”?`, text: 'This removes the tile from your page.' });
    if (!yes) return;
    blobs.del('icon:' + link.id);
    update('links', (s) => { s.links = s.links.filter((l) => l.id !== link.id); });
  });

  // Reorder tiles by dragging one onto another; a bar shows which side it will land on.
  let dragId = null;
  const clearMarks = () => root.querySelectorAll('.drop-before, .drop-after, .moving')
    .forEach((el) => el.classList.remove('drop-before', 'drop-after', 'moving'));
  const landsAfter = (e, tile) => {
    const r = tile.getBoundingClientRect();
    return e.clientX > r.left + r.width / 2;
  };

  function makeTile(link) {
    const icon = h('span', { class: 'tile-icon' });
    fillIcon(icon, link);
    const tile = h('div', { class: 'tile', draggable: 'true' },
      h('a', { href: link.url, rel: 'noopener noreferrer', title: link.desc || link.title, draggable: 'false' },
        icon,
        h('span', { class: 'tile-title' }, link.title),
        link.desc ? h('span', { class: 'tile-desc' }, link.desc) : null),
      h('button', {
        class: 'tile-edit', title: 'Edit', 'aria-label': `Edit ${link.title}`,
        onclick: () => open(link),
      }, '✎'));

    tile.addEventListener('dragstart', (e) => {
      dragId = link.id;
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', link.url);
      requestAnimationFrame(() => tile.classList.add('moving')); // after the drag image is captured
    });
    tile.addEventListener('dragend', () => { dragId = null; clearMarks(); });
    tile.addEventListener('dragover', (e) => {
      if (!dragId || dragId === link.id) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      const after = landsAfter(e, tile);
      tile.classList.toggle('drop-after', after);
      tile.classList.toggle('drop-before', !after);
    });
    tile.addEventListener('dragleave', () => tile.classList.remove('drop-before', 'drop-after'));
    tile.addEventListener('drop', (e) => {
      if (!dragId || dragId === link.id) return;
      e.preventDefault();
      const moved = dragId, after = landsAfter(e, tile);
      update('links', (s) => {
        const item = s.links.find((l) => l.id === moved);
        if (!item) return;
        s.links = s.links.filter((l) => l !== item);
        s.links.splice(s.links.findIndex((l) => l.id === link.id) + (after ? 1 : 0), 0, item);
      });
    });
    return tile;
  }

  function render() {
    const tiles = state.links.map(makeTile);
    const add = h('button', { class: 'tile tile-add', onclick: () => open(null) },
      h('span', { class: 'tile-icon' }, '+'),
      h('span', { class: 'tile-title' }, 'Add link'));
    root.replaceChildren(h('div', { class: 'tiles' }, ...tiles, add));
  }

  render();
  subscribe((topic) => topic === 'links' && render());
}

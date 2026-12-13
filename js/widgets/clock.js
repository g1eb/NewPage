import { state, subscribe } from '../store.js';
import { h } from '../ui.js';

export function mountClock(root) {
  const time = h('div', { class: 'clock-time' });
  const date = h('div', { class: 'clock-date' });
  root.append(time, date);
  let timer;

  function tick() {
    const { timezone, hour12, seconds } = state.clock;
    const tz = timezone === 'auto' ? undefined : timezone;
    const now = new Date();
    let t, d;
    try {
      t = new Intl.DateTimeFormat(undefined, {
        hour: 'numeric', minute: '2-digit', second: seconds ? '2-digit' : undefined, hour12, timeZone: tz,
      }).format(now);
      d = new Intl.DateTimeFormat(undefined, { weekday: 'long', month: 'long', day: 'numeric', timeZone: tz }).format(now);
    } catch {
      t = now.toLocaleTimeString(); d = now.toLocaleDateString(); // unknown saved time zone
    }
    time.textContent = t;
    time.classList.toggle('long', t.length > 5);
    date.textContent = tz ? `${d} · ${tz.split('/').pop().replace(/_/g, ' ')}` : d;
    clearTimeout(timer);
    timer = setTimeout(tick, 1000 - (Date.now() % 1000)); // stay aligned to the second
  }

  tick();
  subscribe((topic) => topic === 'clock' && tick());
}

// Weather from Open-Meteo (no API key, called straight from the browser). Cached for 30 minutes.

import { state, subscribe } from '../store.js';
import { $, h } from '../ui.js';

const CACHE_KEY = 'new-page:weather';
const MAX_AGE = 30 * 60 * 1000;

// WMO weather codes -> [label, icon]
const CODES = [
  [[0], 'Clear', '☀️'], [[1], 'Mostly clear', '🌤️'], [[2], 'Partly cloudy', '⛅'], [[3], 'Overcast', '☁️'],
  [[45, 48], 'Fog', '🌫️'], [[51, 53, 55, 56, 57], 'Drizzle', '🌦️'],
  [[61, 63, 65, 66, 67, 80, 81, 82], 'Rain', '🌧️'], [[71, 73, 75, 77, 85, 86], 'Snow', '❄️'],
  [[95, 96, 99], 'Thunderstorm', '⛈️'],
];
const describe = (code, isDay) => {
  const hit = CODES.find(([codes]) => codes.includes(code));
  if (!hit) return ['—', '🌡️'];
  return [hit[1], !isDay && code <= 1 ? '🌙' : hit[2]];
};

async function load() {
  const { lat, lon, unit } = state.weather;
  const id = `${lat},${lon},${unit}`;
  try {
    const c = JSON.parse(localStorage.getItem(CACHE_KEY));
    if (c && c.id === id && Date.now() - c.at < MAX_AGE) return c.data;
  } catch { /* ignore a broken cache */ }

  const url = new URL('https://api.open-meteo.com/v1/forecast');
  url.search = new URLSearchParams({
    latitude: lat, longitude: lon, timezone: 'auto', forecast_days: 1,
    current: 'temperature_2m,apparent_temperature,weather_code,is_day',
    daily: 'temperature_2m_max,temperature_2m_min',
    temperature_unit: unit === 'f' ? 'fahrenheit' : 'celsius',
  });
  const res = await fetch(url);
  if (!res.ok) throw new Error('weather ' + res.status);
  const j = await res.json();
  const data = {
    temp: j.current.temperature_2m, feels: j.current.apparent_temperature,
    code: j.current.weather_code, isDay: !!j.current.is_day,
    hi: j.daily.temperature_2m_max[0], lo: j.daily.temperature_2m_min[0],
  };
  try { localStorage.setItem(CACHE_KEY, JSON.stringify({ id, at: Date.now(), data })); } catch { /* full */ }
  return data;
}

export function mountWeather(root) {
  let run = 0;

  async function render() {
    const mine = ++run;
    const w = state.weather;
    if (w.lat == null) {
      root.replaceChildren(
        h('button', { class: 'empty-cta', onclick: () => $('#open-settings').click() },
          h('span', { class: 'empty-icon' }, '⛅'),
          h('strong', {}, 'Add your location'),
          h('span', {}, 'to see the weather here')));
      return;
    }
    if (!root.querySelector('.weather')) root.replaceChildren(h('div', { class: 'muted' }, 'Loading weather…'));
    try {
      const d = await load();
      if (mine !== run) return;
      const [label, icon] = describe(d.code, d.isDay);
      const deg = (n) => `${Math.round(n)}°`;
      root.replaceChildren(h('div', { class: 'weather' },
        h('div', { class: 'weather-main' },
          h('span', { class: 'weather-icon', 'aria-hidden': 'true' }, icon),
          h('span', { class: 'weather-temp' }, deg(d.temp))),
        h('div', { class: 'weather-meta' },
          h('strong', {}, w.name || 'My location'),
          h('span', {}, `${label} · feels ${deg(d.feels)}`),
          h('span', {}, `High ${deg(d.hi)} · Low ${deg(d.lo)}`)),
        h('a', { class: 'attribution', href: 'https://open-meteo.com/', target: '_blank', rel: 'noopener noreferrer' },
          'Weather data by Open-Meteo.com')));
    } catch {
      if (mine !== run) return;
      root.replaceChildren(h('div', { class: 'muted' }, 'Weather is unavailable right now.'));
    }
  }

  render();
  subscribe((topic) => topic === 'weather' && render());
  setInterval(render, MAX_AGE);
}

/** City search for the settings panel. */
export async function searchPlaces(query) {
  const url = new URL('https://geocoding-api.open-meteo.com/v1/search');
  url.search = new URLSearchParams({ name: query, count: 5, language: navigator.language.split('-')[0] });
  const res = await fetch(url);
  if (!res.ok) throw new Error('geocoding ' + res.status);
  return ((await res.json()).results || []).map((r) => ({
    name: r.name,
    label: [r.name, r.admin1, r.country].filter(Boolean).join(', '),
    lat: r.latitude, lon: r.longitude,
  }));
}

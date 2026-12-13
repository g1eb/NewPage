// Applies the saved theme before first paint, to avoid a flash of the wrong one.
// Loaded as a plain blocking script from <head>; kept in its own file so the site
// works under a Content-Security-Policy without 'unsafe-inline' scripts.
try {
  var t = (JSON.parse(localStorage.getItem('new-page:v1')) || {}).theme || 'auto';
  if (t === 'auto') t = matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
  document.documentElement.dataset.theme = t;
} catch (e) { /* storage blocked: keep the default dark theme */ }

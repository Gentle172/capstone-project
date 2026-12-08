// Loaded in <head> before the page draws, so the colours never flash.
(function () {
  var root = document.documentElement;
  var saved = null;
  var role = null;
  try {
    saved = localStorage.getItem('tiketii-theme');
    role = (JSON.parse(localStorage.getItem('tiketii-session')) || {}).user.role;
  } catch (error) {
    // Not signed in, or storage is blocked.
  }
  var dark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  root.dataset.theme = saved || (dark ? 'dark' : 'light');
  root.dataset.role = role || 'guest';
  // Fetch the two main fonts early, so text does not change shape after drawing.
  ['bricolage-800-latin', 'schibsted-400-latin'].forEach(function (name) {
    var link = document.createElement('link');
    link.rel = 'preload';
    link.as = 'font';
    link.type = 'font/woff2';
    link.crossOrigin = 'anonymous';
    link.href = '/fonts/' + name + '.woff2';
    document.head.appendChild(link);
  });
})();

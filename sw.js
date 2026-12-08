/* Escriptori mòbil — service worker. Desa el sistema base per funcionar sense connexió.
   La compilació (BUILD) la posa tools/build.mjs; si canvia, el navegador baixa el sistema nou. */
const BUILD = 1;
const SHELL = 'esc-shell-' + BUILD;
const FILES = ['./', 'index.html', 'css/sys.css', 'js/sys.js', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png',
  'fonts/pixelify-sans-latin-400-normal.woff2', 'fonts/pixelify-sans-latin-700-normal.woff2', 'fonts/vt323-latin-400-normal.woff2'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(SHELL).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))));
  // La primera vegada s'activa de seguida; les actualitzacions esperen que l'usuari les accepti.
  if (!self.registration.active) self.skipWaiting();
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('esc-shell-') && k !== SHELL).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('message', e => { if (e.data === 'skip') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const p = u.pathname;
  if (p.endsWith('/version.json') || p.includes('/packages/')) return;   // sempre de la xarxa (els paquets es desen a part)
  e.respondWith(caches.open(SHELL).then(c => c.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request))));
});

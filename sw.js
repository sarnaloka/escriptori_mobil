/* Escriptori — service worker del gestor.
   · Desa el gestor per obrir-lo sense connexió.
   · Serveix «app/…» des de la versió de l'Escriptori que el gestor ha desat (memòria cau esc-sys-<etiqueta>).
   L'Escriptori no canvia mai sol: només quan el gestor n'instal·la una altra versió. */
const GESTOR = 'esc-gestor-2';
const FILES = ['./', 'index.html', 'gestor.js', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png'];
const scope = self.registration.scope;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(GESTOR).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))));
  self.skipWaiting();
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => (k.startsWith('esc-gestor-') && k !== GESTOR) || k.startsWith('esc-shell-')).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

async function activeTag() {
  const r = await (await caches.open('esc-meta')).match(scope + '__active');
  return r ? (await r.json()).tag : null;
}
async function serveApp(req, rel) {
  const tag = await activeTag();
  let path = rel.split(/[?#]/)[0];
  if (path === 'app/' || path === 'app' || path.endsWith('/')) path = 'app/index.html';
  const hit = tag && await (await caches.open('esc-sys-' + tag)).match(scope + path);
  if (hit) return hit;
  if (req.mode === 'navigate') return Response.redirect(scope + '?gestor=1&falta=1', 302);
  return new Response('No és a la versió desada', { status: 404 });
}
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || !req.url.startsWith(scope)) return;
  const rel = req.url.slice(scope.length);
  if (rel === 'app' || rel.startsWith('app/')) return e.respondWith(serveApp(req, rel));
  const file = rel.split(/[?#]/)[0] || './';
  if (FILES.includes(file) || file === '') {
    e.respondWith(caches.open(GESTOR).then(c => c.match(file === '' ? './' : file).then(r => r || fetch(req))));
  }
});

// Service worker del actualizador beta (privado).
// Sirve la copia local de index.html cuando el beta test esta desbloqueado.
const CACHE = 'cc-beta-updater-v1';
const KEY = (name) => new URL('__cc_beta_' + name, self.registration.scope).href;

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('message', (e) => {
  const d = e.data || {};
  const reply = (v) => { try { if (e.ports && e.ports[0]) e.ports[0].postMessage(v); } catch (_) {} };
  if (d.type === 'cc-beta-set' && typeof d.html === 'string') {
    e.waitUntil((async () => {
      try {
        const c = await caches.open(CACHE);
        await c.put(KEY('html'), new Response(d.html, { headers: { 'Content-Type': 'text/html; charset=utf-8' } }));
        await c.put(KEY('flag'), new Response('1'));
        reply(true);
      } catch (err) { reply(false); }
    })());
  } else if (d.type === 'cc-beta-off') {
    e.waitUntil((async () => {
      try {
        const c = await caches.open(CACHE);
        await c.delete(KEY('flag'));
        reply(true);
      } catch (err) { reply(false); }
    })());
  } else if (d.type === 'cc-beta-clear') {
    e.waitUntil((async () => {
      try {
        await caches.delete(CACHE);
        reply(true);
      } catch (err) { reply(false); }
    })());
  } else {
    reply(false);
  }
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.mode !== 'navigate') return;
  const url = new URL(req.url);
  const isIndex = url.pathname.endsWith('/') || url.pathname.endsWith('/index.html');
  if (!isIndex) return;
  e.respondWith((async () => {
    try {
      const c = await caches.open(CACHE);
      const flag = await c.match(KEY('flag'));
      if (flag) {
        const html = await c.match(KEY('html'));
        if (html) return html;
      }
    } catch (err) {}
    return fetch(req);
  })());
});

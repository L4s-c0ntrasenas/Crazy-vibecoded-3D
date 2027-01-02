// Service worker for the public game updater.
// It serves the locally cached index.html, which the page updater keeps up to date.
const CACHE = 'cc-game-updater-v2';
const OLD_CACHE = 'cc-beta-updater-v1';
const KEY = (name) => new URL('__cc_up_' + name, self.registration.scope).href;

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  try { await caches.delete(OLD_CACHE); } catch (_) {}
  await self.clients.claim();
})()));

self.addEventListener('message', (e) => {
  const d = e.data || {};
  const reply = (v) => { try { if (e.ports && e.ports[0]) e.ports[0].postMessage(v); } catch (_) {} };
  if (d.type === 'cc-up-set' && typeof d.html === 'string') {
    e.waitUntil((async () => {
      try {
        const c = await caches.open(CACHE);
        await c.put(KEY('html'), new Response(d.html, { headers: { 'Content-Type': 'text/html; charset=utf-8' } }));
        reply(true);
      } catch (err) { reply(false); }
    })());
  } else if (d.type === 'cc-up-clear') {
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
      const html = await c.match(KEY('html'));
      if (html) return html;
    } catch (err) {}
    return fetch(req);
  })());
});

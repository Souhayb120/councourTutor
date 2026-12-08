// Offline support: everything the app fetches is cached, so after one visit it works without internet.
// Hashed build files and fonts never change: cache first. The page and the questions JSON: network first,
// so updates arrive when online, with the cached copy as the offline fallback.
// ignoreVary everywhere: the server sends Vary headers, and module scripts (with an Origin header) would miss entries cached without one
const CACHE = 'qcm-v1';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));

const save = (req, res) => {
  if (res.ok || res.type === 'opaque') { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
  return res;
};

self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || !url.protocol.startsWith('http')) return;
  // shortcut: old hashed assets stay in the cache after a new deploy (a few hundred KB); bump CACHE to clear them
  if (url.pathname.includes('/assets/') || /fonts\.(googleapis|gstatic)\.com$/.test(url.host)) {
    e.respondWith(caches.match(req, { ignoreVary: true }).then(hit => hit || fetch(req).then(res => save(req, res))));
    return;
  }
  e.respondWith(fetch(req).then(res => save(req, res)).catch(() =>
    caches.match(req, { ignoreSearch: true, ignoreVary: true }).then(hit => hit || (req.mode === 'navigate' ? caches.match(new URL("./", self.registration.scope).href, { ignoreVary: true }) : Response.error()))));
});

// URLs the page loaded before this worker controlled it (see main.jsx). Same-origin and font files only.
self.addEventListener('message', e => {
  const urls = (e.data?.cache || []).filter(u => u.startsWith(self.location.origin) || /fonts\.(googleapis|gstatic)\.com/.test(u));
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(urls.map(u =>
    c.match(u, { ignoreVary: true }).then(hit => hit || fetch(u, { mode: u.startsWith(self.location.origin) ? 'same-origin' : 'no-cors' }).then(res => c.put(u, res)).catch(() => {}))))));
});

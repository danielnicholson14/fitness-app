// Keeps the app's own files so it opens without signal. Bump VERSION whenever a file changes.
const VERSION = 'fitness-v5';
const FILES = ['./', 'index.html', 'app.js', 'store.js', 'plans.js', 'figure.js', 'manifest.json', 'icon-180.png', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('fitness-') && k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  const saved = () => caches.open(VERSION).then(c => c.match(e.request, { ignoreSearch: true }));
  // Weak signal can hang for a minute, so the saved copy is used after 3 seconds.
  const net = fetch(e.request, { cache: 'no-cache' }), slow = new Promise(r => setTimeout(r, 3000)).then(saved).then(r => r || net);
  e.respondWith(Promise.race([net, slow]).catch(() => saved().then(r => r || Response.error())));
});

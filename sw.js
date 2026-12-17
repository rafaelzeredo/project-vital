// Offline shell. Network first (so updates arrive immediately when online),
// falling back to the cached copy when the network is slow or unavailable.
const CACHE = 'vital-v1.4.0';
const SHELL = [
  './', 'index.html', 'manifest.webmanifest', 'css/app.css',
  'js/app.js', 'js/store.js', 'js/audio.js',
  'js/lib/i18n.js', 'js/lib/time.js', 'js/lib/fasting.js', 'js/lib/stages.js', 'js/lib/breath.js', 'js/lib/reminders.js', 'js/lib/data.js', 'js/lib/food.js',
  'js/ui/kit.js', 'js/ui/today.js', 'js/ui/fast.js', 'js/ui/stageview.js', 'js/ui/breathe.js', 'js/ui/session.js',
  'js/ui/settings.js', 'js/ui/onboarding.js', 'js/ui/remind.js', 'js/ui/food.js',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png', 'icons/apple-touch-icon.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const fresh = await Promise.race([
        fetch(req),
        new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 3500)),
      ]);
      if (fresh && fresh.ok) cache.put(req, fresh.clone());
      return fresh;
    } catch {
      const hit = (await cache.match(req, { ignoreSearch: true })) || (req.mode === 'navigate' ? await cache.match('index.html') : null);
      if (hit) return hit;
      return fetch(req);
    }
  })());
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then((list) => (list[0] ? list[0].focus() : self.clients.openWindow('./'))));
});

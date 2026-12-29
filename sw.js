const CACHE_NAME = 'arcane-touch-v17';
const ASSETS = [
  './',
  './index.html',
  './purifier.html',
  './js/purifier.js',
  './js/purifier_lab.js',
  './js/purifier_cores.js',
  './js/purifier_combat.js',
  './js/purifier_wave.js',
  './js/purifier_fx.js',
  './assets/enemies/inquisitor/purifier/parts/purifier_rig.json',
  './assets/enemies/inquisitor/purifier/parts/purifier_atlas.png',
  './assets/enemies/inquisitor/purifier/equipment/equipment_rig.json',
  './assets/enemies/inquisitor/purifier/equipment/equipment_atlas.png',
  './assets/enemies/inquisitor/purifier/equipment/core_states.png',
  './style.css',
  './style.css?v=8',
  './manifest.json',
  './icon.svg',
  './js/config.js',
  './js/gestures.js',
  './js/sprites.js',
  './js/animation.js',
  './js/audio.js',
  './js/vfx.js',
  './js/spells.js',
  './js/enemies.js',
  './js/ultimates.js',
  './js/codex.js',
  './js/ui.js',
  './js/game.js',
  './js/game.js?v=8',
  './assets/knight.png',
  './assets/elite_knight.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE_NAME).then((c) => c.addAll(ASSETS)));
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k.startsWith('arcane-touch-v') && k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    fetch(e.request)
      .then((res) => {
        if (res.ok) {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(e.request, clone));
        }
        return res;
      })
      .catch(() => caches.match(e.request))
  );
});

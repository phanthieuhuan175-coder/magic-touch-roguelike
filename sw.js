const CACHE_NAME = 'arcane-touch-v36';
// MK-II shares the lab rig with the campaign.
const ASSETS = [
  './',
  './js/legacy.js','./js/legacy_fx.js','./js/coronation.js','./js/commander.js','./js/commander_rig.js','./js/commander_view.js',
  './js/seraphim.js','./js/reactor.js','./js/arsenal.js',
  './assets/enemies/inquisitor/commander/parts/commander_atlas.png',
  './assets/enemies/inquisitor/commander/parts/commander_rig.json',
  './index.html', './bishop.html', './js/bishop.js', './js/bishop_lab.js', './js/bishop_rig.js', './assets/enemies/inquisitor/bishop/parts/bishop_atlas.png', './assets/enemies/inquisitor/bishop/parts/bishop_rig.json', './assets/enemies/inquisitor/purifier/reference/purifier_mk1_reference.png', './assets/enemies/inquisitor/verdict/reference/verdict_mk2_reference.png',
  './js/bishop_fx.js', './js/trinity_rig.js', './js/bishop_wave.js', './js/trinity_scene.js',
  './purifier.html', './verdict.html', './js/verdict.js', './js/verdict_lab.js',
  './js/verdict_rig.js', './assets/enemies/inquisitor/verdict/parts/verdict_rig.json', './assets/enemies/inquisitor/verdict/parts/verdict_atlas.png', './js/purifier.js',
  './js/purifier_lab.js',
  './js/purifier_cores.js',
  './js/purifier_combat.js',
  './js/purifier_wave.js',
  './js/verdict_wave.js',
  './js/inquisitor_squad.js',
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












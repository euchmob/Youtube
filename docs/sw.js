// Keeps the whole game on the phone: it opens instantly and works without internet.
// The next two lines are written by tests/build-sw.mjs. Run it after every change to the game.
const V = 'cookie-22446b20d23a';
const FILES = ["css/style.css","fonts/fredoka-he.woff2","fonts/fredoka-la.woff2","icons/cookie.png","icons/icon-180.png","icons/icon-192.png","icons/icon-48.png","icons/icon-512.png","icons/icon-mask.png","./","js/audio/audio.js","js/audio/sfx.js","js/audio/songs.js","js/audio/synth.js","js/audio/worker.js","js/core/rewards.js","js/core/save.js","js/core/util.js","js/data/cards.js","js/data/heroes.js","js/data/levels.js","js/data/meta.js","js/data/mobs.js","js/data/strings.js","js/gfx/actors.js","js/gfx/camera.js","js/gfx/engine.js","js/gfx/fx.js","js/gfx/fxatlas.js","js/gfx/geo.js","js/gfx/shaders.js","js/main.js","js/models/heroes.js","js/models/heroes2.js","js/models/heroes3.js","js/models/mobs.js","js/models/mobs2.js","js/models/parts.js","js/models/props.js","js/models/registry.js","js/sim/game.js","js/sim/path.js","js/sim/waves.js","js/ui/album.js","js/ui/app.js","js/ui/battle.js","js/ui/bubble.js","js/ui/dom.js","js/ui/ending.js","js/ui/home.js","js/ui/install.js","js/ui/logo.js","js/ui/meta.js","js/ui/modes.js","js/ui/result.js","js/ui/reveal.js","js/ui/tutor.js","js/ui/worlds.js","js/vendor/three.LICENSE.txt","js/vendor/three.js","js/view/events.js","js/view/gameview.js","js/view/stage.js","js/world/decor.js","js/world/terrain.js","js/world/themes.js","manifest.webmanifest"];

const ALL = { ignoreSearch: true, ignoreVary: true };
self.addEventListener('install', (e) => e.waitUntil(caches.open(V).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'no-cache' }))))));
// this site can hold other projects too, so only this game's old copies are removed
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('cookie-') && k !== V).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('message', (e) => { if (e.data === 'go') self.skipWaiting(); });
self.addEventListener('fetch', (e) => {
  const r = e.request, u = new URL(r.url); if (r.method !== 'GET' || !u.href.startsWith(self.registration.scope)) return;
  const page = r.mode === 'navigate' && /(\/|\/index\.html)$/.test(u.pathname); e.respondWith(caches.open(V).then((c) => c.match(page ? './' : r, ALL)).then((hit) => hit || fetch(r)));
});

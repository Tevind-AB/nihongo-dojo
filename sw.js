// Service worker för den statiska versionen (byggs av tools/build_site.py).
// - Appens skal (html, css, js) sparas vid installation → appen startar utan nät.
// - Bilder och ljud sparas i en egen cache som överlever nya versioner (filnamnen ändras inte
//   när innehållet är detsamma). Sidan laddar ner allt i bakgrunden (js/engine/offline.js).
// - Typsnitt från Google sparas när de används första gången.

const VERSION = '225e9fb9635d';
const SHELL = ["./", "index.html", "manifest.webmanifest", "audio/index.json", "css/style.css", "icons/apple-touch-icon.png", "icons/icon-192.png", "icons/icon-512.png", "icons/icon-maskable-512.png", "icons/icon.svg", "js/adventure/asks.js", "js/adventure/chapter1.js", "js/adventure/engine.js", "js/adventure/index.js", "js/adventure/kaisha.js", "js/adventure/yuki.js", "js/challenges/grammar/grammar.js", "js/challenges/hiragana.js", "js/challenges/index.js", "js/challenges/kaiwa/kaiwa.js", "js/challenges/kana/data.js", "js/challenges/kana/kana-challenge.js", "js/challenges/katakana.js", "js/challenges/numbers/japanese-numbers.js", "js/challenges/numbers/numbers.js", "js/challenges/relative/relative.js", "js/challenges/ruby.js", "js/challenges/time/time-calendar.js", "js/challenges/time/time.js", "js/challenges/vocab/data.js", "js/challenges/vocab/pictures.js", "js/challenges/vocab/vocab.js", "js/directions/engine.js", "js/engine/achievements.js", "js/engine/answer.js", "js/engine/boss.js", "js/engine/falling.js", "js/engine/learn.js", "js/engine/merge.js", "js/engine/offline.js", "js/engine/options.js", "js/engine/plan.js", "js/engine/progress.js", "js/engine/random.js", "js/engine/romaji.js", "js/engine/session.js", "js/engine/sfx.js", "js/engine/speech.js", "js/engine/srs.js", "js/engine/storage.js", "js/engine/sync.js", "js/main.js", "js/ui/backgrounds-data.js", "js/ui/backgrounds.js", "js/ui/dom.js", "js/ui/header.js", "js/ui/plan-ui.js", "js/ui/screens/adventure.js", "js/ui/screens/falling.js", "js/ui/screens/home.js", "js/ui/screens/michi.js", "js/ui/screens/plan.js", "js/ui/screens/play.js", "js/ui/screens/results.js", "js/ui/screens/settings.js", "js/ui/screens/setup.js", "js/ui/screens/stats.js"];
const SHELL_CACHE = `shell-${VERSION}`;
const MEDIA_CACHE = 'media-v1';
const FONT_CACHE = 'fonts-v1';

self.addEventListener('install', (event) => {
  // cache: 'reload' – annars kan webbläsarens HTTP-cache ge gamla filer till den nya versionen.
  event.waitUntil(caches.open(SHELL_CACHE).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('shell-') && k !== SHELL_CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

const isMedia = (url) => /\/(img|audio)\//.test(url.pathname) && !url.pathname.endsWith('index.json');

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  if (url.origin === 'https://fonts.googleapis.com' || url.origin === 'https://fonts.gstatic.com') {
    event.respondWith(
      caches.open(FONT_CACHE).then(async (c) => {
        const hit = await c.match(req);
        const net = fetch(req)
          .then((res) => (res.ok || res.type === 'opaque' ? c.put(req, res.clone()).then(() => res) : res))
          .catch(() => hit);
        return hit ?? net;
      }),
    );
    return;
  }
  if (url.origin !== location.origin) return;

  if (req.mode === 'navigate') {
    event.respondWith(caches.match('index.html', { cacheName: SHELL_CACHE }).then((hit) => hit ?? fetch(req)));
    return;
  }

  if (isMedia(url)) {
    event.respondWith(
      caches.open(MEDIA_CACHE).then(async (c) => {
        const hit = await c.match(req, { ignoreSearch: true });
        if (hit) return hit;
        const res = await fetch(req);
        if (res.ok) c.put(req, res.clone());
        return res;
      }),
    );
    return;
  }

  event.respondWith(caches.match(req, { cacheName: SHELL_CACHE, ignoreSearch: true }).then((hit) => hit ?? fetch(req)));
});

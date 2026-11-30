// Bakgrundsbilder som långsamt glider över i varandra (Ken Burns-zoom + mjuk övertoning).
// Två lager växlar: nästa bild laddas klart innan den tonas in, så det aldrig blinkar.

import { BACKGROUNDS } from './backgrounds-data.js';
import { store } from '../engine/progress.js';

const SHOW_MS = 22_000; // hur länge en bild visas
const FADE_MS = 2_500; // måste matcha transition i CSS (.bg-layer)

let layers = [];
let credit = null;
let order = [];
let pos = -1;
let front = 0;
let timer = 0;
let started = false;
let scene = null; // låst bild (t.ex. äventyrets scen) – rotationen pausas

/** Blanda, men så att samma tema inte kommer två gånger i rad. */
export function playlist(list = BACKGROUNDS, rand = Math.random) {
  const pool = [...list].sort(() => rand() - 0.5);
  const out = [];
  while (pool.length) {
    const i = pool.findIndex((b) => b.theme !== out.at(-1)?.theme);
    out.push(...pool.splice(i < 0 ? 0 : i, 1));
  }
  return out;
}

const enabled = () => store.state.prefs.backgrounds !== false;

function load(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(src);
    img.onerror = reject;
    img.src = src;
  });
}

async function show(next, fixed = null) {
  const bg = fixed ?? order[next];
  try {
    await load(`img/bg/${bg.file}`);
  } catch {
    return schedule(next + 1, 0); // trasig bild: hoppa över
  }
  if (!enabled()) return;
  if (!fixed) pos = next;
  if (scene && !fixed) return; // en scen har tagit över medan bilden laddades
  if (fixed && scene !== fixed.file) return; // en annan scen hann före
  const back = layers[1 - front];
  back.style.backgroundImage = `url("img/bg/${bg.file}")`;
  back.classList.remove('zoom');
  void back.offsetWidth; // starta om zoomen
  back.classList.add('zoom', 'on');
  layers[front].classList.remove('on');
  front = 1 - front;
  credit.classList.remove('on');
  setTimeout(() => {
    credit.textContent = '';
    credit.append('📷 ', Object.assign(document.createElement('a'), { href: bg.source, target: '_blank', rel: 'noopener', textContent: `${bg.artist} · ${bg.license}` }));
    credit.title = bg.title;
    credit.classList.add('on');
  }, FADE_MS / 2);
  if (!fixed) schedule(pos + 1, SHOW_MS);
}

function schedule(next, ms) {
  clearTimeout(timer);
  timer = setTimeout(() => {
    if (document.hidden) return schedule(next, 2000); // vänta tills appen syns igen
    show(next % order.length);
  }, ms);
}

/** Starta (eller stoppa) bakgrunden enligt inställningen. Kan anropas flera gånger. */
export function initBackgrounds() {
  if (!layers.length) {
    const wrap = document.createElement('div');
    wrap.className = 'bg-wrap';
    wrap.setAttribute('aria-hidden', 'true');
    layers = [0, 1].map(() => {
      const l = document.createElement('div');
      l.className = 'bg-layer';
      wrap.append(l);
      return l;
    });
    const veil = document.createElement('div');
    veil.className = 'bg-veil';
    wrap.append(veil);
    credit = document.createElement('div');
    credit.className = 'bg-credit';
    document.body.prepend(wrap);
    document.body.append(credit);
  }
  document.body.classList.toggle('has-bg', enabled());
  document.body.classList.toggle('no-bg-zoom', store.state.prefs.bgZoom === false);
  if (!enabled()) {
    clearTimeout(timer);
    started = false;
    layers.forEach((l) => l.classList.remove('on'));
    credit.classList.remove('on');
    return;
  }
  if (started) return;
  started = true;
  if (!order.length) order = playlist();
  show((pos + 1) % order.length);
}

/** Visa en bestämd bild (t.ex. en scen i äventyret) tills clearScene() anropas. */
export function setScene(file) {
  if (!enabled() || !file || scene === file) return;
  scene = file;
  clearTimeout(timer);
  const bg = BACKGROUNDS.find((b) => b.file === file) ?? { file, artist: '', license: '', source: '', title: '' };
  show(0, bg);
}

export function clearScene() {
  if (!scene) return;
  scene = null;
  if (enabled() && order.length) schedule(pos + 1, 1500);
}

/** Hoppa direkt till nästa bild (knapp i inställningarna). */
export function nextBackground() {
  if (enabled() && order.length) show((pos + 1) % order.length);
}

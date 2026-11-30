// Japanskt tal. Två motorer:
//   1. "server": neurala röster via serve.py (/tts → edge-tts). Bäst kvalitet, ljudet cachas.
//      Utan server (den statiska versionen på GitHub Pages) spelas förinspelade filer ur
//      audio/ (audio/index.json: text → fil) – samma röst, och det fungerar offline.
//   2. "browser": Web Speech API – reserv om servern saknar edge-tts eller inte svarar,
//      och för det som inte finns inspelat (slumpade tal, Vägvisarens banor).
// Inställningar (röst, tempo, motor) ligger i store.state.prefs.

import { store } from './progress.js';

let browserVoice = null;
let server = null; // { voices: {id: namn}, default }
let offline = null; // { voice, files: { text: filnamn } } – förinspelat ljud i den statiska versionen
const listeners = new Set();
const notify = () => listeners.forEach((fn) => fn());

export const TEMPOS = [
  { value: '+0%', label: 'Normal', browserRate: 1 },
  { value: '-20%', label: 'Långsam', browserRate: 0.8 },
  { value: '-35%', label: 'Mycket långsam', browserRate: 0.65 },
];

export const SAMPLE_TEXT = 'こんにちは。さんびゃくよんじゅうごまん。よじはん。じゅうよっか。';

function initBrowser() {
  if (!('speechSynthesis' in window)) return;
  const choose = () => {
    const voices = speechSynthesis.getVoices();
    const v = voices.find((x) => x.lang === 'ja-JP') ?? voices.find((x) => x.lang?.toLowerCase().startsWith('ja')) ?? null;
    if (v !== browserVoice) {
      browserVoice = v;
      notify();
    }
  };
  choose();
  speechSynthesis.addEventListener?.('voiceschanged', choose);
}

async function initServer() {
  try {
    const res = await fetch('/tts/status', { cache: 'no-store' });
    const json = res.ok ? await res.json() : {};
    if (json.ok) {
      server = json;
      notify();
    }
  } catch {
    /* ingen server-TTS */
  }
  if (!server) await initOffline();
}

async function initOffline() {
  try {
    const res = await fetch('audio/index.json');
    if (!res.ok) return;
    offline = await res.json();
    server = { voices: { [offline.voice]: 'Nanami (inspelad)' }, default: offline.voice };
    notify();
  } catch {
    /* ingen inspelning – webbläsarens röst används */
  }
}

/** Kör appen utan server, med förinspelat ljud? */
export const isOffline = () => !!offline;

export function initSpeech() {
  initBrowser();
  initServer();
}

const prefs = () => store.state.prefs;

/** Vilken motor används just nu: 'server', 'browser' eller null. */
export function speechEngine() {
  if (server && prefs().tts !== 'browser') return 'server';
  return browserVoice ? 'browser' : null;
}
export const speechAvailable = () => speechEngine() !== null;
export const serverVoices = () => server?.voices ?? null;
export const hasBrowserVoice = () => !!browserVoice;

export function onSpeechChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

// ---- Servertal med cache i minnet ---------------------------------------------------
const audioCache = new Map(); // url → Promise<objectURL>
const MAX_CACHED = 300;
let token = 0;

function ttsUrl(text) {
  if (offline) return offline.files[text] ? `audio/${offline.files[text]}` : null;
  const p = prefs();
  const voice = server.voices[p.voice] ? p.voice : server.default;
  return `/tts?${new URLSearchParams({ text, voice, rate: p.rate ?? '+0%' })}`;
}

function load(url) {
  if (!audioCache.has(url)) {
    const promise = fetch(url)
      .then((res) => {
        if (!res.ok) throw new Error(`TTS ${res.status}`);
        return res.blob();
      })
      .then((blob) => URL.createObjectURL(blob));
    promise.catch(() => audioCache.delete(url));
    audioCache.set(url, promise);
    if (audioCache.size > MAX_CACHED) {
      const oldest = audioCache.keys().next().value;
      audioCache.get(oldest).then(URL.revokeObjectURL, () => {});
      audioCache.delete(oldest);
    }
  }
  return audioCache.get(url);
}

/** Hämta ljudet i förväg så att det spelas direkt när det behövs. */
export function prefetch(text) {
  const url = text && speechEngine() === 'server' && ttsUrl(text);
  if (url) load(url).catch(() => {});
}

function speakBrowser(text) {
  if (!browserVoice) return;
  const u = new SpeechSynthesisUtterance(text);
  u.voice = browserVoice;
  u.lang = browserVoice.lang;
  u.rate = (TEMPOS.find((t) => t.value === prefs().rate) ?? TEMPOS[0]).browserRate * 0.9;
  speechSynthesis.speak(u);
}

// ---- Uppspelning -------------------------------------------------------------------------
// En enda ljudspelare som "låses upp" vid första klick/tangent. Webbläsare (Firefox, Safari på
// iPhone) blockerar annars ljud som startar av sig självt – t.ex. i Lyssna-lägen. Blockerat ljud
// ska inte ersättas av den mekaniska webbläsarrösten; den används bara om servertalet går sönder.
let player = null;
let unlocked = false;
let blockedHint = false;
/** Vad som hände senast (visas under ⚙️): { engine: 'server'|'browser'|'blocked', reason?, at } */
export let lastSpeech = null;

function silentWavUrl() {
  // 1 sample tyst WAV (44 byte header + 2 byte data). data:-URL:er stoppas av CSP, blob: tillåts.
  const buf = new ArrayBuffer(46);
  const v = new DataView(buf);
  const w = (o, str) => [...str].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  w(0, 'RIFF'); v.setUint32(4, 38, true); w(8, 'WAVE'); w(12, 'fmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, 8000, true); v.setUint32(28, 16000, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  w(36, 'data'); v.setUint32(40, 2, true); v.setInt16(44, 0, true);
  return URL.createObjectURL(new Blob([buf], { type: 'audio/wav' }));
}

function getPlayer() {
  player ??= new Audio();
  return player;
}

function unlock() {
  if (unlocked) return;
  const a = getPlayer();
  if (!a.src) a.src = silentWavUrl();
  a.play().then(() => (unlocked = true), () => {});
}
if (typeof window !== 'undefined') {
  for (const ev of ['pointerdown', 'keydown', 'touchend']) window.addEventListener(ev, unlock, { capture: true, passive: true });
}

function setLast(engine, reason) {
  lastSpeech = { engine, reason, at: Date.now() };
  notify();
}

export async function speak(text) {
  if (!text) return;
  stopSpeech();
  const my = ++token;
  const url = speechEngine() === 'server' && ttsUrl(text);
  if (speechEngine() === 'server' && !url) {
    setLast('browser', 'just den här texten finns inte inspelad');
    return speakBrowser(text);
  }
  if (url) {
    let src;
    try {
      src = await load(url);
    } catch (err) {
      if (my !== token) return;
      console.warn('Servertal misslyckades, använder webbläsarens röst', err);
      setLast('browser', `servern svarade inte (${err.message})`);
      return speakBrowser(text);
    }
    if (my !== token) return; // något nytt hann spelas
    const a = getPlayer();
    a.src = src;
    // Inspelat ljud har bara normalt tempo – sakta ner vid uppspelning (tonhöjden behålls).
    a.playbackRate = offline ? (TEMPOS.find((t) => t.value === prefs().rate) ?? TEMPOS[0]).browserRate : 1;
    try {
      await a.play();
      unlocked = true;
      setLast('server');
    } catch (err) {
      if (my !== token) return;
      if (err.name === 'NotAllowedError') {
        // Webbläsaren blockerade autouppspelning – vänta på ett klick i stället för att byta röst.
        setLast('blocked', 'webbläsaren blockerade ljudet');
        if (!blockedHint) {
          blockedHint = true;
          import('../ui/dom.js').then(({ toast }) => toast('Webbläsaren stoppade ljudet – tryck på 🔊 för att lyssna.', { icon: '🔇' })).catch(() => {});
        }
        return;
      }
      console.warn('Kunde inte spela servertalet, använder webbläsarens röst', err);
      setLast('browser', `kunde inte spela ljudet (${err.name})`);
      speakBrowser(text);
    }
    return;
  }
  setLast('browser', server ? 'du har valt webbläsarens röst' : 'servertal saknas');
  speakBrowser(text);
}

export function stopSpeech() {
  token++;
  if (player && !player.paused) player.pause();
  if ('speechSynthesis' in window) speechSynthesis.cancel();
}

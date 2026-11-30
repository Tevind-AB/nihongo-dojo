// Synkar progress med servern (per inloggad användare), så att mobil och dator delar samma framsteg.
//
// - Vid start: hämta serverns version och slå ihop med det som finns lokalt (merge.js).
// - Efter varje sparning: ladda upp (med lite fördröjning, så att flera sparningar blir ett anrop).
// - När appen får fokus igen / nätet kommer tillbaka: hämta igen (man kan ha spelat på en annan enhet).
// - Servern har ett versionsnummer (rev). Har en annan enhet hunnit före svarar den 409 med sin
//   version – då slår vi ihop och försöker igen. Inget skrivs alltså över i onödan.
// Lokalt sparas allt som förut i localStorage, så appen fungerar även offline.

import { store } from './progress.js';
import { freshState } from './storage.js';
import { mergeStates, sameState } from './merge.js';

export const status = {
  enabled: false,
  user: null,
  rev: 0,
  lastSync: null,
  phase: 'off', // off | syncing | ok | offline | error
};

const listeners = new Set();
const notify = () => listeners.forEach((fn) => fn(status));
export function onSyncChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

let onRemote = () => {};
let pushTimer = null;
let pushing = false;
let pending = false;
let forceNext = false;

const setPhase = (phase) => {
  status.phase = phase;
  if (phase === 'ok') status.lastSync = Date.now();
  notify();
};

function toLogin() {
  location.href = '/login';
}

/** Slå ihop serverns version med den lokala. Anropar onRemote om något ändrades. */
function applyRemote(data) {
  status.rev = data.rev ?? 0;
  if (!data.state) return;
  const local = store.state;
  const merged = { ...mergeStates(data.state, local), owner: status.user };
  if (!sameState(merged, local)) {
    store.replace(merged);
    onRemote();
  }
}

export async function pull() {
  if (!status.enabled) return;
  setPhase('syncing');
  try {
    const res = await fetch('/api/progress', { cache: 'no-store' });
    if (res.status === 401) return toLogin();
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    applyRemote(data);
    if (!data.state || !sameState(data.state, store.state)) schedulePush(false, 0);
    else setPhase('ok');
  } catch {
    setPhase('offline');
  }
}

function schedulePush(force = false, delay = 1500) {
  if (!status.enabled) return;
  forceNext ||= force;
  clearTimeout(pushTimer);
  pushTimer = setTimeout(push, delay);
}

async function push({ keepalive = false } = {}) {
  pushTimer = null;
  if (pushing) {
    pending = true;
    return;
  }
  pushing = true;
  setPhase('syncing');
  try {
    const body = JSON.stringify({ state: { ...store.state, owner: status.user }, baseRev: status.rev, force: forceNext });
    const init = { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body };
    let res;
    try {
      res = await fetch('/api/progress', { ...init, keepalive });
    } catch (err) {
      if (!keepalive) throw err;
      res = await fetch('/api/progress', init); // keepalive har en storleksgräns (64 kB)
    }
    if (res.status === 401) return toLogin();
    if (res.status === 409) {
      applyRemote(await res.json()); // någon annan enhet hann före: slå ihop och försök igen
      pending = true;
    } else if (res.ok) {
      status.rev = (await res.json()).rev;
      forceNext = false;
      setPhase('ok');
    } else {
      setPhase('error');
    }
  } catch {
    setPhase('offline');
  } finally {
    pushing = false;
    if (pending) {
      pending = false;
      schedulePush(false, 200);
    }
  }
}

/** Ladda upp direkt (t.ex. när appen göms på mobilen). */
function flush() {
  if (pushTimer) {
    clearTimeout(pushTimer);
    push({ keepalive: true });
  }
}

export const syncNow = () => pull();

/**
 * Starta synken. onRemoteChange anropas när data från en annan enhet har slagits in,
 * så att skärmen kan ritas om.
 */
export async function initSync({ onRemoteChange } = {}) {
  let me;
  try {
    me = await (await fetch('/api/me', { cache: 'no-store' })).json();
  } catch {
    return status; // ingen server (t.ex. statisk hosting) – bara lokalt
  }
  if (me.auth && !me.user) return toLogin();
  if (!me.user) return status; // inloggning avstängd → ingen synk

  status.enabled = true;
  status.user = me.user;
  onRemote = onRemoteChange ?? (() => {});

  // Har en annan användare spelat i den här webbläsaren? Spara undan deras data och börja om.
  if (store.state.owner && store.state.owner !== me.user) {
    try {
      localStorage.setItem(`nihongo-dojo:backup:${store.state.owner}`, JSON.stringify(store.state));
    } catch {
      /* ignore */
    }
    store.replace({ ...freshState(), owner: me.user });
    onRemote();
  }

  store.listeners.add(({ force }) => schedulePush(force));
  document.addEventListener('visibilitychange', () => (document.visibilityState === 'hidden' ? flush() : pull()));
  window.addEventListener('online', () => pull());
  window.addEventListener('pagehide', flush);

  await pull();
  return status;
}

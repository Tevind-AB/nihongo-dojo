// Offline i den statiska versionen (GitHub Pages): registrera service workern och ladda ner
// alla bilder och allt inspelat ljud i bakgrunden, så att appen fungerar helt utan nät.
// Gör ingenting när appen körs via serve.py (då finns inget manifest i index.html).

export const offlineStatus = { active: false, done: 0, total: 0, finished: false };
const listeners = new Set();
const notify = () => listeners.forEach((fn) => fn(offlineStatus));
export const onOfflineChange = (fn) => (listeners.add(fn), () => listeners.delete(fn));

export async function initOffline() {
  if (!('serviceWorker' in navigator) || !document.querySelector('link[rel="manifest"]')) return;
  try {
    await navigator.serviceWorker.register('sw.js');
    await navigator.serviceWorker.ready;
    navigator.storage?.persist?.().catch(() => {});
    const { files } = await (await fetch('offline.json', { cache: 'no-store' })).json();
    offlineStatus.active = true;
    offlineStatus.total = files.length;
    const cache = await caches.open('media-v1');
    const have = new Set((await cache.keys()).map((r) => new URL(r.url).pathname));
    const base = new URL('.', location.href);
    const todo = files.filter((f) => !have.has(new URL(f, base).pathname));
    offlineStatus.done = files.length - todo.length;
    notify();
    // Några i taget, så att appen inte blir seg medan man spelar.
    for (let i = 0; i < todo.length; i += 6) {
      await Promise.all(todo.slice(i, i + 6).map((f) => cache.add(f).then(() => offlineStatus.done++, () => {})));
      if (i % 60 === 0) notify();
    }
    offlineStatus.finished = offlineStatus.done >= offlineStatus.total;
    notify();
  } catch (err) {
    console.warn('Offline-läget kunde inte startas', err);
  }
}

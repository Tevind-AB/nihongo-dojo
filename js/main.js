// Startpunkt: enkel hash-router + "app"-objekt som skärmarna använder för att navigera.

import { h, mount } from './ui/dom.js';
import { renderHeader } from './ui/header.js';
import { initSpeech } from './engine/speech.js';
import { initOffline } from './engine/offline.js';
import { initSync } from './engine/sync.js';
import { initBackgrounds } from './ui/backgrounds.js';
import { getChallenge } from './challenges/index.js';
import { homeScreen } from './ui/screens/home.js';
import { setupScreen } from './ui/screens/setup.js';
import { playScreen } from './ui/screens/play.js';
import { resultsScreen } from './ui/screens/results.js';
import { statsScreen } from './ui/screens/stats.js';
import { settingsScreen } from './ui/screens/settings.js';
import { planScreen } from './ui/screens/plan.js';
import { fallingScreen } from './ui/screens/falling.js';
import { adventureScreen } from './ui/screens/adventure.js';
import { michiScreen } from './ui/screens/michi.js';
import { getMode } from './engine/session.js';

const root = document.getElementById('app');
let cleanup = null;
let headerSlot = null;
let currentScreen = null;

/** Visar en skärm. Skärmfunktionen får (main, app, ...args) och kan returnera en cleanup-funktion. */
function show(screen, ...args) {
  cleanup?.();
  cleanup = null;
  currentScreen = screen;
  window.scrollTo(0, 0);
  const main = h('main', { class: 'screen' });
  headerSlot = h('div', null, renderHeader());
  mount(root, headerSlot, main);
  cleanup = screen(main, app, ...args) ?? null;
}

const app = {
  play: (challenge, options, modeId) =>
    getMode(modeId).screen === 'falling' ? show(fallingScreen, challenge, options) : show(playScreen, challenge, options, modeId),
  results: (challenge, options, modeId, result) => show(resultsScreen, challenge, options, modeId, result),
  setup: (challenge) => {
    const target = `#/c/${challenge.id}`;
    if (location.hash.split('?')[0] === target) route();
    else location.hash = target;
  },
  refreshHeader: () => headerSlot && mount(headerSlot, renderHeader()),
  rerender: () => route(),
};

function route() {
  const [path, query = ''] = location.hash.replace(/^#\/?/, '').split('?');
  const [page, id] = path.split('/');
  const params = new URLSearchParams(query);
  if (page === 'c' && getChallenge(id)) return show(setupScreen, getChallenge(id), params.get('plan'));
  if (page === 'plan') return show(planScreen);
  if (page === 'adventure') return show(adventureScreen, id);
  if (page === 'michi') return show(michiScreen);
  if (page === 'stats') return show(statsScreen);
  if (page === 'settings') return show(settingsScreen);
  return show(homeScreen);
}

initSpeech();
initBackgrounds();
initOffline();
window.addEventListener('hashchange', route);
route();
// Synka progress med servern (om man är inloggad). Ny data från en annan enhet ritar om skärmen –
// utom mitt i en runda eller på resultatskärmen, där bara sidhuvudet uppdateras.
initSync({
  onRemoteChange: () => (initBackgrounds(), [playScreen, fallingScreen, resultsScreen, adventureScreen, michiScreen].includes(currentScreen) ? app.refreshHeader() : route()),
});

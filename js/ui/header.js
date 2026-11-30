import { h } from './dom.js';
import { store, levelInfo, currentStreak, playedToday } from '../engine/progress.js';

export function renderHeader() {
  const li = levelInfo(store.state.xp);
  const streak = currentStreak();
  const soundBtn = h(
    'button',
    {
      class: 'icon-btn',
      title: 'Ljud av/på',
      onclick: () => {
        store.state.prefs.sound = !store.state.prefs.sound;
        store.save();
        soundBtn.textContent = store.state.prefs.sound ? '🔔' : '🔕';
      },
    },
    store.state.prefs.sound ? '🔔' : '🔕',
  );

  return h(
    'header',
    { class: 'topbar' },
    h('a', { href: '#/', class: 'brand' }, h('span', { class: 'brand-mark', lang: 'ja' }, '道'), h('span', { class: 'brand-name' }, 'Nihongo Dōjō')),
    h(
      'nav',
      { class: 'topnav' },
      h(
        'a',
        { href: '#/stats', class: `pill streak ${playedToday() ? 'lit' : ''}`, title: playedToday() ? 'Du har tränat idag' : 'Träna idag för att hålla streaken' },
        '🔥 ',
        String(streak),
      ),
      h(
        'a',
        { href: '#/stats', class: 'pill level', title: `${li.rank.name} · ${li.into}/${li.needed} XP till nästa nivå` },
        h('span', { class: 'belt', style: { background: li.rank.color } }),
        `Nivå ${li.level}`,
        h('span', { class: 'xpbar' }, h('span', { style: { width: `${li.pct * 100}%` } })),
      ),
      h('a', { href: '#/plan', class: 'icon-btn', title: 'Kursplan' }, '📋'),
      soundBtn,
      h('a', { href: '#/settings', class: 'icon-btn', title: 'Inställningar (röst, tempo, ljud)' }, '⚙️'),
    ),
  );
}

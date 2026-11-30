import { h, mount, fmt } from '../dom.js';
import { CHALLENGES } from '../../challenges/index.js';
import { store, challengeData, masteryShare, levelInfo, currentStreak, playedToday } from '../../engine/progress.js';
import { sortedPlan } from '../../engine/plan.js';
import { planRow } from '../plan-ui.js';

const GREETINGS = ['こんにちは', 'おかえり', 'がんばって', 'よろしく'];

export function homeScreen(el, app) {
  const li = levelInfo(store.state.xp);
  const greeting = GREETINGS[new Date().getDate() % GREETINGS.length];

  mount(
    el,
    h(
      'section',
      { class: 'hero' },
      h('div', { class: 'hero-jp', lang: 'ja' }, greeting),
      h('h1', null, playedToday() ? 'Bra jobbat idag! En runda till?' : 'Dags för dagens träning.'),
      h(
        'p',
        { class: 'muted' },
        `${li.rank.name} (${li.rank.kanji}) · Nivå ${li.level} · ${fmt(store.state.xp)} XP · `,
        currentStreak() ? `🔥 ${currentStreak()} dagar i rad` : 'Starta en streak idag',
      ),
    ),
    planSection(app, () => homeScreen(el, app)),
    h('div', { class: 'game-entries' }, adventureCard(), michiCard()),
    h('h2', { class: 'section-title' }, 'Utmaningar'),
    h('div', { class: 'card-grid' }, ...CHALLENGES.map(challengeCard), comingSoon()),
  );
}

function challengeCard(c) {
  const cd = challengeData(c.id);
  const ms = masteryShare(c);
  const best = Math.max(0, ...Object.values(cd.best));
  return h(
    'a',
    { class: 'challenge-card', href: `#/c/${c.id}`, style: { '--accent': c.color } },
    h('div', { class: 'cc-icon', lang: 'ja' }, c.icon),
    h('div', { class: 'cc-body' }, h('div', { class: 'cc-title' }, c.title, ' ', h('span', { class: 'cc-sub', lang: 'ja' }, c.subtitle)), h('p', { class: 'cc-desc' }, c.description)),
    h(
      'div',
      { class: 'cc-foot' },
      ms ? h('div', { class: 'meter', title: `${ms.done}/${ms.total} bemästrade` }, h('span', { style: { width: `${ms.pct * 100}%` } })) : null,
      h('div', { class: 'cc-stats' }, ms ? h('span', null, `${ms.done}/${ms.total} bemästrade`) : null, h('span', null, best ? `🏆 ${fmt(best)}` : 'Inte spelad än')),
    ),
  );
}

/** Ingång till textäventyret. */
function adventureCard() {
  const adv = store.state.adventure;
  const running = adv && Object.values(adv.runs ?? {}).some((r) => !r.finished);
  return h(
    'a',
    { class: 'adv-entry', href: '#/adventure' },
    h('div', { class: 'adv-entry-icon', lang: 'ja' }, '狐'),
    h('div', null, h('b', null, '📜 Äventyr'), h('div', { class: 'muted' }, 'Textäventyr bland yokai i gamla Japan – det du förstår av japanskan avgör hur det går.')),
    h('span', { class: 'adv-entry-go' }, running ? 'Fortsätt →' : 'Spela →'),
  );
}

/** Ingång till Vägvisaren. */
function michiCard() {
  return h(
    'a',
    { class: 'adv-entry michi-entry', href: '#/michi' },
    h('div', { class: 'adv-entry-icon', lang: 'ja' }, '道'),
    h('div', null, h('b', null, '🧭 Vägvisaren'), h('div', { class: 'muted' }, 'Led räven med japanska vägbeskrivningar: みぎ, ひだり, まっすぐ …')),
    h('span', { class: 'adv-entry-go' }, 'Spela →'),
  );
}

function comingSoon() {
  return h(
    'div',
    { class: 'challenge-card ghost' },
    h('div', { class: 'cc-icon', lang: 'ja' }, '＋'),
    h('div', { class: 'cc-body' }, h('div', { class: 'cc-title' }, 'Fler utmaningar'), h('p', { class: 'cc-desc' }, 'Kanji, ordförråd, partiklar, klockan, räkneord… Lägg till en ny fil i js/challenges/.')),
  );
}

function planSection(app, rerender) {
  const { open, done } = sortedPlan();
  return h(
    'section',
    { class: 'home-plan' },
    h('div', { class: 'section-head' }, h('h2', { class: 'section-title' }, '📋 Kursplan'), h('a', { href: '#/plan', class: 'link-btn' }, `Hela planen (${done.length} klara) →`)),
    open.length
      ? h('div', { class: 'plan-list' }, open.slice(0, 3).map((item) => planRow(item, app, { compact: true, onChange: rerender })))
      : h('p', { class: 'muted' }, 'Allt i kursplanen är avbockat! ', h('a', { href: '#/plan' }, 'Lägg till nästa sak kursen tar upp →')),
  );
}

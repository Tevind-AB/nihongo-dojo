// Kursplanen: det man ska lära sig, i den ordning kursen går. Sparas i progress (store.state.plan)
// och synkas därför mellan enheter. Varje punkt har ett eget updatedAt, och borttagna punkter
// ligger kvar som "gravstenar" (deleted: true) så att synken inte väcker dem till liv igen.
//
// Punkt: { id, title, note?, due: 'YYYY-MM-DD' | null, done, doneAt, link?: { challenge, options },
//          order, createdAt, updatedAt, deleted?, xpAwarded? }

import { store } from './progress.js';
import { evaluateAchievements } from './achievements.js';

export const PLAN_XP = 25; // XP första gången en punkt bockas av

/** Startlistan (din kurs hittills). Fasta id:n så att två enheter inte skapar dubbletter. */
const SEED = [
  { id: 'seed-hiragana', title: 'Hiragana', done: true, link: { challenge: 'hiragana', options: { groups: ['basic', 'dakuten', 'yoon'], mode: 'mixed' } } },
  { id: 'seed-katakana', title: 'Katakana', done: true, link: { challenge: 'katakana', options: { groups: ['basic', 'dakuten', 'yoon'], mode: 'mixed' } } },
  { id: 'seed-manader', title: 'Månader', done: true, link: { challenge: 'time', options: { groups: ['month'] } } },
  { id: 'seed-rakna', title: 'Räkna', done: true, link: { challenge: 'numbers', options: { ranges: ['r0', 'r1', 'r2', 'r3', 'r4', 'r5'] } } },
  { id: 'seed-dagar', title: 'Dagar', note: 'Veckodagar och datum (ついたち, ふつか …)', due: '2026-11-23', link: { challenge: 'time', options: { groups: ['weekday', 'date', 'fulldate'] } } },
  { id: 'seed-klockan', title: 'Klockan', due: '2026-11-23', link: { challenge: 'time', options: { groups: ['hour', 'minute', 'clock'] } } },
];

/**
 * Punkter som lagts till i efterhand (t.ex. inför en ny lektion). De läggs in i befintliga planer
 * om id:t saknas – även en borttagen punkt räknas som "finns", så den kommer inte tillbaka.
 * replaces: är den gamla punkten fortfarande öppen och orörd får den bara den nya deadlinen
 * i stället för att få en dubblett bredvid sig.
 */
const ADDED = [
  {
    id: 'seed-relativ-tid',
    title: 'Relativ tid: i förrgår … i övermorgon',
    note: 'Dagar, morgnar, kvällar, veckor, månader och år – och kunna höra dem.',
    due: '2026-11-30',
    order: 100,
    link: { challenge: 'relative', options: { groups: ['day', 'morning', 'evening', 'week', 'month', 'year'], every: true, mode: 'mixed' } },
  },
  { id: 'seed-rep-hiragana', title: 'Repetera hiragana', due: '2026-11-30', order: 101, link: { challenge: 'hiragana', options: { groups: ['basic', 'dakuten', 'yoon'], mode: 'mixed' } } },
  { id: 'seed-rep-klockan', title: 'Repetera klockan', due: '2026-11-30', order: 102, replaces: 'seed-klockan', link: { challenge: 'time', options: { groups: ['hour', 'minute', 'clock'], mode: 'mixed' } } },
  { id: 'seed-rep-dagar', title: 'Repetera dagar', note: 'Veckodagar och datum', due: '2026-11-30', order: 103, replaces: 'seed-dagar', link: { challenge: 'time', options: { groups: ['weekday', 'date', 'fulldate'], mode: 'mixed' } } },
  // Lektion 1 klart + förberedelse inför lektion 2 (torsdag 3 december).
  { id: 'seed-l1-ord', title: 'Lektion 1: yrken, platser och länder', note: '先生・生徒・学生・会社員・銀行員・医者・研究者・エンジニア・大学・病院', due: '2026-12-03', order: 110, link: { challenge: 'vocab', options: { lessons: ['L1'], mode: 'mixed' } } },
  { id: 'seed-partiklar', title: 'Partiklar: は・も・の・か (och が・に・で・と)', note: 'Orangeの社員, わたしも, 〜ですか', due: '2026-12-03', order: 111, link: { challenge: 'grammar', options: { groups: ['wamo', 'no', 'end', 'basic'], mode: 'mixed' } } },
  { id: 'seed-samtal-l1', title: 'Samtal: presentera dig', note: 'はじめまして, あの方はどなたですか, 〜も〜ですか', due: '2026-12-03', order: 112, link: { challenge: 'kaiwa', options: { groups: ['hajime', 'hito', 'mo'], mode: 'mixed' } } },
  { id: 'seed-l2-ord', title: 'Inför lektion 2: saker (本・かさ・かばん …)', due: '2026-12-03', order: 113, link: { challenge: 'vocab', options: { lessons: ['L2'], mode: 'mixed' } } },
  { id: 'seed-l2-kosoado', title: 'Inför lektion 2: これ・この・だれの・なんの', note: 'これ/それ/あれ står ensamma, この/その/あの + substantiv', due: '2026-12-03', order: 114, link: { challenge: 'grammar', options: { groups: ['kosoado', 'qword'], mode: 'mixed' } } },
  { id: 'seed-samtal-l2', title: 'Inför lektion 2: samtal', note: 'これ、お土産です · これからお世話になります', due: '2026-12-03', order: 115, link: { challenge: 'kaiwa', options: { groups: ['kore', 'omiyage'], mode: 'mixed' } } },
];

const asItem = (s, i) => ({ note: '', due: null, done: false, doneAt: s.done ? 0 : null, xpAwarded: !!s.done, order: i, createdAt: 0, updatedAt: 0, ...s });

function seedItems() {
  return SEED.map(asItem);
}

/** Kursplanen (skapas med startlistan första gången, och får nya tillagda punkter). */
export function planItems({ includeDeleted = false } = {}) {
  if (!Array.isArray(store.state.plan)) store.state.plan = seedItems();
  for (const { replaces, ...s } of ADDED) {
    if (store.state.plan.some((p) => p.id === s.id)) continue;
    const old = replaces && store.state.plan.find((p) => p.id === replaces && !p.deleted && !p.done && !p.updatedAt);
    // Fasta tidsstämplar så att alla enheter kommer fram till samma sak: den nya deadlinen och
    // gravstenen (1) slår den orörda punkten (0), och en riktig repetera-punkt (2) slår gravstenen –
    // har en annan enhet redan bockat av den gamla punkten ska repetera-punkten finnas.
    if (old) Object.assign(old, { due: s.due, updatedAt: 1 });
    store.state.plan.push(asItem(old ? { ...s, deleted: true, updatedAt: 1 } : { ...s, updatedAt: 2 }, s.order));
  }
  return includeDeleted ? store.state.plan : store.state.plan.filter((p) => !p.deleted);
}

const newId = () => `p-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

export function addItem({ title, due = null, note = '', link = null }) {
  const items = planItems({ includeDeleted: true });
  const now = Date.now();
  const item = { id: newId(), title: title.trim(), note, due: due || null, done: false, doneAt: null, link, order: Math.max(-1, ...items.map((p) => p.order ?? 0)) + 1, createdAt: now, updatedAt: now };
  items.push(item);
  store.save();
  return item;
}

export function updateItem(id, changes) {
  const item = planItems({ includeDeleted: true }).find((p) => p.id === id);
  if (!item) return null;
  Object.assign(item, changes, { updatedAt: Date.now() });
  store.save();
  return item;
}

export function removeItem(id) {
  return updateItem(id, { deleted: true });
}

/** Flytta en punkt ett steg upp (-1) eller ner (+1) bland de ej avbockade. */
export function moveItem(id, dir) {
  const list = sortedPlan().open;
  const i = list.findIndex((p) => p.id === id);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= list.length) return;
  const [a, b] = [list[i], list[j]];
  const now = Date.now();
  [a.order, b.order] = [b.order, a.order];
  if (a.order === b.order) a.order += dir;
  a.updatedAt = b.updatedAt = now;
  store.save();
}

/**
 * Bocka av / ångra. Första avbockningen ger XP. Returnerar { xp, unlocked } för att kunna fira.
 */
export function toggleDone(id, achievementList = []) {
  const item = planItems().find((p) => p.id === id);
  if (!item) return { xp: 0, unlocked: [] };
  item.done = !item.done;
  item.doneAt = item.done ? Date.now() : null;
  item.updatedAt = Date.now();
  let xp = 0;
  if (item.done && !item.xpAwarded) {
    item.xpAwarded = true;
    xp = PLAN_XP;
    store.state.xp += xp;
  }
  const result = { challengeId: 'plan', mode: 'plan', answered: 0, correct: 0, wrong: 0, score: 0, bestStreak: 0, history: [], planItem: item };
  const unlocked = item.done ? evaluateAchievements(achievementList, { state: store.state, result, info: { levelAfter: 0 } }) : [];
  store.save();
  return { xp, unlocked };
}

/** Öppna punkter sorterade på deadline (utan deadline sist, sedan egen ordning), klara senast först. */
export function sortedPlan() {
  const items = planItems();
  const open = items
    .filter((p) => !p.done)
    .sort((a, b) => (a.due ?? '9999').localeCompare(b.due ?? '9999') || (a.order ?? 0) - (b.order ?? 0));
  const done = items.filter((p) => p.done).sort((a, b) => (b.doneAt ?? 0) - (a.doneAt ?? 0) || (a.order ?? 0) - (b.order ?? 0));
  return { open, done };
}

// ---- Datum -------------------------------------------------------------------------------
const WEEKDAYS = ['söndag', 'måndag', 'tisdag', 'onsdag', 'torsdag', 'fredag', 'lördag'];
export const todayStr = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const toUTC = (s) => {
  const [y, m, d] = s.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
};

/** Text och ton för en deadline: { label, tone: 'late'|'soon'|'later'|'none', days }. */
export function dueInfo(due, today = todayStr()) {
  if (!due) return { label: '', tone: 'none', days: null };
  const days = Math.round((toUTC(due) - toUTC(today)) / 86400000);
  const date = new Date(toUTC(due));
  const weekday = WEEKDAYS[date.getUTCDay()];
  if (days < 0) return { label: days === -1 ? 'Försenad sedan igår' : `Försenad ${-days} dagar`, tone: 'late', days };
  if (days === 0) return { label: 'Till idag!', tone: 'late', days };
  if (days === 1) return { label: 'Till imorgon', tone: 'soon', days };
  if (days < 7) return { label: `Till ${weekday} (om ${days} dagar)`, tone: days <= 3 ? 'soon' : 'later', days };
  return { label: `Till ${date.getUTCDate()} ${['jan', 'feb', 'mar', 'apr', 'maj', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'][date.getUTCMonth()]}`, tone: 'later', days };
}

/** Utmärkelser som hör till kursplanen. */
export const PLAN_ACHIEVEMENTS = [
  { id: 'plan-first', icon: '✅', title: 'Avbockat', desc: 'Bocka av din första punkt i kursplanen.', test: ({ result }) => result.mode === 'plan' && result.planItem?.done },
  {
    id: 'plan-on-time',
    icon: '⏱️',
    title: 'I god tid',
    desc: 'Bocka av en punkt innan dess deadline.',
    test: ({ result }) => result.mode === 'plan' && !!result.planItem?.due && todayStr() < result.planItem.due,
  },
  { id: 'plan-ten', icon: '🗂️', title: 'Tio klara', desc: 'Tio avbockade punkter i kursplanen.', test: ({ state }) => (state.plan ?? []).filter((p) => p.done && !p.deleted).length >= 10 },
];

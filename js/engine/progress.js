// Spelarens progression: XP/nivåer, dagsstreak, per-item-mastery och resultat av rundor.

import { load, save, freshState } from './storage.js';
import { evaluateAchievements } from './achievements.js';

export const store = {
  state: load(),
  /** Anropas efter varje sparning med { force } – synken lyssnar här. */
  listeners: new Set(),
  /** Spara lokalt och meddela synken. force = skriv över serverns version (nollställning/import). */
  save({ force = false } = {}) {
    this.state.updatedAt = Date.now();
    save(this.state);
    this.listeners.forEach((fn) => fn({ force }));
  },
  /** Byt till ett nytt tillstånd utan att trigga synk (används när synken själv hämtat data). */
  replace(state) {
    this.state = state;
    save(this.state);
  },
  reset() {
    this.state = { ...freshState(), owner: this.state.owner };
    this.save({ force: true });
  },
};

export function challengeData(id) {
  const all = store.state.challenges;
  return (all[id] ??= { plays: 0, best: {}, mastery: {}, correct: 0, answered: 0 });
}

// ---- Mastery (Leitner-lådor 0–5) -------------------------------------------------
export const MASTERED_BOX = 4;

export function recordAnswer(challengeId, itemKey, correct) {
  if (!itemKey) return;
  const m = challengeData(challengeId).mastery;
  const e = (m[itemKey] ??= { box: 0, seen: 0, correct: 0, last: 0 });
  e.seen++;
  if (correct) {
    e.correct++;
    e.box = Math.min(5, e.box + 1);
  } else {
    e.box = Math.max(0, e.box - 2);
  }
  e.last = Date.now();
}

export function masteryShare(challenge) {
  if (!challenge.allItems) return null;
  const items = challenge.allItems();
  const m = challengeData(challenge.id).mastery;
  const done = items.filter((i) => (m[i.key]?.box ?? 0) >= MASTERED_BOX).length;
  return { done, total: items.length, pct: items.length ? done / items.length : 0 };
}

// ---- Nivåer & bälten ---------------------------------------------------------------
export const xpForLevel = (L) => 50 * L * (L - 1); // 1:0, 2:100, 3:300, 4:600, 5:1000 …

const RANKS = [
  [1, '白帯', 'Vitt bälte', '#e5e7eb'],
  [3, '黄帯', 'Gult bälte', '#facc15'],
  [5, '橙帯', 'Orange bälte', '#fb923c'],
  [7, '緑帯', 'Grönt bälte', '#22c55e'],
  [10, '青帯', 'Blått bälte', '#3b82f6'],
  [13, '茶帯', 'Brunt bälte', '#92400e'],
  [16, '黒帯', 'Svart bälte', '#111827'],
];

export function levelInfo(xp) {
  let level = 1;
  while (xp >= xpForLevel(level + 1)) level++;
  const base = xpForLevel(level);
  const next = xpForLevel(level + 1);
  const r = [...RANKS].reverse().find(([min]) => level >= min);
  return {
    level,
    into: xp - base,
    needed: next - base,
    pct: (xp - base) / (next - base),
    rank: { kanji: r[1], name: r[2], color: r[3] },
  };
}

// ---- Dagsstreak -------------------------------------------------------------------
const dayStr = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const yesterday = () => {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return dayStr(d);
};

export function touchDaily() {
  const s = store.state.streak;
  const today = dayStr();
  if (s.lastDay === today) return false;
  s.current = s.lastDay === yesterday() ? s.current + 1 : 1;
  s.lastDay = today;
  s.best = Math.max(s.best, s.current);
  return true;
}

export function currentStreak() {
  const s = store.state.streak;
  return s.lastDay === dayStr() || s.lastDay === yesterday() ? s.current : 0;
}

export const playedToday = () => store.state.streak.lastDay === dayStr();

// ---- Avsluta en runda ----------------------------------------------------------------
export function xpForResult(result) {
  if (!result.answered) return 0;
  return Math.round(result.score / 20) + 10;
}

/** Sparar en färdig runda. Returnerar allt resultatskärmen behöver för att fira. */
export function finishSession(result, achievementList) {
  const s = store.state;
  const cd = challengeData(result.challengeId);
  const before = levelInfo(s.xp);
  const xp = xpForResult(result);
  s.xp += xp;

  cd.plays++;
  cd.correct += result.correct;
  cd.answered += result.answered;

  const prevBest = cd.best[result.mode] ?? 0;
  const newBest = !result.noRecord && result.score > prevBest;
  if (newBest) cd.best[result.mode] = result.score;

  const streakIncreased = touchDaily();

  s.history.unshift({
    challengeId: result.challengeId,
    mode: result.mode,
    score: result.score,
    correct: result.correct,
    answered: result.answered,
    bestStreak: result.bestStreak,
    at: Date.now(),
  });
  s.history.length = Math.min(s.history.length, 50);

  const after = levelInfo(s.xp);
  const unlocked = evaluateAchievements(achievementList, {
    state: s,
    result,
    info: { levelAfter: after.level },
  });

  store.save();
  return { xp, before, after, newBest, prevBest, unlocked, streakIncreased, streak: s.streak.current };
}

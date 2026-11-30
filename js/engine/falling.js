// Fallande ord: ren spellogik (ingen DOM). Skärmen anropar step(dt) varje bildruta och type(text)
// när spelaren skriver; båda returnerar händelser (ny, träff, miss) som skärmen ritar.

import { pickItem } from './srs.js';

export const FALLING_LIVES = 3;
const KILLS_PER_LEVEL = 8;

/** Fallhastighet och takt per nivå. */
export function levelParams(level) {
  return {
    fallSeconds: Math.max(3.5, 11 - (level - 1) * 0.8), // tid från topp till mark
    spawnEvery: Math.max(0.9, 2.6 - (level - 1) * 0.22), // sekunder mellan nya ord
    maxOnScreen: Math.min(7, 2 + level),
  };
}

export class FallingGame {
  /**
   * items: utmaningens urval. makeQuestion(item) → fråga i "skriv"-läge (prompt.text + check).
   * mastery(): SRS-data så att svaga ord kommer oftare. rand: för tester.
   */
  constructor({ items, makeQuestion, mastery = () => ({}), rand = Math.random }) {
    this.items = items;
    this.makeQuestion = makeQuestion;
    this.mastery = mastery;
    this.rand = rand;
    this.words = [];
    this.nextId = 1;
    this.time = 0;
    this.sinceSpawn = Infinity; // första ordet direkt
    this.recent = [];
    this.lives = FALLING_LIVES;
    this.kills = 0;
    this.misses = 0;
    this.score = 0;
    this.streak = 0;
    this.bestStreak = 0;
    this.history = [];
  }

  get level() {
    return 1 + Math.floor(this.kills / KILLS_PER_LEVEL);
  }

  get multiplier() {
    return Math.min(3, 1 + Math.floor(this.streak / 5) * 0.5);
  }

  get over() {
    return this.lives <= 0;
  }

  spawn() {
    const onScreen = new Set(this.words.map((w) => w.key));
    let item = null;
    for (let i = 0; i < 6 && (!item || onScreen.has(item.key)); i++) {
      item = pickItem(this.items, this.mastery(), this.recent);
    }
    if (!item || onScreen.has(item.key)) return null;
    this.recent = [item.key, ...this.recent].slice(0, Math.min(4, this.items.length - 1));
    const word = { id: this.nextId++, key: item.key, q: this.makeQuestion(item), x: 0.15 + this.rand() * 0.7, y: 0, born: this.time };
    this.words.push(word);
    return word;
  }

  /** Flytta fram tiden dt sekunder. Returnerar { spawned: [], missed: [] }. */
  step(dt) {
    const events = { spawned: [], missed: [] };
    if (this.over) return events;
    this.time += dt;
    this.sinceSpawn += dt;
    const p = levelParams(this.level);
    for (const w of this.words) w.y += dt / p.fallSeconds;
    for (const w of this.words.filter((w) => w.y >= 1)) {
      this.words = this.words.filter((x) => x !== w);
      this.lives--;
      this.misses++;
      this.streak = 0;
      this.history.push({ itemKey: w.key, prompt: w.q.label ?? w.q.prompt.text, answer: w.q.answerLabel, given: '', correct: false, ms: (this.time - w.born) * 1000 });
      events.missed.push(w);
      if (this.over) return events;
    }
    if ((this.sinceSpawn >= p.spawnEvery && this.words.length < p.maxOnScreen) || !this.words.length) {
      const w = this.spawn();
      if (w) {
        this.sinceSpawn = 0;
        events.spawned.push(w);
      }
    }
    return events;
  }

  /** Spelaren har skrivit text. Träffar det ord som ligger lägst och matchar; returnerar träffen eller null. */
  type(text) {
    if (this.over || !text.trim()) return null;
    const hit = [...this.words].sort((a, b) => b.y - a.y).find((w) => w.q.check(text));
    if (!hit) return null;
    this.words = this.words.filter((w) => w !== hit);
    this.kills++;
    this.streak++;
    this.bestStreak = Math.max(this.bestStreak, this.streak);
    const lowBonus = Math.round(50 * hit.y); // modigt att vänta – och svårare nära marken
    const points = Math.round((100 + lowBonus) * this.multiplier * (1 + (this.level - 1) * 0.25));
    this.score += points;
    this.history.push({ itemKey: hit.key, prompt: hit.q.label ?? hit.q.prompt.text, answer: hit.q.answerLabel, given: text, correct: true, ms: (this.time - hit.born) * 1000 });
    return { word: hit, points, levelUp: this.kills % KILLS_PER_LEVEL === 0 };
  }

  result(challengeId, options) {
    const answered = this.kills + this.misses;
    const times = this.history.filter((h) => h.correct).map((h) => h.ms);
    return {
      challengeId,
      mode: 'falling',
      options,
      score: this.score,
      correct: this.kills,
      wrong: this.misses,
      answered,
      accuracy: answered ? this.kills / answered : 0,
      bestStreak: this.bestStreak,
      durationMs: this.time * 1000,
      avgMs: times.length ? times.reduce((a, b) => a + b, 0) / times.length : 0,
      history: this.history,
      noRecord: false,
      level: this.level,
    };
  }
}

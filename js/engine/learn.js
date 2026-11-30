// "Lär dig"-logiken: introducerar items i små portioner och övar tills varje sitter.
//
// Flöde per portion (BATCH st):
//   visa A → fråga A → visa B → fråga B → repetera A → visa C → fråga C → repetera … → drilla tills alla sitter
// Ett item "sitter" när det besvarats rätt LEARNED_STREAK gånger i rad (frågan direkt efter
// introduktionen räknas inte – då har man ju precis sett svaret).
// Sedan kommer nästa portion, med enstaka repetitioner av det man redan lärt sig.

import { pick, weightedPick } from './random.js';

export const BATCH = 4;
export const LEARNED_STREAK = 2;
const REVIEW_CHANCE = 0.15;

export class Learner {
  /**
   * @param items    alla items som ingår (i naturlig ordning)
   * @param mastery  sparad mastery ({[key]: {box}}) – okända och svaga items kommer först
   */
  constructor(items, mastery) {
    this.items = items;
    this.mastery = mastery;
    this.active = [];
    this.done = new Set();
    this.introduced = new Set();
    this.streak = {};
    this.lastIntro = null;
    this.introAsked = true;
    this.sinceIntro = 0;
    this.last = null;
  }

  get total() {
    return this.items.length;
  }

  get learned() {
    return this.done.size;
  }

  get finished() {
    return this.done.size >= this.items.length;
  }

  /** Items som spelaren har sett i den här rundan (bra som "kända" felalternativ). */
  known() {
    return this.items.filter((i) => this.introduced.has(i.key) || this.done.has(i.key));
  }

  fillBatch() {
    const box = (it) => this.mastery[it.key]?.box ?? -1; // aldrig sett = -1 → först
    this.active = this.items
      .map((it, idx) => ({ it, idx }))
      .filter(({ it }) => !this.done.has(it.key))
      .sort((a, b) => box(a.it) - box(b.it) || a.idx - b.idx)
      .slice(0, BATCH)
      .map(({ it }) => it);
  }

  /** Nästa item att fråga om. intro = visa det först. */
  next() {
    if (!this.active.length) this.fillBatch();

    const shown = this.active.filter((i) => this.introduced.has(i.key));
    const fresh = this.active.find((i) => !this.introduced.has(i.key));
    // Introducera nästa när förra introduktionen är besvarad och (om det finns fler) minst en repetition gjorts.
    if (fresh && this.introAsked && (shown.length === 0 || this.sinceIntro >= 1)) {
      this.introduced.add(fresh.key);
      this.lastIntro = fresh.key;
      this.introAsked = false;
      return { item: fresh, intro: true };
    }

    if (this.done.size && Math.random() < REVIEW_CHANCE) {
      const review = this.items.filter((i) => this.done.has(i.key) && i.key !== this.last);
      if (review.length) return { item: pick(review), intro: false };
    }

    let pool = shown.filter((i) => i.key !== this.last);
    if (!pool.length) pool = shown.length ? shown : this.active;
    const weights = pool.map((i) => LEARNED_STREAK + 1 - Math.min(LEARNED_STREAK, this.streak[i.key] ?? 0));
    return { item: weightedPick(pool, weights), intro: false };
  }

  /** Registrera ett svar. Returnerar true om itemet nu räknas som inlärt. */
  record(key, correct) {
    const wasIntroAsk = key === this.lastIntro && !this.introAsked;
    if (wasIntroAsk) {
      this.introAsked = true;
      this.sinceIntro = 0;
    } else {
      this.sinceIntro++;
    }
    this.last = key;

    if (!this.active.some((i) => i.key === key)) return false;
    if (!correct) {
      this.streak[key] = 0;
      return false;
    }
    if (wasIntroAsk) return false; // räknas inte – svaret visades nyss
    this.streak[key] = (this.streak[key] ?? 0) + 1;
    if (this.streak[key] >= LEARNED_STREAK) {
      this.done.add(key);
      this.active = this.active.filter((i) => i.key !== key);
      return true;
    }
    return false;
  }
}

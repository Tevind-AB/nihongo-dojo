// Spelmotorns kärna: en runda (Session) av en utmaning i ett visst spelläge.
// UI:t frågar session.next() efter en fråga och skickar svaret till session.submit().

import { pickItem } from './srs.js';
import { challengeData, recordAnswer } from './progress.js';
import { Learner } from './learn.js';
import { BossFight, PLAYER_HP } from './boss.js';

/**
 * Spellägen gäller för ALLA utmaningar. Lägg till nya här.
 * questions: antal frågor · timeLimit: ms · lives: antal liv
 * speedBonus: ge bonus för snabba svar · autoAdvanceWrong: gå vidare automatiskt vid fel
 * introNew: visa ett aldrig sett item (med svar) innan man frågas · learn: Lär dig-logiken (learn.js)
 * noRecord: räknas inte som rekord · boss: boss-strid (boss.js)
 * screen: egen spelskärm i stället för den vanliga (t.ex. 'falling') · needs: (challenge) => bool
 */
export const GAME_MODES = [
  { id: 'learn', icon: '📖', title: 'Lär dig', desc: 'Nytt i små portioner: först får du se det, sedan övar du tills det sitter.', learn: true, introNew: true, speedBonus: false, noRecord: true },
  { id: 'classic', icon: '🎯', title: 'Klassisk', desc: '20 frågor. Sikta på felfritt.', questions: 20, introNew: true },
  { id: 'sprint', icon: '⚡', title: 'Sprint', desc: '60 sekunder. Så många rätt du hinner.', timeLimit: 60_000, autoAdvanceWrong: true },
  { id: 'survival', icon: '❤️', title: 'Överlevnad', desc: '3 liv. Hur långt kommer du?', lives: 3, introNew: true },
  { id: 'boss', icon: '⚔️', title: 'Boss-strid', desc: 'Besegra monster med rätt svar. Snabbt och i rad ger kritiska träffar – men se upp när bossen blir rasande.', boss: true, lives: PLAYER_HP, introNew: true },
  {
    id: 'falling',
    icon: '🌧️',
    title: 'Fallande ord',
    desc: 'Orden regnar ner. Skriv svaret innan de når marken – det går fortare och fortare.',
    screen: 'falling',
    needs: (challenge) => !!challenge.arcadeMode,
  },
  { id: 'zen', icon: '🍵', title: 'Zen', desc: 'Ingen tid, inga liv. Avsluta när du vill.', speedBonus: false, introNew: true, noRecord: true },
];
export const getMode = (id) => GAME_MODES.find((m) => m.id === id) ?? GAME_MODES[0];

export class Session {
  constructor(challenge, options, modeId) {
    this.challenge = challenge;
    this.options = options;
    this.mode = getMode(modeId);
    this.items = challenge.items ? challenge.items(options) : null;
    this.ctx = {}; // fritt utrymme för utmaningen under rundan
    this.recent = [];
    this.score = 0;
    this.streak = 0;
    this.bestStreak = 0;
    this.correct = 0;
    this.wrong = 0;
    this.lives = this.mode.lives ?? Infinity;
    this.history = [];
    this.startedAt = performance.now();
    this.current = null;
    this.ended = false;
    this.learner = this.mode.learn && this.items ? new Learner(this.items, this.mastery()) : null;
    this.boss = this.mode.boss ? new BossFight() : null;
  }

  mastery() {
    return challengeData(this.challenge.id).mastery;
  }

  get answered() {
    return this.correct + this.wrong;
  }

  /** Kombomultiplikator: +0.5 per 5 i rad, max ×3. */
  get multiplier() {
    return Math.min(3, 1 + Math.floor(this.streak / 5) * 0.5);
  }

  timeLeft() {
    return this.mode.timeLimit ? Math.max(0, this.mode.timeLimit - (performance.now() - this.startedAt)) : Infinity;
  }

  isOver() {
    return (
      this.ended ||
      (this.mode.questions && this.answered >= this.mode.questions) ||
      this.lives <= 0 ||
      this.timeLeft() <= 0 ||
      !!this.learner?.finished
    );
  }

  next() {
    let item = null;
    let intro = false;
    let pool = this.items;
    if (this.learner) {
      ({ item, intro } = this.learner.next());
      const known = this.learner.known();
      if (known.length >= 4) pool = known; // felalternativ bland sådant man redan sett
    } else if (this.items) {
      item = pickItem(this.items, this.mastery(), this.recent);
      this.recent = [item.key, ...this.recent].slice(0, Math.min(3, this.items.length - 1));
      intro = !!this.mode.introNew && !this.mastery()[item.key];
    }
    const q = this.challenge.question({ item, items: pool, options: this.options, ctx: this.ctx });
    q.itemKey ??= item?.key;
    q.intro = intro;
    q.shownAt = performance.now();
    this.current = q;
    return q;
  }

  /** Anropas när ett introkort har visats klart – tiden för snabbhetsbonus börjar nu. */
  startTimer() {
    if (this.current) this.current.shownAt = performance.now();
  }

  learnProgress() {
    return this.learner ? { learned: this.learner.learned, total: this.learner.total } : null;
  }

  /** timedOut: tiden tog slut (boss-strid) – räknas som fel. */
  submit(value, { timedOut = false } = {}) {
    const q = this.current;
    if (!q || q.answered) return null;
    q.answered = true;
    const ms = performance.now() - q.shownAt;
    const correct = !timedOut && !!q.check(value);
    let points = 0;
    let boss = null;

    if (correct) {
      this.streak++;
      this.correct++;
      this.bestStreak = Math.max(this.bestStreak, this.streak);
      const window = q.input.type === 'text' ? 9000 : 5000;
      const quick = Math.max(0, 1 - ms / window);
      const speed = this.mode.speedBonus === false ? 0 : Math.round(50 * quick);
      points = Math.round((100 + speed) * this.multiplier);
      if (this.boss) {
        boss = this.boss.hit({ speed: quick, multiplier: this.multiplier });
        points += boss.bonus;
        if (boss.defeated) this.lives = Math.min(this.mode.lives, this.lives + 1); // ett hjärta tillbaka
      }
      this.score += points;
    } else {
      this.streak = 0;
      this.wrong++;
      if (this.boss) {
        boss = this.boss.strike();
        this.lives -= boss.damage;
      } else if (Number.isFinite(this.lives)) this.lives--;
    }

    recordAnswer(this.challenge.id, q.itemKey, correct);
    const learned = this.learner ? this.learner.record(q.itemKey, correct) : false;
    this.history.push({
      itemKey: q.itemKey,
      prompt: q.label ?? q.prompt.text,
      answer: q.answerLabel,
      given: timedOut ? '⏱' : String(value),
      correct,
      ms,
    });

    return {
      correct,
      points,
      multiplier: this.multiplier,
      streak: this.streak,
      milestone: correct && this.streak % 5 === 0,
      learned,
      boss,
    };
  }

  finish() {
    this.ended = true;
    const times = this.history.map((h) => h.ms);
    return {
      challengeId: this.challenge.id,
      mode: this.mode.id,
      options: this.options,
      score: this.score,
      correct: this.correct,
      wrong: this.wrong,
      answered: this.answered,
      accuracy: this.answered ? this.correct / this.answered : 0,
      bestStreak: this.bestStreak,
      durationMs: performance.now() - this.startedAt,
      avgMs: times.length ? times.reduce((a, b) => a + b, 0) / times.length : 0,
      history: this.history,
      noRecord: !!this.mode.noRecord,
      learn: this.learnProgress(),
      bosses: this.boss ? this.boss.stage : undefined,
    };
  }
}

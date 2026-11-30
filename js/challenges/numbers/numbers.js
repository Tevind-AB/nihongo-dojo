// Utmaning: japanska tal, låga och höga.

import { readings, wrongReadings, ruleNotes, toKanji, toMixed, formatNumber, MAX } from './japanese-numbers.js';
import { pick, randInt, shuffle } from '../../engine/random.js';
import { normRomaji, normKana, normDigits, hasKana } from '../../engine/answer.js';
import { speechAvailable } from '../../engine/speech.js';

const maybe = (f, p = 0.5) => (Math.random() < p ? f() : 0);

/** Tal som är byggda kring undantagen. Varje byggare tränar en typ av fälla. */
const TRAP_BUILDERS = [
  // さんびゃく · ろっぴゃく · はっぴゃく
  () => pick([3, 6, 8]) * 100 + maybe(() => randInt(1, 99)),
  () => pick([3, 6, 8]) * 100 + randInt(1, 9) * 1000,
  // さんぜん · はっせん
  () => pick([3, 8]) * 1000 + maybe(() => pick([1, 3, 6, 8]) * 100) + maybe(() => randInt(1, 99), 0.3),
  // よん / なな / きゅう före 十・百・千 (inte し / しち / く)
  () => pick([4, 7, 9]) * pick([10, 100, 1000]) + maybe(() => pick([4, 7, 9]) * pick([1, 10]), 0.4),
  // När krävs いち? ひゃく · せん · いちまん · いちおく · いっせんまん
  () => pick([100, 1000, 1100, 10_000, 11_000, 110_000, 1_000_000, 10_000_000, 10_001_000, 100_000_000]),
  // Undantag inne i 万-gruppen: さんびゃくまん · はっせんまん · いっせんまん
  () => pick([300, 600, 800, 1000, 3000, 8000, 1]) * 1e4 + maybe(() => pick([3, 6, 8]) * pick([100, 1000]), 0.4),
  // …och i 億-gruppen
  () => pick([1, 3, 8, 300, 600, 800, 1000, 3000, 8000]) * 1e8 + maybe(() => pick([1000, 3000, 8000, 300, 600, 800]) * 1e4, 0.4),
];
const trapNumber = () => Math.min(MAX, pick(TRAP_BUILDERS)());

// sig = hur många "värdesiffror" stora tal får (3 450 000 har 3). Gör talen realistiska.
const RANGES = [
  { key: 'rx', short: '⚠️', label: '⚠️ Undantag (300, 600, 800, 3000, 8000, 1000万…)', gen: trapNumber },
  { key: 'r0', short: '0–10', label: '0 – 10', min: 0, max: 10 },
  { key: 'r1', short: '11–99', label: '11 – 99', min: 11, max: 99 },
  { key: 'r2', short: '100–999', label: '100 – 999', min: 100, max: 999 },
  { key: 'r3', short: '千', label: '1 000 – 9 999 (千)', min: 1000, max: 9999, sig: [1, 2, 2, 3, 4] },
  { key: 'r4', short: '万', label: '10 000 – 99 999 999 (万)', min: 1e4, max: 1e8 - 1, sig: [1, 2, 2, 3, 3, 4] },
  { key: 'r5', short: '億', label: '1億 – 9999億 (億)', min: 1e8, max: MAX, sig: [1, 2, 2, 3, 4] },
];
const LOW = ['r0', 'r1', 'r2'];
const HIGH = ['r3', 'r4', 'r5'];

const MODES = [
  { value: 'd2r-choice', label: 'Siffror → uttal (välj)' },
  { value: 'd2r-type', label: 'Siffror → uttal (skriv)' },
  { value: 'k2d', label: 'Kanji → siffror' },
  { value: 'r2d', label: 'Uttal → siffror' },
  { value: 'listen', label: '🔊 Lyssna → siffror', requires: 'speech' },
  { value: 'mixed', label: 'Blandat' },
];

function generate(range) {
  if (range.gen) return range.gen();
  if (!range.sig) return randInt(range.min, range.max);
  // Välj först antal siffror (jämnt), så att små tal i intervallet inte drunknar.
  const d = randInt(String(range.min).length, String(range.max).length);
  const n = randInt(10 ** (d - 1), 10 ** d - 1);
  const f = 10 ** Math.max(0, d - pick(range.sig));
  return Math.max(range.min, Math.min(range.max, Math.floor(n / f) * f));
}

/** Snarlika felaktiga tal: byt en siffra, eller fel storleksordning (vanlig 万-fälla). */
function wrongNumbers(n) {
  const out = new Set();
  const s = String(n);
  for (let i = 0; i < 40 && out.size < 8; i++) {
    let m;
    const r = Math.random();
    if (n <= 10) m = randInt(0, 10);
    else if (r < 0.6) {
      const idx = [...s].map((c, j) => (c !== '0' ? j : -1)).filter((j) => j >= 0);
      const j = pick(idx);
      const arr = [...s];
      arr[j] = String(pick([1, 2, 3, 4, 5, 6, 7, 8, 9].filter((x) => x !== +s[j])));
      m = +arr.join('');
    } else if (r < 0.8) m = n * 10;
    else m = Math.floor(n / 10);
    if (m !== n && m >= 0 && m <= MAX) out.add(m);
  }
  return [...out];
}

function readingChoices(n, correct, trapFocus = false) {
  const correctSet = new Set(correct.map((r) => normRomaji(r.romaji)));
  const seen = new Set(correctSet);
  const picks = [];
  const add = (r) => {
    const k = normRomaji(r.romaji);
    if (!seen.has(k) && picks.length < 3) {
      seen.add(k);
      picks.push(r);
    }
  };
  // Klassiska fällor först ("sanhyaku", "shihyaku", "man" utan いち …), resten snarlika tal.
  const traps = wrongReadings(n);
  const trapCount = Math.min(traps.length, trapFocus ? 3 : 2);
  for (const r of [traps[0], ...shuffle(traps.slice(1))].slice(0, trapCount)) add(r);
  for (const m of shuffle(wrongNumbers(n))) add(readings(m)[0]);
  return shuffle([correct[0], ...picks]).map((r) => ({ value: normRomaji(r.romaji), label: r.romaji, sub: r.kana, lang: 'ja-Latn' }));
}

function question({ item, options, ctx }) {
  const range = RANGES.find((r) => r.key === item.key);
  ctx.recent ??= [];
  let n;
  for (let i = 0; i < 12; i++) {
    n = generate(range);
    if (!ctx.recent.includes(n)) break;
  }
  ctx.recent = [n, ...ctx.recent].slice(0, 10);

  let mode = options.mode;
  if (mode === 'listen' && !speechAvailable()) mode = 'r2d';
  if (mode === 'mixed') {
    const pool = MODES.filter((m) => m.value !== 'mixed' && (m.requires !== 'speech' || speechAvailable()));
    mode = pick(pool).value;
  }

  const rs = readings(n);
  const primary = rs[0];
  const digits = formatNumber(n);
  const hint = options.hint && n >= 1e4 ? toMixed(n) : undefined;
  const base = {
    label: digits,
    say: primary.kana,
    answerLabel: `${digits} = ${primary.romaji} · ${primary.kana}`,
    explain: [n >= 1e4 ? `${toMixed(n)} · ${toKanji(n)}` : toKanji(n), ...ruleNotes(n)].join('\n'),
  };
  const digitsInput = { type: 'text', placeholder: 'siffror…', inputmode: 'numeric' };
  const checkDigits = (v) => normDigits(v) === String(n);
  const checkReading = (v) =>
    hasKana(v) ? rs.some((r) => normKana(r.kana) === normKana(v)) : rs.some((r) => normRomaji(r.romaji) === normRomaji(v));

  switch (mode) {
    case 'd2r-type':
      return {
        ...base,
        instruction: 'Skriv uttalet (romaji eller かな)',
        prompt: { text: digits, sub: hint },
        input: { type: 'text', placeholder: 'romaji eller かな…' },
        check: checkReading,
      };
    case 'k2d':
      return { ...base, instruction: 'Skriv talet med siffror', prompt: { text: toKanji(n), lang: 'ja' }, input: digitsInput, check: checkDigits };
    case 'r2d':
      return {
        ...base,
        instruction: 'Skriv talet med siffror',
        prompt: { text: primary.kana, lang: 'ja', sub: primary.romaji, speak: primary.kana },
        input: digitsInput,
        check: checkDigits,
      };
    case 'listen':
      return {
        ...base,
        instruction: 'Lyssna och skriv talet med siffror',
        prompt: { text: '🔊', audio: true, speak: primary.kana, autoSpeak: true },
        input: digitsInput,
        check: checkDigits,
      };
    default: {
      const target = normRomaji(primary.romaji);
      return {
        ...base,
        instruction: 'Hur läses talet?',
        prompt: { text: digits, sub: hint, speak: undefined },
        input: { type: 'choice', choices: readingChoices(n, rs, range.key === 'rx') },
        check: (v) => v === target,
      };
    }
  }
}

export default {
  id: 'numbers',
  arcadeMode: 'd2r-type', // Fallande ord: siffror faller, skriv uttalet
  title: 'Nummer',
  subtitle: '数字',
  icon: '数',
  color: '#2f80ed',
  description: 'Från いち till 億. Läs, skriv och lyssna – med alla ljudförändringar (sanbyaku, happyaku, issenman…).',
  groupLabels: { ranges: 'Talområden' },
  options: [
    {
      key: 'ranges',
      label: 'Talområden',
      type: 'multi',
      default: LOW,
      choices: RANGES.map((r) => ({ value: r.key, label: r.label })),
      presets: [
        { label: 'Låga', value: LOW },
        { label: 'Höga', value: HIGH },
        { label: 'Undantag', value: ['rx'] },
        { label: 'Alla', value: [...LOW, ...HIGH, 'rx'] },
      ],
    },
    { key: 'mode', label: 'Övningstyp', type: 'single', default: 'd2r-choice', choices: MODES },
    { key: 'hint', label: 'Visa 万/億-uppdelning som ledtråd', type: 'toggle', default: true },
  ],
  allItems: () => RANGES.map((r) => ({ key: r.key, label: r.short, sub: '', group: 'ranges' })),
  items: (o) => RANGES.filter((r) => o.ranges.includes(r.key)).map((r) => ({ key: r.key, label: r.short, group: 'ranges' })),
  question,
  achievements: [
    {
      id: 'numbers-oku',
      icon: '🏦',
      title: 'Miljardär',
      desc: '10 rätt på 億-tal i en och samma runda.',
      test: ({ result }) => result.challengeId === 'numbers' && result.history.filter((h) => h.correct && h.itemKey === 'r5').length >= 10,
    },
    {
      id: 'numbers-traps',
      icon: '🪤',
      title: 'Fällexpert',
      desc: '15 rätt på undantag i en och samma runda.',
      test: ({ result }) => result.challengeId === 'numbers' && result.history.filter((h) => h.correct && h.itemKey === 'rx').length >= 15,
    },
    {
      id: 'numbers-all-ranges',
      icon: '🧮',
      title: 'Räknemästare',
      desc: 'Bemästra alla talområden från 0 till 億.',
      test: ({ state }) => RANGES.every((r) => (state.challenges.numbers?.mastery?.[r.key]?.box ?? 0) >= 4),
    },
  ],
};

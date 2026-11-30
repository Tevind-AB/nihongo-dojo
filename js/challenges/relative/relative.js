// Utmaning: relativ tid – i förrgår … i övermorgon, för dagar, morgnar, kvällar, veckor, månader och år.
//
// Orden bildar en tabell: rad = enhet (dag, vecka …), kolumn = när (−2 … +2, plus "varje").
// Felalternativen tas helst från samma rad och samma kolumn, eftersom det är där man blandar ihop.
// Lyssna-lägena finns i två varianter: ordet ensamt och ordet inuti en kort mening.

import { pick, shuffle } from '../../engine/random.js';
import { normKana, normText, hasKana } from '../../engine/answer.js';
import { kanaToRomaji, romajiMatches } from '../../engine/romaji.js';
import { speechAvailable } from '../../engine/speech.js';
import { MASTERED_BOX } from '../../engine/progress.js';

export const COLS = [
  { id: -2, label: 'förr-' },
  { id: -1, label: 'förra' },
  { id: 0, label: 'nu' },
  { id: 1, label: 'nästa' },
  { id: 2, label: 'efter nästa' },
  { id: 'every', label: 'varje' },
];

// kanji | kana | svenska   (alternativa läsningar efter /)
export const ROWS = [
  {
    id: 'day',
    label: 'Dagar 日',
    cells: [
      ['一昨日', 'おととい', 'i förrgår'],
      ['昨日', 'きのう', 'igår'],
      ['今日', 'きょう', 'idag'],
      ['明日', 'あした/あす', 'imorgon'],
      ['明後日', 'あさって', 'i övermorgon'],
      ['毎日', 'まいにち', 'varje dag'],
    ],
  },
  {
    id: 'morning',
    label: 'Morgnar 朝',
    cells: [
      ['一昨日の朝', 'おとといのあさ', 'i förrgår morse'],
      ['昨日の朝', 'きのうのあさ', 'igår morse'],
      ['今朝', 'けさ', 'i morse'],
      ['明日の朝', 'あしたのあさ/あすのあさ', 'imorgon bitti'],
      ['明後日の朝', 'あさってのあさ', 'i övermorgon bitti'],
      ['毎朝', 'まいあさ', 'varje morgon'],
    ],
  },
  {
    id: 'evening',
    label: 'Kvällar 晩',
    cells: [
      ['一昨日の晩', 'おとといのばん', 'i förrgår kväll'],
      ['昨夜', 'ゆうべ/きのうのばん/きのうのよる', 'igår kväll'],
      ['今晩', 'こんばん', 'i kväll'],
      ['明日の晩', 'あしたのばん/あすのばん/あしたのよる', 'imorgon kväll'],
      ['明後日の晩', 'あさってのばん', 'i övermorgon kväll'],
      ['毎晩', 'まいばん', 'varje kväll'],
    ],
  },
  {
    id: 'week',
    label: 'Veckor 週',
    cells: [
      ['先々週', 'せんせんしゅう', 'förrförra veckan'],
      ['先週', 'せんしゅう', 'förra veckan'],
      ['今週', 'こんしゅう', 'den här veckan'],
      ['来週', 'らいしゅう', 'nästa vecka'],
      ['再来週', 'さらいしゅう', 'veckan efter nästa'],
      ['毎週', 'まいしゅう', 'varje vecka'],
    ],
  },
  {
    id: 'month',
    label: 'Månader 月',
    cells: [
      ['先々月', 'せんせんげつ', 'förrförra månaden'],
      ['先月', 'せんげつ', 'förra månaden'],
      ['今月', 'こんげつ', 'den här månaden'],
      ['来月', 'らいげつ', 'nästa månad'],
      ['再来月', 'さらいげつ', 'månaden efter nästa'],
      ['毎月', 'まいつき/まいげつ', 'varje månad'],
    ],
  },
  {
    id: 'year',
    label: 'År 年',
    cells: [
      ['一昨年', 'おととし', 'i förrfjol (för två år sedan)'],
      ['去年', 'きょねん', 'i fjol (förra året)'],
      ['今年', 'ことし', 'i år'],
      ['来年', 'らいねん', 'nästa år'],
      ['再来年', 'さらいねん', 'året efter nästa'],
      ['毎年', 'まいとし/まいねん', 'varje år'],
    ],
  },
];

const ROW_LABEL = Object.fromEntries(ROWS.map((r) => [r.id, r.label]));

export const ITEMS = ROWS.flatMap((row) =>
  row.cells.map(([kanji, readings, sv], i) => {
    const [kana, ...alt] = readings.split('/');
    const col = COLS[i].id;
    return { key: `${row.id}:${col}`, group: row.id, col, kanji, kana, alt, sv, word: kanji };
  }),
);

/** Hela raden som minnesstöd: おととい · きのう · きょう · あした · あさって */
const rowLine = (group) => ITEMS.filter((i) => i.group === group && i.col !== 'every').map((i) => i.kana).join(' · ');

// ---- Meningar för "lyssna i mening" ---------------------------------------------------------
// Dåtid för −2/−1, annars nutid/framtid. Skrivna i kana så att talmotorn läser rätt.
const PAST = ['えいがを みました', 'ともだちと しょくじしました', 'とうきょうへ いきました', 'にほんごを べんきょうしました', 'かいものを しました'];
const NONPAST = ['えいがを みます', 'ともだちと しょくじします', 'とうきょうへ いきます', 'にほんごを べんきょうします', 'かいものを します'];
const EVERY = ['にほんごを べんきょうします', 'コーヒーを のみます', 'ジムへ いきます', 'ははに でんわします'];

export function sentenceFor(item) {
  const tail = item.col === 'every' ? pick(EVERY) : typeof item.col === 'number' && item.col < 0 ? pick(PAST) : pick(NONPAST);
  // おととい/きのう/きょう … står utan partikel, liksom 毎… och raderna med の.
  return `${item.kana}、${tail}。`;
}

/** Tre felalternativ: två från samma rad, ett från samma kolumn, aldrig samma betydelse. */
export function distractors(item, pool) {
  const ok = (w) => w.key !== item.key && w.sv !== item.sv;
  const sameRow = shuffle(pool.filter((w) => w.group === item.group && ok(w)));
  const sameCol = shuffle(pool.filter((w) => w.col === item.col && w.group !== item.group && ok(w)));
  const rest = shuffle(ITEMS.filter(ok));
  const out = [];
  for (const w of [...sameRow.slice(0, 2), ...sameCol.slice(0, 1), ...sameRow.slice(2), ...sameCol.slice(1), ...rest]) {
    if (out.length >= 3) break;
    if (!out.some((o) => o.key === w.key)) out.push(w);
  }
  return out;
}

const MODES = [
  { value: 'listen', label: '🔊 Lyssna → svenska', requires: 'speech' },
  { value: 'listen-sentence', label: '🔊 Lyssna i mening → när?', requires: 'speech' },
  { value: 'jp2sv', label: 'Japanska → svenska' },
  { value: 'sv2jp', label: 'Svenska → japanska (välj)' },
  { value: 'sv2jp-type', label: 'Svenska → japanska (skriv)' },
  { value: 'kanji2kana', label: 'Kanji → läsning' },
  { value: 'mixed', label: 'Blandat' },
];

function question({ item, items, options }) {
  let mode = options.mode;
  if (mode === 'mixed') mode = pick(MODES.filter((m) => m.value !== 'mixed' && (m.requires !== 'speech' || speechAvailable()))).value;
  if (mode.startsWith('listen') && !speechAvailable()) mode = 'jp2sv';

  const readings = [item.kana, ...item.alt];
  const base = {
    label: item.kanji,
    say: item.kana,
    answerLabel: `${item.kanji} = ${item.kana}${item.alt.length ? ` (även ${item.alt.join(', ')})` : ''} · ${item.sv}`,
    explain: `${kanaToRomaji(item.kana)} — ${ROW_LABEL[item.group]}: ${rowLine(item.group)}`,
  };
  const svChoices = () => shuffle([item, ...distractors(item, items)]).map((w) => ({ value: w.key, label: w.sv }));
  const jpChoices = () => shuffle([item, ...distractors(item, items)]).map((w) => ({ value: w.key, label: w.kanji, sub: w.kana, lang: 'ja' }));
  const furigana = options.furigana ? item.kana : undefined;

  switch (mode) {
    case 'listen':
      return {
        ...base,
        instruction: 'Lyssna – vilken tid?',
        prompt: { text: '🔊', audio: true, speak: item.kana, autoSpeak: true },
        input: { type: 'choice', choices: svChoices() },
        check: (v) => v === item.key,
      };
    case 'listen-sentence': {
      const sentence = sentenceFor(item);
      return {
        ...base,
        say: sentence,
        explain: `「${sentence}」 — ${base.explain}`,
        instruction: 'Lyssna på meningen – när händer det?',
        prompt: { text: '🔊', audio: true, speak: sentence, autoSpeak: true },
        input: { type: 'choice', choices: svChoices() },
        check: (v) => v === item.key,
      };
    }
    case 'sv2jp':
      return {
        ...base,
        instruction: 'Hur säger man det på japanska?',
        prompt: { text: item.sv },
        input: { type: 'choice', choices: jpChoices() },
        check: (v) => v === item.key,
      };
    case 'sv2jp-type':
      return {
        ...base,
        instruction: 'Skriv på japanska (romaji eller かな)',
        prompt: { text: item.sv },
        input: { type: 'text', placeholder: 'romaji eller かな…' },
        check: (v) => normText(v) === normText(item.kanji) || readings.some((r) => (hasKana(v) ? normKana(v) === normKana(r) : romajiMatches(v, r))),
      };
    case 'kanji2kana':
      return {
        ...base,
        instruction: 'Hur läses det?',
        prompt: { text: item.kanji, lang: 'ja', sub: item.sv },
        input: { type: 'choice', choices: shuffle([item, ...distractors(item, items)]).map((w) => ({ value: w.key, label: w.kana, sub: kanaToRomaji(w.kana), lang: 'ja' })) },
        check: (v) => v === item.key,
      };
    default:
      return {
        ...base,
        instruction: 'Vad betyder det?',
        prompt: { text: item.kanji, lang: 'ja', sub: furigana, speak: item.kana },
        input: { type: 'choice', choices: svChoices() },
        check: (v) => v === item.key,
      };
  }
}

const rowIds = ROWS.map((r) => r.id);

export default {
  id: 'relative',
  arcadeMode: 'sv2jp-type', // Fallande ord: svenska faller, skriv japanska
  title: 'Relativ tid',
  subtitle: 'きのう・らいしゅう',
  icon: '昨',
  color: '#0891b2',
  description: 'I förrgår, igår, idag, imorgon, i övermorgon – för dagar, morgnar, kvällar, veckor, månader och år. Träna att höra dem, även mitt i en mening.',
  groupLabels: ROW_LABEL,
  options: [
    {
      key: 'groups',
      label: 'Rader',
      type: 'multi',
      default: ['day'],
      choices: ROWS.map((r) => ({ value: r.id, label: r.label, hint: '6' })),
      presets: [
        { label: 'Dag/morgon/kväll', value: ['day', 'morning', 'evening'] },
        { label: 'Vecka/månad/år', value: ['week', 'month', 'year'] },
        { label: 'Alla', value: rowIds },
      ],
    },
    { key: 'every', label: 'Ta med "varje" (まいにち, まいしゅう …)', type: 'toggle', default: true },
    { key: 'mode', label: 'Övningstyp', type: 'single', default: 'listen', choices: MODES },
    { key: 'furigana', label: 'Visa läsning under kanji', type: 'toggle', default: true },
  ],
  allItems: () => ITEMS.map((i) => ({ ...i, label: i.kanji, sub: i.kana })),
  items: (o) => ITEMS.filter((i) => o.groups.includes(i.group) && (o.every || i.col !== 'every')),
  question,
  achievements: [
    {
      id: 'relative-all',
      icon: '🗓️',
      title: 'Igår, idag, imorgon',
      desc: 'Bemästra hela tabellen med relativ tid.',
      test: ({ state }) => {
        const m = state.challenges.relative?.mastery ?? {};
        return ITEMS.every((i) => (m[i.key]?.box ?? 0) >= MASTERED_BOX);
      },
    },
  ],
};

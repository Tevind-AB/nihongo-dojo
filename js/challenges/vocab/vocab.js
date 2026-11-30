// Utmaning: ordförråd per lektion. Varje lektion är en grupp, så "Lär dig" tar en lektion i taget.

import { WORDS as RAW_WORDS, LESSONS, GROUP_LABELS } from './data.js';
import { PICTURES } from './pictures.js';

/** Orden, med bild (emoji eller bildfil) där det finns en. */
const WORDS = RAW_WORDS.map((w) => ({ ...w, pic: PICTURES[w.word] ?? null }));
const PIC_COUNT = WORDS.filter((w) => w.pic).length;
import { pick, shuffle } from '../../engine/random.js';
import { normKana, normText, hasKana } from '../../engine/answer.js';
import { kanaToRomaji, romajiMatches } from '../../engine/romaji.js';
import { speechAvailable } from '../../engine/speech.js';
import { MASTERED_BOX } from '../../engine/progress.js';

const MODES = [
  { value: 'jp2sv', label: 'Japanska → svenska' },
  { value: 'pic2jp', label: '🖼️ Bild → japanska (välj)', pictures: true },
  { value: 'pic2jp-type', label: '🖼️ Bild → japanska (skriv)', pictures: true },
  { value: 'sv2jp', label: 'Svenska → japanska (välj)' },
  { value: 'sv2jp-type', label: 'Svenska → japanska (skriv)' },
  { value: 'kanji2kana', label: 'Kanji → läsning' },
  { value: 'listen', label: '🔊 Lyssna → svenska', requires: 'speech' },
  { value: 'mixed', label: 'Blandat' },
];

/** Tre felalternativ: helst från samma lektion, aldrig med samma betydelse/läsning. */
function distractors(item, pool, { needKanji = false } = {}) {
  const ok = (w) => w.key !== item.key && w.sv !== item.sv && normKana(w.kana) !== normKana(item.kana) && (!needKanji || w.kanji);
  const sameLesson = shuffle(pool.filter((w) => w.group === item.group && ok(w)));
  const rest = shuffle(pool.filter((w) => w.group !== item.group && ok(w)));
  const fallback = shuffle(WORDS.filter(ok));
  const out = [];
  for (const w of [...sameLesson.slice(0, 2), ...rest, ...sameLesson.slice(2), ...fallback]) {
    if (out.length >= 3) break;
    if (!out.some((o) => o.sv === w.sv || normKana(o.kana) === normKana(w.kana))) out.push(w);
  }
  return out;
}

function question({ item, items, options }) {
  let mode = options.mode;
  if (mode === 'mixed') mode = pick(MODES.filter((m) => m.value !== 'mixed' && (m.requires !== 'speech' || speechAvailable()) && (!m.pictures || item.pic))).value;
  if (mode.startsWith('pic2jp') && !item.pic) mode = mode === 'pic2jp' ? 'sv2jp' : 'sv2jp-type';
  if (mode === 'listen' && !speechAvailable()) mode = 'jp2sv';
  if (mode === 'kanji2kana' && !item.kanji) mode = 'jp2sv';

  const romaji = kanaToRomaji(item.kana);
  const base = {
    label: item.word,
    say: item.kana,
    answerLabel: `${item.word} = ${item.kanji ? `${item.kana} · ` : ''}${item.sv}`,
    explain: romaji,
    image: item.pic ?? undefined, // visas på introkort och vid fel svar
  };
  const typeCheck = (v) => {
    if (normText(v) === normText(item.word)) return true;
    return hasKana(v) ? normKana(v) === normKana(item.kana) : romajiMatches(v, item.kana);
  };
  const furigana = options.furigana && item.kanji ? item.kana : undefined;

  switch (mode) {
    case 'pic2jp': {
      const choices = shuffle([item, ...distractors(item, items.filter((w) => w.pic))]);
      return {
        ...base,
        instruction: 'Vad heter det på japanska?',
        prompt: { text: '', image: item.pic },
        input: { type: 'choice', choices: choices.map((w) => ({ value: w.key, label: w.word, sub: w.kanji ? w.kana : undefined, lang: 'ja' })) },
        check: (v) => v === item.key,
      };
    }
    case 'pic2jp-type':
      return {
        ...base,
        instruction: 'Vad heter det på japanska? (romaji eller かな)',
        prompt: { text: '', image: item.pic },
        input: { type: 'text', placeholder: 'romaji eller かな…' },
        check: typeCheck,
      };
    case 'sv2jp': {
      const choices = shuffle([item, ...distractors(item, items)]);
      return {
        ...base,
        instruction: 'Hur säger man det på japanska?',
        prompt: { text: item.sv },
        input: { type: 'choice', choices: choices.map((w) => ({ value: w.key, label: w.word, sub: w.kanji ? w.kana : undefined, lang: 'ja' })) },
        check: (v) => v === item.key,
      };
    }
    case 'sv2jp-type':
      return {
        ...base,
        instruction: 'Skriv på japanska (romaji eller かな)',
        prompt: { text: item.sv },
        input: { type: 'text', placeholder: 'romaji eller かな…' },
        check: typeCheck,
      };
    case 'kanji2kana': {
      const choices = shuffle([item, ...distractors(item, items, { needKanji: true })]);
      return {
        ...base,
        instruction: 'Hur läses det?',
        prompt: { text: item.word, lang: 'ja', sub: item.sv },
        input: { type: 'choice', choices: choices.map((w) => ({ value: w.key, label: w.kana, sub: kanaToRomaji(w.kana), lang: 'ja' })) },
        check: (v) => v === item.key,
      };
    }
    case 'listen': {
      const choices = shuffle([item, ...distractors(item, items)]);
      return {
        ...base,
        instruction: 'Lyssna – vad betyder det?',
        prompt: { text: '🔊', audio: true, speak: item.kana, autoSpeak: true },
        input: { type: 'choice', choices: choices.map((w) => ({ value: w.key, label: w.sv })) },
        check: (v) => v === item.key,
      };
    }
    default: {
      const choices = shuffle([item, ...distractors(item, items)]);
      return {
        ...base,
        instruction: 'Vad betyder det?',
        prompt: { text: item.word, lang: 'ja', sub: furigana, speak: item.kana },
        input: { type: 'choice', choices: choices.map((w) => ({ value: w.key, label: w.sv })) },
        check: (v) => v === item.key,
      };
    }
  }
}

const lessonIds = LESSONS.map((l) => l.id);
const countIn = (id) => WORDS.filter((w) => w.group === id).length;

export default {
  id: 'vocab',
  arcadeMode: 'sv2jp-type', // Fallande ord: svenska faller, skriv japanska
  title: 'Ordförråd',
  subtitle: '語彙',
  icon: '語',
  color: '#d97706',
  description: `Alla ${WORDS.length} ord från lektion 1–11 i ditt material – ${PIC_COUNT} av dem med bild. Lär dig en lektion i taget och testa dig åt alla håll.`,
  groupLabels: GROUP_LABELS,
  options: [
    {
      key: 'lessons',
      label: 'Lektioner',
      type: 'multi',
      default: ['L1'],
      choices: LESSONS.map((l) => ({ value: l.id, label: l.title.replace('Lektion ', 'L').replace(' · ', ' '), hint: String(countIn(l.id)) })),
      presets: [
        { label: 'L1–3', value: lessonIds.slice(0, 3) },
        { label: 'L4–6', value: lessonIds.slice(3, 6) },
        { label: 'L7–11', value: lessonIds.slice(6) },
        { label: 'Alla', value: lessonIds },
      ],
    },
    { key: 'mode', label: 'Övningstyp', type: 'single', default: 'jp2sv', choices: MODES },
    { key: 'furigana', label: 'Visa läsning (furigana) under kanji', type: 'toggle', default: true },
  ],
  allItems: () => WORDS.map((w) => ({ ...w, label: w.word, sub: w.kanji ? w.kana : '' })),
  // Bildövningar tar bara med ord som har en bild.
  items: (o) => WORDS.filter((w) => o.lessons.includes(w.group) && (!String(o.mode).startsWith('pic2jp') || w.pic)),
  question,
  achievements: [
    {
      id: 'vocab-lesson',
      icon: '📗',
      title: 'Lektion klar',
      desc: 'Bemästra alla ord i en lektion.',
      test: ({ state }) => {
        const m = state.challenges.vocab?.mastery ?? {};
        return lessonIds.some((id) => WORDS.filter((w) => w.group === id).every((w) => (m[w.key]?.box ?? 0) >= MASTERED_BOX));
      },
    },
    {
      id: 'vocab-100',
      icon: '📚',
      title: 'Hundra ord',
      desc: 'Bemästra 100 ord.',
      test: ({ state }) => Object.values(state.challenges.vocab?.mastery ?? {}).filter((e) => e.box >= MASTERED_BOX).length >= 100,
    },
  ],
};

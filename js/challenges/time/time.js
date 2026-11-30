// Utmaning: tid och kalender (lektion 1, 3, 4, 5 + det separata kalenderdokumentet).

import { ITEMS, GROUP_LABELS, makeCard, wrongReadings, siblingDisplays, phoneKey } from './time-calendar.js';
import { pick, shuffle } from '../../engine/random.js';
import { normRomaji, normKana, hasKana } from '../../engine/answer.js';

const GROUPS = Object.keys(GROUP_LABELS);
const PRESETS = {
  time: ['hour', 'minute', 'clock'],
  calendar: ['weekday', 'month', 'date', 'fulldate'],
  other: ['age', 'floor', 'phone'],
};
const MODES = ['w2r-choice', 'w2r-type', 'r2w-choice'];

function checkReading(card, v) {
  if (card.phone) {
    const kana = hasKana(v);
    const given = phoneKey(kana ? normKana(v) : normRomaji(v), kana);
    return card.readings.some((r) => phoneKey(kana ? normKana(r.kana) : normRomaji(r.romaji), kana) === given);
  }
  return hasKana(v)
    ? card.readings.some((r) => normKana(r.kana) === normKana(v))
    : card.readings.some((r) => normRomaji(r.romaji) === normRomaji(v));
}

function question({ item, options }) {
  const card = makeCard(item, { focus: options.focus });
  const mode = options.mode === 'mixed' ? pick(MODES) : options.mode;
  const primary = card.readings[0];
  const base = {
    label: card.display,
    say: primary.kana,
    answerLabel: `${card.display} = ${primary.romaji} · ${primary.kana}`,
    explain: card.notes.join('\n') || undefined,
  };

  if (mode === 'r2w-choice') {
    const choices = shuffle([card.display, ...siblingDisplays(card, 3)]);
    return {
      ...base,
      instruction: 'Vilket är det?',
      prompt: { text: primary.kana, lang: 'ja', sub: primary.romaji, speak: primary.kana },
      input: { type: 'choice', choices: choices.map((c) => ({ value: c, label: c, lang: 'ja' })) },
      check: (v) => v === card.display,
    };
  }

  const prompt = { text: card.display, lang: 'ja', sub: card.sub, speak: primary.kana };
  if (mode === 'w2r-type') {
    return {
      ...base,
      instruction: 'Skriv uttalet (romaji eller かな)',
      prompt,
      input: { type: 'text', placeholder: 'romaji eller かな…' },
      check: (v) => checkReading(card, v),
    };
  }

  const wrong = wrongReadings(card, 3);
  const choices = shuffle([primary, ...wrong]);
  return {
    ...base,
    instruction: 'Hur läses det?',
    prompt: { ...prompt, speak: undefined },
    input: { type: 'choice', choices: choices.map((c) => ({ value: c.kana, label: c.romaji, sub: c.kana, lang: 'ja-Latn' })) },
    check: (v) => card.readings.some((r) => r.kana === v),
  };
}

export default {
  id: 'time',
  arcadeMode: 'w2r-type', // Fallande ord: skriv uttalet
  title: 'Tid & kalender',
  subtitle: '時間とカレンダー',
  icon: '時',
  color: '#0f9d76',
  description: 'Klockslag, minuter (ふん/ぷん), veckodagar, månader, datum (ついたち…はつか), ålder, våningar och telefonnummer.',
  groupLabels: GROUP_LABELS,
  options: [
    {
      key: 'groups',
      label: 'Vad vill du träna?',
      type: 'multi',
      default: ['hour', 'minute', 'clock'],
      choices: GROUPS.map((g) => ({ value: g, label: GROUP_LABELS[g] })),
      presets: [
        { label: 'Tid', value: PRESETS.time },
        { label: 'Kalender', value: PRESETS.calendar },
        { label: 'Övrigt', value: PRESETS.other },
        { label: 'Alla', value: GROUPS },
      ],
    },
    {
      key: 'mode',
      label: 'Övningstyp',
      type: 'single',
      default: 'w2r-choice',
      choices: [
        { value: 'w2r-choice', label: 'Skrivet → uttal (välj)' },
        { value: 'w2r-type', label: 'Skrivet → uttal (skriv)' },
        { value: 'r2w-choice', label: 'Uttal → skrivet (välj)' },
        { value: 'mixed', label: 'Blandat' },
      ],
    },
    { key: 'focus', label: '⚠️ Fokus på undantag (よじ, ろっぷん, ついたち, はつか, はっさい …)', type: 'toggle', default: false },
  ],
  allItems: () => ITEMS.map((i) => ({ ...i, sub: i.sub ?? '' })),
  items: (o) => {
    const chosen = ITEMS.filter((i) => o.groups.includes(i.group));
    if (!o.focus) return chosen;
    // Behåll bara undantagen, men aldrig så att en vald grupp försvinner helt.
    return o.groups.flatMap((g) => {
      const inGroup = chosen.filter((i) => i.group === g);
      const traps = inGroup.filter((i) => i.trap);
      return traps.length ? traps : inGroup;
    });
  },
  question,
  achievements: [
    {
      id: 'time-calendar-master',
      icon: '📅',
      title: 'Kalendermästare',
      desc: 'Bemästra alla 31 datum.',
      test: ({ state }) => Array.from({ length: 31 }, (_, i) => state.challenges.time?.mastery?.[`d${i + 1}`]?.box ?? 0).every((b) => b >= 4),
    },
    {
      id: 'time-punctual',
      icon: '⏰',
      title: 'Punktlig',
      desc: '20 rätt på klockslag i en och samma runda.',
      test: ({ result }) => result.challengeId === 'time' && result.history.filter((h) => h.correct && h.itemKey === 'clock').length >= 20,
    },
  ],
};

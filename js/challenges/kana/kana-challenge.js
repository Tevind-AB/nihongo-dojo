// Fabrik som skapar en kana-utmaning (hiragana eller katakana) från samma data.

import { KANA, GROUP_LABELS, CONFUSABLES } from './data.js';
import { shuffle, pick } from '../../engine/random.js';
import { normText } from '../../engine/answer.js';
import { MASTERED_BOX } from '../../engine/progress.js';

export function makeKanaChallenge({ id, script, title, subtitle, icon, color, description, groups }) {
  const ALL = KANA.filter((k) => groups.includes(k.group) && k[script]).map((k) => ({
    key: k[script],
    label: k[script],
    sub: k.romaji,
    group: k.group,
    row: k.row,
    romaji: k.romaji,
    accept: k.accept,
    note: script === 'hira' ? k.noteHira : k.noteKata,
  }));

  const confusable = new Map();
  for (const set of CONFUSABLES) for (const c of set) confusable.set(c, [...(confusable.get(c) ?? []), ...set.filter((x) => x !== c)]);

  function distractors(item, pool, n = 3) {
    const out = [];
    const used = new Set([item.romaji]);
    const add = (c, limit = n) => {
      if (c && !used.has(c.romaji) && out.length < limit) {
        used.add(c.romaji);
        out.push(c);
      }
    };
    for (const k of shuffle(confusable.get(item.key) ?? [])) add(pool.find((p) => p.key === k), 2);
    const rowLimit = Math.min(n, out.length + 1); // högst ett extra från samma rad
    for (const c of shuffle(pool.filter((p) => p.row === item.row))) add(c, rowLimit);
    for (const c of shuffle(pool)) add(c);
    for (const c of shuffle(ALL)) add(c); // om valt urval är för litet
    return out;
  }

  const MODES = ['k2r-choice', 'k2r-type', 'r2k-choice'];

  function question({ item, items, options }) {
    const mode = options.mode === 'mixed' ? pick(MODES) : options.mode;
    const answerLabel = `${item.key} = ${item.romaji}`;
    const base = { answerLabel, label: item.key, say: item.key };

    if (mode === 'r2k-choice') {
      const choices = shuffle([item, ...distractors(item, items)]);
      return {
        ...base,
        instruction: `Vilket ${title.toLowerCase()}-tecken?`,
        prompt: { text: item.romaji, sub: item.note },
        input: { type: 'choice', choices: choices.map((c) => ({ value: c.romaji, label: c.key, lang: 'ja' })) },
        check: (v) => v === item.romaji,
      };
    }
    if (mode === 'k2r-type') {
      return {
        ...base,
        instruction: 'Skriv ljudet med romaji',
        prompt: { text: item.key, lang: 'ja', speak: item.key },
        input: { type: 'text', placeholder: 'romaji…' },
        check: (v) => item.accept.includes(normText(v)),
      };
    }
    const choices = shuffle([item, ...distractors(item, items)]);
    return {
      ...base,
      instruction: 'Hur låter tecknet?',
      prompt: { text: item.key, lang: 'ja', speak: item.key },
      input: { type: 'choice', choices: choices.map((c) => ({ value: c.romaji, label: c.romaji })) },
      check: (v) => v === item.romaji,
    };
  }

  const masteredAll = (state, filter) => {
    const m = state.challenges[id]?.mastery ?? {};
    return ALL.filter(filter).every((i) => (m[i.key]?.box ?? 0) >= MASTERED_BOX);
  };

  const countIn = (g) => ALL.filter((i) => i.group === g).length;

  return {
    id,
    arcadeMode: 'k2r-type', // Fallande ord: tecken faller, skriv ljudet
    title,
    subtitle,
    icon,
    color,
    description,
    groupLabels: GROUP_LABELS,
    options: [
      {
        key: 'groups',
        label: 'Teckengrupper',
        type: 'multi',
        default: ['basic'],
        choices: groups.map((g) => ({ value: g, label: GROUP_LABELS[g], hint: String(countIn(g)) })),
        presets: [
          { label: 'Bara grund', value: ['basic'] },
          { label: 'Alla', value: [...groups] },
        ],
      },
      {
        key: 'mode',
        label: 'Övningstyp',
        type: 'single',
        default: 'k2r-choice',
        choices: [
          { value: 'k2r-choice', label: 'Tecken → ljud (välj)' },
          { value: 'k2r-type', label: 'Tecken → ljud (skriv)' },
          { value: 'r2k-choice', label: 'Ljud → tecken (välj)' },
          { value: 'mixed', label: 'Blandat' },
        ],
      },
    ],
    allItems: () => ALL,
    items: (o) => ALL.filter((i) => o.groups.includes(i.group)),
    question,
    achievements: [
      {
        id: `${id}-basic`,
        icon,
        title: `${title}: grunden sitter`,
        desc: `Bemästra alla ${countIn('basic')} grundtecken i ${title.toLowerCase()}.`,
        test: ({ state }) => masteredAll(state, (i) => i.group === 'basic'),
      },
      {
        id: `${id}-all`,
        icon: '👑',
        title: `${title}-mästare`,
        desc: `Bemästra alla ${ALL.length} tecken i ${title.toLowerCase()}.`,
        test: ({ state }) => masteredAll(state, () => true),
      },
    ],
  };
}

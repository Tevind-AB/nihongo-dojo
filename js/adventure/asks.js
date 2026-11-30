// Frågor i äventyret. De bygger på utmaningarnas egna items, så svaren räknas in i inlärningen.
//
//   { type: 'item', challenge: 'relative', key: 'evening:1', level: 1|2|3, prompt: 'När vill hon ses?' }
//   { type: 'number', n: 300, level, prompt: 'Vad kostar en natt?' }
//
// level 1 = lätt: japanskan syns och hörs, välj svar.
// level 2 = medel: japanskan hörs bara (texten visas efteråt), välj svar.
// level 3 = svår: skriv svaret själv (romaji eller かな / siffror).

import { getChallenge } from '../challenges/index.js';
import { shuffle } from '../engine/random.js';
import { normDigits } from '../engine/answer.js';
import { readings, formatNumber } from '../challenges/numbers/japanese-numbers.js';

/** Välj-läge per utmaning: vad man ser/hör → vad man väljer. */
const CHOICE_MODE = { relative: 'jp2sv', time: 'r2w-choice', hiragana: 'k2r-choice', katakana: 'k2r-choice', vocab: 'jp2sv', grammar: 'read', kaiwa: 'reply' };

const TRAPS = [300, 600, 800, 3000, 8000];
/** Vilket nummerspann (i Nummer-utmaningen) ett tal hör till – för inlärningsstatistiken. */
export function numberRange(n) {
  if (TRAPS.includes(n)) return 'rx';
  return n <= 10 ? 'r0' : n < 100 ? 'r1' : n < 1000 ? 'r2' : n < 1e4 ? 'r3' : n < 1e8 ? 'r4' : 'r5';
}

/** Felaktiga priser som låter likt eller är lätta att blanda ihop. */
export function numberDistractors(n) {
  const cands = [n * 10, n / 10, n + 100, n - 100, n * 2, n + 500, Math.round(n * 1.5)];
  const sounds = { 300: [800, 3000], 800: [300, 8000], 600: [6000, 160], 150: [105, 1500, 250], 1000: [100, 10000], 8000: [3000, 800, 18000] };
  const out = [];
  for (const c of [...(sounds[n] ?? []), ...shuffle(cands)]) {
    if (Number.isInteger(c) && c > 0 && c !== n && !out.includes(c)) out.push(c);
    if (out.length === 3) break;
  }
  return out;
}

/**
 * Bygg en fråga. Returnerar:
 * { say (kana att läsa upp), showText (visa repliken direkt?), instruction, prompt?, input, check(v),
 *   answerLabel, record: { challenge, key } }
 */
export function buildAsk(ask) {
  if (ask.type === 'number') {
    const n = ask.n;
    const kana = readings(n)[0].kana;
    const record = { challenge: 'numbers', key: numberRange(n) };
    const answerLabel = `${formatNumber(n)} = ${kana} (${readings(n)[0].romaji})`;
    if (ask.level >= 3) {
      return { say: kana, showText: false, instruction: ask.prompt, input: { type: 'text', placeholder: 'siffror…', inputmode: 'numeric' }, check: (v) => normDigits(v) === String(n), answerLabel, record };
    }
    const choices = shuffle([n, ...numberDistractors(n)]).map((x) => ({ value: String(x), label: `${x.toLocaleString('sv-SE')} ${ask.unit ?? ''}`.trim() }));
    return { say: kana, showText: ask.level <= 1, instruction: ask.prompt, input: { type: 'choice', choices }, check: (v) => v === String(n), answerLabel, record };
  }

  const c = getChallenge(ask.challenge);
  const items = c.allItems();
  const item = items.find((i) => i.key === ask.key);
  if (!item) throw new Error(`Okänt item ${ask.challenge}/${ask.key}`);
  const record = { challenge: c.id, key: item.key };
  const typing = ask.level >= 3;
  const mode = typing ? c.arcadeMode : CHOICE_MODE[c.id];
  const pool = items.filter((i) => i.group === item.group);
  const q = c.question({ item, items: pool.length >= 4 ? pool : items, options: { mode, groups: [item.group], lessons: [item.group], furigana: true, every: true }, ctx: {} });
  return {
    say: q.say ?? q.prompt.speak,
    showText: ask.level <= 1,
    instruction: ask.prompt,
    // Det man svarar på (t.ex. "土", "i kväll" eller kanatecknet). Skärmen visar det när man skriver,
    // och när ingen replik i scenen bär frågan.
    prompt: q.prompt?.audio ? null : q.prompt,
    input: q.input,
    check: q.check,
    answerLabel: q.answerLabel,
    record,
  };
}

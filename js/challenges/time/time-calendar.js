// Ren logik för tid och kalender: klockslag, minuter, månader, datum, veckodagar, ålder, våningar, telefonnummer.
// Inga DOM-beroenden → testbar i Node. Bygger på talläsningarna i ../numbers/japanese-numbers.js.
//
// Ett "kort" (card) beskriver en konkret fråga:
//   { key, group, display, sub?, readings: [{kana, romaji}], wrong: [{kana, romaji}], notes: string[] }
// readings[0] är den primära läsningen, resten accepteras också. wrong = trovärdiga felläsningar.

import { readings as numReadings } from '../numbers/japanese-numbers.js';
import { pick, randInt, shuffle } from '../../engine/random.js';

const r = (kana, romaji) => ({ kana, romaji });
const cat = (...ps) => r(ps.map((p) => p.kana).join(''), ps.map((p) => p.romaji).join(''));
const EMPTY = r('', '');
/** Talets läsning som ett ord (utan mellanslag), t.ex. 40 → よんじゅう / yonjū */
const num = (n) => {
  const x = numReadings(n)[0];
  return r(x.kana, x.romaji.replace(/ /g, ''));
};
const product = (as, bs, sep = '') => as.flatMap((a) => bs.map((b) => r(a.kana + b.kana, a.romaji + sep + b.romaji)));
/** Unika läsningar som inte finns bland `exclude`. */
const without = (list, exclude) => {
  const seen = new Set(exclude.map((x) => x.kana));
  return list.filter((x) => x.kana && !seen.has(x.kana) && seen.add(x.kana));
};

export const MONTH_SV = ['januari', 'februari', 'mars', 'april', 'maj', 'juni', 'juli', 'augusti', 'september', 'oktober', 'november', 'december'];

// ---- Timmar 時 -------------------------------------------------------------------
export function hourReadings(h) {
  if (h === 4) return [r('よじ', 'yoji')];
  if (h === 7) return [r('しちじ', 'shichiji'), r('ななじ', 'nanaji')];
  if (h === 9) return [r('くじ', 'kuji')];
  return [cat(num(h), r('じ', 'ji'))];
}
function hourWrong(h) {
  const out = [cat(num(h), r('じ', 'ji'))]; // よんじ, きゅうじ
  if (h === 4) out.push(r('しじ', 'shiji'));
  if (h === 9) out.push(r('きゅうじ', 'kyūji'));
  if (h === 7) out.push(r('しじ', 'shiji'));
  return out;
}
const HOUR_NOTES = { 4: '4時 → よじ (inte よんじ)', 7: '7時 → しちじ (ななじ hörs också)', 9: '9時 → くじ (inte きゅうじ)' };

// ---- Minuter 分 ------------------------------------------------------------------
const MIN_UNIT = {
  1: [r('いっぷん', 'ippun')],
  2: [r('にふん', 'nifun')],
  3: [r('さんぷん', 'sanpun')],
  4: [r('よんぷん', 'yonpun'), r('よんふん', 'yonfun')],
  5: [r('ごふん', 'gofun')],
  6: [r('ろっぷん', 'roppun')],
  7: [r('ななふん', 'nanafun'), r('しちふん', 'shichifun')],
  8: [r('はっぷん', 'happun'), r('はちふん', 'hachifun')],
  9: [r('きゅうふん', 'kyūfun')],
};
export function minuteReadings(m) {
  const t = Math.floor(m / 10);
  const u = m % 10;
  if (!u) {
    const pre = t > 1 ? num(t) : EMPTY; // にじゅっぷん = に + じゅっぷん
    return [cat(pre, r('じゅっぷん', 'juppun')), cat(pre, r('じっぷん', 'jippun'))];
  }
  return product([t ? num(t * 10) : EMPTY], MIN_UNIT[u]);
}
function minuteWrong(m) {
  const t = Math.floor(m / 10);
  const u = m % 10;
  const pre = t ? num(t * 10) : EMPTY;
  const base = u ? cat(pre, num(u)) : num(m); // "naiv" siffra: いち, ろく, じゅう …
  const out = [cat(base, r('ふん', 'fun')), cat(base, r('ぷん', 'pun'))];
  if (u === 4) out.push(cat(pre, r('しふん', 'shifun')));
  if (u === 9) out.push(cat(pre, r('くふん', 'kufun')));
  return out;
}
const MIN_NOTES = {
  0: '10分 → じゅっぷん (じっぷん går också)',
  1: '1分 → いっぷん',
  3: '3分 → さんぷん (ふ blir ぷ efter ん)',
  4: '4分 → よんぷん',
  6: '6分 → ろっぷん',
  8: '8分 → はっぷん',
};
const MIN_RULE = 'ふん blir ぷん efter っ och ん (1, 3, 4, 6, 8, 10)';

// ---- Klockslag -------------------------------------------------------------------
export function clockReadings(h, m) {
  const H = hourReadings(h);
  if (!m) return H;
  if (m === 30) return [...product(H, [r('はん', 'han')], ' '), ...product(H, minuteReadings(30), ' ')];
  return product(H, minuteReadings(m), ' ');
}
function clockWrong(h, m) {
  const H = hourReadings(h);
  const Hw = hourWrong(h);
  if (!m) return Hw;
  const M = m === 30 ? [r('はん', 'han')] : minuteReadings(m);
  return [...product(Hw, M, ' '), ...product(H, minuteWrong(m), ' '), ...product(Hw, minuteWrong(m), ' ')];
}

// ---- Månader 月 ------------------------------------------------------------------
export function monthReadings(mo) {
  if (mo === 4) return [r('しがつ', 'shigatsu')];
  if (mo === 7) return [r('しちがつ', 'shichigatsu')];
  if (mo === 9) return [r('くがつ', 'kugatsu')];
  return [cat(num(mo), r('がつ', 'gatsu'))];
}
function monthWrong(mo) {
  return [cat(num(mo), r('がつ', 'gatsu')), cat(num(mo), r('げつ', 'getsu'))]; // よんがつ, いちげつ …
}
const MONTH_NOTES = { 4: '4月 → しがつ (inte よんがつ)', 7: '7月 → しちがつ (inte なながつ)', 9: '9月 → くがつ (inte きゅうがつ)' };

// ---- Datum 日 --------------------------------------------------------------------
const DATE_SPECIAL = {
  1: r('ついたち', 'tsuitachi'),
  2: r('ふつか', 'futsuka'),
  3: r('みっか', 'mikka'),
  4: r('よっか', 'yokka'),
  5: r('いつか', 'itsuka'),
  6: r('むいか', 'muika'),
  7: r('なのか', 'nanoka'),
  8: r('ようか', 'yōka'),
  9: r('ここのか', 'kokonoka'),
  10: r('とおか', 'tōka'),
  14: r('じゅうよっか', 'jūyokka'),
  20: r('はつか', 'hatsuka'),
  24: r('にじゅうよっか', 'nijūyokka'),
};
/** Datum som lätt blandas ihop (よっか/ようか, みっか/むいか …). */
const DATE_CONFUSE = { 1: [2, 10], 2: [1, 20], 3: [6, 8], 4: [8, 14], 5: [3, 9], 6: [3, 7], 7: [6, 8], 8: [4, 3], 9: [10, 5], 10: [9, 20], 14: [4, 24], 20: [10, 2], 24: [4, 14] };

export function dateReadings(d) {
  if (DATE_SPECIAL[d]) return [DATE_SPECIAL[d]];
  const t = Math.floor(d / 10);
  const u = d % 10;
  const pre = t ? num(t * 10) : EMPTY;
  if (u === 7) return [cat(pre, r('しちにち', 'shichinichi')), cat(pre, r('ななにち', 'nananichi'))];
  if (u === 9) return [cat(pre, r('くにち', 'kunichi')), cat(pre, r('きゅうにち', 'kyūnichi'))];
  return [cat(num(d), r('にち', 'nichi'))];
}
function dateWrong(d) {
  const out = [cat(num(d), r('にち', 'nichi'))]; // いちにち, よんにち, じゅうよんにち, にじゅうにち
  for (const c of DATE_CONFUSE[d] ?? []) out.push(...dateReadings(c));
  if (d % 10 === 4 && d > 10) out.push(cat(num(d - (d % 10)), r('しにち', 'shinichi')));
  return out;
}
function dateNotes(d) {
  if (d === 1) return ['1日 → ついたち (いちにち betyder "en dag")'];
  if (d <= 10) return ['1–10 har egna läsningar: ついたち, ふつか, みっか, よっか, いつか, むいか, なのか, ようか, ここのか, とおか'];
  if (d === 14 || d === 24) return [`${d}日 → ${DATE_SPECIAL[d].kana} (〜よっか som den 4:e)`];
  if (d === 20) return ['20日 → はつか (helt egen läsning)'];
  if (d % 10 === 7) return [`${d}日 → 〜しちにち`];
  if (d % 10 === 9) return [`${d}日 → 〜くにち`];
  return [];
}

// ---- Veckodagar 曜日 ---------------------------------------------------------------
// [kanji, kana, romaji, svenska, typisk fälla (kun-läsning)]
export const WEEKDAYS = [
  ['月曜日', 'げつようび', 'getsuyōbi', 'måndag', r('がつようび', 'gatsuyōbi')],
  ['火曜日', 'かようび', 'kayōbi', 'tisdag', r('ひようび', 'hiyōbi')],
  ['水曜日', 'すいようび', 'suiyōbi', 'onsdag', r('みずようび', 'mizuyōbi')],
  ['木曜日', 'もくようび', 'mokuyōbi', 'torsdag', r('きようび', 'kiyōbi')],
  ['金曜日', 'きんようび', "kin'yōbi", 'fredag', r('かねようび', 'kaneyōbi')],
  ['土曜日', 'どようび', 'doyōbi', 'lördag', r('つちようび', 'tsuchiyōbi')],
  ['日曜日', 'にちようび', 'nichiyōbi', 'söndag', r('ひようび', 'hiyōbi')],
];

// ---- Ålder 歳 --------------------------------------------------------------------
export function ageReadings(a) {
  const t = Math.floor(a / 10);
  const u = a % 10;
  const pre = t ? num(t * 10) : EMPTY;
  if (!u) {
    const p = t > 1 ? num(t) : EMPTY;
    const out = [cat(p, r('じゅっさい', 'jussai')), cat(p, r('じっさい', 'jissai'))];
    if (a === 20) out.push(r('はたち', 'hatachi'));
    return out;
  }
  if (u === 1) return [cat(pre, r('いっさい', 'issai'))];
  if (u === 8) return [cat(pre, r('はっさい', 'hassai'))];
  return [cat(pre, num(u), r('さい', 'sai'))];
}
function ageWrong(a) {
  const t = Math.floor(a / 10);
  const u = a % 10;
  const pre = t ? num(t * 10) : EMPTY;
  const out = [cat(num(a), r('さい', 'sai'))]; // いちさい, はちさい, じゅうさい
  if (u === 4) out.push(cat(pre, r('しさい', 'shisai')));
  if (u === 9) out.push(cat(pre, r('くさい', 'kusai')));
  if (u === 7) out.push(cat(pre, r('しちさい', 'shichisai')));
  return out;
}
function ageNotes(a) {
  const u = a % 10;
  const notes = [];
  if (u === 1) notes.push('1 → いっさい');
  if (u === 8) notes.push('8 → はっさい');
  if (u === 0) notes.push('10 → じゅっさい (じっさい går också)');
  if (a === 20) notes.push('20 år = はたち (vanligast i tal)');
  return notes;
}

// ---- Våningar 階 ------------------------------------------------------------------
const FLOOR = {
  1: [r('いっかい', 'ikkai')],
  2: [r('にかい', 'nikai')],
  3: [r('さんがい', 'sangai'), r('さんかい', 'sankai')],
  4: [r('よんかい', 'yonkai')],
  5: [r('ごかい', 'gokai')],
  6: [r('ろっかい', 'rokkai')],
  7: [r('ななかい', 'nanakai')],
  8: [r('はっかい', 'hakkai'), r('はちかい', 'hachikai')],
  9: [r('きゅうかい', 'kyūkai')],
  10: [r('じゅっかい', 'jukkai'), r('じっかい', 'jikkai')],
};
export function floorReadings(f) {
  if (f < 0) return FLOOR[-f].map((x) => cat(r('ちか', 'chika '), x));
  return FLOOR[f];
}
function floorWrong(f) {
  const n = Math.abs(f);
  const pre = f < 0 ? r('ちか', 'chika ') : EMPTY;
  return [cat(pre, num(n), r('かい', 'kai')), cat(pre, num(n), r('がい', 'gai')), ...(n === 4 ? [cat(pre, r('しかい', 'shikai'))] : [])];
}
const FLOOR_NOTES = {
  1: '1階 → いっかい',
  3: '3階 → さんがい (さんかい går också)',
  6: '6階 → ろっかい',
  8: '8階 → はっかい',
  10: '10階 → じゅっかい',
};
const floorDisplay = (f) => (f < 0 ? `地下${-f}階` : `${f}階`);

// ---- Telefonnummer -----------------------------------------------------------------
const PHONE_DIGIT = [r('ゼロ', 'zero'), r('いち', 'ichi'), r('にい', 'nii'), r('さん', 'san'), r('よん', 'yon'), r('ごお', 'goo'), r('ろく', 'roku'), r('なな', 'nana'), r('はち', 'hachi'), r('きゅう', 'kyū')];
export function phoneReading(str) {
  const parts = [...str].map((c) => (c === '-' ? r('の', 'no') : PHONE_DIGIT[+c]));
  return r(parts.map((p) => p.kana).join(''), parts.map((p) => p.romaji).join(' '));
}
const randDigits = (n) => Array.from({ length: n }, () => randInt(0, 9)).join('');
export function randomPhone() {
  return pick([
    () => `0${pick([7, 8, 9])}0-${randDigits(4)}-${randDigits(4)}`,
    () => `0${pick([3, 6])}-${randDigits(4)}-${randDigits(4)}`,
    () => `0${randInt(1, 9)}${randInt(1, 9)}-${randDigits(3)}-${randDigits(4)}`,
  ])();
}
function phoneVariants(str) {
  const out = new Set();
  const idx = [...str].map((c, i) => (c !== '-' && i > 0 ? i : -1)).filter((i) => i >= 0);
  for (let k = 0; k < 20 && out.size < 6; k++) {
    const a = [...str];
    const i = pick(idx);
    if (Math.random() < 0.5 && a[i + 1] && a[i + 1] !== '-' && a[i + 1] !== a[i]) [a[i], a[i + 1]] = [a[i + 1], a[i]];
    else a[i] = String(pick([0, 1, 2, 3, 4, 5, 6, 7, 8, 9].filter((d) => d !== +a[i])));
    const s = a.join('');
    if (s !== str) out.add(s);
  }
  return [...out];
}
/** Jämför telefonnummer-svar: にい/に, ごお/ご, ゼロ/れい och の är valfria. */
export function phoneKey(s, isKana) {
  // にい/ni+ kollapsas girigt på båda sidor, så "にい いち" och "に いち" blir samma sak.
  if (isKana) return s.replace(/れい/g, 'ぜろ').replace(/の/g, '').replace(/にい+/g, 'に').replace(/ごお/g, 'ご');
  return s.replace(/rei/g, 'zero').replace(/no/g, '').replace(/ni+/g, 'ni');
}

// ---- Items & kort ------------------------------------------------------------------
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

export const GROUP_LABELS = {
  hour: 'Timmar 時',
  minute: 'Minuter 分',
  clock: 'Klockslag',
  weekday: 'Veckodagar 曜日',
  month: 'Månader 月',
  date: 'Datum 日',
  fulldate: 'Månad + datum',
  age: 'Ålder 歳',
  floor: 'Våningar 階',
  phone: 'Telefonnummer',
};

/** Alla items. `trap: true` = innehåller ett undantag (används av "Fokus på undantag"). */
export const ITEMS = [
  ...range(1, 12).map((h) => ({ key: `h${h}`, group: 'hour', label: `${h}時`, value: h, trap: !!HOUR_NOTES[h] })),
  ...range(0, 9).map((u) => ({ key: `m${u}`, group: 'minute', label: `〜${u}分`, value: u, trap: u in MIN_NOTES })),
  { key: 'clock', group: 'clock', label: '🕒', trap: true },
  ...WEEKDAYS.map((w, i) => ({ key: `w${i}`, group: 'weekday', label: w[0][0], sub: w[3].slice(0, 3), value: i, trap: true })),
  ...range(1, 12).map((mo) => ({ key: `mo${mo}`, group: 'month', label: `${mo}月`, value: mo, trap: !!MONTH_NOTES[mo] })),
  ...range(1, 31).map((d) => ({ key: `d${d}`, group: 'date', label: `${d}日`, value: d, trap: d <= 10 || [14, 17, 19, 20, 24].includes(d) })),
  { key: 'fulldate', group: 'fulldate', label: '📅', trap: true },
  ...range(0, 9).map((u) => ({ key: `a${u}`, group: 'age', label: `〜${u}歳`, value: u, trap: [0, 1, 8].includes(u) })),
  ...[-2, -1, ...range(1, 10)].map((f) => ({ key: `f${f}`, group: 'floor', label: floorDisplay(f), value: f, trap: f === -1 || !!FLOOR_NOTES[f] })),
  { key: 'phone', group: 'phone', label: '📞', trap: false },
];

const TRAP_HOURS = [4, 7, 9];
const TRAP_MIN = [10, 1, 3, 4, 6, 8, 20, 30, 40, 50, 11, 13, 16, 18, 21, 33, 46, 58];

/** Bygger ett konkret kort för ett item. focus = välj undantagsvärden när slumpen avgör. */
export function makeCard(item, { focus = false } = {}) {
  const base = { key: item.key, group: item.group };
  switch (item.group) {
    case 'hour': {
      const h = item.value;
      return { ...base, display: `${h}時`, readings: hourReadings(h), wrong: hourWrong(h), notes: HOUR_NOTES[h] ? [HOUR_NOTES[h]] : [] };
    }
    case 'minute': {
      const u = item.value;
      const m = u ? randInt(0, 5) * 10 + u : randInt(1, 5) * 10;
      return { ...base, display: `${m}分`, value: m, readings: minuteReadings(m), wrong: minuteWrong(m), notes: MIN_NOTES[u] ? [MIN_NOTES[u], MIN_RULE] : [] };
    }
    case 'clock': {
      const h = focus && Math.random() < 0.6 ? pick(TRAP_HOURS) : randInt(1, 12);
      const m = focus ? pick(TRAP_MIN) : pick([0, 0, 30, 30, randInt(1, 59), randInt(1, 59), pick(TRAP_MIN)]);
      const notes = [HOUR_NOTES[h], m === 30 ? ':30 → はん (半) är vanligast' : MIN_NOTES[m % 10] && m ? MIN_NOTES[m % 10] : null].filter(Boolean);
      return { ...base, display: `${h}:${String(m).padStart(2, '0')}`, value: [h, m], readings: clockReadings(h, m), wrong: clockWrong(h, m), notes };
    }
    case 'weekday': {
      const [kanji, kana, romaji, sv, trap] = WEEKDAYS[item.value];
      const others = WEEKDAYS.filter((_, i) => i !== item.value).map((w) => r(w[1], w[2]));
      return { ...base, display: kanji, sub: sv, readings: [r(kana, romaji)], wrong: [trap, ...shuffle(others)], notes: [`${kanji[0]} läses ${kana.replace('ようび', '')} här (inte ${trap.kana.replace('ようび', '')})`] };
    }
    case 'month': {
      const mo = item.value;
      return { ...base, display: `${mo}月`, sub: MONTH_SV[mo - 1], readings: monthReadings(mo), wrong: monthWrong(mo), notes: MONTH_NOTES[mo] ? [MONTH_NOTES[mo]] : [] };
    }
    case 'date': {
      const d = item.value;
      return { ...base, display: `${d}日`, readings: dateReadings(d), wrong: dateWrong(d), notes: dateNotes(d) };
    }
    case 'fulldate': {
      const mo = focus && Math.random() < 0.5 ? pick([4, 7, 9]) : randInt(1, 12);
      const d = focus ? pick([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 14, 17, 19, 20, 24]) : randInt(1, mo === 2 ? 28 : 30);
      const M = monthReadings(mo);
      const D = dateReadings(d);
      return {
        ...base,
        display: `${mo}月${d}日`,
        sub: `${d} ${MONTH_SV[mo - 1]}`,
        value: [mo, d],
        readings: product(M, D, ' '),
        wrong: [...product(monthWrong(mo), D, ' '), ...product(M, dateWrong(d), ' '), ...product(monthWrong(mo), dateWrong(d), ' ')],
        notes: [MONTH_NOTES[mo], ...dateNotes(d)].filter(Boolean),
      };
    }
    case 'age': {
      const u = item.value;
      const a = u ? randInt(0, focus ? 4 : 9) * 10 + u : focus && Math.random() < 0.4 ? 20 : randInt(1, 9) * 10;
      return { ...base, display: `${a}歳`, value: a, readings: ageReadings(a), wrong: ageWrong(a), notes: ageNotes(a) };
    }
    case 'floor': {
      const f = item.value;
      const n = Math.abs(f);
      return { ...base, display: floorDisplay(f), readings: floorReadings(f), wrong: floorWrong(f), notes: [f < 0 ? '地下 (ちか) = källarplan' : null, FLOOR_NOTES[n]].filter(Boolean) };
    }
    case 'phone': {
      const s = randomPhone();
      return {
        ...base,
        display: s,
        value: s,
        phone: true,
        readings: [phoneReading(s)],
        wrong: phoneVariants(s).map(phoneReading),
        variants: phoneVariants(s),
        notes: ['Siffra för siffra: 0 ゼロ, 2 にい, 5 ごお, bindestreck = の'],
      };
    }
    default:
      throw new Error(`Okänd grupp ${item.group}`);
  }
}

/**
 * n felalternativ för ett kort: först trovärdiga felläsningar (fällorna, i slumpad ordning),
 * sedan korrekta läsningar av andra värden i samma grupp.
 */
export function wrongReadings(card, n = 3) {
  const traps = shuffle(without(card.wrong, card.readings)).slice(0, n);
  if (traps.length >= n) return traps;
  const others = ITEMS.filter((i) => i.group === card.group && i.key !== card.key);
  const fillers = [];
  for (let k = 0; k < 12 && fillers.length < 12; k++) {
    const c = makeCard(pick(others.length ? others : ITEMS.filter((i) => i.group === card.group)));
    if (c.display !== card.display) fillers.push(c.readings[0]);
  }
  return without([...traps, ...shuffle(fillers)], card.readings).slice(0, n);
}

/** Andra värden ur samma grupp (för frågan "uttal → skrivet"). */
export function siblingDisplays(card, n = 3) {
  const out = new Set();
  const add = (s) => s && s !== card.display && out.size < n && out.add(s);
  switch (card.group) {
    case 'date': {
      const d = +card.key.slice(1);
      (DATE_CONFUSE[d] ?? []).forEach((x) => add(`${x}日`));
      [d + 10, d - 10, d + 1, d - 1, d * 2].filter((x) => x >= 1 && x <= 31).forEach((x) => add(`${x}日`));
      break;
    }
    case 'clock': {
      const [h, m] = card.value;
      const fmt = (hh, mm) => `${hh}:${String(mm).padStart(2, '0')}`;
      shuffle([fmt((h % 12) + 1, m), fmt(h, (m + 10) % 60), fmt(h === 4 ? 8 : h === 9 ? 10 : (h + 5) % 12 || 12, m), fmt(h, m === 30 ? 0 : 30), fmt(h, (m + 3) % 60)]).forEach(add);
      break;
    }
    case 'fulldate': {
      const [mo, d] = card.value;
      shuffle([`${mo}月${(DATE_CONFUSE[d] ?? [d + 1])[0]}日`, `${(mo % 12) + 1}月${d}日`, `${mo === 4 ? 8 : mo === 9 ? 10 : ((mo + 2) % 12) + 1}月${d}日`, `${mo}月${Math.min(28, d + 10)}日`]).forEach(add);
      break;
    }
    case 'phone':
      card.variants.forEach(add);
      break;
    case 'minute':
    case 'age': {
      const v = card.value;
      const unit = card.group === 'minute' ? '分' : '歳';
      shuffle([v + 1, v - 1, v + 10, v - 10, v * 2, v + 5].filter((x) => x > 0 && x < 60)).forEach((x) => add(`${x}${unit}`));
      break;
    }
    default:
      break;
  }
  // Fyll på med andra (eller nyslumpade) värden i samma grupp
  const pool = ITEMS.filter((i) => i.group === card.group);
  for (let k = 0; k < 40 && out.size < n; k++) add(makeCard(pick(pool)).display);
  return [...out];
}

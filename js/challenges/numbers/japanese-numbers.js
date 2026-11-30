// Ren logik för japanska tal (0 – 9 999 億). Inga DOM-beroenden → testbar i Node.
//
// Hanterar ljudförändringarna:
//   300 さんびゃく · 600 ろっぴゃく · 800 はっぴゃく · 3000 さんぜん · 8000 はっせん · 1000万 いっせんまん

const KANJI = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
const DIGIT = [null, ['いち', 'ichi'], ['に', 'ni'], ['さん', 'san'], ['よん', 'yon'], ['ご', 'go'], ['ろく', 'roku'], ['なな', 'nana'], ['はち', 'hachi'], ['きゅう', 'kyū']];
/** Alternativa läsningar som accepteras för entalssiffran i tal under 100. */
const UNIT_ALT = { 4: [['し', 'shi']], 7: [['しち', 'shichi']], 9: [['く', 'ku']] };

const HUNDREDS = { 1: ['ひゃく', 'hyaku'], 3: ['さんびゃく', 'sanbyaku'], 6: ['ろっぴゃく', 'roppyaku'], 8: ['はっぴゃく', 'happyaku'] };
const THOUSANDS = { 1: ['せん', 'sen'], 3: ['さんぜん', 'sanzen'], 8: ['はっせん', 'hassen'] };

export const MAX = 1e12 - 1;

// Typiska FELAKTIGA ljudförändringar (används bara som felalternativ).
const MANGLED_HUNDREDS = { 3: ['さんぴゃく', 'sanpyaku'], 6: ['ろくびゃく', 'rokubyaku'], 8: ['はちびゃく', 'hachibyaku'] };
const MANGLED_THOUSANDS = { 3: ['さんせん', 'sansen'], 6: ['ろっせん', 'rossen'], 8: ['はちぜん', 'hachizen'] };

const tok = ([kana, r], attach = false) => ({ kana, r, attach });

/**
 * Tokens för en grupp 1–9999. Varje token är en lista alternativ (primärt först).
 * Felvarianter (för felalternativ): naive = inga ljudförändringar och いち före 百/千,
 * mangled = fel ljudförändring, alt = し/しち/く i stället för よん/なな/きゅう.
 */
function groupTokens(n, { naive = false, mangled = false, alt = false, finalUnits = false, beforeUnit = false } = {}) {
  const th = Math.floor(n / 1000);
  const hu = Math.floor(n / 100) % 10;
  const te = Math.floor(n / 10) % 10;
  const un = n % 10;
  const dg = (d) => (alt && UNIT_ALT[d] ? UNIT_ALT[d][0] : DIGIT[d]);
  const plain = (d, [kana, r]) => [dg(d)[0] + kana, dg(d)[1] + r];
  const out = [];

  if (th) {
    if (naive) out.push([tok(plain(th, ['せん', 'sen']))]);
    else if (mangled && MANGLED_THOUSANDS[th]) out.push([tok(MANGLED_THOUSANDS[th])]);
    else if (th === 1 && beforeUnit) out.push([tok(['いっせん', 'issen']), tok(['せん', 'sen'])]);
    else out.push([tok(THOUSANDS[th] ?? plain(th, ['せん', 'sen']))]);
  }
  if (hu) {
    if (naive) out.push([tok(plain(hu, ['ひゃく', 'hyaku']))]);
    else if (mangled && MANGLED_HUNDREDS[hu]) out.push([tok(MANGLED_HUNDREDS[hu])]);
    else out.push([tok(HUNDREDS[hu] ?? plain(hu, ['ひゃく', 'hyaku']))]);
  }
  if (te) {
    if (te === 1 && !naive) out.push([tok(['じゅう', 'jū'])]);
    else out.push([tok(plain(te, ['じゅう', 'jū']))]);
  }
  if (un) {
    if (alt && !finalUnits) out.push([tok(dg(un), te > 0)]);
    else out.push([DIGIT[un], ...(finalUnits ? UNIT_ALT[un] ?? [] : [])].map((x) => tok(x, te > 0)));
  }
  return out;
}

function tokens(n, { dropIchi = false, ...opts } = {}) {
  if (!Number.isInteger(n) || n < 0 || n > MAX) throw new RangeError(`Talet ${n} stöds inte`);
  if (n === 0) return [[tok(['ゼロ', 'zero']), tok(['れい', 'rei'])]];
  const oku = Math.floor(n / 1e8);
  const man = Math.floor(n / 1e4) % 1e4;
  const rest = n % 1e4;
  const t = [];
  // dropIchi (fel): "まん" i stället för "いちまん"
  if (oku) t.push(...(dropIchi && oku === 1 ? [] : groupTokens(oku, { ...opts, beforeUnit: true })), [tok(['おく', 'oku'])]);
  if (man) t.push(...(dropIchi && man === 1 ? [] : groupTokens(man, { ...opts, beforeUnit: true })), [tok(['まん', 'man'])]);
  if (rest) t.push(...groupTokens(rest, { ...opts, finalUnits: n < 100 }));
  return t;
}

/** Trovärdiga felläsningar av n (de klassiska fällorna), utan dubbletter och utan korrekta läsningar. */
export function wrongReadings(n) {
  const seen = new Set(readings(n).map((r) => r.kana));
  const out = [];
  for (const opts of [{ naive: true }, { mangled: true }, { alt: true }, { dropIchi: true }, { naive: true, alt: true }]) {
    const r = readings(n, opts)[0];
    if (!seen.has(r.kana)) {
      seen.add(r.kana);
      out.push(r);
    }
  }
  return out;
}

const UNIT_KANA = { 億: 'おく', 万: 'まん', '': '' };

/** Förklarar vilka undantag som gäller i talet n, på svenska. */
export function ruleNotes(n) {
  if (!n) return [];
  const notes = new Set();
  const groups = [
    [Math.floor(n / 1e8), '億'],
    [Math.floor(n / 1e4) % 1e4, '万'],
    [n % 1e4, ''],
  ];
  for (const [g, unit] of groups) {
    if (!g) continue;
    const th = Math.floor(g / 1000);
    const hu = Math.floor(g / 100) % 10;
    const te = Math.floor(g / 10) % 10;
    const un = g % 10;
    if (hu === 3) notes.add('300 → さんびゃく (ひ blir び)');
    if (hu === 6) notes.add('600 → ろっぴゃく (ろく+ひゃく → ろっぴゃく)');
    if (hu === 8) notes.add('800 → はっぴゃく (はち+ひゃく → はっぴゃく)');
    if (hu === 1) notes.add('100 → ひゃく (inget いち)');
    if (th === 3) notes.add('3000 → さんぜん (せ blir ぜ)');
    if (th === 8) notes.add('8000 → はっせん (はち+せん → はっせん)');
    if (th === 1 && unit) notes.add(`1000${unit} → いっせん${UNIT_KANA[unit]} (せん${UNIT_KANA[unit]} går också)`);
    if (th === 1 && !unit) notes.add('1000 → せん (inget いち)');
    if (g === 1 && unit) notes.add(`1${unit} → いち${UNIT_KANA[unit]} (いち krävs före ${unit})`);
    const prefixDigits = [th, hu, te, unit ? un : 0];
    if (prefixDigits.includes(4)) notes.add('4 → よん före 十/百/千/万 (inte し)');
    if (prefixDigits.includes(7)) notes.add('7 → なな före 十/百/千/万 (inte しち)');
    if (prefixDigits.includes(9)) notes.add('9 → きゅう före 十/百/千/万 (inte く)');
  }
  return [...notes];
}

/**
 * Alla accepterade läsningar av n, primär läsning först.
 * @returns {{kana: string, romaji: string}[]}
 */
export function readings(n, opts = {}) {
  let acc = [{ kana: '', parts: [] }];
  for (const alts of tokens(n, opts)) {
    const next = [];
    for (const a of acc) {
      for (const x of alts) {
        const parts = [...a.parts];
        if (x.attach && parts.length) parts[parts.length - 1] += x.r;
        else parts.push(x.r);
        next.push({ kana: a.kana + x.kana, parts });
      }
    }
    acc = next;
  }
  return acc.map((a) => ({ kana: a.kana, romaji: a.parts.join(' ') }));
}

function groupKanji(n) {
  const th = Math.floor(n / 1000);
  const hu = Math.floor(n / 100) % 10;
  const te = Math.floor(n / 10) % 10;
  const un = n % 10;
  return (
    (th ? (th > 1 ? KANJI[th] : '') + '千' : '') +
    (hu ? (hu > 1 ? KANJI[hu] : '') + '百' : '') +
    (te ? (te > 1 ? KANJI[te] : '') + '十' : '') +
    (un ? KANJI[un] : '')
  );
}

/** 3450000 → 三百四十五万 */
export function toKanji(n) {
  if (n === 0) return '〇';
  const oku = Math.floor(n / 1e8);
  const man = Math.floor(n / 1e4) % 1e4;
  const rest = n % 1e4;
  return (oku ? groupKanji(oku) + '億' : '') + (man ? groupKanji(man) + '万' : '') + (rest ? groupKanji(rest) : '');
}

/** 123450000 → 1億2345万 (hur japaner ofta skriver stora tal) */
export function toMixed(n) {
  if (n < 1e4) return String(n);
  const oku = Math.floor(n / 1e8);
  const man = Math.floor(n / 1e4) % 1e4;
  const rest = n % 1e4;
  return (oku ? `${oku}億` : '') + (man ? `${man}万` : '') + (rest ? String(rest) : '');
}

export const formatNumber = (n) => n.toLocaleString('en-US');

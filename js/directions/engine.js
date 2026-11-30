// Vägvisaren (道案内): ge en figur vägbeskrivningar på japanska. Ren logik – tolk, banor, lösare.
//
// Lägen:
//   abs    – みぎ/ひだり/うえ/した är riktningar på kartan (höger/vänster/upp/ner).
//   rel    – som en riktig vägbeskrivning, utifrån hur figuren är vänd: まっすぐ (rakt fram),
//            みぎ/ひだり に まがって (sväng), うしろ (vänd om). "みぎ に さんぽ" = sväng höger och gå 3.
//   listen – rösten ger beskrivningen (som abs) och man styr själv med pilarna.

export const SIZE = 6;
export const DIRS = { N: [0, -1], E: [1, 0], S: [0, 1], W: [-1, 0] };
const ORDER = ['N', 'E', 'S', 'W'];
export const turn = (facing, by) => ORDER[(ORDER.indexOf(facing) + by + 4) % 4];

// ---- Ordlista ------------------------------------------------------------------------------
// Varje ord kan skrivas med kana eller romaji. Längsta matchningen vinner, så mellanslag behövs inte.
const WORDS = [
  { kana: ['みぎ'], romaji: ['migi'], tok: { word: 'R' } },
  { kana: ['ひだり'], romaji: ['hidari'], tok: { word: 'L' } },
  { kana: ['うえ'], romaji: ['ue'], tok: { word: 'U' } },
  { kana: ['した'], romaji: ['shita', 'sita'], tok: { word: 'D' } },
  { kana: ['まっすぐ', 'まえ'], romaji: ['massugu', 'masugu', 'mae'], tok: { word: 'F' } },
  { kana: ['うしろ'], romaji: ['ushiro', 'usiro'], tok: { word: 'B' } },
  // verb och utfyllnad – tillåtna, men betyder inget eget
  { kana: ['まがって', 'まがる', 'まがります'], romaji: ['magatte', 'magaru', 'magarimasu'], tok: { verb: 'turn' } },
  { kana: ['すすんで', 'すすむ', 'すすみます', 'いって', 'いく', 'いきます', 'あるいて', 'あるく'], romaji: ['susunde', 'susumu', 'susumimasu', 'itte', 'iku', 'ikimasu', 'aruite', 'aruku'], tok: { verb: 'go' } },
  { kana: ['ください', 'へ', 'を', 'て', 'ね', 'よ', 'そして', 'それから'], romaji: ['kudasai', 'he', 'e', 'wo', 'o', 'te', 'ne', 'yo', 'soshite', 'sorekara'], tok: { skip: true } },
  // steg: tal + ほ/ぽ (いっぽ, さんぽ …) – entydigt även när "に" är 2
  ...[
    [1, ['いっぽ'], ['ippo']],
    [2, ['にほ'], ['niho']],
    [3, ['さんぽ'], ['sanpo', 'sampo']],
    [4, ['よんほ', 'よんぽ'], ['yonho', 'yonpo']],
    [5, ['ごほ'], ['goho']],
    [6, ['ろっぽ'], ['roppo']],
    [7, ['ななほ'], ['nanaho']],
    [8, ['はっぽ', 'はちほ'], ['happo', 'hachiho']],
    [9, ['きゅうほ'], ['kyuuho', 'kyuho']],
    [10, ['じゅっぽ', 'じっぽ'], ['juppo', 'jippo']],
  ].map(([n, kana, romaji]) => ({ kana, romaji, tok: { n } })),
  // tal utan räkneord (に räknas som partikel, så 2 kräver にほ eller en siffra)
  ...[
    [1, ['いち'], ['ichi']],
    [3, ['さん'], ['san']],
    [4, ['よん'], ['yon']],
    [5, ['ご'], ['go']],
    [6, ['ろく'], ['roku']],
    [7, ['なな', 'しち'], ['nana', 'shichi']],
    [8, ['はち'], ['hachi']],
    [9, ['きゅう'], ['kyuu', 'kyu']],
    [10, ['じゅう'], ['juu', 'ju']],
  ].map(([n, kana, romaji]) => ({ kana, romaji, tok: { n } })),
  { kana: ['に', 'ほ', 'ぽ'], romaji: ['ni', 'ho', 'po'], tok: { skip: true } },
];
const KANA = WORDS.flatMap((w) => w.kana.map((k) => [k, w.tok])).sort((a, b) => b[0].length - a[0].length);
const ROMAJI = WORDS.flatMap((w) => w.romaji.map((r) => [r, w.tok])).sort((a, b) => b[0].length - a[0].length);

const toHira = (s) => s.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));

/** Text → ord. Returnerar { tokens, unknown } där unknown är det som inte gick att förstå. */
export function tokenize(text) {
  const tokens = [];
  const unknown = [];
  const chunks = toHira(String(text).normalize('NFKC').toLowerCase().replace(/[āâ]/g, 'aa').replace(/[ūû]/g, 'uu').replace(/[ōô]/g, 'ou'))
    .split(/[\s、。,.!?！？・\-']+/)
    .filter(Boolean);
  for (const chunk of chunks) {
    let rest = chunk;
    while (rest) {
      const digit = rest.match(/^\d+/);
      if (digit) {
        tokens.push({ n: Number(digit[0]) });
        rest = rest.slice(digit[0].length);
        continue;
      }
      const table = /^[a-z]/.test(rest) ? ROMAJI : KANA;
      const hit = table.find(([w]) => rest.startsWith(w));
      if (!hit) {
        // hoppa till nästa möjliga ordstart och rapportera det okända
        const bad = rest.match(/^[a-z]+|^[^a-z\d]+/)[0];
        let cut = 1;
        while (cut < bad.length && !table.some(([w]) => bad.slice(cut).startsWith(w))) cut++;
        unknown.push(bad.slice(0, cut));
        rest = rest.slice(cut);
        continue;
      }
      if (!hit[1].skip) tokens.push(hit[1]);
      rest = rest.slice(hit[0].length);
    }
  }
  return { tokens, unknown };
}

/**
 * Ord → steg att utföra: [{ type: 'face', dir } | { type: 'turn', by } | { type: 'move', n }].
 * Ett tal efter en riktning gäller den riktningen; ett ensamt tal betyder "gå så många steg".
 */
export function compile(tokens, mode) {
  const ops = [];
  let commands = 0; // för stjärnorna: antal "kommandon" (riktning/rakt fram, ev. med antal)
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (t.n != null) {
      ops.push({ type: 'move', n: t.n });
      commands++;
      continue;
    }
    if (!t.word) continue; // verb (まがって, いって …)
    // Ett antal steg hör till riktningen, även med verb emellan: "みぎ に まがって さんぽ".
    let j = i + 1;
    while (tokens[j]?.verb) j++;
    const n = tokens[j]?.n != null ? tokens[j].n : null;
    if (n != null) i = j;
    commands++;
    if (mode === 'rel') {
      if (t.word === 'F' || t.word === 'U') ops.push({ type: 'move', n: n ?? 1 });
      else if (t.word === 'B' || t.word === 'D') ops.push({ type: 'turn', by: 2 }, ...(n ? [{ type: 'move', n }] : []));
      else {
        ops.push({ type: 'turn', by: t.word === 'R' ? 1 : -1 });
        if (n) ops.push({ type: 'move', n });
        // "みぎ に まがって" utan antal: bara sväng
      }
    } else {
      const dir = { R: 'E', L: 'W', U: 'N', D: 'S', F: null, B: null }[t.word];
      if (dir) ops.push({ type: 'face', dir });
      else if (t.word === 'B') ops.push({ type: 'turn', by: 2 });
      ops.push({ type: 'move', n: n ?? 1 });
    }
  }
  return { ops, commands };
}

/** Kör stegen på en bana. Returnerar varje delsteg (för animering) och hur det gick. */
export function execute(level, ops) {
  let { x, y } = level.start;
  let facing = level.facing ?? 'N';
  const frames = [{ x, y, facing }];
  for (const op of ops) {
    if (op.type === 'face') facing = op.dir;
    else if (op.type === 'turn') facing = turn(facing, op.by);
    if (op.type !== 'move') {
      frames.push({ x, y, facing });
      continue;
    }
    for (let s = 0; s < op.n; s++) {
      const [dx, dy] = DIRS[facing];
      const nx = x + dx;
      const ny = y + dy;
      if (!inside(nx, ny) || level.walls.has(key(nx, ny))) {
        frames.push({ x, y, facing, bump: { x: nx, y: ny } });
        return { frames, result: 'bump' };
      }
      x = nx;
      y = ny;
      frames.push({ x, y, facing });
    }
  }
  const atGoal = x === level.goal.x && y === level.goal.y;
  return { frames, result: atGoal ? 'goal' : 'short' };
}

// ---- Banor -----------------------------------------------------------------------------------
export const key = (x, y) => `${x},${y}`;
const inside = (x, y) => x >= 0 && y >= 0 && x < SIZE && y < SIZE;

/** Färsta antal raka sträckor från start till mål (= par). Returnerar { segments: [{dir, n}] } eller null. */
export function solve(level) {
  // BFS över (x, y, riktning); att byta riktning kostar en ny sträcka.
  const start = level.start;
  const best = new Map();
  let frontier = ORDER.map((d) => ({ x: start.x, y: start.y, dir: d, segs: [] }));
  for (let cost = 1; cost <= 12; cost++) {
    const nextFrontier = [];
    for (const s of frontier) {
      for (const dir of ORDER) {
        if (s.segs.length && dir === s.dir) continue;
        const [dx, dy] = DIRS[dir];
        for (let n = 1; n < SIZE; n++) {
          const x = s.x + dx * n;
          const y = s.y + dy * n;
          if (!inside(x, y) || level.walls.has(key(x, y))) break;
          const segs = [...s.segs, { dir, n }];
          if (x === level.goal.x && y === level.goal.y) return { segments: segs };
          const k = `${x},${y},${dir}`;
          if ((best.get(k) ?? 99) <= cost) continue;
          best.set(k, cost);
          nextFrontier.push({ x, y, dir, segs });
        }
      }
    }
    frontier = nextFrontier;
  }
  return null;
}

/** Slumpa en bana som går att lösa, med svårighet efter runda (fler träd och fler svängar). */
export function makeLevel(round, rand = Math.random) {
  const ri = (n) => Math.floor(rand() * n);
  for (let attempt = 0; attempt < 400; attempt++) {
    const walls = new Set();
    const density = Math.min(0.32, 0.12 + round * 0.025);
    for (let x = 0; x < SIZE; x++) for (let y = 0; y < SIZE; y++) if (rand() < density) walls.add(key(x, y));
    const start = { x: ri(SIZE), y: ri(SIZE) };
    const goal = { x: ri(SIZE), y: ri(SIZE) };
    walls.delete(key(start.x, start.y));
    walls.delete(key(goal.x, goal.y));
    const dist = Math.abs(start.x - goal.x) + Math.abs(start.y - goal.y);
    if (dist < 3 + Math.min(round, 4)) continue;
    const level = { walls, start, goal, facing: ORDER[ri(4)] };
    const sol = solve(level);
    const wantTurns = round < 2 ? 2 : round < 5 ? 3 : 4;
    if (sol && sol.segments.length >= Math.min(wantTurns, 2) && sol.segments.length <= wantTurns + 1) return { ...level, par: sol.segments.length, solution: sol.segments };
  }
  // reserv: en enkel bana utan träd
  const level = { walls: new Set(), start: { x: 0, y: SIZE - 1 }, goal: { x: SIZE - 1, y: 0 }, facing: 'N' };
  const sol = solve(level);
  return { ...level, par: sol.segments.length, solution: sol.segments };
}

// ---- Beskrivning på japanska (facit och lyssna-läget) ------------------------------------------
const STEPS = ['', 'いっぽ', 'にほ', 'さんぽ', 'よんほ', 'ごほ', 'ろっぽ', 'ななほ', 'はっぽ', 'きゅうほ', 'じゅっぽ'];
const ABS = { E: 'みぎ', W: 'ひだり', N: 'うえ', S: 'した' };

/** Sträckor → japansk vägbeskrivning, t.ex. "みぎ に さんぽ、うえ に にほ". */
export function describe(level, segments, mode) {
  if (mode !== 'rel') return segments.map((s) => `${ABS[s.dir]} に ${STEPS[s.n]}`).join('、');
  let facing = level.facing;
  return segments
    .map((s) => {
      const d = (ORDER.indexOf(s.dir) - ORDER.indexOf(facing) + 4) % 4;
      facing = s.dir;
      if (d === 0) return `まっすぐ ${STEPS[s.n]}`;
      if (d === 2) return `うしろ に ${STEPS[s.n]}`;
      return `${d === 1 ? 'みぎ' : 'ひだり'} に まがって ${STEPS[s.n]}`;
    })
    .join('、');
}

/** Lyssna-läget: varje enskilt steg man ska ta, i ordning (t.ex. ['E','E','E','N','N']). */
export const stepList = (segments) => segments.flatMap((s) => Array(s.n).fill(s.dir));

/** Vilka riktningsord en beskrivning använde (för inlärningsstatistiken). */
export function wordsUsed(tokens) {
  return [...new Set(tokens.filter((t) => t.word).map((t) => t.word))];
}

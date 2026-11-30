// Textäventyr: ren logik (ingen DOM). Ett kapitel är en graf av noder:
//
//   scene: { type: 'scene', scene?, lines: [...], choices?: [{ label, to, effects?, if? }], next?, effects? }
//   ask:   { type: 'ask', scene?, lines, ask: {...}, success: { to, effects?, note? }, fail: { to, effects?, note? } }
//   branch:{ type: 'branch', branches: [{ if, to }], next }           (osynlig: väljer väg utifrån läget)
//   end:   { type: 'end', scene?, ending: 'id', title, lines }
//
// En rad är en sträng (berättelse) eller { who, jp, sv } (repliker; jp läses upp).
// Läget (run) sparas i progress och synkas: { chapter, node, mon, trust, items, flags, correct, asked, updatedAt }.
// Villkor (if): { flag, notFlag, item, notItem, trustGte, trustLte, monGte } – alla angivna måste stämma.
// Effekter: { mon: ±n, trust: ±n, item: 'namn', drop: 'namn', flag: 'namn' }.

export function newRun(chapter, now = Date.now()) {
  return { chapter: chapter.id, node: chapter.start, mon: chapter.startMon ?? 0, trust: 0, items: [], flags: {}, correct: 0, asked: 0, updatedAt: now };
}

export function test(run, cond) {
  if (!cond) return true;
  if (cond.flag && !run.flags[cond.flag]) return false;
  if (cond.notFlag && run.flags[cond.notFlag]) return false;
  if (cond.item && !run.items.includes(cond.item)) return false;
  if (cond.notItem && run.items.includes(cond.notItem)) return false;
  if (cond.trustGte != null && run.trust < cond.trustGte) return false;
  if (cond.trustLte != null && run.trust > cond.trustLte) return false;
  if (cond.monGte != null && run.mon < cond.monGte) return false;
  return true;
}

export function applyEffects(run, fx) {
  if (!fx) return;
  if (fx.mon) run.mon = Math.max(0, run.mon + fx.mon);
  if (fx.monSet != null) run.mon = fx.monSet;
  if (fx.trust) run.trust += fx.trust;
  if (fx.item && !run.items.includes(fx.item)) run.items.push(fx.item);
  if (fx.drop) run.items = run.items.filter((i) => i !== fx.drop);
  if (fx.flag) run.flags[fx.flag] = true;
}

/** Gå till en nod: kör dess effekter och följ osynliga förgreningar. */
export function enter(run, chapter, id, now = Date.now()) {
  let node = chapter.nodes[id];
  for (let hops = 0; node?.type === 'branch' && hops < 20; hops++) {
    id = (node.branches.find((b) => test(run, b.if)) ?? { to: node.next }).to;
    node = chapter.nodes[id];
  }
  if (!node) throw new Error(`Okänd nod: ${id}`);
  run.node = id;
  applyEffects(run, node.effects);
  run.updatedAt = now;
  return node;
}

export const currentNode = (run, chapter) => chapter.nodes[run.node];

/** Val som syns just nu (villkor uppfyllda). */
export const visibleChoices = (run, node) => (node.choices ?? []).filter((c) => test(run, c.if));

export function choose(run, chapter, choice, now) {
  applyEffects(run, choice.effects);
  return enter(run, chapter, choice.to, now);
}

/** Fortsätt från en scen utan val. */
export function proceed(run, chapter, now) {
  const node = currentNode(run, chapter);
  return enter(run, chapter, node.next, now);
}

/** Svar på en fråga. Returnerar { node, outcome } där outcome är success/fail-objektet (med note). */
export function answer(run, chapter, correct, now) {
  const node = currentNode(run, chapter);
  const outcome = correct ? node.success : node.fail;
  run.asked++;
  if (correct) run.correct++;
  applyEffects(run, outcome.effects);
  return { node: enter(run, chapter, outcome.to, now), outcome };
}

/** Alla nod-id:n man kan nå från en nod (för tester och kontroll av kapitlen). */
export function targets(node) {
  switch (node.type) {
    case 'scene':
      return [...(node.choices ?? []).map((c) => c.to), ...(node.next ? [node.next] : [])];
    case 'ask':
      return [node.success.to, node.fail.to];
    case 'branch':
      return [...node.branches.map((b) => b.to), node.next];
    default:
      return [];
  }
}

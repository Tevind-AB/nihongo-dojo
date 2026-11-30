// Slår ihop två progress-tillstånd (t.ex. mobil och dator) utan att något går förlorat.
//
// Principen är "konfliktfri": resultatet beror inte på ordningen och blir detsamma om man slår
// ihop flera gånger. Räknare tar maxvärdet, mängder slås ihop, och för varje övat item vinner
// det senaste svaret. Har man spelat parallellt på två enheter kan lite XP räknas en gång
// i stället för två – men inget man lärt sig försvinner.

const max = (a, b) => Math.max(a ?? 0, b ?? 0);

function mergeMastery(a = {}, b = {}) {
  const out = { ...a };
  for (const [key, eb] of Object.entries(b)) {
    const ea = out[key];
    if (!ea) out[key] = eb;
    else {
      const newer = (eb.last ?? 0) > (ea.last ?? 0) ? eb : ea;
      out[key] = { ...newer, seen: max(ea.seen, eb.seen), correct: max(ea.correct, eb.correct) };
    }
  }
  return out;
}

function mergeChallenge(a = {}, b = {}) {
  const best = { ...(a.best ?? {}) };
  for (const [mode, score] of Object.entries(b.best ?? {})) best[mode] = max(best[mode], score);
  return {
    plays: max(a.plays, b.plays),
    correct: max(a.correct, b.correct),
    answered: max(a.answered, b.answered),
    best,
    mastery: mergeMastery(a.mastery, b.mastery),
  };
}

function mergeStreak(a = {}, b = {}) {
  const la = a.lastDay ?? '';
  const lb = b.lastDay ?? '';
  const latest = la === lb ? (a.current >= b.current ? a : b) : la > lb ? a : b;
  return { current: latest.current ?? 0, lastDay: latest.lastDay ?? null, best: max(a.best, b.best) };
}

function mergeHistory(a = [], b = []) {
  const seen = new Map();
  for (const h of [...a, ...b]) seen.set(`${h.at}|${h.challengeId}|${h.mode}|${h.score}`, h);
  return [...seen.values()].sort((x, y) => y.at - x.at).slice(0, 50);
}

/** Kursplanen: per punkt vinner den senast ändrade (även borttagningar, som ligger kvar som gravstenar). */
function mergePlan(a, b) {
  if (!Array.isArray(a)) return Array.isArray(b) ? b : a;
  if (!Array.isArray(b)) return a;
  const byId = new Map(a.map((p) => [p.id, p]));
  for (const p of b) {
    const q = byId.get(p.id);
    if (!q || (p.updatedAt ?? 0) > (q.updatedAt ?? 0) || ((p.updatedAt ?? 0) === (q.updatedAt ?? 0) && JSON.stringify(p) > JSON.stringify(q))) byId.set(p.id, p);
  }
  return [...byId.values()].sort((x, y) => (x.order ?? 0) - (y.order ?? 0) || String(x.id).localeCompare(String(y.id)));
}

function mergeBest(a = {}, b = {}) {
  const out = { ...a };
  for (const [k, v] of Object.entries(b)) out[k] = max(out[k], v);
  return out;
}

/** Äventyret: senast spelade läget vinner, men alla slut man hittat på någon enhet räknas. */
function mergeAdventure(a, b) {
  if (!a || !b) return a ?? b;
  const newer = (b.updatedAt ?? 0) > (a.updatedAt ?? 0) ? b : a;
  const endings = {};
  for (const id of new Set([...Object.keys(a.endings ?? {}), ...Object.keys(b.endings ?? {})])) {
    endings[id] = [...new Set([...(a.endings?.[id] ?? []), ...(b.endings?.[id] ?? [])])].sort();
  }
  return { ...newer, endings };
}

/** Slå ihop två tillstånd. Inställningar (prefs) tas från det som ändrades senast. */
export function mergeStates(a, b) {
  if (!a) return b;
  if (!b) return a;
  const challenges = {};
  for (const id of new Set([...Object.keys(a.challenges ?? {}), ...Object.keys(b.challenges ?? {})])) {
    challenges[id] = mergeChallenge(a.challenges?.[id], b.challenges?.[id]);
  }
  const achievements = { ...(a.achievements ?? {}) };
  for (const [id, at] of Object.entries(b.achievements ?? {})) achievements[id] = achievements[id] ? Math.min(achievements[id], at) : at;
  const newer = (b.updatedAt ?? 0) > (a.updatedAt ?? 0) ? b : a;
  return {
    ...a,
    ...b,
    version: max(a.version, b.version),
    xp: max(a.xp, b.xp),
    streak: mergeStreak(a.streak, b.streak),
    challenges,
    achievements,
    history: mergeHistory(a.history, b.history),
    plan: mergePlan(a.plan, b.plan),
    adventure: mergeAdventure(a.adventure, b.adventure),
    michi: a.michi || b.michi ? { best: mergeBest(a.michi?.best, b.michi?.best) } : undefined,
    prefs: { ...a.prefs, ...b.prefs, ...newer.prefs, lastOptions: { ...a.prefs?.lastOptions, ...b.prefs?.lastOptions, ...newer.prefs?.lastOptions } },
    updatedAt: max(a.updatedAt, b.updatedAt),
    owner: a.owner ?? b.owner,
  };
}

/** Jämför två tillstånd (för att slippa onödiga uppladdningar). */
export const sameState = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// Persistens i localStorage med versionsnummer så att formatet kan migreras när appen växer.

const KEY = 'nihongo-dojo';
export const VERSION = 1;

export function freshState() {
  return {
    version: VERSION,
    xp: 0,
    streak: { current: 0, best: 0, lastDay: null },
    challenges: {}, // [id]: { plays, best: {[mode]: score}, mastery: {[itemKey]: {...}}, correct, answered }
    achievements: {}, // [id]: timestamp
    history: [], // senaste rundorna
    prefs: { sound: true, backgrounds: true, lastOptions: {} },
  };
}

function migrate(s) {
  const base = freshState();
  if (!s || typeof s !== 'object') return base;
  // v1 → framtida versioner: lägg till steg här, t.ex. if (s.version < 2) {...}
  return {
    ...base,
    ...s,
    streak: { ...base.streak, ...s.streak },
    prefs: { ...base.prefs, ...s.prefs, lastOptions: { ...(s.prefs?.lastOptions ?? {}) } },
    version: VERSION,
  };
}

export function load() {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? migrate(JSON.parse(raw)) : freshState();
  } catch {
    return freshState();
  }
}

export function save(state) {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* privat läge / full lagring: spelet fungerar ändå */
  }
}

export function parseImport(json) {
  return migrate(JSON.parse(json));
}

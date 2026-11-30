// Hjälpare för en utmanings inställningar (options-schemat).

/** Fyll i saknade inställningar med standardvärden och rensa bort ogiltiga värden. */
export function resolveOptions(challenge, partial = {}) {
  const opts = {};
  for (const o of challenge.options) {
    const valid = new Set((o.choices ?? []).map((c) => c.value));
    let v = partial[o.key] ?? structuredClone(o.default);
    if (o.type === 'multi') v = (Array.isArray(v) ? v : o.default).filter((x) => valid.has(x));
    if (o.type === 'single' && !valid.has(v)) v = o.default;
    if (o.type === 'toggle') v = !!v;
    opts[o.key] = v;
  }
  return opts;
}

/** Kort beskrivning av urvalet, t.ex. "Veckodagar 曜日, Datum 日". */
export function describeOptions(challenge, opts) {
  const multi = challenge.options.find((o) => o.type === 'multi');
  if (!multi) return '';
  const chosen = multi.choices.filter((c) => opts[multi.key]?.includes(c.value));
  if (chosen.length === multi.choices.length) return 'Allt';
  return chosen.map((c) => c.label).join(', ');
}

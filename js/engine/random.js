// Små slump-hjälpare. Samlade här så att vi kan byta till seedad RNG senare (t.ex. "dagens utmaning").

export const rand = (n) => Math.floor(Math.random() * n);
export const randInt = (min, max) => min + rand(max - min + 1);
export const pick = (arr) => arr[rand(arr.length)];

export function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = rand(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Väljer ett element där sannolikheten är proportionell mot weights[i]. */
export function weightedPick(items, weights) {
  const total = weights.reduce((s, w) => s + w, 0);
  let r = Math.random() * total;
  for (let i = 0; i < items.length; i++) {
    r -= weights[i];
    if (r <= 0) return items[i];
  }
  return items[items.length - 1];
}

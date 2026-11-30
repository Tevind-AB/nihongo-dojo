// Väljer nästa item: svaga och nya items dyker upp oftare (enkel Leitner-viktning).

import { weightedPick } from './random.js';

const BOX_WEIGHT = [8, 5, 3.5, 2.2, 1.4, 1]; // box 0 (svag) … 5 (sitter)
const UNSEEN_WEIGHT = 4.5;

export function pickItem(items, mastery, recentKeys = []) {
  let pool = items.filter((i) => !recentKeys.includes(i.key));
  if (!pool.length) pool = items;
  const weights = pool.map((i) => {
    const m = mastery[i.key];
    return m ? BOX_WEIGHT[m.box] : UNSEEN_WEIGHT;
  });
  return weightedPick(pool, weights);
}

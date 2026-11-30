// Äventyrets kapitel. Nytt kapitel = ny fil + en rad här.

import chapter1 from './chapter1.js';
import yuki from './yuki.js';
import kaisha from './kaisha.js';

export const CHAPTERS = [kaisha, chapter1, yuki];
export const getChapter = (id) => CHAPTERS.find((c) => c.id === id);

/** Utmärkelser för äventyret. */
export const ADVENTURE_ACHIEVEMENTS = [
  { id: 'adv-first', icon: '📜', title: 'Första sagan', desc: 'Spela klart ett kapitel i äventyret.', test: ({ state }) => Object.values(state.adventure?.endings ?? {}).some((e) => e.length) },
  { id: 'adv-ch1-good', icon: '🦊', title: 'Kitsunens vän', desc: 'Nå det bästa slutet i Kitsunens skuld.', test: ({ state }) => !!state.adventure?.endings?.ch1?.includes('good') },
  { id: 'adv-yuki-warm', icon: '🔥', title: 'En varm vinter', desc: 'Nå det varmaste slutet i Snökvinnans natt.', test: ({ state }) => !!state.adventure?.endings?.yuki?.includes('warm') },
  { id: 'adv-kaisha-izakaya', icon: '🏮', title: 'かんぱい！', desc: 'Bli bjuden på izakaya i Första dagen i Tokyo.', test: ({ state }) => !!state.adventure?.endings?.kaisha?.includes('izakaya') },
  { id: 'adv-ch1-all', icon: '🍃', title: 'Alla vägar', desc: 'Hitta alla tre sluten i Kitsunens skuld.', test: ({ state }) => (state.adventure?.endings?.ch1 ?? []).length >= 3 },
];

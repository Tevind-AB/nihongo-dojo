// Achievements. Varje achievement har ett test({ state, result, info }) som körs efter en runda.
// Utmaningar kan lägga till egna via `achievements: [...]` i sin definition.

const R = (fn) => ({ result }) => fn(result);

export const CORE_ACHIEVEMENTS = [
  { id: 'first-round', icon: '🎌', title: 'Första steget', desc: 'Spela klart din första runda.', test: R((r) => r.answered > 0) },
  { id: 'streak-10', icon: '🔥', title: 'Uppvärmd', desc: '10 rätt i rad.', test: R((r) => r.bestStreak >= 10) },
  { id: 'streak-25', icon: '☄️', title: 'Brinnande', desc: '25 rätt i rad.', test: R((r) => r.bestStreak >= 25) },
  { id: 'streak-50', icon: '🌋', title: 'Vulkan', desc: '50 rätt i rad.', test: R((r) => r.bestStreak >= 50) },
  { id: 'perfect-classic', icon: '💯', title: 'Felfri', desc: 'En klassisk runda utan ett enda fel.', test: R((r) => r.mode === 'classic' && r.wrong === 0 && r.correct >= 20) },
  { id: 'sprint-25', icon: '⚡', title: 'Blixtsnabb', desc: '25 rätt i en sprint.', test: R((r) => r.mode === 'sprint' && r.correct >= 25) },
  { id: 'survival-40', icon: '🛡️', title: 'Överlevare', desc: '40 rätt i överlevnad.', test: R((r) => r.mode === 'survival' && r.correct >= 40) },
  { id: 'score-5000', icon: '💰', title: 'Storpoäng', desc: '5 000 poäng i en runda.', test: R((r) => r.score >= 5000) },
  { id: 'daily-3', icon: '📅', title: 'Vana', desc: 'Träna 3 dagar i rad.', test: ({ state }) => state.streak.current >= 3 },
  { id: 'daily-7', icon: '🗓️', title: 'Disciplin', desc: 'Träna 7 dagar i rad.', test: ({ state }) => state.streak.current >= 7 },
  { id: 'daily-30', icon: '🏯', title: 'Dōjō-anda', desc: 'Träna 30 dagar i rad.', test: ({ state }) => state.streak.current >= 30 },
  { id: 'level-5', icon: '⭐', title: 'Orange bälte', desc: 'Nå nivå 5.', test: ({ info }) => info.levelAfter >= 5 },
  { id: 'level-10', icon: '🌟', title: 'Blått bälte', desc: 'Nå nivå 10.', test: ({ info }) => info.levelAfter >= 10 },
  { id: 'level-16', icon: '🥋', title: 'Svart bälte', desc: 'Nå nivå 16.', test: ({ info }) => info.levelAfter >= 16 },
];

/** Låser upp nya achievements och returnerar de som låstes upp nu. */
export function evaluateAchievements(list, ctx) {
  const got = ctx.state.achievements;
  const unlocked = [];
  for (const a of list) {
    if (got[a.id]) continue;
    try {
      if (a.test(ctx)) {
        got[a.id] = Date.now();
        unlocked.push(a);
      }
    } catch (err) {
      console.warn('Achievement-test kraschade', a.id, err);
    }
  }
  return unlocked;
}

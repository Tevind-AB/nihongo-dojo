import { h, mount, countUp, toast, fmt } from '../dom.js';
import { finishSession } from '../../engine/progress.js';
import { getMode } from '../../engine/session.js';
import { allAchievements } from '../../challenges/index.js';
import { sfx } from '../../engine/sfx.js';

export function resultsScreen(el, app, challenge, options, modeId, result) {
  const out = finishSession(result, allAchievements());
  app.refreshHeader();
  const mode = getMode(modeId);
  const pct = Math.round(result.accuracy * 100);
  const verdict = pct === 100 ? '完璧！ Perfekt!' : pct >= 90 ? 'すごい！ Grymt!' : pct >= 70 ? 'いいね！ Bra!' : pct >= 50 ? 'まあまあ – fortsätt så' : 'がんばって！ Öva mer';

  const scoreEl = h('div', { class: 'big-score' }, '0');
  const xpFill = h('span', { style: { width: `${out.before.pct * 100}%` } });

  const missed = [];
  const seen = new Set();
  for (const x of result.history) {
    if (!x.correct && !seen.has(x.prompt)) {
      seen.add(x.prompt);
      missed.push(x);
    }
  }

  const replay = () => app.play(challenge, options, modeId);
  const onKey = (e) => {
    if (e.key === 'Enter') replay();
  };
  document.addEventListener('keydown', onKey);

  mount(
    el,
    h(
      'section',
      { class: 'results', style: { '--accent': challenge.color } },
      h('div', { class: 'muted' }, `${challenge.title} · ${mode.icon} ${mode.title}`),
      h('div', { class: 'verdict', lang: 'ja' }, verdict),
      scoreEl,
      out.newBest ? h('div', { class: 'badge-best' }, out.prevBest ? `🏆 Nytt rekord! (förra: ${fmt(out.prevBest)})` : '🏆 Första rekordet!') : null,
      h(
        'div',
        { class: 'stat-row' },
        stat(`${result.correct}/${result.answered}`, 'rätt'),
        stat(`${pct}%`, 'träffsäkerhet'),
        stat(`🔥 ${result.bestStreak}`, 'bästa streak'),
        result.bosses != null ? stat(`⚔️ ${result.bosses}`, result.bosses === 1 ? 'boss besegrad' : 'bossar besegrade') : null,
        result.level != null ? stat(`🌧️ ${result.level}`, 'nivå') : null,
        stat(`${(result.avgMs / 1000).toFixed(1)} s`, 'snittid'),
      ),
      result.learn
        ? h(
            'div',
            { class: 'learn-box' },
            h('b', null, `📖 ${result.learn.learned} av ${result.learn.total} sitter nu`),
            h(
              'div',
              { class: 'muted' },
              result.learn.learned >= result.learn.total
                ? 'Allt i urvalet är inlärt! Testa dig själv i Klassisk eller Överlevnad.'
                : `${result.learn.total - result.learn.learned} kvar – fortsätt med Lär dig, eller testa det du kan i Klassisk.`,
            ),
          )
        : null,
      h(
        'div',
        { class: 'xp-box' },
        h('div', { class: 'xp-line' }, h('span', null, `+${out.xp} XP`), h('span', { class: 'muted' }, `Nivå ${out.after.level} · ${out.after.rank.name}`)),
        h('div', { class: 'xpbar big' }, xpFill),
        out.after.level > out.before.level
          ? h('div', { class: 'level-up' }, `⬆️ Nivå ${out.after.level}! `, out.after.rank.name !== out.before.rank.name ? `Du har fått ${out.after.rank.name} (${out.after.rank.kanji})` : '')
          : null,
        out.streakIncreased ? h('div', { class: 'muted' }, `🔥 Dagsstreak: ${out.streak} ${out.streak === 1 ? 'dag' : 'dagar'}`) : null,
      ),
      out.unlocked.length
        ? h(
            'div',
            { class: 'unlocked' },
            h('h3', null, 'Nya utmärkelser'),
            out.unlocked.map((a) => h('div', { class: 'ach unlocked-ach' }, h('span', { class: 'ach-icon', lang: 'ja' }, a.icon), h('div', null, h('b', null, a.title), h('div', { class: 'muted' }, a.desc)))),
          )
        : null,
      missed.length
        ? h(
            'div',
            { class: 'missed' },
            h('h3', null, `Att öva på (${missed.length})`),
            h(
              'ul',
              null,
              missed.map((m) =>
                m.answer.startsWith(m.prompt)
                  ? h('li', { lang: 'ja' }, h('span', { class: 'missed-q' }, m.prompt), m.answer.slice(m.prompt.length))
                  : h('li', null, h('span', { class: 'missed-q', lang: 'ja' }, m.prompt), h('span', { class: 'muted' }, ' → '), h('span', { lang: 'ja' }, m.answer)),
              ),
            ),
          )
        : null,
      h(
        'div',
        { class: 'actions' },
        h('button', { class: 'btn primary', onclick: replay }, 'Spela igen ⏎'),
        h('button', { class: 'btn', onclick: () => app.setup(challenge) }, 'Ändra inställningar'),
        h('a', { class: 'btn', href: '#/' }, 'Hem'),
      ),
    ),
  );

  sfx.finish();
  countUp(scoreEl, result.score);
  requestAnimationFrame(() =>
    setTimeout(() => {
      xpFill.style.width = `${(out.after.level > out.before.level ? 1 : out.after.pct) * 100}%`;
    }, 300),
  );
  out.unlocked.forEach((a, i) =>
    setTimeout(() => {
      sfx.unlock();
      toast(h('div', null, h('b', null, 'Utmärkelse upplåst!'), h('div', null, a.title)), { icon: a.icon });
    }, 900 + i * 700),
  );

  return () => document.removeEventListener('keydown', onKey);
}

const stat = (value, label) => h('div', { class: 'stat' }, h('div', { class: 'stat-value' }, value), h('div', { class: 'stat-label' }, label));

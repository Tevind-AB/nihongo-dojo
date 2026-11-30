import { h, mount, toast, fmt } from '../dom.js';
import { store, levelInfo, challengeData, masteryShare } from '../../engine/progress.js';
import { parseImport } from '../../engine/storage.js';
import { getMode } from '../../engine/session.js';
import { CHALLENGES, getChallenge, allAchievements } from '../../challenges/index.js';

export function statsScreen(el, app) {
  const s = store.state;
  const li = levelInfo(s.xp);
  const achs = allAchievements();
  const unlocked = achs.filter((a) => s.achievements[a.id]).length;

  mount(
    el,
    h('a', { href: '#/', class: 'back' }, '← Hem'),
    h('h1', null, 'Din progress'),
    h(
      'div',
      { class: 'stat-row' },
      stat(`Nivå ${li.level}`, `${li.rank.name} ${li.rank.kanji}`),
      stat(fmt(s.xp), 'XP totalt'),
      stat(`🔥 ${s.streak.current}`, `bästa: ${s.streak.best} ${s.streak.best === 1 ? 'dag' : 'dagar'}`),
      stat(`${unlocked}/${achs.length}`, 'utmärkelser'),
    ),

    h('h2', { class: 'section-title' }, 'Per utmaning'),
    h(
      'div',
      { class: 'panel table-wrap' },
      h(
        'table',
        { class: 'table' },
        h('thead', null, h('tr', null, ['Utmaning', 'Rundor', 'Träff', 'Bemästrat', 'Rekord (klassisk / sprint / överlevnad)'].map((x) => h('th', null, x)))),
        h(
          'tbody',
          null,
          CHALLENGES.map((c) => {
            const cd = challengeData(c.id);
            const ms = masteryShare(c);
            return h(
              'tr',
              null,
              h('td', null, h('a', { href: `#/c/${c.id}` }, `${c.icon} ${c.title}`)),
              h('td', null, String(cd.plays)),
              h('td', null, cd.answered ? `${Math.round((cd.correct / cd.answered) * 100)}%` : '—'),
              h('td', null, ms ? `${ms.done}/${ms.total}` : '—'),
              h('td', null, ['classic', 'sprint', 'survival'].map((m) => (cd.best[m] ? fmt(cd.best[m]) : '—')).join(' / ')),
            );
          }),
        ),
      ),
    ),

    h('h2', { class: 'section-title' }, 'Utmärkelser'),
    h(
      'div',
      { class: 'ach-grid' },
      achs.map((a) => {
        const at = s.achievements[a.id];
        return h(
          'div',
          { class: `ach ${at ? 'unlocked-ach' : 'locked'}`, title: at ? `Upplåst ${new Date(at).toLocaleDateString('sv-SE')}` : 'Låst' },
          h('span', { class: 'ach-icon', lang: 'ja' }, at ? a.icon : '🔒'),
          h('div', null, h('b', null, a.title), h('div', { class: 'muted' }, a.desc)),
        );
      }),
    ),

    h('h2', { class: 'section-title' }, 'Senaste rundorna'),
    s.history.length
      ? h(
          'div',
          { class: 'panel table-wrap' },
          h(
            'table',
            { class: 'table' },
            h(
              'tbody',
              null,
              s.history.slice(0, 15).map((r) => {
                const c = getChallenge(r.challengeId);
                const m = getMode(r.mode);
                return h(
                  'tr',
                  null,
                  h('td', { class: 'muted' }, new Date(r.at).toLocaleString('sv-SE', { dateStyle: 'short', timeStyle: 'short' })),
                  h('td', null, `${c?.icon ?? ''} ${c?.title ?? r.challengeId}`),
                  h('td', null, `${m.icon} ${m.title}`),
                  h('td', null, `${r.correct}/${r.answered}`),
                  h('td', null, fmt(r.score)),
                );
              }),
            ),
          ),
        )
      : h('p', { class: 'muted' }, 'Inga rundor ännu.'),

    h('h2', { class: 'section-title' }, 'Data'),
    h('p', { class: 'muted' }, 'Progress sparas i den här webbläsaren. Exportera för backup eller för att flytta till en annan dator.'),
    h(
      'div',
      { class: 'actions left' },
      h('button', { class: 'btn', onclick: exportData }, '⬇️ Exportera'),
      h('label', { class: 'btn' }, '⬆️ Importera', h('input', { type: 'file', accept: 'application/json', hidden: true, onchange: importData })),
      h('button', { class: 'btn danger', onclick: resetData }, 'Nollställ allt'),
    ),
  );

  function exportData() {
    const blob = new Blob([JSON.stringify(store.state, null, 2)], { type: 'application/json' });
    const a = h('a', { href: URL.createObjectURL(blob), download: `nihongo-dojo-${new Date().toISOString().slice(0, 10)}.json` });
    a.click();
    URL.revokeObjectURL(a.href);
  }

  async function importData(e) {
    const file = e.target.files[0];
    if (!file) return;
    try {
      store.state = { ...parseImport(await file.text()), owner: store.state.owner };
      store.save({ force: true }); // importen ersätter även serverns kopia
      toast('Progress importerad.', { icon: '✅' });
      app.rerender();
    } catch {
      toast('Kunde inte läsa filen.', { icon: '⚠️' });
    }
  }

  function resetData() {
    if (!confirm('Nollställa all progress? Det går inte att ångra (exportera först om du vill spara den).')) return;
    store.reset();
    app.rerender();
  }
}

const stat = (value, label) => h('div', { class: 'stat' }, h('div', { class: 'stat-value' }, value), h('div', { class: 'stat-label' }, label));

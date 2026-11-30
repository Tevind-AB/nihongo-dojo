// Vägvisaren (道案内): led räven till toriiporten med japanska vägbeskrivningar – eller lyssna och gå.

import { h, mount } from '../dom.js';
import { store, recordAnswer, touchDaily } from '../../engine/progress.js';
import { getChallenge } from '../../challenges/index.js';
import { speak, speechAvailable, stopSpeech, prefetch } from '../../engine/speech.js';
import { sfx } from '../../engine/sfx.js';
import { SIZE, key, tokenize, compile, execute, makeLevel, describe, stepList, wordsUsed } from '../../directions/engine.js';

const ROUND = 8; // banor per runda
const MAX_TRIES = 3;
const STAR_XP = 5;

export const MICHI_MODES = [
  { id: 'abs', icon: '🗺️', title: 'Skriv: riktningar', desc: 'みぎ, ひだり, うえ, した – höger, vänster, upp och ner på kartan. T.ex. 「みぎ に さんぽ、うえ に にほ」.' },
  { id: 'rel', icon: '🧭', title: 'Skriv: vägbeskrivning', desc: 'Som när man frågar om vägen: utifrån hur räven är vänd. まっすぐ, 「みぎ に まがって」, うしろ.' },
  { id: 'listen', icon: '🔊', title: 'Lyssna och gå', desc: 'Rösten beskriver vägen på japanska – du styr räven med pilarna. Texten visas bara om du ber om den.' },
];

const CHEAT = [
  ['みぎ', 'migi', 'höger'],
  ['ひだり', 'hidari', 'vänster'],
  ['うえ', 'ue', 'upp'],
  ['した', 'shita', 'ner'],
  ['まっすぐ', 'massugu', 'rakt fram'],
  ['うしろ', 'ushiro', 'bakåt / vänd om'],
  ['〜に まがって', 'ni magatte', 'sväng åt …'],
  ['いっぽ・にほ・さんぽ', 'ippo · niho · sanpo', '1, 2, 3 steg'],
  ['よんほ・ごほ・ろっぽ', 'yonho · goho · roppo', '4, 5, 6 steg'],
];

/** Riktningsord → ordförrådets item (右, 左 …), så att träningen syns i inlärningen. */
function vocabKeys() {
  const vocab = getChallenge('vocab');
  const by = (kana) => vocab.allItems().find((i) => i.kana === kana)?.key;
  return { R: by('みぎ'), L: by('ひだり'), U: by('うえ'), D: by('した'), B: by('うしろ'), F: by('まえ'), E: by('みぎ'), W: by('ひだり'), N: by('うえ'), S: by('した') };
}

function record(words, ok) {
  const keys = vocabKeys();
  for (const w of new Set(words)) if (keys[w]) recordAnswer('vocab', keys[w], ok);
}

export function michiState() {
  store.state.michi ??= { best: {} };
  return store.state.michi;
}

export function michiScreen(el, app) {
  const timers = new Set();
  const later = (fn, ms) => {
    const t = setTimeout(() => (timers.delete(t), fn()), ms);
    timers.add(t);
  };
  let onKey = null;
  const keyHandler = (e) => onKey?.(e);
  document.addEventListener('keydown', keyHandler);

  function setup() {
    onKey = null;
    const best = michiState().best;
    mount(
      el,
      h('a', { href: '#/', class: 'back' }, '← Hem'),
      h('h1', null, '🧭 Vägvisaren ', h('span', { class: 'muted', lang: 'ja' }, '道案内')),
      h('p', { class: 'muted' }, `Led räven 🦊 förbi träden till toriiporten ⛩️. ${ROUND} banor per runda – kortare beskrivning ger fler stjärnor.`),
      h(
        'div',
        { class: 'mode-grid' },
        MICHI_MODES.map((m) =>
          h(
            'button',
            { class: 'mode-card', onclick: () => play(m.id), disabled: m.id === 'listen' && !speechAvailable() ? true : null },
            h('div', { class: 'mode-icon' }, m.icon),
            h('div', { class: 'mode-title' }, m.title),
            h('div', { class: 'mode-desc' }, m.desc),
            h('div', { class: 'mode-best' }, best[m.id] ? `🏆 ${best[m.id]} ★` : '—'),
          ),
        ),
      ),
      h('h2', { class: 'section-title' }, 'Fusklapp'),
      h('div', { class: 'panel michi-cheat' }, CHEAT.map(([jp, ro, sv]) => h('div', { class: 'michi-cheat-row' }, h('b', { lang: 'ja' }, jp), h('span', { class: 'muted' }, ro), h('span', null, sv)))),
      h('p', { class: 'muted small' }, 'Du kan skriva med かな eller romaji, med eller utan mellanslag. 「みぎにさんぽ」, "migi ni sanpo" och "migi 3" betyder samma sak.'),
    );
  }

  function play(mode) {
    let round = 0;
    let stars = 0;
    let level = null;
    let tries = 0;
    let busy = false;
    const board = h('div', { class: 'michi-board', style: { '--n': SIZE } });
    const fox = h('div', { class: 'michi-fox' }, h('span', { class: 'michi-fox-face' }, '🦊'), h('span', { class: 'michi-arrow' }, '▲'));
    const hud = h('div', { class: 'michi-hud' });
    const panel = h('div', { class: 'michi-panel' });
    const feedback = h('div', { class: 'michi-feedback' });

    mount(
      el,
      h(
        'div',
        { class: 'michi' },
        h('div', { class: 'hud' }, h('button', { class: 'icon-btn', title: 'Avsluta', onclick: () => finish(true) }, '✕'), hud, h('div')),
        h('div', { class: 'michi-wrap' }, board),
        panel,
        feedback,
      ),
    );

    function renderHud() {
      mount(hud, h('div', { class: 'hud-mid' }, h('span', { class: 'hud-mode' }, MICHI_MODES.find((m) => m.id === mode).title), h('b', null, `Bana ${round + 1} / ${ROUND} · ★ ${stars}`)));
    }

    function place(f, animate = true) {
      fox.style.transition = animate ? '' : 'none';
      fox.style.transform = `translate(calc(${f.x} * var(--cell)), calc(${f.y} * var(--cell)))`;
      fox.querySelector('.michi-arrow').style.transform = `rotate(${{ N: 0, E: 90, S: 180, W: 270 }[f.facing]}deg)`;
    }

    function drawBoard() {
      const cells = [];
      for (let y = 0; y < SIZE; y++)
        for (let x = 0; x < SIZE; x++) {
          const isGoal = level.goal.x === x && level.goal.y === y;
          cells.push(h('div', { class: `michi-cell ${level.walls.has(key(x, y)) ? 'wall' : ''} ${isGoal ? 'goal' : ''}`, 'data-k': key(x, y) }, level.walls.has(key(x, y)) ? '🌲' : isGoal ? '⛩️' : ''));
        }
      mount(board, cells, fox);
      place({ ...level.start, facing: level.facing }, false);
    }

    function nextLevel() {
      if (round >= ROUND) return finish(false);
      level = makeLevel(round);
      tries = 0;
      busy = false;
      renderHud();
      drawBoard();
      mount(feedback);
      if (mode === 'listen') listenPanel();
      else typePanel();
    }

    // ---- Skriv-lägena ----
    function typePanel() {
      const preview = h('div', { class: 'michi-preview muted' });
      const input = h('input', { class: 'text-answer', type: 'text', placeholder: mode === 'rel' ? 'まっすぐ にほ、みぎ に まがって さんぽ …' : 'みぎ に さんぽ、うえ に にほ …', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', autocorrect: 'off', enterkeyhint: 'go' });
      input.addEventListener('input', () => {
        const { tokens, unknown } = tokenize(input.value);
        const label = { R: 'höger', L: 'vänster', U: 'upp', D: 'ner', F: 'rakt fram', B: 'bakåt' };
        mount(
          preview,
          tokens.map((t) => (t.word ? h('span', { class: 'michi-tok' }, label[t.word]) : t.n != null ? h('span', { class: 'michi-tok num' }, `${t.n} steg`) : null)),
          unknown.map((u) => h('span', { class: 'michi-tok bad' }, `? ${u}`)),
        );
      });
      const form = h(
        'form',
        {
          class: 'text-form',
          onsubmit: (e) => {
            e.preventDefault();
            if (!busy && input.value.trim()) run(input);
          },
        },
        input,
        h('button', { class: 'btn primary', type: 'submit' }, 'Gå! ⏎'),
      );
      mount(
        panel,
        h('div', { class: 'michi-hint muted' }, mode === 'rel' ? `Räven tittar åt pilens håll (${{ N: 'upp', E: 'höger', S: 'ner', W: 'vänster' }[level.facing]}). Ge en vägbeskrivning.` : 'Skriv vägen till ⛩️ på japanska.'),
        form,
        preview,
      );
      onKey = null;
      later(() => input.focus(), 30);
    }

    function run(input) {
      const { tokens, unknown } = tokenize(input.value);
      if (unknown.length) {
        mount(feedback, h('div', { class: 'michi-msg bad' }, `Förstod inte: ${unknown.join(', ')}`));
        sfx.wrong();
        return;
      }
      const { ops, commands } = compile(tokens, mode);
      if (!ops.length) return;
      busy = true;
      const { frames, result } = execute(level, ops);
      frames.forEach((f, i) =>
        later(() => {
          place(f);
          if (f.bump) {
            board.classList.remove('bump');
            void board.offsetWidth;
            board.classList.add('bump');
          }
        }, i * 280),
      );
      later(() => outcome(result, commands, tokens, input), frames.length * 280 + 150);
    }

    function outcome(result, commands, tokens, input) {
      const facit = describe(level, level.solution, mode);
      if (result === 'goal') {
        const got = commands <= level.par ? 3 : commands <= level.par + 1 ? 2 : 1;
        stars += got;
        record(wordsUsed(tokens), true);
        sfx.correct();
        board.querySelector('.goal')?.classList.add('reached');
        renderHud();
        done(h('div', { class: 'michi-msg ok' }, h('b', null, `${'★'.repeat(got)}${'☆'.repeat(3 - got)} Framme!`), got < 3 ? h('div', null, 'Kortast möjligt: ', h('span', { lang: 'ja' }, facit)) : h('div', null, 'Perfekt – så kort som det går.')));
        return;
      }
      tries++;
      sfx.wrong();
      if (tries >= MAX_TRIES) {
        record(level.solution.map((s) => s.dir), false);
        done(h('div', { class: 'michi-msg bad' }, h('b', null, 'Räven hittade inte fram.'), h('div', null, 'Ett sätt: ', h('b', { lang: 'ja' }, facit))), facit);
        return;
      }
      mount(feedback, h('div', { class: 'michi-msg bad' }, result === 'bump' ? `Aj! Räven gick in i något. Försök ${tries + 1} av ${MAX_TRIES}.` : `Räven stannade innan målet. Försök ${tries + 1} av ${MAX_TRIES}.`));
      later(() => {
        place({ ...level.start, facing: level.facing }, false);
        busy = false;
        input.select();
      }, 700);
    }

    function done(msg, say) {
      if (say && speechAvailable()) speak(say);
      const btn = h('button', { class: 'btn primary', onclick: () => (round++, nextLevel()) }, round + 1 >= ROUND ? 'Se resultat ⏎' : 'Nästa bana ⏎');
      mount(feedback, msg, btn);
      mount(panel);
      later(() => (onKey = (e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), btn.click())), 200);
      btn.focus();
    }

    // ---- Lyssna-läget ----
    function listenPanel() {
      const text = describe(level, level.solution, 'abs');
      const steps = stepList(level.solution);
      prefetch(text);
      let pos = { ...level.start };
      let i = 0;
      let errors = 0;
      const textEl = h('div', { class: 'michi-listen-text hidden', lang: 'ja' }, text);
      const move = (dir) => {
        if (busy) return;
        if (dir !== steps[i]) {
          errors++;
          sfx.wrong();
          board.classList.remove('bump');
          void board.offsetWidth;
          board.classList.add('bump');
          record([dir], false);
          if (errors === 3) textEl.classList.remove('hidden');
          return;
        }
        const d = { N: [0, -1], E: [1, 0], S: [0, 1], W: [-1, 0] }[dir];
        pos = { x: pos.x + d[0], y: pos.y + d[1], facing: dir };
        place(pos);
        i++;
        if (i === steps.length) {
          busy = true;
          const got = errors === 0 ? 3 : errors <= 2 ? 2 : 1;
          stars += got;
          record(level.solution.map((s) => s.dir), errors === 0);
          sfx.correct();
          renderHud();
          textEl.classList.remove('hidden');
          later(() => done(h('div', { class: 'michi-msg ok' }, h('b', null, `${'★'.repeat(got)}${'☆'.repeat(3 - got)} Framme!`), h('div', { lang: 'ja' }, text))), 300);
        }
      };
      const arrow = (dir, label) => h('button', { class: `btn michi-pad-${dir}`, onclick: () => move(dir), 'aria-label': label }, { N: '↑', E: '→', S: '↓', W: '←' }[dir]);
      mount(
        panel,
        h('div', { class: 'michi-listen' }, h('button', { class: 'btn primary', onclick: () => speak(text) }, '🔊 Spela igen'), h('button', { class: 'btn', onclick: () => textEl.classList.toggle('hidden') }, 'Visa text')),
        textEl,
        h('div', { class: 'michi-pad' }, arrow('N', 'upp'), arrow('W', 'vänster'), arrow('S', 'ner'), arrow('E', 'höger')),
        h('div', { class: 'muted small' }, 'Piltangenter eller numpad 8 4 6 2 fungerar också.'),
      );
      later(() => speak(text), 300);
      onKey = (e) => {
        const dir = { ArrowUp: 'N', ArrowRight: 'E', ArrowDown: 'S', ArrowLeft: 'W', 8: 'N', 6: 'E', 2: 'S', 4: 'W' }[/^Numpad\d$/.test(e.code) ? e.code.slice(-1) : e.key];
        if (dir) {
          e.preventDefault();
          move(dir);
        }
      };
    }

    function finish(early) {
      stopSpeech();
      const st = michiState();
      const newBest = !early && stars > (st.best[mode] ?? 0);
      if (!early) {
        if (newBest) st.best[mode] = stars;
        store.state.xp += stars * STAR_XP;
        touchDaily();
      }
      store.save();
      app.refreshHeader();
      if (early && !round) return setup();
      const max = ROUND * 3;
      mount(
        el,
        h(
          'section',
          { class: 'results' },
          h('div', { class: 'muted' }, `🧭 Vägvisaren · ${MICHI_MODES.find((m) => m.id === mode).title}`),
          h('div', { class: 'verdict', lang: 'ja' }, stars >= max * 0.9 ? 'かんぺき！ Perfekt!' : stars >= max * 0.6 ? 'すごい！ Bra jobbat!' : 'がんばって！'),
          h('div', { class: 'big-score' }, `★ ${stars} / ${max}`),
          newBest ? h('div', { class: 'badge-best' }, '🏆 Nytt rekord!') : null,
          early ? h('p', { class: 'muted' }, 'Avbruten runda – räknas inte som rekord.') : h('p', { class: 'muted' }, `+${stars * STAR_XP} XP`),
          h('div', { class: 'actions' }, h('button', { class: 'btn primary', onclick: () => play(mode) }, 'Spela igen'), h('button', { class: 'btn', onclick: setup }, 'Byt läge')),
        ),
      );
      onKey = null;
      if (!early) sfx.finish();
    }

    nextLevel();
  }

  setup();
  return () => {
    document.removeEventListener('keydown', keyHandler);
    timers.forEach(clearTimeout);
    stopSpeech();
  };
}

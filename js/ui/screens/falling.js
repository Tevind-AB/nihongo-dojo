// Spelskärm för Fallande ord. Logiken ligger i engine/falling.js – här ritas orden och läses tangenterna.

import { h, mount, fmt } from '../dom.js';
import { FallingGame, FALLING_LIVES } from '../../engine/falling.js';
import { challengeData, recordAnswer } from '../../engine/progress.js';
import { getMode } from '../../engine/session.js';
import { speak, speechAvailable, stopSpeech } from '../../engine/speech.js';
import { sfx } from '../../engine/sfx.js';

export function fallingScreen(el, app, challenge, options) {
  const mode = getMode('falling');
  const typeOpts = { ...options, mode: challenge.arcadeMode };
  const items = challenge.items(typeOpts);
  const game = new FallingGame({
    items,
    makeQuestion: (item) => challenge.question({ item, items, options: typeOpts, ctx: {} }),
    mastery: () => challengeData(challenge.id).mastery,
  });

  let raf = 0;
  let last = 0;
  let running = false;
  let ended = false;
  const els = new Map(); // ord-id → element
  const timers = new Set();
  const later = (fn, ms) => {
    const t = setTimeout(() => (timers.delete(t), fn()), ms);
    timers.add(t);
  };

  const scoreEl = h('div', { class: 'hud-score' }, '0');
  const comboEl = h('div', { class: 'hud-combo' });
  const statusEl = h('div', { class: 'hud-status' });
  const field = h('div', { class: 'rain-field' });
  const ground = h('div', { class: 'rain-ground' });
  const missLog = h('div', { class: 'rain-miss' });
  const input = h('input', {
    class: 'text-answer',
    type: 'text',
    placeholder: 'Skriv här – träffar direkt…',
    autocomplete: 'off',
    autocapitalize: 'off',
    spellcheck: 'false',
    autocorrect: 'off',
    enterkeyhint: 'done',
    oninput: () => onType(),
    onkeydown: (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        clearTimeout(pending);
        if (!tryHit() && input.value) {
          retrigger(input, 'wrong');
          input.value = '';
        }
      }
    },
  });
  const pauseBtn = h('button', { class: 'icon-btn', title: 'Paus', onclick: () => (running ? pause() : resume()) }, '⏸');
  const overlay = h('div', { class: 'rain-overlay' });

  mount(
    el,
    h(
      'div',
      { class: 'play rain', style: { '--accent': challenge.color } },
      h(
        'div',
        { class: 'hud' },
        h('div', { class: 'hud-left' }, h('button', { class: 'icon-btn', title: 'Avsluta (Esc)', onclick: () => end() }, '✕'), pauseBtn),
        h('div', { class: 'hud-mid' }, h('span', { class: 'hud-mode' }, `${mode.icon} ${mode.title}`), statusEl),
        h('div', { class: 'hud-right' }, comboEl, scoreEl),
      ),
      h('div', { class: 'rain-box' }, field, ground, overlay),
      missLog,
      h('form', { class: 'text-form', onsubmit: (e) => e.preventDefault() }, input),
      h('div', { class: 'kbd-hint muted' }, 'Ordet försvinner så fort det du skrivit stämmer · Enter rensar · Esc avslutar'),
    ),
  );

  function retrigger(node, cls) {
    node.classList.remove(cls);
    void node.offsetWidth;
    node.classList.add(cls);
  }

  function renderHud() {
    scoreEl.textContent = fmt(game.score);
    comboEl.textContent = game.streak >= 2 ? `🔥${game.streak}${game.multiplier > 1 ? ` ×${game.multiplier}` : ''}` : '';
    comboEl.classList.toggle('hot', game.multiplier > 1);
    statusEl.textContent = `${'❤️'.repeat(Math.max(0, game.lives))}${'🖤'.repeat(FALLING_LIVES - Math.max(0, game.lives))} · nivå ${game.level}`;
  }

  function sizeClass(text) {
    const n = [...text].length;
    return n <= 2 ? 'xl' : n <= 6 ? 'lg' : n <= 14 ? 'md' : 'sm';
  }

  function addWord(w) {
    const p = w.q.prompt;
    const node = h('div', { class: `rain-word size-${sizeClass(p.text)}`, lang: p.lang ?? null, style: { left: `${w.x * 100}%` } }, p.text);
    els.set(w.id, node);
    field.append(node);
  }

  function draw() {
    const height = field.clientHeight;
    for (const w of game.words) {
      const node = els.get(w.id);
      if (!node) continue;
      node.style.transform = `translate(-50%, ${w.y * (height - node.offsetHeight)}px)`;
      node.classList.toggle('danger', w.y > 0.75);
    }
  }

  // En bokstav ("n") kan vara början på något annat ("na"), så då väntar vi lite innan träffen.
  let pending = 0;
  function onType() {
    clearTimeout(pending);
    if (input.value.trim().length <= 1) pending = setTimeout(tryHit, 450);
    else tryHit();
  }

  function tryHit() {
    const hit = game.type(input.value);
    if (!hit) return false;
    input.value = '';
    recordAnswer(challenge.id, hit.word.key, true);
    const node = els.get(hit.word.id);
    els.delete(hit.word.id);
    if (node) {
      node.classList.add('pop');
      node.append(h('span', { class: 'rain-points' }, `+${hit.points}`));
      later(() => node.remove(), 450);
    }
    if (hit.levelUp) {
      sfx.combo();
      flash(`Nivå ${game.level}! 速く!`);
    } else sfx.correct();
    renderHud();
    return true;
  }

  function flash(text) {
    const b = h('div', { class: 'rain-banner' }, text);
    field.append(b);
    later(() => b.remove(), 1300);
  }

  function onMiss(w) {
    recordAnswer(challenge.id, w.key, false);
    const node = els.get(w.id);
    els.delete(w.id);
    node?.remove();
    sfx.wrong();
    retrigger(ground, 'hit');
    mount(missLog, h('span', { class: 'muted' }, 'Missade: '), h('b', { lang: 'ja' }, w.q.answerLabel));
    const say = w.q.say ?? w.q.prompt.speak;
    if (say && speechAvailable()) speak(say);
    renderHud();
  }

  function loop(now) {
    if (!running || ended) return;
    const dt = Math.min(0.1, (now - last) / 1000); // max 0,1 s per steg (t.ex. efter en lagg)
    last = now;
    const ev = game.step(dt);
    ev.spawned.forEach(addWord);
    ev.missed.forEach(onMiss);
    draw();
    if (game.over) return later(end, 1200);
    raf = requestAnimationFrame(loop);
  }

  function resume() {
    if (ended || game.over) return;
    running = true;
    pauseBtn.textContent = '⏸';
    overlay.classList.add('hidden');
    field.classList.remove('paused');
    input.disabled = false;
    input.focus();
    last = performance.now();
    raf = requestAnimationFrame(loop);
  }

  function pause() {
    if (!running) return;
    running = false;
    cancelAnimationFrame(raf);
    pauseBtn.textContent = '▶';
    field.classList.add('paused'); // dölj orden så man inte kan fuska under pausen
    mount(overlay, h('div', { class: 'rain-card' }, h('b', null, '⏸ Paus'), h('button', { class: 'btn primary', onclick: resume }, 'Fortsätt')));
    overlay.classList.remove('hidden');
  }

  function end() {
    if (ended) return;
    ended = true;
    cleanup();
    const result = game.result(challenge.id, options);
    if (!result.answered) return app.setup(challenge);
    app.results(challenge, options, 'falling', result);
  }

  function onKey(e) {
    if (e.key === 'Escape') end();
  }
  const onVisibility = () => document.hidden && pause();

  function cleanup() {
    running = false;
    cancelAnimationFrame(raf);
    clearTimeout(pending);
    timers.forEach(clearTimeout);
    timers.clear();
    document.removeEventListener('keydown', onKey);
    document.removeEventListener('visibilitychange', onVisibility);
    document.removeEventListener('keydown', startKey);
    stopSpeech();
  }

  document.addEventListener('keydown', onKey);
  document.addEventListener('visibilitychange', onVisibility);
  renderHud();
  input.disabled = true;
  // Startknapp: på mobil måste tangentbordet öppnas av en tryckning.
  mount(
    overlay,
    h(
      'div',
      { class: 'rain-card' },
      h('b', null, `${mode.icon} ${mode.title}`),
      h('div', { class: 'muted' }, `Skriv ${challenge.id === 'vocab' || challenge.id === 'relative' ? 'japanska (romaji eller かな)' : 'uttalet (romaji eller かな)'} för orden som faller. ${FALLING_LIVES} liv.`),
      h('button', { class: 'btn primary', onclick: resume }, 'Starta ⏎'),
    ),
  );
  const startKey = (e) => {
    if (e.key === 'Enter' && !running && !ended && !game.time) {
      e.preventDefault();
      resume();
    }
  };
  document.addEventListener('keydown', startKey);

  return () => {
    ended = true;
    cleanup();
  };
}

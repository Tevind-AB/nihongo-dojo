// Textäventyret. Logiken ligger i adventure/engine.js och frågorna i adventure/asks.js.

import { h, mount, toast } from '../dom.js';
import { store, recordAnswer, touchDaily } from '../../engine/progress.js';
import { evaluateAchievements } from '../../engine/achievements.js';
import { allAchievements } from '../../challenges/index.js';
import { speak, speechAvailable, stopSpeech, prefetch } from '../../engine/speech.js';
import { sfx } from '../../engine/sfx.js';
import { kanaToRomaji } from '../../engine/romaji.js';
import { newRun, currentNode, enter, choose, proceed, answer, visibleChoices } from '../../adventure/engine.js';
import { buildAsk } from '../../adventure/asks.js';
import { CHAPTERS, getChapter } from '../../adventure/index.js';
import { setScene, clearScene } from '../backgrounds.js';

export const ASK_XP = 10;
export const CHAPTER_XP = 100;

/** Äventyrets sparade läge: { runs: { ch1: run }, endings: { ch1: ['good', …] }, updatedAt }. */
export function adventureState() {
  store.state.adventure ??= { runs: {}, endings: {}, updatedAt: 0 };
  return store.state.adventure;
}

function save() {
  adventureState().updatedAt = Date.now();
  store.save();
}

export function adventureScreen(el, app, chapterId) {
  const chapter = chapterId && getChapter(chapterId);
  if (!chapter || (chapter.adult && !adventureState().adultOk)) return chapterList(el, app);

  const adv = adventureState();
  let run = adv.runs[chapter.id];
  if (!run || run.finished) {
    run = adv.runs[chapter.id] = newRun(chapter);
    enter(run, chapter, chapter.start);
    save();
  }

  const statsEl = h('div', { class: 'adv-stats' });
  // Varje kapitel kan ha egen valuta och egen mätare (förtroende, värme …).
  const money = chapter.money ?? 'mon';
  const meter = { icon: '🦊', label: 'Förtroende', max: 7, ...chapter.meter };
  const body = h('div', { class: 'adv-body' });
  const timers = new Set();
  const later = (fn, ms) => {
    const t = setTimeout(() => (timers.delete(t), fn()), ms);
    timers.add(t);
  };
  let onKey = null;

  mount(
    el,
    h(
      'section',
      { class: 'adventure' },
      h(
        'div',
        { class: 'adv-head' },
        h('a', { href: '#/adventure', class: 'back' }, '← Kapitel'),
        h('div', { class: 'adv-title' }, h('b', null, chapter.title), h('span', { lang: 'ja', class: 'muted' }, ` ${chapter.jp}`)),
        statsEl,
      ),
      body,
    ),
  );

  function renderStats() {
    mount(
      statsEl,
      h('span', { title: 'Pengar' }, `💰 ${run.mon.toLocaleString('sv-SE')} ${money}`),
      h('span', { title: meter.label }, `${meter.icon} ${'●'.repeat(Math.max(0, Math.min(run.trust, meter.max)))}${'○'.repeat(Math.max(0, meter.max - Math.max(0, run.trust)))}`),
      run.items.length ? h('span', { title: 'Packning' }, `🎒 ${run.items.join(', ')}`) : null,
    );
  }

  /** En replik: japanska (läses upp), romaji och svensk översättning som man kan visa. */
  function line(l, { hideText = false } = {}) {
    if (typeof l === 'string') return h('p', { class: 'adv-narr' }, l);
    const sv = h('div', { class: 'adv-sv hidden' }, l.sv);
    const jp = h('div', { class: `adv-jp ${hideText ? 'hidden' : ''}`, lang: 'ja' }, l.jp, h('div', { class: 'adv-romaji' }, kanaToRomaji(l.jp.replace(/[、。!?！？]/g, ' '))));
    const el2 = h(
      'div',
      { class: 'adv-line' },
      h('div', { class: 'adv-who' }, l.who),
      h('div', { class: 'adv-bubble' }, jp, hideText ? h('div', { class: 'adv-hidden-note muted' }, '🔊 Lyssna …') : null, sv),
      h(
        'div',
        { class: 'adv-tools' },
        speechAvailable() ? h('button', { class: 'icon-btn', title: 'Lyssna igen', onclick: () => speak(l.jp) }, '🔊') : null,
        hideText ? null : h('button', { class: 'icon-btn', title: 'Visa översättning', onclick: () => sv.classList.toggle('hidden') }, 'sv'),
      ),
    );
    el2.reveal = () => {
      jp.classList.remove('hidden');
      sv.classList.remove('hidden');
      el2.querySelector('.adv-hidden-note')?.remove();
    };
    return el2;
  }

  function speakLines(lines) {
    const jps = lines.filter((l) => typeof l !== 'string').map((l) => l.jp);
    jps.forEach(prefetch);
    if (!jps.length || !speechAvailable()) return;
    // Läs replikerna efter varandra, med en paus emellan.
    let delay = 250;
    for (const jp of jps) {
      later(() => speak(jp), delay);
      delay += 900 + jp.length * 160;
    }
  }

  function render() {
    const node = currentNode(run, chapter);
    if (node.scene) setScene(node.scene);
    renderStats();
    onKey = null;
    if (node.type === 'end') return renderEnd(node);
    if (node.type === 'ask') return renderAsk(node);
    const lines = node.lines.map((l) => line(l));
    const choices = visibleChoices(run, node);
    const actions = choices.length
      ? choices.map((c, i) => h('button', { class: 'choice adv-choice', onclick: () => go(() => choose(run, chapter, c)) }, h('span', { class: 'kbd' }, String(i + 1)), h('span', { class: 'choice-label' }, c.label)))
      : [h('button', { class: 'btn primary', onclick: () => go(() => proceed(run, chapter)) }, 'Fortsätt ⏎')];
    mount(body, h('div', { class: 'adv-card enter' }, lines), h('div', { class: 'adv-actions' }, actions));
    speakLines(node.lines);
    onKey = (e) => {
      if (!choices.length && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        actions[0].click();
      } else if (/^[1-9]$/.test(e.key)) actions[+e.key - 1]?.click();
    };
  }

  function go(step) {
    stopSpeech();
    timers.forEach(clearTimeout);
    timers.clear();
    step();
    save();
    window.scrollTo({ top: 0, behavior: 'smooth' });
    render();
  }

  function renderAsk(node) {
    const a = node.ask;
    const q = buildAsk(a);
    const hideLast = !q.showText;
    const lineEls = node.lines.map((l, i) => line(l, { hideText: hideLast && i === node.lines.length - 1 && typeof l !== 'string' }));
    const lastSpoken = [...node.lines].reverse().find((l) => typeof l !== 'string');
    const level = ['', '🟢 Lätt', '🟡 Lyssna', '🔴 Svårt'][a.level];
    const feedback = h('div');
    let done = false;

    const submit = (value) => {
      if (done) return;
      done = true;
      const ok = !!q.check(value);
      recordAnswer(q.record.challenge, q.record.key, ok);
      if (ok) {
        store.state.xp += ASK_XP;
        sfx.correct();
      } else sfx.wrong();
      touchDaily();
      app.refreshHeader();
      lineEls.forEach((x) => x.reveal?.());
      area.querySelectorAll('button, input').forEach((b) => (b.disabled = true));
      if (q.input.type === 'choice') {
        [...area.querySelectorAll('.choice')].forEach((b, i) => {
          const c = q.input.choices[i];
          if (q.check(c.value)) b.classList.add('correct');
          else if (c.value === value) b.classList.add('wrong');
        });
      }
      const outcome = ok ? node.success : node.fail;
      mount(
        feedback,
        h(
          'div',
          { class: `adv-feedback ${ok ? 'ok' : 'bad'}` },
          h('b', null, ok ? `✓ Rätt! +${ASK_XP} XP` : '✗ Inte riktigt'),
          ok ? null : h('div', { lang: 'ja' }, q.answerLabel),
          outcome.note ? h('p', null, outcome.note) : null,
          h('button', { class: 'btn primary', onclick: () => go(() => answer(run, chapter, ok)) }, 'Fortsätt ⏎'),
        ),
      );
      if (!ok && lastSpoken && speechAvailable()) speak(lastSpoken.jp);
      later(() => (onKey = (e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), go(() => answer(run, chapter, ok)))), 150);
    };

    const area = h('div', { class: 'adv-ask' });
    // Stor bild av det man svarar på: när man skriver, eller när ingen replik bär frågan (t.ex. lyktans tecken).
    const showPrompt = q.prompt?.text && (q.input.type === 'text' || !lastSpoken);
    const promptEl = showPrompt ? h('div', { class: 'adv-type-prompt', lang: q.prompt.lang ?? null }, q.prompt.text) : null;
    if (q.input.type === 'choice') {
      const btns = q.input.choices.map((c, i) => h('button', { class: `choice${[...c.label].length > 12 ? ' long' : ''}`, onclick: () => submit(c.value) }, h('span', { class: 'kbd' }, ['7', '8', '4', '5'][i] ?? ''), h('span', { class: 'choice-label', lang: c.lang ?? null }, c.label), c.sub ? h('span', { class: 'choice-sub', lang: 'ja' }, c.sub) : null));
      mount(area, h('div', { class: `choices n${btns.length}` }, btns));
      onKey = (e) => {
        const key = /^Numpad\d$/.test(e.code) ? e.code.slice(-1) : e.key;
        const i = ['7', '8', '4', '5'].indexOf(key);
        if (i >= 0) btns[i]?.click();
      };
    } else {
      const input = h('input', { class: 'text-answer', type: 'text', placeholder: q.input.placeholder ?? '', inputmode: q.input.inputmode ?? null, autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', autocorrect: 'off', enterkeyhint: 'send' });
      mount(
        area,

        h('form', { class: 'text-form', onsubmit: (e) => (e.preventDefault(), input.value.trim() && submit(input.value)) }, input, h('button', { class: 'btn primary', type: 'submit' }, 'Svara')),
      );
      later(() => input.focus(), 50);
    }

    mount(
      body,
      lineEls.length ? h('div', { class: 'adv-card enter' }, lineEls) : null,
      h('div', { class: 'adv-question' }, h('div', { class: 'adv-q-head' }, h('span', { class: 'adv-level' }, level), h('b', null, q.instruction)), promptEl, area, feedback),
    );
    // Läs upp: berättelsens repliker, och sist frågans replik (eller ordet om frågan saknar replik).
    if (node.lines.length) speakLines(node.lines);
    else if (q.say && speechAvailable() && a.level < 3) later(() => speak(q.say), 250);
  }

  function renderEnd(node) {
    const endings = (adv.endings[chapter.id] ??= []);
    const first = !endings.length;
    const isNew = !endings.includes(node.ending);
    if (isNew) endings.push(node.ending);
    if (!run.finished) {
      run.finished = true;
      if (first) store.state.xp += CHAPTER_XP;
      touchDaily();
      save();
      sfx.finish();
      const unlocked = evaluateAchievements(allAchievements(), { state: store.state, result: { mode: 'adventure', chapter: chapter.id, ending: node.ending }, info: { levelAfter: 0 } });
      store.save();
      unlocked.forEach((u, i) => later(() => (sfx.unlock(), toast(h('div', null, h('b', null, 'Utmärkelse upplåst!'), h('div', null, u.title)), { icon: u.icon })), 900 + i * 700));
      app.refreshHeader();
    }
    const all = Object.values(chapter.nodes).filter((n) => n.type === 'end');
    mount(
      body,
      h(
        'div',
        { class: 'adv-card adv-end enter' },
        h('h2', null, node.title),
        node.lines.map((l) => line(l)),
        h('div', { class: 'adv-summary muted' }, `Rätt på ${run.correct} av ${run.asked} frågor · ${run.mon.toLocaleString('sv-SE')} ${money} kvar${first ? ` · +${CHAPTER_XP} XP för första genomspelningen` : ''}`),
        h('div', { class: 'adv-summary muted' }, `Slut du hittat: ${endings.length} av ${all.length}`),
      ),
      h(
        'div',
        { class: 'adv-actions' },
        h('button', { class: 'btn primary', onclick: () => (delete adv.runs[chapter.id], save(), adventureScreen(el, app, chapter.id)) }, '↻ Spela igen – hitta ett annat slut'),
        h('a', { class: 'btn', href: '#/adventure' }, 'Alla kapitel'),
      ),
    );
    speakLines(node.lines);
  }

  const keyHandler = (e) => {
    if (e.target.tagName === 'INPUT' && !e.target.disabled) return; // man skriver ett svar
    onKey?.(e);
  };
  document.addEventListener('keydown', keyHandler);
  render();

  return () => {
    document.removeEventListener('keydown', keyHandler);
    timers.forEach(clearTimeout);
    stopSpeech();
    clearScene();
  };
}

/** Kapitellistan (#/adventure). */
function chapterList(el, app) {
  const adv = adventureState();
  mount(
    el,
    h('a', { href: '#/', class: 'back' }, '← Hem'),
    h('h1', null, '📜 Äventyr'),
    h('p', { class: 'muted' }, 'Ett textäventyr i gamla Japan. Andarna pratar japanska – det du förstår avgör hur det går. Lätta frågor visar texten, medelsvåra måste du höra, och de svåraste skriver du själv.'),
    h(
      'div',
      { class: 'card-grid' },
      CHAPTERS.map((c) => {
        const run = adv.runs[c.id];
        const endings = adv.endings[c.id] ?? [];
        const status = run && !run.finished ? 'Fortsätt där du slutade →' : endings.length ? `Klar · ${endings.length} av ${Object.values(c.nodes).filter((n) => n.type === 'end').length} slut` : 'Börja →';
        return h(
          'a',
          {
            class: 'challenge-card',
            href: `#/adventure/${c.id}`,
            style: { '--accent': c.color ?? '#b91c1c' },
            // Kapitel för vuxna: fråga en gång innan det öppnas.
            onclick: (e) => {
              if (!c.adult || adv.adultOk) return;
              e.preventDefault();
              if (!confirm(`${c.title} är ett kapitel för vuxna (18+) med sensuellt innehåll. Vill du öppna det?`)) return;
              adv.adultOk = true;
              save();
              const target = `#/adventure/${c.id}`;
              if (location.hash === target) app.rerender();
              else location.hash = target;
            },
          },
          h('div', { class: 'cc-icon', lang: 'ja' }, c.icon ?? '狐'),
          h('div', { class: 'cc-body' }, h('div', { class: 'cc-title' }, c.title, ' ', h('span', { class: 'cc-sub', lang: 'ja' }, c.jp), c.adult ? h('span', { class: 'adv-18' }, '18+') : null), h('p', { class: 'cc-desc' }, c.blurb)),
          h('div', { class: 'cc-foot' }, h('div', { class: 'cc-stats' }, h('span', null, status))),
        );
      }),
      h('div', { class: 'challenge-card ghost' }, h('div', { class: 'cc-icon', lang: 'ja' }, '？'), h('div', { class: 'cc-body' }, h('div', { class: 'cc-title' }, 'Fler äventyr'), h('p', { class: 'cc-desc' }, 'Kommer när kursen går vidare.'))),
    ),
  );
}

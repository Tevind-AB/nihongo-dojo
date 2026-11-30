// Spelskärmen. Generisk: renderar vilken fråga som helst enligt Question-kontraktet.

import { h, mount, fmt } from '../dom.js';
import { Session } from '../../engine/session.js';
import { speak, speechAvailable, stopSpeech, prefetch } from '../../engine/speech.js';
import { sfx } from '../../engine/sfx.js';

// Svarsknapparna ligger två och två, så tangenterna följer numpaden: 7 8 / 4 5 (/ 1 2).
const CHOICE_KEYS = ['7', '8', '4', '5', '1', '2'];

export function playScreen(el, app, challenge, options, modeId) {
  const s = new Session(challenge, options, modeId);
  const mode = s.mode;
  const timers = new Set();
  const later = (fn, ms) => {
    const t = setTimeout(() => {
      timers.delete(t);
      fn();
    }, ms);
    timers.add(t);
  };
  let raf = 0;
  let waitingContinue = false;
  let waitingIntro = false;
  let ended = false;
  let q = null;
  let choiceButtons = [];

  const scoreEl = h('div', { class: 'hud-score' }, '0');
  const comboEl = h('div', { class: 'hud-combo' });
  const statusEl = h('div', { class: 'hud-status' });
  const timerFill = h('div', { class: 'timer-fill' });
  const card = h('div', { class: 'q-card' });
  const area = h('div', { class: 'answer-area' });
  const feedback = h('div', { class: 'feedback' });
  const playEl = h('div', { class: 'play', style: { '--accent': challenge.color } });

  // ---- Boss-strid ----
  const bossFace = h('div', { class: 'boss-face' });
  const bossName = h('div', { class: 'boss-name' });
  const bossHpFill = h('span');
  const bossHpText = h('span', { class: 'boss-hp-text' });
  const bossFx = h('div', { class: 'boss-fx' });
  const qTimerFill = h('div', { class: 'timer-fill' });
  const qTimerEl = h('div', { class: 'timer q-timer hidden' }, qTimerFill);
  const bossEl = s.boss
    ? h('div', { class: 'boss' }, h('div', { class: 'boss-stage' }, bossFace, bossFx), h('div', { class: 'boss-info' }, bossName, h('div', { class: 'boss-hp' }, bossHpFill, bossHpText)))
    : null;
  let qTimer = null; // { limit, start } när bossen är rasande

  function renderBoss() {
    if (!s.boss) return;
    const f = s.boss;
    bossFace.textContent = f.boss.icon;
    mount(bossName, h('b', null, f.boss.title), h('span', { lang: 'ja' }, ` ${f.boss.jp}`), h('span', { class: 'muted' }, ` · boss ${f.stage + 1}`), f.enraged ? h('span', { class: 'rage' }, ' 怒 rasande!') : null);
    bossHpFill.style.width = `${(f.hp / f.maxHp) * 100}%`;
    bossHpText.textContent = `${f.hp} / ${f.maxHp}`;
    bossEl.classList.toggle('enraged', f.enraged);
  }

  function bossPop(text, cls) {
    const el = h('div', { class: `boss-pop ${cls}` }, text);
    bossFx.append(el);
    later(() => el.remove(), 1100);
  }

  function retrigger(el, cls) {
    el.classList.remove(cls);
    void el.offsetWidth; // starta om animationen
    el.classList.add(cls);
  }

  playEl.append(
    ...[
      h(
        'div',
        { class: 'hud' },
        h('button', { class: 'icon-btn', title: mode.id === 'zen' ? 'Avsluta och se resultat (Esc)' : 'Avsluta (Esc)', onclick: () => end() }, '✕'),
        h('div', { class: 'hud-mid' }, h('span', { class: 'hud-mode' }, `${mode.icon} ${mode.title}`), statusEl),
        h('div', { class: 'hud-right' }, comboEl, scoreEl),
      ),
      mode.timeLimit ? h('div', { class: 'timer' }, timerFill) : null,
      bossEl,
      bossEl ? qTimerEl : null,
      card,
      area,
      feedback,
      h('div', { class: 'kbd-hint muted' }, 'Tangentbord: 7 8 / 4 5 väljer (som numpaden) · Enter skickar/fortsätter · Esc avslutar'),
    ].filter(Boolean),
  );
  mount(el, playEl);


  function renderHud() {
    scoreEl.textContent = fmt(s.score);
    const mult = s.multiplier;
    comboEl.textContent = s.streak >= 2 ? `🔥${s.streak}${mult > 1 ? ` ×${mult}` : ''}` : '';
    comboEl.classList.toggle('hot', mult > 1);
    const lp = s.learnProgress();
    if (lp) statusEl.textContent = `📖 ${lp.learned} / ${lp.total} sitter`;
    else if (mode.questions) statusEl.textContent = `${Math.min(s.answered + 1, mode.questions)} / ${mode.questions}`;
    else if (Number.isFinite(s.lives)) statusEl.textContent = '❤️'.repeat(Math.max(0, s.lives)) + '🖤'.repeat(Math.max(0, mode.lives - s.lives));
    else if (mode.timeLimit) statusEl.textContent = `${Math.ceil(s.timeLeft() / 1000)} s`;
    else statusEl.textContent = `${s.correct} rätt · ${s.wrong} fel`;
  }

  function sizeFor(text) {
    const len = [...text].length;
    return len <= 2 ? 'xl' : len <= 5 ? 'lg' : len <= 11 ? 'md' : len <= 18 ? 'sm' : 'xs';
  }

  /** En bild: emoji eller sökväg till en bildfil (t.ex. img/vocab/hon.webp). */
  function picture(src, cls) {
    if (!src) return null;
    return /^(\/|https?:|img\/)|\.(png|jpe?g|webp|svg|gif)$/i.test(src)
      ? h('img', { class: cls, src, alt: '', loading: 'lazy' })
      : h('span', { class: `${cls} emoji`, role: 'img', 'aria-hidden': 'true' }, src);
  }

  function renderQuestion() {
    const p = q.prompt;
    const canSpeak = p.speak && speechAvailable();
    const promptEl = p.audio
      ? h('button', { class: 'prompt size-xl audio', onclick: () => speak(p.speak), title: 'Spela igen' }, p.text)
      : p.text
        ? h('div', { class: `prompt size-${p.size ?? sizeFor(p.text)}`, lang: p.lang ?? null }, p.text)
        : null;

    card.className = 'q-card enter';
    mount(
      card,
      h('div', { class: 'q-instruction' }, q.instruction),
      p.context ? h('div', { class: 'prompt-context', lang: 'ja' }, p.context) : null,
      picture(p.image, 'prompt-image'),
      promptEl,
      p.sub ? h('div', { class: 'prompt-sub', lang: 'ja' }, p.sub) : null,
      canSpeak && !p.audio ? h('button', { class: 'speak-btn', title: 'Lyssna', onclick: () => speak(p.speak) }, '🔊') : null,
    );
    if (p.autoSpeak && canSpeak) later(() => speak(p.speak), 150);
    mount(feedback);
    startQuestionTimer();

    if (q.input.type === 'choice') {
      choiceButtons = q.input.choices.map((c, i) =>
        h(
          'button',
          { class: `choice${[...c.label].length > 12 ? ' long' : ''}`, onclick: (e) => submit(c.value, e.currentTarget) },
          h('span', { class: 'kbd' }, CHOICE_KEYS[i] ?? ''),
          h('span', { class: 'choice-label', lang: c.lang ?? null }, c.label),
          c.sub ? h('span', { class: 'choice-sub', lang: 'ja' }, c.sub) : null,
        ),
      );
      mount(area, h('div', { class: `choices n${choiceButtons.length}` }, choiceButtons));
    } else {
      choiceButtons = [];
      const input = h('input', {
        class: 'text-answer',
        type: 'text',
        placeholder: q.input.placeholder ?? '',
        inputmode: q.input.inputmode ?? null,
        autocomplete: 'off',
        autocapitalize: 'off',
        spellcheck: 'false',
        autocorrect: 'off',
        enterkeyhint: 'send',
      });
      const form = h(
        'form',
        {
          class: 'text-form',
          onsubmit: (e) => {
            e.preventDefault();
            if (input.value.trim()) submit(input.value);
          },
        },
        input,
        h('button', { class: 'btn primary', type: 'submit' }, 'Svara'),
      );
      mount(area, form);
      input.focus();
    }
  }

  /** Rasande boss: bara några sekunder per fråga. */
  function startQuestionTimer() {
    const limit = s.boss?.timeLimit(q.input.type);
    qTimer = limit ? { limit, start: performance.now() } : null;
    qTimerEl.classList.toggle('hidden', !qTimer);
    if (qTimer) {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(bossTick);
    }
  }

  function bossTick() {
    if (ended || !qTimer || q.answered) return;
    const left = Math.max(0, qTimer.limit - (performance.now() - qTimer.start));
    qTimerFill.style.width = `${(left / qTimer.limit) * 100}%`;
    qTimerFill.classList.toggle('low', left < 2500);
    if (left <= 0) return submit('', { timedOut: true });
    raf = requestAnimationFrame(bossTick);
  }

  function nextQuestion() {
    if (s.isOver()) return end();
    waitingContinue = false;
    q = s.next();
    prefetch(q.say ?? q.prompt.speak);
    renderHud();
    renderBoss();
    if (q.intro) renderIntro();
    else renderQuestion();
  }

  /** Introkort: visa det nya med svar innan man frågas. */
  function renderIntro() {
    const front = q.label ?? q.prompt.text;
    const back = q.answerLabel.startsWith(`${front} = `) ? q.answerLabel.slice(front.length + 3) : q.answerLabel;
    const say = q.say ?? q.prompt.speak;
    const canSpeak = say && speechAvailable();
    card.className = 'q-card intro enter';
    mount(
      card,
      h('div', { class: 'intro-badge' }, mode.learn ? '📖 Lär dig' : '✨ Nytt'),
      q.prompt.context ? h('div', { class: 'prompt-context', lang: 'ja' }, q.prompt.context) : null,
      picture(q.image, 'intro-image'),
      h('div', { class: `prompt size-${sizeFor(front)}`, lang: 'ja' }, front),
      q.prompt.sub && !q.prompt.audio ? h('div', { class: 'prompt-sub', lang: 'ja' }, q.prompt.sub) : null,
      h('div', { class: 'intro-answer', lang: 'ja' }, back),
      q.explain ? h('div', { class: 'reveal-explain', lang: 'ja' }, q.explain) : null,
      canSpeak ? h('button', { class: 'speak-btn', title: 'Lyssna', onclick: () => speak(say) }, '🔊') : null,
    );
    if (canSpeak) later(() => speak(say), 200);
    choiceButtons = [];
    mount(feedback);
    mount(area, h('div', { class: 'intro-actions' }, h('button', { class: 'btn primary', onclick: beginQuestion }, 'Jag är redo ⏎')));
    area.querySelector('button').focus();
    later(() => (waitingIntro = true), 150);
  }

  function beginQuestion() {
    if (ended || !q?.intro) return;
    waitingIntro = false;
    q.intro = false;
    s.startTimer();
    renderQuestion();
  }

  function submit(value, opts) {
    if (!q || q.answered || ended) return;
    const r = s.submit(value, opts);
    qTimer = null;
    renderHud();
    if (r.boss) {
      if (r.correct) {
        retrigger(bossFace, 'hit');
        bossPop(r.boss.crit ? `会心! −${r.boss.damage}` : `−${r.boss.damage}`, r.boss.crit ? 'crit' : 'dmg');
      } else {
        retrigger(playEl, 'hurt');
        bossPop(opts?.timedOut ? `⏱ för långsamt! −${'❤️'.repeat(r.boss.damage)}` : `${s.boss.boss.icon} slår! −${'❤️'.repeat(r.boss.damage)}`, 'strike');
      }
      if (!r.boss.defeated) renderBoss();
    }

    if (q.input.type === 'choice') {
      choiceButtons.forEach((b, i) => {
        const c = q.input.choices[i];
        b.disabled = true;
        if (q.check(c.value)) b.classList.add('correct');
        else if (c.value === value) b.classList.add('wrong');
      });
    } else {
      area.querySelectorAll('input,button').forEach((x) => (x.disabled = true));
      area.querySelector('input')?.classList.add(r.correct ? 'correct' : 'wrong');
    }

    card.classList.remove('enter');
    card.classList.add(r.correct ? 'correct' : 'wrong');

    if (r.correct) {
      if (r.learned) {
        sfx.unlock();
        mount(feedback, h('div', { class: 'learned-pop' }, '✓ Sitter!', h('small', { lang: 'ja' }, ` ${q.label ?? ''}`)));
        renderHud();
        later(nextQuestion, 900);
        return;
      }
      if (r.boss?.defeated) {
        // Bossen faller: fira, visa nästa och fortsätt efter en stund.
        sfx.unlock();
        bossHpFill.style.width = '0%';
        bossHpText.textContent = '0';
        retrigger(bossFace, 'defeated');
        bossFace.textContent = r.boss.defeated.icon;
        mount(
          feedback,
          h('div', { class: 'boss-win' }, h('b', null, `🎉 ${r.boss.defeated.name} besegrad!`), ` +${r.points} · +1 ❤️`, h('div', { class: 'muted' }, `Nästa: ${r.boss.next.icon} ${r.boss.next.taunt}`)),
        );
        later(() => {
          renderBoss();
          retrigger(bossFace, 'appear');
        }, 1100);
        later(nextQuestion, 2200);
        return;
      }
      r.milestone ? sfx.combo() : sfx.correct();
      mount(feedback, h('div', { class: 'points-pop' }, `+${r.points}`, r.multiplier > 1 ? h('small', null, ` ×${r.multiplier}`) : null));
      later(nextQuestion, 550);
      return;
    }

    sfx.wrong();
    mount(
      feedback,
      h(
        'div',
        { class: 'reveal' },
        h('div', { class: 'reveal-label' }, 'Rätt svar'),
        h('div', { class: 'reveal-answer', lang: 'ja' }, picture(q.image, 'reveal-image'), q.answerLabel),
        q.explain ? h('div', { class: 'reveal-explain', lang: 'ja' }, q.explain) : null,
        !mode.autoAdvanceWrong && !s.isOver() ? h('button', { class: 'btn primary', onclick: advance }, 'Fortsätt ⏎') : null,
      ),
    );
    const say = q.say ?? q.prompt.speak;
    if (say && speechAvailable()) speak(say);
    if (s.isOver()) later(end, 1600);
    else if (mode.autoAdvanceWrong) later(nextQuestion, 1500);
    else later(() => (waitingContinue = true), 120); // undviker att samma Enter både svarar och går vidare
  }

  function advance() {
    if (ended) return;
    waitingContinue = false;
    nextQuestion();
  }

  function end() {
    if (ended) return;
    ended = true;
    cleanup();
    const result = s.finish();
    if (!result.answered) return app.setup(challenge);
    app.results(challenge, options, mode.id, result);
  }

  function tick() {
    if (ended) return;
    const left = s.timeLeft();
    timerFill.style.width = `${(left / mode.timeLimit) * 100}%`;
    timerFill.classList.toggle('low', left < 10_000);
    statusEl.textContent = `${Math.ceil(left / 1000)} s`;
    if (left <= 0) return end();
    raf = requestAnimationFrame(tick);
  }

  function onKey(e) {
    if (e.key === 'Escape') return end();
    if (waitingIntro && q?.intro && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      return beginQuestion();
    }
    if (waitingContinue && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      return advance();
    }
    // e.code fångar numpaden även när NumLock är av (då är e.key t.ex. "Home").
    const key = /^Numpad\d$/.test(e.code) ? e.code.slice(-1) : e.key;
    if (q && !q.answered && choiceButtons.length && CHOICE_KEYS.includes(key)) {
      const b = choiceButtons[CHOICE_KEYS.indexOf(key)];
      if (b) b.click();
    }
  }

  function cleanup() {
    document.removeEventListener('keydown', onKey);
    timers.forEach(clearTimeout);
    timers.clear();
    cancelAnimationFrame(raf);
    stopSpeech();
  }

  document.addEventListener('keydown', onKey);
  nextQuestion();
  if (mode.timeLimit) raf = requestAnimationFrame(tick);

  return () => {
    ended = true;
    cleanup();
  };
}

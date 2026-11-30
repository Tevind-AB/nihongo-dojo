// Inställningsskärm för en utmaning. Genereras helt från utmaningens `options`-schema.

import { h, mount, toast, fmt } from '../dom.js';
import { GAME_MODES } from '../../engine/session.js';
import { store, challengeData, MASTERED_BOX } from '../../engine/progress.js';
import { speechAvailable, onSpeechChange } from '../../engine/speech.js';
import { resolveOptions, describeOptions } from '../../engine/options.js';
import { planItems, addItem, updateItem, todayStr } from '../../engine/plan.js';

export function setupScreen(el, app, challenge, planId = null) {
  const opts = resolveOptions(challenge, store.state.prefs.lastOptions[challenge.id] ?? {});
  const planItem = planId ? planItems().find((p) => p.id === planId) : null;
  const optsWrap = h('div', { class: 'options' });

  const isDisabled = (c) => c.requires === 'speech' && !speechAvailable();

  function control(o) {
    if (o.type === 'toggle') {
      return h(
        'label',
        { class: 'option toggle-row' },
        h('input', { type: 'checkbox', checked: !!opts[o.key], onchange: (e) => (opts[o.key] = e.target.checked) }),
        h('span', { class: 'switch' }),
        h('span', null, o.label),
      );
    }
    const chips = o.choices.map((c) => {
      const active = o.type === 'multi' ? opts[o.key].includes(c.value) : opts[o.key] === c.value;
      const disabled = isDisabled(c);
      return h(
        'button',
        {
          class: `chip ${active ? 'active' : ''}`,
          disabled,
          title: disabled ? 'Ingen japansk röst hittades i webbläsaren' : null,
          'aria-pressed': String(active),
          onclick: () => {
            if (o.type === 'multi') {
              const set = new Set(opts[o.key]);
              set.has(c.value) ? set.delete(c.value) : set.add(c.value);
              opts[o.key] = o.choices.map((x) => x.value).filter((v) => set.has(v));
            } else opts[o.key] = c.value;
            renderOptions();
          },
        },
        c.label,
        c.hint ? h('span', { class: 'chip-hint' }, c.hint) : null,
      );
    });
    return h(
      'div',
      { class: 'option' },
      h(
        'div',
        { class: 'option-head' },
        h('span', { class: 'option-label' }, o.label),
        o.presets
          ? h(
              'span',
              { class: 'presets' },
              o.presets.map((p) =>
                h(
                  'button',
                  {
                    class: 'link-btn',
                    onclick: () => {
                      opts[o.key] = [...p.value];
                      renderOptions();
                    },
                  },
                  p.label,
                ),
              ),
            )
          : null,
      ),
      h('div', { class: 'chips' }, chips),
    );
  }

  function renderOptions() {
    mount(optsWrap, challenge.options.map(control));
    renderModes();
  }

  /** Hur mycket av nuvarande urval har spelaren sett / bemästrat? */
  function selectionProgress() {
    if (!challenge.items) return null;
    const items = challenge.items(opts);
    const m = challengeData(challenge.id).mastery;
    return {
      total: items.length,
      seen: items.filter((i) => m[i.key]).length,
      mastered: items.filter((i) => (m[i.key]?.box ?? 0) >= MASTERED_BOX).length,
    };
  }

  const modesWrap = h('div', { class: 'mode-grid' });
  function renderModes() {
    const cd = challengeData(challenge.id);
    const sp = selectionProgress();
    const hasNew = sp && sp.seen < sp.total;
    mount(
      modesWrap,
      GAME_MODES.filter((m) => !m.needs || m.needs(challenge)).map((m) => {
        let foot = m.noRecord ? ' ' : cd.best[m.id] ? `🏆 ${fmt(cd.best[m.id])}` : '—';
        if (m.learn && sp) foot = hasNew ? `${sp.total - sp.seen} nya att lära · ${sp.mastered}/${sp.total} sitter` : `Allt sett · ${sp.mastered}/${sp.total} sitter`;
        return h(
          'button',
          { class: `mode-card ${m.learn && hasNew ? 'featured' : ''}`, onclick: () => start(m.id) },
          h('div', { class: 'mode-icon' }, m.icon),
          h('div', { class: 'mode-title' }, m.title, m.learn && hasNew ? h('span', { class: 'chip-hint' }, '  ← börja här') : null),
          h('div', { class: 'mode-desc' }, m.desc),
          h('div', { class: 'mode-best' }, foot),
        );
      }),
    );
  }

  function start(modeId) {
    const items = challenge.items ? challenge.items(opts) : [true];
    if (!items.length) {
      toast('Välj minst en grupp först.', { icon: '⚠️' });
      return;
    }
    store.state.prefs.lastOptions[challenge.id] = structuredClone(opts);
    store.save();
    app.play(challenge, structuredClone(opts), modeId);
  }

  /** Koppling till kursplanen: spara urvalet i en punkt eller skapa en ny. */
  function planBar() {
    const bar = h('div', { class: 'plan-bar' });
    const linkOpts = () => ({ challenge: challenge.id, options: structuredClone(opts) });
    const showDefault = () => {
      const buttons = [];
      if (planItem) {
        buttons.push(
          h('span', { class: 'muted small' }, `📋 Från kursplanen: `, h('b', null, planItem.title)),
          h('button', {
            class: 'btn small-btn',
            onclick: () => {
              updateItem(planItem.id, { link: linkOpts() });
              toast(`Inställningarna sparade i "${planItem.title}".`, { icon: '📋' });
            },
          }, 'Spara urvalet i punkten'),
        );
      }
      buttons.push(h('button', { class: 'btn small-btn', onclick: showForm }, '📋 Lägg till i kursplanen'));
      mount(bar, buttons);
    };
    const showForm = () => {
      const desc = describeOptions(challenge, opts);
      const title = h('input', { class: 'field grow', value: desc && desc !== 'Allt' ? desc.replace(/\s+[^\s]*[\u3040-\u9fff]+[^,]*/g, '') : challenge.title, maxlength: 80 });
      const due = h('input', { class: 'field', type: 'date', min: todayStr() });
      mount(
        bar,
        h(
          'form',
          {
            class: 'plan-inline',
            onsubmit: (e) => {
              e.preventDefault();
              addItem({ title: title.value.trim() || challenge.title, due: due.value || null, link: linkOpts() });
              toast('Tillagd i kursplanen.', { icon: '📋' });
              showDefault();
            },
          },
          title,
          h('label', { class: 'muted small' }, 'Deadline ', due),
          h('button', { class: 'btn primary small-btn', type: 'submit' }, 'Lägg till'),
          h('button', { class: 'btn small-btn', type: 'button', onclick: showDefault }, 'Avbryt'),
        ),
      );
      title.focus();
    };
    showDefault();
    return bar;
  }

  renderOptions();
  mount(
    el,
    h('a', { href: '#/', class: 'back' }, '← Alla utmaningar'),
    h(
      'section',
      { class: 'setup-head', style: { '--accent': challenge.color } },
      h('div', { class: 'cc-icon big', lang: 'ja' }, challenge.icon),
      h('div', null, h('h1', null, challenge.title, ' ', h('span', { class: 'cc-sub', lang: 'ja' }, challenge.subtitle)), h('p', { class: 'muted' }, challenge.description)),
    ),
    h('div', { class: 'panel' }, optsWrap, planBar()),
    h('h2', { class: 'section-title' }, 'Välj spelläge'),
    modesWrap,
    masteryGrid(challenge),
  );

  return onSpeechChange(renderOptions);
}

export function masteryGrid(challenge) {
  if (!challenge.allItems) return null;
  const m = challengeData(challenge.id).mastery;
  const groups = new Map();
  for (const it of challenge.allItems()) groups.set(it.group, [...(groups.get(it.group) ?? []), it]);
  return h(
    'section',
    { class: 'mastery' },
    h('h2', { class: 'section-title' }, 'Behärskning'),
    h(
      'div',
      { class: 'legend muted' },
      h('span', { class: 'cell lv-none' }),
      ' ny ',
      h('span', { class: 'cell lv-0' }),
      ' svag ',
      h('span', { class: 'cell lv-2' }),
      ' på gång ',
      h('span', { class: 'cell lv-4' }),
      ' sitter',
    ),
    [...groups].map(([g, items], gi) => {
      const done = items.filter((it) => (m[it.key]?.box ?? 0) >= MASTERED_BOX).length;
      const seen = items.filter((it) => m[it.key]).length;
      // Stora utmaningar (t.ex. Ordförråd) visar grupperna ihopfällda, utom den första och de man påbörjat.
      const open = groups.size <= 4 || gi === 0 || (seen > 0 && done < items.length);
      return h(
        'details',
        { class: 'mastery-group', open },
        h('summary', { class: 'mg-label' }, challenge.groupLabels?.[g] ?? g, h('span', { class: 'mg-count' }, `${done}/${items.length} sitter`)),
        h(
          'div',
          { class: 'mg-cells' },
          items.map((it) => {
            const e = m[it.key];
            const lv = e ? Math.min(e.box, MASTERED_BOX) : 'none';
            return h(
              'div',
              { class: `cell lv-${lv}`, title: e ? `${it.sub ?? ''} · ${e.correct}/${e.seen} rätt · låda ${e.box}/5` : `${it.sub ?? ''} · inte sedd än` },
              h('span', { lang: 'ja' }, it.label),
              it.sub ? h('small', null, it.sub) : null,
            );
          }),
        ),
      );
    }),
  );
}

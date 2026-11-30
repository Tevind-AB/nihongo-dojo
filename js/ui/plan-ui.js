// Delade bitar för kursplanen: en rad per punkt, koppling till utmaning och framsteg.

import { h, toast } from './dom.js';
import { store, challengeData, MASTERED_BOX } from '../engine/progress.js';
import { toggleDone, dueInfo, PLAN_XP } from '../engine/plan.js';
import { resolveOptions, describeOptions } from '../engine/options.js';
import { getChallenge, allAchievements } from '../challenges/index.js';
import { sfx } from '../engine/sfx.js';

/** Hur mycket av den kopplade utmaningens urval som spelaren sett / kan. */
export function linkedProgress(item) {
  const challenge = item.link && getChallenge(item.link.challenge);
  if (!challenge) return null;
  const opts = resolveOptions(challenge, item.link.options);
  const items = challenge.items ? challenge.items(opts) : [];
  const m = challengeData(challenge.id).mastery;
  return {
    challenge,
    opts,
    desc: describeOptions(challenge, opts),
    total: items.length,
    seen: items.filter((i) => m[i.key]).length,
    mastered: items.filter((i) => (m[i.key]?.box ?? 0) >= MASTERED_BOX).length,
  };
}

/** Gå till utmaningen med punktens inställningar förvalda. */
export function practice(item) {
  const lp = linkedProgress(item);
  if (!lp) return;
  store.state.prefs.lastOptions[lp.challenge.id] = { ...store.state.prefs.lastOptions[lp.challenge.id], ...lp.opts };
  store.save();
  location.hash = `#/c/${lp.challenge.id}?plan=${encodeURIComponent(item.id)}`;
}

export function check(item, app, onChange) {
  const { xp, unlocked } = toggleDone(item.id, allAchievements());
  if (item.done) {
    sfx.combo();
    toast(xp ? `Avbockat! +${xp} XP` : 'Avbockat!', { icon: '✅' });
  }
  unlocked.forEach((a, i) => setTimeout(() => {
    sfx.unlock();
    toast(h('div', null, h('b', null, 'Utmärkelse upplåst!'), h('div', null, a.title)), { icon: a.icon });
  }, 700 + i * 700));
  app.refreshHeader();
  onChange?.();
}

/**
 * En rad i kursplanen.
 * compact: för startsidan (ingen redigering).
 */
export function planRow(item, app, { compact = false, onChange, actions = null } = {}) {
  const due = item.done ? null : dueInfo(item.due);
  const lp = linkedProgress(item);
  const pct = lp?.total ? lp.mastered / lp.total : 0;
  const ready = lp && lp.total && lp.mastered === lp.total && !item.done;

  return h(
    'div',
    { class: `plan-row ${item.done ? 'done' : ''} ${due ? `due-${due.tone}` : ''}` },
    h(
      'button',
      {
        class: `plan-check ${item.done ? 'on' : ''}`,
        title: item.done ? 'Ångra avbockning' : `Bocka av (+${PLAN_XP} XP första gången)`,
        'aria-pressed': String(!!item.done),
        onclick: () => check(item, app, onChange),
      },
      item.done ? '✓' : '',
    ),
    h(
      'div',
      { class: 'plan-body' },
      h('div', { class: 'plan-title' }, item.title, due?.label ? h('span', { class: `due-badge ${due.tone}` }, due.label) : null),
      item.note && !compact ? h('div', { class: 'plan-note muted' }, item.note) : null,
      lp
        ? h(
            'div',
            { class: 'plan-link' },
            h('span', { class: 'plan-chip', style: { '--accent': lp.challenge.color } }, h('span', { lang: 'ja' }, lp.challenge.icon), ` ${lp.challenge.title}${lp.desc && lp.desc !== 'Allt' ? ` · ${lp.desc}` : ''}`),
            lp.total
              ? h('span', { class: 'plan-progress' }, h('span', { class: 'meter' }, h('span', { style: { width: `${pct * 100}%`, '--accent': lp.challenge.color } })), ` ${lp.mastered}/${lp.total} sitter`)
              : null,
          )
        : null,
      ready ? h('div', { class: 'plan-ready' }, '🎉 Allt sitter – dags att bocka av?') : null,
    ),
    h('div', { class: 'plan-actions' }, lp ? h('button', { class: 'btn small-btn', onclick: () => practice(item) }, item.done ? 'Repetera' : 'Öva →') : null, actions),
  );
}

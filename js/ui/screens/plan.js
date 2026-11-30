// Kursplan: lägg till det kursen tar upp, sätt deadline, koppla till en utmaning, bocka av.

import { h, mount, toast } from '../dom.js';
import { sortedPlan, addItem, updateItem, removeItem, moveItem, todayStr } from '../../engine/plan.js';
import { CHALLENGES } from '../../challenges/index.js';
import { planRow } from '../plan-ui.js';

function challengeSelect(current) {
  return h(
    'select',
    { class: 'field', name: 'challenge' },
    h('option', { value: '' }, '– ingen koppling –'),
    CHALLENGES.map((c) => h('option', { value: c.id, selected: c.id === current ? true : null }, `${c.icon} ${c.title}`)),
  );
}

export function planScreen(el, app) {
  const listWrap = h('div');
  let editing = null;

  function addForm() {
    const title = h('input', { class: 'field grow', name: 'title', placeholder: 'T.ex. Partiklar は och が', required: true, maxlength: 80 });
    const due = h('input', { class: 'field', type: 'date', name: 'due', min: todayStr() });
    const ch = challengeSelect('');
    return h(
      'form',
      {
        class: 'panel plan-form',
        onsubmit: (e) => {
          e.preventDefault();
          if (!title.value.trim()) return;
          addItem({ title: title.value, due: due.value || null, link: ch.value ? { challenge: ch.value, options: {} } : null });
          toast('Tillagd i kursplanen.', { icon: '📋' });
          render();
        },
      },
      h('div', { class: 'plan-form-row' }, title),
      h('div', { class: 'plan-form-row' }, h('label', { class: 'muted small' }, 'Deadline ', due), h('label', { class: 'muted small' }, 'Öva med ', ch), h('button', { class: 'btn primary', type: 'submit' }, '＋ Lägg till')),
      h('p', { class: 'muted small' }, 'Tips: för exakt urval (t.ex. bara vissa lektioner), öppna utmaningen, välj inställningar och tryck "📋 Lägg till i kursplanen".'),
    );
  }

  function editForm(item) {
    const title = h('input', { class: 'field grow', value: item.title, maxlength: 80 });
    const note = h('input', { class: 'field grow', value: item.note ?? '', placeholder: 'Anteckning (valfri)', maxlength: 200 });
    const due = h('input', { class: 'field', type: 'date', value: item.due ?? '' });
    const ch = challengeSelect(item.link?.challenge ?? '');
    return h(
      'form',
      {
        class: 'plan-edit',
        onsubmit: (e) => {
          e.preventDefault();
          const link = ch.value ? (ch.value === item.link?.challenge ? item.link : { challenge: ch.value, options: {} }) : null;
          updateItem(item.id, { title: title.value.trim() || item.title, note: note.value.trim(), due: due.value || null, link });
          editing = null;
          render();
        },
      },
      h('div', { class: 'plan-form-row' }, title),
      h('div', { class: 'plan-form-row' }, note),
      h('div', { class: 'plan-form-row' }, h('label', { class: 'muted small' }, 'Deadline ', due), h('label', { class: 'muted small' }, 'Öva med ', ch)),
      h(
        'div',
        { class: 'plan-form-row' },
        h('button', { class: 'btn primary', type: 'submit' }, 'Spara'),
        h('button', { class: 'btn', type: 'button', onclick: () => ((editing = null), render()) }, 'Avbryt'),
        h(
          'button',
          {
            class: 'btn danger',
            type: 'button',
            onclick: () => {
              if (!confirm(`Ta bort "${item.title}" från kursplanen?`)) return;
              removeItem(item.id);
              editing = null;
              render();
            },
          },
          'Ta bort',
        ),
      ),
    );
  }

  function row(item, i, list) {
    if (editing === item.id) return h('div', { class: 'plan-row editing' }, editForm(item));
    const actions = [
      !item.done && i > 0 ? h('button', { class: 'icon-btn', title: 'Flytta upp', onclick: () => (moveItem(item.id, -1), render()) }, '↑') : null,
      !item.done && i < list.length - 1 ? h('button', { class: 'icon-btn', title: 'Flytta ner', onclick: () => (moveItem(item.id, 1), render()) }, '↓') : null,
      h('button', { class: 'icon-btn', title: 'Redigera', onclick: () => ((editing = item.id), render()) }, '✏️'),
    ];
    return planRow(item, app, { onChange: render, actions });
  }

  function render() {
    const { open, done } = sortedPlan();
    mount(
      listWrap,
      h('h2', { class: 'section-title' }, `På gång (${open.length})`),
      open.length ? h('div', { class: 'plan-list' }, open.map(row)) : h('p', { class: 'muted' }, 'Inget på gång – lägg till nästa sak kursen tar upp.'),
      done.length
        ? h('details', { class: 'plan-done' }, h('summary', { class: 'section-title' }, `Klart ✓ (${done.length})`), h('div', { class: 'plan-list' }, done.map(row)))
        : null,
    );
  }

  render();
  mount(
    el,
    h('a', { href: '#/', class: 'back' }, '← Hem'),
    h('h1', null, '📋 Kursplan'),
    h('p', { class: 'muted' }, 'Det du ska lära dig, i den ordning kursen går. Koppla punkter till en utmaning, sätt deadline och bocka av när det sitter.'),
    addForm(),
    listWrap,
  );
}


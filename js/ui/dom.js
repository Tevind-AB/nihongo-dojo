// Minimal DOM-hjälpare: h('div', { class: 'x', onclick }, ...barn)

export function h(tag, props, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style' && typeof v === 'object') {
      for (const [p, val] of Object.entries(v)) {
        if (p.startsWith('--')) el.style.setProperty(p, val);
        else el.style[p] = val;
      }
    } else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'html') el.innerHTML = v;
    else if (v === true) el.setAttribute(k, '');
    else el.setAttribute(k, v);
  }
  append(el, children);
  return el;
}

export function append(el, children) {
  for (const c of [children].flat(Infinity)) {
    if (c == null || c === false) continue;
    el.append(c instanceof Node ? c : String(c));
  }
  return el;
}

export function mount(root, ...nodes) {
  root.replaceChildren();
  append(root, nodes);
}

export function toast(content, { icon = '', duration = 2800 } = {}) {
  const layer = document.getElementById('toast-layer');
  const t = h('div', { class: 'toast' }, icon ? h('span', { class: 'toast-icon' }, icon) : null, h('div', null, content));
  layer.append(t);
  setTimeout(() => t.classList.add('out'), duration);
  setTimeout(() => t.remove(), duration + 400);
}

/** Räknar upp en siffra i ett element. */
export function countUp(el, to, { from = 0, ms = 900, format = (n) => n.toLocaleString('sv-SE') } = {}) {
  const start = performance.now();
  const step = (now) => {
    const t = Math.min(1, (now - start) / ms);
    const eased = 1 - (1 - t) ** 3;
    el.textContent = format(Math.round(from + (to - from) * eased));
    if (t < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

export const fmt = (n) => Math.round(n).toLocaleString('sv-SE');

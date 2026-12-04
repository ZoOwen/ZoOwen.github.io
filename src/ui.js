import { profile, sections } from './content.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export const ORDER = ['about', 'projects', 'skills', 'contact'];

function renderBody(key) {
  const s = sections[key];
  switch (key) {
    case 'about':
      return s.body.map((p) => `<p>${esc(p)}</p>`).join('');
    case 'projects':
      return `<div class="cards">${s.items
        .map(
          (it) => `<article class="card">
            <h3>${esc(it.title)} ${it.year ? `<small>${esc(it.year)}</small>` : ''}</h3>
            <p>${esc(it.desc)}</p>
            <div class="tags">${it.tags.map((t) => `<span>${esc(t)}</span>`).join('')}</div>
            ${(it.links ?? []).length ? `<div class="card-links">${it.links.map((l) => `<a href="${esc(l.href)}" target="_blank" rel="noopener">${esc(l.label)} ↗</a>`).join('')}</div>` : ''}
          </article>`
        )
        .join('')}</div>`;
    case 'skills':
      return s.groups
        .map((g) => `<div class="skill-group"><h3>${esc(g.name)}</h3><div class="chips">${g.items.map((i) => `<span>${esc(i)}</span>`).join('')}</div></div>`)
        .join('');
    case 'contact':
      return `<p>${esc(s.body)}</p><div class="links">${s.links
        .map((l) => `<a href="${esc(l.href)}" target="_blank" rel="noopener">${esc(l.label)} <span>${esc(l.value)}</span></a>`)
        .join('')}</div>`;
    default:
      return '';
  }
}

export function createUI({ onStart, onPanelChange }) {
  $('brand-name').textContent = profile.name;
  $('brand-role').textContent = profile.role;
  $('intro-name').textContent = profile.name;
  $('intro-role').textContent = profile.role;
  $('intro-tagline').textContent = profile.tagline;
  document.title = `${profile.name} · Sore di Kampung`;

  const panel = $('panel');
  let openKey = null;
  let lastFocus = null;

  const open = (key) => {
    const s = sections[key];
    if (!s) return;
    openKey = key;
    lastFocus = document.activeElement;
    $('panel-place').textContent = s.place;
    $('panel-title').textContent = s.title;
    $('panel-body').innerHTML = renderBody(key);
    panel.hidden = false;
    $('panel-close').focus();
    onPanelChange?.(key);
  };
  const close = () => {
    if (!openKey) return;
    openKey = null;
    panel.hidden = true;
    lastFocus?.focus?.();
    onPanelChange?.(null);
  };
  $('panel-close').addEventListener('click', close);
  panel.addEventListener('click', (e) => e.target === panel && close());
  window.addEventListener('keydown', (e) => e.key === 'Escape' && close());

  // menu
  const menu = $('menu');
  ORDER.forEach((k) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = sections[k].title;
    b.addEventListener('click', () => open(k));
    menu.appendChild(b);
  });

  // prompt
  const prompt = $('prompt');
  let promptKey = null;
  const setPrompt = (key) => {
    if (key === promptKey) return;
    promptKey = key;
    prompt.hidden = !key;
    if (key) $('prompt-text').textContent = `Buka ${sections[key].title}`;
  };
  $('prompt-btn').addEventListener('click', () => promptKey && open(promptKey));

  // intro
  const start = $('start');
  const ready = () => {
    start.disabled = false;
    start.textContent = 'Jalan-jalan →';
    start.focus();
  };
  start.addEventListener('click', () => {
    $('intro').classList.add('hide');
    setTimeout(() => ($('intro').hidden = true), 700);
    onStart?.();
    setTimeout(() => $('controls-hint').classList.add('faded'), 9000);
  });

  return {
    open,
    close,
    ready,
    setPrompt,
    get isOpen() {
      return !!openKey;
    },
    get promptKey() {
      return promptKey;
    },
  };
}

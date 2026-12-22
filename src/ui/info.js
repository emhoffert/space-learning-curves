// Small ⓘ explanations: a button that opens a short note beside it. Opens on mouse hover, click,
// tap and keyboard; one note is open at a time. Moving the mouse away, a click elsewhere, Escape or
// a second tap/click on the icon closes it.
import { INFO } from './terms.js';
import { rateTableHTML } from './rate-table.js';

// Notes that also carry a table (built from the model's constants).
const TABLES = { rate: rateTableHTML };

let count = 0;

// Returns an inline wrapper holding the button and its (hidden) note.
export function infoButton(key, label) {
  const id = `info-${key}-${++count}`;
  const wrap = document.createElement('span');
  wrap.className = 'info';
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'info-btn';
  button.setAttribute('aria-label', `About ${label}`);
  button.setAttribute('aria-expanded', 'false');
  button.setAttribute('aria-controls', id);
  button.textContent = 'i';
  const note = document.createElement('div');
  note.className = 'info-pop';
  note.id = id;
  note.setAttribute('role', 'note');
  note.hidden = true;
  const text = document.createElement('p');
  text.textContent = INFO[key];
  note.append(text);
  if (TABLES[key]) { note.classList.add('has-table'); note.insertAdjacentHTML('beforeend', TABLES[key]()); }
  wrap.append(button, note);
  return wrap;
}

function closeAll(except = null) {
  for (const b of document.querySelectorAll('.info-btn[aria-expanded="true"]')) {
    if (b === except) continue;
    b.setAttribute('aria-expanded', 'false');
    document.getElementById(b.getAttribute('aria-controls')).hidden = true;
  }
}

// Keeps an open note inside the viewport (16px gutter).
function place(note) {
  note.style.left = '0px';
  const r = note.getBoundingClientRect();
  const over = r.right - (document.documentElement.clientWidth - 16);
  if (over > 0) note.style.left = `${-over}px`;
}

function setOpen(b, open, how = 'click') {
  if (open) closeAll(b);
  b.setAttribute('aria-expanded', String(open));
  b.dataset.openedBy = open ? how : '';
  const note = document.getElementById(b.getAttribute('aria-controls'));
  note.hidden = !open;
  if (open) place(note);
}

export function attachInfo() {
  document.addEventListener('click', (e) => {
    const b = e.target.closest?.('.info-btn');
    if (!b) { if (!e.target.closest?.('.info-pop')) closeAll(); return; }
    e.stopPropagation();
    const isOpen = b.getAttribute('aria-expanded') === 'true';
    // A click on a note opened by hover keeps it open; otherwise a click toggles.
    if (isOpen && b.dataset.openedBy === 'hover') { b.dataset.openedBy = 'click'; return; }
    setOpen(b, !isOpen);
  });
  // Mouse hover opens a note and moving away closes it (the note is inside the wrapper, so the
  // pointer can move onto it). Touch and pen use tap instead.
  document.addEventListener('pointerover', (e) => {
    if (e.pointerType !== 'mouse') return;
    const wrap = e.target.closest?.('.info');
    const b = wrap?.querySelector('.info-btn');
    if (b && b.getAttribute('aria-expanded') !== 'true') setOpen(b, true, 'hover');
  });
  document.addEventListener('pointerout', (e) => {
    if (e.pointerType !== 'mouse') return;
    const wrap = e.target.closest?.('.info');
    if (!wrap || wrap.contains(e.relatedTarget)) return;
    const b = wrap.querySelector('.info-btn');
    if (b.getAttribute('aria-expanded') === 'true') setOpen(b, false);
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeAll(); });
  // Keyboard: Tab moving focus away from the icon closes its note.
  document.addEventListener('focusout', (e) => {
    const b = e.target.closest?.('.info-btn');
    if (b && b.getAttribute('aria-expanded') === 'true' && !b.parentNode.contains(e.relatedTarget) && e.relatedTarget) setOpen(b, false);
  });
}

// Small ⓘ explanations: a button that opens a short note beside it. Works by tap, click and
// keyboard; one note is open at a time; a click elsewhere or Escape closes it.
import { INFO, INFO_LINES } from './terms.js';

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
  const lines = INFO_LINES[key] ?? [];
  button.title = [INFO[key], ...lines].join('\n');
  button.textContent = 'i';
  const note = document.createElement('span');
  note.className = 'info-pop';
  note.id = id;
  note.setAttribute('role', 'note');
  note.hidden = true;
  note.textContent = INFO[key];
  for (const line of lines) {
    const l = document.createElement('span');
    l.className = 'info-line';
    l.textContent = line;
    note.append(l);
  }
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

export function attachInfo() {
  document.addEventListener('click', (e) => {
    const b = e.target.closest?.('.info-btn');
    if (!b) { if (!e.target.closest?.('.info-pop')) closeAll(); return; }
    e.stopPropagation();
    const open = b.getAttribute('aria-expanded') !== 'true';
    closeAll(b);
    b.setAttribute('aria-expanded', String(open));
    const note = document.getElementById(b.getAttribute('aria-controls'));
    note.hidden = !open;
    if (open) place(note);
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeAll(); });
}

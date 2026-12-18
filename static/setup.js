// The setup desk: pick a part (click it, its name, or h / l to flip
// through) to ring it in biro and show its specs. The pick goes in the URL
// hash, so /setup/#mouse opens on the mouse.
const parts = [...document.querySelectorAll('.scene .part')];
const picks = [...document.querySelectorAll('.pick')];
const specs = [...document.querySelectorAll('.part-spec')];
const ids = picks.map((b) => b.dataset.part);

let current = null;

function show(id, { push = true } = {}) {
  if (!ids.includes(id) || id === current) return;
  current = id;
  for (const p of parts) {
    const on = p.dataset.part === id;
    p.classList.toggle('on', on);
    p.setAttribute('aria-pressed', on);
  }
  for (const b of picks) {
    const on = b.dataset.part === id;
    b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', on);
  }
  for (const s of specs) s.classList.toggle('on', s.dataset.part === id);
  if (push) history.replaceState(null, '', `#${id}`);
}

// On narrow screens the specs sit under the drawing: bring them into view
// when a part in the drawing is tapped.
function reveal() {
  const box = document.querySelector('.specs').getBoundingClientRect();
  if (box.top > innerHeight - 120) {
    document.querySelector('.specs').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
}

for (const el of parts) el.addEventListener('click', () => { show(el.dataset.part); reveal(); });
for (const el of picks) el.addEventListener('click', () => show(el.dataset.part));

for (const p of parts) {
  p.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    show(p.dataset.part);
  });
}

document.addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.target.closest('input, textarea, select, [contenteditable]')) return;
  const step = { h: -1, l: 1, ArrowLeft: -1, ArrowRight: 1 }[e.key];
  if (!step) return;
  if (e.key.startsWith('Arrow') && !e.target.closest('.scene, .picks')) return;
  const i = ids.indexOf(current);
  const next = ids[(i + step + ids.length) % ids.length];
  show(next);
  // keep focus with the picked part if it was on one
  if (e.target.closest('.scene')) parts.find((p) => p.dataset.part === next)?.focus();
  if (e.target.closest('.picks')) picks.find((b) => b.dataset.part === next)?.focus();
  e.preventDefault();
});

window.addEventListener('hashchange', () => show(location.hash.slice(1), { push: false }));

// Ring the first part once the pen has drawn the desk in.
const start = ids.includes(location.hash.slice(1)) ? location.hash.slice(1) : ids[0];
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
current = null;
for (const s of specs) s.classList.toggle('on', s.dataset.part === start);
setTimeout(() => show(start, { push: false }), reduce ? 0 : 1300);

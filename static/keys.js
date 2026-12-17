// j / k move between the main links, enter opens (native link behaviour).
const links = () => [...document.querySelectorAll('.links a')];

document.addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.target.closest('input, textarea, select, [contenteditable]')) return;
  if (e.key !== 'j' && e.key !== 'k') return;

  const all = links();
  if (!all.length) return;
  const i = all.indexOf(document.activeElement);
  const next = e.key === 'j'
    ? all[i < 0 ? 0 : Math.min(i + 1, all.length - 1)]
    : all[i < 0 ? all.length - 1 : Math.max(i - 1, 0)];
  next.focus();
  e.preventDefault();
});

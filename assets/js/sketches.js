'use strict';

// The SketchBook page: a sketch that belongs to no scene opens large in a dialog (the same dialog parts as Contact).
document.addEventListener('DOMContentLoaded', () => {
  const backdrop = document.getElementById('skBackdrop');
  if (!backdrop) return;
  const large = document.getElementById('skLarge');
  let opener = null;
  const close = () => { backdrop.hidden = true; large.removeAttribute('src'); if (opener && opener.focus) opener.focus(); };
  document.addEventListener('click', e => {
    const b = e.target.closest('.sk-open');
    if (!b) return;
    opener = b; large.src = b.dataset.src; backdrop.hidden = false;
    document.getElementById('skClose').focus();
  });
  document.getElementById('skClose').addEventListener('click', close);
  backdrop.addEventListener('click', e => { if (e.target === backdrop) close(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !backdrop.hidden) close(); });
});

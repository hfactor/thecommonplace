'use strict';

// The SketchBook page: a sketch that belongs to no scene opens large in a dialog. Opening and closing are dialog.js.
document.addEventListener('DOMContentLoaded', () => {
  const backdrop = document.getElementById('skBackdrop');
  if (!backdrop) return;
  const large = document.getElementById('skLarge');
  document.addEventListener('click', e => {
    const b = e.target.closest('.sk-open');
    if (!b) return;
    large.src = b.dataset.src;
    Dialog.open('skBackdrop', b);
  });
  backdrop.addEventListener('dialog:close', () => large.removeAttribute('src'));
});

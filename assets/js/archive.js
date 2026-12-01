'use strict';

// The year and month picker on month and year pages (partials/archive-picker.html), opened by the big name in the corner.
document.addEventListener('DOMContentLoaded', () => {
  const backdrop = document.getElementById('archiveBackdrop');
  const opener = document.getElementById('archivePick');
  if (!backdrop || !opener) return;

  const tabs  = [...backdrop.querySelectorAll('.ar-tab')];
  const years = [...backdrop.querySelectorAll('.ar-year')];
  const own = (tabs.find(t => t.getAttribute('aria-pressed') === 'true') || tabs[tabs.length - 1]).dataset.year;   // the year of the page you are on
  const show = year => {
    tabs.forEach(t => t.setAttribute('aria-pressed', t.dataset.year === year));
    years.forEach(y => { y.hidden = y.dataset.year !== year; });
  };

  const open = () => {
    show(own);
    backdrop.hidden = false;
    const tab = tabs.find(t => t.dataset.year === own);
    tab.scrollIntoView({ block: 'nearest', inline: 'nearest' });   // the row of years scrolls once there are many
    (backdrop.querySelector('.ar-month[aria-current="page"]') || tab).focus();
  };
  const close = () => { backdrop.hidden = true; opener.focus(); };

  opener.addEventListener('click', open);
  tabs.forEach(t => t.addEventListener('click', () => show(t.dataset.year)));
  document.getElementById('archiveClose').addEventListener('click', close);
  backdrop.addEventListener('click', e => { if (e.target === backdrop) close(); });
  // Keys belong to the picker while it is open, so the cards behind do not move
  document.addEventListener('keydown', e => {
    if (backdrop.hidden) return;
    if (e.key === 'Escape') close();
    e.stopPropagation();
  }, true);
});

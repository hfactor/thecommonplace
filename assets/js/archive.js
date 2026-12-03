'use strict';

// The picker on year and month pages: the big name in the corner opens the same two wheels as a log's jump, a year and a
// month (the first, All, is the whole year; Earlier is everything before the first year). A plain link under the wheels
// goes to the page they show. The months that have entries come from partials/archive-picker.html.
document.addEventListener('DOMContentLoaded', () => {
  const A = window.__ARCHIVE__;
  const name = document.getElementById('archivePick');
  if (!A || !name) return;
  const have = new Set(A.months);
  const years = [...new Set(A.months.map(k => k.slice(0, 4)))].sort().reverse().map(y => [y, y]);
  if (A.earlier) years.push(['earlier', 'Earlier']);
  const MON = Object.fromEntries(WHEEL_MONTHS);
  const page = sel => sel.year === 'earlier' ? (A.earlier ? { url: A.earlier.url, text: A.earlier.name } : null)
    : sel.month === 'all' ? (A.months.some(k => k.startsWith(sel.year)) ? { url: `/${sel.year}/`, text: `All of ${sel.year}` } : null)
    : have.has(`${sel.year}-${sel.month}`) ? { url: `/${sel.year}/${sel.month}/`, text: `${MON[sel.month]} ${sel.year}` } : null;
  const panel = wheelPanel({
    id: 'archiveWheels',
    years,
    months: [['all', 'All'], ...WHEEL_MONTHS],
    has: sel => !!page(sel),
    onSettle: sel => show(sel),
    foot: '<a class="btn btn-link cv-jump-go" href="#"></a>',
  });
  const go = panel.pop.querySelector('.cv-jump-go');
  function show(sel) {
    const p = page(sel);
    go.hidden = !p;
    if (p) { go.href = p.url; go.textContent = `Open ${p.text} →`; }
  }
  name.addEventListener('click', () => {
    const p = A.period;
    const start = p === 'before' ? { year: 'earlier', month: 'all' } : p.length === 4 ? { year: p, month: 'all' } : { year: p.slice(0, 4), month: p.slice(5) };
    panel.open(name, start, true);
    show(start);
    go.focus();
  });
});

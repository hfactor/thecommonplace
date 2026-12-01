'use strict';

// Icons for scripts: the same set the templates use (data/icons.json, sent as window.ICONS)
function icon(name, cls) {
  return '<svg class="icon' + (cls ? ' ' + cls : '') + '" viewBox="0 0 16 16" aria-hidden="true">' + ((window.ICONS || {})[name] || '') + '</svg>';
}
// ext: the external-link arrow. log and index: the other view's icon on the view button. theme: the half-filled circle, which CSS turns over between chalk and ink.
const ICO = { ext: icon('ext', 'icon-sm'), grid: icon('log'), list: icon('index'), circle: icon('theme') };

const THEMES = ['chalk', 'ink'];

function setTheme(name) {
  document.documentElement.setAttribute('data-theme', name);
  localStorage.setItem('theme', name);
  updateFabIcons();
}

function fabToggleTheme() {
  const current = document.documentElement.getAttribute('data-theme') || 'chalk';
  setTheme(current === 'ink' ? 'chalk' : 'ink');
}

function fabToggleView() {
  const btn = document.getElementById('latestModeBtn');
  if (btn?.classList.contains('disabled')) return;
  if (typeof setViewMode === 'undefined') return;
  const next = viewMode === 'list' ? 'card' : 'list';
  setViewMode(next);
  updateFabIcons();
}


// Once per visit, while the Log is showing, a small "Full index" nudge points at the view button.
let indexHintTimer = null;
function showIndexHint(btn, wanted) {
  const hint = btn.querySelector('.sf-hint');
  if (!hint) return;
  let seen = false;
  try { seen = !!sessionStorage.getItem('indexHint'); } catch (e) {}
  if (!wanted) { hint.hidden = true; return; }
  if (seen || indexHintTimer) return;
  const done = function () {
    hint.hidden = true;
    try { sessionStorage.setItem('indexHint', '1'); } catch (e) {}
  };
  indexHintTimer = setTimeout(function () { hint.hidden = false; indexHintTimer = setTimeout(done, 3000); }, 1500);
  btn.addEventListener('click', function () { clearTimeout(indexHintTimer); done(); }, { once: true });
}

function updateFabIcons() {
  const vm = typeof viewMode !== 'undefined' ? viewMode : 'card';

  document.querySelectorAll('.pt-theme').forEach(function (el) { el.innerHTML = ICO.circle; });

  // Mode button shows the icon for the mode you'd switch TO, not the current one
  const mode = vm === 'list' ? 'list' : 'card';
  const modeBtn = document.getElementById('latestModeBtn');
  if (modeBtn) modeBtn.innerHTML = mode === 'list' ? ICO.grid : ICO.list;
  const dark = document.documentElement.getAttribute('data-theme') === 'ink';
  const themeBtn = document.getElementById('themeAction');
  if (themeBtn) {
    const t = dark ? 'Switch to light theme' : 'Switch to dark theme';
    themeBtn.setAttribute('aria-label', t); themeBtn.setAttribute('title', t);
  }
  // Desktop bar buttons: same icons and labels as the ⌘K overlay actions.
  const barTheme = document.querySelector('.sf-theme-btn');
  if (barTheme) {
    const t = dark ? 'Switch to light theme' : 'Switch to dark theme';
    barTheme.setAttribute('aria-label', t); barTheme.setAttribute('title', t);
  }
  const barView = document.querySelector('.sf-view-btn');
  if (barView) {
    const listOnly = typeof window.__LISTING__ !== 'undefined' && window.__LISTING__.listOnly;
    const cardsOnly = typeof window.__LISTING__ !== 'undefined' && window.__LISTING__.cardsOnly;
    barView.hidden = listOnly || cardsOnly || !(document.getElementById('lView') || document.getElementById('cardView'));
    const m = mode === 'list' ? 'Switch to log view' : 'Switch to index view';
    barView.setAttribute('aria-label', m); barView.setAttribute('title', m);
    const ico = barView.querySelector('.sf-view-ico');
    if (ico) ico.innerHTML = mode === 'list' ? ICO.grid : ICO.list;
    showIndexHint(barView, !barView.hidden && mode === 'card');
  }
  // "New entries" is an Index thing: in the menu only while the Index is the chosen view (and always on its own page)
  const menuNew = document.querySelector('.sf-menu-new');
  if (menuNew) {
    let stored = null;
    try { stored = sessionStorage.getItem('view'); } catch (e) {}
    const onListing = !!(document.getElementById('lView') || document.getElementById('cardView'));
    const inIndex = onListing ? viewMode === 'list' : stored === 'index';
    menuNew.hidden = !inIndex && !menuNew.classList.contains('pt-nav-link--active');
  }
  const viewBtn = document.getElementById('viewAction');
  if (viewBtn) {
    const m = mode === 'list' ? 'Switch to log view' : 'Switch to index view';
    viewBtn.setAttribute('aria-label', m); viewBtn.setAttribute('title', m);
  }
}

// Alias so main.js can call this after setViewMode
function updateFabState() { updateFabIcons(); }

// Append a tracking param to all external links.
// Substack reserves `ref` for its own referral-attribution system — an
// arbitrary value there breaks its subscribe flow — so Substack links get
// the standard, non-reserved `utm_source` instead.
function withRef(url) {
  if (!url || !url.startsWith('http')) return url || '#';
  const param = url.includes('substack.com') ? 'utm_source=hiran.in' : 'ref=hiran.in';
  return url + (url.includes('?') ? '&' : '?') + param;
}

function copyEmail(el) {
  navigator.clipboard.writeText('hiran.v@gmail.com').then(() => {
    const tip = el.parentElement.querySelector('.home-email-tip');
    tip.classList.add('show');
    setTimeout(() => tip.classList.remove('show'), 1800);
  });
}

document.addEventListener('DOMContentLoaded', () => {
  // Migrate old theme values
  const saved = localStorage.getItem('theme');
  if (saved === 'light' || saved === 'dark') {
    setTheme(saved === 'dark' ? 'ink' : 'chalk');
  } else if (saved && THEMES.includes(saved)) {
    setTheme(saved);
  }

  updateFabIcons();

});

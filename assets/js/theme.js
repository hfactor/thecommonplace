'use strict';

const ICO = {
  ext:  `<svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" stroke-width="1" stroke-linecap="round" stroke-linejoin="round"><polyline points="5.5,1 9,1 9,4.5"/><line x1="9" y1="1" x2="3.5" y2="6.5"/><polyline points="4,3 1,3 1,9 7,9 7,6"/></svg>`,
  // Log: two cards side by side and the edge of the next, a row you scroll sideways
  grid: `<svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><rect x="1" y="2" width="4.5" height="10" rx="1.2"/><rect x="7.5" y="2" width="4.5" height="10" rx="1.2"/><line x1="13.5" y1="3.5" x2="13.5" y2="10.5"/></svg>`,
  // Index: a heavy mark for the letter, then the lines under it
  list: `<svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-linecap="round"><line x1="1.5" y1="2" x2="4" y2="2" stroke-width="2.2"/><line x1="6.5" y1="2" x2="12.5" y2="2" stroke-width="1.3"/><line x1="1.5" y1="7" x2="4" y2="7" stroke-width="2.2"/><line x1="6.5" y1="7" x2="12.5" y2="7" stroke-width="1.3"/><line x1="1.5" y1="12" x2="4" y2="12" stroke-width="2.2"/><line x1="6.5" y1="12" x2="12.5" y2="12" stroke-width="1.3"/></svg>`,
  // Half-filled circle — same glyph for both themes, CSS rotates it 180deg
  // between chalk/ink so the filled half flips to show the current state.
  circle: `<svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.3"><circle cx="7" cy="7" r="6" /><path d="M7,1 A6,6 0 0,1 7,13 Z" fill="currentColor" stroke="none"/></svg>`,
};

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
    barView.hidden = listOnly || !(document.getElementById('lView') || document.getElementById('cardView'));
    const m = mode === 'list' ? 'Switch to log view' : 'Switch to index view';
    barView.setAttribute('aria-label', m); barView.setAttribute('title', m);
    const ico = barView.querySelector('.sf-view-ico');
    if (ico) ico.innerHTML = mode === 'list' ? ICO.grid : ICO.list;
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
  // The phone-only copies in the Everything menu
  const menuView = document.querySelector('.sf-menu-view');
  if (menuView) {
    const listOnly = typeof window.__LISTING__ !== 'undefined' && window.__LISTING__.listOnly;
    menuView.hidden = listOnly || !(document.getElementById('lView') || document.getElementById('cardView'));
    menuView.textContent = mode === 'list' ? 'Log view' : 'Index view';
  }
  const menuTheme = document.querySelector('.sf-menu-theme');
  if (menuTheme) menuTheme.textContent = dark ? 'Light theme' : 'Dark theme';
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

function subscribeNewsletter(e) {
  e.preventDefault();
  const email = e.target.querySelector('input[type="email"]').value.trim();
  if (!email) return;
  window.open('https://hiran.substack.com?email=' + encodeURIComponent(email) + '&utm_source=hiran.in', '_blank');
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

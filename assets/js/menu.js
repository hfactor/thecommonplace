'use strict';

// Every dropdown on the site (.pt-nav: the bottom bar's menus) opens and closes the same way.
// One set of listeners for all of them: a click on a button toggles its menu, a click anywhere else or Escape closes any that is open,
// and choosing an item inside a menu closes it. A next level inside a menu (Lists) opens beside it.
(function () {
  const OPEN = 'pt-nav--open';

  // Open or close the next level beside a menu
  function fly(btn, open) {
    btn.setAttribute('aria-expanded', String(open));
    document.getElementById(btn.getAttribute('aria-controls')).hidden = !open;
  }

  function set(nav, open) {
    nav.classList.toggle(OPEN, open);
    const btn = nav.querySelector('.pt-nav-toggle');
    const menu = nav.querySelector('.pt-nav-menu');
    if (btn) btn.setAttribute('aria-expanded', String(open));
    if (menu) menu.setAttribute('aria-hidden', String(!open));
    if (!open && menu) menu.querySelectorAll('.pt-nav-next').forEach(b => fly(b, b.dataset.start === 'open'));   // a closed menu opens again as it began
  }

  document.addEventListener('click', e => {
    // A next level inside a menu (Lists) opens beside it; the menu stays open
    const next = e.target.closest('.pt-nav-next');
    if (next) { fly(next, next.getAttribute('aria-expanded') !== 'true'); return; }
    const toggle = e.target.closest('.pt-nav-toggle');
    const nav = toggle && toggle.closest('.pt-nav');
    document.querySelectorAll('.' + OPEN).forEach(n => { if (n !== nav && !n.contains(e.target)) set(n, false); });
    if (nav) { set(nav, !nav.classList.contains(OPEN)); return; }
    const link = e.target.closest('.pt-nav-menu .pt-nav-link');
    if (link) set(link.closest('.pt-nav'), false);
  });

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') document.querySelectorAll('.' + OPEN).forEach(n => set(n, false));
  });
})();

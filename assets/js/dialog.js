'use strict';

// Every dialog on the site (Contact, Post Cards, Work, the SketchBook viewer) is .dialog-backdrop > .dialog,
// drawn by partials/dialog.html when it is a form. One set of rules for all of them:
// - data-dialog-open="id" on any element opens that dialog; data-about on it says what the message is about (a Work role).
// - Its close button, a click on the backdrop or Escape closes it, and focus goes back to what opened it.
// - data-links on the backdrop lists addresses whose links open it in place (/contact/), and data-path an address that opens
//   it on arrival; closing it there leaves you on the home page behind.
// - A dialog with data-endpoint sends its form's named fields to that Apps Script, with data-form saying which form, and shows its thanks.
// The viewer listens for 'dialog:close' on its backdrop to let go of its image.
const Dialog = (() => {
  let opener = null;
  const endpointOf = dep => !dep || dep.startsWith('REPLACE') ? '' : dep.startsWith('http') ? dep : `https://script.google.com/macros/s/${dep}/exec`;
  // What the forms script answers, in plain words (the Antilibrary form uses these too). Anything else: it didn't reach.
  const SAYS = {
    'bad email': 'That email doesn’t look right. Check it and send again.',
    'missing': 'Please fill in your name and address.',
    'missing title': 'Add a title first.',
    'bad link': 'That doesn’t look like a link. Paste the full address, starting with https://',
    'duplicate': 'Got it already, thanks.',
  };
  const said = text => SAYS[text] || 'Didn’t send. Check your connection and try again.';

  function open(id, from) {
    const b = document.getElementById(id);
    if (!b) return;
    opener = from || null;
    b._about = (from && from.dataset && from.dataset.about) || b.dataset.about || '';
    b._opened = Date.now();   // sent along as t: the script ignores anything sent within 3 seconds, too fast for a person
    const form = b.querySelector('form[data-dialog-form]');
    if (form) {
      form.reset();
      form.hidden = false;
      b.querySelectorAll('[data-dialog-intro]').forEach(el => { el.hidden = false; });
      b.querySelectorAll('[data-dialog-done], .dialog-form .dialog-hint').forEach(el => { el.hidden = true; });
    }
    b.hidden = false;
    b.dispatchEvent(new CustomEvent('dialog:open', { detail: { from } }));
    const first = b.querySelector('.dialog-form input:not(.honeypot), .dialog-form textarea') || b.querySelector('.dialog-close');
    if (first && !b.contains(document.activeElement)) first.focus();
  }

  function close(b) {
    if (!b || b.hidden) return;
    b.hidden = true;
    if (b.dataset.path && location.pathname === b.dataset.path) { history.replaceState(null, '', '/'); if (b.dataset.home) document.title = b.dataset.home; }
    b.dispatchEvent(new CustomEvent('dialog:close'));
    if (opener && opener.focus) opener.focus();
    opener = null;
  }

  document.addEventListener('click', e => {
    const o = e.target.closest('[data-dialog-open]');
    if (o) { e.preventDefault(); open(o.dataset.dialogOpen, o); return; }
    const a = e.target.closest('a[href]');
    if (a && !e.metaKey && !e.ctrlKey && !e.shiftKey) {
      const b = [...document.querySelectorAll('.dialog-backdrop[data-links]')].find(d => d.dataset.links.split(' ').includes(a.getAttribute('href')));
      if (b) { e.preventDefault(); open(b.id, a); return; }
    }
    if (e.target.closest('.dialog-close')) { close(e.target.closest('.dialog-backdrop')); return; }
    if (e.target.classList && e.target.classList.contains('dialog-backdrop')) close(e.target);
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') document.querySelectorAll('.dialog-backdrop:not([hidden])').forEach(close);
  });
  document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('.dialog-backdrop[data-path]').forEach(b => { if (location.pathname === b.dataset.path) open(b.id); });
  });

  document.addEventListener('submit', e => {
    const form = e.target.closest('form[data-dialog-form]');
    if (!form) return;
    e.preventDefault();
    const b = form.closest('.dialog-backdrop');
    if (form.elements.hp_check && form.elements.hp_check.value) return;   // the spam trap
    const hint = form.querySelector('.dialog-hint');
    const btn = form.querySelector('[type="submit"]');
    const label = btn.textContent;
    const say = text => { hint.hidden = false; hint.textContent = text; };
    const url = endpointOf(b.dataset.endpoint);
    if (!url) { say('Not switched on yet.'); return; }
    const body = {};
    [...form.elements].forEach(el => { if (el.name && el.name !== 'hp_check') body[el.name] = el.value.trim(); });
    if (b._about) body.about = b._about;
    if (b.dataset.form) body.form = b.dataset.form;
    body.t = Date.now() - (b._opened || 0);
    btn.disabled = true;
    btn.textContent = 'Sending…';
    fetch(url, { method: 'POST', body: JSON.stringify(body) })
      .then(res => res.text())
      .then(text => {
        if (text !== 'ok' && text !== 'duplicate') throw new Error(text);
        b.querySelectorAll('[data-dialog-intro]').forEach(el => { el.hidden = true; });
        form.hidden = true;
        b.querySelector('[data-dialog-done]').hidden = false;
      })
      .catch(err => say(said(err.message)))
      .finally(() => { btn.disabled = false; btn.textContent = label; });
  });

  return { open, close: id => close(document.getElementById(id)), said };
})();

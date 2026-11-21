'use strict';

// The Contact dialog (partials/contact-dialog.html). Any link to #contact opens it. The message goes to the same Apps Script
// as the Work inquiry; the deployment comes from the dialog's data-deployment (config.toml, params.inquiryDeployment).
document.addEventListener('DOMContentLoaded', () => {
  const backdrop = document.getElementById('contactBackdrop');
  if (!backdrop) return;
  const form   = document.getElementById('contactForm');
  const submit = document.getElementById('contactSubmit');
  const hint   = document.getElementById('contactHint');
  const done   = document.getElementById('contactDone');
  const dep = backdrop.dataset.deployment || '';
  const endpoint = dep.indexOf('http') === 0 ? dep : 'https://script.google.com/macros/s/' + dep + '/exec';
  let opener = null;

  const intro = show => backdrop.querySelectorAll('[data-contact-intro]').forEach(el => { el.hidden = !show; });
  function open(from) {
    opener = from || null;
    form.reset(); intro(true); form.hidden = false; done.hidden = true; hint.hidden = true;
    submit.disabled = false; submit.textContent = 'Send message';
    backdrop.hidden = false;
    document.getElementById('contactEmail').focus();
  }
  function close() { backdrop.hidden = true; if (opener && opener.focus) opener.focus(); }

  document.addEventListener('click', e => {
    const link = e.target.closest('a[href="#contact"]');
    if (link) { e.preventDefault(); open(link); }
  });
  document.getElementById('contactClose').addEventListener('click', close);
  backdrop.addEventListener('click', e => { if (e.target === backdrop) close(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !backdrop.hidden) close(); });

  form.addEventListener('submit', e => {
    e.preventDefault();
    if (document.getElementById('contactCompany').value) return;   // honeypot
    submit.disabled = true; submit.textContent = 'Sending…';
    fetch(endpoint, { method: 'POST', body: JSON.stringify({
      email: document.getElementById('contactEmail').value.trim(),
      message: document.getElementById('contactMessage').value.trim(),
      about: 'Contact'
    }) })
      .then(res => res.text())
      .then(text => {
        if (text !== 'ok' && text !== 'duplicate') throw new Error(text);
        intro(false); form.hidden = true; done.hidden = false;
      })
      .catch(() => {
        submit.disabled = false; submit.textContent = 'Send message';
        hint.hidden = false; hint.textContent = "That didn't go through. Please try again.";
      });
  });
});

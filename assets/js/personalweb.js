'use strict';

// Personal Web: the form that suggests a site, sent to the Antilibrary sheet exactly like any link added there (kind "Link").
document.addEventListener('DOMContentLoaded', () => {
  const form   = document.getElementById('pwForm');
  const msg    = document.getElementById('pwMsg');
  if (!form) return;

  // The one Apps Script for every form (params.formsDeployment in config.toml), handed over on #pwWrap.
  const deployment = document.getElementById('pwWrap')?.dataset.endpoint || '';
  const live = deployment !== '';
  const endpoint = deployment.startsWith('http') ? deployment : `https://script.google.com/macros/s/${deployment}/exec`;
  const opened = Date.now();   // sent along as t: the script ignores anything sent within 3 seconds of the page opening

  const say = text => { msg.textContent = text; msg.hidden = !text; };

  form.addEventListener('submit', e => {
    e.preventDefault();
    say('');
    if (form.elements.hp_check.value) return; // honeypot

    let url = null;
    try { url = new URL(form.link.value.trim()); } catch (_) { /* handled below */ }
    if (!url || !/^https?:$/.test(url.protocol)) {
      say('That doesn’t look like a link. Paste the full address, starting with https://');
      return;
    }
    // Same shape the Antilibrary form sends for a Link: the title is the host.
    const entry = {
      kind: 'Link',
      title: url.hostname.replace(/^www\./, ''),
      detail: '',
      recommendedBy: '',
      link: url.href,
    };
    if (!live) { say('Submitting isn’t switched on yet. Try again soon.'); return; }

    const btn = form.querySelector('button[type="submit"]');
    btn.disabled = true;
    fetch(endpoint, { method: 'POST', body: JSON.stringify({ ...entry, form: 'antilibrary', t: Date.now() - opened }) })
      .then(res => {
        if (!res.ok) throw new Error('bad response');
        form.link.value = '';
        say('Thank you! I’ll take a look.');
      })
      .catch(() => say('Something went wrong. Try again in a bit.'))
      .finally(() => { btn.disabled = false; });
  });
});

/**
 * The site's forms: one Google Apps Script for one Google Sheet.
 *
 * Not part of the Hugo build. It replaces the three separate projects (antilibrary, work inquiry, postcard address):
 * one Sheet, one script bound to it, one deployment, one ID in config.toml (params.formsDeployment).
 *
 * Tabs in the Sheet (each is created with its header row on its first entry):
 *   Antilibrary  A date | B title | C detail | D kind | E recommendedBy | F status | G link | H url | I found
 *                The only tab ever read back, by doGet, for /antilibrary/. Edit status, link, url and found here.
 *   Inquiries    A date | B email | C message | D about       (Contact and Work; emailed to you, reply-to the sender)
 *   Addresses    A date | B name | C address | D email         (Post Cards; emailed to you, never read back)
 *
 * Every form sends JSON with `form`: antilibrary | inquiry | postcard. Answers: ok, duplicate, or what was wrong
 * (bad email, missing, missing title, bad link), which the page turns into plain words (SAYS in dialog.js). A request without it is routed by its fields
 * (a title is the Antilibrary, an address is a postcard, anything else an inquiry), so the site's old clients keep working.
 *
 * Setup:
 * 1. Open the Sheet (the Antilibrary one; move the Inquiries and Addresses tabs into it if they live elsewhere).
 * 2. Extensions > Apps Script. Replace the code with this file.
 * 3. Deploy > New deployment > Web app. Execute as: Me. Who has access: Anyone.
 * 4. Put the deployment ID in config.toml as params.formsDeployment. The three old projects can then be archived.
 * 5. After editing this script: Deploy > Manage deployments > edit the deployment > a new version (the ID stays).
 *
 * Mail goes to the account that runs the script, so no address is written here.
 * Spam: the honeypot (`hp_check`, a hidden field browsers are told not to fill; the page stops a filled one before sending), the same entry twice within RATE_LIMIT_SECONDS dropped, input cut to length,
 * anything sent within MIN_SECONDS of the form opening dropped (the page sends t, the time it was open, in ms),
 * and visitor text never run as a formula. A lock keeps two posts from writing over each other.
 */

const RATE_LIMIT_SECONDS = 120;
const LIST_CACHE_SECONDS = 300;    // the Antilibrary list is served from cache; any edit to the Sheet clears it
const MAX_ENTRIES_RETURNED = 300;
const STATUS_KEYS = { suggested: 'suggested', collected: 'collected', completed: 'completed' };
const MIN_SECONDS = 3;            // a form sent sooner than this after it opened is a bot
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const FORMS = {
  antilibrary: {
    tab: 'Antilibrary',
    header: ['date', 'title', 'detail', 'kind', 'recommendedBy', 'status', 'link', 'url', 'found'],
    read(d) {
      const kind = ['Book', 'Film/Series', 'Link', 'Other'].indexOf(d.kind) >= 0 ? d.kind : 'Other';
      const f = { title: clean(d.title, 200), detail: clean(d.detail, 300), kind, recommendedBy: clean(d.recommendedBy, 100), link: clean(d.link, 500) };
      if (!f.title) return 'missing title';
      if (f.link && !/^https?:\/\//.test(f.link)) return 'bad link';
      return f;
    },
    key: f => f.link || f.title,
    row: f => [f.title, f.detail, f.kind, f.recommendedBy, 'suggested', f.link, '', ''],
    after() { CacheService.getScriptCache().remove('antilibrary'); },
  },
  inquiry: {
    tab: 'Inquiries',
    header: ['date', 'email', 'message', 'about'],
    read(d) {
      const f = { email: clean(d.email, 200), message: clean(d.message, 2000), about: clean(d.about, 200) };
      return EMAIL_RE.test(f.email) ? f : 'bad email';
    },
    key: f => f.email,
    row: f => [f.email, f.message, f.about],
    mail: f => ({
      replyTo: f.email,
      subject: (f.about || 'Message') + ' from ' + f.email,
      body: 'From: ' + f.email + (f.about ? '\nAbout: ' + f.about : '') + (f.message ? '\n\n' + f.message : ''),
    }),
  },
  postcard: {
    tab: 'Addresses',
    header: ['date', 'name', 'address', 'email'],
    read(d) {
      const f = { name: clean(d.name, 200), address: clean(d.address, 1000), email: clean(d.email, 200) };
      if (!f.name || !f.address) return 'missing';
      if (f.email && !EMAIL_RE.test(f.email)) return 'bad email';
      return f;
    },
    key: f => f.name + f.address,
    row: f => [f.name, f.address, f.email],
    mail: f => ({
      replyTo: f.email || undefined,
      subject: 'Postcard address: ' + f.name,
      body: f.name + '\n' + f.address + (f.email ? '\n\n' + f.email : ''),
    }),
  },
};

// ── Shared ──────────────────────────────────────────────────────────────

function clean(v, n) { return (v || '').toString().trim().slice(0, n); }

// A leading = + - @ makes Sheets run the cell as a formula; a leading apostrophe stores it as plain text.
function safeCell(v) { return typeof v === 'string' && /^[=+\-@\t\r]/.test(v) ? "'" + v : v; }

function text(s) { return ContentService.createTextOutput(s); }

function tab(name, header) {
  const book = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = book.getSheetByName(name);
  if (!sheet) { sheet = book.insertSheet(name); sheet.appendRow(header); }
  return sheet;
}

// True if the same entry came in within RATE_LIMIT_SECONDS; otherwise remembers it.
function seen(form, key) {
  const cache = CacheService.getScriptCache();
  const k = form + '_' + Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, key.toLowerCase()));
  if (cache.get(k)) return true;
  cache.put(k, '1', RATE_LIMIT_SECONDS);
  return false;
}

function formOf(d) {
  if (FORMS[d.form]) return d.form;
  if (d.title) return 'antilibrary';
  if (d.address) return 'postcard';
  return 'inquiry';
}

// ── Web app ─────────────────────────────────────────────────────────────

// The Antilibrary list, the one thing anyone can read.
function doGet() {
  const cache = CacheService.getScriptCache();
  let json = cache.get('antilibrary');
  if (!json) {
    const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(FORMS.antilibrary.tab);
    const rows = sheet ? sheet.getDataRange().getValues().slice(1) : [];
    json = JSON.stringify(rows
      .filter(r => r[1])
      .sort((a, b) => new Date(b[0]) - new Date(a[0]))
      .slice(0, MAX_ENTRIES_RETURNED)
      .map(r => ({
        date: new Date(r[0]).toISOString(),
        title: String(r[1]),
        detail: String(r[2] || ''),
        kind: String(r[3] || 'Book'),
        recommendedBy: String(r[4] || ''),
        status: STATUS_KEYS[String(r[5]).toLowerCase().replace(/\s+/g, '')] || 'suggested',
        link: String(r[6] || ''),
        url: String(r[7] || ''),
        found: /^(yes|y|true)$/i.test(String(r[8]).trim()),
      })));
    try { cache.put('antilibrary', json, LIST_CACHE_SECONDS); } catch (e) { /* over the cache's size limit: serve it uncached */ }
  }
  return ContentService.createTextOutput(json).setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  let d;
  try { d = JSON.parse(e.postData.contents); } catch (err) { return text('bad request'); }
  if (d.hp_check) return text('ok');                     // the honeypot: drop it quietly
  if (!(Number(d.t) >= MIN_SECONDS * 1000)) return text('ok');   // sent too fast for a person (or without the page's timer): drop it quietly
  const name = formOf(d);
  const form = FORMS[name];
  const f = form.read(d);
  if (typeof f === 'string') return text(f);
  if (seen(name, form.key(f))) return text('duplicate');

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    tab(form.tab, form.header).appendRow([new Date()].concat(form.row(f).map(safeCell)));
  } finally {
    lock.releaseLock();
  }
  if (form.mail) MailApp.sendEmail(Object.assign({ to: Session.getEffectiveUser().getEmail() }, form.mail(f)));
  if (form.after) form.after();
  return text('ok');
}

// A simple trigger: any edit by hand (a status, a link) clears the cached list, so the page shows it on the next load.
function onEdit() { CacheService.getScriptCache().remove('antilibrary'); }

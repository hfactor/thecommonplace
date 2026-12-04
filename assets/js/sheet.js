function parseWikilinks(html) {
  return html.replace(/\[\[([^\]]+)\]\]/g, (_, title) => {
    const key   = title.toLowerCase();
    const entry = Object.values(S).find(e =>
      (e.title || '').toLowerCase() === key ||
      (e.localTitle || '').toLowerCase() === key
    );
    if (!entry) return `<span class="wikilink-dead">${title}</span>`;
    const label = entry.localTitle || title;
    return `<span class="wikilink" data-uid="${entry.uid}">${label}</span>`;
  });
}

let _sheetPrevUrl = null;
let _sheetOpen    = false;
let _sheetScroll  = null;
let _sheetUid     = null;

function metaLink(value, type, extraClass) {
  if (!value) return '';
  const url = `/${type}/?q=${encodeURIComponent(value)}`;
  const cls = extraClass ? `tag tag-pill tag-quiet ${extraClass}` : 'tag tag-pill tag-quiet';
  return `<a class="${cls}" href="${url}">${value}</a>`;
}

// The one way every sheet offers the thing itself: a single button at the foot of the text
function sheetAction(url, label) {
  return url ? `<a class="btn btn-primary" href="${withRef(url)}" target="_blank" rel="noopener">${ICO.ext} ${label}</a>` : '';
}

function recPill(e, type) {
  if (!e.recommended) return '';
  const url = `/${type}/?q=recommended`;
  return `<a class="tag tag-pill tag-rec" href="${url}">✦ Recommended</a>`;
}

// The date at the foot of every sheet: the full date, day first (28 Nov, 2026), a link to the entry's own address when it has one
function sheetDate(e) {
  if (!e.date) return '';
  const m = String(e.date).match(/^(\w{3}) (\d{1,2}), (\d{4})$/);
  const text = m ? `${m[2]} ${m[1]}, ${m[3]}` : e.date;
  return e.permalink ? `<a class="modal-date-inline meta" href="${e.permalink}">${text}</a>` : `<div class="modal-date-inline meta">${text}</div>`;
}

// The object or picture that leads to the thing itself (a cover, a poster, a product), linked out when there is a link
const sheetHit = (url, label, inner, cls) => url ? `<a class="${cls || 'modal-cover-hit'}" href="${withRef(url)}" target="_blank" rel="noopener" aria-label="${label}">${inner}</a>` : inner;
const sheetCover = (e, alt) => e.image ? `<img class="modal-cover-img" src="${e.image}" alt="${alt}">` : `<div class="modal-cover-blank"></div>`;
const sheetTags = (values, type) => values.filter(Boolean).map(v => metaLink(v, type)).join('');

// What differs by type, and only that: the wrapper, the object beside or above the words, the tags and the button.
// Everything else (the title, the text, the foot with the date) is written once, in sheetHTML.
const SHEETS = {
  reading: e => ({
    wide: true, cls: 'modal-book', title: e.localTitle || e.title,
    side: `<div class="modal-cover-col">${sheetHit(e.link || e.url, 'View book', `<div class="modal-book-3d"><div class="modal-book-pages"></div>${sheetCover(e, e.localTitle || e.title)}<div class="modal-book-spine"></div></div>`)}</div>`,
    tags: sheetTags([...(e.author || '').split(',').map(a => a.trim()), e.language, e.genre], 'reading') + recPill(e, 'reading'),
    actions: sheetAction(e.link || e.url, 'View book'),
  }),
  cinema: e => ({
    wide: true, cls: 'modal-book modal-poster',
    side: `<div class="modal-cover-col">${sheetHit(e.link || e.url, 'View film', `<div class="modal-poster-art">${sheetCover(e, e.title)}</div>`)}</div>`,
    tags: sheetTags([e.language, e.year, e.director], 'cinema') + recPill(e, 'cinema'),
    actions: sheetAction(e.link || e.url, 'View film'),
  }),
  bookmarks: e => ({
    cls: 'modal-bm',
    side: `<div class="modal-bm-bar"><div class="bm-dots"><span></span><span></span><span></span></div><span class="modal-bm-url">${e.domain || ''}</span></div>`,
    tags: sheetTags([e.category], 'bookmarks'),
    actions: sheetAction(e.href, 'Visit page'),
  }),
  uses: e => ({
    wide: true, cls: 'modal-uses',
    side: `<div class="modal-uses-img-col">${sheetHit(e.href, e.title, e.image ? `<img class="modal-uses-img" src="${e.image}" alt="${e.title}">` : '<div class="modal-uses-img-blank"></div>', 'modal-cover-link')}</div>`,
    tags: sheetTags([e.subCategory], 'uses'),
    body: e.note || '',
    actions: sheetAction(e.href, 'View product'),
  }),
  // The description, then its links out, one or more (a podcast, the article, a recording): the first is the main button
  articles: e => ({
    cls: 'modal-book modal-book--plain',
    lead: e.image ? `<img class="modal-article-img" src="${e.image}" alt="${e.title}">` : '',
    body: e.content || '',
    actions: (e.links || []).filter(l => l && l.url).map((l, i) => i === 0
      ? sheetAction(l.url, l.label || 'Open')
      : `<a class="btn btn-ghost" href="${withRef(l.url)}" target="_blank" rel="noopener">${ICO.ext} ${l.label || 'Open'}</a>`).join(''),
  }),
};
SHEETS.newsletter = SHEETS.articles;

// Every sheet, one shape: the object, then the title, the tags, the text, and the foot (the button out, the date)
function sheetHTML(e) {
  const s = (SHEETS[e.type] || SHEETS.bookmarks)(e);
  const body = s.body !== undefined ? s.body : parseWikilinks(e.content || '');
  return {
    wide: !!s.wide,
    html: `<div class="${s.cls}">${s.side || ''}<div class="modal-body-col">${s.lead || ''}`
      + `<div class="modal-title title">${s.title || e.title}</div>`
      + (s.tags ? `<div class="modal-meta meta">${s.tags}</div>` : '')
      + (body ? `<div class="modal-body sp-text sp-text--sheet">${body}</div>` : '')
      + `<div class="modal-foot">${s.actions || ''}${sheetDate(e)}</div></div></div>`,
  };
}

function openSheet(uid) {
  const e = S[uid];
  if (!e) return;

  // Entries loaded from a type's background list feed (fetched lazily from
  // a permalink page, to let its underlying card view stay browsable) only
  // carry lightweight display fields, not full content — that full-content
  // duplication for every other item was the actual cost of instant modals
  // there. If this entry has no content, it's one of those — send the user
  // to its real page instead of opening a hollow modal.
  if (e.content === undefined && e.permalink) {
    window.location.href = e.permalink;
    return;
  }

  _sheetUid = uid;
  const { html, wide } = sheetHTML(e);

  const inner   = document.getElementById('sheetInner');
  const sheet   = document.getElementById('sheet');
  inner.innerHTML = html;
  sheet.classList.toggle('sheet--wide', wide);

  if (!_sheetOpen) {
    const cv = document.getElementById('cardView');
    const lv = document.getElementById('lView');
    _sheetScroll = { left: cv ? cv.scrollLeft : 0, top: lv ? lv.scrollTop : 0 };
  }

  const permalink = e.permalink || null;
  if (permalink) {
    if (!_sheetOpen) {
      _sheetPrevUrl = window.location.href;
      history.pushState({ sheet: uid }, '', permalink);
    } else {
      history.replaceState({ sheet: uid }, '', permalink);
    }
  } else if (!_sheetOpen) {
    _sheetPrevUrl = null;
  }
  _sheetOpen = true;
  document.getElementById('sheetOverlay').classList.add('open');
}

function closeSheet(fromPopstate = false) {
  _sheetOpen = false;
  if (_sheetPrevUrl) {
    if (!fromPopstate) history.replaceState({}, '', _sheetPrevUrl);
    _sheetPrevUrl = null;
  }
  document.getElementById('sheetOverlay').classList.remove('open');
  if (_sheetScroll) {
    const cv = document.getElementById('cardView');
    const lv = document.getElementById('lView');
    if (cv) cv.scrollLeft = _sheetScroll.left;
    if (lv) lv.scrollTop = _sheetScroll.top;
    _sheetScroll = null;
  }

  if (_sheetUid) {
    const items = kbItems();
    const idx = items.findIndex(el => el.dataset.uid === _sheetUid);
    if (idx !== -1) kbSelect(items, idx); else kbClear();
  }
  _sheetUid = null;
}

function closeSheetOutside(ev) {
  if (ev.target === document.getElementById('sheetOverlay')) closeSheet();
}

document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('sheetInner')?.addEventListener('click', ev => {
    const wl = ev.target.closest('.wikilink[data-uid]');
    if (wl) { ev.preventDefault(); openEntryByUid(wl.dataset.uid); return; }

  });
});

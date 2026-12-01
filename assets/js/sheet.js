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
  let html = '';
  let wide = false;

  if (e.type === 'reading') {
    wide = true;
    const title  = e.localTitle || e.title;
    const rUrl   = e.link || e.url;
    // Several authors are comma-separated in the front matter: one pill each.
    const authors = (e.author || '').split(',').map(a => a.trim()).filter(Boolean);
    const metaParts = [...authors, e.language, e.genre].filter(Boolean)
      .map(v => metaLink(v, 'reading')).join('');
    const recTag = recPill(e, 'reading');
    const body   = parseWikilinks(e.content || '');
    const coverInner = e.image
      ? `<img class="modal-cover-img" src="${e.image}" alt="${title}">`
      : `<div class="modal-cover-blank"></div>`;
    const coverBook = `<div class="modal-book-3d"><div class="modal-book-pages"></div>${coverInner}<div class="modal-book-spine"></div></div>`;
    const coverWrap = rUrl ? `<a class="modal-cover-hit" href="${withRef(rUrl)}" target="_blank" rel="noopener" aria-label="View book">${coverBook}</a>` : coverBook;
    const coverCol = `<div class="modal-cover-col">${coverWrap}</div>`;
    const titleEl = `<div class="modal-title">${title}</div>`;
    const dateEl = e.date
      ? (e.permalink ? `<a class="modal-date-inline" href="${e.permalink}">${e.date}</a>` : `<div class="modal-date-inline">${e.date}</div>`)
      : '';
    html = `<div class="modal-book">
      ${coverCol}
      <div class="modal-body-col">
        ${titleEl}
        <div class="modal-meta">${metaParts}${recTag}</div>
        ${body ? `<div class="modal-body">${body}</div>` : ''}
        <div class="modal-foot">${sheetAction(rUrl, 'View book')}${dateEl}</div>
      </div>
    </div>`;

  } else if (e.type === 'cinema') {
    wide = true;
    const rUrl   = e.link || e.url;
    const metaParts = [e.language, e.year, e.director].filter(Boolean)
      .map(v => metaLink(v, 'cinema')).join('');
    const body   = parseWikilinks(e.content || '');
    const art = e.image
      ? `<img class="modal-cover-img" src="${e.image}" alt="${e.title}">`
      : `<div class="modal-cover-blank"></div>`;
    const artWrap = `<div class="modal-poster-art">${art}</div>`;
    const coverWrap = rUrl ? `<a class="modal-cover-hit" href="${withRef(rUrl)}" target="_blank" rel="noopener" aria-label="View film">${artWrap}</a>` : artWrap;
    const dateEl = e.date
      ? (e.permalink ? `<a class="modal-date-inline" href="${e.permalink}">${e.date}</a>` : `<div class="modal-date-inline">${e.date}</div>`)
      : '';
    html = `<div class="modal-book modal-poster">
      <div class="modal-cover-col">${coverWrap}</div>
      <div class="modal-body-col">
        <div class="modal-title">${e.title}</div>
        <div class="modal-meta">${metaParts}${recPill(e, 'cinema')}</div>
        ${body ? `<div class="modal-body">${body}</div>` : ''}
        <div class="modal-foot">${sheetAction(rUrl, 'View film')}${dateEl}</div>
      </div>
    </div>`;

  } else if (e.type === 'coffee') {
    wide = !!e.image;
    const rUrl = e.link || e.url;
    const body = parseWikilinks(e.content || '');
    const dateEl = e.date
      ? (e.permalink ? `<a class="modal-date-inline" href="${e.permalink}">${e.date}</a>` : `<div class="modal-date-inline">${e.date}</div>`)
      : '';
    // The sheet shows the roaster's image when it has one (a cover, a logo, a photo); the label belongs to the Log, not here
    html = `<div class="modal-book${e.image ? '' : ' modal-book--plain'}">
      ${e.image ? `<div class="modal-cover-col"><img class="modal-roaster-img" src="${e.image}" alt="${e.title}"></div>` : ''}
      <div class="modal-body-col">
        <div class="modal-title">${e.title}</div>
        <div class="modal-meta">${metaLink(e.city, 'coffee')}${recPill(e, 'coffee')}</div>
        ${body ? `<div class="modal-body">${body}</div>` : ''}
        <div class="modal-foot">${sheetAction(rUrl, 'Visit roaster')}${dateEl}</div>
      </div>
    </div>`;

  } else if (e.type === 'articles' || e.type === 'newsletter') {
    // The description, then the links: the podcast first when there is one, the writing after (alone, it is the main button). The stored text is not shown.
    const body = e.content || '';
    const listen = sheetAction(e.podcast, 'Listen');
    const read = !listen ? sheetAction(e.link, 'Read') : e.link ? `<a class="btn btn-ghost" href="${withRef(e.link)}" target="_blank" rel="noopener">${ICO.ext} Read</a>` : '';
    html = `<div class="modal-book modal-book--plain">
      <div class="modal-body-col">
        ${e.image ? `<img class="modal-article-img" src="${e.image}" alt="${e.title}">` : ''}
        <div class="modal-title">${e.title}</div>
        ${body ? `<div class="modal-body">${body}</div>` : ''}
        <div class="modal-foot">${listen}${read}${e.date ? `<div class="modal-date-inline">${e.date}</div>` : ''}</div>
      </div>
    </div>`;

  } else if (e.type === 'bookmarks') {
    const rUrl  = e.href;
    const body  = parseWikilinks(e.content || '');
    const dots  = `<div class="bm-dots"><span></span><span></span><span></span></div>`;
    const dateEl = e.date
      ? `<div class="modal-date-inline">${e.date}</div>`
      : '';
    html = `<div class="modal-bm">
      <div class="modal-bm-bar">${dots}<span class="modal-bm-url">${e.domain || ''}</span></div>
      <div class="modal-body-col">
        <div class="modal-title">${e.title}</div>
        ${body ? `<div class="modal-body">${body}</div>` : ''}
        <div class="modal-foot">${sheetAction(rUrl, 'Visit page')}${dateEl}</div>
      </div>
    </div>`;

  } else if (e.type === 'uses') {
    wide = true;
    const imgEl = e.image
      ? `<img class="modal-uses-img" src="${e.image}" alt="${e.title}">`
      : `<div class="modal-uses-img-blank"></div>`;
    const imgWrapped = e.href
      ? `<a class="modal-cover-link" href="${withRef(e.href)}" target="_blank" rel="noopener">${imgEl}</a>`
      : imgEl;
    const dateEl = e.date ? `<div class="modal-date-inline">${e.date}</div>` : '';
    html = `<div class="modal-uses">
      <div class="modal-uses-img-col">${imgWrapped}</div>
      <div class="modal-body-col">
        <div class="modal-title">${e.title}</div>
        ${e.subCategory ? `<div class="modal-meta">${metaLink(e.subCategory, 'uses')}</div>` : ''}
        ${e.note ? `<div class="modal-body">${e.note}</div>` : ''}
        <div class="modal-foot">${sheetAction(e.href, 'View product')}${dateEl}</div>
      </div>
    </div>`;
  }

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

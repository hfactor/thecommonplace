// DATA is injected by Hugo via listing templates

// Hand-drawn underline squiggle appended to a link. `stretch: true` scales one
// stroke to fill the element (short labels); default tiles it every 80px (long text).
function addScribble(el, opts) {
  opts = opts || {};
  if (opts.stretch) {
    el.insertAdjacentHTML('beforeend',
      '<svg class="link-scribble" width="100%" height="9" aria-hidden="true" viewBox="0 0 80 9" preserveAspectRatio="none">' +
        '<path class="link-scribble-path" d="M0 4 C8 0.5 16 8 26 4.5 C34 1.5 42 8 52 4 C60 1 68 7.5 75 4.5 C77 3.5 79 3.8 80 4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>' +
      '</svg>'
    );
    return;
  }
  const uid = 'sc' + Math.random().toString(36).slice(2, 7);
  el.insertAdjacentHTML('beforeend',
    '<svg class="link-scribble" width="100%" height="9" aria-hidden="true">' +
      '<defs><pattern id="' + uid + '" x="0" y="0" width="80" height="9" patternUnits="userSpaceOnUse">' +
        '<path class="link-scribble-path" d="M0 4 C8 0.5 16 8 26 4.5 C34 1.5 42 8 52 4 C60 1 68 7.5 75 4.5 C77 3.5 79 3.8 80 4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>' +
      '</pattern></defs>' +
      '<rect x="0" y="0" width="100%" height="9" fill="url(#' + uid + ')"/>' +
    '</svg>'
  );
}
window.addScribble = addScribble;

const S = {};

const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const kFull  = k => { const [y,m] = k.split('-'); return `${MONTHS[+m-1].slice(0,3)} '${y.slice(2)}`; };

let viewMode = 'card';
let filteredKeys = [];
let kbIndex = -1;

function kbItems() {
  return viewMode === 'list'
    ? [...document.querySelectorAll('#lView .l-row')]
    : [...document.querySelectorAll('#cardView .card')];
}

function kbClear() {
  document.querySelectorAll('.kb-active').forEach(el => el.classList.remove('kb-active'));
  kbIndex = -1;
}

function kbSelect(items, idx) {
  document.querySelectorAll('.kb-active').forEach(el => el.classList.remove('kb-active'));
  kbIndex = idx;
  const el = items[idx];
  if (!el) return;
  el.classList.add('kb-active');
  el.scrollIntoView({ behavior: 'auto', inline: 'center', block: 'nearest' });
}

const isRec    = e => e.recommended;
const typeCfg  = type => (typeof TYPES_CFG !== 'undefined' ? TYPES_CFG : []).find(t => t.id === type) || {};

const _urlParams = new URLSearchParams(location.search);
const _urlQ = _urlParams.get('q') || '';
// Exact-label filters from the URL, e.g. ?language=Malayalam&genre=Fiction&recommended=yes
// (used by the ⌘K Popular Searches); all of them must match.
const _urlF = {
  language:    _urlParams.get('language') || '',
  genre:       _urlParams.get('genre') || '',
  subCategory: _urlParams.get('subcategory') || '',
  recommended: /^(1|yes|true)$/i.test(_urlParams.get('recommended') || ''),
};
const _hasUrlF = !!(_urlF.language || _urlF.genre || _urlF.subCategory || _urlF.recommended);

function injectQBackBtn() {
  if (!_urlQ && !_hasUrlF) return;
  const btn = document.createElement('a');
  btn.className = 'q-back-btn';
  btn.href = location.pathname;
  const section = location.pathname.replace(/\//g, '') || 'everything';
  btn.innerHTML = `← Back to ${section.charAt(0).toUpperCase() + section.slice(1)}`;
  document.body.appendChild(btn);
}
injectQBackBtn();

function labelStartsWith(label, q) {
  const esc = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp('(^|[^a-z0-9-])' + esc).test(label);
}

function entryMatches(e) {
  if (e.indexOnly && viewMode !== 'list' && !(typeof window.__LISTING__ !== 'undefined' && window.__LISTING__.type === e.type)) return false;   // static pages and lists: Index only, except on the type's own page
  if (typeof window.__LISTING__ !== 'undefined') {
    const L = window.__LISTING__;
    if (L.type && e.type !== L.type) return false;
    if (!L.type && !typeCfg(e.type).in_everything) return false;
    const f = L.filters || {};
    if (f.language    && e.language    !== f.language)    return false;
    if (f.genre       && e.genre       !== f.genre)       return false;
    if (f.category    && e.category    !== f.category)    return false;
    if (f.subcategory && e.subCategory !== f.subcategory) return false;
    if (f.recommended && !isRec(e))                       return false;
    if (f.year        && e.year        !== String(f.year)) return false;
  }
  if (_urlF.language    && (e.language    || '').toLowerCase() !== _urlF.language.toLowerCase())    return false;
  if (_urlF.genre       && (e.genre       || '').toLowerCase() !== _urlF.genre.toLowerCase())       return false;
  if (_urlF.subCategory && (e.subCategory || '').toLowerCase() !== _urlF.subCategory.toLowerCase()) return false;
  if (_urlF.recommended && !isRec(e)) return false;
  if (_urlQ) {
    const q = _urlQ.toLowerCase();
    if (q === 'recommended') {
      if (!isRec(e)) return false;
    } else {
      // Free text (title, author, domain) matches anywhere. Labels (genre,
      // language, category) match from the start of a word only, with a
      // hyphen counting as part of the word, so "fiction" doesn't also pull
      // in "non-fiction".
      const text = [e.title, e.localTitle, e.author, e.director, e.year, e.city, e.domain]
        .filter(Boolean).join(' ').toLowerCase();
      const labelHit = [e.language, e.genre, e.subCategory].filter(Boolean)
        .some(v => labelStartsWith(v.toLowerCase(), q));
      if (!text.includes(q) && !labelHit) return false;
    }
  }
  return true;
}

const emptyState = () => `<div class="empty-state"><div class="empty-state-icon">◌</div>Nothing here.<br>Try a different filter or search.</div>`;

// The chosen view is remembered across pages for the visit: 'index' (list) or 'log' (cards). A new visit opens in Log.
const VIEW_KEY = 'view';
function storedView() {
  try { const v = sessionStorage.getItem(VIEW_KEY); return v === 'index' ? 'list' : v === 'log' ? 'card' : null; } catch (e) { return null; }
}
function setViewMode(mode) {
  viewMode = mode;
  try { if (typeof window.__LISTING__ !== 'undefined') sessionStorage.setItem(VIEW_KEY, mode === 'list' ? 'index' : 'log'); } catch (e) {}
  kbClear();
  updateFabState();
  show();
}

// "New" = dated within the build-time window (NEW_SINCE to NEW_UNTIL, set in page-data.html). Falls back to the last 25 days by the visitor's clock if the page carries no window.
function markNew() {
  const until = typeof NEW_UNTIL !== 'undefined' ? new Date(NEW_UNTIL + 'T23:59:59') : new Date();
  const since = typeof NEW_SINCE !== 'undefined' ? new Date(NEW_SINCE + 'T00:00:00') : new Date(until.getTime() - 25 * 864e5);
  Object.keys(DATA).forEach(k => DATA[k].forEach(e => {
    e._ym = k;
    const d = new Date(`${k}-${String(e.day || 1).padStart(2, '0')}T12:00:00`);
    e._new = d <= until && d >= since;
  }));
}

function rebuild() {
  markNew();
  filteredKeys = Object.keys(DATA).sort().reverse()
    .filter(k => (DATA[k] || []).some(e => entryMatches(e)));
  buildCardView();
  kbClear();
  show();
}

function show() {
  const cv    = document.getElementById('cardView');
  const lView = document.getElementById('lView');
  if (!cv || !lView) return;
  const isHome = cv.classList.contains('cv-home');
  const track  = document.getElementById('cvTrack');
  if (viewMode === 'list') {
    if (isHome) {
      // Keep bio/controls/nav visible — only hide the scrollable track
      if (track) track.style.display = 'none';
    } else {
      cv.style.display = 'none';
    }
    lView.style.display = 'block';
    buildList();
  } else {
    if (isHome) {
      if (track) track.style.display = '';
    } else {
      cv.style.display = '';
    }
    lView.style.display = 'none';
  }
  document.querySelector('.content')?.classList.toggle('cv-active', viewMode !== 'list');
  updateLatestVisibility();
  updateTitleTruncation();
}

// Fades a title with a mask only once it's actually clipped — see the
// .is-truncated notes in list.css/panel.css for why this can't be pure CSS.
function updateTitleTruncation() {
  document.querySelectorAll('.l-title-text').forEach(el => {
    el.classList.toggle('is-truncated', el.scrollWidth > el.clientWidth + 1);
  });
}

// On a phone the Everything card view is a normal vertical feed (see
// .content--feed in layout.css), so it scrolls the page, not the sideways track.
function isVerticalFeed() {
  return !!document.querySelector('.content--feed') && window.matchMedia('(max-width: 639px)').matches;
}

function goLatest() {
  const cv = document.getElementById('cardView');
  if (cv && isVerticalFeed()) { window.scrollTo({ top: 0, behavior: 'smooth' }); updateLatestVisibility(); return; }
  if (cv) cv.scrollTo({ left: 0, behavior: 'smooth' });
  const lView = document.getElementById('lView');
  if (lView) lView.scrollTo({ top: 0, behavior: 'smooth' });
  if (viewMode === 'list') window.scrollTo({ top: 0, behavior: 'smooth' });
  updateLatestVisibility();
}

// Latest chip only shows once you've scrolled away from the most recent
// content — a fresh page load starts there, so nothing to jump back to yet.
function updateLatestVisibility() {
  const chip = document.getElementById('latestChip');
  if (!chip) return;
  const cv    = document.getElementById('cardView');
  const lView = document.getElementById('lView');
  let atLatest = true;
  if (viewMode !== 'list' && isVerticalFeed()) {
    atLatest = window.scrollY <= 4;
  } else if (viewMode === 'list') {
    atLatest = (!lView || lView.scrollTop <= 4) && window.scrollY <= 4;
  } else {
    atLatest = !cv || cv.scrollLeft <= 4;
  }
  chip.classList.toggle('is-visible', !atLatest);
}

// Persist card scroll position across page navigations (projects)
const _scrollKey = 'cv-scroll:' + location.pathname;
document.addEventListener('DOMContentLoaded', () => {
  const cv = document.getElementById('cardView');
  if (!cv) return;
  const saved = sessionStorage.getItem(_scrollKey);
  if (saved) { cv.scrollLeft = parseInt(saved, 10); sessionStorage.removeItem(_scrollKey); }
  cv.addEventListener('click', e => {
    const card = e.target.closest('[data-type="projects"]');
    if (card) sessionStorage.setItem(_scrollKey, cv.scrollLeft);
  }, true);

  cv.addEventListener('scroll', updateLatestVisibility, { passive: true });
  const lView = document.getElementById('lView');
  if (lView) lView.addEventListener('scroll', updateLatestVisibility, { passive: true });
  window.addEventListener('scroll', updateLatestVisibility, { passive: true });

  // Drag-to-pan + wheel-redirect for the horizontal card timeline. Bound to
  // `.content`, not the narrower `#cardView` band, so panning also works
  // from the extra vertical space around it once it's centred on tall
  // screens — the band itself is often much shorter than the viewport.
  const content = document.querySelector('.content');
  if (content) {
    let dragActive = false, dragged = false, startX = 0, startScroll = 0;
    content.addEventListener('pointerdown', e => {
      if (e.pointerType !== 'mouse' || e.button !== 0 || viewMode === 'list' || isVerticalFeed()) return;
      dragActive = true; dragged = false;
      startX = e.clientX;
      startScroll = cv.scrollLeft;
      content.classList.add('is-dragging');
    });
    content.addEventListener('pointermove', e => {
      if (!dragActive) return;
      const dx = e.clientX - startX;
      if (Math.abs(dx) > 4) dragged = true;
      cv.scrollLeft = startScroll - dx;
    });
    const endDrag = () => { dragActive = false; content.classList.remove('is-dragging'); };
    content.addEventListener('pointerup', endDrag);
    content.addEventListener('pointercancel', endDrag);
    content.addEventListener('pointerleave', endDrag);
    // A drag that actually moved the track shouldn't also open the card
    // the pointer happened to land on.
    content.addEventListener('click', e => { if (dragged) { e.preventDefault(); e.stopPropagation(); } }, true);

    content.addEventListener('wheel', e => {
      if (viewMode === 'list' || cv.style.display === 'none' || isVerticalFeed()) return;
      // Inside #cardView itself, a horizontal trackpad swipe already scrolls
      // it natively — only redirect the vertical component there, or we'd
      // double-handle it. Outside that band there's nothing scrollable
      // under the cursor at all, so redirect regardless of swipe direction.
      const overTrack = cv.contains(e.target);
      if (overTrack && Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      e.preventDefault();
      cv.scrollLeft += (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY);
    }, { passive: false });
  }
});

const FLOPPY_LABEL_COLORS = [1, 2, 3, 4, 5, 6].map(n => `var(--color-floppy-stripe-${n})`);   // colours live in objects.css
function floppyLabelColor(title) {
  let h = 0;
  for (let i = 0; i < title.length; i++) h = (h * 31 + title.charCodeAt(i)) >>> 0;
  return FLOPPY_LABEL_COLORS[h % FLOPPY_LABEL_COLORS.length];
}

// Project-specific hand-drawn marks
function floppySticker() {
  return '';
}

// Images are painted newest first: the first few (top of the page, left of the
// strip) load straight away at high priority so the first screen is never
// empty, and everything after them stays lazy. The budget resets every time the
// cards are rebuilt. The Scenes pile only spends it on its front photo.
const EAGER_IMAGES = 6;
let _eagerLeft = EAGER_IMAGES;
function imgLoad() {
  if (_eagerLeft > 0) { _eagerLeft--; return 'loading="eager" fetchpriority="high" decoding="async"'; }
  return 'loading="lazy" decoding="async"';
}

// The wall-paste filter for the posters on the Log cards: it bends the image a little where the paper follows an uneven wall and shades it with the same bumps. Added to the page once
function wallPasteFilter() {
  if (document.getElementById('wall-paste')) return;
  document.body.insertAdjacentHTML('beforeend', '<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false"><filter id="wall-paste" x="-2%" y="-2%" width="104%" height="104%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="0.012 0.016" numOctaves="2" seed="7" result="n1"/><feDisplacementMap in="SourceGraphic" in2="n1" scale="3" xChannelSelector="R" yChannelSelector="G" result="w1"/><feTurbulence type="fractalNoise" baseFrequency="0.07" numOctaves="2" seed="11" result="n2"/><feDisplacementMap in="w1" in2="n2" scale="1" xChannelSelector="G" yChannelSelector="B" result="w2"/><feTurbulence type="fractalNoise" baseFrequency="0.03 0.024" numOctaves="3" seed="3" result="n3"/><feDiffuseLighting in="n3" surfaceScale="1.6" diffuseConstant="1.155" lighting-color="white" result="lit"><feDistantLight azimuth="225" elevation="60"/></feDiffuseLighting><feBlend in="w2" in2="lit" mode="multiply" result="shaded"/><feSpecularLighting in="n3" surfaceScale="1.6" specularConstant="0.3" specularExponent="20" lighting-color="white" result="spec"><feDistantLight azimuth="225" elevation="60"/></feSpecularLighting><feComposite in="spec" in2="w2" operator="in" result="specIn"/><feComposite in="shaded" in2="specIn" operator="arithmetic" k1="0" k2="1" k3="0.08" k4="0"/></filter></svg>');
}

// A poster pasted on a wall shows where the paste let go in a place or two: a faint crease, not a pattern. One or two soft, uneven lines
// at places that are different for every film (the same every time for the same film), a shade line with a light one beside it.
function pasteMarks(seed) {
  let h = 0; for (const ch of String(seed)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const rnd = () => { h = (h + 0x6D2B79F5) >>> 0; let t = h; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const n = 1 + (rnd() < 0.4 ? 1 : 0);
  let paths = '';
  for (let i = 0; i < n; i++) {
    const horizontal = rnd() < 0.5;
    const a = 12 + rnd() * 76, b = 12 + rnd() * 76;            // where it starts and ends along the two opposite edges
    const bend = (rnd() - 0.5) * 14, mid = 35 + rnd() * 30;
    const len = 0.55 + rnd() * 0.4, from = rnd() * (1 - len);   // it need not cross the whole poster
    const p = (t, v, across) => horizontal ? `${(from + t * len) * 100} ${v + across}` : `${v + across} ${(from + t * len) * 100}`;
    const v0 = a, v1 = (a + b) / 2 + bend, v2 = b;
    const d = `M${p(0, v0, 0)} Q${p(0.5, v1, 0)} ${p(1, v2, 0)}`;
    const dl = `M${p(0, v0, 0.9)} Q${p(0.5, v1, 0.9)} ${p(1, v2, 0.9)}`;
    paths += `<path class="crease crease--soft" d="${d}"/><path class="crease crease--dark" d="${d}"/><path class="crease crease--light" d="${dl}"/>`;
  }
  return `<svg class="poster-marks" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${paths}</svg>`;
}

// The site's Recommended ribbon, kept inside the label so it moves with it
const RIBBON = `<svg class="card-rec" viewBox="0 0 12 28" xmlns="http://www.w3.org/2000/svg" aria-label="Recommended"><path d="M0 0h12v28l-6-6-6 6z" fill="currentColor"/></svg>`;
// A roaster's label, set like the roasters' own: a ruled table in condensed capitals. Row one is the name and the region, row two the date,
// row three the website. Used by the Log card and the sheet. One of three colours, the same one every time for the same roaster.
function labelHTML(e) {
  // The colour is the roaster's place in the alphabet among all the roasters, round the three, so neighbours differ and it never changes by view
  const rank = Object.values(S).filter(x => x.type === 'coffee').sort((a, b) => String(a.title).localeCompare(String(b.title))).findIndex(x => x.uid === e.uid);
  const esc = v => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const host = e.link ? e.link.replace(/^https?:\/\/(www\.)?/, '').replace(/\/.*$/, '') : '';
  const dm = String(e.date || '').match(/^(\w{3}) (\d{1,2}), (\d{4})$/);
  const day = dm ? `${dm[2].padStart(2, '0')} ${dm[1]} ${dm[3]}` : '';
  const size = Math.max(12, Math.min(16, 440 / String(e.title).length));   // a long name is set smaller so it stays in two lines and every label is the same size
  return `<div class="card-label" style="--label-color:var(--color-label-${(Math.max(rank, 0) % 3) + 1});--cl-name-size:${size.toFixed(1)}px">` +
    `<div class="cl-row cl-row--head"><div class="cl-name">${esc(e.title)}</div>` +
    (e.city ? `<div class="cl-side"><span class="cl-key">Region</span><span class="cl-val">${esc(e.city)}</span></div>` : '') + `</div>` +
    `<div class="cl-row"><span class="cl-key">Date</span><span class="cl-val cl-val--small">${day}</span></div>` +
    `<div class="cl-row"><span class="cl-key">Web</span><span class="cl-val cl-val--small">${esc(host)}</span></div>` +
    (e.recommended ? RIBBON : '') +
  `</div>`;
}

function cardHTML(e, idx) {
  const uid  = e.uid;
  const si   = `style="--i:${idx || 0}"`;
  const cfg  = typeCfg(e.type);
  const tmpl = cfg.card_template || e.type;
  const recEl = isRec(e) ? `<svg class="card-rec" viewBox="0 0 12 28" xmlns="http://www.w3.org/2000/svg" aria-label="Recommended"><path d="M0 0h12v28l-6-6-6 6z" fill="currentColor"/></svg><span class="card-rec-label">Recommended</span>` : '';

  // ── book ─────────────────────────────────────────────
  if (tmpl === 'book') {
    const title = e.localTitle || e.title;
    const img   = e.image
      ? `<img class="card-cover-img" src="${e.image}" alt="${title}" ${imgLoad()}>`
      : `<div class="card-cover-blank"></div>`;
    const extBadge = e.link ? `<a class="card-ext" href="${withRef(e.link)}" target="_blank" rel="noopener" onclick="event.stopPropagation()">${ICO.ext}</a>` : '';
    // Both recEl and extBadge inside card-cover so they tilt with the 3D hover
    return `<div class="card" data-uid="${uid}" data-type="${e.type}" ${si} onclick="openSheet(this.dataset.uid)"><div class="card-cover">${img}<div class="card-spine"></div>${recEl}${extBadge}</div></div>`;
  }

  // ── label ────────────────────────────────────────────
  if (tmpl === 'label') {
    return `<div class="card" data-uid="${uid}" data-type="${e.type}" ${si} onclick="openSheet(this.dataset.uid)">${labelHTML(e)}</div>`;
  }

  // ── poster ───────────────────────────────────────────
  // A film's poster: portrait, with a printed white edge, a gloss and a slight lift. Not a book, so no spine.
  if (tmpl === 'poster') {
    wallPasteFilter();
    const img = e.image
      ? `<img class="card-poster-img" src="${e.image}" alt="${e.title}" ${imgLoad()}>`
      : `<div class="card-poster-blank"></div>`;
    const extBadge = e.link ? `<a class="card-ext" href="${withRef(e.link)}" target="_blank" rel="noopener" onclick="event.stopPropagation()">${ICO.ext}</a>` : '';
    return `<div class="card" data-uid="${uid}" data-type="${e.type}" ${si} onclick="openSheet(this.dataset.uid)"><div class="card-poster">${img}${pasteMarks(uid)}${recEl}${extBadge}</div></div>`;
  }

  // ── browser ───────────────────────────────────────────
  if (tmpl === 'browser') {
    const noteEl = e.summary ? `<div class="bm-note">${e.summary}</div>` : '';
    const dots   = `<div class="bm-dots"><span></span><span></span><span></span></div>`;
    return `<div class="card" data-uid="${uid}" data-type="${e.type}" ${si} onclick="openSheet(this.dataset.uid)"><div class="bm-card"><div class="bm-bar">${dots}<span class="bm-url">${e.domain || ''}</span><a class="bm-ext" href="${withRef(e.href)}" target="_blank" rel="noopener" onclick="event.stopPropagation()">${ICO.ext}</a></div><div class="bm-body"><div class="bm-title">${e.title}</div>${noteEl}</div></div></div>`;
  }

  // ── article and newsletter: a 16:9 image, straight ──
  if (tmpl === 'article') {
    const img = e.image ? `<img class="card-article-img" src="${e.image}" alt="${e.title}" ${imgLoad()}>` : `<div class="card-article-blank"></div>`;
    return `<div class="card" data-uid="${uid}" data-type="${e.type}" ${si} onclick="openSheet(this.dataset.uid)"><div class="card-article">${img}</div></div>`;
  }

  // ── note: a paper page that opens as a page ──
  if (tmpl === 'note') {
    return `<a class="card" data-type="notes" data-uid="${uid}" href="${e.permalink}" ${si}><div class="note-card"><span class="note-card-title">${e.title}</span></div></a>`;
  }

  // ── scenes (photo-pile card, up to 4 images stacked, title on hover) ──
  if (tmpl === 'scenes') {
    const imgs = (e.images || []).slice(0, 4)
      .map((src, k) => `<img class="sc-pile-img" src="${src}" alt="" onload="if(this.naturalHeight>this.naturalWidth)this.classList.add('sc-pile-img--tall')" ${k === 0 ? imgLoad() : 'loading="lazy" decoding="async"'}>`).join('');
    return `<a class="card" data-type="scenes" href="${e.permalink}" aria-label="${e.title}" ${si}><div class="sc-pile">${imgs}</div></a>`;
  }

  // ── essay: a notebook cover, which opens as a page ──
  if (tmpl === 'essay') {
    return `<a class="card" data-type="essays" data-uid="${uid}" href="${e.permalink}" ${si}><div class="essay-card"><span class="essay-card-title">${e.title}</span></div></a>`;
  }

  // ── lifelog (life log archive — plain text paragraph, no card chrome) ──
  if (tmpl === 'lifelog') {
    return `<a class="lg-para" data-type="lifelog" href="${e.permalink}" ${si}>${e.summary || ''}</a>`;
  }

  // ── product (uses, projects, any gallery type) ────────
  if (tmpl === 'product') {
    const src     = e.image || e.cover || '';
    const img     = src ? `<img class="gc-img" src="${src}" alt="${e.title}" ${imgLoad()}>` : `<div class="gc-img-blank"></div>`;
    const rec     = isRec(e) ? `<span class="gc-rec">✦</span>` : '';
    const meta    = e.subCategory || e.year || '';
    const tagline = e.tagline ? `<span class="gc-tagline">${e.tagline}</span>` : '';
    const onClick = cfg.on_click || 'sheet';
    const extHref = e.href || e.url || '';
    let tag, attrs, extLink = '';
    if (onClick === 'external') {
      tag   = 'a';
      attrs = `href="${withRef(extHref)}" target="_blank" rel="noopener"`;
    } else if (onClick === 'page') {
      tag   = 'a';
      attrs = `href="${e.permalink || extHref}"`;
    } else {
      tag     = 'div';
      attrs   = `data-uid="${uid}" onclick="openSheet(this.dataset.uid)"`;
      extLink = extHref
        ? `<a class="gc-ext-link" href="${withRef(extHref)}" target="_blank" rel="noopener" onclick="event.stopPropagation()">${ICO.ext}</a>`
        : '';
    }
    const subcat = e.subCategory || e.category || e.genre || '';

    if (e.type === 'uses') {
      const src = e.image || '';
      const img = src ? `<img class="gc-img" src="${src}" alt="${e.title}" onload="var r=this.naturalHeight/this.naturalWidth;if(r>1.2||r<.83)this.classList.add('gc-img--off')" ${imgLoad()}>` : `<div class="gc-img-blank"></div>`;
      return `<div class="gc gc--uses" data-type="uses" data-uid="${uid}" ${si} onclick="openSheet(this.dataset.uid)"><div class="gc-img-wrap">${img}</div></div>`;
    }

    if (e.type === 'projects') {
      const lc      = floppyLabelColor(e.title);
      const desc    = e.tagline ? `<span class="floppy-tagline">${e.tagline}</span>` : '';
      const sticker = floppySticker(e);
      return `<${tag} class="floppy-card" data-type="projects" data-subcat="${subcat}" ${attrs} ${si}><div class="floppy"><div class="floppy-top"><div class="floppy-tab"></div><div class="floppy-shutter-zone"><div class="floppy-shutter"><div class="floppy-rw"></div></div></div><div class="floppy-tab"></div></div><div class="floppy-divider"></div><div class="floppy-label" style="--lc:${lc}"><div class="floppy-label-stripe"></div><div class="floppy-label-body">${sticker}<div class="floppy-name">${e.title}</div>${desc}</div></div><div class="floppy-wp-l"></div><div class="floppy-wp-r"></div></div></${tag}>`;
    }

    return `<${tag} class="gc" data-type="${e.type}" data-subcat="${subcat}" ${attrs} ${si}>${extLink}<div class="gc-img-wrap">${img}</div><div class="gc-body"><div class="gc-title-row"><span class="gc-title">${e.title}</span>${rec}</div><span class="gc-meta">${meta}</span>${tagline}</div></${tag}>`;
  }

  // ── fallback ──────────────────────────────────────────
  return `<div class="card" data-uid="${uid}" data-type="${e.type}" ${si} onclick="openSheet(this.dataset.uid)"><div class="bm-card"><div class="bm-title">${e.title}</div></div></div>`;
}

// ── Home: the latest entries, a step at a time ───────────
let shown = 0, fetching = null;
const placed = new Set();   // what is already on the page, so entries of one day never repeat or go missing
const isStepped = () => !!(typeof window.__LISTING__ !== 'undefined' && window.__LISTING__.step) && !_urlQ && !_hasUrlF;
const latestEntries = () => filteredKeys.filter(k => /^\d{4}-\d{2}$/.test(k))
  .flatMap(k => (DATA[k] || []).filter(e => entryMatches(e)).sort((a, b) => b.day - a.day));

// Puts cards at the end of the page, each into its month's column, then the arrow while there is more to show
function placeCards(track, list) {
  track.querySelector('.cv-more')?.remove();
  list.forEach((e, i) => {
    S[e.uid] = e;
    placed.add(e.uid);
    let col = track.querySelector(`.cv-month[data-month="${e._ym}"]`);
    if (!col) {
      track.insertAdjacentHTML('beforeend', `<div class="cv-month" data-month="${e._ym}"><div class="cv-label">${kFull(e._ym)}</div><div class="cv-items"></div></div>`);
      col = track.lastElementChild;
    }
    col.querySelector('.cv-items').insertAdjacentHTML('beforeend', cardHTML(e, i));
  });
  if (typeof MORE !== 'undefined' && placed.size < MORE.total) {
    track.insertAdjacentHTML('beforeend', `<button type="button" class="cv-more" aria-label="Show more" data-tip="Show more">${icon('arrow-right')}</button>`);
    track.lastElementChild.addEventListener('click', addMore);
  }
}

// All the entries, fetched once, the first time they are needed
function fetchAll() {
  fetching = fetching || fetch(MORE.url).then(r => r.json()).then(all => {
    Object.assign(DATA, all);
    Object.values(DATA).forEach(entries => entries.forEach(e => { S[e.uid] = e; }));
    markNew();
    filteredKeys = Object.keys(DATA).sort().reverse().filter(k => (DATA[k] || []).some(e => entryMatches(e)));
  }).catch(err => { fetching = null; throw err; });
  return fetching;
}

function addMore() {
  const button = document.querySelector('.cv-more');
  if (button) button.disabled = true;
  fetchAll().then(() => {
    const next = latestEntries().filter(e => !placed.has(e.uid)).slice(0, window.__LISTING__.step);
    shown += next.length;
    placeCards(document.getElementById('cvTrack'), next);
  }).catch(() => { if (button) button.disabled = false; });
}

// ── Card view (horizontal month groups) ──────────────────

// The jump. Press a group's big name (Nov '26, Analog) and a small panel opens from it. A log's groups are months, so the panel
// is two wheels, one for the year and one for the month, and the page follows them as they turn; a list's groups are shown as a table of contents.
// It is the same panel for every log and list. groups: [key, label, count].
function renderJump(groups) {
  const track = document.getElementById('cvTrack');
  document.getElementById('cvJump')?.remove();
  if (!track) return;
  track.removeEventListener('click', track._jumpClick || (() => {}));
  const byMonth = groups.length > 0 && groups.every(([k]) => /^\d{4}-\d{2}$/.test(k) || k === 'earlier');
  if (groups.length < (byMonth ? 3 : 2)) { track.classList.remove('cv-jumpable'); return; }
  track.classList.add('cv-jumpable');
  track.querySelectorAll('.cv-month[data-group] .cv-label').forEach(l => { l.setAttribute('role', 'button'); l.tabIndex = 0; });

  const have = new Set(groups.map(g => g[0]));
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const pop = document.createElement('div');
  pop.id = 'cvJump'; pop.className = 'cv-jump'; pop.hidden = true;
  pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-label', 'Go to');
  if (byMonth) {
    const years = [...new Set(groups.filter(g => g[0] !== 'earlier').map(g => g[0].slice(0, 4)))].sort().reverse();
    if (have.has('earlier')) years.push('earlier');
    pop.innerHTML = `<div class="cv-wheels"><span class="cv-wheel-band"></span>`
      + `<div class="cv-wheel" data-wheel="year" role="listbox" aria-label="Year">${years.map(y => `<button type="button" role="option" data-v="${y}">${y === 'earlier' ? 'Earlier' : y}</button>`).join('')}</div>`
      + `<div class="cv-wheel" data-wheel="month" role="listbox" aria-label="Month">${MONTHS.map((n, i) => `<button type="button" role="option" data-v="${String(i + 1).padStart(2, '0')}">${n}</button>`).join('')}</div></div>`
      ;
  } else {
    pop.innerHTML = groups.map(([k, label]) => `<a class="pt-nav-link" href="#" data-go="${k}">${label}</a>`).join('');
  }
  document.body.appendChild(pop);

  const sel = { year: '', month: '01' };
  const key = () => sel.year === 'earlier' ? 'earlier' : `${sel.year}-${sel.month}`;
  const wheel = n => pop.querySelector(`[data-wheel="${n}"]`);
  const item = w => w.querySelector('button').offsetHeight;
  const setWheel = (n, v, smooth) => {
    const w = wheel(n), btns = [...w.children];
    w.scrollTo({ top: Math.max(0, btns.findIndex(b => b.dataset.v === v)) * item(w), behavior: smooth ? 'smooth' : 'auto' });
  };
  const refresh = () => {
    pop.querySelectorAll('.cv-wheel button').forEach(b => {
      const w = b.parentElement.dataset.wheel;
      b.setAttribute('aria-selected', String(b.dataset.v === sel[w]));
      if (w === 'month') b.toggleAttribute('data-none', sel.year === 'earlier' || !have.has(`${sel.year}-${b.dataset.v}`));
    });
  };
  const close = () => { pop.hidden = true; };
  let moving = 0;   // the page moving because of the wheels is not the visitor scrolling, so it must not close the panel
  const to = (k, smooth) => {
    moving = Date.now();
    [...track.querySelectorAll('.cv-month')].find(c => c.dataset.group === k)?.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', inline: 'start', block: 'start' });
  };
  const go = k => { close(); to(k, true); };
  const place = label => {
    const r = label.getBoundingClientRect(), h = pop.offsetHeight, w = pop.offsetWidth;
    const top = isVerticalFeed() ? r.bottom + 8 : r.top - h - 8;
    pop.style.left = Math.min(Math.max(r.left, 8), innerWidth - w - 8) + 'px';
    pop.style.top = Math.min(Math.max(top, 8), innerHeight - h - 8) + 'px';
  };
  const open = label => {
    const group = label.closest('.cv-month').dataset.group;
    pop.hidden = false;
    if (byMonth) {
      sel.year = group === 'earlier' ? 'earlier' : group.slice(0, 4);
      sel.month = group === 'earlier' ? sel.month : group.slice(5);
      setWheel('year', sel.year); setWheel('month', sel.month); refresh();
    } else {
      pop.querySelectorAll('[data-go]').forEach(a => a.setAttribute('aria-current', String(a.dataset.go === group)));
    }
    place(label);
  };

  if (byMonth) {
    ['year', 'month'].forEach(n => {
      const w = wheel(n); let t;
      w.addEventListener('scroll', () => {
        clearTimeout(t);
        t = setTimeout(() => { const b = w.children[Math.min(w.children.length - 1, Math.round(w.scrollTop / item(w)))]; if (b) { sel[n] = b.dataset.v; refresh(); if (have.has(key())) to(key(), false); } }, 80);
      });
      w.addEventListener('click', e => { const b = e.target.closest('button'); if (b) { sel[n] = b.dataset.v; setWheel(n, b.dataset.v, true); refresh(); } });
    });
  } else {
    pop.addEventListener('click', e => { const a = e.target.closest('[data-go]'); if (a) { e.preventDefault(); go(a.dataset.go); } });
  }

  track._jumpClick = e => { const l = e.target.closest('.cv-label'); if (l && l.parentElement.dataset.group) open(l); };
  track.addEventListener('click', track._jumpClick);
  track.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('.cv-label[role="button"]')) open(e.target); });
  document.addEventListener('mousedown', e => { if (!pop.hidden && !pop.contains(e.target) && !e.target.closest('.cv-label')) close(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
  const scroller = isVerticalFeed() ? window : document.getElementById('cardView');
  scroller.addEventListener('scroll', () => { if (Date.now() - moving > 600) close(); }, { passive: true });
}

function activeGroupBy() {
  // The Log (card) view's grouping comes from the type's group_by in types.yaml; a mixed list (Everything) is by month.
  const unique = [...new Set(filteredKeys.flatMap(k => DATA[k] || []).map(e => e.type))];
  return unique.length === 1 ? (typeCfg(unique[0]).group_by || 'month') : 'month';
}

function buildCardView() {
  const track = document.getElementById('cvTrack');
  if (!track || (typeof window.__LISTING__ !== 'undefined' && window.__LISTING__.indexOnly)) return;
  _eagerLeft = EAGER_IMAGES;

  // A month or year page (/2026/11/, /2026/) shows its months, newest first. On a year page each month's name leads to the month;
  // a month page has no name by its cards, as the big one in the corner says it.
  const period = (typeof window.__LISTING__ !== 'undefined' && window.__LISTING__.period) || '';
  if (period) {
    const before = period === 'before';   // everything older than the archive's first year, on one page
    const columns = filteredKeys.filter(k => before ? k < window.__LISTING__.from : k.startsWith(period)).map(k => {
      const entries = (DATA[k] || []).filter(e => entryMatches(e)).sort((a, b) => b.day - a.day);
      entries.forEach(e => { S[e.uid] = e; });
      const label = k === period ? '' : before ? `<div class="cv-label">${kFull(k)}</div>` : `<a class="cv-label" href="/${k.replace('-', '/')}/">${kFull(k)}</a>`;
      return `<div class="cv-month">${label}<div class="cv-items">${entries.map((e, i) => cardHTML(e, i)).join('')}</div></div>`;
    });
    track.innerHTML = columns.join('') || `<div class="cv-empty">${emptyState()}</div>`;
    return;
  }

  // The home page shows the latest entries, a step at a time, under their month names; an arrow after the last adds the
  // next step (addMore). A filtered address (?q=...) shows all that matches.
  if (isStepped()) {
    track.innerHTML = '';
    placed.clear();
    const list = latestEntries().slice(0, shown);
    if (!list.length) { track.innerHTML = `<div class="cv-empty">${emptyState()}</div>`; return; }
    placeCards(track, list);
    return;
  }

  const groupBy = activeGroupBy();
  if (groupBy !== 'category' && groupBy !== 'month') document.getElementById('cvJump')?.remove();

  if (groupBy === 'none') {
    const entries = filteredKeys.flatMap(k =>
      (DATA[k] || []).filter(e => entryMatches(e)).sort((a, b) => b.day - a.day)
    );
    if (!entries.length) { track.innerHTML = `<div class="cv-empty">${emptyState()}</div>`; return; }
    entries.forEach(e => { S[e.uid] = e; });
    track.innerHTML = `<div class="cv-month"><div class="cv-items">${entries.map((e, i) => cardHTML(e, i)).join('')}</div></div>`;
    return;
  }

  if (groupBy === 'kind') {
    // Fixed group order (Collections, then Notes) with latest-first inside
    // each group — distinct from 'category' below, which alpha-sorts both
    // the groups and their contents (right for Uses/Bookmarks, wrong here).
    const entries = filteredKeys.flatMap(k =>
      (DATA[k] || []).filter(e => entryMatches(e)).sort((a, b) => b.day - a.day)
    );
    if (!entries.length) { track.innerHTML = `<div class="cv-empty">${emptyState()}</div>`; return; }
    entries.forEach(e => { S[e.uid] = e; });
    const groups = {};
    entries.forEach(e => {
      const g = e.category || 'Other';
      if (!groups[g]) groups[g] = [];
      groups[g].push(e);
    });
    const order = ['Collections', 'Notes'];
    const keys = Object.keys(groups).sort((a, b) => order.indexOf(a) - order.indexOf(b));
    track.innerHTML = keys.map(g => {
      const cards = groups[g].map((e, i) => cardHTML(e, i)).join('');
      return `<div class="cv-month"><div class="cv-label">${g}</div><div class="cv-items">${cards}</div></div>`;
    }).join('');
    return;
  }

  if (groupBy === 'category') {
    // A list: grouped by context. Inside a group newest first, or A to Z where the type says so (sort in types.yaml).
    const entries = filteredKeys.flatMap(k =>
      (DATA[k] || []).filter(e => entryMatches(e)).sort((a, b) => b.day - a.day)
    );
    if (!entries.length) { track.innerHTML = `<div class="cv-empty">${emptyState()}</div>`; renderJump([]); return; }
    entries.forEach(e => { S[e.uid] = e; });
    const byCat = {};
    entries.forEach(e => {
      const cat = e.subCategory || e.category || 'Other';
      if (!byCat[cat]) byCat[cat] = [];
      byCat[cat].push(e);
    });
    const names = Object.keys(byCat).sort((a, b) => a === 'Other' ? 1 : b === 'Other' ? -1 : a.localeCompare(b));
    track.innerHTML = names.map(cat => {
      const list = typeCfg(byCat[cat][0].type).sort === 'title' ? byCat[cat].sort((a, b) => (a.title || '').localeCompare(b.title || '')) : byCat[cat];
      const cards = list.map((e, i) => cardHTML(e, i)).join('');
      return `<div class="cv-month" data-group="${cat}" data-label="${cat}"><div class="cv-label">${cat}</div><div class="cv-items">${cards}</div></div>`;
    }).join('');
    renderJump(names.map(n => [n, n, byCat[n].length]));
    return;
  }

  if (groupBy === 'year') {
    const entries = filteredKeys.flatMap(k =>
      (DATA[k] || []).filter(e => entryMatches(e)).sort((a, b) => b.day - a.day)
    );
    if (!entries.length) { track.innerHTML = `<div class="cv-empty">${emptyState()}</div>`; return; }
    entries.forEach(e => { S[e.uid] = e; });
    const cutoff = new Date().getFullYear() - 4;
    const byYear = {};
    entries.forEach(e => {
      const y = parseInt(((e.date || '').match(/\d{4}/) || ['0'])[0], 10);
      const key = y <= cutoff ? `${cutoff} & Earlier` : String(y);
      if (!byYear[key]) byYear[key] = [];
      byYear[key].push(e);
    });
    const sortKey = k => k.match(/^\d{4}$/) ? parseInt(k, 10) : 0;
    track.innerHTML = Object.keys(byYear).sort((a, b) => sortKey(b) - sortKey(a)).map(y => {
      const cards = byYear[y].map((e, i) => cardHTML(e, i)).join('');
      return `<div class="cv-month"><div class="cv-label">${y}</div><div class="cv-items">${cards}</div></div>`;
    }).join('');
    return;
  }

  const CUTOFF = 2022;
  const homeLimit = (typeof window.__LISTING__ !== 'undefined' && window.__LISTING__.homeLimit) || 0;
  const isHome = !!document.getElementById('cardView')?.classList.contains('cv-home');

  const recentKeys = filteredKeys.filter(k => parseInt(k.split('-')[0], 10) > CUTOFF);
  const oldKeys    = filteredKeys.filter(k => parseInt(k.split('-')[0], 10) <= CUTOFF);

  let itemCount = 0;
  const jump = [];
  const months = recentKeys.map(key => {
    if (homeLimit && isHome && itemCount >= homeLimit) return '';
    let entries = (DATA[key] || [])
      .filter(e => entryMatches(e))
      .sort((a, b) => b.day - a.day);
    if (!entries.length) return '';
    if (homeLimit && isHome) {
      entries = entries.slice(0, homeLimit - itemCount);
    }
    itemCount += entries.length;
    entries.forEach(e => { S[e.uid] = e; });
    const cards = entries.map((e, i) => cardHTML(e, i)).join('');
    jump.push([key, kFull(key), entries.length]);
    return `<div class="cv-month" data-group="${key}" data-label="${kFull(key)}"><div class="cv-label">${kFull(key)}</div><div class="cv-items">${cards}</div></div>`;
  }).filter(Boolean);

  if (!isHome || !homeLimit) {
    const oldEntries = oldKeys.flatMap(k =>
      (DATA[k] || []).filter(e => entryMatches(e)).sort((a, b) => b.day - a.day)
    );
    if (oldEntries.length) {
      oldEntries.forEach(e => { S[e.uid] = e; });
      const cards = oldEntries.map((e, i) => cardHTML(e, i)).join('');
      jump.push(['earlier', '2022 & Earlier', oldEntries.length]);
      months.push(`<div class="cv-month" data-group="earlier" data-label="2022 & Earlier"><div class="cv-label">2022 & Earlier</div><div class="cv-items">${cards}</div></div>`);
    }
  }

  track.innerHTML = months.length
    ? months.join('')
    : `<div class="cv-empty">${emptyState()}</div>`;
  renderJump(isHome ? [] : jump);
}

// ── List view ─────────────────────────────────────────────

// A row of the Index. The quiet word at its right is the type on Everything; the Notes index needs none.
const ixWord = e => (typeof window.__LISTING__ !== 'undefined' && window.__LISTING__.type) ? '' : (typeCfg(e.type).label || '');

function listRowHTML(e) {
  S[e.uid] = e;
  const title = e.localTitle || e.title || '';
  const onClick = typeCfg(e.type).on_click || 'sheet';
  let href = null, external = false;
  if (onClick === 'external') {
    href = withRef(e.href || e.url || '');
    external = true;
  } else if (onClick === 'page') {
    href = e.permalink || (e.href ? withRef(e.href) : null);
    external = !e.permalink && !!e.href;
  }
  const ext   = external ? `<span class="l-ext">${ICO.ext}</span>` : '';
  const fresh = e._new ? '<span class="tag tag-pill tag-dot ix-new">New</span>' : '';
  const body  = `<div class="l-title"><span class="l-title-text" title="${title.replace(/"/g, '&quot;')}">${title}</span>${fresh}${ext}</div><span class="tag">${ixWord(e)}</span>`;
  const dataUid = `data-uid="${e.uid}"`;

  if (href) {
    const attrs = external ? `href="${href}" target="_blank" rel="noopener"` : `href="${href}"`;
    return `<a class="l-row" data-type="${e.type}" ${dataUid} ${attrs}>${body}</a>`;
  }
  return `<div class="l-row" data-type="${e.type}" ${dataUid} onclick="openSheet(this.dataset.uid)">${body}</div>`;
}

// Alphabetical index (the Everything list view): titles A to Z like the back of a
// book, each letter a hanging "Aa" heading, with a letter strip to jump to one.
// Items are filed under the title as shown (the local-script title when there is
// one), so Malayalam and Tamil books form their own lettered sections after Z.
const indexTitle = e => e.localTitle || e.title || '';
function indexKey(t) {
  return (t || '').trim().replace(/^[^\p{L}\p{N}]+/u, '').replace(/^(the|a|an)\s+/i, '').toLowerCase();
}
function indexLetter(t) {
  const c = Array.from(indexKey(t))[0] || '';
  if (/[a-z]/.test(c)) return c.toUpperCase();
  if (/\p{L}/u.test(c) && !/\d/.test(c)) return c;   // a letter in another script
  return '#';
}
const indexScript = l => /[\u0D00-\u0D7F]/.test(l) ? 1 : /[\u0B80-\u0BFF]/.test(l) ? 2 : 3;
const indexOrder = (a, b) => {
  const ra = a === '#' ? 0 : /^[A-Z]$/.test(a) ? 1 : 2 + indexScript(a);
  const rb = b === '#' ? 0 : /^[A-Z]$/.test(b) ? 1 : 2 + indexScript(b);
  return ra - rb || (a < b ? -1 : a > b ? 1 : 0);
};
// Grouped A to Z under a letter (Everything), or under each category's name (index_group: category in types.yaml, used by Notes)
function indexParts(entries, mode) {
  mode = mode || 'alpha';
  const coll = new Intl.Collator('en', { numeric: true });
  const byTitle = (a, b) => coll.compare(indexKey(indexTitle(a)), indexKey(indexTitle(b)));
  const rowsOf = list => list.map(listRowHTML).join('');
  const section = (list, head, id, tab, extra) =>
    `<section class="ix-sec${list.length <= 14 ? ' ix-sec--keep' : ''}${extra || ''}"><h3 class="ix-letter" id="${id}" data-tab="${tab}"><span class="ix-big${extra && extra.includes('named') ? '' : (/^[A-Z#]$/.test(head) ? '' : ' ix-big--local')}">${head}</span></h3>${rowsOf(list)}</section>`;

  if (mode === 'category') {
    const groups = {};
    entries.forEach(e => { (groups[e.subCategory || e.category || 'Other'] ||= []).push(e); });
    const names = Object.keys(groups).sort((a, b) => a === 'Other' ? 1 : b === 'Other' ? -1 : a.localeCompare(b));
    return { rail: '', cols: names.map(n => section(groups[n].sort(byTitle), n, `ix-c-${n.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`, n, ' ix-sec--named')).join('') };
  }

  const sorted = entries.slice().sort((a, b) => {
    const la = indexLetter(indexTitle(a)), lb = indexLetter(indexTitle(b));
    return indexOrder(la, lb) || byTitle(a, b);
  });
  const groups = {};
  sorted.forEach(e => { (groups[indexLetter(indexTitle(e))] ||= []).push(e); });
  const letters = Object.keys(groups).sort(indexOrder);
  const idOf = l => l === '#' ? 'ix-num' : /^[A-Z]$/.test(l) ? `ix-${l}` : `ix-u${l.codePointAt(0).toString(16)}`;
  // The letter line: only letters that have entries. Latin (# and A-Z) first, then Malayalam and Tamil letters.
  const tabFor = l => `<a class="ix-jump" href="#${idOf(l)}" data-tab="${l}">${l}</a>`;
  const latin = letters.filter(l => /^[A-Z#]$/.test(l));
  const other = letters.filter(l => !/^[A-Z#]$/.test(l));
  const rail = `<div class="ix-rail-col">${latin.map(tabFor).join('')}</div>` + (other.length ? `<div class="ix-rail-col ix-rail-col--local">${other.map(tabFor).join('')}</div>` : '');
  // One continuous run of letter sections; CSS columns flow it like a printed page. The id sits on the big
  // heading, so a jump lands on the letter itself.
  return { rail, cols: letters.map(l => section(groups[l], l, idOf(l), l, '')).join('') };
}

function buildIndex(entries, mode) {
  const p = indexParts(entries, mode);
  const rail = p.rail ? `<nav class="ix-rail" id="ixRail" aria-label="Jump to letter">${p.rail}</nav>` : '';
  // On a type's own page the line says what it searches, with a way back to all of it
  const L = typeof window.__LISTING__ !== 'undefined' ? window.__LISTING__ : null;
  const scope = L && L.type ? typeCfg(L.type).label : '';
  const back = scope ? `<a class="btn-icon ix-back" href="/everything/" aria-label="Back to Everything">${icon('back', 'icon-sm')}</a>` : '';
  const label = scope ? `Search ${scope}` : 'Search';
  const filter = scope ? '' : indexFilter(entries);
  return `<div class="ix"><div class="ix-find">${back}<input type="search" class="input-line" id="ixInput" placeholder="${label}" autocomplete="off" spellcheck="false" aria-label="${label}">${filter || `<span class="ix-found" id="ixFound">${entries.length}</span>`}</div>${rail}<div class="ix-cols" id="ixCols">${p.cols}</div></div>`;
}

// The filter beside the count (Everything only): the types in the list, in the site's own dropdown (.pt-nav, opened and
// closed by menu.js). It narrows this page; it does not go anywhere.
function indexFilter(entries) {
  const count = {};
  entries.forEach(e => { count[e.type] = (count[e.type] || 0) + 1; });
  const item = (type, name, n) => `<a class="pt-nav-link${type ? '' : ' pt-nav-link--active'}" href="#" role="menuitem" data-type="${type}" data-label="${name}">${name} <span class="mark">${n}</span></a>`;
  const types = (typeof TYPES_CFG !== 'undefined' ? TYPES_CFG : []).filter(t => count[t.id]);
  // Archive is a choice of its own: the year and month pages, which are not entries and so are never part of All
  const rows = archiveRows();
  const archive = rows.length ? item('archive', 'Archive', rows.length) : '';
  return `<div class="pt-nav ix-filter"><button type="button" class="pt-nav-toggle btn btn-ghost" aria-haspopup="true" aria-expanded="false" aria-controls="ixFilterMenu" aria-label="Filter by type"><span id="ixFilterLabel">All</span>${icon('down', 'icon-sm ix-caret')}</button><div class="pt-nav-menu" id="ixFilterMenu" role="menu" aria-hidden="true">${item('', 'All', entries.length)}${types.map(t => item(t.id, t.label, count[t.id])).join('')}${archive}</div></div>`;
}

// The Archive choice: for each year, newest first, the whole year and then its months, each leading to its page
function archiveRows() {
  const months = (window.__LISTING__ || {}).months || [];
  const earlier = (window.__LISTING__ || {}).earlier;   // one page for everything older
  const rows = [...new Set(months.map(k => k.slice(0, 4)))].flatMap(year => [
    { year, name: `All of ${year}`, find: year, url: `/${year}/` },
    ...months.filter(k => k.startsWith(year)).map(k => {
      const name = `${MONTHS[+k.slice(5) - 1]} ${year}`;
      return { year, name, find: name, url: `/${year}/${k.slice(5)}/` };
    }),
  ]);
  return earlier && earlier.url ? [...rows, { year: 'Earlier', name: earlier.name, find: earlier.name, url: earlier.url }] : rows;
}
function archiveParts(rows) {
  const years = [...new Set(rows.map(r => r.year))];
  const row = r => `<a class="l-row" href="${r.url}"><div class="l-title"><span class="l-title-text">${r.name}</span></div></a>`;
  return { rail: '', cols: years.map(y => `<section class="ix-sec ix-sec--keep ix-sec--named"><h3 class="ix-letter"><span class="ix-big">${y}</span></h3>${rows.filter(r => r.year === y).map(row).join('')}</section>`).join('') };
}

// Live search along the top line, with the filter: re-files only the entries that match both
function wireIndexSearch(entries, mode) {
  const input = document.getElementById('ixInput');
  if (!input) return;
  const match = (e, q) => [e.title, e.localTitle, e.author, e.director, e.year, e.city, e.domain].filter(Boolean).join(' ').toLowerCase().includes(q);
  let type = '';
  const refile = () => {
    const q = input.value.trim().toLowerCase();
    const archive = type === 'archive';
    const list = archive
      ? archiveRows().filter(r => r.find.toLowerCase().includes(q))
      : entries.filter(e => (!type || e.type === type) && (!q || match(e, q)));
    const p = archive ? archiveParts(list) : indexParts(list, mode);
    const rail = document.getElementById('ixRail');
    if (rail) rail.innerHTML = p.rail;
    document.getElementById('ixCols').innerHTML = p.cols || '<div class="ix-none">Nothing matches.</div>';
    const found = document.getElementById('ixFound');   // Notes only: on Everything the counts are in the filter
    if (found) found.textContent = list.length;
    updateIndexRail();
  };
  input.addEventListener('input', refile);
  const menu = document.getElementById('ixFilterMenu');
  menu?.querySelectorAll('.pt-nav-link').forEach(link => link.addEventListener('click', e => {
    e.preventDefault();
    type = link.dataset.type;
    menu.querySelectorAll('.pt-nav-link').forEach(l => l.classList.toggle('pt-nav-link--active', l === link));
    document.getElementById('ixFilterLabel').textContent = link.dataset.label;
    refile();
  }));
}

// Marks the rail tabs whose letter headings are currently on screen
let _ixRailWired = false, _ixRaf = 0;
function updateIndexRail() {
  _ixRaf = 0;
  const on = new Set();
  document.querySelectorAll('.ix-letter').forEach(h => {
    const r = h.getBoundingClientRect();
    if (r.bottom > 40 && r.top < innerHeight - 60) on.add(h.dataset.tab);
  });
  document.querySelectorAll('.ix-jump[data-tab]').forEach(a => a.classList.toggle('is-on', on.has(a.dataset.tab)));
}
function wireIndexRail() {
  if (!_ixRailWired) {
    _ixRailWired = true;
    const queue = () => { if (!_ixRaf) _ixRaf = requestAnimationFrame(updateIndexRail); };
    document.getElementById('lView').addEventListener('scroll', queue, { passive: true });
    window.addEventListener('scroll', queue, { passive: true });
  }
  updateIndexRail();
}

// A tap on a letter slides to that group without touching the URL
document.addEventListener('click', ev => {
  const j = ev.target.closest('.ix-jump[href]');
  if (!j) return;
  ev.preventDefault();
  document.querySelector(j.getAttribute('href'))?.scrollIntoView({ behavior: 'smooth', block: 'start' });
});

function buildList() {
  const lView = document.getElementById('lView');
  if (!lView) return;
  const L = typeof window.__LISTING__ !== 'undefined' ? window.__LISTING__ : null;
  const allEntries = Object.keys(DATA).flatMap(k => DATA[k]).filter(e => entryMatches(e)).sort((a, b) => b.day - a.day);
  if (!allEntries.length) { lView.innerHTML = emptyState(); return; }

  // Grouped the way the type says; A to Z otherwise
  const mode = (L && L.type && typeCfg(L.type).index_group) || 'alpha';
  lView.innerHTML = buildIndex(allEntries, mode);
  wireIndexSearch(allEntries, mode);
  wireIndexRail();
}


function openEntryByUid(uid) {
  openSheet(uid);
}

document.addEventListener('DOMContentLoaded', () => {
  // /everything/ is the Index and nothing else; Notes opens in whichever view you chose earlier in this visit (Log by
  // default); every other page has cards only
  const L = window.__LISTING__;
  if (L) viewMode = L.indexOnly ? 'list' : L.cardsOnly ? 'card' : storedView() || 'card';
  if (typeof updateFabState !== 'undefined') updateFabState();

  if (typeof window.__SELF_ENTRY__ !== 'undefined') {
    // Permalink page: only this one entry is embedded. Open its modal
    // immediately, then fetch the section's shared (cached) data file in
    // idle time to build the background list — instead of every permalink
    // shipping a full copy of the whole section's data.
    window.DATA = window.DATA || {};
    S[window.__SELF_ENTRY__.uid] = window.__SELF_ENTRY__;
    openSheet(window.__SELF_ENTRY__.uid);
    // openSheet captured window.location.href as the "previous" URL, but on a
    // direct permalink load that IS this page — closing should fall back to
    // the section list instead of re-landing on the same permalink.
    _sheetPrevUrl = '/' + window.__SELF_ENTRY__.uid.split('/')[0] + '/';
    if (window.__DATA_URL__) {
      (window.requestIdleCallback || (fn => setTimeout(fn, 0)))(() => {
        fetch(window.__DATA_URL__).then(r => r.json()).then(data => {
          window.DATA = data;
          Object.values(DATA).forEach(entries => entries.forEach(e => { S[e.uid] = e; }));
          rebuild();
          // The list feed carries no text, so keep this page's own full entry
          const self = window.__SELF_ENTRY__;
          S[self.uid] = self;
          // Its sheet was drawn when it was the only entry known, so [[links]] to other entries came out dead: draw the text again
          const body = document.querySelector('#sheetInner .modal-body');
          if (body && _sheetUid === self.uid && /\[\[/.test(self.content || '')) body.innerHTML = parseWikilinks(self.content);
        }).catch(() => {});
      });
    }
  } else if (typeof DATA !== 'undefined') {
    if (typeof LINKED !== 'undefined') LINKED.forEach(e => { S[e.uid] = e; });
    Object.values(DATA).forEach(entries => entries.forEach(e => { S[e.uid] = e; }));
    shown = (L && L.step) || 0;
    rebuild();
    // A filtered address needs every entry to search through
    if (typeof MORE !== 'undefined' && (_urlQ || _hasUrlF)) fetchAll().then(rebuild).catch(() => {});
  } else {
    return;
  }

  window.addEventListener('popstate', () => {
    if (document.getElementById('sheetOverlay')?.classList.contains('open')) {
      closeSheet(true); return;
    }
    rebuild();
  });

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      closeSheet();
      const wrap = document.getElementById('shFilter');
      if (wrap) wrap.dataset.open = 'false';
    }

    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || document.activeElement?.isContentEditable) return;
    if (document.getElementById('sheetOverlay')?.classList.contains('open')) return;

    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      const items = kbItems();
      if (!items.length) return;
      e.preventDefault();
      const dir  = (e.key === 'ArrowLeft' || e.key === 'ArrowUp') ? -1 : 1;
      const next = Math.max(0, Math.min(items.length - 1, (kbIndex === -1 ? 0 : kbIndex + dir)));
      kbSelect(items, next);
    }

    if ((e.key === 'Enter' || e.key === ' ') && kbIndex !== -1) {
      const el = kbItems()[kbIndex];
      if (el?.dataset.uid) { e.preventDefault(); openSheet(el.dataset.uid); }
    }
  });

  window.addEventListener('resize', () => {
    if (viewMode === 'card') show();
  });
});

// Runs independently of the DATA/rebuild path above — covers static pages
// that never call show()/rebuild() but still have truncatable titles.
document.addEventListener('DOMContentLoaded', updateTitleTruncation);
window.addEventListener('resize', updateTitleTruncation);



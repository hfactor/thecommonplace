# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

---

## Build & Dev

```bash
hugo server          # local dev at localhost:1313
hugo --minify        # production build → public/
python3 scripts/design-system.py   # refresh /design/ and run the design checks (see the Design section)
```

No npm, no build pipeline. Pure Hugo + vanilla JS + CSS.

**Before touching any style, read the "Design: what we are building" section below.** It says what the design is for, what finished looks like, and where each kind of value lives.

---

## Architecture Overview

Hugo static site. Hugo handles data aggregation and page generation at build time. JavaScript handles interactivity (filtering, view switching, sheet panels). CSS is token-driven with no framework.

### Directory structure

```
content/          # Markdown content per type
data/             # YAML data files (things, views, etc.)
layouts/          # Hugo templates
  _default/       # Fallback layouts (uses.html, now.html, antilibrary.html, etc.)
  partials/       # Reusable template pieces
  index.html      # Homepage
  notes/          # Notes-specific layouts
  projects/       # Projects-specific layouts
assets/
  css/            # All styles, loaded as bundle
  js/             # All scripts, loaded as bundle
  img/            # Static images
```

---

## Content Types

### Reading (`content/reading/`)
Markdown files, one per book/item read.

| Field | Type | Notes |
|---|---|---|
| `title` | string | Required |
| `localTitle` | string | Optional, e.g. Malayalam title |
| `author` | string | |
| `date` | date | Publish/finish date |
| `language` | string | English, Malayalam, etc. |
| `genre` | string | Fiction, Non-Fiction, Comics, Memoir, etc. |
| `recommended` | bool/string | `true` or `"yes"` — shows ✦ badge |
| `image` | URL | Cover image |
| `link` | URL | External link (Amazon etc.) |
| `status` | string | `"reading"` = currently reading (shown on /now) |

### Bookmarks (`content/bookmarks/`)
Markdown files. Body = summary/notes.

| Field | Type | Notes |
|---|---|---|
| `title` | string | |
| `domain` | string | Optional, extracted from href if missing |
| `href` | URL | The bookmarked URL |
| `date` | date | |

### Notes (`content/notes/`)
Markdown files, written in Obsidian. Supports `[[wikilinks]]` syntax.

| Field | Notes |
|---|---|
| `title` | |
| `date` | |
| `pinned` | Pinned notes bubble to top of list |

Folder structure controls visibility:
- `00-Inbox/` — excluded from build (ignored in config.toml)
- `20-Outbox/` — published
- `30-Log/` — excluded
- `40-Private/` — excluded

### Projects (`content/projects/`)
Markdown files. `render = true` — publicly visible.

| Field | Notes |
|---|---|
| `title` | |
| `date` | Year |
| `href` | External link (optional) |
| `tagline` | One-liner for floppy label |
| `category` | e.g. Craft, Tool |
| `collaborators` | List of `{name, github}` — avatar fetched from GitHub |

No `cover` field — images are placed directly in markdown content body.
Cards render as skeuomorphic floppy disks (CSS-only, no image assets). Label stripe color is deterministic from title hash.

### Things / Uses (`data/things.yaml`)
YAML-driven, not markdown content files.

| Field | Notes |
|---|---|
| `title` | |
| `subCategory` | Brewing / Analog / Carry / Audio / Device / Other |
| `date` | When added |
| `href` | Product link |
| `image` | Product image URL |
| `note` | Short description, shown on hover |

---

## Data Files

| File | Used by |
|---|---|
| `data/types.yaml` | Type system config — drives Explore panel, card rendering, and list routing |
| `data/things.yaml` | `/uses` page |
| `data/pages.yaml` | Static pages listed in the Index view |
| `data/captions.yaml` | The line under a page's name in the Log (`/reading`), by type id, `everything` or `new`; short and personal, one or two lines, like a sentence from a notebook |
| `data/lists.yaml` | The Lists type (`/lists`, a type page: cards in Log with no grouping, A to Z in Index; on Everything only in the Index, labelled Lists, never in its Log; not in the bar menu) and the Popular Searches in Cmd+K. `kind: page` is a page that is a list (Personal Websites, Post Cards, Antilibrary); `kind: view` is a saved filter of a section (the address carries the filter) |
| `data/uxfoss.yml` | `/uxfoss` page |
| `data/colophon.yaml` | `/colophon` page |

---

## Key Layouts

### The two views: Index and Log
Every listing page (`/everything/`, `/new/` and each type's page: Reading, Bookmarks, Projects, Scenes, Uses) is drawn in the browser from `DATA`, in one of two views. The choice is remembered across pages (`sessionStorage['view']` = `index` or `log`; every new visit opens in Log). Internally `viewMode` is `'list'` (Index) or `'card'` (Log).
- **Log** (`cView`): cards, newest first, grouped by `group_by` (month by default). Horizontal scroll on phones, columns on desktop.
- **Index** (`lView`): A to Z list under big ghost letters, with a search line and a letter rail. Grouped by `index_group`. Search exists only here (⌘K focuses it).
- Server side the section pages draw no cards. `layouts/partials/section-page.html` outputs an empty shell plus a hidden `<nav class="entry-links">` of links (crawlable, and shown without JS). Each entry's own page stays server-rendered.
- `layouts/new/list.html` is the New entries page. "New" means dated within 25 days before the build (`NEW_SINCE` / `NEW_UNTIL`). It is the last item in the Everything dropdown, with a count.
- Static pages (About, Colophon, Now, UXFOSS) are listed in `data/pages.yaml` and appear in the Index only, never in Log. Pages that are themselves lists (Antilibrary, Personal Websites, Post Cards) live under `/lists` instead, from `data/lists.yaml`.

### `layouts/partials/page-data.html`
Critical partial. Aggregates all reading + bookmark entries, groups them by month (YYYY-MM), and injects as a JS constant:
```js
const DATA = { "2026-05": [ { uid, type, day, title, ... }, ... ], ... }
```
This is the data bridge between Hugo and JavaScript.

### `layouts/partials/views-data.html`
Injects two JS constants from `data/types.yaml`:
- `TYPES_CFG` — full type config array (id, label, card_template, on_click, group_by, index_group, in_everything)
- `VIEWS_CFG` — filtered to `in_everything: true` types + the "Everything" entry; used by `search.js` to build the Explore panel

### `layouts/partials/sheet.html`
The slide-in side panel. Used for reading and bookmark detail views. Rendered empty in HTML; content is injected by `sheet.js` when a card is clicked.

### `layouts/_default/uses.html`
Gallery grid layout for `/uses`. Reads from `hugo.Data.things`, builds category filter buttons from the active categories found in data, renders cards. Filter is pure JS (toggles `hidden` attribute).

### Antilibrary (`/antilibrary`)
A public list of things to read, watch or listen to, mostly recommended by visitors. Layout: `layouts/_default/antilibrary.html`; behaviour: `assets/js/antilibrary.js`; styles: the antilibrary block in `panel.css`; icons: `partials/al-icon.html` (status) and `partials/al-kind-icon.html` (type).

- **One source: a Google Sheet** behind an Apps Script web app (`scripts/antilibrary-apps-script.gs.js`). Visitors add entries through the form; you edit status and links in the Sheet. Deploy the script and paste the `/exec` URL (or just the deployment ID) into `ANTILIBRARY_DEPLOYMENT` in `antilibrary.js`. Until it's set the list is empty and the form says adding isn't switched on yet. The page renders client-side; there is no build-time data.
- **Types:** Book, Film/Series, Link, Other. The form's fields change with the type; Link needs a link, every other type can carry an optional one.
- **Status** (per entry, not a filter): `suggested` → `collected` → `completed`. Set it in the Sheet. In the Sheet, `link` is the visitor's own link and goes on their name (for the Link type it's the recommended page, so it goes on the title), and `found` is `yes` or blank: `yes` makes the line read "Found through …" instead of "Recommended by …" (for things you came across yourself); `url` is your own page about it (a site path or an http(s) address): once the entry is `completed` it turns the title into a link, with the site's external-link arrow.

### `layouts/projects/list.html`
Gallery grid for `/projects`. Reads Hugo pages sorted by `order` param. Same visual grid as uses.

---

## JavaScript Files (`assets/js/`)

| File | Responsibility |
|---|---|
| `main.js` | Renders cards/columns/list from DATA; handles view switching; rebuild on filter change |
| `search.js` | Filter pills, recommended toggle, search query, URL sync with History API |
| `sheet.js` | Side panel open/close, renders reading/bookmark detail, parses wikilinks |
| `notes.js` | Notes index navigation and pinned sorting |
| `panel.js` | Notes side panel (different from sheet — used within notes section) |
| `theme.js` | Dark/light mode toggle, persists to localStorage |

All JS is concatenated and minified into a single bundle via Hugo Pipes in `baseof.html`.

### Data flow
```
Hugo (views-data.html) → TYPES_CFG + VIEWS_CFG injected into HTML
Hugo (page-data.html)  → DATA = { "YYYY-MM": [{uid, type, ...}] } injected into HTML
→ main.js reads DATA
→ search.js filters it; Explore panel built from VIEWS_CFG
→ main.js renders entries: typeCfg(e.type) → card_template → named render fn
→ click → on_click: "sheet" → sheet.js | "external" → new tab | "page" → navigate
```

### Filter logic
```
entryMatches(e) =
  activeFilter(e)          // type pill: all / reading / bookmarks
  AND (NOT recOnly OR e.recommended)
  AND (NOT searchQuery OR title/author/domain includes query)
```
URL reflects active state: `/reading/`, `/bookmarks/`, `/everything/`, etc. History API keeps back button working.

---

## Design: what we are building

### The beliefs behind every choice
1. **Personal website.** This is one person's corner of the internet, not a product and not a template. It should feel made by someone.
2. **Readability first, and the mobile experience.** The words come first. Most people read on a phone, so the phone is where every page has to work well.
3. **Celebrate the content type.** A book, a bookmark, a project, a scene and a note are different things, so each has its own design. Books look like books, projects look like floppy disks, scenes look like a stack of photos. Respect what a thing is (an Indian post card keeps its shape) and never redesign one without being asked.
4. **Let the design change with the context.** Things that are alike do not have to be identical. A tag in a list and a tag in a dialog are cousins. A few shared values give them a family resemblance, and each place decides the rest.
5. **Scalable.** A few more content types tomorrow, or a hundred more notes, should work the same way without redoing the design.

### The end state (what "done" means)
The design is finished when all of this is true, and `scripts/design-system.py` checks most of it:
- **One small system.** Every value on every page (colour, text size, spacing, radius, shadow, motion, opacity, line weight) comes from a token in `tokens.css`, and every repeated part (button, field, tag, heading, paragraph) comes from a recipe in `components.css`. There is no raw colour, font size, radius, padding or duration written in a rule.
- **Content types keep their own character.** What belongs to one thing (a book's 3D, the floppy's colours, the post card's paper) lives with that thing, in `objects.css` or in that thing's own block, and is named as local. Nothing outside it reaches for it.
- **Nothing unused and nothing missing.** If it exists in the CSS it is listed on `/design/`. If it is not used anywhere, it is deleted.
- **Both themes and the phone work.** Light and dark carry the same meaning in every colour (a physical object like the floppy does not swap). One phone breakpoint. No text below 12px, with one exception: the three small keys printed on a coffee label (REGION, DATE, WEB) use `--text-micro` (10px), and nothing else may.
- **A new type is cheap.** Adding a type means adding data and, if it needs its own look, one small block of its own CSS built from the tokens. It never means changing the system.

### Three layers
1. **Global system** (`tokens.css` and `components.css`). Used by every page, same meaning everywhere.
2. **Local, by content type or object** (`objects.css`, plus a type's own block in `cards.css`, `panel.css` and so on). The look of one thing. Allowed to differ, by belief 3 and 4.
3. **Pages** (`layout.css`, `header.css`, `list.css`, `sheet.css`, `home.css` and the rest). They place parts (width, grid, position) and never restyle a global part.

**Where does a new value go?** If two different content types or pages need it for the same meaning, it is global. If it defines how one content type looks, it is local to that type and is named by what it is used as, not by the page. If a place needs a slightly different version of a global part, give it a variant of that part, not a copy.

### The tokens and recipes (all in `tokens.css` and `components.css`)
- **Colour.** Every colour token is `--color-{what it is used as}`. Global, nine plus two overlays, two themes: `--color-bg`, `--color-surface`, `--color-text`, `--color-text-muted`, `--color-border`, `--color-accent`, `--color-accent-soft`, `--color-recommend`, `--color-overlay`, `--color-shade` (a softer one is mixed with `color-mix`), `--color-shade-light`. Local, in `objects.css`: paper (`--color-paper`, `--color-paper-white`), the notebook cover (`--color-cover`), the floppy's fixed palette (`--color-floppy-*`, including six label stripes), the post card (`--color-card-stock*`, `--color-stamp`) and the window dots (`--color-dot-*`). A darker or lighter version of a colour is mixed, never added. A raw colour is written only in those two files.
- **Type.** Four steps and a display size, never a raw size. `--text-xs` 12 (tags, captions, the smallest), `--text-sm` 14, `--text-base` 16, `--text-lg` 20 (headings), `--text-jumbo` (the watermark only). Typefaces `--font` (Public Sans), `--font-display` (Bricolage Grotesque), `--font-malayalam` (Manjari, the fallback in both stacks), `--font-mono`, `--font-serif`. Weights `--weight-normal` 400 and `--weight-semibold` 500. Letter spacing `--tracking-display`, `-tight`, `-wide`. Line height `--lh-display` 1.2, `--lh-tight` 1.35, `--lh-normal` 1.5 (the page default), `--lh-relaxed` 1.6, `--lh-prose` 1.75.
- **Headings** in content (inside `.sp-text`): h1, h2 and h3 are 20px, h4 is 16px, h5 is 14px, h6 is 12px in capitals. All semibold, display face. One recipe, `.title`, sets the face, weight and tracking.
- **Spacing.** A 4px grid with one half step: `--space-half` 2, then 4, 8, 12, 16, 24, 32, 40, 48, 64 as `--space-1` to `--space-16`. Padding, margin and gap use only these (a hairline `1px` or `0` is the exception). `--clear-bar` is the room under a page so the bar never covers the last line.
- **Lines.** `--line` 1px (a hairline) and `--line-strong` 2px (a rule that should be seen).
- **Radius.** `--r-xxs` 2 (paper edges), `--r-sm` 8 (controls), `--r` 12 (panels), `--r-round` (pills and circles).
- **Shadow.** Four elevations, 1 rest, 2 raised, 3 floating (menus, the bar), 4 overlay (dialogs, sheets). Light falls from the upper right, so shadows fall to the lower left. A book's 3D is the book's own property in `cards.css`, not a token.
- **Motion.** `--duration-ui` 0.2s (every change in the interface) and `--duration-page` 0.9s (a page arriving). Curves `--ease-ui` and `--ease-arrive` (dialogs and tooltips). The loading skeleton is the one loop.
- **Opacity.** `--opacity-faint` 0.4 and `--opacity-muted` 0.6. The watermark has its own `--ghost-opacity`, stronger in dark.
- **Layout and layers.** `--content-w`, `--ftr-h`, `--page-top`, icon sizes `--size-icon` 16, `--size-badge` 20, `--size-control` 32, and three layers `--z-page`, `--z-dialog`, `--z-sheet`.
- **Screen sizes.** Phone is `max-width: 639px` and everything else is 640 and up. The bar has one extra step, narrow phone `max-width: 479px`. A media query cannot read a variable, so these are written out. A component changes its layout on a phone rather than shrinking its text.
- **Components** (`components.css`). Buttons `.btn` plus `.btn-primary` and `.btn-secondary` (one size, 14px, a filled action), `.btn-ghost`, `.btn-link`; icon buttons `.btn-icon` and `.btn-icon-round`; `.input` and `.input-line`; `.tag`, `.tag-pill`, `.tag-dot`, `.tag-quiet`, `.tag-rec`; `.mark` and `.mark-rec`; heading `.title`; text `.text`, `.text-short`, `.text-small`; `.honeypot`. A focus ring (`:focus-visible`) is global, for keyboard users. Dialogs are `.work-modal-backdrop` > `.work-modal` with the `.wm-*` parts, used by Work, Post Cards and Contact.

### Icons (one set, one style)
Every icon is defined once in `data/icons.json` on a 16 by 16 grid and drawn by `.icon` in `components.css`: a 1.5px line (kept at 1.5px at any size), round ends, no fill, the colour of the text around it. Two sizes, 16 and small (`icon-sm`, 12px, `--size-icon-sm`). Templates draw one with `{{ partial "icon.html" (dict "name" "ext" "class" "icon-sm") }}`; scripts with `icon('ext', 'icon-sm')` (`ICO.ext` is the external-link arrow). Do not write an `<svg>` icon inline; the design script counts these and should stay at zero. A toggle (the section menu, the Personal Websites filter, the Antilibrary heading on a phone) shows `+` while closed and `−` while open: draw it with `partials/icon-toggle.html`, which follows `aria-expanded` on its button. To add an icon, add its paths to `data/icons.json`. Three drawings are not icons and stay where they are: the link scribble (the hand-drawn underline on home links), the notebook tab shape (behind the "Part of ..." tag on a note) and the recommended ribbon on cards.

The bar's view button carries a one-time nudge, "FULL INDEX" drawn as one SVG (`assets/img/full-index-hint.svg`: the letters are outlines of Architects Daughter, an OFL font, turned into paths, so no font is loaded; plus a soft curved arrow), shown in Log view for a few seconds once per visit (`showIndexHint` in `theme.js`).

### Article (Rough Notes)
A type for the article series: a podcast and an article for Mathrubhumi, in Malayalam. **Article** (`content/article/`, address `/article/`): one file per episode, `rough-notes-01-name.md`, with `title`, `date`, `series` (Rough Notes), `language` (Malayalam), `image`, `podcast` (link) and `link` (the article's link), and the full text and images of the article in the body. The card is a 16:9 image, straight (no rotation), with a shadow that deepens on hover; it opens a sheet with the image, the series paragraph (the body of `content/article/_index.md`, the same on every card) and two buttons, Listen and Read. The stored page (`/article/rough-notes-01-name/`) is private for now: `noindex` and out of the sitemap through the cascade in `_index.md`, out of the feeds, and linked from nowhere (the data uses the file's unique id, so the name stays out of the page). It is not password-protected. The label in Everything is Article.

### Sheets and dialogs (one pattern each)
- **Content sheets** (Reading, Bookmarks, Uses) open in the one `#sheetOverlay`, built in `assets/js/sheet.js`; Reading and Bookmark pages repeat the same markup server side (`layouts/reading/single.html`, `layouts/bookmarks/single.html`). Every sheet reads **Title, Tags, Content, then a foot**. The foot (`.modal-foot`) holds one `.btn-primary` on the left ("View book", "Visit page", "View product", made by `sheetAction()`) and the date on the right. No type badge. Titles are plain text, never links; the cover or product image may link. The look of the object (the book's cover, the bookmark's browser bar, the Uses tile at 50:50) stays with that type.
- **Dialogs** (Work, Post Cards, Contact) are `.work-modal-backdrop` > `.work-modal` with the `.wm-*` parts.
- **A new sheet** follows the same order and the same foot. A new dialog uses the dialog parts.
- **Index rows with a link** (Uses, Bookmarks): a row opens its sheet; the right side of the row (30% to 55%) is its own link to the page, drawn as the row's quiet tag (`.ix-link`). Reading shows its sub category, Projects and Scenes month and year.

### Cinema and Coffee
Two types like Reading. **Cinema** (`content/cinema/`, shown on the site as "Watching"): `title`, `language`, `year`, `director`, `recommended`, `date`, `image` (the poster), `link`; card template `poster`, a poster pasted on a wall: stuck, so it never lifts or turns, and it hangs straight (the sheet shows it plain, with none of the paste); it has no frame and no shadow, and the paste shows as a gentle bend in the paper and one or two faint creases at a different place on each poster. **Coffee Roasters** (`content/coffee/`, address `/coffee/`; the bar's button says "Coffee" on a phone, from `short` in `data/types.yaml`): `title`, `city`, `country`, `recommended`, `date`, `link`, and an optional `image`. The card is a bag label set like the roasters' own: a long landscape label (320 by 137px, 7 to 3), the same size for every roaster, with a generous margin all round so it reads as print. It is a ruled table in condensed capitals (the display face at 75% width), flat colour and dark ink, no texture, with small type: the name 16px (down to 12px when long), the values 14px and the keys 10px (`--text-micro`). Row one is the name (set smaller when it is long, so the label never grows) and the region (the city) with a vertical rule between; row two is the date, row three the website; the keys REGION, DATE and WEB are tiny and faint and the values line up. It floats: its shadow falls to the lower right, this object's own (the rest of the site's fall to the lower left), and the site's Recommended ribbon sits inside it at the top right so it moves with the label on hover. Three colours in all, a blue, a brown and a green (`objects.css`, no yellow, so the ribbon always shows), given by the roaster's place in the alphabet so neighbours differ. The sheet never shows the label: it shows the roaster's optional `image` (a cover, logo or photo) in a left column, and is text only when there is none. Both open in the shared sheet (title, tags, text, link and date). A type stays out of the bar's section menu until it has an entry. Both sections start empty: to see the design before you have entries, add a few and delete them afterwards.

### The bottom bar
Built from data, so it has no per-page code. `layouts/partials/site-footer.html` draws it: the logo, the section menu (Everything, every type with `in_dropdown` in `data/types.yaml`, New entries), then the links and the Connect menu from `data/nav.yaml`, then the theme and view buttons. Each dropdown is drawn by `partials/bar-menu.html`. The counts come from `partials/nav-counts.html`, worked out once per build. Every dropdown on the site (`.pt-nav`) opens and closes through one script, `assets/js/menu.js`. The Contact dialog is `partials/contact-dialog.html` with `assets/js/contact.js`; any link to `#contact` opens it. To add a link or a menu entry, edit `data/nav.yaml`. On a phone (479px and narrower) the words are 12px, and Connect shows as a speech-bubble icon (`icon` in `nav.yaml`) instead of the word, which leaves room for the logo; the Connect, theme and view icons are then one size (16px in a 24px-wide button) so they read as a set.

### Pages
Every static page (About, Colophon, Now, UXFOSS and the list pages) opens with the one `partials/page-head.html`: the page's name big and faint in the top left corner of the screen (`.cv-title`, written as a path like `/About`, scrolling away with the page; the real `h1` stays for readers), an optional "Updated" line, then the intro text. The first block after it is always 32px below. Work has its own header on purpose. What follows the head is the page's own (a form, a list, a grid), built from the shared `al-*` list parts where it is a list.
`/design/` lists every static page and section as links (from `data/pages.yaml` and `data/types.yaml`, plus Work and 404 by hand). A new page goes in `data/pages.yaml` and then appears there and in the Index.

### How to check, and how to extend
- Run `python3 scripts/design-system.py`. It discovers every token, local variable and shared class from the CSS, searches the CSS, templates, scripts and content for where each is used, prints anything unused, and runs the checks (raw colours, font sizes, radii, spacing, letter spacing, line height, opacity, inline typefaces, inline styles, extra breakpoints). All checks should stay at zero.
- Look at `/design/` while `hugo server` runs. It is plain tiles drawn with the live stylesheet, a fixed side list and a short review part. It is not built in production at all (`config/production/config.toml`), so the live address is a 404; it is also marked noindex and kept out of the sitemap. Its data is `data/designsystem.json` and `data/designreview.json`, written by the script.
- Adding a content type or a new look: see "Type System" below for the data side. For the look, build it from tokens, keep any colours that belong only to it in `objects.css`, add a recipe to `components.css` only if two places need it, and run the script.

### Link and hover conventions
- Nav and content links: `--color-text-muted` default, `--color-text` on hover.
- Inline text links: `--color-text` with `--color-accent-soft` behind, `--color-accent` on hover.
- Filled buttons soften slightly on hover and never change colour. Log cards deepen their shadow, and the book and the Coffee Roasters label do not move upward (a centred set looks wrong with things rising): the book leans a little further and the label grows slightly from its centre. Index rows turn into a dark cell.
- No underline on any link.

### File breakdown
| File | Covers |
|---|---|
| `tokens.css` | Every global token, light and dark |
| `objects.css` | Colours that belong to one object (paper, cover, floppy, post card, window dots) |
| `components.css` | The shared parts and recipes: button, input, tag, mark, heading, text, icon button, focus |
| `layout.css` | Base layout, app shell, column structure |
| `header.css` | The bar and its menus, search, notes navigation |
| `cards.css` | The Log cards (book, bookmark, scenes stack, uses, floppy, notebook, torn card) |
| `panel.css` | Content pages, notes, colophon, antilibrary, post cards, now |
| `sheet.css` | The side sheet and the search overlay |
| `list.css` | The Index view |
| `home.css`, `work.css`, `stickers.css`, `animations.css` | The home page, the Work page and its dialogs, stickers, shared animations |

---

## Config (`config.toml`)

```toml
[params.sections.{name}]
  render = true/false   # controls whether section is built and linked
```

Current state:
- `notes`, `reading`, `uses`, `projects` → `render = true`
- `bookmarks`, `things` → `render = false`

`disableKinds = ["taxonomy", "term"]` — no tag/category pages generated.

Ignored content (excluded from build):
```toml
ignoreFiles = [
  "/content/notes/00-Inbox/.*",
  "/content/notes/30-Log/.*",
  "/content/notes/40-Private/.*",
  ...
]
```

---

## Type System (`data/types.yaml`)

Each entry drives rendering end-to-end. Fields:

| Field | Values | Effect |
|---|---|---|
| `id` | slug string | URL + filter key |
| `label` | string | Explore panel label |
| `in_everything` | bool | Whether it appears in Explore dropdown |
| `card_template` | `book` \| `browser` \| `product` | Which named render function in `cardHTML()` |
| `on_click` | `sheet` \| `external` \| `page` | Click behaviour for cards and list rows |
| `group_by` | `month` \| `year` \| `category` \| `kind` \| `none` | Log view grouping |
| `index_group` | `alpha` (default) \| `category` \| `none` | Index view grouping: A to Z letters, by category, or one flat run |
| `in_dropdown` | bool | Whether the type is offered in the Everything dropdown |

**Adding a new type** (e.g. cinema):
1. Add entry to `data/types.yaml` with the right `card_template` and `on_click`
2. Add data file or content section with entries (each entry needs `type: cinema`)
3. Add loading block in `page-data.html` for the new data source
4. Create `content/cinema/_index.md` with `layout: listing` frontmatter
5. If the card visuals differ enough to need a new template, add a named branch in `cardHTML()` and the matching CSS

No JS changes needed for routing — `typeCfg()` resolves config at runtime from `TYPES_CFG`.

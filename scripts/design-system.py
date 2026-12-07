#!/usr/bin/env python3
"""Checks the design system and writes its full inventory to data/designsystem.json, and prints the checks.

Nothing here is a hand-kept list. Every token is discovered from tokens.css and objects.css, every local variable from the
other stylesheets, every shared class from components.css and the dialog classes. "Used in" is found by searching the
CSS, templates, scripts and content. Anything with no use is marked UNUSED and the run prints it, so it can be deleted.

    python3 scripts/design-system.py
"""
import glob, html, json, os, re, collections, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)

CSS = {f: open(f).read() for f in sorted(glob.glob('assets/css/*.css'))}
OTHER = {f: open(f).read() for f in sorted(
    glob.glob('layouts/**/*.html', recursive=True) + glob.glob('assets/js/*.js') + glob.glob('content/**/*.md', recursive=True) + ['data/icons.json'])}

PAGES = {
    'layouts/partials/blocks/antilibrary.html': 'Antilibrary', 'assets/js/antilibrary.js': 'Antilibrary',
    'layouts/partials/blocks/postcards.html': 'Post Cards', 'layouts/work/list.html': 'Work',
    'layouts/partials/site-footer.html': 'Contact dialog and menus (every page)', 'data/icons.json': 'The icon set',
    'assets/js/main.js': 'Index and Log views', 'assets/js/sheet.js': 'Sheets', 'assets/js/search.js': 'Search',
    'assets/js/theme.js': 'Bar and theme', 'assets/js/notes.js': 'Notes',
}


def strip_comments(t):
    return re.sub(r'/\*.*?\*/', '', t, flags=re.S)


def rules():
    out = []
    for f, t in CSS.items():
        t = strip_comments(t)
        for m in re.finditer(r'([^{}]+)\{([^{}]*)\}', t):
            out.append((f, ' '.join(m.group(1).split()), m.group(2)))
    return out


RULES = rules()
ESC = html.escape


# ── custom properties ──────────────────────────────────────────────────────────────────────────────────────────
def definitions():
    """name -> list of (file, selector, value, comment) in file order."""
    defs = collections.OrderedDict()
    for f, t in CSS.items():
        t = re.sub(r'/\*.*?\*/', lambda m: m.group(0).replace('{', '(').replace('}', ')'), t, flags=re.S)   # braces inside comments
        for rm in re.finditer(r'([^{}]+)\{([^{}]*)\}', t):
            sel = ' '.join(re.sub(r'/\*.*?\*/', '', rm.group(1), flags=re.S).split())
            for dm in re.finditer(r'(--[\w-]+)\s*:\s*([^;]+);(?:[ \t]*/\*\s*(.*?)\s*\*/)?', rm.group(2)):
                defs.setdefault(dm.group(1), []).append((f, sel, ' '.join(dm.group(2).split()), dm.group(3) or ''))
    return defs


DEFS = definitions()
for f, t in OTHER.items():              # variables set from templates or scripts
    for m in re.finditer(r"""['"`(](--[\w-]+)""", t):
        pass


def token_uses(name):
    pat = re.compile(r'var\(\s*' + re.escape(name) + r'(?![\w-])')
    uses = []
    for f, sel, body in RULES:
        if pat.search(body):
            s = sel.split(',')[0].strip()
            uses.append(s if s not in (':root',) else f':root ({os.path.basename(f)})')
    files = []
    prefix = re.sub(r'\d+$', '', name)       # a token built in a script as var(--prefix-${n})
    for f, t in OTHER.items():
        if re.search(re.escape(name) + r'(?![\w-])', t) or (prefix != name and re.search(re.escape(prefix) + r'\$\{', t)):
            files.append(os.path.basename(f))
    return uses, files


def fmt_uses(uses, files, limit=7):
    seen, rows = set(), []
    for s in uses:
        if s not in seen:
            seen.add(s); rows.append(s)
    if not rows and not files:
        return '<span class="gone">UNUSED</span>', 0
    shown = ', '.join(f'<code>{ESC(s)}</code>' for s in rows[:limit])
    more = f' <span class="none">+{len(rows) - limit} more</span>' if len(rows) > limit else ''
    extra = (' ' if rows else '') + (f'<span class="none">in {ESC(", ".join(files))}</span>' if files else '')
    return f'<b>{len(rows) + len(files)}</b> {shown}{more}{extra}', len(rows) + len(files)


def values_of(name):
    out = []
    for f, sel, val, c in DEFS.get(name, []):
        label = None
        if 'chalk' in sel: label = 'light'
        elif 'ink' in sel: label = 'dark'
        out.append((label, val, f, sel))
    return out


def fmt_values(name):
    vs = values_of(name)
    if not vs:
        return '<span class="none">set from script</span>'
    if len(vs) == 1:
        label, val, f, sel = vs[0]
        where = '' if f.endswith(('tokens.css', 'objects.css')) and sel == ':root' else f'<br><span class="none">{ESC(os.path.basename(f))}: {ESC(sel[:50])}</span>'
        return f'<code>{ESC(val)}</code>{where}'
    return '<br>'.join(f'{l or "all"} <code>{ESC(v)}</code>' for l, v, f, s in vs)


def comment_of(name):
    for f, sel, val, c in DEFS.get(name, []):
        if c: return c
    return ''


# ── samples ────────────────────────────────────────────────────────────────────────────────────────────────────
def sample(name):
    v = values_of(name)
    val = v[0][1] if v else ''
    if name.startswith('--text-'):
        if 'jumbo' in name:
            return '<span style="font-size:var(--text-jumbo);line-height:1">Aa</span>'
        return f'<span style="font-size:var({name});line-height:1.1">Aa</span>'
    if name.startswith('--space-'):
        return f'<i style="display:block;height:12px;width:var({name});background:var(--color-text);border-radius:2px"></i>'
    if name.startswith('--r'):
        return f'<i class="sq" style="border-radius:var({name})"></i>' if name != '--ring' else ''
    if name.startswith('--shadow-'):
        return f'<i class="sq" style="box-shadow:var({name});border-color:transparent"></i>'
    if name.startswith('--duration-'):
        return f'<div class="dur" style="transition:transform var({name}) var(--ease-ui)"></div>'
    if name.startswith('--ease-'):
        return f'<div class="dur" style="transition:transform var(--duration-ui) var({name})"></div>'
    if name.startswith('--color-') or re.match(r'^(#|rgb)', val) or val.startswith('color-mix'):
        return f'<i class="sw" style="background:var({name})"></i>'
    if name == '--font-malayalam':
        return '<span style="font-family:var(--font-malayalam);font-size:var(--text-lg);line-height:1.3">മലയാളം<br>ഇതൊരു ഉദാഹരണമാണ്</span>'
    if name == '--font':
        return '<span style="font-family:var(--font);font-size:var(--text-lg);line-height:1.3">The quick brown fox<br>മലയാളം</span>'
    if name.startswith('--font'):
        return f'<span style="font-family:var({name});font-size:var(--text-lg);line-height:1.3">The quick brown fox</span>'
    if name.startswith('--tracking-'):
        return f'<span style="letter-spacing:var({name});font-size:var(--text-lg);font-family:var(--font-display);font-weight:var(--weight-semibold)">Aa Bb</span>'
    if name == '--ghost-opacity':
        return '<span style="opacity:var(--ghost-opacity);font-size:var(--text-jumbo);font-family:var(--font-display);font-weight:var(--weight-semibold)">Aa</span>'
    if name.startswith('--lh-'):
        return f'<span style="line-height:var({name});font-size:var(--text-sm);display:block">Two lines<br>of text</span>'
    if name.startswith('--weight-'):
        return f'<span style="font-weight:var({name})">The quick brown fox</span>'
    return ''


# ── token sections (discovered) ────────────────────────────────────────────────────────────────────────────────
def in_file(name, tail):
    return any(f.endswith(tail) for f, *_ in DEFS.get(name, []))


GROUPS = [
    ('fonts', 'Fonts', 'Two typefaces. Sora is for titles and the big display type. Work Sans is for everything we read. Manjari steps in behind both for Malayalam.', lambda n: n.startswith('--font')),
    ('weights', 'Weights', 'The two weights.', lambda n: n.startswith('--weight-')),
    ('leading', 'Line heights', 'The three line heights.', lambda n: n.startswith('--lh-')),
    ('type', 'Type', 'Six steps and two display sizes. No other font size is written anywhere, in CSS, templates or scripts.',
     lambda n: n.startswith(('--text-', '--ghost-opacity', '--tracking-'))),
    ('spacing', 'Spacing', 'A 4px grid with one half step. Padding, margin and gap use only these. Anything else is a width, a height or a position.',
     lambda n: n.startswith('--space-')),
    ('radius', 'Radius', 'Four values.', lambda n: re.match(r'^--r(-|$)', n) is not None),
    ('shadow', 'Shadow', "Three elevations. A book's 3D (leaves of paper, cast shadow, page edge, spine, tilt) is the book's own, not a token: see .card-cover in cards.css.",
     lambda n: n.startswith('--shadow-')),
    ('motion', 'Motion', 'Named by what moves. Hover a bar.', lambda n: n.startswith(('--duration-', '--ease-'))),
    ('opacity', 'Opacity', 'Two values, for things that are dimmed.', lambda n: n.startswith('--opacity-')),
    ('layout', 'Layout and layers', 'The reading column, the bar height, the room above and below a page, three sizes for icons and controls, the three layers, and how wide each kind of card is (the phone values are in the same names, set under 640px).',
     lambda n: n.startswith(('--content-w', '--ftr-h', '--clear-bar', '--page-top', '--size-', '--z-', '--card-'))),
    ('colour', 'Shared colours', 'In tokens.css, two themes. Every page uses these and nothing else. Every colour token is named --color-{what it is used as}.',
     lambda n: n.startswith('--color-') and in_file(n, 'tokens.css')),
]


LABELS = {
    '--opacity-faint': 'Hints and dimmed rows',
    '--opacity-muted': 'Secondary icons and notes',
    '--tracking-display': 'The big display type',
    '--tracking-tight': 'Headings and titles',
    '--tracking-wide': 'Small capitals and numbers',
    '--ftr-h': 'The height of the bar at the bottom of the screen',
    '--page-top': 'The room above a reading page',
    '--size-icon': 'A small glyph',
    '--size-badge': 'A round badge or icon button',
    '--size-control': 'The height of a bar control, and a round icon button',
    '--clear-bar': 'Room left under a page so the bar never covers the last line',
    '--content-w': 'The width of the reading column',
    '--card-w-book': 'A book cover or a film poster',
    '--card-w-label': 'A coffee label, lying on its side',
    '--card-w-photos': 'A stack of photos (Scenes)',
    '--card-w-cover': 'A notebook cover (Essays) or a note, upright',
    '--card-w-bookmark': 'A bookmark window',
    '--card-h-bookmark': 'The height of every bookmark',
    '--card-w-floppy': 'A project floppy disk',
    '--card-w-product-wide': 'A product on the page (Uses)',
    '--z-page': 'Anything raised inside a page: a sticky rail, a sticker, a tooltip',
    '--z-dialog': 'Menus and dialogs',
    '--z-sheet': 'The side sheet, above everything',
    '--r-xxs': 'The edge of paper things: books, photos and notebooks',
    '--r-sm': 'Controls and small surfaces, like buttons, fields and chips',
    '--r': 'Panels, like cards, dialogs, sheets and menus',
    '--r-round': 'Pills and circles',
    '--shadow-1': 'Notebooks, notes, cards, photos and bookmarks at rest',
    '--shadow-2': 'The same objects when you point at them',
    '--shadow-3': 'Floating things, like menus, previews, the bar and tooltips',
    '--shadow-4': 'Dialogs and sheets',
    '--duration-ui': 'Every change in the interface, like a hover or a menu opening',
    '--duration-page': 'A page arriving',
    '--ease-ui': 'The usual curve',
    '--ease-arrive': 'Dialogs and tooltips, with a small overshoot',
}


SHORT = {'--clear-bar': 'bar height + 24px', '--shadow-1': 'at rest', '--shadow-2': 'raised', '--shadow-3': 'floating', '--shadow-4': 'overlay',
         '--ease-ui': 'the usual curve', '--ease-arrive': 'small overshoot'}


def short_value(n):
    if n in SHORT:
        return SHORT[n]
    if n.startswith(('--color-', '--book-', '--pc-', '--seal')):
        return ''
    if n.startswith('--font'):
        v = values_of(n)
        fams = [x.strip().strip("'\"") for x in (v[0][1] if v else '').replace('var(--font-malayalam)', 'Manjari').split(',')]
        fams = [x for x in fams if x and x not in ('-apple-system', 'sans-serif', 'serif')]
        return ', then '.join(fams)
    if n.startswith('--shadow-'):
        return ''
    v = values_of(n)
    if not v: return ''
    val = v[0][1]
    return val if len(val) <= 26 else ''


def token_section(sid, title, note, pred):
    rows, unused = [], []
    names = [n for n in DEFS if pred(n) and (in_file(n, 'tokens.css') or in_file(n, 'objects.css'))]
    for n in names:
        uses, files = token_uses(n)
        used_html, count = fmt_uses(uses, files)
        if count == 0:
            unused.append(n)
        rows.append({'name': n, 'note': ESC(LABELS.get(n) or comment_of(n)), 'sample': sample(n), 'defined': fmt_values(n), 'used': used_html, 'count': count, 'short': short_value(n)})
    return {'id': sid, 'title': title, 'kind': 'token', 'grid': sid in ('fonts', 'weights', 'leading', 'type', 'spacing', 'radius', 'shadow', 'motion', 'opacity'), 'note': note, 'rows': rows}, unused


# ── local variables: defined inside a component or set from a script ──────────────────────────────────────────
OBJ_LABELS = {
    '--color-shade-soft': 'a soft dark edge, spine or drop', '--color-shade-strong': 'the darkest edge', '--color-shade-light': 'a white edge or sheen',
    '--color-paper': 'cream paper: torn card, note, the edge of a book', '--color-paper-white': 'an off-white that stays the same in both themes: text on a cover, the greeting card',
    '--color-cover': 'a dark cover',
    '--color-card-stock': 'post card paper', '--color-card-stock-ink': 'post card ink', '--color-card-stock-line': 'post card rules and boxes',
    '--color-stamp': 'the postmark',
    '--color-ribbon': 'the ribbon on a recommended book or poster, and the book sheet\'s Recommended pill',
    '--color-dot-red': 'a window dot', '--color-dot-yellow': 'a window dot', '--color-dot-green': 'a window dot',
}
CONTEXTS = [
    ('paper', 'Paper and cover', 'The cream of notes and torn cards, and the dark cover of a notebook. They are different colours, because they are different things, but they belong together: the notes sit inside the notebooks.', lambda n: n.startswith(('--color-paper', '--color-cover'))),
    ('book', 'Book', "A book's own 3D: the leaves of paper under the cover and the cast shadow.", lambda n: n.startswith('--book-')),
    ('floppy', 'Floppy disk', 'One fixed palette in both themes, because a floppy is a physical object. The darker and lighter shades are mixed from it.', lambda n: 'floppy' in n),
    ('postcard', 'Post card', 'Card stock and ink, the same in both themes, and the postmark.', lambda n: n.startswith(('--color-card', '--color-stamp', '--pc-', '--seal'))),
    ('window', 'Bookmark window', 'A macOS window in its own neutral greys, light or dark with the theme, and its three dots. Never the site\'s palette.', lambda n: n.startswith(('--color-dot', '--color-window'))),
    ('ribbon', 'Recommended ribbon', 'The yellow of the ribbon on a recommended book or poster. It belongs to the things that carry it, not to the site.', lambda n: n == '--color-ribbon'),
]


def local_section():
    unused = []
    in_obj = [n for n in DEFS if in_file(n, 'objects.css')]
    locals_ = [n for n in DEFS if not (in_file(n, 'tokens.css') or in_file(n, 'objects.css'))]
    aliases = [n for n in DEFS if n.startswith('--pc-') and n not in in_obj]
    js_set = set()
    for f, t in OTHER.items():
        for m in re.finditer(r"setProperty\(\s*['\"](--[\w-]+)|style\.(?:cssText)?[^;\n]*?(--[\w-]+)\s*:", t):
            js_set.add(m.group(1) or m.group(2))
    for n in {m for f, t in OTHER.items() for m in re.findall(r'(--(?:kb|w|lc))\b', t)}:
        js_set.add(n)
    names = list(dict.fromkeys(in_obj + locals_ + aliases + sorted(js_set)))
    def row(n):
        uses, files = token_uses(n)
        used_html, count = fmt_uses(uses, files)
        if count == 0: unused.append(n)
        d = DEFS.get(n, [])
        where = ', '.join(sorted({os.path.basename(f) for f, *_ in d})) or 'a script'
        note = OBJ_LABELS.get(n) or where
        return {'name': n, 'note': ESC(note), 'sample': sample(n), 'defined': fmt_values(n), 'used': used_html}
    taken, subs = set(), []
    for sid, title, note, pred in CONTEXTS:
        ns = [n for n in names if pred(n) and n not in taken]
        taken |= set(ns)
        subs.append({'id': 'local-' + sid, 'title': title, 'kind': 'token', 'note': note, 'rows': [row(n) for n in ns]})
    rest = [n for n in names if n not in taken]
    subs.append({'id': 'local-script', 'title': 'Scripts', 'kind': 'token', 'note': 'Variables a script writes while the page runs, like the keyboard height or a label colour.', 'rows': [row(n) for n in rest]})
    return {'id': 'local', 'title': 'Local variables', 'kind': 'token',
            'note': 'Everything that belongs to one thing and not to the whole system: the colours of objects with their own look, and the variables a component defines for itself. Grouped by what they are for. A raw colour is written only here and in tokens.css.',
            'subsections': subs, 'rows': []}, unused


# ── components (discovered from components.css) ───────────────────────────────────────────────────────────────
DOES = {
    'btn': 'The frame all three buttons share: shape, border, font and the press. It is never used on its own.',
    'btn-primary': 'The one main action of a dialog or a form. Large and filled.',
    'btn-secondary': 'A filled action that sits beside other things, like Add. Smaller than the primary.',
    'btn-ghost': 'An outlined action that should not shout, like Visit random or View.',
    'btn-link': 'Plain small text that acts as a button, like Have a password? Muted, and darker when pointed at.',
    'input': 'Every text field and the text area. 14px, and 16px on a phone so it does not zoom in.',
    'input-line': 'The big search line in the Index. No box, set like a title.',
    'title': 'The one heading recipe: the display face, semibold, tight letter spacing. Size and colour stay with the place.',
    'text': 'Paragraph for reading: base size, muted, airy leading.',
    'text-short': 'A line or two of text: base size, muted.',
    'text-small': 'A small note: 14px, muted.',
    'tag-quiet': 'A grey pill, for a link to a search like Uses or Analog.',
    'tip-below': 'The tooltip (any element with data-tip shows one above it when a pointer is over it or the keyboard is on it). This puts it under, where the room above is clipped.',
    'tip-end': 'The tooltip, with its right edge on the right edge of the thing, so it never runs off a column.',
    'btn-icon-round': 'A bare icon in a 32px circle: the bar icons and the search actions share it.',
    'btn-icon': 'A bare icon or cross that acts as a button: no box, muted, darker when pointed at.',
    'honeypot': 'A hidden field that only bots fill in. People never see it.',
    'tag': 'A short plain label beside a title, like the type of a row.',
    'tag-pill': 'A tag in a soft tint of the accent.',
    'tag-dot': 'A pill with a small dot before it. Used for New.',
    'mark': 'A small sign after a name, like a count.',
    'anchor': 'A link to a heading itself. It shows when the heading is pointed at, and faintly on a touch screen.',
    'embed-link': 'A very quiet link beside an embedded note\'s title, to the note itself.',
    'form-stack': "Stacks a form's fields in a column with an even gap.",
    'sheet-overlay': 'The dimmed, blurred layer behind a sheet. The same as a dialog\'s.',
    'sheet': 'The panel a card opens: the same panel as a dialog, with a picture and a foot inside.',
    'sheet-close': 'The cross in the corner of a sheet; a round button on a phone.',
    'sk-modal': 'The SketchBook viewer: the panel as a picture frame, kept in the middle on a phone.',
    'dialog-backdrop': 'The dimmed layer behind a dialog. Clicking it closes the dialog.',
    'dialog': 'The dialog card itself.',
    'dialog-close': 'The small cross at the top right of a dialog.',
    'dialog-title': "The dialog's heading, and the thank you heading after sending.",
    'dialog-copy': 'The paragraph under the heading.',
    'dialog-form': 'The stack of fields and the button.',
    'dialog-field': 'One field with its label above it.',
    'dialog-label': "A field's label.",
    'dialog-optional': 'Marks a field as optional, in lighter text.',
    'dialog-hint': "A small quiet line for a message, like 'That did not go through' or 'That password isn't right'.",
}
X = '<svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><line x1="1" y1="1" x2="11" y2="11"/><line x1="11" y1="1" x2="1" y2="11"/></svg>'
FIELD = '<label class="dialog-field"><span class="dialog-label">Email</span><input class="input" placeholder="you@example.com"></label>'
DIALOG_SAMPLES = {
    'form-stack': '<div class="form-stack"><input class="input" placeholder="Field"><input class="input" placeholder="Field"></div>',
    'dialog-backdrop': '<i class="sq" style="background:var(--color-overlay);width:96px"></i>',
    'dialog': '<div class="dialog" style="position:static;max-width:200px;padding:var(--space-4)">A dialog</div>',
    'dialog-close': f'<button type="button" class="dialog-close" style="position:static" aria-label="Close">{X}</button>',
    'dialog-title': '<h3 class="dialog-title" style="margin:0">Contact</h3>',
    'dialog-copy': '<p class="dialog-copy" style="margin:0">Say hello, ask something or share an idea.</p>',
    'dialog-form': f'<div class="dialog-form">{FIELD}<button type="button" class="btn btn-primary">Button</button></div>',
    'dialog-field': FIELD,
    'dialog-label': '<span class="dialog-label">Email</span>',
    'dialog-optional': '<span class="dialog-label">Message <span class="dialog-optional">(optional)</span></span>',
    'dialog-hint': "<p class=\"dialog-hint\" style=\"margin:0\">That didn't go through.</p>",
}

SAMPLES = {
    **{k: ('raw', v, '') for k, v in DIALOG_SAMPLES.items() if k.startswith('dialog')},
    # The panel: a sheet is the same component as a dialog (components.css)
    'sheet-overlay': ('raw', '<i class="sq" style="background:var(--color-overlay);width:96px"></i>', ''),
    'sheet': ('raw', '<div class="sheet" style="position:static;max-width:200px;animation:none;padding:var(--space-4)">A sheet</div>', ''),
    'sheet-close': ('raw', f'<button type="button" class="sheet-close" style="position:static" aria-label="Close">{X}</button>', ''),
    'sk-modal': ('raw', '<div class="dialog sk-modal" style="position:static;max-width:120px;animation:none"><i class="sq" style="width:96px"></i></div>', ''),
    'btn': ('none', '', ''), 'btn-primary': ('button', 'Button', 'btn btn-primary'),
    'btn-secondary': ('button', 'Button', 'btn btn-secondary'), 'btn-ghost': ('button', 'Button', 'btn btn-ghost'),
    'btn-link': ('button', 'Button', 'btn btn-link'),
    'input': ('input', 'you@example.com', 'input'), 'input-line': ('input', 'Search', 'input-line'),
    'honeypot': (None, '', ''),
    'title': ('raw', '<h3 class="title" style="margin:0;font-size:var(--text-lg)">Heading</h3>', ''),
    'text': ('raw', '<p class="text" style="margin:0">A paragraph for reading.</p>', ''),
    'text-short': ('raw', '<p class="text-short" style="margin:0">A line or two of text.</p>', ''),
    'text-small': ('raw', '<p class="text-small" style="margin:0">A small note.</p>', ''),
    'icon': ('raw', '<svg class="icon" viewBox="0 0 16 16"><path d="M4.5 11.5l7-7M5.5 4.5h6v6"/></svg>', ''),
    'icon-sm': ('raw', '<svg class="icon icon-sm" viewBox="0 0 16 16"><path d="M4.5 11.5l7-7M5.5 4.5h6v6"/></svg>', ''),
    'icon-toggle': ('raw', '<span class="icon-toggle"><svg class="icon icon-plus" viewBox="0 0 16 16"><path d="M3 8h10M8 3v10"/></svg><svg class="icon icon-minus" viewBox="0 0 16 16"><path d="M3 8h10"/></svg></span> <span class="none">closed shows +</span> <button type="button" aria-expanded="true" style="all:unset"><span class="icon-toggle"><svg class="icon icon-plus" viewBox="0 0 16 16"><path d="M3 8h10M8 3v10"/></svg><svg class="icon icon-minus" viewBox="0 0 16 16"><path d="M3 8h10"/></svg></span></button> <span class="none">open shows −</span>', ''),
    'icon-minus': ('raw', '<span class="none">the open half of .icon-toggle</span>', ''),
    'tip-below': ('raw', '<span class="tip-below" data-tip="Under it">Point here</span>', ''),
    'tip-end': ('raw', '<span class="tip-end" data-tip="Ends at its right edge">Point here</span>', ''),
    'tag-quiet': ('raw', '<span class="tag tag-pill tag-quiet">Analog</span>', ''),
    'btn-icon-round': ('raw', '<button type="button" class="btn-icon-round btn-icon" aria-label="Theme"><svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.3"><circle cx="7" cy="7" r="6"/><path d="M7,1 A6,6 0 0,1 7,13 Z" fill="currentColor" stroke="none"/></svg></button>', ''),
    'btn-icon': ('raw', '<button type="button" class="btn-icon" aria-label="Close"><svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><line x1="1" y1="1" x2="11" y2="11"/><line x1="11" y1="1" x2="1" y2="11"/></svg></button>', ''),
    'tag': ('span', 'Reading', 'tag'), 'tag-pill': ('span', 'Portfolio', 'tag tag-pill'), 'tag-dot': ('span', 'New', 'tag tag-pill tag-dot'),
    'mark': ('span', '313', 'mark'),
    'anchor': ('raw', '<h3>A heading<a class="anchor" href="#" aria-label="Link to this section"></a></h3>', ''),
    'embed-link': ('raw', '<h3>A note<a class="embed-link" href="#" aria-label="Open the note">→</a></h3>', ''),
}


def class_uses(cls):
    pat = re.compile(r'(?<![\w-])' + re.escape(cls) + r'(?![\w-])')
    pages, other = [], []
    # a class on markup, passed to the icon partial as "class" "...", or given to icon(name, '...') in a script
    attr = re.compile(r'(?:class=["\'][^"\']*|"class"\s+"[^"]*|icon\([^)]*,\s*["\'][^"\']*)(?<![\w-])' + re.escape(cls) + r'(?![\w-])')
    for f, t in OTHER.items():
        dyn = re.compile(r"classList\.\w+\([^)]*['\"`]" + re.escape(cls) + r"['\"`]|querySelector(?:All)?\([^)]*\." + re.escape(cls) + r"(?![\w-])|className[^;\n]*(?<![\w-])" + re.escape(cls) + r"(?![\w-])")
        if attr.search(t) or dyn.search(t):
            label = PAGES.get(f) or os.path.basename(f)
            if label not in pages: pages.append(label)
    styled = []
    for f, sel, body in RULES:
        if f.endswith('components.css'): continue
        if re.search(r'\.' + re.escape(cls) + r'(?![\w-])', sel):
            styled.append(os.path.basename(f))
    return pages, sorted(set(styled))


def decls_of(cls):
    d = collections.OrderedDict()
    show = ('font-size', 'font-weight', 'padding', 'border', 'border-color', 'border-radius', 'color', 'background', 'height', 'box-shadow')
    for part in cls.split():
        for f, sel, body in RULES:
            if not f.endswith('components.css'): continue
            if f'.{part}' in [s.strip() for s in sel.split(',')]:
                for x in body.split(';'):
                    if ':' in x:
                        k, v = x.split(':', 1)
                        if k.strip() in show: d[k.strip()] = ' '.join(v.split())
    return '<br>'.join(f'{ESC(k)}: <b>{ESC(v)}</b>' for k, v in d.items())


def component_section():
    names, members = [], collections.defaultdict(list)
    for f, sel, body in RULES:
        if f.endswith('components.css'):
            parts = [x.strip() for x in sel.split(',')]
            lastc = lambda one: re.split(r'[\s>+~]+', one.strip())[-1]
            first = re.findall(r'\.([\w-]+)', lastc(parts[0]))
            for c in first:
                if c not in names: names.append(c)
            if first:
                for other in parts[1:]:
                    if other not in members[first[0]] and not other.startswith('.' + first[0] + ':'):
                        members[first[0]].append(other)
    rows, unused, missing = [], [], []
    for c in names:
        if c not in SAMPLES:
            missing.append(c); continue
        tag, text, klass = SAMPLES[c]
        if tag is None:
            el = '<span class="none">out of sight</span>'
        elif tag == 'raw':
            el = text
        elif tag == 'none':
            el = '<span class="none">the frame, no sample</span>'
        elif tag == 'input':
            el = f'<input class="{klass}" placeholder="{text}">'
        elif tag == 'button':
            el = f'<button type="button" class="{klass}">{text}</button>'
        else:
            el = f'<{tag} class="{klass}">{text}</{tag}>'
        pages, styled = class_uses(c)
        if members.get(c):
            used = 'Also styles ' + ', '.join(f'<code>{ESC(m)}</code>' for m in members[c][:12]) + (f' <span class="none">+{len(members[c]) - 12} more</span>' if len(members[c]) > 12 else '')
            rows.append({'name': '.' + c, 'note': '', 'does': ESC(DOES.get(c, '')), 'sample': el, 'defined': decls_of(c), 'used': used})
            continue
        if c == 'btn':
            p2 = set()
            for sub in ('btn-primary', 'btn-secondary', 'btn-ghost', 'btn-link'):
                p2 |= set(class_uses(sub)[0])
            pages = sorted(p2)
        used = ', '.join(pages) + (f' <span class="none">(styled in {", ".join(styled)})</span>' if styled else '') if (pages or styled) else '<span class="gone">UNUSED</span>'
        if not pages and not styled: unused.append('.' + c)
        rows.append({'name': '.' + c, 'note': '', 'does': ESC(DOES.get(c, '')), 'sample': el, 'defined': decls_of(c), 'used': used})
    if missing:
        print('NO SAMPLE for', missing, '— add to SAMPLES', file=sys.stderr)
    return {'id': 'components', 'title': 'Components', 'kind': 'component',
            'note': 'Every class in components.css. Buttons: primary and secondary are filled, ghost is outlined, and filled buttons soften on hover. One .input for every field. A tag is a plain label and a pill is its tinted form. A mark is a count.',
            'rows': rows}, unused, missing


# ── dialog (discovered) ────────────────────────────────────────────────────────────────────────────────────────
def dialog_section():
    names = []
    for f, sel, body in RULES:
        for m in re.finditer(r'\.((?:dialog|wm-)[\w-]*|form-stack)(?![\w-])', sel):
            if m.group(1) not in names: names.append(m.group(1))
    rows, unused = [], []
    for c in names:
        pages, styled = class_uses(c)
        d = collections.OrderedDict()
        for f, sel, body in RULES:
            if f'.{c}' in [s.strip() for s in sel.split(',')]:
                for x in body.split(';'):
                    if ':' in x:
                        k, v = x.split(':', 1)
                        if k.strip() in ('font-size', 'font-weight', 'padding', 'border-radius', 'color', 'background', 'max-width', 'gap', 'box-shadow'):
                            d[k.strip()] = ' '.join(v.split())
        used = ', '.join(pages) if pages else '<span class="gone">UNUSED</span>'
        if not pages: unused.append('.' + c)
        rows.append({'name': '.' + c, 'note': '', 'does': ESC(DOES.get(c, '')), 'sample': DIALOG_SAMPLES.get(c, ''), 'defined': '<br>'.join(f'{ESC(k)}: <b>{ESC(v)}</b>' for k, v in d.items()), 'used': used})
    order = [
        ('dialog-frame', 'Frame', 'The dimmed layer, the card and the cross that closes it.', ['dialog-backdrop', 'dialog', 'dialog-close']),
        ('dialog-words', 'Words', 'The heading (also used for the thank you), the paragraph under it, and a quiet message line (also used for a wrong password).', ['dialog-title', 'dialog-copy', 'dialog-hint']),
        ('dialog-fields', 'Fields', 'A form: its stack, a field, its label and the optional mark.', ['form-stack', 'dialog-form', 'dialog-field', 'dialog-label', 'dialog-optional']),
    ]
    byname = {r['name'].lstrip('.'): r for r in rows}
    subs, used_names = [], set()
    for sid, title, note, names_ in order:
        subs.append({'id': sid, 'title': title, 'kind': 'component', 'note': note, 'rows': [byname[n] for n in names_ if n in byname]})
        used_names |= set(names_)
    rest = [r for n, r in byname.items() if n not in used_names]
    if rest:
        subs.append({'id': 'dialog-other', 'title': 'Other', 'kind': 'component', 'note': '', 'rows': rest})
    return {'id': 'dialog', 'title': 'Dialog and form parts', 'kind': 'component',
            'note': 'The frame every dialog uses (Work, Post Cards, Contact) and the form stack. Open the Contact dialog from the Connect menu to see them together.',
            'subsections': subs, 'rows': []}, unused


# ── build ──────────────────────────────────────────────────────────────────────────────────────────────────────
sections, all_unused = [], []
comp, u, missing = component_section(); sections.append(comp); all_unused += u
dlg, u = dialog_section(); sections.append(dlg); all_unused += u
for sid, title, note, pred in GROUPS:
    sec, u = token_section(sid, title, note, pred); sections.append(sec); all_unused += u
loc, u = local_section(); sections.append(loc); all_unused += u

# the icon set (data/icons.json): every icon defined once, drawn with the live stylesheet
import json as _json
_icons = _json.load(open(os.path.join(ROOT, 'data', 'icons.json')))
sections.insert(1, {'id': 'icons', 'title': 'Icons', 'kind': 'icon',
    'note': 'The whole icon set, from data/icons.json. One style: a 16 by 16 grid, a 1.3px line, every path inside 2 to 14 on half pixels, round ends, no fill, the colour of the text around it. Two sizes, 16 and small (12). Templates draw one with the icon partial, scripts with icon(name).',
    'rows': [{'name': n, 'note': '', 'sample': f'<svg class="icon" viewBox="0 0 16 16" style="width:24px;height:24px">{inner}</svg>', 'defined': '', 'used': '', 'count': 0, 'short': ''} for n, inner in _icons.items()]})

# the heading levels h1 to h6, drawn the way content draws them (inside .sp-text)
HEADINGS = [('h1', 'text-lg'), ('h2', 'text-lg'), ('h3', 'text-lg'), ('h4', 'text-base'), ('h5', 'text-sm'), ('h6', 'text-xs, capitals')]
for sec in sections:
    if sec['id'] == 'type':
        for h, size in HEADINGS:
            sec['rows'].append({'name': f'{h} · {size}', 'note': '', 'sample': f'<div class="sp-text"><{h} style="margin:0">Heading</{h}></div>', 'defined': '', 'used': '', 'count': 0, 'short': ''})
os.makedirs('data', exist_ok=True)
with open('data/designsystem.json', 'w') as f:
    json.dump(sections, f, indent=1, ensure_ascii=False)
print('wrote data/designsystem.json:', sum(len(s['rows']) for s in sections), 'rows in', len(sections), 'sections')
print('UNUSED (delete these):', all_unused if all_unused else 'none')
if missing:
    sys.exit(1)


# ══ Review: what we added that should be changed, simplified or made global ══════════════════════════════════════
def review():
    """What is still open. Anything already done is not listed: a check that finds nothing simply disappears."""
    rl = []
    for f, t in CSS.items():
        for m in re.finditer(r'([^{}@]+)\{([^{}]*)\}', strip_comments(t)):
            sel = ' '.join(m.group(1).split()); d = {}
            for x in m.group(2).split(';'):
                if ':' in x:
                    k, v = x.split(':', 1); d[k.strip()] = ' '.join(v.split())
            rl.append((os.path.basename(f), sel, d))
    code = lambda xs, n=8: ', '.join(f'<code>{ESC(x)}</code>' for x in xs[:n]) + (f' <span class="none">+{len(xs) - n} more</span>' if len(xs) > n else '')
    groups = []

    # names the shared recipes in components.css already cover (first selector and every selector sharing its rule)
    covered = set()
    for f, sel, body in RULES:
        if f.endswith('components.css'):
            for one in sel.split(','):
                covered |= set(re.findall(r'\.([\w-]+)', one))

    covered |= {'footnotes'}   # made by Hugo's Markdown, not written in any template

    # decisions that wait on you: written by hand, because they are choices and not findings
    dec = []   # choices that wait on a decision go here; the group disappears when it is empty
    if dec:
        groups.append({'title': 'Waiting for your decision', 'items': [{'finding': a, 'evidence': '', 'action': b} for a, b in dec]})

    # make global: only what is left
    g = []
    prose = collections.defaultdict(list)
    for f, sel, d in rl:
        if f.endswith('components.css'): continue
        if d.get('color') == 'var(--color-text-muted)' and d.get('line-height', '').startswith('var(--lh-') and d.get('font-size') in ('var(--text-base)', 'var(--text-sm)'):
            prose[(d['font-size'], d['line-height'])].append(sel.split(',')[0][:34])
    recipes = {('var(--text-base)', 'var(--lh-prose)'), ('var(--text-base)', 'var(--lh-relaxed)'), ('var(--text-sm)', 'var(--lh-relaxed)')}
    pv = [x for k, v in prose.items() if k in recipes for x in v if x.lstrip('.') not in covered]
    if pv:
        g.append({'finding': f'{len(pv)} paragraph{"s" if len(pv) != 1 else ""} still repeat{"" if len(pv) != 1 else "s"} a text recipe', 'evidence': code(pv),
                  'action': 'Make global: join the text recipes in components.css, or leave if the difference is on purpose.'})
    icons = [sel.split(',')[0][:30] for f, sel, d in rl if f != 'components.css' and re.search(r'close|icon-btn|-act$|permalink', sel.split(',')[0]) and 'cursor' in d and sel.split(',')[0].lstrip('.') not in covered]
    if icons:
        g.append({'finding': 'An icon button is still drawn on its own', 'evidence': code(icons),
                  'action': 'Make global: fold into the round icon button, or keep as the small one.'})
    if g:
        groups.append({'title': 'Make global', 'items': g})

    # dead css
    other = ''.join(OTHER.values())
    dead = []
    for f, t in CSS.items():
        for c in set(re.findall(r'\.([A-Za-z_][\w-]*)', re.sub(r'\{[^{}]*\}', '{}', strip_comments(t)))):
            if c in covered: continue
            segs = c.split('-')
            if any(re.search(re.escape('-'.join(segs[:k]) + '-') + r'(\$\{|\{\{|["\'`]\s*\+)', other) for k in range(1, len(segs))): continue   # built from a string at runtime
            if not re.search(r'(?<![\w-])' + re.escape(c) + r'(?![\w-])', other) and c not in dead:
                dead.append(c)
    if dead:
        groups.append({'title': 'Change: delete or confirm', 'items': [
            {'finding': f'{len(dead)} CSS classes have no match in any template, script or content',
             'evidence': code(sorted(dead), 40) + ' <span class="none">Some may be built from strings at runtime, for example <code>al-state--*</code>.</span>',
             'action': 'Change: check each one and delete the dead ones, so nothing that has to be deleted is left in the system.'}]})

    # passing: each of these should stay at zero
    def count(rx, skip=('tokens.css', 'objects.css')):
        return sum(len(re.findall(rx, strip_comments(t))) for f, t in CSS.items() if not f.endswith(skip))
    media = collections.Counter(re.findall(r'@media \(max-width: (\d+)px\)', ''.join(CSS.values())))
    ls = sum(1 for f, sel, d in rl if f != 'tokens.css' and d.get('letter-spacing', 'var(').startswith('-0') or (f != 'tokens.css' and re.fullmatch(r'0\.\d+em', d.get('letter-spacing', ''))))
    lh = sum(1 for f, sel, d in rl if f != 'tokens.css' and re.fullmatch(r'\d\.\d+', d.get('line-height', '')))
    op = sum(1 for f, sel, d in rl if f != 'tokens.css' and re.fullmatch(r'0\.\d+', d.get('opacity', '')))
    ff = sum(1 for f, sel, d in rl if f != 'tokens.css' and 'font-family' in d and not d['font-family'].startswith(('var(', 'inherit')))
    ok = [
        ('Raw colours outside the two colour files', count(r'#[0-9a-fA-F]{3,8}\b|rgba?\(')),
        ('Raw font sizes', count(r'font-size:\s*[\d.]+(?:px|em|rem)', ('tokens.css',))),
        ('Raw corner radii', count(r'border-radius:[^;]*\d+px', ('tokens.css',))),
        ('Padding, margin or gap off the spacing scale', sum(1 for f, sel, d in rl if f != 'tokens.css' for k in d if re.fullmatch(r'(padding|margin|gap).*', k) and re.search(r'(?<![\w.-])(?:[2-9]|[1-9]\d+)px', re.sub(r'calc\([^)]*\)|var\([^)]*\)|clamp\([^)]*\)', '', d[k])))),
        ('Raw colours in templates and scripts', sum(len(re.findall(r'#[0-9a-fA-F]{6}\b|rgba?\(|hsla?\(', t)) for f, t in OTHER.items() if f.endswith(('.html', '.js')))),
        ('Icons drawn inline instead of from the icon set', sum(len(re.findall(r'<svg\\b(?![^>]*(?:nb-card-tab-bg|link-scribble|card-rec|class="icon))', t)) for f, t in OTHER.items() if f.endswith(('.html', '.js')) and not f.endswith(('icon.html', 'theme.js')))),
        ('Inline styles with raw pixels or colours in templates', sum(len(re.findall(r'style="(?!--)[^"]*(?:\d+px|#[0-9a-fA-F]{3,6}|rgb)', t)) for f, t in OTHER.items() if f.endswith('.html'))),
        ('Letter spacing outside the three tokens', ls),
        ('Line height written as a raw number', lh),
        ('Opacity written as a raw number', op),
        ('Typefaces written inline', ff),
        ('Phone breakpoints other than 639px (narrow phone 479px is the one allowed step)', sum(v for k, v in media.items() if k not in ('639', '479'))),
    ]
    groups.append({'title': 'Passing (should stay at zero)', 'items': [{'finding': a, 'evidence': f'<b>{b}</b>', 'action': 'Passing' if b == 0 else 'Fix'} for a, b in ok]})
    return groups


for grp in review():
    for it in grp['items']:
        if it['action'] != 'Passing':
            print(f"{grp['title']}: {it['finding']}")
    if grp['title'].startswith('Passing'):
        failed = sum(it['action'] != 'Passing' for it in grp['items'])
        print(f"CHECKS: {len(grp['items'])} run, {failed} failing")

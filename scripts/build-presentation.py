#!/usr/bin/env python3
"""
Builds docs/APIHub-Presentation.pptx — the interview deck for the APIHub project.

Every element is a native PowerPoint object (text box, shape or table), so the
file stays editable in PowerPoint, Keynote and Google Slides.

    python3 -m venv .pptx-venv && .pptx-venv/bin/pip install python-pptx
    .pptx-venv/bin/python scripts/build-presentation.py
"""

from pathlib import Path

from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_CONNECTOR, MSO_SHAPE
from pptx.enum.text import MSO_ANCHOR, PP_ALIGN
from pptx.oxml.ns import qn
from pptx.util import Emu, Inches, Pt

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "docs" / "APIHub-Presentation.pptx"

# ---------------------------------------------------------------- design tokens
# Mirrors src/app/globals.scss so the deck and the app share one palette.
INK = RGBColor(0x10, 0x14, 0x23)
DARK = RGBColor(0x0A, 0x0E, 0x18)
DARK_SURFACE = RGBColor(0x11, 0x17, 0x26)
MUTED = RGBColor(0x57, 0x61, 0x7A)
FAINT = RGBColor(0x64, 0x6D, 0x80)
ACCENT = RGBColor(0x3D, 0x5A, 0xFE)
ACCENT_STRONG = RGBColor(0x2B, 0x46, 0xD9)
ACCENT_SOFT = RGBColor(0xE9, 0xEC, 0xFF)
BORDER = RGBColor(0xE3, 0xE7, 0xF0)
BORDER_STRONG = RGBColor(0xC8, 0xD0, 0xE0)
BG = RGBColor(0xF5, 0xF7, 0xFB)
CARD = RGBColor(0xF8, 0xF9, 0xFD)
WHITE = RGBColor(0xFF, 0xFF, 0xFF)
SUCCESS = RGBColor(0x0D, 0x9F, 0x6E)
DANGER = RGBColor(0xD9, 0x2D, 0x20)
ON_DARK = RGBColor(0xE9, 0xED, 0xF7)
ON_DARK_MUTED = RGBColor(0x9A, 0xA6, 0xBF)

SANS = "Arial"
MONO = "Consolas"

SLIDE_W = Inches(13.333)
SLIDE_H = Inches(7.5)
M = 0.75                      # left/right margin
CONTENT_W = 13.333 - 2 * M    # 11.833

APP_URL = "http://localhost:3000"
REPO_URL = "github.com/ReneeT19/Datavane-APIHub"

prs = Presentation()
prs.slide_width = SLIDE_W
prs.slide_height = SLIDE_H
BLANK = prs.slide_layouts[6]

_page = {"n": 0}


# ---------------------------------------------------------------- primitives
def I(value):
    return Inches(value)


_FONT_FILES = {
    (SANS, False): "/System/Library/Fonts/Supplemental/Arial.ttf",
    (SANS, True): "/System/Library/Fonts/Supplemental/Arial Bold.ttf",
}
_font_cache = {}


def measure(content, size, bold=False, font=SANS):
    """Text width in inches, measured with the real font when available."""
    from PIL import ImageFont

    try:
        key = (font, bold, size)
        if key not in _font_cache:
            path = _FONT_FILES.get((font, bold), _FONT_FILES[(SANS, bold)])
            _font_cache[key] = ImageFont.truetype(path, int(size * 4))
        return _font_cache[key].getlength(content) / 4 / 72
    except Exception:                       # no Pillow or no system fonts
        return len(content) * size * (0.62 if font == MONO else 0.5) / 72


def rect(slide, x, y, w, h, fill=None, line=None, radius=None, line_w=0.75):
    shape = slide.shapes.add_shape(
        MSO_SHAPE.ROUNDED_RECTANGLE if radius else MSO_SHAPE.RECTANGLE,
        I(x), I(y), I(w), I(h),
    )
    if radius:
        shape.adjustments[0] = radius
    if fill is None:
        shape.fill.background()
    else:
        shape.fill.solid()
        shape.fill.fore_color.rgb = fill
    if line is None:
        shape.line.fill.background()
    else:
        shape.line.color.rgb = line
        shape.line.width = Pt(line_w)
    shape.shadow.inherit = False
    shape.text_frame.word_wrap = True
    return shape


def text(slide, x, y, w, h, paragraphs, align=PP_ALIGN.LEFT, anchor=MSO_ANCHOR.TOP,
         wrap=True, margins=(0, 0, 0, 0)):
    """paragraphs: str | list of dicts {t, size, bold, color, font, space_before,
    space_after, bullet, align, line_spacing}"""
    box = slide.shapes.add_textbox(I(x), I(y), I(w), I(h))
    tf = box.text_frame
    tf.word_wrap = wrap
    tf.vertical_anchor = anchor
    tf.margin_left, tf.margin_top, tf.margin_right, tf.margin_bottom = [I(v) for v in margins]
    if isinstance(paragraphs, str):
        paragraphs = [{"t": paragraphs}]
    for index, spec in enumerate(paragraphs):
        if isinstance(spec, str):
            spec = {"t": spec}
        p = tf.paragraphs[0] if index == 0 else tf.add_paragraph()
        p.alignment = spec.get("align", align)
        if spec.get("line_spacing"):
            p.line_spacing = spec["line_spacing"]
        if spec.get("space_before") is not None:
            p.space_before = Pt(spec["space_before"])
        if spec.get("space_after") is not None:
            p.space_after = Pt(spec["space_after"])
        run = p.add_run()
        run.text = spec["t"]
        font = run.font
        font.name = spec.get("font", SANS)
        font.size = Pt(spec.get("size", 13))
        font.bold = spec.get("bold", False)
        font.italic = spec.get("italic", False)
        font.color.rgb = spec.get("color", INK)
        if spec.get("bullet"):
            _bullet(p, spec["bullet"], font.size, spec.get("bullet_color", ACCENT))
        elif spec.get("hang"):
            # continuation paragraph: aligned with the bullet text, no marker
            pPr = p._p.get_or_add_pPr()
            pPr.set("marL", str(int(Inches(0.23))))
            pPr.set("indent", "0")
            pPr.append(pPr.makeelement(qn("a:buNone"), {}))
    return box


def _bullet(p, char, size, color):
    pPr = p._p.get_or_add_pPr()
    pPr.set("marL", str(int(Inches(0.23))))
    pPr.set("indent", str(int(-Inches(0.23))))
    for tag in ("a:buNone", "a:buChar", "a:buAutoNum", "a:buClr", "a:buFont"):
        for el in pPr.findall(qn(tag)):
            pPr.remove(el)
    bu_clr = pPr.makeelement(qn("a:buClr"), {})
    srgb = bu_clr.makeelement(qn("a:srgbClr"), {"val": "%02X%02X%02X" % (color[0], color[1], color[2])})
    bu_clr.append(srgb)
    bu_font = pPr.makeelement(qn("a:buFont"), {"typeface": "Arial"})
    bu_char = pPr.makeelement(qn("a:buChar"), {"char": char})
    for el in (bu_clr, bu_font, bu_char):
        pPr.append(el)


def arrow(slide, x1, y1, x2, y2, color=BORDER_STRONG, width=1.5, dash=False):
    conn = slide.shapes.add_connector(MSO_CONNECTOR.STRAIGHT, I(x1), I(y1), I(x2), I(y2))
    conn.line.color.rgb = color
    conn.line.width = Pt(width)
    ln = conn.line._get_or_add_ln()
    if dash:
        ln.append(ln.makeelement(qn("a:prstDash"), {"val": "sysDash"}))
    tail = ln.makeelement(qn("a:tailEnd"), {"type": "triangle", "w": "med", "len": "med"})
    ln.append(tail)
    return conn


def header(slide, eyebrow, title, subtitle=None, divider=True):
    rect(slide, M, 0.44, 0.055, 0.26, fill=ACCENT)
    text(slide, M + 0.17, 0.42, 9.0, 0.3,
         [{"t": eyebrow.upper(), "size": 10.5, "bold": True, "color": ACCENT}])
    text(slide, M, 0.72, CONTENT_W, 0.62,
         [{"t": title, "size": 25, "bold": True, "color": INK}])
    if subtitle:
        text(slide, M, 1.36, CONTENT_W - 0.3, 0.28,
             [{"t": subtitle, "size": 12.5, "color": MUTED}])
    if divider:
        y = 1.86 if subtitle else 1.52
        rect(slide, M, y, CONTENT_W, 0.014, fill=BORDER)


def footer(slide, label="APIHub — Datavane API catalog · Renee Thomsen"):
    _page["n"] += 1
    rect(slide, M, 6.96, CONTENT_W, 0.01, fill=BORDER)
    text(slide, M, 7.04, 8.0, 0.28, [{"t": label, "size": 9, "color": FAINT}])
    text(slide, 13.333 - M - 0.9, 7.04, 0.9, 0.28,
         [{"t": f"{_page['n']}", "size": 9, "bold": True, "color": FAINT, "align": PP_ALIGN.RIGHT}])


def new_slide(bg=WHITE):
    slide = prs.slides.add_slide(BLANK)
    rect(slide, 0, 0, 13.333, 7.5, fill=bg)
    return slide


def card(slide, x, y, w, h, fill=CARD, line=BORDER, radius=0.03):
    return rect(slide, x, y, w, h, fill=fill, line=line, radius=radius)


def table(slide, x, y, col_widths, rows, row_h=0.38, header_h=0.36,
          size=11, header_size=9.5, mono_cols=(), bold_first_col=False,
          header_fill=INK, aligns=None):
    """A borderless table: header band in ink, alternating light body rows."""
    n_rows, n_cols = len(rows), len(col_widths)
    shape = slide.shapes.add_table(n_rows, n_cols, I(x), I(y),
                                   I(sum(col_widths)), I(header_h + row_h * (n_rows - 1)))
    tbl = shape.table
    _plain_table(shape)
    for c, width in enumerate(col_widths):
        tbl.columns[c].width = I(width)
    tbl.rows[0].height = I(header_h)
    for r in range(1, n_rows):
        tbl.rows[r].height = I(row_h)
    for r, row in enumerate(rows):
        for c, value in enumerate(row):
            cell = tbl.cell(r, c)
            cell.margin_left = I(0.12)
            cell.margin_right = I(0.08)
            cell.margin_top = I(0.03)
            cell.margin_bottom = I(0.03)
            cell.vertical_anchor = MSO_ANCHOR.MIDDLE
            cell.fill.solid()
            if r == 0:
                cell.fill.fore_color.rgb = header_fill
            else:
                cell.fill.fore_color.rgb = WHITE if r % 2 else CARD
            tf = cell.text_frame
            tf.word_wrap = True
            p = tf.paragraphs[0]
            if aligns and aligns[c]:
                p.alignment = aligns[c]
            run = p.add_run()
            run.text = value
            font = run.font
            font.name = MONO if (r > 0 and c in mono_cols) else SANS
            font.size = Pt(header_size if r == 0 else size)
            font.bold = r == 0 or (bold_first_col and c == 0)
            font.color.rgb = WHITE if r == 0 else (INK if (r == 0 or c == 0) else MUTED)
            if r > 0 and bold_first_col and c == 0:
                font.color.rgb = INK
    return shape


def _plain_table(shape):
    tbl = shape._element.graphic.graphicData.tbl
    tblPr = tbl.tblPr
    tblPr.set("firstRow", "1")
    tblPr.set("bandRow", "0")
    for el in tblPr.findall(qn("a:tableStyleId")):
        tblPr.remove(el)
    style = tblPr.makeelement(qn("a:tableStyleId"), {})
    style.text = "{2D5ABB26-0587-4C30-8999-92F81FD0307C}"   # "No Style, No Grid"
    tblPr.append(style)


def metric(slide, x, y, w, h, value, label, note=None):
    card(slide, x, y, w, h, fill=WHITE, line=BORDER)
    text(slide, x + 0.22, y + 0.18, w - 0.4, 0.5,
         [{"t": value, "size": 30, "bold": True, "color": ACCENT}])
    text(slide, x + 0.22, y + 0.72, w - 0.4, 0.3,
         [{"t": label, "size": 11, "bold": True, "color": INK}])
    if note:
        text(slide, x + 0.22, y + 0.97, w - 0.4, 0.5,
             [{"t": note, "size": 9.5, "color": FAINT, "line_spacing": 1.1}])


def picture(slide, path, x, y, max_w, max_h, border=True):
    from PIL import Image  # Pillow ships with python-pptx

    with Image.open(ROOT / path) as im:
        w_px, h_px = im.size
    ratio = w_px / h_px
    w, h = max_w, max_w / ratio
    if h > max_h:
        h, w = max_h, max_h * ratio
    left = I(x + (max_w - w) / 2)
    top = I(y + (max_h - h) / 2)
    pic = slide.shapes.add_picture(str(ROOT / path), left, top, I(w), I(h))
    if border:
        pic.line.color.rgb = BORDER_STRONG
        pic.line.width = Pt(1)
    return pic


# ================================================================ 1 · title
s = new_slide(DARK)
rect(s, 0, 0, 13.333, 7.5, fill=DARK)
# accent glow, bottom-right
glow = rect(s, 8.6, 3.6, 6.4, 6.4, fill=RGBColor(0x14, 0x1B, 0x30), radius=0.5)
glow.line.fill.background()
rect(s, M, 1.05, 0.06, 1.5, fill=ACCENT)
text(s, M + 0.32, 1.0, 9.0, 0.4,
     [{"t": "DATAVANE · TECHNICAL INTERVIEW", "size": 11, "bold": True, "color": ACCENT}])
text(s, M + 0.32, 1.42, 10.0, 1.0,
     [{"t": "APIHub", "size": 54, "bold": True, "color": WHITE}])
text(s, M + 0.32, 2.42, 9.4, 0.9,
     [{"t": "A browsable, editable catalog for the 21 Datavane APIs —\n"
           "built end to end with Next.js, TypeScript, Prisma and PostgreSQL.",
       "size": 15.5, "color": ON_DARK_MUTED, "line_spacing": 1.25}])

chips = ["Next.js 15 · React 19 · TypeScript",
         "PostgreSQL 16 · Prisma 6 · Zod",
         "Vitest · Playwright · GitHub Actions"]
chip_x = M + 0.32
for chip in chips:
    w = 0.105 * len(chip) + 0.42
    rect(s, chip_x, 3.62, w, 0.42, fill=None, line=RGBColor(0x33, 0x40, 0x5C), radius=0.5)
    text(s, chip_x, 3.7, w, 0.3, [{"t": chip, "size": 10, "color": ON_DARK,
                                   "align": PP_ALIGN.CENTER}])
    chip_x += w + 0.16

rect(s, M + 0.32, 4.62, 6.2, 0.012, fill=RGBColor(0x28, 0x33, 0x4C))
text(s, M + 0.32, 4.85, 6.0, 0.9,
     [{"t": "Renee Thomsen", "size": 14, "bold": True, "color": WHITE},
      {"t": "Full-stack engineer · December 2026", "size": 11, "color": ON_DARK_MUTED,
       "space_before": 4}])
text(s, M + 0.32, 6.28, 6.0, 0.4,
     [{"t": "app  " + APP_URL, "size": 11, "font": MONO, "color": ON_DARK_MUTED}])
text(s, M + 0.32, 6.6, 9.0, 0.4,
     [{"t": "code " + REPO_URL, "size": 11, "font": MONO, "color": ON_DARK_MUTED}])

# ================================================================ 2 · brief
s = new_slide()
header(s, "The brief", "What was asked, and what I shipped",
       "A single-user catalog over a 21-API fixture — every requirement traceable to a file and a test.")
card(s, M, 2.06, 5.5, 4.3, fill=CARD)
text(s, M + 0.3, 2.26, 4.9, 0.3,
     [{"t": "REQUIREMENTS", "size": 9.5, "bold": True, "color": MUTED}])
brief = [
    "Catalogue the ~20 Datavane APIs shipped in apis.json",
    "List them, with search and sorting",
    "Add, edit and delete APIs",
    "Open one API to read its endpoints",
    "React + TypeScript front end, Node back end, a real data source",
]
text(s, M + 0.3, 2.66, 4.95, 3.4,
     [{"t": b, "size": 12.5, "color": INK, "bullet": "•", "space_after": 13} for b in brief])

card(s, M + 5.83, 2.06, 6.0, 4.3, fill=WHITE, line=BORDER)
text(s, M + 6.13, 2.26, 5.4, 0.3,
     [{"t": "WHAT I SHIPPED", "size": 9.5, "bold": True, "color": ACCENT}])
shipped = [
    ("21 APIs · 117 endpoints · 6 categories",
     "Imported from apis.json and validated by Zod at seed time — nothing hand-typed."),
    ("Server-rendered catalog",
     "URL-driven search, sort, filters and pagination; cards by default, table on demand."),
    ("Full CRUD through a REST API",
     "Zod at the trust boundary, 422 errors that map onto the exact field."),
    ("A reference page per API",
     "Endpoints in the author's order, View JSON, edit and delete next to the data."),
    ("174 automated tests in CI",
     "111 unit · 29 integration against real Postgres · 34 Playwright + axe."),
]
shipped_paras = []
for lead, rest in shipped:
    shipped_paras.append({"t": lead, "size": 12.5, "bold": True, "color": INK,
                          "bullet": "•", "space_after": 1, "bullet_color": ACCENT_STRONG})
    shipped_paras.append({"t": rest, "size": 11.5, "color": MUTED, "space_after": 9, "hang": True})
text(s, M + 6.13, 2.62, 5.45, 3.55, shipped_paras)
text(s, M, 6.48, CONTENT_W, 0.4,
     [{"t": "One command brings the whole thing up:  npm run setup  →  .env, PostgreSQL, migrations, "
            "seed, test database.",
       "size": 11, "color": MUTED, "font": SANS}])
footer(s)

# ================================================================ 3 · at a glance
s = new_slide()
header(s, "At a glance", "A discovery tool, not a CRUD form",
       "The catalog is the product: find the right API in seconds, then act on it.")
metrics = [("21", "APIs", "Every record from apis.json, no extras"),
           ("117", "endpoints", "59 GET · 36 POST · 13 DELETE · 5 PATCH · 4 PUT"),
           ("6", "categories", "Analytics, Data, Identity, Compute, Platform, Messaging"),
           ("174", "tests", "Unit, integration and browser, all green in CI")]
mw, gap = 2.75, 0.28
for i, (value, label, note) in enumerate(metrics):
    metric(s, M + i * (mw + gap), 2.06, mw, 1.62, value, label, note)

card(s, M, 3.94, CONTENT_W, 2.75, fill=WHITE, line=BORDER)
text(s, M + 0.3, 4.12, 5.4, 0.3,
     [{"t": "WHAT IT DOES", "size": 9.5, "bold": True, "color": MUTED}])
left_items = [
    "Cards by default — one link per API, category sidebar with live counts",
    "Search across name, description, category, endpoint path and summary, in SQL",
    "Sort by name, category, endpoint count or last update, server-side",
    "Filter by category, HTTP method and visibility; 10 rows per page",
]
right_items = [
    "Create, edit and delete with validation on both sides of the wire",
    "Open an API: breadcrumb, details, every endpoint in author order",
    "View JSON and the same resources over REST at /api/**",
    "Filters survive the round trip back to the catalog",
]
text(s, M + 0.3, 4.5, 5.55, 2.1,
     [{"t": t, "size": 12, "color": INK, "bullet": "•", "space_after": 10} for t in left_items])
text(s, M + 6.1, 4.5, 5.5, 2.1,
     [{"t": t, "size": 12, "color": INK, "bullet": "•", "space_after": 10} for t in right_items])
rect(s, M + 5.86, 4.44, 0.012, 2.1, fill=BORDER)
footer(s)

# ================================================================ 4 · stack
s = new_slide()
header(s, "Tech stack", "Boring, current tools — chosen for a reason each",
       "Nothing in the list is there for novelty; the right-hand column is the defence.")
rows = [["Layer", "Choice", "Why it earns its place"],
        ["UI", "Next.js 15 App Router · React 19", "Reads render on the server: HTML in the first response, no browser fetch"],
        ["Language", "TypeScript strict + noUncheckedIndexedAccess", "Contracts checked by tsc, not by a reviewer at 5pm"],
        ["Styling", "SCSS Modules + CSS custom-property tokens", "One token block; dark mode costs no client state"],
        ["API", "Route handlers under /api (Node runtime)", "Plain REST — the UI is just the first consumer"],
        ["Validation", "Zod", "One schema for the form, the REST layer and the seed"],
        ["Data", "PostgreSQL 16 (Docker) · Prisma 6", "SQL search, relation sorting and _count; migrations as files"],
        ["Tests", "Vitest · Playwright · axe-core", "111 unit · 29 integration · 34 E2E, incl. WCAG scan"],
        ["CI", "GitHub Actions", "3 parallel jobs with Postgres service containers"]]
table(s, M, 2.02, [1.55, 3.85, 6.43], rows, row_h=0.49, header_h=0.36, size=11,
      header_size=9.5, bold_first_col=True)
text(s, M, 6.42, CONTENT_W, 0.4,
     [{"t": "Requirements: Node 20.9+ and Docker. No paid services, no hosted database, no hidden setup.",
       "size": 10.5, "color": MUTED}])
footer(s)

# ================================================================ 5 · links & run
s = new_slide()
header(s, "Live demo", "App link and the one command that stands it up",
       "No cloud dependency and no fixture loaded into the browser: the codebase runs from this laptop.")
card(s, M, 2.06, 5.62, 4.3, fill=WHITE, line=BORDER)
text(s, M + 0.3, 2.24, 5.0, 0.3,
     [{"t": "RUNNING NOW", "size": 9.5, "bold": True, "color": MUTED}])
links = [("App", APP_URL, True),
         ("REST", APP_URL + "/api/apis", False),
         ("Health", APP_URL + "/api/health", False),
         ("Code", REPO_URL, True),
         ("Docs", "README.md · docs/PRESENTATION.md", False)]
ly = 2.62
for label, value, highlight in links:
    text(s, M + 0.3, ly, 0.95, 0.3, [{"t": label, "size": 10.5, "color": FAINT}])
    text(s, M + 1.28, ly - 0.04, 4.1, 0.36,
         [{"t": value, "size": 13 if highlight else 11,
           "font": MONO, "bold": highlight, "color": ACCENT_STRONG if highlight else INK}])
    ly += 0.52
text(s, M + 0.3, 5.5, 5.05, 0.7,
     [{"t": "Running PostgreSQL 16 in Docker on port 5434 (5432 is taken by a native install); "
            "21 APIs already imported.",
       "size": 10, "color": FAINT, "line_spacing": 1.2}])

card(s, M + 5.95, 2.06, 5.88, 4.3, fill=DARK, line=None)
for i, dot in enumerate([RGBColor(0xFF, 0x5F, 0x57), RGBColor(0xFE, 0xBC, 0x2E),
                         RGBColor(0x28, 0xC8, 0x40)]):
    rect(s, M + 6.2 + i * 0.22, 2.26, 0.13, 0.13, fill=dot, radius=0.5)
text(s, M + 6.95, 2.2, 4.4, 0.3,
     [{"t": "zsh — Datavane-APIHub", "size": 9.5, "color": ON_DARK_MUTED}])
code_lines = [
    ("$ npm install", ON_DARK),
    ("$ npm run setup", ON_DARK),
    ("    .env → Postgres → migrate → import", RGBColor(0x6B, 0x84, 0xA8)),
    ("$ npm run dev", ON_DARK),
    ("    → ready on " + APP_URL, RGBColor(0x6B, 0x84, 0xA8)),
    ("", ON_DARK),
    ("$ npm test                  # 111 unit, no database", ON_DARK),
    ("$ npm run test:integration  # 29 against real Postgres", ON_DARK),
    ("$ npm run test:e2e          # 34 Playwright + axe", ON_DARK),
]
text(s, M + 6.2, 2.72, 5.4, 2.55,
     [{"t": line or " ", "size": 11, "font": MONO, "color": color, "space_after": 7}
      for line, color in code_lines])
text(s, M + 6.2, 5.72, 5.3, 0.6,
     [{"t": "setup is idempotent and prints every command it runs, so it can be narrated live.",
       "size": 9.5, "color": ON_DARK_MUTED, "italic": True}])
footer(s)

# ================================================================ 6 · product tour
s = new_slide()
header(s, "Product tour", "Two screens the panel actually needs to see",
       "Left: the catalog. Right: the reference page. Both captured from the running app.")
card(s, M, 2.04, 5.72, 4.05, fill=CARD, line=BORDER)
picture(s, "docs/catalog.png", M + 0.18, 2.2, 5.36, 3.05)
text(s, M + 0.3, 5.36, 5.2, 0.6,
     [{"t": "Catalog", "size": 11.5, "bold": True, "color": INK},
      {"t": "Cards, live totals per category, every filter in the URL", "size": 10,
       "color": MUTED, "space_before": 2}])
card(s, M + 5.86, 2.04, 5.72, 4.05, fill=CARD, line=BORDER)
picture(s, "docs/api-detail.png", M + 6.04, 2.2, 5.36, 3.05)
text(s, M + 6.16, 5.36, 5.2, 0.6,
     [{"t": "API detail", "size": 11.5, "bold": True, "color": INK},
      {"t": "Breadcrumb, methods, endpoints in author order, View JSON", "size": 10,
       "color": MUTED, "space_before": 2}])
text(s, M, 6.32, CONTENT_W, 0.4,
     [{"t": "Dark theme and the editor form: docs/catalog-dark.png · docs/api-form.png",
       "size": 10, "color": FAINT}])
footer(s)

# ================================================================ 7 · architecture
s = new_slide()
header(s, "Architecture", "One service layer, two entry points",
       "Reads never make an HTTP call to themselves; writes always cross the REST trust boundary.")
lane = RGBColor(0x6B, 0x84, 0xA8)
text(s, 3.28, 1.62, 2.6, 0.22, [{"t": "READS", "size": 9, "bold": True, "color": SUCCESS}])
text(s, 3.28, 3.86, 2.6, 0.22, [{"t": "WRITES", "size": 9, "bold": True, "color": ACCENT}])

card(s, M, 2.52, 1.85, 1.6, fill=WHITE, line=BORDER_STRONG)
text(s, M + 0.12, 2.68, 1.62, 1.3,
     [{"t": "Browser", "size": 12.5, "bold": True, "color": INK, "align": PP_ALIGN.CENTER},
      {"t": "React 19\nclient components", "size": 9.5, "color": MUTED,
       "align": PP_ALIGN.CENTER, "space_before": 3}])

card(s, 3.28, 1.9, 2.6, 0.98, fill=RGBColor(0xEA, 0xF7, 0xF1), line=RGBColor(0xBF, 0xE6, 0xD5))
text(s, 3.4, 2.04, 2.38, 0.28,
     [{"t": "Server Components", "size": 11.5, "bold": True, "color": INK}], align=PP_ALIGN.CENTER)
text(s, 3.4, 2.36, 2.38, 0.3,
     [{"t": "page.tsx · apis/[id]/page.tsx", "size": 8.5, "font": MONO, "color": MUTED}],
     align=PP_ALIGN.CENTER)

card(s, 3.28, 4.1, 2.6, 0.98, fill=ACCENT_SOFT, line=RGBColor(0xC5, 0xCE, 0xFF))
text(s, 3.4, 4.24, 2.38, 0.28,
     [{"t": "REST handlers", "size": 11.5, "bold": True, "color": INK}], align=PP_ALIGN.CENTER)
text(s, 3.4, 4.56, 2.38, 0.3,
     [{"t": "/api/apis · Zod · envelope", "size": 8.5, "font": MONO, "color": MUTED}],
     align=PP_ALIGN.CENTER)

card(s, 6.6, 2.52, 2.5, 1.6, fill=INK, line=None)
text(s, 6.72, 2.68, 2.28, 1.3,
     [{"t": "catalog.ts", "size": 13, "bold": True, "font": MONO, "color": WHITE,
       "align": PP_ALIGN.CENTER},
      {"t": "the only Prisma consumer\nlistApis · getApiById · create · update · delete",
       "size": 8.5, "color": ON_DARK_MUTED, "align": PP_ALIGN.CENTER, "space_before": 4}])

card(s, 9.75, 2.52, 2.08, 1.6, fill=WHITE, line=BORDER_STRONG)
text(s, 9.87, 2.7, 1.86, 1.3,
     [{"t": "Prisma 6", "size": 12.5, "bold": True, "color": INK, "align": PP_ALIGN.CENTER},
      {"t": "PostgreSQL 16\nDocker, port 5434", "size": 9.5, "color": MUTED,
       "align": PP_ALIGN.CENTER, "space_before": 3}])

arrow(s, 2.6, 3.15, 3.28, 2.5, color=lane)
arrow(s, 2.6, 3.5, 3.28, 4.5, color=lane)
arrow(s, 5.88, 2.39, 6.6, 2.94, color=lane)
arrow(s, 5.88, 4.59, 6.6, 3.72, color=lane)
arrow(s, 9.1, 3.32, 9.75, 3.32, color=lane)

notes = [
    ("No internal HTTP hop", "The page calls the service function in the same process."),
    ("Zod at the boundary", "Writes validate in the browser and again on the server, then router.refresh()."),
    ("One pair of DTOs", "ApiSummary / ApiDetail defined once in src/lib/types.ts — no drift."),
]
nx = M
for i, (title, body) in enumerate(notes):
    x = M + i * (3.9 + 0.06)
    text(s, x, 5.5, 3.7, 0.3, [{"t": title, "size": 11, "bold": True, "color": INK}])
    text(s, x, 5.78, 3.7, 0.8, [{"t": body, "size": 10.5, "color": MUTED, "line_spacing": 1.15}])
    if i < 2:
        rect(s, x + 3.78, 5.52, 0.012, 0.95, fill=BORDER)
footer(s)

# ================================================================ 8 · data model
s = new_slide()
header(s, "Data model", "Two tables, an enum, and a cascade",
       "Endpoints are rows, not a JSON column — that is what makes search, counting and filtering SQL problems.")
card(s, M, 2.06, 5.72, 3.35, fill=WHITE, line=BORDER)
text(s, M + 0.3, 2.2, 5.1, 0.3,
     [{"t": "model Api", "size": 12, "bold": True, "font": MONO, "color": ACCENT_STRONG}])
api_fields = [
    ("id", "String @id", "slug → /apis/scheduler"),
    ("name", "String @unique", "409 on duplicates"),
    ("category", "String", "indexed, free text + suggestions"),
    ("description", "String", "10–280 chars"),
    ("internal", "Boolean", "visibility badge, default false"),
    ("endpoints", "Endpoint[]", "1:n, cascade delete"),
    ("updatedAt", "DateTime", "drives \"Recently updated\""),
]
fy = 2.58
for name, typ, note in api_fields:
    text(s, M + 0.3, fy, 1.35, 0.28, [{"t": name, "size": 10.5, "font": MONO, "color": INK}])
    text(s, M + 1.62, fy, 1.55, 0.28, [{"t": typ, "size": 10.5, "font": MONO, "color": MUTED}])
    text(s, M + 3.2, fy, 2.35, 0.28, [{"t": note, "size": 9.5, "color": FAINT}])
    fy += 0.36

card(s, M + 5.86, 2.06, 5.9, 3.35, fill=WHITE, line=BORDER)
text(s, M + 6.16, 2.2, 5.2, 0.3,
     [{"t": "model Endpoint", "size": 12, "bold": True, "font": MONO, "color": ACCENT_STRONG}])
ep_fields = [
    ("id", "String @id", "cuid()"),
    ("apiId", "String", "FK → Api, onDelete: Cascade"),
    ("method", "HttpMethod", "enum GET POST PUT PATCH DELETE"),
    ("path", "String", "must start with /"),
    ("summary", "String", "searchable"),
    ("position", "Int", "author order, not alphabetical"),
    ("(apiId, method, path)", "@@unique", "duplicates rejected by the DB"),
]
fy = 2.58
for name, typ, note in ep_fields:
    text(s, M + 6.16, fy, 2.0, 0.28, [{"t": name, "size": 10, "font": MONO, "color": INK}])
    text(s, M + 8.2, fy, 1.25, 0.28, [{"t": typ, "size": 10, "font": MONO, "color": MUTED}])
    text(s, M + 9.55, fy, 2.15, 0.28, [{"t": note, "size": 9.5, "color": FAINT}])
    fy += 0.36

why = [
    ("Search, count and filter in SQL",
     "An endpoint path matches a search; _count feeds the card badge; the method filter is a some-relation query."),
    ("Readable URLs without a lookup table",
     "The fixture already ships slugs, so the slug is the primary key. New APIs slugify their name."),
    ("Order belongs to the author",
     "position keeps GET /jobs before GET /jobs/{jobId}, the way the fixture and a developer expect."),
]
for i, (title, body) in enumerate(why):
    x = M + i * 3.96
    rect(s, x, 5.62, 0.05, 0.95, fill=ACCENT)
    text(s, x + 0.2, 5.58, 3.6, 0.3, [{"t": title, "size": 11, "bold": True, "color": INK}])
    text(s, x + 0.2, 5.86, 3.62, 0.85,
         [{"t": body, "size": 10, "color": MUTED, "line_spacing": 1.15}])
footer(s)

# ================================================================ 9 · two entry points
s = new_slide()
header(s, "Contract design", "Cheap lists, complete details",
       "Two response shapes and two entry points — deliberate, and each one is measured.")
rows = [["Surface", "Path", "Cost", "Validation", "Reusable"],
        ["Reads", "Server Component → service", "1 DB query, no network hop", "Zod on writes only", "No"],
        ["Writes", "Browser → REST → service", "1 HTTP request + 1 query", "Zod at the trust boundary", "Yes — any client"]]
table(s, M, 2.04, [1.35, 3.5, 2.6, 2.85, 1.53], rows, row_h=0.5, header_h=0.36, size=11,
      header_size=9.5, bold_first_col=True)

metric(s, M, 3.62, 2.9, 1.5, "4.3 KB", "catalog payload", "all 21 APIs, summary shape")
metric(s, M + 3.12, 3.62, 2.9, 1.5, "18.5 KB", "same data, detail shape", "all 21 APIs with every endpoint")
card(s, M + 6.24, 3.62, 5.53, 1.5, fill=CARD)
text(s, M + 6.5, 3.76, 5.05, 1.3,
     [{"t": "~205 bytes per card vs ~880 bytes per API in full", "size": 11, "bold": True,
       "color": INK},
      {"t": "A 500-API catalog still sends ~200 bytes per card, and an API with 200 endpoints "
            "cannot slow the catalog down.", "size": 10, "color": MUTED, "space_before": 4,
       "line_spacing": 1.15}])

card(s, M, 5.34, CONTENT_W, 1.42, fill=WHITE, line=BORDER)
text(s, M + 0.3, 5.48, 5.6, 0.3,
     [{"t": "WHAT I REJECTED", "size": 9.5, "bold": True, "color": MUTED}])
text(s, M + 0.3, 5.76, 5.5, 0.9,
     [{"t": "• Server Actions for writes — hides the REST contract the brief asks for.",
       "size": 10.5, "color": INK, "space_after": 4},
      {"t": "• One fat payload everywhere — 4× the bytes for a card grid.",
       "size": 10.5, "color": INK, "space_after": 4}])
text(s, M + 6.1, 5.76, 5.5, 0.9,
     [{"t": "• Browser-side reads — extra round-trip, empty first paint, no HTML for crawlers or JS-off.",
       "size": 10.5, "color": INK, "space_after": 4},
      {"t": "• An internal fetch to our own API — serialization, socket and a hop to reach the same function.",
       "size": 10.5, "color": INK, "space_after": 4}])
footer(s)

# ================================================================ 10 · REST
s = new_slide()
header(s, "REST surface", "Seven routes cover the whole brief",
       "Every response is { data } or { error: { code, message, details? } } — one predictable shape.")
rows = [["Route", "Behaviour"],
        ["GET    /api/apis", "?q= &category= &internal= &method= &sort= &page= &pageSize= → summary items + meta"],
        ["POST   /api/apis", "201 · creates the API and its endpoints in the submitted order"],
        ["GET    /api/apis/:id", "200 / 404 · includes every endpoint in position order"],
        ["PATCH  /api/apis/:id", "Partial update; sending endpoints replaces the whole list"],
        ["DELETE /api/apis/:id", "204 · cascades to the endpoints"],
        ["GET    /api/categories", "[{ category, count }], alphabetical"],
        ["GET    /api/health", "200 ok / 503 when PostgreSQL is unreachable"]]
table(s, M, 2.06, [2.75, 9.08], rows, row_h=0.44, header_h=0.36, size=11.5,
      header_size=9.5, mono_cols=(0,))
text(s, M, 5.62, CONTENT_W, 0.4,
     [{"t": "STATUS CODES", "size": 9.5, "bold": True, "color": MUTED}])
codes = [("200", "ok"), ("201", "created"), ("204", "deleted"), ("400", "malformed JSON"),
         ("404", "unknown id"), ("409", "duplicate name"), ("422", "validation"), ("500", "unexpected")]
labels = [f"{code} {label}" for code, label in codes]
pill_w = [measure(label, 9.5) + 0.34 for label in labels]
gap = min(0.16, (CONTENT_W - sum(pill_w)) / (len(labels) - 1))
cx = M
for label, w in zip(labels, pill_w):
    rect(s, cx, 5.94, w, 0.44, fill=CARD, line=BORDER, radius=0.3)
    text(s, cx, 6.02, w, 0.3, [{"t": label, "size": 9.5, "color": INK}],
         align=PP_ALIGN.CENTER)
    cx += w + gap
text(s, M, 6.52, CONTENT_W, 0.4,
     [{"t": "Unknown sort keys fall back to name-asc — a stale bookmark should never 400. "
            "?method=DELETE returns the 11 APIs that expose a DELETE route.",
       "size": 10.5, "color": MUTED}])
footer(s)

# ================================================================ 11 · validation
s = new_slide()
header(s, "Validation & writes", "One schema, actionable errors, race-free ids",
       "src/lib/schemas/api.ts is the single source of truth for the form, the REST layer and the seed.")
columns = [
    ("ONE SCHEMA, THREE CALLERS",
     ["name 2–80 · category 2–40 · description 10–280",
      "path starts with /, no spaces; 1–50 endpoints",
      "no duplicate METHOD path pairs; PATCH rejects an empty body",
      "The same schema validates apis.json at seed time, so a hand-edited fixture fails loudly."]),
    ("ERRORS A CLIENT CAN ACT ON",
     ["422 returns details[].field, e.g. 'endpoints.2.path'",
      "The form maps that path onto the exact input, so both sides look identical",
      "409 for a duplicate name, 400 for malformed JSON, 404 for an unknown id",
      "Constraint errors are parsed, so a name conflict is never reported as an id conflict."]),
    ("COLLISION-SAFE IDS, NO RACE",
     ["Insert with the name's slug; unique(id) fires on a clash",
      "Retry with a random 8-char suffix, up to 3 attempts",
      "No \"is this id free?\" pre-check — between check and insert another request can take it",
      "A test hits the concurrent case against real Postgres."]),
]
for i, (title, items) in enumerate(columns):
    x = M + i * 4.0
    card(s, x, 2.06, 3.83, 3.9, fill=WHITE, line=BORDER)
    text(s, x + 0.28, 2.24, 3.3, 0.3, [{"t": title, "size": 9, "bold": True, "color": ACCENT}])
    text(s, x + 0.28, 2.6, 3.3, 3.2,
         [{"t": item, "size": 10.5, "color": INK, "bullet": "•", "space_after": 11}
          for item in items])
card(s, M, 6.14, CONTENT_W, 0.62, fill=CARD, line=BORDER)
text(s, M + 0.28, 6.28, CONTENT_W - 0.6, 0.4,
     [{"t": "Cost of double validation: a few milliseconds. Benefit: the REST API is public to any consumer, "
            "so the browser cannot be the only guard.", "size": 10.5, "color": MUTED}])
footer(s)

# ================================================================ 12 · seed
s = new_slide()
header(s, "Data integrity", "Seeding never overwrites your work",
       "The fixture is an import, not a live data source — and restoring it is always explicit.")
rows = [["Command", "Mode", "Behaviour"],
        ["npm run db:seed", "import", "Creates only what is missing; existing rows, edits and demo additions survive"],
        ["npm run db:restore", "restore", "Resets every fixture record to apis.json and removes APIs that are not in it"],
        ["npm run db:reset", "schema + restore", "prisma migrate reset, then the restore"]]
table(s, M, 2.06, [2.0, 1.7, 8.13], rows, row_h=0.52, header_h=0.36, size=10.5,
      header_size=9.5, mono_cols=(0,))

card(s, M, 4.06, 5.72, 2.5, fill=DARK, line=None)
text(s, M + 0.28, 4.2, 5.2, 0.3,
     [{"t": "LIVE IN THE DEMO", "size": 9, "bold": True, "color": ON_DARK_MUTED}])
transcript = [
    ("$ npm run db:seed", ON_DARK),
    ("  Imported 0 new API(s); 21 fixture API(s) already existed.", RGBColor(0x6B, 0x84, 0xA8)),
    ("# edit Job Execution in the UI", ON_DARK_MUTED),
    ("$ npm run db:seed", ON_DARK),
    ("  the edit survives — import never overwrites", RGBColor(0x6B, 0x84, 0xA8)),
    ("$ npm run db:restore", ON_DARK),
    ("  Restored 21 fixture APIs; the edit is gone", RGBColor(0x6B, 0x84, 0xA8)),
]
text(s, M + 0.28, 4.52, 5.2, 1.9,
     [{"t": line, "size": 9.5, "font": MONO, "color": color, "space_after": 5}
      for line, color in transcript])

card(s, M + 5.9, 4.06, 5.86, 2.5, fill=WHITE, line=BORDER)
text(s, M + 6.18, 4.2, 5.3, 0.3,
     [{"t": "WHY THIS IS THE INTERESTING PART", "size": 9, "bold": True, "color": MUTED}])
seed_points = [
    "Both modes run in a single Prisma transaction: a failure rolls back, never half-imported.",
    "Idempotent — run the import ten times and the catalog is unchanged after the first.",
    "Timestamps are the database's real import time; nothing is invented to make \"recently updated\" look busy.",
    "Endpoint order comes from the fixture via position, not from sorting.",
]
text(s, M + 6.18, 4.56, 5.3, 1.9,
     [{"t": p, "size": 10.5, "color": INK, "bullet": "•", "space_after": 9} for p in seed_points])
footer(s)

# ================================================================ 13 · URL is the state
s = new_slide()
header(s, "Interaction model", "The URL is the state",
       "Every filter, sort, page and view is a query parameter — so a link is a saved search.")
card(s, M, 2.06, CONTENT_W, 0.95, fill=DARK, line=None)
text(s, M + 0.32, 2.2, 11.2, 0.7,
     [{"t": "/?q=job&category=Compute&method=GET&sort=endpoints-desc&page=2&view=list",
       "size": 14, "font": MONO, "color": RGBColor(0x8F, 0xA8, 0xFF)},
      {"t": "q · category · internal · method · sort · page · pageSize · view · from",
       "size": 9.5, "color": ON_DARK_MUTED, "space_before": 3, "font": MONO}])
benefits = [("Shareable", "Paste the URL in Slack and the recipient sees the same list."),
            ("Refresh-safe", "No client cache to rebuild; the server renders it again."),
            ("Works without JS", "Sidebar, pagination and filters are plain links."),
            ("Debounced search", "300 ms, with an \"Updating results…\" live region.")]
for i, (title, body) in enumerate(benefits):
    x = M + i * 3.0
    card(s, x, 3.26, 2.83, 1.5, fill=CARD, line=BORDER)
    text(s, x + 0.24, 3.44, 2.35, 0.3, [{"t": title, "size": 11.5, "bold": True, "color": INK}])
    text(s, x + 0.24, 3.76, 2.4, 0.9,
         [{"t": body, "size": 10, "color": MUTED, "line_spacing": 1.15}])

card(s, M, 4.96, CONTENT_W, 1.8, fill=WHITE, line=BORDER)
text(s, M + 0.3, 5.12, 7.4, 0.3,
     [{"t": "AND \"BACK\" HAS TO CARRY THEM", "size": 9.5, "bold": True, "color": MUTED}])
text(s, M + 0.3, 5.44, 6.4, 1.2,
     [{"t": "The card link carries the current catalog URL as ?from=…; the breadcrumb and the "
            "post-delete redirect use it, and it is threaded through the edit page too.",
       "size": 11, "color": INK, "line_spacing": 1.2},
      {"t": "safeInternalPath() rejects absolute URLs, protocol-relative //host, hashes and over-long "
            "values — the parameter can only ever point inside this app.",
       "size": 10.5, "color": MUTED, "space_before": 6, "line_spacing": 1.2}])
rect(s, M + 6.9, 5.2, 0.012, 1.35, fill=BORDER)
text(s, M + 7.15, 5.3, 4.4, 1.3,
     [{"t": "/apis/scheduler?from=%2F%3Fq%3Djob", "size": 10, "font": MONO, "color": ACCENT_STRONG},
      {"t": "→ breadcrumb \"Catalog\" restores q=job", "size": 9.5, "font": MONO, "color": MUTED,
       "space_before": 3},
      {"t": "→ no history.back(), no document.referrer,", "size": 9.5, "font": MONO, "color": MUTED,
       "space_before": 3},
      {"t": "   so a shared or reloaded link still works", "size": 9.5, "font": MONO, "color": MUTED,
       "space_before": 1}])
footer(s)

# ================================================================ 14 · UI & a11y
s = new_slide()
header(s, "Interface & accessibility", "Calm by default, accessible on purpose",
       "Enterprise developer-portal information architecture — one strong line per item, monospace only where it means something.")
card(s, M, 2.04, 5.1, 4.05, fill=CARD, line=BORDER)
picture(s, "docs/catalog-dark.png", M + 0.18, 2.2, 4.74, 3.05)
text(s, M + 0.3, 5.36, 4.6, 0.6,
     [{"t": "Dark theme from prefers-color-scheme", "size": 10.5, "bold": True, "color": INK},
      {"t": "One token block, no toggle, no state to hydrate", "size": 9.5, "color": MUTED,
       "space_before": 2}])
a11y = [
    ("axe-core, zero violations", "Catalog, detail page and editor — light and dark themes, 5 rule sets."),
    ("Contrast asserted in unit tests", "≥ 4.5:1 for all text incl. method badges, ≥ 3:1 for input borders."),
    ("One tab stop per card", "The whole card is a single link with a visible focus ring; no nested targets."),
    ("Real semantics", "Skip link, landmarks, aria-current, aria-live counts, aria-invalid + role=\"alert\"."),
    ("Native <dialog> confirm", "aria-labelledby, autofocused Cancel — no hand-rolled focus trap."),
]
text(s, M + 5.4, 2.16, 6.4, 3.9,
     [item for title, body in a11y
      for item in ({"t": title, "size": 11, "bold": True, "color": INK, "bullet": "•",
                    "space_after": 1},
                   {"t": body, "size": 10, "color": MUTED, "space_after": 9})])
card(s, M, 6.2, CONTENT_W, 0.6, fill=CARD, line=BORDER)
text(s, M + 0.28, 6.33, CONTENT_W - 0.6, 0.4,
     [{"t": "Axe caught a real WCAG 2.5.3 failure: an aria-label on the cards contradicted the visible text. "
            "Fixed by making the visible text the accessible name. No screen-reader pass yet — not claimed.",
       "size": 10, "color": MUTED}])
footer(s)

# ================================================================ 15 · tests & CI
s = new_slide()
header(s, "Quality", "174 tests where they catch real breakage",
       "The UI is covered end to end rather than by component tests; the silent-breakage layers are unit tested.")
rows = [["Layer", "Command", "Count", "What it protects"],
        ["Unit", "npm test", "111", "URL contract, link safety, Zod rules, sort → orderBy, envelope, contrast tokens (1 s, no DB)"],
        ["Integration", "npm run test:integration", "29", "REST handlers vs real PostgreSQL: 201/409/422/404/204, search, filters, sorting, cascade — plus the seed contract"],
        ["E2E", "npm run test:e2e", "34", "Cards, search, filters, sort, pagination, detail order, breadcrumb return, CRUD round trip, axe scan"]]
table(s, M, 2.04, [1.45, 2.55, 0.8, 7.03], rows, row_h=0.62, header_h=0.36, size=10.5,
      header_size=9.5, bold_first_col=True, mono_cols=(1,),
      aligns=[None, None, PP_ALIGN.CENTER, None])

text(s, M, 4.72, CONTENT_W, 0.3,
     [{"t": "CI — .github/workflows/ci.yml, three parallel jobs on every push and PR",
       "size": 11, "bold": True, "color": INK}])
jobs = [("quality", "npm ci · prisma generate · Prettier · ESLint --max-warnings 0 · tsc --noEmit · unit"),
        ("integration", "Postgres 16 service container · creates apihub_test · runs the integration suite"),
        ("e2e", "Postgres 16 · migrate + seed · Chromium · build · Playwright on :3100 · report uploaded on failure")]
for i, (name, body) in enumerate(jobs):
    x = M + i * 3.96
    card(s, x, 5.1, 3.8, 1.15, fill=CARD, line=BORDER)
    text(s, x + 0.24, 5.22, 3.4, 0.3, [{"t": name, "size": 11, "bold": True, "color": ACCENT_STRONG}])
    text(s, x + 0.24, 5.5, 3.4, 0.7,
         [{"t": body, "size": 9.5, "color": MUTED, "line_spacing": 1.15}])
text(s, M, 6.42, CONTENT_W, 0.4,
     [{"t": "Trade-off, stated up front: no component tests — a server-rendered card would mostly re-assert markup "
            "that the browser tests already cover.", "size": 10.5, "color": MUTED}])
footer(s)

# ================================================================ 16 · trade-offs
s = new_slide()
header(s, "Engineering judgement", "Decisions, and what each one costs",
       "Six trade-offs a reviewer is most likely to probe — with the cost accepted, not hidden.")
tradeoffs = [
    ("Server-rendered reads, REST writes",
     "Cost: two entry points to one service — held together by a single service layer and one DTO pair."),
    ("The URL is the state",
     "Cost: a round trip per query, mitigated by a 300 ms debounce; no fuzzy relevance ranking."),
    ("Summary vs detail payloads",
     "Cost: two calls when a client needs everything; in exchange the grid stays 4× lighter."),
    ("internal is a flag, not auth",
     "Cost: anyone who can reach the app can mutate the catalog. Auth is the first next step."),
    ("No optimistic UI",
     "Cost: tens of milliseconds after a mutation; in exchange the screen never shows a state the DB lacks."),
    ("PostgreSQL via Docker",
     "Cost: Docker must run (SQLite is a documented 3-line fallback); in exchange real SQL and a real CI service."),
]
for i, (title, body) in enumerate(tradeoffs):
    col, row = i % 2, i // 2
    x = M + col * 5.98
    y = 2.06 + row * 1.55
    card(s, x, y, 5.86, 1.36, fill=WHITE if col else CARD, line=BORDER)
    rect(s, x, y + 0.16, 0.045, 1.04, fill=ACCENT)
    text(s, x + 0.26, y + 0.16, 5.4, 0.32,
         [{"t": title, "size": 11.5, "bold": True, "color": INK}])
    text(s, x + 0.26, y + 0.52, 5.42, 0.75,
         [{"t": body, "size": 10, "color": MUTED, "line_spacing": 1.15}])
text(s, M, 6.62, CONTENT_W, 0.3,
     [{"t": "The README lists 27 of these, each with the reasoning and the alternative that was rejected.",
       "size": 10, "color": FAINT}])
footer(s)

# ================================================================ 17 · close
s = new_slide(DARK)
rect(s, 0, 0, 13.333, 7.5, fill=DARK)
rect(s, 6.9, -1.4, 7.5, 7.5, fill=RGBColor(0x12, 0x19, 0x2C), radius=0.5)
text(s, M, 0.72, 6.0, 0.3,
     [{"t": "WHERE IT GOES NEXT", "size": 10.5, "bold": True, "color": ACCENT}])
text(s, M, 1.05, 6.2, 0.6, [{"t": "Built to be extended", "size": 26, "bold": True, "color": WHITE}])
nexts = [
    ("Auth + per-role access", "The internal flag is the natural first rule."),
    ("Per-endpoint CRUD & reorder", "PUT /apis/:id/endpoints; drag-to-reorder rewrites position."),
    ("OpenAPI import", "Generate the catalog instead of entering it by hand."),
    ("ETag / If-Match", "Concurrent edits without last-write-wins."),
    ("Audit log + keyset pagination", "Who changed what; paging that survives growth."),
    ("Read-only MCP adapter", "list_apis / get_api over the same service — documented, not built."),
]
ny = 1.92
for title, body in nexts:
    text(s, M, ny, 6.1, 0.28, [{"t": title, "size": 11.5, "bold": True, "color": ON_DARK}])
    text(s, M + 0.02, ny + 0.26, 6.15, 0.3,
         [{"t": body, "size": 10, "color": ON_DARK_MUTED}])
    ny += 0.76

text(s, 7.35, 1.5, 5.3, 0.5, [{"t": "Questions?", "size": 30, "bold": True, "color": WHITE}])
text(s, 7.35, 2.16, 5.2, 0.5,
     [{"t": "The codebase is running — I can open any file, any query, any test.",
       "size": 11.5, "color": ON_DARK_MUTED, "line_spacing": 1.2}])
rect(s, 7.35, 2.9, 5.0, 0.012, fill=RGBColor(0x2C, 0x38, 0x55))
text(s, 7.35, 3.1, 5.2, 2.6,
     [{"t": "APP", "size": 9, "bold": True, "color": ON_DARK_MUTED, "space_after": 2},
      {"t": APP_URL, "size": 12.5, "font": MONO, "color": RGBColor(0x8F, 0xA8, 0xFF),
       "space_after": 12},
      {"t": "CODE", "size": 9, "bold": True, "color": ON_DARK_MUTED, "space_after": 2},
      {"t": REPO_URL, "size": 12.5, "font": MONO, "color": RGBColor(0x8F, 0xA8, 0xFF),
       "space_after": 12},
      {"t": "READ FIRST", "size": 9, "bold": True, "color": ON_DARK_MUTED, "space_after": 2},
      {"t": "README.md §2, §5, §13 · docs/PRESENTATION.md", "size": 10.5, "font": MONO,
       "color": ON_DARK}])
text(s, 7.35, 6.5, 5.2, 0.4,
     [{"t": "Renee Thomsen · rcthomsen19@gmail.com", "size": 10, "color": ON_DARK_MUTED}])

# ---------------------------------------------------------------- notes pages
# Short cues for presenter view. The full script lives in docs/SPEAKER-NOTES.md.
NOTES = [
    "Open: thanks for the time. APIHub is a browsable, editable catalog for the 21 Datavane APIs in "
    "apis.json — UI, REST API, database, tests and CI, all here. It is running on this laptop right "
    "now and the repo link is on the slide. Plan: 10 minutes of product, 10 of decisions, 10 of code.",

    "Five requirements, five delivery lines. Map each one to a file and a test rather than reading it "
    "aloud: the fixture import, the catalog, CRUD over REST, the reference page, and the test suite. "
    "Emphasise that the numbers are imported and validated, not asserted in prose.",

    "Point at 21 / 117 / 6 / 174. The point of the slide is that this is a discovery tool: cards, "
    "sidebar counts, SQL search over four fields, server-side sorting. Then read only the two or three "
    "bullets that surprise people (endpoint path search, method filter, filters survive the round trip).",

    "One line per row: choice, then why. If time is short, defend only four — App Router reads on the "
    "server, TypeScript strict, Zod as one schema, PostgreSQL for real SQL. The rest can be skimmed.",

    "This is the app link: http://localhost:3000. `npm run setup` builds env, Postgres, migrations, the "
    "import and a test database in one idempotent command; `npm run dev` serves it. Mention the port "
    "fallback if 3000 is busy on the day, and that the panel can curl /api/apis while the UI is open.",

    "Two screens: the catalog and the reference page. Prefer driving the live app here; keep the "
    "screenshots as the fallback if the network or Docker misbehaves. Name the one tab stop per card "
    "and the endpoint order (author order, not alphabetical).",

    "The architectural decision: reads are Server Components calling the service in-process; writes are "
    "client components calling the REST API, then router.refresh(). No internal HTTP hop. One service, "
    "one pair of DTOs — that is what stops the two entry points from drifting.",

    "Endpoints are rows, not a JSON column: that is why search, counting and method filtering are SQL. "
    "Slug is the primary key, position preserves author order, cascade keeps delete a single statement.",

    "Two payload shapes, measured: 4.3 KB for all 21 summaries versus 18.5 KB for the detail shapes. "
    "Then the rejections — Server Actions would have hidden the REST contract, browser reads would have "
    "paid a round trip and an empty first paint.",

    "Seven routes, one envelope, and an explicit status-code list. The one worth saying out loud: "
    "unknown sort keys fall back to name-asc so a stale bookmark never 400s.",

    "Three arguments: one schema for form, REST and seed; 422 details map onto the exact input field; "
    "ids retry on the unique constraint instead of a check-then-insert race.",

    "Best live moment in the deck. Run db:seed, edit a description in the UI, run db:seed again (the "
    "edit survives), then db:restore. Both modes are one transaction, so a failure cannot leave a "
    "half-imported catalog.",

    "The URL is the state: shareable, refresh-safe, and the sidebar works without JavaScript. ?from= "
    "carries the filtered catalog back to the user, validated by safeInternalPath so it cannot leave "
    "the app.",

    "Accessibility is measured, not claimed: axe-core on three pages in two themes with zero "
    "violations, token contrast asserted in a unit test, and it caught a real WCAG 2.5.3 failure. Say "
    "plainly what is not done: no screen-reader pass, no 400% zoom check.",

    "174 tests, and where they sit: unit for the silent-breakage layers (URL contract, sort mapping, "
    "validation, tokens), integration against real Postgres including the seed contract, Playwright for "
    "the UI. Three CI jobs, Postgres service containers, report uploaded on failure.",

    "Pick three and defend them rather than reading all six: two entry points, URL as state, internal "
    "as a flag rather than auth. Naming the cost is the point — the README lists 27 of them.",

    "Close on extension: auth first, then per-endpoint CRUD and OpenAPI import. The DTOs and service "
    "would already back a read-only MCP adapter, which is documented and deliberately not built. Then "
    "hand over: the codebase is running, so any file, query or test is fair game.",
]
for slide, note in zip(prs.slides, NOTES):
    slide.notes_slide.notes_text_frame.text = note

OUT.parent.mkdir(parents=True, exist_ok=True)
prs.save(str(OUT))
print(f"wrote {OUT.relative_to(ROOT)} — {len(prs.slides._sldIdLst)} slides")

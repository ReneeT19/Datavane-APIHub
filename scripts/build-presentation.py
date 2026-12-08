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
        runs = spec.get("runs") or [spec]
        first = True
        for part in runs:
            run = p.add_run()
            run.text = part["t"]
            font = run.font
            font.name = part.get("font", SANS)
            font.size = Pt(part.get("size", 13))
            font.bold = part.get("bold", False)
            font.italic = part.get("italic", False)
            font.color.rgb = part.get("color", INK)
            first = False
        size = runs[0].get("size", 13)
        if spec.get("bullet"):
            _bullet(p, spec["bullet"], size, spec.get("bullet_color", ACCENT))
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
glow = rect(s, 8.6, 3.6, 6.4, 6.4, fill=RGBColor(0x14, 0x1B, 0x30), radius=0.5)
glow.line.fill.background()
rect(s, M, 1.05, 0.06, 1.5, fill=ACCENT)
text(s, M + 0.32, 1.0, 9.0, 0.4,
     [{"t": "DATAVANE · TECHNICAL INTERVIEW", "size": 11, "bold": True, "color": ACCENT}])
text(s, M + 0.32, 1.42, 10.0, 1.0,
     [{"t": "APIHub", "size": 54, "bold": True, "color": WHITE}])
text(s, M + 0.32, 2.42, 9.6, 0.9,
     [{"t": "A browsable, editable catalog for the 21 Datavane APIs —\n"
           "the next 20 minutes are a live demo of it and of the code behind it.",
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

# ================================================================ 2 · what it is
s = new_slide()
header(s, "What it is", "A catalog for the 21 Datavane APIs",
       "Browse, search and filter the catalog, then create, edit or delete an API — open one for its endpoint reference.")
metrics = [("21", "APIs", "Every record in apis.json"),
           ("117", "endpoints", "59 GET · 36 POST · 13 DELETE · 5 PATCH · 4 PUT"),
           ("6", "categories", "Analytics, Data, Identity, Compute, Platform, Messaging"),
           ("174", "tests", "Unit, integration and browser, green in CI")]
mw, gap = 2.75, 0.28
for i, (value, label, note) in enumerate(metrics):
    metric(s, M + i * (mw + gap), 2.06, mw, 1.56, value, label, note)

card(s, M, 3.8, 5.5, 2.52, fill=CARD)
text(s, M + 0.3, 3.96, 4.9, 0.3,
     [{"t": "THE BRIEF", "size": 9.5, "bold": True, "color": MUTED}])
text(s, M + 0.3, 4.32, 4.95, 1.85, [
    {"t": "Catalogue the ~20 Datavane APIs shipped in apis.json", "size": 11.5, "color": INK,
     "bullet": "•", "space_after": 8},
    {"t": "List them, with search and sorting", "size": 11.5, "color": INK, "bullet": "•",
     "space_after": 8},
    {"t": "Add, edit and delete APIs", "size": 11.5, "color": INK, "bullet": "•",
     "space_after": 8},
    {"t": "Open one API to read its endpoints", "size": 11.5, "color": INK, "bullet": "•",
     "space_after": 8},
    {"t": "React + TypeScript front end, Node back end, a real data source", "size": 11.5,
     "color": INK, "bullet": "•", "space_after": 8},
])

card(s, M + 5.83, 3.8, 6.0, 2.52, fill=WHITE, line=BORDER)
text(s, M + 6.13, 3.96, 5.4, 0.3,
     [{"t": "WHAT YOU WILL SEE IN THE DEMO", "size": 9.5, "bold": True, "color": ACCENT}])
demo_items = [
    ("Cards by default", " — one link, one tab stop, keyboard friendly"),
    ("Search across five fields", " — including endpoint path and summary"),
    ("Filters live in the URL", " — sort, category, method, visibility, paging"),
    ("A reference page per API", " — author-ordered endpoints, View JSON"),
    ("One-command setup", " — Postgres, migrations, import, test DB"),
]
text(s, M + 6.13, 4.3, 5.45, 1.9, [
    {"runs": [{"t": lead, "size": 11.5, "bold": True, "color": INK},
              {"t": rest, "size": 11, "color": MUTED}],
     "bullet": "•", "bullet_color": ACCENT_STRONG, "space_after": 10}
    for lead, rest in demo_items
])

text(s, M, 6.44, CONTENT_W, 0.3,
     [{"t": "Nothing is hard-coded or mocked: every count on screen is computed by PostgreSQL, "
            "and the data is imported from apis.json and validated at import.",
       "size": 10.5, "color": MUTED}])
footer(s)

# ================================================================ 3 · stack
s = new_slide()
header(s, "Tech stack", "Six choices, one reason each",
       "The required stack, with the boring option chosen deliberately at every layer.")
rows = [["Layer", "Choice", "Why it earns its place"],
        ["UI", "Next.js 15 App Router · React 19 · TypeScript strict",
         "Reads render on the server: HTML in the first response, no browser fetch"],
        ["Styling", "SCSS Modules over CSS custom-property tokens",
         "One token block; dark mode costs no client state"],
        ["API", "Route handlers under /api (Node runtime)",
         "Plain REST — the UI is just the first consumer"],
        ["Validation", "Zod",
         "One schema for the form, the REST layer and the seed fixture"],
        ["Data", "PostgreSQL 16 (Docker) · Prisma 6",
         "SQL search, relation sorting and _count; migrations as files"],
        ["Tests & CI", "Vitest · Playwright · axe-core · GitHub Actions",
         "111 unit · 29 integration · 34 E2E; three parallel CI jobs"]]
table(s, M, 2.04, [1.65, 4.3, 5.88], rows, row_h=0.56, header_h=0.36, size=11,
      header_size=9.5, bold_first_col=True)
text(s, M, 6.52, CONTENT_W, 0.4,
     [{"t": "Requirements: Node 20.9+ and Docker. No paid services, no hosted database, "
            "no hidden setup — and the same code runs in CI.",
       "size": 10.5, "color": MUTED}])
footer(s)

# ================================================================ 4 · architecture
s = new_slide()
header(s, "Architecture", "One service layer, two entry points",
       "Worth knowing before the demo: reads never cross the network to our own API, writes always cross the REST boundary.")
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

notes_rows = [
    ("Reads: no HTTP hop", "Server Components call the service function in the same process — one query, HTML in the first response."),
    ("Writes: one trust boundary", "Client components call /api/**, Zod validates, then router.refresh() re-renders the server tree."),
    ("One pair of DTOs", "ApiSummary and ApiDetail are defined once in src/lib/types.ts, so the two paths cannot drift."),
]
for i, (title, body) in enumerate(notes_rows):
    x = M + i * 3.96
    text(s, x, 5.5, 3.7, 0.3, [{"t": title, "size": 11, "bold": True, "color": INK}])
    text(s, x, 5.78, 3.7, 0.85, [{"t": body, "size": 10, "color": MUTED, "line_spacing": 1.15}])
    if i < 2:
        rect(s, x + 3.78, 5.52, 0.012, 0.95, fill=BORDER)
footer(s)

# ================================================================ 5 · highlights
s = new_slide()
header(s, "Implementation highlights", "Six things worth knowing before the demo",
       "The parts of this implementation I would want a reviewer to notice — each with the trade-off already paid for.")
highlights = [
    ("Discovery-first cards",
     "The whole card is one link and one tab stop, and every filter, sort and page lives in the URL. Filters "
     "survive the way back via a validated ?from= parameter."),
    ("Cheap lists, complete details",
     "Summary and detail are different shapes on purpose: 4.3 KB for all 21 APIs versus 18.5 KB in detail "
     "form — about 205 bytes per card."),
    ("One schema, three callers",
     "src/lib/schemas/api.ts validates the form, the REST layer and apis.json at seed time, and 422 field "
     "paths map straight onto the matching input."),
    ("Race-free ids",
     "New APIs take the slug of their name; if the unique id fires — even against a concurrent request — the "
     "service retries with a random suffix. No pre-check, no check-then-insert race."),
    ("Seeding never overwrites",
     "db:seed imports only what is missing; db:restore is explicit. Both run in one transaction, and "
     "timestamps are the database's real import time."),
    ("Accessible by construction",
     "axe-core on catalog, detail and editor in light and dark with zero violations, and text/background "
     "contrast asserted in a unit test — it caught a real WCAG 2.5.3 failure."),
]
for i, (title, body) in enumerate(highlights):
    col, row = i % 2, i // 2
    x = M + col * 5.98
    y = 2.04 + row * 1.48
    card(s, x, y, 5.86, 1.32, fill=WHITE if col else CARD, line=BORDER)
    rect(s, x, y + 0.16, 0.045, 1.0, fill=ACCENT)
    text(s, x + 0.26, y + 0.14, 5.4, 0.3, [{"t": title, "size": 11.5, "bold": True, "color": INK}])
    text(s, x + 0.26, y + 0.48, 5.42, 0.78,
         [{"t": body, "size": 9.5, "color": MUTED, "line_spacing": 1.15}])
text(s, M, 6.56, CONTENT_W, 0.3,
     [{"t": "The README lists 27 decisions with the reasoning and the rejected alternative behind each.",
       "size": 10, "color": FAINT}])
footer(s)

# ================================================================ 6 · next
s = new_slide()
header(s, "Future enhancements", "Next, and where each one lands",
       "Additive work only — the service layer and the DTOs stay as they are.")
rows = [["Next step", "Where it lands in the code", "Why this one"],
        ["Auth + per-role access", "middleware + a role column; the internal flag becomes the first rule",
         "the catalog is writable by anyone who can reach it"],
        ["Per-endpoint CRUD & reorder", "PUT /apis/:id/endpoints; drag-to-reorder rewrites position",
         "today PATCH replaces the whole endpoint list"],
        ["OpenAPI import", "POST /api/apis/import, reusing the Zod endpoint schema",
         "the catalog stops being hand-entered"],
        ["Concurrent edits", "If-Match / ETag on PATCH",
         "today the last write silently wins"],
        ["Audit trail", "an ApiRevision table written inside the existing service transaction",
         "who changed what, and when"],
        ["Machine-readable catalog", "read-only MCP adapter over listApis / getApiById",
         "the DTOs are already stable; no new business logic"]]
table(s, M, 2.06, [2.55, 5.7, 3.58], rows, row_h=0.6, header_h=0.36, size=10.5,
      header_size=9.5, bold_first_col=True)
text(s, M, 6.5, CONTENT_W, 0.3,
     [{"t": "Not on the list, deliberately: i18n, analytics, feature flags — out of scope for a catalog this size.",
       "size": 10, "color": FAINT}])
footer(s)

# ================================================================ 7 · demo
s = new_slide()
header(s, "Over to the app", "It is already running",
       "I will drive it from here; stop me at any point and ask for a file, a query or a test.")
card(s, M, 2.04, 5.62, 4.3, fill=WHITE, line=BORDER)
text(s, M + 0.3, 2.22, 5.0, 0.3,
     [{"t": "RUNNING NOW", "size": 9.5, "bold": True, "color": MUTED}])
links = [("App", APP_URL, True),
         ("REST", APP_URL + "/api/apis", False),
         ("Health", APP_URL + "/api/health", False),
         ("Code", REPO_URL, True),
         ("Docs", "README.md · docs/SPEAKER-NOTES.md", False)]
ly = 2.6
for label, value, highlight in links:
    text(s, M + 0.3, ly, 0.95, 0.3, [{"t": label, "size": 10.5, "color": FAINT}])
    text(s, M + 1.28, ly - 0.04, 4.1, 0.36,
         [{"t": value, "size": 12.5 if highlight else 11,
           "font": MONO, "bold": highlight, "color": ACCENT_STRONG if highlight else INK}])
    ly += 0.52
text(s, M + 0.3, 5.18, 5.1, 1.0,
     [{"t": "$ npm run setup       # env → Postgres → migrate → import", "size": 9.5,
       "font": MONO, "color": MUTED, "space_after": 3},
      {"t": "$ npm run dev         # → " + APP_URL, "size": 9.5, "font": MONO,
       "color": MUTED, "space_after": 3},
      {"t": "$ npm run db:restore   # back to the original 21 APIs", "size": 9.5, "font": MONO,
       "color": MUTED}])

text(s, M + 6.0, 2.1, 5.7, 0.3,
     [{"t": "WHAT I WILL SHOW", "size": 9.5, "bold": True, "color": ACCENT}])
show = [("Catalog discovery", "search, sort, filters, pagination, cards ↔ list, then the detail page and View JSON"),
        ("A CRUD round trip", "create with validation, edit, delete, and the filtered catalog restored afterwards"),
        ("The code, in four files", "schemas/api.ts → list-params.ts and links.ts → server/catalog.ts → page.tsx and api-card.tsx")]
sy = 2.5
for i, (title, body) in enumerate(show, start=1):
    circle = rect(s, M + 6.0, sy + 0.02, 0.34, 0.34, fill=ACCENT_SOFT, line=None, radius=0.5)
    text(s, M + 6.0, sy + 0.08, 0.34, 0.24,
         [{"t": str(i), "size": 10.5, "bold": True, "color": ACCENT_STRONG}], align=PP_ALIGN.CENTER)
    text(s, M + 6.5, sy, 5.2, 0.3, [{"t": title, "size": 11.5, "bold": True, "color": INK}])
    text(s, M + 6.5, sy + 0.27, 5.15, 0.6,
         [{"t": body, "size": 10, "color": MUTED, "line_spacing": 1.15}])
    sy += 1.02

card(s, M + 6.0, 5.62, 5.62, 0.72, fill=CARD, line=BORDER)
text(s, M + 6.24, 5.74, 5.2, 0.5,
     [{"t": "Then: your questions — any file, any query, any test.", "size": 11,
       "bold": True, "color": INK}])
footer(s)

# ---------------------------------------------------------------- notes pages
# Short cues for presenter view. The full script lives in docs/SPEAKER-NOTES.md.
NOTES = [
    "Set the contract in one line: five minutes of context, then the app and the code. APIHub is a "
    "browsable, editable catalog for the 21 Datavane APIs in apis.json; it is running on this laptop "
    "and the repo link is on screen. Do not read the stack chips.",

    "The panel needs three things before the demo: what the brief asked, what is actually in the data "
    "(21 APIs, 117 endpoints, 6 categories, 2 internal), and that every number on screen is computed by "
    "PostgreSQL. Then read only the two bullets that change expectations: five-field search and the "
    "author-ordered endpoint list.",

    "Six rows, one line each. Defend the ones that matter for this app: server-rendered reads, one Zod "
    "schema, PostgreSQL for real SQL. Say why SQLite is only a documented fallback — the relational "
    "search and sorting are the reason for a real database.",

    "Point at the two lanes. Reads: Server Components call catalog.ts in the same process, no HTTP hop. "
    "Writes: client components call /api/**, Zod validates, router.refresh() re-renders. One service, one "
    "pair of DTOs — that is what keeps two entry points honest.",

    "Do not read all six; pick three that the demo will prove (cards and URL state, summary vs detail "
    "payloads, seed semantics) and land the accessibility one as a fact, not a claim. Each card names "
    "the trade-off, which is the point of the slide.",

    "Read the 'Why this one' column — those are the gaps a reviewer would find anyway. Everything here is "
    "additive: no business-logic rewrite, the service layer and DTOs stay. Offer the one you would start "
    "with and why (auth).",

    "Hand over here. Say the URL out loud, then run the three-part tour: discovery, CRUD round trip, code "
    "walk. Keep the code walk to four files. If something breaks, db:restore is three seconds and it "
    "demonstrates the seed slide.",
]
for slide, note in zip(prs.slides, NOTES):
    slide.notes_slide.notes_text_frame.text = note

OUT.parent.mkdir(parents=True, exist_ok=True)
prs.save(str(OUT))
print(f"wrote {OUT.relative_to(ROOT)} — {len(prs.slides._sldIdLst)} slides")

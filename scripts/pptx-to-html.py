#!/usr/bin/env python3
"""Renders the deck to docs/APIHub-Presentation.html; Chrome prints it to PDF."""

from pathlib import Path

from pptx import Presentation
from pptx.enum.text import MSO_ANCHOR, PP_ALIGN
from pptx.util import Emu

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "docs" / "APIHub-Presentation.pptx"
OUT = ROOT / "docs" / "APIHub-Presentation.html"

PAGE_W, PAGE_H = 1280, 720          # 13.333in x 7.5in at 96 dpi
EMU_PER_PX = 914400 / 96


def px(value):
    return round(int(value) / EMU_PER_PX, 2)


def color_of(fill):
    try:
        if fill.type is None:
            return None
        rgb = fill.fore_color.rgb
        return f"#{rgb}"
    except Exception:
        return None


def line_color(shape):
    try:
        if shape.line.fill.type is None:
            return None
        return f"#{shape.line.color.rgb}"
    except Exception:
        return None


def geometry(shape):
    try:
        prst = shape._element.spPr.find(
            "{http://schemas.openxmlformats.org/drawingml/2006/main}prstGeom")
        return prst.get("prst") if prst is not None else None
    except Exception:
        return None


def align_of(paragraph):
    return {PP_ALIGN.CENTER: "center", PP_ALIGN.RIGHT: "right"}.get(paragraph.alignment, "left")


def render_shape(shape):
    """One absolutely positioned block of HTML for one pptx shape."""
    x, y = px(shape.left), px(shape.top)
    w, h = px(shape.width), px(shape.height)
    if w <= 0 or h <= 0:
        return ""
    is_connector = type(shape).__name__ == "Connector"
    rotation = getattr(shape, "rotation", 0) or 0

    if is_connector:
        # approximate a straight connector with a rotated hairline
        import math
        x1, y1 = px(shape.left), px(shape.top)
        x2, y2 = x1 + px(shape.width), y1 + px(shape.height)
        length = math.hypot(x2 - x1, y2 - y1)
        angle = math.degrees(math.atan2(y2 - y1, x2 - x1))
        stroke = line_color(shape) or "#c8d0e0"
        return (f'<div style="position:absolute;left:{x1}px;top:{y1}px;width:{length}px;'
                f'height:2px;background:{stroke};transform-origin:0 0;'
                f'transform:rotate({angle}deg)"></div>')

    fill = color_of(shape.fill)
    stroke = line_color(shape)
    prst = geometry(shape)
    style = [f"position:absolute", f"left:{x}px", f"top:{y}px", f"width:{w}px", f"height:{h}px"]
    if fill:
        style.append(f"background:{fill}")
    if stroke:
        style.append(f"border:1px solid {stroke}")
    if prst == "roundRect":
        style.append(f"border-radius:{min(w, h) * 0.18:.1f}px")
    elif prst == "ellipse":
        style.append("border-radius:50%")
    elif prst == "triangle":
        style.append("background:transparent")
        style.append(f"clip-path:polygon(50% 0, 100% 100%, 0 100%)")
        style.append(f"transform:rotate({rotation}deg)")
        if fill:
            style = [s for s in style if not s.startswith("background")]
            style.append(f"background:{fill}")
    elif rotation:
        style.append(f"transform:rotate({rotation}deg)")

    inner = render_text(shape) if shape.has_text_frame else ""
    return f'<div style="{";".join(style)}">{inner}</div>'


def render_text(shape):
    tf = shape.text_frame
    anchor = {MSO_ANCHOR.MIDDLE: "center", MSO_ANCHOR.BOTTOM: "flex-end"}.get(
        tf.vertical_anchor, "flex-start")
    blocks = []
    for paragraph in tf.paragraphs:
        runs = []
        for run in paragraph.runs:
            if not run.text:
                continue
            size = run.font.size.pt if run.font.size else 13
            weight = 700 if run.font.bold else 400
            color = "inherit"
            try:
                color = f"#{run.font.color.rgb}"
            except Exception:
                pass
            family = ("Menlo, Consolas, 'Courier New', monospace"
                      if (run.font.name or "").lower().startswith(("conso", "courier"))
                      else "Arial, 'Helvetica Neue', sans-serif")
            runs.append(f'<span style="font-size:{size * 96 / 72:.1f}px;font-weight:{weight};'
                        f'color:{color};font-family:{family}">{escape(run.text)}</span>')
        if not runs:
            continue
        gap = paragraph.space_after.pt * 96 / 72 if paragraph.space_after else 0
        marl = 0
        pPr = paragraph._p.pPr
        if pPr is not None and pPr.get("marL"):
            marl = px(int(pPr.get("marL")))
        if pPr is not None and pPr.get("indent"):
            gap_indent = px(int(pPr.get("indent")))
        else:
            gap_indent = 0
        blocks.append(
            f'<div style="margin-left:{marl + gap_indent}px;'
            f'text-indent:{(-gap_indent) if gap_indent else 0}px;'
            f'margin-bottom:{gap:.1f}px;text-align:{align_of(paragraph)};'
            f'line-height:{1.22}">{"" if not runs else "".join(runs)}</div>')
    if not blocks:
        return ""
    return (f'<div style="display:flex;flex-direction:column;justify-content:{anchor};'
            f'width:100%;height:100%;overflow:hidden">{"".join(blocks)}</div>')


def escape(text):
    return (text.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;"))


def main():
    prs = Presentation(str(SRC))
    pages = []
    for index, slide in enumerate(prs.slides, 1):
        shapes = "".join(render_shape(shape) for shape in slide.shapes)
        pages.append(f'<section class="slide"><div class="page">{shapes}</div></section>')
    html = f"""<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<title>APIHub — Datavane API catalog</title>
<style>
  @page {{ size: {PAGE_W}px {PAGE_H}px; margin: 0; }}
  html, body {{ margin: 0; padding: 0; background: #e9ecf3; }}
  body {{ font-family: Arial, 'Helvetica Neue', sans-serif; }}
  .slide {{ page-break-after: always; break-after: page; padding: 0; }}
  .slide:last-child {{ page-break-after: auto; }}
  .page {{ position: relative; width: {PAGE_W}px; height: {PAGE_H}px; overflow: hidden;
           background: #ffffff; margin: 0 auto; }}
  @media screen {{ .page {{ box-shadow: 0 10px 30px rgba(16,20,35,.18); margin: 18px auto; }} }}
</style></head>
<body>
{chr(10).join(pages)}
</body></html>"""
    OUT.write_text(html, encoding="utf-8")
    print(f"wrote {OUT.relative_to(ROOT)} — {len(prs.slides._sldIdLst)} slides")


if __name__ == "__main__":
    main()

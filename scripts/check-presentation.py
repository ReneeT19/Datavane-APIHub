#!/usr/bin/env python3
"""Structural lint for the generated deck: bounds, text overflow, table growth."""
import sys
from pathlib import Path

from PIL import ImageFont
from pptx import Presentation
from pptx.util import Emu

ROOT = Path(__file__).resolve().parent.parent
DECK = ROOT / "docs" / "APIHub-Presentation.pptx"

FONTS = {
    "Arial": "/System/Library/Fonts/Supplemental/Arial.ttf",
    "Arial:b": "/System/Library/Fonts/Supplemental/Arial Bold.ttf",
    "Consolas": "/System/Library/Fonts/Supplemental/Courier New.ttf",
    "Consolas:b": "/System/Library/Fonts/Supplemental/Courier New Bold.ttf",
}
_cache = {}


def font(name, bold, size_pt):
    key = (name, bold, round(size_pt, 1))
    if key not in _cache:
        path = FONTS.get(f"{name}:b" if bold else name, FONTS["Arial"])
        _cache[key] = ImageFont.truetype(path, max(1, int(round(size_pt * 4))))  # 4x for precision
    return _cache[key]


def text_width_in(text, name, bold, size_pt):
    f = font(name, bold, size_pt)
    return f.getlength(text) / 4 / 72.0


def wrapped_lines(segments, width_in):
    """segments: list of (text, font, bold, size). Greedy wrap across runs."""
    if width_in <= 0.02:
        return 1
    lines, current = 1, 0.0
    tokens = []
    for text, name, bold, size in segments:
        for word in text.split(" "):
            tokens.append((word, name, bold, size))
    for i, (word, name, bold, size) in enumerate(tokens):
        w = text_width_in(word, name, bold, size)
        space = text_width_in(" ", name, bold, size) if current > 0 else 0
        if current + space + w > width_in and current > 0:
            lines += 1
            current = w
        else:
            current += space + w
    return lines


def para_specs(tf):
    out = []
    for p in tf.paragraphs:
        runs = [r for r in p.runs]
        segments = []
        size, name, bold = 12.0, "Arial", False
        for r in runs:
            size = r.font.size.pt if r.font.size else 12.0
            name = r.font.name or "Arial"
            bold = bool(r.font.bold)
            segments.append((r.text, name, bold, size))
        space_before = p.space_before.pt if p.space_before else 0
        space_after = p.space_after.pt if p.space_after else 0
        line_spacing = p.line_spacing if isinstance(p.line_spacing, float) else 1.0
        has_bullet = p._p.find(
            "{http://schemas.openxmlformats.org/drawingml/2006/main}pPr") is not None and (
            p._p.pPr.find("{http://schemas.openxmlformats.org/drawingml/2006/main}buChar") is not None)
        pPr = p._p.pPr
        marL = int(pPr.get("marL")) if (pPr is not None and pPr.get("marL")) else 0
        out.append(dict(segments=segments, size=size, space_before=space_before,
                        space_after=space_after, line_spacing=line_spacing,
                        marL=Emu(marL).inches if marL else 0.0, empty=not runs))
    return out


def required_height(tf, width_in):
    total_pt = 0.0
    for spec in para_specs(tf):
        if spec["empty"]:
            total_pt += spec["size"] * 1.2 * spec["line_spacing"]
            continue
        lines = wrapped_lines(spec["segments"], width_in - spec["marL"])
        total_pt += lines * spec["size"] * 1.2 * spec["line_spacing"]
        total_pt += spec["space_before"] + spec["space_after"]
    return total_pt / 72.0


def main():
    prs = Presentation(str(DECK))
    W, H = Emu(prs.slide_width).inches, Emu(prs.slide_height).inches
    problems = []
    for index, slide in enumerate(prs.slides, start=1):
        shapes = list(slide.shapes)
        has_footer = any(
            sh.has_text_frame and any("APIHub — Datavane" in r.text for p in sh.text_frame.paragraphs for r in p.runs)
            for sh in shapes)
        # background rect is the first shape and intentionally full-bleed
        for shape in list(slide.shapes)[1:]:
            if shape.shape_type is not None and shape.has_table:
                tbl = shape.table
                top = Emu(shape.top).inches
                width = Emu(shape.width).inches
                growth = 0.0
                for r, row in enumerate(tbl.rows):
                    need = 0.0
                    for c, cell in enumerate(row.cells):
                        col_w = Emu(tbl.columns[c].width).inches
                        inner = col_w - 0.2
                        need = max(need, required_height(cell.text_frame, inner))
                    declared = Emu(row.height).inches
                    actual = max(declared, need + 0.1)
                    if r > 0:
                        growth += actual - declared
                bottom = top + sum(Emu(r.height).inches for r in tbl.rows) + growth
                if growth > 0.02:
                    problems.append(f"slide {index}: table rows grow ~{growth:.2f}in → bottom {bottom:.2f}in")
                if bottom > 6.9:
                    problems.append(f"slide {index}: table reaches {bottom:.2f}in (footer at 6.96)")
                continue
            if not shape.has_text_frame:
                continue
            tf = shape.text_frame
            if not any(p.runs for p in tf.paragraphs):
                continue
            x, y = Emu(shape.left).inches, Emu(shape.top).inches
            w, h = Emu(shape.width).inches, Emu(shape.height).inches
            if x < -0.01 or y < -0.01 or x + w > W + 0.01 or y + h > H + 0.01:
                problems.append(f"slide {index}: shape out of bounds ({x:.2f},{y:.2f},{w:.2f}x{h:.2f})")
            inner_w = w - Emu(tf.margin_left).inches - Emu(tf.margin_right).inches
            need = required_height(tf, inner_w)
            avail = h - Emu(tf.margin_top).inches - Emu(tf.margin_bottom).inches
            if need > avail + 0.06:
                first = tf.paragraphs[0].runs[0].text[:52] if tf.paragraphs[0].runs else ""
                problems.append(
                    f"slide {index}: text needs {need:.2f}in in {avail:.2f}in box "
                    f"(y={y:.2f}) → overflow {need - avail:.2f}in :: {first!r}")
            if y + max(need, avail) > 6.95 and y < 6.9 and has_footer:
                problems.append(f"slide {index}: text bottom {y + max(need, avail):.2f}in hits footer :: "
                                f"{tf.paragraphs[0].runs[0].text[:40] if tf.paragraphs[0].runs else ''!r}")
        # partial overlap between two text boxes (containment is intended: labels inside cards)
        boxes = []
        for sh in shapes:
            if not (sh.has_text_frame and any(p.runs for p in sh.text_frame.paragraphs)):
                continue
            boxes.append((Emu(sh.left).inches, Emu(sh.top).inches,
                          Emu(sh.width).inches, Emu(sh.height).inches))
        for a in range(len(boxes)):
            for b in range(a + 1, len(boxes)):
                ax, ay, aw, ah = boxes[a]
                bx, by, bw, bh = boxes[b]
                ix = max(0.0, min(ax + aw, bx + bw) - max(ax, bx))
                iy = max(0.0, min(ay + ah, by + bh) - max(ay, by))
                if ix <= 0 or iy <= 0:
                    continue
                inter = ix * iy
                smaller = min(aw * ah, bw * bh)
                contained = ((ax >= bx - 0.01 and ay >= by - 0.01 and ax + aw <= bx + bw + 0.01
                              and ay + ah <= by + bh + 0.01) or
                             (bx >= ax - 0.01 and by >= ay - 0.01 and bx + bw <= ax + aw + 0.01
                              and by + bh <= ay + ah + 0.01))
                if not contained and smaller > 0 and inter / smaller > 0.25:
                    problems.append(
                        f"slide {index}: text boxes overlap {inter / smaller:.0%} "
                        f"({ax:.1f},{ay:.1f})+{aw:.1f}x{ah:.1f} vs ({bx:.1f},{by:.1f})+{bw:.1f}x{bh:.1f}")

    print(f"{len(prs.slides)} slides checked, {len(problems)} problem(s)")
    for p in problems:
        print("  -", p)
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())

"""Evenfield Analytics brand assets: the mark, the wordmark, lockups and icons, drawn from geometry.

The mark is a 5 x 5 field of evenly spaced points in which an E stands out; the centre point, where
the E's middle arm ends, is orange. The wordmark is custom monoline lettering with the same stroke
weight as the dots, so no font licence is involved. Run from the repository root:

    python scripts/brand.py

Writes SVG files to assets/brand/ and, when PyMuPDF and Pillow are installed, PNG renders and
favicon.ico. Every coordinate below is in the units of the SVG it is written to.
"""
from __future__ import annotations

import math
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "assets" / "brand"

# Palette, from the site's stylesheet (assets/css/studio.css).
INK = "#17191c"
MUTED = "#555b62"  # ANALYTICS
ORANGE = "#f65020"
PAPER = "#fbfaf7"
FAINT = "#d3d2cc"  # the unused points of the field, light background
DARK_BG = "#17191b"
DARK_INK = "#faf8f3"
DARK_ORANGE = "#ff8057"
DARK_MUTED = "#bbbfc4"
DARK_FAINT = "#393e44"
TILE_FAINT = "#30343a"  # faint points on the dark app-icon tile

# Wordmark metrics: x-height, ascender, stroke weight, bowl radius (centre line).
X = 40.0
ASC = 60.0
W = 7.6
T = W / 2
BASE = 60.0  # baseline; the ascender top is y = 0
RC = (X - W) / 2 + 0.5  # bowls overshoot the x-height and baseline by 0.5
MID = BASE - X / 2

# The E inside the 5 x 5 field: (column, row) pairs, row 0 at the top.
E_POINTS = {(c, 0) for c in range(5)} | {(c, 4) for c in range(5)} | {(0, 1), (0, 3), (0, 2), (1, 2)}
CENTRE = (2, 2)


def f(v: float) -> str:
    s = f"{v:.2f}".rstrip("0").rstrip(".")
    return "0" if s in ("-0", "") else s


def arc_point(cx: float, cy: float, r: float, deg: float) -> tuple[float, float]:
    a = math.radians(deg)
    return cx + r * math.cos(a), cy - r * math.sin(a)


# ----------------------------------------------------------------------- wordmark glyphs
# Each glyph returns (paths, dots, width); x0 is its left outer edge.

def glyph_e(x0: float):
    cx = x0 + RC + T
    sx, sy = arc_point(cx, MID, RC, 0)
    ex, ey = arc_point(cx, MID, RC, -42)
    bowl = f"M{f(sx)} {f(sy)}A{f(RC)} {f(RC)} 0 1 0 {f(ex)} {f(ey)}"
    bar = f"M{f(cx - RC)} {f(MID)}H{f(cx + RC)}"
    return [bowl, bar], [], 2 * (RC + T)


def glyph_v(x0: float, half: float = 15.6):
    top = BASE - X + T
    left = x0 + T
    path = f"M{f(left)} {f(top)}L{f(left + half)} {f(BASE - T)}L{f(left + 2 * half)} {f(top)}"
    return [path], [], 2 * half + W


def glyph_n(x0: float):
    s = x0 + T
    top = BASE - X + T
    bottom = BASE - T
    rn = RC
    stem = f"M{f(s)} {f(bottom)}V{f(top)}"
    arch = f"M{f(s)} {f(MID)}A{f(rn)} {f(rn)} 0 0 1 {f(s + 2 * rn)} {f(MID)}V{f(bottom)}"
    return [stem, arch], [], 2 * rn + W


def glyph_f(x0: float, left_bar: float = 9.6, right_bar: float = 10.6, hook: float = 11.5):
    s = x0 + T + left_bar
    top = T
    bar_y = BASE - X + T
    stem = f"M{f(s)} {f(BASE - T)}V{f(top + hook)}A{f(hook)} {f(hook)} 0 0 1 {f(s + hook)} {f(top)}"
    bar = f"M{f(s - left_bar)} {f(bar_y)}H{f(s + right_bar)}"
    width = left_bar + max(right_bar, hook) + W
    return [stem, bar], [], width


def glyph_i(x0: float, dot_colour: str):
    s = x0 + T
    stem = f"M{f(s)} {f(BASE - T)}V{f(BASE - X + T)}"
    dot = (s, 8.9, T * 1.18, dot_colour)
    return [stem], [dot], W


def glyph_l(x0: float):
    s = x0 + T
    return [f"M{f(s)} {f(BASE - T)}V{f(T)}"], [], W


def glyph_d(x0: float):
    cx = x0 + RC + T
    bowl = (f"M{f(cx + RC)} {f(MID)}A{f(RC)} {f(RC)} 0 1 0 {f(cx - RC)} {f(MID)}"
            f"A{f(RC)} {f(RC)} 0 1 0 {f(cx + RC)} {f(MID)}")
    stem = f"M{f(cx + RC)} {f(BASE - T)}V{f(T)}"
    return [bowl, stem], [], 2 * (RC + T)


# Gaps between the outer edges of neighbouring letters, set by eye for even colour.
SEQUENCE = [
    ("e", 0), ("v", 3.2), ("e", 3.2), ("n", 6.4), ("f", 4.4), ("i", 5.6), ("e", 6.6), ("l", 6.6), ("d", 6.6),
]


def wordmark(dot_colour: str):
    """Paths, dots and width of 'evenfield', starting at x = 0."""
    builders = {"e": glyph_e, "v": glyph_v, "n": glyph_n, "f": glyph_f, "l": glyph_l, "d": glyph_d,
                "i": lambda x0: glyph_i(x0, dot_colour)}
    x = 0.0
    paths, dots = [], []
    for i, (ch, gap) in enumerate(SEQUENCE):
        x += gap if i else 0
        p, d, w = builders[ch](x)
        paths += p
        dots += d
        x += w
    return paths, dots, x


# ----------------------------------------------------------------------- descriptor caps
def caps(text: str, x0: float, baseline: float, height: float, stroke: float, width: float):
    """Monoline capitals for ANALYTICS, spread to fill `width` exactly."""
    t = stroke / 2
    top, bottom = baseline - height + t, baseline - t
    h = bottom - top

    def a(x):
        w = 0.92 * h
        fy = 0.34
        bar_y = bottom - fy * h
        dx = fy * (w / 2)
        return [f"M{f(x)} {f(bottom)}L{f(x + w / 2)} {f(top)}L{f(x + w)} {f(bottom)}",
                f"M{f(x + dx)} {f(bar_y)}H{f(x + w - dx)}"], w

    def n(x):
        w = 0.8 * h
        return [f"M{f(x)} {f(bottom)}V{f(top)}L{f(x + w)} {f(bottom)}V{f(top)}"], w

    def l(x):
        w = 0.56 * h
        return [f"M{f(x)} {f(top)}V{f(bottom)}H{f(x + w)}"], w

    def y(x):
        w = 0.9 * h
        m = top + 0.5 * h
        return [f"M{f(x)} {f(top)}L{f(x + w / 2)} {f(m)}L{f(x + w)} {f(top)}", f"M{f(x + w / 2)} {f(m)}V{f(bottom)}"], w

    def tee(x):
        w = 0.82 * h
        return [f"M{f(x)} {f(top)}H{f(x + w)}", f"M{f(x + w / 2)} {f(top)}V{f(bottom)}"], w

    def i(x):
        return [f"M{f(x)} {f(top)}V{f(bottom)}"], 0.0

    def c(x):
        r = h / 2
        cx, cy = x + r, top + r
        sx, sy = arc_point(cx, cy, r, 42)
        ex, ey = arc_point(cx, cy, r, -42)
        return [f"M{f(sx)} {f(sy)}A{f(r)} {f(r)} 0 1 0 {f(ex)} {f(ey)}"], 2 * r

    def s(x):
        r = h / 4
        rx = r
        cx = x + rx
        uy, ly = top + r, bottom - r
        su, eu = math.radians(28), math.radians(208)
        sx, sy = cx + rx * math.cos(su), uy - r * math.sin(su)
        ex, ey = cx + rx * math.cos(eu), ly - r * math.sin(eu)
        # upper bowl anticlockwise to the middle, lower bowl clockwise to the lower left
        return [f"M{f(sx)} {f(sy)}A{f(rx)} {f(r)} 0 1 0 {f(cx)} {f(top + 2 * r)}"
                f"A{f(rx)} {f(r)} 0 1 1 {f(ex)} {f(ey)}"], 2 * rx

    table = {"A": a, "N": n, "L": l, "Y": y, "T": tee, "I": i, "C": c, "S": s}
    widths = [table[ch](0)[1] for ch in text]
    inner = width - 2 * t
    gap = (inner - sum(widths)) / (len(text) - 1)
    x = x0 + t
    paths = []
    for ch, w in zip(text, widths):
        p, _ = table[ch](x)
        paths += p
        x += w + gap
    return paths


# ----------------------------------------------------------------------- the mark
def field(x0: float, y0: float, size: float, radius: float, strong: str, faint: str | None, accent: str):
    """The 5 x 5 field inside a size x size box: (cx, cy, r, colour) for each point."""
    step = (size - 2 * radius) / 4
    pts = []
    for row in range(5):
        for col in range(5):
            cx, cy = x0 + radius + col * step, y0 + radius + row * step
            if (col, row) == CENTRE:
                pts.append((cx, cy, radius, accent))
            elif (col, row) in E_POINTS:
                pts.append((cx, cy, radius, strong))
            elif faint:
                pts.append((cx, cy, radius, faint))
    return pts


def circles(points) -> str:
    return "".join(f'<circle cx="{f(x)}" cy="{f(y)}" r="{f(r)}" fill="{c}"/>' for x, y, r, c in points)


def strokes(paths, colour: str, width: float, dx: float = 0.0, dy: float = 0.0) -> str:
    d = "".join(paths)
    move = f' transform="translate({f(dx)} {f(dy)})"' if dx or dy else ""
    return (f'<path{move} d="{d}" fill="none" stroke="{colour}" stroke-width="{f(width)}" '
            f'stroke-linecap="round" stroke-linejoin="round"/>')


def svg(width: float, height: float, body: str, title: str, bg: str | None = None, pad: float = 0) -> str:
    vb = f"{f(-pad)} {f(-pad)} {f(width + 2 * pad)} {f(height + 2 * pad)}"
    back = f'<rect x="{f(-pad)}" y="{f(-pad)}" width="{f(width + 2 * pad)}" height="{f(height + 2 * pad)}" fill="{bg}"/>' if bg else ""
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{vb}" width="{f(width + 2 * pad)}" '
            f'height="{f(height + 2 * pad)}" role="img" aria-label="{title}"><title>{title}</title>{back}{body}</svg>\n')


# ----------------------------------------------------------------------- lockups
DESC_GAP = 22.0   # baseline of the wordmark to baseline of ANALYTICS
DESC_H = 11.0
DESC_W = 2.5
MARK_GAP = 19.0
MARK_RADIUS = 0.058  # point radius as a share of the field's size, the same in every lockup
EDGE = 2.0  # clear margin inside every logo file, so no renderer clips a stroke on the edge


def horizontal(dark: bool = False) -> str:
    ink, accent, desc, faint = (DARK_INK, DARK_ORANGE, DARK_MUTED, DARK_FAINT) if dark else (INK, ORANGE, MUTED, FAINT)
    mark_size = BASE + DESC_GAP
    radius = mark_size * MARK_RADIUS
    pts = field(0, 0, mark_size, radius, ink, faint, accent)
    wx = mark_size + MARK_GAP
    paths, dots, ww = wordmark(accent)
    dot_pts = [(x + wx, y, r, c) for x, y, r, c in dots]
    desc_paths = caps("ANALYTICS", wx, BASE + DESC_GAP, DESC_H, DESC_W, ww)
    body = (circles(pts) + strokes(paths, ink, W, wx) + circles(dot_pts) + strokes(desc_paths, desc, DESC_W))
    return svg(wx + ww, mark_size, body, "Evenfield Analytics", bg=DARK_BG if dark else None, pad=14 if dark else EDGE)


def stacked() -> str:
    paths, dots, ww = wordmark(ORANGE)
    mark_size = 96.0
    radius = mark_size * MARK_RADIUS
    total_w = max(ww, mark_size)
    mx = (total_w - mark_size) / 2
    wy = mark_size + 30
    pts = field(mx, 0, mark_size, radius, INK, FAINT, ORANGE)
    wx = (total_w - ww) / 2
    dot_pts = [(x + wx, y + wy, r, c) for x, y, r, c in dots]
    desc_paths = caps("ANALYTICS", wx, wy + BASE + DESC_GAP, DESC_H, DESC_W, ww)
    body = circles(pts) + strokes(paths, INK, W, wx, wy) + circles(dot_pts) + strokes(desc_paths, MUTED, DESC_W)
    return svg(total_w, wy + BASE + DESC_GAP, body, "Evenfield Analytics", pad=EDGE)


def wordmark_only(colour: str = INK, accent: str = ORANGE) -> str:
    paths, dots, ww = wordmark(accent)
    return svg(ww, BASE, strokes(paths, colour, W) + circles(dots), "Evenfield", pad=EDGE)


def mark(faint: bool = True, dark: bool = False) -> str:
    ink, accent, fc = (DARK_INK, DARK_ORANGE, DARK_FAINT) if dark else (INK, ORANGE, FAINT)
    pts = field(0, 0, 64, 64 * MARK_RADIUS, ink, fc if faint else None, accent)
    return svg(64, 64, circles(pts), "Evenfield Analytics", bg=DARK_BG if dark else None, pad=8 if dark else EDGE)


def app_icon(size: float = 512, simple: bool = False, rounded: bool = True) -> str:
    """Tile for favicons and app icons; `simple` drops the faint points for tiny sizes. Square tiles
    (rounded=False) are for PNG app icons, which phones mask to their own shape."""
    inset = size * (0.17 if simple else 0.215)
    radius = size * (0.066 if simple else 0.047)
    inner = size - 2 * inset
    pts = field(inset, inset, inner, radius, PAPER, None if simple else TILE_FAINT, ORANGE)
    corner = f' rx="{f(size * 0.22)}"' if rounded else ""
    tile = f'<rect width="{f(size)}" height="{f(size)}"{corner} fill="{INK}"/>'
    return svg(size, size, tile + circles(pts), "Evenfield Analytics")


def compact(dark: bool = False) -> str:
    """Mark and wordmark on one line, without ANALYTICS, for small sizes."""
    ink, accent, faint = (DARK_INK, DARK_ORANGE, DARK_FAINT) if dark else (INK, ORANGE, FAINT)
    paths, dots, ww = wordmark(accent)
    pts = field(0, 0, ASC, ASC * MARK_RADIUS, ink, faint, accent)
    wx = ASC + COMPACT_GAP
    dot_pts = [(x + wx, y, r, c) for x, y, r, c in dots]
    return svg(wx + ww, ASC, circles(pts) + strokes(paths, ink, W, wx) + circles(dot_pts), "Evenfield Analytics", pad=EDGE)


COMPACT_GAP = 15.0


def inline_symbol() -> str:
    """The compact logo as an SVG <symbol> for the site: ink follows currentColor, the orange and the
    faint points follow the page's --orange and --logo-faint, so it suits light and dark themes."""
    paths, dots, ww = wordmark("ACCENT")
    pts = field(0, 0, ASC, ASC * MARK_RADIUS, "INK", "FAINT", "ACCENT")
    wx = ASC + COMPACT_GAP
    fills = {"INK": "currentColor", "FAINT": "var(--logo-faint,#d3d2cc)", "ACCENT": "var(--orange,#f65020)"}
    body = "".join(f'<circle cx="{f(x)}" cy="{f(y)}" r="{f(r)}" style="fill:{fills[c]}"/>' for x, y, r, c in pts)
    body += strokes(paths, "currentColor", W, wx)
    body += "".join(f'<circle cx="{f(x + wx)}" cy="{f(y)}" r="{f(r)}" style="fill:{fills[c]}"/>' for x, y, r, c in dots)
    return f'<symbol id="ef-logo" viewBox="0 0 {f(wx + ww)} {f(ASC)}">{body}</symbol>\n'


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    files = {
        "evenfield-logo.svg": horizontal(),
        "evenfield-logo-dark.svg": horizontal(dark=True),
        "evenfield-logo-stacked.svg": stacked(),
        "evenfield-wordmark.svg": wordmark_only(),
        "evenfield-mark.svg": mark(),
        "evenfield-mark-dark.svg": mark(dark=True),
        "evenfield-logo-compact.svg": compact(),
        "evenfield-logo-compact-dark.svg": compact(dark=True),
        "evenfield-icon.svg": app_icon(),
        "evenfield-icon-square.svg": app_icon(rounded=False),
        "evenfield-symbol.svg.txt": inline_symbol(),
        "favicon.svg": app_icon(64, simple=True),
    }
    for name, text in files.items():
        (OUT / name).write_text(text, encoding="utf-8", newline="\n")
    print("wrote", ", ".join(files))
    try:
        render_png(files)
    except ImportError as exc:  # PyMuPDF or Pillow missing: the SVGs are still complete
        print("PNG renders skipped:", exc)


def render_png(files: dict[str, str]) -> None:
    import io

    import pymupdf as fitz
    from PIL import Image

    def png(svg_text: str, width: int) -> Image.Image:
        doc = fitz.open(stream=svg_text.encode(), filetype="svg")
        page = doc[0]
        zoom = width / page.rect.width
        pix = page.get_pixmap(matrix=fitz.Matrix(zoom, zoom), alpha=True)
        return Image.open(io.BytesIO(pix.tobytes("png")))

    png(files["evenfield-logo.svg"], 1600).save(OUT / "evenfield-logo.png")
    png(files["evenfield-logo-dark.svg"], 1600).save(OUT / "evenfield-logo-dark.png")
    png(files["evenfield-logo-stacked.svg"], 1000).save(OUT / "evenfield-logo-stacked.png")
    png(files["evenfield-icon-square.svg"], 512).save(ROOT / "assets" / "img" / "icon-512.png")
    png(files["evenfield-icon-square.svg"], 192).save(ROOT / "assets" / "img" / "icon-192.png")
    png(files["evenfield-icon-square.svg"], 180).save(OUT / "apple-touch-icon.png")
    png(files["evenfield-icon.svg"], 512).save(OUT / "evenfield-icon.png")
    # pages that still point at the old icon files get the new favicon
    for legacy in ("favicon.svg", "ridge.svg"):
        (ROOT / "assets" / "icons" / legacy).write_text(files["favicon.svg"], encoding="utf-8", newline="\n")
    small = [png(files["favicon.svg"], s) for s in (16, 32, 48)]
    small[2].save(ROOT / "favicon.ico", sizes=[(16, 16), (32, 32), (48, 48)], append_images=small[:2])
    print("rendered PNGs and favicon.ico")


if __name__ == "__main__":
    main()

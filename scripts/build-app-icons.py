#!/usr/bin/env python3
"""Draws the home-screen and browser-tab icons: the pizza from src/ui/components/pizza-art.ts on the tomato
background. Colours are the light-theme tokens in design/tokens.css (scripts/check-budget.mjs checks them).
Needs Pillow. Run: python3 scripts/build-app-icons.py"""
import math
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
TOKENS = {}
for line in (ROOT / 'design' / 'tokens.css').read_text().split('@media')[0].splitlines():
    line = line.strip()
    if line.startswith('--') and ':' in line and '#' in line:
        k, v = line.rstrip(';').split(':', 1)
        TOKENS[k.strip()[2:]] = v.strip()

def rgb(name):
    h = TOKENS[name].lstrip('#')
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4)) + (255,)

BG, SAUCE, DOUGH, EDGE, BASIL, CUT = (rgb(n) for n in ('tomato', 'tomato-pressed', 'dough', 'semolina-text', 'basil', 'tomato-pressed'))
SS = 4  # draw 4x larger, then shrink for smooth edges

def ellipse(img, cx, cy, rx, ry, fill, angle=0, k=1.0):
    layer = Image.new('RGBA', img.size, (0, 0, 0, 0))
    ImageDraw.Draw(layer).ellipse([cx - rx * k, cy - ry * k, cx + rx * k, cy + ry * k], fill=fill)
    if angle:
        layer = layer.rotate(-angle, center=(cx, cy), resample=Image.BICUBIC)
    img.alpha_composite(layer)

def pizza(size, radius_share, detail=True, background=True):
    n = size * SS
    img = Image.new('RGBA', (n, n), BG if background else (0, 0, 0, 0))
    k = n * radius_share / 94  # one unit of the 200x200 drawing
    c = n / 2
    at = lambda x, y: (c + (x - 100) * k, c + (y - 100) * k)
    d = ImageDraw.Draw(img)
    d.ellipse([c - 94 * k, c - 94 * k, c + 94 * k, c + 94 * k], fill=DOUGH, outline=EDGE, width=max(1, round(4 * k)))
    d.ellipse([c - 76 * k, c - 76 * k, c + 76 * k, c + 76 * k], fill=SAUCE)
    for x, y, rx, ry in [(78, 72, 16, 13), (126, 82, 17, 14), (96, 124, 17, 14), (58, 114, 11, 9), (138, 128, 13, 11), (106, 52, 10, 8)]:
        px, py = at(x, y)
        ellipse(img, px, py, rx * k, ry * k, DOUGH)
    if detail:
        for ang in range(6):
            a = math.radians(-90 + ang * 60)
            x1, y1 = at(100, 100)
            x2, y2 = at(100 + 76 * math.cos(a), 100 + 76 * math.sin(a))
            d.line([x1, y1, x2, y2], fill=CUT, width=max(1, round(2 * k)))
        for x, y, ang in [(108, 102, -30), (66, 92, 40), (120, 140, 70), (82, 140, -60), (100, 68, 10)]:
            px, py = at(x, y)
            ellipse(img, px, py, 10 * k, 5.5 * k, BASIL, ang)
    return img.resize((size, size), Image.LANCZOS)

def save(name, size, share, **kw):
    pizza(size, share, **kw).convert('RGB').save(ROOT / 'public' / 'icons' / name, optimize=True)

# Maskable icons keep the drawing inside the middle 80 percent (radius 0.4), so a round or squircle mask never cuts it.
save('icon-512.png', 512, 0.36)
save('icon-192.png', 192, 0.36)
save('apple-touch-icon.png', 180, 0.40)
save('favicon-32.png', 32, 0.47, detail=False)
pizza(32, 0.47, detail=False).convert('RGB').save(ROOT / 'public' / 'favicon.ico', format='ICO', sizes=[(32, 32)])
print('icons written')

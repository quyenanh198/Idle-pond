"""Cuts the painted turtles and frogs (life.webp) into layers whose parts can move apart: src/assets/motion/parts.webp.

Under each part the paint is carried on a little, so a joint that opens shows skin and not a hole.
"""
import json
import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import ART, OUT, pixels, reset, save_webp  # noqa: E402

CELL = (320, 320)

# Shell outlines: centre and radii.
SHELLS = [(115.5, 180, 89, 103), (119.5, 178, 95.5, 107), (121.5, 179, 96.5, 108), (116, 177, 92, 106)]
TORSOS = [
    [(128, 0), (105, 10), (82, 36), (82, 60), (90, 72), (82, 92), (79, 105), (76, 122), (71, 140), (76, 158), (88, 180), (98, 200), (108, 218), (113, 232), (114, 246), (130, 249), (148, 246), (150, 232), (157, 215), (170, 190), (180, 165), (187, 145), (182, 125), (178, 108), (174, 92), (167, 72), (177, 56), (176, 36), (155, 10)],
    [(121, 0), (100, 8), (78, 33), (78, 60), (74, 80), (76, 98), (66, 118), (61, 135), (66, 150), (80, 165), (92, 188), (100, 210), (104, 234), (122, 238), (142, 234), (146, 212), (155, 188), (168, 168), (180, 150), (184, 135), (178, 115), (168, 98), (168, 80), (167, 60), (167, 36), (145, 8)],
    [(129, 0), (106, 10), (80, 36), (80, 62), (80, 85), (84, 100), (78, 115), (71, 135), (69, 150), (76, 165), (90, 188), (104, 212), (116, 235), (130, 245), (142, 236), (152, 212), (166, 188), (180, 165), (187, 150), (184, 132), (178, 115), (175, 100), (175, 85), (175, 62), (175, 36), (152, 10)],
    [(125, 0), (104, 10), (79, 36), (79, 62), (77, 85), (80, 100), (74, 118), (69, 138), (71, 152), (80, 165), (92, 188), (102, 212), (108, 235), (127, 244), (146, 236), (150, 212), (160, 190), (172, 168), (183, 152), (186, 138), (180, 118), (176, 100), (176, 85), (173, 62), (173, 36), (148, 10)],
]
# Folded hind legs, left and right: centre, half length, half width, and the direction from the knee to the heel.
LEGS = [
    [(72, 205, 63, 23, 49, 87), (187, 204, 63, 23, -50, 90)],
    [(69, 199, 60, 21, 52, 85), (179, 197, 60, 21, -52, 87)],
    [(78, 208, 62, 21, 64, 88), (181, 208, 62, 21, -60, 90)],
    [(73, 205, 61, 21, 52, 88), (182, 205, 61, 21, -53, 90)],
]


def frames():
    m = json.load(open(os.path.join(ART, 'manifest.json')))
    sheet = next(s for s in m['atlas'] if s['file'] == 'life.webp')
    return {f['id']: f['frame'] for f in sheet['frames']}


def soft(d):
    """1 inside, 0 outside, over about two pixels."""
    return np.clip(0.5 - d / 2.0, 0, 1)


def in_polygon(poly, x, y):
    inside = np.zeros(x.shape, bool)
    dist = np.full(x.shape, 1e9)
    for (x0, y0), (x1, y1) in zip(poly, poly[1:] + poly[:1]):
        cross = (y0 > y) != (y1 > y)
        with np.errstate(divide='ignore', invalid='ignore'):
            inside ^= cross & (x < (x1 - x0) * (y - y0) / (y1 - y0) + x0)
        t = np.clip(((x - x0) * (x1 - x0) + (y - y0) * (y1 - y0)) / ((x1 - x0) ** 2 + (y1 - y0) ** 2), 0, 1)
        dist = np.minimum(dist, np.hypot(x - x0 - t * (x1 - x0), y - y0 - t * (y1 - y0)))
    return soft(np.where(inside, -dist, dist))


def carry_on(rgba, hole, steps):
    """Spreads the paint next to a hole into it."""
    a = rgba.copy()
    a[..., 3] *= 1 - hole
    solid = a[..., 3] > 0.6
    colour = np.where(solid[..., None], a[..., :3], 0)
    known = solid.astype(float)
    room = hole > 0.3
    for _ in range(steps):
        total, count = np.zeros_like(colour), np.zeros_like(known)
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0), (1, 1), (1, -1), (-1, 1), (-1, -1)):
            total += np.roll(colour * known[..., None], (dy, dx), (0, 1))
            count += np.roll(known, (dy, dx), (0, 1))
        new = room & (known == 0) & (count > 1)
        colour[new] = total[new] / count[new][:, None]
        known[new] = 1
    fill = room & (known > 0)
    a[fill] = np.concatenate([colour[fill], np.ones((fill.sum(), 1))], 1)
    return a


def main():
    reset()
    art = pixels(os.path.join(ART, 'life.webp'))
    at = frames()
    w, h = CELL
    out = np.zeros((h * 5, w * 4, 4), np.float32)
    y, x = np.mgrid[0:h, 0:w] + 0.5

    def cell(name):
        fx, fy, fw, fh = at[name]
        c = np.zeros((h, w, 4), np.float32)
        c[:fh, :fw] = art[fy:fy + fh, fx:fx + fw]
        return c

    def put(row, col, c):
        out[row * h:(row + 1) * h, col * w:(col + 1) * w] = c

    def only(c, mask):
        c = c.copy()
        c[..., 3] *= mask
        return c

    for i in range(4):
        c = cell(f'turtle-0{i + 1}')
        cx, cy, rx, ry = SHELLS[i]
        r = np.hypot((x - cx) / rx, (y - cy) / ry)
        shell = soft((r - 1) * min(rx, ry))
        put(0, i, carry_on(c, shell, 24))
        put(1, i, only(c, shell))

        c = cell(f'frog-0{i + 1}')
        torso = in_polygon(TORSOS[i], x, y)
        legs = np.zeros_like(torso)
        for lx, ly, hl, hw, dx, dy in LEGS[i]:
            n = np.hypot(dx, dy)
            along = ((x - lx) * dx + (y - ly) * dy) / n
            across = ((x - lx) * -dy + (y - ly) * dx) / n
            r = (np.abs(along / hl) ** 2.5 + np.abs(across / hw) ** 2.5) ** 0.4
            legs = np.maximum(legs, soft((r - 1) * hw))
        legs = np.minimum(legs, 1 - torso)
        put(2, i, carry_on(c, np.maximum(torso, legs), 14))
        put(3, i, only(c, legs))
        put(4, i, only(c, torso))

    # The animals are at most 50 points tall in the pond, so half the size is enough for a phone's screen.
    a = out.reshape(h * 5 // 2, 2, w * 4 // 2, 2, 4)
    alpha = a[..., 3:].sum((1, 3))
    rgb = (a[..., :3] * a[..., 3:]).sum((1, 3)) / np.maximum(alpha, 1e-4)
    os.makedirs(OUT, exist_ok=True)
    save_webp(np.concatenate([rgb, alpha / 4], -1), os.path.join(OUT, 'parts.webp'))
    print('WROTE parts', os.path.getsize(os.path.join(OUT, 'parts.webp')) // 1024, 'KB')


if __name__ == '__main__':
    main()

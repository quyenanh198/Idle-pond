"""Lifts the painted banks (leaves, flowers, rocks) off each pond background, so fish can swim beneath them.

Run: blender -b --python blender/banks.py
Reads art/zen-garden/bgN.webp and writes art/zen-garden/bgN-bank.webp: the same picture, clear wherever there is water.

A rough outline marks each bank and leaves out the pebbles lying under water. Inside it, whatever differs from the
colour of the open water around belongs to the bank.
"""
import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import pixels, save_webp

ART = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'art', 'zen-garden')

# Outlines as shares of the width and height, from the top left.
BANKS = {
    0: [[(0, 0), (.48, 0), (.42, .1), (.25, .16), (.17, .2), (.11, .33), (0, .42)],
        [(1, .44), (.91, .47), (.9, .64), (.8, .72), (.75, .82), (.68, 1), (1, 1)],
        [(0, .69), (.06, .7), (.08, .78), (.14, .83), (.165, .93), (.15, 1), (0, 1)],
        [(1, 0), (.92, 0), (.94, .08), (.92, .16), (.94, .25), (1, .3)]],
    1: [[(0, 0), (.4, 0), (.26, .1), (.2, .1), (.17, .22), (.11, .27), (.06, .37), (0, .39)],
        [(.78, 0), (1, 0), (1, .36), (.95, .28), (.93, .22), (.96, .14), (.82, .12)],
        [(1, .4), (.9, .5), (.92, .6), (.85, .66), (.8, .77), (.74, .85), (.68, 1), (1, 1)],
        [(0, .52), (.1, .6), (.1, .68), (.08, .76), (.13, .82), (.17, .83), (.2, .93), (.23, 1), (0, 1)]],
    2: [[(0, 0), (.43, 0), (.36, .09), (.3, .07), (.25, .16), (.1, .25), (.05, .31), (0, .33)],
        [(.81, 0), (1, 0), (1, .37), (.95, .31), (.92, .25), (.93, .18), (.98, .13), (.9, .1)],
        [(1, .43), (.94, .45), (.89, .57), (.9, .67), (.86, .78), (.78, .87), (.71, 1), (1, 1)],
        [(0, .62), (.06, .64), (.06, .69), (.08, .76), (.13, .85), (.165, .93), (.15, 1), (0, 1)]],
    3: [[(0, 0), (.44, 0), (.43, .05), (.28, .09), (.15, .16), (.06, .25), (0, .28)],
        [(.81, 0), (1, 0), (1, .28), (.96, .2), (.9, .18), (.86, .08)],
        [(1, .68), (.9, .78), (.88, .85), (.83, .9), (.79, 1), (1, 1)],
        [(0, .7), (.07, .71), (.1, .83), (.14, .9), (.19, 1), (0, 1)]],
    4: [[(0, 0), (.5, 0), (.46, .08), (.36, .11), (.27, .15), (.17, .2), (.09, .3), (0, .34)],
        [(.89, 0), (1, 0), (1, .3), (.96, .26), (.93, .2), (.95, .1)],
        [(1, .56), (.91, .62), (.87, .8), (.8, .88), (.74, 1), (1, 1)],
        [(0, .66), (.045, .68), (.05, .74), (.11, .8), (.13, .89), (.19, .97), (.19, 1), (0, 1)],
        [(.67, .11), (.71, .11), (.71, .17), (.67, .17)],
        [(.075, .42), (.115, .42), (.115, .49), (.075, .49)],
        [(.74, .78), (.78, .78), (.78, .85), (.74, .85)]],
    5: [[(0, 0), (.51, 0), (.44, .1), (.24, .13), (.17, .23), (.08, .28), (0, .38)],
        [(.75, 0), (1, 0), (1, .27), (.92, .2), (.92, .1)],
        [(1, .35), (.88, .5), (.93, .58), (.78, .77), (.8, .86), (.68, 1), (1, 1)],
        [(0, .6), (.06, .66), (.09, .78), (.16, .86), (.24, 1), (0, 1)]],
    6: [[(0, 0), (.53, 0), (.48, .06), (.4, .12), (.3, .15), (.22, .17), (.13, .27), (.04, .37), (0, .38)],
        [(.95, 0), (1, 0), (1, .31), (.95, .26), (.91, .2), (.92, .13), (.95, .11)],
        [(1, .5), (.94, .52), (.92, .6), (.87, .7), (.73, .88), (.68, 1), (1, 1)],
        [(0, .68), (.07, .7), (.07, .77), (.13, .82), (.175, .93), (.16, 1), (0, 1)]],
}


def blur(a, r):
    """Box blur, twice, which is close to a soft round one."""
    for _ in range(2):
        for axis in (0, 1):
            p = np.pad(a, [(r + 1, r) if i == axis else (0, 0) for i in range(a.ndim)], mode='edge')
            c = np.cumsum(p, axis=axis, dtype=np.float64)
            n = a.shape[axis]
            hi = np.take(c, np.arange(2 * r + 1, 2 * r + 1 + n), axis=axis)
            lo = np.take(c, np.arange(0, n), axis=axis)
            a = (hi - lo) / (2 * r + 1)
    return a


def inside(poly, x, y):
    hit = np.zeros(x.shape, bool)
    for (x0, y0), (x1, y1) in zip(poly, poly[1:] + poly[:1]):
        if y0 != y1:
            hit ^= ((y0 > y) != (y1 > y)) & (x < (x1 - x0) * (y - y0) / (y1 - y0) + x0)
    return hit


def bank(index):
    rgb = pixels(os.path.join(ART, f'bg{index}.webp'))[..., :3].astype(np.float64)   # top row first
    h, w = rgb.shape[:2]
    y, x = np.mgrid[0:h, 0:w]
    x, y = (x + .5) / w, (y + .5) / h
    region = np.zeros((h, w), bool)
    for poly in BANKS[index]:
        region |= inside([(-.01 if px == 0 else 1.01 if px == 1 else px, -.01 if py == 0 else 1.01 if py == 1 else py)
                          for px, py in poly], x, y)

    # Open water fades slowly from place to place, so a low curve fitted to it carries on under the banks.
    s = (slice(None, None, 6), slice(None, None, 6))
    terms = lambda x, y: np.stack([np.ones_like(x), x, y, x * x, y * y, x * y, x ** 3, y ** 3, x * x * y, x * y * y], -1)
    basis, sample, use = terms(x[s], y[s]), rgb[s], ~region[s]
    for _ in range(6):
        fit = np.linalg.lstsq(basis[use], sample[use], rcond=None)[0]
        off = np.abs(basis @ fit - sample).max(-1)
        use = ~region[s] & (off < 0.07)
    water = terms(x, y) @ fit
    off = np.sqrt(((rgb - water) ** 2).sum(-1))

    # Rough texture is a leaf or a rock even where its colour is close to the water's.
    grey = rgb.mean(-1)
    rough = np.sqrt(np.maximum(blur((grey - blur(grey, 4)) ** 2, 5), 0))
    base = np.median(off[~region]) if (~region).any() else 0
    solid = np.clip((off - base - 0.06) / 0.07, 0, 1)
    solid = np.maximum(solid, np.clip((rough - 0.022) / 0.02, 0, 1) * np.clip((off - 0.03) / 0.04, 0, 1))
    solid *= region

    # Close gaps no fish would show through, then drop specks.
    closed = blur((blur((solid > .5).astype(float), 5) > .12).astype(float), 5) > .88
    solid = np.maximum(solid, closed * region)
    solid *= np.clip((blur((solid > .5).astype(float), 7) - .12) / .1, 0, 1)
    alpha = np.clip(blur(solid, 1), 0, 1) * np.clip(blur(region.astype(float), 3) * 2 - 1, 0, 1)

    out = np.dstack([rgb, alpha])
    out[alpha < 1 / 255] = 0
    save_webp(out, os.path.join(ART, f'bg{index}-bank.webp'))
    print(f'BANK {index}: {alpha.mean() * 100:.1f}% of the picture')


for i in BANKS:
    bank(i)

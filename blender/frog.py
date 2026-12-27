"""Pond frog: a rigged model that sits and breathes, leaps, and swims with a frog's kick and glide."""
import os
import sys

import bpy
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import OUT, Rig, ease, from_above, grid, mesh_object, pack, posed, ramp, reset, triangles, turn, write  # noqa: E402
from parts import CELL, LEGS, TORSOS  # noqa: E402

FRAMES = 32
CENTRE = (128, 140)
SHAPE = 0  # the frog the model is built on

ARMS = [((36, 38, 92, 134), (168, 38, 224, 134)), ((16, 54, 84, 138), (164, 54, 222, 138)),
        ((24, 60, 88, 144), (170, 60, 230, 144)), ((24, 62, 84, 146), (174, 60, 236, 146))]


def at(x, y, z=0.0):
    return ((CENTRE[1] - y) / 100, (CENTRE[0] - x) / 100, z)


JOINTS = {'shoulder': (90, 112), 'elbow': (58, 124), 'hand': (52, 52), 'hip': (112, 226), 'knee': (47, 160), 'heel': (90, 238), 'toes': (10, 186)}


def side(point, right):
    x, y = JOINTS[point]
    return at(2 * CENTRE[0] - x if right else x, y)


BONES = {'body': (at(128, 240), at(128, 90)), 'head': (at(128, 90), at(128, 4))}
for s, right in (('l', False), ('r', True)):
    for bone, a, b in (('arm', 'shoulder', 'elbow'), ('hand', 'elbow', 'hand'), ('thigh', 'hip', 'knee'), ('shin', 'knee', 'heel'), ('foot', 'heel', 'toes')):
        BONES[f'{bone}.{s}'] = (side(a, right), side(b, right))


def pose(rig, frame, legs, arms=0.0, reach=0.0, breath=0.0, pitch=0.0, spread=0.0):
    """legs: 0 folded, 1 straight back. arms: 1 laid along the body. reach: 1 stretched forward."""
    ride = turn((0, 0, 0), 0, (0, 1, 0), -pitch)
    moves = {'body': ride, 'head': ride @ turn(at(128, 90), 0, (0, 1, 0), -5 * breath)}
    for s, right in (('l', False), ('r', True)):
        k = -1 if right else 1
        thigh = ride @ turn(side('hip', right), k * (112 * legs - 14 * spread))
        # The knee opens a little after the hip, and the foot last, so the kick runs down the leg.
        shin = thigh @ turn(side('knee', right), -k * 146 * ease(legs) ** 1.15)
        foot = shin @ turn(side('heel', right), k * 146 * ease(legs) ** 1.5)
        moves['thigh.' + s], moves['shin.' + s], moves['foot.' + s] = thigh, shin, foot
        arm = ride @ turn(side('shoulder', right), k * (46 * arms - 52 * reach))
        moves['arm.' + s] = arm
        moves['hand.' + s] = arm @ turn(side('elbow', right), k * (112 * arms + 34 * reach))
    rig.pose(frame, moves)


def swim(t):
    """Kick (fast), glide with straight legs, then draw the legs up slowly."""
    legs = 0.14 + 0.86 * (ramp(t, 0, 0.22) if t < 0.5 else 1 - ramp(t, 0.5, 0.97))
    arms = 1 - 0.55 * ramp(t, 0.52, 0.78) * (1 - ramp(t, 0.86, 1.0))
    return dict(legs=legs, arms=arms, spread=0.6 * (ramp(t, 0.8, 1.0) + 1 - ramp(t, 0, 0.1)))


def leap(t):
    legs = ramp(t, 0.06, 0.26) * (1 - ramp(t, 0.5, 0.9))
    arms = 0.85 * ramp(t, 0.1, 0.32) * (1 - ramp(t, 0.42, 0.66))
    reach = ramp(t, 0.5, 0.74) * (1 - ramp(t, 0.84, 1.0))
    pitch = 20 * ramp(t, 0.0, 0.2) * (1 - ramp(t, 0.3, 0.7)) - 10 * ramp(t, 0.55, 0.78) * (1 - ramp(t, 0.86, 1))
    return dict(legs=legs, arms=arms, reach=reach, pitch=pitch)


def surge():
    """Speed through one swimming cycle: the feet push against the water, then the body coasts."""
    n = 2000
    u = 1.0
    for _ in range(12):
        us = []
        for i in range(n):
            t = i / n
            v = (swim(min(0.9999, t + 1 / n))['legs'] - swim(t)['legs']) * n * 1.4 - u
            opening = t < 0.3
            push = (1.0 if opening else 0.10) * v * abs(v)
            u = max(0.05, u + (1.2 * push - 1.5 * u * u) / n)
            us.append(u)
    a = np.array(us[::n // FRAMES][:FRAMES])
    return a / a.mean()


def build():
    img = bpy.data.images.load(os.path.join(OUT, 'parts.webp'))
    verts, uvs, quads, weights = [], [[], [], [], []], [], {b: [] for b in BONES}

    def add(where, nx, ny, row, bones, height):
        """where(i, u, v) gives the painted point on frog i."""
        pts, q = grid(nx, ny)
        quads.extend(q + len(verts))
        for u, v in pts:
            for i in range(4):
                x, y = where(i, u, v)
                uvs[i].append(((i * CELL[0] + x) / (CELL[0] * 4), (row * CELL[1] + y) / (CELL[1] * 5)))
            x, y = where(SHAPE, u, v)
            verts.append(at(x, y, height(u, v)))
            w = bones(u, v, x, y)
            for b in BONES:
                weights[b].append(w.get(b, 0))

    def leg(right, a0, a1, c0, c1, taper=0):
        """A strip along the folded leg: u across (outwards), v from the knee to the heel, in pixels."""
        def where(i, u, v):
            x, y, hl, hw, dx, dy = LEGS[i][right]
            n = np.hypot(dx, dy)
            dx, dy = dx / n, dy / n
            out = 1 if right else -1
            inner = c0 + taper * (1 - v)
            along, across = a0 + v * (a1 - a0), (inner + u * (c1 - inner)) * out
            return x + dx * along + dy * across, y + dy * along - dx * across
        return where

    for s, right in (('l', 0), ('r', 1)):
        add(leg(right, -68, 68, 4, 62, 22), 3, 6, 2, lambda u, v, x, y, s=s: {'foot.' + s: 1}, lambda u, v: -0.10)

        def arm(i, u, v, right=right):
            x0, y0, x1, y1 = ARMS[i][right]
            return x0 + u * (x1 - x0), y0 + v * (y1 - y0)

        def bend(u, v, x, y, s=s, right=right):
            inner = u if not right else 1 - u
            k = ease(0.5 + (0.62 - v) / 0.3 - max(0, inner - 0.45) * 1.6)
            return {'arm.' + s: 1 - k, 'hand.' + s: k}
        add(arm, 4, 6, 2, bend, lambda u, v: -0.06)
    for s, right in (('l', 0), ('r', 1)):
        add(leg(right, -66, 66, -26, 26), 2, 6, 3, lambda u, v, x, y, s=s: {'shin.' + s: 1}, lambda u, v: -0.02)
    for s, right in (('l', 0), ('r', 1)):
        add(leg(right, -66, 66, -26, 26), 2, 6, 3, lambda u, v, x, y, s=s: {'thigh.' + s: 1}, lambda u, v: 0.04)

    def torso(i, u, v):
        p = np.array(TORSOS[i])
        x0, x1 = p[:, 0].min() - 2, p[:, 0].max() + 2
        return x0 + u * (x1 - x0), v * (p[:, 1].max() + 2)

    def spine(u, v, x, y):
        k = ease((104 - y) / 44)
        return {'body': 1 - k, 'head': k}
    add(torso, 6, 10, 4, spine, lambda u, v: 0.30 * max(0, 1 - (2 * u - 1) ** 2 - (2 * v - 1) ** 2) ** 0.5)

    rig = Rig(BONES)
    return rig, mesh_object('frog', verts, quads, weights, rig, uvs[SHAPE], img), uvs, quads


def main():
    scene = reset()
    rig, ob, uvs, quads = build()
    clips = [
        ('sit', 16, lambda t: dict(legs=0.0, breath=np.sin(2 * np.pi * t))),
        ('leap', FRAMES + 1, leap),
        ('swim', FRAMES, swim),
    ]
    frame, data = 1, {'triangles': triangles(quads), 'uvs': [[round(float(c), 4) for uv in u for c in uv] for u in uvs], 'scale': 6000,
                      'surge': [round(float(x), 3) for x in surge()], 'clips': {}}
    print('surge', min(data['surge']), max(data['surge']))
    marks = []
    for name, n, f in clips:
        marks.append((name, n, frame))
        scene.timeline_markers.new(name, frame=frame)
        for k in range(n):
            pose(rig, frame, **f(k / (n - 1 if name == 'leap' else n)))
            frame += 1
    scene.frame_end = frame - 1
    for name, n, first in marks:
        frames = []
        for k in range(n):
            scene.frame_set(first + k)
            p = from_above(posed(ob))
            if name == 'sit':  # the flanks and throat swell as it breathes
                b = np.sin(2 * np.pi * k / n)
                near = np.exp(-((p[:, 0] - 0.15) / 0.7) ** 2) * (np.abs(p[:, 1]) < 0.62)
                p[:, 1] *= 1 + 0.045 * b * near
            frames.append(p)
        data['clips'][name] = {'frames': n, 'data': pack(frames, 6000)}
    scene.frame_set(1)
    write('frog', data)


if __name__ == '__main__':
    main()

"""Koi: the body swims with a carp's travelling wave, and the long fins are elastic rays dragged through still water.

Written for the game: how far each point of the spine swings through one beat, and the shape of the tail and the
side fins (as fans of rays) in a straight swim, in a glide, and in a left turn. One unit is one body length.

Blender's own cloth was tried for the fins. Held level and seen from above, a spread sheet of it rolls up and never
settles into a loop, so each fin is solved here ray by ray: a springy rod that the water holds back, tied to its
neighbours by the web between them.
"""
import math
import os
import sys

import bpy
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import grid, mesh_object, pack, reset, triangles, write  # noqa: E402

BEAT = 24       # frames in one tail beat
SETTLE = 6      # beats before the fins move the same way every time
SEGMENTS = 14   # as in the game
STRIDE = 0.68   # body lengths travelled in one beat
WAVELENGTH = 1.02
TURN = math.radians(72)  # heading change in one beat, in the turning swim
BEND = 0.62     # how far the body curls into that turn, radians from head to tail
WIDTH = [0.32, 0.72, 0.96, 1.0, 0.94, 0.84, 0.71, 0.56, 0.43, 0.32, 0.23, 0.16, 0.12, 0.09]
HALF = 14.5 / 82
TAIL_LENGTH, PEC_LENGTH = 0.56, 0.44

CLIPS = {  # amplitude of the wave, speed, turning
    'cruise': (1.0, 1.0, 0.0),
    'glide': (0.16, 0.75, 0.0),
    'turn': (1.0, 0.9, 1.0),
}


def envelope(s):
    """Half the swing of each point along the body: small at the head, least behind it, full at the tail."""
    return 0.022 - 0.060 * s + 0.142 * s * s


def spine(phase, amplitude, bend, n=SEGMENTS):
    """Points from head to tail in the frame of the heading (+X), the head at the origin."""
    s = np.linspace(0, 1, n)
    curl = -bend * BEND * s ** 1.2
    x = np.concatenate([[0], np.cumsum(-np.cos((curl[1:] + curl[:-1]) / 2) / (n - 1))])
    y = np.concatenate([[0], np.cumsum(-np.sin((curl[1:] + curl[:-1]) / 2) / (n - 1))])
    wave = amplitude * envelope(s) * np.sin(2 * np.pi * (phase - s / WAVELENGTH))
    return np.stack([x - np.sin(curl) * wave, y + np.cos(curl) * wave], 1)


def heading(frame, speed, turning):
    """Where the fish is: straight ahead, or round a circle."""
    t = frame / BEAT
    a = TURN * turning * t
    d = STRIDE * speed
    if turning:
        r = d / (TURN * turning)
        return r * math.sin(a), r * (1 - math.cos(a)), a
    return d * t, 0.0, 0.0


def world(frame, phase, clip):
    amplitude, speed, turning = clip
    p = spine(phase, amplitude, turning)
    x, y, a = heading(frame, speed, turning)
    # The body turns about its middle, not its nose.
    c, s = math.cos(a), math.sin(a)
    p = p + [0.38, 0]
    return np.stack([x + c * p[:, 0] - s * p[:, 1], y + s * p[:, 0] + c * p[:, 1]], 1)


def fan(rays, along, corners, root):
    """A fin as rays from its root. Points are in the unit square of its painting (across, down)."""
    corners = np.array(corners, float)
    lengths = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(corners, axis=0).T))])
    ends = np.stack([np.interp(np.linspace(0, lengths[-1], rays + 1), lengths, corners[:, k]) for k in (0, 1)], 1)
    pts, quads = grid(rays, along)
    out = []
    for u, v in pts:
        e = ends[int(round(u * rays))]
        base = np.array(root) + (e - root) * 0.03
        out.append(base + (e - base) * v)
    return np.array(out), quads


# Tail: hangs from the middle of the top edge. Side fin: from the top left corner, down and to the right.
TAIL_UV, TAIL_Q = fan(12, 9, [(-0.02, 0.22), (-0.02, 1.0), (1.02, 1.0), (1.02, 0.22)], (0.5, 0.02))
PEC_UV, PEC_Q = fan(8, 7, [(1.0, 0.16), (1.02, 1.02), (0.0, 1.02), (-0.02, 0.5)], (0.05, 0.03))


SUBSTEPS = 6


class Fin:
    """Rays from a moving root. Each piece of a ray is pulled towards its natural line and held back by the water."""

    def __init__(self, uv, rays, along, size, side, spring):
        w, h = size
        if side == 0:    # the tail trails straight behind, half to each side
            p = np.stack([-uv[:, 1] * h, (0.5 - uv[:, 0]) * w], 1)
        else:            # a side fin points out and back; side is 1 on the left, -1 on the right
            p = np.stack([-uv[:, 1] * h, side * uv[:, 0] * w], 1)
        self.rest = p.reshape(along + 1, rays + 1, 2)
        step = np.diff(self.rest, axis=0)
        self.length = np.hypot(step[..., 0], step[..., 1])
        self.angle = np.arctan2(step[..., 1], step[..., 0])
        # Stiff at the root, soft at the tip, in turns towards the natural line per beat.
        v = np.linspace(0, 1, along)[:, None]
        self.spring = spring[0] * (spring[1] / spring[0]) ** v
        self.points = None

    def step(self, origin, angle, dt):
        c, s = math.cos(angle), math.sin(angle)
        base = self.rest[0] @ np.array([[c, s], [-s, c]]) + origin
        if self.points is None:
            self.points = self.rest @ np.array([[c, s], [-s, c]]) + origin
        old, new = self.points, np.empty_like(self.points)
        new[0] = base
        lean = np.full(self.rest.shape[1], angle)   # how far the ray has turned so far, along its length
        for j in range(len(self.length)):
            # Left to itself the far end stays where it is in the water and the near end drags it along.
            d = old[j + 1] - new[j]
            free = np.arctan2(d[:, 1], d[:, 0])
            wanted = self.angle[j] + lean
            off = (free - wanted + np.pi) % (2 * np.pi) - np.pi
            off *= math.exp(-float(self.spring[j, 0]) * dt)
            # The web keeps neighbouring rays leaning alike.
            for _ in range(2):
                pad = np.concatenate([off[:1], off, off[-1:]])
                off = off * 0.5 + (pad[:-2] + pad[2:]) * 0.25
            a = wanted + off
            new[j + 1] = new[j] + self.length[j][:, None] * np.stack([np.cos(a), np.sin(a)], 1)
            lean = lean + off * 0.85
        self.points = new

    def local(self, origin, angle):
        c, s = math.cos(angle), math.sin(angle)
        return ((self.points - origin) @ np.array([[c, -s], [s, c]])).reshape(-1, 2)


def body_mesh():
    ring = 10
    verts, faces = [], []
    p = spine(0, 0, 0)
    for i in range(SEGMENTS):
        for k in range(ring):
            a = 2 * math.pi * k / ring
            verts.append((p[i, 0], WIDTH[i] * HALF * math.cos(a), WIDTH[i] * HALF * 1.15 * math.sin(a)))
    for i in range(SEGMENTS - 1):
        for k in range(ring):
            faces.append((i * ring + k, i * ring + (k + 1) % ring, (i + 1) * ring + (k + 1) % ring, (i + 1) * ring + k))
    return mesh_object('body', verts, faces), ring


def swim(clip):
    """Swims one clip and returns the fins through its last beat, each in the frame of its root."""
    amplitude = clip[0]
    m = PEC_LENGTH * 0.72
    tail = Fin(TAIL_UV, 12, 9, (TAIL_LENGTH * 0.98, TAIL_LENGTH), 0, (95, 14))
    pecs = {k: Fin(PEC_UV, 8, 7, (m, m), k, (80, 16)) for k in (1, -1)}
    frames = (SETTLE + 2) * BEAT
    out = {'tail': [], 'pecL': [], 'pecR': []}
    for i in range(frames * SUBSTEPS):
        f = i / SUBSTEPS
        phase, dt = f / BEAT, 1 / (BEAT * SUBSTEPS)
        p = world(f, phase, clip)
        t = p[-3] - p[-1]
        ta = math.atan2(t[1], t[0])
        tail.step(p[-1], ta, dt)
        t = p[2] - p[4]
        sa = math.atan2(t[1], t[0])
        n = np.array([-math.sin(sa), math.cos(sa)])
        at = {}
        for k, fin in pecs.items():
            # Side fins scull: a slow stroke out and back, wider when the fish only glides and steers with them.
            sweep = (0.13 if amplitude > 0.5 else 0.20) * math.sin(2 * math.pi * phase - 0.9 * k)
            at[k] = p[3] + n * k * WIDTH[3] * HALF * 0.65, sa + k * sweep
            fin.step(*at[k], dt)
        if i % SUBSTEPS == 0 and f >= SETTLE * BEAT:
            out['tail'].append(tail.local(p[-1], ta))
            out['pecL'].append(pecs[1].local(at[1][0], sa))
            out['pecR'].append(pecs[-1].local(at[-1][0], sa))
        if i % SUBSTEPS == 0 and f == SETTLE * BEAT - BEAT:
            before = tail.local(p[-1], ta)
    gap = np.abs(out['tail'][0] - before).max()
    a = out['tail']
    print(f"  repeats within {gap:.5f} of a body length; tail swings {np.ptp(np.array(a)[:, :, 1], axis=0).max():.3f}")
    assert gap < 0.01, 'the fins have not settled'
    return {k: np.array(v) for k, v in out.items()}


def loop_shape(ob, frames):
    """Plays a list of vertex positions as a loop in the saved file."""
    ob.shape_key_add(name='rest')
    keys = ob.data.shape_keys
    for i, co in enumerate(list(frames) + [frames[0]]):
        ob.shape_key_add(name=f'{i}').data.foreach_set('co', np.asarray(co, np.float32).ravel())
    keys.use_relative = False
    first, last = keys.key_blocks['0'].frame, keys.key_blocks[-1].frame
    for frame, value in ((1, first), (BEAT + 1, last)):
        keys.eval_time = value
        keys.keyframe_insert('eval_time', frame=frame)
    for curve in keys.animation_data.action.layers[0].strips[0].channelbags[0].fcurves:
        curve.modifiers.new('CYCLES')
        for k in curve.keyframe_points:
            k.interpolation = 'LINEAR'


def scene_model(scene, got, clip):
    """The whole fish, swimming on the spot, for looking at in Blender."""
    body, ring = body_mesh()
    offsets = np.array([v.co for v in body.data.vertices])
    shapes, fins = [], {'tail': [], 'pecL': [], 'pecR': []}
    for f in range(BEAT):
        p = spine(f / BEAT, clip[0], clip[2])
        co = []
        for i in range(SEGMENTS):
            t = p[max(0, i - 1)] - p[min(SEGMENTS - 1, i + 1)]
            t = t / np.linalg.norm(t)
            for j in range(ring):
                o = offsets[i * ring + j]
                co.append((p[i, 0] - t[1] * o[1], p[i, 1] + t[0] * o[1], o[2]))
        shapes.append(co)
        for key, root, a, b, side in (('tail', 13, 11, 13, 0), ('pecL', 3, 2, 4, 1), ('pecR', 3, 2, 4, -1)):
            t = p[a] - p[b]
            t = t / np.linalg.norm(t)
            n = np.array([-t[1], t[0]])
            q = p[root] + n * side * WIDTH[3] * HALF * 0.65
            g = got[key][f]
            fins[key].append(np.column_stack([q + g[:, :1] * t + g[:, 1:] * n, np.zeros(len(g))]))
    loop_shape(body, shapes)
    for key, frames in fins.items():
        loop_shape(mesh_object(key, frames[0], TAIL_Q if key == 'tail' else PEC_Q), frames)
    scene.frame_end = BEAT


def main():
    scene = reset(fps=30)
    data = {'beat': BEAT, 'stride': STRIDE, 'turn': round(TURN, 4), 'bend': BEND, 'scale': 12000,
            'tail': {'uv': [round(float(c), 4) for c in TAIL_UV.ravel()], 'triangles': triangles(TAIL_Q), 'clips': {}},
            'pec': {'uv': [round(float(c), 4) for c in PEC_UV.ravel()], 'triangles': triangles(PEC_Q), 'clips': {}}}
    data['spine'] = pack([spine(k / BEAT, 1, 0)[:, 1] for k in range(BEAT)], 12000)
    for name, clip in CLIPS.items():
        print(name)
        got = swim(clip)
        # Stored as multiples of the fin's own length and width, so every size of fin can use it.
        data['tail']['clips'][name] = pack(got['tail'] / [TAIL_LENGTH, TAIL_LENGTH * 0.98], 12000)
        m = PEC_LENGTH * 0.72
        data['pec']['clips'][name] = {'l': pack(got['pecL'] / m, 12000), 'r': pack(got['pecR'] / m, 12000)}
        if name == 'cruise':
            scene_model(scene, got, clip)
    write('koi', data)


if __name__ == '__main__':
    main()

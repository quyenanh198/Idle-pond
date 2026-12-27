"""Pond turtle: a rigged model that paddles as pond turtles do, one front leg with the opposite hind leg."""
import os
import sys

import bpy
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import (OUT, Rig, ease, from_above, grid, mesh_object, pack, posed, ramp, reset, triangles, turn,  # noqa: E402
                    write)
from parts import CELL, SHELLS  # noqa: E402

FRAMES = 32
CENTRE = (120, 179)

# Where each part is painted: x0, y0, x1, y1 on the four turtles. The third one gives the model its shape.
BOXES = {
    'fl': [(0, 72, 78, 146), (0, 64, 84, 124), (0, 68, 84, 134), (0, 68, 80, 134)],
    'fr': [(152, 70, 223, 132), (156, 64, 240, 122), (158, 68, 239, 134), (152, 66, 235, 132)],
    'hl': [(8, 230, 78, 300), (14, 230, 78, 302), (10, 232, 80, 300), (4, 230, 74, 300)],
    'hr': [(152, 230, 222, 300), (162, 230, 228, 302), (160, 232, 232, 300), (158, 230, 228, 300)],
    'tail': [(98, 262, 128, 311), (104, 262, 138, 311), (105, 262, 135, 311), (100, 262, 130, 311)],
    'head': [(80, 0, 144, 100), (93, 0, 150, 96), (92, 0, 148, 96), (86, 0, 146, 96)],
}
SHAPE = 2  # index of the turtle the model is built on


def at(x, y, z=0.0):
    return ((CENTRE[1] - y) / 100, (CENTRE[0] - x) / 100, z)


JOINTS = {
    'shoulder': (76, 100), 'elbow': (42, 88), 'hand': (10, 128),
    'hip': (72, 246), 'knee': (48, 260), 'foot': (22, 292),
}


def side(point, right):
    x, y = JOINTS[point]
    return at(2 * CENTRE[0] - x if right else x, y)


BONES = {'shell': (at(120, 280), at(120, 80)), 'neck': (at(120, 92), at(120, 52)), 'head': (at(120, 52), at(120, 4)),
         'tail': (at(120, 272), at(120, 310))}
for s, right in (('l', False), ('r', True)):
    BONES['arm.' + s] = (side('shoulder', right), side('elbow', right))
    BONES['hand.' + s] = (side('elbow', right), side('hand', right))
    BONES['leg.' + s] = (side('hip', right), side('knee', right))
    BONES['foot.' + s] = (side('knee', right), side('foot', right))


def stroke(phase):
    """One leg through one cycle: sweep (1 forward, -1 back), blade (1 broadside to the water), bend of the joint."""
    p = phase % 1
    if p < 0.40:  # power: broadside and straight, pushed back
        sweep = 1 - 2 * ease(p / 0.40)
        blade = ramp(p, 0, 0.08) * (1 - ramp(p, 0.32, 0.42))
        bend = 1 - ramp(p, 0, 0.12)
    else:  # recovery: edge on and folded, drawn slowly forward
        sweep = -1 + 2 * ease((p - 0.40) / 0.60)
        blade = 0
        bend = ramp(p, 0.42, 0.62)
    return sweep, blade, bend


def limb(moves, s, front, sweep, blade, bend, reach):
    sign = 1 if s == 'l' else -1
    right = s == 'r'
    upper, lower = ('arm.', 'hand.') if front else ('leg.', 'foot.')
    a, b = (side('shoulder', right), side('elbow', right)) if front else (side('hip', right), side('knee', right))
    axis = np.subtract(b, a)
    forward, back = (34, 40) if front else (24, 46)
    yaw = (forward if sweep > 0 else back) * sweep * reach
    m = turn(a, -sign * yaw, axis, sign * 62 * blade)
    fold = (26 if front else 34) * bend * reach - 14 * blade
    moves[upper + s] = m
    moves[lower + s] = m @ turn(b, sign * fold)


def body_response(reach):
    """Surge and yaw of the body from the drag of the four paddles, integrated until the cycle repeats."""
    n = 40 * FRAMES
    dt = 1 / n
    u, w, yaw = 0.9, 0.0, 0.0
    for cycle in range(12):
        us, yaws = [], []
        for k in range(n):
            t = k / n
            push = torque = 0
            for s, front, offset in LEGS:
                a0, blade, _ = stroke(t + offset)
                a1 = stroke(t + offset + dt)[0]
                speed = -(a1 - a0) / dt * (0.42 if front else 0.36) * reach - u
                area = (0.10 + 0.9 * blade) * (1.0 if front else 1.25)
                f = area * speed * abs(speed)
                push += f
                torque += (-1 if s == 'l' else 1) * f
            u += dt * (6.0 * push - 5.0 * u * abs(u))
            w += dt * (3.0 * torque - 9.0 * w)
            yaw += dt * w
            us.append(u)
            yaws.append(yaw)
        yaw -= np.mean(yaws)
    step = n // FRAMES
    return np.array(us[::step]), np.array(yaws[::step]) - np.mean(yaws)


LEGS = [('l', True, 0.0), ('r', False, 0.06), ('r', True, 0.5), ('l', False, 0.56)]


def pose(rig, frame, t, reach, idle=0.0, look=0.0, body_yaw=0.0):
    wave = np.sin(2 * np.pi * t)
    moves = {'shell': turn((0, 0, 0), np.degrees(body_yaw), (1, 0, 0), 5 * wave * reach)}
    for s, front, offset in LEGS:
        sweep, blade, bend = stroke(t + offset)
        if idle:  # resting: legs hang loose and only keep the balance
            sweep = 0.35 * np.sin(2 * np.pi * (t + offset)) - (0.1 if front else 0.5)
            blade, bend = 0.12 * (1 + np.sin(2 * np.pi * (t + offset) + 1)), 0.35
        limb(moves, s, front, sweep, blade, bend, reach if not idle else 0.6)
    nod = -np.degrees(body_yaw) * 0.8  # the head holds its course while the shell sways
    neck = turn(at(120, 92), nod + 16 * look)
    moves['neck'] = neck
    moves['head'] = neck @ turn(at(120, 52), 22 * look + 1.5 * np.sin(2 * np.pi * t + 1.2))
    moves['tail'] = turn(at(120, 272), 14 * np.sin(2 * np.pi * t - 0.8) * (0.4 if idle else 1) + 18 * look)
    # Everything rides on the shell.
    ride = moves['shell']
    rig.pose(frame, {k: (m if k == 'shell' else ride @ m) for k, m in moves.items()})


def build():
    img = bpy.data.images.load(os.path.join(OUT, 'parts.webp'))
    verts, uvs, quads, weights = [], [[], [], [], []], [], {b: [] for b in BONES}
    groups = []

    def add(name, box_of, nx, ny, row, bones, height):
        pts, q = grid(nx, ny)
        start = len(verts)
        quads.extend(q + start)
        for u, v in pts:
            for i in range(4):
                x0, y0, x1, y1 = box_of(i)
                uvs[i].append(((i * CELL[0] + x0 + u * (x1 - x0)) / (CELL[0] * 4), (row * CELL[1] + y0 + v * (y1 - y0)) / (CELL[1] * 5)))
            x0, y0, x1, y1 = box_of(SHAPE)
            x, y = x0 + u * (x1 - x0), y0 + v * (y1 - y0)
            verts.append(at(x, y, height(u, v)))
            w = bones(x, y)
            for b in BONES:
                weights[b].append(w.get(b, 0))
        groups.append((name, len(pts)))

    def between(a, b, right):
        """Weight passes from the upper to the lower bone across the joint."""
        up, low = b
        j0, j1, j2 = (np.array(side(p, right)[:2]) for p in a)

        def w(x, y):
            p = np.array(at(x, y)[:2])
            d = np.dot(p - j1, (j2 - j1) / np.linalg.norm(j2 - j1)) - np.dot(p - j1, (j0 - j1) / np.linalg.norm(j0 - j1))
            k = ease(0.5 + d / 0.22)
            return {up: 1 - k, low: k}
        return w

    for s, right in (('l', False), ('r', True)):
        add('h' + s, lambda i, k='h' + s: BOXES[k][i], 5, 5, 0, between(('hip', 'knee', 'foot'), ('leg.' + s, 'foot.' + s), right), lambda u, v: -0.05)
        add('f' + s, lambda i, k='f' + s: BOXES[k][i], 6, 5, 0, between(('shoulder', 'elbow', 'hand'), ('arm.' + s, 'hand.' + s), right), lambda u, v: -0.03)
    add('tail', lambda i: BOXES['tail'][i], 2, 5, 0, lambda x, y: {'tail': ease((y - 262) / 20), 'shell': 1 - ease((y - 262) / 20)}, lambda u, v: -0.05)

    def neck(x, y):
        k, j = ease((92 - y) / 26), ease((62 - y) / 24)
        return {'shell': 1 - k, 'neck': k * (1 - j), 'head': k * j}
    add('head', lambda i: BOXES['head'][i], 4, 9, 0, neck, lambda u, v: 0.05)

    def shell(i):
        cx, cy, rx, ry = SHELLS[i]
        return cx - rx - 2, cy - ry - 2, cx + rx + 2, cy + ry + 2
    add('shell', shell, 8, 9, 1, lambda x, y: {'shell': 1}, lambda u, v: 0.42 * max(0, 1 - (2 * u - 1) ** 2 - (2 * v - 1) ** 2) ** 0.5)

    rig = Rig(BONES)
    ob = mesh_object('turtle', verts, quads, weights, rig, uvs[SHAPE], img)
    return rig, ob, uvs, quads, groups


def main():
    scene = reset()
    rig, ob, uvs, quads, groups = build()
    surge, yaw = body_response(1.0)
    print('surge', surge.min().round(2), surge.max().round(2), 'yaw deg', np.degrees(yaw).min().round(1), np.degrees(yaw).max().round(1))

    clips = [('swim', FRAMES, dict(reach=1.0)), ('float', FRAMES, dict(reach=0.6, idle=1.0)), ('look', 1, dict(reach=0.6, idle=1.0, look=1.0))]
    frame, out = 1, {}
    for name, n, kw in clips:
        first = frame
        for k in range(n):
            pose(rig, frame, k / n, body_yaw=yaw[k] if name == 'swim' else 0.0, **kw)
            frame += 1
        scene.timeline_markers.new(name, frame=first)
        out[name] = (first, n)
    scene.frame_end = frame - 1

    data = {'triangles': triangles(quads), 'uvs': [[round(float(c), 4) for uv in u for c in uv] for u in uvs], 'scale': 8000,
            'surge': [round(float(x / surge.mean()), 3) for x in surge], 'clips': {}}
    left = []
    for name, (first, n) in out.items():
        frames = []
        for k in range(n):
            scene.frame_set(first + k)
            frames.append(from_above(posed(ob)))
        data['clips'][name] = {'frames': n, 'data': pack(frames, 8000)}
    for name, count in groups:  # which side's effort moves a part: 0 left, 1 right, 0.5 both
        left += [{'l': 0, 'r': 1}.get(name[1:], 0.5) if len(name) == 2 else 0.5] * count
    data['side'] = left
    scene.frame_set(1)
    write('turtle', data)


if __name__ == '__main__':
    main()

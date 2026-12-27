"""Shared by the pond's animal models: rigs of independent bones, painted meshes, and the motion file the game reads.

Models face +X with +Y to their left and are seen from above. One unit is 100 pixels of the painting for the turtle
and the frog, and one body length for the koi. Run with Blender in the background, for example:
    blender -b --python blender/turtle.py
"""
import base64
import json
import math
import os

import bpy
import numpy as np
from mathutils import Matrix, Vector

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ART = os.path.join(ROOT, 'art', 'zen-garden')
OUT = os.path.join(ROOT, 'src', 'assets', 'motion')
CAMERA = 9.0  # height of the eye above the water, for foreshortening


def reset(fps=30):
    bpy.ops.wm.read_homefile(use_empty=True, use_factory_startup=True)
    bpy.context.scene.render.fps = fps
    return bpy.context.scene


def ease(t):
    t = min(1.0, max(0.0, t))
    return t * t * (3 - 2 * t)


def ramp(t, a, b):
    return ease((t - a) / (b - a))


def turn(pivot, yaw=0.0, axis=None, twist=0.0):
    """Rotation about a joint: yaw seen from above (degrees), then twist about the limb's own axis."""
    m = Matrix.Rotation(math.radians(yaw), 4, 'Z')
    if axis is not None:
        m = m @ Matrix.Rotation(math.radians(twist), 4, Vector(axis).normalized())
    p = Vector(pivot)
    return Matrix.Translation(p) @ m @ Matrix.Translation(-p)


class Rig:
    """Bones without parents, so posing one is simply giving the matrix that moves its part of the body."""

    def __init__(self, bones):
        data = bpy.data.armatures.new('rig')
        self.ob = bpy.data.objects.new('rig', data)
        bpy.context.scene.collection.objects.link(self.ob)
        bpy.context.view_layer.objects.active = self.ob
        bpy.ops.object.mode_set(mode='EDIT')
        for name, (head, tail) in bones.items():
            b = data.edit_bones.new(name)
            b.head, b.tail = head, tail
        bpy.ops.object.mode_set(mode='OBJECT')

    def pose(self, frame, moves):
        for name, m in moves.items():
            pb = self.ob.pose.bones[name]
            pb.rotation_mode = 'QUATERNION'
            rest = pb.bone.matrix_local
            pb.matrix_basis = rest.inverted() @ m @ rest
            pb.keyframe_insert('location', frame=frame)
            pb.keyframe_insert('rotation_quaternion', frame=frame)


def mesh_object(name, verts, faces, weights=None, rig=None, uvs=None, image=None):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in verts], [], [tuple(int(i) for i in f) for f in faces])
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    if uvs is not None:
        layer = me.uv_layers.new(name='art')
        for loop in me.loops:
            layer.data[loop.index].uv = (uvs[loop.vertex_index][0], 1 - uvs[loop.vertex_index][1])
    if image is not None:
        mat = bpy.data.materials.new(name)
        mat.use_nodes = True
        nt = mat.node_tree
        tex = nt.nodes.new('ShaderNodeTexImage')
        tex.image = image
        bsdf = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
        nt.links.new(tex.outputs['Color'], bsdf.inputs['Base Color'])
        nt.links.new(tex.outputs['Alpha'], bsdf.inputs['Alpha'])
        me.materials.append(mat)
    if weights:
        for bone, w in weights.items():
            group = ob.vertex_groups.new(name=bone)
            for i, x in enumerate(w):
                if x > 1e-4:
                    group.add([i], float(x), 'REPLACE')
        mod = ob.modifiers.new('rig', 'ARMATURE')
        mod.object = rig.ob
    return ob


def grid(nx, ny):
    """Unit grid (u across, v along) and its quads."""
    pts = [(i / nx, j / ny) for j in range(ny + 1) for i in range(nx + 1)]
    quads = [(j * (nx + 1) + i, j * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i)
             for j in range(ny) for i in range(nx)]
    return np.array(pts), np.array(quads)


def triangles(quads):
    return [int(i) for a, b, c, d in quads for i in (a, b, c, a, c, d)]


def posed(ob):
    """The mesh as it stands on the current frame, in world space."""
    ev = ob.evaluated_get(bpy.context.evaluated_depsgraph_get())
    me = ev.to_mesh()
    co = np.empty(len(me.vertices) * 3)
    me.vertices.foreach_get('co', co)
    ev.to_mesh_clear()
    m = np.array(ev.matrix_world)
    return co.reshape(-1, 3) @ m[:3, :3].T + m[:3, 3]


def from_above(p):
    k = CAMERA / (CAMERA - p[:, 2])
    return p[:, :2] * k[:, None]


def pack(frames, scale):
    a = np.round(np.asarray(frames) * scale)
    assert np.abs(a).max() < 32767, 'motion out of range'
    return base64.b64encode(a.astype('<i2').tobytes()).decode()


def write(name, data):
    os.makedirs(OUT, exist_ok=True)
    path = os.path.join(OUT, name + '.json')
    with open(path, 'w') as f:
        json.dump(data, f, separators=(',', ':'))
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT, 'blender', name + '.blend'), compress=True)
    print('WROTE', name, os.path.getsize(path) // 1024, 'KB')


def pixels(path):
    img = bpy.data.images.load(path)
    w, h = img.size
    a = np.empty(w * h * 4, dtype=np.float32)
    img.pixels.foreach_get(a)
    return a.reshape(h, w, 4)[::-1].copy()


def save_webp(a, path, quality=88):
    h, w = a.shape[:2]
    img = bpy.data.images.new('out', w, h, alpha=True)
    img.pixels.foreach_set(a[::-1].astype(np.float32).ravel())
    s = bpy.context.scene.render.image_settings
    s.file_format, s.color_mode, s.quality = 'WEBP', 'RGBA', quality
    bpy.context.scene.view_settings.view_transform = 'Standard'
    img.save_render(path)

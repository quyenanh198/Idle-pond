import { Assets, Mesh, MeshGeometry, Texture } from 'pixi.js';
import partsUrl from '../../assets/motion/parts.webp';

/** Vertex positions of a Blender animation: `frames` poses of x, y pairs, facing +X with +Y to the animal's left. */
export interface Clip {
  frames: number;
  values: Float32Array;
}

export function decode(data: string, scale: number): Float32Array {
  const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
  return Float32Array.from(new Int16Array(bytes.buffer), (v) => v / scale);
}

/**
 * Adds one moment of a clip to `out`, weighted. `phase` runs 0 to 1 through the clip; a loop wraps round and a
 * one-off stops at its last pose. Between two poses the points are blended, so motion is smooth at any frame rate.
 */
export function addPose(out: Float32Array, clip: Clip, phase: number, weight: number, loop = true): void {
  if (weight === 0) return;
  const { frames, values } = clip;
  const at = loop ? (phase - Math.floor(phase)) * frames : Math.min(1, Math.max(0, phase)) * (frames - 1);
  const i0 = Math.min(frames - 1, Math.floor(at));
  const i1 = loop ? (i0 + 1) % frames : Math.min(frames - 1, i0 + 1);
  const w1 = (at - i0) * weight;
  const w0 = weight - w1;
  const n = out.length;
  const a = i0 * n;
  const b = i1 * n;
  for (let i = 0; i < n; i++) out[i] += values[a + i] * w0 + values[b + i] * w1;
}

/** A value that repeats with the clip, such as the body's speed through one stroke. */
export function sample(table: number[], phase: number): number {
  const at = (phase - Math.floor(phase)) * table.length;
  const i = Math.floor(at);
  return table[i] + (table[(i + 1) % table.length] - table[i]) * (at - i);
}

/** A mesh whose points are rewritten every frame. */
export class PoseMesh {
  readonly mesh: Mesh<MeshGeometry>;
  readonly positions: Float32Array;
  private readonly geometry: MeshGeometry;

  constructor(texture: Texture, uvs: ArrayLike<number>, triangles: ArrayLike<number>) {
    this.positions = new Float32Array(uvs.length);
    this.geometry = new MeshGeometry({
      positions: this.positions,
      uvs: Float32Array.from(uvs),
      indices: Uint32Array.from(triangles),
    });
    // Batched meshes are copied once and would miss the points moving.
    this.geometry.batchMode = 'no-batch';
    this.mesh = new Mesh({ geometry: this.geometry, texture });
  }

  /** The same moving outline as a flat shadow. */
  createShadow(color: number): Mesh<MeshGeometry> {
    const shadow = new Mesh({ geometry: this.geometry, texture: this.mesh.texture });
    shadow.tint = color;
    return shadow;
  }

  commit(): void {
    this.geometry.getBuffer('aPosition').update();
  }

  /** Call after the mesh (and any shadow of it) has been destroyed. */
  destroyGeometry(): void {
    this.geometry.destroy();
  }
}

let parts: Texture | null = null;

/** The turtles and frogs cut into movable parts. Without it they fall back to their still paintings. */
export async function loadParts(): Promise<void> {
  parts ??= await Assets.load<Texture>(partsUrl).catch(() => null);
}

export const getParts = (): Texture | null => parts;

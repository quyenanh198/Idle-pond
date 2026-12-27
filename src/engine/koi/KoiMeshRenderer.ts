import { Mesh, MeshGeometry } from 'pixi.js';
import type { KoiGenome } from '../types';
import {
  getOrCreateKoiBodyTexture,
  KOI_NUM_SEGMENTS,
  KOI_SNOUT_UV_PAD,
  KOI_WIDTH_UV_PAD,
  releaseKoiBodyTexture,
} from './koiTexture';

export interface SpinePointData {
  x: number;
  y: number;
}

export interface SpineNormalData {
  nx: number;
  ny: number;
  tx: number;
  ty: number;
}

/**
 * Deforming 14-segment PixiJS v8 Mesh ribbon renderer for a Koi's body.
 * Pre-allocates Float32Array positions/UVs and Uint32Array indices once and
 * updates vertex positions in-place along the swimming spine every frame.
 */
export class KoiMeshRenderer {
  readonly mesh: Mesh<MeshGeometry>;
  private readonly genome: KoiGenome;
  private readonly positions: Float32Array;
  private readonly geometry: MeshGeometry;

  constructor(genome: KoiGenome) {
    this.genome = genome;
    const texture = getOrCreateKoiBodyTexture(genome);

    const vertCount = KOI_NUM_SEGMENTS * 2;
    this.positions = new Float32Array(vertCount * 2);
    const uvs = new Float32Array(vertCount * 2);
    const indices = new Uint32Array((KOI_NUM_SEGMENTS - 1) * 6);

    for (let i = 0; i < KOI_NUM_SEGMENTS; i++) {
      // u = 0 is rounded snout tip (in front of spine[0]); u = 0.99 is tail base
      const u =
        i === 0
          ? 0
          : KOI_SNOUT_UV_PAD +
            (i / (KOI_NUM_SEGMENTS - 1)) * (0.99 - KOI_SNOUT_UV_PAD);
      uvs[i * 4 + 0] = u;
      uvs[i * 4 + 1] = 0;
      uvs[i * 4 + 2] = u;
      uvs[i * 4 + 3] = 1;

      if (i < KOI_NUM_SEGMENTS - 1) {
        const a = i * 2;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;
        const idx = i * 6;
        indices[idx + 0] = a;
        indices[idx + 1] = b;
        indices[idx + 2] = c;
        indices[idx + 3] = b;
        indices[idx + 4] = d;
        indices[idx + 5] = c;
      }
    }

    this.geometry = new MeshGeometry({
      positions: this.positions,
      uvs,
      indices,
    });

    // Batched meshes are copied once and would miss the points moving.
    this.geometry.batchMode = 'no-batch';

    this.mesh = new Mesh({
      geometry: this.geometry,
      texture,
    });
    this.mesh.label = 'koi-body-mesh';
  }

  /**
   * Updates the 28 ribbon vertices in-place from the shared spine simulation.
   */
  updateFromSpine(
    spine: SpinePointData[],
    normals: SpineNormalData[],
    maxHalfWidth: number,
    snoutExtend: number,
  ): void {
    const stripHW = maxHalfWidth * KOI_WIDTH_UV_PAD;

    for (let i = 0; i < KOI_NUM_SEGMENTS; i++) {
      const p = spine[i];
      const n = normals[i];
      const px = i === 0 ? p.x + n.tx * snoutExtend : p.x;
      const py = i === 0 ? p.y + n.ty * snoutExtend : p.y;

      const vi = i * 4;
      // Top edge (v = 0)
      this.positions[vi + 0] = px - n.nx * stripHW;
      this.positions[vi + 1] = py - n.ny * stripHW;
      // Bottom edge (v = 1)
      this.positions[vi + 2] = px + n.nx * stripHW;
      this.positions[vi + 3] = py + n.ny * stripHW;
    }

    this.geometry.getBuffer('aPosition').update();
  }

  /** The same moving outline as a flat shadow. */
  createShadow(color: number): Mesh<MeshGeometry> {
    const shadow = new Mesh({ geometry: this.geometry, texture: this.mesh.texture });
    shadow.tint = color;
    return shadow;
  }

  /** Call after the mesh and its shadow have been destroyed with their containers. */
  destroy(): void {
    this.geometry.destroy();
    releaseKoiBodyTexture(this.genome);
  }
}

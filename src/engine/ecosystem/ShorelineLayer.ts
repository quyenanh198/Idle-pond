import { Container, Graphics } from 'pixi.js';
import { createRng } from '../utils/random';

interface SwayItem {
  container: Container;
  nx: number;
  ny: number;
  baseRot: number;
  phase: number;
  swayAmp: number;
}

/**
 * Overhanging shoreline botanicals rendered above the pond surface:
 * - Draping Japanese Red Maple branches (lá phong đỏ) in the top-left corner
 * - Lush green ferns (dương xỉ) sprouting from mossy rocks around the rim
 */
export class ShorelineLayer {
  readonly container = new Container();
  private items: SwayItem[] = [];
  private width = 1280;
  private height = 720;
  private elapsed = 0;

  constructor(airborneLayer: Container) {
    this.container.label = 'shoreline-foliage';
    airborneLayer.addChild(this.container);
    this.buildFoliage();
  }

  private buildFoliage(): void {
    const rng = createRng(991144);

    // 1. Lush Green Fern Fronds sprouting around mossy rocky corners
    const fernSpecs: Array<{
      nx: number;
      ny: number;
      rot: number;
      len: number;
      shade: number;
    }> = [
      // Top-center rock ferns
      { nx: 0.4, ny: 0.0, rot: 1.9, len: 88, shade: 0 },
      { nx: 0.43, ny: 0.01, rot: 1.35, len: 102, shade: 1 },
      { nx: 0.45, ny: 0.0, rot: 0.9, len: 76, shade: 2 },
      // Left-upper fern near lotus
      { nx: 0.0, ny: 0.34, rot: 0.25, len: 86, shade: 1 },
      { nx: 0.01, ny: 0.38, rot: 0.65, len: 72, shade: 0 },
      // Bottom-left dramatic mossy ledge ferns
      { nx: 0.02, ny: 0.85, rot: -0.45, len: 112, shade: 1 },
      { nx: 0.05, ny: 0.9, rot: -0.82, len: 98, shade: 0 },
      { nx: 0.09, ny: 0.97, rot: -0.32, len: 86, shade: 2 },
      // Right edge ferns framing bottom-right lotus
      { nx: 1.0, ny: 0.68, rot: 2.8, len: 92, shade: 1 },
      { nx: 0.98, ny: 0.72, rot: 2.45, len: 80, shade: 0 },
      { nx: 0.99, ny: 0.94, rot: 3.6, len: 92, shade: 2 },
    ];

    for (let i = 0; i < fernSpecs.length; i++) {
      const f = fernSpecs[i];
      const holder = new Container();
      const gfx = new Graphics();
      this.drawFernFrond(gfx, f.len, f.shade);
      holder.addChild(gfx);
      holder.rotation = f.rot;
      this.container.addChild(holder);
      this.items.push({
        container: holder,
        nx: f.nx,
        ny: f.ny,
        baseRot: f.rot,
        phase: rng() * Math.PI * 2,
        swayAmp: 0.032 + rng() * 0.02,
      });
    }

    // 2. Draping Japanese Red Maple branches (lá phong đỏ) in top-left corner
    const mapleBranches: Array<{ nx: number; ny: number; rot: number; scale: number }> = [
      { nx: 0.03, ny: 0.0, rot: 0.15, scale: 1.05 },
      { nx: 0.15, ny: 0.0, rot: 0.45, scale: 0.96 },
      { nx: 0.27, ny: 0.0, rot: 0.62, scale: 0.9 },
      { nx: 0.0, ny: 0.1, rot: -0.1, scale: 0.92 },
    ];

    for (let i = 0; i < mapleBranches.length; i++) {
      const b = mapleBranches[i];
      const holder = new Container();
      const gfx = new Graphics();
      this.drawMapleCluster(gfx, b.scale, createRng(1200 + i * 73));
      holder.addChild(gfx);
      holder.rotation = b.rot;
      this.container.addChild(holder);
      this.items.push({
        container: holder,
        nx: b.nx,
        ny: b.ny,
        baseRot: b.rot,
        phase: rng() * Math.PI * 2,
        swayAmp: 0.028 + rng() * 0.015,
      });
    }
  }

  private drawFernFrond(g: Graphics, length: number, shade: number): void {
    const palettes = [
      { stem: 0x3b5c2d, leaf: 0x679443, hi: 0x98c263 },
      { stem: 0x456630, leaf: 0x7ba84e, hi: 0xb1d472 },
      { stem: 0x335228, leaf: 0x56823b, hi: 0x86b359 },
    ];
    const pal = palettes[shade % palettes.length];

    // Subtle soft stem shadow
    g.moveTo(0, 4).quadraticCurveTo(length * 0.5, 10, length, 5).stroke({
      color: 0x051a18,
      alpha: 0.28,
      width: 3,
      cap: 'round',
    });

    // Main curved rachis (stem)
    g.moveTo(0, 0).quadraticCurveTo(length * 0.5, 4, length, 0).stroke({
      color: pal.stem,
      alpha: 0.95,
      width: 2.2,
      cap: 'round',
    });

    // Pairs of feathery leaflets tapering toward tip
    const pairs = 13;
    for (let i = 1; i <= pairs; i++) {
      const t = i / (pairs + 0.5);
      const sx = length * t;
      const sy = Math.sin(t * Math.PI) * 2.5;
      const size = Math.sin(t * Math.PI) * (length * 0.22) + (1 - t) * 5;

      for (const side of [-1, 1]) {
        const ang = side * (1.02 + t * 0.28);
        const lx = sx + Math.cos(ang) * size;
        const ly = sy + Math.sin(ang) * size;
        const mx = (sx + lx) * 0.5;
        const my = (sy + ly) * 0.5;

        g.moveTo(sx, sy)
          .quadraticCurveTo(mx - side * 2, my + 2, lx, ly)
          .quadraticCurveTo(mx + side * 2, my - 2, sx, sy)
          .closePath()
          .fill({ color: i % 2 === 0 ? pal.leaf : pal.hi, alpha: 0.94 });
      }
    }
  }

  private drawMapleCluster(
    g: Graphics,
    scale: number,
    rng: () => number,
  ): void {
    // Dark twisting branch twig
    g.moveTo(0, -10)
      .quadraticCurveTo(18 * scale, 26 * scale, 52 * scale, 64 * scale)
      .stroke({ color: 0x3b2420, alpha: 0.95, width: 3.4 * scale, cap: 'round' });

    const reds = [0x9e231c, 0xc73626, 0xdd4b2e, 0xe86238, 0xb42a22];
    const leafCount = 9;
    for (let i = 0; i < leafCount; i++) {
      const lx = (rng() * 88 - 22) * scale;
      const ly = (rng() * 86 - 6) * scale;
      const size = (20 + rng() * 16) * scale;
      const rot = rng() * Math.PI * 2;
      const color = reds[Math.floor(rng() * reds.length)];
      this.drawSingleMapleLeaf(g, lx, ly, size, rot, color);
    }
  }

  private drawSingleMapleLeaf(
    g: Graphics,
    cx: number,
    cy: number,
    size: number,
    rot: number,
    color: number,
  ): void {
    const lobes = [
      { a: -Math.PI * 0.5, len: 1.16 },
      { a: -Math.PI * 0.22, len: 0.98 },
      { a: Math.PI * 0.06, len: 0.78 },
      { a: Math.PI * 0.34, len: 0.44 },
      { a: Math.PI * 0.66, len: 0.44 },
      { a: Math.PI * 0.94, len: 0.78 },
      { a: -Math.PI * 0.78, len: 0.98 },
    ];

    const cosR = Math.cos(rot);
    const sinR = Math.sin(rot);
    const rotPt = (lx: number, ly: number) => ({
      x: cx + lx * cosR - ly * sinR,
      y: cy + lx * sinR + ly * cosR,
    });

    // Leaf shadow
    g.beginPath();
    lobes.forEach((l, i) => {
      const tip = rotPt(Math.cos(l.a) * size * l.len, Math.sin(l.a) * size * l.len);
      const next = lobes[(i + 1) % lobes.length];
      let midA = (l.a + next.a) * 0.5;
      if (i === lobes.length - 1) midA += Math.PI;
      const valley = rotPt(Math.cos(midA) * size * 0.26, Math.sin(midA) * size * 0.26);
      if (i === 0) g.moveTo(tip.x + 4, tip.y + 6);
      else g.lineTo(tip.x + 4, tip.y + 6);
      g.lineTo(valley.x + 4, valley.y + 6);
    });
    g.closePath();
    g.fill({ color: 0x0b1a18, alpha: 0.25 });

    // Rich crimson maple leaf
    g.beginPath();
    lobes.forEach((l, i) => {
      const tip = rotPt(Math.cos(l.a) * size * l.len, Math.sin(l.a) * size * l.len);
      const next = lobes[(i + 1) % lobes.length];
      let midA = (l.a + next.a) * 0.5;
      if (i === lobes.length - 1) midA += Math.PI;
      const valley = rotPt(Math.cos(midA) * size * 0.26, Math.sin(midA) * size * 0.26);
      if (i === 0) g.moveTo(tip.x, tip.y);
      else g.lineTo(tip.x, tip.y);
      g.lineTo(valley.x, valley.y);
    });
    g.closePath();
    g.fill({ color, alpha: 0.96 });
    g.stroke({ color: 0xffb388, alpha: 0.24, width: 0.75 });

    // Delicate veins
    for (let i = 0; i < 5; i++) {
      const l = lobes[i === 3 ? 6 : i === 4 ? 5 : i];
      const tip = rotPt(
        Math.cos(l.a) * size * l.len * 0.72,
        Math.sin(l.a) * size * l.len * 0.72,
      );
      g.moveTo(cx, cy).lineTo(tip.x, tip.y).stroke({
        color: 0xffcca8,
        alpha: 0.22,
        width: 0.65,
      });
    }
  }

  resize(width: number, height: number): void {
    this.width = Math.max(320, width);
    this.height = Math.max(240, height);
    const scale = Math.min(1.18, Math.max(0.7, Math.min(this.width, this.height) / 720));

    for (const item of this.items) {
      item.container.position.set(item.nx * this.width, item.ny * this.height);
      item.container.scale.set(scale);
    }
  }

  update(dt: number): void {
    this.elapsed += dt;
    for (const item of this.items) {
      item.container.rotation =
        item.baseRot + Math.sin(this.elapsed * 0.95 + item.phase) * item.swayAmp;
    }
  }

  destroy(): void {
    this.container.destroy({ children: true });
  }
}

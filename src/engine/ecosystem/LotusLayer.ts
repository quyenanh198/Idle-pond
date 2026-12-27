import { Container, Graphics } from 'pixi.js';
import { createRng, lerp } from '../utils/random';

export interface LotusPadAnchor {
  id: number;
  x: number;
  y: number;
  radius: number;
  hasFlower: boolean;
}

interface LotusPadItem {
  id: number;
  normX: number; // normalized cluster anchor (0..1)
  normY: number;
  baseX: number;
  baseY: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  rotation: number;
  notchAngle: number;
  swayPhase: number;
  swaySpeed: number;
  tintVariant: number;
  hasFlower: boolean;
  flowerType: 'pink' | 'white' | 'blush' | 'bud';
  flowerAngle: number;
  flowerScale: number;
  shadow: Graphics;
  container: Graphics;
  flowerGfx: Graphics | null;
}

// Curated scenic corner & rim spots so the center stays open for viewing koi
const CLUSTER_SPOTS: Array<{ nx: number; ny: number; r: number; flower?: LotusPadItem['flowerType'] }> = [
  { nx: 0.11, ny: 0.18, r: 44, flower: 'pink' },
  { nx: 0.17, ny: 0.25, r: 34 },
  { nx: 0.08, ny: 0.29, r: 30, flower: 'bud' },
  { nx: 0.88, ny: 0.21, r: 46, flower: 'white' },
  { nx: 0.82, ny: 0.14, r: 33 },
  { nx: 0.91, ny: 0.31, r: 28 },
  { nx: 0.14, ny: 0.81, r: 42, flower: 'blush' },
  { nx: 0.21, ny: 0.86, r: 31 },
  { nx: 0.07, ny: 0.72, r: 35 },
  { nx: 0.86, ny: 0.79, r: 48, flower: 'pink' },
  { nx: 0.79, ny: 0.86, r: 35, flower: 'bud' },
  { nx: 0.92, ny: 0.69, r: 29 },
  // Extra purchasable lotus spots
  { nx: 0.26, ny: 0.13, r: 36, flower: 'white' },
  { nx: 0.73, ny: 0.12, r: 38, flower: 'pink' },
  { nx: 0.29, ny: 0.88, r: 34, flower: 'blush' },
  { nx: 0.71, ny: 0.89, r: 37, flower: 'white' },
  { nx: 0.07, ny: 0.50, r: 36, flower: 'pink' },
  { nx: 0.93, ny: 0.49, r: 34, flower: 'blush' },
  { nx: 0.35, ny: 0.19, r: 28 },
  { nx: 0.65, ny: 0.81, r: 30 },
];

/**
 * Layer 5 (flora) — Swaying lily pads with water droplets, veins, shadows,
 * and layered lotus blooms/buds that react to passing water ripples.
 */
export class LotusLayer {
  private shadowLayer: Container;
  private floatingLayer: Container;
  private pads: LotusPadItem[] = [];
  private targetCount = 12;
  private width = 1280;
  private height = 720;
  private elapsed = 0;

  constructor(shadowLayer: Container, floatingLayer: Container) {
    this.shadowLayer = shadowLayer;
    this.floatingLayer = floatingLayer;
    this.setCount(this.targetCount);
  }

  resize(width: number, height: number): void {
    this.width = Math.max(320, width);
    this.height = Math.max(240, height);
    for (const pad of this.pads) {
      pad.baseX = pad.normX * this.width;
      pad.baseY = pad.normY * this.height;
      if (pad.x === 0 && pad.y === 0) {
        pad.x = pad.baseX;
        pad.y = pad.baseY;
      }
    }
  }

  setCount(count: number): void {
    this.targetCount = Math.max(4, Math.min(CLUSTER_SPOTS.length, count));

    // Remove extras
    while (this.pads.length > this.targetCount) {
      const removed = this.pads.pop()!;
      this.shadowLayer.removeChild(removed.shadow);
      this.floatingLayer.removeChild(removed.container);
      if (removed.flowerGfx) this.floatingLayer.removeChild(removed.flowerGfx);
      removed.shadow.destroy();
      removed.container.destroy();
      removed.flowerGfx?.destroy();
    }

    // Add missing pads
    while (this.pads.length < this.targetCount) {
      const idx = this.pads.length;
      const spot = CLUSTER_SPOTS[idx];
      const rng = createRng(5500 + idx * 137);
      const scaleFactor = Math.min(1.12, Math.max(0.76, Math.min(this.width, this.height) / 760));
      const radius = spot.r * (0.94 + rng() * 0.16) * scaleFactor;
      const notchAngle = rng() * Math.PI * 2;
      const hasFlower = Boolean(spot.flower);
      const flowerType = spot.flower ?? 'pink';

      const shadow = new Graphics();
      const padGfx = new Graphics();
      this.drawPadShadow(shadow, radius, notchAngle);
      this.drawLilyPad(padGfx, radius, notchAngle, rng, idx % 3);

      let flowerGfx: Graphics | null = null;
      if (hasFlower) {
        flowerGfx = new Graphics();
        this.drawLotusFlower(flowerGfx, radius * 0.62, flowerType, rng);
      }

      const bx = spot.nx * this.width;
      const by = spot.ny * this.height;
      shadow.position.set(bx + 10, by + 13);
      padGfx.position.set(bx, by);
      flowerGfx?.position.set(bx + (rng() - 0.5) * radius * 0.28, by + (rng() - 0.5) * radius * 0.28);

      this.shadowLayer.addChild(shadow);
      this.floatingLayer.addChild(padGfx);
      if (flowerGfx) this.floatingLayer.addChild(flowerGfx);

      this.pads.push({
        id: idx,
        normX: spot.nx,
        normY: spot.ny,
        baseX: bx,
        baseY: by,
        x: bx,
        y: by,
        vx: 0,
        vy: 0,
        radius,
        rotation: 0,
        notchAngle,
        swayPhase: rng() * Math.PI * 2,
        swaySpeed: 0.45 + rng() * 0.35,
        tintVariant: idx % 3,
        hasFlower,
        flowerType,
        flowerAngle: rng() * Math.PI * 2,
        flowerScale: 0.9 + rng() * 0.22,
        shadow,
        container: padGfx,
        flowerGfx,
      });
    }
  }

  getPadAnchors(): LotusPadAnchor[] {
    return this.pads.map((p) => ({
      id: p.id,
      x: p.x,
      y: p.y,
      radius: p.radius,
      hasFlower: p.hasFlower,
    }));
  }

  getFlowerAnchors(): Array<{ x: number; y: number }> {
    return this.pads
      .filter((p) => p.flowerGfx)
      .map((p) => ({
        x: p.flowerGfx!.x,
        y: p.flowerGfx!.y,
      }));
  }

  private drawPadShadow(g: Graphics, r: number, notchAngle: number): void {
    const gap = 0.22;
    g.moveTo(0, 0);
    g.arc(0, 0, r * 1.03, notchAngle + gap, notchAngle + Math.PI * 2 - gap);
    g.closePath();
    g.fill({ color: 0x031418, alpha: 0.28 });
  }

  private drawLilyPad(
    g: Graphics,
    r: number,
    notchAngle: number,
    rng: () => number,
    variant: number,
  ): void {
    const palettes = [
      { outer: 0x2c6642, inner: 0x4b9459, rim: 0x6fb36f },
      { outer: 0x275d45, inner: 0x43885c, rim: 0x69ab75 },
      { outer: 0x35693d, inner: 0x569650, rim: 0x7cb56b },
    ];
    const pal = palettes[variant];
    const gap = 0.22;

    // Slight organic wavy pad contour
    const steps = 36;
    const startA = notchAngle + gap;
    const endA = notchAngle + Math.PI * 2 - gap;
    g.moveTo(0, 0);
    for (let i = 0; i <= steps; i++) {
      const a = lerp(startA, endA, i / steps);
      const wave = 1 + Math.sin(a * 5 + variant * 1.8) * 0.035;
      g.lineTo(Math.cos(a) * r * wave, Math.sin(a) * r * wave);
    }
    g.closePath();
    g.fill({ color: pal.outer, alpha: 0.96 });
    g.stroke({ color: pal.rim, alpha: 0.35, width: 1.5 });

    // Brighter sunlit inner disc
    g.moveTo(0, 0);
    g.arc(0, 0, r * 0.82, startA + 0.03, endA - 0.03);
    g.closePath();
    g.fill({ color: pal.inner, alpha: 0.6 });

    // Subtle radial veins
    const veinCount = 13;
    for (let i = 1; i < veinCount; i++) {
      const a = lerp(startA, endA, i / veinCount);
      g.moveTo(0, 0)
        .lineTo(Math.cos(a) * r * 0.88, Math.sin(a) * r * 0.88)
        .stroke({ color: pal.rim, alpha: 0.24, width: 1.05 });
    }

    // Center stem dimple
    g.circle(0, 0, r * 0.09).fill({ color: pal.rim, alpha: 0.48 });

    // Glistening water droplets resting on the hydrophobic pad
    const dropCount = 1 + Math.floor(rng() * 3);
    for (let d = 0; d < dropCount; d++) {
      const da = lerp(startA + 0.35, endA - 0.35, rng());
      const dd = r * (0.28 + rng() * 0.46);
      const dr = 1.8 + rng() * 2.4;
      const dx = Math.cos(da) * dd;
      const dy = Math.sin(da) * dd;
      g.circle(dx + 0.8, dy + 1, dr).fill({ color: 0x0f2d1e, alpha: 0.28 });
      g.circle(dx, dy, dr).fill({ color: 0xd8f5f0, alpha: 0.62 });
      g.circle(dx - dr * 0.3, dy - dr * 0.3, dr * 0.38).fill({ color: 0xffffff, alpha: 0.9 });
    }
  }

  private drawLotusFlower(
    g: Graphics,
    r: number,
    type: LotusPadItem['flowerType'],
    rng: () => number,
  ): void {
    const palettes = {
      pink: { outer: 0xd96b8d, mid: 0xef9ab5, inner: 0xfbd3e0 },
      blush: { outer: 0xe695a8, mid: 0xf7c3cf, inner: 0xfff0f4 },
      white: { outer: 0xdce6df, mid: 0xf0f4f1, inner: 0xffffff },
      bud: { outer: 0xd15e83, mid: 0xe88ca9, inner: 0xf8cbd8 },
    };
    const pal = palettes[type];

    // Subtle soft bloom shadow
    g.circle(3, 4, type === 'bud' ? r * 0.56 : r * 0.95).fill({
      color: 0x0a251c,
      alpha: 0.24,
    });

    if (type === 'bud') {
      // Closed elegant lotus bud
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        this.drawPetal(g, a, r * 0.56, r * 0.28, i % 2 === 0 ? pal.outer : pal.mid, 0.95);
      }
      g.circle(0, 0, r * 0.2).fill({ color: pal.inner, alpha: 0.9 });
      return;
    }

    // Outer petal whorl (8 petals)
    const rotOffset = rng() * Math.PI;
    for (let i = 0; i < 8; i++) {
      const a = rotOffset + (i / 8) * Math.PI * 2;
      this.drawPetal(g, a, r * 1.05, r * 0.34, pal.outer, 0.95);
    }

    // Middle petal whorl (8 petals, rotated)
    for (let i = 0; i < 8; i++) {
      const a = rotOffset + Math.PI / 8 + (i / 8) * Math.PI * 2;
      this.drawPetal(g, a, r * 0.8, r * 0.28, pal.mid, 0.96);
    }

    // Inner bright petal whorl (6 petals)
    for (let i = 0; i < 6; i++) {
      const a = rotOffset + 0.2 + (i / 6) * Math.PI * 2;
      this.drawPetal(g, a, r * 0.52, r * 0.2, pal.inner, 0.98);
    }

    // Golden stamen core
    g.circle(0, 0, r * 0.22).fill({ color: 0xf4c44e, alpha: 0.95 });
    for (let s = 0; s < 10; s++) {
      const a = (s / 10) * Math.PI * 2;
      g.circle(Math.cos(a) * r * 0.24, Math.sin(a) * r * 0.24, r * 0.045).fill({
        color: 0xffe484,
        alpha: 0.9,
      });
    }
    g.circle(0, 0, r * 0.1).fill({ color: 0xd99b26, alpha: 0.85 });
  }

  private drawPetal(
    g: Graphics,
    angle: number,
    length: number,
    width: number,
    color: number,
    alpha: number,
  ): void {
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const nx = -sin;
    const ny = cos;

    const tipX = cos * length;
    const tipY = sin * length;
    const c1x = cos * length * 0.45 + nx * width;
    const c1y = sin * length * 0.45 + ny * width;
    const c2x = cos * length * 0.45 - nx * width;
    const c2y = sin * length * 0.45 - ny * width;

    g.moveTo(0, 0)
      .quadraticCurveTo(c1x, c1y, tipX, tipY)
      .quadraticCurveTo(c2x, c2y, 0, 0)
      .closePath()
      .fill({ color, alpha });
    g.stroke({ color: 0xffffff, alpha: 0.22, width: 0.8 });
  }

  update(
    dt: number,
    getRippleForce: (x: number, y: number) => { dx: number; dy: number },
  ): void {
    this.elapsed += dt;

    for (const pad of this.pads) {
      const rf = getRippleForce(pad.x, pad.y);
      // Gentle spring back to natural cluster position
      pad.vx += (pad.baseX - pad.x) * 3.2 * dt + rf.dx * 18 * dt;
      pad.vy += (pad.baseY - pad.y) * 3.2 * dt + rf.dy * 18 * dt;
      pad.vx *= Math.pow(0.18, dt);
      pad.vy *= Math.pow(0.18, dt);

      pad.x += pad.vx * dt;
      pad.y += pad.vy * dt;

      const swayX = Math.sin(this.elapsed * pad.swaySpeed + pad.swayPhase) * 2.6;
      const swayY = Math.cos(this.elapsed * pad.swaySpeed * 0.8 + pad.swayPhase) * 2.2;
      const rot = Math.sin(this.elapsed * 0.25 + pad.swayPhase) * 0.045;

      const drawX = pad.x + swayX;
      const drawY = pad.y + swayY;

      pad.container.position.set(drawX, drawY);
      pad.container.rotation = rot;
      pad.shadow.position.set(drawX + 10, drawY + 13);
      pad.shadow.rotation = rot;

      if (pad.flowerGfx) {
        pad.flowerGfx.position.set(
          drawX + Math.cos(pad.flowerAngle) * pad.radius * 0.12,
          drawY + Math.sin(pad.flowerAngle) * pad.radius * 0.12,
        );
        pad.flowerGfx.rotation = rot * 1.2 + pad.flowerAngle * 0.1;
        const breathe = 1 + Math.sin(this.elapsed * 0.7 + pad.swayPhase) * 0.025;
        pad.flowerGfx.scale.set(pad.flowerScale * breathe);
      }
    }
  }

  destroy(): void {
    for (const p of this.pads) {
      p.shadow.destroy();
      p.container.destroy();
      p.flowerGfx?.destroy();
    }
    this.pads = [];
  }
}

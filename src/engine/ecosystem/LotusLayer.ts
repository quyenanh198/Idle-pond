import { Container, Graphics } from 'pixi.js';
import { createRng, lerp } from '../utils/random';
import { LOTUS_CLUSTERS } from '../layout/pondLayout';

export interface LotusPadAnchor {
  id: number;
  x: number;
  y: number;
  radius: number;
  hasFlower: boolean;
}

interface LotusPadItem {
  id: number;
  normX: number;
  normY: number;
  baseX: number;
  baseY: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  baseRadius: number;
  radius: number;
  responsiveScale: number;
  notchAngle: number;
  swayPhase: number;
  swaySpeed: number;
  hasFlower: boolean;
  flowerAngle: number;
  flowerScale: number;
  shadow: Graphics;
  container: Graphics;
  flowerGfx: Graphics | null;
}

/**
 * Layer 5 (flora) — Upgraded reference-matched lotus clusters with
 * richly veined olive-emerald lily pads, glistening 3D water droplets,
 * and layered pointed pink lotus blooms.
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

  private computeResponsiveScale(w: number, h: number): number {
    const shortSide = Math.min(w, h);
    const isPortrait = w < h;
    // Shrink clusters slightly on narrow portrait screens so center stays 70–80% open
    const base = isPortrait ? shortSide / 580 : shortSide / 720;
    return Math.min(1.18, Math.max(0.62, base));
  }

  resize(width: number, height: number): void {
    this.width = Math.max(320, width);
    this.height = Math.max(240, height);
    const isPortrait = this.width < this.height;
    const scaleFactor = this.computeResponsiveScale(this.width, this.height);

    for (const pad of this.pads) {
      // Keep top-left / bottom-right clusters clear of TopBar & BottomDock on narrow portrait screens
      const targetNY = isPortrait
        ? pad.normY < 0.5
          ? Math.max(0.14, pad.normY)
          : Math.min(0.84, pad.normY)
        : pad.normY;
      pad.baseX = pad.normX * this.width;
      pad.baseY = targetNY * this.height;
      pad.x = pad.baseX;
      pad.y = pad.baseY;
      pad.vx = 0;
      pad.vy = 0;
      pad.responsiveScale = scaleFactor;
      pad.radius = pad.baseRadius * scaleFactor;
      pad.container.scale.set(scaleFactor);
      pad.shadow.scale.set(scaleFactor);
      pad.flowerGfx?.scale.set(pad.flowerScale * scaleFactor);
    }
  }

  setCount(count: number): void {
    this.targetCount = Math.max(4, Math.min(LOTUS_CLUSTERS.length, count));

    while (this.pads.length > this.targetCount) {
      const removed = this.pads.pop()!;
      this.shadowLayer.removeChild(removed.shadow);
      this.floatingLayer.removeChild(removed.container);
      if (removed.flowerGfx) this.floatingLayer.removeChild(removed.flowerGfx);
      removed.shadow.destroy();
      removed.container.destroy();
      removed.flowerGfx?.destroy();
    }

    const scaleFactor = this.computeResponsiveScale(this.width, this.height);
    const isPortrait = this.width < this.height;

    while (this.pads.length < this.targetCount) {
      const idx = this.pads.length;
      const spot = LOTUS_CLUSTERS[idx];
      const rng = createRng(8820 + idx * 149);
      const baseRadius = spot.r * (0.94 + rng() * 0.14);
      const radius = baseRadius * scaleFactor;
      const notchAngle = rng() * Math.PI * 2;
      const hasFlower = Boolean(spot.flower);
      const flowerType = spot.flower ?? 'pink';

      const shadow = new Graphics();
      const padGfx = new Graphics();
      this.drawPadShadow(shadow, baseRadius, notchAngle);
      this.drawLilyPad(padGfx, baseRadius, notchAngle, rng, idx % 3);

      let flowerGfx: Graphics | null = null;
      if (hasFlower) {
        flowerGfx = new Graphics();
        this.drawLotusFlower(flowerGfx, baseRadius * 0.72, flowerType, rng);
      }

      const targetNY = isPortrait
        ? spot.ny < 0.5
          ? Math.max(0.14, spot.ny)
          : Math.min(0.84, spot.ny)
        : spot.ny;
      const bx = spot.nx * this.width;
      const by = targetNY * this.height;
      shadow.position.set(bx + 10, by + 13);
      padGfx.position.set(bx, by);
      padGfx.scale.set(scaleFactor);
      shadow.scale.set(scaleFactor);
      flowerGfx?.position.set(bx, by);
      flowerGfx?.scale.set(scaleFactor);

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
        baseRadius,
        radius,
        responsiveScale: scaleFactor,
        notchAngle,
        swayPhase: rng() * Math.PI * 2,
        swaySpeed: 0.42 + rng() * 0.3,
        hasFlower,
        flowerAngle: rng() * Math.PI * 2,
        flowerScale: 0.96 + rng() * 0.16,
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
    const gap = 0.2;
    g.moveTo(0, 0);
    g.arc(0, 0, r * 1.05, notchAngle + gap, notchAngle + Math.PI * 2 - gap);
    g.closePath();
    g.fill({ color: 0x02141a, alpha: 0.36 });
  }

  private drawLilyPad(
    g: Graphics,
    r: number,
    notchAngle: number,
    rng: () => number,
    variant: number,
  ): void {
    const palettes = [
      { outer: 0x385e33, mid: 0x558344, inner: 0x749f55, rim: 0x9ac06c },
      { outer: 0x2e5938, mid: 0x487c4a, inner: 0x679c5b, rim: 0x8db86c },
      { outer: 0x406435, mid: 0x5e8944, inner: 0x7ea556, rim: 0xa4c472 },
    ];
    const pal = palettes[variant];
    const gap = 0.2;
    const steps = 40;
    const startA = notchAngle + gap;
    const endA = notchAngle + Math.PI * 2 - gap;

    g.moveTo(0, 0);
    for (let i = 0; i <= steps; i++) {
      const a = lerp(startA, endA, i / steps);
      const wave = 1 + Math.sin(a * 6 + variant * 1.9) * 0.032;
      g.lineTo(Math.cos(a) * r * wave, Math.sin(a) * r * wave);
    }
    g.closePath();
    g.fill({ color: pal.outer, alpha: 0.98 });
    g.stroke({ color: pal.rim, alpha: 0.45, width: 1.6 });

    g.moveTo(0, 0);
    g.arc(0, 0, r * 0.88, startA + 0.02, endA - 0.02);
    g.closePath();
    g.fill({ color: pal.mid, alpha: 0.85 });

    g.moveTo(0, 0);
    g.arc(0, 0, r * 0.56, startA + 0.04, endA - 0.04);
    g.closePath();
    g.fill({ color: pal.inner, alpha: 0.52 });

    // Crisp forked radial leaf veins
    const veinCount = 15;
    for (let i = 1; i < veinCount; i++) {
      const a = lerp(startA, endA, i / veinCount);
      const midR = r * 0.56;
      const mx = Math.cos(a) * midR;
      const my = Math.sin(a) * midR;
      g.moveTo(0, 0)
        .lineTo(Math.cos(a) * r * 0.92, Math.sin(a) * r * 0.92)
        .stroke({ color: pal.rim, alpha: 0.34, width: 1.05 });
      g.moveTo(mx, my)
        .lineTo(Math.cos(a + 0.14) * r * 0.88, Math.sin(a + 0.14) * r * 0.88)
        .stroke({ color: pal.rim, alpha: 0.2, width: 0.7 });
      g.moveTo(mx, my)
        .lineTo(Math.cos(a - 0.14) * r * 0.88, Math.sin(a - 0.14) * r * 0.88)
        .stroke({ color: pal.rim, alpha: 0.2, width: 0.7 });
    }

    // Stem dimple
    g.circle(0, 0, r * 0.09).fill({ color: pal.rim, alpha: 0.58 });

    // Realistic 3D glistening water droplets on hydrophobic pad
    const dropCount = 2 + Math.floor(rng() * 3);
    for (let d = 0; d < dropCount; d++) {
      const da = lerp(startA + 0.32, endA - 0.32, rng());
      const dd = r * (0.28 + rng() * 0.48);
      const dr = 2.0 + rng() * 3.0;
      const dx = Math.cos(da) * dd;
      const dy = Math.sin(da) * dd;
      g.ellipse(dx + 1.0, dy + 1.4, dr * 1.12, dr * 0.95).fill({
        color: 0x0b2416,
        alpha: 0.42,
      });
      g.circle(dx, dy, dr).fill({ color: 0xc2ece4, alpha: 0.58 });
      g.circle(dx + dr * 0.18, dy + dr * 0.22, dr * 0.58).fill({
        color: 0xe6faf5,
        alpha: 0.52,
      });
      g.circle(dx - dr * 0.32, dy - dr * 0.34, dr * 0.34).fill({
        color: 0xffffff,
        alpha: 0.96,
      });
    }
  }

  private drawLotusFlower(
    g: Graphics,
    r: number,
    type: 'pink' | 'white' | 'blush' | 'bud',
    rng: () => number,
  ): void {
    const palettes = {
      pink: { outer: 0xc8557c, mid: 0xe886a5, inner: 0xfac8d8 },
      blush: { outer: 0xd97d96, mid: 0xf4b2c4, inner: 0xffeef3 },
      white: { outer: 0xd4e2db, mid: 0xedf4f0, inner: 0xffffff },
      bud: { outer: 0xc44f76, mid: 0xe47fa0, inner: 0xf8c3d4 },
    };
    const pal = palettes[type];

    // Contact shadow beneath flower
    g.circle(3.5, 5, type === 'bud' ? r * 0.52 : r * 0.92).fill({
      color: 0x082018,
      alpha: 0.32,
    });

    if (type === 'bud') {
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        this.drawPointedPetal(g, a, r * 0.62, r * 0.26, i % 2 === 0 ? pal.outer : pal.mid, 0.96);
      }
      for (let i = 0; i < 4; i++) {
        const a = 0.4 + (i / 4) * Math.PI * 2;
        this.drawPointedPetal(g, a, r * 0.44, r * 0.18, pal.inner, 0.98);
      }
      return;
    }

    const rot = rng() * Math.PI;
    // Outer whorl (10 pointed lotus petals)
    for (let i = 0; i < 10; i++) {
      const a = rot + (i / 10) * Math.PI * 2;
      this.drawPointedPetal(g, a, r * 1.12, r * 0.29, pal.outer, 0.96);
    }
    // Mid whorl (10 petals staggered)
    for (let i = 0; i < 10; i++) {
      const a = rot + Math.PI / 10 + (i / 10) * Math.PI * 2;
      this.drawPointedPetal(g, a, r * 0.86, r * 0.25, pal.mid, 0.97);
    }
    // Inner whorl (8 bright petals)
    for (let i = 0; i < 8; i++) {
      const a = rot + 0.18 + (i / 8) * Math.PI * 2;
      this.drawPointedPetal(g, a, r * 0.56, r * 0.18, pal.inner, 0.99);
    }

    // Glowing golden stamen crown
    g.circle(0, 0, r * 0.24).fill({ color: 0xf4c445, alpha: 0.96 });
    for (let s = 0; s < 14; s++) {
      const a = (s / 14) * Math.PI * 2;
      g.circle(Math.cos(a) * r * 0.26, Math.sin(a) * r * 0.26, r * 0.048).fill({
        color: 0xffe885,
        alpha: 0.96,
      });
    }
    g.circle(0, 0, r * 0.12).fill({ color: 0xd18f1b, alpha: 0.9 });
  }

  private drawPointedPetal(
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
    const c1x = cos * length * 0.42 + nx * width;
    const c1y = sin * length * 0.42 + ny * width;
    const c2x = cos * length * 0.42 - nx * width;
    const c2y = sin * length * 0.42 - ny * width;

    g.moveTo(0, 0)
      .quadraticCurveTo(c1x, c1y, tipX, tipY)
      .quadraticCurveTo(c2x, c2y, 0, 0)
      .closePath()
      .fill({ color, alpha });
    g.stroke({ color: 0xffffff, alpha: 0.26, width: 0.75 });
  }

  update(
    dt: number,
    getRippleForce: (x: number, y: number) => { dx: number; dy: number },
  ): void {
    this.elapsed += dt;

    for (const pad of this.pads) {
      const rf = getRippleForce(pad.x, pad.y);
      pad.vx += (pad.baseX - pad.x) * 3.2 * dt + rf.dx * 18 * dt;
      pad.vy += (pad.baseY - pad.y) * 3.2 * dt + rf.dy * 18 * dt;
      pad.vx *= Math.pow(0.18, dt);
      pad.vy *= Math.pow(0.18, dt);

      pad.x += pad.vx * dt;
      pad.y += pad.vy * dt;

      const swayX = Math.sin(this.elapsed * pad.swaySpeed + pad.swayPhase) * 2.4;
      const swayY = Math.cos(this.elapsed * pad.swaySpeed * 0.8 + pad.swayPhase) * 2.0;
      const rot = Math.sin(this.elapsed * 0.24 + pad.swayPhase) * 0.04;

      const drawX = pad.x + swayX;
      const drawY = pad.y + swayY;

      pad.container.position.set(drawX, drawY);
      pad.container.rotation = rot;
      pad.shadow.position.set(drawX + 10, drawY + 13);
      pad.shadow.rotation = rot;

      if (pad.flowerGfx) {
        pad.flowerGfx.position.set(drawX, drawY);
        pad.flowerGfx.rotation = rot * 1.15;
        const breathe = 1 + Math.sin(this.elapsed * 0.65 + pad.swayPhase) * 0.025;
        pad.flowerGfx.scale.set(pad.flowerScale * pad.responsiveScale * breathe);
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

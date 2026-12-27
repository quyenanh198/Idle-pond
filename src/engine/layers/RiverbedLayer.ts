import { Container, Sprite, Texture } from 'pixi.js';
import { createRng } from '../utils/random';

/**
 * Layer 0 — Stylized Semi-Realistic Riverbed.
 * Generates an offscreen procedural texture with deep emerald-teal center,
 * sandy shallows, mossy underwater patches, layered smooth pebbles, and
 * subtle shoreline stones framing the pond.
 */
export class RiverbedLayer {
  readonly container = new Container();
  private sprite: Sprite | null = null;
  private texture: Texture | null = null;

  constructor() {
    this.container.label = 'riverbed-layer';
  }

  resize(width: number, height: number): void {
    const safeW = Math.max(320, Math.round(width));
    const safeH = Math.max(240, Math.round(height));

    // Render riverbed at up to 1x logical pixels (capped for fast resize on 4K)
    const scale = Math.min(1, 1440 / Math.max(safeW, safeH));
    const texW = Math.max(320, Math.round(safeW * scale));
    const texH = Math.max(240, Math.round(safeH * scale));

    const canvas = document.createElement('canvas');
    canvas.width = texW;
    canvas.height = texH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    this.paintRiverbed(ctx, texW, texH);

    const newTexture = Texture.from(canvas);
    if (!this.sprite) {
      this.sprite = new Sprite(newTexture);
      this.container.addChild(this.sprite);
    } else {
      this.sprite.texture = newTexture;
    }

    if (this.texture) {
      this.texture.destroy(true);
    }
    this.texture = newTexture;
    this.sprite.width = safeW;
    this.sprite.height = safeH;
  }

  private paintRiverbed(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
  ): void {
    const rng = createRng(19840715);
    const cx = w * 0.5;
    const cy = h * 0.5;
    const maxR = Math.hypot(cx, cy);

    // 1. Base water-depth gradient (deep jade center -> lighter sunlit shallows)
    const baseGrad = ctx.createRadialGradient(
      cx * 0.96,
      cy * 0.94,
      maxR * 0.08,
      cx,
      cy,
      maxR * 0.96,
    );
    baseGrad.addColorStop(0, '#0d3f47');
    baseGrad.addColorStop(0.32, '#135157');
    baseGrad.addColorStop(0.62, '#1e6664');
    baseGrad.addColorStop(0.84, '#347468');
    baseGrad.addColorStop(1, '#4b7360');
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, w, h);

    // 2. Subtle sandy shoals & mineral sediment pools
    const sedimentColors = [
      'rgba(104, 140, 118, 0.14)',
      'rgba(164, 152, 116, 0.11)',
      'rgba(18, 62, 68, 0.22)',
      'rgba(62, 108, 92, 0.15)',
    ];
    for (let i = 0; i < 42; i++) {
      const px = rng() * w;
      const py = rng() * h;
      const rx = (0.06 + rng() * 0.16) * w;
      const ry = (0.06 + rng() * 0.16) * h;
      const rot = rng() * Math.PI;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(rot);
      const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
      grad.addColorStop(0, sedimentColors[i % sedimentColors.length]);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.scale(1, ry / rx);
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 3. Soft submerged moss patches
    for (let i = 0; i < 28; i++) {
      const angle = rng() * Math.PI * 2;
      const dist = 0.22 + rng() * 0.34;
      const mx = cx + Math.cos(angle) * w * dist;
      const my = cy + Math.sin(angle) * h * dist;
      const mr = 18 + rng() * 58;
      const moss = ctx.createRadialGradient(mx, my, 2, mx, my, mr);
      moss.addColorStop(0, `rgba(48, 96, 62, ${0.14 + rng() * 0.12})`);
      moss.addColorStop(0.65, `rgba(38, 78, 56, ${0.07 + rng() * 0.06})`);
      moss.addColorStop(1, 'rgba(38, 78, 56, 0)');
      ctx.fillStyle = moss;
      ctx.beginPath();
      ctx.arc(mx, my, mr, 0, Math.PI * 2);
      ctx.fill();
    }

    // 4. Layered smooth river pebbles
    const pebblePalettes: Array<[string, string, string]> = [
      // [shadow, mid, highlight]
      ['#243d3e', '#46615f', '#728d87'],
      ['#2b3b37', '#56695d', '#8a9b86'],
      ['#36382d', '#6d6954', '#a39a7d'],
      ['#2c383d', '#54646c', '#82959d'],
      ['#383329', '#6d5f4b', '#9c8b70'],
      ['#1e3336', '#385154', '#5c787a'],
    ];

    const pebbleCount = Math.round((w * h) / 2200);
    for (let i = 0; i < pebbleCount; i++) {
      const px = rng() * w;
      const py = rng() * h;
      const ndx = (px - cx) / (w * 0.52);
      const ndy = (py - cy) / (h * 0.52);
      const edgeFactor = Math.min(1, Math.hypot(ndx, ndy));

      // Slightly larger, clearer pebbles near the sunlit edges
      const baseSize = (5 + Math.pow(rng(), 1.8) * 20) * (0.78 + edgeFactor * 0.58);
      const rx = baseSize * (0.85 + rng() * 0.55);
      const ry = baseSize * (0.65 + rng() * 0.45);
      const rot = rng() * Math.PI * 2;
      const [shadowC, midC, hiC] =
        pebblePalettes[Math.floor(rng() * pebblePalettes.length)];

      // Depth attenuation makes center pebbles subtly softer
      const alpha = 0.28 + edgeFactor * 0.36 + rng() * 0.14;

      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(rot);
      ctx.globalAlpha = Math.min(0.86, alpha);

      // Grounded pebble drop shadow
      ctx.fillStyle = 'rgba(4, 18, 22, 0.42)';
      ctx.beginPath();
      ctx.ellipse(rx * 0.16, ry * 0.22, rx * 1.02, ry * 0.98, 0, 0, Math.PI * 2);
      ctx.fill();

      // Main pebble body with directional sunlit shading
      const pGrad = ctx.createRadialGradient(
        -rx * 0.28,
        -ry * 0.28,
        rx * 0.1,
        0,
        0,
        Math.max(rx, ry) * 1.15,
      );
      pGrad.addColorStop(0, hiC);
      pGrad.addColorStop(0.45, midC);
      pGrad.addColorStop(1, shadowC);
      ctx.fillStyle = pGrad;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();

      // Soft wet highlight speck
      ctx.fillStyle = 'rgba(220, 240, 232, 0.14)';
      ctx.beginPath();
      ctx.ellipse(-rx * 0.26, -ry * 0.24, rx * 0.34, ry * 0.22, -0.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    // 5. Fine underwater sand grains / speckles for crisp semi-realistic texture
    for (let i = 0; i < Math.round((w * h) / 650); i++) {
      const gx = rng() * w;
      const gy = rng() * h;
      const gr = 0.7 + rng() * 1.4;
      ctx.fillStyle =
        rng() > 0.45
          ? `rgba(182, 204, 190, ${0.05 + rng() * 0.08})`
          : `rgba(8, 28, 30, ${0.07 + rng() * 0.1})`;
      ctx.beginPath();
      ctx.arc(gx, gy, gr, 0, Math.PI * 2);
      ctx.fill();
    }

    // 6. Natural corner / rim boulders framing the pond softly
    this.paintRimBoulders(ctx, w, h, rng);

    // 7. Gentle deep-water color veil over center so koi pop crisply
    const waterVeil = ctx.createRadialGradient(
      cx,
      cy,
      maxR * 0.05,
      cx,
      cy,
      maxR * 0.92,
    );
    waterVeil.addColorStop(0, 'rgba(6, 48, 58, 0.34)');
    waterVeil.addColorStop(0.55, 'rgba(12, 68, 74, 0.18)');
    waterVeil.addColorStop(1, 'rgba(10, 40, 38, 0.22)');
    ctx.fillStyle = waterVeil;
    ctx.fillRect(0, 0, w, h);
  }

  private paintRimBoulders(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    rng: () => number,
  ): void {
    // Organic boulders peeking in around corners and edges
    const perimeterSteps = 34;
    for (let i = 0; i < perimeterSteps; i++) {
      const t = i / perimeterSteps;
      const angle = t * Math.PI * 2 + (rng() - 0.5) * 0.12;
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);

      // Push stones closer to the frame corners/edges
      const rx = w * 0.51;
      const ry = h * 0.51;
      const edgeX = w * 0.5 + cos * rx * (0.98 + rng() * 0.1);
      const edgeY = h * 0.5 + sin * ry * (0.98 + rng() * 0.1);

      const isCorner = Math.abs(cos * sin) > 0.25;
      const size = (isCorner ? 34 : 20) + rng() * (isCorner ? 42 : 26);
      const stoneRx = size * (0.85 + rng() * 0.55);
      const stoneRy = size * (0.65 + rng() * 0.45);
      const rot = rng() * Math.PI;

      ctx.save();
      ctx.translate(edgeX, edgeY);
      ctx.rotate(rot);

      // Submerged shelf shadow
      ctx.fillStyle = 'rgba(4, 20, 24, 0.48)';
      ctx.beginPath();
      ctx.ellipse(6, 8, stoneRx * 1.12, stoneRy * 1.12, 0, 0, Math.PI * 2);
      ctx.fill();

      // Main mossy boulder
      const bGrad = ctx.createRadialGradient(
        -stoneRx * 0.3,
        -stoneRy * 0.3,
        stoneRx * 0.08,
        0,
        0,
        Math.max(stoneRx, stoneRy) * 1.15,
      );
      bGrad.addColorStop(0, '#7c8a79');
      bGrad.addColorStop(0.55, '#4b5c55');
      bGrad.addColorStop(1, '#263634');
      ctx.fillStyle = bGrad;
      ctx.beginPath();
      ctx.ellipse(0, 0, stoneRx, stoneRy, 0, 0, Math.PI * 2);
      ctx.fill();

      // Moss cap
      if (rng() > 0.35) {
        ctx.fillStyle = `rgba(74, 118, 68, ${0.28 + rng() * 0.24})`;
        ctx.beginPath();
        ctx.ellipse(
          stoneRx * (rng() * 0.35 - 0.15),
          stoneRy * (rng() * 0.35 - 0.2),
          stoneRx * 0.58,
          stoneRy * 0.44,
          rng() * 0.6,
          0,
          Math.PI * 2,
        );
        ctx.fill();
      }

      ctx.restore();
    }
  }

  destroy(): void {
    if (this.texture) {
      this.texture.destroy(true);
      this.texture = null;
    }
    this.container.destroy({ children: true });
  }
}

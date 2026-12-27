import { Container, Sprite, Texture } from 'pixi.js';
import { createRng } from '../utils/random';

/**
 * Layer 0 — Stylized Semi-Realistic Riverbed matching reference art.
 * Deep Prussian/emerald-teal center for high koi contrast, bright sunlit
 * turquoise-jade shallows in top-right and bottom-left corners, smooth
 * submerged river stones, sculpted mossy slate boulders, and soft tree shadows.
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

    const scale = Math.min(1, 1600 / Math.max(safeW, safeH));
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
    const rng = createRng(20261226);
    const cx = w * 0.5;
    const cy = h * 0.5;
    const maxR = Math.hypot(cx, cy);

    // 1. Deep jewel-like Prussian/emerald-teal center
    const baseGrad = ctx.createRadialGradient(
      cx * 0.98,
      cy * 0.98,
      maxR * 0.04,
      cx,
      cy,
      maxR * 1.05,
    );
    baseGrad.addColorStop(0, '#063844');
    baseGrad.addColorStop(0.36, '#074350');
    baseGrad.addColorStop(0.68, '#0b515b');
    baseGrad.addColorStop(0.88, '#176769');
    baseGrad.addColorStop(1, '#267872');
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, w, h);

    // 2. Sunlit turquoise-jade shallow shelves (top-right & bottom-left + subtle bottom edge)
    const shallows = [
      { x: w * 0.89, y: h * 0.08, r: Math.max(w, h) * 0.36, a: 0.92 },
      { x: w * 0.96, y: h * 0.24, r: Math.max(w, h) * 0.24, a: 0.72 },
      { x: w * 0.11, y: h * 0.9, r: Math.max(w, h) * 0.34, a: 0.92 },
      { x: w * 0.03, y: h * 0.72, r: Math.max(w, h) * 0.24, a: 0.75 },
      { x: w * 0.35, y: h * 0.94, r: Math.max(w, h) * 0.18, a: 0.38 },
      { x: w * 0.68, y: h * 0.06, r: Math.max(w, h) * 0.17, a: 0.36 },
      { x: w * 0.18, y: h * 0.22, r: Math.max(w, h) * 0.2, a: 0.34 },
    ];

    for (const s of shallows) {
      const grad = ctx.createRadialGradient(s.x, s.y, s.r * 0.06, s.x, s.y, s.r);
      grad.addColorStop(0, `rgba(116, 198, 174, ${0.58 * s.a})`);
      grad.addColorStop(0.28, `rgba(62, 152, 142, ${0.46 * s.a})`);
      grad.addColorStop(0.62, `rgba(26, 108, 108, ${0.28 * s.a})`);
      grad.addColorStop(1, 'rgba(6, 56, 68, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
    }

    // 3. Soft organic underwater silt/depth pools for painterly richness
    for (let i = 0; i < 24; i++) {
      const px = rng() * w;
      const py = rng() * h;
      const rx = (0.07 + rng() * 0.14) * w;
      const ry = (0.05 + rng() * 0.12) * h;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(rng() * Math.PI);
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
      const dark = rng() > 0.35;
      g.addColorStop(
        0,
        dark ? 'rgba(3, 38, 46, 0.28)' : 'rgba(54, 134, 126, 0.14)',
      );
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.scale(1, ry / rx);
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 4. Smooth rounded submerged river stones (clustered mostly in shallows & edges)
    const stonePalettes: Array<[string, string, string]> = [
      ['#1a4e50', '#3f766f', '#7eb2a0'],
      ['#1c484c', '#3c6e69', '#70a398'],
      ['#244943', '#4f7a68', '#8eb393'],
      ['#193f47', '#325f64', '#5c8c8b'],
      ['#2c483d', '#5d7c66', '#9cb490'],
    ];

    const shallowStoneClusters = [
      // Top-right sunlit shallows
      { x: 0.78, y: 0.08, spread: 0.16, count: 18 },
      { x: 0.89, y: 0.25, spread: 0.14, count: 16 },
      { x: 0.91, y: 0.45, spread: 0.11, count: 10 },
      // Bottom-left sunlit shallows
      { x: 0.12, y: 0.78, spread: 0.15, count: 18 },
      { x: 0.28, y: 0.91, spread: 0.16, count: 14 },
      { x: 0.08, y: 0.52, spread: 0.1, count: 9 },
      // Soft deep background boulders near bottom/right/top-center
      { x: 0.46, y: 0.89, spread: 0.16, count: 8 },
      { x: 0.64, y: 0.86, spread: 0.13, count: 7 },
      { x: 0.44, y: 0.09, spread: 0.14, count: 9 },
      { x: 0.22, y: 0.18, spread: 0.12, count: 8 },
    ];

    for (const cluster of shallowStoneClusters) {
      for (let i = 0; i < cluster.count; i++) {
        const angle = rng() * Math.PI * 2;
        const dist = rng() * cluster.spread;
        const px = (cluster.x + Math.cos(angle) * dist) * w;
        const py = (cluster.y + Math.sin(angle) * dist) * h;

        const baseSize = 14 + Math.pow(rng(), 1.4) * 34;
        const rx = baseSize * (0.85 + rng() * 0.45);
        const ry = baseSize * (0.62 + rng() * 0.38);
        const rot = rng() * Math.PI * 2;

        // Calculate local shallowness to tint deep stones more submerged
        const trDist = Math.hypot(px / w - 0.9, py / h - 0.12);
        const blDist = Math.hypot(px / w - 0.1, py / h - 0.88);
        const lightFactor = Math.max(0, 1 - Math.min(trDist, blDist) * 2.2);

        const [shadowC, midC, hiC] =
          stonePalettes[Math.floor(rng() * stonePalettes.length)];

        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(rot);
        ctx.globalAlpha = 0.28 + lightFactor * 0.56;

        // Underwater contact shadow
        ctx.fillStyle = 'rgba(3, 22, 28, 0.48)';
        ctx.beginPath();
        ctx.ellipse(rx * 0.16, ry * 0.22, rx * 1.04, ry * 1.02, 0, 0, Math.PI * 2);
        ctx.fill();

        // Smooth sunlit rounded pebble
        const pGrad = ctx.createRadialGradient(
          -rx * 0.28,
          -ry * 0.32,
          rx * 0.08,
          0,
          0,
          Math.max(rx, ry) * 1.15,
        );
        pGrad.addColorStop(0, hiC);
        pGrad.addColorStop(0.48, midC);
        pGrad.addColorStop(1, shadowC);
        ctx.fillStyle = pGrad;
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();

        // Soft caustic rim highlight on shallow stones
        if (lightFactor > 0.3) {
          ctx.fillStyle = `rgba(218, 250, 232, ${0.14 * lightFactor})`;
          ctx.beginPath();
          ctx.ellipse(
            -rx * 0.24,
            -ry * 0.26,
            rx * 0.42,
            ry * 0.24,
            -0.25,
            0,
            Math.PI * 2,
          );
          ctx.fill();
        }

        ctx.restore();
      }
    }

    // 5. Fine sand/mineral flecks strictly in the bright shallows
    for (let i = 0; i < 420; i++) {
      const inTR = rng() > 0.5;
      const gx = inTR ? w * (0.66 + rng() * 0.34) : w * (rng() * 0.34);
      const gy = inTR ? h * (rng() * 0.38) : h * (0.64 + rng() * 0.36);
      const gr = 0.8 + rng() * 2.0;
      ctx.fillStyle =
        rng() > 0.4
          ? `rgba(196, 232, 212, ${0.06 + rng() * 0.12})`
          : `rgba(8, 38, 42, ${0.08 + rng() * 0.12})`;
      ctx.beginPath();
      ctx.arc(gx, gy, gr, 0, Math.PI * 2);
      ctx.fill();
    }

    // 6. Soft deep botanical/maple branch shadows cast across the pond edges
    this.paintBotanicalShadows(ctx, w, h, rng);

    // 7. Sculpted mossy faceted corner boulders framing the pond
    this.paintSculptedMossyBoulders(ctx, w, h, rng);
  }

  private paintBotanicalShadows(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    rng: () => number,
  ): void {
    const clusters = [
      // Top-right tree shadow silhouettes
      { cx: w * 0.62, cy: h * 0.08, count: 16, r: 22 },
      { cx: w * 0.58, cy: h * 0.14, count: 10, r: 16 },
      // Left edge overhanging fern/maple shadows
      { cx: w * 0.07, cy: h * 0.44, count: 14, r: 19 },
      { cx: w * 0.05, cy: h * 0.56, count: 10, r: 15 },
      // Subtle top-left shadow under maple canopy
      { cx: w * 0.18, cy: h * 0.08, count: 12, r: 20 },
    ];

    ctx.save();
    for (const c of clusters) {
      for (let i = 0; i < c.count; i++) {
        const lx = c.cx + (rng() - 0.5) * c.r * 5.2;
        const ly = c.cy + (rng() - 0.5) * c.r * 4.2;
        const lr = c.r * (0.45 + rng() * 0.65);
        const rot = rng() * Math.PI * 2;
        ctx.save();
        ctx.translate(lx, ly);
        ctx.rotate(rot);
        ctx.fillStyle = `rgba(2, 24, 30, ${0.18 + rng() * 0.14})`;
        ctx.beginPath();
        // Multi-lobed leaf shadow
        for (let p = 0; p < 5; p++) {
          const a = (p / 5) * Math.PI * 2;
          const x1 = Math.cos(a) * lr;
          const y1 = Math.sin(a) * lr;
          const x2 = Math.cos(a + 0.45) * lr * 0.38;
          const y2 = Math.sin(a + 0.45) * lr * 0.38;
          if (p === 0) ctx.moveTo(x1, y1);
          else ctx.lineTo(x1, y1);
          ctx.lineTo(x2, y2);
        }
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }
    ctx.restore();
  }

  private paintSculptedMossyBoulders(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    rng: () => number,
  ): void {
    const scale = Math.min(w, h) / 720;
    const boulders: Array<{
      x: number;
      y: number;
      rx: number;
      ry: number;
      rot: number;
      mossTop: boolean;
    }> = [
      // Top-center rocky outcrop (matches reference)
      { x: 0.47, y: 0.0, rx: 118, ry: 52, rot: 0.08, mossTop: true },
      { x: 0.53, y: 0.02, rx: 66, ry: 38, rot: -0.22, mossTop: true },
      // Top-left rock peeking under maple/lotus
      { x: 0.01, y: 0.34, rx: 72, ry: 44, rot: 0.45, mossTop: true },
      // Bottom-left dramatic mossy slate ledge
      { x: 0.07, y: 0.87, rx: 145, ry: 78, rot: 0.36, mossTop: true },
      { x: 0.16, y: 0.99, rx: 92, ry: 50, rot: -0.1, mossTop: true },
      { x: 0.0, y: 0.72, rx: 64, ry: 46, rot: 0.8, mossTop: true },
      // Top-right corner mossy ledge
      { x: 0.98, y: 0.19, rx: 98, ry: 68, rot: -0.45, mossTop: true },
      { x: 0.95, y: 0.05, rx: 74, ry: 42, rot: 0.25, mossTop: false },
      // Right edge & bottom-right mossy rocks framing the lotus
      { x: 1.0, y: 0.72, rx: 68, ry: 56, rot: 0.3, mossTop: true },
      { x: 0.88, y: 0.98, rx: 138, ry: 62, rot: -0.14, mossTop: true },
      { x: 0.76, y: 1.01, rx: 76, ry: 42, rot: 0.18, mossTop: true },
    ];

    for (const b of boulders) {
      const bx = b.x * w;
      const by = b.y * h;
      const rx = b.rx * scale;
      const ry = b.ry * scale;

      ctx.save();
      ctx.translate(bx, by);
      ctx.rotate(b.rot);

      // Deep submerged rock shelf shadow
      ctx.fillStyle = 'rgba(3, 20, 26, 0.56)';
      ctx.beginPath();
      ctx.ellipse(8 * scale, 10 * scale, rx * 1.12, ry * 1.16, 0, 0, Math.PI * 2);
      ctx.fill();

      // Build organic faceted polygon contour
      const pts: Array<{ x: number; y: number }> = [];
      const sides = 14;
      for (let i = 0; i < sides; i++) {
        const a = (i / sides) * Math.PI * 2;
        const jag = 0.86 + rng() * 0.24;
        pts.push({ x: Math.cos(a) * rx * jag, y: Math.sin(a) * ry * jag });
      }

      // Base slate rock fill
      const rGrad = ctx.createLinearGradient(-rx, -ry, rx, ry);
      rGrad.addColorStop(0, '#8d9b95');
      rGrad.addColorStop(0.35, '#596966');
      rGrad.addColorStop(0.75, '#344445');
      rGrad.addColorStop(1, '#1d2b2d');

      ctx.beginPath();
      pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.closePath();
      ctx.fillStyle = rGrad;
      ctx.fill();

      // Subtle rock facet highlights & crack lines
      ctx.save();
      ctx.clip();
      for (let f = 0; f < 6; f++) {
        const fx = (rng() - 0.5) * rx * 1.2;
        const fy = (rng() - 0.5) * ry * 1.1;
        const fw = rx * (0.28 + rng() * 0.35);
        const fh = ry * (0.22 + rng() * 0.3);
        ctx.fillStyle =
          f % 2 === 0
            ? 'rgba(220, 232, 224, 0.14)'
            : 'rgba(14, 24, 28, 0.26)';
        ctx.beginPath();
        ctx.moveTo(fx - fw * 0.6, fy);
        ctx.lineTo(fx, fy - fh * 0.7);
        ctx.lineTo(fx + fw * 0.7, fy + fh * 0.1);
        ctx.lineTo(fx - fw * 0.1, fy + fh * 0.6);
        ctx.closePath();
        ctx.fill();
      }
      // Fine dark geological striations
      ctx.strokeStyle = 'rgba(18, 28, 30, 0.45)';
      ctx.lineWidth = Math.max(1, 1.5 * scale);
      for (let s = 0; s < 5; s++) {
        const sx = (rng() - 0.5) * rx * 1.1;
        const sy = (rng() - 0.5) * ry * 0.9;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + (rng() - 0.5) * rx * 0.65, sy + (rng() - 0.5) * ry * 0.55);
        ctx.stroke();
      }

      // Rich velvety moss cushions clinging to rock edges
      if (b.mossTop) {
        for (let m = 0; m < 10; m++) {
          const mx = (rng() - 0.5) * rx * 1.35;
          const my = (rng() - 0.55) * ry * 1.15;
          const mr = (8 + rng() * 20) * scale;
          const mGrad = ctx.createRadialGradient(
            mx - mr * 0.25,
            my - mr * 0.25,
            mr * 0.1,
            mx,
            my,
            mr,
          );
          mGrad.addColorStop(0, 'rgba(136, 174, 78, 0.88)');
          mGrad.addColorStop(0.55, 'rgba(84, 126, 52, 0.78)');
          mGrad.addColorStop(1, 'rgba(46, 78, 34, 0)');
          ctx.fillStyle = mGrad;
          ctx.beginPath();
          ctx.arc(mx, my, mr, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();

      // Subtle sunlit upper rim edge
      ctx.strokeStyle = 'rgba(214, 232, 222, 0.24)';
      ctx.lineWidth = Math.max(1, 1.2 * scale);
      ctx.beginPath();
      pts.slice(0, Math.ceil(sides * 0.45)).forEach((p, i) =>
        i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y),
      );
      ctx.stroke();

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

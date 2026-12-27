import { Container, Graphics, Sprite, Texture } from 'pixi.js';
import type { RippleEvent, TimeOfDay } from '../types';
import { createRng, lerp } from '../utils/random';

interface CloudPuff {
  x: number;
  y: number;
  scaleX: number;
  scaleY: number;
  speed: number;
  baseAlpha: number;
  sprite: Sprite;
}

const MAX_RIPPLES = 90;

const CLOUD_TINT: Record<TimeOfDay, { tint: number; alphaScale: number }> = {
  morning: { tint: 0xfff5e8, alphaScale: 0.9 },
  noon: { tint: 0xffffff, alphaScale: 1.0 },
  sunset: { tint: 0xffb388, alphaScale: 0.85 },
  night: { tint: 0x6ea0c8, alphaScale: 0.35 },
};

/**
 * Layer 4 — Interactive Water Surface.
 * Renders drifting sky cloud reflections and expanding concentric
 * double-ring water ripples with refraction highlights.
 */
export class WaterSurfaceLayer {
  readonly container = new Container();
  private cloudContainer = new Container();
  private rippleGraphics = new Graphics();
  private shimmerGraphics = new Graphics();

  private ripples: RippleEvent[] = [];
  private clouds: CloudPuff[] = [];
  private cloudTexture: Texture;
  private width = 1280;
  private height = 720;
  private cloudAlphaScale = 1;
  private targetCloudAlphaScale = 1;
  private targetCloudTint = 0xffffff;

  constructor() {
    this.container.label = 'water-surface-layer';
    this.cloudContainer.label = 'cloud-reflections';
    this.container.addChild(
      this.cloudContainer,
      this.shimmerGraphics,
      this.rippleGraphics,
    );

    this.cloudTexture = this.createSoftCloudTexture();
    this.initClouds();
  }

  private createSoftCloudTexture(): Texture {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const grad = ctx.createRadialGradient(
        size / 2,
        size / 2,
        8,
        size / 2,
        size / 2,
        size / 2,
      );
      grad.addColorStop(0, 'rgba(255, 255, 255, 0.45)');
      grad.addColorStop(0.45, 'rgba(240, 250, 255, 0.16)');
      grad.addColorStop(1, 'rgba(240, 250, 255, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);
    }
    return Texture.from(canvas);
  }

  private initClouds(): void {
    const rng = createRng(90210);
    for (let i = 0; i < 6; i++) {
      const sprite = new Sprite(this.cloudTexture);
      sprite.anchor.set(0.5);
      sprite.blendMode = 'screen';
      const scaleX = 1.6 + rng() * 2.2;
      const scaleY = 1.0 + rng() * 1.4;
      const baseAlpha = 0.06 + rng() * 0.055;
      sprite.scale.set(scaleX, scaleY);
      sprite.alpha = baseAlpha;
      this.cloudContainer.addChild(sprite);
      this.clouds.push({
        x: rng() * this.width,
        y: rng() * this.height,
        scaleX,
        scaleY,
        speed: 6 + rng() * 9,
        baseAlpha,
        sprite,
      });
    }
  }

  setTimeOfDay(timeOfDay: TimeOfDay): void {
    const preset = CLOUD_TINT[timeOfDay];
    this.targetCloudTint = preset.tint;
    this.targetCloudAlphaScale = preset.alphaScale;
  }

  resize(width: number, height: number): void {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
  }

  spawnRipple(
    x: number,
    y: number,
    strength = 1,
    tint = 0xe8fffb,
  ): void {
    if (this.ripples.length >= MAX_RIPPLES) {
      this.ripples.shift();
    }
    const clamped = Math.max(0.25, Math.min(2.2, strength));
    this.ripples.push({
      x,
      y,
      radius: 4 + clamped * 3,
      maxRadius: 56 + clamped * 76,
      alpha: Math.min(0.68, 0.28 + clamped * 0.22),
      strength: clamped,
      speed: 44 + clamped * 26,
      tint,
    });
  }

  /**
   * Allows lily pads and other floating flora to react subtly to active ripples.
   */
  getRippleForceAt(x: number, y: number): { dx: number; dy: number } {
    let fx = 0;
    let fy = 0;
    for (let i = 0; i < this.ripples.length; i++) {
      const r = this.ripples[i];
      const dx = x - r.x;
      const dy = y - r.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 1 || dist > r.radius + 26 || dist < r.radius - 26) continue;
      const band = 1 - Math.abs(dist - r.radius) / 26;
      const push = band * r.alpha * r.strength * 2.4;
      fx += (dx / dist) * push;
      fy += (dy / dist) * push;
    }
    return { dx: fx, dy: fy };
  }

  update(dt: number): void {
    // 1. Update drifting sky cloud reflections
    this.cloudAlphaScale = lerp(
      this.cloudAlphaScale,
      this.targetCloudAlphaScale,
      Math.min(1, dt * 1.4),
    );
    for (const c of this.clouds) {
      c.x += c.speed * dt;
      c.y += Math.sin(c.x * 0.002) * 1.5 * dt;
      if (c.x - 280 > this.width) {
        c.x = -280;
        c.y = Math.random() * this.height;
      }
      c.sprite.position.set(c.x, c.y);
      c.sprite.alpha = c.baseAlpha * this.cloudAlphaScale;
      c.sprite.tint = this.targetCloudTint;
    }

    // 2. Update & draw concentric ripples
    this.rippleGraphics.clear();
    this.shimmerGraphics.clear();

    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const r = this.ripples[i];
      r.radius += r.speed * dt;
      r.speed *= Math.pow(0.84, dt * 2.2);
      const progress = r.radius / r.maxRadius;

      if (progress >= 1) {
        this.ripples.splice(i, 1);
        continue;
      }

      const fade = Math.pow(1 - progress, 1.55) * r.alpha;
      const strokeW = Math.max(0.8, (2.6 - progress * 1.5) * Math.min(1.4, r.strength));

      // Subtle dark refraction trough right behind the crest
      this.shimmerGraphics
        .circle(r.x + 1.2, r.y + 1.5, Math.max(2, r.radius - strokeW * 1.2))
        .stroke({ color: 0x06232b, alpha: fade * 0.34, width: strokeW * 1.35 });

      // Primary bright ripple crest
      this.rippleGraphics
        .circle(r.x, r.y, r.radius)
        .stroke({ color: r.tint, alpha: fade * 0.9, width: strokeW });

      // Trailing harmonic inner rings for realistic surface tension
      if (r.radius > 16) {
        this.rippleGraphics
          .circle(r.x, r.y, r.radius - 11)
          .stroke({
            color: r.tint,
            alpha: fade * 0.52,
            width: Math.max(0.7, strokeW * 0.68),
          });
      }
      if (r.radius > 32 && r.strength >= 0.75) {
        this.rippleGraphics
          .circle(r.x, r.y, r.radius - 23)
          .stroke({
            color: r.tint,
            alpha: fade * 0.28,
            width: Math.max(0.6, strokeW * 0.45),
          });
      }
    }
  }

  destroy(): void {
    this.cloudTexture.destroy(true);
    this.container.destroy({ children: true });
  }
}

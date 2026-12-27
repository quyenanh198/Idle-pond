import { Container, Graphics, Sprite, Texture } from 'pixi.js';
import type { TimeOfDay } from '../types';
import { lerp, lerpColor } from '../utils/random';

interface LightingPreset {
  tintColor: number;
  tintAlpha: number;
  sunbeamAlpha: number;
  sunbeamColor: number;
  lanternAlpha: number;
  vignetteAlpha: number;
}

const PRESETS: Record<TimeOfDay, LightingPreset> = {
  morning: {
    tintColor: 0xffe9c7,
    tintAlpha: 0.08,
    sunbeamAlpha: 0.16,
    sunbeamColor: 0xfff3d4,
    lanternAlpha: 0,
    vignetteAlpha: 0.18,
  },
  noon: {
    tintColor: 0xffffff,
    tintAlpha: 0.0,
    sunbeamAlpha: 0.12,
    sunbeamColor: 0xe6fff8,
    lanternAlpha: 0,
    vignetteAlpha: 0.15,
  },
  sunset: {
    tintColor: 0xe87b4a,
    tintAlpha: 0.2,
    sunbeamAlpha: 0.2,
    sunbeamColor: 0xffba78,
    lanternAlpha: 0.35,
    vignetteAlpha: 0.26,
  },
  night: {
    tintColor: 0x0b1f3b,
    tintAlpha: 0.46,
    sunbeamAlpha: 0,
    sunbeamColor: 0x6ea8e8,
    lanternAlpha: 0.92,
    vignetteAlpha: 0.42,
  },
};

interface LanternGlow {
  nx: number;
  ny: number;
  phase: number;
  sprite: Sprite;
}

/**
 * Layer 7 — Atmospheric Lighting & Post-FX.
 * Uses soft feathered radial sunlight glows (zero hard diagonal polygon stripes),
 * smooth time-of-day grading, warm night lantern reflections, and gentle vignette.
 */
export class LightingLayer {
  readonly container = new Container();
  private tintRect = new Graphics();
  private sunGlowA: Sprite;
  private sunGlowB: Sprite;
  private vignetteSprite: Sprite;
  private vignetteTexture: Texture | null = null;
  private sunGlowTexture: Texture;
  private lanternTexture: Texture;
  private lanterns: LanternGlow[] = [];

  private width = 1280;
  private height = 720;
  private elapsed = 0;

  private target: LightingPreset = PRESETS.noon;
  private curTintColor = PRESETS.noon.tintColor;
  private curTintAlpha = PRESETS.noon.tintAlpha;
  private curSunbeamAlpha = PRESETS.noon.sunbeamAlpha;
  private curSunbeamColor = PRESETS.noon.sunbeamColor;
  private curLanternAlpha = PRESETS.noon.lanternAlpha;
  private curVignetteAlpha = PRESETS.noon.vignetteAlpha;

  constructor() {
    this.container.label = 'lighting-layer';
    this.vignetteSprite = new Sprite(Texture.EMPTY);
    this.sunGlowTexture = this.createSoftSunGlowTexture();
    this.lanternTexture = this.createLanternGlowTexture();

    this.sunGlowA = new Sprite(this.sunGlowTexture);
    this.sunGlowA.anchor.set(0.5);
    this.sunGlowA.blendMode = 'screen';

    this.sunGlowB = new Sprite(this.sunGlowTexture);
    this.sunGlowB.anchor.set(0.5);
    this.sunGlowB.blendMode = 'screen';

    this.container.addChild(
      this.tintRect,
      this.sunGlowA,
      this.sunGlowB,
      this.vignetteSprite,
    );

    const spots = [
      { nx: 0.08, ny: 0.15 },
      { nx: 0.92, ny: 0.17 },
      { nx: 0.9, ny: 0.85 },
      { nx: 0.1, ny: 0.84 },
    ];
    for (let i = 0; i < spots.length; i++) {
      const sprite = new Sprite(this.lanternTexture);
      sprite.anchor.set(0.5);
      sprite.blendMode = 'add';
      sprite.alpha = 0;
      this.container.addChild(sprite);
      this.lanterns.push({
        nx: spots[i].nx,
        ny: spots[i].ny,
        phase: i * 1.9,
        sprite,
      });
    }
  }

  private createSoftSunGlowTexture(): Texture {
    const size = 512;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const g = ctx.createRadialGradient(size / 2, size / 2, 12, size / 2, size / 2, size / 2);
      g.addColorStop(0, 'rgba(255, 255, 240, 0.55)');
      g.addColorStop(0.35, 'rgba(220, 252, 242, 0.22)');
      g.addColorStop(0.7, 'rgba(180, 238, 228, 0.06)');
      g.addColorStop(1, 'rgba(180, 238, 228, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, size, size);
    }
    return Texture.from(canvas);
  }

  private createLanternGlowTexture(): Texture {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const g = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
      g.addColorStop(0, 'rgba(255, 214, 130, 0.72)');
      g.addColorStop(0.32, 'rgba(255, 168, 82, 0.34)');
      g.addColorStop(0.7, 'rgba(220, 110, 48, 0.10)');
      g.addColorStop(1, 'rgba(220, 110, 48, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, size, size);
    }
    return Texture.from(canvas);
  }

  setTimeOfDay(timeOfDay: TimeOfDay): void {
    this.target = PRESETS[timeOfDay];
  }

  resize(width: number, height: number): void {
    this.width = Math.max(320, width);
    this.height = Math.max(240, height);

    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const g = ctx.createRadialGradient(256, 256, 130, 256, 256, 360);
      g.addColorStop(0, 'rgba(0, 0, 0, 0)');
      g.addColorStop(0.72, 'rgba(4, 14, 18, 0.2)');
      g.addColorStop(1, 'rgba(3, 10, 14, 0.78)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 512, 512);
    }

    const tex = Texture.from(canvas);
    this.vignetteSprite.texture = tex;
    if (this.vignetteTexture) this.vignetteTexture.destroy(true);
    this.vignetteTexture = tex;
    this.vignetteSprite.width = this.width;
    this.vignetteSprite.height = this.height;

    const glowScale = Math.max(this.width, this.height) / 420;
    this.sunGlowA.scale.set(glowScale * 1.15, glowScale * 0.95);
    this.sunGlowB.scale.set(glowScale * 1.0, glowScale * 0.85);

    for (const l of this.lanterns) {
      l.sprite.position.set(l.nx * this.width, l.ny * this.height);
    }
  }

  update(dt: number): void {
    this.elapsed += dt;
    const k = Math.min(1, dt * 1.5);

    this.curTintColor = lerpColor(this.curTintColor, this.target.tintColor, k);
    this.curTintAlpha = lerp(this.curTintAlpha, this.target.tintAlpha, k);
    this.curSunbeamAlpha = lerp(this.curSunbeamAlpha, this.target.sunbeamAlpha, k);
    this.curSunbeamColor = lerpColor(this.curSunbeamColor, this.target.sunbeamColor, k);
    this.curLanternAlpha = lerp(this.curLanternAlpha, this.target.lanternAlpha, k);
    this.curVignetteAlpha = lerp(this.curVignetteAlpha, this.target.vignetteAlpha, k);

    // 1. Time-of-day atmospheric color wash
    this.tintRect.clear();
    if (this.curTintAlpha > 0.005) {
      this.tintRect
        .rect(0, 0, this.width, this.height)
        .fill({ color: this.curTintColor, alpha: this.curTintAlpha });
    }

    // 2. Feathered sunlight glow over the two rocky shallow corners (zero hard edges)
    const driftA = Math.sin(this.elapsed * 0.22) * 28;
    const driftB = Math.cos(this.elapsed * 0.19) * 24;
    this.sunGlowA.position.set(this.width * 0.9 + driftA, this.height * 0.12 - driftA * 0.4);
    this.sunGlowA.tint = this.curSunbeamColor;
    this.sunGlowA.alpha = this.curSunbeamAlpha;

    this.sunGlowB.position.set(this.width * 0.1 + driftB, this.height * 0.88 + driftB * 0.35);
    this.sunGlowB.tint = this.curSunbeamColor;
    this.sunGlowB.alpha = this.curSunbeamAlpha * 0.88;

    // 3. Flickering warm lantern glow reflections on the pond corners at night/sunset
    for (const l of this.lanterns) {
      const flicker =
        1 +
        Math.sin(this.elapsed * 2.7 + l.phase) * 0.08 +
        Math.sin(this.elapsed * 5.3 + l.phase * 1.7) * 0.04;
      l.sprite.alpha = this.curLanternAlpha * 0.58 * flicker;
      const baseScale = (Math.min(this.width, this.height) / 520) * 1.15;
      l.sprite.scale.set(baseScale * flicker);
    }

    // 4. Vignette
    this.vignetteSprite.alpha = this.curVignetteAlpha;
  }

  destroy(): void {
    this.vignetteTexture?.destroy(true);
    this.sunGlowTexture.destroy(true);
    this.lanternTexture.destroy(true);
    this.container.destroy({ children: true });
  }
}

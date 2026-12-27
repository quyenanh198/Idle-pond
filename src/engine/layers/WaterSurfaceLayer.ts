import { Container, Graphics, Sprite, Texture } from 'pixi.js';
import type { RippleEvent, TimeOfDay } from '../types';
import { createRng, lerp } from '../utils/random';
import { zenGardenAtlas } from '../assets/ZenGardenAtlas';

interface CloudPuff {
  x: number;
  y: number;
  scaleX: number;
  scaleY: number;
  speed: number;
  baseAlpha: number;
  sprite: Sprite;
}

interface ActiveRipple extends RippleEvent {
  sprite?: Sprite;
}

interface SwimWake {
  x: number;
  y: number;
  angle: number;
  radius: number;
  maxRadius: number;
  alpha: number;
  spread: number;
  sprite?: Sprite;
}

interface GlintSparkle {
  x: number;
  y: number;
  nx: number;
  ny: number;
  phase: number;
  speed: number;
  baseScale: number;
  baseAlpha: number;
  frameIdx: number;
  sprite: Sprite;
}

interface FloatingMapleLeaf {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vRot: number;
  scale: number;
  color: number;
  shadow: Graphics;
  leaf: Graphics;
  rippleTimer: number;
}

interface CurrentRibbon {
  x: number;
  y: number;
  len: number;
  speed: number;
  phase: number;
  alpha: number;
}

const MAX_RIPPLES = 95;
const MAX_WAKES = 110;
const RING_IDS = ['ring-1', 'ring-2', 'ring-3', 'ring-4'] as const;
const RAIN_IDS = ['rain-1', 'rain-2', 'rain-3', 'rain-4'] as const;
const WAKE_IDS = ['wake-1', 'wake-2', 'wake-3', 'wake-4'] as const;
const GLINT_IDS = ['glint-1', 'glint-2', 'glint-3', 'glint-4'] as const;

const CLOUD_TINT: Record<TimeOfDay, { tint: number; alphaScale: number }> = {
  morning: { tint: 0xfff5e8, alphaScale: 0.72 },
  noon: { tint: 0xdffcf5, alphaScale: 0.78 },
  sunset: { tint: 0xffb388, alphaScale: 0.72 },
  night: { tint: 0x6ea0c8, alphaScale: 0.25 },
};

/**
 * Layer 4 — Interactive Water Surface.
 * Renders:
 * - Soft drifting sky reflections
 * - Gentle flowing surface current shimmer ribbons (làn nước trôi nhẹ)
 * - ART-08 `water.png` ring/rain/wake/glint sprites when loaded (procedural fallback otherwise)
 * - Drifting Japanese red maple leaves with faint contact ripples
 */
export class WaterSurfaceLayer {
  readonly container = new Container();
  private cloudContainer = new Container();
  private currentGraphics = new Graphics();
  private shimmerGraphics = new Graphics();
  private wakeGraphics = new Graphics();
  private rippleGraphics = new Graphics();
  private waterSpriteGroup = new Container();
  private glintGroup = new Container();
  private leavesContainer = new Container();

  private ripples: ActiveRipple[] = [];
  private wakes: SwimWake[] = [];
  private clouds: CloudPuff[] = [];
  private glints: GlintSparkle[] = [];
  private leaves: FloatingMapleLeaf[] = [];
  private ribbons: CurrentRibbon[] = [];

  private cloudTexture: Texture;
  private width = 1280;
  private height = 720;
  private elapsed = 0;
  private cloudAlphaScale = 1;
  private targetCloudAlphaScale = 1;
  private targetCloudTint = 0xdffcf5;
  private rippleFrameCursor = 0;
  private wakeFrameCursor = 0;

  constructor() {
    this.container.label = 'water-surface-layer';
    this.cloudContainer.label = 'cloud-reflections';
    this.waterSpriteGroup.label = 'water-atlas-sprites';
    this.glintGroup.label = 'water-glints';
    this.container.addChild(
      this.cloudContainer,
      this.currentGraphics,
      this.shimmerGraphics,
      this.wakeGraphics,
      this.rippleGraphics,
      this.waterSpriteGroup,
      this.glintGroup,
      this.leavesContainer,
    );

    this.cloudTexture = this.createSoftCloudTexture();
    this.initClouds();
    this.initRibbons();
    this.initFloatingLeaves();
    this.rebuildGlintsForAtlas();
  }

  rebuildGlintsForAtlas(): void {
    for (const child of this.glintGroup.removeChildren()) {
      child.destroy();
    }
    this.glints = [];

    if (!zenGardenAtlas.getFrame(GLINT_IDS[0])) return;

    const rng = createRng(51923);
    const count = 12;
    for (let i = 0; i < count; i++) {
      const frameIdx = i % GLINT_IDS.length;
      const frame = zenGardenAtlas.getFrame(GLINT_IDS[frameIdx]);
      if (!frame) continue;
      const sprite = new Sprite(frame.texture);
      sprite.anchor.set(frame.anchor[0], frame.anchor[1]);
      sprite.blendMode = 'screen';
      const nx = 0.08 + rng() * 0.84;
      const ny = 0.08 + rng() * 0.84;
      const baseScale = 0.28 + rng() * 0.26;
      const baseAlpha = 0.14 + rng() * 0.16;
      sprite.position.set(nx * this.width, ny * this.height);
      sprite.scale.set(baseScale);
      sprite.alpha = 0;
      this.glintGroup.addChild(sprite);
      this.glints.push({
        x: nx * this.width,
        y: ny * this.height,
        nx,
        ny,
        phase: rng() * Math.PI * 2,
        speed: 0.7 + rng() * 0.85,
        baseScale,
        baseAlpha,
        frameIdx,
        sprite,
      });
    }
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
      grad.addColorStop(0, 'rgba(255, 255, 255, 0.4)');
      grad.addColorStop(0.45, 'rgba(215, 248, 242, 0.14)');
      grad.addColorStop(1, 'rgba(215, 248, 242, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);
    }
    return Texture.from(canvas);
  }

  private initClouds(): void {
    const rng = createRng(90210);
    for (let i = 0; i < 5; i++) {
      const sprite = new Sprite(this.cloudTexture);
      sprite.anchor.set(0.5);
      sprite.blendMode = 'screen';
      const scaleX = 1.8 + rng() * 2.1;
      const scaleY = 1.1 + rng() * 1.2;
      const baseAlpha = 0.04 + rng() * 0.04;
      sprite.scale.set(scaleX, scaleY);
      sprite.alpha = baseAlpha;
      this.cloudContainer.addChild(sprite);
      this.clouds.push({
        x: rng() * this.width,
        y: rng() * this.height,
        scaleX,
        scaleY,
        speed: 7 + rng() * 8,
        baseAlpha,
        sprite,
      });
    }
  }

  private initRibbons(): void {
    const rng = createRng(441122);
    for (let i = 0; i < 16; i++) {
      this.ribbons.push({
        x: rng() * this.width,
        y: rng() * this.height,
        len: 85 + rng() * 115,
        speed: 14 + rng() * 18,
        phase: rng() * Math.PI * 2,
        alpha: 0.045 + rng() * 0.05,
      });
    }
  }

  private initFloatingLeaves(): void {
    const rng = createRng(773311);
    const leafSpots = [
      { nx: 0.71, ny: 0.14, scale: 0.95, color: 0xc8392b },
      { nx: 0.65, ny: 0.28, scale: 0.85, color: 0xb83226 },
      { nx: 0.09, ny: 0.45, scale: 0.78, color: 0xd4452f },
      { nx: 0.22, ny: 0.74, scale: 0.9, color: 0xc93b2a },
      { nx: 0.72, ny: 0.83, scale: 1.02, color: 0xd94b30 },
    ];

    for (let i = 0; i < leafSpots.length; i++) {
      const spot = leafSpots[i];
      const shadow = new Graphics();
      const leaf = new Graphics();
      this.drawMapleLeaf(shadow, 14 * spot.scale, 0x03181e, 0.34, false);
      this.drawMapleLeaf(leaf, 14 * spot.scale, spot.color, 0.96, true);
      this.leavesContainer.addChild(shadow, leaf);

      this.leaves.push({
        x: spot.nx * this.width,
        y: spot.ny * this.height,
        vx: (rng() - 0.5) * 4,
        vy: (rng() - 0.5) * 3,
        rot: rng() * Math.PI * 2,
        vRot: (rng() - 0.5) * 0.08,
        scale: spot.scale,
        color: spot.color,
        shadow,
        leaf,
        rippleTimer: 1.5 + rng() * 2.5,
      });
    }
  }

  private drawMapleLeaf(
    g: Graphics,
    size: number,
    color: number,
    alpha: number,
    withDetail: boolean,
  ): void {
    // 7-lobed Japanese Momiji maple leaf silhouette
    const lobes = [
      { a: -Math.PI * 0.5, len: 1.15 },
      { a: -Math.PI * 0.22, len: 0.98 },
      { a: Math.PI * 0.06, len: 0.78 },
      { a: Math.PI * 0.34, len: 0.45 },
      { a: Math.PI * 0.66, len: 0.45 },
      { a: Math.PI * 0.94, len: 0.78 },
      { a: -Math.PI * 0.78, len: 0.98 },
    ];

    g.beginPath();
    lobes.forEach((l, i) => {
      const tipX = Math.cos(l.a) * size * l.len;
      const tipY = Math.sin(l.a) * size * l.len;
      const next = lobes[(i + 1) % lobes.length];
      let midA = (l.a + next.a) * 0.5;
      if (i === lobes.length - 1) midA += Math.PI;
      const valleyX = Math.cos(midA) * size * 0.28;
      const valleyY = Math.sin(midA) * size * 0.28;
      if (i === 0) g.moveTo(tipX, tipY);
      else g.lineTo(tipX, tipY);
      g.lineTo(valleyX, valleyY);
    });
    g.closePath();
    g.fill({ color, alpha });

    if (withDetail) {
      g.stroke({ color: 0xffb388, alpha: 0.28, width: 0.7 });
      // Delicate veins + tiny stem
      for (let i = 0; i < 5; i++) {
        const l = lobes[i === 3 ? 6 : i === 4 ? 5 : i];
        g.moveTo(0, 0)
          .lineTo(Math.cos(l.a) * size * l.len * 0.72, Math.sin(l.a) * size * l.len * 0.72)
          .stroke({ color: 0xffcaa8, alpha: 0.25, width: 0.6 });
      }
      g.moveTo(0, size * 0.2)
        .lineTo(0, size * 0.72)
        .stroke({ color: 0x6b221a, alpha: 0.85, width: 1.0 });
    }
  }

  setTimeOfDay(timeOfDay: TimeOfDay): void {
    const preset = CLOUD_TINT[timeOfDay];
    this.targetCloudTint = preset.tint;
    this.targetCloudAlphaScale = preset.alphaScale;
  }

  resize(width: number, height: number): void {
    const prevW = this.width;
    const prevH = this.height;
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);

    if (prevW > 1 && prevH > 1) {
      for (const leaf of this.leaves) {
        leaf.x = (leaf.x / prevW) * this.width;
        leaf.y = (leaf.y / prevH) * this.height;
      }
    }
    for (const gl of this.glints) {
      gl.x = gl.nx * this.width;
      gl.y = gl.ny * this.height;
      gl.sprite.position.set(gl.x, gl.y);
    }
  }

  spawnRipple(
    x: number,
    y: number,
    strength = 1,
    tint = 0xe8fffb,
  ): void {
    if (this.ripples.length >= MAX_RIPPLES) {
      const oldest = this.ripples.shift();
      if (oldest?.sprite) {
        this.waterSpriteGroup.removeChild(oldest.sprite);
        oldest.sprite.destroy();
      }
    }
    const clamped = Math.max(0.25, Math.min(2.2, strength));
    const ids = clamped <= 0.45 ? RAIN_IDS : RING_IDS;
    const frame = zenGardenAtlas.getFrame(ids[this.rippleFrameCursor++ % ids.length]);
    let sprite: Sprite | undefined;
    if (frame) {
      sprite = new Sprite(frame.texture);
      sprite.anchor.set(frame.anchor[0], frame.anchor[1]);
      sprite.blendMode = 'screen';
      sprite.tint = tint;
      sprite.position.set(x, y);
      sprite.rotation = Math.random() * Math.PI * 2;
      this.waterSpriteGroup.addChild(sprite);
    }

    this.ripples.push({
      x,
      y,
      radius: 4 + clamped * 3,
      maxRadius: 56 + clamped * 76,
      alpha: Math.min(0.68, 0.26 + clamped * 0.22),
      strength: clamped,
      speed: 44 + clamped * 26,
      tint,
      sprite,
    });
  }

  /**
   * Emits a delicate curved wake arc trailing beside/behind a swimming koi.
   */
  spawnWake(x: number, y: number, angle: number, size = 1): void {
    if (this.wakes.length >= MAX_WAKES) {
      const oldest = this.wakes.shift();
      if (oldest?.sprite) {
        this.waterSpriteGroup.removeChild(oldest.sprite);
        oldest.sprite.destroy();
      }
    }
    const frame = zenGardenAtlas.getFrame(WAKE_IDS[this.wakeFrameCursor++ % WAKE_IDS.length]);
    let sprite: Sprite | undefined;
    if (frame) {
      sprite = new Sprite(frame.texture);
      sprite.anchor.set(frame.anchor[0], frame.anchor[1]);
      sprite.blendMode = 'screen';
      sprite.position.set(x, y);
      // wake-1..4 flares downward (+Y); angle passed by KoiManager already points backward
      sprite.rotation = angle - Math.PI / 2;
      this.waterSpriteGroup.addChild(sprite);
    }

    this.wakes.push({
      x,
      y,
      angle,
      radius: 10 * size,
      maxRadius: 52 * size,
      alpha: 0.34,
      spread: 0.72 + Math.random() * 0.25,
      sprite,
    });
  }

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
    this.elapsed += dt;

    // 1. Drifting sky reflections
    this.cloudAlphaScale = lerp(
      this.cloudAlphaScale,
      this.targetCloudAlphaScale,
      Math.min(1, dt * 1.4),
    );
    for (const c of this.clouds) {
      c.x += c.speed * dt;
      c.y += Math.sin(c.x * 0.002) * 1.4 * dt;
      if (c.x - 280 > this.width) {
        c.x = -280;
        c.y = Math.random() * this.height;
      }
      c.sprite.position.set(c.x, c.y);
      c.sprite.alpha = c.baseAlpha * this.cloudAlphaScale;
      c.sprite.tint = this.targetCloudTint;
    }

    // 1b. Subtle shimmering surface glints (ART-08)
    for (const gl of this.glints) {
      const tw = 0.5 + 0.5 * Math.sin(this.elapsed * gl.speed + gl.phase);
      const driftX = Math.sin(this.elapsed * 0.25 + gl.phase) * 10;
      const driftY = Math.cos(this.elapsed * 0.22 + gl.phase) * 6;
      gl.sprite.position.set(gl.x + driftX, gl.y + driftY);
      gl.sprite.alpha = Math.pow(tw, 2.2) * gl.baseAlpha * this.cloudAlphaScale;
      gl.sprite.scale.set(gl.baseScale * (0.85 + tw * 0.28));
      gl.sprite.tint = this.targetCloudTint;
    }

    // 2. Subtle flowing water current ribbons (làn nước trôi nhẹ)
    this.currentGraphics.clear();
    for (const r of this.ribbons) {
      r.x += r.speed * dt;
      r.y += Math.sin(this.elapsed * 0.45 + r.phase) * 5 * dt;
      if (r.x - r.len > this.width + 40) {
        r.x = -r.len - 20;
        r.y = 40 + Math.random() * Math.max(100, this.height - 80);
      }

      const waveY = Math.sin(this.elapsed * 0.9 + r.phase) * 9;
      this.currentGraphics
        .moveTo(r.x, r.y)
        .bezierCurveTo(
          r.x + r.len * 0.33,
          r.y + waveY,
          r.x + r.len * 0.66,
          r.y - waveY,
          r.x + r.len,
          r.y + waveY * 0.3,
        )
        .stroke({
          color: 0xc2f5ec,
          alpha: r.alpha * this.cloudAlphaScale,
          width: 1.4,
          cap: 'round',
        });
    }

    // 3. Swimming wakes around koi (ART-08 sprite or procedural arc fallback)
    this.wakeGraphics.clear();
    for (let i = this.wakes.length - 1; i >= 0; i--) {
      const w = this.wakes[i];
      w.radius += 22 * dt;
      const p = w.radius / w.maxRadius;
      if (p >= 1) {
        if (w.sprite) {
          this.waterSpriteGroup.removeChild(w.sprite);
          w.sprite.destroy();
        }
        this.wakes.splice(i, 1);
        continue;
      }
      const alpha = Math.pow(1 - p, 1.4) * w.alpha;
      if (w.sprite) {
        w.sprite.position.set(w.x, w.y);
        w.sprite.scale.set(w.radius / 90);
        w.sprite.alpha = Math.min(0.68, alpha * 1.15);
        continue;
      }
      const startA = w.angle - w.spread;
      const endA = w.angle + w.spread;
      // Left and right paired wake arcs trailing behind the fish
      this.wakeGraphics
        .arc(w.x, w.y, w.radius, startA + 0.95, endA + 0.95)
        .stroke({ color: 0xe6fbf7, alpha: alpha * 0.85, width: Math.max(0.65, 1.45 - p * 0.85) });
      this.wakeGraphics
        .arc(w.x, w.y, w.radius, startA - 0.95, endA - 0.95)
        .stroke({ color: 0xe6fbf7, alpha: alpha * 0.85, width: Math.max(0.65, 1.45 - p * 0.85) });
    }

    // 4. Concentric ripples (ART-08 sprite or procedural ring fallback)
    this.rippleGraphics.clear();
    this.shimmerGraphics.clear();

    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const r = this.ripples[i];
      r.radius += r.speed * dt;
      r.speed *= Math.pow(0.84, dt * 2.2);
      const progress = r.radius / r.maxRadius;

      if (progress >= 1) {
        if (r.sprite) {
          this.waterSpriteGroup.removeChild(r.sprite);
          r.sprite.destroy();
        }
        this.ripples.splice(i, 1);
        continue;
      }

      const fade = Math.pow(1 - progress, 1.55) * r.alpha;
      const strokeW = Math.max(0.75, (2.4 - progress * 1.4) * Math.min(1.35, r.strength));

      this.shimmerGraphics
        .circle(r.x + 1.2, r.y + 1.5, Math.max(2, r.radius - strokeW * 1.2))
        .stroke({ color: 0x052128, alpha: fade * (r.sprite ? 0.22 : 0.34), width: strokeW * 1.3 });

      if (r.sprite) {
        const s = (r.radius * 2.45) / 256;
        r.sprite.scale.set(s);
        r.sprite.alpha = Math.min(0.85, fade * 1.1);
        continue;
      }

      this.rippleGraphics
        .circle(r.x, r.y, r.radius)
        .stroke({ color: r.tint, alpha: fade * 0.88, width: strokeW });

      if (r.radius > 16) {
        this.rippleGraphics
          .circle(r.x, r.y, r.radius - 11)
          .stroke({
            color: r.tint,
            alpha: fade * 0.48,
            width: Math.max(0.65, strokeW * 0.65),
          });
      }
      if (r.radius > 32 && r.strength >= 0.75) {
        this.rippleGraphics
          .circle(r.x, r.y, r.radius - 23)
          .stroke({
            color: r.tint,
            alpha: fade * 0.24,
            width: Math.max(0.55, strokeW * 0.42),
          });
      }
    }

    // 5. Floating red maple leaves gently drifting with subtle rings
    for (const leaf of this.leaves) {
      const rf = this.getRippleForceAt(leaf.x, leaf.y);
      leaf.vx += rf.dx * 12 * dt;
      leaf.vy += rf.dy * 12 * dt;
      leaf.vx += Math.sin(this.elapsed * 0.35 + leaf.rot) * 1.8 * dt;
      leaf.vy += Math.cos(this.elapsed * 0.3 + leaf.rot) * 1.4 * dt;
      leaf.vx *= Math.pow(0.4, dt);
      leaf.vy *= Math.pow(0.4, dt);

      leaf.x += leaf.vx * dt;
      leaf.y += leaf.vy * dt;
      leaf.rot += leaf.vRot * dt;

      // Soft wrap/bounce inside pond
      if (leaf.x < 40) leaf.vx += 8 * dt;
      if (leaf.x > this.width - 40) leaf.vx -= 8 * dt;
      if (leaf.y < 40) leaf.vy += 8 * dt;
      if (leaf.y > this.height - 40) leaf.vy -= 8 * dt;

      leaf.leaf.position.set(leaf.x, leaf.y);
      leaf.leaf.rotation = leaf.rot;
      leaf.shadow.position.set(leaf.x + 8, leaf.y + 10);
      leaf.shadow.rotation = leaf.rot;

      leaf.rippleTimer -= dt;
      if (leaf.rippleTimer <= 0) {
        leaf.rippleTimer = 4.2 + Math.random() * 4.0;
        this.spawnRipple(leaf.x, leaf.y, 0.28, 0xdcf7f2);
      }
    }
  }

  destroy(): void {
    this.cloudTexture.destroy(true);
    this.container.destroy({ children: true });
  }
}

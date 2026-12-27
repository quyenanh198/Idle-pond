import { Container, Graphics, Sprite } from 'pixi.js';
import { angleDiff, clamp } from '../utils/random';
import { zenGardenAtlas, type AtlasFrameEntry } from '../assets/ZenGardenAtlas';

type ButterflyStyle = 'monarch' | 'morpho' | 'lemon';

const STYLES: Record<ButterflyStyle, { primary: number; rim: number; spot: number; frameId: string }> = {
  monarch: { primary: 0xf08c2d, rim: 0x241914, spot: 0xffe9c7, frameId: 'butterfly-01' },
  lemon: { primary: 0xf7df68, rim: 0x998028, spot: 0xfff8d6, frameId: 'butterfly-02' },
  morpho: { primary: 0x4ca8f5, rim: 0x162f4f, spot: 0xcbeeff, frameId: 'butterfly-03' },
};

/**
 * Fluttering airborne butterfly casting a tiny shadow on the water below
 * and periodically resting on lotus flowers.
 * Uses ChatGPT's Zen Garden 1.0 `life.webp` (ART-07) sprites when loaded.
 */
export class ButterflyEntity {
  readonly shadow = new Graphics();
  readonly container = new Container();
  private wings = new Graphics();
  private wingSprite: Sprite | null = null;
  private spriteFrame: AtlasFrameEntry | null = null;

  x: number;
  y: number;
  angle: number;
  targetX: number;
  targetY: number;
  flapPhase = Math.random() * Math.PI * 2;
  style: ButterflyStyle;
  restingTimer = 0;
  altitude = 1; // 1 = flying, 0 = landed on flower
  retargetTimer = 2 + Math.random() * 4;

  constructor(width: number, height: number, style: ButterflyStyle, variantIndex = 0) {
    this.style = style;
    this.x = Math.random() * width;
    this.y = Math.random() * height;
    this.targetX = width * (0.15 + Math.random() * 0.7);
    this.targetY = height * (0.15 + Math.random() * 0.7);
    this.angle = Math.random() * Math.PI * 2;

    const frameId = variantIndex > 0 && variantIndex % 4 === 3
      ? 'butterfly-04'
      : STYLES[style].frameId;
    const frame = zenGardenAtlas.getFrame(frameId);
    if (frame) {
      this.spriteFrame = frame;
      const sp = new Sprite(frame.texture);
      sp.anchor.set(frame.anchor[0], frame.anchor[1]);
      this.wingSprite = sp;
      this.container.addChild(sp);
    } else {
      this.container.addChild(this.wings);
    }
  }

  update(
    dt: number,
    width: number,
    height: number,
    flowerAnchors: Array<{ x: number; y: number }>,
  ): void {
    if (this.restingTimer > 0) {
      this.restingTimer -= dt;
      this.altitude = Math.max(0, this.altitude - dt * 2.2);
      this.flapPhase += dt * 1.9; // slow gentle wing breathing while resting
      this.render();
      return;
    }

    this.altitude = Math.min(1, this.altitude + dt * 2.0);
    this.flapPhase += dt * 14.5;
    this.retargetTimer -= dt;

    const dx = this.targetX - this.x;
    const dy = this.targetY - this.y;
    const dist = Math.hypot(dx, dy);

    if (dist < 18 || this.retargetTimer <= 0) {
      const landOnFlower = flowerAnchors.length > 0 && Math.random() < 0.42;
      if (landOnFlower && dist < 24) {
        this.restingTimer = 3.5 + Math.random() * 4.5;
      }
      if (flowerAnchors.length > 0 && Math.random() < 0.55) {
        const flower = flowerAnchors[Math.floor(Math.random() * flowerAnchors.length)];
        this.targetX = flower.x;
        this.targetY = flower.y;
      } else {
        this.targetX = 60 + Math.random() * Math.max(120, width - 120);
        this.targetY = 60 + Math.random() * Math.max(120, height - 120);
      }
      this.retargetTimer = 3.5 + Math.random() * 4.5;
    }

    const desiredAngle = Math.atan2(dy, dx) + Math.sin(this.flapPhase * 0.12) * 0.35;
    const diff = angleDiff(this.angle, desiredAngle);
    this.angle += clamp(diff, -3.2 * dt, 3.2 * dt);

    const speed = 38 + Math.sin(this.flapPhase * 0.25) * 14;
    this.x += Math.cos(this.angle) * speed * dt;
    this.y += Math.sin(this.angle) * speed * dt;

    this.render();
  }

  private render(): void {
    const g = this.wings;
    const s = this.shadow;
    const pal = STYLES[this.style];
    s.clear();

    const flap = Math.abs(Math.sin(this.flapPhase));
    const wingSpread = 0.28 + flap * 0.72;
    const altScale = 0.86 + this.altitude * 0.28;

    this.container.position.set(this.x, this.y);
    this.container.rotation = this.angle + Math.PI / 2;
    this.container.scale.set(altScale);

    // Faint shadow offset on water below
    const shadowDist = 14 + this.altitude * 22;
    s.position.set(this.x + shadowDist * 0.7, this.y + shadowDist);
    s.rotation = this.angle + Math.PI / 2;
    s.ellipse(-5 * wingSpread, 0, 5.8 * wingSpread, 7.5).fill({ color: 0x031418, alpha: 0.15 });
    s.ellipse(5 * wingSpread, 0, 5.8 * wingSpread, 7.5).fill({ color: 0x031418, alpha: 0.15 });

    if (this.wingSprite && this.spriteFrame) {
      const baseScale = 30 / Math.max(1, this.spriteFrame.width);
      this.wingSprite.scale.set(baseScale * wingSpread, baseScale);
      return;
    }

    g.clear();
    // Left & right forewings + hindwings
    for (const side of [-1, 1]) {
      // Forewing
      g.moveTo(0, -1)
        .bezierCurveTo(
          side * 12 * wingSpread,
          -10,
          side * 14 * wingSpread,
          2,
          side * 3 * wingSpread,
          2.5,
        )
        .closePath()
        .fill({ color: pal.primary, alpha: 0.94 });
      g.stroke({ color: pal.rim, alpha: 0.75, width: 1.0 });

      // Hindwing
      g.moveTo(0, 1)
        .bezierCurveTo(
          side * 10 * wingSpread,
          3,
          side * 8 * wingSpread,
          10.5,
          side * 1.2 * wingSpread,
          6.5,
        )
        .closePath()
        .fill({ color: pal.primary, alpha: 0.9 });
      g.stroke({ color: pal.rim, alpha: 0.7, width: 0.9 });

      // Delicate accent spot
      g.circle(side * 6.5 * wingSpread, -2.5, 1.2 * wingSpread).fill({
        color: pal.spot,
        alpha: 0.85,
      });
    }

    // Slender body & antennae
    g.ellipse(0, 1, 1.3, 5.2).fill({ color: 0x201c1a });
    g.moveTo(-0.6, -4).lineTo(-2.4, -7.2).stroke({ color: 0x201c1a, width: 0.75 });
    g.moveTo(0.6, -4).lineTo(2.4, -7.2).stroke({ color: 0x201c1a, width: 0.75 });
  }

  destroy(): void {
    this.shadow.destroy();
    this.container.destroy({ children: true });
  }
}

export class ButterflyManager {
  private butterflies: ButterflyEntity[] = [];
  private airborneLayer: Container;
  private width = 1280;
  private height = 720;

  constructor(airborneLayer: Container) {
    this.airborneLayer = airborneLayer;
  }

  resize(width: number, height: number): void {
    this.width = Math.max(320, width);
    this.height = Math.max(240, height);
  }

  setCount(count: number): void {
    const target = Math.max(0, Math.min(10, count));
    const styles: ButterflyStyle[] = ['monarch', 'morpho', 'lemon'];
    while (this.butterflies.length > target) {
      const b = this.butterflies.pop()!;
      this.airborneLayer.removeChild(b.shadow);
      this.airborneLayer.removeChild(b.container);
      b.destroy();
    }
    while (this.butterflies.length < target) {
      const style = styles[this.butterflies.length % styles.length];
      const b = new ButterflyEntity(
        this.width,
        this.height,
        style,
        this.butterflies.length,
      );
      this.airborneLayer.addChild(b.shadow);
      this.airborneLayer.addChild(b.container);
      this.butterflies.push(b);
    }
  }

  update(
    dt: number,
    flowerAnchors: Array<{ x: number; y: number }>,
  ): void {
    for (const b of this.butterflies) {
      b.update(dt, this.width, this.height, flowerAnchors);
    }
  }

  destroy(): void {
    for (const b of this.butterflies) b.destroy();
    this.butterflies = [];
  }
}

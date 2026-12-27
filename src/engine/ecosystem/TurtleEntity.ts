import { Container, Graphics, Sprite } from 'pixi.js';
import { angleDiff, clamp, lerp } from '../utils/random';
import { zenGardenAtlas, type AtlasFrameEntry } from '../assets/ZenGardenAtlas';

const TURTLE_FRAME_IDS = ['turtle-01', 'turtle-02', 'turtle-03', 'turtle-04'] as const;

/**
 * Top-down baby pond turtle swimming gently through the underwater layer.
 * Uses ChatGPT's Zen Garden 1.0 `life.webp` (ART-07) sprites when loaded,
 * with automatic procedural Graphics fallback.
 */
export class TurtleEntity {
  readonly shadowGraphics = new Graphics();
  readonly container = new Container();
  private bodyGraphics = new Graphics();
  private bodySprite: Sprite | null = null;
  private spriteFrame: AtlasFrameEntry | null = null;

  x: number;
  y: number;
  angle: number;
  targetAngle: number;
  speed = 16;
  swimPhase = Math.random() * Math.PI * 2;
  restTimer = 0;
  wanderTimer = 2 + Math.random() * 4;
  scale: number;
  depth = 0.62;
  variantIndex: number;

  constructor(x: number, y: number, scale = 0.92, variantIndex = 0) {
    this.x = x;
    this.y = y;
    this.angle = Math.random() * Math.PI * 2;
    this.targetAngle = this.angle;
    this.scale = scale;
    this.variantIndex = variantIndex;

    const frame = zenGardenAtlas.getFrame(
      TURTLE_FRAME_IDS[Math.abs(variantIndex) % TURTLE_FRAME_IDS.length],
    );
    if (frame) {
      this.spriteFrame = frame;
      const sp = new Sprite(frame.texture);
      sp.anchor.set(frame.anchor[0], frame.anchor[1]);
      this.bodySprite = sp;
      this.container.addChild(sp);
    } else {
      this.container.addChild(this.bodyGraphics);
    }
  }

  update(
    dt: number,
    width: number,
    height: number,
    foodTargets: Array<{ x: number; y: number }> = [],
  ): void {
    this.wanderTimer -= dt;
    if (this.restTimer > 0) {
      this.restTimer -= dt;
      this.speed = lerp(this.speed, 3.5, dt * 3);
      this.swimPhase += dt * 1.4;
    } else {
      let nearestFood: { x: number; y: number } | null = null;
      let nearestDist = 200;
      for (const f of foodTargets) {
        const d = Math.hypot(f.x - this.x, f.y - this.y);
        if (d < nearestDist) {
          nearestDist = d;
          nearestFood = f;
        }
      }

      if (nearestFood) {
        this.targetAngle = Math.atan2(nearestFood.y - this.y, nearestFood.x - this.x);
        this.speed = lerp(this.speed, 28, dt * 2.2);
      } else {
        if (this.wanderTimer <= 0) {
          this.wanderTimer = 3.2 + Math.random() * 4.5;
          if (Math.random() < 0.25) {
            this.restTimer = 2.4 + Math.random() * 3.0;
          } else {
            this.targetAngle = this.angle + (Math.random() - 0.5) * 1.4;
          }
        }
        this.speed = lerp(this.speed, 16, dt * 2);
      }

      const margin = 80;
      let sx = Math.cos(this.targetAngle);
      let sy = Math.sin(this.targetAngle);
      if (this.x < margin) sx += 1.6;
      if (this.x > width - margin) sx -= 1.6;
      if (this.y < margin) sy += 1.6;
      if (this.y > height - margin) sy -= 1.6;
      this.targetAngle = Math.atan2(sy, sx);

      this.swimPhase += dt * (2.6 + this.speed * 0.08);
    }

    const diff = angleDiff(this.angle, this.targetAngle);
    this.angle += clamp(diff, -1.2 * dt, 1.2 * dt);

    this.x = clamp(this.x + Math.cos(this.angle) * this.speed * dt, 26, width - 26);
    this.y = clamp(this.y + Math.sin(this.angle) * this.speed * dt, 26, height - 26);

    this.render();
  }

  private render(): void {
    const g = this.bodyGraphics;
    const s = this.shadowGraphics;
    s.clear();

    const r = 15 * this.scale;
    const row = Math.sin(this.swimPhase) * 0.34;

    // Offset shadow on riverbed
    s.position.set(this.x + this.depth * 14, this.y + this.depth * 18);
    s.rotation = this.angle;
    s.ellipse(0, 0, r * 1.38, r * 1.05).fill({ color: 0x031418, alpha: 0.3 });

    if (this.bodySprite && this.spriteFrame) {
      const sway = Math.sin(this.swimPhase * 0.9) * 0.055;
      const baseScale = (50 * this.scale) / Math.max(1, this.spriteFrame.height);
      const bob = 1 + Math.sin(this.swimPhase * 0.8) * 0.02;
      this.container.position.set(this.x, this.y);
      // life.webp turtles face up (-Y); rotate +PI/2 to align with heading (+X)
      this.container.rotation = this.angle + Math.PI / 2 + sway;
      this.bodySprite.scale.set(baseScale * bob, baseScale * (2 - bob));
      return;
    }

    g.clear();
    this.container.position.set(this.x, this.y);
    this.container.rotation = this.angle;

    // Little tail
    g.moveTo(-r * 0.9, 0)
      .lineTo(-r * 1.38, Math.sin(this.swimPhase * 0.7) * 2.2)
      .lineTo(-r * 0.9, 2.5)
      .closePath()
      .fill({ color: 0x4b6e4e });

    // Animated flippers
    this.drawFlipper(g, r * 0.38, -r * 0.65, -0.75 + row, r * 0.72, r * 0.28);
    this.drawFlipper(g, r * 0.38, r * 0.65, 0.75 - row, r * 0.72, r * 0.28);
    this.drawFlipper(g, -r * 0.52, -r * 0.52, -2.1 - row * 0.6, r * 0.54, r * 0.24);
    this.drawFlipper(g, -r * 0.52, r * 0.52, 2.1 + row * 0.6, r * 0.54, r * 0.24);

    // Head peeking out slightly with subtle breathing bob
    const headBob = Math.sin(this.swimPhase * 0.5) * 1.2;
    g.ellipse(r * 1.1 + headBob, 0, r * 0.42, r * 0.29).fill({ color: 0x5c8559 });
    // Eyes
    g.circle(r * 1.28 + headBob, -r * 0.16, 1.4 * this.scale).fill({ color: 0x101715 });
    g.circle(r * 1.28 + headBob, r * 0.16, 1.4 * this.scale).fill({ color: 0x101715 });

    // Shell rim
    g.ellipse(0, 0, r * 1.06, r * 0.84).fill({ color: 0x3b4e38 });
    g.ellipse(0, 0, r * 0.96, r * 0.76).fill({ color: 0x2c4b3a });

    // Layered carapace scutes
    const scuteColor = 0x456e4d;
    const scuteHi = 0x6f9966;
    const centers: Array<[number, number, number, number]> = [
      [r * 0.46, 0, r * 0.28, r * 0.24],
      [0, 0, r * 0.34, r * 0.28],
      [-r * 0.48, 0, r * 0.26, r * 0.22],
      [r * 0.24, -r * 0.42, r * 0.26, r * 0.18],
      [r * 0.24, r * 0.42, r * 0.26, r * 0.18],
      [-r * 0.28, -r * 0.4, r * 0.24, r * 0.18],
      [-r * 0.28, r * 0.4, r * 0.24, r * 0.18],
    ];
    for (const [cx, cy, rx, ry] of centers) {
      g.ellipse(cx, cy, rx, ry).fill({ color: scuteColor, alpha: 0.92 });
      g.stroke({ color: 0x1e3326, alpha: 0.6, width: 1.0 });
      g.ellipse(cx - rx * 0.2, cy - ry * 0.2, rx * 0.42, ry * 0.36).fill({
        color: scuteHi,
        alpha: 0.45,
      });
    }
  }

  private drawFlipper(
    g: Graphics,
    x: number,
    y: number,
    angle: number,
    len: number,
    wid: number,
  ): void {
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const nx = -sin;
    const ny = cos;
    g.moveTo(x, y)
      .quadraticCurveTo(
        x + cos * len * 0.55 + nx * wid,
        y + sin * len * 0.55 + ny * wid,
        x + cos * len,
        y + sin * len,
      )
      .quadraticCurveTo(
        x + cos * len * 0.55 - nx * wid * 0.7,
        y + sin * len * 0.55 - ny * wid * 0.7,
        x,
        y,
      )
      .closePath()
      .fill({ color: 0x557b52 });
  }

  destroy(): void {
    this.shadowGraphics.destroy();
    this.container.destroy({ children: true });
  }
}

export class TurtleManager {
  private turtles: TurtleEntity[] = [];
  private shadowLayer: Container;
  private underwaterLayer: Container;
  private width = 1280;
  private height = 720;

  constructor(shadowLayer: Container, underwaterLayer: Container) {
    this.shadowLayer = shadowLayer;
    this.underwaterLayer = underwaterLayer;
  }

  resize(width: number, height: number): void {
    this.width = Math.max(320, width);
    this.height = Math.max(240, height);
  }

  setCount(count: number): void {
    const target = Math.max(0, Math.min(8, count));
    while (this.turtles.length > target) {
      const t = this.turtles.pop()!;
      this.shadowLayer.removeChild(t.shadowGraphics);
      this.underwaterLayer.removeChild(t.container);
      t.destroy();
    }
    while (this.turtles.length < target) {
      const x = this.width * (0.2 + Math.random() * 0.6);
      const y = this.height * (0.2 + Math.random() * 0.6);
      const turtle = new TurtleEntity(
        x,
        y,
        0.85 + Math.random() * 0.25,
        this.turtles.length,
      );
      this.shadowLayer.addChild(turtle.shadowGraphics);
      this.underwaterLayer.addChild(turtle.container);
      this.turtles.push(turtle);
    }
  }

  getPositions(): Array<{ x: number; y: number }> {
    return this.turtles.map((t) => ({ x: t.x, y: t.y }));
  }

  update(dt: number, foodTargets: Array<{ x: number; y: number }> = []): void {
    for (const t of this.turtles) {
      t.update(dt, this.width, this.height, foodTargets);
    }
  }

  destroy(): void {
    for (const t of this.turtles) t.destroy();
    this.turtles = [];
  }
}

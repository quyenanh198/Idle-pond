import { Container, Graphics, Sprite } from 'pixi.js';
import motion from '../../assets/motion/turtle.json';
import { addPose, decode, getParts, PoseMesh, sample, type Clip } from '../motion/MotionModel';
import { angleDiff, clamp, lerp } from '../utils/random';
import { zenGardenAtlas, type AtlasFrameEntry } from '../assets/ZenGardenAtlas';

const TURTLE_FRAME_IDS = ['turtle-01', 'turtle-02', 'turtle-03', 'turtle-04'] as const;

const clip = (name: 'swim' | 'float' | 'look'): Clip => ({
  frames: motion.clips[name].frames,
  values: decode(motion.clips[name].data, motion.scale),
});
const swim = clip('swim');
const float = clip('float');
/** What turning the head to the left adds to the resting pose. */
const look = clip('look').values.map((v, i) => v - float.values[i]);
/** Points on screen travelled in one paddling cycle, for a turtle of scale 1. */
const STRIDE = 24;
/** Units of the model (100 pixels of the painting) to points on screen. */
const SIZE = 50 / 3.12;

/**
 * Top-down baby pond turtle swimming gently through the underwater layer. Its legs, head and shell play the model
 * made in Blender (`blender/turtle.py`); without it, the Zen Garden `life.webp` (ART-07) still, then plain Graphics.
 */
export class TurtleEntity {
  readonly shadowGraphics = new Container();
  private shadowShape = new Graphics();
  private model: PoseMesh | null = null;
  private readonly resting = new Float32Array(motion.side.length * 2);
  /** How hard each side paddles. */
  private leftEffort = 1;
  private rightEffort = 1;
  private turnVelocity = 0;
  private idlePhase = Math.random();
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

    this.shadowGraphics.addChild(this.shadowShape);
    const parts = getParts();
    if (parts) {
      this.model = new PoseMesh(parts, motion.uvs[Math.abs(variantIndex) % motion.uvs.length], motion.triangles);
      this.container.addChild(this.model.mesh);
      this.shadowGraphics.addChild(this.model.createShadow(0x031418));
      return;
    }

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
      this.speed = lerp(this.speed, 2.5, dt * 1.1);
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

      // One cycle of the legs carries the turtle one stride.
      this.swimPhase += dt * Math.PI * 2 * clamp(this.speed / (STRIDE * this.scale), 0.35, 1.3);
    }

    const diff = angleDiff(this.angle, this.targetAngle);
    const wantedTurn = this.restTimer > 0 ? 0 : clamp(diff * 1.6, -0.95, 0.95);
    this.turnVelocity += (wantedTurn - this.turnVelocity) * (1 - Math.exp(-dt * 2.6));
    this.angle += this.turnVelocity * dt;

    // To turn, the outer legs do the work.
    const effort = this.restTimer > 0 ? 0 : clamp(this.speed / 14, 0.4, 1);
    const turn = clamp(this.turnVelocity / 0.9, -1, 1); // to the right when positive
    const follow = 1 - Math.exp(-dt * 2.8);
    this.leftEffort += (effort * (1 - Math.max(0, -turn) * 0.75) - this.leftEffort) * follow;
    this.rightEffort += (effort * (1 - Math.max(0, turn) * 0.75) - this.rightEffort) * follow;
    this.idlePhase += dt * 0.32;

    // Each push of the legs carries it forward, then it slows.
    const drive = Math.max(this.leftEffort, this.rightEffort);
    const pace = this.speed * lerp(1, sample(motion.surge, this.swimPhase / (Math.PI * 2)), drive * 0.8);
    this.x = clamp(this.x + Math.cos(this.angle) * pace * dt, 26, width - 26);
    this.y = clamp(this.y + Math.sin(this.angle) * pace * dt, 26, height - 26);

    this.render();
  }

  private renderModel(model: PoseMesh): void {
    const out = model.positions;
    const rest = this.resting;
    const size = SIZE * this.scale;
    out.fill(0);
    rest.fill(0);
    addPose(out, swim, this.swimPhase / (Math.PI * 2), 1);
    addPose(rest, float, this.idlePhase, 1);
    const turn = clamp(-this.turnVelocity / 0.9, -1, 1);
    for (let i = 0; i < motion.side.length; i++) {
      const paddle = lerp(this.leftEffort, this.rightEffort, motion.side[i]);
      const forward = lerp(rest[i * 2], out[i * 2], paddle) + look[i * 2] * Math.abs(turn);
      const left = lerp(rest[i * 2 + 1], out[i * 2 + 1], paddle) + look[i * 2 + 1] * turn;
      out[i * 2] = forward * size;
      out[i * 2 + 1] = -left * size;
    }
    model.commit();
    this.container.position.set(this.x, this.y);
    this.container.rotation = this.angle;
    this.shadowGraphics.position.set(this.x + this.depth * 14, this.y + this.depth * 18);
    this.shadowGraphics.rotation = this.angle;
    this.shadowGraphics.alpha = 0.34;
  }

  private render(): void {
    if (this.model) {
      this.renderModel(this.model);
      return;
    }
    const g = this.bodyGraphics;
    const s = this.shadowShape;
    s.clear();

    const r = 15 * this.scale;
    const row = Math.sin(this.swimPhase) * 0.34;

    // Offset shadow on riverbed
    this.shadowGraphics.position.set(this.x + this.depth * 14, this.y + this.depth * 18);
    this.shadowGraphics.rotation = this.angle;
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
    this.shadowGraphics.destroy({ children: true });
    this.container.destroy({ children: true });
    this.model?.destroyGeometry();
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

  getEntities(): TurtleEntity[] {
    return this.turtles;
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

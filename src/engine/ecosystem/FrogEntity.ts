import { Container, Graphics, Sprite } from 'pixi.js';
import type { LotusPadAnchor } from './LotusLayer';
import motion from '../../assets/motion/frog.json';
import { addPose, decode, getParts, PoseMesh, sample, type Clip } from '../motion/MotionModel';
import { angleDiff, clamp, lerp } from '../utils/random';
import { zenGardenAtlas, type AtlasFrameEntry } from '../assets/ZenGardenAtlas';

type FrogState = 'sitting' | 'aiming' | 'leaping' | 'swimming';
const FROG_FRAME_IDS = ['frog-01', 'frog-02', 'frog-03', 'frog-04'] as const;

const clip = (name: 'sit' | 'leap' | 'swim'): Clip => ({
  frames: motion.clips[name].frames,
  values: decode(motion.clips[name].data, motion.scale),
});
const sit = clip('sit');
const leap = clip('leap');
const swim = clip('swim');
/** Units of the model (100 pixels of the painting) to points on screen. */
const SIZE = 28 / 2.7;
/** Points travelled in one swimming kick. */
const STRIDE = 46;
const SWIM_SPEED = 34;
/** The part of the leap spent off the ground. */
const TAKEOFF = 0.18;
const LANDING = 0.86;
/** Where a dive leaves the leap: legs straight, arms laid back. */
const DIVE_POSE = 0.4;

const blend = new Float32Array(motion.uvs[0].length);

/**
 * Interactive pond frog sitting on a lily pad. Clicking a frog makes it turn, leap into the water with a splash,
 * swim to another lily pad and jump onto it. Its body and legs play the model made in Blender (`blender/frog.py`);
 * without it, the Zen Garden `life.webp` (ART-07) still, then plain Graphics.
 */
export class FrogEntity {
  readonly container = new Container();
  private shadow = new Graphics();
  private body = new Graphics();
  private bodySprite: Sprite | null = null;
  private model: PoseMesh | null = null;
  private modelShadow: Container | null = null;
  private targetAngle = 0;
  private aimTimer = 0;
  private leapTime = 0.6;
  private leapToPad = false;
  private swimPhase = 0;
  /** 1 just after a change of movement, falling to 0 as the new one takes over. */
  private changing = 0;
  private readonly held = new Float32Array(motion.uvs[0].length);
  private spriteFrame: AtlasFrameEntry | null = null;

  state: FrogState = 'sitting';
  padId = -1;
  x = 0;
  y = 0;
  angle = Math.random() * Math.PI * 2;
  jumpProgress = 0;
  jumpFromX = 0;
  jumpFromY = 0;
  jumpToX = 0;
  jumpToY = 0;
  swimTimer = 0;
  rippleTimer = 0;
  breathPhase = Math.random() * Math.PI * 2;
  blinkTimer = 2 + Math.random() * 4;
  autoHopTimer = 25 + Math.random() * 45;

  constructor(pad?: LotusPadAnchor, variantIndex = 0) {
    if (pad) {
      this.padId = pad.id;
      this.x = pad.x + Math.cos(this.angle) * pad.radius * 0.28;
      this.y = pad.y + Math.sin(this.angle) * pad.radius * 0.28;
    }

    const parts = getParts();
    if (parts) {
      this.model = new PoseMesh(parts, motion.uvs[Math.abs(variantIndex) % motion.uvs.length], motion.triangles);
      this.modelShadow = this.model.createShadow(0x051c16);
      this.container.addChild(this.modelShadow, this.model.mesh);
      return;
    }

    const frame = zenGardenAtlas.getFrame(
      FROG_FRAME_IDS[Math.abs(variantIndex) % FROG_FRAME_IDS.length],
    );
    if (frame) {
      this.spriteFrame = frame;
      this.container.addChild(this.shadow);
      const sp = new Sprite(frame.texture);
      sp.anchor.set(frame.anchor[0], frame.anchor[1]);
      this.bodySprite = sp;
      this.container.addChild(sp);
    } else {
      this.container.addChild(this.body);
    }
  }

  containsPoint(px: number, py: number): boolean {
    if (this.state !== 'sitting') return false;
    return Math.hypot(px - this.x, py - this.y) <= 22;
  }

  triggerLeap(
    width: number,
    height: number,
    pads: LotusPadAnchor[],
    onSplash?: (x: number, y: number, strength: number) => void,
  ): void {
    if (this.state !== 'sitting') return;

    // Pick a nearby open water target
    const dir = Math.atan2(height * 0.5 - this.y, width * 0.5 - this.x) + (Math.random() - 0.5) * 1.1;
    const dist = 110 + Math.random() * 90;
    this.jumpToX = Math.max(80, Math.min(width - 80, this.x + Math.cos(dir) * dist));
    this.jumpToY = Math.max(80, Math.min(height - 80, this.y + Math.sin(dir) * dist));
    this.targetAngle = Math.atan2(this.jumpToY - this.y, this.jumpToX - this.x);
    this.leapToPad = false;
    this.state = 'aiming';
    this.aimTimer = 0.12 + Math.abs(angleDiff(this.angle, this.targetAngle)) / 7;

    // Light takeoff ripple on pad edge
    onSplash?.(this.x, this.y, 0.55);
    void pads;
  }

  private startLeap(): void {
    this.state = 'leaping';
    this.jumpProgress = 0;
    this.jumpFromX = this.x;
    this.jumpFromY = this.y;
    this.leapTime = 0.42 + Math.hypot(this.jumpToX - this.x, this.jumpToY - this.y) / 520;
    this.change();
  }

  /** Keeps the present pose to blend out of while the next movement takes over. */
  private change(): void {
    if (this.model) this.held.set(this.model.positions);
    this.changing = 1;
  }

  private seat(pad: LotusPadAnchor): { x: number; y: number } {
    return {
      x: pad.x + Math.cos(this.angle + 0.5) * pad.radius * 0.25,
      y: pad.y + Math.sin(this.angle + 0.5) * pad.radius * 0.25,
    };
  }

  update(
    dt: number,
    width: number,
    height: number,
    pads: LotusPadAnchor[],
    onSplash?: (x: number, y: number, strength: number) => void,
    taken: ReadonlySet<number> = new Set(),
  ): void {
    this.changing = Math.max(0, this.changing - dt * 5);
    this.breathPhase += dt * 1.5;
    this.blinkTimer -= dt;
    if (this.blinkTimer < -0.18) {
      this.blinkTimer = 3 + Math.random() * 4.5;
    }

    if (this.state === 'sitting') {
      const pad = pads.find((p) => p.id === this.padId) ?? pads[0];
      if (pad) {
        this.padId = pad.id;
        const seat = this.seat(pad);
        this.x = lerp(this.x, seat.x, dt * 8);
        this.y = lerp(this.y, seat.y, dt * 8);
      }

      this.autoHopTimer -= dt;
      if (this.autoHopTimer <= 0) {
        this.autoHopTimer = 40 + Math.random() * 50;
        this.triggerLeap(width, height, pads, onSplash);
      }
    } else if (this.state === 'aiming') {
      this.angle += angleDiff(this.angle, this.targetAngle) * (1 - Math.exp(-dt * 9));
      this.aimTimer -= dt;
      if (this.aimTimer <= 0) this.startLeap();
    } else if (this.state === 'leaping') {
      this.jumpProgress += dt / this.leapTime;
      const pad = this.leapToPad ? pads.find((p) => p.id === this.padId) : undefined;
      if (pad) {
        const seat = this.seat(pad);
        this.jumpToX = seat.x;
        this.jumpToY = seat.y;
      }
      this.angle += angleDiff(this.angle, this.targetAngle) * (1 - Math.exp(-dt * 12));
      // Off the ground nothing pushes or slows it, so it covers the distance at an even pace.
      const air = clamp((this.jumpProgress - TAKEOFF) / (LANDING - TAKEOFF), 0, 1);
      this.x = lerp(this.jumpFromX, this.jumpToX, air);
      this.y = lerp(this.jumpFromY, this.jumpToY, air);
      if (this.leapToPad ? this.jumpProgress >= 1 : air >= 1) {
        if (this.leapToPad) {
          this.state = 'sitting';
          this.autoHopTimer = 40 + Math.random() * 50;
          onSplash?.(this.x, this.y, 0.55);
        } else {
          this.state = 'swimming';
          this.swimPhase = 0.36; // the dive carries on as a glide
          this.swimTimer = 1 + Math.random() * 1.5;
          this.rippleTimer = 0.2;
          onSplash?.(this.x, this.y, 1.35);
        }
        this.change();
      }
    } else if (this.state === 'swimming') {
      this.swimTimer -= dt;
      this.rippleTimer -= dt;

      // Swim to the nearest lily pad nobody sits on
      let targetPad: LotusPadAnchor | undefined;
      let best = Infinity;
      for (const p of pads) {
        const d = Math.hypot(p.x - this.x, p.y - this.y) + (p.id === this.padId || taken.has(p.id) ? 1e5 : 0) + (p.hasFlower ? 1e4 : 0);
        if (d < best) {
          best = d;
          targetPad = p;
        }
      }
      if (targetPad) {
        const dx = targetPad.x - this.x;
        const dy = targetPad.y - this.y;
        const dist = Math.hypot(dx, dy);
        this.targetAngle = Math.atan2(dy, dx);
        const diff = angleDiff(this.angle, this.targetAngle);
        this.angle += diff * (1 - Math.exp(-dt * 2.6));
        this.swimPhase += (dt * SWIM_SPEED) / STRIDE;
        // Slower while it is still coming round, so it never circles the pad.
        const pace = SWIM_SPEED * sample(motion.surge, this.swimPhase) * (1 - 0.6 * Math.min(1, Math.abs(diff) / 1.4));
        this.x += Math.cos(this.angle) * pace * dt;
        this.y += Math.sin(this.angle) * pace * dt;

        if (this.rippleTimer <= 0) {
          this.rippleTimer = 0.36;
          onSplash?.(this.x, this.y, 0.45);
        }

        if (this.swimTimer <= 0 && dist < targetPad.radius + 34 && Math.abs(diff) < 0.6) {
          this.padId = targetPad.id;
          this.leapToPad = true;
          this.jumpToX = targetPad.x;
          this.jumpToY = targetPad.y;
          this.startLeap();
        }
      }
    }

    this.render();
  }

  private renderModel(model: PoseMesh): void {
    const out = model.positions;
    blend.fill(0);
    let height = 0;
    if (this.state === 'leaping') {
      const t = this.leapToPad ? this.jumpProgress : Math.min(this.jumpProgress, DIVE_POSE);
      addPose(blend, leap, t, 1, false);
      const air = clamp((this.jumpProgress - TAKEOFF) / (LANDING - TAKEOFF), 0, 1);
      height = 4 * air * (1 - air);
    } else if (this.state === 'swimming') {
      addPose(blend, swim, this.swimPhase, 1);
    } else {
      addPose(blend, sit, this.breathPhase / (Math.PI * 2), 1);
    }
    const old = this.changing * this.changing * (3 - 2 * this.changing);
    for (let i = 0; i < out.length; i += 2) {
      out[i] = lerp(blend[i] * SIZE, this.held[i], old);
      out[i + 1] = lerp(-blend[i + 1] * SIZE, this.held[i + 1], old);
    }
    model.commit();

    const scale = 1 + height * 0.34;
    this.container.position.set(this.x, this.y);
    this.container.rotation = this.angle;
    this.container.scale.set(scale);
    const swimming = this.state === 'swimming';
    model.mesh.alpha = swimming ? lerp(0.82, 1, old) : 1;

    // The shadow stays on the water while the frog rises from it.
    const shadow = this.modelShadow!;
    const offX = (1.5 + height * 13) / scale;
    const offY = (2.5 + height * 19) / scale;
    const cos = Math.cos(this.angle);
    const sin = Math.sin(this.angle);
    shadow.position.set(offX * cos + offY * sin, offY * cos - offX * sin);
    shadow.scale.set(1 / scale);
    shadow.alpha = 0.36 - height * 0.16;
  }

  private render(): void {
    if (this.model) {
      this.renderModel(this.model);
      return;
    }
    const g = this.body;
    const arcScale =
      this.state === 'leaping' ? 1 + Math.sin(this.jumpProgress * Math.PI) * 0.45 : 1;
    const isSwimming = this.state === 'swimming';
    const isBlinking = this.blinkTimer <= 0;

    if (this.bodySprite && this.spriteFrame) {
      this.container.position.set(this.x, this.y);
      // life.webp frogs face up (-Y); rotate +PI/2 to align with heading (+X)
      this.container.rotation = this.angle + Math.PI / 2;
      this.container.scale.set(arcScale);
      this.container.alpha = isSwimming ? 0.88 : 1;

      const sOff = this.state === 'leaping' ? 10 : 3;
      this.shadow.clear();
      this.shadow.ellipse(0, sOff, 11, 10).fill({ color: 0x051c16, alpha: 0.3 });

      const baseScale = 28 / Math.max(1, this.spriteFrame.height);
      const breath = this.state === 'sitting' ? Math.sin(this.breathPhase) * 0.045 : 0;
      const leapStretch = this.state === 'leaping' ? 1.09 : 1;
      this.bodySprite.scale.set(
        baseScale * (1 + breath) / Math.sqrt(leapStretch),
        baseScale * (1 - breath * 0.5) * leapStretch,
      );
      return;
    }

    g.clear();
    this.container.position.set(this.x, this.y);
    this.container.rotation = this.angle;
    this.container.scale.set(arcScale);
    this.container.alpha = isSwimming ? 0.85 : 1;

    // Grounded soft shadow (offsets more during leap!)
    const sOff = this.state === 'leaping' ? 10 : 2.5;
    g.ellipse(-1, sOff, 10, 8.5).fill({ color: 0x051c16, alpha: 0.3 });

    // Hind legs (extended when leaping/swimming, folded when sitting)
    if (this.state === 'sitting') {
      g.ellipse(-4.5, -7.2, 5.2, 2.8).fill({ color: 0x3b7a40 });
      g.ellipse(-4.5, 7.2, 5.2, 2.8).fill({ color: 0x3b7a40 });
    } else {
      const stretch = 11;
      g.moveTo(-4, -5).lineTo(-stretch - 4, -9).lineTo(-stretch, -3).closePath().fill({ color: 0x3b7a40 });
      g.moveTo(-4, 5).lineTo(-stretch - 4, 9).lineTo(-stretch, 3).closePath().fill({ color: 0x3b7a40 });
    }

    // Front little arms
    g.ellipse(4.5, -6.5, 3.2, 1.8).fill({ color: 0x4c914e });
    g.ellipse(4.5, 6.5, 3.2, 1.8).fill({ color: 0x4c914e });

    // Breathing plump torso
    const breath = this.state === 'sitting' ? Math.sin(this.breathPhase) * 0.65 : 0;
    g.ellipse(0, 0, 8.5, 6.8 + breath * 0.5).fill({ color: 0x4f9c4e });
    g.ellipse(0.5, 0, 5.8, 4.4 + breath * 0.3).fill({ color: 0x6ec05f });

    // Subtle darker dorsal spots
    g.circle(-2.4, -2.1, 1.5).fill({ color: 0x2f6934, alpha: 0.65 });
    g.circle(-2.4, 2.2, 1.4).fill({ color: 0x2f6934, alpha: 0.65 });
    g.circle(1.2, 0, 1.2).fill({ color: 0x2f6934, alpha: 0.55 });

    // Bulging golden eyes
    g.circle(6.2, -3.5, 2.2).fill({ color: 0x63b357 });
    g.circle(6.2, 3.5, 2.2).fill({ color: 0x63b357 });
    if (!isBlinking) {
      g.circle(6.8, -3.5, 1.35).fill({ color: 0xf4cf56 });
      g.circle(6.8, 3.5, 1.35).fill({ color: 0xf4cf56 });
      g.circle(7.1, -3.5, 0.72).fill({ color: 0x101815 });
      g.circle(7.1, 3.5, 0.72).fill({ color: 0x101815 });
    } else {
      g.moveTo(5.6, -3.5).lineTo(7.8, -3.5).stroke({ color: 0x2b592c, width: 1.2 });
      g.moveTo(5.6, 3.5).lineTo(7.8, 3.5).stroke({ color: 0x2b592c, width: 1.2 });
    }
  }

  destroy(): void {
    this.container.destroy({ children: true });
    this.model?.destroyGeometry();
  }
}

export class FrogManager {
  private frogs: FrogEntity[] = [];
  private perchLayer: Container;
  /** Under the pads. */
  private swimmingLayer: Container;
  private width = 1280;
  private height = 720;

  constructor(perchLayer: Container, swimmingLayer: Container) {
    this.perchLayer = perchLayer;
    this.swimmingLayer = swimmingLayer;
  }

  getEntities(): FrogEntity[] {
    return this.frogs;
  }

  resize(width: number, height: number): void {
    this.width = Math.max(320, width);
    this.height = Math.max(240, height);
  }

  setCount(count: number, pads: LotusPadAnchor[]): void {
    const target = Math.max(0, Math.min(8, count));
    while (this.frogs.length > target) {
      const f = this.frogs.pop()!;
      f.container.removeFromParent();
      f.destroy();
    }
    while (this.frogs.length < target) {
      const used = new Set(this.frogs.map((f) => f.padId));
      const pad = pads.find((p) => !used.has(p.id) && !p.hasFlower) ?? pads[this.frogs.length % Math.max(1, pads.length)];
      const frog = new FrogEntity(pad, this.frogs.length);
      this.perchLayer.addChild(frog.container);
      this.frogs.push(frog);
    }
  }

  /**
   * Immediately snaps sitting frogs onto updated lily pad anchors after resize/orientation change.
   */
  snapSittingToPads(pads: LotusPadAnchor[]): void {
    if (pads.length === 0) return;
    for (const f of this.frogs) {
      if (f.state !== 'sitting') continue;
      const pad = pads.find((p) => p.id === f.padId) ?? pads[0];
      f.padId = pad.id;
      f.x = pad.x + Math.cos(f.angle + 0.5) * pad.radius * 0.25;
      f.y = pad.y + Math.sin(f.angle + 0.5) * pad.radius * 0.25;
      f.container.position.set(f.x, f.y);
    }
  }

  tryClickFrog(
    x: number,
    y: number,
    pads: LotusPadAnchor[],
    onSplash?: (x: number, y: number, strength: number) => void,
  ): boolean {
    for (const f of this.frogs) {
      if (f.containsPoint(x, y)) {
        f.triggerLeap(this.width, this.height, pads, onSplash);
        return true;
      }
    }
    return false;
  }

  update(
    dt: number,
    pads: LotusPadAnchor[],
    onSplash?: (x: number, y: number, strength: number) => void,
  ): void {
    for (const f of this.frogs) {
      const taken = new Set(this.frogs.filter((other) => other !== f && other.state !== 'swimming').map((other) => other.padId));
      f.update(dt, this.width, this.height, pads, onSplash, taken);
      // A swimming frog passes under the pads; one that sits or jumps is above them.
      const layer = f.state === 'swimming' ? this.swimmingLayer : this.perchLayer;
      if (f.container.parent !== layer) layer.addChild(f.container);
    }
  }

  destroy(): void {
    for (const f of this.frogs) f.destroy();
    this.frogs = [];
  }
}

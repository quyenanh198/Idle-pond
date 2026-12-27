import { Container, Graphics } from 'pixi.js';
import type { LotusPadAnchor } from './LotusLayer';
import { lerp } from '../utils/random';

type FrogState = 'sitting' | 'leaping' | 'swimming';

/**
 * Interactive pond frog sitting on a lily pad.
 * Clicking a frog makes it leap into the water with a splash ripple,
 * swim briefly, and hop onto another lily pad.
 */
export class FrogEntity {
  readonly container = new Container();
  private body = new Graphics();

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
  autoHopTimer = 14 + Math.random() * 14;

  constructor(pad?: LotusPadAnchor) {
    if (pad) {
      this.padId = pad.id;
      this.x = pad.x + Math.cos(this.angle) * pad.radius * 0.28;
      this.y = pad.y + Math.sin(this.angle) * pad.radius * 0.28;
    }
    this.container.addChild(this.body);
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
    this.state = 'leaping';
    this.jumpProgress = 0;
    this.jumpFromX = this.x;
    this.jumpFromY = this.y;

    // Pick a nearby open water target
    const dir = Math.atan2(height * 0.5 - this.y, width * 0.5 - this.x) + (Math.random() - 0.5) * 1.1;
    const dist = 110 + Math.random() * 90;
    this.jumpToX = Math.max(80, Math.min(width - 80, this.x + Math.cos(dir) * dist));
    this.jumpToY = Math.max(80, Math.min(height - 80, this.y + Math.sin(dir) * dist));
    this.angle = Math.atan2(this.jumpToY - this.jumpFromY, this.jumpToX - this.jumpFromX);

    // Light takeoff ripple on pad edge
    onSplash?.(this.x, this.y, 0.55);
    void pads;
  }

  update(
    dt: number,
    width: number,
    height: number,
    pads: LotusPadAnchor[],
    onSplash?: (x: number, y: number, strength: number) => void,
  ): void {
    this.breathPhase += dt * 2.4;
    this.blinkTimer -= dt;
    if (this.blinkTimer < -0.18) {
      this.blinkTimer = 3 + Math.random() * 4.5;
    }

    if (this.state === 'sitting') {
      const pad = pads.find((p) => p.id === this.padId) ?? pads[0];
      if (pad) {
        this.padId = pad.id;
        this.x = lerp(this.x, pad.x + Math.cos(this.angle + 0.5) * pad.radius * 0.25, dt * 8);
        this.y = lerp(this.y, pad.y + Math.sin(this.angle + 0.5) * pad.radius * 0.25, dt * 8);
      }

      this.autoHopTimer -= dt;
      if (this.autoHopTimer <= 0) {
        this.autoHopTimer = 18 + Math.random() * 18;
        this.triggerLeap(width, height, pads, onSplash);
      }
    } else if (this.state === 'leaping') {
      this.jumpProgress += dt * 2.1;
      const t = Math.min(1, this.jumpProgress);
      this.x = lerp(this.jumpFromX, this.jumpToX, t);
      this.y = lerp(this.jumpFromY, this.jumpToY, t);
      if (t >= 1) {
        this.state = 'swimming';
        this.swimTimer = 2.6 + Math.random() * 2.0;
        this.rippleTimer = 0.2;
        onSplash?.(this.x, this.y, 1.35);
      }
    } else if (this.state === 'swimming') {
      this.swimTimer -= dt;
      this.rippleTimer -= dt;

      // Swim gracefully toward a chosen lily pad
      const targetPad =
        pads.find((p) => p.id !== this.padId) ?? pads[0];
      if (targetPad) {
        const dx = targetPad.x - this.x;
        const dy = targetPad.y - this.y;
        const dist = Math.hypot(dx, dy);
        this.angle = Math.atan2(dy, dx);
        const swimSpeed = 52;
        this.x += (dx / Math.max(1, dist)) * swimSpeed * dt;
        this.y += (dy / Math.max(1, dist)) * swimSpeed * dt;

        if (this.rippleTimer <= 0) {
          this.rippleTimer = 0.36;
          onSplash?.(this.x, this.y, 0.45);
        }

        if (dist < targetPad.radius + 14 || this.swimTimer <= 0) {
          this.padId = targetPad.id;
          this.x = targetPad.x;
          this.y = targetPad.y;
          this.state = 'sitting';
          this.autoHopTimer = 16 + Math.random() * 16;
          onSplash?.(targetPad.x, targetPad.y, 0.55);
        }
      }
    }

    this.render();
  }

  private render(): void {
    const g = this.body;
    g.clear();

    const arcScale =
      this.state === 'leaping' ? 1 + Math.sin(this.jumpProgress * Math.PI) * 0.45 : 1;
    const isSwimming = this.state === 'swimming';
    const isBlinking = this.blinkTimer <= 0;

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
  }
}

export class FrogManager {
  private frogs: FrogEntity[] = [];
  private floatingLayer: Container;
  private width = 1280;
  private height = 720;

  constructor(floatingLayer: Container) {
    this.floatingLayer = floatingLayer;
  }

  resize(width: number, height: number): void {
    this.width = Math.max(320, width);
    this.height = Math.max(240, height);
  }

  setCount(count: number, pads: LotusPadAnchor[]): void {
    const target = Math.max(0, Math.min(8, count));
    while (this.frogs.length > target) {
      const f = this.frogs.pop()!;
      this.floatingLayer.removeChild(f.container);
      f.destroy();
    }
    while (this.frogs.length < target) {
      const used = new Set(this.frogs.map((f) => f.padId));
      const pad = pads.find((p) => !used.has(p.id) && !p.hasFlower) ?? pads[this.frogs.length % Math.max(1, pads.length)];
      const frog = new FrogEntity(pad);
      this.floatingLayer.addChild(frog.container);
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
      f.update(dt, this.width, this.height, pads, onSplash);
    }
  }

  destroy(): void {
    for (const f of this.frogs) f.destroy();
    this.frogs = [];
  }
}

import { Container, Graphics, Text } from 'pixi.js';

interface Pellet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  life: number;
  bobPhase: number;
  gfx: Graphics;
}

interface FloatingDewText {
  x: number;
  y: number;
  vy: number;
  life: number;
  maxLife: number;
  text: Text;
}

const MAX_PELLETS = 45;

/**
 * Manages floating koi food pellets and subtle ascending "+dew" sparkle popups.
 */
export class FoodManager {
  private floatingLayer: Container;
  private pellets: Pellet[] = [];
  private popups: FloatingDewText[] = [];

  constructor(floatingLayer: Container) {
    this.floatingLayer = floatingLayer;
  }

  dropPellet(x: number, y: number): boolean {
    if (this.pellets.length >= MAX_PELLETS) {
      const oldest = this.pellets.shift()!;
      this.floatingLayer.removeChild(oldest.gfx);
      oldest.gfx.destroy();
    }

    const r = 3.2 + Math.random() * 1.4;
    const gfx = new Graphics();
    gfx.circle(1, 1.5, r).fill({ color: 0x051a1d, alpha: 0.3 });
    gfx.circle(0, 0, r).fill({ color: 0xc98b44, alpha: 0.96 });
    gfx.circle(-r * 0.28, -r * 0.28, r * 0.38).fill({ color: 0xf4cf88, alpha: 0.85 });
    gfx.position.set(x, y);
    this.floatingLayer.addChild(gfx);

    this.pellets.push({
      x,
      y,
      vx: (Math.random() - 0.5) * 10,
      vy: (Math.random() - 0.5) * 10,
      radius: r,
      life: 24,
      bobPhase: Math.random() * Math.PI * 2,
      gfx,
    });
    return true;
  }

  getTargets(): Array<{ x: number; y: number }> {
    return this.pellets.map((p) => ({ x: p.x, y: p.y }));
  }

  spawnDewPopup(x: number, y: number, amount: number): void {
    const label = new Text({
      text: `+${amount} 💧`,
      style: {
        fontFamily: 'Inter, system-ui, sans-serif',
        fontSize: 13,
        fontWeight: '600',
        fill: '#d6fff4',
        dropShadow: {
          color: '#052229',
          alpha: 0.75,
          blur: 4,
          distance: 1,
        },
      },
    });
    label.anchor.set(0.5);
    label.position.set(x, y - 10);
    this.floatingLayer.addChild(label);

    this.popups.push({
      x,
      y: y - 10,
      vy: -28,
      life: 1.45,
      maxLife: 1.45,
      text: label,
    });
  }

  update(
    dt: number,
    koiPositions: Array<{ id: string; x: number; y: number }>,
    turtlePositions: Array<{ x: number; y: number }>,
    onKoiEat?: (koiId: string, x: number, y: number) => void,
    onTurtleEat?: (x: number, y: number) => void,
  ): void {
    // Update pellets
    for (let i = this.pellets.length - 1; i >= 0; i--) {
      const p = this.pellets[i];
      p.life -= dt;
      p.bobPhase += dt * 3.0;
      p.vx *= Math.pow(0.25, dt);
      p.vy *= Math.pow(0.25, dt);
      p.x += p.vx * dt;
      p.y += p.vy * dt;

      const bob = 1 + Math.sin(p.bobPhase) * 0.08;
      p.gfx.position.set(p.x, p.y);
      p.gfx.scale.set(bob);
      p.gfx.alpha = p.life < 3 ? Math.max(0, p.life / 3) : 1;

      if (p.life <= 0) {
        this.floatingLayer.removeChild(p.gfx);
        p.gfx.destroy();
        this.pellets.splice(i, 1);
        continue;
      }

      // Check koi eating
      let eaten = false;
      for (const k of koiPositions) {
        if (Math.hypot(k.x - p.x, k.y - p.y) < 24) {
          onKoiEat?.(k.id, p.x, p.y);
          eaten = true;
          break;
        }
      }
      if (!eaten) {
        for (const t of turtlePositions) {
          if (Math.hypot(t.x - p.x, t.y - p.y) < 22) {
            onTurtleEat?.(p.x, p.y);
            eaten = true;
            break;
          }
        }
      }

      if (eaten) {
        this.floatingLayer.removeChild(p.gfx);
        p.gfx.destroy();
        this.pellets.splice(i, 1);
      }
    }

    // Update floating dew popups
    for (let i = this.popups.length - 1; i >= 0; i--) {
      const pop = this.popups[i];
      pop.life -= dt;
      pop.y += pop.vy * dt;
      pop.vy *= Math.pow(0.65, dt);
      pop.text.position.set(pop.x, pop.y);
      pop.text.alpha = Math.min(1, (pop.life / pop.maxLife) * 1.6);

      if (pop.life <= 0) {
        this.floatingLayer.removeChild(pop.text);
        pop.text.destroy();
        this.popups.splice(i, 1);
      }
    }
  }

  destroy(): void {
    for (const p of this.pellets) p.gfx.destroy();
    for (const pop of this.popups) pop.text.destroy();
    this.pellets = [];
    this.popups = [];
  }
}

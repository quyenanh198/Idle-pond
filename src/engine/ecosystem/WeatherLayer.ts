import { Container, Graphics } from 'pixi.js';
import type { TimeOfDay, WeatherMode } from '../types';
import { lerp } from '../utils/random';

interface RainDrop {
  x: number;
  y: number;
  len: number;
  speed: number;
}

interface Firefly {
  x: number;
  y: number;
  vx: number;
  vy: number;
  phase: number;
  radius: number;
}

/**
 * Airborne weather & atmosphere effects:
 * - Gentle angled rain streaks spawning surface ripples when weather === 'rain'
 * - Glowing drifting fireflies when timeOfDay === 'night'
 */
export class WeatherLayer {
  private airborneLayer: Container;
  private rainGfx = new Graphics();
  private fireflyGfx = new Graphics();

  private width = 1280;
  private height = 720;
  private weather: WeatherMode = 'clear';
  private timeOfDay: TimeOfDay = 'noon';

  private drops: RainDrop[] = [];
  private fireflies: Firefly[] = [];
  private rainRippleTimer = 0;
  private rainAlpha = 0;
  private fireflyAlpha = 0;
  private elapsed = 0;

  constructor(airborneLayer: Container) {
    this.airborneLayer = airborneLayer;
    this.fireflyGfx.blendMode = 'add';
    this.airborneLayer.addChild(this.rainGfx, this.fireflyGfx);
    this.initParticles();
  }

  private initParticles(): void {
    this.drops = [];
    for (let i = 0; i < 110; i++) {
      this.drops.push({
        x: Math.random() * this.width,
        y: Math.random() * this.height,
        len: 14 + Math.random() * 16,
        speed: 480 + Math.random() * 220,
      });
    }

    this.fireflies = [];
    for (let i = 0; i < 24; i++) {
      this.fireflies.push({
        x: Math.random() * this.width,
        y: Math.random() * this.height,
        vx: (Math.random() - 0.5) * 18,
        vy: (Math.random() - 0.5) * 18,
        phase: Math.random() * Math.PI * 2,
        radius: 2 + Math.random() * 1.6,
      });
    }
  }

  resize(width: number, height: number): void {
    this.width = Math.max(320, width);
    this.height = Math.max(240, height);
  }

  setWeather(weather: WeatherMode): void {
    this.weather = weather;
  }

  setTimeOfDay(timeOfDay: TimeOfDay): void {
    this.timeOfDay = timeOfDay;
  }

  update(
    dt: number,
    onRainRipple: (x: number, y: number, strength: number, tint: number) => void,
  ): void {
    this.elapsed += dt;
    const blend = Math.min(1, dt * 1.6);

    const targetRain = this.weather === 'rain' ? 1 : 0;
    this.rainAlpha = lerp(this.rainAlpha, targetRain, blend);

    const targetFireflies =
      this.timeOfDay === 'night' ? 1 : this.timeOfDay === 'sunset' ? 0.35 : 0;
    this.fireflyAlpha = lerp(this.fireflyAlpha, targetFireflies, blend);

    // 1. Rain streaks & ripples
    this.rainGfx.clear();
    if (this.rainAlpha > 0.02) {
      for (const d of this.drops) {
        d.x += d.speed * 0.14 * dt;
        d.y += d.speed * dt;
        if (d.y > this.height + 30 || d.x > this.width + 30) {
          d.x = Math.random() * (this.width + 120) - 80;
          d.y = -20 - Math.random() * 80;
        }
        this.rainGfx
          .moveTo(d.x, d.y)
          .lineTo(d.x + d.len * 0.14, d.y + d.len)
          .stroke({
            color: 0xdff2ff,
            alpha: 0.28 * this.rainAlpha,
            width: 1.15,
          });
      }

      this.rainRippleTimer -= dt;
      if (this.rainRippleTimer <= 0 && this.rainAlpha > 0.2) {
        this.rainRippleTimer = 0.09 + Math.random() * 0.12;
        onRainRipple(
          Math.random() * this.width,
          Math.random() * this.height,
          0.32 + Math.random() * 0.35,
          0xd8f0ff,
        );
      }
    }

    // 2. Drifting glowing fireflies
    this.fireflyGfx.clear();
    if (this.fireflyAlpha > 0.02) {
      for (const f of this.fireflies) {
        f.vx += (Math.random() - 0.5) * 14 * dt;
        f.vy += (Math.random() - 0.5) * 14 * dt;
        const speed = Math.hypot(f.vx, f.vy);
        if (speed > 24) {
          f.vx = (f.vx / speed) * 24;
          f.vy = (f.vy / speed) * 24;
        }
        f.x += f.vx * dt;
        f.y += f.vy * dt;
        if (f.x < 20) f.vx += 20 * dt;
        if (f.x > this.width - 20) f.vx -= 20 * dt;
        if (f.y < 20) f.vy += 20 * dt;
        if (f.y > this.height - 20) f.vy -= 20 * dt;

        const glow = Math.pow(0.5 + 0.5 * Math.sin(this.elapsed * 2.1 + f.phase), 1.8);
        const alpha = glow * this.fireflyAlpha;
        if (alpha < 0.03) continue;

        this.fireflyGfx
          .circle(f.x, f.y, f.radius * 5.2)
          .fill({ color: 0xe8ff78, alpha: alpha * 0.18 });
        this.fireflyGfx
          .circle(f.x, f.y, f.radius * 2.4)
          .fill({ color: 0xf7ffa8, alpha: alpha * 0.42 });
        this.fireflyGfx
          .circle(f.x, f.y, f.radius * 0.95)
          .fill({ color: 0xffffff, alpha: alpha * 0.9 });
      }
    }
  }

  destroy(): void {
    this.rainGfx.destroy();
    this.fireflyGfx.destroy();
  }
}

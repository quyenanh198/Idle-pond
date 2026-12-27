import type { Container } from 'pixi.js';
import type { KoiRecord } from '../types';
import { KoiEntity } from './KoiEntity';
import { clamp } from '../utils/random';

export interface FoodTarget {
  x: number;
  y: number;
}

/**
 * Manages the school of koi: natural steering, soft boundary avoidance,
 * gentle Boids separation/alignment, curiosity toward ripples & food pellets,
 * and pointer hit-testing.
 */
export class KoiManager {
  private entities: KoiEntity[] = [];
  private shadowLayer: Container;
  private underwaterLayer: Container;
  private width = 1280;
  private height = 720;
  private selectedId: string | null = null;

  constructor(shadowLayer: Container, underwaterLayer: Container) {
    this.shadowLayer = shadowLayer;
    this.underwaterLayer = underwaterLayer;
  }

  resize(width: number, height: number): void {
    this.width = Math.max(320, width);
    this.height = Math.max(240, height);
  }

  getEntities(): KoiEntity[] {
    return this.entities;
  }

  syncRecords(records: KoiRecord[], flashNewIds?: Set<string>): void {
    const existingMap = new Map(this.entities.map((e) => [e.id, e]));
    const nextIds = new Set(records.map((r) => r.id));

    // Remove departed koi
    for (let i = this.entities.length - 1; i >= 0; i--) {
      const entity = this.entities[i];
      if (!nextIds.has(entity.id)) {
        this.shadowLayer.removeChild(entity.shadowGraphics);
        this.underwaterLayer.removeChild(entity.container);
        entity.destroy();
        this.entities.splice(i, 1);
      }
    }

    // Add or update koi
    records.forEach((rec, index) => {
      const existing = existingMap.get(rec.id);
      if (existing) {
        existing.updateRecord(rec);
        existing.selected = existing.id === this.selectedId;
      } else {
        const angle = (index / Math.max(1, records.length)) * Math.PI * 2 + Math.random() * 0.5;
        const spread = Math.min(this.width, this.height) * 0.28;
        const x = this.width * 0.5 + Math.cos(angle) * spread * (0.4 + Math.random() * 0.6);
        const y = this.height * 0.5 + Math.sin(angle) * spread * (0.4 + Math.random() * 0.6);
        const entity = new KoiEntity(rec, x, y, Math.random() * Math.PI * 2);
        entity.selected = entity.id === this.selectedId;
        if (flashNewIds?.has(rec.id)) {
          entity.triggerBirthFlash();
        }
        this.shadowLayer.addChild(entity.shadowGraphics);
        this.underwaterLayer.addChild(entity.container);
        this.entities.push(entity);
      }
    });
  }

  setSelectedKoi(id: string | null): void {
    this.selectedId = id;
    for (const e of this.entities) {
      e.selected = e.id === id;
    }
  }

  attractToPoint(x: number, y: number, radius = 340, strength = 1): void {
    for (const e of this.entities) {
      const dist = Math.hypot(x - e.x, y - e.y);
      if (dist <= radius) {
        const localStrength = clamp(1 - dist / radius, 0.25, 1) * strength;
        e.setInterest(x, y, localStrength, 2.2 + localStrength * 1.4);
      }
    }
  }

  hitTest(x: number, y: number): string | null {
    // Check from topmost (last added) down
    for (let i = this.entities.length - 1; i >= 0; i--) {
      if (this.entities[i].containsPoint(x, y)) {
        return this.entities[i].id;
      }
    }
    return null;
  }

  update(
    dt: number,
    foodTargets: FoodTarget[] = [],
    onPassiveDew?: (x: number, y: number, koiId: string) => void,
    onWake?: (x: number, y: number, angle: number, size: number) => void,
  ): void {
    const margin = Math.min(92, Math.min(this.width, this.height) * 0.12);

    for (let i = 0; i < this.entities.length; i++) {
      const k = this.entities[i];
      k.wanderTimer -= dt;

      // Nearest food check
      let nearestFood: FoodTarget | null = null;
      let nearestFoodDist = 280;
      for (const f of foodTargets) {
        const d = Math.hypot(f.x - k.x, f.y - k.y);
        if (d < nearestFoodDist) {
          nearestFoodDist = d;
          nearestFood = f;
        }
      }

      if (nearestFood) {
        k.setInterest(nearestFood.x, nearestFood.y, 1.35, 0.5);
        k.targetDepth = 0.44; // surface to eat
      }

      let steerX = Math.cos(k.angle);
      let steerY = Math.sin(k.angle);

      // Gentle Boids separation & alignment
      let sepX = 0;
      let sepY = 0;
      let alignX = 0;
      let alignY = 0;
      let neighbors = 0;

      for (let j = 0; j < this.entities.length; j++) {
        if (i === j) continue;
        const other = this.entities[j];
        const dx = k.x - other.x;
        const dy = k.y - other.y;
        const d = Math.hypot(dx, dy);
        if (d > 0.1 && d < 88) {
          const push = (88 - d) / 88;
          sepX += (dx / d) * push;
          sepY += (dy / d) * push;
        }
        if (d < 190) {
          alignX += Math.cos(other.angle);
          alignY += Math.sin(other.angle);
          neighbors++;
        }
      }

      steerX += sepX * 1.45;
      steerY += sepY * 1.45;
      if (neighbors > 0 && !k.interestPoint) {
        steerX += (alignX / neighbors) * 0.25;
        steerY += (alignY / neighbors) * 0.25;
      }

      // Curiosity toward pointer ripple or food
      if (k.interestPoint) {
        const dx = k.interestPoint.x - k.x;
        const dy = k.interestPoint.y - k.y;
        const d = Math.hypot(dx, dy) || 1;
        if (d > 26 || nearestFood) {
          const w = 1.65 * k.interestPoint.strength;
          steerX += (dx / d) * w;
          steerY += (dy / d) * w;
        }
      } else if (k.wanderTimer <= 0) {
        k.wanderTimer = 1.8 + Math.random() * 2.8;
        const wanderAngle = k.angle + (Math.random() - 0.5) * 1.3;
        steerX += Math.cos(wanderAngle) * 1.1;
        steerY += Math.sin(wanderAngle) * 1.1;
        k.targetDepth = 0.54 + Math.random() * 0.45;
      }

      // Soft shoreline avoidance
      if (k.x < margin) steerX += ((margin - k.x) / margin) * 2.8;
      if (k.x > this.width - margin) steerX -= ((k.x - (this.width - margin)) / margin) * 2.8;
      if (k.y < margin) steerY += ((margin - k.y) / margin) * 2.8;
      if (k.y > this.height - margin) steerY -= ((k.y - (this.height - margin)) / margin) * 2.8;

      k.targetAngle = Math.atan2(steerY, steerX);
      k.stepPhysics(dt);

      k.x = clamp(k.x, 18, this.width - 18);
      k.y = clamp(k.y, 18, this.height - 18);
      k.render();

      // Emit delicate silvery swimming wake arcs behind the koi
      if (onWake) {
        k.wakeTimer -= dt;
        if (k.wakeTimer <= 0) {
          k.wakeTimer = 0.52 + Math.random() * 0.35;
          onWake(k.x, k.y, k.angle + Math.PI, 0.72 + k.record.growth * 0.45);
        }
      }

      // Gentle passive Dew Drop generation
      if (onPassiveDew) {
        k.passiveDewTimer -= dt;
        if (k.passiveDewTimer <= 0) {
          k.passiveDewTimer = 10 + Math.random() * 8;
          onPassiveDew(k.x, k.y, k.id);
        }
      }
    }
  }

  destroy(): void {
    for (const e of this.entities) {
      e.destroy();
    }
    this.entities = [];
  }
}

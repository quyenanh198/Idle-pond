import type { Container } from 'pixi.js';
import type { KoiRecord } from '../types';
import { KoiEntity } from './KoiEntity';
import { koiScale } from './koiPattern';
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

    // Aspect-aware jittered grid distribution so 18 koi start separated on both portrait & landscape
    const pendingCount = records.filter((r) => !existingMap.has(r.id)).length;
    const marginX = Math.min(72, this.width * 0.14);
    const marginY = Math.min(96, this.height * 0.14);
    const usableW = Math.max(120, this.width - marginX * 2);
    const usableH = Math.max(120, this.height - marginY * 2);
    const aspect = usableW / usableH;
    const totalGrid = Math.max(1, pendingCount);
    const cols = Math.max(1, Math.round(Math.sqrt(totalGrid * aspect)));
    const rows = Math.max(1, Math.ceil(totalGrid / cols));
    const cellW = usableW / cols;
    const cellH = usableH / rows;
    let spawnIdx = 0;

    // Add or update koi
    records.forEach((rec) => {
      const existing = existingMap.get(rec.id);
      if (existing) {
        existing.updateRecord(rec);
        existing.selected = existing.id === this.selectedId;
      } else {
        const col = spawnIdx % cols;
        const row = Math.floor(spawnIdx / cols);
        const jitterX = (Math.random() - 0.5) * cellW * 0.42;
        const jitterY = (Math.random() - 0.5) * cellH * 0.42;
        const x = clamp(
          marginX + cellW * (col + 0.5) + jitterX,
          marginX * 0.6,
          this.width - marginX * 0.6,
        );
        const y = clamp(
          marginY + cellH * (row + 0.5) + jitterY,
          marginY * 0.6,
          this.height - marginY * 0.6,
        );
        spawnIdx++;

        const entity = new KoiEntity(rec, x, y, Math.random() * Math.PI * 2);
        // Stagger initial depth planes gently so fish naturally layer in 3D water
        entity.depth = 0.5 + ((spawnIdx * 37) % 100) / 220;
        entity.targetDepth = entity.depth;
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

  /**
   * Counts same-depth koi pairs whose head circles overlap (for G5 benchmark audit).
   */
  countHeadOverlaps(): number {
    let overlaps = 0;
    for (let i = 0; i < this.entities.length; i++) {
      const a = this.entities[i];
      const ra = 14.5 * koiScale(a.record.growth);
      for (let j = i + 1; j < this.entities.length; j++) {
        const b = this.entities[j];
        if (Math.abs(a.depth - b.depth) > 0.25) continue;
        const rb = 14.5 * koiScale(b.record.growth);
        if (Math.hypot(a.x - b.x, a.y - b.y) < ra + rb) {
          overlaps++;
        }
      }
    }
    return overlaps;
  }

  /**
   * Rebuilds all koi entities (e.g. when toggling mesh <-> graphics renderer preset)
   * while preserving each fish's position, heading, depth, and animation phase.
   */
  rebuildAll(): void {
    const snapshots = this.entities.map((e) => ({
      record: e.record,
      x: e.x,
      y: e.y,
      angle: e.angle,
      targetAngle: e.targetAngle,
      speed: e.speed,
      depth: e.depth,
      targetDepth: e.targetDepth,
      swimPhase: e.swimPhase,
      turnVelocity: e.turnVelocity,
      selected: e.selected,
    }));

    for (const e of this.entities) {
      this.shadowLayer.removeChild(e.shadowGraphics);
      this.underwaterLayer.removeChild(e.container);
      e.destroy();
    }
    this.entities = [];

    for (const snap of snapshots) {
      const entity = new KoiEntity(snap.record, snap.x, snap.y, snap.angle);
      entity.targetAngle = snap.targetAngle;
      entity.speed = snap.speed;
      entity.depth = snap.depth;
      entity.targetDepth = snap.targetDepth;
      entity.swimPhase = snap.swimPhase;
      entity.turnVelocity = snap.turnVelocity;
      entity.selected = snap.selected;
      this.shadowLayer.addChild(entity.shadowGraphics);
      this.underwaterLayer.addChild(entity.container);
      this.entities.push(entity);
    }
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
    const margin = Math.min(110, Math.min(this.width, this.height) * 0.15);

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

      const selfScale = koiScale(k.record.growth);
      const selfBodyLen = 82 * selfScale;

      for (let j = 0; j < this.entities.length; j++) {
        if (i === j) continue;
        const other = this.entities[j];
        const dx = k.x - other.x;
        const dy = k.y - other.y;
        const d = Math.hypot(dx, dy);

        const otherScale = koiScale(other.record.growth);
        const otherBodyLen = 82 * otherScale;
        // Size-aware separation radius scaled down gently when swimming at different depths
        const sepRadius = (selfBodyLen + otherBodyLen) * 0.58;
        const depthFactor = Math.max(0.28, 1 - Math.abs(k.depth - other.depth) * 1.45);

        if (d > 0.1 && d < sepRadius) {
          const push = ((sepRadius - d) / sepRadius) * depthFactor;
          sepX += (dx / d) * push;
          sepY += (dy / d) * push;
        }
        if (d < 190 && Math.abs(k.depth - other.depth) < 0.35) {
          alignX += Math.cos(other.angle);
          alignY += Math.sin(other.angle);
          neighbors++;
        }
      }

      steerX += sepX * 1.65;
      steerY += sepY * 1.65;

      const nearEdge =
        k.x < margin * 1.25 ||
        k.x > this.width - margin * 1.25 ||
        k.y < margin * 1.25 ||
        k.y > this.height - margin * 1.25;
      if (neighbors > 0 && !k.interestPoint && !nearEdge) {
        steerX += (alignX / neighbors) * 0.22;
        steerY += (alignY / neighbors) * 0.22;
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
        k.wanderTimer = 9 + Math.random() * 11;
        k.targetDepth = 0.54 + Math.random() * 0.45;
      }

      // Wandering is one long, slow curve after another, never a sudden change of mind.
      if (!k.interestPoint) {
        const bend = k.wanderBend(dt);
        steerX -= Math.sin(k.angle) * bend;
        steerY += Math.cos(k.angle) * bend;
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

      // Emit delicate silvery swimming wake arcs only when moving near the surface (G3.4)
      if (onWake && k.speed > 21 && k.depth < 0.78) {
        k.wakeTimer -= dt;
        if (k.wakeTimer <= 0) {
          k.wakeTimer = 0.9 + Math.random() * 0.8;
          const speedScale = clamp(k.speed / 36, 0.75, 1.25);
          onWake(
            k.x,
            k.y,
            k.angle + Math.PI,
            (0.68 + Math.min(1.2, k.record.growth) * 0.42) * speedScale,
          );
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

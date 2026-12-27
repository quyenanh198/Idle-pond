import { Container, Graphics } from 'pixi.js';
import type { KoiGenome, KoiRecord } from '../types';
import { angleDiff, clamp, createRng, lerp, lerpColor } from '../utils/random';

interface SpineNode {
  x: number;
  y: number;
}

interface PatternSpot {
  segIndex: number; // 0 (head) .. NUM_SEGMENTS - 1 (tail)
  lateral: number; // -0.4..0.4 fraction of half-width
  rxScale: number;
  ryScale: number;
  colorKind: 'secondary' | 'accent';
}

const NUM_SEGMENTS = 12;

// Normalized anatomical top-down koi width profile (0 = snout, 1 = tail base)
const WIDTH_PROFILE = [
  0.34, 0.72, 0.95, 1.0, 0.92, 0.78, 0.62, 0.46, 0.34, 0.24, 0.16, 0.12,
];

/**
 * Procedural top-down Koi Fish entity with 12-segment kinematic spine,
 * undulating translucent fins, pattern markings aligned along the body,
 * barbels, eyes, and depth-offset shadow on the riverbed layer.
 */
export class KoiEntity {
  readonly id: string;
  readonly shadowGraphics = new Graphics();
  readonly container = new Container();
  private finsGraphics = new Graphics();
  private bodyGraphics = new Graphics();
  private highlightGraphics = new Graphics();

  record: KoiRecord;
  genome: KoiGenome;
  spots: PatternSpot[] = [];

  x: number;
  y: number;
  angle: number;
  speed: number;
  baseSpeed: number;
  targetAngle: number;
  depth: number; // 0.45 (near surface) .. 1.05 (deeper)
  targetDepth: number;
  swimPhase: number;
  turnVelocity = 0;

  wanderTimer = 0;
  interestPoint: { x: number; y: number; ttl: number; strength: number } | null = null;
  selected = false;
  passiveDewTimer = 6 + Math.random() * 6;
  spawnFlash = 0; // brief shimmer after birth/breeding

  private spine: SpineNode[] = [];
  private bodyLength = 76;
  private maxHalfWidth = 14.5;

  constructor(record: KoiRecord, x: number, y: number, angle: number) {
    this.id = record.id;
    this.record = record;
    this.genome = record.genome;
    this.x = x;
    this.y = y;
    this.angle = angle;
    this.targetAngle = angle;
    this.baseSpeed = 34 + Math.random() * 18;
    this.speed = this.baseSpeed;
    this.depth = 0.55 + Math.random() * 0.42;
    this.targetDepth = this.depth;
    this.swimPhase = Math.random() * Math.PI * 2;

    this.spots = this.buildSpots(this.genome);
    this.updateDimensions();

    for (let i = 0; i < NUM_SEGMENTS; i++) {
      const segLen = this.bodyLength / (NUM_SEGMENTS - 1);
      this.spine.push({
        x: x - Math.cos(angle) * segLen * i,
        y: y - Math.sin(angle) * segLen * i,
      });
    }

    this.container.label = `koi-${this.id}`;
    this.container.addChild(
      this.finsGraphics,
      this.bodyGraphics,
      this.highlightGraphics,
    );
  }

  private buildSpots(genome: KoiGenome): PatternSpot[] {
    const rng = createRng(genome.spotSeed);
    const spots: PatternSpot[] = [];

    switch (genome.patternType) {
      case 'tancho': {
        // Iconic single crisp red crown dot on the forehead
        spots.push({
          segIndex: 1.5,
          lateral: 0,
          rxScale: 0.72,
          ryScale: 0.68,
          colorKind: 'secondary',
        });
        break;
      }
      case 'kohaku': {
        const count = 3 + Math.floor(rng() * 3);
        for (let i = 0; i < count; i++) {
          const segIndex = 1.2 + (i / Math.max(1, count - 1)) * 7.8 + (rng() - 0.5) * 0.8;
          spots.push({
            segIndex: clamp(segIndex, 0.8, 9.8),
            lateral: (rng() - 0.5) * 0.36,
            rxScale: 0.95 + rng() * 0.45,
            ryScale: 0.72 + rng() * 0.2,
            colorKind: 'secondary',
          });
        }
        break;
      }
      case 'sanke': {
        const redCount = 3 + Math.floor(rng() * 2);
        for (let i = 0; i < redCount; i++) {
          spots.push({
            segIndex: clamp(1.3 + i * 2.5 + (rng() - 0.5) * 0.7, 0.9, 9.5),
            lateral: (rng() - 0.5) * 0.3,
            rxScale: 0.9 + rng() * 0.4,
            ryScale: 0.7 + rng() * 0.2,
            colorKind: 'secondary',
          });
        }
        const sumiCount = 3 + Math.floor(rng() * 3);
        for (let i = 0; i < sumiCount; i++) {
          spots.push({
            segIndex: 1.8 + rng() * 7.8,
            lateral: (rng() - 0.5) * 0.5,
            rxScale: 0.42 + rng() * 0.28,
            ryScale: 0.36 + rng() * 0.22,
            colorKind: 'accent',
          });
        }
        break;
      }
      case 'showa': {
        const redCount = 2 + Math.floor(rng() * 3);
        for (let i = 0; i < redCount; i++) {
          spots.push({
            segIndex: clamp(1.4 + i * 2.6 + (rng() - 0.5) * 0.8, 1.0, 9.4),
            lateral: (rng() - 0.5) * 0.35,
            rxScale: 0.95 + rng() * 0.45,
            ryScale: 0.72 + rng() * 0.18,
            colorKind: 'secondary',
          });
        }
        const whiteCount = 2 + Math.floor(rng() * 2);
        for (let i = 0; i < whiteCount; i++) {
          spots.push({
            segIndex: 2.0 + rng() * 6.8,
            lateral: (rng() - 0.5) * 0.38,
            rxScale: 0.58 + rng() * 0.32,
            ryScale: 0.48 + rng() * 0.24,
            colorKind: 'accent',
          });
        }
        break;
      }
      case 'utsuri': {
        const bandCount = 4 + Math.floor(rng() * 2);
        for (let i = 0; i < bandCount; i++) {
          spots.push({
            segIndex: clamp(1.2 + i * 2.0 + (rng() - 0.5) * 0.5, 0.9, 9.8),
            lateral: (rng() - 0.5) * 0.38,
            rxScale: 0.78 + rng() * 0.38,
            ryScale: 0.7 + rng() * 0.2,
            colorKind: 'secondary',
          });
        }
        break;
      }
      case 'ogon': {
        // Subtle metallic dorsal scale sheen patches
        for (let i = 0; i < 4; i++) {
          spots.push({
            segIndex: 1.8 + i * 2.0,
            lateral: 0,
            rxScale: 0.72,
            ryScale: 0.48,
            colorKind: 'secondary',
          });
        }
        break;
      }
      case 'asagi': {
        // Subtle dorsal lattice + warm coral flanks near head & tail
        spots.push({
          segIndex: 2.4,
          lateral: 0.34,
          rxScale: 0.85,
          ryScale: 0.42,
          colorKind: 'secondary',
        });
        spots.push({
          segIndex: 2.4,
          lateral: -0.34,
          rxScale: 0.85,
          ryScale: 0.42,
          colorKind: 'secondary',
        });
        spots.push({
          segIndex: 5.5,
          lateral: 0.3,
          rxScale: 0.9,
          ryScale: 0.38,
          colorKind: 'secondary',
        });
        spots.push({
          segIndex: 5.5,
          lateral: -0.3,
          rxScale: 0.9,
          ryScale: 0.38,
          colorKind: 'secondary',
        });
        spots.push({
          segIndex: 3.4,
          lateral: 0,
          rxScale: 1.35,
          ryScale: 0.46,
          colorKind: 'accent',
        });
        break;
      }
    }

    return spots;
  }

  updateRecord(record: KoiRecord): void {
    this.record = record;
    this.updateDimensions();
  }

  private updateDimensions(): void {
    const scale = 0.56 + this.record.growth * 0.58;
    this.bodyLength = 74 * scale;
    this.maxHalfWidth = 14.5 * scale;
  }

  setInterest(x: number, y: number, strength = 1, ttl = 2.8): void {
    this.interestPoint = { x, y, ttl, strength };
  }

  triggerBirthFlash(): void {
    this.spawnFlash = 1.6;
  }

  containsPoint(px: number, py: number): boolean {
    const hitR = this.maxHalfWidth * 2.25;
    for (let i = 0; i < 6; i++) {
      const node = this.spine[i];
      if (!node) continue;
      const dx = px - node.x;
      const dy = py - node.y;
      if (dx * dx + dy * dy <= hitR * hitR) return true;
    }
    return false;
  }

  stepPhysics(dt: number): void {
    if (this.spawnFlash > 0) {
      this.spawnFlash = Math.max(0, this.spawnFlash - dt);
    }

    // Smooth steering toward targetAngle
    const diff = angleDiff(this.angle, this.targetAngle);
    const turnRate = 2.4 + (this.interestPoint ? 1.4 : 0);
    const step = clamp(diff, -turnRate * dt, turnRate * dt);
    this.turnVelocity = lerp(this.turnVelocity, step / Math.max(0.001, dt), dt * 6);
    this.angle += step;

    // Gentle speed burst when excited (interest / ripple)
    const desiredSpeed = this.interestPoint
      ? this.baseSpeed * (1.28 + this.interestPoint.strength * 0.25)
      : this.baseSpeed * (0.85 + Math.sin(this.swimPhase * 0.25) * 0.12);
    this.speed = lerp(this.speed, desiredSpeed, dt * 2.2);

    this.x += Math.cos(this.angle) * this.speed * dt;
    this.y += Math.sin(this.angle) * this.speed * dt;

    // Gentle depth bobbing
    this.depth = lerp(this.depth, this.targetDepth, dt * 0.8);

    // Advance swimming wave proportional to speed
    const waveSpeed = 2.8 + (this.speed / 28) * 2.2;
    this.swimPhase += waveSpeed * dt;

    // Update spine with kinematic follow + organic undulation
    const segLen = this.bodyLength / (NUM_SEGMENTS - 1);
    this.spine[0].x = this.x;
    this.spine[0].y = this.y;

    for (let i = 1; i < NUM_SEGMENTS; i++) {
      const prev = this.spine[i - 1];
      const curr = this.spine[i];
      const dx = curr.x - prev.x;
      const dy = curr.y - prev.y;
      let segAngle = Math.atan2(dy, dx);

      // Add subtle lateral tail undulation
      const t = i / (NUM_SEGMENTS - 1);
      const swayAmp = (0.015 + Math.pow(t, 1.65) * 0.095) * (this.speed / 36);
      segAngle += Math.sin(this.swimPhase - i * 0.58) * swayAmp;

      curr.x = prev.x + Math.cos(segAngle) * segLen;
      curr.y = prev.y + Math.sin(segAngle) * segLen;
    }

    if (this.interestPoint) {
      this.interestPoint.ttl -= dt;
      if (this.interestPoint.ttl <= 0) {
        this.interestPoint = null;
      }
    }
  }

  private getSegmentNormal(index: number): { nx: number; ny: number; tx: number; ty: number } {
    const prev = this.spine[Math.max(0, index - 1)];
    const next = this.spine[Math.min(NUM_SEGMENTS - 1, index + 1)];
    const dx = prev.x - next.x; // forward tangent (towards head)
    const dy = prev.y - next.y;
    const len = Math.hypot(dx, dy) || 1;
    const tx = dx / len;
    const ty = dy / len;
    return { nx: -ty, ny: tx, tx, ty };
  }

  private getSpinePoint(segFloat: number): {
    x: number;
    y: number;
    nx: number;
    ny: number;
    tx: number;
    ty: number;
    halfW: number;
  } {
    const clamped = clamp(segFloat, 0, NUM_SEGMENTS - 1);
    const i0 = Math.floor(clamped);
    const i1 = Math.min(NUM_SEGMENTS - 1, i0 + 1);
    const f = clamped - i0;
    const x = lerp(this.spine[i0].x, this.spine[i1].x, f);
    const y = lerp(this.spine[i0].y, this.spine[i1].y, f);
    const n0 = this.getSegmentNormal(i0);
    const n1 = this.getSegmentNormal(i1);
    const nx = lerp(n0.nx, n1.nx, f);
    const ny = lerp(n0.ny, n1.ny, f);
    const tx = lerp(n0.tx, n1.tx, f);
    const ty = lerp(n0.ty, n1.ty, f);
    const halfW = lerp(WIDTH_PROFILE[i0], WIDTH_PROFILE[i1], f) * this.maxHalfWidth;
    return { x, y, nx, ny, tx, ty, halfW };
  }

  render(): void {
    const fins = this.finsGraphics;
    const body = this.bodyGraphics;
    const hi = this.highlightGraphics;
    const shadow = this.shadowGraphics;

    fins.clear();
    body.clear();
    hi.clear();
    shadow.clear();

    // Build left & right body outline points
    const leftPts: Array<{ x: number; y: number }> = [];
    const rightPts: Array<{ x: number; y: number }> = [];

    for (let i = 0; i < NUM_SEGMENTS; i++) {
      const p = this.spine[i];
      const { nx, ny } = this.getSegmentNormal(i);
      const hw = WIDTH_PROFILE[i] * this.maxHalfWidth;
      leftPts.push({ x: p.x + nx * hw, y: p.y + ny * hw });
      rightPts.push({ x: p.x - nx * hw, y: p.y - ny * hw });
    }

    const head = this.spine[0];
    const headN = this.getSegmentNormal(0);
    const snoutX = head.x + headN.tx * this.maxHalfWidth * 0.56;
    const snoutY = head.y + headN.ty * this.maxHalfWidth * 0.56;

    // 1. Depth-offset shadow silhouette on Layer 2
    const shadowOffX = this.depth * 17;
    const shadowOffY = this.depth * 22;
    const shadowAlpha = clamp(0.32 - (this.depth - 0.5) * 0.16, 0.14, 0.34);

    shadow.moveTo(snoutX + shadowOffX, snoutY + shadowOffY);
    for (let i = 0; i < NUM_SEGMENTS; i++) {
      shadow.lineTo(leftPts[i].x + shadowOffX, leftPts[i].y + shadowOffY);
    }
    for (let i = NUM_SEGMENTS - 1; i >= 0; i--) {
      shadow.lineTo(rightPts[i].x + shadowOffX, rightPts[i].y + shadowOffY);
    }
    shadow.closePath();
    shadow.fill({ color: 0x031318, alpha: shadowAlpha });

    // Soft outer shadow halo for natural water blur look
    const mid = this.spine[4];
    shadow
      .ellipse(
        mid.x + shadowOffX,
        mid.y + shadowOffY,
        this.bodyLength * 0.44,
        this.maxHalfWidth * 1.15,
      )
      .fill({ color: 0x031318, alpha: shadowAlpha * 0.28 });

    // 2. Flowing translucent fins (pectoral, pelvic, caudal tail)
    const finBaseColor =
      this.genome.patternType === 'asagi'
        ? lerpColor(this.genome.secondaryColor, 0xffffff, 0.25)
        : lerpColor(this.genome.baseColor, 0xffffff, 0.45);
    const finAlpha = 0.62;
    const finScale = this.genome.finLength;

    // Pectoral fins attached at segment 2.6
    const pec = this.getSpinePoint(2.6);
    const flutter = Math.sin(this.swimPhase * 0.9 + 0.5) * 0.14;
    this.drawPectoralFin(
      fins,
      pec.x + pec.nx * pec.halfW * 0.72,
      pec.y + pec.ny * pec.halfW * 0.72,
      Math.atan2(pec.ny, pec.nx) + 0.48 + flutter,
      this.maxHalfWidth * 1.48 * finScale,
      this.maxHalfWidth * 0.72 * finScale,
      finBaseColor,
      finAlpha,
    );
    this.drawPectoralFin(
      fins,
      pec.x - pec.nx * pec.halfW * 0.72,
      pec.y - pec.ny * pec.halfW * 0.72,
      Math.atan2(-pec.ny, -pec.nx) - 0.48 - flutter,
      this.maxHalfWidth * 1.48 * finScale,
      this.maxHalfWidth * 0.72 * finScale,
      finBaseColor,
      finAlpha,
    );

    // Smaller pelvic fins at segment 6.2
    const pel = this.getSpinePoint(6.2);
    this.drawPectoralFin(
      fins,
      pel.x + pel.nx * pel.halfW * 0.65,
      pel.y + pel.ny * pel.halfW * 0.65,
      Math.atan2(pel.ny, pel.nx) + 0.62 - flutter * 0.6,
      this.maxHalfWidth * 0.85 * finScale,
      this.maxHalfWidth * 0.44 * finScale,
      finBaseColor,
      finAlpha * 0.88,
    );
    this.drawPectoralFin(
      fins,
      pel.x - pel.nx * pel.halfW * 0.65,
      pel.y - pel.ny * pel.halfW * 0.65,
      Math.atan2(-pel.ny, -pel.nx) - 0.62 + flutter * 0.6,
      this.maxHalfWidth * 0.85 * finScale,
      this.maxHalfWidth * 0.44 * finScale,
      finBaseColor,
      finAlpha * 0.88,
    );

    // Forked caudal (tail) fin sweeping behind segment 11
    const tailBase = this.spine[NUM_SEGMENTS - 1];
    const tailN = this.getSegmentNormal(NUM_SEGMENTS - 1);
    const tailLen = this.maxHalfWidth * 1.95 * finScale;
    const tailSpread = this.maxHalfWidth * 1.08 * finScale;
    const tailWave = Math.sin(this.swimPhase - NUM_SEGMENTS * 0.56) * this.maxHalfWidth * 0.58;

    const tipX = tailBase.x - tailN.tx * tailLen + tailN.nx * tailWave;
    const tipY = tailBase.y - tailN.ty * tailLen + tailN.ny * tailWave;
    const leftTipX = tipX + tailN.nx * tailSpread;
    const leftTipY = tipY + tailN.ny * tailSpread;
    const rightTipX = tipX - tailN.nx * tailSpread;
    const rightTipY = tipY - tailN.ny * tailSpread;
    const notchX = tailBase.x - tailN.tx * (tailLen * 0.62) + tailN.nx * tailWave * 0.65;
    const notchY = tailBase.y - tailN.ty * (tailLen * 0.62) + tailN.ny * tailWave * 0.65;

    fins
      .moveTo(tailBase.x + tailN.nx * 2.2, tailBase.y + tailN.ny * 2.2)
      .quadraticCurveTo(
        tailBase.x - tailN.tx * tailLen * 0.45 + tailN.nx * tailSpread * 0.65,
        tailBase.y - tailN.ty * tailLen * 0.45 + tailN.ny * tailSpread * 0.65,
        leftTipX,
        leftTipY,
      )
      .quadraticCurveTo(
        notchX + tailN.nx * tailSpread * 0.2,
        notchY + tailN.ny * tailSpread * 0.2,
        notchX,
        notchY,
      )
      .quadraticCurveTo(
        notchX - tailN.nx * tailSpread * 0.2,
        notchY - tailN.ny * tailSpread * 0.2,
        rightTipX,
        rightTipY,
      )
      .quadraticCurveTo(
        tailBase.x - tailN.tx * tailLen * 0.45 - tailN.nx * tailSpread * 0.65,
        tailBase.y - tailN.ty * tailLen * 0.45 - tailN.ny * tailSpread * 0.65,
        tailBase.x - tailN.nx * 2.2,
        tailBase.y - tailN.ny * 2.2,
      )
      .closePath()
      .fill({ color: finBaseColor, alpha: 0.68 });

    // Subtle fin ray lines on tail
    for (let r = -2; r <= 2; r++) {
      const rayX = lerp(notchX, r < 0 ? rightTipX : leftTipX, Math.abs(r) * 0.44);
      const rayY = lerp(notchY, r < 0 ? rightTipY : leftTipY, Math.abs(r) * 0.44);
      fins
        .moveTo(tailBase.x, tailBase.y)
        .lineTo(rayX, rayY)
        .stroke({ color: 0xffffff, alpha: 0.16, width: 0.9 });
    }

    // 3. Main koi body contour
    body.moveTo(snoutX, snoutY);
    for (let i = 0; i < NUM_SEGMENTS; i++) {
      body.lineTo(leftPts[i].x, leftPts[i].y);
    }
    for (let i = NUM_SEGMENTS - 1; i >= 0; i--) {
      body.lineTo(rightPts[i].x, rightPts[i].y);
    }
    body.closePath();
    body.fill({ color: this.genome.baseColor, alpha: 0.98 });

    // Soft side shading for rounded 3D cylindrical volume
    body.stroke({
      color: lerpColor(this.genome.baseColor, 0x0b2a30, 0.35),
      alpha: 0.35,
      width: 1.4,
    });

    // 4. Organic genetics pattern spots tightly bounded inside spine width
    for (const spot of this.spots) {
      const pt = this.getSpinePoint(spot.segIndex);
      const sx = pt.x + pt.nx * pt.halfW * spot.lateral;
      const sy = pt.y + pt.ny * pt.halfW * spot.lateral;
      const maxRy = Math.max(2, pt.halfW * 0.88 - Math.abs(spot.lateral) * pt.halfW * 0.65);
      const ry = Math.min(maxRy, pt.halfW * spot.ryScale);
      const rx = pt.halfW * spot.rxScale * 1.15;
      const ang = Math.atan2(pt.ty, pt.tx);
      const color =
        spot.colorKind === 'secondary'
          ? this.genome.secondaryColor
          : this.genome.accentColor;

      body.beginPath();
      const steps = 10;
      for (let k = 0; k <= steps; k++) {
        const a = (k / steps) * Math.PI * 2;
        const lx = Math.cos(a) * rx;
        const ly = Math.sin(a) * ry;
        const wx = sx + lx * Math.cos(ang) - ly * Math.sin(ang);
        const wy = sy + lx * Math.sin(ang) + ly * Math.cos(ang);
        if (k === 0) body.moveTo(wx, wy);
        else body.lineTo(wx, wy);
      }
      body.closePath();
      body.fill({
        color,
        alpha: this.genome.patternType === 'ogon' ? 0.42 : 0.92,
      });
    }

    // 5. Flowing translucent dorsal fin ridge along spine segments 4..9
    hi.moveTo(this.spine[4].x, this.spine[4].y);
    for (let i = 5; i <= 9; i++) {
      const p = this.spine[i];
      const n = this.getSegmentNormal(i);
      const sway = Math.sin(this.swimPhase - i * 0.7) * 2.6;
      hi.lineTo(p.x + n.nx * sway, p.y + n.ny * sway);
    }
    hi.stroke({
      color: lerpColor(finBaseColor, 0xffffff, 0.35),
      alpha: 0.42,
      width: Math.max(1.8, this.maxHalfWidth * 0.24),
      cap: 'round',
    });

    // Subtle sunlit dorsal specular sheen (enhanced on metallic Ogon / Asagi)
    const sheenAlpha = 0.14 + this.genome.metallicSheen * 0.26;
    const headSh = this.getSpinePoint(2.2);
    hi.beginPath();
    hi.ellipse(
      headSh.x - headSh.nx * 1.2,
      headSh.y - headSh.ny * 1.2,
      this.maxHalfWidth * 0.65,
      this.maxHalfWidth * 0.26,
    );
    hi.fill({ color: 0xffffff, alpha: sheenAlpha });

    // Tiny glossy eyes near segment 1
    const eyePt = this.getSpinePoint(1.05);
    const eyeOffset = eyePt.halfW * 0.84;
    const eyeR = Math.max(1.4, this.maxHalfWidth * 0.13);
    hi.circle(eyePt.x + eyePt.nx * eyeOffset, eyePt.y + eyePt.ny * eyeOffset, eyeR).fill({
      color: 0x0e1418,
      alpha: 0.92,
    });
    hi.circle(eyePt.x - eyePt.nx * eyeOffset, eyePt.y - eyePt.ny * eyeOffset, eyeR).fill({
      color: 0x0e1418,
      alpha: 0.92,
    });
    hi.circle(
      eyePt.x + eyePt.nx * eyeOffset + eyePt.tx * eyeR * 0.3,
      eyePt.y + eyePt.ny * eyeOffset + eyePt.ty * eyeR * 0.3,
      eyeR * 0.36,
    ).fill({ color: 0xffffff, alpha: 0.65 });
    hi.circle(
      eyePt.x - eyePt.nx * eyeOffset + eyePt.tx * eyeR * 0.3,
      eyePt.y - eyePt.ny * eyeOffset + eyePt.ty * eyeR * 0.3,
      eyeR * 0.36,
    ).fill({ color: 0xffffff, alpha: 0.65 });

    // Delicate koi barbels (whiskers) at snout
    const whiskerLen = this.maxHalfWidth * 0.42;
    hi.moveTo(snoutX + headN.nx * 2.2, snoutY + headN.ny * 2.2)
      .quadraticCurveTo(
        snoutX + headN.tx * whiskerLen * 0.55 + headN.nx * whiskerLen * 0.85,
        snoutY + headN.ty * whiskerLen * 0.55 + headN.ny * whiskerLen * 0.85,
        snoutX + headN.tx * whiskerLen * 0.25 + headN.nx * whiskerLen * 1.15,
        snoutY + headN.ty * whiskerLen * 0.25 + headN.ny * whiskerLen * 1.15,
      )
      .stroke({ color: this.genome.baseColor, alpha: 0.65, width: 1.0 });
    hi.moveTo(snoutX - headN.nx * 2.2, snoutY - headN.ny * 2.2)
      .quadraticCurveTo(
        snoutX + headN.tx * whiskerLen * 0.55 - headN.nx * whiskerLen * 0.85,
        snoutY + headN.ty * whiskerLen * 0.55 - headN.ny * whiskerLen * 0.85,
        snoutX + headN.tx * whiskerLen * 0.25 - headN.nx * whiskerLen * 1.15,
        snoutY + headN.ty * whiskerLen * 0.25 - headN.ny * whiskerLen * 1.15,
      )
      .stroke({ color: this.genome.baseColor, alpha: 0.65, width: 1.0 });

    // Selection or breeding shimmer ring
    if (this.selected || this.spawnFlash > 0) {
      const pulse = 1 + Math.sin(this.swimPhase * 0.6) * 0.08;
      const ringAlpha = this.spawnFlash > 0 ? Math.min(0.85, this.spawnFlash * 0.6) : 0.65;
      const ringColor = this.spawnFlash > 0 ? 0xffe49e : 0x9ef7e3;
      hi.circle(mid.x, mid.y, this.bodyLength * 0.58 * pulse).stroke({
        color: ringColor,
        alpha: ringAlpha,
        width: this.spawnFlash > 0 ? 2.4 : 1.7,
      });
    }

    // Subtle underwater depth veil (deeper koi tint slightly cooler/softer)
    const depthAlpha = clamp(1 - (this.depth - 0.5) * 0.28, 0.82, 1.0);
    this.container.alpha = depthAlpha;
  }

  private drawPectoralFin(
    g: Graphics,
    ax: number,
    ay: number,
    angle: number,
    length: number,
    width: number,
    color: number,
    alpha: number,
  ): void {
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const nx = -sin;
    const ny = cos;

    const tipX = ax + cos * length;
    const tipY = ay + sin * length;
    const c1x = ax + cos * length * 0.45 + nx * width * 0.85;
    const c1y = ay + sin * length * 0.45 + ny * width * 0.85;
    const c2x = ax + cos * length * 0.72 - nx * width * 0.68;
    const c2y = ay + sin * length * 0.72 - ny * width * 0.68;

    g.moveTo(ax, ay)
      .quadraticCurveTo(c1x, c1y, tipX, tipY)
      .quadraticCurveTo(c2x, c2y, ax - nx * width * 0.22, ay - ny * width * 0.22)
      .closePath()
      .fill({ color, alpha });
  }

  destroy(): void {
    this.shadowGraphics.destroy();
    this.container.destroy({ children: true });
  }
}

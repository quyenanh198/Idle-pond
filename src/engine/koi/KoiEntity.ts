import { Container, Graphics, Sprite } from 'pixi.js';
import type { KoiGenome, KoiRecord } from '../types';
import { angleDiff, clamp, createRng, lerp, lerpColor } from '../utils/random';
import { graphicsConfig } from '../config/graphicsConfig';
import { zenGardenAtlas, type AtlasFrameEntry } from '../assets/ZenGardenAtlas';
import {
  KOI_NUM_SEGMENTS,
  KOI_SNOUT_UV_PAD,
  KOI_WIDTH_PROFILE,
} from './koiTexture';
import { KoiMeshRenderer, type SpineNormalData } from './KoiMeshRenderer';

interface SpineNode {
  x: number;
  y: number;
}

interface PatternSpot {
  segIndex: number;
  lateral: number;
  rxScale: number;
  ryScale: number;
  colorKind: 'secondary' | 'accent';
}

const NUM_SEGMENTS = KOI_NUM_SEGMENTS;
const WIDTH_PROFILE = KOI_WIDTH_PROFILE;

/**
 * Upgraded KoiEntity using ChatGPT's Zen Garden 1.0 `fins.webp` (ART-06) + `masks.png` (ART-05)
 * when loaded, with seamless procedural Graphics & butterfly veil fin fallbacks:
 * - 14-segment graceful kinematic spine
 * - Optional cached genome-texture deforming Mesh body (G2) with seamless Graphics fallback
 * - Flowing translucent butterfly/veil pectoral & caudal fins
 * - Periodic wake emission hook for trailing silvery swimming arcs
 */
export class KoiEntity {
  readonly id: string;
  readonly shadowGraphics = new Graphics();
  readonly container = new Container();
  private finsGraphics = new Graphics();
  private finsSpriteGroup = new Container();
  private tailSprite: Sprite | null = null;
  private pecLeftSprite: Sprite | null = null;
  private pecRightSprite: Sprite | null = null;
  private tailFrame: AtlasFrameEntry | null = null;
  private pecFrame: AtlasFrameEntry | null = null;
  private bodyGraphics = new Graphics();
  private highlightGraphics = new Graphics();
  private meshRenderer: KoiMeshRenderer | null = null;
  private normalsScratch: SpineNormalData[] = Array.from(
    { length: NUM_SEGMENTS },
    () => ({ nx: 0, ny: 1, tx: 1, ty: 0 }),
  );

  record: KoiRecord;
  genome: KoiGenome;
  spots: PatternSpot[] = [];

  x: number;
  y: number;
  angle: number;
  speed: number;
  baseSpeed: number;
  targetAngle: number;
  depth: number;
  targetDepth: number;
  swimPhase: number;
  turnVelocity = 0;

  wanderTimer = 0;
  interestPoint: { x: number; y: number; ttl: number; strength: number } | null = null;
  selected = false;
  passiveDewTimer = 6 + Math.random() * 6;
  wakeTimer = 0.25 + Math.random() * 0.45;
  spawnFlash = 0;

  private spine: SpineNode[] = [];
  private bodyLength = 82;
  private maxHalfWidth = 14.5;

  constructor(record: KoiRecord, x: number, y: number, angle: number) {
    this.id = record.id;
    this.record = record;
    this.genome = record.genome;
    this.x = x;
    this.y = y;
    this.angle = angle;
    this.targetAngle = angle;
    this.baseSpeed = 30 + Math.random() * 17;
    this.speed = this.baseSpeed;
    this.depth = 0.55 + Math.random() * 0.4;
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
    this.container.addChild(this.finsGraphics);
    this.initAtlasFins();
    this.container.addChild(this.finsSpriteGroup);

    if (graphicsConfig.koiRenderer === 'mesh') {
      try {
        this.meshRenderer = new KoiMeshRenderer(this.genome);
        this.container.addChild(this.meshRenderer.mesh);
      } catch {
        this.meshRenderer = null;
        this.container.addChild(this.bodyGraphics);
      }
    } else {
      this.container.addChild(this.bodyGraphics);
    }

    this.container.addChild(this.highlightGraphics);
  }

  private initAtlasFins(): void {
    const finIdx = clamp(Math.round(((this.genome.finLength - 0.72) / 0.55) * 3) + 1, 1, 4);
    const suffix = `0${finIdx}`;
    const tailPrefix = this.genome.patternType === 'ogon' ? 'gold-tail' : 'pearl-tail';
    const tailEntry = zenGardenAtlas.getFrame(`${tailPrefix}-${suffix}`);
    const pecEntry = zenGardenAtlas.getFrame(`pectoral-${suffix}`);

    if (!tailEntry || !pecEntry) return;

    this.tailFrame = tailEntry;
    this.pecFrame = pecEntry;

    const tail = new Sprite(tailEntry.texture);
    tail.anchor.set(tailEntry.anchor[0], tailEntry.anchor[1]);
    tail.alpha = 0.88;
    this.tailSprite = tail;

    const pecTint = this.genome.patternType === 'ogon' ? 0xffe8ae : 0xffffff;
    const pecL = new Sprite(pecEntry.texture);
    pecL.anchor.set(pecEntry.anchor[0], pecEntry.anchor[1]);
    pecL.alpha = 0.82;
    pecL.tint = pecTint;
    this.pecLeftSprite = pecL;

    const pecR = new Sprite(pecEntry.texture);
    pecR.anchor.set(pecEntry.anchor[0], pecEntry.anchor[1]);
    pecR.alpha = 0.82;
    pecR.tint = pecTint;
    this.pecRightSprite = pecR;

    this.finsSpriteGroup.addChild(tail, pecL, pecR);
  }

  private buildSpots(genome: KoiGenome): PatternSpot[] {
    const rng = createRng(genome.spotSeed);
    const spots: PatternSpot[] = [];

    switch (genome.patternType) {
      case 'tancho': {
        spots.push({
          segIndex: 1.55,
          lateral: 0,
          rxScale: 0.78,
          ryScale: 0.72,
          colorKind: 'secondary',
        });
        break;
      }
      case 'kohaku': {
        const count = 3 + Math.floor(rng() * 3);
        for (let i = 0; i < count; i++) {
          const segIndex = 1.2 + (i / Math.max(1, count - 1)) * 9.0 + (rng() - 0.5) * 0.8;
          spots.push({
            segIndex: clamp(segIndex, 0.8, 11.2),
            lateral: (rng() - 0.5) * 0.34,
            rxScale: 1.05 + rng() * 0.48,
            ryScale: 0.78 + rng() * 0.16,
            colorKind: 'secondary',
          });
        }
        break;
      }
      case 'sanke': {
        const redCount = 3 + Math.floor(rng() * 2);
        for (let i = 0; i < redCount; i++) {
          spots.push({
            segIndex: clamp(1.4 + i * 2.8 + (rng() - 0.5) * 0.7, 0.9, 11.0),
            lateral: (rng() - 0.5) * 0.3,
            rxScale: 1.02 + rng() * 0.4,
            ryScale: 0.74 + rng() * 0.18,
            colorKind: 'secondary',
          });
        }
        const sumiCount = 3 + Math.floor(rng() * 3);
        for (let i = 0; i < sumiCount; i++) {
          spots.push({
            segIndex: 1.9 + rng() * 9.2,
            lateral: (rng() - 0.5) * 0.48,
            rxScale: 0.45 + rng() * 0.28,
            ryScale: 0.38 + rng() * 0.22,
            colorKind: 'accent',
          });
        }
        break;
      }
      case 'showa': {
        const redCount = 2 + Math.floor(rng() * 3);
        for (let i = 0; i < redCount; i++) {
          spots.push({
            segIndex: clamp(1.5 + i * 3.0 + (rng() - 0.5) * 0.8, 1.0, 10.8),
            lateral: (rng() - 0.5) * 0.32,
            rxScale: 1.08 + rng() * 0.45,
            ryScale: 0.78 + rng() * 0.16,
            colorKind: 'secondary',
          });
        }
        const whiteCount = 2 + Math.floor(rng() * 2);
        for (let i = 0; i < whiteCount; i++) {
          spots.push({
            segIndex: 2.2 + rng() * 8.0,
            lateral: (rng() - 0.5) * 0.36,
            rxScale: 0.62 + rng() * 0.32,
            ryScale: 0.52 + rng() * 0.22,
            colorKind: 'accent',
          });
        }
        break;
      }
      case 'utsuri': {
        const bandCount = 4 + Math.floor(rng() * 2);
        for (let i = 0; i < bandCount; i++) {
          spots.push({
            segIndex: clamp(1.4 + i * 2.2 + (rng() - 0.5) * 0.5, 0.9, 11.4),
            lateral: (rng() - 0.5) * 0.36,
            rxScale: 0.88 + rng() * 0.38,
            ryScale: 0.74 + rng() * 0.18,
            colorKind: 'secondary',
          });
        }
        break;
      }
      case 'ogon': {
        for (let i = 0; i < 5; i++) {
          spots.push({
            segIndex: 1.8 + i * 2.2,
            lateral: 0,
            rxScale: 0.85,
            ryScale: 0.5,
            colorKind: 'secondary',
          });
        }
        break;
      }
      case 'asagi': {
        spots.push({ segIndex: 2.6, lateral: 0.34, rxScale: 0.95, ryScale: 0.42, colorKind: 'secondary' });
        spots.push({ segIndex: 2.6, lateral: -0.34, rxScale: 0.95, ryScale: 0.42, colorKind: 'secondary' });
        spots.push({ segIndex: 6.4, lateral: 0.3, rxScale: 1.0, ryScale: 0.38, colorKind: 'secondary' });
        spots.push({ segIndex: 6.4, lateral: -0.3, rxScale: 1.0, ryScale: 0.38, colorKind: 'secondary' });
        spots.push({ segIndex: 4.0, lateral: 0, rxScale: 1.55, ryScale: 0.48, colorKind: 'accent' });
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
    const scale = 0.58 + this.record.growth * 0.56;
    this.bodyLength = 82 * scale;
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
    for (let i = 0; i < 7; i++) {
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

    const diff = angleDiff(this.angle, this.targetAngle);
    const turnRate = 2.35 + (this.interestPoint ? 1.35 : 0);
    const step = clamp(diff, -turnRate * dt, turnRate * dt);
    this.turnVelocity = lerp(this.turnVelocity, step / Math.max(0.001, dt), dt * 6);
    this.angle += step;

    const desiredSpeed = this.interestPoint
      ? this.baseSpeed * (1.28 + this.interestPoint.strength * 0.25)
      : this.baseSpeed * (0.85 + Math.sin(this.swimPhase * 0.25) * 0.12);
    this.speed = lerp(this.speed, desiredSpeed, dt * 2.2);

    this.x += Math.cos(this.angle) * this.speed * dt;
    this.y += Math.sin(this.angle) * this.speed * dt;

    this.depth = lerp(this.depth, this.targetDepth, dt * 0.8);

    const waveSpeed = 2.7 + (this.speed / 28) * 2.1;
    this.swimPhase += waveSpeed * dt;

    const segLen = this.bodyLength / (NUM_SEGMENTS - 1);
    this.spine[0].x = this.x;
    this.spine[0].y = this.y;

    for (let i = 1; i < NUM_SEGMENTS; i++) {
      const prev = this.spine[i - 1];
      const curr = this.spine[i];
      const dx = curr.x - prev.x;
      const dy = curr.y - prev.y;
      let segAngle = Math.atan2(dy, dx);

      const t = i / (NUM_SEGMENTS - 1);
      const swayAmp = (0.014 + Math.pow(t, 1.55) * 0.088) * (this.speed / 34);
      segAngle += Math.sin(this.swimPhase - i * 0.5) * swayAmp;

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
    const dx = prev.x - next.x;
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
    const snoutX = head.x + headN.tx * this.maxHalfWidth * 0.58;
    const snoutY = head.y + headN.ty * this.maxHalfWidth * 0.58;

    // 1. Soft submerged shadow cast onto deep teal floor
    const shadowOffX = this.depth * 18;
    const shadowOffY = this.depth * 24;
    const shadowAlpha = clamp(0.38 - (this.depth - 0.5) * 0.16, 0.18, 0.38);

    shadow.moveTo(snoutX + shadowOffX, snoutY + shadowOffY);
    for (let i = 0; i < NUM_SEGMENTS; i++) {
      shadow.lineTo(leftPts[i].x + shadowOffX, leftPts[i].y + shadowOffY);
    }
    for (let i = NUM_SEGMENTS - 1; i >= 0; i--) {
      shadow.lineTo(rightPts[i].x + shadowOffX, rightPts[i].y + shadowOffY);
    }
    shadow.closePath();
    shadow.fill({ color: 0x021218, alpha: shadowAlpha });

    const mid = this.spine[5];
    shadow
      .ellipse(
        mid.x + shadowOffX,
        mid.y + shadowOffY,
        this.bodyLength * 0.45,
        this.maxHalfWidth * 1.18,
      )
      .fill({ color: 0x021218, alpha: shadowAlpha * 0.28 });

    // 2. Flowing translucent butterfly-koi veil fins (ART-06 sprites or procedural fallback)
    const isGold = this.genome.patternType === 'ogon';
    const isAsagi = this.genome.patternType === 'asagi';
    const finBaseColor = isGold
      ? lerpColor(this.genome.baseColor, 0xfff3c4, 0.52)
      : isAsagi
        ? lerpColor(this.genome.secondaryColor, 0xffffff, 0.36)
        : 0xf4f9fa;
    const finScale = Math.max(1.08, this.genome.finLength * 1.18);
    const flutter = Math.sin(this.swimPhase * 0.85 + 0.4) * 0.14;
    const pec = this.getSpinePoint(3.0);
    const tailBase = this.spine[NUM_SEGMENTS - 1];
    const tailN = this.getSegmentNormal(NUM_SEGMENTS - 1);

    if (
      this.tailSprite &&
      this.pecLeftSprite &&
      this.pecRightSprite &&
      this.tailFrame &&
      this.pecFrame
    ) {
      this.finsGraphics.visible = false;
      this.finsSpriteGroup.visible = true;

      // Tail sprite hangs downward (+Y) from top-center anchor [0.5, 0.025]
      const targetTailLen = this.maxHalfWidth * 2.55 * finScale;
      const tailScale = targetTailLen / Math.max(1, this.tailFrame.height);
      const tailWag = Math.sin(this.swimPhase - NUM_SEGMENTS * 0.52) * 0.2;
      this.tailSprite.position.set(
        tailBase.x + tailN.tx * 2.0,
        tailBase.y + tailN.ty * 2.0,
      );
      this.tailSprite.rotation = Math.atan2(-tailN.ty, -tailN.tx) - Math.PI / 2 + tailWag;
      this.tailSprite.scale.set(tailScale);

      // Pectoral sprite flows down-right (+X, +Y) from top-left anchor [0.05, 0.04]
      const pecDiag = Math.hypot(this.pecFrame.width, this.pecFrame.height);
      const targetPecLen = this.maxHalfWidth * 2.0 * finScale;
      const pecScale = targetPecLen / Math.max(1, pecDiag);
      const pecHeading = Math.atan2(pec.ty, pec.tx);

      // Right side (+n): unflipped (+scale.x), local +X -> +n, local +Y -> -t
      this.pecRightSprite.position.set(
        pec.x + pec.nx * pec.halfW * 0.65,
        pec.y + pec.ny * pec.halfW * 0.65,
      );
      this.pecRightSprite.rotation = pecHeading + Math.PI / 2 - flutter;
      this.pecRightSprite.scale.set(pecScale, pecScale);

      // Left side (-n): horizontally flipped (-scale.x), local -X -> -n, local +Y -> -t
      this.pecLeftSprite.position.set(
        pec.x - pec.nx * pec.halfW * 0.65,
        pec.y - pec.ny * pec.halfW * 0.65,
      );
      this.pecLeftSprite.rotation = pecHeading + Math.PI / 2 + flutter;
      this.pecLeftSprite.scale.set(-pecScale, pecScale);
    } else {
      this.finsGraphics.visible = true;
      this.finsSpriteGroup.visible = false;

      this.drawButterflyFin(
        fins,
        pec.x + pec.nx * pec.halfW * 0.72,
        pec.y + pec.ny * pec.halfW * 0.72,
        Math.atan2(pec.ny, pec.nx) + 0.52 + flutter,
        this.maxHalfWidth * 1.85 * finScale,
        this.maxHalfWidth * 0.96 * finScale,
        finBaseColor,
        0.56,
      );
      this.drawButterflyFin(
        fins,
        pec.x - pec.nx * pec.halfW * 0.72,
        pec.y - pec.ny * pec.halfW * 0.72,
        Math.atan2(-pec.ny, -pec.nx) - 0.52 - flutter,
        this.maxHalfWidth * 1.85 * finScale,
        this.maxHalfWidth * 0.96 * finScale,
        finBaseColor,
        0.56,
      );

      const pel = this.getSpinePoint(7.2);
      this.drawButterflyFin(
        fins,
        pel.x + pel.nx * pel.halfW * 0.65,
        pel.y + pel.ny * pel.halfW * 0.65,
        Math.atan2(pel.ny, pel.nx) + 0.65 - flutter * 0.5,
        this.maxHalfWidth * 1.05 * finScale,
        this.maxHalfWidth * 0.54 * finScale,
        finBaseColor,
        0.48,
      );
      this.drawButterflyFin(
        fins,
        pel.x - pel.nx * pel.halfW * 0.65,
        pel.y - pel.ny * pel.halfW * 0.65,
        Math.atan2(-pel.ny, -pel.nx) - 0.65 + flutter * 0.5,
        this.maxHalfWidth * 1.05 * finScale,
        this.maxHalfWidth * 0.54 * finScale,
        finBaseColor,
        0.48,
      );

      // Sweeping rounded butterfly veil tail (caudal fin)
      const tailLen = this.maxHalfWidth * 2.25 * finScale;
      const tailSpread = this.maxHalfWidth * 1.24 * finScale;
      const tailWave =
        Math.sin(this.swimPhase - NUM_SEGMENTS * 0.52) * this.maxHalfWidth * 0.72;

      const tipX = tailBase.x - tailN.tx * tailLen + tailN.nx * tailWave;
      const tipY = tailBase.y - tailN.ty * tailLen + tailN.ny * tailWave;
      const leftTipX = tipX + tailN.nx * tailSpread * 0.86;
      const leftTipY = tipY + tailN.ny * tailSpread * 0.86;
      const rightTipX = tipX - tailN.nx * tailSpread * 0.86;
      const rightTipY = tipY - tailN.ny * tailSpread * 0.86;
      const notchX =
        tailBase.x - tailN.tx * (tailLen * 0.52) + tailN.nx * tailWave * 0.45;
      const notchY =
        tailBase.y - tailN.ty * (tailLen * 0.52) + tailN.ny * tailWave * 0.45;

      fins
        .moveTo(tailBase.x + tailN.nx * 2.0, tailBase.y + tailN.ny * 2.0)
        .bezierCurveTo(
          tailBase.x - tailN.tx * tailLen * 0.28 + tailN.nx * tailSpread * 0.65,
          tailBase.y - tailN.ty * tailLen * 0.28 + tailN.ny * tailSpread * 0.65,
          tailBase.x - tailN.tx * tailLen * 0.68 + tailN.nx * tailSpread * 1.05 + tailN.nx * tailWave * 0.55,
          tailBase.y - tailN.ty * tailLen * 0.68 + tailN.ny * tailSpread * 1.05 + tailN.ny * tailWave * 0.55,
          leftTipX,
          leftTipY,
        )
        .bezierCurveTo(
          leftTipX - tailN.nx * tailSpread * 0.28 + tailN.tx * tailLen * 0.14,
          leftTipY - tailN.ny * tailSpread * 0.28 + tailN.ty * tailLen * 0.14,
          notchX + tailN.nx * tailSpread * 0.3 + tailN.tx * tailLen * 0.04,
          notchY + tailN.ny * tailSpread * 0.3 + tailN.ty * tailLen * 0.04,
          notchX,
          notchY,
        )
        .bezierCurveTo(
          notchX - tailN.nx * tailSpread * 0.3 + tailN.tx * tailLen * 0.04,
          notchY - tailN.ny * tailSpread * 0.3 + tailN.ty * tailLen * 0.04,
          rightTipX + tailN.nx * tailSpread * 0.28 + tailN.tx * tailLen * 0.14,
          rightTipY + tailN.ny * tailSpread * 0.28 + tailN.ty * tailLen * 0.14,
          rightTipX,
          rightTipY,
        )
        .bezierCurveTo(
          tailBase.x - tailN.tx * tailLen * 0.68 - tailN.nx * tailSpread * 1.05 + tailN.nx * tailWave * 0.55,
          tailBase.y - tailN.ty * tailLen * 0.68 - tailN.ny * tailSpread * 1.05 + tailN.ny * tailWave * 0.55,
          tailBase.x - tailN.tx * tailLen * 0.28 - tailN.nx * tailSpread * 0.65,
          tailBase.y - tailN.ty * tailLen * 0.28 - tailN.ny * tailSpread * 0.65,
          tailBase.x - tailN.nx * 2.0,
          tailBase.y - tailN.ny * 2.0,
        )
        .closePath()
        .fill({ color: finBaseColor, alpha: 0.6 });

      fins.stroke({ color: 0xffffff, alpha: 0.24, width: 0.8 });

      // Silky pearlescent inner veil near tail base for luminous translucent depth
      const innerLen = tailLen * 0.5;
      const innerSpread = tailSpread * 0.55;
      const innerTipX = tailBase.x - tailN.tx * innerLen + tailN.nx * tailWave * 0.45;
      const innerTipY = tailBase.y - tailN.ty * innerLen + tailN.ny * tailWave * 0.45;
      fins
        .moveTo(tailBase.x + tailN.nx * 1.6, tailBase.y + tailN.ny * 1.6)
        .quadraticCurveTo(
          tailBase.x - tailN.tx * innerLen * 0.5 + tailN.nx * innerSpread * 0.72,
          tailBase.y - tailN.ty * innerLen * 0.5 + tailN.ny * innerSpread * 0.72,
          innerTipX + tailN.nx * innerSpread * 0.5,
          innerTipY + tailN.ny * innerSpread * 0.5,
        )
        .lineTo(innerTipX, innerTipY)
        .quadraticCurveTo(
          tailBase.x - tailN.tx * innerLen * 0.5 - tailN.nx * innerSpread * 0.72,
          tailBase.y - tailN.ty * innerLen * 0.5 - tailN.ny * innerSpread * 0.72,
          tailBase.x - tailN.nx * 1.6,
          tailBase.y - tailN.ny * 1.6,
        )
        .closePath()
        .fill({ color: 0xffffff, alpha: 0.2 });

      // Delicate radiating fin rays across the veil tail
      for (let r = -4; r <= 4; r++) {
        const f = Math.abs(r) / 4;
        const targetX = lerp(notchX, r < 0 ? rightTipX : leftTipX, f * 0.94);
        const targetY = lerp(notchY, r < 0 ? rightTipY : leftTipY, f * 0.94);
        fins
          .moveTo(tailBase.x, tailBase.y)
          .lineTo(targetX, targetY)
          .stroke({ color: 0xffffff, alpha: 0.22, width: 0.72 });
      }
    }

    // 3. Main koi body: deforming high-res cached Mesh (G2) or Graphics fallback
    if (this.meshRenderer) {
      for (let i = 0; i < NUM_SEGMENTS; i++) {
        this.normalsScratch[i] = this.getSegmentNormal(i);
      }
      const snoutExtend = this.bodyLength * KOI_SNOUT_UV_PAD;
      this.meshRenderer.updateFromSpine(
        this.spine,
        this.normalsScratch,
        this.maxHalfWidth,
        snoutExtend,
      );
    } else {
      body.moveTo(snoutX, snoutY);
      for (let i = 0; i < NUM_SEGMENTS; i++) {
        body.lineTo(leftPts[i].x, leftPts[i].y);
      }
      for (let i = NUM_SEGMENTS - 1; i >= 0; i--) {
        body.lineTo(rightPts[i].x, rightPts[i].y);
      }
      body.closePath();
      body.fill({ color: this.genome.baseColor, alpha: 0.99 });

      body.stroke({
        color: lerpColor(this.genome.baseColor, 0x0a252c, 0.38),
        alpha: 0.44,
        width: 2.0,
      });

      body.moveTo(snoutX - headN.tx * 2, snoutY - headN.ty * 2);
      for (let i = 0; i < NUM_SEGMENTS - 1; i++) {
        const p = this.spine[i];
        const { nx, ny } = this.getSegmentNormal(i);
        const hw = WIDTH_PROFILE[i] * this.maxHalfWidth * 0.76;
        body.lineTo(p.x + nx * hw, p.y + ny * hw);
      }
      for (let i = NUM_SEGMENTS - 2; i >= 0; i--) {
        const p = this.spine[i];
        const { nx, ny } = this.getSegmentNormal(i);
        const hw = WIDTH_PROFILE[i] * this.maxHalfWidth * 0.76;
        body.lineTo(p.x - nx * hw, p.y - ny * hw);
      }
      body.closePath();
      body.fill({
        color: lerpColor(this.genome.baseColor, 0xffffff, 0.14),
        alpha: 0.55,
      });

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
        const steps = 12;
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
          alpha: this.genome.patternType === 'ogon' ? 0.36 : 0.94,
        });
      }

      // Glossy eyes (drawn into texture when Mesh is active)
      const eyePt = this.getSpinePoint(1.1);
      const eyeOffset = eyePt.halfW * 0.84;
      const eyeR = Math.max(1.4, this.maxHalfWidth * 0.13);
      for (const side of [-1, 1]) {
        const ex = eyePt.x + eyePt.nx * eyeOffset * side;
        const ey = eyePt.y + eyePt.ny * eyeOffset * side;
        hi.circle(ex, ey, eyeR).fill({ color: 0x0b1216, alpha: 0.94 });
        hi.circle(ex + eyePt.tx * eyeR * 0.3, ey + eyePt.ty * eyeR * 0.3, eyeR * 0.38).fill({
          color: 0xffffff,
          alpha: 0.72,
        });
      }
    }

    // 4. Undulating translucent dorsal fin ridge along spine
    hi.moveTo(this.spine[4].x, this.spine[4].y);
    for (let i = 5; i <= 10; i++) {
      const p = this.spine[i];
      const n = this.getSegmentNormal(i);
      const sway = Math.sin(this.swimPhase - i * 0.65) * 2.8;
      hi.lineTo(p.x + n.nx * sway, p.y + n.ny * sway);
    }
    hi.stroke({
      color: lerpColor(finBaseColor, 0xffffff, 0.45),
      alpha: 0.46,
      width: Math.max(1.8, this.maxHalfWidth * 0.22),
      cap: 'round',
    });

    if (!this.meshRenderer) {
      const sheenAlpha = 0.2 + this.genome.metallicSheen * 0.26;
      hi.moveTo(this.spine[1].x, this.spine[1].y);
      for (let i = 2; i <= 7; i++) {
        hi.lineTo(this.spine[i].x, this.spine[i].y);
      }
      hi.stroke({
        color: 0xffffff,
        alpha: sheenAlpha,
        width: Math.max(2.2, this.maxHalfWidth * 0.34),
        cap: 'round',
      });
    }

    // Curling koi barbels (whiskers) anchored flush on the snout rim in both Mesh & Graphics modes
    const barbelOffset = this.meshRenderer
      ? this.bodyLength * KOI_SNOUT_UV_PAD * 0.55
      : this.maxHalfWidth * 0.48;
    const barbelX = head.x + headN.tx * barbelOffset;
    const barbelY = head.y + headN.ty * barbelOffset;
    const wLen = this.maxHalfWidth * 0.44;
    for (const side of [-1, 1]) {
      hi.moveTo(barbelX + headN.nx * 2.0 * side, barbelY + headN.ny * 2.0 * side)
        .quadraticCurveTo(
          barbelX + headN.tx * wLen * 0.5 + headN.nx * wLen * 0.85 * side,
          barbelY + headN.ty * wLen * 0.5 + headN.ny * wLen * 0.85 * side,
          barbelX + headN.tx * wLen * 0.16 + headN.nx * wLen * 1.15 * side,
          barbelY + headN.ty * wLen * 0.16 + headN.ny * wLen * 1.15 * side,
        )
        .stroke({ color: this.genome.baseColor, alpha: 0.72, width: 1.05 });
    }

    // Selection or breeding shimmer ring
    if (this.selected || this.spawnFlash > 0) {
      const pulse = 1 + Math.sin(this.swimPhase * 0.6) * 0.08;
      const ringAlpha = this.spawnFlash > 0 ? Math.min(0.88, this.spawnFlash * 0.6) : 0.68;
      const ringColor = this.spawnFlash > 0 ? 0xffe49e : 0x9ef7e3;
      hi.circle(mid.x, mid.y, this.bodyLength * 0.56 * pulse).stroke({
        color: ringColor,
        alpha: ringAlpha,
        width: this.spawnFlash > 0 ? 2.4 : 1.7,
      });
    }

    this.container.alpha = clamp(1 - (this.depth - 0.5) * 0.24, 0.86, 1.0);
  }

  private drawButterflyFin(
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
    const c1x = ax + cos * length * 0.42 + nx * width * 0.95;
    const c1y = ay + sin * length * 0.42 + ny * width * 0.95;
    const c2x = ax + cos * length * 0.72 - nx * width * 0.76;
    const c2y = ay + sin * length * 0.72 - ny * width * 0.76;

    g.moveTo(ax, ay)
      .quadraticCurveTo(c1x, c1y, tipX, tipY)
      .quadraticCurveTo(c2x, c2y, ax - nx * width * 0.24, ay - ny * width * 0.24)
      .closePath()
      .fill({ color, alpha });

    // Silky pearlescent inner sheen along fin base
    const innerTipX = ax + cos * length * 0.56;
    const innerTipY = ay + sin * length * 0.56;
    g.moveTo(ax, ay)
      .quadraticCurveTo(
        ax + cos * length * 0.24 + nx * width * 0.56,
        ay + sin * length * 0.24 + ny * width * 0.56,
        innerTipX,
        innerTipY,
      )
      .quadraticCurveTo(
        ax + cos * length * 0.34 - nx * width * 0.42,
        ay + sin * length * 0.34 - ny * width * 0.42,
        ax - nx * width * 0.14,
        ay - ny * width * 0.14,
      )
      .closePath()
      .fill({ color: 0xffffff, alpha: 0.18 });

    // Subtle veil fin rays
    for (let i = 0; i < 4; i++) {
      const f = i / 3;
      const rx = lerp(c1x, c2x, f * 0.68 + 0.14);
      const ry = lerp(c1y, c2y, f * 0.68 + 0.14);
      g.moveTo(ax, ay)
        .lineTo((tipX + rx) * 0.5, (tipY + ry) * 0.5)
        .stroke({ color: 0xffffff, alpha: 0.25, width: 0.72 });
    }
  }

  destroy(): void {
    this.meshRenderer?.destroy();
    this.meshRenderer = null;
    this.shadowGraphics.destroy();
    this.container.destroy({ children: true });
  }
}

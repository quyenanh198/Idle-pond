import { Container, Graphics } from 'pixi.js';
import type { KoiGenome, KoiRecord } from '../types';
import { angleDiff, clamp, lerp, lerpColor } from '../utils/random';
import { graphicsConfig } from '../config/graphicsConfig';
import { zenGardenAtlas } from '../assets/ZenGardenAtlas';
import { koiScale, layoutOf, lookOf, type Blob, type KoiLook } from './koiPattern';
import { KOI_STRIDE, KOI_TURN_PER_BEAT, KoiFins, poseSpine, type FinRoot, type Swim } from './koiMotion';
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
  colorKind: 'hi' | 'sumi';
}

const NUM_SEGMENTS = KOI_NUM_SEGMENTS;
const WIDTH_PROFILE = KOI_WIDTH_PROFILE;
const SHADOW_COLOR = 0x021218;
/** How far behind the nose a koi turns about, in body lengths. */
const PIVOT = 0.38;

/**
 * One koi. Its spine and fins play the swims made in Blender (`blender/koi.py`), blended by how hard it is
 * swimming and turning. The body is a deforming mesh or, on the eco preset, Graphics; the fins are the Zen Garden
 * `fins.webp` paintings (ART-06) with a procedural fallback.
 * - Swims as carp do: a few tail beats, then a glide. The beat keeps pace with the speed, so it never slides.
 * - Periodic wake emission hook for trailing silvery swimming arcs
 */
export class KoiEntity {
  readonly id: string;
  readonly shadowGraphics = new Container();
  readonly container = new Container();
  private shadowShape = new Graphics();
  private finsGraphics = new Graphics();
  private fins: KoiFins | null = null;
  private readonly tailRoot: FinRoot = { x: 0, y: 0, tx: 1, ty: 0 };
  private readonly sideRoots: FinRoot[] = Array.from({ length: 4 }, () => ({ x: 0, y: 0, tx: 1, ty: 0 }));
  private readonly swim: Swim = { phase: 0, effort: 1, turn: 0 };
  /** Seconds left of this way of moving. */
  private gaitTimer = Math.random() * 4;
  /** Swimming a few beats, gliding on, or hanging still in the water. */
  private gait: 'swim' | 'glide' | 'rest' = 'swim';
  private wanderClock = Math.random() * 1000;
  private bodyGraphics = new Graphics();
  private highlightGraphics = new Graphics();
  private meshRenderer: KoiMeshRenderer | null = null;
  private normalsScratch: SpineNormalData[] = Array.from(
    { length: NUM_SEGMENTS },
    () => ({ nx: 0, ny: 1, tx: 1, ty: 0 }),
  );

  record: KoiRecord;
  genome: KoiGenome;
  private look: KoiLook;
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
    this.look = lookOf(this.genome);
    this.x = x;
    this.y = y;
    this.angle = angle;
    this.targetAngle = angle;
    this.baseSpeed = 15 + Math.random() * 9;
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
    this.shadowGraphics.addChild(this.shadowShape);
    this.container.addChild(this.finsGraphics);
    this.initAtlasFins();

    if (graphicsConfig.koiRenderer === 'mesh') {
      try {
        this.meshRenderer = new KoiMeshRenderer(this.genome);
        this.container.addChild(this.meshRenderer.mesh);
        this.shadowGraphics.addChild(this.meshRenderer.createShadow(SHADOW_COLOR));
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
    const { look } = this;
    const tailPrefix = look.goldFins ? 'gold-tail' : 'pearl-tail';
    const tailEntry = zenGardenAtlas.getFrame(`${tailPrefix}-${suffix}`);
    const pecEntry = zenGardenAtlas.getFrame(`pectoral-${suffix}`);

    if (!tailEntry || !pecEntry) return;

    this.fins = new KoiFins(tailEntry, pecEntry);
    const { mesh } = this.fins.body;
    mesh.alpha = 0.88;
    mesh.tint = look.goldFins ? 0xfff0cc : look.fin;
    this.container.addChild(mesh);
    this.shadowGraphics.addChild(this.fins.body.createShadow(SHADOW_COLOR));
  }

  /** The pattern as plain ovals, for when the body cannot be drawn as a mesh. */
  private buildSpots(genome: KoiGenome): PatternSpot[] {
    const layout = layoutOf(genome);
    const spot = (b: Blob, colorKind: PatternSpot['colorKind']): PatternSpot => ({
      segIndex: b.s,
      lateral: b.v * 0.5,
      rxScale: b.r * 0.7,
      ryScale: Math.min(0.95, b.w),
      colorKind,
    });
    return [...layout.hi.map((b) => spot(b, 'hi')), ...layout.sumi.map((b) => spot(b, 'sumi'))];
  }

  updateRecord(record: KoiRecord): void {
    this.record = record;
    this.updateDimensions();
  }

  private updateDimensions(): void {
    const scale = koiScale(this.record.growth) * (0.94 + 0.12 * this.genome.traits.body);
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

  /** A slowly changing turn, left and right, made of two waves that never line up the same way twice. */
  wanderBend(dt: number): number {
    this.wanderClock += dt;
    return 0.34 * Math.sin(this.wanderClock * 0.13) + 0.24 * Math.sin(this.wanderClock * 0.31 + 1.7);
  }

  stepPhysics(dt: number): void {
    if (this.spawnFlash > 0) {
      this.spawnFlash = Math.max(0, this.spawnFlash - dt);
    }

    const swim = this.swim;
    // Food is worth hurrying for; a ripple only draws a slow, curious look.
    const eager = this.interestPoint ? clamp(this.interestPoint.strength / 1.3, 0, 1) ** 1.6 : 0;

    // The turn builds up and dies away; it never starts or stops at once.
    const diff = angleDiff(this.angle, this.targetAngle);
    const maxTurn = lerp(this.gait === 'rest' ? 0.16 : 0.5, 2.2, eager);
    const wantedTurn = clamp(diff * lerp(0.9, 2.6, eager), -maxTurn, maxTurn);
    this.turnVelocity += (wantedTurn - this.turnVelocity) * (1 - Math.exp(-dt * lerp(1.5, 4.5, eager)));

    // A few unhurried beats of the tail, then a long glide, and now and then a rest.
    this.gaitTimer -= dt;
    if (this.gaitTimer <= 0) {
      if (this.gait === 'swim') {
        this.gait = Math.random() < 0.16 ? 'rest' : 'glide';
        this.gaitTimer = this.gait === 'rest' ? 6 + Math.random() * 7 : 2.6 + Math.random() * 3.2;
      } else {
        this.gait = 'swim';
        this.gaitTimer = 4.5 + Math.random() * 5;
      }
    }
    // A fish that has to come about works its tail.
    const gait = eager > 0.2 || Math.abs(diff) > 1.1 ? 'swim' : this.gait;
    const cruising = lerp(this.baseSpeed * 1.2, 50, eager) * (1 - 0.55 * Math.min(1, Math.abs(diff) / 1.5));
    const wantedSpeed = gait === 'swim' ? cruising : this.baseSpeed * (gait === 'glide' ? 0.55 : 0.14);
    this.speed += (wantedSpeed - this.speed) * (1 - Math.exp(-dt * (gait === 'swim' ? lerp(0.8, 1.9, eager) : 0.4)));
    const wantedEffort = gait === 'swim' ? lerp(0.66, 1, eager) : 0;
    swim.effort += (wantedEffort - swim.effort) * (1 - Math.exp(-dt * lerp(1.3, 3, eager)));

    // One beat carries the fish one stride, whatever its size, so big fish beat slowly.
    const beats = clamp(this.speed / (KOI_STRIDE * this.bodyLength), 0.2, 1.7);
    this.swimPhase += lerp(0.2, beats, clamp(swim.effort * 1.6, 0, 1)) * dt * Math.PI * 2;
    swim.phase = this.swimPhase / (Math.PI * 2);
    const wantedCurl = clamp(-this.turnVelocity / (KOI_TURN_PER_BEAT * Math.max(0.42, beats)), -1.1, 1.1);
    swim.turn += (wantedCurl - swim.turn) * (1 - Math.exp(-dt * lerp(2.5, 7, eager)));

    // Turn about the middle of the body, then move ahead.
    const arm = PIVOT * this.bodyLength;
    const midX = this.x - Math.cos(this.angle) * arm;
    const midY = this.y - Math.sin(this.angle) * arm;
    this.angle += this.turnVelocity * dt;
    this.x = midX + Math.cos(this.angle) * (arm + this.speed * dt);
    this.y = midY + Math.sin(this.angle) * (arm + this.speed * dt);

    this.depth = lerp(this.depth, this.targetDepth, dt * lerp(0.25, 0.9, eager));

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
    const shadow = this.shadowShape;

    poseSpine(this.spine, this.x, this.y, this.angle, this.bodyLength, this.swim);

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

    const mid = this.spine[5];
    this.shadowGraphics.position.set(shadowOffX, shadowOffY);
    this.shadowGraphics.alpha = shadowAlpha;
    // With the mesh body, body and fins cast their own moving outline.
    if (!this.meshRenderer) {
      shadow.moveTo(snoutX, snoutY);
      for (let i = 0; i < NUM_SEGMENTS; i++) shadow.lineTo(leftPts[i].x, leftPts[i].y);
      for (let i = NUM_SEGMENTS - 1; i >= 0; i--) shadow.lineTo(rightPts[i].x, rightPts[i].y);
      shadow.closePath();
      shadow.fill({ color: SHADOW_COLOR });
    }

    // 2. Flowing translucent butterfly-koi veil fins (ART-06 sprites or procedural fallback)
    const finBaseColor = lerpColor(this.look.fin, 0xf4f9fa, 0.3);
    const finScale = Math.max(1.08, this.genome.finLength * 1.18);
    const flutter = Math.sin(this.swimPhase * 0.85 + 0.4) * 0.14;
    const pec = this.getSpinePoint(3.0);
    const tailBase = this.spine[NUM_SEGMENTS - 1];
    const tailN = this.getSegmentNormal(NUM_SEGMENTS - 1);

    if (this.fins) {
      this.finsGraphics.visible = false;
      this.tailRoot.x = tailBase.x + tailN.tx * 2;
      this.tailRoot.y = tailBase.y + tailN.ty * 2;
      this.tailRoot.tx = tailN.tx;
      this.tailRoot.ty = tailN.ty;
      const rear = this.getSpinePoint(7.2);
      this.sideRoots.forEach((root, i) => {
        const from = i < 2 ? pec : rear;
        const side = i % 2 === 0 ? -1 : 1; // the normal points to the fish's right
        root.x = from.x + from.nx * from.halfW * 0.65 * side;
        root.y = from.y + from.ny * from.halfW * 0.65 * side;
        root.tx = from.tx;
        root.ty = from.ty;
      });
      this.fins.update(this.swim, this.tailRoot, this.maxHalfWidth * 2.55 * finScale, this.sideRoots, this.maxHalfWidth * 2.0 * finScale);
    } else {
      this.finsGraphics.visible = true;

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
      body.fill({ color: this.look.ground, alpha: 0.99 });

      body.stroke({
        color: lerpColor(this.look.ground, 0x0a252c, 0.38),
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
        color: lerpColor(this.look.ground, 0xffffff, 0.14),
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
          spot.colorKind === 'hi' ? this.look.hi : this.look.sumi;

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
          alpha: 0.94,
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
      const sway = Math.sin(this.swimPhase - i * 0.65) * (0.7 + 1.5 * this.swim.effort);
      hi.lineTo(p.x + n.nx * sway, p.y + n.ny * sway);
    }
    hi.stroke({
      color: lerpColor(finBaseColor, 0xffffff, 0.45),
      alpha: 0.46,
      width: Math.max(1.8, this.maxHalfWidth * 0.22),
      cap: 'round',
    });

    if (!this.meshRenderer) {
      const sheenAlpha = 0.2 + this.genome.traits.skin * 0.26;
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
        .stroke({ color: this.look.ground, alpha: 0.72, width: 1.05 });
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
    this.shadowGraphics.destroy({ children: true });
    this.container.destroy({ children: true });
    this.fins?.body.destroyGeometry();
    this.fins = null;
    this.meshRenderer?.destroy();
    this.meshRenderer = null;
  }
}

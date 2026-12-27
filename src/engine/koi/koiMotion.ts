import motion from '../../assets/motion/koi.json';
import type { AtlasFrameEntry } from '../assets/ZenGardenAtlas';
import { Texture } from 'pixi.js';
import { addPose, decode, PoseMesh, type Clip } from '../motion/MotionModel';
import { clamp } from '../utils/random';

/** Body lengths travelled in one tail beat. */
export const KOI_STRIDE = motion.stride;
/** Heading change in one beat of the turning swim, in radians. */
export const KOI_TURN_PER_BEAT = motion.turn;

const SEGMENTS = 14;
const TAIL_RAYS = 13;
const clip = (data: string): Clip => ({ frames: motion.beat, values: decode(data, motion.scale) });

const wave = clip(motion.spine);

interface FinClips {
  tail: Clip;
  left: Clip;
  right: Clip;
}

const load = (name: 'cruise' | 'glide' | 'turn'): FinClips => ({
  tail: clip(motion.tail.clips[name]),
  left: clip(motion.pec.clips[name].l),
  right: clip(motion.pec.clips[name].r),
});

/** The same swim seen in a mirror: left and right change places, half a beat later. */
function mirror(source: Clip, partner: (index: number) => number): Clip {
  const { frames, values } = source;
  const n = values.length / frames;
  const out = new Float32Array(values.length);
  for (let f = 0; f < frames; f++) {
    const from = ((f + frames / 2) % frames) * n;
    for (let i = 0; i < n / 2; i++) {
      out[f * n + i * 2] = values[from + partner(i) * 2];
      out[f * n + i * 2 + 1] = -values[from + partner(i) * 2 + 1];
    }
  }
  return { frames, values: out };
}

const cruise = load('cruise');
const glide = load('glide');
const turnLeft = load('turn');
const turnRight: FinClips = {
  tail: mirror(turnLeft.tail, (i) => i - (i % TAIL_RAYS) * 2 + TAIL_RAYS - 1),
  left: mirror(turnLeft.right, (i) => i),
  right: mirror(turnLeft.left, (i) => i),
};

export interface Swim {
  /** Tail beats so far; only the fraction matters. */
  phase: number;
  /** 0 gliding, 1 swimming. */
  effort: number;
  /** -1 a full right turn, 1 a full left turn. */
  turn: number;
}

const swing = new Float32Array(SEGMENTS);

/** Lays the spine out behind the head at (x, y): the body curls into a turn, and the wave runs down it. */
export function poseSpine(spine: Array<{ x: number; y: number }>, x: number, y: number, angle: number, length: number, swim: Swim): void {
  swing.fill(0);
  addPose(swing, wave, swim.phase, (0.16 + 0.84 * swim.effort) * length);
  const piece = length / (SEGMENTS - 1);
  let px = x;
  let py = y;
  let before = angle;
  for (let i = 0; i < SEGMENTS; i++) {
    const s = i / (SEGMENTS - 1);
    // On screen y points down, so a left turn makes the heading smaller and leaves the tail at a larger one.
    const a = angle + swim.turn * motion.bend * Math.pow(s, 1.2);
    if (i > 0) {
      px -= Math.cos((a + before) / 2) * piece;
      py -= Math.sin((a + before) / 2) * piece;
    }
    before = a;
    spine[i].x = px + Math.sin(a) * swing[i];
    spine[i].y = py - Math.cos(a) * swing[i];
  }
}

export interface FinRoot {
  x: number;
  y: number;
  /** Unit vector towards the head. */
  tx: number;
  ty: number;
}

const tailPose = new Float32Array(motion.tail.uv.length);
const leftPose = new Float32Array(motion.pec.uv.length);
const rightPose = new Float32Array(motion.pec.uv.length);

/** All the fins of one koi as a single mesh: tail, side fins, and the small pair behind them. */
export class KoiFins {
  readonly body: PoseMesh;
  private readonly tailAspect: number;
  private readonly sideX: number;
  private readonly sideY: number;

  constructor(tail: AtlasFrameEntry, side: AtlasFrameEntry) {
    const uvs: number[] = [];
    const triangles: number[] = [];
    const add = (part: { uv: number[]; triangles: number[] }, entry: AtlasFrameEntry) => {
      const base = uvs.length / 2;
      const { frame, source } = entry.texture;
      for (let i = 0; i < part.uv.length; i += 2) {
        uvs.push((frame.x + part.uv[i] * frame.width) / source.width, (frame.y + part.uv[i + 1] * frame.height) / source.height);
      }
      for (const t of part.triangles) triangles.push(base + t);
    };
    for (let i = 0; i < 2; i++) add(motion.pec, side);
    add(motion.tail, tail);
    for (let i = 0; i < 2; i++) add(motion.pec, side);
    this.body = new PoseMesh(new Texture({ source: tail.texture.source }), uvs, triangles);
    this.tailAspect = tail.width / tail.height;
    const diagonal = Math.hypot(side.width, side.height);
    this.sideX = side.height / diagonal;
    this.sideY = side.width / diagonal;
  }

  update(swim: Swim, tail: FinRoot, tailLength: number, sides: FinRoot[], sideLength: number): void {
    const turning = clamp(Math.abs(swim.turn), 0, 1);
    const turn = swim.turn > 0 ? turnLeft : turnRight;
    const straight = 1 - turning;
    const mix = (out: Float32Array, part: keyof FinClips) => {
      out.fill(0);
      addPose(out, cruise[part], swim.phase, straight * swim.effort);
      addPose(out, glide[part], swim.phase, straight * (1 - swim.effort));
      addPose(out, turn[part], swim.phase, turning);
    };
    mix(tailPose, 'tail');
    mix(leftPose, 'left');
    mix(rightPose, 'right');

    // sides: front left, front right, rear left, rear right
    let at = 0;
    at = this.place(at, leftPose, sides[2], sideLength * 0.5 * this.sideX, sideLength * 0.5 * this.sideY);
    at = this.place(at, rightPose, sides[3], sideLength * 0.5 * this.sideX, sideLength * 0.5 * this.sideY);
    at = this.place(at, tailPose, tail, tailLength, tailLength * this.tailAspect);
    at = this.place(at, leftPose, sides[0], sideLength * this.sideX, sideLength * this.sideY);
    this.place(at, rightPose, sides[1], sideLength * this.sideX, sideLength * this.sideY);
    this.body.commit();
  }

  private place(at: number, pose: Float32Array, root: FinRoot, scaleX: number, scaleY: number): number {
    const out = this.body.positions;
    for (let i = 0; i < pose.length; i += 2) {
      const forward = pose[i] * scaleX;
      const left = pose[i + 1] * scaleY;
      out[at++] = root.x + root.tx * forward + root.ty * left;
      out[at++] = root.y + root.ty * forward - root.tx * left;
    }
    return at;
  }
}

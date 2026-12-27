import { Texture } from 'pixi.js';
import type { KoiGenome } from '../types';
import { clamp, lerp } from '../utils/random';
import { KOI_NUM_SEGMENTS, KOI_WIDTH_PROFILE, layoutOf, lookOf, widthAt } from './koiPattern';

export { KOI_NUM_SEGMENTS, KOI_WIDTH_PROFILE };

const TEX_W = 320;
const TEX_H = 120;
/** Texture X fraction allocated ahead of spine[0] for rounded snout. */
export const KOI_SNOUT_UV_PAD = 0.065;
/** Texture half-height ratio relative to maxHalfWidth (leaves subtle AA margin). */
export const KOI_WIDTH_UV_PAD = 1.14;

interface CacheEntry {
  texture: Texture;
  refs: number;
}

const textureCache = new Map<string, CacheEntry>();

export function clearKoiBodyTextureCache(): void {
  for (const entry of textureCache.values()) {
    entry.texture.destroy(true);
  }
  textureCache.clear();
}

export function getKoiGenomeCacheKey(genome: KoiGenome): string {
  const { genes, traits } = genome;
  return [
    genome.patternType,
    Object.values(genes).join(''),
    Object.values(traits).map((t) => Math.round(t * 100)).join('.'),
    genome.tancho ? 't' : '',
    genome.spotSeed,
  ].join('|');
}

/** The body painted on its own, head to the left. */
export function paintKoiBody(genome: KoiGenome): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = TEX_W;
  canvas.height = TEX_H;
  const ctx = canvas.getContext('2d');
  if (ctx) paintKoiBodyTexture(ctx, genome, TEX_W, TEX_H);
  return canvas;
}

export function getOrCreateKoiBodyTexture(genome: KoiGenome): Texture {
  const key = getKoiGenomeCacheKey(genome);
  const existing = textureCache.get(key);
  if (existing) {
    existing.refs += 1;
    return existing.texture;
  }

  const texture = Texture.from(paintKoiBody(genome));
  textureCache.set(key, { texture, refs: 1 });
  return texture;
}

export function releaseKoiBodyTexture(genome: KoiGenome): void {
  const key = getKoiGenomeCacheKey(genome);
  const entry = textureCache.get(key);
  if (!entry) return;
  entry.refs -= 1;
  if (entry.refs <= 0) {
    entry.texture.destroy(true);
    textureCache.delete(key);
  }
}

export function getCachedKoiTextureCount(): number {
  return textureCache.size;
}

function buildBodyPath(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
): { snoutX: number; cy: number; maxHW: number; segToX: (s: number) => number; segToHW: (s: number) => number } {
  const cy = h * 0.5;
  const maxHW = cy / KOI_WIDTH_UV_PAD;
  const startX = w * KOI_SNOUT_UV_PAD;
  const endX = w * 0.99;
  const segSpan = (endX - startX) / (KOI_NUM_SEGMENTS - 1);

  const segToX = (s: number) => startX + s * segSpan;
  const segToHW = (s: number) => {
    const c = clamp(s, 0, KOI_NUM_SEGMENTS - 1);
    const i0 = Math.floor(c);
    const i1 = Math.min(KOI_NUM_SEGMENTS - 1, i0 + 1);
    return lerp(KOI_WIDTH_PROFILE[i0], KOI_WIDTH_PROFILE[i1], c - i0) * maxHW;
  };

  const snoutX = w * 0.014;
  ctx.beginPath();
  ctx.moveTo(snoutX, cy);

  ctx.quadraticCurveTo(startX - 4, cy - segToHW(0) * 0.96, segToX(0), cy - segToHW(0));
  for (let i = 1; i < KOI_NUM_SEGMENTS; i++) {
    const px = segToX(i - 1);
    const py = cy - segToHW(i - 1);
    const cx = segToX(i);
    const cyPt = cy - segToHW(i);
    ctx.quadraticCurveTo(px, py, (px + cx) * 0.5, (py + cyPt) * 0.5);
  }
  ctx.lineTo(segToX(KOI_NUM_SEGMENTS - 1), cy - segToHW(KOI_NUM_SEGMENTS - 1));
  ctx.lineTo(segToX(KOI_NUM_SEGMENTS - 1), cy + segToHW(KOI_NUM_SEGMENTS - 1));

  for (let i = KOI_NUM_SEGMENTS - 2; i >= 0; i--) {
    const px = segToX(i + 1);
    const py = cy + segToHW(i + 1);
    const cx = segToX(i);
    const cyPt = cy + segToHW(i);
    ctx.quadraticCurveTo(px, py, (px + cx) * 0.5, (py + cyPt) * 0.5);
  }
  ctx.lineTo(segToX(0), cy + segToHW(0));
  ctx.quadraticCurveTo(startX - 4, cy + segToHW(0) * 0.96, snoutX, cy);
  ctx.closePath();

  return { snoutX, cy, maxHW, segToX, segToHW };
}

const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

const rgb = (hex: number): [number, number, number] => [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];

const SCALE_W = 10;
const SCALE_H = 9;

/** Colours the skin point by point: ground, red, black, then scales. */
function paintSkin(ctx: CanvasRenderingContext2D, genome: KoiGenome, w: number, h: number): void {
  const look = lookOf(genome);
  const { hiAt, sumiAt, hiLevel, sumiLevel } = layoutOf(genome, look);
  const { traits } = genome;
  const cy = h / 2;
  const maxHW = cy / KOI_WIDTH_UV_PAD;
  const startX = w * KOI_SNOUT_UV_PAD;
  const span = (w * 0.99 - startX) / (KOI_NUM_SEGMENTS - 1);
  const image = ctx.createImageData(w, h);
  const data = image.data;

  const ground = rgb(look.ground);
  const hi = rgb(look.hi);
  const sumi = rgb(look.sumi);
  const net = rgb(look.net);
  // A crisp edge is a sharp step; a poor one bleeds into the ground.
  const soft = lerp(0.42, 0.05, traits.kiwa);
  const scaled = !look.bare;
  const netStrength = { none: 0, robe: 0.8, ground: genome.genes.bekko > 0 ? 0.62 : 0.34, pale: 0.72, pine: 0.7 }[look.netStyle];

  for (let y = 0; y < h; y++) {
    const u = (y - cy) / maxHW;
    for (let x = 0; x < w; x++) {
      const s = (x - startX) / span;
      const half = widthAt(s);
      const v = clamp(u / half, -1.25, 1.25);

      const red = look.hiStyle === 'none' ? 0 : smooth(hiLevel - soft, hiLevel + soft * 0.5, hiAt(s, v));
      const black = look.sumiStyle === 'none' ? 0 : smooth(sumiLevel - soft * 0.8, sumiLevel + soft * 0.4, sumiAt(s, v));

      let r = lerp(ground[0], hi[0], red);
      let g = lerp(ground[1], hi[1], red);
      let b = lerp(ground[2], hi[2], red);

      // The head has no scales.
      const body = smooth(2.5, 3.1, s) * smooth(13.4, 12.2, s);
      if (scaled && body > 0) {
        const col = Math.floor(x / SCALE_W);
        const shift = col % 2 ? SCALE_H / 2 : 0;
        const row = Math.floor((y - cy + shift) / SCALE_H);
        const dx = x / SCALE_W - col; // 0 at the front of the scale, 1 at its free edge
        const dy = ((y - cy + shift) / SCALE_H - row) * 2 - 1;
        const rim = smooth(0.72, 1.0, dx + dy * dy * 0.42);
        const heart = 1 - smooth(0.1, 0.62, Math.hypot((dx - 0.45) * 1.3, dy * 0.8));

        let amount = 0;
        if (look.netStyle === 'robe') amount = rim * red;
        else if (look.netStyle === 'ground') amount = rim * (1 - red * 0.65);
        else if (look.netStyle === 'pale') amount = rim * (1 - red);
        else if (look.netStyle === 'pine') amount = heart;
        amount *= netStrength * body;
        r = lerp(r, net[0], amount);
        g = lerp(g, net[1], amount);
        b = lerp(b, net[2], amount);

        const plain = rim * body * (look.netStyle === 'none' || look.netStyle === 'robe' ? 0.12 : 0.05);
        r *= 1 - plain;
        g *= 1 - plain;
        b *= 1 - plain;

        if (look.ginrin) {
          const n = Math.imul(col * 73 + row * 151 + genome.spotSeed, 2654435761) >>> 0;
          const glint = heart * body * (n % 100) * 0.0085;
          r = lerp(r, 255, glint);
          g = lerp(g, 253, glint);
          b = lerp(b, 240, glint);
        }
      }

      r = lerp(r, sumi[0], black);
      g = lerp(g, sumi[1], black);
      b = lerp(b, sumi[2], black);

      if (look.metal) {
        // Metal throws back a broad, even light, brightest along the back and on the head.
        const shine = (0.1 + 0.26 * traits.skin) * Math.exp(-((v * 1.7) ** 2)) * (1 - black * 0.6);
        r = lerp(r, 255, shine);
        g = lerp(g, 250, shine);
        b = lerp(b, 232, shine);
      }

      const i = (y * w + x) * 4;
      data[i] = r;
      data[i + 1] = g;
      data[i + 2] = b;
      data[i + 3] = 255;
    }
  }

  // putImageData ignores the clip, so go through a canvas of its own.
  const tmp = document.createElement('canvas');
  tmp.width = w;
  tmp.height = h;
  tmp.getContext('2d')?.putImageData(image, 0, 0);
  ctx.drawImage(tmp, 0, 0);

  if (look.bare) {
    // German scales: one row of mirror scales on each side of the back fin.
    const shade = look.hiStyle === 'flank' ? '24, 46, 84' : '34, 44, 54';
    for (let s = 3.1; s < 11.6; s += 0.42) {
      const x = startX + s * span;
      const size = 1.6 + widthAt(s) * 3.4;
      for (const side of [-1, 1]) {
        ctx.fillStyle = `rgba(${shade}, 0.5)`;
        ctx.beginPath();
        ctx.ellipse(x, cy + side * (size * 0.95 + 0.6), size * 1.15, size * 0.82, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = `rgba(255, 255, 255, ${look.ginrin ? 0.7 : 0.3})`;
        ctx.beginPath();
        ctx.ellipse(x - size * 0.25, cy + side * (size * 0.95 + 0.6), size * 0.55, size * 0.36, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

function paintKoiBodyTexture(
  ctx: CanvasRenderingContext2D,
  genome: KoiGenome,
  w: number,
  h: number,
): void {
  const { snoutX, cy, maxHW, segToX, segToHW } = buildBodyPath(ctx, w, h);

  ctx.save();
  ctx.clip();
  paintSkin(ctx, genome, w, h);

  // 4. 3D cylindrical flank shading (adds believable volume under water)
  const cylGrad = ctx.createLinearGradient(0, cy - maxHW, 0, cy + maxHW);
  cylGrad.addColorStop(0, 'rgba(5, 22, 30, 0.46)');
  cylGrad.addColorStop(0.2, 'rgba(6, 24, 32, 0.14)');
  cylGrad.addColorStop(0.45, 'rgba(255, 255, 255, 0.14)');
  cylGrad.addColorStop(0.55, 'rgba(255, 255, 255, 0.09)');
  cylGrad.addColorStop(0.82, 'rgba(6, 24, 32, 0.16)');
  cylGrad.addColorStop(1, 'rgba(5, 22, 30, 0.48)');
  ctx.fillStyle = cylGrad;
  ctx.fillRect(0, 0, w, h);

  // Subtle gill curve lines behind head
  const gillX = segToX(2.05);
  const gillHW = segToHW(2.05);
  ctx.strokeStyle = 'rgba(14, 30, 36, 0.24)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(gillX - 8, cy, gillHW * 0.9, -0.85, -0.25);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(gillX - 8, cy, gillHW * 0.9, 0.25, 0.85);
  ctx.stroke();

  // 5. Sunlit dorsal metallic sheen highlight ridge
  const sheenStrength = 0.12 + genome.traits.skin * 0.26;
  const ridgeGrad = ctx.createLinearGradient(snoutX, 0, w * 0.72, 0);
  ridgeGrad.addColorStop(0, `rgba(255, 255, 255, ${sheenStrength * 0.4})`);
  ridgeGrad.addColorStop(0.24, `rgba(255, 255, 255, ${sheenStrength})`);
  ridgeGrad.addColorStop(0.8, `rgba(255, 255, 255, ${sheenStrength * 0.22})`);
  ridgeGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  // Layered ovals fade the light out to the sides.
  ctx.fillStyle = ridgeGrad;
  ctx.globalAlpha = 0.24;
  for (let i = 1; i <= 6; i++) {
    ctx.beginPath();
    ctx.ellipse(w * 0.34, cy - 1.5, w * (0.24 + i * 0.016), maxHW * 0.075 * i, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // 6. Glossy dark eyes with bright catchlights positioned cleanly inside head contour
  const eyeX = segToX(0.95);
  const eyeOff = segToHW(0.95) * 0.78;
  for (const side of [-1, 1]) {
    const ey = cy + eyeOff * side;
    ctx.fillStyle = 'rgba(8, 16, 20, 0.94)';
    ctx.beginPath();
    ctx.arc(eyeX, ey, 4.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.82)';
    ctx.beginPath();
    ctx.arc(eyeX - 1.3, ey - 1.3 * side, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();

  // Subtle crisp outer contour stroke to separate overlapping koi in deep water
  buildBodyPath(ctx, w, h);
  ctx.strokeStyle = 'rgba(8, 30, 36, 0.32)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
}

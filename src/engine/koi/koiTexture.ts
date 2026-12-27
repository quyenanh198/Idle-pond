import { Texture } from 'pixi.js';
import type { KoiGenome } from '../types';
import { clamp, createRng, hexToCss, lerp, lerpColor } from '../utils/random';
import { zenGardenAtlas } from '../assets/ZenGardenAtlas';

export const KOI_NUM_SEGMENTS = 14;

/**
 * Shared normalized top-down koi width profile (0 = snout, 1 = tail base).
 */
export const KOI_WIDTH_PROFILE = [
  0.32, 0.72, 0.96, 1.0, 0.94, 0.84, 0.71, 0.56, 0.43, 0.32, 0.23, 0.16, 0.12, 0.09,
];

const TEX_W = 256;
const TEX_H = 96;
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
  return [
    zenGardenAtlas.isLoaded() ? 'atlas' : 'proc',
    genome.patternType,
    genome.baseColor.toString(16),
    genome.secondaryColor.toString(16),
    genome.accentColor.toString(16),
    genome.spotSeed,
    Math.round(genome.metallicSheen * 100),
  ].join('|');
}

export function getOrCreateKoiBodyTexture(genome: KoiGenome): Texture {
  const key = getKoiGenomeCacheKey(genome);
  const existing = textureCache.get(key);
  if (existing) {
    existing.refs += 1;
    return existing.texture;
  }

  const canvas = document.createElement('canvas');
  canvas.width = TEX_W;
  canvas.height = TEX_H;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    paintKoiBodyTexture(ctx, genome, TEX_W, TEX_H);
  }

  const texture = Texture.from(canvas);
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

function paintTintedMask(
  ctx: CanvasRenderingContext2D,
  mask: { img: HTMLImageElement; x: number; y: number; w: number; h: number },
  colorHex: number,
  alpha: number,
): void {
  const tmp = document.createElement('canvas');
  tmp.width = TEX_W;
  tmp.height = TEX_H;
  const tctx = tmp.getContext('2d');
  if (!tctx) return;

  tctx.drawImage(mask.img, mask.x, mask.y, mask.w, mask.h, 0, 0, TEX_W, TEX_H);
  tctx.globalCompositeOperation = 'source-in';
  tctx.fillStyle = hexToCss(colorHex);
  tctx.fillRect(0, 0, TEX_W, TEX_H);

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.drawImage(tmp, 0, 0);
  ctx.restore();
}

function paintKoiBodyTexture(
  ctx: CanvasRenderingContext2D,
  genome: KoiGenome,
  w: number,
  h: number,
): void {
  const rng = createRng(genome.spotSeed);
  const { snoutX, cy, maxHW, segToX, segToHW } = buildBodyPath(ctx, w, h);

  ctx.save();
  ctx.clip();

  // 1. Base coat fill
  ctx.fillStyle = hexToCss(genome.baseColor);
  ctx.fillRect(0, 0, w, h);

  // 2. Organic breed markings: prefer ART-05 masks.png variant 1-3 stable by spotSeed
  const maskVariant = (Math.abs(genome.spotSeed) % 3) + 1;
  const maskFrame = zenGardenAtlas.getMaskFrame(`${genome.patternType}-${maskVariant}`);

  const drawOrganicPatch = (
    segIdx: number,
    lateralFrac: number,
    rxPx: number,
    ryPx: number,
    colorHex: number,
    alpha = 0.96,
  ) => {
    const px = segToX(segIdx);
    const hw = segToHW(segIdx);
    const py = cy + hw * lateralFrac;
    const rot = (rng() - 0.5) * 0.45;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(rot);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = hexToCss(colorHex);
    ctx.beginPath();
    const steps = 16;
    for (let k = 0; k <= steps; k++) {
      const a = (k / steps) * Math.PI * 2;
      const wobble = 1 + Math.sin(a * 3 + rng() * 0.4) * 0.1 + Math.cos(a * 5) * 0.05;
      const x = Math.cos(a) * rxPx * wobble;
      const y = Math.sin(a) * ryPx * wobble;
      if (k === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };

  if (maskFrame && genome.patternType !== 'tancho') {
    if (maskFrame.usage === 'pigment') {
      paintTintedMask(ctx, maskFrame, genome.secondaryColor, 0.96);
    } else {
      paintTintedMask(ctx, maskFrame, genome.secondaryColor, 0.45 + genome.metallicSheen * 0.35);
    }
    // Preserve multi-color accent spots for sanke/showa/asagi
    if (genome.patternType === 'sanke') {
      for (let i = 0; i < 4; i++) {
        drawOrganicPatch(1.6 + rng() * 9.2, (rng() - 0.5) * 0.72, 9 + rng() * 7, maxHW * (0.28 + rng() * 0.16), genome.accentColor, 0.95);
      }
    } else if (genome.patternType === 'showa') {
      for (let i = 0; i < 3; i++) {
        drawOrganicPatch(2.2 + rng() * 7.8, (rng() - 0.5) * 0.5, 13 + rng() * 9, maxHW * (0.44 + rng() * 0.22), genome.accentColor, 0.94);
      }
    } else if (genome.patternType === 'asagi') {
      drawOrganicPatch(4.4, 0, 48, maxHW * 0.44, genome.accentColor, 0.42);
    }
  } else switch (genome.patternType) {
    case 'tancho': {
      // Iconic crisp circular vermilion dot strictly centered on forehead (never bleeding into eyes)
      const tx = segToX(1.6);
      const ty = cy;
      const tr = maxHW * 0.44;
      const grad = ctx.createRadialGradient(tx - 2, ty - 2, 2, tx, ty, tr * 1.05);
      grad.addColorStop(0, hexToCss(lerpColor(genome.secondaryColor, 0xff8a65, 0.2)));
      grad.addColorStop(0.85, hexToCss(genome.secondaryColor));
      grad.addColorStop(1, hexToCss(lerpColor(genome.secondaryColor, 0x7a1212, 0.3)));
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(tx, ty, tr * 1.08, tr * 0.94, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'kohaku': {
      const count = 3 + Math.floor(rng() * 2);
      for (let i = 0; i < count; i++) {
        const s = 1.15 + (i / Math.max(1, count - 1)) * 8.6 + (rng() - 0.5) * 0.6;
        drawOrganicPatch(s, (rng() - 0.5) * 0.32, 24 + rng() * 14, maxHW * (0.72 + rng() * 0.24), genome.secondaryColor, 0.96);
      }
      break;
    }
    case 'sanke': {
      for (let i = 0; i < 3; i++) {
        const s = 1.2 + i * 3.1 + (rng() - 0.5) * 0.6;
        drawOrganicPatch(s, (rng() - 0.5) * 0.3, 22 + rng() * 12, maxHW * (0.72 + rng() * 0.22), genome.secondaryColor, 0.96);
      }
      for (let i = 0; i < 4; i++) {
        drawOrganicPatch(1.6 + rng() * 9.2, (rng() - 0.5) * 0.72, 9 + rng() * 7, maxHW * (0.28 + rng() * 0.16), genome.accentColor, 0.95);
      }
      break;
    }
    case 'showa': {
      for (let i = 0; i < 3; i++) {
        drawOrganicPatch(1.4 + i * 3.1 + (rng() - 0.5) * 0.6, (rng() - 0.5) * 0.32, 24 + rng() * 12, maxHW * (0.78 + rng() * 0.22), genome.secondaryColor, 0.97);
      }
      for (let i = 0; i < 3; i++) {
        drawOrganicPatch(2.2 + rng() * 7.8, (rng() - 0.5) * 0.5, 13 + rng() * 9, maxHW * (0.44 + rng() * 0.22), genome.accentColor, 0.94);
      }
      break;
    }
    case 'utsuri': {
      for (let i = 0; i < 4; i++) {
        drawOrganicPatch(1.2 + i * 2.5 + (rng() - 0.5) * 0.4, (rng() - 0.5) * 0.42, 16 + rng() * 10, maxHW * (0.78 + rng() * 0.25), genome.secondaryColor, 0.97);
      }
      break;
    }
    case 'ogon': {
      // Rich metallic golden dorsal gradient
      const gGrad = ctx.createLinearGradient(0, cy - maxHW, 0, cy + maxHW);
      gGrad.addColorStop(0, hexToCss(lerpColor(genome.accentColor, 0x8a520c, 0.35), 0.55));
      gGrad.addColorStop(0.5, hexToCss(genome.secondaryColor, 0.5));
      gGrad.addColorStop(1, hexToCss(lerpColor(genome.accentColor, 0x8a520c, 0.35), 0.55));
      ctx.fillStyle = gGrad;
      ctx.fillRect(0, 0, w, h);
      break;
    }
    case 'asagi': {
      // Cool slate-blue dorsal net with soft coral flanks
      drawOrganicPatch(2.8, -0.78, 30, maxHW * 0.45, genome.secondaryColor, 0.9);
      drawOrganicPatch(2.8, 0.78, 30, maxHW * 0.45, genome.secondaryColor, 0.9);
      drawOrganicPatch(6.8, -0.72, 26, maxHW * 0.42, genome.secondaryColor, 0.85);
      drawOrganicPatch(6.8, 0.72, 26, maxHW * 0.42, genome.secondaryColor, 0.85);
      drawOrganicPatch(4.4, 0, 48, maxHW * 0.46, genome.accentColor, 0.55);
      break;
    }
  }

  // 3. Subtle overlapping koi scale lattice (prominent on Ogon/Asagi, crisp on Kohaku/Tancho/Showa)
  const scaleAlpha =
    genome.patternType === 'ogon' || genome.patternType === 'asagi'
      ? 0.3
      : 0.12 + genome.metallicSheen * 0.15;
  ctx.strokeStyle =
    genome.patternType === 'showa'
      ? `rgba(255, 255, 255, ${scaleAlpha * 0.72})`
      : genome.patternType === 'ogon'
        ? `rgba(128, 72, 10, ${scaleAlpha * 0.85})`
        : `rgba(22, 34, 40, ${scaleAlpha})`;
  ctx.lineWidth = 1.05;

  const colStep = 9;
  const rowStep = 8;
  for (let col = 3; col < 26; col++) {
    const sx = col * colStep;
    const offset = col % 2 === 0 ? 0 : rowStep * 0.5;
    for (let row = -4; row <= 4; row++) {
      const sy = cy + row * rowStep + offset;
      ctx.beginPath();
      ctx.arc(sx, sy, 4.6, -Math.PI * 0.48, Math.PI * 0.48);
      ctx.stroke();

      // Delicate sunlit scale glints near the dorsal ridge for lively semi-realistic shimmer
      if (Math.abs(row) <= 1 && (genome.patternType === 'ogon' || genome.patternType === 'asagi' || genome.metallicSheen > 0.35)) {
        const glintAlpha =
          (genome.patternType === 'ogon' ? 0.34 : 0.18 + genome.metallicSheen * 0.18) *
          (col > 5 && col < 21 ? 1 : 0.45);
        ctx.fillStyle = `rgba(255, 252, 232, ${glintAlpha})`;
        ctx.beginPath();
        ctx.arc(sx + 1.4, sy, 1.45, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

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
  const sheenStrength = 0.22 + genome.metallicSheen * 0.28;
  const ridgeGrad = ctx.createLinearGradient(snoutX, 0, w * 0.72, 0);
  ridgeGrad.addColorStop(0, `rgba(255, 255, 255, ${sheenStrength * 0.4})`);
  ridgeGrad.addColorStop(0.24, `rgba(255, 255, 255, ${sheenStrength})`);
  ridgeGrad.addColorStop(0.8, `rgba(255, 255, 255, ${sheenStrength * 0.22})`);
  ridgeGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = ridgeGrad;
  ctx.beginPath();
  ctx.ellipse(w * 0.34, cy - 1.5, w * 0.32, maxHW * 0.22, 0, 0, Math.PI * 2);
  ctx.fill();

  // 6. Glossy dark eyes with bright catchlights positioned cleanly inside head contour
  const eyeX = segToX(0.95);
  const eyeOff = segToHW(0.95) * 0.78;
  for (const side of [-1, 1]) {
    const ey = cy + eyeOff * side;
    ctx.fillStyle = 'rgba(8, 16, 20, 0.94)';
    ctx.beginPath();
    ctx.arc(eyeX, ey, 3.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.82)';
    ctx.beginPath();
    ctx.arc(eyeX - 1.1, ey - 1.1 * side, 1.35, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();

  // Subtle crisp outer contour stroke to separate overlapping koi in deep water
  buildBodyPath(ctx, w, h);
  ctx.strokeStyle = 'rgba(8, 30, 36, 0.32)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
}

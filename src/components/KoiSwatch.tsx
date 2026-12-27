import type { KoiGenome } from '../engine/types';
import { getKoiGenomeCacheKey, paintKoiBody } from '../engine/koi/koiTexture';
import { lookOf } from '../engine/koi/koiPattern';
import { hexToCss } from '../engine/utils/random';

interface KoiSwatchProps {
  genome: KoiGenome;
  className?: string;
}

const pictures = new Map<string, string>();

/** The same painting the pond uses, so a card shows exactly the fish that will swim. */
function pictureOf(genome: KoiGenome): string {
  const key = getKoiGenomeCacheKey(genome);
  let url = pictures.get(key);
  if (!url) {
    if (pictures.size > 160) pictures.clear();
    url = paintKoiBody(genome).toDataURL();
    pictures.set(key, url);
  }
  return url;
}

/** Top-down picture of a koi for cards and modals, swimming to the right. */
export function KoiSwatch({ genome, className = 'w-14 h-7' }: KoiSwatchProps) {
  const look = lookOf(genome);
  const fin = hexToCss(look.goldFins ? 0xf6d483 : look.fin);
  return (
    <svg viewBox="0 0 80 38" className={className} aria-hidden="true">
      <path d="M56 12 C52 2 41 2 44 13 Z" fill={fin} opacity="0.75" />
      <path d="M56 26 C52 36 41 36 44 25 Z" fill={fin} opacity="0.75" />
      <path d="M20 19 C14 13 9 8 2 6 Q9 14 8 19 Q9 24 2 32 C9 30 14 25 20 19 Z" fill={fin} opacity="0.8" />
      <image href={pictureOf(genome)} x="-76" y="7.5" width="61" height="23" transform="scale(-1 1)" preserveAspectRatio="none" />
    </svg>
  );
}

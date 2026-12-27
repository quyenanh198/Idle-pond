import type { KoiGenome } from '../engine/types';
import { hexToCss } from '../engine/utils/random';

interface KoiSwatchProps {
  genome: KoiGenome;
  className?: string;
}

/**
 * Compact top-down SVG preview of a Koi's genome for cards, collection & breeding modals.
 */
export function KoiSwatch({ genome, className = 'w-14 h-7' }: KoiSwatchProps) {
  const base = hexToCss(genome.baseColor);
  const sec = hexToCss(genome.secondaryColor);
  const acc = hexToCss(genome.accentColor);
  const fin = genome.patternType === 'asagi' ? sec : base;

  return (
    <svg viewBox="0 0 80 38" className={className} aria-hidden="true">
      {/* Flowing pectoral & tail fins */}
      <path d="M52 13 C48 3 38 4 42 15 Z" fill={fin} opacity="0.65" />
      <path d="M52 25 C48 35 38 34 42 23 Z" fill={fin} opacity="0.65" />
      <path d="M22 19 L5 7 Q12 19 5 31 Z" fill={fin} opacity="0.72" />

      {/* Body silhouette */}
      <path
        d="M72 19 C69 9 54 7 40 10 C28 13 21 16 17 19 C21 22 28 25 40 28 C54 31 69 29 72 19 Z"
        fill={base}
        stroke="rgba(10,30,36,0.28)"
        strokeWidth="1"
      />

      {/* Pattern markings */}
      {genome.patternType === 'tancho' && (
        <circle cx="60" cy="19" r="5" fill={sec} />
      )}
      {genome.patternType === 'kohaku' && (
        <>
          <ellipse cx="56" cy="18" rx="8" ry="6" fill={sec} opacity="0.92" />
          <ellipse cx="38" cy="20" rx="7" ry="5" fill={sec} opacity="0.92" />
          <ellipse cx="26" cy="19" rx="4.5" ry="3.2" fill={sec} opacity="0.92" />
        </>
      )}
      {genome.patternType === 'sanke' && (
        <>
          <ellipse cx="55" cy="18" rx="7.5" ry="5.5" fill={sec} opacity="0.92" />
          <ellipse cx="36" cy="20" rx="6.5" ry="4.5" fill={sec} opacity="0.92" />
          <circle cx="46" cy="15" r="2.8" fill={acc} />
          <circle cx="31" cy="17" r="2.4" fill={acc} />
          <circle cx="24" cy="21" r="2.2" fill={acc} />
        </>
      )}
      {genome.patternType === 'showa' && (
        <>
          <ellipse cx="55" cy="19" rx="7.5" ry="5.5" fill={sec} opacity="0.94" />
          <ellipse cx="37" cy="19" rx="6.5" ry="4.8" fill={sec} opacity="0.94" />
          <ellipse cx="47" cy="17" rx="4" ry="3" fill={acc} opacity="0.9" />
          <ellipse cx="29" cy="21" rx="3.5" ry="2.5" fill={acc} opacity="0.9" />
        </>
      )}
      {genome.patternType === 'utsuri' && (
        <>
          <ellipse cx="57" cy="18" rx="6" ry="5.5" fill={sec} opacity="0.95" />
          <ellipse cx="43" cy="20" rx="5.5" ry="5.5" fill={sec} opacity="0.95" />
          <ellipse cx="29" cy="18" rx="4.5" ry="3.8" fill={sec} opacity="0.95" />
        </>
      )}
      {genome.patternType === 'ogon' && (
        <ellipse cx="48" cy="19" rx="16" ry="4.2" fill={sec} opacity="0.45" />
      )}
      {genome.patternType === 'asagi' && (
        <>
          <ellipse cx="48" cy="19" rx="14" ry="4.2" fill={acc} opacity="0.65" />
          <ellipse cx="50" cy="12" rx="6" ry="2.5" fill={sec} opacity="0.9" />
          <ellipse cx="50" cy="26" rx="6" ry="2.5" fill={sec} opacity="0.9" />
        </>
      )}

      {/* Subtle eyes */}
      <circle cx="65.5" cy="13.8" r="1.4" fill="#10181c" />
      <circle cx="65.5" cy="24.2" r="1.4" fill="#10181c" />
    </svg>
  );
}

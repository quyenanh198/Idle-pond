import type { CSSProperties } from 'react';

export type ZenIconId =
  | 'ui-dew'
  | 'ui-koi'
  | 'ui-sun'
  | 'ui-rain'
  | 'ui-audio'
  | 'ui-camera'
  | 'ui-ripple'
  | 'ui-feed'
  | 'ui-breed'
  | 'ui-lotus'
  | 'ui-hide'
  | 'ui-view'
  | 'ui-moon'
  | 'ui-close'
  | 'ui-plus'
  | 'ui-check'
  | 'ui-heart'
  | 'ui-tune'
  | 'ui-save'
  | 'ui-back';

const ICON_URL = `url('${import.meta.env.BASE_URL}art/zen-garden/icons.png')`;

// Exact 5x4 grid positions from art/zen-garden/manifest.json (icons.png: 480x384, cells 96x96)
const ICON_GRID: Record<ZenIconId, [number, number]> = {
  'ui-dew': [0, 0],
  'ui-koi': [1, 0],
  'ui-sun': [2, 0],
  'ui-rain': [3, 0],
  'ui-audio': [4, 0],
  'ui-camera': [0, 1],
  'ui-ripple': [1, 1],
  'ui-feed': [2, 1],
  'ui-breed': [3, 1],
  'ui-lotus': [4, 1],
  'ui-hide': [0, 2],
  'ui-view': [1, 2],
  'ui-moon': [2, 2],
  'ui-close': [3, 2],
  'ui-plus': [4, 2],
  'ui-check': [0, 3],
  'ui-heart': [1, 3],
  'ui-tune': [2, 3],
  'ui-save': [3, 3],
  'ui-back': [4, 3],
};

interface ZenIconProps {
  id: ZenIconId;
  className?: string;
}

/**
 * Renders a monochrome 96x96 icon from ChatGPT's Zen Garden 1.0 `icons.png` (ART-09)
 * using CSS mask-image so Tailwind text color classes tint the icon cleanly.
 */
export function ZenIcon({ id, className = 'w-4 h-4' }: ZenIconProps) {
  const [col, row] = ICON_GRID[id];
  const posX = `${col * 25}%`;
  const posY = `${(row * 100) / 3}%`;

  const style: CSSProperties = {
    display: 'inline-block',
    backgroundColor: 'currentColor',
    WebkitMaskImage: ICON_URL,
    maskImage: ICON_URL,
    WebkitMaskRepeat: 'no-repeat',
    maskRepeat: 'no-repeat',
    WebkitMaskSize: '500% 400%',
    maskSize: '500% 400%',
    WebkitMaskPosition: `${posX} ${posY}`,
    maskPosition: `${posX} ${posY}`,
  };

  return <span aria-hidden="true" className={className} style={style} />;
}

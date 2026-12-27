import { Assets, Rectangle, Texture } from 'pixi.js';

export interface ManifestFrame {
  id: string;
  art: string;
  layer: string;
  frame: [number, number, number, number];
  anchor: [number, number];
  usage?: 'pigment' | 'sheen';
}

interface ManifestSheet {
  file: string;
  width: number;
  height: number;
  frames: ManifestFrame[];
}

interface ManifestExtra {
  file: string;
  width: number;
  height: number;
  id: string;
  label: string;
  art: string;
  layer: string;
  anchor: [number, number];
}

interface ZenGardenManifest {
  version: string;
  atlas: ManifestSheet[];
  extra: ManifestExtra[];
}

export interface AtlasFrameEntry {
  texture: Texture;
  anchor: [number, number];
  width: number;
  height: number;
  usage?: 'pigment' | 'sheen';
}

export interface MaskFrameEntry {
  img: HTMLImageElement;
  x: number;
  y: number;
  w: number;
  h: number;
  usage: 'pigment' | 'sheen';
}

const BASE_PATH = `${import.meta.env.BASE_URL}art/zen-garden`;

const GAMEPLAY_SHEETS = new Set([
  'rock.webp',
  'lotus.webp',
  'plants.webp',
  'weed.webp',
  'fins.webp',
  'life.webp',
  'water.png',
]);

function loadHtmlImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

/**
 * Loads ChatGPT's Zen Garden 1.0 atlas pack (`art/zen-garden/manifest.json`)
 * and exposes sliced PixiJS v8 Textures + 2D-canvas mask slices.
 * Every consumer keeps its procedural fallback if any asset fails to load.
 */
class ZenGardenAtlasLoader {
  private manifest: ZenGardenManifest | null = null;
  private frames = new Map<string, AtlasFrameEntry>();
  private extras = new Map<string, Texture>();
  private masksImg: HTMLImageElement | null = null;
  private maskDefs = new Map<string, ManifestFrame>();
  private loaded = false;
  private loadPromise: Promise<boolean> | null = null;

  isLoaded(): boolean {
    return this.loaded;
  }

  getFrame(id: string): AtlasFrameEntry | null {
    return this.frames.get(id) ?? null;
  }

  getExtraTexture(id: string): Texture | null {
    return this.extras.get(id) ?? null;
  }

  async loadThemeBackground(id: string): Promise<Texture | null> {
    if (!/^bg[0-6]$/.test(id)) return null;
    const cached = this.extras.get(id);
    if (cached) return cached;
    try {
      const tex = await Assets.load<Texture>(`${BASE_PATH}/${id}.webp`);
      if (tex) {
        this.extras.set(id, tex);
        return tex;
      }
      return null;
    } catch {
      return null;
    }
  }

  getMaskFrame(id: string): MaskFrameEntry | null {
    if (!this.masksImg) return null;
    const def = this.maskDefs.get(id);
    if (!def) return null;
    const [x, y, w, h] = def.frame;
    return {
      img: this.masksImg,
      x,
      y,
      w,
      h,
      usage: def.usage ?? 'pigment',
    };
  }

  load(): Promise<boolean> {
    if (this.loadPromise) return this.loadPromise;
    this.loadPromise = this.doLoad();
    return this.loadPromise;
  }

  private async doLoad(): Promise<boolean> {
    try {
      const res = await fetch(`${BASE_PATH}/manifest.json`);
      if (!res.ok) return false;
      const manifest = (await res.json()) as ZenGardenManifest;
      this.manifest = manifest;

      // Record mask frame coordinates for 2D canvas koi texture compositing
      const maskSheet = manifest.atlas.find((s) => s.file === 'masks.png');
      if (maskSheet) {
        for (const f of maskSheet.frames) {
          this.maskDefs.set(f.id, f);
        }
      }

      // Load masks.png + core gameplay sheets + bed.webp in parallel
      const sheetEntries = manifest.atlas.filter((s) =>
        GAMEPLAY_SHEETS.has(s.file),
      );

      const [masksImg, bedTex, ...sheetTextures] = await Promise.all([
        maskSheet ? loadHtmlImage(`${BASE_PATH}/masks.png`) : Promise.resolve(null),
        Assets.load<Texture>(`${BASE_PATH}/bed.webp`).catch(() => null),
        ...sheetEntries.map((s) =>
          Assets.load<Texture>(`${BASE_PATH}/${s.file}`).catch(() => null),
        ),
      ]);

      this.masksImg = masksImg;
      if (bedTex) {
        this.extras.set('bed', bedTex);
      }

      sheetEntries.forEach((sheet, idx) => {
        const baseTex = sheetTextures[idx];
        if (!baseTex) return;
        const source = baseTex.source;
        for (const f of sheet.frames) {
          const [fx, fy, fw, fh] = f.frame;
          const clampedW = Math.min(fw, Math.max(1, source.width - fx));
          const clampedH = Math.min(fh, Math.max(1, source.height - fy));
          if (fx < 0 || fy < 0 || clampedW <= 0 || clampedH <= 0) continue;
          const subTex = new Texture({
            source,
            frame: new Rectangle(fx, fy, clampedW, clampedH),
          });
          this.frames.set(f.id, {
            texture: subTex,
            anchor: f.anchor,
            width: clampedW,
            height: clampedH,
            usage: f.usage,
          });
        }
      });

      this.loaded = this.frames.size > 0 || this.extras.size > 0;
      return this.loaded;
    } catch {
      this.loaded = false;
      return false;
    }
  }

  getManifestVersion(): string | null {
    return this.manifest?.version ?? null;
  }
}

export const zenGardenAtlas = new ZenGardenAtlasLoader();

import { Application, Container, type Filter, type Texture } from 'pixi.js';
import { RiverbedLayer } from './layers/RiverbedLayer';
import { CausticsLayer } from './layers/CausticsLayer';
import { WaterSurfaceLayer } from './layers/WaterSurfaceLayer';
import { LightingLayer } from './layers/LightingLayer';
import {
  createWaterRefractionFilter,
  updateWaterRefractionFilter,
} from './layers/WaterRefractionFilter';
import {
  graphicsConfig,
  setGraphicsPreset,
  type QualityPreset,
} from './config/graphicsConfig';
import { KoiManager } from './koi/KoiManager';
import { createStarterKoiList } from './koi/koiGenetics';
import { LotusLayer } from './ecosystem/LotusLayer';
import { BankLayer } from './layers/BankLayer';
import { loadParts } from './motion/MotionModel';
import { TurtleManager } from './ecosystem/TurtleEntity';
import { FrogManager } from './ecosystem/FrogEntity';
import { ButterflyManager } from './ecosystem/ButterflyEntity';
import { FoodManager } from './ecosystem/FoodManager';
import { WeatherLayer } from './ecosystem/WeatherLayer';
import { ShorelineLayer } from './ecosystem/ShorelineLayer';
import {
  FrameMetricsTracker,
  isDebugHarnessEnabled,
  type DebugLayerToggles,
} from './debug/benchmarkHarness';
import {
  clearKoiBodyTextureCache,
  getCachedKoiTextureCount,
} from './koi/koiTexture';
import { zenGardenAtlas } from './assets/ZenGardenAtlas';
import type {
  ActiveTool,
  KoiRecord,
  PondDecorCounts,
  PondThemeId,
  TimeOfDay,
  WeatherMode,
} from './types';

export interface PondEngineCallbacks {
  onSelectKoi?: (id: string | null) => void;
  onKoiEat?: (koiId: string, x: number, y: number) => number;
  onTurtleEat?: (x: number, y: number) => number;
  onPassiveDew?: (koiId: string, x: number, y: number) => number;
  onWaterPlop?: (strength: number) => void;
  onFrogSplash?: () => void;
  onDebugHudToggle?: (visible: boolean) => void;
}

/**
 * Core PixiJS v8 Pond Engine.
 * Owns the 8-layer rendering pipeline and runs completely outside React's render loop.
 */
export class PondEngine {
  readonly app = new Application();

  // Submerged group receives the living water-current refraction GLSL filter
  readonly submergedContainer = new Container();
  private refractionFilter: Filter | null = null;
  private elapsedTime = 0;
  private wakesEnabled = true;
  private metricsTracker: FrameMetricsTracker | null = null;

  // 8 ordered rendering layers (bottom -> top)
  readonly riverbedLayerObj = new RiverbedLayer();
  readonly causticsLayerObj = new CausticsLayer();
  readonly shadowLayer = new Container();
  readonly underwaterLayer = new Container();
  readonly waterSurfaceLayerObj = new WaterSurfaceLayer();
  readonly floatingLayer = new Container();
  readonly airborneLayer = new Container();
  readonly lightingLayerObj = new LightingLayer();

  readonly koiManager: KoiManager;
  readonly lotusLayer: LotusLayer;
  // On and above the water, from the surface up.
  private readonly swimmingLayer = new Container();
  private readonly bankLayer = new BankLayer();
  private readonly padLayer = new Container();
  private readonly bloomLayer = new Container();
  private readonly perchLayer = new Container();
  private readonly foodLayer = new Container();
  private artLoaded = false;
  private earlyCounts: PondDecorCounts | null = null;
  readonly turtleManager: TurtleManager;
  readonly frogManager: FrogManager;
  readonly butterflyManager: ButterflyManager;
  readonly foodManager: FoodManager;
  readonly weatherLayer: WeatherLayer;
  readonly shorelineLayer: ShorelineLayer;

  private callbacks: PondEngineCallbacks = {};

  private width = window.innerWidth;
  private height = window.innerHeight;
  private initialized = false;
  private destroyed = false;

  private activeTool: ActiveTool = 'ripple';
  private timeOfDay: TimeOfDay = 'noon';
  private weather: WeatherMode = 'clear';
  private timeScale = 1;

  private isPointerDown = false;
  private lastDragRippleAt = 0;
  private ambientRippleTimer = 1.6;

  private hostEl: HTMLElement | null = null;
  private resizeTimer: number | null = null;
  private handleResizeBound: () => void;
  private handlePointerDownBound: (e: PointerEvent) => void;
  private handlePointerMoveBound: (e: PointerEvent) => void;
  private handlePointerUpBound: () => void;

  constructor() {
    this.submergedContainer.label = 'submerged-water-group';
    this.shadowLayer.label = 'shadow-layer';
    this.underwaterLayer.label = 'underwater-layer';
    this.floatingLayer.label = 'floating-layer';
    this.airborneLayer.label = 'airborne-layer';

    this.koiManager = new KoiManager(this.shadowLayer, this.underwaterLayer);
    this.floatingLayer.addChild(
      this.swimmingLayer,
      this.bankLayer.container,
      this.padLayer,
      this.bloomLayer,
      this.perchLayer,
      this.foodLayer,
    );
    this.lotusLayer = new LotusLayer(this.shadowLayer, this.padLayer, this.bloomLayer);
    this.turtleManager = new TurtleManager(this.shadowLayer, this.underwaterLayer);
    this.frogManager = new FrogManager(this.perchLayer, this.swimmingLayer);
    this.butterflyManager = new ButterflyManager(this.airborneLayer);
    this.foodManager = new FoodManager(this.foodLayer);
    this.weatherLayer = new WeatherLayer(this.airborneLayer);
    this.shorelineLayer = new ShorelineLayer(this.airborneLayer);

    this.handleResizeBound = this.handleResize.bind(this);
    this.handlePointerDownBound = this.onPointerDown.bind(this);
    this.handlePointerMoveBound = this.onPointerMove.bind(this);
    this.handlePointerUpBound = this.onPointerUp.bind(this);
  }

  setCallbacks(callbacks: PondEngineCallbacks): void {
    this.callbacks = callbacks;
  }

  async init(container: HTMLElement): Promise<void> {
    this.hostEl = container;
    await this.app.init({
      resizeTo: window,
      antialias: true,
      resolution: Math.min(window.devicePixelRatio || 1, graphicsConfig.maxDpr),
      autoDensity: true,
      backgroundColor: 0x063844,
      preserveDrawingBuffer: true,
    });

    if (this.destroyed) {
      this.app.destroy(true, { children: true });
      return;
    }

    this.app.canvas.style.display = 'block';
    this.app.canvas.style.width = '100%';
    this.app.canvas.style.height = '100%';
    container.appendChild(this.app.canvas);

    // Load ChatGPT's Zen Garden 1.0 atlas pack; all layers fall back procedurally if unavailable
    const [atlasLoaded] = await Promise.all([zenGardenAtlas.load(), loadParts()]);
    if (this.destroyed) {
      this.app.destroy(true, { children: true });
      return;
    }
    this.artLoaded = true;
    if (atlasLoaded) {
      clearKoiBodyTextureCache();
      this.lotusLayer.rebuildForAtlas();
      this.shorelineLayer.rebuildForAtlas();
      this.waterSurfaceLayerObj.rebuildGlintsForAtlas();
    }

    this.submergedContainer.addChild(
      this.riverbedLayerObj.container,
      this.causticsLayerObj.container,
      this.shadowLayer,
      this.underwaterLayer,
    );

    if (graphicsConfig.enableRefraction) {
      this.refractionFilter = createWaterRefractionFilter();
      if (this.refractionFilter) {
        this.submergedContainer.filters = [this.refractionFilter];
      }
    }

    this.app.stage.addChild(
      this.submergedContainer,
      this.waterSurfaceLayerObj.container,
      this.floatingLayer,
      this.airborneLayer,
      this.lightingLayerObj.container,
    );

    this.width = this.app.screen.width;
    this.height = this.app.screen.height;
    this.riverbedLayerObj.resize(this.width, this.height);
    this.causticsLayerObj.resize(this.width, this.height);
    this.waterSurfaceLayerObj.resize(this.width, this.height);
    this.koiManager.resize(this.width, this.height);
    this.bankLayer.resize(this.width, this.height);
    this.lotusLayer.resize(this.width, this.height);
    this.turtleManager.resize(this.width, this.height);
    this.frogManager.resize(this.width, this.height);
    this.butterflyManager.resize(this.width, this.height);
    this.weatherLayer.resize(this.width, this.height);
    this.shorelineLayer.resize(this.width, this.height);
    this.lightingLayerObj.resize(this.width, this.height);

    this.koiManager.syncRecords(createStarterKoiList());
    this.setDecorCounts(
      this.earlyCounts ?? {
        lotusCount: 12,
        turtleCount: 2,
        frogCount: 2,
        butterflyCount: 3,
      },
    );

    // Subtle welcome ripples on load
    this.waterSurfaceLayerObj.spawnRipple(this.width * 0.48, this.height * 0.5, 1.1);
    this.waterSurfaceLayerObj.spawnRipple(this.width * 0.62, this.height * 0.42, 0.75);

    this.app.canvas.addEventListener('pointerdown', this.handlePointerDownBound);
    this.app.canvas.addEventListener('pointermove', this.handlePointerMoveBound);
    window.addEventListener('pointerup', this.handlePointerUpBound);
    window.addEventListener('pointercancel', this.handlePointerUpBound);
    window.addEventListener('resize', this.handleResizeBound);

    this.app.ticker.add(this.update, this);
    this.initialized = true;

    if (isDebugHarnessEnabled()) {
      this.metricsTracker = new FrameMetricsTracker();
      window.__IDLE_POND_DEBUG__ = {
        getMetrics: () =>
          this.metricsTracker!.getSnapshot(this.koiManager.countHeadOverlaps()),
        resetMetrics: () => this.metricsTracker?.reset(),
        getHeadOverlaps: () => this.koiManager.countHeadOverlaps(),
        getCachedTextures: () => getCachedKoiTextureCount(),
        setLayers: (patch: Partial<DebugLayerToggles>) => {
          if (patch.riverbed !== undefined) {
            this.riverbedLayerObj.container.visible = patch.riverbed;
          }
          if (patch.caustics !== undefined) {
            this.causticsLayerObj.container.visible = patch.caustics;
          }
          if (patch.refraction !== undefined) {
            this.submergedContainer.filters =
              patch.refraction && this.refractionFilter
                ? [this.refractionFilter]
                : [];
          }
          if (patch.wakes !== undefined) {
            this.wakesEnabled = patch.wakes;
          }
          if (patch.hud !== undefined) {
            this.callbacks.onDebugHudToggle?.(patch.hud);
          }
        },
        setKoiRenderer: (mode) => {
          if (graphicsConfig.koiRenderer === mode) return;
          graphicsConfig.koiRenderer = mode;
          this.koiManager.rebuildAll();
        },
        getAnimals: () => {
          const at = ({ x, y, angle }: { x: number; y: number; angle: number }) => ({ x, y, angle });
          return {
            koi: this.koiManager.getEntities().map(at),
            turtles: this.turtleManager.getEntities().map(at),
            frogs: this.frogManager.getEntities().map(at),
          };
        },
      };
    }
  }

  setActiveTool(tool: ActiveTool): void {
    this.activeTool = tool;
  }

  setTimeOfDay(timeOfDay: TimeOfDay): void {
    this.timeOfDay = timeOfDay;
    this.causticsLayerObj.setTimeOfDay(timeOfDay);
    this.waterSurfaceLayerObj.setTimeOfDay(timeOfDay);
    this.lightingLayerObj.setTimeOfDay(timeOfDay);
    this.weatherLayer.setTimeOfDay(timeOfDay);
  }

  setWeather(weather: WeatherMode): void {
    this.weather = weather;
    this.weatherLayer.setWeather(weather);
  }

  private currentThemeReq = 0;

  async setPondTheme(theme: PondThemeId): Promise<void> {
    const reqId = ++this.currentThemeReq;
    if (theme === 'default') {
      this.riverbedLayerObj.setThemeBackground(null);
      this.setBank(null);
      return;
    }
    const [tex, bank] = await Promise.all([
      zenGardenAtlas.loadThemeBackground(theme),
      zenGardenAtlas.loadThemeBank(theme),
    ]);
    if (this.destroyed || reqId !== this.currentThemeReq) return;
    this.riverbedLayerObj.setThemeBackground(tex);
    this.setBank(tex && bank);
  }

  private setBank(texture: Texture | null): void {
    this.bankLayer.setTexture(texture);
    this.lotusLayer.avoidBanks(texture ? (x, y) => this.bankLayer.covers(x, y) : null);
  }

  setTimeScale(scale: number): void {
    this.timeScale = scale;
  }

  applyGraphicsPreset(preset: QualityPreset): void {
    const prevRenderer = graphicsConfig.koiRenderer;
    setGraphicsPreset(preset);

    if (!this.initialized) return;

    // Live-toggle refraction filter on submerged container
    if (graphicsConfig.enableRefraction) {
      if (!this.refractionFilter) {
        this.refractionFilter = createWaterRefractionFilter();
      }
      if (this.refractionFilter) {
        this.submergedContainer.filters = [this.refractionFilter];
        updateWaterRefractionFilter(
          this.refractionFilter,
          this.elapsedTime,
          graphicsConfig.refractionPx,
        );
      }
    } else {
      this.submergedContainer.filters = [];
    }

    // Rebuild koi entities seamlessly only when mesh <-> graphics renderer changed
    if (prevRenderer !== graphicsConfig.koiRenderer) {
      this.koiManager.rebuildAll();
    }
  }

  getTimeOfDay(): TimeOfDay {
    return this.timeOfDay;
  }

  getWeather(): WeatherMode {
    return this.weather;
  }

  getCanvas(): HTMLCanvasElement | null {
    return this.initialized ? this.app.canvas : null;
  }

  syncKoi(records: KoiRecord[], flashNewIds?: Set<string>): void {
    if (!this.initialized) return;
    this.koiManager.syncRecords(records, flashNewIds);
  }

  setSelectedKoi(id: string | null): void {
    this.koiManager.setSelectedKoi(id);
  }

  setDecorCounts(counts: PondDecorCounts): void {
    // Animals made before their paintings arrive would keep the plain fallback drawing.
    if (!this.artLoaded) {
      this.earlyCounts = counts;
      return;
    }
    this.lotusLayer.setCount(counts.lotusCount);
    this.turtleManager.setCount(counts.turtleCount);
    this.frogManager.setCount(counts.frogCount, this.lotusLayer.getPadAnchors());
    this.butterflyManager.setCount(counts.butterflyCount);
  }

  spawnRipple(x: number, y: number, strength = 1, tint?: number): void {
    this.waterSurfaceLayerObj.spawnRipple(x, y, strength, tint);
  }

  private getCanvasPoint(e: PointerEvent): { x: number; y: number } {
    const rect = this.app.canvas.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  }

  private onPointerDown(e: PointerEvent): void {
    this.isPointerDown = true;
    const { x, y } = this.getCanvasPoint(e);

    if (this.activeTool === 'feed') {
      this.foodManager.dropPellet(x, y);
      this.spawnRipple(x, y, 0.55, 0xfff3cf);
      this.koiManager.attractToPoint(x, y, 320, 1.15);
      this.callbacks.onWaterPlop?.(0.5);
    } else {
      const clickedFrog = this.frogManager.tryClickFrog(
        x,
        y,
        this.lotusLayer.getPadAnchors(),
        (sx, sy, st) => this.spawnRipple(sx, sy, st),
      );
      if (clickedFrog) {
        this.callbacks.onFrogSplash?.();
      } else {
        const hitKoi = this.koiManager.hitTest(x, y);
        this.koiManager.setSelectedKoi(hitKoi);
        this.callbacks.onSelectKoi?.(hitKoi);
        this.spawnRipple(x, y, hitKoi ? 0.9 : 1.15);
        this.koiManager.attractToPoint(x, y, 320, 0.95);
        this.callbacks.onWaterPlop?.(hitKoi ? 0.7 : 0.95);
      }
    }
    this.lastDragRippleAt = performance.now();
  }

  private onPointerMove(e: PointerEvent): void {
    if (!this.isPointerDown) return;
    const now = performance.now();
    const interval = this.activeTool === 'feed' ? 140 : 85;
    if (now - this.lastDragRippleAt < interval) return;
    this.lastDragRippleAt = now;

    const { x, y } = this.getCanvasPoint(e);
    if (this.activeTool === 'feed') {
      this.foodManager.dropPellet(x, y);
      this.spawnRipple(x, y, 0.42, 0xfff3cf);
      this.callbacks.onWaterPlop?.(0.32);
    } else {
      this.spawnRipple(x, y, 0.65);
      this.koiManager.attractToPoint(x, y, 220, 0.55);
    }
  }

  private onPointerUp(): void {
    this.isPointerDown = false;
  }

  private handleResize(): void {
    if (!this.initialized || this.destroyed) return;
    if (this.resizeTimer !== null) {
      window.clearTimeout(this.resizeTimer);
    }
    this.resizeTimer = window.setTimeout(() => {
      this.resizeTimer = null;
      if (!this.initialized || this.destroyed) return;
      this.width = this.app.screen.width;
      this.height = this.app.screen.height;
      this.riverbedLayerObj.resize(this.width, this.height);
      this.causticsLayerObj.resize(this.width, this.height);
      this.waterSurfaceLayerObj.resize(this.width, this.height);
      this.koiManager.resize(this.width, this.height);
      this.bankLayer.resize(this.width, this.height);
      this.lotusLayer.resize(this.width, this.height);
      this.turtleManager.resize(this.width, this.height);
      this.frogManager.resize(this.width, this.height);
      this.frogManager.snapSittingToPads(this.lotusLayer.getPadAnchors());
      this.butterflyManager.resize(this.width, this.height);
      this.weatherLayer.resize(this.width, this.height);
      this.shorelineLayer.resize(this.width, this.height);
      this.lightingLayerObj.resize(this.width, this.height);
    }, 120);
  }

  private update(): void {
    this.metricsTracker?.recordNow();
    const rawDt = Math.min(0.05, this.app.ticker.deltaMS / 1000);
    const dt = rawDt * this.timeScale;

    if (dt > 0) {
      this.elapsedTime += dt;
      updateWaterRefractionFilter(this.refractionFilter, this.elapsedTime);

      const foodTargets = this.foodManager.getTargets();

      this.causticsLayerObj.update(dt);
      this.koiManager.update(
        dt,
        foodTargets,
        (px, py, koiId) => {
          const earned = this.callbacks.onPassiveDew?.(koiId, px, py) ?? 0;
          if (earned > 0) {
            this.foodManager.spawnDewPopup(px, py, earned);
          }
        },
        (wx, wy, wAngle, wSize) => {
          if (this.wakesEnabled) {
            this.waterSurfaceLayerObj.spawnWake(wx, wy, wAngle, wSize);
          }
        },
      );
      this.turtleManager.update(dt, foodTargets);

      const koiPositions = this.koiManager
        .getEntities()
        .map((k) => ({ id: k.id, x: k.x, y: k.y }));
      const turtlePositions = this.turtleManager.getPositions();

      this.foodManager.update(
        dt,
        koiPositions,
        turtlePositions,
        (koiId, fx, fy) => {
          this.spawnRipple(fx, fy, 0.85, 0xfff5d8);
          this.callbacks.onWaterPlop?.(0.6);
          const earned = this.callbacks.onKoiEat?.(koiId, fx, fy) ?? 0;
          if (earned > 0) {
            this.foodManager.spawnDewPopup(fx, fy, earned);
          }
        },
        (fx, fy) => {
          this.spawnRipple(fx, fy, 0.72, 0xd9fff0);
          this.callbacks.onWaterPlop?.(0.45);
          const earned = this.callbacks.onTurtleEat?.(fx, fy) ?? 0;
          if (earned > 0) {
            this.foodManager.spawnDewPopup(fx, fy, earned);
          }
        },
      );

      this.waterSurfaceLayerObj.update(dt);
      this.lotusLayer.update(dt, (lx, ly) =>
        this.waterSurfaceLayerObj.getRippleForceAt(lx, ly),
      );
      this.frogManager.update(
        dt,
        this.lotusLayer.getPadAnchors(),
        (sx, sy, st) => {
          this.spawnRipple(sx, sy, st);
          if (st >= 1.1) this.callbacks.onFrogSplash?.();
        },
      );
      this.butterflyManager.update(dt, this.lotusLayer.getFlowerAnchors());
      this.weatherLayer.update(dt, (rx, ry, st, tint) =>
        this.spawnRipple(rx, ry, st, tint),
      );
      this.shorelineLayer.update(dt);
      this.lightingLayerObj.update(dt);

      // Gentle occasional ambient breeze ripples
      this.ambientRippleTimer -= dt;
      if (this.ambientRippleTimer <= 0) {
        this.ambientRippleTimer = 4 + Math.random() * 5;
        this.spawnRipple(
          this.width * (0.15 + Math.random() * 0.7),
          this.height * (0.15 + Math.random() * 0.7),
          0.35 + Math.random() * 0.3,
        );
      }
    }
  }

  destroy(): void {
    this.destroyed = true;
    if (this.metricsTracker) {
      this.metricsTracker = null;
      delete window.__IDLE_POND_DEBUG__;
    }
    if (this.resizeTimer !== null) {
      window.clearTimeout(this.resizeTimer);
      this.resizeTimer = null;
    }
    if (this.initialized) {
      this.app.ticker.remove(this.update, this);
      this.app.canvas.removeEventListener(
        'pointerdown',
        this.handlePointerDownBound,
      );
      this.app.canvas.removeEventListener(
        'pointermove',
        this.handlePointerMoveBound,
      );
      window.removeEventListener('pointerup', this.handlePointerUpBound);
      window.removeEventListener('pointercancel', this.handlePointerUpBound);
      window.removeEventListener('resize', this.handleResizeBound);

      this.refractionFilter?.destroy();
      this.refractionFilter = null;
      this.koiManager.destroy();
      this.lotusLayer.destroy();
      this.turtleManager.destroy();
      this.frogManager.destroy();
      this.butterflyManager.destroy();
      this.foodManager.destroy();
      this.weatherLayer.destroy();
      this.shorelineLayer.destroy();
      this.lightingLayerObj.destroy();
      this.riverbedLayerObj.destroy();
      this.causticsLayerObj.destroy();
      this.waterSurfaceLayerObj.destroy();
      if (this.hostEl && this.app.canvas.parentElement === this.hostEl) {
        this.hostEl.removeChild(this.app.canvas);
      }
      this.app.destroy(true, { children: true });
    }
    this.initialized = false;
  }
}

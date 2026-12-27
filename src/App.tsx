import { useEffect, useRef, useState } from 'react';
import { Eye } from 'lucide-react';
import { PondEngine } from './engine/PondEngine';
import {
  graphicsConfig,
  type QualityPreset,
} from './engine/config/graphicsConfig';
import { SoundscapeEngine } from './audio/SoundscapeEngine';
import { usePondStore } from './store/usePondStore';
import { TopBar } from './components/TopBar';
import { BottomDock } from './components/BottomDock';
import { KoiInspectDrawer } from './components/KoiInspectDrawer';
import { ShopModal } from './components/ShopModal';
import { BreedingModal } from './components/BreedingModal';
import { FishCollectionModal } from './components/FishCollectionModal';
import { AudioPopover } from './components/AudioPopover';
import {
  PHOTO_FILTER_CSS,
  PhotoModeOverlay,
} from './components/PhotoModeOverlay';

export default function App() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<PondEngine | null>(null);
  const audioRef = useRef<SoundscapeEngine | null>(null);
  const [qualityPreset, setQualityPreset] = useState<QualityPreset>(
    graphicsConfig.qualityPreset,
  );

  const koiList = usePondStore((s) => s.koiList);
  const decor = usePondStore((s) => s.decor);
  const selectedKoiId = usePondStore((s) => s.selectedKoiId);
  const activeTool = usePondStore((s) => s.activeTool);
  const timeOfDay = usePondStore((s) => s.timeOfDay);
  const weather = usePondStore((s) => s.weather);
  const audio = usePondStore((s) => s.audio);
  const zenMode = usePondStore((s) => s.zenMode);
  const photoMode = usePondStore((s) => s.photoMode);
  const photoTimeScale = usePondStore((s) => s.photoTimeScale);
  const photoFilter = usePondStore((s) => s.photoFilter);
  const lastHatchedKoiId = usePondStore((s) => s.lastHatchedKoiId);
  const toggleZenMode = usePondStore((s) => s.toggleZenMode);
  const clearLastHatched = usePondStore((s) => s.clearLastHatched);

  // Mount PondEngine & SoundscapeEngine once
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const soundscape = new SoundscapeEngine();
    audioRef.current = soundscape;
    const initAudioState = usePondStore.getState();
    soundscape.setVolumes(initAudioState.audio);
    soundscape.setWeather(initAudioState.weather);

    const unlockAudio = () => {
      soundscape.unlock();
    };
    window.addEventListener('pointerdown', unlockAudio, { passive: true });

    const engine = new PondEngine();
    engineRef.current = engine;

    engine.setCallbacks({
      onSelectKoi: (id) => {
        usePondStore.getState().selectKoi(id);
      },
      onKoiEat: (koiId) => {
        return usePondStore.getState().recordKoiMeal(koiId);
      },
      onTurtleEat: () => {
        const earned = 6;
        usePondStore.getState().addDew(earned);
        return earned;
      },
      onPassiveDew: () => {
        const earned = 4;
        usePondStore.getState().addDew(earned);
        return earned;
      },
      onWaterPlop: (strength) => {
        soundscape.unlock();
        soundscape.playWaterPlop(strength);
      },
      onFrogSplash: () => {
        soundscape.unlock();
        soundscape.playFrogSplash();
      },
    });

    void engine.init(container).then(() => {
      const s = usePondStore.getState();
      engine.syncKoi(s.koiList);
      engine.setDecorCounts(s.decor);
      engine.setTimeOfDay(s.timeOfDay);
      engine.setWeather(s.weather);
      engine.setActiveTool(s.activeTool);
    });

    return () => {
      window.removeEventListener('pointerdown', unlockAudio);
      engine.destroy();
      soundscape.destroy();
      engineRef.current = null;
      audioRef.current = null;
    };
  }, []);

  // Sync store -> engine
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    const flashIds = lastHatchedKoiId ? new Set([lastHatchedKoiId]) : undefined;
    engine.syncKoi(koiList, flashIds);
    if (lastHatchedKoiId) {
      engine.spawnRipple(window.innerWidth * 0.5, window.innerHeight * 0.5, 1.6, 0xffe8a3);
      clearLastHatched();
    }
  }, [koiList, lastHatchedKoiId, clearLastHatched]);

  useEffect(() => {
    engineRef.current?.setDecorCounts(decor);
  }, [decor]);

  useEffect(() => {
    engineRef.current?.setSelectedKoi(selectedKoiId);
  }, [selectedKoiId]);

  useEffect(() => {
    engineRef.current?.setActiveTool(activeTool);
  }, [activeTool]);

  useEffect(() => {
    engineRef.current?.setTimeOfDay(timeOfDay);
  }, [timeOfDay]);

  useEffect(() => {
    engineRef.current?.setWeather(weather);
    audioRef.current?.setWeather(weather);
  }, [weather]);

  useEffect(() => {
    audioRef.current?.setVolumes(audio);
  }, [audio]);

  useEffect(() => {
    engineRef.current?.setTimeScale(photoMode ? photoTimeScale : 1);
  }, [photoMode, photoTimeScale]);

  const playChime = () => {
    audioRef.current?.unlock();
    audioRef.current?.playZenChime();
  };

  const handleChangePreset = (preset: QualityPreset) => {
    setQualityPreset(preset);
    engineRef.current?.applyGraphicsPreset(preset);
  };

  return (
    <div className="relative w-full h-full overflow-hidden">
      <div
        ref={containerRef}
        style={{
          filter: photoMode ? PHOTO_FILTER_CSS[photoFilter] : 'none',
          transition: 'filter 280ms ease',
        }}
        className={`fixed inset-0 w-full h-full ${
          activeTool === 'feed' ? 'cursor-crosshair' : 'cursor-pointer'
        }`}
      />

      {!photoMode && !zenMode && (
        <>
          <TopBar />
          <KoiInspectDrawer />
          <BottomDock />
          <ShopModal onPurchaseChime={playChime} />
          <BreedingModal onBreedSuccess={playChime} />
          <FishCollectionModal />
          <AudioPopover
            onTestChime={playChime}
            qualityPreset={qualityPreset}
            onChangePreset={handleChangePreset}
          />
        </>
      )}

      {!photoMode && zenMode && (
        <button
          type="button"
          onClick={toggleZenMode}
          className="fixed bottom-4 right-4 z-30 glass-pill glass-btn flex items-center gap-1.5 rounded-full px-3 py-2 text-xs text-stone-100/80 hover:text-white cursor-pointer"
          title="Hiện lại giao diện"
        >
          <Eye className="w-4 h-4" />
          <span>Hiện UI</span>
        </button>
      )}

      <PhotoModeOverlay
        getCanvas={() => engineRef.current?.getCanvas() ?? null}
        onShutterSound={playChime}
      />
    </div>
  );
}

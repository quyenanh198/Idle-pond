import { useEffect, useRef } from 'react';
import { Eye } from 'lucide-react';
import { PondEngine } from './engine/PondEngine';
import { usePondStore } from './store/usePondStore';
import { TopBar } from './components/TopBar';
import { BottomDock } from './components/BottomDock';
import { KoiInspectDrawer } from './components/KoiInspectDrawer';
import { ShopModal } from './components/ShopModal';
import { BreedingModal } from './components/BreedingModal';
import { FishCollectionModal } from './components/FishCollectionModal';

export default function App() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<PondEngine | null>(null);

  const koiList = usePondStore((s) => s.koiList);
  const decor = usePondStore((s) => s.decor);
  const selectedKoiId = usePondStore((s) => s.selectedKoiId);
  const activeTool = usePondStore((s) => s.activeTool);
  const timeOfDay = usePondStore((s) => s.timeOfDay);
  const weather = usePondStore((s) => s.weather);
  const zenMode = usePondStore((s) => s.zenMode);
  const photoMode = usePondStore((s) => s.photoMode);
  const photoTimeScale = usePondStore((s) => s.photoTimeScale);
  const lastHatchedKoiId = usePondStore((s) => s.lastHatchedKoiId);
  const toggleZenMode = usePondStore((s) => s.toggleZenMode);
  const clearLastHatched = usePondStore((s) => s.clearLastHatched);

  // Mount PondEngine once
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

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
      engine.destroy();
      engineRef.current = null;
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
  }, [weather]);

  useEffect(() => {
    engineRef.current?.setTimeScale(photoMode ? photoTimeScale : 1);
  }, [photoMode, photoTimeScale]);

  return (
    <div className="relative w-full h-full overflow-hidden">
      <div
        ref={containerRef}
        className={`fixed inset-0 w-full h-full ${
          activeTool === 'feed' ? 'cursor-crosshair' : 'cursor-pointer'
        }`}
      />

      {!photoMode && !zenMode && (
        <>
          <TopBar />
          <KoiInspectDrawer />
          <BottomDock />
          <ShopModal />
          <BreedingModal />
          <FishCollectionModal />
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
    </div>
  );
}

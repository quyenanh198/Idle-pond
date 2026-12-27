import { useEffect, useRef } from 'react';
import { Application } from 'pixi.js';

export default function App() {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let destroyed = false;
    const app = new Application();

    const init = async () => {
      await app.init({
        resizeTo: window,
        antialias: true,
        resolution: Math.min(window.devicePixelRatio || 1, 2),
        autoDensity: true,
        backgroundColor: 0x0b2b34,
        preserveDrawingBuffer: true,
      });

      if (destroyed) {
        app.destroy(true, { children: true });
        return;
      }

      container.appendChild(app.canvas);
    };

    void init();

    return () => {
      destroyed = true;
      if (app.renderer) {
        app.destroy(true, { children: true });
      }
    };
  }, []);

  return <div ref={containerRef} className="fixed inset-0 w-full h-full" />;
}

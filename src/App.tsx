import { useEffect, useRef } from 'react';
import { PondEngine } from './engine/PondEngine';

export default function App() {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const engine = new PondEngine();
    void engine.init(container);

    return () => {
      engine.destroy();
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 w-full h-full cursor-pointer"
    />
  );
}

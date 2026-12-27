import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import { getActiveFixtureId } from './engine/debug/benchmarkHarness';
import { openSave } from './store/cloudSave';

// The pond store reads its save as it is created, so whose pond it is must be settled before App loads.
if (!getActiveFixtureId()) await openSave();
const { default: App } = await import('./App');

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

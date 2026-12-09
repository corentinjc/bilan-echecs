import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/nunito';
import '@fontsource/ibm-plex-mono/400.css';
import '@fontsource/ibm-plex-mono/500.css';
import './styles.css';
import './styles-lists.css';
import { AppProvider } from './app/context';
import { App } from './app/App';

// Application figée comme une application native : iOS ignore `user-scalable=no`, on bloque donc le pincement ici.
for (const t of ['gesturestart', 'gesturechange'] as const) document.addEventListener(t, (e) => e.preventDefault(), { passive: false });

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppProvider><App /></AppProvider>
  </StrictMode>,
);

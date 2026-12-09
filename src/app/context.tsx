import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { db, setSetting } from '../lib/db';
import { useLive } from './hooks';
import { AppCtx, DEFAULT_SETTINGS, queue, type Settings } from './store';

export function AppProvider({ children }: { children: ReactNode }) {
  const rows = useLive(() => db.settings.toArray(), [], null as null | { key: string; value: unknown }[]);
  const settings = useMemo(() => {
    const s = { ...DEFAULT_SETTINGS } as Record<string, unknown>;
    for (const r of rows ?? []) if (r.key in DEFAULT_SETTINGS) s[r.key] = r.value;
    return s as Settings;
  }, [rows]);
  const [queueStatus, setQueueStatus] = useState(queue.status);
  useEffect(() => queue.subscribe(setQueueStatus), []);
  useEffect(() => { void queue.start(); }, []);
  useEffect(() => {
    document.documentElement.dataset.theme = settings.theme;
    // Couleur de la barre du navigateur (Android) accordée au thème ; même valeur que --sidebar.
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', settings.theme === 'light' ? '#e4e1dc' : '#262522');
    try { localStorage.setItem('theme', settings.theme); } catch { /* stockage indisponible */ }
  }, [settings.theme]);
  const update = async (p: Partial<Settings>) => { for (const [k, v] of Object.entries(p)) await setSetting(db, k, v); };
  return <AppCtx.Provider value={{ settings, ready: rows !== null, update, queue, queueStatus }}>{children}</AppCtx.Provider>;
}

// Synchronisation des archives Chess.com depuis l'interface. État partagé par toute l'appli : la synchronisation
// lancée automatiquement à l'ouverture (AppProvider) et le bouton « Synchroniser » de l'accueil sont la même.
import { useSyncExternalStore } from 'react';
import { db } from '../../../lib/db';
import { syncUser, type SyncProgress, type SyncResult } from '../../../lib/services/sync';
import { loadOpenings } from '../../../lib/analysis/openings';
import { ApiError } from '../../../lib/chesscom/api';

export type SyncState = { running: boolean; progress: SyncProgress | null; error: string | null; result: SyncResult | null };

let state: SyncState = { running: false, progress: null, error: null, result: null };
const subs = new Set<() => void>();
const set = (s: SyncState) => { state = s; subs.forEach((f) => f()); };
let current: { username: string; ctrl: AbortController; promise: Promise<SyncResult | null> } | null = null;

/** Lance la synchronisation ; si elle tourne déjà pour ce pseudo, renvoie la même promesse au lieu de recommencer. */
export function runSync(username: string): Promise<SyncResult | null> {
  if (current && current.username === username) return current.promise;
  current?.ctrl.abort();
  const ctrl = new AbortController();
  const promise = (async () => {
    set({ running: true, progress: null, error: null, result: null });
    try {
      const openings = await loadOpenings().catch(() => null);
      const result = await syncUser(db, username, { signal: ctrl.signal, openings, onProgress: (progress) => { if (current?.ctrl === ctrl) set({ ...state, progress }); } });
      set({ running: false, progress: null, error: null, result });
      return result;
    } catch (e) {
      if ((e as Error).name === 'AbortError') { if (current?.ctrl === ctrl) set({ running: false, progress: null, error: null, result: null }); return null; }
      const msg = e instanceof ApiError
        ? (e.kind === 'notFound' ? `Pseudo « ${username} » introuvable sur Chess.com.` : e.kind === 'network' ? 'Réseau indisponible. Les parties déjà téléchargées restent consultables.' : e.message)
        : 'Erreur inattendue pendant la synchronisation.';
      set({ running: false, progress: null, error: msg, result: null });
      throw e;
    } finally { if (current?.ctrl === ctrl) current = null; }
  })();
  current = { username, ctrl, promise };
  return promise;
}

export function stopSync() { current?.ctrl.abort(); }

const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };

export function useSync() {
  const sync = useSyncExternalStore(subscribe, () => state);
  return { sync, run: runSync, stop: stopSync };
}

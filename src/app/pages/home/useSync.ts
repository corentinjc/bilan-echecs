// Synchronisation des archives Chess.com depuis l'interface.
import { useCallback, useRef, useState } from 'react';
import { db } from '../../../lib/db';
import { syncUser, type SyncProgress, type SyncResult } from '../../../lib/services/sync';
import { loadOpenings } from '../../../lib/analysis/openings';
import { ApiError } from '../../../lib/chesscom/api';

export type SyncState = { running: boolean; progress: SyncProgress | null; error: string | null; result: SyncResult | null };

export function useSync() {
  const [s, setS] = useState<SyncState>({ running: false, progress: null, error: null, result: null });
  const ctrl = useRef<AbortController | null>(null);
  const run = useCallback(async (username: string) => {
    ctrl.current?.abort();
    const c = new AbortController(); ctrl.current = c;
    setS({ running: true, progress: null, error: null, result: null });
    try {
      const openings = await loadOpenings().catch(() => null);
      const result = await syncUser(db, username, { signal: c.signal, openings, onProgress: (progress) => setS((x) => ({ ...x, progress })) });
      setS({ running: false, progress: null, error: null, result });
      return result;
    } catch (e) {
      if ((e as Error).name === 'AbortError') { setS({ running: false, progress: null, error: null, result: null }); return null; }
      const msg = e instanceof ApiError
        ? (e.kind === 'notFound' ? `Pseudo « ${username} » introuvable sur Chess.com.` : e.kind === 'network' ? 'Réseau indisponible. Les parties déjà téléchargées restent consultables.' : e.message)
        : 'Erreur inattendue pendant la synchronisation.';
      setS({ running: false, progress: null, error: msg, result: null });
      throw e;
    } finally { if (ctrl.current === c) ctrl.current = null; }
  }, []);
  const stop = useCallback(() => ctrl.current?.abort(), []);
  return { sync: s, run, stop };
}

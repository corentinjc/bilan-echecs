// Instances moteur partagées par l'application : une pour l'analyse des parties, une pour l'exploration libre.
import { UciEngine, workerTransport } from './client';
import { ENGINE_URL } from './settings';

/** Instance paresseuse ; oubliée si le démarrage échoue ou si le moteur tombe, pour qu'une demande suivante réessaie. */
function shared(hash: number): () => Promise<UciEngine> {
  let current: Promise<UciEngine> | null = null;
  return () => {
    if (current) return current;
    const p: Promise<UciEngine> = (async () => {
      const e = new UciEngine(workerTransport(ENGINE_URL), () => { if (current === p) current = null; });
      try { await e.init({ hash, threads: 1 }); } catch (err) { e.terminate(); throw err; }
      return e;
    })();
    current = p;
    p.catch(() => { if (current === p) current = null; });
    return p;
  };
}

export const getEngine = shared(64);
export const getLiveEngine = shared(16);

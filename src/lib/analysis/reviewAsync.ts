// Revue calculée dans un Worker pour ne pas figer l'interface ; repli synchrone sans Worker (tests, Node) ou s'il échoue.
import { reviewGame, type GameReview, type ReviewInput } from './review';
import { loadOpenings } from './openings';
import type { PositionEval } from '../types';

type Pending = { resolve: (r: GameReview) => void; reject: (e: Error) => void };
type Reply = { id: number; review?: GameReview; error?: string };

let worker: Worker | null = null;
let seq = 0;
const pending = new Map<number, Pending>();

function failAll(err: Error) {
  for (const p of pending.values()) p.reject(err);
  pending.clear();
  worker?.terminate();
  worker = null;
}

function getWorker(): Worker {
  if (worker) return worker;
  const w = new Worker(new URL('./review.worker.ts', import.meta.url), { type: 'module' });
  w.onmessage = (e: MessageEvent<Reply>) => {
    const p = pending.get(e.data.id);
    if (!p) return;
    pending.delete(e.data.id);
    if (e.data.review) p.resolve(e.data.review);
    else p.reject(new Error(e.data.error ?? 'Revue impossible'));
  };
  w.onerror = () => failAll(new Error('Worker de revue indisponible'));
  worker = w;
  return w;
}

const syncReview = async (input: ReviewInput, positions: PositionEval[]) => reviewGame(input, positions, await loadOpenings());

export async function computeReview(input: ReviewInput, positions: PositionEval[]): Promise<GameReview> {
  if (typeof Worker === 'undefined') return syncReview(input, positions);
  try {
    const w = getWorker();
    const id = ++seq;
    return await new Promise<GameReview>((resolve, reject) => {
      pending.set(id, { resolve, reject });
      w.postMessage({ id, input, positions });
    });
  } catch {
    return syncReview(input, positions);
  }
}

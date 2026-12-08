// Analyse d'une partie position par position, reprenable (chaque position est enregistrée dès qu'elle est calculée).
import { Chess } from 'chess.js';
import type { MoveReview, PositionEval } from '../types';
import type { UciEngine } from './client';
import { nullMoveFen } from '../analysis/facts/lines';

export type PositionStore = {
  load(): Promise<PositionEval[]>;
  save(p: PositionEval): Promise<void>;
};

export type Progress = { done: number; total: number; etaMs: number | null };

export async function analysePositions(o: {
  fens: string[]; engine: UciEngine; depth: number; multipv: number; store: PositionStore;
  onProgress?: (p: Progress) => void; signal?: AbortSignal;
}): Promise<PositionEval[]> {
  const known = new Map((await o.store.load()).map((p) => [p.ply, p]));
  const out: PositionEval[] = [];
  const total = o.fens.length;
  let computed = 0, spent = 0;
  for (let ply = 0; ply < total; ply++) {
    const fen = o.fens[ply]!;
    let p = known.get(ply);
    if (!p || p.fen !== fen) {
      const t0 = performance.now();
      const over = new Chess(fen).isGameOver();
      const lines = over ? [] : await o.engine.analyse(fen, o.depth, o.multipv, o.signal);
      p = { ply, fen, lines };
      await o.store.save(p);
      computed++; spent += performance.now() - t0;
    }
    out.push(p);
    const remaining = [...Array(total - ply - 1).keys()].filter((k) => !known.has(ply + 1 + k)).length;
    o.onProgress?.({ done: ply + 1, total, etaMs: computed ? (spent / computed) * remaining : null });
  }
  return out;
}

export const THREAT_CATEGORIES = new Set(['mistake', 'blunder', 'miss']);

/** O4 : recherche « coup nul » avant les coups faibles, pour savoir si une menace a été ignorée. */
export async function threatPass(o: {
  moves: MoveReview[]; positions: PositionEval[]; engine: UciEngine; depth: number; store: PositionStore; signal?: AbortSignal;
}): Promise<boolean> {
  let changed = false;
  for (const m of o.moves) {
    if (!THREAT_CATEGORIES.has(m.category)) continue;
    const p = o.positions[m.ply - 1];
    if (!p || p.threat !== undefined) continue;
    const nf = nullMoveFen(p.fen);
    const lines = nf ? await o.engine.analyse(nf, Math.max(8, o.depth - 2), 1, o.signal) : [];
    p.threat = lines[0] ?? null;
    await o.store.save(p);
    changed = true;
  }
  return changed;
}

// Analyse complète d'une partie : moteur position par position (reprenable), revue, recherche de menaces, stockage.
import type { Game } from '../chesscom/parse';
import { isAnalysable } from '../chesscom/parse';
import { replay, type GameReview } from '../analysis/review';
import { computeReview } from '../analysis/reviewAsync';
import { analysePositions, threatPass, type PositionStore, type Progress } from '../engine/runner';
import { AbortedError, type UciEngine } from '../engine/client';
import { settingsHash } from '../engine/settings';
import type { EngineSettings, PositionEval } from '../types';
import type { BilanDb, MoveRow, PositionRow } from '../db';

const strip = ({ gameUuid: _g, settingsHash: _s, ...p }: PositionRow): PositionEval => p;

export function positionStore(d: BilanDb, gameUuid: string, hash: string): PositionStore {
  return {
    load: async () => (await d.positions.where('[gameUuid+settingsHash]').equals([gameUuid, hash]).sortBy('ply')).map(strip),
    save: async (p) => { await d.positions.put({ ...p, gameUuid, settingsHash: hash }); },
  };
}

export const reviewInput = (g: Game) => ({
  sanMoves: g.sanMoves, initialFen: g.initialFen ?? undefined, clocksMs: g.clocksMs, baseSec: g.baseSec, incSec: g.incSec,
});

export async function analyseGame(d: BilanDb, game: Game, settings: EngineSettings, engine: UciEngine,
  o: { onProgress?: (p: Progress) => void; signal?: AbortSignal } = {}): Promise<GameReview> {
  if (!isAnalysable(game)) throw new Error('Partie non analysable (variante ou sans coups)');
  const hash = settingsHash(settings);
  const t0 = Date.now();
  const prev = await d.analyses.get([game.uuid, hash]);
  if (!prev) await d.analyses.put({ gameUuid: game.uuid, settingsHash: hash, settings, startedAt: t0, finishedAt: null, accuracy: null, counts: null, opening: null, division: null });
  if (game.analysisStatus !== 'done') await d.games.update(game.uuid, { analysisStatus: 'partial' });

  const { fens } = replay(game.sanMoves, game.initialFen ?? undefined);
  const store = positionStore(d, game.uuid, hash);
  const positions = await analysePositions({ fens, engine, depth: settings.depth, multipv: settings.multipv, store, onProgress: o.onProgress, signal: o.signal });
  let review = await computeReview(reviewInput(game), positions);
  if (await threatPass({ moves: review.moves, positions, engine, depth: settings.depth, store, signal: o.signal })) {
    review = await computeReview(reviewInput(game), positions);
  }
  // Une pause ou une annulation arrivée après la dernière recherche ne publie pas la revue (les positions restent).
  if (o.signal?.aborted) throw new AbortedError();
  const rows: MoveRow[] = review.moves.map((m) => ({ ...m, gameUuid: game.uuid, settingsHash: hash }));
  await d.transaction('rw', d.moves, d.analyses, d.games, async () => {
    await d.moves.where('[gameUuid+settingsHash]').equals([game.uuid, hash]).delete();
    await d.moves.bulkPut(rows);
    await d.analyses.put({
      gameUuid: game.uuid, settingsHash: hash, settings, startedAt: prev?.startedAt ?? t0, finishedAt: Date.now(),
      accuracy: review.accuracy, counts: review.counts, opening: review.opening, division: review.division,
      durationMs: (prev?.durationMs ?? 0) + (Date.now() - t0),
    });
    await d.games.update(game.uuid, { analysisStatus: 'done' });
  });
  return review;
}

/** Revue stockée : relit les coups ; recalcule depuis les positions si la table `moves` est absente. */
export async function loadReview(d: BilanDb, game: Game, hash: string): Promise<GameReview | null> {
  const a = await d.analyses.get([game.uuid, hash]);
  if (!a?.finishedAt || !a.accuracy || !a.counts || !a.division) return null;
  const moves = await d.moves.where('[gameUuid+settingsHash]').equals([game.uuid, hash]).sortBy('ply');
  if (moves.length) return { moves: moves.map(({ gameUuid: _g, settingsHash: _s, ...m }) => m), accuracy: a.accuracy, counts: a.counts, opening: a.opening, division: a.division };
  const positions = await positionStore(d, game.uuid, hash).load();
  return computeReview(reviewInput(game), positions);
}

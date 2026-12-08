// Données de l'écran de bilan : partie, analyse la plus récente, revue, évaluations par position.
import { useEffect, useMemo, useState } from 'react';
import { Chess } from 'chess.js';
import { db, latestAnalysis, type Analysis } from '../../../lib/db';
import type { Game } from '../../../lib/chesscom/parse';
import { replay, type GameReview } from '../../../lib/analysis/review';
import { loadReview, positionStore } from '../../../lib/services/analysis';
import { whiteCp, winPctForClassification } from '../../../lib/analysis/winpct';
import type { PositionEval } from '../../../lib/types';
import { useLive } from '../../hooks';

export type EvalPoint = { win: number; text: { cp: number | null; mate: number | null } | null };

/** Évaluation affichable (point de vue des Blancs) d'une position analysée. */
export function evalAt(fen: string, p: PositionEval | undefined): EvalPoint | null {
  if (!p) return null;
  const turn = fen.split(' ')[1] === 'b' ? 'b' : 'w';
  const best = p.lines[0];
  if (!best) {
    const c = new Chess(fen);
    if (c.isCheckmate()) return { win: turn === 'w' ? 0 : 100, text: { cp: null, mate: 0 } };
    return { win: 50, text: { cp: 0, mate: null } };
  }
  const e = whiteCp(best, turn);
  return { win: winPctForClassification(e), text: e };
}

export function useReviewData(uuid: string) {
  const game = useLive(() => db.games.get(uuid), [uuid], null as Game | undefined | null); // null = chargement, undefined = introuvable
  const analysis = useLive(() => latestAnalysis(db, uuid), [uuid], undefined as Analysis | undefined);
  const [review, setReview] = useState<GameReview | null>(null);
  const [positions, setPositions] = useState<PositionEval[]>([]);
  const hash = analysis?.settingsHash ?? null;
  const finished = analysis?.finishedAt ?? null;

  useEffect(() => {
    let live = true;
    if (!game || !hash) { setReview(null); setPositions([]); return; }
    void Promise.all([loadReview(db, game, hash), positionStore(db, game.uuid, hash).load()]).then(([r, p]) => {
      if (live) { setReview(r); setPositions(p); }
    });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game?.uuid, hash, finished]);

  const replayed = useMemo(() => (game ? replay(game.sanMoves, game.initialFen ?? undefined) : null), [game]);
  const evals = useMemo(() => {
    if (!replayed || positions.length < replayed.fens.length) return null;
    const byPly = new Map(positions.map((p) => [p.ply, p]));
    return replayed.fens.map((f, i) => evalAt(f, byPly.get(i)) ?? { win: 50, text: null });
  }, [replayed, positions]);

  return { game, analysis, review, evals, replayed, loading: game === null };
}

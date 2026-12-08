// Bac à sable de l'écran de bilan : « Réessayer » (trouver mieux qu'un coup de la partie, avec indices) et
// exploration libre depuis n'importe quelle position, avec évaluation en direct par le moteur « live ».
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess, type Move } from 'chess.js';
import type { EngineLine, MoveReview } from '../../../lib/types';
import { getLiveEngine } from '../../../lib/engine/instance';
import { AbortedError } from '../../../lib/engine/client';
import { judgeAttempt, winAfterMove, type AttemptVerdict } from '../../../lib/analysis/retry';

export type SandboxMode = 'retry' | 'explore';
export type Attempt = { san: string; verdict: AttemptVerdict };
type State = {
  mode: SandboxMode; startFen: string; startPly: number; moves: Move[];
  target: MoveReview | null; // coup de la partie à améliorer (mode « retry »)
  hint: 0 | 1 | 2 | 3; tries: Attempt[];
};
export type LiveEval = { fen: string; lines: EngineLine[]; error?: string };

export function useSandbox(depth: number) {
  const [s, setS] = useState<State | null>(null);
  const [live, setLive] = useState<LiveEval | null>(null);
  const fen = s ? (s.moves.length ? s.moves[s.moves.length - 1]!.after : s.startFen) : null;
  // En mode « retry », on n'évalue que la position obtenue après l'essai.
  const wantEval = !!s && !!fen && (s.mode === 'explore' || s.moves.length === 1);

  useEffect(() => {
    if (!wantEval || !fen) return;
    if (new Chess(fen).isGameOver()) { setLive({ fen, lines: [] }); return; }
    const ctrl = new AbortController();
    void getLiveEngine()
      .then((e) => e.analyse(fen, depth, 1, ctrl.signal))
      .then((lines) => setLive({ fen, lines }))
      .catch((err: unknown) => { if (!(err instanceof AbortedError)) setLive({ fen, lines: [], error: String(err) }); });
    return () => ctrl.abort();
  }, [fen, wantEval, depth]);

  const current = live && live.fen === fen ? live : null;

  const verdict = useMemo<AttemptVerdict | null>(() => {
    if (s?.mode !== 'retry' || !s.target || s.moves.length !== 1 || !current || current.error) return null;
    const t = s.target, m = s.moves[0]!;
    return judgeAttempt({ winBest: t.winBest, bestUci: t.bestUci, uci: m.lan, winPlayed: winAfterMove(m.after, current.lines), gameLoss: t.loss });
  }, [s, current]);

  // Historique des essais : on enregistre chaque verdict une seule fois.
  const recorded = useRef<string | null>(null);
  useEffect(() => {
    if (!verdict || !s || !fen || recorded.current === fen) return;
    recorded.current = fen;
    setS({ ...s, tries: [...s.tries, { san: s.moves[0]!.san, verdict }] });
  }, [verdict, s, fen]);

  const play = useCallback((m: { from: string; to: string; promotion?: string } | string): boolean => {
    if (!s || !fen) return false;
    if (s.mode === 'retry' && s.moves.length > 0) return false; // un essai à la fois
    let mv: Move;
    try { mv = new Chess(fen).move(m); } catch { return false; }
    recorded.current = null;
    setS({ ...s, moves: [...s.moves, mv] });
    return true;
  }, [s, fen]);

  return {
    state: s, fen, live: current, verdict,
    startRetry: (target: MoveReview) => { recorded.current = null; setLive(null); setS({ mode: 'retry', startFen: target.fenBefore, startPly: target.ply - 1, moves: [], target, hint: 0, tries: [] }); },
    startExplore: (startFen: string, startPly: number) => { setLive(null); setS({ mode: 'explore', startFen, startPly, moves: [], target: null, hint: 0, tries: [] }); },
    /** Passe de « Réessayer » à l'exploration en gardant la position atteinte. */
    toExplore: () => s && setS({ ...s, mode: 'explore', target: null }),
    play,
    undo: () => s && s.moves.length && setS({ ...s, moves: s.moves.slice(0, -1) }),
    reset: () => s && setS({ ...s, moves: [] }),
    nextHint: () => s && s.hint < 3 && setS({ ...s, hint: (s.hint + 1) as State['hint'] }),
    close: () => { setS(null); setLive(null); },
  };
}

export type Sandbox = ReturnType<typeof useSandbox>;

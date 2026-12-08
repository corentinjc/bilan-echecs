// Partie + évaluations moteur → revue complète (catégories, précision, faits).
import { Chess, type Move } from 'chess.js';
import type { Category, CategoryCounts, Color, MoveReview, PositionEval } from '../types';
import { CATEGORIES } from '../types';
import { classify, lossOf } from './classify';
import { gameAccuracy, moveAccuracy } from './accuracy';
import { divide, phaseAt, type Division } from './divider';
import { bookInfo, type OpeningDb } from './openings';
import { winPctForAccuracy, winPctForClassification, winPctFromCp, CP_CEILING } from './winpct';
import { buildFacts } from './facts';
import { boardFromFen } from '../chess/board';
import { development } from './facts/structure';
import { hangingAfter } from './facts/material';

export type ReviewInput = {
  sanMoves: string[];
  initialFen?: string;
  clocksMs?: (number | null)[];
  baseSec?: number | null;
  incSec?: number | null;
};

export type GameReview = {
  moves: MoveReview[];
  accuracy: Record<Color, number | null>;
  counts: Record<Color, CategoryCounts>;
  opening: { eco: string; name: string; ply: number } | null;
  division: Division;
};

export const emptyCounts = (): CategoryCounts =>
  Object.fromEntries(CATEGORIES.map((c) => [c, 0])) as CategoryCounts;

/** Rejoue la partie ; s'arrête au premier coup illégal (PGN corrompu). */
export function replay(sanMoves: string[], initialFen?: string): { moves: Move[]; fens: string[]; legalCounts: number[] } {
  const c = initialFen ? new Chess(initialFen) : new Chess();
  const fens = [c.fen()], moves: Move[] = [], legalCounts: number[] = [];
  for (const san of sanMoves) {
    const n = c.moves().length;
    let m: Move;
    try { m = c.move(san); } catch { break; }
    legalCounts.push(n); moves.push(m); fens.push(c.fen());
  }
  return { moves, fens, legalCounts };
}

/** Win% (convention précision) du camp au trait dans une position, y compris finale. */
function sideWinAcc(fen: string, ev: PositionEval | undefined): number | null {
  const l = ev?.lines[0];
  if (l) return winPctForAccuracy(l);
  const c = new Chess(fen);
  if (c.isCheckmate()) return winPctFromCp(-CP_CEILING);
  if (c.isDraw() || c.isStalemate()) return 50;
  return null;
}

export function reviewGame(g: ReviewInput, positions: PositionEval[], db: OpeningDb | null): GameReview {
  const { moves, fens, legalCounts } = replay(g.sanMoves, g.initialFen);
  const division = divide(fens);
  const book = db ? bookInfo(db, fens) : null;
  const startColor: Color = (fens[0]!.split(' ')[1] as Color) ?? 'w';
  const out: MoveReview[] = [];
  const counts: Record<Color, CategoryCounts> = { w: emptyCounts(), b: emptyCounts() };
  const castled: Record<Color, boolean> = { w: false, b: false };
  const movedTo: Record<Color, Set<string>> = { w: new Set(), b: new Set() };
  const skip = new Set<number>();
  const whiteWin: number[] = [];

  for (let ply = 0; ply < fens.length; ply++) {
    const turn = fens[ply]!.split(' ')[1] as Color;
    const w = sideWinAcc(fens[ply]!, positions[ply]);
    whiteWin.push(w === null ? (whiteWin[ply - 1] ?? 50) : turn === 'w' ? w : 100 - w);
  }

  for (let i = 1; i <= moves.length; i++) {
    const m = moves[i - 1]!;
    const before = positions[i - 1]?.lines ?? [];
    const after = positions[i]?.lines ?? [];
    const L1 = before[0], L2 = before[1];
    const finished = new Chess(m.after);
    const fromLines = before.find((l) => l.uci[0] === m.lan);
    const winPlayed = fromLines ? winPctForClassification(fromLines)
      : after[0] ? 100 - winPctForClassification(after[0])
      : finished.isCheckmate() ? 100 : 50;
    const winBest = L1 ? winPctForClassification(L1) : winPlayed;
    const winSecond = L2 ? winPctForClassification(L2) : null;
    const loss = lossOf(winBest, winPlayed);
    const prev = out[i - 2];
    const { sacrifice, seeMove } = hangingAfter(m.before, m);

    // Faits d'ouverture (principes), seulement en ouverture et dans les 30 premiers demi-coups.
    const phase = phaseAt(division, i - 1);
    if (m.flags.includes('k') || m.flags.includes('q')) castled[m.color] = true;
    let openingFacts: MoveReview['facts']['opening'];
    if (phase === 'opening' && i <= 30) {
      const devBefore = development(boardFromFen(m.before), m.color);
      const dev = development(boardFromFen(m.after), m.color);
      openingFacts = { development: dev, castled: castled[m.color] };
      if (movedTo[m.color].has(m.from) && !m.captured && m.piece !== 'p' && dev < 4) openingFacts.samePieceTwice = m.san;
      if (m.piece === 'q' && i <= 16 && devBefore < 2) openingFacts.earlyQueen = true;
    }
    movedTo[m.color].delete(m.from); movedTo[m.color].add(m.to);

    const category: Category = classify({
      legalMoves: legalCounts[i - 1]!,
      inBook: book?.inBook[i] ?? false,
      isFirstLine: L1?.uci[0] === m.lan,
      winBest, winSecond, winPlayed,
      prevCategory: prev?.category ?? null,
      sacrifice, isCapture: !!m.captured, seeMove,
      isRecapture: !!prev && !!moves[i - 2]?.captured && moves[i - 2]!.to === m.to,
    });
    if (category === 'forced') skip.add(i);
    counts[m.color][category]++;

    const accBefore = m.color === 'w' ? whiteWin[i - 1]! : 100 - whiteWin[i - 1]!;
    const accAfter = m.color === 'w' ? whiteWin[i]! : 100 - whiteWin[i]!;
    const clockMs = g.clocksMs?.[i - 1] ?? null;
    const prevOwn = i > 2 ? g.clocksMs?.[i - 3] ?? null : g.baseSec != null ? g.baseSec * 1000 : null;
    const timeSpentMs = clockMs !== null && prevOwn !== null
      ? Math.max(0, prevOwn - clockMs + (i > 2 ? (g.incSec ?? 0) * 1000 : 0)) : null;

    const bestUci = L1?.uci[0] ?? null;
    let bestSan: string | null = null;
    if (bestUci) { try { bestSan = new Chess(m.before).move({ from: bestUci.slice(0, 2), to: bestUci.slice(2, 4), promotion: bestUci[4] }).san; } catch { bestSan = null; } }
    const op = book?.openingAt[i];

    out.push({
      ply: i, color: m.color, san: m.san, uci: m.lan, fenBefore: m.before, fenAfter: m.after,
      winBefore: winBest, winBest, winSecond, winPlayed, loss,
      accuracy: category === 'forced' ? null : moveAccuracy(accBefore, accAfter),
      category, phase, bestUci, bestSan, clockMs, timeSpentMs,
      ...(op ? { opening: op } : {}),
      facts: buildFacts({ move: m, before, after, threat: positions[i - 1]?.threat, loss, opening: openingFacts }),
    });
  }

  return { moves: out, accuracy: gameAccuracy(whiteWin, startColor, skip), counts, opening: book?.opening ?? null, division };
}


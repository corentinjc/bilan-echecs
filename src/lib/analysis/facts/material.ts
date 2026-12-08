// Matériel, pièces en prise et sacrifices, par échange statique.
import { Chess, type Move } from 'chess.js';
import { balance, boardFromFen, sqIndex, sqName, VALUE } from '../../chess/board';
import { hangingGain, seeMove } from '../see';
import type { Color, PieceType } from '../../types';
import { playLine } from './lines';

export function materialDelta(fenBefore: string, fenAfter: string, color: Color): number {
  return balance(boardFromFen(fenAfter), color) - balance(boardFromFen(fenBefore), color);
}

/**
 * Variation de matériel le long de la ligne de réfutation, mesurée à la dernière position calme
 * (le coup suivant de la ligne n'est pas une prise) : une ligne coupée en plein échange
 * compterait sinon une dame prise sans sa reprise.
 */
export function materialDeltaPv(fenBefore: string, fenAfter: string, refutationUci: string[], color: Color): number {
  const moves = playLine(fenAfter, refutationUci, 10);
  const fens = [fenAfter, ...moves.map((m) => m.after)];
  let last = fens[fens.length - 1]!; // ligne faite uniquement de prises : on garde la fin
  for (let i = moves.length - 1; i >= 0; i--) if (!moves[i]!.captured) { last = fens[i]!; break; }
  return balance(boardFromFen(last), color) - balance(boardFromFen(fenBefore), color);
}

export type Hanging = { square: string; piece: PieceType; see: number };

/**
 * Pièces du joueur que l'adversaire peut gagner après le coup et qui ne l'étaient pas (ou moins) avant.
 * Pour la pièce jouée, on retient le bilan du coup (prise comprise) s'il est négatif.
 */
export function hangingAfter(fenBefore: string, move: Move): { hanging: Hanging[]; seeMove: number; sacrifice: number } {
  const color = move.color;
  const before = boardFromFen(fenBefore);
  const after = boardFromFen(move.after);
  const sm = seeMove(fenBefore, move.lan);
  const hanging: Hanging[] = [];
  if (sm < 0) hanging.push({ square: move.to, piece: (move.promotion ?? move.piece) as PieceType, see: sm });
  let worst = 0;
  const to = sqIndex(move.to);
  // En échec, l'adversaire doit d'abord parer : on ne compte que la pièce jouée.
  const opponentInCheck = new Chess(move.after).inCheck();
  for (let s = 0; s < 64 && !opponentInCheck; s++) {
    const p = after[s];
    if (!p || p.color !== color || s === to || p.type === 'k') continue;
    const g = hangingGain(after, s, color);
    if (g <= 0) continue;
    const prev = before[s]?.color === color && before[s]?.type === p.type ? hangingGain(before, s, color) : 0;
    if (g > prev) {
      hanging.push({ square: sqName(s), piece: p.type, see: -g });
      if (VALUE[p.type] >= 3) worst = Math.max(worst, g);
    }
  }
  return { hanging, seeMove: sm, sacrifice: Math.max(0, -sm, worst) };
}

/** Meilleure prise disponible (bilan statique), pour « prise gagnante manquée ». */
export function bestCapture(fen: string): { san: string; lan: string; gain: number } | null {
  const c = new Chess(fen);
  let best: { san: string; lan: string; gain: number } | null = null;
  for (const m of c.moves({ verbose: true })) {
    if (!m.captured) continue;
    const g = seeMove(fen, m.lan);
    if (!best || g > best.gain) best = { san: m.san, lan: m.lan, gain: g };
  }
  return best;
}

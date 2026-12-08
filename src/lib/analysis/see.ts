// Échange statique (SEE) : gain matériel attendu d'une suite de prises sur une case, sans tenir compte
// des clouages ni des échecs. Algorithme « swap » classique, la pièce la moins chère prend d'abord.
import { Chess } from 'chess.js';
import { attackers, boardFromFen, other, sqIndex, VALUE, type Board } from '../chess/board';
import type { Color } from '../types';

function leastValuable(b: Board, sqs: number[]): number {
  let best = -1, v = Infinity;
  for (const s of sqs) { const p = b[s]; if (p && VALUE[p.type] < v) { v = VALUE[p.type]; best = s; } }
  return best;
}

/**
 * Gain de `side` s'il ouvre les prises sur `sq` (peut être négatif). 0 si aucune prise possible ou
 * pièce absente. Le camp qui prend peut toujours s'arrêter (les gains intermédiaires sont des maxima).
 */
export function seeCapture(board: Board, sq: number, side: Color): number {
  const b = board.slice();
  const target = b[sq];
  if (!target || target.color === side) return 0;
  const gain: number[] = [];
  let depth = 0, stm = side;
  let onSquare = VALUE[target.type];
  gain[0] = 0;
  for (;;) {
    const att = attackers(b, sq, stm);
    if (!att.length) break;
    const from = leastValuable(b, att);
    const piece = b[from]!;
    // Le roi ne prend que si la case n'est plus défendue.
    if (piece.type === 'k') {
      const tmp = b.slice(); tmp[sq] = piece; tmp[from] = null;
      if (attackers(tmp, sq, other(stm)).length) break;
    }
    gain[depth + 1] = onSquare - (gain[depth] ?? 0);
    depth++;
    onSquare = VALUE[piece.type];
    b[sq] = piece; b[from] = null;
    stm = other(stm);
  }
  if (depth === 0) return 0;
  for (let d = depth; d > 1; d--) gain[d - 1] = -Math.max(-(gain[d - 1] ?? 0), gain[d] ?? 0);
  return gain[1] ?? 0;
}

/** Gain que l'adversaire de `owner` peut obtenir en prenant la pièce en `sq` (0 si non rentable). */
export function hangingGain(b: Board, sq: number, owner: Color): number {
  return Math.max(0, seeCapture(b, sq, other(owner)));
}

/**
 * Bilan statique d'un coup pour celui qui le joue : pièce prise − ce que l'adversaire regagne
 * ensuite sur la case d'arrivée. Négatif = le coup offre du matériel.
 */
export function seeMove(fen: string, move: string): number {
  const c = new Chess(fen);
  const m = c.move(move);
  const captured = m.captured ? VALUE[m.captured] : 0;
  const promo = m.promotion ? VALUE[m.promotion] - 1 : 0;
  const after = boardFromFen(c.fen());
  return captured + promo - hangingGain(after, sqIndex(m.to), m.color);
}

// Phases de jeu — port de scalachess `Divider.scala` (MIT).
import { boardFromFen, type Board } from '../chess/board';
import type { Phase } from '../types';

const majorsAndMinors = (b: Board) => b.filter((p) => p && p.type !== 'k' && p.type !== 'p').length;

function backrankSparse(b: Board): boolean {
  let w = 0, k = 0;
  for (let f = 0; f < 8; f++) { if (b[f]?.color === 'w') w++; if (b[56 + f]?.color === 'b') k++; }
  return w < 4 || k < 4;
}

function score(y: number, white: number, black: number): number {
  switch (white) {
    case 0:
      switch (black) {
        case 1: return 1 + y;
        case 2: return y < 6 ? 2 + (6 - y) : 0;
        case 3: case 4: return y < 7 ? 3 + (7 - y) : 0;
        default: return 0;
      }
    case 1:
      switch (black) {
        case 0: return 1 + (8 - y);
        case 1: return 5 + Math.abs(4 - y);
        case 2: return 4 + (7 - y);
        case 3: return 5 + (7 - y);
        default: return 0;
      }
    case 2:
      switch (black) {
        case 0: return y > 2 ? 2 + (y - 2) : 0;
        case 1: return 4 + (y - 1);
        case 2: return 7;
        default: return 0;
      }
    case 3:
      switch (black) {
        case 0: return y > 1 ? 3 + (y - 1) : 0;
        case 1: return 5 + (y - 1);
        default: return 0;
      }
    case 4: return black === 0 && y > 1 ? 3 + (y - 1) : 0;
    default: return 0;
  }
}

export function mixedness(b: Board): number {
  let acc = 0;
  for (let y = 0; y <= 6; y++) {
    for (let x = 0; x <= 6; x++) {
      let w = 0, k = 0;
      for (const s of [x + 8 * y, x + 1 + 8 * y, x + 8 * (y + 1), x + 1 + 8 * (y + 1)]) {
        if (b[s]?.color === 'w') w++; else if (b[s]?.color === 'b') k++;
      }
      acc += score(y + 1, w, k);
    }
  }
  return acc;
}

export type Division = { middle: number | null; end: number | null; plies: number };

/** @param fens toutes les positions de la partie (index 0 = départ). */
export function divide(fens: string[]): Division {
  const boards = fens.map(boardFromFen);
  const mid = boards.findIndex((b) => majorsAndMinors(b) <= 10 || backrankSparse(b) || mixedness(b) > 150);
  const end = mid >= 0 ? boards.findIndex((b) => majorsAndMinors(b) <= 6) : -1;
  return {
    middle: mid >= 0 && (end < 0 || mid < end) ? mid : null,
    end: end >= 0 ? end : null,
    plies: fens.length,
  };
}

/** Phase d'une position (index dans la partie). Un coup prend la phase de la position où il est joué. */
export function phaseAt(d: Division, index: number): Phase {
  if (d.end !== null && index >= d.end) return 'endgame';
  if (d.middle !== null && index >= d.middle) return 'middlegame';
  return 'opening';
}

// Plateau minimal pour les calculs d'attaque (SEE, motifs). Index : a1 = 0, h1 = 7, a8 = 56.
import type { Color, PieceType } from '../types';

export type Piece = { type: PieceType; color: Color };
export type Board = (Piece | null)[];

export const VALUE: Record<PieceType, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };

export const sqIndex = (s: string): number => (s.charCodeAt(0) - 97) + 8 * (s.charCodeAt(1) - 49);
export const sqName = (i: number): string => String.fromCharCode(97 + (i & 7)) + String.fromCharCode(49 + (i >> 3));
export const other = (c: Color): Color => (c === 'w' ? 'b' : 'w');

export function boardFromFen(fen: string): Board {
  const b: Board = new Array(64).fill(null);
  const rows = (fen.split(' ')[0] ?? '').split('/');
  rows.forEach((row, r) => {
    let f = 0;
    for (const ch of row) {
      if (/\d/.test(ch)) f += Number(ch);
      else {
        const color: Color = ch === ch.toUpperCase() ? 'w' : 'b';
        b[f + 8 * (7 - r)] = { type: ch.toLowerCase() as PieceType, color };
        f++;
      }
    }
  });
  return b;
}

const KNIGHT = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]] as const;
const KING = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]] as const;
export const ORTHO = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;
export const DIAG = [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const;

const at = (f: number, r: number) => (f >= 0 && f < 8 && r >= 0 && r < 8 ? f + 8 * r : -1);

/** Cases attaquées par la pièce posée en `from` (sans tenir compte des clouages). */
export function attacksFrom(b: Board, from: number): number[] {
  const p = b[from];
  if (!p) return [];
  const f = from & 7, r = from >> 3, out: number[] = [];
  const push = (i: number) => { if (i >= 0) out.push(i); };
  switch (p.type) {
    case 'p': { const d = p.color === 'w' ? 1 : -1; push(at(f - 1, r + d)); push(at(f + 1, r + d)); break; }
    case 'n': for (const [df, dr] of KNIGHT) push(at(f + df, r + dr)); break;
    case 'k': for (const [df, dr] of KING) push(at(f + df, r + dr)); break;
    default: {
      const dirs = p.type === 'r' ? ORTHO : p.type === 'b' ? DIAG : [...ORTHO, ...DIAG];
      for (const [df, dr] of dirs) {
        let nf = f + df, nr = r + dr;
        while (at(nf, nr) >= 0) { const i = at(nf, nr); out.push(i); if (b[i]) break; nf += df; nr += dr; }
      }
    }
  }
  return out;
}

/** Pièces de `color` qui attaquent la case `sq`. */
export function attackers(b: Board, sq: number, color: Color): number[] {
  const out: number[] = [];
  for (let i = 0; i < 64; i++) {
    const p = b[i];
    if (p && p.color === color && attacksFrom(b, i).includes(sq)) out.push(i);
  }
  return out;
}

export function material(b: Board, color: Color): number {
  let s = 0;
  for (const p of b) if (p && p.color === color && p.type !== 'k') s += VALUE[p.type];
  return s;
}

/** Bilan matériel du point de vue de `color`. */
export const balance = (b: Board, color: Color) => material(b, color) - material(b, other(color));

export function kingSquare(b: Board, color: Color): number {
  return b.findIndex((p) => p?.type === 'k' && p.color === color);
}

/** Parcours d'une direction depuis `from` : liste des cases jusqu'au bord. */
export function ray(from: number, df: number, dr: number): number[] {
  const out: number[] = [];
  let f = (from & 7) + df, r = (from >> 3) + dr;
  while (at(f, r) >= 0) { out.push(at(f, r)); f += df; r += dr; }
  return out;
}

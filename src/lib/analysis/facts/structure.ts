// Structure de pions et principes d'ouverture.
import { boardFromFen, sqName, type Board } from '../../chess/board';
import type { Color } from '../../types';

function pawns(b: Board, c: Color): number[] {
  const out: number[] = [];
  b.forEach((p, i) => { if (p?.type === 'p' && p.color === c) out.push(i); });
  return out;
}

export function pawnFeatures(b: Board, c: Color) {
  const mine = pawns(b, c), theirs = pawns(b, c === 'w' ? 'b' : 'w');
  const files = (xs: number[]) => xs.map((s) => s & 7);
  const myFiles = files(mine);
  const isolated = mine.filter((s) => !myFiles.includes((s & 7) - 1) && !myFiles.includes((s & 7) + 1));
  const doubled = mine.filter((s) => myFiles.filter((f) => f === (s & 7)).length > 1);
  const passed = mine.filter((s) => {
    const f = s & 7, r = s >> 3;
    return !theirs.some((t) => Math.abs((t & 7) - f) <= 1 && (c === 'w' ? t >> 3 > r : t >> 3 < r));
  });
  return { isolated, doubled, passed };
}

/** Changements de structure de pions du joueur provoqués par le coup (comparaison par colonne). */
export function pawnStructureChange(fenBefore: string, fenAfter: string, c: Color) {
  const a = pawnFeatures(boardFromFen(fenBefore), c), z = pawnFeatures(boardFromFen(fenAfter), c);
  const fileSet = (xs: number[]) => new Set(xs.map((s) => s & 7));
  const fresh = (now: number[], was: number[]) => { const w = fileSet(was); return now.filter((s) => !w.has(s & 7)).map(sqName); };
  const res = {
    isolated: fresh(z.isolated, a.isolated),
    doubled: fresh(z.doubled, a.doubled),
    passedCreated: fresh(z.passed, a.passed),
    passedLost: fresh(a.passed, z.passed),
  };
  return Object.values(res).some((x) => x.length) ? res : undefined;
}

const HOME_MINORS: Record<Color, string[]> = { w: ['b1', 'g1', 'c1', 'f1'], b: ['b8', 'g8', 'c8', 'f8'] };

/** Nombre de pièces mineures sorties de leur case de départ. */
export function development(b: Board, c: Color): number {
  return HOME_MINORS[c].filter((s) => {
    const i = (s.charCodeAt(0) - 97) + 8 * (Number(s[1]) - 1);
    const p = b[i];
    return !(p && p.color === c && (p.type === 'n' || p.type === 'b'));
  }).length;
}

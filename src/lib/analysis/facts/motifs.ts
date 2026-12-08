// Motifs tactiques détectés sur une ligne (meilleure ligne ou réfutation). Heuristiques statiques.
import { Chess, type Move } from 'chess.js';
import {
  attackers, attacksFrom, boardFromFen, DIAG, kingSquare, ORTHO, other, ray, sqIndex, sqName, VALUE, type Board,
} from '../../chess/board';
import { hangingGain } from '../see';
import type { Color, Motif } from '../../types';

const valuable = (b: Board, s: number, owner: Color, attackerValue: number) => {
  const p = b[s]!;
  return p.type === 'k' || VALUE[p.type] > attackerValue || attackers(b, s, owner).length === 0;
};

export function detectFork(b: Board, sq: number): string[] | null {
  const p = b[sq];
  if (!p || p.type === 'k') return null;
  if (hangingGain(b, sq, p.color) > 0) return null;
  const targets = attacksFrom(b, sq).filter((s) => {
    const t = b[s];
    return t && t.color !== p.color && (t.type !== 'p') && valuable(b, s, t.color, VALUE[p.type]);
  });
  return targets.length >= 2 ? [sqName(sq), ...targets.map(sqName)] : null;
}

function sliderDirs(type: string) {
  return type === 'r' ? ORTHO : type === 'b' ? DIAG : type === 'q' ? [...ORTHO, ...DIAG] : [];
}

/** Clouage ou enfilade créés par la pièce en `sq`. */
export function detectPinSkewer(b: Board, sq: number): { kind: 'pin' | 'skewer'; squares: string[] }[] {
  const p = b[sq];
  const out: { kind: 'pin' | 'skewer'; squares: string[] }[] = [];
  if (!p) return out;
  for (const [df, dr] of sliderDirs(p.type)) {
    const hits = ray(sq, df, dr).filter((s) => b[s]);
    const [a, c] = hits;
    if (a === undefined || c === undefined) continue;
    const A = b[a]!, C = b[c]!;
    if (A.color === p.color || C.color === p.color) continue;
    const va = VALUE[A.type], vc = VALUE[C.type];
    if (A.type !== 'k' && (C.type === 'k' || (vc > va && vc > VALUE[p.type])))
      out.push({ kind: 'pin', squares: [sqName(sq), sqName(a), sqName(c)] });
    else if ((A.type === 'k' || va > vc) && vc >= 3 && hangingGain(b, c, C.color) > 0)
      out.push({ kind: 'skewer', squares: [sqName(sq), sqName(a), sqName(c)] });
  }
  return out;
}

/** Attaque (ou échec) à la découverte : une pièce longue du joueur voit une cible grâce au départ de `from`. */
export function detectDiscovered(before: Board, after: Board, from: number, to: number, color: Color): { check: boolean; squares: string[] } | null {
  for (let s = 0; s < 64; s++) {
    const p = after[s];
    if (!p || p.color !== color || s === to || !'brq'.includes(p.type)) continue;
    const was = new Set(attacksFrom(before, s));
    if (!was.has(from)) continue; // la pièce jouée bloquait cette ligne
    for (const t of attacksFrom(after, s)) {
      const q = after[t];
      if (!q || q.color === color || was.has(t)) continue;
      if (q.type === 'k') return { check: true, squares: [sqName(s), sqName(t)] };
      if (VALUE[q.type] >= 3 && (VALUE[q.type] > VALUE[p.type] || hangingGain(after, t, q.color) > 0))
        return { check: false, squares: [sqName(s), sqName(t)] };
    }
  }
  return null;
}

/** Surcharge : une pièce adverse est seule à défendre au moins deux pièces attaquées. */
export function detectOverload(b: Board, color: Color): string[] | null {
  const opp = other(color);
  const sole = new Map<number, number[]>();
  for (let s = 0; s < 64; s++) {
    const p = b[s];
    if (!p || p.color !== opp || p.type === 'k' || p.type === 'p') continue;
    if (!attackers(b, s, color).length) continue;
    const defs = attackers(b, s, opp);
    if (defs.length === 1) sole.set(defs[0]!, [...(sole.get(defs[0]!) ?? []), s]);
  }
  for (const [d, ts] of sole) if (ts.length >= 2 && b[d]?.type !== 'k') return [sqName(d), ...ts.map(sqName)];
  return null;
}

/** Mat du couloir : roi maté sur sa rangée de départ, enfermé par ses propres pions, par une tour ou une dame. */
export function detectBackRank(c: Chess, b: Board, by: Color, lastTo: string): string[] | null {
  if (!c.isCheckmate()) return null;
  const mated = other(by);
  const k = kingSquare(b, mated);
  const rank = mated === 'w' ? 0 : 7;
  if (k < 0 || k >> 3 !== rank) return null;
  const piece = b[sqIndex(lastTo)];
  if (!piece || !'rq'.includes(piece.type) || sqIndex(lastTo) >> 3 !== rank) return null;
  const fwd = mated === 'w' ? 8 : -8;
  const f = k & 7;
  const blockers = [-1, 0, 1].filter((df) => f + df >= 0 && f + df < 8)
    .filter((df) => b[k + fwd + df]?.color === mated).length;
  return blockers >= 2 ? [sqName(k), lastTo] : null;
}

/**
 * Motifs réalisés par le camp `side` dans les premiers coups de la ligne.
 * @param moves coups de la ligne (déjà joués depuis la position de départ).
 */
export function detectMotifs(moves: Move[], side: Color, line: 'best' | 'refutation', maxOwnMoves = 3): Motif[] {
  const out: Motif[] = [];
  let own = 0;
  moves.forEach((m, i) => {
    if (m.color !== side || own >= maxOwnMoves) return;
    own++;
    const before = boardFromFen(m.before), after = boardFromFen(m.after);
    const to = sqIndex(m.to), from = sqIndex(m.from);
    const add = (kind: Motif['kind'], squares: string[]) => {
      if (!out.some((o) => o.kind === kind && o.squares.join() === squares.join()))
        out.push({ kind, line, squares, san: m.san, plyInLine: i });
    };
    const fork = detectFork(after, to);
    if (fork) add('fork', fork);
    for (const ps of detectPinSkewer(after, to)) add(ps.kind, ps.squares);
    const disc = detectDiscovered(before, after, from, to, side);
    if (disc) add(disc.check ? 'discoveredCheck' : 'discovered', disc.squares);
    const ov = detectOverload(after, side);
    if (ov && !detectOverload(before, side)) add('overload', ov);
    const br = detectBackRank(new Chess(m.after), after, side, m.to);
    if (br) add('backRank', br);
  });
  return out;
}

import type { EngineLine, MoveFacts } from '../../types';

/**
 * Faits de mat. `before` : lignes de la position avant le coup (point de vue du joueur) ;
 * `after` : ligne 1 de la position après (point de vue de l'adversaire).
 */
export function mateFact(p: {
  delivered: boolean; before: EngineLine | undefined; after: EngineLine | undefined;
  bestSan: string[]; refutationSan: string[];
}): MoveFacts['mate'] {
  if (p.delivered) return { kind: 'delivered', inMoves: 0, line: [] };
  const bm = p.before?.mate ?? null, am = p.after?.mate ?? null;
  const keepsMate = am !== null && am < 0;
  if (bm !== null && bm > 0 && !keepsMate) return { kind: 'missed', inMoves: bm, line: p.bestSan };
  const alreadyLost = bm !== null && bm < 0;
  if (am !== null && am > 0 && !alreadyLost) return { kind: 'allowed', inMoves: am, line: p.refutationSan };
  return undefined;
}

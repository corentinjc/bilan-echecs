// Probabilité de gain (Win%) — formule de scalachess `eval.scala` (MIT), cp borné à ±1000.
import type { EngineLine } from '../types';

export const CP_CEILING = 1000;

export function winPctFromCp(cp: number): number {
  const c = Math.max(-CP_CEILING, Math.min(CP_CEILING, cp));
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * c)) - 1);
}

/** Convention de classification : mat pour soi = 100, mat contre soi = 0. */
export function winPctForClassification(s: { cp: number | null; mate: number | null }): number {
  if (s.mate !== null) return s.mate > 0 ? 100 : 0;
  return winPctFromCp(s.cp ?? 0);
}

/** Convention de précision (comme lila) : mat → ±1000 cp. */
export function winPctForAccuracy(s: { cp: number | null; mate: number | null }): number {
  if (s.mate !== null) return winPctFromCp(s.mate > 0 ? CP_CEILING : -CP_CEILING);
  return winPctFromCp(s.cp ?? 0);
}

/** Évaluation pour l'affichage, du point de vue des Blancs. */
export function whiteCp(line: Pick<EngineLine, 'cp' | 'mate'>, turn: 'w' | 'b'): { cp: number | null; mate: number | null } {
  const sign = turn === 'w' ? 1 : -1;
  return { cp: line.cp === null ? null : sign * line.cp, mate: line.mate === null ? null : sign * line.mate };
}

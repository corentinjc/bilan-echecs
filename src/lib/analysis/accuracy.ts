// Précision — formule calibrée sur les précisions que publie l'API Chess.com (docs/CLASSIFICATION.md § 4) :
// 100 − scale × (moyenne des pertes de Win% plafonnées)^power, bornée à [0, 100].
import type { Color } from '../types';
import { CLASSIFICATION_CONFIG } from './classify';

const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));

/** Perte de Win% d'un coup (convention précision), du point de vue du joueur, plafonnée à `maxLoss`. */
export function cappedLoss(winBefore: number, winAfter: number): number {
  return Math.min(CLASSIFICATION_CONFIG.accuracy.maxLoss, Math.max(0, winBefore - winAfter));
}

/** Précision (0–100) correspondant à une perte moyenne plafonnée. */
export function accuracyFromLoss(meanLoss: number): number {
  const { scale, power } = CLASSIFICATION_CONFIG.accuracy;
  return clamp(100 - scale * Math.max(0, meanLoss) ** power, 0, 100);
}

/** Précision d'un coup isolé : la même formule appliquée à sa seule perte. */
export function moveAccuracy(winBefore: number, winAfter: number): number {
  return accuracyFromLoss(cappedLoss(winBefore, winAfter));
}

/**
 * @param whiteWin Win% du point de vue des Blancs pour chaque position (index 0 = départ), convention précision.
 * @param startColor camp qui joue le premier coup.
 * @param skip demi-coups (1 = premier coup) exclus de la moyenne, par exemple les coups forcés.
 */
export function gameAccuracy(whiteWin: number[], startColor: Color = 'w', skip: Set<number> = new Set()): Record<Color, number | null> {
  const losses: Record<Color, number[]> = { w: [], b: [] };
  for (let i = 0; i < whiteWin.length - 1; i++) {
    if (skip.has(i + 1)) continue;
    const color: Color = (i % 2 === 0) === (startColor === 'w') ? 'w' : 'b';
    const prev = whiteWin[i]!, next = whiteWin[i + 1]!;
    losses[color].push(color === 'w' ? cappedLoss(prev, next) : cappedLoss(100 - prev, 100 - next));
  }
  const result = (xs: number[]): number | null =>
    xs.length ? accuracyFromLoss(xs.reduce((s, x) => s + x, 0) / xs.length) : null;
  return { w: result(losses.w), b: result(losses.b) };
}

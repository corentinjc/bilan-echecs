// Précision — formule de lila `AccuracyPercent.scala` (AGPL), réimplémentée d'après sa description :
// précision par coup depuis la baisse de Win%, puis moyenne (pondérée par la volatilité) et harmonique.
import type { Color } from '../types';

export function moveAccuracy(winBefore: number, winAfter: number): number {
  if (winAfter >= winBefore) return 100;
  const d = winBefore - winAfter;
  const raw = 103.1668100711649 * Math.exp(-0.04354415386753951 * d) - 3.166924740191411 + 1;
  return Math.max(0, Math.min(100, raw));
}

const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));

function stdDev(xs: number[]): number {
  const m = xs.reduce((a, b) => a + b, 0) / xs.length;
  return Math.sqrt(xs.reduce((a, x) => a + (x - m) ** 2, 0) / xs.length);
}

/**
 * @param whiteWin Win% du point de vue des Blancs pour chaque position (index 0 = départ), convention précision.
 * @param startColor camp qui joue le premier coup.
 * @param skip demi-coups (1 = premier coup) exclus de la moyenne, par exemple les coups forcés.
 */
export function gameAccuracy(whiteWin: number[], startColor: Color = 'w', skip: Set<number> = new Set()): Record<Color, number | null> {
  const n = whiteWin.length;
  if (n < 2) return { w: null, b: null };
  const ws = clamp(Math.floor((n - 1) / 10), 2, 8);
  const first = whiteWin.slice(0, Math.min(ws, n));
  const windows: number[][] = [];
  for (let i = 0; i < Math.min(ws, n) - 2; i++) windows.push(first);
  for (let i = 0; i + ws <= n; i++) windows.push(whiteWin.slice(i, i + ws));
  if (n < ws) windows.push(first);
  const weights = windows.map((w) => clamp(stdDev(w), 0.5, 12));
  const acc: Record<Color, { a: number; w: number }[]> = { w: [], b: [] };
  for (let i = 0; i < n - 1; i++) {
    const color: Color = (i % 2 === 0) === (startColor === 'w') ? 'w' : 'b';
    if (skip.has(i + 1)) continue;
    const prev = whiteWin[i]!, next = whiteWin[i + 1]!;
    const a = color === 'w' ? moveAccuracy(prev, next) : moveAccuracy(100 - prev, 100 - next);
    acc[color].push({ a, w: weights[i] ?? 0.5 });
  }
  const result = (xs: { a: number; w: number }[]): number | null => {
    if (!xs.length) return null;
    const sw = xs.reduce((s, x) => s + x.w, 0);
    const weighted = xs.reduce((s, x) => s + x.a * x.w, 0) / sw;
    const harmonic = xs.length / xs.reduce((s, x) => s + 1 / Math.max(1, x.a), 0);
    return (weighted + harmonic) / 2;
  };
  return { w: result(acc.w), b: result(acc.b) };
}

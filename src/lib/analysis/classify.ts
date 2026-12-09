// Classification des coups — règles et seuils documentés dans CLASSIFICATION.md.
import type { Category } from '../types';

export const CLASSIFICATION_CONFIG = {
  /** Bandes de Win% : perdant ≤ losing < égal < winning ≤ gagnant. */
  winning: 70,
  losing: 30,
  /** Seuils de perte (0–1), support.chess.com art. 8572705. */
  base: { excellent: 0.02, good: 0.05, inaccuracy: 0.1, mistake: 0.2 },
  bestTieEpsilon: 0.001,
  great: { minGap: 0.15 },
  brilliant: { maxLoss: 0.02, minSacrifice: 2, minWinAfter: 50, maxWinBefore: 90 },
  miss: { prevCategories: ['mistake', 'blunder'] as Category[] },
  /** Point d'extension : courbe dépendante du classement (aucune source publiée, non implémentée). */
  ratingCurve: null as null | ((rating: number, loss: number) => number),
  /**
   * Précision (§ 4) : 100 − scale × (moyenne des pertes de Win% plafonnées à maxLoss)^power, Win% calculé avec la
   * pente winK. Calibré sur 336 précisions publiées par l'API Chess.com (moteur lite, profondeur 14).
   */
  accuracy: { winK: 0.0015, maxLoss: 15, scale: 15.2, power: 0.84 },
  /** Incrémenter à chaque changement de règle : invalide le cache d'analyses. */
  version: 2,
} as const;

export type ClassifyInput = {
  legalMoves: number;
  inBook: boolean;
  isFirstLine: boolean; // le coup joué est la ligne 1 du moteur
  winBest: number; // Win% de la ligne 1 (= Win% avant le coup)
  winSecond: number | null; // Win% de la ligne 2
  winPlayed: number;
  prevCategory: Category | null; // catégorie du coup adverse précédent
  sacrifice: number; // matériel offert (≥ 0), d'après le SEE
  isCapture: boolean;
  seeMove: number;
  isRecapture: boolean; // prise sur la case de la dernière prise adverse
};

export const lossOf = (winBest: number, winPlayed: number) => Math.max(0, winBest - winPlayed) / 100;

export function band(w: number, cfg = CLASSIFICATION_CONFIG): 0 | 1 | 2 {
  return w >= cfg.winning ? 2 : w <= cfg.losing ? 0 : 1;
}

export function baseCategory(loss: number, cfg = CLASSIFICATION_CONFIG): Category {
  if (loss < cfg.base.excellent) return 'excellent';
  if (loss < cfg.base.good) return 'good';
  if (loss < cfg.base.inaccuracy) return 'inaccuracy';
  if (loss < cfg.base.mistake) return 'mistake';
  return 'blunder';
}

export function classify(i: ClassifyInput, cfg = CLASSIFICATION_CONFIG): Category {
  const loss = lossOf(i.winBest, i.winPlayed);
  const isBest = i.isFirstLine || loss < cfg.bestTieEpsilon;
  if (i.legalMoves === 1) return 'forced';
  if (i.inBook) return 'book';
  if (i.prevCategory && cfg.miss.prevCategories.includes(i.prevCategory)
    && i.winBest >= cfg.winning && i.winPlayed < cfg.winning && !isBest) return 'miss';
  const second = i.winSecond ?? 0;
  if (loss <= cfg.brilliant.maxLoss && i.sacrifice >= cfg.brilliant.minSacrifice
    && second < cfg.winning && i.winPlayed >= cfg.brilliant.minWinAfter
    && i.winBest < cfg.brilliant.maxWinBefore) return 'brilliant';
  if (isBest && i.winSecond !== null && (i.winBest - i.winSecond) / 100 >= cfg.great.minGap
    && band(i.winBest, cfg) > band(i.winSecond, cfg)
    && !i.isRecapture && !(i.isCapture && i.seeMove >= 0)) return 'great';
  if (i.isFirstLine) return 'best';
  return baseCategory(loss, cfg);
}

/** Moments décisifs (mode « coups clés »). */
export const KEY_CATEGORIES: Category[] = ['brilliant', 'great', 'miss', 'mistake', 'blunder'];

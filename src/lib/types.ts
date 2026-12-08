// Types partagés (schéma PROPOSITION.md §4).

export type Color = 'w' | 'b';
export type PieceType = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';

export const CATEGORIES = [
  'brilliant', 'great', 'best', 'excellent', 'good', 'book',
  'inaccuracy', 'mistake', 'miss', 'blunder', 'forced',
] as const;
export type Category = (typeof CATEGORIES)[number];

export type Phase = 'opening' | 'middlegame' | 'endgame';

/** Une ligne moteur, du point de vue du camp au trait. */
export type EngineLine = { uci: string[]; cp: number | null; mate: number | null; depth: number };

export type PositionEval = {
  ply: number; // 0 = position initiale
  fen: string;
  lines: EngineLine[]; // MultiPV, triées ; vide si la partie est finie à cette position
  threat?: EngineLine | null; // recherche « coup nul » (O4), seulement sur certains coups
};

export type MotifKind = 'fork' | 'pin' | 'skewer' | 'discovered' | 'discoveredCheck' | 'overload' | 'backRank';
export type Motif = { kind: MotifKind; line: 'best' | 'refutation'; squares: string[]; san: string; plyInLine: number };

export type MoveFacts = {
  materialDelta: number;
  materialDeltaPv: number;
  hanging: { square: string; piece: PieceType; see: number }[];
  missedWinningCapture?: { san: string; gain: number };
  motifs: Motif[];
  mate?: { kind: 'missed' | 'allowed' | 'delivered'; inMoves: number; line: string[] };
  threatIgnored?: { san: string; winSwing: number };
  opening?: { development: number; castled: boolean; samePieceTwice?: string; earlyQueen?: boolean };
  pawnStructure?: { isolated: string[]; doubled: string[]; passedCreated: string[]; passedLost: string[] };
  sacrifice?: number; // points de matériel offerts (SEE), si ≥ 2
  bestLine: string[]; // SAN anglaise, depuis la position avant le coup
  refutation: string[]; // SAN anglaise, depuis la position après le coup
};

export type MoveReview = {
  ply: number; // 1 = premier coup
  color: Color;
  san: string;
  uci: string;
  fenBefore: string;
  fenAfter: string;
  winBefore: number; // Win% (point de vue du joueur qui joue) de la meilleure ligne
  winBest: number;
  winSecond: number | null;
  winPlayed: number;
  loss: number; // 0..1
  accuracy: number | null; // null si coup forcé
  category: Category;
  phase: Phase;
  bestUci: string | null;
  bestSan: string | null;
  clockMs: number | null;
  timeSpentMs: number | null;
  opening?: { eco: string; name: string };
  facts: MoveFacts;
};

export type EngineSettings = { engine: string; version: string; depth: number; multipv: number; configVersion: number };

export type CategoryCounts = Record<Category, number>;

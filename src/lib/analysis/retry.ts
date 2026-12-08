// « Réessayer » et exploration libre : jugement d'un essai avec les mêmes seuils que la classification,
// indices progressifs, saisie d'un coup au clavier (SAN française ou anglaise, ou UCI).
import { Chess, type Move } from 'chess.js';
import type { Category, EngineLine } from '../types';
import { CLASSIFICATION_CONFIG, baseCategory, lossOf } from './classify';
import { winPctForClassification } from './winpct';
import { PIECE_FR, type Notation } from '../notation';

/**
 * Win% du joueur qui vient de jouer, d'après l'analyse de la position obtenue (lignes du point de vue de
 * l'adversaire, au trait). Mat donné = 100, pat ou nulle immédiate = 50.
 */
export function winAfterMove(fenAfter: string, lines: EngineLine[]): number {
  const c = new Chess(fenAfter);
  if (c.isCheckmate()) return 100;
  if (c.isDraw()) return 50;
  const l = lines[0];
  if (!l) return 50;
  return 100 - winPctForClassification(l);
}

export type AttemptVerdict = {
  category: Category; // 'best' si coup du moteur ou à égalité avec lui
  loss: number;
  winPlayed: number;
  good: boolean; // meilleur, excellent ou bon
  betterThanGame: boolean; // perte inférieure à celle du coup joué dans la partie
};

export function judgeAttempt(o: { winBest: number; bestUci: string | null; uci: string; winPlayed: number; gameLoss: number }, cfg = CLASSIFICATION_CONFIG): AttemptVerdict {
  // Le moteur peut trouver mieux en re-cherchant : la perte d'un essai ne descend jamais sous 0.
  const loss = o.uci === o.bestUci ? 0 : lossOf(o.winBest, o.winPlayed);
  const category: Category = o.uci === o.bestUci || loss < cfg.bestTieEpsilon ? 'best' : baseCategory(loss, cfg);
  return { category, loss, winPlayed: o.winPlayed, good: loss < cfg.base.good, betterThanGame: loss < o.gameLoss - cfg.bestTieEpsilon };
}

export type Hint = { level: 0 | 1 | 2 | 3; text: string | null; from: string | null; arrow: { from: string; to: string } | null };

/** Indice de niveau 1 : la pièce à jouer ; 2 : sa case ; 3 : le coup (flèche). */
export function hintFor(fen: string, bestUci: string | null, level: 0 | 1 | 2 | 3): Hint {
  if (!bestUci || level === 0) return { level: 0, text: null, from: null, arrow: null };
  const from = bestUci.slice(0, 2), to = bestUci.slice(2, 4);
  const piece = new Chess(fen).get(from as Parameters<Chess['get']>[0]);
  const name = piece ? PIECE_FR[piece.type]! : 'pièce';
  const text = level === 1 ? `Cherchez un coup de ${name}.` : level === 2 ? `Le ${name} en ${from} a mieux à faire.` : `Le meilleur coup va de ${from} à ${to}.`;
  return { level, text, from: level >= 2 ? from : null, arrow: level === 3 ? { from, to } : null };
}

const FR_TO_EN: Record<string, string> = { R: 'K', D: 'Q', T: 'R', F: 'B', C: 'N' };

/** Coup saisi au clavier dans la notation choisie (R = roi en français, tour en anglais) ou en UCI (e2e4, e7e8q). Null si illégal. */
export function parseMoveInput(fen: string, raw: string, notation: Notation): Move | null {
  const text = raw.trim().replace(/[!?+#]+$/, '').replace(/0-0-0/g, 'O-O-O').replace(/0-0/g, 'O-O');
  if (!text) return null;
  const tryMove = (m: string | { from: string; to: string; promotion?: string }) => {
    try { return new Chess(fen).move(m); } catch { return null; }
  };
  const uci = /^([a-h][1-8])([a-h][1-8])([qrbn])?$/i.exec(text);
  if (uci) return tryMove({ from: uci[1]!.toLowerCase(), to: uci[2]!.toLowerCase(), promotion: uci[3]?.toLowerCase() });
  if (notation === 'en') return tryMove(text);
  return tryMove(text.replace(/^[RDTFC]/, (p) => FR_TO_EN[p]!).replace(/=([DTFC])/, (_, p: string) => '=' + FR_TO_EN[p]!));
}

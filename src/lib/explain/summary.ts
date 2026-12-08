// Phrase de synthèse d'une partie, déduite de la courbe d'évaluation et du résultat (aucune invention).
import type { Color } from '../types';

export type Outcome = 'win' | 'draw' | 'loss' | 'aborted';
const LEAD = 70, TROUBLE = 30;

/**
 * @param wins     chances de gain des Blancs (0-100) après chaque demi-coup, position initiale comprise
 * @param color    camp du joueur dont on parle
 * @param outcome  résultat de ce joueur
 * @param name     null pour « vous », sinon le pseudo (troisième personne)
 */
export function gameSummary(wins: number[], color: Color, outcome: Outcome, name: string | null): string {
  if (outcome === 'aborted') return 'Partie annulée.';
  const p = wins.map((w) => (color === 'w' ? w : 100 - w));
  const max = p.length ? Math.max(...p) : 50, min = p.length ? Math.min(...p) : 50;
  const you = name === null;
  const S = you ? 'Vous' : name;
  if (outcome === 'win') {
    if (min <= TROUBLE) return you ? 'Vous étiez en difficulté, mais vous avez renversé la partie !' : `${S} était en difficulté, mais a renversé la partie !`;
    if (max >= LEAD) return you ? 'Vous avez pris l’avantage et vous l’avez gardé jusqu’au bout !' : `${S} a pris l’avantage et l’a gardé jusqu’au bout !`;
    return you ? 'Partie serrée, mais la victoire est pour vous !' : `Partie serrée, mais la victoire est pour ${S} !`;
  }
  if (outcome === 'loss') {
    if (max >= LEAD) return you ? 'Vous aviez l’avantage, mais la partie vous a échappé.' : `${S} avait l’avantage, mais la partie lui a échappé.`;
    if (min > TROUBLE) return 'Partie serrée, qui s’est jouée sur la fin.';
    return 'L’adversaire a pris l’avantage et ne l’a plus lâché.';
  }
  if (max >= LEAD) return you ? 'Vous aviez l’avantage, mais la partie s’est terminée par une nulle.' : `${S} avait l’avantage, mais la partie s’est terminée par une nulle.`;
  if (min <= TROUBLE) return you ? 'Vous avez sauvé la nulle dans une position difficile !' : `${S} a sauvé la nulle dans une position difficile !`;
  return 'Partie équilibrée, conclue par une nulle.';
}

/** Résultat vu par l'autre joueur. */
export const flipOutcome = (o: Outcome): Outcome => (o === 'win' ? 'loss' : o === 'loss' ? 'win' : o);

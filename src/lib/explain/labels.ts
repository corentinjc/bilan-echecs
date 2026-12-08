import type { Category, MotifKind, Phase } from '../types';

export const CATEGORY_LABEL: Record<Category, string> = {
  brilliant: 'Brillant', great: 'Excellent', best: 'Meilleur', excellent: 'Très bien', good: 'Bon',
  book: 'Théorique', inaccuracy: 'Imprécision', mistake: 'Erreur', miss: 'Manqué',
  blunder: 'Gaffe', forced: 'Forcé',
};

/** Symboles d'annotation de la notation échiquéenne usuelle (libres de droits), accolés au coup. */
export const CATEGORY_NAG: Partial<Record<Category, string>> = {
  brilliant: '!!', great: '!', inaccuracy: '?!', mistake: '?', blunder: '??',
};

export const PHASE_LABEL: Record<Phase, string> = { opening: 'Ouverture', middlegame: 'Milieu de partie', endgame: 'Finale' };

export const MOTIF_LABEL: Record<MotifKind, string> = {
  fork: 'fourchette', pin: 'clouage', skewer: 'enfilade', discovered: 'attaque à la découverte',
  discoveredCheck: 'échec à la découverte', overload: 'surcharge', backRank: 'mat du couloir',
};

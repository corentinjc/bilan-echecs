import type { Category, MotifKind, Phase } from '../types';

export const CATEGORY_LABEL: Record<Category, string> = {
  brilliant: 'Brillant', great: 'Très bon', best: 'Meilleur', excellent: 'Excellent', good: 'Bon',
  book: 'Théorie', inaccuracy: 'Imprécision', mistake: 'Erreur', miss: 'Occasion manquée',
  blunder: 'Gaffe', forced: 'Forcé',
};

export const PHASE_LABEL: Record<Phase, string> = { opening: 'Ouverture', middlegame: 'Milieu de partie', endgame: 'Finale' };

export const MOTIF_LABEL: Record<MotifKind, string> = {
  fork: 'fourchette', pin: 'clouage', skewer: 'enfilade', discovered: 'attaque à la découverte',
  discoveredCheck: 'échec à la découverte', overload: 'surcharge', backRank: 'mat du couloir',
};

// Filtres combinables, partagés par la liste des parties et le tableau de bord.
import type { Game } from '../chesscom/parse';

export type Filters = {
  period: 'all' | '30d' | '90d' | '365d';
  timeClass: 'all' | 'bullet' | 'blitz' | 'rapid' | 'daily';
  color: 'all' | 'w' | 'b';
  rated: 'all' | 'rated' | 'unrated';
};
export const DEFAULT_FILTERS: Filters = { period: 'all', timeClass: 'all', color: 'all', rated: 'all' };

const DAYS: Record<Filters['period'], number | null> = { all: null, '30d': 30, '90d': 90, '365d': 365 };

export function applyFilters<G extends Pick<Game, 'endTime' | 'timeClass' | 'myColor' | 'rated'>>(games: G[], f: Filters, now = Date.now()): G[] {
  const d = DAYS[f.period];
  const since = d === null ? -Infinity : now / 1000 - d * 86400;
  return games.filter((g) => g.endTime >= since
    && (f.timeClass === 'all' || g.timeClass === f.timeClass)
    && (f.color === 'all' || g.myColor === f.color)
    && (f.rated === 'all' || (f.rated === 'rated') === g.rated));
}

export const FILTER_LABELS = {
  period: { all: 'Toute la période', '30d': '30 derniers jours', '90d': '3 derniers mois', '365d': '12 derniers mois' },
  timeClass: { all: 'Toutes cadences', bullet: 'Bullet', blitz: 'Blitz', rapid: 'Rapide', daily: 'Par correspondance' },
  color: { all: 'Les deux couleurs', w: 'Blancs', b: 'Noirs' },
  rated: { all: 'Classées ou non', rated: 'Classées', unrated: 'Non classées' },
} as const;

// Données du tableau de bord : toutes les parties du pseudo, et pour les parties analysées, les coups de la
// dernière analyse terminée (quels que soient ses réglages).
import { useMemo } from 'react';
import { db, latestAnalyses } from '../../../lib/db';
import type { Game } from '../../../lib/chesscom/parse';
import { applyFilters, type Filters } from '../../../lib/stats/filters';
import { gameStats, preGameGaps, type GameStats } from '../../../lib/stats/games';
import { analysedStats, type AnalysedGame, type AnalysedStats } from '../../../lib/stats/analysed';
import { analysedInsights, gameInsights, type Insight } from '../../../lib/stats/insights';
import { cadenceCards, type CadenceCard } from '../../../lib/stats/highlights';
import { useLive } from '../../hooks';
import { fmtSan } from '../../../lib/notation';
import type { Settings } from '../../store';

type Raw = { games: Game[]; analysed: AnalysedGame[] } | null;

async function load(username: string): Promise<NonNullable<Raw>> {
  const games = await db.games.where('username').equals(username).toArray();
  const analyses = await latestAnalyses(db);
  const analysed = await Promise.all(games.filter((g) => analyses.has(g.uuid)).map(async (game) => {
    const a = analyses.get(game.uuid)!;
    const moves = await db.moves.where('[gameUuid+settingsHash]').equals([game.uuid, a.settingsHash]).sortBy('ply');
    return { game, accuracy: a.accuracy?.[game.myColor] ?? null, moves };
  }));
  return { games, analysed };
}

export type StatsData = {
  games: Game[]; // filtrées
  byUuid: Map<string, Game>;
  g: GameStats;
  a: AnalysedStats;
  analysed: AnalysedGame[]; // filtrées
  insights: Insight[];
  cards: CadenceCard[]; // une par cadence, à la manière du panneau des cadences de Chess.com
};

export function useStatsData(settings: Settings, filters: Filters): StatsData | null {
  const u = settings.username;
  const raw = useLive<Raw>(() => (u ? load(u) : Promise.resolve({ games: [], analysed: [] })), [u], null);
  return useMemo(() => {
    if (!raw) return null;
    const games = applyFilters(raw.games, filters);
    const keep = new Set(games.map((g) => g.uuid));
    const analysed = raw.analysed.filter((x) => keep.has(x.game.uuid));
    const a = analysedStats(analysed, settings);
    const p = { minN: settings.insightMinN, minGap: settings.insightMinGap, san: (x: string) => fmtSan(x, settings.notation) };
    const gaps = preGameGaps(raw.games); // sur toutes les parties : la partie précédente peut être hors filtre
    return {
      games, byUuid: new Map(raw.games.map((g) => [g.uuid, g])),
      g: gameStats(games, gaps), a, analysed,
      insights: [...gameInsights(games, p, gaps), ...analysedInsights(a, p)],
      // Le classement est commun aux deux couleurs : il ne suit que le filtre de période.
      cards: cadenceCards(games, applyFilters(raw.games, { ...filters, timeClass: 'all', color: 'all', rated: 'all' }), raw.games),
    };
  }, [raw, filters, settings]);
}

// Cartes par cadence et faits marquants, sur le modèle de la page Stats de Chess.com (classement actuel, variation
// sur la période, meilleur classement, meilleure victoire, plus longue série, classement moyen des adversaires),
// calculés à partir des seules données de l'API publique.
import { inStats, type Game } from '../chesscom/parse';
import { myRating, oppRating, wdl, type Wdl } from './games';
import { TIME_CLASSES } from './openings';

const chrono = (gs: Game[]) => [...gs].sort((a, b) => a.endTime - b.endTime);
const rated = (gs: Game[], tc: string) => chrono(gs.filter((g) => inStats(g) && g.rated && g.timeClass === tc));

export type CadenceCard = {
  timeClass: string;
  record: Wdl & { uuids: string[] };
  /** Classement après la dernière partie classée de la période ; null sans partie classée. */
  current: number | null;
  /** Variation sur la période : actuel − classement avant la première partie classée de la période. */
  delta: number | null;
  best: number | null;
};

/**
 * Une carte par cadence présente dans `filtered`. Le bilan suit tous les filtres ; le classement ne suit que la
 * période (`period` : toutes les parties de la période, toutes couleurs, classées ou non), car il est commun aux deux
 * couleurs. Le classement d'avant la période est celui de la dernière partie classée antérieure (`all`) ; à défaut,
 * celui de la première partie de la période (sa propre variation n'est alors pas comptée).
 */
export function cadenceCards(filtered: Game[], period: Game[], all: Game[]): CadenceCard[] {
  const kept = filtered.filter(inStats);
  return TIME_CLASSES.flatMap((tc) => {
    const these = kept.filter((g) => g.timeClass === tc);
    if (!these.length) return [];
    const pts = rated(period, tc);
    const last = pts.at(-1);
    let delta: number | null = null;
    if (last) {
      const first = pts[0]!;
      const before = rated(all, tc).filter((g) => g.endTime < first.endTime).at(-1);
      delta = myRating(last) - myRating(before ?? first);
    }
    return [{
      timeClass: tc,
      record: { ...wdl(these), uuids: these.map((g) => g.uuid) },
      current: last ? myRating(last) : null,
      delta,
      best: pts.length ? Math.max(...pts.map(myRating)) : null,
    }];
  });
}

export type Mean = { mean: number | null; n: number };
export type Highlights = {
  bestRating: { rating: number; t: number; uuid: string } | null;
  bestWin: { game: Game; opp: number } | null;
  streak: { n: number; uuids: string[] };
  avgOpp: { all: Mean; win: Mean; draw: Mean; loss: Mean };
};

const mean = (xs: number[]): Mean => ({ mean: xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : null, n: xs.length });

/** Faits marquants d'une cadence, sur les parties données (déjà filtrées). Classements : valeurs de fin de partie de l'API. */
export function highlights(games: Game[], tc: string): Highlights {
  const these = chrono(games.filter((g) => inStats(g) && g.timeClass === tc));
  let bestRating: Highlights['bestRating'] = null;
  for (const g of these) if (g.rated && (!bestRating || myRating(g) > bestRating.rating)) bestRating = { rating: myRating(g), t: g.endTime, uuid: g.uuid };
  let bestWin: Highlights['bestWin'] = null;
  for (const g of these) if (g.outcome === 'win' && (!bestWin || oppRating(g) > bestWin.opp)) bestWin = { game: g, opp: oppRating(g) };
  let streak: string[] = [], run: string[] = [];
  for (const g of these) {
    run = g.outcome === 'win' ? [...run, g.uuid] : [];
    if (run.length > streak.length) streak = run;
  }
  const opp = (o?: Game['outcome']) => mean(these.filter((g) => !o || g.outcome === o).map(oppRating));
  return { bestRating, bestWin, streak: { n: streak.length, uuids: streak }, avgOpp: { all: opp(), win: opp('win'), draw: opp('draw'), loss: opp('loss') } };
}

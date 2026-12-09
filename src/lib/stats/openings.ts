// Onglet « Ouvertures » : arbre des coups de mes parties (explorateur), points faibles par ouverture, et erreurs
// commises dans la phase d'ouverture des parties analysées.
import { inStats, type Game } from '../chesscom/parse';
import type { Color } from '../types';
import { groupBy, openingFamily, wdl, type Group, type Wdl } from './games';
import { isError, type AnalysedGame, type MoveRef } from './analysed';

export type TreeNode = { node: Wdl & { uuids: string[] }; next: Group[] };

/** Parties partant de la position initiale, jouées avec `color`, dont les premiers demi-coups valent `path`. */
export function treeGames(games: Game[], color: Color, path: string[]): Game[] {
  return games.filter((g) => inStats(g) && !g.initialFen && g.myColor === color
    && g.sanMoves.length >= path.length && path.every((m, i) => g.sanMoves[i] === m));
}

/** Nœud de l'explorateur : bilan des parties passées par `path`, puis coups suivants (effectif décroissant). */
export function openingTree(games: Game[], color: Color, path: string[]): TreeNode {
  const here = treeGames(games, color, path);
  return {
    node: { ...wdl(here), uuids: here.map((g) => g.uuid) },
    next: groupBy(here, (g) => g.sanMoves[path.length] ?? null),
  };
}

/**
 * Ouvertures à travailler : familles jouées au moins `minN` fois dont le score est inférieur d'au moins `minGap`
 * points de pourcentage au score de la même couleur, de la plus faible à la moins faible.
 */
export function weakOpenings(games: Game[], color: Color, minN: number, minGap: number): (Group & { baseline: number })[] {
  const mine = games.filter((g) => inStats(g) && g.myColor === color);
  const base = wdl(mine).score;
  if (base === null) return [];
  return groupBy(mine, openingFamily)
    .filter((g) => g.n >= minN && g.score !== null && (base - g.score) * 100 >= minGap)
    .sort((a, b) => a.score! - b.score! || b.n - a.n)
    .map((g) => ({ ...g, baseline: base }));
}

export type OpeningErrorRow = {
  family: string; games: number; moves: number; errors: number; inaccuracies: number;
  accuracy: number | null; refs: MoveRef[];
};

/** Parties analysées : mes coups de la phase d'ouverture, regroupés par famille d'ouverture. */
export function openingErrors(list: AnalysedGame[]): OpeningErrorRow[] {
  const rows = new Map<string, OpeningErrorRow & { accSum: number; accN: number }>();
  for (const a of list) {
    const g = a.game;
    const fam = inStats(g) ? openingFamily(g) : null;
    if (!fam || !a.moves.length) continue;
    const r = rows.get(fam) ?? { family: fam, games: 0, moves: 0, errors: 0, inaccuracies: 0, accuracy: null, refs: [], accSum: 0, accN: 0 };
    r.games++;
    if (a.accuracy !== null) { r.accSum += a.accuracy; r.accN++; }
    for (const m of a.moves) {
      if (m.color !== g.myColor || m.phase !== 'opening') continue;
      r.moves++;
      if (m.category === 'inaccuracy') r.inaccuracies++;
      if (isError(m)) { r.errors++; r.refs.push({ uuid: g.uuid, ply: m.ply, san: m.san, category: m.category, endTime: g.endTime }); }
    }
    rows.set(fam, r);
  }
  return [...rows.values()]
    .map(({ accSum, accN, ...r }) => ({ ...r, accuracy: accN ? accSum / accN : null }))
    .sort((a, b) => b.games - a.games || a.family.localeCompare(b.family, 'fr'));
}

export const TIME_CLASSES = ['bullet', 'blitz', 'rapid', 'daily'] as const;
export type ColorByTimeClass = { timeClass: string; all: Group; w: Group | null; b: Group | null };

/** Résultats croisés cadence × couleur (cadences sans partie omises). */
export function byTimeClassAndColor(games: Game[]): ColorByTimeClass[] {
  const kept = games.filter(inStats);
  return groupBy(kept, (g) => g.timeClass, undefined, [...TIME_CLASSES]).map((all) => {
    const these = kept.filter((g) => g.timeClass === all.key);
    const by = groupBy(these, (g) => g.myColor);
    return { timeClass: all.key, all, w: by.find((x) => x.key === 'w') ?? null, b: by.find((x) => x.key === 'b') ?? null };
  });
}

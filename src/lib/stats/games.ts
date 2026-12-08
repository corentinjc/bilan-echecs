// Niveau « toutes les parties téléchargées » : aucune analyse moteur nécessaire.
import { inStats, type Game } from '../chesscom/parse';

export type Wdl = { n: number; w: number; d: number; l: number; score: number | null };
export type Group = Wdl & { key: string; label: string; uuids: string[] };

export function wdl(games: Pick<Game, 'outcome'>[]): Wdl {
  let w = 0, d = 0, l = 0;
  for (const g of games) { if (g.outcome === 'win') w++; else if (g.outcome === 'draw') d++; else if (g.outcome === 'loss') l++; }
  const n = w + d + l;
  return { n, w, d, l, score: n ? (w + d / 2) / n : null };
}

/** Regroupe les parties ; l'ordre des groupes suit `order` s'il est donné, sinon l'effectif décroissant. */
export function groupBy(games: Game[], keyOf: (g: Game) => string | null, labelOf: (k: string) => string = (k) => k, order?: string[]): Group[] {
  const m = new Map<string, Game[]>();
  for (const g of games) { const k = keyOf(g); if (k === null) continue; const a = m.get(k); if (a) a.push(g); else m.set(k, [g]); }
  const out = [...m].map(([key, gs]) => ({ key, label: labelOf(key), ...wdl(gs), uuids: gs.map((g) => g.uuid) }));
  if (order) return out.sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key));
  return out.sort((a, b) => b.n - a.n || a.label.localeCompare(b.label, 'fr'));
}

export const startDate = (g: Pick<Game, 'utcStart' | 'endTime'>) => {
  const t = g.utcStart ? Date.parse(g.utcStart) : NaN;
  return new Date(Number.isFinite(t) ? t : g.endTime * 1000);
};

export const myRating = (g: Game) => (g.myColor === 'w' ? g.white : g.black).rating;
export const oppRating = (g: Game) => (g.myColor === 'w' ? g.black : g.white).rating;

/** Famille d'ouverture : la partie du nom avant « : » (noms lichess-org/chess-openings). */
export const openingFamily = (g: Pick<Game, 'openingName'>) => (g.openingName ? g.openingName.split(':')[0]!.trim() : null);

/** Premier coup qui caractérise la partie de mon point de vue : mon premier coup avec les Blancs, celui de l'adversaire avec les Noirs. */
export function firstMoveKey(g: Pick<Game, 'myColor' | 'sanMoves' | 'initialFen'>): string | null {
  if (g.initialFen || !g.sanMoves[0]) return null;
  return g.myColor === 'w' ? `1.${g.sanMoves[0]}` : `contre 1.${g.sanMoves[0]}`;
}

/** Libellé d'une clé de premier coup dans la notation choisie (« contre 1.Nf3 » → « contre 1.Cf3 »). */
export const firstMoveLabel = (k: string, san: (s: string) => string) => k.replace(/1\.(\S+)$/, (_, m: string) => `1.${san(m)}`);

export const RATING_GAP_BUCKETS = ['≤ −200', '−199 à −100', '−99 à −1', '0 à 99', '100 à 199', '≥ 200'];
/** Écart = classement de l'adversaire − le mien (positif : adversaire plus fort). */
export function ratingGapBucket(gap: number): string {
  if (gap <= -200) return RATING_GAP_BUCKETS[0]!;
  if (gap < -99) return RATING_GAP_BUCKETS[1]!;
  if (gap < 0) return RATING_GAP_BUCKETS[2]!;
  if (gap < 100) return RATING_GAP_BUCKETS[3]!;
  if (gap < 200) return RATING_GAP_BUCKETS[4]!;
  return RATING_GAP_BUCKETS[5]!;
}

export const LENGTH_BUCKETS = ['1 à 20 coups', '21 à 30 coups', '31 à 40 coups', '41 à 60 coups', 'plus de 60 coups'];
export function lengthBucket(plies: number): string {
  const moves = Math.ceil(plies / 2);
  if (moves <= 20) return LENGTH_BUCKETS[0]!;
  if (moves <= 30) return LENGTH_BUCKETS[1]!;
  if (moves <= 40) return LENGTH_BUCKETS[2]!;
  if (moves <= 60) return LENGTH_BUCKETS[3]!;
  return LENGTH_BUCKETS[4]!;
}

export const WEEKDAYS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];
export const HOUR_BUCKETS = ['0 h – 6 h', '6 h – 12 h', '12 h – 18 h', '18 h – 24 h'];
export const weekday = (g: Game) => WEEKDAYS[(startDate(g).getDay() + 6) % 7]!;
export const hourBucket = (g: Game) => HOUR_BUCKETS[Math.floor(startDate(g).getHours() / 6)]!;

export type RatingPoint = { t: number; rating: number; uuid: string };

export type GameStats = {
  total: Wdl;
  byColor: Group[];
  byTimeClass: Group[];
  byFamily: Group[];
  byEco: Group[];
  byFirstMove: Group[];
  byRatingGap: Group[];
  byWeekday: Group[];
  byHour: Group[];
  byLength: Group[];
  winReasons: Group[];
  lossReasons: Group[];
  drawReasons: Group[];
  rating: Record<string, RatingPoint[]>; // par cadence, parties classées uniquement, ordre chronologique
};

/**
 * Écart de classement avant la partie (adversaire − moi). L'API publique renvoie le classement de chaque joueur
 * après la partie : utilisé tel quel, l'écart dépendrait du résultat (520 cas sur 520 vérifiés en blitz).
 * Mon classement d'avant est celui de ma partie classée précédente dans la même cadence et la même variante ;
 * celui de l'adversaire est estimé en lui appliquant la variation inverse de la mienne (Glicko n'est pas
 * exactement symétrique : estimation à quelques points près). Première partie d'une cadence : pas d'écart.
 * Parties non classées : classements inchangés par la partie, écart direct.
 */
export function preGameGaps(all: Game[]): Map<string, number> {
  const out = new Map<string, number>();
  const last = new Map<string, number>();
  for (const g of [...all].sort((a, b) => a.endTime - b.endTime)) {
    if (!g.rated) { out.set(g.uuid, oppRating(g) - myRating(g)); continue; }
    const k = `${g.rules}:${g.timeClass}`;
    const before = last.get(k);
    last.set(k, myRating(g));
    if (before === undefined) continue;
    const delta = myRating(g) - before;
    out.set(g.uuid, oppRating(g) + delta - before);
  }
  return out;
}

export function gameStats(all: Game[], gaps: Map<string, number> = preGameGaps(all)): GameStats {
  const games = all.filter(inStats);
  const rating: Record<string, RatingPoint[]> = {};
  for (const g of [...games].sort((a, b) => a.endTime - b.endTime)) {
    if (!g.rated) continue;
    (rating[g.timeClass] ??= []).push({ t: g.endTime, rating: myRating(g), uuid: g.uuid });
  }
  const reasons = (o: Game['outcome']) => groupBy(games.filter((g) => g.outcome === o), (g) => g.endReason);
  return {
    total: wdl(games),
    byColor: groupBy(games, (g) => g.myColor, (k) => (k === 'w' ? 'Blancs' : 'Noirs'), ['w', 'b']),
    byTimeClass: groupBy(games, (g) => g.timeClass, undefined, ['bullet', 'blitz', 'rapid', 'daily']),
    byFamily: groupBy(games, openingFamily),
    byEco: groupBy(games, (g) => g.eco),
    byFirstMove: groupBy(games, firstMoveKey),
    byRatingGap: groupBy(games, (g) => { const x = gaps.get(g.uuid); return x === undefined ? null : ratingGapBucket(x); }, undefined, RATING_GAP_BUCKETS),
    byWeekday: groupBy(games, weekday, undefined, WEEKDAYS),
    byHour: groupBy(games, hourBucket, undefined, HOUR_BUCKETS),
    byLength: groupBy(games, (g) => lengthBucket(g.plies), undefined, LENGTH_BUCKETS),
    winReasons: reasons('win'),
    lossReasons: reasons('loss'),
    drawReasons: reasons('draw'),
    rating,
  };
}

// Niveau « sous-ensemble analysé » : précision, catégories, erreurs, pendule, conversion. Seuls mes coups comptent.
import { inStats, type Game } from '../chesscom/parse';
import { CATEGORIES, type Category, type MoveReview, type Phase } from '../types';

export type AnalysedGame = { game: Game; accuracy: number | null; moves: MoveReview[] };
export type StatParams = { pressureRatio: number; winningThreshold: number };

export const ERROR_CATEGORIES: readonly Category[] = ['mistake', 'blunder', 'miss'];
export const isError = (m: Pick<MoveReview, 'category'>) => ERROR_CATEGORIES.includes(m.category);

export type MoveRef = { uuid: string; ply: number; san: string; category: Category; endTime: number };
const ref = (a: AnalysedGame, m: MoveReview): MoveRef => ({ uuid: a.game.uuid, ply: m.ply, san: m.san, category: m.category, endTime: a.game.endTime });

export type MotifKey =
  | 'hanging' | 'forkSuffered' | 'pinSuffered' | 'discoveredSuffered' | 'backRank'
  | 'mateAllowed' | 'mateMissed' | 'threatIgnored' | 'missedCapture' | 'tacticMissed';

export const MOTIF_LABELS: Record<MotifKey, string> = {
  hanging: 'Pièce laissée en prise',
  forkSuffered: 'Fourchette subie',
  pinSuffered: 'Clouage ou enfilade subis',
  discoveredSuffered: 'Attaque à la découverte subie',
  backRank: 'Mat du couloir',
  mateAllowed: 'Mat permis',
  mateMissed: 'Mat manqué',
  threatIgnored: 'Menace adverse ignorée',
  missedCapture: 'Prise gagnante manquée',
  tacticMissed: 'Tactique manquée (fourchette, clouage… dans la meilleure ligne)',
};

/** Motifs d'une erreur, à partir des faits de la couche 1. Une erreur peut relever de plusieurs motifs. */
export function motifsOf(m: MoveReview): MotifKey[] {
  const f = m.facts, out: MotifKey[] = [];
  const refu = f.motifs.filter((x) => x.line === 'refutation');
  if (f.hanging.length) out.push('hanging');
  if (refu.some((x) => x.kind === 'fork')) out.push('forkSuffered');
  if (refu.some((x) => x.kind === 'pin' || x.kind === 'skewer')) out.push('pinSuffered');
  if (refu.some((x) => x.kind === 'discovered' || x.kind === 'discoveredCheck')) out.push('discoveredSuffered');
  if (f.motifs.some((x) => x.kind === 'backRank')) out.push('backRank');
  if (f.mate?.kind === 'allowed') out.push('mateAllowed');
  if (f.mate?.kind === 'missed') out.push('mateMissed');
  if (f.threatIgnored) out.push('threatIgnored');
  if (f.missedWinningCapture) out.push('missedCapture');
  if (f.motifs.some((x) => x.line === 'best' && x.kind !== 'backRank')) out.push('tacticMissed');
  return out;
}

/** Courbe de mon Win% après chaque demi-coup. */
export function myWinSeries(a: AnalysedGame): number[] {
  return a.moves.map((m) => (m.color === a.game.myColor ? m.winPlayed : 100 - m.winPlayed));
}

/** FEN normalisée : placement, trait, roques, prise en passant (sans les compteurs). */
export const normFen = (fen: string) => fen.split(' ').slice(0, 4).join(' ');

export type PhaseStat = { phase: Phase; moves: number; errors: number; inaccuracies: number; refs: MoveRef[] };
export type MotifStat = { key: MotifKey; label: string; count: number; refs: MoveRef[] };
export type ProblemPosition = { fen: string; games: number; refs: MoveRef[]; bestSan: string | null };
export type ConversionGame = { uuid: string; endTime: number; peak: number; trough: number; outcome: Game['outcome']; endReason: string };

export type AnalysedStats = {
  games: number; myMoves: number;
  accuracy: { uuid: string; t: number; accuracy: number; avg10: number }[];
  accuracyMean: number | null;
  /** Parties où Chess.com fournit aussi sa précision : moyennes des deux calculs, à ne jamais confondre. */
  chesscom: { n: number; ours: number; theirs: number } | null;
  categoriesPerGame: { category: Category; perGame: number; total: number }[];
  phases: PhaseStat[];
  errorsTotal: number;
  motifs: MotifStat[];
  time: {
    games: number; moves: number; pressureMoves: number; errors: number; pressureErrors: number;
    pressureRefs: MoveRef[];
    avgByCategory: { category: Category; n: number; meanMs: number }[];
    timeoutsWhenWinning: ConversionGame[];
  };
  conversion: { reachedWinning: number; notConverted: ConversionGame[]; comebacksSuffered: ConversionGame[]; comebacksAchieved: ConversionGame[] };
  problems: ProblemPosition[];
};

const underPressure = (g: Game, m: MoveReview, ratio: number) =>
  m.clockMs !== null && g.baseSec !== null && g.baseSec > 0 && m.clockMs < ratio * g.baseSec * 1000;

export function analysedStats(list: AnalysedGame[], p: StatParams): AnalysedStats {
  const items = list.filter((a) => inStats(a.game) && a.moves.length).sort((a, b) => a.game.endTime - b.game.endTime);
  const catTotals = Object.fromEntries(CATEGORIES.map((c) => [c, 0])) as Record<Category, number>;
  const phases = new Map<Phase, PhaseStat>((['opening', 'middlegame', 'endgame'] as Phase[]).map((ph) => [ph, { phase: ph, moves: 0, errors: 0, inaccuracies: 0, refs: [] }]));
  const motifs = new Map<MotifKey, MotifStat>();
  const timeByCat = new Map<Category, { n: number; sum: number }>();
  const problems = new Map<string, { refs: MoveRef[]; best: Map<string, number> }>();
  const time = { games: 0, moves: 0, pressureMoves: 0, errors: 0, pressureErrors: 0, pressureRefs: [] as MoveRef[] };
  const conv = { reachedWinning: 0, notConverted: [] as ConversionGame[], comebacksSuffered: [] as ConversionGame[], comebacksAchieved: [] as ConversionGame[] };
  const timeoutsWhenWinning: ConversionGame[] = [];
  const accuracy: AnalysedStats['accuracy'] = [];
  const both = { n: 0, ours: 0, theirs: 0 };
  let myMoves = 0, errorsTotal = 0;

  for (const a of items) {
    const g = a.game;
    const mine = a.moves.filter((m) => m.color === g.myColor);
    myMoves += mine.length;
    const cc = g.chesscomAccuracy ? (g.myColor === 'w' ? g.chesscomAccuracy.white : g.chesscomAccuracy.black) : null;
    if (a.accuracy !== null && typeof cc === 'number') { both.n++; both.ours += a.accuracy; both.theirs += cc; }
    if (a.accuracy !== null) {
      const last = accuracy.slice(-9).map((x) => x.accuracy).concat(a.accuracy);
      accuracy.push({ uuid: g.uuid, t: g.endTime, accuracy: a.accuracy, avg10: last.reduce((s, x) => s + x, 0) / last.length });
    }
    const timed = g.timeClass !== 'daily' && g.baseSec !== null && mine.some((m) => m.clockMs !== null);
    if (timed) time.games++;
    for (const m of mine) {
      catTotals[m.category]++;
      const ph = phases.get(m.phase)!;
      ph.moves++;
      if (m.category === 'inaccuracy') ph.inaccuracies++;
      if (m.timeSpentMs !== null && timed) {
        const t = timeByCat.get(m.category) ?? { n: 0, sum: 0 };
        t.n++; t.sum += m.timeSpentMs; timeByCat.set(m.category, t);
      }
      const pressured = timed && underPressure(g, m, p.pressureRatio);
      if (timed) { time.moves++; if (pressured) time.pressureMoves++; }
      if (!isError(m)) continue;
      errorsTotal++;
      const r = ref(a, m);
      ph.errors++; ph.refs.push(r);
      if (timed) { time.errors++; if (pressured) { time.pressureErrors++; time.pressureRefs.push(r); } }
      for (const k of motifsOf(m)) {
        const s = motifs.get(k) ?? { key: k, label: MOTIF_LABELS[k], count: 0, refs: [] };
        s.count++; s.refs.push(r); motifs.set(k, s);
      }
      const key = normFen(m.fenBefore);
      const pb = problems.get(key) ?? { refs: [] as MoveRef[], best: new Map<string, number>() };
      pb.refs.push(r);
      if (m.bestSan) pb.best.set(m.bestSan, (pb.best.get(m.bestSan) ?? 0) + 1);
      problems.set(key, pb);
    }

    const series = myWinSeries(a);
    const peak = Math.max(...series), trough = Math.min(...series);
    const cg: ConversionGame = { uuid: g.uuid, endTime: g.endTime, peak, trough, outcome: g.outcome, endReason: g.endReason };
    if (peak >= p.winningThreshold) {
      conv.reachedWinning++;
      if (g.outcome !== 'win') conv.notConverted.push(cg);
      if (g.outcome === 'loss') conv.comebacksSuffered.push(cg);
    }
    if (trough <= 100 - p.winningThreshold && g.outcome === 'win') conv.comebacksAchieved.push(cg);
    if (g.outcome === 'loss' && g.endReason === 'timeout' && series[series.length - 1]! >= p.winningThreshold) timeoutsWhenWinning.push(cg);
  }

  const n = items.length;
  const accVals = accuracy.map((x) => x.accuracy);
  return {
    games: n, myMoves,
    accuracy,
    accuracyMean: accVals.length ? accVals.reduce((s, x) => s + x, 0) / accVals.length : null,
    chesscom: both.n ? { n: both.n, ours: both.ours / both.n, theirs: both.theirs / both.n } : null,
    categoriesPerGame: CATEGORIES.map((c) => ({ category: c, total: catTotals[c], perGame: n ? catTotals[c] / n : 0 })),
    phases: [...phases.values()],
    errorsTotal,
    motifs: [...motifs.values()].sort((x, y) => y.count - x.count),
    time: {
      ...time,
      avgByCategory: CATEGORIES.flatMap((c) => { const t = timeByCat.get(c); return t?.n ? [{ category: c, n: t.n, meanMs: t.sum / t.n }] : []; }),
      timeoutsWhenWinning,
    },
    conversion: conv,
    problems: [...problems].flatMap(([fen, pb]) => {
      const games = new Set(pb.refs.map((r) => r.uuid)).size;
      if (games < 2) return [];
      const bestSan = [...pb.best].sort((x, y) => y[1] - x[1])[0]?.[0] ?? null;
      return [{ fen, games, refs: pb.refs, bestSan }];
    }).sort((x, y) => y.games - x.games || y.refs.length - x.refs.length),
  };
}

// Enseignements générés par règles, avec garde-fous : effectif minimal, écart minimal, intervalle de Wilson
// qui exclut la valeur de référence. Aucun enseignement n'est tiré d'un petit effectif.
import { inStats, type Game } from '../chesscom/parse';
import type { Color } from '../types';
import { wilson, type Interval } from './wilson';
import {
  firstMoveKey, firstMoveLabel, groupBy, hourBucket, lengthBucket, openingFamily, preGameGaps, ratingGapBucket, wdl, weekday, type Group,
} from './games';
import type { AnalysedStats } from './analysed';

export type InsightParams = { minN: number; minGap: number; san?: (s: string) => string }; // minGap en points de pourcentage
export type Insight = {
  id: string;
  level: 'games' | 'analysed';
  text: string;
  n: number;
  value: number; // proportion 0..1
  interval: Interval;
  baseline: number;
  baselineN: number;
  uuids: string[];
};

const pct = (x: number) => `${Math.round(x * 100)} %`;
const ci = (i: Interval) => `IC 95 % : ${Math.round(i.low * 100)}–${Math.round(i.high * 100)} %`;
const COLOR_LABEL: Record<Color, string> = { w: 'Avec les Blancs', b: 'Avec les Noirs' };
const COLOR_SHORT: Record<Color, string> = { w: 'avec les Blancs', b: 'avec les Noirs' };
const TC: Record<string, string> = { bullet: 'en bullet', blitz: 'en blitz', rapid: 'en rapide', daily: 'par correspondance' };

type Dim = { id: string; key: (g: Game) => string | null; phrase: (k: string) => string };
const dims = (gaps: Map<string, number>, san: (s: string) => string): Dim[] => [
  { id: 'first', key: firstMoveKey, phrase: (k) => { const f = firstMoveLabel(k, san); return k.startsWith('contre') ? f : `en jouant ${f}`; } },
  { id: 'family', key: openingFamily, phrase: (k) => `avec l'ouverture « ${k} »` },
  { id: 'tc', key: (g) => g.timeClass, phrase: (k) => TC[k] ?? k },
  { id: 'gap', key: (g) => { const x = gaps.get(g.uuid); return x === undefined ? null : ratingGapBucket(x); }, phrase: (k) => `quand l'adversaire a ${k} points d'écart avec vous avant la partie` },
  { id: 'day', key: weekday, phrase: (k) => `le ${k}` },
  { id: 'hour', key: hourBucket, phrase: (k) => `entre ${k.replace(' – ', ' et ')}` },
  { id: 'len', key: (g) => lengthBucket(g.plies), phrase: (k) => `dans les parties de ${k}` },
];

/** Le sous-groupe passe-t-il les trois garde-fous ? */
export function passes(k: number, n: number, baseline: number, p: InsightParams): Interval | null {
  if (n < p.minN) return null;
  const v = k / n;
  if (Math.abs(v - baseline) * 100 < p.minGap) return null;
  const i = wilson(k, n);
  return i.high < baseline || i.low > baseline ? i : null;
}

/** Score (V + N/2) par sous-groupe, comparé au score de toutes les parties de la même couleur. */
export function gameInsights(all: Game[], p: InsightParams, gaps: Map<string, number> = preGameGaps(all)): Insight[] {
  const out: Insight[] = [];
  const DIMS = dims(gaps, p.san ?? ((x) => x));
  const games = all.filter(inStats);
  for (const c of ['w', 'b'] as Color[]) {
    const mine = games.filter((g) => g.myColor === c);
    const base = wdl(mine);
    if (base.score === null || base.n < p.minN) continue;
    for (const dim of DIMS) {
      for (const gr of groupBy(mine, dim.key) as Group[]) {
        const k = gr.w + gr.d / 2;
        const i = passes(k, gr.n, base.score, p);
        if (!i) continue;
        out.push({
          id: `${c}:${dim.id}:${gr.key}`, level: 'games', n: gr.n, value: k / gr.n, interval: i, baseline: base.score, baselineN: base.n, uuids: gr.uuids,
          text: `${COLOR_LABEL[c]}, ${dim.phrase(gr.key)}, vous marquez ${pct(k / gr.n)} (n = ${gr.n}, ${ci(i)}) contre ${pct(base.score)} sur l'ensemble de vos parties ${COLOR_SHORT[c]} (n = ${base.n}).`,
        });
      }
    }
  }
  return out.sort((a, b) => Math.abs(b.value - b.baseline) - Math.abs(a.value - a.baseline));
}

const PHASE_LABEL = { opening: "l'ouverture", middlegame: 'le milieu de partie', endgame: 'la finale' } as const;

/** Taux d'erreurs (erreurs, gaffes, occasions manquées) par coup, comparé au taux sur tous mes coups analysés. */
export function analysedInsights(s: AnalysedStats, p: InsightParams): Insight[] {
  const out: Insight[] = [];
  const t = s.time;
  if (t.moves >= p.minN) {
    const base = t.errors / t.moves;
    const i = passes(t.pressureErrors, t.pressureMoves, base, p);
    if (i) out.push({
      id: 'pressure', level: 'analysed', n: t.pressureMoves, value: t.pressureErrors / t.pressureMoves, interval: i, baseline: base, baselineN: t.moves,
      uuids: [...new Set(t.pressureRefs.map((r) => r.uuid))],
      text: `Sous pression à la pendule, ${pct(t.pressureErrors / t.pressureMoves)} de vos coups sont des erreurs (n = ${t.pressureMoves} coups, ${ci(i)}) contre ${pct(base)} sur l'ensemble de vos coups chronométrés (n = ${t.moves}).`,
    });
  }
  if (s.myMoves >= p.minN) {
    const base = s.errorsTotal / s.myMoves;
    for (const ph of s.phases) {
      const i = passes(ph.errors, ph.moves, base, p);
      if (!i) continue;
      out.push({
        id: `phase:${ph.phase}`, level: 'analysed', n: ph.moves, value: ph.errors / ph.moves, interval: i, baseline: base, baselineN: s.myMoves,
        uuids: [...new Set(ph.refs.map((r) => r.uuid))],
        text: `Dans ${PHASE_LABEL[ph.phase]}, ${pct(ph.errors / ph.moves)} de vos coups sont des erreurs (n = ${ph.moves} coups, ${ci(i)}) contre ${pct(base)} sur l'ensemble de vos coups analysés (n = ${s.myMoves}).`,
      });
    }
  }
  return out;
}

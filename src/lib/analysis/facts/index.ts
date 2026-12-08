// Assemblage des faits déterministes d'un coup (seule matière donnée aux gabarits et au LLM).
import type { Move } from 'chess.js';
import type { EngineLine, MoveFacts } from '../../types';
import { bestCapture, hangingAfter, materialDelta, materialDeltaPv } from './material';
import { playLine } from './lines';
import { detectMotifs } from './motifs';
import { mateFact } from './mate';
import { pawnStructureChange } from './structure';

export type FactsInput = {
  move: Move;
  /** Lignes de la position avant le coup (point de vue du joueur). */
  before: EngineLine[];
  /** Lignes de la position après le coup (point de vue de l'adversaire) ; vide si partie finie. */
  after: EngineLine[];
  /** Menace (recherche coup nul) dans la position avant le coup, si calculée. */
  threat?: EngineLine | null;
  loss: number;
  opening?: MoveFacts['opening'];
};

export function buildFacts(i: FactsInput): MoveFacts {
  const { move } = i;
  const color = move.color, opp = color === 'w' ? 'b' : 'w';
  const L1 = i.before[0], R1 = i.after[0];
  const bestMoves = L1 ? playLine(move.before, L1.uci, 10) : [];
  const refMoves = R1 ? playLine(move.after, R1.uci, 10) : [];
  const bestLine = bestMoves.map((m) => m.san);
  const refutation = refMoves.map((m) => m.san);
  const isBest = L1?.uci[0] === move.lan;
  const { hanging, sacrifice } = hangingAfter(move.before, move);

  const facts: MoveFacts = {
    materialDelta: materialDelta(move.before, move.after, color),
    materialDeltaPv: materialDeltaPv(move.before, move.after, R1?.uci ?? [], color),
    hanging,
    motifs: [
      ...(isBest ? [] : detectMotifs(bestMoves, color, 'best')),
      ...detectMotifs(refMoves, opp, 'refutation'),
    ],
    bestLine,
    refutation,
  };
  if (sacrifice >= 2) facts.sacrifice = sacrifice;

  const cap = bestCapture(move.before);
  if (cap && cap.gain >= 2 && L1?.uci[0] === cap.lan && move.lan !== cap.lan)
    facts.missedWinningCapture = { san: cap.san, gain: cap.gain };

  const mate = mateFact({
    delivered: move.san.endsWith('#'), before: L1, after: R1, bestSan: bestLine, refutationSan: refutation,
  });
  if (mate) facts.mate = mate;

  const t = i.threat;
  if (t?.uci[0] && R1?.uci[0] === t.uci[0] && i.loss >= 0.05 && refutation[0])
    facts.threatIgnored = { san: refutation[0], winSwing: Math.round(i.loss * 100) };

  if (i.opening) facts.opening = i.opening;
  const ps = pawnStructureChange(move.before, move.after, color);
  if (ps) facts.pawnStructure = ps;
  return facts;
}

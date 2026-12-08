// Calcul de la revue (classification, faits, précision) hors du fil principal : environ 4 ms par coup.
import { reviewGame, type ReviewInput } from './review';
import { loadOpenings } from './openings';
import type { PositionEval } from '../types';

type Request = { id: number; input: ReviewInput; positions: PositionEval[] };

self.onmessage = async (e: MessageEvent<Request>) => {
  const { id, input, positions } = e.data;
  try {
    self.postMessage({ id, review: reviewGame(input, positions, await loadOpenings()) });
  } catch (err) {
    self.postMessage({ id, error: String(err) });
  }
};

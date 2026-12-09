// Fin de partie lisible sur l'échiquier : mat ou pat dans la position affichée, et case de chaque roi.
import { Chess } from 'chess.js';
import type { Color } from '../types';

export type Ending =
  | { kind: 'checkmate'; winner: Color; kings: Record<Color, string> }
  | { kind: 'stalemate'; kings: Record<Color, string> };

export function boardEnding(fen: string): Ending | null {
  let c: Chess;
  try { c = new Chess(fen); } catch { return null; }
  const mate = c.isCheckmate();
  if (!mate && !c.isStalemate()) return null;
  const kings = { w: '', b: '' } as Record<Color, string>;
  for (const row of c.board()) for (const s of row) if (s?.type === 'k') kings[s.color] = s.square;
  if (!kings.w || !kings.b) return null;
  return mate ? { kind: 'checkmate', winner: c.turn() === 'w' ? 'b' : 'w', kings } : { kind: 'stalemate', kings };
}

export function endingLabel(e: Ending): string {
  return e.kind === 'checkmate' ? `Échec et mat, ${e.winner === 'w' ? 'les Blancs' : 'les Noirs'} gagnent` : 'Pat, partie nulle';
}

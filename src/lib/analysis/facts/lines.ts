import { Chess, type Move } from 'chess.js';

export function uciToMove(uci: string): { from: string; to: string; promotion?: string } {
  return { from: uci.slice(0, 2), to: uci.slice(2, 4), ...(uci.length > 4 ? { promotion: uci[4] } : {}) };
}

/** Joue une ligne UCI depuis `fen` ; s'arrête au premier coup illégal. */
export function playLine(fen: string, uci: string[], max = 99): Move[] {
  const c = new Chess(fen);
  const out: Move[] = [];
  for (const u of uci.slice(0, max)) {
    try { out.push(c.move(uciToMove(u))); } catch { break; }
  }
  return out;
}

export const sanLine = (fen: string, uci: string[], max = 99) => playLine(fen, uci, max).map((m) => m.san);

/** FEN « coup nul » : on donne le trait à l'autre camp. null si le camp au trait est en échec. */
export function nullMoveFen(fen: string): string | null {
  const c = new Chess(fen);
  if (c.inCheck()) return null;
  const parts = fen.split(' ');
  parts[1] = parts[1] === 'w' ? 'b' : 'w';
  parts[3] = '-';
  const nf = parts.join(' ');
  try { new Chess(nf); return nf; } catch { return null; }
}

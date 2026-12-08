// Notation algébrique : SAN anglaise (moteur, chess.js) → française (R D T F C).
export type Notation = 'fr' | 'en';

const FR: Record<string, string> = { K: 'R', Q: 'D', R: 'T', B: 'F', N: 'C' };

export function toFr(san: string): string {
  // Lettre de pièce en tête, et pièce de promotion après « = ».
  return san.replace(/^[KQRBN]/, (p) => FR[p]!).replace(/=([QRBN])/, (_, p: string) => '=' + FR[p]!);
}

export const fmtSan = (san: string, n: Notation) => (n === 'fr' ? toFr(san) : san);

/** Ligne numérotée : « 12. Cf3 Cc6 13. … ». `ply` = demi-coup (1-indexé) du premier coup de la ligne. */
export function fmtLine(sans: string[], ply: number, n: Notation, max = 8): string {
  const parts: string[] = [];
  sans.slice(0, max).forEach((s, k) => {
    const p = ply + k, num = Math.ceil(p / 2), white = p % 2 === 1;
    if (white) parts.push(`${num}.`);
    else if (k === 0) parts.push(`${num}…`);
    parts.push(fmtSan(s, n));
  });
  return parts.join(' ');
}

export const PIECE_FR: Record<string, string> = { p: 'pion', n: 'cavalier', b: 'fou', r: 'tour', q: 'dame', k: 'roi' };
export const PIECE_EN: Record<string, string> = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };

// Explications déterministes : chaque phrase vient d'un fait calculé (aucune invention).
import type { MoveReview } from '../types';
import { fmtLine, fmtSan, PIECE_FR, type Notation } from '../notation';
import { CATEGORY_LABEL, CATEGORY_NAG, MOTIF_LABEL } from './labels';

export type Explanation = {
  title: string; // « 14. Cxe5?? — Gaffe »
  head: string; // « 14. Cxe5?? » (le nom de la catégorie s'affiche à part)
  short: string; // une phrase
  why: string[]; // phrases de « Pourquoi ? »
  bestMove: string | null; // le meilleur coup seul (« Cf3 »), comme le montre le bouton « Meilleur coup »
  best: string | null; // suite du meilleur coup (ligne du moteur), dans « Plus de détails »
  refutation: string | null; // ligne de réfutation
  source: 'template' | 'claude';
};

const pts = (n: number) => `${n} point${Math.abs(n) > 1 ? 's' : ''}`;
const pct = (x: number) => `${Math.round(x)} %`;

export function moveNumber(ply: number): string {
  return `${Math.ceil(ply / 2)}.${ply % 2 === 0 ? '..' : ''}`;
}

export function shortText(m: MoveReview, n: Notation): string {
  const f = m.facts, best = m.bestSan ? fmtSan(m.bestSan, n) : null;
  const pieceLost = f.hanging[0];
  switch (m.category) {
    case 'forced': return 'Seul coup légal.';
    case 'book': return m.opening ? `Coup de théorie (${m.opening.eco} ${m.opening.name}).` : 'Coup de théorie.';
    case 'brilliant': return `Sacrifice correct : le ${PIECE_FR[sacPiece(m)] ?? 'matériel'} offert ne peut pas être pris sans dommage.`;
    case 'great': return 'Seul bon coup : les autres options perdaient l\'avantage.';
    case 'best': return f.mate?.kind === 'delivered' ? 'Échec et mat.' : 'Meilleur coup selon le moteur.';
    case 'excellent': return 'Presque aussi fort que le meilleur coup.';
    case 'good': return best ? `Correct, mais ${best} était un peu plus précis.` : 'Correct.';
    case 'miss':
      if (f.missedWinningCapture) return `L'adversaire venait de faire une erreur : ${fmtSan(f.missedWinningCapture.san, n)} gagnait du matériel.`;
      if (f.mate?.kind === 'missed') return `L'adversaire venait de faire une erreur : il y avait un mat en ${f.mate.inMoves}.`;
      return `L'adversaire venait de faire une erreur, mais ce coup n'en profite pas${best ? ` (${best} gardait l'avantage)` : ''}.`;
    default: break;
  }
  // Imprécision, erreur, gaffe : le fait le plus parlant d'abord.
  if (f.mate?.kind === 'allowed') return `Permet un mat en ${f.mate.inMoves}.`;
  if (f.mate?.kind === 'missed') return `Laisse passer un mat en ${f.mate.inMoves}.`;
  if (f.threatIgnored) return `Ignore la menace ${fmtSan(f.threatIgnored.san, n)}.`;
  if (pieceLost && pieceLost.piece !== 'p') return `Laisse ${article(pieceLost.piece)} en prise en ${pieceLost.square}.`;
  if (f.missedWinningCapture) return `Manque ${fmtSan(f.missedWinningCapture.san, n)}, qui gagnait du matériel.`;
  const motif = f.motifs.find((x) => x.line === 'refutation');
  if (motif) return `Permet une ${MOTIF_LABEL[motif.kind]} (${fmtSan(motif.san, n)}).`;
  if (f.materialDeltaPv <= -2) return `Perd ${pts(-f.materialDeltaPv)} de matériel après la meilleure réponse.`;
  return `Fait baisser les chances de gain de ${pct(m.loss * 100)}.`;
}

function sacPiece(m: MoveReview): string {
  const h = m.facts.hanging.slice().sort((a, b) => a.see - b.see)[0];
  return h?.piece ?? '';
}

function article(p: string): string {
  const name = PIECE_FR[p] ?? 'pièce';
  return p === 'q' || p === 'r' ? `la ${name}` : `le ${name}`;
}

export function whyText(m: MoveReview, n: Notation): string[] {
  const f = m.facts, out: string[] = [];
  out.push(`Chances de gain : ${pct(m.winBefore)} avant, ${pct(m.winPlayed)} après (${pts(Math.round(m.loss * 100))} de moins).`);
  if (f.materialDelta !== 0) out.push(`Matériel immédiat pour ${m.color === 'w' ? 'les Blancs' : 'les Noirs'} : ${f.materialDelta > 0 ? '+' : ''}${f.materialDelta}.`);
  if (f.materialDeltaPv !== f.materialDelta && m.loss >= 0.05)
    out.push(`Au bout de la suite du moteur, bilan matériel pour ${m.color === 'w' ? 'les Blancs' : 'les Noirs'} : ${f.materialDeltaPv > 0 ? '+' : ''}${f.materialDeltaPv}.`);
  for (const h of f.hanging) if (h.piece !== 'p' || m.loss >= 0.1)
    out.push(`${cap(article(h.piece))} en ${h.square} peut être gagné${h.piece === 'q' || h.piece === 'r' ? 'e' : ''} (bilan d'échange ${h.see}).`);
  if (f.sacrifice && m.category === 'brilliant') out.push(`Matériel offert : ${pts(f.sacrifice)}, mais la position reste ${m.winPlayed >= 70 ? 'gagnante' : 'saine'}.`);
  if (f.mate) {
    const line = f.mate.line.length ? ` : ${fmtLine(f.mate.line, f.mate.kind === 'allowed' ? m.ply + 1 : m.ply, n)}` : '';
    if (f.mate.kind === 'missed') out.push(`Mat en ${f.mate.inMoves} disponible${line}.`);
    if (f.mate.kind === 'allowed') out.push(`L'adversaire a un mat en ${f.mate.inMoves}${line}.`);
  }
  if (f.threatIgnored) out.push(`La menace adverse ${fmtSan(f.threatIgnored.san, n)} existait déjà avant ce coup et n'a pas été parée.`);
  if (f.missedWinningCapture) out.push(`${fmtSan(f.missedWinningCapture.san, n)} gagnait ${pts(f.missedWinningCapture.gain)} par échange.`);
  for (const mo of f.motifs) {
    const who = mo.line === 'best' ? 'Dans la meilleure ligne' : 'Dans la réfutation';
    out.push(`${who}, ${fmtSan(mo.san, n)} réalise une ${MOTIF_LABEL[mo.kind]} (${mo.squares.join(', ')}).`);
  }
  const o = f.opening;
  if (o) {
    if (o.earlyQueen) out.push('Sortie précoce de la dame alors que les pièces mineures ne sont pas développées.');
    if (o.samePieceTwice) out.push(`Même pièce jouée deux fois en ouverture (${fmtSan(o.samePieceTwice, n)}) ; ${o.development}/4 pièces mineures développées.`);
  }
  const ps = f.pawnStructure;
  if (ps) {
    if (ps.isolated.length) out.push(`Crée un pion isolé (${ps.isolated.join(', ')}).`);
    if (ps.doubled.length) out.push(`Crée des pions doublés (${ps.doubled.join(', ')}).`);
    if (ps.passedCreated.length) out.push(`Crée un pion passé (${ps.passedCreated.join(', ')}).`);
    if (ps.passedLost.length) out.push(`Perd un pion passé (${ps.passedLost.join(', ')}).`);
  }
  if (m.timeSpentMs !== null && m.timeSpentMs < 2000 && m.loss >= 0.1) out.push(`Joué en ${(m.timeSpentMs / 1000).toFixed(1)} s.`);
  return out;
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function explainMove(m: MoveReview, n: Notation = 'fr'): Explanation {
  const showBest = m.bestSan && m.uci !== m.bestUci && m.category !== 'book' && m.category !== 'forced';
  const head = `${moveNumber(m.ply)} ${fmtSan(m.san, n)}${CATEGORY_NAG[m.category] ?? ''}`;
  return {
    title: `${head} — ${CATEGORY_LABEL[m.category]}`,
    head,
    short: shortText(m, n),
    why: whyText(m, n),
    bestMove: showBest ? fmtSan(m.bestSan!, n) : null,
    best: showBest ? fmtLine(m.facts.bestLine.length ? m.facts.bestLine : [m.bestSan!], m.ply, n, 6) : null,
    refutation: m.facts.refutation.length && m.loss >= 0.05 ? fmtLine(m.facts.refutation, m.ply + 1, n, 6) : null,
    source: 'template',
  };
}

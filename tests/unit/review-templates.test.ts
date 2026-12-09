import { describe, expect, it } from 'vitest';
import { reviewGame } from '../../src/lib/analysis/review';
import { explainMove } from '../../src/lib/explain/templates';
import type { EngineLine, PositionEval } from '../../src/lib/types';

const L = (uci: string[], cp: number | null, mate: number | null = null): EngineLine => ({ uci, cp, mate, depth: 14 });

describe('revue de partie (lignes synthétiques)', () => {
  // 1.d4 e5 2.dxe5 Dg5 3.a3 (T2 puis T3)
  const san = ['d4', 'e5', 'dxe5', 'Qg5', 'a3'];
  const pos: PositionEval[] = [
    { ply: 0, fen: '', lines: [L(['d2d4'], 20), L(['e2e4'], 20)] },
    { ply: 1, fen: '', lines: [L(['d7d5'], -20), L(['g8f6'], -25)] },
    { ply: 2, fen: '', lines: [L(['d4e5'], 150), L(['g1f3'], 30)] },
    { ply: 3, fen: '', lines: [L(['b8c6'], -150), L(['d7d6'], -160)] },
    { ply: 4, fen: '', lines: [L(['c1g5'], 1000), L(['g1f3'], 120)] },
    { ply: 5, fen: '', lines: [L(['g5e5'], 100)] },
  ];
  const r = reviewGame({ sanMoves: san, clocksMs: [600000, 600000, 599000, 598000, 597000], baseSec: 600, incSec: 0 }, pos, null);

  it('classe T2 en gaffe et T3 en occasion manquée', () => {
    expect(r.moves[3]!.category).toBe('blunder');
    expect(r.moves[4]!.category).toBe('miss');
    expect(r.moves[4]!.bestSan).toBe('Bxg5');
  });
  it('produit des faits et une explication sans invention', () => {
    const m = r.moves[3]!;
    expect(m.facts.hanging.some((h) => h.piece === 'q')).toBe(true);
    const e = explainMove(m, 'fr');
    expect(e.title).toBe('2... Dg5?? — Gaffe');
    expect(e.head).toBe('2... Dg5??');
    expect(e.short).toMatch(/dame en prise en g5/);
    const miss = explainMove(r.moves[4]!, 'fr');
    expect(miss.short).toMatch(/Fxg5/);
    expect(miss.best).toMatch(/^3\. Fxg5/);
    expect(miss.bestMove).toBe('Fxg5'); // le meilleur coup seul, sans la suite
  });
  it('calcule précision, comptes et temps', () => {
    expect(r.accuracy.w).not.toBeNull();
    expect(r.counts.b.blunder).toBe(1);
    expect(r.moves[2]!.timeSpentMs).toBe(1000);
  });
});

describe('mat manqué (T5)', () => {
  it('signale le mat en 2', () => {
    const fen = '6k1/5ppp/8/8/8/8/1r3PPP/R5K1 w - - 0 1';
    const pos: PositionEval[] = [
      { ply: 0, fen, lines: [L(['a1a8', 'b2b8', 'a8b8'], null, 2), L(['h2h3'], 0)] },
      { ply: 1, fen: '', lines: [L(['b2b1'], 0)] },
    ];
    const r = reviewGame({ sanMoves: ['h3'], initialFen: fen }, pos, null);
    expect(r.moves[0]!.facts.mate).toMatchObject({ kind: 'missed', inMoves: 2 });
    expect(r.moves[0]!.category).toBe('blunder');
    expect(explainMove(r.moves[0]!).short).toMatch(/mat en 2/);
  });
});

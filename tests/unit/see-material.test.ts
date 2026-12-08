import { describe, expect, it } from 'vitest';
import { Chess } from 'chess.js';
import { seeMove } from '../../src/lib/analysis/see';
import { hangingAfter, materialDelta, materialDeltaPv, bestCapture } from '../../src/lib/analysis/facts/material';

const play = (moves: string[], fen?: string) => { const c = fen ? new Chess(fen) : new Chess(); moves.forEach((m) => c.move(m)); return c; };

describe('SEE', () => {
  it('T6 piège de Légal : Cxe5 est un sacrifice d’au moins 2 points', () => {
    const c = play(['e4', 'e5', 'Nf3', 'd6', 'Bc4', 'Bg4', 'Nc3', 'g6']);
    const fen = c.fen();
    const m = c.move('Nxe5');
    const h = hangingAfter(fen, m);
    expect(h.sacrifice).toBeGreaterThanOrEqual(2);
  });
  it('T7 Fxg5 est une prise gagnante (SEE ≥ 0)', () => {
    const c = play(['d4', 'e5', 'dxe5', 'Qg5']);
    expect(seeMove(c.fen(), 'c1g5')).toBeGreaterThanOrEqual(9);
  });
  it('T2 Dg5 laisse la dame en prise', () => {
    const c = play(['d4', 'e5', 'dxe5']);
    const fen = c.fen();
    const m = c.move('Qg5');
    const h = hangingAfter(fen, m);
    expect(h.hanging.some((x) => x.piece === 'q' && x.square === 'g5')).toBe(true);
  });
  it('compte une prise défendue comme un échange', () => {
    // Txd5 sur un pion défendu par un pion : 1 − 5 = −4.
    expect(seeMove('4k3/8/4p3/3p4/8/8/8/3RK3 w - - 0 1', 'd1d5')).toBe(-4);
  });
  it('trouve la meilleure prise et le delta matériel', () => {
    const c = play(['d4', 'e5', 'dxe5', 'Qg5']);
    expect(bestCapture(c.fen())?.san).toBe('Bxg5');
    const before = c.fen(); c.move('Bxg5');
    expect(materialDelta(before, c.fen(), 'w')).toBe(9);
  });
});

describe('bilan matériel de la ligne moteur', () => {
  it("ne s'arrête pas au milieu d'un échange (partie réelle, 19… h6)", () => {
    const before = 'r5k1/p5pp/1p2pq2/2n1N3/8/8/PP3PPP/2KQR3 b - - 0 19';
    const after = 'r5k1/p5p1/1p2pq1p/2n1N3/8/8/PP3PPP/2KQR3 w - - 0 20';
    // 20. Dc2 Dg5+ 21. Rb1 Dxg2 22. b4 Cb7 23. f4 Dxc2+ 24. Rxc2 a5 : un pion gagné, dames échangées.
    const ref = ['d1c2', 'f6g5', 'c1b1', 'g5g2', 'b2b4', 'c5b7', 'f2f4', 'g2c2', 'b1c2', 'a7a5'];
    expect(materialDeltaPv(before, after, ref, 'b')).toBe(1);
    expect(materialDeltaPv(before, after, ref.slice(0, 8), 'b')).toBe(1);
  });
});

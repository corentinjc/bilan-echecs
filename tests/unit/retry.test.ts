import { describe, expect, it } from 'vitest';
import { hintFor, judgeAttempt, parseMoveInput, winAfterMove } from '../../src/lib/analysis/retry';
import { boardEnding, endingLabel } from '../../src/lib/chess/ending';

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

describe('winAfterMove', () => {
  it('inverse le point de vue de la ligne adverse', () => {
    const fen = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1';
    expect(winAfterMove(fen, [{ uci: ['e7e5'], cp: 0, mate: null, depth: 12 }])).toBeCloseTo(50);
    expect(winAfterMove(fen, [{ uci: ['e7e5'], cp: null, mate: -3, depth: 12 }])).toBe(100);
    expect(winAfterMove(fen, [{ uci: ['e7e5'], cp: null, mate: 2, depth: 12 }])).toBe(0);
  });
  it('mat donné = 100, pat = 50', () => {
    expect(winAfterMove('rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3', [])).toBe(100);
    expect(winAfterMove('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1', [])).toBe(50);
  });
});

describe('judgeAttempt', () => {
  it('le coup du moteur est « meilleur »', () => {
    const v = judgeAttempt({ winBest: 60, bestUci: 'e2e4', uci: 'e2e4', winPlayed: 55, gameLoss: 0.2 });
    expect(v).toMatchObject({ category: 'best', loss: 0, good: true, betterThanGame: true });
  });
  it('applique les seuils de la classification', () => {
    expect(judgeAttempt({ winBest: 60, bestUci: 'e2e4', uci: 'd2d4', winPlayed: 59, gameLoss: 0.2 }).category).toBe('excellent');
    expect(judgeAttempt({ winBest: 60, bestUci: 'e2e4', uci: 'd2d4', winPlayed: 56, gameLoss: 0.2 }).category).toBe('good');
    const bad = judgeAttempt({ winBest: 60, bestUci: 'e2e4', uci: 'a2a4', winPlayed: 52, gameLoss: 0.2 });
    expect(bad).toMatchObject({ category: 'inaccuracy', good: false, betterThanGame: true });
    expect(judgeAttempt({ winBest: 60, bestUci: 'e2e4', uci: 'g2g4', winPlayed: 30, gameLoss: 0.2 }).betterThanGame).toBe(false);
  });
  it('une ré-évaluation plus haute que la ligne 1 compte comme meilleure', () => {
    expect(judgeAttempt({ winBest: 60, bestUci: 'e2e4', uci: 'd2d4', winPlayed: 62, gameLoss: 0.1 }).category).toBe('best');
  });
});

describe('hintFor', () => {
  it('indices progressifs', () => {
    expect(hintFor(START, 'g1f3', 0).text).toBeNull();
    expect(hintFor(START, 'g1f3', 1)).toMatchObject({ text: 'Cherchez un coup de cavalier.', from: null, arrow: null });
    expect(hintFor(START, 'g1f3', 2)).toMatchObject({ from: 'g1', arrow: null });
    expect(hintFor(START, 'g1f3', 3).arrow).toEqual({ from: 'g1', to: 'f3' });
  });
});

describe('parseMoveInput', () => {
  it('SAN française, anglaise, UCI', () => {
    expect(parseMoveInput(START, 'Cf3', 'fr')?.san).toBe('Nf3');
    expect(parseMoveInput(START, 'Nf3', 'en')?.san).toBe('Nf3');
    expect(parseMoveInput(START, 'e2e4', 'fr')?.san).toBe('e4');
    expect(parseMoveInput(START, ' e4 ', 'en')?.san).toBe('e4');
    expect(parseMoveInput(START, 'Cf6', 'fr')).toBeNull();
    expect(parseMoveInput(START, '', 'fr')).toBeNull();
  });
  it('R = roi en français, tour en anglais', () => {
    const fen = '4k3/8/8/8/8/8/8/R3K3 w Q - 0 1';
    expect(parseMoveInput(fen, 'Rf1', 'fr')?.san).toBe('Kf1');
    expect(parseMoveInput(fen, 'Ra7', 'en')?.san).toBe('Ra7');
    expect(parseMoveInput(fen, '0-0-0', 'fr')?.san).toBe('O-O-O');
  });
});

describe('fin de partie sur l’échiquier', () => {
  it('mat : vainqueur et cases des deux rois', () => {
    const e = boardEnding('rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3'); // mat du berger inversé
    expect(e).toEqual({ kind: 'checkmate', winner: 'b', kings: { w: 'e1', b: 'e8' } });
    expect(endingLabel(e!)).toBe('Échec et mat, les Noirs gagnent');
  });
  it('pat, partie en cours, FEN invalide', () => {
    expect(boardEnding('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1')).toEqual({ kind: 'stalemate', kings: { w: 'g6', b: 'h8' } });
    expect(boardEnding(START)).toBeNull();
    expect(boardEnding('pas une fen')).toBeNull();
  });
});

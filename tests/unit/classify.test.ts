import { describe, expect, it } from 'vitest';
import { classify, baseCategory, band, type ClassifyInput } from '../../src/lib/analysis/classify';

const base: ClassifyInput = {
  legalMoves: 20, inBook: false, isFirstLine: false, winBest: 55, winSecond: 50, winPlayed: 55,
  prevCategory: null, sacrifice: 0, isCapture: false, seeMove: 0, isRecapture: false,
};
const c = (o: Partial<ClassifyInput>) => classify({ ...base, ...o });

describe('classification', () => {
  it('coup forcé avant tout', () => expect(c({ legalMoves: 1, inBook: true, winPlayed: 0 })).toBe('forced'));
  it('théorie', () => expect(c({ inBook: true, winPlayed: 10 })).toBe('book'));
  it('occasion manquée après une erreur adverse', () => {
    expect(c({ prevCategory: 'blunder', winBest: 96.8, winPlayed: 60.2 })).toBe('miss');
    expect(c({ prevCategory: 'inaccuracy', winBest: 96.8, winPlayed: 60.2 })).toBe('blunder');
    expect(c({ prevCategory: 'mistake', winBest: 96.8, winPlayed: 60.2, isFirstLine: true })).not.toBe('miss');
  });
  it('brillant : sacrifice correct, L2 non gagnante', () => {
    expect(c({ isFirstLine: true, winBest: 70.2, winSecond: 59.9, winPlayed: 70.2, sacrifice: 3 })).toBe('brilliant');
    expect(c({ isFirstLine: true, winBest: 95, winSecond: 59.9, winPlayed: 95, sacrifice: 3 })).not.toBe('brilliant');
    expect(c({ isFirstLine: true, winBest: 70, winSecond: 75, winPlayed: 70, sacrifice: 3 })).not.toBe('brilliant');
  });
  it('très bon : seul coup qui garde la bande', () => {
    expect(c({ isFirstLine: true, winBest: 50, winSecond: 5, winPlayed: 50 })).toBe('great');
    expect(c({ isFirstLine: true, winBest: 99, winSecond: 79, winPlayed: 99, isCapture: true, seeMove: 9 })).toBe('best');
    expect(c({ isFirstLine: true, winBest: 50, winSecond: 5, winPlayed: 50, isRecapture: true })).toBe('best');
    expect(c({ isFirstLine: true, winBest: 60, winSecond: 40, winPlayed: 60 })).toBe('best');
  });
  it('meilleur / excellent à égalité', () => {
    expect(c({ isFirstLine: true })).toBe('best');
    expect(c({ isFirstLine: false, winPlayed: 55 })).toBe('excellent');
  });
  it('catégories de base par perte', () => {
    expect(baseCategory(0.019)).toBe('excellent');
    expect(baseCategory(0.02)).toBe('good');
    expect(baseCategory(0.05)).toBe('inaccuracy');
    expect(baseCategory(0.1)).toBe('mistake');
    expect(baseCategory(0.2)).toBe('blunder');
    expect(c({ winBest: 60, winPlayed: 23 })).toBe('blunder');
  });
  it('bandes', () => { expect(band(70)).toBe(2); expect(band(30)).toBe(0); expect(band(50)).toBe(1); });
});

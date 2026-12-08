import { describe, expect, it } from 'vitest';
import { winPctFromCp, winPctForClassification, winPctForAccuracy, whiteCp } from '../../src/lib/analysis/winpct';
import { gameAccuracy, moveAccuracy } from '../../src/lib/analysis/accuracy';

describe('Win%', () => {
  it('vaut 50 à 0 cp et est symétrique', () => {
    expect(winPctFromCp(0)).toBe(50);
    expect(winPctFromCp(300) + winPctFromCp(-300)).toBeCloseTo(100, 10);
  });
  it('suit la formule de scalachess (100 cp ≈ 59,1 %)', () => {
    expect(winPctFromCp(100)).toBeCloseTo(59.1, 1);
  });
  it('est borné à ±1000 cp', () => {
    expect(winPctFromCp(5000)).toBe(winPctFromCp(1000));
  });
  it('traite les mats selon la convention', () => {
    expect(winPctForClassification({ cp: null, mate: 3 })).toBe(100);
    expect(winPctForClassification({ cp: null, mate: -1 })).toBe(0);
    expect(winPctForAccuracy({ cp: null, mate: 2 })).toBeCloseTo(winPctFromCp(1000), 10);
  });
  it('convertit au point de vue des Blancs', () => {
    expect(whiteCp({ cp: 40, mate: null }, 'b')).toEqual({ cp: -40, mate: null });
  });
});

describe('Précision', () => {
  it('vaut 100 sans perte et décroît avec la perte', () => {
    expect(moveAccuracy(60, 60)).toBe(100);
    expect(moveAccuracy(60, 70)).toBe(100);
    expect(moveAccuracy(60, 50)).toBeLessThan(moveAccuracy(60, 55));
    expect(moveAccuracy(100, 0)).toBeGreaterThanOrEqual(0);
  });
  it('donne 100/100 à une partie sans perte', () => {
    const acc = gameAccuracy(Array(30).fill(55));
    expect(acc.w).toBeCloseTo(100, 5);
    expect(acc.b).toBeCloseTo(100, 5);
  });
  it('pénalise le camp qui perd des Win%', () => {
    const w = [50, 50, 50, 50, 50, 20, 20, 20, 20, 20, 20, 20, 20];
    const acc = gameAccuracy(w);
    expect(acc.w!).toBeLessThan(acc.b!);
  });
  it('renvoie null si la partie est vide', () => {
    expect(gameAccuracy([50])).toEqual({ w: null, b: null });
  });
});

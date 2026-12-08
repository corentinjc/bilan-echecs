import { describe, expect, it } from 'vitest';
import { flipOutcome, gameSummary } from '../../src/lib/explain/summary';

describe('gameSummary', () => {
  it('avantage gardé jusqu’au bout', () => {
    expect(gameSummary([50, 55, 72, 90, 99], 'w', 'win', null)).toBe('Vous avez pris l’avantage et vous l’avez gardé jusqu’au bout !');
  });
  it('partie renversée, du point de vue des Noirs', () => {
    // Blancs à 80 % : les Noirs à 20 %, puis les Noirs gagnent.
    expect(gameSummary([50, 80, 60, 10], 'b', 'win', null)).toBe('Vous étiez en difficulté, mais vous avez renversé la partie !');
  });
  it('avantage perdu, à la troisième personne', () => {
    expect(gameSummary([50, 75, 40, 5], 'w', 'loss', 'adversaire_7')).toBe('adversaire_7 avait l’avantage, mais la partie lui a échappé.');
  });
  it('nulle équilibrée et partie annulée', () => {
    expect(gameSummary([50, 48, 52, 50], 'w', 'draw', null)).toBe('Partie équilibrée, conclue par une nulle.');
    expect(gameSummary([], 'w', 'aborted', null)).toBe('Partie annulée.');
  });
  it('flipOutcome', () => {
    expect(flipOutcome('win')).toBe('loss');
    expect(flipOutcome('draw')).toBe('draw');
  });
});

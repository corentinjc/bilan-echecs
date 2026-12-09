import { describe, expect, it } from 'vitest';
import type { Game } from '../../src/lib/chesscom/parse';
import { cadenceCards, highlights } from '../../src/lib/stats/highlights';

let seq = 0;
/** Partie avec les Blancs ; `me` : mon classement après la partie, `opp` : celui de l'adversaire. */
function game(outcome: Game['outcome'], me: number, opp: number, p: Partial<Game> = {}): Game {
  seq++;
  return {
    uuid: `g${seq}`, url: '', username: 'moi', endTime: 1_700_000_000 + seq * 3600, utcStart: null, rules: 'chess', rated: true,
    timeClass: 'blitz', timeControl: '300', baseSec: 300, incSec: 0, myColor: 'w',
    white: { username: 'moi', rating: me, result: 'win' }, black: { username: 'adv', rating: opp, result: 'resigned' },
    outcome, endReason: 'resigned', eco: null, ecoUrl: '', openingName: null,
    initialFen: null, pgn: '', sanMoves: ['e4'], clocksMs: [], plies: 30, analysisStatus: 'none', ...p,
  } as Game;
}

describe('cartes par cadence', () => {
  it('classement actuel, variation depuis la partie antérieure à la période, record, bilan', () => {
    const old = game('loss', 1000, 1100);
    const inPeriod = [game('win', 1010, 1200), game('win', 1030, 1050), game('loss', 1020, 900, { myColor: 'b', black: { username: 'moi', rating: 1020, result: 'resigned' }, white: { username: 'adv', rating: 900, result: 'win' } })];
    const rapid = game('draw', 1500, 1500, { timeClass: 'rapid', rated: false });
    const all = [old, ...inPeriod, rapid];
    const whiteOnly = inPeriod.filter((g) => g.myColor === 'w');
    const [blitz, ...rest] = cadenceCards(whiteOnly, [...inPeriod, rapid], all);
    expect(rest).toEqual([]); // la partie rapide est hors du filtre « Blancs »… et non classée
    expect(blitz).toMatchObject({ timeClass: 'blitz', current: 1020, delta: 20, best: 1030 });
    expect(blitz!.record).toMatchObject({ n: 2, w: 2, l: 0 });
  });
  it('sans partie antérieure, variation depuis la première partie de la période ; sans partie classée, pas de classement', () => {
    const gs = [game('win', 1200, 1200, { timeClass: 'rapid' }), game('win', 1215, 1200, { timeClass: 'rapid' }), game('draw', 900, 900, { timeClass: 'daily', rated: false })];
    const cards = cadenceCards(gs, gs, gs);
    expect(cards.map((c) => c.timeClass)).toEqual(['rapid', 'daily']);
    expect(cards[0]).toMatchObject({ current: 1215, delta: 15 });
    expect(cards[1]).toMatchObject({ current: null, delta: null, best: null });
  });
});

describe('faits marquants', () => {
  it('meilleur classement, meilleure victoire, plus longue série, classement moyen des adversaires', () => {
    const gs = [
      game('win', 1010, 1100), game('loss', 1000, 1300), game('win', 1012, 1400), game('win', 1020, 1000),
      game('win', 1035, 1050), game('draw', 1034, 1100), game('win', 1080, 2000, { timeClass: 'rapid' }),
    ];
    const h = highlights(gs, 'blitz');
    expect(h.bestRating).toMatchObject({ rating: 1035, uuid: gs[4]!.uuid });
    expect(h.bestWin?.game.uuid).toBe(gs[2]!.uuid);
    expect(h.bestWin?.opp).toBe(1400);
    expect(h.streak).toEqual({ n: 3, uuids: [gs[2]!.uuid, gs[3]!.uuid, gs[4]!.uuid] });
    expect(h.avgOpp.all).toEqual({ mean: 6950 / 6, n: 6 });
    expect(h.avgOpp.win).toEqual({ mean: 1137.5, n: 4 });
    expect(h.avgOpp.draw).toEqual({ mean: 1100, n: 1 });
    expect(h.avgOpp.loss).toEqual({ mean: 1300, n: 1 });
  });
  it('aucune victoire ni partie classée', () => {
    const h = highlights([game('loss', 900, 950, { rated: false })], 'blitz');
    expect(h.bestRating).toBeNull();
    expect(h.bestWin).toBeNull();
    expect(h.streak.n).toBe(0);
  });
});

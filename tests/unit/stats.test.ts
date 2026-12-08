import { describe, expect, it } from 'vitest';
import type { Game } from '../../src/lib/chesscom/parse';
import type { Category, MoveFacts, MoveReview, Phase } from '../../src/lib/types';
import { wilson } from '../../src/lib/stats/wilson';
import { gameStats, groupBy, lengthBucket, preGameGaps, ratingGapBucket, wdl, firstMoveKey, firstMoveLabel } from '../../src/lib/stats/games';
import { analysedStats, motifsOf, normFen, type AnalysedGame } from '../../src/lib/stats/analysed';
import { analysedInsights, gameInsights, passes } from '../../src/lib/stats/insights';

let seq = 0;
function game(p: Partial<Game> = {}): Game {
  seq++;
  return {
    uuid: `g${seq}`, url: '', username: 'moi', endTime: 1_700_000_000 + seq * 3600, utcStart: null, rules: 'chess', rated: true,
    timeClass: 'blitz', timeControl: '300', baseSec: 300, incSec: 0, myColor: 'w',
    white: { username: 'moi', rating: 1500, result: 'win' }, black: { username: 'adv', rating: 1500, result: 'resigned' },
    outcome: 'win', endReason: 'resigned', eco: 'C20', ecoUrl: '', openingName: "King's Pawn Game: Wayward Queen Attack",
    initialFen: null, pgn: '', sanMoves: ['e4', 'e5'], clocksMs: null, plies: 40, analysisStatus: 'none',
    ...p,
  } as Game;
}

const FACTS: MoveFacts = { materialDelta: 0, materialDeltaPv: 0, hanging: [], motifs: [], bestLine: [], refutation: [] };
function mv(ply: number, p: Partial<MoveReview> = {}): MoveReview {
  return {
    ply, color: ply % 2 ? 'w' : 'b', san: 'a3', uci: 'a2a3', fenBefore: `fen${ply} w - - 0 1`, fenAfter: '', winBefore: 50, winBest: 50,
    winSecond: null, winPlayed: 50, loss: 0, accuracy: 100, category: 'best' as Category, phase: 'opening' as Phase,
    bestUci: null, bestSan: null, clockMs: null, timeSpentMs: null, facts: FACTS, ...p,
  };
}

describe('wilson', () => {
  it('donne l’intervalle classique pour 50/100', () => {
    const i = wilson(50, 100);
    expect(i.low).toBeCloseTo(0.4038, 3);
    expect(i.high).toBeCloseTo(0.5962, 3);
  });
  it('reste dans [0, 1] aux extrêmes et accepte un k fractionnaire', () => {
    expect(wilson(0, 10).low).toBe(0);
    expect(wilson(10, 10).high).toBe(1);
    const f = wilson(7.5, 20);
    expect(f.low).toBeLessThan(0.375);
    expect(f.high).toBeGreaterThan(0.375);
  });
  it('n = 0 : intervalle non informatif', () => expect(wilson(0, 0)).toEqual({ low: 0, high: 1 }));
});

describe('statistiques sur toutes les parties', () => {
  it('compte V/N/D et ignore les parties annulées et les variantes', () => {
    const gs = [game(), game({ outcome: 'draw', endReason: 'repetition' }), game({ outcome: 'loss', endReason: 'checkmated' }),
      game({ outcome: 'aborted' }), game({ rules: 'chess960' })];
    const s = gameStats(gs);
    expect(s.total).toEqual({ n: 3, w: 1, d: 1, l: 1, score: 0.5 });
    expect(s.lossReasons.map((g) => g.key)).toEqual(['checkmated']);
    expect(s.drawReasons[0]!.uuids).toHaveLength(1);
  });
  it('tranches d’écart de classement et de longueur', () => {
    expect(ratingGapBucket(-250)).toBe('≤ −200');
    expect(ratingGapBucket(-100)).toBe('−199 à −100');
    expect(ratingGapBucket(-1)).toBe('−99 à −1');
    expect(ratingGapBucket(0)).toBe('0 à 99');
    expect(ratingGapBucket(200)).toBe('≥ 200');
    expect(lengthBucket(40)).toBe('1 à 20 coups');
    expect(lengthBucket(41)).toBe('21 à 30 coups');
    expect(lengthBucket(130)).toBe('plus de 60 coups');
  });
  it('premier coup vu de mon côté', () => {
    expect(firstMoveKey(game({ myColor: 'b' }))).toBe('contre 1.e4');
    expect(firstMoveKey(game({ myColor: 'w', sanMoves: ['d4'] }))).toBe('1.d4');
    expect(firstMoveKey(game({ initialFen: 'x' }))).toBeNull();
    expect(firstMoveLabel('contre 1.Nf3', (m) => m.replace('N', 'C'))).toBe('contre 1.Cf3');
  });
  it('courbe de classement par cadence, parties classées seulement, ordre chronologique', () => {
    const a = game({ timeClass: 'rapid', endTime: 2 }), b = game({ timeClass: 'rapid', endTime: 1, white: { username: 'moi', rating: 1400, result: 'win' } }),
      c = game({ timeClass: 'rapid', rated: false });
    const s = gameStats([a, b, c]);
    expect(s.rating.rapid!.map((p) => p.rating)).toEqual([1400, 1500]);
  });
  it('écart de classement reconstitué avant la partie (l’API donne les classements d’après)', () => {
    const a = game({ endTime: 1, white: { username: 'moi', rating: 1500, result: 'win' }, black: { username: 'x', rating: 1500, result: 'resigned' } });
    // Victoire : je passe de 1500 à 1508, l'adversaire termine à 1592 → il avait environ 1600, soit +100 avant la partie.
    const b = game({ endTime: 2, white: { username: 'moi', rating: 1508, result: 'win' }, black: { username: 'y', rating: 1592, result: 'resigned' } });
    const u = game({ endTime: 3, rated: false, white: { username: 'moi', rating: 1508, result: 'win' }, black: { username: 'z', rating: 1300, result: 'resigned' } });
    const gaps = preGameGaps([b, u, a]);
    expect(gaps.has(a.uuid)).toBe(false);
    expect(gaps.get(b.uuid)).toBe(100);
    expect(gaps.get(u.uuid)).toBe(-208);
    expect(gameStats([a, b, u]).byRatingGap.map((g) => [g.key, g.n])).toEqual([['≤ −200', 1], ['100 à 199', 1]]);
  });
  it('groupBy respecte l’ordre imposé', () => {
    const gs = [game({ myColor: 'b' }), game(), game({ myColor: 'b' })];
    expect(groupBy(gs, (g) => g.myColor, undefined, ['w', 'b']).map((g) => [g.key, g.n])).toEqual([['w', 1], ['b', 2]]);
    expect(wdl([]).score).toBeNull();
  });
});

describe('statistiques du sous-ensemble analysé', () => {
  const hanging: MoveFacts = { ...FACTS, hanging: [{ square: 'f6', piece: 'n', see: 3 }], motifs: [{ kind: 'fork', line: 'refutation', squares: ['e7'], san: 'Ne7+', plyInLine: 1 }] };
  const g1 = game({ outcome: 'loss', endReason: 'timeout', myColor: 'w' });
  const a1: AnalysedGame = {
    game: g1, accuracy: 80, moves: [
      mv(1, { phase: 'opening', clockMs: 200_000, timeSpentMs: 5000 }),
      mv(2, { winPlayed: 20 }), // adversaire : mon Win% = 80
      mv(3, { phase: 'middlegame', category: 'blunder', facts: hanging, fenBefore: 'P w KQkq - 3 10', bestSan: 'Nf3', clockMs: 10_000, timeSpentMs: 20000 }),
      mv(4, { winPlayed: 10 }), // mon Win% = 90 à la fin
    ],
  };
  const g2 = game({ outcome: 'win', myColor: 'b' });
  const a2: AnalysedGame = {
    game: g2, accuracy: 60, moves: [
      mv(1, { winPlayed: 90 }), // mon Win% = 10
      mv(2, { category: 'mistake', fenBefore: 'P w KQkq - 7 20', bestSan: 'Nf3', clockMs: 100_000 }),
    ],
  };

  it('motifs déduits des faits', () => {
    expect(motifsOf(mv(1, { facts: hanging }))).toEqual(['hanging', 'forkSuffered']);
    expect(motifsOf(mv(1, { facts: { ...FACTS, mate: { kind: 'missed', inMoves: 2, line: [] } } }))).toEqual(['mateMissed']);
  });

  it('compare à part la précision Chess.com, seulement sur les parties où elle existe', () => {
    const withCc = { ...a2, game: { ...g2, chesscomAccuracy: { white: 90, black: 72 } } };
    const s = analysedStats([a1, withCc], { pressureRatio: 0.1, winningThreshold: 75 });
    expect(s.chesscom).toEqual({ n: 1, ours: 60, theirs: 72 });
    expect(analysedStats([a1, a2], { pressureRatio: 0.1, winningThreshold: 75 }).chesscom).toBeNull();
  });

  it('agrège précision, phases, motifs, pendule, conversion et positions problématiques', () => {
    const s = analysedStats([a1, a2], { pressureRatio: 0.1, winningThreshold: 75 });
    expect(s.games).toBe(2);
    expect(s.myMoves).toBe(3);
    expect(s.accuracyMean).toBe(70);
    expect(s.accuracy.map((x) => x.avg10)).toEqual([80, 70]);
    const mid = s.phases.find((p) => p.phase === 'middlegame')!;
    expect([mid.moves, mid.errors]).toEqual([1, 1]);
    expect(s.phases.find((p) => p.phase === 'opening')!.errors).toBe(1);
    expect(s.errorsTotal).toBe(2);
    expect(s.motifs.map((m) => m.key)).toEqual(['hanging', 'forkSuffered']);
    expect(s.motifs[0]!.refs[0]).toMatchObject({ uuid: g1.uuid, ply: 3 });
    // Pendule : 10 s < 10 % de 300 s → sous pression.
    expect(s.time.pressureMoves).toBe(1);
    expect(s.time.pressureErrors).toBe(1);
    expect(s.time.errors).toBe(2);
    expect(s.time.avgByCategory.find((c) => c.category === 'blunder')!.meanMs).toBe(20000);
    expect(s.time.timeoutsWhenWinning.map((g) => g.uuid)).toEqual([g1.uuid]);
    expect(s.conversion.reachedWinning).toBe(1);
    expect(s.conversion.notConverted.map((g) => g.uuid)).toEqual([g1.uuid]);
    expect(s.conversion.comebacksSuffered).toHaveLength(1);
    expect(s.conversion.comebacksAchieved.map((g) => g.uuid)).toEqual([g2.uuid]);
    // Même position (FEN normalisée, compteurs ignorés) ratée dans deux parties.
    expect(s.problems).toHaveLength(1);
    expect(s.problems[0]).toMatchObject({ fen: normFen('P w KQkq - 0 1'), games: 2, bestSan: 'Nf3' });
  });
});

describe('enseignements', () => {
  it('garde-fous : effectif, écart, intervalle', () => {
    const p = { minN: 20, minGap: 8 };
    expect(passes(3, 3, 0.5, p)).toBeNull(); // aucun enseignement tiré de trois parties
    expect(passes(11, 20, 0.5, p)).toBeNull(); // écart 5 points < 8
    expect(passes(14, 20, 0.5, p)).toBeNull(); // 70 % mais l'intervalle contient 50 %
    expect(passes(30, 40, 0.5, p)).not.toBeNull(); // 75 %, IC 60–86 %
  });

  it('compare un sous-groupe à toutes les parties de la même couleur et affiche n', () => {
    const gs: Game[] = [];
    for (let i = 0; i < 40; i++) gs.push(game({ myColor: 'b', sanMoves: ['e4'], outcome: i < 8 ? 'win' : 'loss' }));
    for (let i = 0; i < 40; i++) gs.push(game({ myColor: 'b', sanMoves: ['d4'], outcome: i < 32 ? 'win' : 'loss' }));
    const ins = gameInsights(gs, { minN: 20, minGap: 8 });
    const e4 = ins.find((x) => x.id === 'b:first:contre 1.e4')!;
    expect(e4.value).toBe(0.2);
    expect(e4.baseline).toBe(0.5);
    expect(e4.text).toContain('contre 1.e4');
    expect(e4.text).toContain('n = 40');
    expect(e4.text).toContain('n = 80');
    expect(e4.uuids).toHaveLength(40);
    expect(gameInsights(gs.slice(0, 10), { minN: 20, minGap: 8 })).toEqual([]);
  });

  it('taux d’erreur sous pression', () => {
    const s = analysedStats([], { pressureRatio: 0.1, winningThreshold: 75 });
    const t = { ...s, time: { ...s.time, moves: 400, errors: 40, pressureMoves: 50, pressureErrors: 25, pressureRefs: [] } };
    const ins = analysedInsights(t, { minN: 20, minGap: 8 });
    expect(ins[0]!.id).toBe('pressure');
    expect(ins[0]!.value).toBe(0.5);
  });
});

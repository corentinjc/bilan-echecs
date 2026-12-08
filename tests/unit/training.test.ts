import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { BilanDb, type TrainingCard } from '../../src/lib/db';
import { DAY, SCHEDULE, buildCards, cardKey, dueCards, schedule, syncTraining, type ErrorMove } from '../../src/lib/training';
import type { Game } from '../../src/lib/chesscom/parse';
import type { MoveReview } from '../../src/lib/types';

const FEN = 'rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 1 2';
const err = (o: Partial<ErrorMove> = {}): ErrorMove => ({
  gameUuid: 'g1', endTime: 1, ply: 4, color: 'b', san: 'f6', fenBefore: FEN, bestUci: 'b8c6', bestSan: 'Nc6',
  winBest: 50, loss: 0.2, category: 'mistake', ...o,
});

describe('cartes d\'entraînement', () => {
  it('regroupe une même position (compteurs ignorés) et compte les parties distinctes', () => {
    const cards = buildCards([
      err(), err({ gameUuid: 'g2', endTime: 5, ply: 6, fenBefore: FEN.replace('1 2', '3 4'), san: 'd6' }), err({ gameUuid: 'g2', endTime: 5 }),
      err({ bestUci: null, bestSan: null, gameUuid: 'g3' }),
    ], new Map(), 100);
    expect(cards).toHaveLength(1);
    expect(cards[0]).toMatchObject({ key: cardKey(FEN, 'b8c6'), errors: 2, gameUuid: 'g2', playedSan: 'd6', due: 100, reps: 0, ease: SCHEDULE.easeStart });
  });

  it('conserve la planification d\'une carte existante', () => {
    const [c] = buildCards([err()], new Map(), 0);
    const later = schedule(c!, true, 0);
    const [again] = buildCards([err()], new Map([[later.key, later]]), 50);
    expect(again).toMatchObject({ due: DAY, reps: 1, interval: DAY, lastResult: 'ok' });
  });
});

describe('répétition espacée', () => {
  const base = buildCards([err()], new Map(), 0)[0]!;
  it('allonge l\'intervalle à chaque réussite : 1 jour, 3 jours, puis × facilité', () => {
    const a = schedule(base, true, 0);
    const b = schedule(a, true, 0);
    const c = schedule(b, true, 0);
    expect([a.interval, b.interval]).toEqual([DAY, 3 * DAY]);
    expect(c.interval).toBe(Math.round(3 * DAY * b.ease));
    expect(c.ease).toBeLessThanOrEqual(SCHEDULE.easeMax);
  });
  it('un échec remet la carte dans 10 minutes et baisse la facilité sans passer sous le plancher', () => {
    let k: TrainingCard = schedule(schedule(base, true, 0), false, 1000);
    expect(k).toMatchObject({ reps: 0, interval: 0, due: 1000 + SCHEDULE.retryMs, lastResult: 'ko' });
    for (let i = 0; i < 20; i++) k = schedule(k, false, 0);
    expect(k.ease).toBe(SCHEDULE.easeMin);
  });
  it('sert d\'abord les positions récurrentes, puis les plus en retard', () => {
    const c = (key: string, due: number, errors: number) => ({ ...base, key, due, errors });
    expect(dueCards([c('a', 5, 1), c('b', 1, 1), c('c', 9, 3), c('d', 50, 9)], 10).map((x) => x.key)).toEqual(['c', 'b', 'a']);
  });
});

describe('synchronisation avec les analyses', () => {
  it('ne prend que mes erreurs de la dernière analyse et retire les cartes devenues caduques', async () => {
    const d = new BilanDb('t-training');
    await d.games.put({ uuid: 'g1', username: 'moi', endTime: 10, myColor: 'b' } as unknown as Game);
    await d.analyses.put({ gameUuid: 'g1', settingsHash: 'h', settings: {} as never, startedAt: 0, finishedAt: 1, accuracy: null, counts: null, opening: null, division: null });
    const mv = (ply: number, color: 'w' | 'b', category: MoveReview['category']) =>
      ({ ...err(), ply, color, category, uci: 'f7f6', gameUuid: 'g1', settingsHash: 'h', fenBefore: `${FEN.slice(0, -3)}${ply} 2` }) as never;
    await d.moves.bulkPut([mv(3, 'w', 'blunder'), mv(4, 'b', 'mistake'), mv(6, 'b', 'inaccuracy')]);
    await d.training.put({ ...buildCards([err({ fenBefore: '8/8/8/8/8/8/8/K6k w - - 0 1' })], new Map(), 0)[0]!, gameUuid: 'g1' });
    await d.training.put({ ...buildCards([err({ fenBefore: '8/8/8/8/8/8/8/K5k1 w - - 0 1' })], new Map(), 0)[0]!, gameUuid: 'autre' });
    expect(await syncTraining(d, 'moi', 0)).toBe(1);
    const all = await d.training.toArray();
    expect(all.map((c) => c.gameUuid).sort()).toEqual(['autre', 'g1']);
    expect(all.find((c) => c.gameUuid === 'g1')).toMatchObject({ ply: 4, category: 'mistake' });
  });
});

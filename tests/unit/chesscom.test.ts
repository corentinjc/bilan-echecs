import { describe, expect, it, vi } from 'vitest';
import fixture from '../fixtures/month.json';
import { ApiGameSchema, MonthSchema } from '../../src/lib/chesscom/schema';
import { clockToMs, inStats, isAnalysable, movesAndClocks, outcomeOf, parseTimeControl, toGame } from '../../src/lib/chesscom/parse';
import { ApiError, checkUsername, fetchArchives, fetchMonth, getJson, isFrozen } from '../../src/lib/chesscom/api';

const games = MonthSchema.parse(fixture).games.map((g) => ApiGameSchema.parse(g));

describe('parse Chess.com', () => {
  it('lit les pendules et les coups', () => {
    expect(clockToMs('0:04:57.2')).toBe(297200);
    expect(clockToMs('1:00:00')).toBe(3600000);
    const { sanMoves, clocksMs } = movesAndClocks('[Event "x"]\n\n1. e4 {[%clk 0:02:59.9]} 1... e5 {[%clk 0:02:58]} 2. Qh5?? 1-0');
    expect(sanMoves).toEqual(['e4', 'e5', 'Qh5']);
    expect(clocksMs).toEqual([179900, 178000, null]);
  });
  it('cadence et issue', () => {
    expect(parseTimeControl('600')).toEqual({ baseSec: 600, incSec: 0 });
    expect(parseTimeControl('180+2')).toEqual({ baseSec: 180, incSec: 2 });
    expect(parseTimeControl('1/86400')).toEqual({ baseSec: null, incSec: null });
    expect(outcomeOf('win', 'resigned')).toEqual({ outcome: 'win', endReason: 'resigned' });
    expect(outcomeOf('repetition', 'repetition').outcome).toBe('draw');
    expect(outcomeOf('abandoned', 'win').outcome).toBe('loss');
    expect(outcomeOf('aborted', 'aborted').outcome).toBe('aborted');
  });
  it('convertit des parties réelles', () => {
    const gs = games.map((g) => toGame(g, 'JOUEUR_TEST'));
    for (const g of gs) {
      expect(g.sanMoves.length).toBe(g.plies);
      expect(g.clocksMs.length).toBe(g.plies);
      expect(g.username).toBe('joueur_test');
    }
    const outcomes = gs.map((g) => g.outcome);
    expect(outcomes).toContain('win');
    expect(outcomes).toContain('loss');
    expect(outcomes).toContain('draw');
    const aborted = gs.find((g) => g.outcome === 'aborted')!;
    expect(inStats(aborted)).toBe(false);
    const played = gs.find((g) => g.plies > 10)!;
    expect(played.clocksMs.filter((c) => c !== null).length).toBeGreaterThan(played.plies / 2);
    expect(isAnalysable(played)).toBe(true);
    expect(isAnalysable({ rules: 'chess960', plies: 40 })).toBe(false);
  });
});

const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers });

describe('client API', () => {
  it('valide le pseudo', () => {
    expect(checkUsername(' Joueur_Test ')).toBe('joueur_test');
    expect(() => checkUsername('a')).toThrow(ApiError);
    expect(() => checkUsername('../x')).toThrow(ApiError);
  });
  it('réessaie après un 429 en respectant Retry-After', async () => {
    vi.useFakeTimers();
    const f = vi.fn()
      .mockResolvedValueOnce(json({}, 429, { 'Retry-After': '3' }))
      .mockResolvedValueOnce(json({ ok: 1 }));
    const waits: number[] = [];
    const p = getJson('u', { fetch: f, onWait: (ms) => waits.push(ms) });
    await vi.advanceTimersByTimeAsync(3000);
    await expect(p).resolves.toEqual({ ok: 1 });
    expect(waits).toEqual([3000]);
    expect(f).toHaveBeenCalledTimes(2);
    vi.useRealTimers();
  });
  it('abandonne après 5 tentatives et signale 404', async () => {
    vi.useFakeTimers();
    const f = vi.fn().mockImplementation(async () => json({}, 429));
    const p = getJson('u', { fetch: f });
    const done = expect(p).rejects.toMatchObject({ kind: 'rateLimit' });
    await vi.advanceTimersByTimeAsync(60000 * 5);
    await done;
    expect(f).toHaveBeenCalledTimes(5);
    vi.useRealTimers();
    await expect(getJson('u', { fetch: async () => json({}, 404) })).rejects.toMatchObject({ kind: 'notFound' });
  });
  it("n'envoie aucun en-tête personnalisé (pré-requête CORS refusée)", async () => {
    const f = vi.fn().mockResolvedValue(json({ archives: ['https://api.chess.com/pub/player/joueur_test/games/2026/11'] }));
    expect(await fetchArchives('joueur_test', { fetch: f })).toEqual(['2026/11']);
    const init = f.mock.calls[0]![1] as RequestInit;
    expect(init.headers).toBeUndefined();
  });
  it('compte les parties rejetées par le schéma', async () => {
    const f = vi.fn().mockResolvedValue(json({ games: [...fixture.games, { uuid: 1 }] }));
    const r = await fetchMonth('joueur_test', '2026/11', { fetch: f });
    expect(r.games.length).toBe(fixture.games.length);
    expect(r.rejected).toBe(1);
  });
  it('fige les mois révolus', () => {
    const now = new Date(Date.UTC(2026, 11, 8));
    expect(isFrozen('2026/11', now)).toBe(true);
    expect(isFrozen('2026/12', now)).toBe(false);
  });
});

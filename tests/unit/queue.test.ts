import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { Chess } from 'chess.js';
import fixture from '../fixtures/month.json';
import { BilanDb } from '../../src/lib/db';
import { UciEngine, type Transport } from '../../src/lib/engine/client';
import { QueueRunner } from '../../src/lib/services/queue';
import { syncUser } from '../../src/lib/services/sync';
import { engineSettings, settingsHash } from '../../src/lib/engine/settings';

/** Faux moteur UCI : joue le premier coup légal, éval 0, compte les recherches. */
function fakeTransport(stats: { searches: number }, delayMs = 0): Transport {
  let cb: (l: string) => void = () => {};
  let fen = '';
  let stopped = false;
  return {
    send(c) {
      const out = (l: string) => setTimeout(() => cb(l), 0);
      if (c === 'uci') out('uciok');
      else if (c === 'isready') out('readyok');
      else if (c.startsWith('position fen ')) fen = c.slice(13);
      else if (c === 'stop') stopped = true;
      else if (c.startsWith('go')) {
        stats.searches++; stopped = false;
        const mv = new Chess(fen).moves({ verbose: true })[0]!;
        setTimeout(() => {
          cb(`info depth 12 multipv 1 score cp ${stopped ? 0 : 10} pv ${mv.lan}`);
          cb(`bestmove ${mv.lan}`);
        }, delayMs);
      }
    },
    onLine(f) { cb = f; },
    terminate() {},
  };
}

const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200 });
const fakeFetch = async (url: string) => url.endsWith('/archives')
  ? json({ archives: ['https://api.chess.com/pub/player/joueur_test/games/2026/10', 'https://api.chess.com/pub/player/joueur_test/games/2026/12'] })
  : json(fixture);

describe('synchronisation', () => {
  it('ne redemande jamais un mois révolu', async () => {
    const d = new BilanDb('t-sync');
    const calls: string[] = [];
    const f = async (u: string) => { calls.push(u); return fakeFetch(u); };
    const now = new Date(Date.UTC(2026, 11, 8));
    const r1 = await syncUser(d, 'joueur_test', { fetch: f, now });
    expect(r1.fetched).toBe(2);
    expect(await d.games.count()).toBe(fixture.games.length);
    calls.length = 0;
    const r2 = await syncUser(d, 'joueur_test', { fetch: f, now });
    expect(r2.skipped).toBe(1);
    expect(calls.filter((u) => u.includes('/2026/10'))).toEqual([]);
    expect(calls.filter((u) => u.includes('/2026/12')).length).toBe(1);
  });
});

describe("file d'analyse", () => {
  it('reprend au bon endroit après un « rechargement » et ne ré-analyse pas', async () => {
    const d = new BilanDb('t-queue');
    await syncUser(d, 'joueur_test', { fetch: fakeFetch, now: new Date(Date.UTC(2026, 11, 8)) });
    const game = (await d.games.toArray()).filter((g) => g.plies > 20 && g.outcome !== 'aborted')[0]!;
    const settings = engineSettings('rapide', false);
    const s1 = { searches: 0 };
    const e1 = new UciEngine(fakeTransport(s1, 2)); await e1.init();
    const q1 = new QueueRunner(d, async () => e1);
    await q1.enqueue([game.uuid], settings);
    // « Rechargement » : on coupe dès que 10 positions sont calculées.
    await new Promise<void>((ok) => { const un = q1.subscribe((s) => { if ((s.current?.progress?.done ?? 0) >= 10) { un(); ok(); } }); });
    await q1.pause();
    const saved = await d.positions.where('[gameUuid+settingsHash]').equals([game.uuid, settingsHash(settings)]).count();
    expect(saved).toBeGreaterThanOrEqual(10);
    expect(saved).toBeLessThan(game.plies + 1);
    expect((await d.queue.toArray())[0]!.state).toBe('pending');

    const s2 = { searches: 0 };
    const e2 = new UciEngine(fakeTransport(s2)); await e2.init();
    const q2 = new QueueRunner(d, async () => e2);
    await q2.resume();
    await new Promise<void>((ok) => { const un = q2.subscribe((s) => { if (!s.running && s.pending === 0) { un(); ok(); } }); });
    const positionsOnly = s2.searches - (await d.moves.where('category').anyOf('mistake', 'blunder', 'miss').count());
    expect(positionsOnly).toBeLessThanOrEqual(game.plies + 1 - saved);
    expect((await d.games.get(game.uuid))!.analysisStatus).toBe('done');
    expect(await d.moves.where('gameUuid').equals(game.uuid).count()).toBe(game.plies);

    // Ré-enfiler une partie déjà analysée ne relance rien.
    await q2.enqueue([game.uuid], settings);
    expect(await d.queue.where('state').equals('pending').count()).toBe(0);
  });
});

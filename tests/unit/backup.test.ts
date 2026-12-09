import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { BilanDb } from '../../src/lib/db';
import { exportAll, importAll } from '../../src/lib/backup';

const FEN = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1';
const DEFAULTS = { notation: 'fr', insightMinN: 20 };

describe('sauvegarde JSON', () => {
  it('exporte puis réimporte dans une base vide', async () => {
    const a = new BilanDb('t-backup-a'), b = new BilanDb('t-backup-b');
    await a.explanations.put({ fen: FEN, uci: 'e7e5', source: 'template', short: 'ok', why: [], createdAt: 1 });
    await a.settings.put({ key: 'notation', value: 'en' });
    const r = await importAll(b, await exportAll(a), DEFAULTS);
    expect(r).toEqual({ ok: true, counts: { explanations: 1, settings: 1 } });
    expect((await b.settings.get('notation'))?.value).toBe('en');
  });

  it('refuse un fichier mal formé et ignore les réglages inconnus ou mal typés', async () => {
    const d = new BilanDb('t-backup-c');
    expect((await importAll(d, '{', DEFAULTS)).ok).toBe(false);
    expect((await importAll(d, JSON.stringify({ format: 'autre', exportedAt: 1, tables: {} }), DEFAULTS)).ok).toBe(false);
    expect((await importAll(d, JSON.stringify({ format: 'bilan-echecs/1', exportedAt: 1, tables: { moves: [{ ply: 'x' }] } }), DEFAULTS)).ok).toBe(false);
    const r = await importAll(d, JSON.stringify({ format: 'bilan-echecs/1', exportedAt: 1, tables: { settings: [{ key: 'insightMinN', value: '9' }, { key: 'pirate', value: 1 }, { key: 'insightMinN', value: 30 }] } }), DEFAULTS);
    expect(r).toEqual({ ok: true, counts: { settings: 1 } });
    expect((await d.settings.get('insightMinN'))?.value).toBe(30);
  });

  it('refuse une partie dont le lien ne mène pas à Chess.com', async () => {
    const d = new BilanDb('t-backup-d');
    const game = (url: string) => JSON.stringify({ format: 'bilan-echecs/1', exportedAt: 1,
      tables: { games: [{ uuid: 'u1', username: 'joueur_test', endTime: 1, sanMoves: [], url }] } });
    for (const url of ['javascript:alert(1)', 'https://chess.com.example.org/x', 'http://www.chess.com/game/live/1'])
      expect((await importAll(d, game(url), DEFAULTS)).ok).toBe(false);
    expect(await importAll(d, game('https://www.chess.com/game/live/exemple-01'), DEFAULTS)).toEqual({ ok: true, counts: { games: 1 } });
  });
});

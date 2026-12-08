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
});

// Export et import JSON de toutes les données locales (IndexedDB).
// L'import est une frontière : enveloppe et clés primaires validées par Zod, lignes fusionnées (jamais d'effacement).
// La file d'analyse, état transitoire, n'est ni exportée ni importée.
import { z } from 'zod';
import type { BilanDb } from './db';
import { CHESSCOM_URL_RE } from './chesscom/schema';

export const BACKUP_FORMAT = 'bilan-echecs/1';
const TABLES = ['games', 'archives', 'analyses', 'positions', 'moves', 'explanations', 'settings', 'training'] as const;
type TableName = (typeof TABLES)[number];

const str = z.string().min(1).max(200);
const fenLike = z.string().min(10).max(100);
const settingsHash = z.string().min(1).max(200);
const ply = z.number().int().min(0).max(2000);

/** Ce qui est exigé de chaque ligne : sa clé primaire bien typée. Le reste est conservé tel quel. */
const ROW: Record<TableName, z.ZodType> = {
  games: z.looseObject({ uuid: str, username: str, endTime: z.number(), sanMoves: z.array(z.string()), url: z.string().max(300).regex(CHESSCOM_URL_RE) }),
  archives: z.looseObject({ key: str, username: str }),
  analyses: z.looseObject({ gameUuid: str, settingsHash }),
  positions: z.looseObject({ gameUuid: str, settingsHash, ply, fen: fenLike }),
  moves: z.looseObject({ gameUuid: str, settingsHash, ply, fenBefore: fenLike, uci: z.string().min(4).max(5) }),
  explanations: z.looseObject({ fen: fenLike, uci: z.string().min(4).max(5), source: str, short: z.string(), why: z.array(z.string()) }),
  settings: z.object({ key: str, value: z.unknown() }),
  training: z.looseObject({ key: z.string().min(1).max(300), fen: fenLike, due: z.number() }),
};

const Envelope = z.object({
  format: z.literal(BACKUP_FORMAT),
  exportedAt: z.number(),
  tables: z.object(Object.fromEntries(TABLES.map((t) => [t, z.array(ROW[t]).max(500_000).optional()])) as Record<TableName, z.ZodOptional<z.ZodArray<z.ZodType>>>),
});

export async function exportAll(d: BilanDb): Promise<string> {
  const tables: Record<string, unknown[]> = {};
  for (const t of TABLES) tables[t] = await d.table(t).toArray();
  return JSON.stringify({ format: BACKUP_FORMAT, exportedAt: Date.now(), tables });
}

export type ImportResult = { ok: true; counts: Partial<Record<TableName, number>> } | { ok: false; error: string };

/** `defaults` : réglages connus ; un réglage importé n'est gardé que si sa clé existe et que son type correspond. */
export async function importAll(d: BilanDb, text: string, defaults: Record<string, unknown>): Promise<ImportResult> {
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { return { ok: false, error: 'fichier JSON illisible' }; }
  const parsed = Envelope.safeParse(raw);
  if (!parsed.success) {
    const i = parsed.error.issues[0];
    return { ok: false, error: `format non reconnu${i ? ` (${i.path.join('.')} : ${i.message})` : ''}` };
  }
  const counts: Partial<Record<TableName, number>> = {};
  await d.transaction('rw', TABLES.map((t) => d.table(t)), async () => {
    for (const t of TABLES) {
      let rows = parsed.data.tables[t];
      if (t === 'settings') rows = rows?.filter((r) => { const { key, value } = r as { key: string; value: unknown }; return key in defaults && typeof value === typeof defaults[key]; });
      if (!rows?.length) continue;
      await d.table(t).bulkPut(rows);
      counts[t] = rows.length;
    }
  });
  return { ok: true, counts };
}

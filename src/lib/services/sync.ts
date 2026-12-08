// Téléchargement des archives Chess.com vers IndexedDB. Un mois révolu déjà téléchargé n'est jamais redemandé.
import { fetchArchives, fetchMonth, isFrozen, checkUsername, type ApiOptions } from '../chesscom/api';
import { toGame, type Game } from '../chesscom/parse';
import type { BilanDb } from '../db';
import { bookInfo, type OpeningDb } from '../analysis/openings';
import { replay } from '../analysis/review';

/** Ouverture selon lichess-org/chess-openings (plus long préfixe connu), à défaut le nom donné par Chess.com. */
export function withOpening(g: Game, openings: OpeningDb | null): Game {
  if (!openings || g.initialFen || g.rules !== 'chess') return g;
  const op = bookInfo(openings, replay(g.sanMoves.slice(0, 36)).fens).opening;
  return op ? { ...g, eco: op.eco, openingName: op.name } : g;
}

export type SyncProgress = { done: number; total: number; month: string | null; waitingMs: number | null };
export type SyncResult = { months: number; fetched: number; skipped: number; newGames: number; rejected: number };

export async function syncUser(d: BilanDb, username: string, o: ApiOptions & { onProgress?: (p: SyncProgress) => void; now?: Date; openings?: OpeningDb | null } = {}): Promise<SyncResult> {
  const u = checkUsername(username);
  const now = o.now ?? new Date();
  const months = await fetchArchives(u, o);
  const res: SyncResult = { months: months.length, fetched: 0, skipped: 0, newGames: 0, rejected: 0 };
  let i = 0;
  for (const ym of months) {
    o.onProgress?.({ done: i, total: months.length, month: ym, waitingMs: null });
    const key = `${u}/${ym}`;
    const known = await d.archives.get(key);
    if (known?.frozen) { res.skipped++; i++; continue; }
    const { games, rejected } = await fetchMonth(u, ym, {
      ...o, onWait: (ms, a) => { o.onWait?.(ms, a); o.onProgress?.({ done: i, total: months.length, month: ym, waitingMs: ms }); },
    });
    const parsed = games.map((g) => withOpening(toGame(g, u), o.openings ?? null));
    await d.transaction('rw', d.games, d.archives, async () => {
      const existing = new Map((await d.games.bulkGet(parsed.map((g) => g.uuid))).filter((g): g is Game => !!g).map((g) => [g.uuid, g]));
      res.newGames += parsed.length - existing.size;
      // L'état d'analyse local est conservé lors d'un rafraîchissement du mois courant.
      await d.games.bulkPut(parsed.map((g) => ({ ...g, analysisStatus: existing.get(g.uuid)?.analysisStatus ?? g.analysisStatus })));
      await d.archives.put({ key, username: u, ym, fetchedAt: Date.now(), frozen: isFrozen(ym, now), gameCount: games.length, rejected });
    });
    res.fetched++; res.rejected += rejected; i++;
  }
  o.onProgress?.({ done: months.length, total: months.length, month: null, waitingMs: null });
  return res;
}

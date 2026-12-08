// Client de l'API publique Chess.com (https://www.chess.com/news/view/published-data-api).
// Requêtes séquentielles, sans en-tête personnalisé (la pré-requête CORS est refusée par l'API).
import { ArchivesSchema, ApiGameSchema, MonthSchema, USERNAME_RE, type ApiGame } from './schema';

const BASE = 'https://api.chess.com/pub/player/';

export class ApiError extends Error {
  constructor(message: string, public kind: 'notFound' | 'rateLimit' | 'network' | 'invalid' | 'http', public status?: number) {
    super(message); this.name = 'ApiError';
  }
}

type FetchLike = (url: string, init?: RequestInit) => Promise<Response>;
const sleep = (ms: number, signal?: AbortSignal) => new Promise<void>((ok, ko) => {
  const t = setTimeout(ok, ms);
  signal?.addEventListener('abort', () => { clearTimeout(t); ko(new DOMException('Aborted', 'AbortError')); }, { once: true });
});

export type ApiOptions = { fetch?: FetchLike; signal?: AbortSignal; onWait?: (ms: number, attempt: number) => void; maxAttempts?: number };

/** GET JSON avec gestion du 429 : Retry-After sinon 2/4/8 s… (max 60 s), 5 tentatives. */
export async function getJson(url: string, o: ApiOptions = {}): Promise<unknown> {
  const f = o.fetch ?? ((u, i) => fetch(u, i));
  const max = o.maxAttempts ?? 5;
  for (let attempt = 1; ; attempt++) {
    let res: Response;
    try { res = await f(url, { signal: o.signal }); }
    catch (e) {
      if ((e as Error).name === 'AbortError') throw e;
      if (attempt >= max) throw new ApiError('Réseau indisponible', 'network');
      await sleep(Math.min(60000, 2000 * 2 ** (attempt - 1)), o.signal); continue;
    }
    if (res.status === 429 || res.status >= 500) {
      if (attempt >= max) throw new ApiError(res.status === 429 ? 'Trop de requêtes, réessayez plus tard' : `Erreur serveur ${res.status}`, res.status === 429 ? 'rateLimit' : 'http', res.status);
      const ra = Number(res.headers.get('Retry-After'));
      const wait = Math.min(60000, Number.isFinite(ra) && ra > 0 ? ra * 1000 : 2000 * 2 ** (attempt - 1));
      o.onWait?.(wait, attempt);
      await sleep(wait, o.signal); continue;
    }
    if (res.status === 404 || res.status === 410) throw new ApiError('Pseudo introuvable', 'notFound', res.status);
    if (!res.ok) throw new ApiError(`Erreur HTTP ${res.status}`, 'http', res.status);
    try { return await res.json(); } catch { throw new ApiError('Réponse illisible', 'invalid'); }
  }
}

export function checkUsername(u: string): string {
  const t = u.trim();
  if (!USERNAME_RE.test(t)) throw new ApiError('Pseudo invalide (3 à 25 caractères : lettres, chiffres, _ ou -)', 'invalid');
  return t.toLowerCase();
}

/** Liste des mois « AAAA/MM » disponibles. */
export async function fetchArchives(username: string, o?: ApiOptions): Promise<string[]> {
  const u = checkUsername(username);
  const parsed = ArchivesSchema.safeParse(await getJson(`${BASE}${encodeURIComponent(u)}/games/archives`, o));
  if (!parsed.success) throw new ApiError('Format de la liste des archives inattendu', 'invalid');
  return parsed.data.archives
    .map((a) => /\/games\/(\d{4})\/(\d{2})$/.exec(a))
    .filter((m): m is RegExpExecArray => !!m)
    .map((m) => `${m[1]}/${m[2]}`);
}

export async function fetchMonth(username: string, ym: string, o?: ApiOptions): Promise<{ games: ApiGame[]; rejected: number }> {
  const u = checkUsername(username);
  if (!/^\d{4}\/\d{2}$/.test(ym)) throw new ApiError('Mois invalide', 'invalid');
  const parsed = MonthSchema.safeParse(await getJson(`${BASE}${encodeURIComponent(u)}/games/${ym}`, o));
  if (!parsed.success) throw new ApiError('Format du mois inattendu', 'invalid');
  const games: ApiGame[] = [];
  let rejected = 0;
  for (const g of parsed.data.games) {
    const r = ApiGameSchema.safeParse(g);
    if (r.success) games.push(r.data); else rejected++;
  }
  return { games, rejected };
}

/** Un mois est figé (jamais redemandé) s'il est strictement antérieur au mois courant UTC. */
export function isFrozen(ym: string, now = new Date()): boolean {
  const cur = `${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
  return ym < cur;
}

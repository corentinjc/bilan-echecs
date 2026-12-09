// Ouvertures par cadence et tranche d'Elo, indépendantes du profil : échantillon de la base ouverte Lichess (CC0),
// agrégé par scripts/build-elo-openings.mjs dans public/data/openings-elo.json. Validé à la lecture (Zod).
import { z } from 'zod';

const counts = z.tuple([z.number().int().nonnegative(), z.number().int().nonnegative(), z.number().int().nonnegative(), z.number().int().nonnegative()]);
const named = z.tuple([z.string()]).rest(z.number().int().nonnegative());
const opening = z.tuple([z.string(), z.string()]).rest(z.number().int().nonnegative());
const cell = z.object({
  n: z.number().int().nonnegative(), w: z.number().int().nonnegative(), d: z.number().int().nonnegative(), b: z.number().int().nonnegative(),
  families: z.array(named), openings: z.array(opening), first: z.array(named), two: z.array(named),
}).nullable();

export const SPEEDS = ['bullet', 'blitz', 'rapid'] as const;
export type Speed = (typeof SPEEDS)[number];

export const EloDataSchema = z.object({
  source: z.object({ url: z.string(), license: z.string(), month: z.string(), from: z.string(), to: z.string(), games: z.number() }),
  brackets: z.array(z.number()).min(1),
  speeds: z.object({ bullet: z.array(cell), blitz: z.array(cell), rapid: z.array(cell) }),
});
export type EloData = z.infer<typeof EloDataSchema>;

/** Ligne affichée : nom (et code ECO pour une variante), effectif et résultats du point de vue des Blancs. */
export type EloRow = { name: string; eco?: string; n: number; w: number; d: number; b: number };
export type EloView = 'families' | 'openings' | 'first' | 'two';

const toRow = (r: (string | number)[], withEco: boolean): EloRow => {
  const [name, ...rest] = r as [string, ...(string | number)[]];
  const eco = withEco ? String(rest.shift()) : undefined;
  const [n, w, d, b] = counts.parse(rest);
  return { name, eco, n, w, d, b };
};

export function rowsOf(data: EloData, speed: Speed, bracket: number, view: EloView): { total: EloRow | null; rows: EloRow[] } {
  const c = data.speeds[speed][bracket];
  if (!c) return { total: null, rows: [] };
  return { total: { name: 'Toutes', n: c.n, w: c.w, d: c.d, b: c.b }, rows: c[view].map((r) => toRow(r, view === 'openings')) };
}

/** Libellé d'une tranche : « < 1000 », « 1000–1199 », …, « ≥ 2500 ». */
export function bracketLabel(brackets: number[], k: number): string {
  const lo = brackets[k]!, hi = brackets[k + 1];
  if (k === 0) return `< ${hi}`;
  return hi === undefined ? `≥ ${lo}` : `${lo}–${hi - 1}`;
}

/** Score des Blancs (victoire = 1, nulle = ½). */
export const whiteScore = (r: Pick<EloRow, 'n' | 'w' | 'd'>) => (r.n ? (r.w + r.d / 2) / r.n : null);

export type EloSort = 'n' | 'win';

/**
 * Trie les lignes d'une tranche : par effectif (`n`), ou par taux de victoire du camp `side` (`win`). Dans ce
 * second cas, les lignes de moins de `minN` parties passent après les autres (taux trop fragile pour les
 * classer devant) ; à taux égal, la plus jouée d'abord. Ne trie que les lignes présentes dans le fichier, qui ne
 * garde que les plus jouées de chaque tranche.
 */
export function sortRows(rows: EloRow[], by: EloSort, side: 'w' | 'b' = 'w', minN = 0): EloRow[] {
  if (by === 'n') return [...rows].sort((a, b) => b.n - a.n);
  const rate = (r: EloRow) => (r.n ? r[side] / r.n : 0);
  return [...rows].sort((a, b) => Number(b.n >= minN) - Number(a.n >= minN) || rate(b) - rate(a) || b.n - a.n);
}

/**
 * Défense = famille dont le nom (partie avant « : ») contient « Defense » ou « Defence », d'après la nomenclature
 * des ouvertures de Lichess. Règle de nommage, pas de théorie : « Queen's Gambit Declined » ou « Englund Gambit »,
 * jouées par les Noirs, restent du côté des ouvertures.
 */
export const isDefense = (name: string) => /\bDefen[cs]e\b/i.test(name.split(':')[0]!);

export type MatrixRow = { name: string; cells: (EloRow | null)[]; total: number };

/**
 * Matrice ouverture × tranche pour une cadence : les `top` familles (ou premiers coups) les plus jouées toutes
 * tranches confondues (parmi celles que `keep` retient), avec leur ligne dans chaque tranche (null si absente du classement de la tranche).
 */
export function matrix(data: EloData, speed: Speed, view: Extract<EloView, 'families' | 'first'>, top = 12, keep: (name: string) => boolean = () => true): MatrixRow[] {
  const per = data.speeds[speed].map((_, k) => rowsOf(data, speed, k, view).rows.filter((r) => keep(r.name)));
  const totals = new Map<string, number>();
  for (const rows of per) for (const r of rows) totals.set(r.name, (totals.get(r.name) ?? 0) + r.n);
  return [...totals].sort((a, b) => b[1] - a[1]).slice(0, top)
    .map(([name, total]) => ({ name, total, cells: per.map((rows) => rows.find((r) => r.name === name) ?? null) }));
}

let cache: Promise<EloData> | null = null;
/** Charge et valide le fichier une seule fois par session. */
export function loadEloData(url = '/data/openings-elo.json'): Promise<EloData> {
  cache ??= fetch(url).then(async (r) => {
    if (!r.ok) throw new Error(`le serveur a répondu ${r.status}`);
    return EloDataSchema.parse(await r.json());
  }).catch((e: unknown) => { cache = null; throw e; });
  return cache;
}

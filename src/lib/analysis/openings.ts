// Base d'ouvertures lichess-org/chess-openings (CC0-1.0), indexée par EPD (transpositions incluses).
export type OpeningDb = { names: Map<string, { eco: string; name: string }>; book: Set<string> };
type Raw = { names: Record<string, [string, string]>; book: string[] };

export const epd = (fen: string) => fen.split(' ').slice(0, 4).join(' ');

export function buildOpeningDb(raw: Raw): OpeningDb {
  const names = new Map<string, { eco: string; name: string }>();
  for (const [k, [eco, name]] of Object.entries(raw.names)) names.set(k, { eco, name });
  const book = new Set(raw.book);
  for (const k of names.keys()) book.add(k);
  return { names, book };
}

let cached: Promise<OpeningDb> | null = null;
export function loadOpenings(): Promise<OpeningDb> {
  cached ??= import('../../data/openings.json').then((m) => buildOpeningDb((m.default ?? m) as unknown as Raw));
  return cached;
}

/**
 * @param fens positions de la partie (index 0 = départ).
 * @returns inBook[i] pour le coup i (1-indexé ; index 0 inutilisé) et l'ouverture la plus précise atteinte.
 */
export function bookInfo(db: OpeningDb, fens: string[]): { inBook: boolean[]; opening: { eco: string; name: string; ply: number } | null; openingAt: ({ eco: string; name: string } | null)[] } {
  const inBook: boolean[] = [false];
  const openingAt: ({ eco: string; name: string } | null)[] = [null];
  let still = true;
  let opening: { eco: string; name: string; ply: number } | null = null;
  for (let i = 1; i < fens.length; i++) {
    const k = epd(fens[i]!);
    still = still && db.book.has(k);
    inBook.push(still);
    if (still) { const n = db.names.get(k); if (n) opening = { ...n, ply: i }; }
    openingAt.push(opening ? { eco: opening.eco, name: opening.name } : null);
  }
  return { inBook, opening, openingAt };
}

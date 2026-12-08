// ApiGame → Game (enregistrement local). Pur, testé sur des parties réelles.
import type { ApiGame } from './schema';
import type { Color } from '../types';

export type Outcome = 'win' | 'draw' | 'loss' | 'aborted';
export type AnalysisStatus = 'none' | 'queued' | 'partial' | 'done' | 'stale';

export type Game = {
  uuid: string; url: string; username: string;
  endTime: number; utcStart: string | null;
  rules: string; rated: boolean;
  timeClass: string; timeControl: string;
  baseSec: number | null; incSec: number | null;
  myColor: Color;
  white: { username: string; rating: number; result: string };
  black: { username: string; rating: number; result: string };
  outcome: Outcome; endReason: string;
  eco: string | null; ecoUrl: string; openingName: string | null;
  initialFen: string | null;
  pgn: string; sanMoves: string[]; clocksMs: (number | null)[]; plies: number;
  chesscomAccuracy?: { white: number; black: number };
  analysisStatus: AnalysisStatus;
};

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const DRAWS = new Set(['agreed', 'repetition', 'stalemate', 'insufficient', '50move', 'timevsinsufficient']);

export function headers(pgn: string): Record<string, string> {
  const h: Record<string, string> = {};
  for (const m of pgn.matchAll(/^\[(\w+) "(.*)"\]$/gm)) h[m[1]!] = m[2]!;
  return h;
}

/** « 0:04:57.2 » → 297200 ms. */
export function clockToMs(s: string): number | null {
  const m = /^(\d+):(\d{1,2}):(\d{1,2}(?:\.\d+)?)$/.exec(s.trim());
  if (!m) return null;
  return Math.round((Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3])) * 1000);
}

/** Coups SAN et pendules, depuis le corps du PGN (Chess.com n'a pas de variantes). */
export function movesAndClocks(pgn: string): { sanMoves: string[]; clocksMs: (number | null)[] } {
  const body = pgn.replace(/^\[.*\]$/gm, '');
  const sanMoves: string[] = [], clocksMs: (number | null)[] = [];
  const re = /\{([^}]*)\}|(\d+\.(?:\.\.)?)|(1-0|0-1|1\/2-1\/2|\*)|(\$\d+)|([^\s{}]+)/g;
  for (const m of body.matchAll(re)) {
    if (m[1] !== undefined) {
      const clk = /\[%clk ([^\]]+)\]/.exec(m[1]);
      if (clk && clocksMs.length === sanMoves.length - 1) clocksMs.push(clockToMs(clk[1]!));
    } else if (m[5]) {
      while (clocksMs.length < sanMoves.length) clocksMs.push(null);
      sanMoves.push(m[5].replace(/[!?]+$/, ''));
    }
  }
  while (clocksMs.length < sanMoves.length) clocksMs.push(null);
  return { sanMoves, clocksMs };
}

export function parseTimeControl(tc: string): { baseSec: number | null; incSec: number | null } {
  const m = /^(\d+)(?:\+(\d+))?$/.exec(tc);
  if (!m) return { baseSec: null, incSec: null }; // « 1/86400 » : partie par correspondance
  return { baseSec: Number(m[1]), incSec: m[2] ? Number(m[2]) : 0 };
}

export function outcomeOf(mine: string, theirs: string): { outcome: Outcome; endReason: string } {
  if (mine === 'aborted' || theirs === 'aborted') return { outcome: 'aborted', endReason: 'aborted' };
  if (mine === 'win') return { outcome: 'win', endReason: theirs };
  if (DRAWS.has(mine)) return { outcome: 'draw', endReason: mine };
  return { outcome: 'loss', endReason: mine };
}

export function toGame(g: ApiGame, username: string): Game {
  const u = username.toLowerCase();
  const myColor: Color = g.white.username.toLowerCase() === u ? 'w' : 'b';
  const me = myColor === 'w' ? g.white : g.black, them = myColor === 'w' ? g.black : g.white;
  const h = headers(g.pgn);
  const { sanMoves, clocksMs } = movesAndClocks(g.pgn);
  const setup = h.FEN ?? g.initial_setup ?? null;
  const utcStart = h.UTCDate && h.UTCTime ? `${h.UTCDate.replace(/\./g, '-')}T${h.UTCTime}Z` : null;
  const ecoUrl = h.ECOUrl ?? g.eco ?? '';
  const slug = ecoUrl.split('/openings/')[1];
  return {
    uuid: g.uuid, url: g.url, username: u,
    endTime: g.end_time, utcStart,
    rules: g.rules, rated: g.rated,
    timeClass: g.time_class, timeControl: g.time_control,
    ...parseTimeControl(g.time_control),
    myColor,
    white: { username: g.white.username, rating: g.white.rating, result: g.white.result },
    black: { username: g.black.username, rating: g.black.rating, result: g.black.result },
    ...outcomeOf(me.result, them.result),
    eco: h.ECO ?? null, ecoUrl,
    openingName: slug ? decodeURIComponent(slug).replace(/-/g, ' ').replace(/\s*\.\.\.\s*/g, ' … ') : null,
    initialFen: setup && setup !== START ? setup : null,
    pgn: g.pgn, sanMoves, clocksMs, plies: sanMoves.length,
    ...(g.accuracies ? { chesscomAccuracy: g.accuracies } : {}),
    analysisStatus: 'none',
  };
}

/** Règle des parties spéciales (PROPOSITION §1). */
export const isVariant = (g: Pick<Game, 'rules'>) => g.rules !== 'chess';
export const inStats = (g: Pick<Game, 'rules' | 'outcome' | 'plies'>) => !isVariant(g) && g.outcome !== 'aborted' && g.plies > 0;
export const isAnalysable = (g: Pick<Game, 'rules' | 'plies'>) => !isVariant(g) && g.plies > 0;

// Analyse des lignes « info » du protocole UCI (sans effet de bord).
import type { EngineLine } from '../types';

export type InfoLine = { depth: number; multipv: number; cp: number | null; mate: number | null; pv: string[] };

export function parseInfo(line: string): InfoLine | null {
  if (!line.startsWith('info ') || !line.includes(' pv ') || !line.includes(' score ')) return null;
  if (/ (lowerbound|upperbound)/.test(line)) return null; // bornes de fenêtre : score non exact
  const depth = /\bdepth (\d+)/.exec(line);
  const score = /\bscore (cp|mate) (-?\d+)/.exec(line);
  if (!depth || !score) return null;
  const mpv = /\bmultipv (\d+)/.exec(line);
  const pv = line.slice(line.indexOf(' pv ') + 4).trim().split(/\s+/).filter((m) => /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(m));
  if (!pv.length) return null;
  const v = Number(score[2]);
  return { depth: Number(depth[1]), multipv: mpv ? Number(mpv[1]) : 1, cp: score[1] === 'cp' ? v : null, mate: score[1] === 'mate' ? v : null, pv };
}

/** Garde, pour chaque multipv, la ligne la plus profonde. */
export class LineCollector {
  private best = new Map<number, InfoLine>();
  push(line: string): void {
    const i = parseInfo(line);
    if (!i) return;
    const cur = this.best.get(i.multipv);
    if (!cur || i.depth >= cur.depth) this.best.set(i.multipv, i);
  }
  result(): EngineLine[] {
    return [...this.best.values()].sort((a, b) => a.multipv - b.multipv)
      .map((i) => ({ uci: i.pv, cp: i.cp, mate: i.mate, depth: i.depth }));
  }
}

export const parseBestMove = (line: string): string | null => {
  const m = /^bestmove (\S+)/.exec(line);
  return m && m[1] !== '(none)' ? m[1]! : null;
};

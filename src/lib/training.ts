// Entraînement sur mes positions à problème : une carte par (position, meilleur coup) où j'ai commis une erreur,
// une occasion manquée ou une gaffe, d'après la dernière analyse de chaque partie. Répétition espacée : SM-2 simplifié.
import { latestAnalyses, type BilanDb, type TrainingCard } from './db';
import { isError, normFen } from './stats/analysed';
import type { MoveReview } from './types';

export const MINUTE = 60_000;
export const DAY = 86_400_000;
export const SCHEDULE = { firstMs: DAY, secondMs: 3 * DAY, retryMs: 10 * MINUTE, easeStart: 2.5, easeMin: 1.3, easeMax: 2.8, easeUp: 0.1, easeDown: 0.2 } as const;

export type ErrorMove = Pick<MoveReview, 'ply' | 'color' | 'san' | 'fenBefore' | 'bestUci' | 'bestSan' | 'winBest' | 'loss' | 'category'> & { gameUuid: string; endTime: number };

export const cardKey = (fen: string, bestUci: string) => `${normFen(fen)}|${bestUci}`;

/**
 * Cartes à partir de mes erreurs. Une même position (FEN sans compteurs) avec le même meilleur coup ne fait qu'une
 * carte ; `errors` compte les parties distinctes. La carte pointe vers l'occurrence la plus récente.
 * La planification d'une carte existante est conservée.
 */
export function buildCards(errors: ErrorMove[], existing: Map<string, TrainingCard>, now: number): TrainingCard[] {
  const groups = new Map<string, { latest: ErrorMove; games: Set<string> }>();
  for (const m of errors) {
    if (!m.bestUci || !m.bestSan) continue;
    const key = cardKey(m.fenBefore, m.bestUci);
    const g = groups.get(key);
    if (!g) groups.set(key, { latest: m, games: new Set([m.gameUuid]) });
    else { g.games.add(m.gameUuid); if (m.endTime > g.latest.endTime) g.latest = m; }
  }
  return [...groups].map(([key, { latest: m, games }]) => {
    const old = existing.get(key);
    return {
      key, fen: m.fenBefore, bestUci: m.bestUci!, bestSan: m.bestSan!, playedSan: m.san,
      gameUuid: m.gameUuid, ply: m.ply, errors: games.size,
      color: m.color, category: m.category, winBest: m.winBest, gameLoss: m.loss,
      due: old?.due ?? now, interval: old?.interval ?? 0, ease: old?.ease ?? SCHEDULE.easeStart, reps: old?.reps ?? 0,
      ...(old?.lastResult ? { lastResult: old.lastResult } : {}),
    };
  });
}

/** Réussite : 1 jour, puis 3, puis intervalle × facilité. Échec : retour dans 10 minutes, facilité réduite. */
export function schedule(card: TrainingCard, ok: boolean, now: number): TrainingCard {
  if (!ok) {
    return { ...card, reps: 0, interval: 0, due: now + SCHEDULE.retryMs, ease: Math.max(SCHEDULE.easeMin, +(card.ease - SCHEDULE.easeDown).toFixed(2)), lastResult: 'ko' };
  }
  const reps = card.reps + 1;
  const interval = reps === 1 ? SCHEDULE.firstMs : reps === 2 ? SCHEDULE.secondMs : Math.round(Math.max(card.interval, SCHEDULE.secondMs) * card.ease);
  return { ...card, reps, interval, due: now + interval, ease: Math.min(SCHEDULE.easeMax, +(card.ease + SCHEDULE.easeUp).toFixed(2)), lastResult: 'ok' };
}

/** Cartes dues : positions récurrentes d'abord, puis les plus en retard. */
export function dueCards(cards: TrainingCard[], now: number): TrainingCard[] {
  return cards.filter((c) => c.due <= now).sort((a, b) => b.errors - a.errors || a.due - b.due || a.key.localeCompare(b.key));
}

/**
 * Recalcule le paquet de `username` depuis les dernières analyses. Les cartes de ses parties qui ne correspondent
 * plus à une erreur (partie réanalysée) sont retirées ; celles des autres pseudos ne sont pas touchées.
 */
export async function syncTraining(d: BilanDb, username: string, now = Date.now()): Promise<number> {
  const games = await d.games.where('username').equals(username).toArray();
  const analyses = await latestAnalyses(d);
  const errors: ErrorMove[] = [];
  const mine = new Set<string>();
  for (const g of games) {
    mine.add(g.uuid);
    const a = analyses.get(g.uuid);
    if (!a) continue;
    const moves = await d.moves.where('[gameUuid+settingsHash]').equals([g.uuid, a.settingsHash]).toArray();
    for (const m of moves) if (m.color === g.myColor && isError(m)) errors.push({ ...m, gameUuid: g.uuid, endTime: g.endTime });
  }
  await d.transaction('rw', d.training, async () => {
    const all = await d.training.toArray();
    const cards = buildCards(errors, new Map(all.map((c) => [c.key, c])), now);
    const keep = new Set(cards.map((c) => c.key));
    const stale = all.filter((c) => mine.has(c.gameUuid) && !keep.has(c.key)).map((c) => c.key);
    if (stale.length) await d.training.bulkDelete(stale);
    await d.training.bulkPut(cards);
  });
  return errors.length;
}

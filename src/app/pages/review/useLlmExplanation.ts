// Option Claude (désactivée par défaut) : reformulation des explications des coups clés.
// Cache local par (FEN, coup, modèle + notation), rejets compris, pour ne jamais payer deux fois la même demande.
// La réponse est revérifiée ici avec le même validateur que le serveur.
import { useEffect, useState } from 'react';
import { db, type ExplanationRow } from '../../../lib/db';
import { useLive } from '../../hooks';
import type { Category, MoveReview } from '../../../lib/types';
import type { Notation } from '../../../lib/notation';
import { shortText, whyText } from '../../../lib/explain/templates';
import { LLM_MODEL, checkExplanation, type ExplainInput, type ExplainResponse } from '../../../lib/explain/llm';

/** Coups clés seulement (hypothèse de coût de PROPOSITION.md §6). */
export const LLM_CATEGORIES: Category[] = ['brilliant', 'great', 'miss', 'mistake', 'blunder'];
const MAX_LINE = 16;

export const llmSource = (n: Notation) => `llm:${LLM_MODEL}:${n}`;

export function llmInput(m: MoveReview, n: Notation): ExplainInput {
  const f = m.facts;
  return {
    fen: m.fenBefore, move: m.san, notation: n, category: m.category, phase: m.phase,
    winBefore: m.winBefore, winPlayed: m.winPlayed,
    facts: {
      ...f, hanging: f.hanging.slice(0, 16), motifs: f.motifs.slice(0, 12),
      bestLine: f.bestLine.slice(0, MAX_LINE), refutation: f.refutation.slice(0, MAX_LINE),
      mate: f.mate ? { ...f.mate, line: f.mate.line.slice(0, MAX_LINE) } : undefined,
    },
    factsText: [shortText(m, n), ...whyText(m, n)].slice(0, 30),
  };
}

export type LlmState =
  | { status: 'off' }
  | { status: 'loading' }
  | { status: 'ok'; short: string; why: string[]; costUsd: number }
  | { status: 'rejected'; reason: string }
  | { status: 'error'; message: string };

const inflight = new Map<string, Promise<void>>();

async function request(m: MoveReview, n: Notation): Promise<void> {
  const res = await fetch('/api/explain', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(llmInput(m, n)) });
  if (res.status === 503) throw new Error('aucune clé API configurée sur le serveur');
  if (res.status === 429) throw new Error('trop de demandes, réessayez dans quelques minutes');
  if (!res.ok) throw new Error(`le serveur a répondu ${res.status}`);
  const r = (await res.json()) as ExplainResponse;
  const row: ExplanationRow = { fen: m.fenBefore, uci: m.uci, source: llmSource(n), short: '', why: [], createdAt: Date.now(), costUsd: Number(r.costUsd) || 0 };
  if (r.status === 'ok') { row.short = r.short; row.why = r.why; } else row.rejected = r.reason || 'rejet';
  await db.explanations.put(row);
}

export function useLlmExplanation(move: MoveReview | null, n: Notation, enabled: boolean): LlmState {
  const active = enabled && !!move && LLM_CATEGORIES.includes(move.category);
  const key = active ? `${move.fenBefore}|${move.uci}|${llmSource(n)}` : '';
  const row = useLive(() => (active ? db.explanations.get([move.fenBefore, move.uci, llmSource(n)]) : Promise.resolve(undefined)), [key], undefined);
  const [error, setError] = useState<{ key: string; message: string } | null>(null);

  useEffect(() => {
    if (!active || row !== undefined) return;
    let alive = true;
    void db.explanations.get([move.fenBefore, move.uci, llmSource(n)]).then((cached) => {
      if (cached || !alive) return;
      let p = inflight.get(key);
      if (!p) { p = request(move, n).finally(() => inflight.delete(key)); inflight.set(key, p); }
      p.catch((e: unknown) => { if (alive) setError({ key, message: e instanceof Error ? e.message : String(e) }); });
    });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, row]);

  if (!active) return { status: 'off' };
  if (row) {
    if (row.rejected) return { status: 'rejected', reason: row.rejected };
    const c = checkExplanation({ short: row.short, why: row.why }, llmInput(move, n));
    return c.ok ? { status: 'ok', ...c.value, costUsd: row.costUsd ?? 0 } : { status: 'rejected', reason: c.reason };
  }
  if (error?.key === key) return { status: 'error', message: error.message };
  return { status: 'loading' };
}

/** Coût total des explications Claude en cache pour les coups d'une partie (dollars). */
export function useGameLlmCost(moves: MoveReview[] | undefined, n: Notation): number {
  const keys = (moves ?? []).map((m) => [m.fenBefore, m.uci, llmSource(n)] as [string, string, string]);
  return useLive(async () => {
    if (!keys.length) return 0;
    const rows = await db.explanations.bulkGet(keys);
    return rows.reduce((s, r) => s + (r?.costUsd ?? 0), 0);
  }, [keys.length, keys[0]?.[0], n], 0);
}

// Explication par IA, à la demande, avec la clé de l'utilisateur (voir `aiConfig.ts`).
// Seules les réponses acceptées par le validateur sont gardées, par (FEN, coup, fournisseur, modèle, notation) :
// une même demande n'est jamais payée deux fois. Une réponse gardée est revérifiée à chaque affichage.
import { useCallback, useState } from 'react';
import { db } from '../../../lib/db';
import { useLive } from '../../hooks';
import { useAiConfig } from '../../aiConfig';
import type { MoveReview } from '../../../lib/types';
import type { Notation } from '../../../lib/notation';
import { shortText, whyText } from '../../../lib/explain/templates';
import { SYSTEM_PROMPT, buildUserMessage, checkExplanation, parseModelJson, type ExplainInput } from '../../../lib/explain/llm';
import { callModel, missing, presetOf, type AiConfig } from '../../../lib/explain/providers';

const MAX_LINE = 16;

export function aiInput(m: MoveReview, n: Notation): ExplainInput {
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

export const aiSource = (c: AiConfig, n: Notation) => `ai:${c.provider}:${c.model.trim()}:${n}`;

export type AiState =
  | { status: 'off' } // aucune IA connectée
  | { status: 'idle'; label: string }
  | { status: 'loading'; label: string }
  | { status: 'ok'; label: string; short: string; why: string[] }
  | { status: 'rejected'; label: string; reason: string }
  | { status: 'error'; label: string; message: string };

export type AiExplanation = AiState & { request: () => void };

const inflight = new Map<string, Promise<void>>();
class RejectedError extends Error {}

async function ask(c: AiConfig, m: MoveReview, n: Notation): Promise<void> {
  const input = aiInput(m, n);
  const text = await callModel(c, SYSTEM_PROMPT, buildUserMessage(input));
  const check = checkExplanation(parseModelJson(text), input);
  if (!check.ok) throw new RejectedError(check.reason);
  await db.explanations.put({ fen: m.fenBefore, uci: m.uci, source: aiSource(c, n), short: check.value.short, why: check.value.why, createdAt: Date.now() });
}

export function useAiExplanation(move: MoveReview | null, n: Notation): AiExplanation {
  const config = useAiConfig();
  const ready = !!config && !missing(config);
  const key = ready && move ? `${move.fenBefore}|${move.uci}|${aiSource(config, n)}` : '';
  const row = useLive(() => (key ? db.explanations.get([move!.fenBefore, move!.uci, aiSource(config!, n)]) : Promise.resolve(undefined)), [key], undefined);
  const [run, setRun] = useState<{ key: string; status: 'loading' | 'rejected' | 'error'; message?: string } | null>(null);

  const request = useCallback(() => {
    if (!key || !config || !move) return;
    setRun({ key, status: 'loading' });
    let p = inflight.get(key);
    if (!p) { p = ask(config, move, n).finally(() => inflight.delete(key)); inflight.set(key, p); }
    p.then(() => setRun((r) => (r?.key === key ? null : r)), (e: unknown) => setRun((r) => (r?.key !== key ? r
      : e instanceof RejectedError ? { key, status: 'rejected', message: e.message }
      : { key, status: 'error', message: e instanceof Error ? e.message : String(e) })));
  }, [key, config, move, n]);

  if (!ready || !move) return { status: 'off', request };
  const label = `${presetOf(config.provider).label.replace(/ \(.*\)$/, '')} · ${config.model.trim()}`;
  if (row) {
    const c = checkExplanation({ short: row.short, why: row.why }, aiInput(move, n));
    return c.ok ? { status: 'ok', label, ...c.value, request } : { status: 'rejected', label, reason: c.reason, request };
  }
  if (run?.key === key) {
    if (run.status === 'loading') return { status: 'loading', label, request };
    if (run.status === 'rejected') return { status: 'rejected', label, reason: run.message ?? 'rejet', request };
    return { status: 'error', label, message: run.message ?? 'erreur', request };
  }
  return { status: 'idle', label, request };
}

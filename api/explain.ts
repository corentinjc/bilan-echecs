// Fonction Vercel : reformulation facultative d'une explication par Claude.
// La clé ANTHROPIC_API_KEY vit uniquement dans les variables d'environnement Vercel. Sans clé : 503.
// Entrée validée par Zod ; sortie JSON structurée, puis vérifiée (coups, cases, pièces) avant d'être renvoyée.
import Anthropic from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import {
  ExplainInputSchema, ExplainOutputSchema, LLM_MAX_TOKENS, LLM_MODEL, SYSTEM_PROMPT,
  buildUserMessage, checkExplanation, costOf, type ExplainResponse,
} from '../src/lib/explain/llm.js';

const MAX_BODY = 20_000;
/**
 * Garde-fous de coût, sans compte utilisateur (le site n'en a pas) : limites en mémoire par instance, donc
 * approximatives. La protection forte reste une règle de limitation du pare-feu Vercel et un plafond de dépense
 * dans la console Anthropic (voir README).
 */
const PER_IP = { max: 20, windowMs: 10 * 60_000 };
const PER_INSTANCE = { max: 200, windowMs: 60 * 60_000 };
const hits = new Map<string, number[]>();

function allow(key: string, limit: { max: number; windowMs: number }, now: number): boolean {
  const recent = (hits.get(key) ?? []).filter((t) => now - t < limit.windowMs);
  if (recent.length >= limit.max) { hits.set(key, recent); return false; }
  recent.push(now);
  hits.set(key, recent);
  return true;
}

/** Borne la mémoire : retire les IP sans appel récent, jamais le compteur de l'instance. */
function prune(now: number) {
  for (const [key, times] of hits) if (key !== 'instance' && times.every((t) => now - t >= PER_IP.windowMs)) hits.delete(key);
  for (const key of hits.keys()) { if (hits.size <= 5000) break; if (key !== 'instance') hits.delete(key); }
}

function clientIp(request: Request): string {
  return request.headers.get('x-real-ip') ?? request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'inconnu';
}

const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });

export default {
  async fetch(request: Request): Promise<Response> {
    if (request.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);
    // Appel réservé au site lui-même : en-tête Origin obligatoire et de même hôte (les navigateurs l'envoient sur POST).
    const origin = request.headers.get('origin');
    let sameHost = false;
    try { sameHost = !!origin && new URL(origin).host === new URL(request.url).host; } catch { sameHost = false; }
    const site = request.headers.get('sec-fetch-site');
    if (!sameHost || (site && site !== 'same-origin')) return json({ error: 'forbidden' }, 403);

    const raw = await request.text();
    if (raw.length > MAX_BODY) return json({ error: 'too_large' }, 413);
    let body: unknown;
    try { body = JSON.parse(raw); } catch { return json({ error: 'bad_json' }, 400); }
    const input = ExplainInputSchema.safeParse(body);
    if (!input.success) return json({ error: 'bad_input' }, 400);

    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) return json({ error: 'no_key' }, 503);
    const now = Date.now();
    if (hits.size > 5000) prune(now);
    if (!allow(`ip:${clientIp(request)}`, PER_IP, now) || !allow('instance', PER_INSTANCE, now)) return json({ error: 'rate_limited' }, 429);

    const client = new Anthropic({ apiKey, maxRetries: 1, timeout: 60_000 });
    try {
      const res = await client.messages.parse({
        model: LLM_MODEL,
        max_tokens: LLM_MAX_TOKENS,
        system: SYSTEM_PROMPT,
        messages: [{ role: 'user', content: buildUserMessage(input.data) }],
        output_config: { effort: 'low', format: zodOutputFormat(ExplainOutputSchema) },
      });
      const costUsd = costOf(res.usage);
      let out: ExplainResponse;
      if (res.stop_reason === 'refusal') out = { status: 'rejected', model: LLM_MODEL, reason: 'refus du modèle', costUsd };
      else if (!res.parsed_output) out = { status: 'rejected', model: LLM_MODEL, reason: 'réponse mal formée', costUsd };
      else {
        const c = checkExplanation(res.parsed_output, input.data);
        out = c.ok ? { status: 'ok', model: LLM_MODEL, ...c.value, costUsd } : { status: 'rejected', model: LLM_MODEL, reason: c.reason, costUsd };
      }
      return json(out);
    } catch (e) {
      const status = e instanceof Anthropic.APIError ? e.status ?? 502 : 502;
      return json({ error: 'upstream', status }, 502);
    }
  },
};

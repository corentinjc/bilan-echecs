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
const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });

export default {
  async fetch(request: Request): Promise<Response> {
    if (request.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);
    // Appel réservé au site lui-même (même origine).
    const origin = request.headers.get('origin');
    if (origin && new URL(origin).host !== new URL(request.url).host) return json({ error: 'forbidden' }, 403);

    const raw = await request.text();
    if (raw.length > MAX_BODY) return json({ error: 'too_large' }, 413);
    let body: unknown;
    try { body = JSON.parse(raw); } catch { return json({ error: 'bad_json' }, 400); }
    const input = ExplainInputSchema.safeParse(body);
    if (!input.success) return json({ error: 'bad_input' }, 400);

    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) return json({ error: 'no_key' }, 503);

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

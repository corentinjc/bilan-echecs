// Explications par IA avec la clé de l'utilisateur : fournisseurs et appel direct depuis le navigateur.
// La clé ne passe jamais par le serveur du site : la requête part du navigateur vers le fournisseur choisi.

export type Protocol = 'anthropic' | 'openai';
export type Preset = { id: string; label: string; protocol: Protocol; baseUrl: string; local?: boolean; model?: string };

/** Fournisseurs proposés. « Autre » accepte tout service qui suit l'API de chat d'OpenAI (`/chat/completions`). */
export const PRESETS: Preset[] = [
  { id: 'anthropic', label: 'Anthropic (Claude)', protocol: 'anthropic', baseUrl: 'https://api.anthropic.com/v1', model: 'claude-haiku-5-5' },
  { id: 'openai', label: 'OpenAI', protocol: 'openai', baseUrl: 'https://api.openai.com/v1' },
  { id: 'google', label: 'Google Gemini', protocol: 'openai', baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai' },
  { id: 'mistral', label: 'Mistral AI', protocol: 'openai', baseUrl: 'https://api.mistral.ai/v1' },
  { id: 'openrouter', label: 'OpenRouter (nombreux modèles)', protocol: 'openai', baseUrl: 'https://openrouter.ai/api/v1' },
  { id: 'groq', label: 'Groq', protocol: 'openai', baseUrl: 'https://api.groq.com/openai/v1' },
  { id: 'ollama', label: 'Ollama (sur cet ordinateur)', protocol: 'openai', baseUrl: 'http://localhost:11434/v1', local: true },
  { id: 'lmstudio', label: 'LM Studio (sur cet ordinateur)', protocol: 'openai', baseUrl: 'http://localhost:1234/v1', local: true },
  { id: 'custom', label: 'Autre service compatible OpenAI', protocol: 'openai', baseUrl: '', local: true },
];

export const presetOf = (id: string): Preset => PRESETS.find((p) => p.id === id) ?? PRESETS[PRESETS.length - 1]!;

export type AiConfig = { provider: string; baseUrl: string; apiKey: string; model: string; remember: boolean };

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

/** Adresse de l'API : https, ou http vers cet ordinateur seulement ; jamais d'identifiants dans l'adresse. */
export function checkBaseUrl(raw: string): { ok: true; url: string } | { ok: false; reason: string } {
  let u: URL;
  try { u = new URL(raw.trim()); } catch { return { ok: false, reason: 'adresse invalide' }; }
  if (u.username || u.password) return { ok: false, reason: "pas d'identifiants dans l'adresse" };
  if (u.protocol !== 'https:' && !(u.protocol === 'http:' && LOCAL_HOSTS.has(u.hostname))) return { ok: false, reason: 'https obligatoire (http seulement vers cet ordinateur)' };
  if (u.search || u.hash) return { ok: false, reason: "l'adresse ne doit contenir ni « ? » ni « # »" };
  return { ok: true, url: u.href.replace(/\/+$/, '') };
}

/** Ce qui manque pour appeler le fournisseur, ou null si la configuration est complète. */
export function missing(c: AiConfig): string | null {
  const b = checkBaseUrl(c.baseUrl);
  if (!b.ok) return b.reason;
  if (!presetOf(c.provider).local && !c.apiKey.trim()) return 'clé API manquante';
  if (!c.model.trim()) return 'modèle manquant';
  return null;
}

function headers(c: AiConfig, protocol: Protocol): Record<string, string> {
  const key = c.apiKey.trim();
  if (protocol === 'anthropic')
    return { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' };
  return { 'content-type': 'application/json', ...(key ? { authorization: `Bearer ${key}` } : {}) };
}

async function send(url: string, init: RequestInit, signal?: AbortSignal): Promise<unknown> {
  const timeout = AbortSignal.timeout(90_000);
  let res: Response;
  try { res = await fetch(url, { ...init, signal: signal ? AbortSignal.any([signal, timeout]) : timeout, credentials: 'omit', referrerPolicy: 'no-referrer' }); }
  catch (e) {
    if (e instanceof DOMException && e.name === 'TimeoutError') throw new Error('le fournisseur ne répond pas');
    throw new Error("connexion impossible (réseau, ou service qui refuse les appels depuis un navigateur)");
  }
  const body: unknown = await res.json().catch(() => null);
  if (res.ok) return body;
  const detail = (body as { error?: { message?: unknown } } | null)?.error?.message;
  const msg = typeof detail === 'string' ? ` : ${detail.slice(0, 160)}` : '';
  if (res.status === 401 || res.status === 403) throw new Error(`clé refusée par le fournisseur${msg}`);
  if (res.status === 404) throw new Error(`modèle ou adresse introuvable${msg}`);
  if (res.status === 429) throw new Error(`limite du fournisseur atteinte${msg}`);
  throw new Error(`le fournisseur a répondu ${res.status}${msg}`);
}

/** Envoie un message et renvoie le texte de la réponse. */
export async function callModel(c: AiConfig, system: string, user: string, signal?: AbortSignal): Promise<string> {
  const p = presetOf(c.provider), base = c.baseUrl.trim().replace(/\/+$/, ''), model = c.model.trim();
  if (p.protocol === 'anthropic') {
    const r = await send(`${base}/messages`, {
      method: 'POST', headers: headers(c, 'anthropic'),
      body: JSON.stringify({ model, max_tokens: 2000, system, messages: [{ role: 'user', content: user }] }),
    }, signal) as { content?: { type: string; text?: string }[] };
    return (r?.content ?? []).filter((b) => b.type === 'text').map((b) => b.text ?? '').join('');
  }
  const r = await send(`${base}/chat/completions`, {
    method: 'POST', headers: headers(c, 'openai'),
    body: JSON.stringify({ model, messages: [{ role: 'system', content: system }, { role: 'user', content: user }] }),
  }, signal) as { choices?: { message?: { content?: unknown } }[] };
  const content = r?.choices?.[0]?.message?.content;
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) return content.map((b: { text?: unknown }) => (typeof b?.text === 'string' ? b.text : '')).join('');
  return '';
}

/** Modèles proposés par le fournisseur (`GET /models`), triés. */
export async function listModels(c: AiConfig): Promise<string[]> {
  const p = presetOf(c.provider), base = c.baseUrl.trim().replace(/\/+$/, '');
  const r = await send(`${base}/models`, { method: 'GET', headers: headers(c, p.protocol) }) as { data?: { id?: unknown }[] };
  return (r?.data ?? []).map((m) => m.id).filter((id): id is string => typeof id === 'string').sort().slice(0, 500);
}

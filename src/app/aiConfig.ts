// Configuration de l'IA de l'utilisateur (fournisseur, adresse, modèle, clé).
// Hors de la base Dexie, donc jamais dans l'export : sessionStorage par défaut (oubliée à la fermeture de l'onglet),
// localStorage seulement si l'utilisateur coche « garder la clé sur cet appareil ».
import { useSyncExternalStore } from 'react';
import { presetOf, type AiConfig } from '../lib/explain/providers';

const KEY = 'ai-config';
const listeners = new Set<() => void>();
let cache: { raw: string | null; value: AiConfig | null } = { raw: null, value: null };

function read(store: () => Storage): string | null { try { return store().getItem(KEY); } catch { return null; } }
function write(store: () => Storage, v: string | null) {
  try { if (v === null) store().removeItem(KEY); else store().setItem(KEY, v); } catch { /* stockage indisponible */ }
}
const session = () => sessionStorage, local = () => localStorage;

function parse(raw: string | null): AiConfig | null {
  if (!raw) return null;
  try {
    const o = JSON.parse(raw) as Partial<AiConfig>;
    const s = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '');
    const provider = presetOf(s(o.provider, 40)).id;
    return { provider, baseUrl: s(o.baseUrl, 300), apiKey: s(o.apiKey, 500), model: s(o.model, 200), remember: o.remember === true };
  } catch { return null; }
}

export function getAiConfig(): AiConfig | null {
  const raw = read(session) ?? read(local);
  if (raw !== cache.raw) cache = { raw, value: parse(raw) };
  return cache.value;
}

const notify = () => listeners.forEach((f) => f());

export function saveAiConfig(c: AiConfig) {
  const raw = JSON.stringify(c);
  if (c.remember) { write(local, raw); write(session, null); } else { write(session, raw); write(local, null); }
  notify();
}

export function clearAiConfig() { write(session, null); write(local, null); notify(); }

function subscribe(f: () => void) {
  listeners.add(f);
  const onStorage = (e: StorageEvent) => { if (e.key === KEY || e.key === null) f(); };
  window.addEventListener('storage', onStorage);
  return () => { listeners.delete(f); window.removeEventListener('storage', onStorage); };
}

export function useAiConfig(): AiConfig | null {
  return useSyncExternalStore(subscribe, getAiConfig, () => null);
}

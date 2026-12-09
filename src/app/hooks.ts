import { useEffect, useState, useSyncExternalStore } from 'react';
import { liveQuery } from 'dexie';

/** Requête Dexie réactive (se met à jour quand les tables lues changent). */
export function useLive<T>(fn: () => Promise<T>, deps: unknown[], initial: T): T {
  const [v, setV] = useState<T>(initial);
  useEffect(() => {
    const sub = liveQuery(fn).subscribe({ next: setV, error: (e) => console.error(e) });
    return () => sub.unsubscribe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return v;
}

/** Onglets des statistiques et leur segment d'URL (#/stats, #/stats/ouvertures, #/stats/details). */
export const STATS_TABS = [
  { tab: 'summary', slug: '', label: 'Résumé' },
  { tab: 'openings', slug: 'ouvertures', label: 'Ouvertures' },
  { tab: 'details', slug: 'details', label: 'Détails' },
] as const;
export type StatsTab = (typeof STATS_TABS)[number]['tab'];
export const statsHref = (tab: StatsTab) => { const slug = STATS_TABS.find((t) => t.tab === tab)!.slug; return slug ? `#/stats/${slug}` : '#/stats'; };

export type Route =
  | { name: 'home' }
  | { name: 'review'; uuid: string; ply: number | null }
  | { name: 'stats'; tab: StatsTab }
  | { name: 'levels' }
  | { name: 'training' }
  | { name: 'settings' }
  | { name: 'about' };

export function parseHash(h: string): Route {
  const [path, query] = h.replace(/^#/, '').split('?');
  const parts = (path ?? '').split('/').filter(Boolean);
  const q = new URLSearchParams(query ?? '');
  switch (parts[0]) {
    case 'partie': {
      const ply = q.get('coup');
      return parts[1] ? { name: 'review', uuid: decodeURIComponent(parts[1]), ply: ply !== null && /^\d+$/.test(ply) ? Number(ply) : null } : { name: 'home' };
    }
    case 'stats': return { name: 'stats', tab: STATS_TABS.find((t) => t.slug && t.slug === parts[1])?.tab ?? 'summary' };
    case 'niveaux': return { name: 'levels' };
    case 'entrainement': return { name: 'training' };
    case 'reglages': return { name: 'settings' };
    case 'apropos': return { name: 'about' };
    default: return { name: 'home' };
  }
}

export const reviewHref = (uuid: string, ply?: number) => `#/partie/${encodeURIComponent(uuid)}${ply !== undefined ? `?coup=${ply}` : ''}`;

const subscribeHash = (cb: () => void) => { window.addEventListener('hashchange', cb); return () => window.removeEventListener('hashchange', cb); };
export function useRoute(): Route {
  const h = useSyncExternalStore(subscribeHash, () => location.hash, () => '');
  return parseHash(h);
}

export function useMediaQuery(q: string): boolean {
  const sub = (cb: () => void) => { const m = matchMedia(q); m.addEventListener('change', cb); return () => m.removeEventListener('change', cb); };
  return useSyncExternalStore(sub, () => matchMedia(q).matches, () => false);
}

/** Fait défiler la page pour que `el` commence juste sous l'en-tête collant (dont la hauteur varie sur mobile). */
export function scrollBelowHeader(el: Element | null | undefined) {
  if (!el) return;
  // Le menu ne colle en haut que sur mobile (barre horizontale) ; sur ordinateur, il est à gauche.
  const bar = document.querySelector('.sidebar')?.getBoundingClientRect();
  const head = bar && bar.width >= window.innerWidth - 1 ? bar.height : 0;
  window.scrollTo({ top: Math.max(0, el.getBoundingClientRect().top + window.scrollY - head - 8) });
}

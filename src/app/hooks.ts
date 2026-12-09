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

/**
 * Onglets et sous-onglets des statistiques, avec leur segment d'URL : #/stats/<onglet>/<sous-onglet>.
 * Le premier sous-onglet de chaque onglet n'a pas de segment (#/stats, #/stats/ouvertures, #/stats/details).
 */
export const STATS_TABS = [
  { tab: 'summary', slug: 'resume', label: 'Résumé', subs: [
    { sub: 'overview', slug: '', label: "Vue d'ensemble" },
    { sub: 'insights', slug: 'enseignements', label: 'Enseignements' },
    { sub: 'rating', slug: 'classement', label: 'Classement' },
  ] },
  { tab: 'openings', slug: 'ouvertures', label: 'Ouvertures', subs: [
    { sub: 'explorer', slug: '', label: 'Explorateur' },
    { sub: 'weak', slug: 'a-travailler', label: 'À travailler' },
    { sub: 'families', slug: 'par-ouverture', label: 'Par ouverture' },
    { sub: 'errors', slug: 'erreurs', label: "Erreurs d'ouverture" },
  ] },
  { tab: 'details', slug: 'details', label: 'Détails', subs: [
    { sub: 'results', slug: '', label: 'Résultats' },
    { sub: 'endings', slug: 'fins', label: 'Fins de partie' },
    { sub: 'accuracy', slug: 'precision', label: 'Précision' },
    { sub: 'mistakes', slug: 'erreurs', label: 'Erreurs' },
    { sub: 'time', slug: 'temps', label: 'Temps' },
    { sub: 'conversion', slug: 'conversion', label: 'Conversion' },
  ] },
] as const;
export type StatsTab = (typeof STATS_TABS)[number]['tab'];
export type StatsSub = (typeof STATS_TABS)[number]['subs'][number]['sub'];
type SubDef = { sub: StatsSub; slug: string; label: string };
export const subsOf = (tab: StatsTab): readonly SubDef[] => STATS_TABS.find((t) => t.tab === tab)!.subs;

export function statsHref(tab: StatsTab, sub?: StatsSub): string {
  const t = STATS_TABS.find((x) => x.tab === tab)!;
  const s = subsOf(tab).find((x) => x.sub === sub);
  if (s?.slug) return `#/stats/${t.slug}/${s.slug}`;
  return tab === 'summary' ? '#/stats' : `#/stats/${t.slug}`;
}

function parseStats(tabSlug?: string, subSlug?: string): { name: 'stats'; tab: StatsTab; sub: StatsSub } {
  const t = STATS_TABS.find((x) => x.slug === tabSlug) ?? STATS_TABS[0];
  const subs = subsOf(t.tab);
  return { name: 'stats', tab: t.tab, sub: (subs.find((x) => x.slug && x.slug === subSlug) ?? subs[0]!).sub };
}

export type Route =
  | { name: 'home' }
  | { name: 'review'; uuid: string; ply: number | null }
  | { name: 'stats'; tab: StatsTab; sub: StatsSub }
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
    case 'stats': return parseStats(parts[1], parts[2]);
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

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
 * Rubriques des statistiques, une seule rangée en haut de page : #/stats/<rubrique>. La vue d'ensemble n'a pas de
 * segment (#/stats). Les ouvertures ont leurs propres vues : #/stats/ouvertures/<vue>.
 */
export const STATS_SECTIONS = [
  { sub: 'overview', slug: '', label: "Vue d'ensemble" },
  { sub: 'rating', slug: 'classement', label: 'Classement' },
  { sub: 'openings', slug: 'ouvertures', label: 'Ouvertures' },
  { sub: 'tactics', slug: 'tactique', label: 'Tactique' },
  { sub: 'accuracy', slug: 'precision', label: 'Précision' },
  { sub: 'endings', slug: 'fins', label: 'Fins de partie' },
  { sub: 'time', slug: 'temps', label: 'Temps' },
  { sub: 'results', slug: 'resultats', label: 'Résultats' },
  { sub: 'insights', slug: 'enseignements', label: 'Enseignements' },
] as const;
export type StatsSub = (typeof STATS_SECTIONS)[number]['sub'];

export const OPENING_VIEWS = [
  { view: 'explorer', slug: '', label: 'Explorateur' },
  { view: 'weak', slug: 'a-travailler', label: 'À travailler' },
  { view: 'families', slug: 'par-ouverture', label: 'Par ouverture' },
  { view: 'errors', slug: 'erreurs', label: "Erreurs d'ouverture" },
] as const;
export type OpeningView = (typeof OPENING_VIEWS)[number]['view'];

export function statsHref(sub: StatsSub, view?: OpeningView): string {
  const s = STATS_SECTIONS.find((x) => x.sub === sub)!;
  if (!s.slug) return '#/stats';
  const v = sub === 'openings' ? OPENING_VIEWS.find((x) => x.view === view) : undefined;
  return v?.slug ? `#/stats/${s.slug}/${v.slug}` : `#/stats/${s.slug}`;
}

// Adresses de la version à onglets (#/stats/resume/…, #/stats/details/…) : renvoyées vers la rubrique équivalente.
const LEGACY: Record<string, Record<string, StatsSub>> = {
  resume: { '': 'overview', enseignements: 'insights', classement: 'rating' },
  details: { '': 'results', fins: 'endings', precision: 'accuracy', erreurs: 'tactics', temps: 'time', conversion: 'endings' },
};

type StatsRoute = { name: 'stats'; sub: StatsSub; view: OpeningView };
function parseStats(slug = '', rest = ''): StatsRoute {
  const legacy = LEGACY[slug];
  const sub = legacy ? legacy[rest] ?? legacy['']! : STATS_SECTIONS.find((x) => x.slug === slug)?.sub ?? 'overview';
  const view = sub === 'openings' ? OPENING_VIEWS.find((x) => x.slug && x.slug === rest)?.view ?? 'explorer' : 'explorer';
  return { name: 'stats', sub, view };
}

export type Route =
  | { name: 'home' }
  | { name: 'review'; uuid: string; ply: number | null }
  | StatsRoute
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

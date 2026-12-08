// Coquille : en-tête, navigation, routage par fragment d'URL, pied de page.
import { lazy, Suspense, useEffect, type ReactNode } from 'react';
import { useApp } from './store';
import { useRoute, type Route } from './hooks';
import { Home } from './pages/Home';
import { Review } from './pages/Review';
import { SettingsPage } from './pages/Settings';
import { About } from './pages/About';

// Le tableau de bord embarque Recharts : chargé à la demande pour alléger l'écran d'accueil.
const Stats = lazy(() => import('./pages/Stats').then((m) => ({ default: m.Stats })));

const NAV: { name: Route['name']; href: string; label: string }[] = [
  { name: 'home', href: '#/', label: 'Parties' },
  { name: 'stats', href: '#/stats', label: 'Statistiques' },
  { name: 'settings', href: '#/reglages', label: 'Réglages' },
  { name: 'about', href: '#/apropos', label: 'À propos' },
];

export function App({ pages = {} }: { pages?: Partial<Record<Route['name'], () => ReactNode>>; }) {
  const route = useRoute();
  const { queueStatus } = useApp();
  useEffect(() => { window.scrollTo(0, 0); }, [route.name]);
  const page = pages[route.name]?.() ?? (
    route.name === 'review' ? <Review key={route.uuid} uuid={route.uuid} initialPly={route.ply} />
      : route.name === 'stats' ? <Suspense fallback={<p className="dim" role="status">Chargement…</p>}><Stats /></Suspense>
      : route.name === 'settings' ? <SettingsPage />
      : route.name === 'about' ? <About />
      : <Home />
  );
  const active = route.name === 'review' ? 'home' : route.name;
  return (
    <div className="shell">
      <a className="skip" href="#main">Aller au contenu</a>
      <header className="topbar">
        <a href="#/" className="brand" aria-label="Bilan de partie, accueil">
          <img src="/favicon.svg" alt="" width={26} height={26} />
          <span>Bilan de partie</span>
        </a>
        <nav aria-label="Navigation principale" className="topnav">
          {NAV.map((n) => (
            <a key={n.name} href={n.href} aria-current={active === n.name ? 'page' : undefined}>{n.label}</a>
          ))}
          {(queueStatus.running || queueStatus.pending > 0) && (
            <a href="#/" className="chip queue-pill num" title="File d'analyse">
              <span className={queueStatus.running && !queueStatus.paused ? 'pulse' : ''} aria-hidden="true" />
              {queueStatus.paused ? 'En pause' : 'Analyse'} · {queueStatus.pending}
            </a>
          )}
        </nav>
      </header>
      <main id="main" className="main" tabIndex={-1}>{page}</main>
      <footer className="footer small dim">
        <p>Site indépendant, non affilié à Chess.com. Données issues de l'API publique de Chess.com.</p>
        <p>Analyse par Stockfish 19 (GPL-3.0) dans votre navigateur · <a href="#/apropos">Licences et méthode</a></p>
      </footer>
    </div>
  );
}

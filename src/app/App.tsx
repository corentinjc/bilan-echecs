// Coquille : en-tête, navigation, routage par fragment d'URL, pied de page.
import { lazy, Suspense, useEffect, type ReactNode } from 'react';
import { useApp } from './store';
import { useRoute, type Route } from './hooks';
import { Home } from './pages/Home';
import { SettingsPage } from './pages/Settings';
import { About } from './pages/About';
import { NavIcon, type NavIconName } from './components/NavIcon';

// Pages lourdes (Recharts, échiquier, moteur en direct) chargées à la demande pour alléger l'écran d'accueil.
const Stats = lazy(() => import('./pages/Stats').then((m) => ({ default: m.Stats })));
const Review = lazy(() => import('./pages/Review').then((m) => ({ default: m.Review })));
const Levels = lazy(() => import('./pages/Levels').then((m) => ({ default: m.Levels })));
const Training = lazy(() => import('./pages/Training').then((m) => ({ default: m.Training })));

// `short` : libellé de la barre d'onglets du bas sur mobile. « À propos » n'y figure pas (lien dans le pied de page).
const NAV: { name: Route['name']; href: string; label: string; short?: string; icon: NavIconName }[] = [
  { name: 'home', href: '#/', label: 'Parties', short: 'Parties', icon: 'games' },
  { name: 'stats', href: '#/stats', label: 'Statistiques', short: 'Stats', icon: 'stats' },
  { name: 'levels', href: '#/niveaux', label: 'Par niveau', short: 'Niveaux', icon: 'levels' },
  { name: 'training', href: '#/entrainement', label: 'Entraînement', short: 'Exercices', icon: 'training' },
  { name: 'settings', href: '#/reglages', label: 'Réglages', short: 'Réglages', icon: 'settings' },
  { name: 'about', href: '#/apropos', label: 'À propos', icon: 'about' },
];

export function App({ pages = {} }: { pages?: Partial<Record<Route['name'], () => ReactNode>>; }) {
  const route = useRoute();
  const { queueStatus } = useApp();
  useEffect(() => { window.scrollTo(0, 0); }, [route.name]);
  const page = pages[route.name]?.() ?? (
    route.name === 'review' ? <Review key={route.uuid} uuid={route.uuid} initialPly={route.ply} />
      : route.name === 'stats' ? <Stats sub={route.sub} view={route.view} />
      : route.name === 'levels' ? <Levels />
      : route.name === 'training' ? <Training />
      : route.name === 'settings' ? <SettingsPage />
      : route.name === 'about' ? <About />
      : <Home />
  );
  const active = route.name === 'review' ? 'home' : route.name;
  const busy = queueStatus.running || queueStatus.pending > 0;
  return (
    <div className="shell" data-route={route.name}>
      <a className="skip" href="#main">Aller au contenu</a>
      {/* Bande sous la barre d'état quand l'application installée occupe tout l'écran (viewport-fit=cover). */}
      <div className="statusbar-shim" aria-hidden="true" />
      <aside className="sidebar">
        <a href="#/" className="brand" aria-label="Bilan de partie, accueil">
          <img src="/favicon.svg" alt="" width={30} height={30} />
          <span>Bilan</span>
        </a>
        <nav aria-label="Navigation principale" className="sidenav">
          {NAV.map((n) => (
            <a key={n.name} href={n.href} aria-current={active === n.name ? 'page' : undefined} className={n.short ? undefined : 'nav-desktop'}>
              <span className="nav-icon"><NavIcon name={n.icon} />
                {n.name === 'home' && busy && <span className="tab-badge num" aria-hidden="true">{queueStatus.pending}</span>}
              </span>
              <span className="nav-long">{n.label}</span>
              {n.short && <span className="nav-short" aria-hidden="true">{n.short}</span>}
            </a>
          ))}
        </nav>
        <div className="side-foot">
          {busy && (
            <a href="#/" className="chip queue-pill num" title="File d'analyse">
              <span className={queueStatus.running && !queueStatus.paused ? 'pulse' : ''} aria-hidden="true" />
              {queueStatus.paused ? 'En pause' : 'Analyse'} · {queueStatus.pending}
            </a>
          )}
        </div>
      </aside>
      <div className="content">
        <main id="main" className="main" tabIndex={-1}><Suspense fallback={<p className="dim" role="status">Chargement…</p>}>{page}</Suspense></main>
        <footer className="footer small dim">
          <p>Site indépendant, non affilié à Chess.com. Données issues de l'API publique de Chess.com.</p>
          <p>Analyse par Stockfish 19 (GPL-3.0) dans votre navigateur · <a href="#/apropos">Licences et méthode</a></p>
        </footer>
      </div>
    </div>
  );
}

// Tableau de bord en rubriques, sur le modèle de la page Stats de Chess.com : une rangée de rubriques en haut
// (Vue d'ensemble, Classement, Ouvertures, Tactique, Précision, Fins de partie, Temps, Résultats, Enseignements),
// puis les filtres, puis la rubrique choisie. Rubrique et vue des ouvertures vivent dans l'URL.
// Chaque section indique son niveau et son effectif ; chaque nombre cliquable ouvre la liste des parties ou des coups.
import { useEffect, useRef, useState } from 'react';
import { useApp } from '../store';
import { FilterBar, useFilters } from '../components/FilterBar';
import { PageTitle } from '../components/NavIcon';
import { STATS_SECTIONS, statsHref, type OpeningView, type StatsSub } from '../hooks';
import { useStatsData } from './stats/useStatsData';
import { DrillDialog, Level, type Drill } from './stats/parts';
import { Insights, Overview } from './stats/Overview';
import { RatingTab } from './stats/RatingTab';
import { OpeningsTab } from './stats/OpeningsTab';
import { DetailsTab } from './stats/DetailsTab';

function Sections({ sub }: { sub: StatsSub }) {
  // Sur petit écran la rangée de rubriques défile : la rubrique active est ramenée au centre, sans défilement vertical.
  const row = useRef<HTMLElement>(null);
  useEffect(() => {
    const nav = row.current, cur = nav?.querySelector<HTMLElement>('[aria-current="page"]');
    if (nav && cur) nav.scrollLeft = cur.offsetLeft - nav.offsetLeft - (nav.clientWidth - cur.offsetWidth) / 2;
  }, [sub]);
  return (
    <nav ref={row} aria-label="Rubriques des statistiques" className="tabs">
      {STATS_SECTIONS.map((s) => (
        <a key={s.sub} href={statsHref(s.sub)} aria-current={s.sub === sub ? 'page' : undefined}>{s.label}</a>
      ))}
    </nav>
  );
}

export function Stats({ sub = 'overview', view = 'explorer' }: { sub?: StatsSub; view?: OpeningView }) {
  const { settings } = useApp();
  const [filters, setFilters] = useFilters();
  const data = useStatsData(settings, filters);
  const [drill, setDrill] = useState<Drill | null>(null);

  if (!settings.username) {
    return <div className="card pad"><p>Indiquez d'abord votre pseudo Chess.com sur la page <a href="#/">Parties</a>.</p></div>;
  }
  if (!data) return <p className="dim" role="status">Chargement…</p>;

  const { g, a } = data;
  const minN = settings.insightMinN;
  const page = (() => {
    switch (sub) {
      case 'overview': return <Overview data={data} filters={filters} onFilters={setFilters} onOpen={setDrill} />;
      case 'rating': return <RatingTab data={data} onOpen={setDrill} />;
      case 'openings':
        return <OpeningsTab data={data} view={view} minN={minN} minGap={settings.insightMinGap} notation={settings.notation} onOpen={setDrill} />;
      case 'insights': return <Insights list={data.insights} onOpen={setDrill} />;
      default:
        return <DetailsTab data={data} sub={sub} minN={minN} notation={settings.notation} winningThreshold={settings.winningThreshold} onOpen={setDrill} />;
    }
  })();

  return (
    <div className="stack">
      <div className="row-between wrap gap">
        <PageTitle icon="stats">Statistiques</PageTitle>
        <p className="small dim">
          <Level kind="games" n={g.total.n} /> <Level kind="analysed" n={a.games} />
        </p>
      </div>
      <Sections sub={sub} />
      <FilterBar value={filters} onChange={setFilters} />
      {g.total.n === 0 ? <div className="card pad"><p>Aucune partie ne correspond à ces filtres.</p></div> : page}
      <DrillDialog drill={drill} byUuid={data.byUuid} notation={settings.notation} onClose={() => setDrill(null)} />
    </div>
  );
}

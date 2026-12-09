// Tableau de bord en trois onglets, chacun découpé en sous-onglets : Résumé (vue d'ensemble, enseignements,
// classement), Ouvertures (explorateur, à travailler, par ouverture, erreurs d'ouverture), Détails (résultats,
// fins de partie, précision, erreurs, temps, conversion). Onglet et sous-onglet vivent dans l'URL.
// Chaque section indique son niveau et son effectif ; chaque nombre cliquable ouvre la liste des parties ou des coups.
import { useEffect, useRef, useState } from 'react';
import { useApp } from '../store';
import { FilterBar, useFilters } from '../components/FilterBar';
import { STATS_TABS, statsHref, subsOf, type StatsSub, type StatsTab } from '../hooks';
import { useStatsData } from './stats/useStatsData';
import { DrillDialog, Level, type Drill } from './stats/parts';
import { SummaryTab } from './stats/SummaryTab';
import { OpeningsTab } from './stats/OpeningsTab';
import { DetailsTab } from './stats/DetailsTab';

function Tabs({ tab, sub }: { tab: StatsTab; sub: StatsSub }) {
  const label = STATS_TABS.find((t) => t.tab === tab)!.label;
  // Sur petit écran la rangée de rubriques défile : la rubrique active est ramenée au centre, sans défilement vertical.
  const row = useRef<HTMLElement>(null);
  useEffect(() => {
    const nav = row.current, cur = nav?.querySelector<HTMLElement>('[aria-current="page"]');
    if (nav && cur) nav.scrollLeft = cur.offsetLeft - nav.offsetLeft - (nav.clientWidth - cur.offsetWidth) / 2;
  }, [tab, sub]);
  return (
    <div className="stack-s">
      <nav aria-label="Onglets des statistiques" className="tabs">
        {STATS_TABS.map((t) => (
          <a key={t.tab} href={statsHref(t.tab)} aria-current={t.tab === tab ? 'page' : undefined}>{t.label}</a>
        ))}
      </nav>
      <nav ref={row} aria-label={`Rubriques de l'onglet ${label}`} className="subtabs">
        {subsOf(tab).map((s) => (
          <a key={s.sub} href={statsHref(tab, s.sub)} aria-current={s.sub === sub ? 'page' : undefined}>{s.label}</a>
        ))}
      </nav>
    </div>
  );
}

export function Stats({ tab = 'summary', sub = 'overview' }: { tab?: StatsTab; sub?: StatsSub }) {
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

  return (
    <div className="stack">
      <div className="row-between wrap gap">
        <h1 className="h2">Statistiques</h1>
        <p className="small dim">
          <Level kind="games" n={g.total.n} /> <Level kind="analysed" n={a.games} />
        </p>
      </div>
      <Tabs tab={tab} sub={sub} />
      <FilterBar value={filters} onChange={setFilters} />

      {g.total.n === 0 ? (
        <div className="card pad"><p>Aucune partie ne correspond à ces filtres.</p></div>
      ) : (
        <>
          {tab === 'summary' && <SummaryTab data={data} sub={sub} minN={minN} onOpen={setDrill} />}
          {tab === 'openings' && (
            <OpeningsTab data={data} sub={sub} minN={minN} minGap={settings.insightMinGap} notation={settings.notation} onOpen={setDrill} />
          )}
          {tab === 'details' && (
            <DetailsTab data={data} sub={sub} minN={minN} notation={settings.notation} winningThreshold={settings.winningThreshold} onOpen={setDrill} />
          )}
        </>
      )}
      <DrillDialog drill={drill} byUuid={data.byUuid} notation={settings.notation} onClose={() => setDrill(null)} />
    </div>
  );
}

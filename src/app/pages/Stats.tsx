// Tableau de bord en trois onglets : Résumé (cadence × couleur, catégories de coups), Ouvertures (explorateur,
// points faibles), Détails (toutes les autres sections). Chaque section indique son niveau et son effectif ;
// chaque nombre cliquable ouvre la liste des parties ou des coups.
import { useState } from 'react';
import { useApp } from '../store';
import { FilterBar, useFilters } from '../components/FilterBar';
import { END_REASON_LABEL, TIME_CLASS_LABEL } from '../format';
import type { Group } from '../../lib/stats/games';
import { STATS_TABS, statsHref, type StatsTab } from '../hooks';
import { useStatsData } from './stats/useStatsData';
import { DrillDialog, GroupTable, Level, Section, pct, type Drill } from './stats/parts';
import { SummaryTab } from './stats/SummaryTab';
import { OpeningsTab } from './stats/OpeningsTab';
import { AccuracySection, ConversionSection, MotifSection, PhaseSection, ProblemSection, TimeSection } from './stats/sections';

const COLOR_LABEL: Record<string, string> = { w: 'Blancs', b: 'Noirs' };

function Reasons({ title, groups, onOpen }: { title: string; groups: Group[]; onOpen: (d: Drill) => void }) {
  const n = groups.reduce((s, g) => s + g.n, 0);
  return (
    <div className="stack-s">
      <h3 className="h3 small">{title} <span className="num dim">(n = {n})</span></h3>
      {n === 0 ? <p className="small dim">—</p> : (
        <ul className="bars">
          {groups.map((g) => (
            <li key={g.key}>
              <button type="button" className="link-btn left" onClick={() => onOpen({ title: `${title} : ${END_REASON_LABEL[g.key] ?? g.key}`, uuids: g.uuids })}>
                {END_REASON_LABEL[g.key] ?? g.key}
              </button>
              <span className="bar" aria-hidden="true"><span style={{ width: `${(g.n / n) * 100}%` }} /></span>
              <span className="num">{g.n} <span className="dim">({pct(g.n / n)})</span></span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Tabs({ tab }: { tab: StatsTab }) {
  return (
    <nav aria-label="Onglets des statistiques" className="tabs">
      {STATS_TABS.map((t) => (
        <a key={t.tab} href={statsHref(t.tab)} aria-current={t.tab === tab ? 'page' : undefined}>{t.label}</a>
      ))}
    </nav>
  );
}

export function Stats({ tab = 'summary' }: { tab?: StatsTab }) {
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
  const open = setDrill;
  const table = (groups: Group[], head: string, labelOf?: (x: Group) => string) => (
    <GroupTable groups={groups} head={head} onOpen={open} minN={minN} labelOf={labelOf} />
  );

  return (
    <div className="stack">
      <div className="row-between wrap gap">
        <h1 className="h2">Statistiques</h1>
        <p className="small dim">
          <Level kind="games" n={g.total.n} /> <Level kind="analysed" n={a.games} />
        </p>
      </div>
      <Tabs tab={tab} />
      <FilterBar value={filters} onChange={setFilters} />

      {g.total.n === 0 ? (
        <div className="card pad"><p>Aucune partie ne correspond à ces filtres.</p></div>
      ) : (
        <>
          {tab === 'summary' && <SummaryTab data={data} minN={minN} onOpen={open} />}
          {tab === 'openings' && (
            <OpeningsTab data={data} minN={minN} minGap={settings.insightMinGap} notation={settings.notation} onOpen={open} />
          )}
          {tab === 'details' && <>
          <Section id="s-res" title="Résultats" level={<Level kind="games" n={g.total.n} />}
            note={`Score = (victoires + nulles ÷ 2) ÷ parties. Les groupes de moins de ${minN} parties sont marqués « faible n ». L'API fournit les classements après la partie : l'écart d'avant est estimé à quelques points près, et la première partie classée de chaque cadence n'en a pas. Ouvertures et premiers coups : onglet Ouvertures.`}>
            <div className="stats-grid">
              {table(g.byColor, 'Couleur', (x) => COLOR_LABEL[x.key] ?? x.label)}
              {table(g.byTimeClass, 'Cadence', (x) => TIME_CLASS_LABEL[x.key] ?? x.label)}
              {table(g.byRatingGap, 'Écart de classement avant la partie (adversaire − vous)')}
              {table(g.byLength, 'Longueur')}
              {table(g.byWeekday, 'Jour')}
              {table(g.byHour, 'Heure de début')}
            </div>
          </Section>

          <Section id="s-end" title="Comment se terminent vos parties" level={<Level kind="games" n={g.total.n} />}>
            <div className="stats-grid">
              <Reasons title="Victoires" groups={g.winReasons} onOpen={open} />
              <Reasons title="Défaites" groups={g.lossReasons} onOpen={open} />
              <Reasons title="Nulles" groups={g.drawReasons} onOpen={open} />
            </div>
          </Section>

          {a.games === 0 ? (
            <div className="card pad"><p>Analysez des parties depuis la page <a href="#/">Parties</a> pour obtenir précision, erreurs par phase, gestion du temps et positions problématiques.</p></div>
          ) : (
            <>
              <AccuracySection a={a} onOpen={open} notation={settings.notation} />
              <div className="stats-grid">
                <PhaseSection a={a} onOpen={open} notation={settings.notation} />
                <MotifSection a={a} onOpen={open} notation={settings.notation} />
              </div>
              <TimeSection a={a} onOpen={open} notation={settings.notation} />
              <ConversionSection a={a} onOpen={open} notation={settings.notation} threshold={settings.winningThreshold} />
              <ProblemSection a={a} onOpen={open} notation={settings.notation} />
            </>
          )}
          </>}
        </>
      )}
      <DrillDialog drill={drill} byUuid={data.byUuid} notation={settings.notation} onClose={() => setDrill(null)} />
    </div>
  );
}

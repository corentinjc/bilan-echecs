// Tableau de bord : statistiques sur toutes les parties, puis sur le sous-ensemble analysé. Chaque section
// indique son niveau et son effectif ; chaque nombre cliquable ouvre la liste des parties ou des coups.
import { useState } from 'react';
import { useApp } from '../store';
import { FilterBar, useFilters } from '../components/FilterBar';
import { END_REASON_LABEL, TIME_CLASS_LABEL } from '../format';
import { firstMoveLabel, type Group } from '../../lib/stats/games';
import { fmtSan } from '../../lib/notation';
import type { Insight } from '../../lib/stats/insights';
import { useStatsData } from './stats/useStatsData';
import { DrillDialog, GroupTable, Level, Section, WdlBar, pct, type Drill } from './stats/parts';
import { RatingChart } from './stats/charts';
import { AccuracySection, ConversionSection, MotifSection, PhaseSection, ProblemSection, TimeSection } from './stats/sections';

const COLOR_LABEL: Record<string, string> = { w: 'Blancs', b: 'Noirs' };

function Insights({ list, onOpen }: { list: Insight[]; onOpen: (d: Drill) => void }) {
  return (
    <section className="card pad stack-s" aria-labelledby="s-ins">
      <h2 id="s-ins" className="h3">Enseignements</h2>
      <p className="small dim">
        Un enseignement n'apparaît que si l'effectif, l'écart et l'intervalle de confiance à 95 % (Wilson) le justifient.
        Les seuils se règlent dans les Réglages.
      </p>
      {list.length === 0 ? <p className="small">Aucun écart assez net pour l'instant.</p> : (
        <ul className="insights">
          {list.slice(0, 12).map((i) => (
            <li key={i.id} className="stack-s">
              <Level kind={i.level} n={i.n} unit={i.level === 'analysed' ? 'coups' : 'parties'} />
              <p>{i.text}</p>
              <button type="button" className="link-btn left small" onClick={() => onOpen({ title: 'Parties concernées', uuids: i.uuids })}>
                Voir les {i.uuids.length} parties
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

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

export function Stats() {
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
      <FilterBar value={filters} onChange={setFilters} />

      {g.total.n === 0 ? (
        <div className="card pad"><p>Aucune partie ne correspond à ces filtres.</p></div>
      ) : (
        <>
          <Insights list={data.insights} onOpen={open} />

          <Section id="s-res" title="Résultats" level={<Level kind="games" n={g.total.n} />}
            note={`Score = (victoires + nulles ÷ 2) ÷ parties. Les groupes de moins de ${minN} parties sont marqués « faible n ». L'API fournit les classements après la partie : l'écart d'avant est estimé à quelques points près, et la première partie classée de chaque cadence n'en a pas.`}>
            <div className="row gap wrap">
              <span className="num">{g.total.w} V · {g.total.d} N · {g.total.l} D · score {pct(g.total.score)}</span>
              <span className="grow"><WdlBar v={g.total} label="Toutes les parties" /></span>
            </div>
            <div className="stats-grid">
              {table(g.byColor, 'Couleur', (x) => COLOR_LABEL[x.key] ?? x.label)}
              {table(g.byTimeClass, 'Cadence', (x) => TIME_CLASS_LABEL[x.key] ?? x.label)}
              {table(g.byFirstMove, 'Premier coup', (x) => firstMoveLabel(x.key, (m) => fmtSan(m, settings.notation)))}
              {table(g.byFamily, 'Ouverture')}
              {table(g.byEco, 'Code ECO')}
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

          <Section id="s-rating" title="Classement" level={<Level kind="games" n={Object.values(g.rating).reduce((s, x) => s + x.length, 0)} />}
            note="Classement Chess.com après chaque partie classée, tel que fourni par l'API publique.">
            <RatingChart rating={g.rating} />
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
        </>
      )}
      <DrillDialog drill={drill} byUuid={data.byUuid} notation={settings.notation} onClose={() => setDrill(null)} />
    </div>
  );
}

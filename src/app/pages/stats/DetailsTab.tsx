// Onglet « Détails », découpé en sous-onglets : résultats par groupe, fins de partie, puis les sections qui
// demandent des parties analysées (précision, erreurs, temps, conversion).
import type { ReactNode } from 'react';
import type { Group } from '../../../lib/stats/games';
import type { Notation } from '../../../lib/notation';
import type { StatsSub } from '../../hooks';
import { END_REASON_LABEL, TIME_CLASS_LABEL } from '../../format';
import type { StatsData } from './useStatsData';
import { GroupTable, Level, Section, pct, type Drill } from './parts';
import { AccuracySection, ConversionSection, MotifSection, PhaseSection, ProblemSection, TimeSection } from './sections';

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

type P = { data: StatsData; sub: StatsSub; minN: number; notation: Notation; winningThreshold: number; onOpen: (d: Drill) => void };

export function DetailsTab({ data, sub, minN, notation, winningThreshold, onOpen }: P) {
  const { g, a } = data;
  const table = (groups: Group[], head: string, labelOf?: (x: Group) => string) => (
    <GroupTable groups={groups} head={head} onOpen={onOpen} minN={minN} labelOf={labelOf} />
  );

  if (sub === 'results') {
    return (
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
    );
  }
  if (sub === 'endings') {
    return (
      <Section id="s-end" title="Comment se terminent vos parties" level={<Level kind="games" n={g.total.n} />}>
        <div className="stats-grid">
          <Reasons title="Victoires" groups={g.winReasons} onOpen={onOpen} />
          <Reasons title="Défaites" groups={g.lossReasons} onOpen={onOpen} />
          <Reasons title="Nulles" groups={g.drawReasons} onOpen={onOpen} />
        </div>
      </Section>
    );
  }

  if (a.games === 0) {
    return <div className="card pad"><p>Analysez des parties depuis la page <a href="#/">Parties</a> pour obtenir précision, erreurs par phase, gestion du temps et positions problématiques.</p></div>;
  }
  const p = { a, onOpen, notation };
  const analysed: Partial<Record<StatsSub, ReactNode>> = {
    accuracy: <AccuracySection {...p} />,
    mistakes: <>
      <div className="stats-grid">
        <PhaseSection {...p} />
        <MotifSection {...p} />
      </div>
      <ProblemSection {...p} />
    </>,
    time: <TimeSection {...p} />,
    conversion: <ConversionSection {...p} threshold={winningThreshold} />,
  };
  return <>{analysed[sub] ?? null}</>;
}

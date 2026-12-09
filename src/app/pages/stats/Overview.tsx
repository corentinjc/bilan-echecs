// Rubriques « Vue d'ensemble » (tableau des cadences comme la page Stats de Chess.com, bilan, coups par
// catégorie) et « Enseignements », et le tableau cadence × couleur repris dans « Résultats ».
import type { Group } from '../../../lib/stats/games';
import { byTimeClassAndColor } from '../../../lib/stats/openings';
import type { Insight } from '../../../lib/stats/insights';
import type { CadenceCard } from '../../../lib/stats/highlights';
import type { Filters } from '../../../lib/stats/filters';
import { CATEGORY_LABEL } from '../../../lib/explain/labels';
import { CategoryIcon } from '../../components/CategoryIcon';
import { TIME_CLASS_LABEL } from '../../format';
import { CadenceIcon } from '../../components/CadenceIcon';
import type { StatsData } from './useStatsData';
import { Level, Section, WdlBar, pct, type Drill } from './parts';

export function Insights({ list, onOpen }: { list: Insight[]; onOpen: (d: Drill) => void }) {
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

/** Case du tableau cadence × couleur : score, effectif, barre V/N/D ; un clic ouvre la liste des parties. */
function ScoreCell({ g, title, minN, onOpen }: { g: Group | null; title: string; minN: number; onOpen: (d: Drill) => void }) {
  if (!g) return <td className="score-cell dim">—</td>;
  return (
    <td className="score-cell">
      <button type="button" className="link-btn score-btn" onClick={() => onOpen({ title, uuids: g.uuids })}
        aria-label={`${title} : score ${pct(g.score)} sur ${g.n} parties, voir les parties`}>
        <span className="score-big num">{pct(g.score)}</span>
        <span className="small dim num">n = {g.n}{g.n < minN ? ' · faible n' : ''}</span>
      </button>
      <WdlBar v={g} label={title} />
      <span className="small dim num">{g.w} V · {g.d} N · {g.l} D</span>
    </td>
  );
}

export function CadenceColorTable({ data, minN, onOpen }: { data: StatsData; minN: number; onOpen: (d: Drill) => void }) {
  return (
    <Section id="s-tc" title="Par cadence et par couleur" level={<Level kind="games" n={data.g.total.n} />}
      note="Score = (victoires + nulles ÷ 2) ÷ parties. Cliquez un score pour voir les parties.">
      <div className="table-scroll">
        <table className="data tc-table">
          <thead><tr><th scope="col">Cadence</th><th scope="col">Avec les Blancs</th><th scope="col">Avec les Noirs</th><th scope="col">Ensemble</th></tr></thead>
          <tbody>
            {byTimeClassAndColor(data.games).map((r) => {
              const tc = TIME_CLASS_LABEL[r.timeClass] ?? r.timeClass;
              return (
                <tr key={r.timeClass}>
                  <th scope="row"><span className="cc-type"><CadenceIcon timeClass={r.timeClass} />{tc}</span></th>
                  <ScoreCell g={r.w} title={`${tc}, avec les Blancs`} minN={minN} onOpen={onOpen} />
                  <ScoreCell g={r.b} title={`${tc}, avec les Noirs`} minN={minN} onOpen={onOpen} />
                  <ScoreCell g={r.all} title={tc} minN={minN} onOpen={onOpen} />
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Section>
  );
}

const signed = (x: number) => (x > 0 ? `+${x}` : x < 0 ? `−${-x}` : '±0');

/** Ligne d'une cadence, comme le tableau « Stats » de Chess.com : classement actuel et variation, record, bilan ;
 *  « Filtrer » restreint la page à cette cadence. */
function CadenceRow({ c, active, onPick, onOpen }: { c: CadenceCard; active: boolean; onPick: () => void; onOpen: (d: Drill) => void }) {
  const tc = TIME_CLASS_LABEL[c.timeClass] ?? c.timeClass;
  return (
    <tr className={active ? 'is-active' : undefined}>
      <th scope="row"><span className="cc-type"><CadenceIcon timeClass={c.timeClass} size={28} />{tc}</span></th>
      <td>
        {c.current === null ? <span className="small dim">Aucune partie classée</span> : (
          <span className="cc-rating">
            <span className="num cad-now">{c.current}</span>
            {c.delta !== null && (
              <span className={`num cad-delta ${c.delta > 0 ? 'win' : c.delta < 0 ? 'loss' : 'dim'}`}
                aria-label={`variation sur la période : ${signed(c.delta)}`}>
                <span aria-hidden="true">{c.delta > 0 ? '▲' : c.delta < 0 ? '▼' : '■'}</span> {signed(c.delta)}
              </span>
            )}
          </span>
        )}
      </td>
      <td className="num hide-sm">{c.best ?? '—'}</td>
      <td className="cc-record">
        <button type="button" className="link-btn left num small" onClick={() => onOpen({ title: tc, uuids: c.record.uuids })}>
          {c.record.n} partie{c.record.n > 1 ? 's' : ''} · {c.record.w} V · {c.record.d} N · {c.record.l} D
        </button>
        <WdlBar v={c.record} label={tc} />
      </td>
      <td className="r">
        <button type="button" className="btn btn-s" aria-pressed={active} onClick={onPick}
          aria-label={active ? 'Revenir à toutes les cadences' : `Seulement les parties en ${tc.toLowerCase()}`}>
          {active ? 'Toutes' : 'Filtrer'}
        </button>
      </td>
    </tr>
  );
}

type P = { data: StatsData; filters: Filters; onFilters: (f: Filters) => void; onOpen: (d: Drill) => void };

export function Overview({ data, filters, onFilters, onOpen }: P) {
  const { g, a } = data;
  const pick = (tc: string) => onFilters({ ...filters, timeClass: filters.timeClass === tc ? 'all' : tc as Filters['timeClass'] });
  return (
    <>
      <Section id="s-cad" title="Vos cadences" level={<Level kind="games" n={g.total.n} />}
        note="Classement Chess.com après la dernière partie classée de la période ; variation depuis le classement d'avant la première partie classée de la période ; record : meilleur classement de la période. Le classement ne suit que le filtre de période, le bilan suit tous les filtres.">
        <div className="row gap wrap">
          <span className="num">{g.total.w} V · {g.total.d} N · {g.total.l} D · score {pct(g.total.score)}</span>
          <span className="grow"><WdlBar v={g.total} label="Toutes les parties" /></span>
        </div>
        <table className="data cc-stats">
          <thead><tr><th scope="col">Cadence</th><th scope="col">Classement</th><th scope="col" className="hide-sm">Record</th><th scope="col">Bilan</th><th scope="col"><span className="sr-only">Filtre</span></th></tr></thead>
          <tbody>
            {data.cards.map((c) => <CadenceRow key={c.timeClass} c={c} active={filters.timeClass === c.timeClass} onPick={() => pick(c.timeClass)} onOpen={onOpen} />)}
          </tbody>
        </table>
      </Section>

      <Section id="s-cat" title="Vos coups, par catégorie" level={<Level kind="analysed" n={a.games} />}
        note="Catégories attribuées par l'analyse locale de ce site, sur vos coups seulement.">
        {a.games === 0 ? (
          <p className="small">Analysez des parties depuis la page <a href="#/">Parties</a> pour compter vos coups brillants, excellents, imprécisions et gaffes.</p>
        ) : (
          <ul className="cat-tiles">
            {a.categoriesPerGame.map((c) => (
              <li key={c.category} className={`cat-tile cat-${c.category}`}>
                <CategoryIcon category={c.category} size={30} title={false} />
                <span className="cat-count num">{c.total}</span>
                <span className="cat-name">{CATEGORY_LABEL[c.category]}</span>
                <span className="small dim num">{c.perGame.toFixed(2).replace('.', ',')} par partie</span>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </>
  );
}

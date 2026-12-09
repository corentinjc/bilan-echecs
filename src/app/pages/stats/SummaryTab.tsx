// Onglet « Résumé », en sous-onglets : vue d'ensemble (résultats par cadence et par couleur, coups obtenus par
// catégorie), enseignements, classement.
import type { Group } from '../../../lib/stats/games';
import { byTimeClassAndColor } from '../../../lib/stats/openings';
import type { Insight } from '../../../lib/stats/insights';
import { CATEGORY_LABEL } from '../../../lib/explain/labels';
import { CategoryIcon } from '../../components/CategoryIcon';
import { TIME_CLASS_LABEL } from '../../format';
import type { StatsSub } from '../../hooks';
import type { StatsData } from './useStatsData';
import { RatingChart } from './charts';
import { Level, Section, WdlBar, pct, type Drill } from './parts';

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

export function SummaryTab({ data, sub, minN, onOpen }: { data: StatsData; sub: StatsSub; minN: number; onOpen: (d: Drill) => void }) {
  const { g, a } = data;
  if (sub === 'insights') return <Insights list={data.insights} onOpen={onOpen} />;
  if (sub === 'rating') {
    return (
      <Section id="s-rating" title="Classement" level={<Level kind="games" n={Object.values(g.rating).reduce((s, x) => s + x.length, 0)} />}
        note="Classement Chess.com après chaque partie classée, tel que fourni par l'API publique.">
        <RatingChart rating={g.rating} />
      </Section>
    );
  }
  const rows = byTimeClassAndColor(data.games);
  return (
    <>
      <Section id="s-tc" title="Résultats par cadence et par couleur" level={<Level kind="games" n={g.total.n} />}
        note="Score = (victoires + nulles ÷ 2) ÷ parties. Cliquez un score pour voir les parties.">
        <div className="row gap wrap">
          <span className="num">{g.total.w} V · {g.total.d} N · {g.total.l} D · score {pct(g.total.score)}</span>
          <span className="grow"><WdlBar v={g.total} label="Toutes les parties" /></span>
        </div>
        <div className="table-scroll">
          <table className="data tc-table">
            <thead><tr><th scope="col">Cadence</th><th scope="col">Avec les Blancs</th><th scope="col">Avec les Noirs</th><th scope="col">Ensemble</th></tr></thead>
            <tbody>
              {rows.map((r) => {
                const tc = TIME_CLASS_LABEL[r.timeClass] ?? r.timeClass;
                return (
                  <tr key={r.timeClass}>
                    <th scope="row">{tc}</th>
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

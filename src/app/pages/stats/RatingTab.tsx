// Rubrique « Classement » : courbe par cadence et faits marquants de cette cadence (meilleur classement, meilleure
// victoire, plus longue série, classement moyen des adversaires), comme la vue d'ensemble de la page Stats de Chess.com.
import { useMemo, useState } from 'react';
import { highlights, type Mean } from '../../../lib/stats/highlights';
import { reviewHref } from '../../hooks';
import { fmtDate, opponent, TIME_CLASS_LABEL } from '../../format';
import type { StatsData } from './useStatsData';
import { RatingChart, ratingClasses } from './charts';
import { Level, Section, type Drill } from './parts';

const avg = (m: Mean) => (m.mean === null ? '—' : String(Math.round(m.mean)));

export function RatingTab({ data, onOpen }: { data: StatsData; onOpen: (d: Drill) => void }) {
  const { rating } = data.g;
  const [pick, setPick] = useState<string | null>(null);
  const { cur } = ratingClasses(rating, pick);
  const h = useMemo(() => (cur ? highlights(data.games, cur) : null), [data.games, cur]);
  const tc = cur ? TIME_CLASS_LABEL[cur] ?? cur : '';
  return (
    <>
      <Section id="s-rating" title="Classement" level={<Level kind="games" n={Object.values(rating).reduce((s, x) => s + x.length, 0)} />}
        note="Classement Chess.com après chaque partie classée, tel que fourni par l'API publique.">
        <RatingChart rating={rating} tc={pick} onTc={setPick} />
      </Section>

      {h && cur && (
        <Section id="s-high" title={`Faits marquants, ${tc.toLowerCase()}`} level={<Level kind="games" n={h.avgOpp.all.n} />}
          note="Sur les parties affichées par les filtres. Les classements sont ceux de fin de partie fournis par l'API (l'adversaire battu a déjà perdu quelques points).">
          <dl className="highlights">
            <div>
              <dt>Meilleur classement</dt>
              <dd>{h.bestRating ? <><a className="num big-num" href={reviewHref(h.bestRating.uuid)}>{h.bestRating.rating}</a> <span className="small dim">{fmtDate(h.bestRating.t)}</span></> : <span className="dim">—</span>}</dd>
            </div>
            <div>
              <dt>Meilleure victoire</dt>
              <dd>{h.bestWin ? <>
                <a className="num big-num" href={reviewHref(h.bestWin.game.uuid)}>{h.bestWin.opp}</a>{' '}
                <span className="small dim">contre {opponent(h.bestWin.game).username}, {fmtDate(h.bestWin.game.endTime)}</span>
              </> : <span className="dim">Aucune victoire</span>}</dd>
            </div>
            <div>
              <dt>Plus longue série de victoires</dt>
              <dd>{h.streak.n ? (
                <button type="button" className="link-btn num big-num" onClick={() => onOpen({ title: `Plus longue série de victoires, ${tc.toLowerCase()}`, uuids: h.streak.uuids })}>
                  {h.streak.n}
                </button>
              ) : <span className="dim">—</span>}</dd>
            </div>
          </dl>
          <div className="table-scroll">
            <table className="data stats-table">
              <caption className="h3 small left">Classement moyen des adversaires</caption>
              <thead><tr><th scope="col">Parties</th><th scope="col" className="r">n</th><th scope="col" className="r">Moyenne</th></tr></thead>
              <tbody>
                {([['Toutes', h.avgOpp.all], ['Gagnées', h.avgOpp.win], ['Nulles', h.avgOpp.draw], ['Perdues', h.avgOpp.loss]] as const).map(([label, m]) => (
                  <tr key={label}><th scope="row">{label}</th><td className="num r">{m.n}</td><td className="num r">{avg(m)}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>
      )}
    </>
  );
}

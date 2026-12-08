// Tableau des parties : une ligne par partie, statut d'analyse et précision.
import type { Game } from '../../../lib/chesscom/parse';
import { isAnalysable } from '../../../lib/chesscom/parse';
import type { Analysis } from '../../../lib/db';
import { reviewHref } from '../../hooks';
import { END_REASON_LABEL, fmtDate, fmtPct, fmtTimeControl, OUTCOME_LABEL, opponent } from '../../format';

type Props = {
  games: Game[]; analyses: Map<string, Analysis>; currentHash: string;
  runningUuid: string | null; onAnalyse: (uuid: string) => void;
};

export function GameTable({ games, analyses, currentHash, runningUuid, onAnalyse }: Props) {
  return (
    <div className="table-scroll">
      <table className="data games">
        <thead>
          <tr>
            <th scope="col">Date</th><th scope="col">Adversaire</th><th scope="col">Couleur</th><th scope="col">Résultat</th>
            <th scope="col">Cadence</th><th scope="col" className="hide-sm">Ouverture</th><th scope="col" className="hide-sm">Coups</th>
            <th scope="col">Analyse</th><th scope="col"><span className="sr-only">Action</span></th>
          </tr>
        </thead>
        <tbody>
          {games.map((g) => {
            const o = opponent(g);
            const a = analyses.get(g.uuid);
            const mine = a?.accuracy?.[g.myColor] ?? null;
            const stale = !!a && a.settingsHash !== currentHash;
            const analysable = isAnalysable(g);
            return (
              <tr key={g.uuid}>
                <td className="num nowrap">{fmtDate(g.endTime)}</td>
                <td><span className="nowrap">{o.username}</span> <span className="dim num small">{o.rating}</span></td>
                <td className="nowrap"><span className={`color-dot color-${g.myColor}`} aria-hidden="true" /> <span className="small">{g.myColor === 'w' ? 'Blancs' : 'Noirs'}</span></td>
                <td><span className={g.outcome === 'aborted' ? 'dim' : g.outcome}>{OUTCOME_LABEL[g.outcome]}</span> <span className="dim small">{END_REASON_LABEL[g.endReason] ?? g.endReason}</span></td>
                <td className="small nowrap">{fmtTimeControl(g)}{g.rated ? '' : <span className="dim"> · amicale</span>}</td>
                <td className="small hide-sm opening-cell">{g.eco ? <span className="num dim">{g.eco} </span> : null}{g.openingName ?? '—'}</td>
                <td className="num small hide-sm">{Math.ceil(g.plies / 2)}</td>
                <td className="small nowrap">
                  {!analysable ? <span className="dim">{g.rules !== 'chess' ? 'Variante' : 'Sans coups'}</span>
                    : runningUuid === g.uuid ? <span>En cours…</span>
                    : a ? <span className="num">{fmtPct(mine)}{stale && <span className="chip chip-warn" title="Analysée avec d'anciens réglages">anciens réglages</span>}</span>
                    : g.analysisStatus === 'queued' ? <span className="dim">En file</span>
                    : <span className="dim">—</span>}
                </td>
                <td className="nowrap">
                  {a ? <a className="btn" href={reviewHref(g.uuid)}>Voir</a>
                    : analysable ? <span className="row gap-s"><button type="button" className="btn" onClick={() => onAnalyse(g.uuid)} disabled={g.analysisStatus === 'queued'}>Analyser</button><a className="btn btn-ghost" href={reviewHref(g.uuid)} aria-label={`Ouvrir la partie contre ${o.username}`}>Ouvrir</a></span>
                    : <a className="btn btn-ghost" href={reviewHref(g.uuid)}>Ouvrir</a>}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

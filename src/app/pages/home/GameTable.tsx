// Historique des parties, dans l'esprit de l'archive de Chess.com : cadence, joueurs empilés avec leur couleur,
// scores et pastille de résultat, précision (analyse locale de ce site), coups, date, action.
import type { Game } from '../../../lib/chesscom/parse';
import { isAnalysable } from '../../../lib/chesscom/parse';
import type { Analysis } from '../../../lib/db';
import { reviewHref } from '../../hooks';
import { END_REASON_LABEL, fmtDate, fmtPct, fmtTimeControl, OUTCOME_LABEL, opponent } from '../../format';
import { CadenceIcon } from '../../components/CadenceIcon';

type Props = {
  games: Game[]; analyses: Map<string, Analysis>; currentHash: string;
  runningUuid: string | null; onAnalyse: (uuid: string) => void;
};

const SIDES = ['w', 'b'] as const;
const SIDE_LABEL = { w: 'Blancs', b: 'Noirs' } as const;
const BADGE = { win: '+', loss: '−', draw: '=', aborted: '×' } as const;

/** Score d'un camp : 1, ½ ou 0 ; tiret pour une partie annulée. */
function score(g: Game, side: 'w' | 'b'): string {
  if (g.outcome === 'aborted') return '–';
  if (g.outcome === 'draw') return '½';
  return (g.outcome === 'win') === (side === g.myColor) ? '1' : '0';
}

function Players({ g }: { g: Game }) {
  return (
    <span className="ga-players">
      {SIDES.map((c) => {
        const p = c === 'w' ? g.white : g.black;
        return (
          <span key={c} className={`ga-player${c === g.myColor ? ' is-me' : ''}`}>
            <span className={`ga-sq ga-sq-${c}`} aria-hidden="true" />
            <span className="sr-only">{SIDE_LABEL[c]} : </span>
            <span className="ga-name">{p.username}</span> <span className="dim num">({p.rating})</span>
          </span>
        );
      })}
    </span>
  );
}

function Result({ g }: { g: Game }) {
  return (
    <span className="ga-result" title={END_REASON_LABEL[g.endReason] ?? g.endReason}>
      <span className="ga-scores num" aria-hidden="true">{SIDES.map((c) => <span key={c}>{score(g, c)}</span>)}</span>
      <span className={`ga-badge ga-${g.outcome}`} aria-hidden="true">{BADGE[g.outcome]}</span>
      <span className="sr-only">{OUTCOME_LABEL[g.outcome]}</span>
    </span>
  );
}

/** Précision des deux camps (analyse de ce site), ou l'état de l'analyse. */
function Accuracy({ g, a, stale, running }: { g: Game; a?: Analysis; stale: boolean; running: boolean }) {
  if (!isAnalysable(g)) return <span className="dim small">{g.rules !== 'chess' ? 'Variante' : 'Sans coups'}</span>;
  if (running) return <span className="small">En cours…</span>;
  if (!a) return <span className="dim small">{g.analysisStatus === 'queued' ? 'En file' : '—'}</span>;
  return (
    <span className="ga-acc num">
      {SIDES.map((c) => (
        <span key={c} className={c === g.myColor ? 'is-me' : 'dim'}>
          <span className="sr-only">{SIDE_LABEL[c]} : </span>{fmtPct(a.accuracy?.[c] ?? null)}
        </span>
      ))}
      {stale && <span className="chip chip-warn" title="Analysée avec d'anciens réglages">anciens réglages</span>}
    </span>
  );
}

export function GameTable({ games, analyses, currentHash, runningUuid, onAnalyse }: Props) {
  return (
    <div className="table-scroll">
      <table className="data games">
        <thead>
          <tr>
            <th scope="col"><span className="sr-only">Cadence</span></th><th scope="col">Joueurs</th>
            <th scope="col">Résultat</th><th scope="col">Précision</th><th scope="col" className="hide-sm">Ouverture</th>
            <th scope="col" className="r">Coups</th><th scope="col" className="r">Date</th><th scope="col"><span className="sr-only">Action</span></th>
          </tr>
        </thead>
        <tbody>
          {games.map((g) => {
            const o = opponent(g);
            const a = analyses.get(g.uuid);
            const analysable = isAnalysable(g);
            return (
              <tr key={g.uuid}>
                <td className="ga-tc">
                  <CadenceIcon timeClass={g.timeClass} />
                  <span className="tiny dim nowrap">{fmtTimeControl(g)}</span>
                  {!g.rated && <span className="tiny dim">amicale</span>}
                </td>
                <td><Players g={g} /></td>
                <td><Result g={g} /></td>
                <td><Accuracy g={g} a={a} stale={!!a && a.settingsHash !== currentHash} running={runningUuid === g.uuid} /></td>
                <td className="small hide-sm opening-cell">
                  <span className="ga-opening">{g.eco ? <span className="num dim">{g.eco} </span> : null}{g.openingName ?? '—'}</span>
                  <span className="dim tiny">{END_REASON_LABEL[g.endReason] ?? g.endReason}</span>
                </td>
                <td className="num r">{Math.ceil(g.plies / 2)}</td>
                <td className="num r nowrap dim small">{fmtDate(g.endTime)}</td>
                <td className="nowrap r">
                  {a ? <a className="btn" href={reviewHref(g.uuid)} aria-label={`Bilan de la partie contre ${o.username}`}>Bilan</a>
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

/** Liste en cartes pour les écrans étroits : une carte par partie, toute la carte ouvre la revue. */
export function GameList({ games, analyses, currentHash, runningUuid, onAnalyse }: Props) {
  return (
    <ul className="game-list">
      {games.map((g) => {
        const o = opponent(g);
        const a = analyses.get(g.uuid);
        const queued = isAnalysable(g) && !a && runningUuid !== g.uuid && g.analysisStatus !== 'queued';
        return (
          <li key={g.uuid} className="game-item">
            <a className="game-link" href={reviewHref(g.uuid)}>
              <CadenceIcon timeClass={g.timeClass} size={22} />
              <span className="game-main">
                <Players g={g} />
                <span className="game-meta tiny dim">
                  {fmtTimeControl(g)}{g.rated ? '' : ' · amicale'} · {END_REASON_LABEL[g.endReason] ?? g.endReason} · <span className="num">{fmtDate(g.endTime)}</span>
                </span>
              </span>
              <Result g={g} />
            </a>
            <span className="game-side">
              {queued
                ? <button type="button" className="btn btn-s" onClick={() => onAnalyse(g.uuid)} aria-label={`Analyser la partie contre ${o.username}`}>Analyser</button>
                : <Accuracy g={g} a={a} stale={!!a && a.settingsHash !== currentHash} running={runningUuid === g.uuid} />}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

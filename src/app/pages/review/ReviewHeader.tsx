// En-tête du bilan : retour aux parties, résultat en titre (pastille + « Défaite par mat contre X »),
// puis cadence, date et ouverture ; lien vers la partie sur Chess.com à droite. Icônes dessinées pour ce projet.
import type { Game } from '../../../lib/chesscom/parse';
import { CHESSCOM_URL_RE } from '../../../lib/chesscom/schema';
import { CadenceIcon } from '../../components/CadenceIcon';
import { END_REASON_LABEL, fmtDate, fmtTimeControl, OUTCOME_LABEL, opponent } from '../../format';

const BADGE = { win: '+', loss: '−', draw: '=', aborted: '×' } as const;

export function ReviewHeader({ game, opening }: { game: Game; opening: string | null }) {
  const reason = game.outcome === 'aborted' ? '' : END_REASON_LABEL[game.endReason] ?? game.endReason;
  const opp = opponent(game);
  return (
    <header className="review-head">
      <a href="#/" className="btn btn-ghost btn-s review-back" aria-label="Retour aux parties">
        <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
        <span className="review-btn-label">Parties</span>
      </a>
      <div className="review-id">
        <h1 className="review-title">
          <span className={`ga-badge ga-${game.outcome}`} aria-hidden="true">{BADGE[game.outcome]}</span>
          <span className="review-title-text">
            {OUTCOME_LABEL[game.outcome]}{reason && <span className="review-reason"> par {reason}</span>}
            <span className="review-opp"> contre {opp.username}{opp.rating ? ` (${opp.rating})` : ''}</span>
          </span>
        </h1>
        <p className="review-meta">
          <span><CadenceIcon timeClass={game.timeClass} size={16} labelled />{fmtTimeControl(game)}</span>
          <span>{fmtDate(game.endTime)}</span>
          {opening && <span className="review-opening" title={opening}>{opening}</span>}
        </p>
      </div>
      {CHESSCOM_URL_RE.test(game.url) && <a href={game.url} target="_blank" rel="noreferrer noopener" className="btn btn-s review-ext" aria-label="Voir la partie sur Chess.com (nouvel onglet)">
        <span className="review-btn-label">Chess.com</span>
        <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </a>}
    </header>
  );
}

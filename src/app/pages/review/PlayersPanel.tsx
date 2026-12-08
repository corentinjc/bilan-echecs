// Récapitulatif : précision et décompte des catégories des deux joueurs ; un clic saute au coup suivant de la catégorie.
import type { ReactNode } from 'react';
import type { Game } from '../../../lib/chesscom/parse';
import type { GameReview } from '../../../lib/analysis/review';
import { CATEGORIES, type Category, type Color } from '../../../lib/types';
import { CATEGORY_LABEL } from '../../../lib/explain/labels';
import { CategoryIcon } from '../../components/CategoryIcon';
import { fmtPct } from '../../format';

const SHOWN: Category[] = CATEGORIES.filter((c) => c !== 'forced');

export function PlayersPanel({ game, review, viewpoint, onJump, action }: { game: Game; review: GameReview; viewpoint: Color; onJump: (c: Color, cat: Category) => void; action?: ReactNode }) {
  const cols: Color[] = viewpoint === 'w' ? ['w', 'b'] : ['b', 'w'];
  const name = (c: Color) => (c === 'w' ? game.white : game.black).username;
  return (
    <section className="card players" aria-labelledby="recap-title">
      <h2 id="recap-title" className="moments-title">Récapitulatif</h2>
      <table className="players-table">
        <caption className="sr-only">Précision et nombre de coups par catégorie, pour chaque joueur</caption>
        <thead>
          <tr><th scope="col"><span className="sr-only">Catégorie</span></th>{cols.map((c) => <th key={c} scope="col" className="small">{name(c)}{c === game.myColor ? ' (vous)' : ''}</th>)}</tr>
        </thead>
        <tbody>
          <tr className="players-acc">
            <th scope="row" className="small">Précision</th>
            {cols.map((c) => <td key={c} className="num">{fmtPct(review.accuracy[c])}</td>)}
          </tr>
          {SHOWN.map((cat) => (
            <tr key={cat}>
              <th scope="row" className="small"><span className="row gap-s"><CategoryIcon category={cat} size={18} title={false} />{CATEGORY_LABEL[cat]}</span></th>
              {cols.map((c) => {
                const n = review.counts[c][cat];
                return (
                  <td key={c} className="num">
                    {n ? <button type="button" className="link-btn num" onClick={() => onJump(c, cat)} aria-label={`${n} ${CATEGORY_LABEL[cat]} pour ${name(c)} : aller au suivant`}>{n}</button> : <span className="dim">0</span>}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      {action}
      {game.chesscomAccuracy && (
        <p className="tiny dim">
          Précision affichée par Chess.com (autre méthode de calcul, non comparable directement) : {name('w')} {fmtPct(game.chesscomAccuracy.white)}, {name('b')} {fmtPct(game.chesscomAccuracy.black)}.
        </p>
      )}
    </section>
  );
}

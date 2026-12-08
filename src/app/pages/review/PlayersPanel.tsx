// Récapitulatif du bilan : phrase de synthèse, graphe, précision et décompte des catégories des deux joueurs.
// Un clic sur un nombre saute au coup suivant de la catégorie.
import type { ReactNode } from 'react';
import type { Game } from '../../../lib/chesscom/parse';
import type { GameReview } from '../../../lib/analysis/review';
import { CATEGORIES, type Category, type Color } from '../../../lib/types';
import { CATEGORY_LABEL } from '../../../lib/explain/labels';
import { CategoryIcon } from '../../components/CategoryIcon';
import { Avatar } from './PlayerBar';

const SHOWN: Category[] = CATEGORIES.filter((c) => c !== 'forced');
const acc = (x: number | null) => (x === null ? '—' : x.toFixed(1).replace('.', ','));

type Props = {
  game: Game; review: GameReview; viewpoint: Color; summary: string; graph?: ReactNode;
  onJump: (c: Color, cat: Category) => void;
};

export function PlayersPanel({ game, review, viewpoint, summary, graph, onJump }: Props) {
  const cols: Color[] = viewpoint === 'w' ? ['b', 'w'] : ['w', 'b']; // l'adversaire à gauche, le joueur à droite
  const name = (c: Color) => (c === 'w' ? game.white : game.black).username;
  return (
    <section className="recap" aria-labelledby="recap-title">
      <h2 id="recap-title" className="sr-only">Récapitulatif</h2>
      <div className="bubble-row">
        <img className="bubble-avatar" src="/favicon.svg" alt="" width={48} height={48} />
        <p className="bubble" role="status">{summary}</p>
      </div>
      {graph}
      <table className="recap-table">
        <caption className="sr-only">Précision et nombre de coups par catégorie, pour chaque joueur</caption>
        <thead>
          <tr>
            <th scope="col"><span className="sr-only">Catégorie</span></th>
            <th scope="col" className="recap-name">{name(cols[0]!)}</th>
            <td aria-hidden="true" />
            <th scope="col" className="recap-name">{name(cols[1]!)}{cols[1] === game.myColor ? <span className="sr-only"> (vous)</span> : null}</th>
          </tr>
        </thead>
        <tbody>
          <tr className="recap-players">
            <th scope="row">Joueurs</th>
            <td><Avatar color={cols[0]!} me={cols[0] === game.myColor} size={64} /></td>
            <td aria-hidden="true" />
            <td><Avatar color={cols[1]!} me={cols[1] === game.myColor} size={64} /></td>
          </tr>
          <tr className="recap-acc">
            <th scope="row">Précision</th>
            {cols.map((c, i) => [
              i === 1 ? <td key="gap" aria-hidden="true" /> : null,
              <td key={c}><span className={`acc-box num ${c === 'w' ? 'acc-w' : 'acc-b'}`}>{acc(review.accuracy[c])}</span></td>,
            ])}
          </tr>
          <tr className="recap-sep" aria-hidden="true"><td colSpan={4} /></tr>
          {SHOWN.map((cat) => (
            <tr key={cat} className="recap-cat">
              <th scope="row">{CATEGORY_LABEL[cat]}</th>
              {cols.map((c, i) => {
                const n = review.counts[c][cat];
                return [
                  i === 1 ? <td key="icon" className="recap-icon"><CategoryIcon category={cat} size={30} title={false} /></td> : null,
                  <td key={c} className="num recap-count" style={{ color: `var(--c-${cat})` }}>
                    {n ? <button type="button" className="count-btn num" onClick={() => onJump(c, cat)} aria-label={`${n} ${CATEGORY_LABEL[cat]} pour ${name(c)} : aller au suivant`}>{n}</button> : 0}
                  </td>,
                ];
              })}
            </tr>
          ))}
        </tbody>
      </table>
      {game.chesscomAccuracy && (
        <p className="tiny dim">
          Précision affichée par Chess.com (autre méthode de calcul, non comparable directement) : {name('w')} {acc(game.chesscomAccuracy.white)}, {name('b')} {acc(game.chesscomAccuracy.black)}.
        </p>
      )}
    </section>
  );
}

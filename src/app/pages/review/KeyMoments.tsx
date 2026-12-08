// Moments clés d'un joueur : gaffes, erreurs et occasions manquées, avec accès direct au coup et à « Réessayer ».
import type { MoveReview, Color } from '../../../lib/types';
import { fmtSan, type Notation } from '../../../lib/notation';
import { CATEGORY_LABEL, CATEGORY_NAG } from '../../../lib/explain/labels';
import { CategoryIcon } from '../../components/CategoryIcon';

const MOMENTS = new Set(['blunder', 'mistake', 'miss']);
const num = (ply: number) => `${Math.ceil(ply / 2)}${ply % 2 ? '.' : '...'}`;

type Props = {
  moves: MoveReview[]; color: Color; name: string; notation: Notation; ply: number;
  onGo: (ply: number) => void; onRetry: (m: MoveReview) => void;
};

export function KeyMoments({ moves, color, name, notation, ply, onGo, onRetry }: Props) {
  const list = moves.filter((m) => m.color === color && MOMENTS.has(m.category));
  return (
    <section className="card moments" aria-labelledby="moments-title">
      <h2 id="moments-title" className="moments-title">Moments clés de {name} <span className="num dim">({list.length})</span></h2>
      {list.length === 0
        ? <p className="small dim">Aucune gaffe, erreur ni occasion manquée.</p>
        : (
          <ol className="moments-list">
            {list.map((m) => {
              const san = `${num(m.ply)} ${fmtSan(m.san, notation)}${CATEGORY_NAG[m.category] ?? ''}`;
              const pts = Math.max(0, Math.round(m.winBest - m.winPlayed));
              return (
                <li key={m.ply} className="moments-row">
                  <button type="button" className="moments-go" aria-current={m.ply === ply}
                    onClick={() => onGo(m.ply)} aria-label={`${san}, ${CATEGORY_LABEL[m.category]}, ${pts} points de chances de gain perdus : aller au coup`}>
                    <CategoryIcon category={m.category} size={18} title={false} />
                    <span className="mono">{san}</span>
                    <span className="num dim small">−{pts} pts</span>
                  </button>
                  {m.bestUci && <button type="button" className="btn btn-s" onClick={() => onRetry(m)} aria-label={`Réessayer ${san}`}>Réessayer</button>}
                </li>
              );
            })}
          </ol>
        )}
    </section>
  );
}

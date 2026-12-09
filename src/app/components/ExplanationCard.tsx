// Carte d'explication du coup courant : verdict, phrase courte et meilleur coup d'abord ; le détail (chances de
// gain, faits, suite du meilleur coup, réfutation, menace) se déplie à la demande.
import { useState, type ReactNode } from 'react';
import type { MoveReview } from '../../lib/types';
import type { Explanation } from '../../lib/explain/templates';
import { CATEGORY_LABEL, PHASE_LABEL } from '../../lib/explain/labels';
import { CategoryIcon } from './CategoryIcon';
import { fmtDuration } from '../format';

export type ExplainActive = 'best' | 'line' | 'refutation' | 'threat' | null;

type Props = {
  move: MoveReview; explanation: Explanation; active: ExplainActive;
  evalPlayed: string | null; evalBest: string | null; // évaluations affichables (point de vue des Blancs)
  onBest: () => void; onLine: () => void; onThreat: () => void; onRefutation: () => void;
  extra?: ReactNode; // Réessayer, Expliquer avec l'IA
  sourceNote?: ReactNode;
};

const KEY = 'explain-details';
function readOpen(): boolean { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } }
function writeOpen(v: boolean) { try { localStorage.setItem(KEY, v ? '1' : '0'); } catch { /* stockage indisponible */ } }

function EvalChip({ text }: { text: string | null }) {
  if (!text || text === '—') return null;
  const black = text.startsWith('−');
  return <span className={`eval-chip num${black ? ' is-black' : ''}`} title="Évaluation (point de vue des Blancs)">{text}</span>;
}

export function ExplanationCard({ move, explanation: e, active, evalPlayed, evalBest, onBest, onLine, onThreat, onRefutation, extra, sourceNote }: Props) {
  const [open, setOpenState] = useState(readOpen);
  const setOpen = (v: boolean) => { setOpenState(v); writeOpen(v); };
  const canThreat = move.facts.refutation.length > 0;
  const showingBest = active === 'best';
  const detailsId = `explain-details-${move.ply}`;
  return (
    <section className="card explain" aria-live="polite" aria-labelledby="explain-title">
      <header className="explain-head">
        <CategoryIcon category={move.category} size={34} />
        <h2 id="explain-title" className="explain-title">
          <span className="explain-move">{e.head}</span>{' '}
          <span className="explain-cat">{CATEGORY_LABEL[move.category]}</span>
        </h2>
        <EvalChip text={evalPlayed} />
      </header>
      <p className="explain-short">{e.short}</p>

      {e.bestMove && (
        <div className="explain-best">
          <CategoryIcon category="best" size={22} />
          <span>Meilleur coup : <strong className="mono">{e.bestMove}</strong></span>
          <EvalChip text={evalBest} />
        </div>
      )}

      {(e.bestMove || extra) && (
        <div className="explain-actions">
          {e.bestMove && (
            <button type="button" className={`btn${showingBest ? ' btn-primary' : ''}`} aria-pressed={showingBest} onClick={onBest}>
              {showingBest ? 'Revenir au coup joué' : 'Meilleur coup'}
            </button>
          )}
          {extra}
        </div>
      )}

      <button type="button" className="explain-toggle" aria-expanded={open} aria-controls={detailsId} onClick={() => setOpen(!open)}>
        <span aria-hidden="true" className="explain-caret">▸</span> {open ? 'Moins de détails' : 'Plus de détails'}
      </button>
      {open && (
        <div id={detailsId} className="explain-why">
          <ul>{e.why.map((w, i) => <li key={i}>{w}</li>)}</ul>
          {e.best && (
            <div className="explain-line">
              <p><span className="dim">Suite du meilleur coup</span><br /><span className="mono">{e.best}</span></p>
              <button type="button" className="btn btn-s" aria-pressed={active === 'line'} onClick={onLine}>Voir la suite</button>
            </div>
          )}
          {(e.refutation || canThreat) && (
            <div className="explain-line">
              {e.refutation && <p><span className="dim">Réfutation</span><br /><span className="mono">{e.refutation}</span></p>}
              <div className="row gap wrap">
                {e.refutation && <button type="button" className="btn btn-s" aria-pressed={active === 'refutation'} onClick={onRefutation}>Voir la réfutation</button>}
                {canThreat && <button type="button" className="btn btn-s" aria-pressed={active === 'threat'} onClick={onThreat}>Montrer la menace</button>}
              </div>
            </div>
          )}
          <p className="dim small">{PHASE_LABEL[move.phase]}{move.timeSpentMs !== null ? ` · ${fmtDuration(move.timeSpentMs)} de réflexion` : ''}</p>
        </div>
      )}
      {sourceNote && <p className="dim tiny explain-source">{sourceNote}</p>}
    </section>
  );
}

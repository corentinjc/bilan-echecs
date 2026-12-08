// Carte d'explication du coup courant, avec les interactions « Pourquoi ? », « Meilleur coup », etc.
import { useState, type ReactNode } from 'react';
import type { MoveReview } from '../../lib/types';
import type { Explanation } from '../../lib/explain/templates';
import { PHASE_LABEL } from '../../lib/explain/labels';
import { CategoryIcon } from './CategoryIcon';
import { fmtDuration } from '../format';

type Props = {
  move: MoveReview; explanation: Explanation; active: string | null;
  onBest: () => void; onThreat: () => void; onRefutation: () => void;
  extra?: ReactNode; // boutons P1 (Réessayer, Explorer)
  sourceNote?: ReactNode;
};

export function ExplanationCard({ move, explanation: e, active, onBest, onThreat, onRefutation, extra, sourceNote }: Props) {
  const [open, setOpen] = useState(false);
  const canThreat = move.facts.refutation.length > 0;
  return (
    <section className="card explain" aria-live="polite" aria-labelledby="explain-title">
      <header className="explain-head">
        <CategoryIcon category={move.category} size={28} />
        <div>
          <h2 id="explain-title" className="explain-title">{e.title}</h2>
          <p className="dim small">{PHASE_LABEL[move.phase]}{move.timeSpentMs !== null ? ` · ${fmtDuration(move.timeSpentMs)} de réflexion` : ''}</p>
        </div>
      </header>
      <p className="explain-short">{e.short}</p>
      <div className="explain-actions">
        <button type="button" className="btn" aria-expanded={open} onClick={() => setOpen(!open)}>Pourquoi ?</button>
        <button type="button" className="btn" aria-pressed={active === 'best'} disabled={!e.best} onClick={onBest}>Meilleur coup</button>
        <button type="button" className="btn" aria-pressed={active === 'threat'} disabled={!canThreat} onClick={onThreat}>Montrer la menace</button>
        <button type="button" className="btn" aria-pressed={active === 'refutation'} disabled={!e.refutation} onClick={onRefutation}>Voir la réfutation</button>
        {extra}
      </div>
      {open && (
        <div className="explain-why">
          <ul>{e.why.map((w, i) => <li key={i}>{w}</li>)}</ul>
          {e.best && <p><strong>Meilleure ligne :</strong> <span className="mono">{e.best}</span></p>}
          {e.refutation && <p><strong>Réfutation :</strong> <span className="mono">{e.refutation}</span></p>}
        </div>
      )}
      <p className="dim tiny explain-source">{sourceNote ?? 'Texte généré par règles à partir des faits calculés (aucune IA).'}</p>
    </section>
  );
}

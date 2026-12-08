// Revue pas à pas : la partie se déroule coup par coup, l'explication du coup s'affiche juste en dessous.
import { useEffect, useRef } from 'react';
import { scrollBelowHeader } from '../../hooks';

type Props = {
  ply: number; total: number; keyOnly: boolean; last: boolean;
  onPrev: () => void; onNext: () => void; onQuit: () => void; onFinish: () => void;
};

export function GuidedBar({ ply, total, keyOnly, last, onPrev, onNext, onQuit, onFinish }: Props) {
  const boxRef = useRef<HTMLElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  // À l'ouverture, l'échiquier et la barre reviennent à l'écran (sur mobile, l'échiquier est au-dessus de la barre)
  // et le focus va sur « Suivant » : le clavier peut enchaîner.
  useEffect(() => {
    nextRef.current?.focus({ preventScroll: true });
    const id = requestAnimationFrame(() => scrollBelowHeader(boxRef.current?.closest('.review-grid')));
    return () => cancelAnimationFrame(id);
  }, []);
  return (
    <section ref={boxRef} className="card guided" aria-label="Revue pas à pas">
      <div className="row-between">
        <p className="guided-title">Revue pas à pas{keyOnly ? ' · coups clés' : ''}</p>
        <span className="num dim small" aria-live="polite">Coup {ply}/{total}</span>
      </div>
      <div className="guided-progress" aria-hidden="true"><span style={{ width: `${total ? (ply / total) * 100 : 0}%` }} /></div>
      <div className="row gap">
        <button type="button" className="btn" onClick={onPrev} disabled={ply <= 1}>Précédent</button>
        <button ref={nextRef} type="button" className="btn btn-primary guided-next" onClick={last ? onFinish : onNext}>{last ? 'Terminer la revue' : 'Suivant'}</button>
        <button type="button" className="btn" onClick={onQuit}>Quitter</button>
      </div>
    </section>
  );
}

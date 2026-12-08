// Barre d'évaluation : verticale sur ordinateur, horizontale sur téléphone. Win% des Blancs.
import { fmtEval } from '../format';

type Props = { win: number; text: { cp: number | null; mate: number | null } | null; orientation: 'white' | 'black'; horizontal: boolean };

export function EvalBar({ win, text, orientation, horizontal }: Props) {
  const w = Math.max(2, Math.min(98, win));
  const whiteFirst = orientation === 'black'; // les Blancs du côté de l'échiquier où ils sont affichés
  const label = fmtEval(text);
  return (
    <div className={`evalbar ${horizontal ? 'evalbar-h' : 'evalbar-v'}`} role="meter" aria-valuemin={0} aria-valuemax={100}
      aria-valuenow={Math.round(win)} aria-label={`Évaluation ${label} (chances des Blancs ${Math.round(win)} %)`}>
      <div className="evalbar-white" style={horizontal
        ? { width: `${w}%`, [whiteFirst ? 'right' : 'left']: 0 }
        : { height: `${w}%`, [whiteFirst ? 'top' : 'bottom']: 0 }} />
      <span className={`evalbar-text num ${win >= 50 ? 'is-white' : 'is-black'}`}
        style={horizontal ? { [win >= 50 !== whiteFirst ? 'left' : 'right']: 4 } : { [win >= 50 !== whiteFirst ? 'bottom' : 'top']: 4 }}>
        {label}
      </span>
    </div>
  );
}

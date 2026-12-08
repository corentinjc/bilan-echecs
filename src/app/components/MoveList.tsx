// Liste des coups annotés. Un bouton par demi-coup ; le coup courant porte aria-current.
import { useEffect, useRef } from 'react';
import type { MoveReview } from '../../lib/types';
import { fmtSan, type Notation } from '../../lib/notation';
import { CATEGORY_LABEL, CATEGORY_NAG } from '../../lib/explain/labels';
import { CategoryIcon } from './CategoryIcon';
import { fmtClock } from '../format';

type Props = { sans: string[]; reviews: MoveReview[] | null; ply: number; onSelect: (ply: number) => void; notation: Notation; startPly?: number; clocks: (number | null)[] };

export function MoveList({ sans, reviews, ply, onSelect, notation, clocks }: Props) {
  const box = useRef<HTMLOListElement>(null);
  useEffect(() => {
    // Ne fait défiler que le conteneur de la liste, jamais la page (sinon la revue pas à pas sort de l'écran).
    const el = box.current?.querySelector<HTMLElement>('[aria-current="true"]');
    const c = box.current?.parentElement;
    if (!el || !c) return;
    const e = el.getBoundingClientRect(), b = c.getBoundingClientRect();
    if (e.top < b.top) c.scrollTop += e.top - b.top;
    else if (e.bottom > b.bottom) c.scrollTop += e.bottom - b.bottom;
  }, [ply]);
  const rows: number[] = [];
  for (let i = 0; i < sans.length; i += 2) rows.push(i);
  const cell = (i: number) => {
    if (i >= sans.length) return <span />;
    const p = i + 1, r = reviews?.[i];
    return (
      <button type="button" className="move-btn" aria-current={p === ply} onClick={() => onSelect(p)}
        aria-label={`${fmtSan(sans[i]!, notation)}${r ? `, ${CATEGORY_LABEL[r.category]}` : ''}`}
        title={clocks[i] !== null && clocks[i] !== undefined ? `Pendule : ${fmtClock(clocks[i]!)}` : undefined}>
        {r && <CategoryIcon category={r.category} size={15} title={false} />}
        <span className="mono">{fmtSan(sans[i]!, notation)}{r && CATEGORY_NAG[r.category] && <span className="nag" aria-hidden="true">{CATEGORY_NAG[r.category]}</span>}</span>
      </button>
    );
  };
  return (
    <ol ref={box} className="movelist" aria-label="Coups de la partie">
      {rows.map((i) => (
        <li key={i} className="movelist-row">
          <span className="movelist-num num dim">{i / 2 + 1}.</span>
          {cell(i)}
          {cell(i + 1)}
        </li>
      ))}
    </ol>
  );
}

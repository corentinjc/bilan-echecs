// Liste des coups annotés. Un bouton par demi-coup ; le coup courant porte aria-current.
import { useEffect, useRef } from 'react';
import type { MoveReview } from '../../lib/types';
import { fmtSan, type Notation } from '../../lib/notation';
import { CATEGORY_LABEL } from '../../lib/explain/labels';
import { CategoryIcon } from './CategoryIcon';
import { fmtClock } from '../format';

type Props = { sans: string[]; reviews: MoveReview[] | null; ply: number; onSelect: (ply: number) => void; notation: Notation; startPly?: number; clocks: (number | null)[] };

export function MoveList({ sans, reviews, ply, onSelect, notation, clocks }: Props) {
  const box = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const el = box.current?.querySelector<HTMLElement>('[aria-current="true"]');
    el?.scrollIntoView({ block: 'nearest' });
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
        <span className="mono">{fmtSan(sans[i]!, notation)}</span>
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

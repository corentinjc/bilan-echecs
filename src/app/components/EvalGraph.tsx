// Graphe d'évaluation (Win% des Blancs) en SVG ; un clic positionne la partie, les flèches du clavier aussi.
import { useRef } from 'react';
import type { MoveReview } from '../../lib/types';
import { CATEGORY_LABEL } from '../../lib/explain/labels';
import { KEY_CATEGORIES } from '../../lib/analysis/classify';
import type { Division } from '../../lib/analysis/divider';

type Props = { wins: number[]; moves: MoveReview[]; ply: number; onSelect: (ply: number) => void; division: Division | null };
const W = 600, H = 120;

export function EvalGraph({ wins, moves, ply, onSelect, division }: Props) {
  const ref = useRef<SVGSVGElement>(null);
  const n = Math.max(1, wins.length - 1);
  const x = (i: number) => (i / n) * W, y = (w: number) => H - (w / 100) * H;
  const pts = wins.map((w, i) => `${x(i).toFixed(1)},${y(w).toFixed(1)}`).join(' ');
  const area = `0,${H} ${pts} ${W},${H}`;
  const pick = (clientX: number) => {
    const r = ref.current!.getBoundingClientRect();
    onSelect(Math.max(0, Math.min(n, Math.round(((clientX - r.left) / r.width) * n))));
  };
  const keys = moves.filter((m) => KEY_CATEGORIES.includes(m.category));
  return (
    <div className="evalgraph-wrap">
    <svg ref={ref} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="evalgraph"
      role="slider" tabIndex={0} aria-label="Graphe d'évaluation : choisir un coup" aria-valuemin={0} aria-valuemax={n} aria-valuenow={ply}
      onClick={(e) => pick(e.clientX)}
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft') { e.preventDefault(); e.stopPropagation(); onSelect(Math.max(0, ply - 1)); }
        if (e.key === 'ArrowRight') { e.preventDefault(); e.stopPropagation(); onSelect(Math.min(n, ply + 1)); }
      }}>
      <rect width={W} height={H} fill="var(--eval-black)" />
      <polygon points={area} fill="var(--eval-white)" className="evalgraph-area" />
      <line x1={0} x2={W} y1={H / 2} y2={H / 2} stroke="var(--text-dim)" strokeOpacity={0.5} strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />
      {division && [division.middle, division.end].map((d, k) => d !== null && (
        <line key={k} x1={x(d)} x2={x(d)} y1={0} y2={H} stroke="var(--accent)" strokeOpacity={0.6} strokeDasharray="2 3" vectorEffect="non-scaling-stroke" />
      ))}
      <line x1={x(ply)} x2={x(ply)} y1={0} y2={H} stroke="var(--accent)" strokeWidth={2} vectorEffect="non-scaling-stroke" />
    </svg>
    {/* Points des coups clés en HTML : l'SVG étiré déformerait les cercles. */}
    {keys.map((m) => (
      <span key={m.ply} className="evalgraph-dot" title={`Coup ${m.ply} : ${CATEGORY_LABEL[m.category]}`}
        style={{ left: `${(m.ply / n) * 100}%`, top: `${100 - (wins[m.ply] ?? 50)}%`, background: `var(--c-${m.category})` }} />
    ))}
    </div>
  );
}

// Icônes de catégorie : la forme extérieure et le glyphe portent l'information (lisible sans la couleur).
import type { Category } from '../../lib/types';
import { CATEGORY_LABEL } from '../../lib/explain/labels';

const OUTER: Record<string, string> = {
  burst: 'M16 1l3.2 5.4 6-1.6-1.6 6L29 14l-5.4 3.2 1.6 6-6-1.6L16 27l-3.2-5.4-6 1.6 1.6-6L3 14l5.4-3.2-1.6-6 6 1.6z',
  hexagon: 'M16 2l12 7v14l-12 7-12-7V9z',
  circle: 'M16 3a13 13 0 1 1 0 26a13 13 0 1 1 0-26z',
  square: 'M7 4h18a3 3 0 0 1 3 3v18a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3z',
  triangle: 'M16 2.5l14 25H2z',
  diamond: 'M16 1.5l14.5 14.5L16 30.5 1.5 16z',
  octagon: 'M10.5 2.5h11l8 8v11l-8 8h-11l-8-8v-11z',
};

const SPEC: Record<Category, { outer: keyof typeof OUTER; glyph: string; ink: string; y?: number }> = {
  brilliant: { outer: 'burst', glyph: '!!', ink: '#06222a' },
  great: { outer: 'hexagon', glyph: '!', ink: '#0d1433' },
  best: { outer: 'circle', glyph: 'check', ink: '#082a17' },
  excellent: { outer: 'circle', glyph: '+', ink: '#0c2a13' },
  good: { outer: 'circle', glyph: 'dot', ink: '#1a231c' },
  book: { outer: 'square', glyph: 'book', ink: '#2a1e0c' },
  inaccuracy: { outer: 'triangle', glyph: '?!', ink: '#2b2300', y: 22.5 },
  mistake: { outer: 'triangle', glyph: '?', ink: '#2e1600', y: 22.5 },
  miss: { outer: 'diamond', glyph: 'cross', ink: '#2e0b13' },
  blunder: { outer: 'octagon', glyph: '??', ink: '#ffffff' },
  forced: { outer: 'square', glyph: 'arrow', ink: '#14171c' },
};

function Glyph({ g, ink, y = 21 }: { g: string; ink: string; y?: number }) {
  const stroke = { stroke: ink, strokeWidth: 3.2, fill: 'none', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  switch (g) {
    case 'check': return <path d="M9.5 16.5l4.5 4.5 8.5-9" {...stroke} />;
    case 'dot': return <circle cx="16" cy="16" r="3.2" fill={ink} />;
    case 'cross': return <path d="M11.5 11.5l9 9M20.5 11.5l-9 9" {...stroke} />;
    case 'book': return <path d="M9 10.5h6v11H9zM17 10.5h6v11h-6z" {...stroke} strokeWidth={2.4} />;
    case 'arrow': return <path d="M9 16h13M17.5 11.5L22 16l-4.5 4.5" {...stroke} />;
    case '+': return <path d="M16 10v12M10 16h12" {...stroke} />;
    default:
      return <text x="16" y={y} textAnchor="middle" fontSize={g.length > 1 ? 13 : 16} fontWeight="800" fill={ink}
        style={{ fontFamily: 'var(--font-sans)', letterSpacing: '-0.5px' }}>{g}</text>;
  }
}

export function CategoryIcon({ category, size = 20, title = true }: { category: Category; size?: number; title?: boolean }) {
  const s = SPEC[category];
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" role="img" aria-label={CATEGORY_LABEL[category]} style={{ flex: 'none' }}>
      {title && <title>{CATEGORY_LABEL[category]}</title>}
      <path d={OUTER[s.outer]} fill={`var(--c-${category})`} stroke="rgba(0,0,0,.35)" strokeWidth="1" />
      <Glyph g={s.glyph} ink={s.ink} y={s.y} />
    </svg>
  );
}

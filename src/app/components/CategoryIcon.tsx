// Icônes de catégorie : pastille ronde colorée ; le glyphe blanc (!!, !, étoile, pouce, coche, ?!, ?, croix, ??,
// livre, flèche) porte l'information et reste lisible sans la couleur. Dessins propres à ce projet.
import type { Category } from '../../lib/types';
import { CATEGORY_LABEL } from '../../lib/explain/labels';

const GLYPH: Record<Category, string> = {
  brilliant: '!!', great: '!', best: 'star', excellent: 'thumb', good: 'check', book: 'book',
  inaccuracy: '?!', mistake: '?', miss: 'cross', blunder: '??', forced: 'arrow',
};

const INK = '#ffffff';

function Glyph({ g }: { g: string }) {
  const stroke = { stroke: INK, strokeWidth: 3.4, fill: 'none', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  switch (g) {
    case 'star': return <path d="M16 7.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8-5.2-2.8-5.2 2.8 1-5.8-4.3-4.1 5.9-.8z" fill={INK} />;
    case 'thumb': return <path d="M9 15h3.5v9H9zM14 24h7.2a2 2 0 0 0 2-1.6l1.2-5.6a2 2 0 0 0-2-2.4H18.5l.7-3.6a1.8 1.8 0 0 0-3.3-1.3L14 14.6z" fill={INK} />;
    case 'check': return <path d="M10 16.5l4 4 8-8.5" {...stroke} />;
    case 'cross': return <path d="M11.5 11.5l9 9M20.5 11.5l-9 9" {...stroke} />;
    case 'book': return <path d="M8 10c3-1 6-.5 7.2 1v12c-1.2-1.4-4.2-2-7.2-1zM24 10c-3-1-6-.5-7.2 1v12c1.2-1.4 4.2-2 7.2-1z" fill={INK} />;
    case 'arrow': return <path d="M9 16h13M17.5 11.5L22 16l-4.5 4.5" {...stroke} />;
    default:
      return <text x="16" y="21.6" textAnchor="middle" fontSize={g.length > 1 ? 14 : 17} fontWeight="900" fill={INK}
        style={{ fontFamily: 'var(--font-sans)', letterSpacing: '-1px' }}>{g}</text>;
  }
}

export function CategoryIcon({ category, size = 20, title = true }: { category: Category; size?: number; title?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" role="img" aria-label={CATEGORY_LABEL[category]} style={{ flex: 'none' }}>
      {title && <title>{CATEGORY_LABEL[category]}</title>}
      <circle cx="16" cy="16" r="15" fill={`var(--c-${category})`} />
      <circle cx="16" cy="16" r="15" fill="none" stroke="rgba(0,0,0,.18)" strokeWidth="1.2" />
      <Glyph g={GLYPH[category]} />
    </svg>
  );
}

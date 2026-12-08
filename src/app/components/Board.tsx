// Échiquier : react-chessboard (MIT) avec les pièces cburnett (GPLv2+) et les couleurs du thème.
import { Chessboard, type Arrow, type PieceRenderObject } from 'react-chessboard';
import type { CSSProperties } from 'react';
import type { Category } from '../../lib/types';
import { CategoryIcon } from './CategoryIcon';

const KEYS = ['wK', 'wQ', 'wR', 'wB', 'wN', 'wP', 'bK', 'bQ', 'bR', 'bB', 'bN', 'bP'];
const pieces: PieceRenderObject = Object.fromEntries(KEYS.map((k) => [k, (p?: { svgStyle?: CSSProperties }) => (
  <img src={`/pieces/cburnett/${k}.svg`} alt="" draggable={false} style={{ width: '100%', height: '100%', ...p?.svgStyle }} />
)]));

export type BoardArrow = { from: string; to: string; kind: 'best' | 'threat' | 'line' | 'played' };
const ARROW_COLOR: Record<BoardArrow['kind'], string> = {
  best: 'rgba(70, 196, 130, .85)', threat: 'rgba(214, 51, 63, .8)', line: 'rgba(125, 151, 255, .85)', played: 'rgba(227, 165, 53, .7)',
};

type Props = {
  id: string;
  fen: string;
  orientation: 'white' | 'black';
  lastMove?: { from: string; to: string } | null;
  icon?: { square: string; category: Category } | null;
  arrows?: BoardArrow[];
  onDrop?: (from: string, to: string, promotion?: string) => boolean;
  highlight?: string[]; // cases mises en évidence (indice)
  label: string;
};

export function Board({ id, fen, orientation, lastMove, icon, arrows = [], onDrop, highlight = [], label }: Props) {
  const squareStyles: Record<string, CSSProperties> = {};
  if (lastMove) for (const s of [lastMove.from, lastMove.to]) squareStyles[s] = { background: 'var(--board-hl)' };
  for (const s of highlight) squareStyles[s] = { ...squareStyles[s], boxShadow: 'inset 0 0 0 4px var(--accent)' };
  const a: Arrow[] = arrows.filter((x) => x.from !== x.to).map((x) => ({ startSquare: x.from, endSquare: x.to, color: ARROW_COLOR[x.kind] }));
  return (
    <div role="img" aria-label={label} className="board-wrap">
      <Chessboard options={{
        id, position: fen, boardOrientation: orientation, pieces, arrows: a, squareStyles,
        darkSquareStyle: { backgroundColor: 'var(--board-dark)' }, lightSquareStyle: { backgroundColor: 'var(--board-light)' },
        darkSquareNotationStyle: { color: 'var(--board-light)', fontFamily: 'var(--font-mono)', fontSize: 11 },
        lightSquareNotationStyle: { color: 'var(--board-dark)', fontFamily: 'var(--font-mono)', fontSize: 11 },
        allowDragging: !!onDrop, allowDrawingArrows: true, clearArrowsOnPositionChange: true,
        animationDurationInMs: 180, showAnimations: !matchMedia('(prefers-reduced-motion: reduce)').matches,
        onPieceDrop: onDrop ? ({ sourceSquare, targetSquare, piece }) => {
          if (!targetSquare) return false;
          const promo = /P$/.test(piece.pieceType) && /[18]$/.test(targetSquare) ? 'q' : undefined;
          return onDrop(sourceSquare, targetSquare, promo);
        } : undefined,
        squareRenderer: ({ square, children }) => (
          <div style={{ position: 'relative', width: '100%', height: '100%' }}>
            {children}
            {icon?.square === square && (
              <span className="board-icon"><CategoryIcon category={icon.category} size={26} /></span>
            )}
          </div>
        ),
      }} />
    </div>
  );
}

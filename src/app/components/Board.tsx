// Échiquier : react-chessboard (MIT) avec les pièces cburnett (GPLv2+) et les couleurs du thème.
import { Chessboard, type Arrow, type PieceRenderObject } from 'react-chessboard';
import { useMemo, type CSSProperties } from 'react';
import type { Category } from '../../lib/types';
import { CategoryIcon } from './CategoryIcon';
import { ResultIcon, type ResultKind } from './ResultIcon';
import { boardEnding, endingLabel } from '../../lib/chess/ending';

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
  // Mat ou pat dans la position affichée : pastille sur chaque roi, comme en fin de partie sur Chess.com.
  const ending = useMemo(() => boardEnding(fen), [fen]);
  const result: Record<string, ResultKind> = {};
  if (ending?.kind === 'checkmate') {
    const loser = ending.winner === 'w' ? 'b' : 'w';
    result[ending.kings[ending.winner]] = 'win'; result[ending.kings[loser]] = 'mated';
  } else if (ending) { result[ending.kings.w] = 'draw'; result[ending.kings.b] = 'draw'; }
  const a: Arrow[] = arrows.filter((x) => x.from !== x.to).map((x) => ({ startSquare: x.from, endSquare: x.to, color: ARROW_COLOR[x.kind] }));
  return (
    <div role="img" aria-label={ending ? `${label}. ${endingLabel(ending)}` : label} className="board-wrap">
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
        squareRenderer: ({ square, children }) => {
          // Pastilles d'une case du bord droit ou du haut : rentrées dans l'échiquier, sinon coupées par son cadre.
          const edge = `${square[0] === (orientation === 'white' ? 'h' : 'a') ? ' edge-r' : ''}${square[1] === (orientation === 'white' ? '8' : '1') ? ' edge-t' : ''}`;
          return (
          <div style={{ position: 'relative', width: '100%', height: '100%' }}>
            {children}
            {icon?.square === square && (
              <span className={`board-icon${edge}`}><CategoryIcon category={icon.category} size={26} /></span>
            )}
            {result[square] && (
              // Si le roi vainqueur vient de jouer (roque qui mate), la pastille passe dans l'autre coin.
              <span className={`board-icon${icon?.square === square ? ` board-icon-left${edge.includes('edge-t') ? ' edge-t' : ''}` : edge}`}><ResultIcon kind={result[square]} /></span>
            )}
          </div>
          );
        },
      }} />
    </div>
  );
}

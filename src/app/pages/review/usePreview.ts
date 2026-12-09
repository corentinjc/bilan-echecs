// Lecture animée d'une ligne (suite du meilleur coup, réfutation) au-dessus de la partie. « best » montre le
// meilleur coup seul, joué d'emblée sur l'échiquier, sans la suite.
import { useEffect, useState } from 'react';
import type { Move } from 'chess.js';

export type Preview = { kind: 'best' | 'line' | 'refutation'; label: string; startFen: string; moves: Move[]; idx: number; playing: boolean };

export function usePreview() {
  const [p, setP] = useState<Preview | null>(null);
  useEffect(() => {
    if (!p?.playing) return;
    if (p.idx >= p.moves.length) { setP({ ...p, playing: false }); return; }
    const t = setTimeout(() => setP({ ...p, idx: p.idx + 1 }), p.idx === 0 ? 900 : 800);
    return () => clearTimeout(t);
  }, [p]);
  return {
    preview: p,
    start: (kind: Preview['kind'], label: string, startFen: string, moves: Move[]) =>
      setP(kind === 'best' ? { kind, label, startFen, moves, idx: moves.length, playing: false } : { kind, label, startFen, moves, idx: 0, playing: true }),
    step: (d: number) => p && setP({ ...p, playing: false, idx: Math.max(0, Math.min(p.moves.length, p.idx + d)) }),
    replay: () => p && setP({ ...p, idx: 0, playing: true }),
    stop: () => setP(null),
  };
}

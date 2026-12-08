// Écran de bilan d'une partie.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../store';
import { reviewHref, useMediaQuery } from '../hooks';
import { useReviewData } from './review/data';
import { usePreview } from './review/usePreview';
import { Board, type BoardArrow } from '../components/Board';
import { EvalBar } from '../components/EvalBar';
import { EvalGraph } from '../components/EvalGraph';
import { MoveList } from '../components/MoveList';
import { ExplanationCard } from '../components/ExplanationCard';
import { PlayersPanel } from './review/PlayersPanel';
import { AnalysisStatusBar } from './review/AnalysisStatusBar';
import { KEY_CATEGORIES } from '../../lib/analysis/classify';
import { explainMove } from '../../lib/explain/templates';
import { fmtSan } from '../../lib/notation';
import { CATEGORY_LABEL } from '../../lib/explain/labels';
import { fmtDate, fmtTimeControl, OUTCOME_LABEL, END_REASON_LABEL, opponent, playSan } from '../format';
import type { Color } from '../../lib/types';

export function Review({ uuid, initialPly }: { uuid: string; initialPly: number | null }) {
  const { settings } = useApp();
  const n = settings.notation;
  const { game, analysis, review, evals, replayed, loading } = useReviewData(uuid);
  const mobile = useMediaQuery('(max-width: 900px)');
  const total = replayed?.moves.length ?? 0;
  const [ply, setPlyState] = useState<number>(initialPly ?? 0);
  const [flip, setFlip] = useState(false);
  const [view, setView] = useState<Color | null>(null);
  const [keyMode, setKeyMode] = useState(false);
  const [threat, setThreat] = useState(false);
  const pv = usePreview();
  const viewpoint: Color = view ?? game?.myColor ?? 'w';

  const setPly = useCallback((p: number) => {
    const c = Math.max(0, Math.min(total, p));
    setPlyState(c); setThreat(false); pv.stop();
    history.replaceState(null, '', reviewHref(uuid, c));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [total, uuid]);

  useEffect(() => { if (initialPly === null && game && total) setPlyState(0); }, [game?.uuid]); // eslint-disable-line react-hooks/exhaustive-deps

  const keyPlies = useMemo(() => (review?.moves ?? []).filter((m) => m.color === viewpoint && KEY_CATEGORIES.includes(m.category)).map((m) => m.ply), [review, viewpoint]);
  const next = useCallback((d: 1 | -1) => {
    if (!keyMode || !keyPlies.length) return setPly(ply + d);
    const t = d > 0 ? keyPlies.find((p) => p > ply) : [...keyPlies].reverse().find((p) => p < ply);
    if (t !== undefined) setPly(t);
  }, [keyMode, keyPlies, ply, setPly]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest('input, select, textarea, [role="slider"]') || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'ArrowLeft') { e.preventDefault(); if (pv.preview) pv.step(-1); else next(-1); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); if (pv.preview) pv.step(1); else next(1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); setPly(0); }
      else if (e.key === 'ArrowDown') { e.preventDefault(); setPly(total); }
      else if (e.key === 'f' || e.key === 'F') setFlip((f) => !f);
      else if (e.key === 'Escape') { pv.stop(); setThreat(false); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [next, setPly, total, pv]);

  const touch = useRef<{ x: number; y: number } | null>(null);
  const move = ply > 0 ? review?.moves[ply - 1] ?? null : null;
  const expl = useMemo(() => (move ? explainMove(move, n) : null), [move, n]);

  if (loading) return <p className="dim">Chargement…</p>;
  if (!game || !replayed) return <div className="card"><p>Partie introuvable dans les données locales.</p><a className="btn" href="#/">Retour à la liste</a></div>;

  const orientation: 'white' | 'black' = (viewpoint === 'w') !== flip ? 'white' : 'black';
  const p = pv.preview;
  const pMove = p && p.idx > 0 ? p.moves[p.idx - 1]! : null;
  const fen = p ? (pMove ? pMove.after : p.startFen) : replayed.fens[ply]!;
  const played = ply > 0 ? replayed.moves[ply - 1]! : null;
  const arrows: BoardArrow[] = [];
  if (p) { if (p.idx === 0 && p.moves[0]) arrows.push({ from: p.moves[0].from, to: p.moves[0].to, kind: p.kind === 'best' ? 'best' : 'threat' }); }
  else if (move) {
    if (move.bestUci && move.bestUci !== move.uci && !['book', 'forced', 'best'].includes(move.category) && move.loss >= 0.02)
      arrows.push({ from: move.bestUci.slice(0, 2), to: move.bestUci.slice(2, 4), kind: 'best' });
    if (threat) { const t = playSan(move.fenAfter, move.facts.refutation.slice(0, 1))[0]; if (t) arrows.push({ from: t.from, to: t.to, kind: 'threat' }); }
  }
  const lastMove = p ? (pMove ? { from: pMove.from, to: pMove.to } : null) : played ? { from: played.from, to: played.to } : null;
  const icon = !p && move && played ? { square: played.to, category: move.category } : null;
  const ev = !p && evals ? evals[ply] ?? null : null;
  const opp = opponent(game);
  const boardLabel = `Échiquier, ${p ? `${p.label}, coup ${p.idx} sur ${p.moves.length}` : ply === 0 ? 'position initiale' : `après ${fmtSan(played!.san, n)}${move ? ` (${CATEGORY_LABEL[move.category]})` : ''}`}`;

  return (
    <div className="review">
      <header className="review-head">
        <div>
          <h1 className="h2">{game.white.username} <span className="dim num">({game.white.rating})</span> – {game.black.username} <span className="dim num">({game.black.rating})</span></h1>
          <p className="dim small">
            {fmtDate(game.endTime)} · {fmtTimeControl(game)} · {OUTCOME_LABEL[game.outcome]} ({END_REASON_LABEL[game.endReason] ?? game.endReason})
            {review?.opening ? ` · ${review.opening.eco} ${review.opening.name}` : game.openingName ? ` · ${game.openingName}` : ''}
            {' · '}<a href={game.url} target="_blank" rel="noreferrer noopener">Voir sur Chess.com</a>
          </p>
        </div>
      </header>
      <AnalysisStatusBar game={game} analysis={analysis} />

      <div className="review-grid">
        <div className="review-board"
          onTouchStart={(e) => { const t = e.touches[0]!; touch.current = { x: t.clientX, y: t.clientY }; }}
          onTouchEnd={(e) => {
            const s = touch.current, t = e.changedTouches[0]!; touch.current = null;
            if (!s) return; const dx = t.clientX - s.x, dy = t.clientY - s.y;
            if (Math.abs(dx) > 60 && Math.abs(dx) > 2 * Math.abs(dy)) { if (p) pv.step(dx < 0 ? 1 : -1); else next(dx < 0 ? 1 : -1); }
          }}>
          {evals && <EvalBar win={ev?.win ?? 50} text={ev?.text ?? null} orientation={orientation} horizontal={mobile} />}
          <Board id="review" fen={fen} orientation={orientation} lastMove={lastMove} icon={icon} arrows={arrows} label={boardLabel} />
        </div>

        <div className="review-side">
          {p && (
            <div className="card preview-bar" role="status">
              <span><strong>{p.label}</strong> <span className="num dim">{p.idx}/{p.moves.length}</span></span>
              <div className="row gap">
                <button type="button" className="btn" onClick={() => pv.step(-1)} aria-label="Coup précédent de la ligne">◀</button>
                <button type="button" className="btn" onClick={() => pv.step(1)} aria-label="Coup suivant de la ligne">▶</button>
                <button type="button" className="btn" onClick={pv.replay}>Rejouer</button>
                <button type="button" className="btn btn-primary" onClick={pv.stop}>Revenir à la partie</button>
              </div>
            </div>
          )}
          {evals && <EvalGraph wins={evals.map((e) => e.win)} moves={review?.moves ?? []} ply={ply} onSelect={setPly} division={review?.division ?? null} />}

          <nav className="review-nav" aria-label="Navigation dans la partie">
            <button type="button" className="btn nav-btn" onClick={() => setPly(0)} aria-label="Début (flèche haut)">⏮</button>
            <button type="button" className="btn nav-btn" onClick={() => next(-1)} aria-label={keyMode ? 'Coup clé précédent' : 'Coup précédent (flèche gauche)'}>◀</button>
            <span className="num dim nav-pos" aria-live="polite">{ply}/{total}</span>
            <button type="button" className="btn nav-btn" onClick={() => next(1)} aria-label={keyMode ? 'Coup clé suivant' : 'Coup suivant (flèche droite)'}>▶</button>
            <button type="button" className="btn nav-btn" onClick={() => setPly(total)} aria-label="Fin (flèche bas)">⏭</button>
          </nav>
          <div className="row gap wrap">
            <button type="button" className="btn" aria-pressed={keyMode} disabled={!review} onClick={() => setKeyMode(!keyMode)}
              title="Ne parcourir que les gaffes, erreurs, occasions manquées, brillants et très bons coups">
              Coups clés{review ? <span className="num dim"> ({keyPlies.length})</span> : null}
            </button>
            <button type="button" className="btn" onClick={() => setView(viewpoint === game.myColor ? (game.myColor === 'w' ? 'b' : 'w') : game.myColor)}>
              Point de vue : {viewpoint === game.myColor ? 'le mien' : `${opp.username}`}
            </button>
            <button type="button" className="btn" onClick={() => setFlip(!flip)} aria-pressed={flip} title="Raccourci : F">Retourner</button>
          </div>

          {move && expl && (
            <ExplanationCard move={move} explanation={expl} active={p?.kind ?? (threat ? 'threat' : null)}
              onBest={() => pv.start('best', 'Meilleure ligne', move.fenBefore, playSan(move.fenBefore, move.facts.bestLine.length ? move.facts.bestLine : [move.bestSan ?? '']))}
              onThreat={() => { pv.stop(); setThreat(!threat); }}
              onRefutation={() => pv.start('refutation', 'Réfutation', move.fenAfter, playSan(move.fenAfter, move.facts.refutation))} />
          )}
          {threat && move && <p className="small" role="status">Menace : l'adversaire répondrait <span className="mono">{fmtSan(move.facts.refutation[0] ?? '', n)}</span> (flèche rouge).</p>}
          {review && <PlayersPanel game={game} review={review} viewpoint={viewpoint} onJump={(c, cat) => {
            const t = review.moves.find((m) => m.color === c && m.category === cat && m.ply > ply) ?? review.moves.find((m) => m.color === c && m.category === cat);
            if (t) setPly(t.ply);
          }} />}
          <div className="card movelist-card">
            <MoveList sans={game.sanMoves} reviews={review?.moves ?? null} ply={ply} onSelect={setPly} notation={n} clocks={game.clocksMs} />
          </div>
        </div>
      </div>
    </div>
  );
}

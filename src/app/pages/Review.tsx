// Écran de bilan d'une partie.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../store';
import { parseHash, reviewHref, scrollBelowHeader, useMediaQuery } from '../hooks';
import { useReviewData } from './review/data';
import { usePreview } from './review/usePreview';
import { useSandbox } from './review/useSandbox';
import { SandboxPanel, sandboxEval } from './review/SandboxPanel';
import { useGameLlmCost, useLlmExplanation, type LlmState } from './review/useLlmExplanation';
import { Board, type BoardArrow } from '../components/Board';
import { ResultIcon } from '../components/ResultIcon';
import { boardEnding } from '../../lib/chess/ending';
import { EvalBar } from '../components/EvalBar';
import { EvalGraph } from '../components/EvalGraph';
import { MoveList } from '../components/MoveList';
import { ExplanationCard } from '../components/ExplanationCard';
import { PlayersPanel } from './review/PlayersPanel';
import { PlayerBar } from './review/PlayerBar';
import { flipOutcome, gameSummary } from '../../lib/explain/summary';
import { AnalysisStatusBar } from './review/AnalysisStatusBar';
import { GuidedBar } from './review/GuidedBar';
import { KeyMoments } from './review/KeyMoments';
import { KEY_CATEGORIES } from '../../lib/analysis/classify';
import { hintFor } from '../../lib/analysis/retry';
import { engineSettings } from '../../lib/engine/settings';
import { explainMove } from '../../lib/explain/templates';
import { fmtSan } from '../../lib/notation';
import { CATEGORY_LABEL } from '../../lib/explain/labels';
import { fmtDate, fmtEval, fmtTimeControl, OUTCOME_LABEL, END_REASON_LABEL, opponent, playSan } from '../format';
import type { Category, Color, MoveReview } from '../../lib/types';

const RETRY_CATEGORIES: Category[] = ['inaccuracy', 'mistake', 'miss', 'blunder'];
const fmtUsd = (x: number) => `${x.toLocaleString('fr-FR', { minimumFractionDigits: 3, maximumFractionDigits: 3 })} $`;

function llmNote(l: LlmState): string | undefined {
  switch (l.status) {
    case 'ok': return `Reformulé par Claude (${fmtUsd(l.costUsd)}), vérifié.`;
    case 'loading': return 'Reformulation par Claude…';
    case 'rejected': return `Reformulation rejetée (${l.reason}) : texte par règles.`;
    case 'error': return `Claude indisponible (${l.message}) : texte par règles.`;
    default: return undefined;
  }
}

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
  const [guided, setGuided] = useState(false);
  const pv = usePreview();
  const sb = useSandbox(engineSettings(settings.mode).depth);
  const viewpoint: Color = view ?? game?.myColor ?? 'w';

  const setPly = useCallback((p: number) => {
    const c = Math.max(0, Math.min(total, p));
    setPlyState(c); setThreat(false); pv.stop(); sb.close();
    history.replaceState(null, '', reviewHref(uuid, c));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [total, uuid]);

  useEffect(() => { if (initialPly === null && game && total) setPlyState(0); }, [game?.uuid]); // eslint-disable-line react-hooks/exhaustive-deps
  // Lien vers un autre coup de la même partie (même composant monté) : suivre le ?coup= de l'adresse.
  useEffect(() => {
    const onHash = () => { const r = parseHash(location.hash); if (r.name === 'review' && r.uuid === uuid && r.ply !== null) setPly(r.ply); };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, [setPly, uuid]);

  const keyPlies = useMemo(() => (review?.moves ?? []).filter((m) => m.color === viewpoint && KEY_CATEGORIES.includes(m.category)).map((m) => m.ply), [review, viewpoint]);
  const next = useCallback((d: 1 | -1) => {
    if (!keyMode || !keyPlies.length) return setPly(ply + d);
    const t = d > 0 ? keyPlies.find((p) => p > ply) : [...keyPlies].reverse().find((p) => p < ply);
    if (t !== undefined) setPly(t);
  }, [keyMode, keyPlies, ply, setPly]);

  const grid = useRef<HTMLDivElement>(null);
  const retry = (m: MoveReview) => {
    setPly(m.ply); pv.stop(); setThreat(false); sb.startRetry(m);
    requestAnimationFrame(() => scrollBelowHeader(grid.current));
  };
  const startGuided = () => { setGuided(true); setPly(keyMode && keyPlies.length ? keyPlies[0]! : 1); };
  const guidedLast = keyMode && keyPlies.length ? !keyPlies.some((k) => k > ply) : ply >= total;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest('input, select, textarea, [role="slider"]') || e.metaKey || e.ctrlKey || e.altKey) return;
      if (sb.state) { // bac à sable : Échap ferme, flèche gauche annule un coup d'exploration
        if (e.key === 'Escape') sb.close();
        else if (e.key === 'ArrowLeft' && sb.state.mode === 'explore') { e.preventDefault(); sb.undo(); }
        else if (e.key === 'f' || e.key === 'F') setFlip((f) => !f);
        return;
      }
      const line = pv.preview && pv.preview.kind !== 'best'; // le meilleur coup seul n'a pas de suite à parcourir
      if (e.key === 'ArrowLeft') { e.preventDefault(); if (line) pv.step(-1); else next(-1); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); if (line) pv.step(1); else next(1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); setPly(0); }
      else if (e.key === 'ArrowDown') { e.preventDefault(); setPly(total); }
      else if (e.key === 'f' || e.key === 'F') setFlip((f) => !f);
      else if (e.key === 'Escape') { pv.stop(); setThreat(false); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [next, setPly, total, pv, sb]);

  const touch = useRef<{ x: number; y: number } | null>(null);
  const move = ply > 0 ? review?.moves[ply - 1] ?? null : null;
  const llm = useLlmExplanation(move, n, settings.llm);
  const llmCost = useGameLlmCost(review?.moves, n);
  const base = useMemo(() => (move ? explainMove(move, n) : null), [move, n]);
  const expl = base && llm.status === 'ok' ? { ...base, short: llm.short, why: llm.why, source: 'claude' as const } : base;

  if (loading) return <p className="dim">Chargement…</p>;
  if (!game || !replayed) return <div className="card"><p>Partie introuvable dans les données locales.</p><a className="btn" href="#/">Retour à la liste</a></div>;

  const orientation: 'white' | 'black' = (viewpoint === 'w') !== flip ? 'white' : 'black';
  const sbs = sb.state;
  const p = sbs ? null : pv.preview;
  const pMove = p && p.idx > 0 ? p.moves[p.idx - 1]! : null;
  const sMove = sbs?.moves.length ? sbs.moves[sbs.moves.length - 1]! : null;
  const fen = sbs ? sb.fen! : p ? (pMove ? pMove.after : p.startFen) : replayed.fens[ply]!;
  const played = ply > 0 ? replayed.moves[ply - 1]! : null;
  const arrows: BoardArrow[] = [];
  const hint = sbs?.mode === 'retry' && sbs.target && !sbs.moves.length ? hintFor(sbs.startFen, sbs.target.bestUci, sbs.hint) : null;
  if (sbs) {
    if (hint?.arrow) arrows.push({ ...hint.arrow, kind: 'best' });
    const b = sbs.mode === 'explore' ? sb.live?.lines[0]?.uci[0] : undefined;
    if (b) arrows.push({ from: b.slice(0, 2), to: b.slice(2, 4), kind: 'line' });
  } else if (p) { if (p.idx === 0 && p.moves[0]) arrows.push({ from: p.moves[0].from, to: p.moves[0].to, kind: p.kind === 'refutation' ? 'threat' : 'best' }); }
  else if (move) {
    if (move.bestUci && move.bestUci !== move.uci && !['book', 'forced', 'best'].includes(move.category) && move.loss >= 0.02)
      arrows.push({ from: move.bestUci.slice(0, 2), to: move.bestUci.slice(2, 4), kind: 'best' });
    if (threat) { const t = playSan(move.fenAfter, move.facts.refutation.slice(0, 1))[0]; if (t) arrows.push({ from: t.from, to: t.to, kind: 'threat' }); }
  }
  const lastMove = sbs ? (sMove ? { from: sMove.from, to: sMove.to } : null) : p ? (pMove ? { from: pMove.from, to: pMove.to } : null) : played ? { from: played.from, to: played.to } : null;
  const bestShown = p?.kind === 'best' && pMove ? pMove : null; // meilleur coup joué à la place du coup de la partie
  const icon = sbs ? (sb.verdict && sMove ? { square: sMove.to, category: sb.verdict.category } : null)
    : bestShown ? { square: bestShown.to, category: 'best' as const }
    : !p && move && played ? { square: played.to, category: move.category } : null;
  // Évaluation après le meilleur coup : celle de la position d'avant (le moteur y joue ce coup).
  const ev = sbs ? sandboxEval(sb) ?? (sbs.mode === 'retry' && !sbs.moves.length ? evals?.[sbs.startPly] ?? null : null)
    : bestShown ? evals?.[ply - 1] ?? null : !p && evals ? evals[ply] ?? null : null;
  const opp = opponent(game);
  const summaryTop = !guided && !sbs && !p && ply === 0;
  const graph = evals && <EvalGraph wins={evals.map((e) => e.win)} moves={review?.moves ?? []} ply={ply} onSelect={setPly} division={review?.division ?? null} />;
  const vpName = viewpoint === game.myColor ? null : (viewpoint === 'w' ? game.white : game.black).username;
  const sentence = evals ? gameSummary(evals.map((e) => e.win), viewpoint, viewpoint === game.myColor ? game.outcome : flipOutcome(game.outcome), vpName) : '';
  const summary = review && (
    <>
      <PlayersPanel game={game} review={review} viewpoint={viewpoint} summary={sentence} graph={summaryTop ? graph : undefined} onJump={(c, cat) => {
        const t = review.moves.find((m) => m.color === c && m.category === cat && m.ply > ply) ?? review.moves.find((m) => m.color === c && m.category === cat);
        if (t) setPly(t.ply);
      }} />
      <KeyMoments moves={review.moves} color={viewpoint} name={(viewpoint === 'w' ? game.white : game.black).username}
        notation={n} ply={ply} onGo={setPly} onRetry={retry} />
    </>
  );
  const bottom: Color = orientation === 'white' ? 'w' : 'b';
  const toMove: Color = fen.split(' ')[1] === 'b' ? 'b' : 'w';
  const shownPly = sbs ? sbs.startPly : ply;
  const explCard = move && expl && !sbs ? (
    <ExplanationCard move={move} explanation={expl} active={p?.kind ?? (threat ? 'threat' : null)}
      evalPlayed={evals?.[ply]?.text ? fmtEval(evals[ply]!.text) : null}
      evalBest={evals?.[ply - 1]?.text ? fmtEval(evals[ply - 1]!.text) : null}
      onBest={() => { setThreat(false); if (p?.kind === 'best') pv.stop(); else pv.start('best', 'Meilleur coup', move.fenBefore, playSan(move.fenBefore, [move.bestSan ?? ''])); }}
      onLine={() => { setThreat(false); if (p?.kind === 'line') pv.stop(); else pv.start('line', 'Suite du meilleur coup', move.fenBefore, playSan(move.fenBefore, move.facts.bestLine.length ? move.facts.bestLine : [move.bestSan ?? ''])); }}
      onThreat={() => { pv.stop(); setThreat(!threat); }}
      onRefutation={() => p?.kind === 'refutation' ? pv.stop() : pv.start('refutation', 'Réfutation', move.fenAfter, playSan(move.fenAfter, move.facts.refutation))}
      sourceNote={llmNote(llm)}
      extra={RETRY_CATEGORIES.includes(move.category) && move.bestUci
        ? <button type="button" className="btn" onClick={() => retry(move)}>Réessayer</button> : null} />
  ) : null;
  // Dernière position de la partie : mat ou pat annoncé dans le panneau, comme l'écran de fin de Chess.com.
  const end = !sbs && !p && total > 0 && ply === total ? boardEnding(fen) : null;
  const endCard = end && (
    <p className="card end-card" role="status">
      <span aria-hidden="true" className="row"><ResultIcon kind={end.kind === 'checkmate' ? 'mated' : 'draw'} size={24} /></span>
      <strong>{end.kind === 'checkmate' ? 'Échec et mat' : 'Pat'}</strong>
      <span className="dim">{end.kind === 'checkmate' ? `${(end.winner === 'w' ? game.white : game.black).username} gagne la partie` : 'partie nulle'}</span>
    </p>
  );
  const boardLabel = `Échiquier, ${sbs ? `${sbs.mode === 'retry' ? 'réessayer' : 'exploration libre'}${sMove ? `, après ${fmtSan(sMove.san, n)}` : ''}` : bestShown ? `meilleur coup ${fmtSan(bestShown.san, n)}` : p ? `${p.label}, coup ${p.idx} sur ${p.moves.length}` : ply === 0 ? 'position initiale' : `après ${fmtSan(played!.san, n)}${move ? ` (${CATEGORY_LABEL[move.category]})` : ''}`}`;

  return (
    <div className="review">
      <header className="review-head">
        <a href="#/" className="btn btn-ghost btn-s review-back">‹ Parties</a>
        <p className="dim small">
          {fmtDate(game.endTime)} · {fmtTimeControl(game)} · {OUTCOME_LABEL[game.outcome]} ({END_REASON_LABEL[game.endReason] ?? game.endReason})
          {review?.opening ? ` · ${review.opening.eco} ${review.opening.name}` : game.openingName ? ` · ${game.openingName}` : ''}
          {' · '}<a href={game.url} target="_blank" rel="noreferrer noopener">Voir sur Chess.com</a>
          {(settings.llm || llmCost > 0) && <> · Claude : <span className="num">{fmtUsd(llmCost)}</span></>}
        </p>
        <h1 className="sr-only">{game.white.username} ({game.white.rating}) contre {game.black.username} ({game.black.rating})</h1>
      </header>
      <AnalysisStatusBar game={game} analysis={analysis} />

      <div ref={grid} className="review-grid">
        <div className="review-boardcol">
          <PlayerBar game={game} color={bottom === 'w' ? 'b' : 'w'} ply={shownPly} toMove={toMove !== bottom} />
          <div className="review-board"
            onTouchStart={(e) => { const t = e.touches[0]!; touch.current = { x: t.clientX, y: t.clientY }; }}
            onTouchEnd={(e) => {
              const s = touch.current, t = e.changedTouches[0]!; touch.current = null;
              if (!s) return; const dx = t.clientX - s.x, dy = t.clientY - s.y;
              if (Math.abs(dx) > 60 && Math.abs(dx) > 2 * Math.abs(dy)) { if (p && p.kind !== 'best') pv.step(dx < 0 ? 1 : -1); else next(dx < 0 ? 1 : -1); }
            }}>
            {evals && <EvalBar win={ev?.win ?? 50} text={ev?.text ?? null} orientation={orientation} horizontal={mobile} />}
            <Board id="review" fen={fen} orientation={orientation} lastMove={lastMove} icon={icon} arrows={arrows} label={boardLabel}
              highlight={hint?.from ? [hint.from] : []} onDrop={sbs ? (from, to, promotion) => sb.play({ from, to, promotion }) : undefined} />
          </div>
          <PlayerBar game={game} color={bottom} ply={shownPly} toMove={toMove === bottom} />
        </div>

        <section className="bilan" aria-labelledby="bilan-title">
          <header className="bilan-head">
            <img src="/favicon.svg" alt="" width={28} height={28} />
            <h2 id="bilan-title">Bilan</h2>
          </header>
          <div className="bilan-body">
            {sbs && <SandboxPanel sb={sb} notation={n} />}
            {guided && !sbs && (
              <GuidedBar ply={ply} total={total} keyOnly={keyMode && keyPlies.length > 0} last={guidedLast}
                onPrev={() => next(-1)} onNext={() => next(1)} onQuit={() => setGuided(false)} onFinish={() => { setGuided(false); setPly(0); }} />
            )}
            {endCard}
            {guided && explCard}
            {summaryTop && summary}
            {p && p.kind !== 'best' && (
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
            {!summaryTop && graph}
            {!guided && explCard}
            {threat && move && <p className="small" role="status">Menace : <span className="mono">{fmtSan(move.facts.refutation[0] ?? '', n)}</span> (flèche rouge).</p>}
            {!summaryTop && (
              <div className="card movelist-card">
                <MoveList sans={game.sanMoves} reviews={review?.moves ?? null} ply={ply} onSelect={setPly} notation={n} clocks={game.clocksMs} />
              </div>
            )}
            <div className="row gap wrap bilan-tools">
              <button type="button" className="btn btn-s" aria-pressed={keyMode} disabled={!review} onClick={() => setKeyMode(!keyMode)}
                title="Gaffes, erreurs, manqués, brillants et excellents seulement">
                Coups clés{review ? <span className="num dim"> ({keyPlies.length})</span> : null}
              </button>
              <button type="button" className="btn btn-s" onClick={() => setView(viewpoint === game.myColor ? (game.myColor === 'w' ? 'b' : 'w') : game.myColor)}>
                Point de vue : {viewpoint === game.myColor ? 'le mien' : `${opp.username}`}
              </button>
              <button type="button" className="btn btn-s" onClick={() => setFlip(!flip)} aria-pressed={flip} title="Raccourci : F">Retourner</button>
              <button type="button" className="btn btn-s" aria-pressed={sbs?.mode === 'explore'} onClick={() => { pv.stop(); setThreat(false); sb.startExplore(replayed.fens[ply]!, ply); }}
                title="Jouer d'autres coups depuis cette position">Explorer</button>
            </div>
            {!summaryTop && summary}
          </div>
          <footer className="bilan-foot">
            {summaryTop && review && total > 0 ? (
              <button type="button" className="btn btn-primary bilan-start" onClick={startGuided}>
                {keyMode ? 'Bilan des coups clés' : 'Démarrer le bilan'}
              </button>
            ) : (
              <nav className="review-nav" aria-label="Navigation dans la partie">
                <button type="button" className="btn nav-btn" onClick={() => setPly(0)} aria-label="Début (flèche haut)">⏮</button>
                <button type="button" className="btn nav-btn" onClick={() => next(-1)} aria-label={keyMode ? 'Coup clé précédent' : 'Coup précédent (flèche gauche)'}>◀</button>
                <span className="num dim nav-pos" aria-live="polite">{ply}/{total}</span>
                <button type="button" className="btn nav-btn" onClick={() => next(1)} aria-label={keyMode ? 'Coup clé suivant' : 'Coup suivant (flèche droite)'}>▶</button>
                <button type="button" className="btn nav-btn" onClick={() => setPly(total)} aria-label="Fin (flèche bas)">⏭</button>
              </nav>
            )}
          </footer>
        </section>
      </div>
    </div>
  );
}

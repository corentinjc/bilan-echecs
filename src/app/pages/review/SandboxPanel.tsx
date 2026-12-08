// Panneau du bac à sable : « Réessayer » (essai jugé, indices progressifs) et exploration libre.
import { useState, type FormEvent } from 'react';
import { Chess } from 'chess.js';
import type { Sandbox } from './useSandbox';
import { evalAt } from './data';
import { hintFor, parseMoveInput } from '../../../lib/analysis/retry';
import { CATEGORY_LABEL } from '../../../lib/explain/labels';
import { fmtLine, fmtSan, type Notation } from '../../../lib/notation';
import { CategoryIcon } from '../../components/CategoryIcon';
import { fmtEval } from '../../format';

const pts = (loss: number) => `${(loss * 100).toFixed(1).replace('.', ',')} points`;

function uciToSan(fen: string, uci: string[], max = 8): string[] {
  const c = new Chess(fen), out: string[] = [];
  for (const u of uci.slice(0, max)) {
    try { out.push(c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }).san); } catch { break; }
  }
  return out;
}

function MoveInput({ fen, notation, onPlay, disabled }: { fen: string; notation: Notation; onPlay: (uci: string) => boolean; disabled?: boolean }) {
  const [text, setText] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const m = parseMoveInput(fen, text, notation);
    if (!m || !onPlay(m.lan)) { setErr(`« ${text} » n'est pas un coup légal ici.`); return; }
    setText(''); setErr(null);
  };
  return (
    <form className="row gap wrap" onSubmit={submit}>
      <label className="sr-only" htmlFor="sandbox-move">Jouer un coup</label>
      <input id="sandbox-move" className="input mono" value={text} disabled={disabled} autoComplete="off" spellCheck={false}
        placeholder={notation === 'fr' ? 'ex. Cf3, exd5, e2e4' : 'e.g. Nf3, exd5, e2e4'} aria-invalid={!!err} aria-describedby={err ? 'sandbox-err' : undefined}
        onChange={(e) => { setText(e.target.value); setErr(null); }} />
      <button type="submit" className="btn" disabled={disabled || !text.trim()}>Jouer</button>
      {err && <p id="sandbox-err" className="small error" role="alert">{err}</p>}
    </form>
  );
}

export function SandboxPanel({ sb, notation: n }: { sb: Sandbox; notation: Notation }) {
  const s = sb.state!;
  const fen = sb.fen!;
  const play = (uci: string) => sb.play({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
  const close = <button type="button" className="btn btn-primary" onClick={sb.close}>Revenir à la partie</button>;

  if (s.mode === 'retry' && s.target) {
    const t = s.target, v = sb.verdict, tried = s.moves[0];
    const hint = hintFor(s.startFen, t.bestUci, s.hint);
    return (
      <section className="card pad stack-s sandbox" aria-labelledby="sb-title">
        <h2 id="sb-title" className="h3">Réessayer le coup {Math.ceil(t.ply / 2)}{t.color === 'b' ? '…' : '.'}</h2>
        <p className="small">
          Dans la partie : <span className="mono">{fmtSan(t.san, n)}</span> ({CATEGORY_LABEL[t.category]}, perte de {pts(t.loss)} de probabilité de gain).
          Cherchez mieux : déplacez une pièce ou saisissez le coup. L'essai est jugé avec les mêmes seuils que la classification.
        </p>
        {!tried && <MoveInput fen={fen} notation={n} onPlay={play} />}
        {tried && !v && <p className="small" role="status">Évaluation de <span className="mono">{fmtSan(tried.san, n)}</span>…</p>}
        {sb.live?.error && <p className="small error" role="alert">Le moteur n'a pas pu évaluer l'essai.</p>}
        {tried && v && (
          <div className={`verdict ${v.good ? 'is-good' : 'is-bad'}`} role="status">
            <CategoryIcon category={v.category} size={24} />
            <p>
              <strong className="mono">{fmtSan(tried.san, n)}</strong> : {CATEGORY_LABEL[v.category]}
              {v.category !== 'best' && <> (perte de {pts(v.loss)})</>}.{' '}
              {v.good ? 'Bon essai.' : v.betterThanGame ? 'Mieux que le coup de la partie, mais il y a encore mieux.' : "Ce n'est pas mieux que le coup de la partie."}
            </p>
          </div>
        )}
        {hint.text && <p className="small hint" role="status">Indice : {hint.text}</p>}
        <div className="row gap wrap">
          {tried && <button type="button" className="btn" onClick={sb.reset}>Essayer un autre coup</button>}
          <button type="button" className="btn" disabled={s.hint >= 3 || !t.bestUci} onClick={sb.nextHint}>
            {s.hint === 0 ? 'Un indice' : s.hint < 3 ? 'Indice suivant' : 'Indices épuisés'} <span className="num dim">({s.hint}/3)</span>
          </button>
          {tried && <button type="button" className="btn" onClick={sb.toExplore}>Explorer à partir d'ici</button>}
          {close}
        </div>
        {s.tries.length > 0 && (
          <details>
            <summary className="small">Essais ({s.tries.length})</summary>
            <ul className="small tries">
              {s.tries.map((a, i) => <li key={i}><span className="mono">{fmtSan(a.san, n)}</span> — {CATEGORY_LABEL[a.verdict.category]}</li>)}
            </ul>
          </details>
        )}
      </section>
    );
  }

  const ev = sb.live ? evalAt(fen, { ply: 0, fen, lines: sb.live.lines }) : null;
  const best = sb.live?.lines[0] ? uciToSan(fen, sb.live.lines[0].uci) : [];
  const plyNext = s.startPly + s.moves.length + 1;
  const over = new Chess(fen).isGameOver();
  return (
    <section className="card pad stack-s sandbox" aria-labelledby="sb-title">
      <h2 id="sb-title" className="h3">Exploration libre</h2>
      <p className="small dim">Jouez les coups des deux camps (glisser-déposer ou saisie). Rien n'est enregistré.</p>
      <p className="small">
        {s.moves.length ? <span className="mono">{fmtLine(s.moves.map((m) => m.san), s.startPly + 1, n, 40)}</span> : 'Position de départ de l\'exploration.'}
      </p>
      <p className="small" role="status" aria-live="polite">
        Évaluation : <span className="num">{sb.live ? fmtEval(ev?.text ?? null) : 'calcul…'}</span>
        {best.length > 0 && <> · meilleure suite : <span className="mono">{fmtLine(best, plyNext, n, 6)}</span></>}
        {over && ' · partie terminée'}
      </p>
      <MoveInput fen={fen} notation={n} onPlay={play} disabled={over} />
      <div className="row gap wrap">
        <button type="button" className="btn" disabled={!s.moves.length} onClick={sb.undo} title="Raccourci : flèche gauche">Annuler le coup</button>
        <button type="button" className="btn" disabled={!s.moves.length} onClick={sb.reset}>Recommencer</button>
        {close}
      </div>
    </section>
  );
}

/** Évaluation affichable pour la barre, pendant l'exploration. */
export function sandboxEval(sb: Sandbox) {
  return sb.live && sb.fen ? evalAt(sb.fen, { ply: 0, fen: sb.fen, lines: sb.live.lines }) : null;
}

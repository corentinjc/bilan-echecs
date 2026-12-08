// Saisie d'un coup au clavier (SAN française ou anglaise, ou UCI) : alternative au glisser-déposer.
import { useState, type FormEvent } from 'react';
import { parseMoveInput } from '../../lib/analysis/retry';
import type { Notation } from '../../lib/notation';

export function MoveInput({ id, fen, notation, onPlay, disabled }: { id: string; fen: string; notation: Notation; onPlay: (uci: string) => boolean; disabled?: boolean }) {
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
      <label className="sr-only" htmlFor={id}>Jouer un coup</label>
      <input id={id} className="input mono" value={text} disabled={disabled} autoComplete="off" spellCheck={false}
        placeholder={notation === 'fr' ? 'ex. Cf3, exd5, e2e4' : 'e.g. Nf3, exd5, e2e4'} aria-invalid={!!err} aria-describedby={err ? `${id}-err` : undefined}
        onChange={(e) => { setText(e.target.value); setErr(null); }} />
      <button type="submit" className="btn" disabled={disabled || !text.trim()}>Jouer</button>
      {err && <p id={`${id}-err`} className="small error" role="alert">{err}</p>}
    </form>
  );
}

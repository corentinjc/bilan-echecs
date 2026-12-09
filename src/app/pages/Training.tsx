// Entraînement : mes positions à problème (erreurs, manqués, gaffes des parties analysées), servies par
// répétition espacée. Un essai est jugé comme « Réessayer » : coup du moteur, ou analyse de la position obtenue.
import { useEffect, useMemo, useState } from 'react';
import { Chess, type Move } from 'chess.js';
import { db, type TrainingCard } from '../../lib/db';
import { dueCards, schedule, syncTraining } from '../../lib/training';
import { hintFor, judgeAttempt, winAfterMove, type AttemptVerdict } from '../../lib/analysis/retry';
import { getLiveEngine } from '../../lib/engine/instance';
import { AbortedError } from '../../lib/engine/client';
import { engineSettings } from '../../lib/engine/settings';
import { CATEGORY_LABEL } from '../../lib/explain/labels';
import { fmtSan } from '../../lib/notation';
import { useApp } from '../store';
import { reviewHref, useLive } from '../hooks';
import { Board } from '../components/Board';
import { CategoryIcon } from '../components/CategoryIcon';
import { MoveInput } from '../components/MoveInput';
import { PageTitle } from '../components/NavIcon';

const dateFmt = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeStyle: 'short' });
const pts = (loss: number) => `${(loss * 100).toFixed(1).replace('.', ',')} points`;

type Attempt = { move: Move; verdict: AttemptVerdict | null; error?: string };

function useNow(stepMs = 30_000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), stepMs); return () => clearInterval(t); }, [stepMs]);
  return now;
}

export function Training() {
  const { settings } = useApp();
  const u = settings.username;
  const n = settings.notation;
  const depth = engineSettings(settings.mode).depth;
  const now = useNow();
  const [synced, setSynced] = useState<string | null>(null);
  useEffect(() => {
    if (!u) return;
    let alive = true;
    void syncTraining(db, u).finally(() => { if (alive) setSynced(u); });
    return () => { alive = false; };
  }, [u]);

  const mine = useLive(async () => new Set(u ? await db.games.where('username').equals(u).primaryKeys() : []), [u], new Set<string>());
  const all = useLive(() => db.training.toArray(), [], [] as TrainingCard[]);
  const cards = useMemo(() => all.filter((c) => mine.has(c.gameUuid)), [all, mine]);
  // Date.now() et non `now` seul : les cartes créées par la synchronisation sont datées après le dernier tic.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const due = useMemo(() => dueCards(cards, Math.max(now, Date.now())), [cards, now]);

  const [currentKey, setCurrentKey] = useState<string | null>(null);
  const card = (currentKey && cards.find((c) => c.key === currentKey)) || due[0] || null;
  const [attempt, setAttempt] = useState<Attempt | null>(null);
  const [hint, setHint] = useState<0 | 1 | 2 | 3>(0);
  const [saved, setSaved] = useState(false);

  // Évaluation de l'essai (sauf s'il s'agit du coup du moteur).
  useEffect(() => {
    if (!card || !attempt || attempt.verdict || attempt.error) return;
    const m = attempt.move;
    const base = { winBest: card.winBest, bestUci: card.bestUci, uci: m.lan, gameLoss: card.gameLoss };
    if (m.lan === card.bestUci || new Chess(m.after).isGameOver()) {
      setAttempt({ move: m, verdict: judgeAttempt({ ...base, winPlayed: winAfterMove(m.after, []) }) });
      return;
    }
    const ctrl = new AbortController();
    void getLiveEngine()
      .then((e) => e.analyse(m.after, depth, 1, ctrl.signal))
      .then((lines) => setAttempt({ move: m, verdict: judgeAttempt({ ...base, winPlayed: winAfterMove(m.after, lines) }) }))
      .catch((e: unknown) => { if (!(e instanceof AbortedError)) setAttempt({ move: m, verdict: null, error: String(e) }); });
    return () => ctrl.abort();
  }, [card, attempt, depth]);

  // Le résultat est enregistré dès le verdict (une réussite avec la solution affichée compte comme un échec).
  const ok = !!attempt?.verdict?.good && hint < 3;
  useEffect(() => {
    if (!card || !attempt?.verdict || saved) return;
    setSaved(true);
    void db.training.put(schedule(card, ok, Date.now()));
  }, [card, attempt, ok, saved]);

  const start = (c: TrainingCard | null) => { setCurrentKey(c?.key ?? null); setAttempt(null); setHint(0); setSaved(false); };
  const play = (uci: string): boolean => {
    if (!card || attempt) return false;
    try {
      const m = new Chess(card.fen).move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] ?? 'q' });
      setCurrentKey(card.key);
      setAttempt({ move: m, verdict: null });
      return true;
    } catch { return false; }
  };
  const giveUp = () => {
    if (!card) return;
    setCurrentKey(card.key); setHint(3);
    if (!saved) { setSaved(true); void db.training.put(schedule(card, false, Date.now())); }
  };
  const next = () => start(due.find((c) => c.key !== card?.key) ?? null);

  if (!u) return <div className="stack narrow"><PageTitle icon="training">Entraînement</PageTitle><p>Indiquez d'abord votre pseudo Chess.com sur l'<a href="#/">accueil</a>.</p></div>;
  if (synced !== u && !cards.length) return <p className="dim" role="status">Préparation des positions…</p>;

  const nextDue = cards.length ? Math.min(...cards.map((c) => c.due)) : null;
  const recurring = cards.filter((c) => c.errors >= 2).length;
  const h = hintFor(card?.fen ?? '', card?.bestUci ?? null, hint);
  const done = !!attempt?.verdict || hint === 3;

  return (
    <div className="stack">
      <header className="stack-xs">
        <PageTitle icon="training">Entraînement</PageTitle>
        <p className="small dim">
          Positions de vos parties analysées où vous avez commis une erreur, une gaffe ou un manqué.
          Une position réussie revient dans 1 jour, puis 3, puis à intervalles croissants ; une position manquée revient dans 10 minutes.
        </p>
        <p className="small num" role="status">
          {cards.length} position{cards.length > 1 ? 's' : ''} · {due.length} à revoir maintenant
          {recurring > 0 && <> · {recurring} récurrente{recurring > 1 ? 's' : ''} (au moins 2 parties)</>}
        </p>
      </header>

      {!card && (
        <section className="card pad stack-s">
          {cards.length === 0
            ? <p>Aucune position pour l'instant : analysez des parties depuis l'<a href="#/">accueil</a>. Chaque erreur, manqué ou gaffe de votre part devient une position à retravailler.</p>
            : <p>Rien à revoir pour le moment. Prochaine position le <span className="num">{dateFmt.format(new Date(nextDue!))}</span>.</p>}
        </section>
      )}

      {card && (
        <div className="review-grid">
          <div className="board-wrap">
            <Board id="training-board" fen={attempt?.move.after ?? card.fen} orientation={card.color === 'w' ? 'white' : 'black'}
              lastMove={attempt ? { from: attempt.move.from, to: attempt.move.to } : null}
              arrows={hint === 3 || done ? [{ from: card.bestUci.slice(0, 2), to: card.bestUci.slice(2, 4), kind: 'best' }] : []}
              highlight={h.from ? [h.from] : []}
              onDrop={done || attempt ? undefined : (from, to, promo) => play(`${from}${to}${promo ?? ''}`)}
              label={`Position à résoudre, ${card.color === 'w' ? 'les Blancs' : 'les Noirs'} jouent`} />
          </div>
          <section className="card pad stack-s" aria-labelledby="tr-title">
            <h2 id="tr-title" className="h3">{card.color === 'w' ? 'Les Blancs' : 'Les Noirs'} jouent : trouvez le meilleur coup</h2>
            <p className="small dim">
              Dans la partie, vous avez joué <span className="mono">{fmtSan(card.playedSan, n)}</span> ({CATEGORY_LABEL[card.category]}, perte de {pts(card.gameLoss)}).
              {card.errors >= 2 && <> Position rencontrée dans <span className="num">{card.errors}</span> parties.</>}
            </p>
            {!attempt && hint < 3 && <MoveInput id="training-move" fen={card.fen} notation={n} onPlay={play} />}
            {attempt && !attempt.verdict && !attempt.error && <p className="small" role="status">Évaluation de <span className="mono">{fmtSan(attempt.move.san, n)}</span>…</p>}
            {attempt?.error && <p className="small error" role="alert">Le moteur n'a pas pu évaluer l'essai.</p>}
            {attempt?.verdict && (
              <div className={`verdict ${ok ? 'is-good' : 'is-bad'}`} role="status">
                <CategoryIcon category={attempt.verdict.category} size={24} />
                <p>
                  <strong className="mono">{fmtSan(attempt.move.san, n)}</strong> : {CATEGORY_LABEL[attempt.verdict.category]}
                  {attempt.verdict.category !== 'best' && <> (perte de {pts(attempt.verdict.loss)})</>}.{' '}
                  {ok ? 'Réussi : la position reviendra plus tard.' : 'Manqué : la position reviendra dans 10 minutes.'}
                </p>
              </div>
            )}
            {h.text && !done && <p className="small hint" role="status">Indice : {h.text}</p>}
            {done && <p className="small">Meilleur coup : <strong className="mono">{fmtSan(card.bestSan, n)}</strong>.</p>}
            <div className="row gap wrap">
              {!done && !attempt && <button type="button" className="btn" disabled={hint >= 2} onClick={() => setHint((x) => (x < 2 ? ((x + 1) as 1 | 2) : x))}>Un indice <span className="num dim">({hint}/2)</span></button>}
              {!done && !attempt && <button type="button" className="btn" onClick={giveUp}>Voir la solution</button>}
              {attempt?.error && <button type="button" className="btn" onClick={() => setAttempt(null)}>Réessayer</button>}
              {done && <button type="button" className="btn btn-primary" onClick={next}>Position suivante</button>}
              <a className="btn" href={reviewHref(card.gameUuid, card.ply)}>Voir dans la partie</a>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

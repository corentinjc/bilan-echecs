// Accueil : pseudo, synchronisation, liste filtrable des parties, analyse par lot.
import { useMemo, useState } from 'react';
import { useApp } from '../store';
import { useLive, useMediaQuery } from '../hooks';
import { db, latestAnalyses, type Analysis } from '../../lib/db';
import { checkUsername, ApiError } from '../../lib/chesscom/api';
import { isAnalysable, type Game } from '../../lib/chesscom/parse';
import { applyFilters } from '../../lib/stats/filters';
import { engineSettings, MODES, settingsHash } from '../../lib/engine/settings';
import { FilterBar, useFilters } from '../components/FilterBar';
import { QueuePanel } from '../components/QueuePanel';
import { PageTitle } from '../components/NavIcon';
import { GameList, GameTable } from './home/GameTable';
import { useSync } from './home/useSync';

const PAGE = 50;
type Sort = 'date' | 'accuracy' | 'rating';

export function Home() {
  const { settings, update, queue, queueStatus, ready } = useApp();
  const u = settings.username;
  const games = useLive(() => (u ? db.games.where('username').equals(u).toArray() : Promise.resolve([] as Game[])), [u], null as Game[] | null);
  const analyses = useLive(() => latestAnalyses(db), [], new Map<string, Analysis>());
  const [filters, setFilters] = useFilters();
  const [sort, setSort] = useState<Sort>('date');
  const [shown, setShown] = useState(PAGE);
  const { sync, run, stop } = useSync();
  const narrow = useMediaQuery('(max-width: 720px)');
  const want = engineSettings(settings.mode);
  const hash = settingsHash(want);

  const list = useMemo(() => {
    const f = applyFilters(games ?? [], filters);
    const acc = (g: Game) => analyses.get(g.uuid)?.accuracy?.[g.myColor] ?? -1;
    const opp = (g: Game) => (g.myColor === 'w' ? g.black : g.white).rating;
    return f.sort((a, b) => sort === 'accuracy' ? acc(b) - acc(a) : sort === 'rating' ? opp(b) - opp(a) : b.endTime - a.endTime);
  }, [games, filters, sort, analyses]);
  const todo = list.filter((g) => isAnalysable(g) && analyses.get(g.uuid)?.settingsHash !== hash);
  const stale = list.filter((g) => { const a = analyses.get(g.uuid); return a && a.settingsHash !== hash; });

  const analyse = async (uuids: string[], front = false) => { await queue.enqueue(uuids, want, front); if (queueStatus.paused && front) await queue.resume(); };

  if (!ready) return <p className="dim">Chargement…</p>;
  if (!u) return <UsernameForm onSubmit={async (name) => {
    await update({ username: name });
    await run(name).catch(async (e) => { if (e instanceof ApiError && e.kind === 'notFound') await update({ username: '' }); });
  }} error={sync.error} busy={sync.running} />;

  return (
    <div className="stack">
      <section className="row-between wrap gap">
        <div>
          <PageTitle icon="games">Parties de {u}</PageTitle>
          <p className="dim small num">
            {games ? `${games.length} parties enregistrées sur cet appareil` : 'Chargement…'}
            {sync.result && ` · synchronisé : ${sync.result.newGames} nouvelle${sync.result.newGames > 1 ? 's' : ''}, ${sync.result.skipped} mois déjà à jour${sync.result.rejected ? `, ${sync.result.rejected} partie(s) ignorée(s) (format inattendu)` : ''}`}
          </p>
        </div>
        <div className="row gap wrap">
          {sync.running
            ? <button type="button" className="btn" onClick={stop}>Arrêter</button>
            : <button type="button" className="btn btn-primary" onClick={() => void run(u).catch(() => {})}>Synchroniser</button>}
          <button type="button" className="btn btn-ghost" onClick={() => void update({ username: '' })} disabled={sync.running}>Changer de pseudo</button>
        </div>
      </section>
      {sync.running && (
        <div className="card pad" role="status">
          <div className="progress" role="progressbar" aria-label="Téléchargement des archives" aria-valuemin={0} aria-valuemax={sync.progress?.total ?? 1} aria-valuenow={sync.progress?.done ?? 0}>
            <span style={{ width: `${sync.progress ? (sync.progress.done / Math.max(1, sync.progress.total)) * 100 : 0}%` }} />
          </div>
          <p className="small dim num">
            {sync.progress ? `Mois ${sync.progress.done + 1 > sync.progress.total ? sync.progress.total : sync.progress.done + 1}/${sync.progress.total}${sync.progress.month ? ` (${sync.progress.month})` : ''}` : 'Liste des archives…'}
            {sync.progress?.waitingMs ? ` · Chess.com limite le débit, nouvel essai dans ${Math.round(sync.progress.waitingMs / 1000)} s` : ''}
          </p>
        </div>
      )}
      {sync.error && <p className="card pad error" role="alert">{sync.error}</p>}
      {games?.length === 0 && !sync.running && !sync.error && (
        <p className="card pad">Aucune partie enregistrée. Cliquez sur « Synchroniser » pour télécharger vos archives depuis l'API publique de Chess.com.</p>
      )}

      <QueuePanel />

      {!!games?.length && (
        <section className="stack-s" aria-label="Liste des parties">
          <FilterBar value={filters} onChange={(f) => { setFilters(f); setShown(PAGE); }}>
            <label className="filter">
              <span className="sr-only">Tri</span>
              <select className="input" value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
                <option value="date">Plus récentes d'abord</option>
                <option value="accuracy">Meilleure précision d'abord</option>
                <option value="rating">Adversaire le plus fort d'abord</option>
              </select>
            </label>
          </FilterBar>
          <div className="row-between wrap gap">
            <p className="small dim num">{list.length} partie{list.length > 1 ? 's' : ''} · {list.length - todo.length} analysée{list.length - todo.length > 1 ? 's' : ''} ({MODES[settings.mode].label})</p>
            <div className="row gap wrap">
              {stale.length > 0 && <span className="small">{stale.length} analysée{stale.length > 1 ? 's' : ''} avec d'anciens réglages</span>}
              <button type="button" className="btn" disabled={!todo.length} onClick={() => void analyse(todo.map((g) => g.uuid))}>
                Analyser les {todo.length} partie{todo.length > 1 ? 's' : ''} filtrée{todo.length > 1 ? 's' : ''}
              </button>
            </div>
          </div>
          {narrow
            ? <GameList games={list.slice(0, shown)} analyses={analyses} currentHash={hash} runningUuid={queueStatus.current?.gameUuid ?? null} onAnalyse={(id) => void analyse([id], true)} />
            : <div className="card">
              <GameTable games={list.slice(0, shown)} analyses={analyses} currentHash={hash} runningUuid={queueStatus.current?.gameUuid ?? null} onAnalyse={(id) => void analyse([id], true)} />
            </div>}
          {shown < list.length && <button type="button" className="btn self-center" onClick={() => setShown(shown + PAGE)}>Afficher plus ({list.length - shown} restantes)</button>}
        </section>
      )}
    </div>
  );
}

function UsernameForm({ onSubmit, error, busy }: { onSubmit: (u: string) => Promise<void>; error: string | null; busy: boolean }) {
  const [v, setV] = useState('');
  const [local, setLocal] = useState<string | null>(null);
  return (
    <section className="card pad hero">
      <h1 className="h1">Le bilan de vos parties, calculé chez vous.</h1>
      <p className="dim">Entrez votre pseudo Chess.com. Vos parties publiques sont téléchargées depuis l'API officielle, puis analysées par Stockfish directement dans votre navigateur. Aucun compte, aucune connexion.</p>
      <form className="row gap wrap" onSubmit={(e) => {
        e.preventDefault();
        try { const name = checkUsername(v); setLocal(null); void onSubmit(name).catch(() => {}); }
        catch (err) { setLocal(err instanceof ApiError ? err.message : 'Pseudo invalide'); }
      }}>
        <label htmlFor="username" className="sr-only">Pseudo Chess.com</label>
        <input id="username" className="input grow" value={v} onChange={(e) => setV(e.target.value)} placeholder="Pseudo Chess.com" autoComplete="off" spellCheck={false} aria-invalid={!!(local ?? error)} aria-describedby="username-err" required />
        <button className="btn btn-primary" disabled={busy}>{busy ? 'Téléchargement…' : 'Charger mes parties'}</button>
      </form>
      <p id="username-err" className="small error" role="alert">{local ?? error ?? ''}</p>
    </section>
  );
}

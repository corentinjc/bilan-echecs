// Panneau de la file d'analyse : progression, temps restant, pause, reprise, annulation.
import { useApp } from '../store';
import { fmtDuration } from '../format';

export function QueuePanel() {
  const { queue, queueStatus: s } = useApp();
  if (!s.pending && !s.running && !s.done && !s.errors) return null;
  const p = s.current?.progress;
  return (
    <section className="card queue" aria-labelledby="queue-title">
      <div className="row-between">
        <h2 id="queue-title" className="h3">File d'analyse</h2>
        <span className="num dim small">{s.pending} en attente · {s.done} terminée{s.done > 1 ? 's' : ''}{s.errors ? ` · ${s.errors} en erreur` : ''}</span>
      </div>
      {s.running && p && (
        <>
          <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={p.total} aria-valuenow={p.done} aria-label="Partie en cours">
            <span style={{ width: `${(p.done / p.total) * 100}%` }} />
          </div>
          <p className="small dim num">Partie en cours : {p.done}/{p.total} positions · temps restant estimé (file entière) : {fmtDuration(s.etaMs)}</p>
        </>
      )}
      {s.paused && s.pending > 0 && <p className="small">En pause. La progression est enregistrée ; elle reprendra au même coup.</p>}
      <div className="row gap">
        {s.paused
          ? <button type="button" className="btn btn-primary" onClick={() => void queue.resume()} disabled={!s.pending}>Reprendre</button>
          : <button type="button" className="btn" onClick={() => void queue.pause()} disabled={!s.running}>Pause</button>}
        <button type="button" className="btn" onClick={() => void queue.cancel()} disabled={!s.pending}>Annuler la file</button>
        <button type="button" className="btn btn-ghost" onClick={() => void queue.clearFinished()} disabled={!s.done && !s.errors}>Vider l'historique</button>
      </div>
    </section>
  );
}

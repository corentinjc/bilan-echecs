// Statut d'analyse d'une partie : lancer, progression, réglages anciens.
import { useApp } from '../../store';
import { isAnalysable, type Game } from '../../../lib/chesscom/parse';
import type { Analysis } from '../../../lib/db';
import { engineSettings, settingsHash } from '../../../lib/engine/settings';
import { fmtDuration } from '../../format';

export function AnalysisStatusBar({ game, analysis }: { game: Game; analysis: Analysis | undefined }) {
  const { settings, queue, queueStatus } = useApp();
  if (!isAnalysable(game)) {
    return <p className="card small" role="note">Cette partie ({game.rules === 'chess' ? 'trop courte' : `variante « ${game.rules} »`}) n'est pas analysée : l'analyse ne couvre que les échecs classiques.</p>;
  }
  const want = engineSettings(settings.mode);
  const launch = async () => { await queue.enqueue([game.uuid], want, true); if (queueStatus.paused) await queue.resume(); };
  const cur = queueStatus.current?.gameUuid === game.uuid ? queueStatus.current.progress : null;
  if (cur) {
    return (
      <div className="card" role="status">
        <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={cur.total} aria-valuenow={cur.done} aria-label="Analyse en cours">
          <span style={{ width: `${(cur.done / Math.max(1, cur.total)) * 100}%` }} />
        </div>
        <p className="small dim num">Analyse en cours : {cur.done}/{cur.total} positions · reste environ {fmtDuration(cur.etaMs)}</p>
      </div>
    );
  }
  if (!analysis) {
    const queued = game.analysisStatus === 'queued';
    return (
      <div className="card row-between wrap gap" role="status">
        <p className="small">{queued ? (queueStatus.paused ? 'En file d’attente (file en pause).' : 'En file d’attente…') : 'Partie pas encore analysée.'}</p>
        <button type="button" className="btn btn-primary" onClick={() => void launch()}>
          {queued ? 'Analyser maintenant' : `Analyser (profondeur ${want.depth})`}
        </button>
      </div>
    );
  }
  if (analysis.settingsHash !== settingsHash(want)) {
    return (
      <div className="card row-between wrap gap" role="status">
        <p className="small">Analysée avec d'anciens réglages (profondeur {analysis.settings.depth}). Les réglages actuels demandent la profondeur {want.depth}.</p>
        <button type="button" className="btn" onClick={() => void launch()}>Relancer l'analyse</button>
      </div>
    );
  }
  return null;
}

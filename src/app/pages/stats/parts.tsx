// Briques du tableau de bord : étiquette de niveau, barre V/N/D, tableau de groupes, liste détaillée (dialogue).
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { Game } from '../../../lib/chesscom/parse';
import type { Group, Wdl } from '../../../lib/stats/games';
import type { MoveRef } from '../../../lib/stats/analysed';
import { reviewHref } from '../../hooks';
import { fmtDate, OUTCOME_LABEL, opponent } from '../../format';
import { CategoryIcon } from '../../components/CategoryIcon';
import { fmtSan, type Notation } from '../../../lib/notation';

export type Drill = { title: string; uuids?: string[]; refs?: MoveRef[] };

const pct = (x: number | null) => (x === null ? '—' : `${Math.round(x * 100)} %`);

/** Indique toujours à quel niveau appartient une statistique : carré = toutes les parties, losange = parties analysées. */
export function Level({ kind, n, unit = 'parties' }: { kind: 'games' | 'analysed'; n: number; unit?: string }) {
  const scope = kind === 'games' ? 'Toutes les parties' : 'Sous-ensemble analysé';
  const text = kind === 'analysed' && unit === 'parties' ? `${n} analysée${n > 1 ? 's' : ''}` : `${n} ${unit}`;
  return (
    <span className={`chip level level-${kind}`} title={scope}>
      <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
        {kind === 'games' ? <rect x="1.5" y="1.5" width="9" height="9" rx="1.5" fill="none" stroke="currentColor" strokeWidth="1.6" />
          : <path d="M6 1l5 5-5 5-5-5z" fill="currentColor" />}
      </svg>
      <span className="sr-only">{scope} : </span><span className="num">{text}</span>
    </span>
  );
}

export function Section({ id, title, level, children }: { id: string; title: string; level: ReactNode; children: ReactNode }) {
  return (
    <section className="card pad stack-s" aria-labelledby={id}>
      <div className="row-between wrap gap">
        <h2 id={id} className="h3">{title}</h2>
        {level}
      </div>
      {children}
    </section>
  );
}

export function WdlBar({ v, label }: { v: Wdl; label?: string }) {
  if (!v.n) return <span className="dim small">—</span>;
  const w = (v.w / v.n) * 100, d = (v.d / v.n) * 100;
  return (
    <div className="wdl" role="img" aria-label={`${label ? `${label} : ` : ''}${v.w} victoires, ${v.d} nulles, ${v.l} défaites sur ${v.n}`}>
      <span className="wdl-w" style={{ width: `${w}%` }} />
      <span className="wdl-d" style={{ width: `${d}%` }} />
      <span className="wdl-l" style={{ width: `${100 - w - d}%` }} />
    </div>
  );
}

export function GroupTable({ groups, head, onOpen, minN, limit = 12, labelOf }: {
  groups: Group[]; head: string; onOpen: (d: Drill) => void; minN: number; limit?: number; labelOf?: (g: Group) => string;
}) {
  const [all, setAll] = useState(false);
  if (!groups.length) return <p className="small dim">Aucune partie.</p>;
  const shown = all ? groups : groups.slice(0, limit);
  return (
    <div className="table-scroll">
      <table className="data stats-table">
        <thead><tr><th scope="col">{head}</th><th scope="col" className="r">n</th><th scope="col" className="r">V</th><th scope="col" className="r">N</th><th scope="col" className="r">D</th><th scope="col" className="r">Score</th><th scope="col" className="hide-sm"><span className="sr-only">Répartition</span></th></tr></thead>
        <tbody>
          {shown.map((g) => {
            const label = labelOf?.(g) ?? g.label;
            return (
              <tr key={g.key}>
                <th scope="row">
                  <button type="button" className="link-btn left" onClick={() => onOpen({ title: `${head} : ${label}`, uuids: g.uuids })}>{label}</button>
                  {g.n < minN && <span className="chip chip-low" title={`Effectif inférieur à ${minN} : à interpréter avec prudence`}>faible n</span>}
                </th>
                <td className="num r">{g.n}</td>
                <td className="num r">{g.w}</td>
                <td className="num r">{g.d}</td>
                <td className="num r">{g.l}</td>
                <td className="num r">{pct(g.score)}</td>
                <td className="hide-sm bar-cell"><WdlBar v={g} label={label} /></td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {groups.length > limit && (
        <button type="button" className="btn btn-ghost small" onClick={() => setAll(!all)}>
          {all ? 'Réduire' : `Afficher les ${groups.length} lignes`}
        </button>
      )}
    </div>
  );
}

/** Liste des parties ou des coups concernés ; chaque coup renvoie au bilan, positionné sur ce coup. */
export function DrillDialog({ drill, byUuid, notation, onClose }: { drill: Drill | null; byUuid: Map<string, Game>; notation: Notation; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (drill && !d.open) d.showModal();
    if (!drill && d.open) d.close();
  }, [drill]);
  const rows = drill?.refs
    ? [...drill.refs].sort((a, b) => b.endTime - a.endTime)
    : (drill?.uuids ?? []).map((u) => byUuid.get(u)).filter((g): g is Game => !!g).sort((a, b) => b.endTime - a.endTime);
  return (
    <dialog ref={ref} className="drill card" onClose={onClose} aria-labelledby="drill-title">
      <div className="row-between gap">
        <h2 id="drill-title" className="h3">{drill?.title}</h2>
        <button type="button" className="btn btn-ghost" onClick={onClose} aria-label="Fermer">✕</button>
      </div>
      <p className="small dim num">{rows.length} {drill?.refs ? 'coup' : 'partie'}{rows.length > 1 ? 's' : ''}</p>
      <ul className="drill-list">
        {rows.slice(0, 300).map((r) => {
          if ('ply' in r) {
            const g = byUuid.get(r.uuid);
            return (
              <li key={`${r.uuid}:${r.ply}`}>
                <a href={reviewHref(r.uuid, r.ply)} onClick={onClose} className="drill-link">
                  <CategoryIcon category={r.category} size={18} />
                  <span className="num">{Math.ceil(r.ply / 2)}{r.ply % 2 ? '.' : '…'} {fmtSan(r.san, notation)}</span>
                  <span className="dim small">{g ? `contre ${opponent(g).username}, ${fmtDate(g.endTime)}` : ''}</span>
                </a>
              </li>
            );
          }
          const o = opponent(r);
          return (
            <li key={r.uuid}>
              <a href={reviewHref(r.uuid)} onClick={onClose} className="drill-link">
                <span className={r.outcome === 'win' ? 'win' : r.outcome === 'loss' ? 'loss' : 'draw'}>{OUTCOME_LABEL[r.outcome]}</span>
                <span>contre {o.username} <span className="num dim">({o.rating})</span></span>
                <span className="dim small">{fmtDate(r.endTime)}{r.openingName ? ` · ${r.openingName}` : ''}</span>
              </a>
            </li>
          );
        })}
      </ul>
      {rows.length > 300 && <p className="small dim">Les 300 plus récents sont affichés.</p>}
    </dialog>
  );
}

export { pct };

// Sections du tableau de bord consacrées au sous-ensemble analysé : précision, phases, motifs, pendule,
// conversion, positions problématiques.
import type { AnalysedStats, ConversionGame, MoveRef } from '../../../lib/stats/analysed';
import type { Category } from '../../../lib/types';
import { CATEGORY_LABEL, PHASE_LABEL } from '../../../lib/explain/labels';
import { fmtSan, type Notation } from '../../../lib/notation';
import { CategoryIcon } from '../../components/CategoryIcon';
import { END_REASON_LABEL, fmtDate, fmtPct } from '../../format';
import { AccuracyChart } from './charts';
import { Level, Section, pct, type Drill } from './parts';

type P = { a: AnalysedStats; onOpen: (d: Drill) => void; notation: Notation };
const ratio = (k: number, n: number) => (n ? k / n : null);
const sec = (ms: number) => `${(ms / 1000).toFixed(1).replace('.', ',')} s`;

function DrillBtn({ label, title, refs, uuids, onOpen }: { label: string; title: string; refs?: MoveRef[]; uuids?: string[]; onOpen: (d: Drill) => void }) {
  const n = refs?.length ?? uuids?.length ?? 0;
  if (!n) return <span className="num dim">{label}</span>;
  return <button type="button" className="link-btn num" onClick={() => onOpen({ title, refs, uuids })}>{label}</button>;
}

export function AccuracySection({ a }: P) {
  return (
    <Section id="s-acc" title="Précision" level={<Level kind="analysed" n={a.accuracy.length} />}
      note="Précision calculée par ce site à partir de l'analyse locale (formule détaillée dans « À propos »).">
      <AccuracyChart a={a} />
      {a.chesscom && (
        <p className="small">
          Sur les <span className="num">{a.chesscom.n}</span> parties analysées où Chess.com publie aussi une précision : moyenne de ce site{' '}
          <span className="num">{fmtPct(a.chesscom.ours)}</span>, <span className="dim">précision calculée par Chess.com (autre méthode, pour comparaison seulement)</span>{' '}
          <span className="num">{fmtPct(a.chesscom.theirs)}</span>.
        </p>
      )}
      {a.games > 0 && (
        <div className="table-scroll">
          <table className="data stats-table">
            <caption className="sr-only">Catégories de coups par partie</caption>
            <thead><tr><th scope="col">Catégorie</th><th scope="col" className="r">Par partie</th><th scope="col" className="r">Total</th></tr></thead>
            <tbody>
              {a.categoriesPerGame.map((c) => (
                <tr key={c.category}>
                  <th scope="row"><span className="row gap-s"><CategoryIcon category={c.category} size={18} />{CATEGORY_LABEL[c.category]}</span></th>
                  <td className="num r">{c.perGame.toFixed(2).replace('.', ',')}</td>
                  <td className="num r">{c.total}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Section>
  );
}

export function PhaseSection({ a, onOpen }: P) {
  return (
    <Section id="s-phase" title="Erreurs par phase" level={<Level kind="analysed" n={a.games} />}
      note="Taux = erreurs, gaffes et occasions manquées ÷ vos coups joués dans la phase.">
      <div className="table-scroll">
        <table className="data stats-table">
          <thead><tr><th scope="col">Phase</th><th scope="col" className="r">Coups</th><th scope="col" className="r">Erreurs</th><th scope="col" className="r">Taux</th><th scope="col" className="r">Imprécisions</th></tr></thead>
          <tbody>
            {a.phases.map((p) => (
              <tr key={p.phase}>
                <th scope="row">{PHASE_LABEL[p.phase]}</th>
                <td className="num r">{p.moves}</td>
                <td className="r"><DrillBtn label={String(p.errors)} title={`Erreurs — ${PHASE_LABEL[p.phase]}`} refs={p.refs} onOpen={onOpen} /></td>
                <td className="num r">{pct(ratio(p.errors, p.moves))}</td>
                <td className="num r">{p.inaccuracies}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Section>
  );
}

export function MotifSection({ a, onOpen }: P) {
  return (
    <Section id="s-motif" title="Erreurs par motif" level={<Level kind="analysed" n={a.errorsTotal} unit="erreurs" />}
      note="Motifs déduits des faits calculés (pièce en prise, fourchette subie, mat manqué…). Une erreur peut relever de plusieurs motifs ; les erreurs sans motif reconnu n'apparaissent pas.">
      {a.motifs.length === 0 ? <p className="small dim">Aucun motif reconnu.</p> : (
        <ul className="bars">
          {a.motifs.map((m) => (
            <li key={m.key}>
              <button type="button" className="link-btn left" onClick={() => onOpen({ title: `Motif : ${m.label}`, refs: m.refs })}>{m.label}</button>
              <span className="bar" aria-hidden="true"><span style={{ width: `${(m.count / a.motifs[0]!.count) * 100}%` }} /></span>
              <span className="num">{m.count} <span className="dim">({pct(ratio(m.count, a.errorsTotal))})</span></span>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

export function TimeSection({ a, onOpen }: P) {
  const t = a.time;
  const shareMoves = ratio(t.pressureMoves, t.moves), shareErrors = ratio(t.pressureErrors, t.errors);
  return (
    <Section id="s-time" title="Gestion du temps" level={<Level kind="analysed" n={t.games} />}
      note="Parties à la pendule seulement (hors correspondance). « Sous pression » : moins de la part du temps initial fixée dans les réglages.">
      {t.moves === 0 ? <p className="small dim">Aucune partie analysée avec pendule.</p> : (
        <>
          <p>
            <span className="num">{pct(shareMoves)}</span> de vos coups sont joués sous pression (n = <span className="num">{t.pressureMoves}</span> sur {t.moves}),
            et ils concentrent <span className="num">{pct(shareErrors)}</span> de vos erreurs (
            <DrillBtn label={String(t.pressureErrors)} title="Erreurs sous pression" refs={t.pressureRefs} onOpen={onOpen} /> sur {t.errors}).
          </p>
          <div className="table-scroll">
            <table className="data stats-table">
              <caption className="sr-only">Temps moyen par catégorie de coup</caption>
              <thead><tr><th scope="col">Catégorie</th><th scope="col" className="r">n</th><th scope="col" className="r">Temps moyen</th></tr></thead>
              <tbody>
                {t.avgByCategory.map((c) => (
                  <tr key={c.category}>
                    <th scope="row"><span className="row gap-s"><CategoryIcon category={c.category as Category} size={18} />{CATEGORY_LABEL[c.category]}</span></th>
                    <td className="num r">{c.n}</td>
                    <td className="num r">{sec(c.meanMs)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p>
            Défaites au temps dans une position gagnante :{' '}
            <DrillBtn label={String(t.timeoutsWhenWinning.length)} title="Défaites au temps en position gagnante" uuids={t.timeoutsWhenWinning.map((g) => g.uuid)} onOpen={onOpen} />
          </p>
        </>
      )}
    </Section>
  );
}

function ConvRow({ label, list, onOpen, of }: { label: string; list: ConversionGame[]; onOpen: (d: Drill) => void; of?: number }) {
  return (
    <tr>
      <th scope="row">{label}</th>
      <td className="r"><DrillBtn label={String(list.length)} title={label} uuids={list.map((g) => g.uuid)} onOpen={onOpen} /></td>
      <td className="num r">{of !== undefined ? pct(ratio(list.length, of)) : ''}</td>
    </tr>
  );
}

export function ConversionSection({ a, onOpen, threshold }: P & { threshold: number }) {
  const c = a.conversion;
  return (
    <Section id="s-conv" title="Conversion et retournements" level={<Level kind="analysed" n={a.games} />}
      note={`« Gagnante » : votre probabilité de gain atteint ${threshold} % à un moment de la partie.`}>
      <div className="table-scroll">
        <table className="data stats-table">
          <thead><tr><th scope="col">Situation</th><th scope="col" className="r">Parties</th><th scope="col" className="r">Part</th></tr></thead>
          <tbody>
            <tr><th scope="row">Position gagnante atteinte</th><td className="num r">{c.reachedWinning}</td><td className="num r">{pct(ratio(c.reachedWinning, a.games))}</td></tr>
            <ConvRow label="Gagnante mais non gagnée" list={c.notConverted} onOpen={onOpen} of={c.reachedWinning} />
            <ConvRow label="Gagnante puis perdue" list={c.comebacksSuffered} onOpen={onOpen} of={c.reachedWinning} />
            <ConvRow label="Perdante puis gagnée" list={c.comebacksAchieved} onOpen={onOpen} />
          </tbody>
        </table>
      </div>
      {c.notConverted.length > 0 && (
        <p className="small dim">
          Fins des parties non converties : {Object.entries(c.notConverted.reduce<Record<string, number>>((acc, g) => ({ ...acc, [g.endReason]: (acc[g.endReason] ?? 0) + 1 }), {}))
            .sort((x, y) => y[1] - x[1]).map(([r, n]) => `${END_REASON_LABEL[r] ?? r} (${n})`).join(', ')}.
        </p>
      )}
    </Section>
  );
}

export function ProblemSection({ a, onOpen, notation }: P) {
  return (
    <Section id="s-prob" title="Positions problématiques" level={<Level kind="analysed" n={a.problems.length} unit="positions" />}
      note="Même position (pièces, trait, roques, prise en passant) où vous avez commis une erreur dans au moins deux parties différentes.">
      {a.problems.length === 0 ? <p className="small dim">Aucune position récurrente pour l'instant.</p> : (
        <ul className="drill-list">
          {a.problems.slice(0, 30).map((p) => {
            const last = [...p.refs].sort((x, y) => y.endTime - x.endTime)[0]!;
            return (
              <li key={p.fen} className="row-between wrap gap">
                <span className="stack-s">
                  <span>Avant votre coup {Math.ceil(last.ply / 2)} · erreur dans <span className="num">{p.games}</span> parties{p.bestSan ? <> · meilleur coup : <span className="num">{fmtSan(p.bestSan, notation)}</span></> : null}</span>
                  <code className="tiny dim fen">{p.fen}</code>
                </span>
                <span className="row gap-s">
                  <span className="small dim">dernière : {fmtDate(last.endTime)}</span>
                  <button type="button" className="btn small" onClick={() => onOpen({ title: 'Position problématique', refs: p.refs })}>Voir les coups</button>
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </Section>
  );
}

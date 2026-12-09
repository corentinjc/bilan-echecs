// Page « Par niveau », indépendante du profil : ouvertures les plus jouées et résultats par cadence et tranche
// d'Elo, d'après un échantillon de la base ouverte Lichess (CC0). Jamais présentées comme des données Chess.com.
import { useEffect, useMemo, useState } from 'react';
import { bracketLabel, loadEloData, matrix, rowsOf, SPEEDS, whiteScore, type EloData, type EloRow, type EloView, type Speed } from '../../lib/stats/eloOpenings';
import { fmtSan } from '../../lib/notation';
import { useApp } from '../store';
import { TIME_CLASS_LABEL } from '../format';
import { pct } from './stats/parts';

const VIEWS: { view: EloView; label: string }[] = [
  { view: 'families', label: 'Ouvertures' },
  { view: 'openings', label: 'Variantes' },
  { view: 'first', label: 'Premier coup' },
  { view: 'two', label: 'Deux premiers coups' },
];
/** En dessous de cet effectif, les pourcentages d'une ligne sont signalés comme fragiles. */
const LOW_N = 200;
const nf = new Intl.NumberFormat('fr-FR');
const day = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

/** Barre Blancs / nulles / Noirs (du point de vue des Blancs, pas du joueur). */
function ColorBar({ r, label }: { r: EloRow; label: string }) {
  const w = (r.w / r.n) * 100, d = (r.d / r.n) * 100;
  return (
    <div className="wdl wdl-colors" role="img" aria-label={`${label} : les Blancs gagnent ${Math.round(w)} %, nulles ${Math.round(d)} %, les Noirs gagnent ${Math.round(100 - w - d)} %`}>
      <span className="wdl-white" style={{ width: `${w}%` }} />
      <span className="wdl-d" style={{ width: `${d}%` }} />
      <span className="wdl-black" style={{ width: `${100 - w - d}%` }} />
    </div>
  );
}

function Choice<T extends string | number>({ label, items, value, onChange }: { label: string; items: { v: T; text: string; title?: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="stack-s">
      <span className="small dim" id={`lbl-${label}`}>{label}</span>
      <div className="row gap-s wrap" role="group" aria-labelledby={`lbl-${label}`}>
        {items.map((x) => (
          <button key={x.v} type="button" className="btn btn-s num" aria-pressed={value === x.v} title={x.title} onClick={() => onChange(x.v)}>{x.text}</button>
        ))}
      </div>
    </div>
  );
}

export function Levels() {
  const { settings } = useApp();
  const [data, setData] = useState<EloData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [speed, setSpeed] = useState<Speed>('blitz');
  const [bracket, setBracket] = useState(4);
  const [view, setView] = useState<EloView>('families');
  const [metric, setMetric] = useState<'share' | 'score'>('share');

  useEffect(() => {
    let live = true;
    loadEloData().then((d) => { if (live) setData(d); }, (e: unknown) => { if (live) setError(e instanceof Error ? e.message : String(e)); });
    return () => { live = false; };
  }, []);

  const moveName = (name: string) => name.split(' ').map((m, i) => `${i % 2 ? '' : `${i / 2 + 1}.`}${fmtSan(m, settings.notation)}`).join(' ');
  const nameOf = (r: Pick<EloRow, 'name'>, v: EloView) => (v === 'first' || v === 'two' ? moveName(r.name) : r.name);
  const mxView = view === 'first' || view === 'two' ? 'first' : 'families';
  const mx = useMemo(() => (data ? matrix(data, speed, mxView) : []), [data, speed, mxView]);

  if (error) return <div className="card pad"><p>Impossible de charger les statistiques par niveau ({error}). Réessayez plus tard.</p></div>;
  if (!data) return <p className="dim" role="status">Chargement…</p>;

  const { total, rows } = rowsOf(data, speed, bracket, view);
  const cells = data.speeds[speed];
  const src = data.source;
  const period = src.from === src.to ? `le ${day(src.from)}` : `du ${day(src.from)} au ${day(src.to)}`;
  const bl = (k: number) => bracketLabel(data.brackets, k);
  const mono = view === 'first' || view === 'two';

  return (
    <div className="stack">
      <div className="row-between wrap gap">
        <h1 className="h2">Ouvertures par niveau</h1>
        <span className="chip">Données Lichess, hors profil</span>
      </div>
      <div className="card pad stack-s">
        <p>
          Ces statistiques ne portent pas sur vos parties : elles viennent de <span className="num">{nf.format(src.games)}</span> parties classées
          jouées sur Lichess {period}, tirées de la <a href="https://database.lichess.org/" target="_blank" rel="noreferrer">base ouverte Lichess</a> (licence CC0).
        </p>
        <p className="small dim">
          Tranche = moyenne des classements Lichess des deux joueurs. Les classements Lichess ne se comparent pas directement à ceux de Chess.com
          (systèmes et populations différents) : aucune conversion n'est appliquée. Résultats donnés du point de vue des Blancs. Parties abandonnées
          sans jouer, non classées ou sans nom d'ouverture exclues.
        </p>
      </div>

      <div className="card pad stack-s">
        <Choice label="Cadence" value={speed} onChange={setSpeed} items={SPEEDS.map((s) => ({ v: s, text: TIME_CLASS_LABEL[s] ?? s }))} />
        <Choice label="Tranche d'Elo Lichess" value={bracket} onChange={setBracket}
          items={data.brackets.map((_, k) => ({ v: k, text: bl(k), title: `${nf.format(cells[k]?.n ?? 0)} parties` }))} />
        <Choice label="Regrouper par" value={view} onChange={setView} items={VIEWS.map((x) => ({ v: x.view, text: x.label }))} />
      </div>

      <section className="card pad stack-s" aria-labelledby="lv-top">
        <div className="row-between wrap gap">
          <h2 id="lv-top" className="h3">Les plus jouées : {TIME_CLASS_LABEL[speed]}, {bl(bracket)}</h2>
          <span className="chip num">n = {nf.format(total?.n ?? 0)} parties</span>
        </div>
        {total && (
          <div className="row gap wrap small num">
            <span>Ensemble de la tranche : Blancs {pct(total.w / total.n)} · nulles {pct(total.d / total.n)} · Noirs {pct(total.b / total.n)}</span>
            <span className="grow"><ColorBar r={total} label="Ensemble de la tranche" /></span>
          </div>
        )}
        {rows.length === 0 ? <p className="small">Aucune partie dans cette tranche.</p> : (
          <div className="table-scroll">
            <table className="data stats-table">
              <thead><tr>
                <th scope="col" className="r">#</th><th scope="col">{VIEWS.find((x) => x.view === view)!.label}</th>
                <th scope="col" className="r">Part</th><th scope="col" className="r">n</th>
                <th scope="col" className="r">Blancs</th><th scope="col" className="r hide-sm">Nulles</th><th scope="col" className="r">Noirs</th>
                <th scope="col" className="hide-sm"><span className="sr-only">Répartition des résultats</span></th>
              </tr></thead>
              <tbody>
                {rows.map((r, i) => {
                  const name = nameOf(r, view);
                  return (
                    <tr key={`${r.name}:${r.eco ?? ''}`}>
                      <td className="num r dim">{i + 1}</td>
                      <th scope="row">
                        <span className={mono ? 'mono' : undefined}>{name}</span>
                        {r.eco && <span className="small dim mono"> {r.eco}</span>}
                        {r.n < LOW_N && <span className="chip chip-low" title={`Moins de ${LOW_N} parties`}>faible n</span>}
                      </th>
                      <td className="num r">{pct(total ? r.n / total.n : null)}</td>
                      <td className="num r">{nf.format(r.n)}</td>
                      <td className="num r">{pct(r.w / r.n)}</td>
                      <td className="num r hide-sm">{pct(r.d / r.n)}</td>
                      <td className="num r">{pct(r.b / r.n)}</td>
                      <td className="hide-sm bar-cell"><ColorBar r={r} label={name} /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="card pad stack-s" aria-labelledby="lv-mx">
        <div className="row-between wrap gap">
          <h2 id="lv-mx" className="h3">{mxView === 'first' ? 'Premiers coups' : 'Ouvertures'} selon le niveau : {TIME_CLASS_LABEL[speed]}</h2>
          <div className="row gap-s" role="group" aria-label="Valeur affichée">
            <button type="button" className="btn btn-s" aria-pressed={metric === 'share'} onClick={() => setMetric('share')}>Popularité</button>
            <button type="button" className="btn btn-s" aria-pressed={metric === 'score'} onClick={() => setMetric('score')}>Score des Blancs</button>
          </div>
        </div>
        <p className="small dim">
          {metric === 'share' ? 'Part des parties de chaque tranche ; plus la case est foncée, plus l\'ouverture est jouée.' : 'Score des Blancs (victoire = 1, nulle = ½) dans chaque tranche.'}
          {' '}Case vide : hors des plus jouées de la tranche.
        </p>
        <div className="table-scroll">
          {/* Rôles explicites : sur mobile, la grille CSS remplace l'affichage en tableau. */}
          <table className="data heat" role="table" style={{ ['--cols' as string]: data.brackets.length }}>
            <thead role="rowgroup"><tr role="row"><th scope="col" role="columnheader">{mxView === 'first' ? 'Coup' : 'Ouverture'}</th>{data.brackets.map((_, k) => <th key={k} scope="col" role="columnheader" className="r num">{bl(k)}</th>)}</tr></thead>
            <tbody role="rowgroup">
              {mx.map((r) => (
                <tr key={r.name} role="row">
                  <th scope="row" role="rowheader" className={mxView === 'first' ? 'mono' : undefined}>{nameOf(r, mxView)}</th>
                  {r.cells.map((c, k) => {
                    const share = c && cells[k] ? c.n / cells[k]!.n : null;
                    const v = metric === 'share' ? share : c ? whiteScore(c) : null;
                    return (
                      <td key={k} role="cell" className="num r" style={metric === 'share' && share !== null ? { ['--v' as string]: Math.min(45, share * 180) } : undefined}
                        title={c ? `${nf.format(c.n)} parties` : undefined}>
                        {v === null ? '' : pct(v)}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

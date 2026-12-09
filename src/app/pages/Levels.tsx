// Page « Par niveau », indépendante du profil : ouvertures les plus jouées et résultats par cadence et tranche
// d'Elo, d'après un échantillon de la base ouverte Lichess (CC0). Jamais présentées comme des données Chess.com.
import { useEffect, useMemo, useState } from 'react';
import { bracketLabel, isDefense, loadEloData, matrix, rowsOf, sortRows, SPEEDS, whiteScore, type EloData, type EloRow, type EloSort, type EloView, type Speed } from '../../lib/stats/eloOpenings';
import { fmtSan } from '../../lib/notation';
import { useApp } from '../store';
import { TIME_CLASS_LABEL } from '../format';
import { pct } from './stats/parts';
import { PageTitle } from '../components/NavIcon';

const VIEWS: { view: EloView; label: string }[] = [
  { view: 'families', label: 'Familles' },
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

/** En-tête de tranche ; sur mobile, seule la borne basse reste visible (« 1000 » pour 1000–1199), la fin reste lue. */
function BracketHead({ brackets, k, lo }: { brackets: number[]; k: number; lo: number }) {
  const hi = brackets[k + 1];
  if (k === 0) return <>&lt; {hi}</>;
  if (hi === undefined) return <>≥ {lo}</>;
  return <>{lo}<span className="bk-hi">–{hi - 1}</span></>;
}

/** Classement d'une tranche : part de la tranche, effectif et résultats du point de vue des Blancs ; `sorted` = colonne du tri. */
function TopTable({ rows, total, col, mono, nameOf, sorted }: { rows: EloRow[]; total: EloRow; col: string; mono: boolean; nameOf: (r: EloRow) => string; sorted: 'n' | 'w' | 'b' }) {
  const aria = (c: 'n' | 'w' | 'b') => (c === sorted ? 'descending' as const : undefined);
  return (
    <div className="table-scroll">
      <table className="data stats-table">
        <thead><tr>
          <th scope="col" className="r">#</th><th scope="col">{col}</th>
          <th scope="col" className="r">Part</th><th scope="col" className="r" aria-sort={aria('n')}>n</th>
          <th scope="col" className="r" aria-sort={aria('w')}>Blancs</th><th scope="col" className="r hide-sm">Nulles</th><th scope="col" className="r" aria-sort={aria('b')}>Noirs</th>
          <th scope="col" className="hide-sm"><span className="sr-only">Répartition des résultats</span></th>
        </tr></thead>
        <tbody>
          {rows.map((r, i) => {
            const name = nameOf(r);
            return (
              <tr key={`${r.name}:${r.eco ?? ''}`}>
                <td className="num r dim">{i + 1}</td>
                <th scope="row">
                  <span className={mono ? 'mono' : undefined}>{name}</span>
                  {r.eco && <span className="small dim mono"> {r.eco}</span>}
                  {r.n < LOW_N && <span className="chip chip-low" title={`Moins de ${LOW_N} parties`}>faible n</span>}
                </th>
                <td className="num r">{pct(r.n / total.n)}</td>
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
  );
}

export function Levels() {
  const { settings } = useApp();
  const [data, setData] = useState<EloData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [speed, setSpeed] = useState<Speed>('blitz');
  const [bracket, setBracket] = useState<number | null>(null);
  const [view, setView] = useState<EloView>('families');
  const [metric, setMetric] = useState<'share' | 'score'>('share');
  const [sort, setSort] = useState<EloSort>('n');

  useEffect(() => {
    let live = true;
    loadEloData().then((d) => { if (live) setData(d); }, (e: unknown) => { if (live) setError(e instanceof Error ? e.message : String(e)); });
    return () => { live = false; };
  }, []);

  const moveName = (name: string) => name.split(' ').map((m, i) => `${i % 2 ? '' : `${i / 2 + 1}.`}${fmtSan(m, settings.notation)}`).join(' ');
  const nameOf = (r: Pick<EloRow, 'name'>, v: EloView) => (v === 'first' || v === 'two' ? moveName(r.name) : r.name);
  const mxView = view === 'first' || view === 'two' ? 'first' : 'families';
  // Familles : douze ouvertures et douze défenses ; coups : douze premiers coups.
  const heats = useMemo(() => !data ? [] : mxView === 'families'
    ? [{ id: 'lv-mx-open', title: 'Ouvertures', col: 'Ouverture', rows: matrix(data, speed, 'families', 12, (n) => !isDefense(n)) },
      { id: 'lv-mx-def', title: 'Défenses', col: 'Défense', rows: matrix(data, speed, 'families', 12, isDefense) }]
    : [{ id: 'lv-mx-moves', title: 'Premiers coups', col: 'Coup', rows: matrix(data, speed, 'first') }], [data, speed, mxView]);

  if (error) return <div className="card pad"><p>Impossible de charger les statistiques par niveau ({error}). Réessayez plus tard.</p></div>;
  if (!data) return <p className="dim" role="status">Chargement…</p>;

  // Tranche par défaut : 1600–1799, comme avant l'ajout des tranches basses.
  const sel = bracket ?? Math.max(0, data.brackets.indexOf(1600));
  const { total, rows } = rowsOf(data, speed, sel, view);
  const cells = data.speeds[speed];
  const src = data.source;
  const period = src.from === src.to ? `le ${day(src.from)}` : `du ${day(src.from)} au ${day(src.to)}`;
  const bl = (k: number) => bracketLabel(data.brackets, k);
  const mono = view === 'first' || view === 'two';
  const named = view === 'families' || view === 'openings';
  const limit = view === 'openings' ? 30 : 20;
  const byWin = sort === 'win';
  // Taux de victoire du camp qui choisit la ligne : Blancs pour les ouvertures et les coups, Noirs pour les défenses.
  const top = (list: EloRow[], side: 'w' | 'b', n: number) => sortRows(list, sort, side, LOW_N).slice(0, n);
  const head = (most: string, best: string) => (byWin ? best : most);
  // Familles et variantes : ouvertures et défenses dans deux tableaux ; coups : un seul tableau.
  const lists: { id: string; title: string; col: string; rows: EloRow[]; side: 'w' | 'b' }[] = named
    ? [{ id: 'lv-open', col: view === 'openings' ? 'Variante' : 'Ouverture', side: 'w', rows: top(rows.filter((r) => !isDefense(r.name)), 'w', limit),
        title: view === 'openings' ? head('Variantes d\'ouvertures les plus jouées', 'Variantes d\'ouvertures : meilleur taux de victoire des Blancs') : head('Ouvertures les plus jouées', 'Ouvertures : meilleur taux de victoire des Blancs') },
      { id: 'lv-def', col: view === 'openings' ? 'Variante' : 'Défense', side: 'b', rows: top(rows.filter((r) => isDefense(r.name)), 'b', limit),
        title: view === 'openings' ? head('Variantes de défenses les plus jouées', 'Variantes de défenses : meilleur taux de victoire des Noirs') : head('Défenses les plus jouées', 'Défenses : meilleur taux de victoire des Noirs') }]
    : [{ id: 'lv-moves', col: 'Coups', side: 'w', rows: top(rows, 'w', rows.length),
        title: view === 'first' ? head('Premiers coups les plus joués', 'Premiers coups : meilleur taux de victoire des Blancs') : head('Débuts les plus joués (deux premiers coups)', 'Débuts (deux premiers coups) : meilleur taux de victoire des Blancs') }];
  // Lignes gardées par scripts/build-elo-openings.mjs (TOP) : le tri par taux ne porte que sur elles.
  const pool = { families: '50 familles les plus jouées', openings: '80 variantes les plus jouées', first: '8 premiers coups les plus joués', two: '20 débuts les plus joués' }[view];

  return (
    <div className="stack">
      <div className="row-between wrap gap">
        <PageTitle icon="levels">Ouvertures par niveau</PageTitle>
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
          sans jouer, non classées ou sans nom d'ouverture exclues. Défenses : familles dont le nom Lichess contient « Defense » (Sicilienne,
          Française, Caro-Kann…) ; les autres, même jouées par les Noirs comme le gambit dame refusé, restent avec les ouvertures.
        </p>
      </div>

      <div className="card pad stack-s">
        <Choice label="Cadence" value={speed} onChange={setSpeed} items={SPEEDS.map((s) => ({ v: s, text: TIME_CLASS_LABEL[s] ?? s }))} />
        <Choice label="Tranche d'Elo Lichess" value={sel} onChange={setBracket}
          items={data.brackets.map((_, i) => ({ v: i, text: bl(i), title: `${nf.format(cells[i]?.n ?? 0)} parties` }))} />
        <Choice label="Regrouper par" value={view} onChange={setView} items={VIEWS.map((x) => ({ v: x.view, text: x.label }))} />
        <Choice label="Trier par" value={sort} onChange={setSort} items={[{ v: 'n', text: 'Plus jouées' }, { v: 'win', text: 'Meilleur taux de victoire', title: 'Blancs pour les ouvertures et les coups, Noirs pour les défenses' }]} />
      </div>

      <section className="card pad stack-s" aria-labelledby="lv-sum">
        <div className="row-between wrap gap">
          <h2 id="lv-sum" className="h3">{TIME_CLASS_LABEL[speed]}, {bl(sel)}</h2>
          <span className="chip num">n = {nf.format(total?.n ?? 0)} parties</span>
        </div>
        {total ? (
          <div className="row gap wrap small num">
            <span>Ensemble de la tranche : Blancs {pct(total.w / total.n)} · nulles {pct(total.d / total.n)} · Noirs {pct(total.b / total.n)}</span>
            <span className="grow"><ColorBar r={total} label="Ensemble de la tranche" /></span>
          </div>
        ) : <p className="small">Aucune partie dans cette tranche.</p>}
      </section>

      {total && lists.map((l) => (
        <section key={l.id} className="card pad stack-s" aria-labelledby={l.id}>
          <h2 id={l.id} className="h3">{l.title}</h2>
          {byWin && <p className="small dim">Parties gagnées par les {l.side === 'w' ? 'Blancs' : 'Noirs'}, nulles non comptées. Classement parmi les {pool} de la
            tranche, seules lignes conservées ; les lignes de moins de {LOW_N} parties passent en fin de liste.</p>}
          {l.rows.length === 0 ? <p className="small">Aucune dans le classement de cette tranche.</p>
            : <TopTable rows={l.rows} total={total} col={l.col} mono={mono} nameOf={(r) => nameOf(r, view)} sorted={byWin ? l.side : 'n'} />}
        </section>
      ))}

      <section className="card pad stack-s" aria-labelledby="lv-mx">
        <div className="row-between wrap gap">
          <h2 id="lv-mx" className="h3">Selon le niveau : {TIME_CLASS_LABEL[speed]}</h2>
          <div className="row gap-s" role="group" aria-label="Valeur affichée">
            <button type="button" className="btn btn-s" aria-pressed={metric === 'share'} onClick={() => setMetric('share')}>Popularité</button>
            <button type="button" className="btn btn-s" aria-pressed={metric === 'score'} onClick={() => setMetric('score')}>Score des Blancs</button>
          </div>
        </div>
        <p className="small dim">
          {metric === 'share' ? 'Part des parties de chaque tranche, en % ; plus la case est foncée, plus l\'ouverture est jouée.' : 'Score des Blancs (victoire = 1, nulle = ½) dans chaque tranche, en %.'}
          {' '}Case vide : hors des plus jouées de la tranche.
        </p>
        {heats.map((h) => (
          <div key={h.id} className="stack-s">
            {heats.length > 1 && <h3 id={h.id} className="h3 dim">{h.title}</h3>}
            <div className="table-scroll">
              {/* Rôles explicites : sur mobile, la grille CSS remplace l'affichage en tableau. */}
              <table className="data heat" role="table" aria-labelledby={heats.length > 1 ? h.id : 'lv-mx'} style={{ ['--cols' as string]: data.brackets.length }}>
                <thead role="rowgroup"><tr role="row"><th scope="col" role="columnheader">{h.col}</th>{data.brackets.map((lo, k) => <th key={k} scope="col" role="columnheader" className="r num"><BracketHead brackets={data.brackets} k={k} lo={lo} /></th>)}</tr></thead>
                <tbody role="rowgroup">
                  {h.rows.map((r) => (
                    <tr key={r.name} role="row">
                      <th scope="row" role="rowheader" className={mxView === 'first' ? 'mono' : undefined}>{nameOf(r, mxView)}</th>
                      {r.cells.map((c, k) => {
                        const share = c && cells[k] ? c.n / cells[k]!.n : null;
                        const v = metric === 'share' ? share : c ? whiteScore(c) : null;
                        return (
                          <td key={k} role="cell" className="num r" style={metric === 'share' && share !== null ? { ['--v' as string]: Math.min(45, share * 180) } : undefined}
                            title={c ? `${nf.format(c.n)} parties` : undefined}>
                            {v === null ? '' : <>{Math.round(v * 100)}<span className="pct-u">{'\u00a0'}%</span></>}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}

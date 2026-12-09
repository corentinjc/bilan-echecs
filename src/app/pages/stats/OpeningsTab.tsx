// Rubrique « Ouvertures », pour une couleur choisie, en quatre vues : explorateur des coups de mes parties,
// ouvertures à travailler, résultats par famille et code ECO, erreurs commises dans la phase d'ouverture.
import { useMemo, useState } from 'react';
import { Chess } from 'chess.js';
import { inStats } from '../../../lib/chesscom/parse';
import { groupBy, openingFamily, wdl, type Group } from '../../../lib/stats/games';
import { openingErrors, openingTree, weakOpenings } from '../../../lib/stats/openings';
import { fmtSan, type Notation } from '../../../lib/notation';
import type { Color } from '../../../lib/types';
import { Board } from '../../components/Board';
import { OPENING_VIEWS, statsHref, type OpeningView } from '../../hooks';
import type { StatsData } from './useStatsData';
import { GroupTable, Level, Section, WdlBar, pct, type Drill } from './parts';

type P = { data: StatsData; minN: number; minGap: number; notation: Notation; onOpen: (d: Drill) => void };
const COLOR_NAME: Record<Color, string> = { w: 'Blancs', b: 'Noirs' };

/** « 1.e4 », « 1…e5 » : numéro de coup et notation choisie pour le demi-coup d'indice `i`. */
const plyLabel = (i: number, san: string, notation: Notation) => `${Math.floor(i / 2) + 1}${i % 2 ? '…' : '.'}${fmtSan(san, notation)}`;

function position(path: string[]) {
  const c = new Chess();
  let last: { from: string; to: string } | null = null;
  try { for (const m of path) { const mv = c.move(m); last = { from: mv.from, to: mv.to }; } } catch { /* chemin issu des parties : toujours légal */ }
  return { fen: c.fen(), last };
}

function Explorer({ data, color, minN, minGap, notation, onOpen }: P & { color: Color }) {
  const [path, setPath] = useState<string[]>([]);
  const t = useMemo(() => openingTree(data.games, color, path), [data.games, color, path]);
  const pos = useMemo(() => position(path), [path]);
  const base = useMemo(() => wdl(data.games.filter((g) => inStats(g) && !g.initialFen && g.myColor === color)).score, [data.games, color]);
  const mine = (path.length % 2 === 0) === (color === 'w');
  const here = path.length ? path.map((m, i) => plyLabel(i, m, notation)).join(' ') : 'Position de départ';
  return (
    <Section id="s-tree" title="Explorateur de vos parties" level={<Level kind="games" n={t.node.n} />}
      note={`Les coups joués dans vos parties avec les ${COLOR_NAME[color]}, depuis la position de départ. « À travailler » : au moins ${minN} parties et un score inférieur d'au moins ${minGap} points à votre score avec les ${COLOR_NAME[color]} (${pct(base)}).`}>
      <nav aria-label="Coups joués jusqu'ici" className="crumbs">
        <button type="button" className="link-btn" onClick={() => setPath([])} aria-current={path.length === 0 ? 'step' : undefined}>Départ</button>
        {path.map((m, i) => (
          <span key={i}>
            <span aria-hidden="true" className="dim"> › </span>
            <button type="button" className="link-btn mono" onClick={() => setPath(path.slice(0, i + 1))} aria-current={i === path.length - 1 ? 'step' : undefined}>
              {plyLabel(i, m, notation)}
            </button>
          </span>
        ))}
      </nav>
      <div className="explorer">
        <div className="mini-board">
          <Board id="explorer-board" fen={pos.fen} orientation={color === 'w' ? 'white' : 'black'} lastMove={pos.last} label={`Échiquier : ${here}`} />
          <p className="small num">
            {t.node.n} partie{t.node.n > 1 ? 's' : ''} · score {pct(t.node.score)}
            {t.node.n > 0 && <> · <button type="button" className="link-btn" onClick={() => onOpen({ title: here, uuids: t.node.uuids })}>voir</button></>}
          </p>
        </div>
        <div className="grow table-scroll">
          <h3 className="h3 small">{mine ? 'Vos coups dans cette position' : 'Réponses de vos adversaires'}</h3>
          {t.next.length === 0 ? <p className="small dim">Aucune partie ne continue au-delà de cette position.</p> : (
            <table className="data stats-table">
              <thead><tr><th scope="col">Coup</th><th scope="col" className="r">n</th><th scope="col" className="r">Part</th><th scope="col" className="r">Score</th><th scope="col" className="hide-sm"><span className="sr-only">Victoires, nulles, défaites</span></th></tr></thead>
              <tbody>
                {t.next.map((x) => {
                  const label = plyLabel(path.length, x.key, notation);
                  const weak = x.n >= minN && base !== null && x.score !== null && (base - x.score) * 100 >= minGap;
                  return (
                    <tr key={x.key}>
                      <th scope="row">
                        <button type="button" className="link-btn left mono" onClick={() => setPath([...path, x.key])} aria-label={`Jouer ${label}`}>{label}</button>
                        {weak && <span className="chip chip-weak">à travailler</span>}
                        {x.n < minN && <span className="chip chip-low" title={`Effectif inférieur à ${minN}`}>faible n</span>}
                      </th>
                      <td className="num r"><button type="button" className="link-btn num" onClick={() => onOpen({ title: `${here} ${label}`, uuids: x.uuids })}>{x.n}</button></td>
                      <td className="num r">{pct(t.node.n ? x.n / t.node.n : null)}</td>
                      <td className="num r">{pct(x.score)}</td>
                      <td className="hide-sm bar-cell"><WdlBar v={x} label={label} /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </Section>
  );
}

function WeakList({ rows, color, minN, minGap, onOpen }: { rows: (Group & { baseline: number })[]; color: Color; minN: number; minGap: number; onOpen: (d: Drill) => void }) {
  return (
    <Section id="s-weak" title="Ouvertures à travailler" level={<Level kind="games" n={rows.reduce((s, r) => s + r.n, 0)} />}
      note={`Familles jouées au moins ${minN} fois avec les ${COLOR_NAME[color]} dont le score est inférieur d'au moins ${minGap} points à votre score avec cette couleur. Seuils réglables dans les Réglages.`}>
      {rows.length === 0 ? <p className="small">Aucune ouverture nettement en dessous de votre moyenne avec les {COLOR_NAME[color]}.</p> : (
        <div className="table-scroll">
          <table className="data stats-table">
            <thead><tr><th scope="col">Ouverture</th><th scope="col" className="r">n</th><th scope="col" className="r">Score</th><th scope="col" className="r">Écart</th><th scope="col" className="hide-sm"><span className="sr-only">Victoires, nulles, défaites</span></th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.key}>
                  <th scope="row"><button type="button" className="link-btn left" onClick={() => onOpen({ title: r.label, uuids: r.uuids })}>{r.label}</button></th>
                  <td className="num r">{r.n}</td>
                  <td className="num r">{pct(r.score)}</td>
                  <td className="num r loss">−{Math.round((r.baseline - r.score!) * 100)} pts</td>
                  <td className="hide-sm bar-cell"><WdlBar v={r} label={r.label} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Section>
  );
}

export function OpeningsTab({ view, ...p }: P & { view: OpeningView }) {
  const { data, minN, minGap, onOpen } = p;
  const [color, setColor] = useState<Color>('w');
  const games = useMemo(() => data.games.filter((g) => inStats(g) && g.myColor === color), [data.games, color]);
  const weak = useMemo(() => weakOpenings(data.games, color, minN, minGap), [data.games, color, minN, minGap]);
  const errors = useMemo(() => openingErrors(data.analysed.filter((a) => a.game.myColor === color)), [data.analysed, color]);
  const analysedN = errors.reduce((s, r) => s + r.games, 0);
  return (
    <>
      <div className="row-between wrap gap">
        <nav aria-label="Vues des ouvertures" className="subtabs">
          {OPENING_VIEWS.map((v) => (
            <a key={v.view} href={statsHref('openings', v.view)} aria-current={v.view === view ? 'page' : undefined}>{v.label}</a>
          ))}
        </nav>
        <div className="row gap-s wrap" role="group" aria-label="Couleur jouée">
          {(['w', 'b'] as Color[]).map((c) => (
            <button key={c} type="button" className="btn small" aria-pressed={color === c} onClick={() => setColor(c)}>
              <span className={`swatch swatch-${c}`} aria-hidden="true" />{COLOR_NAME[c]}
            </button>
          ))}
        </div>
      </div>
      {view === 'explorer' && <Explorer key={color} {...p} color={color} />}
      {view === 'weak' && <WeakList rows={weak} color={color} minN={minN} minGap={minGap} onOpen={onOpen} />}
      {view === 'families' && <Section id="s-fam" title={`Résultats par ouverture, avec les ${COLOR_NAME[color]}`} level={<Level kind="games" n={games.length} />}
        note="Noms et codes ECO fournis par Chess.com pour chaque partie.">
        <div className="stats-grid">
          <GroupTable groups={groupBy(games, openingFamily)} head="Ouverture" onOpen={onOpen} minN={minN} />
          <GroupTable groups={groupBy(games, (g) => g.eco)} head="Code ECO" onOpen={onOpen} minN={minN} />
        </div>
      </Section>}
      {view === 'errors' && <Section id="s-oerr" title="Erreurs dans l'ouverture" level={<Level kind="analysed" n={analysedN} />}
        note="Vos coups de la phase d'ouverture dans les parties analysées. Erreurs = erreurs, gaffes et manqués ; précision moyenne calculée par ce site.">
        {errors.length === 0 ? <p className="small">Aucune partie analysée avec les {COLOR_NAME[color]} pour ces filtres.</p> : (
          <div className="table-scroll">
            <table className="data stats-table">
              <thead><tr><th scope="col">Ouverture</th><th scope="col" className="r">Parties</th><th scope="col" className="r">Coups</th><th scope="col" className="r">Erreurs</th><th scope="col" className="r">Taux</th><th scope="col" className="r">Imprécisions</th><th scope="col" className="r">Précision</th></tr></thead>
              <tbody>
                {errors.map((r) => (
                  <tr key={r.family}>
                    <th scope="row">{r.family}</th>
                    <td className="num r">{r.games}</td>
                    <td className="num r">{r.moves}</td>
                    <td className="num r">{r.errors ? <button type="button" className="link-btn num" onClick={() => onOpen({ title: `Erreurs dans l'ouverture : ${r.family}`, refs: r.refs })}>{r.errors}</button> : 0}</td>
                    <td className="num r">{pct(r.moves ? r.errors / r.moves : null)}</td>
                    <td className="num r">{r.inaccuracies}</td>
                    <td className="num r">{r.accuracy === null ? '—' : `${r.accuracy.toFixed(1).replace('.', ',')} %`}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Section>}
    </>
  );
}

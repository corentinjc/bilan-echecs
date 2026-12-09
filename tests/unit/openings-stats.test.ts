import { describe, expect, it } from 'vitest';
import type { Game } from '../../src/lib/chesscom/parse';
import type { MoveFacts, MoveReview } from '../../src/lib/types';
import { byTimeClassAndColor, openingErrors, openingTree, weakOpenings } from '../../src/lib/stats/openings';
import { bracketLabel, EloDataSchema, isDefense, matrix, rowsOf, sortRows, whiteScore } from '../../src/lib/stats/eloOpenings';
import { parseHash, statsHref } from '../../src/app/hooks';

let seq = 0;
function game(p: Partial<Game> = {}): Game {
  seq++;
  return {
    uuid: `g${seq}`, url: '', username: 'moi', endTime: 1_700_000_000 + seq, utcStart: null, rules: 'chess', rated: true,
    timeClass: 'blitz', timeControl: '300', baseSec: 300, incSec: 0, myColor: 'w',
    white: { username: 'moi', rating: 1500, result: 'win' }, black: { username: 'adv', rating: 1500, result: 'resigned' },
    outcome: 'win', endReason: 'resigned', eco: 'C20', ecoUrl: '', openingName: 'Italian Game: Two Knights',
    initialFen: null, pgn: '', sanMoves: ['e4', 'e5', 'Nf3'], clocksMs: null, plies: 40, analysisStatus: 'none',
    ...p,
  } as Game;
}
const FACTS: MoveFacts = { materialDelta: 0, materialDeltaPv: 0, hanging: [], motifs: [], bestLine: [], refutation: [] };
const mv = (ply: number, p: Partial<MoveReview> = {}): MoveReview => ({
  ply, color: ply % 2 ? 'w' : 'b', san: 'a3', uci: 'a2a3', fenBefore: '', fenAfter: '', winBefore: 50, winBest: 50, winSecond: null,
  winPlayed: 50, loss: 0, accuracy: 100, category: 'best', phase: 'opening', bestUci: null, bestSan: null, clockMs: null, timeSpentMs: null,
  facts: FACTS, ...p,
});

describe('explorateur de mes ouvertures', () => {
  const gs = [
    game(), game({ outcome: 'loss' }), game({ sanMoves: ['e4', 'c5'], outcome: 'draw' }), game({ sanMoves: ['d4', 'd5'] }),
    game({ myColor: 'b', sanMoves: ['e4', 'e5'] }), game({ initialFen: '8/8/8/8/8/8/8/K6k w - - 0 1' }), game({ outcome: 'aborted' }),
  ];
  it('racine : coups suivants triés par effectif, parties d’une autre couleur, en position libre ou annulées exclues', () => {
    const t = openingTree(gs, 'w', []);
    expect(t.node.n).toBe(4);
    expect(t.next.map((x) => [x.key, x.n])).toEqual([['e4', 3], ['d4', 1]]);
  });
  it('descend dans l’arbre et compte V/N/D du nœud', () => {
    const t = openingTree(gs, 'w', ['e4']);
    expect(t.node).toMatchObject({ n: 3, w: 1, d: 1, l: 1 });
    expect(t.next.map((x) => x.key)).toEqual(['e5', 'c5']);
    expect(openingTree(gs, 'w', ['e4', 'e5', 'Nf3']).next).toEqual([]);
  });
});

describe('ouvertures à travailler', () => {
  it('garde les familles assez jouées et nettement sous le score de la couleur', () => {
    const gs = [
      ...Array.from({ length: 10 }, (_, i) => game({ openingName: 'Italian Game', outcome: i < 8 ? 'win' : 'loss' })),
      ...Array.from({ length: 10 }, (_, i) => game({ openingName: 'Scotch Game', outcome: i < 3 ? 'win' : 'loss' })),
      ...Array.from({ length: 3 }, () => game({ openingName: 'Vienna Game', outcome: 'loss' })),
    ];
    const weak = weakOpenings(gs, 'w', 5, 8);
    expect(weak.map((x) => x.key)).toEqual(['Scotch Game']);
    expect(weak[0]!.baseline).toBeCloseTo(11 / 23);
    expect(weakOpenings(gs, 'b', 5, 8)).toEqual([]);
  });
});

describe('erreurs dans la phase d’ouverture', () => {
  it('ne compte que mes coups de la phase d’ouverture, par famille', () => {
    const g = game();
    const rows = openingErrors([{ game: g, accuracy: 80, moves: [
      mv(1, { category: 'blunder' }), mv(2, { category: 'blunder' }), mv(3, { category: 'inaccuracy' }),
      mv(5, { category: 'mistake', phase: 'middlegame' }),
    ] }]);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ family: 'Italian Game', games: 1, moves: 2, errors: 1, inaccuracies: 1, accuracy: 80 });
    expect(rows[0]!.refs.map((r) => r.ply)).toEqual([1]);
  });
});

describe('résultats par cadence et couleur', () => {
  it('croise cadence et couleur dans l’ordre bullet, blitz, rapide', () => {
    const rows = byTimeClassAndColor([game({ timeClass: 'rapid' }), game({ myColor: 'b', outcome: 'loss' }), game(), game({ timeClass: 'bullet', myColor: 'b' })]);
    expect(rows.map((r) => r.timeClass)).toEqual(['bullet', 'blitz', 'rapid']);
    const blitz = rows[1]!;
    expect(blitz.all.n).toBe(2);
    expect(blitz.w).toMatchObject({ n: 1, w: 1 });
    expect(blitz.b).toMatchObject({ n: 1, l: 1 });
    expect(rows[0]!.w).toBeNull();
  });
});

describe('ouvertures par tranche d’Elo (données Lichess)', () => {
  const cell = (fams: [string, number, number, number, number][]) => ({
    n: 100, w: 50, d: 10, b: 40, families: fams, openings: [['Italian Game: Two Knights', 'C55', 10, 5, 1, 4]], first: [['e4', 60, 30, 5, 25]], two: [],
  });
  const data = EloDataSchema.parse({
    source: { url: 'u', license: 'CC0-1.0', month: '2026-11', from: '2026-11-01', to: '2026-11-02', games: 300 },
    brackets: [0, 1000, 1200],
    speeds: {
      bullet: [null, null, null],
      blitz: [cell([['Sicilian Defense', 30, 10, 2, 18], ['Italian Game', 20, 12, 0, 8]]), cell([['Italian Game', 40, 20, 4, 16]]), null],
      rapid: [null, null, null],
    },
  });
  it('rejette un fichier mal formé', () => {
    expect(() => EloDataSchema.parse({ ...data, speeds: { blitz: [] } })).toThrow();
  });
  it('libellés de tranches', () => {
    expect([0, 1, 2].map((k) => bracketLabel(data.brackets, k))).toEqual(['< 1000', '1000–1199', '≥ 1200']);
  });
  it('lignes d’une tranche, avec code ECO pour les variantes', () => {
    expect(rowsOf(data, 'blitz', 0, 'openings').rows[0]).toEqual({ name: 'Italian Game: Two Knights', eco: 'C55', n: 10, w: 5, d: 1, b: 4 });
    expect(rowsOf(data, 'blitz', 2, 'families')).toEqual({ total: null, rows: [] });
    expect(whiteScore({ n: 20, w: 12, d: 0 })).toBe(0.6);
  });
  it('matrice : familles triées par effectif total, case vide si absente de la tranche', () => {
    const m = matrix(data, 'blitz', 'families');
    expect(m.map((r) => [r.name, r.total])).toEqual([['Italian Game', 60], ['Sicilian Defense', 30]]);
    expect(m[1]!.cells[1]).toBeNull();
    expect(m[0]!.cells[2]).toBeNull();
  });
  it('défenses séparées des ouvertures, d’après le nom de la famille', () => {
    expect(['Sicilian Defense', 'Petrov\'s Defense: Classical', 'Owen Defence', 'Italian Game', 'Queen\'s Gambit Declined', 'Englund Gambit', 'Italian Game: Defense X'].map(isDefense))
      .toEqual([true, true, true, false, false, false, false]);
    expect(matrix(data, 'blitz', 'families', 12, isDefense).map((r) => r.name)).toEqual(['Sicilian Defense']);
    expect(matrix(data, 'blitz', 'families', 12, (n) => !isDefense(n)).map((r) => r.name)).toEqual(['Italian Game']);
  });
  it('tri par effectif ou par taux de victoire, faibles effectifs en fin de liste', () => {
    const rows = [
      { name: 'A', n: 300, w: 150, d: 30, b: 120 }, // Blancs 50 %, Noirs 40 %
      { name: 'B', n: 250, w: 150, d: 0, b: 100 }, // Blancs 60 %, Noirs 40 %
      { name: 'C', n: 10, w: 9, d: 0, b: 1 }, // Blancs 90 %, mais n faible
      { name: 'D', n: 500, w: 200, d: 0, b: 300 }, // Noirs 60 %
    ];
    const names = (r: { name: string }[]) => r.map((x) => x.name);
    expect(names(sortRows(rows, 'n'))).toEqual(['D', 'A', 'B', 'C']);
    expect(names(sortRows(rows, 'win', 'w', 200))).toEqual(['B', 'A', 'D', 'C']);
    expect(names(sortRows(rows, 'win', 'b', 200))).toEqual(['D', 'A', 'B', 'C']);
    expect(names(sortRows(rows, 'win', 'w'))).toEqual(['C', 'B', 'A', 'D']);
    expect(names(rows)).toEqual(['A', 'B', 'C', 'D']);
  });
});

describe('routes des rubriques', () => {
  const r = (sub: string, view = 'explorer') => ({ name: 'stats', sub, view });
  it('une rubrique par segment, vues des ouvertures, page par niveau', () => {
    expect(parseHash('#/stats')).toEqual(r('overview'));
    expect(parseHash('#/stats/classement')).toEqual(r('rating'));
    expect(parseHash('#/stats/tactique')).toEqual(r('tactics'));
    expect(parseHash('#/stats/ouvertures')).toEqual(r('openings'));
    expect(parseHash('#/stats/ouvertures/erreurs')).toEqual(r('openings', 'errors'));
    expect(parseHash('#/stats/ouvertures/inconnu')).toEqual(r('openings'));
    expect(parseHash('#/stats/inconnu')).toEqual(r('overview'));
    expect(parseHash('#/niveaux')).toEqual({ name: 'levels' });
    expect(statsHref('overview')).toBe('#/stats');
    expect(statsHref('time')).toBe('#/stats/temps');
    expect(statsHref('openings')).toBe('#/stats/ouvertures');
    expect(statsHref('openings', 'explorer')).toBe('#/stats/ouvertures');
    expect(statsHref('openings', 'weak')).toBe('#/stats/ouvertures/a-travailler');
    expect(statsHref('rating', 'weak')).toBe('#/stats/classement');
  });
  it('les adresses de la version à onglets mènent à la rubrique équivalente', () => {
    expect(parseHash('#/stats/resume/classement')).toEqual(r('rating'));
    expect(parseHash('#/stats/resume/enseignements')).toEqual(r('insights'));
    expect(parseHash('#/stats/details')).toEqual(r('results'));
    expect(parseHash('#/stats/details/erreurs')).toEqual(r('tactics'));
    expect(parseHash('#/stats/details/conversion')).toEqual(r('endings'));
    expect(parseHash('#/stats/details/inconnu')).toEqual(r('results'));
  });
});

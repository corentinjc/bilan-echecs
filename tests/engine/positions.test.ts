// Les 16 positions de PROPOSITION.md §5, avec le moteur du site (lite-single) en profondeur 16.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Chess } from 'chess.js';
import raw from '../../src/data/openings.json';
import { UciEngine } from '../../src/lib/engine/client';
import { reviewGame, replay } from '../../src/lib/analysis/review';
import { buildOpeningDb } from '../../src/lib/analysis/openings';
import type { Category, PositionEval } from '../../src/lib/types';
import { nodeTransport } from './node-transport';

type Case = { id: string; fen?: string; moves?: string[]; played: string; prevMove?: string; expect: Category[]; mate?: 'missed' | 'allowed' };
const S = (fen: string) => fen;
const CASES: Case[] = [
  { id: 'T1', moves: ['e4', 'e5'], played: 'Nf3', expect: ['book'] },
  { id: 'T2', moves: ['d4', 'e5', 'dxe5'], played: 'Qg5', expect: ['blunder'] },
  { id: 'T3', moves: ['d4', 'e5', 'dxe5', 'Qg5'], played: 'a3', expect: ['miss'] },
  { id: 'T4', fen: S('7k/8/8/8/8/8/3P1P2/3QK1r1 w - - 0 1'), played: 'Ke2', expect: ['forced'] },
  { id: 'T5', fen: S('6k1/5ppp/8/8/8/8/1r3PPP/R5K1 w - - 0 1'), played: 'h3', expect: ['blunder'], mate: 'missed' },
  { id: 'T6', moves: ['e4', 'e5', 'Nf3', 'd6', 'Bc4', 'Bg4', 'Nc3', 'g6'], played: 'Nxe5', expect: ['brilliant'] },
  { id: 'T7', moves: ['d4', 'e5', 'dxe5', 'Qg5'], played: 'Bxg5', expect: ['best'] },
  { id: 'T8', fen: S('7K/8/k1P5/7p/8/8/8/8 w - - 0 1'), played: 'Kg7', expect: ['great'] },
  { id: 'R1', fen: S('r1bq1rk1/ppp2ppp/2nbpn2/3p4/3PP3/2NB1N2/PPPB1PPP/R2QK2R b KQ - 0 7'), played: 'Re8', expect: ['blunder'] },
  { id: 'R2', fen: S('rn1qkbnr/p3pppp/bpp5/3P4/8/3B1Q2/PPPP1PPP/RNB1K1NR w KQkq - 0 5'), played: 'c4', expect: ['mistake'] },
  { id: 'R3', fen: S('r1bqr1k1/ppp2ppp/2nb1n2/3p4/3P4/2NBBN2/PPP2PPP/R2QK2R b KQ - 1 9'), played: 'Bg4', expect: ['good'] },
  { id: 'R4', fen: S('r2qr1k1/ppp2ppp/3b1n2/3p4/3n4/2NBBP1P/PPP2P2/R2Q1RK1 b - - 1 12'), played: 'Nc6', expect: ['good', 'inaccuracy'] },
  { id: 'R5a', fen: S('1r2r3/p1p3kp/3b4/2p2pP1/8/4B3/PPP2P2/1R3RK1 w - f6 0 23'), played: 'f4', expect: ['blunder'] },
  { id: 'R5', fen: S('1r2r3/p1p3kp/3b4/2p2pP1/8/4B3/PPP2P2/1R3RK1 w - f6 0 23'), prevMove: 'f4', played: 'h5', expect: ['miss'] },
  { id: 'R6a', fen: S('5bn1/Q2rk1pr/4pp2/1P6/7B/3q4/PP3PPP/RN2K1NR w KQ - 1 16'), played: 'Qa8', expect: ['blunder'], mate: 'allowed' },
  { id: 'R6', fen: S('5bn1/Q2rk1pr/4pp2/1P6/7B/3q4/PP3PPP/RN2K1NR w KQ - 1 16'), prevMove: 'Qa8', played: 'Qxb5', expect: ['miss'], mate: 'missed' },
];

const DEPTH = 16;
let engine: UciEngine;
const db = buildOpeningDb(raw as never);

beforeAll(async () => { engine = new UciEngine(nodeTransport()); await engine.init({ hash: 64 }); });
afterAll(() => engine.terminate());

describe('positions de référence (lite-single, profondeur 16)', () => {
  for (const c of CASES) {
    it(`${c.id} : ${c.played} → ${c.expect.join(' ou ')}`, async () => {
      const sanMoves = [...(c.moves ?? []), ...(c.prevMove ? [c.prevMove] : []), c.played];
      const { fens } = replay(sanMoves, c.fen);
      expect(fens.length).toBe(sanMoves.length + 1);
      // Positions utiles : toutes pour les cas en partant du début (classification du coup précédent).
      const positions: PositionEval[] = [];
      for (let ply = 0; ply < fens.length; ply++) {
        const fen = fens[ply]!;
        const lines = new Chess(fen).isGameOver() ? [] : await engine.analyse(fen, DEPTH, 3);
        positions.push({ ply, fen, lines });
      }
      const r = reviewGame({ sanMoves, initialFen: c.fen }, positions, c.id === 'T1' ? db : null);
      const m = r.moves[r.moves.length - 1]!;
      expect(c.expect).toContain(m.category);
      if (c.mate) expect(m.facts.mate?.kind).toBe(c.mate);
    });
  }
});

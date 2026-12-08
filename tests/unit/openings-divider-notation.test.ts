import { describe, expect, it } from 'vitest';
import { Chess } from 'chess.js';
import raw from '../../src/data/openings.json';
import { bookInfo, buildOpeningDb } from '../../src/lib/analysis/openings';
import { divide, phaseAt } from '../../src/lib/analysis/divider';
import { toFr, fmtLine } from '../../src/lib/notation';

const db = buildOpeningDb(raw as never);
const fensOf = (moves: string[]) => { const c = new Chess(); const f = [c.fen()]; moves.forEach((m) => { c.move(m); f.push(c.fen()); }); return f; };

describe('ouvertures', () => {
  it('T1 : 2.Cf3 est théorique (C40)', () => {
    const b = bookInfo(db, fensOf(['e4', 'e5', 'Nf3']));
    expect(b.inBook[3]).toBe(true);
    expect(b.opening?.eco).toBe('C40');
  });
  it('sort de la théorie et n’y revient pas', () => {
    const b = bookInfo(db, fensOf(['e4', 'e5', 'Qh5', 'Ke7', 'Qxe5+']));
    expect(b.inBook.slice(1, 3)).toEqual([true, true]);
    expect(b.inBook[4]).toBe(false);
    expect(b.inBook[5]).toBe(false);
  });
});

describe('phases', () => {
  it('une partie courte reste en ouverture', () => {
    const d = divide(fensOf(['e4', 'e5', 'Nf3', 'Nc6']));
    expect(d.middle).toBeNull();
    expect(phaseAt(d, 3)).toBe('opening');
  });
  it('détecte la finale', () => {
    const d = divide(['4k3/8/8/8/8/8/4P3/4K3 w - - 0 1']);
    expect(phaseAt(d, 0)).toBe('endgame');
  });
});

describe('notation', () => {
  it('traduit les pièces', () => {
    expect(toFr('Nxe5')).toBe('Cxe5');
    expect(toFr('Qd1#')).toBe('Dd1#');
    expect(toFr('exd8=Q+')).toBe('exd8=D+');
    expect(toFr('O-O')).toBe('O-O');
    expect(toFr('Bb5')).toBe('Fb5');
    expect(toFr('Kg7')).toBe('Rg7');
  });
  it('numérote une ligne commençant par les Noirs', () => {
    expect(fmtLine(['Nf6', 'Nc3', 'd5'], 4, 'fr')).toBe('2… Cf6 3. Cc3 d5');
  });
});

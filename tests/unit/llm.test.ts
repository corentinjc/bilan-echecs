import { describe, expect, it } from 'vitest';
import { ExplainInputSchema, buildUserMessage, checkExplanation, costOf, type ExplainInput } from '../../src/lib/explain/llm';

// 1. e4 e5 2. Cf3 Cc6 3. Fc4, puis 3… Cd4 ?
const FEN = 'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 3 3';

function input(over: Partial<ExplainInput> = {}): ExplainInput {
  return {
    fen: FEN, move: 'Nd4', notation: 'fr', category: 'mistake', phase: 'opening', winBefore: 48, winPlayed: 35,
    facts: { materialDelta: 0, materialDeltaPv: -1, hanging: [{ square: 'e5', piece: 'p', see: 1 }], motifs: [], bestLine: ['Nf6', 'Ng5', 'd5'], refutation: ['Nxe5'] },
    factsText: ['Chances de gain : 48 % avant, 35 % après (13 points de moins).'],
    ...over,
  };
}

describe('checkExplanation', () => {
  it('accepte un texte qui ne cite que des éléments des données (notation française)', () => {
    const r = checkExplanation({ short: 'Cd4 abandonne le pion e5 : Cxe5 le gagne.', why: ['Le moteur préférait Cf6, qui développe une pièce.', 'Après Cf6 Cg5 d5, la position reste équilibrée.'] }, input());
    expect(r).toEqual({ ok: true, value: expect.objectContaining({ short: 'Cd4 abandonne le pion e5 : Cxe5 le gagne.' }) });
  });

  it('accepte la notation anglaise si elle est demandée', () => {
    expect(checkExplanation({ short: 'Nd4 drops e5 to Nxe5.', why: ['Nf6 was better.'] }, input({ notation: 'en' })).ok).toBe(true);
  });

  it('rejette un coup inventé', () => {
    expect(checkExplanation({ short: 'Il fallait jouer Fb4.', why: ['Fb4 cloue le cavalier.'] }, input())).toEqual({ ok: false, reason: 'coup absent des données : Fb4' });
  });

  it('rejette un roque absent des données', () => {
    expect(checkExplanation({ short: 'O-O était plus prudent.', why: ['Le roi reste au centre.'] }, input()).ok).toBe(false);
  });

  it('rejette une case inventée', () => {
    expect(checkExplanation({ short: 'Cd4 affaiblit la case h6.', why: ['La case h6 devient faible.'] }, input())).toEqual({ ok: false, reason: 'case absente des données : h6' });
  });

  it('rejette une pièce absente de la position et des faits', () => {
    const fen = '8/8/4k3/8/8/8/4P3/3K4 w - - 0 1';
    const i = input({ fen, move: 'e4', notation: 'fr', facts: { materialDelta: 0, materialDeltaPv: 0, hanging: [], motifs: [], bestLine: ['Kd2'], refutation: ['Ke5'] }, factsText: [] });
    expect(checkExplanation({ short: 'e4 laisse la dame sans soutien.', why: ['Rd2 était plus solide.'] }, i)).toEqual({ ok: false, reason: 'pièce absente des données : dame' });
    expect(checkExplanation({ short: 'e4 avance le pion trop tôt.', why: ['Rd2 gardait le roi près du pion.'] }, i).ok).toBe(true);
  });

  it('rejette une réponse trop longue ou mal formée', () => {
    expect(checkExplanation({ short: 'x'.repeat(301), why: ['a'] }, input())).toEqual({ ok: false, reason: 'longueur hors limites' });
    expect(checkExplanation({ short: 'ok', why: [] }, input())).toEqual({ ok: false, reason: 'longueur hors limites' });
    expect(checkExplanation({ texte: 'ok' }, input())).toEqual({ ok: false, reason: 'réponse mal formée' });
  });
});

describe('entrée et coût', () => {
  it('valide la FEN et le coup', () => {
    expect(ExplainInputSchema.safeParse(input()).success).toBe(true);
    expect(ExplainInputSchema.safeParse(input({ fen: 'pas une fen du tout' })).success).toBe(false);
    expect(ExplainInputSchema.safeParse(input({ move: 'rm -rf /' })).success).toBe(false);
  });

  it("n'envoie que les faits, la FEN et les lignes", () => {
    const msg = JSON.parse(buildUserMessage(input())) as Record<string, unknown>;
    expect(Object.keys(msg).sort()).toEqual(['categorie', 'chances_de_gain_apres', 'chances_de_gain_avant', 'coup_joue', 'faits', 'faits_en_phrases', 'fen_avant_le_coup', 'ligne_du_moteur', 'notation', 'phase', 'refutation_du_coup_joue']);
  });

  it('calcule le coût en dollars', () => {
    expect(costOf({ input_tokens: 1000, output_tokens: 500 })).toBeCloseTo(0.014, 6);
    expect(costOf({ input_tokens: 0, output_tokens: 0, cache_read_input_tokens: 10_000 })).toBeCloseTo(0.004, 6);
  });
});

import { describe, expect, it } from 'vitest';
import { ExplainInputSchema, buildUserMessage, checkExplanation, parseModelJson, type ExplainInput } from '../../src/lib/explain/llm';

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

  it('rejette un coup de pion absent des lignes, même si sa case figure dans les données', () => {
    // 1. e4 Cf6, puis 2. Cc3 : c3 est une case des données, mais le coup de pion c3 n'y est pas.
    const fen = 'rnbqkb1r/pppppppp/5n2/8/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 1 2';
    const i = input({ fen, move: 'Nc3', facts: { materialDelta: 0, materialDeltaPv: 0, hanging: [], motifs: [], bestLine: ['e5'], refutation: ['d5'] }, factsText: [] });
    expect(checkExplanation({ short: 'Il fallait jouer c3.', why: ['Cc3 bloque le pion.'] }, i)).toEqual({ ok: false, reason: 'coup absent des données : c3' });
    expect(checkExplanation({ short: 'Cc3 occupe la case c3.', why: ['Le moteur préférait e5.'] }, i).ok).toBe(true);
  });

  it('vérifie un coup de pion qui suit un autre coup de pion, accepte promotion et menace fournie', () => {
    const fen = 'rnbqkb1r/pppppppp/5n2/8/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 1 2';
    const i = input({ fen, move: 'Nc3', facts: { materialDelta: 0, materialDeltaPv: 0, hanging: [], motifs: [], bestLine: ['e5'], refutation: ['Nd5'] }, factsText: [] });
    expect(checkExplanation({ short: 'Il fallait e5 d5.', why: ['Cc3 bloque le pion.'] }, i)).toEqual({ ok: false, reason: 'coup absent des données : d5' });
    const threat = input({ ...i, facts: { ...i.facts, bestLine: ['d4'], refutation: ['Nxe4'], threatIgnored: { san: 'e5', winSwing: 10 } } });
    expect(checkExplanation({ short: 'Les noirs menacent de jouer e5.', why: ['Le moteur préférait d4.'] }, threat).ok).toBe(true);
    const promo = input({ fen: '8/4P3/8/8/8/8/k7/4K3 w - - 0 1', move: 'Kd1', facts: { materialDelta: 0, materialDeltaPv: 9, hanging: [], motifs: [], bestLine: ['e8=Q'], refutation: ['Kb2'] }, factsText: [] });
    expect(checkExplanation({ short: 'Il fallait jouer e8=D+.', why: ['La promotion gagnait.'] }, promo).ok).toBe(true);
  });

  it('lit la réponse dans la notation demandée seulement', () => {
    // Ligne du moteur en SAN anglaise : Re2 (tour). En français, « Re2 » serait un coup de roi, absent des données.
    const fen = '4k3/8/8/8/8/8/8/R3K3 w - - 0 1';
    const i = input({ fen, move: 'Ra2', facts: { materialDelta: 0, materialDeltaPv: 0, hanging: [], motifs: [], bestLine: ['Re1'], refutation: ['Kd7'] }, factsText: [] });
    const fr = input({ ...i, facts: { ...i.facts, bestLine: ['Ke2'] } });
    expect(checkExplanation({ short: 'Te1 était plus actif.', why: ['Ta2 reste passif.'] }, i).ok).toBe(true);
    expect(checkExplanation({ short: 'Re1 était plus actif.', why: ['Ta2 reste passif.'] }, i).ok).toBe(false);
    expect(checkExplanation({ short: 'Re2 était plus sûr.', why: ['Ta2 reste passif.'] }, fr).ok).toBe(true);
  });

  it('rejette une réponse trop longue ou mal formée', () => {
    expect(checkExplanation({ short: 'x'.repeat(301), why: ['a'] }, input())).toEqual({ ok: false, reason: 'longueur hors limites' });
    expect(checkExplanation({ short: 'ok', why: [] }, input())).toEqual({ ok: false, reason: 'longueur hors limites' });
    expect(checkExplanation({ texte: 'ok' }, input())).toEqual({ ok: false, reason: 'réponse mal formée' });
  });
});

describe('entrée et lecture de la réponse', () => {
  it('valide la FEN et le coup', () => {
    expect(ExplainInputSchema.safeParse(input()).success).toBe(true);
    expect(ExplainInputSchema.safeParse(input({ fen: 'pas une fen du tout' })).success).toBe(false);
    expect(ExplainInputSchema.safeParse(input({ move: 'rm -rf /' })).success).toBe(false);
  });

  it("n'envoie que les faits, la FEN et les lignes", () => {
    const msg = JSON.parse(buildUserMessage(input())) as Record<string, unknown>;
    expect(Object.keys(msg).sort()).toEqual(['categorie', 'chances_de_gain_apres', 'chances_de_gain_avant', 'coup_joue', 'faits', 'faits_en_phrases', 'fen_avant_le_coup', 'ligne_du_moteur', 'notation', 'phase', 'refutation_du_coup_joue']);
  });

  it('lit le JSON d\'une réponse en texte libre', () => {
    expect(parseModelJson('```json\n{"short":"a","why":["b"]}\n```')).toEqual({ short: 'a', why: ['b'] });
    expect(parseModelJson('Voici : {"short":"a","why":[]} Bonne partie !')).toEqual({ short: 'a', why: [] });
    expect(parseModelJson('pas de JSON')).toBeNull();
    expect(parseModelJson('{cassé')).toBeNull();
  });
});

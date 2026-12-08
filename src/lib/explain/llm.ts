// Option Claude : schémas d'entrée et de sortie, construction du message, validation de la réponse et coût.
// Module pur, partagé par la fonction serveur (`api/explain.ts`) et le client (double vérification).
// Aucun import relatif : la fonction Vercel l'importe tel quel.
import { Chess } from 'chess.js';
import { z } from 'zod';

export const LLM_MODEL = 'claude-opus-5-5';
/** Tarifs vérifiés le 2026-12-08 (platform.claude.com/docs/en/about-claude/pricing), en dollars par million de jetons. */
export const LLM_PRICE = { inputPerM: 4, outputPerM: 20 };
export const LLM_MAX_TOKENS = 4000;

const San = z.string().regex(/^(?:O-O(?:-O)?|[KQRBN]?[a-h]?[1-8]?x?[a-h][1-8](?:=[QRBN])?)[+#]?$/);
const Square = z.string().regex(/^[a-h][1-8]$/);
const Piece = z.enum(['p', 'n', 'b', 'r', 'q', 'k']);
const Line = z.array(San).max(16);

const FactsSchema = z.object({
  materialDelta: z.number(),
  materialDeltaPv: z.number(),
  hanging: z.array(z.object({ square: Square, piece: Piece, see: z.number() })).max(16),
  missedWinningCapture: z.object({ san: San, gain: z.number() }).optional(),
  motifs: z.array(z.object({
    kind: z.enum(['fork', 'pin', 'skewer', 'discovered', 'discoveredCheck', 'overload', 'backRank']),
    line: z.enum(['best', 'refutation']), squares: z.array(Square).max(8), san: San, plyInLine: z.number().int(),
  })).max(12),
  mate: z.object({ kind: z.enum(['missed', 'allowed', 'delivered']), inMoves: z.number().int(), line: Line }).optional(),
  threatIgnored: z.object({ san: San, winSwing: z.number() }).optional(),
  opening: z.object({ development: z.number().int(), castled: z.boolean(), samePieceTwice: San.optional(), earlyQueen: z.boolean().optional() }).optional(),
  pawnStructure: z.object({ isolated: z.array(Square).max(8), doubled: z.array(Square).max(8), passedCreated: z.array(Square).max(8), passedLost: z.array(Square).max(8) }).optional(),
  sacrifice: z.number().optional(),
  bestLine: Line,
  refutation: Line,
});

/** Ce que reçoit le modèle : les faits, la FEN, les lignes du moteur en SAN. Rien d'autre. */
export const ExplainInputSchema = z.object({
  fen: z.string().min(10).max(100).refine((f) => { try { new Chess(f); return true; } catch { return false; } }, 'FEN invalide'),
  move: San,
  notation: z.enum(['fr', 'en']),
  category: z.string().max(30),
  phase: z.string().max(30),
  winBefore: z.number().min(0).max(100),
  winPlayed: z.number().min(0).max(100),
  facts: FactsSchema,
  factsText: z.array(z.string().max(400)).max(30),
});
export type ExplainInput = z.infer<typeof ExplainInputSchema>;

/** Format demandé au modèle (sortie JSON structurée). Les limites de longueur sont vérifiées ensuite. */
export const ExplainOutputSchema = z.object({ short: z.string(), why: z.array(z.string()) });
export type ExplainOutput = z.infer<typeof ExplainOutputSchema>;

export type ExplainResponse =
  | { status: 'ok'; model: string; short: string; why: string[]; costUsd: number }
  | { status: 'rejected'; model: string; reason: string; costUsd: number };

export const SYSTEM_PROMPT = [
  "Tu rédiges l'explication d'un coup d'échecs pour un joueur de club, en français, sur un ton direct et concret.",
  'Tu reçois uniquement des faits calculés par un programme, la position (FEN) et les lignes du moteur.',
  'Règles strictes :',
  '- ne cite aucun coup, aucune case et aucune pièce absents des données fournies ; n\'invente aucune variante ;',
  '- écris les coups dans la notation indiquée (fr : R D T F C pour roi, dame, tour, fou, cavalier ; en : K Q R B N) ;',
  '- pour désigner une case sans parler d\'un coup, écris « la case c3 » ; un coup de pion ne se cite que s\'il figure dans les lignes ;',
  '- ne donne aucun chiffre qui ne figure pas dans les faits ;',
  '- « short » : une phrase de 25 mots au plus qui dit ce que le coup change ;',
  '- « why » : deux à cinq phrases courtes qui expliquent la raison, du fait le plus important au moins important.',
].join('\n');

export function buildUserMessage(i: ExplainInput): string {
  return JSON.stringify({
    notation: i.notation, fen_avant_le_coup: i.fen, coup_joue: i.move, categorie: i.category, phase: i.phase,
    chances_de_gain_avant: Math.round(i.winBefore), chances_de_gain_apres: Math.round(i.winPlayed),
    faits: i.facts, faits_en_phrases: i.factsText,
    ligne_du_moteur: i.facts.bestLine, refutation_du_coup_joue: i.facts.refutation,
  });
}

export function costOf(usage: { input_tokens: number; output_tokens: number; cache_read_input_tokens?: number | null; cache_creation_input_tokens?: number | null }): number {
  const input = usage.input_tokens + (usage.cache_creation_input_tokens ?? 0) * 1.25 + (usage.cache_read_input_tokens ?? 0) * 0.1;
  return (input * LLM_PRICE.inputPerM + usage.output_tokens * LLM_PRICE.outputPerM) / 1e6;
}

// --- Validation : chaque coup, case et pièce cités doivent figurer dans les données. ---

const FR_TO_EN: Record<string, string> = { R: 'K', D: 'Q', T: 'R', F: 'B', C: 'N' };
const PIECE_WORDS: Record<string, string> = {
  pion: 'p', pions: 'p', cavalier: 'n', cavaliers: 'n', fou: 'b', fous: 'b', tour: 'r', tours: 'r', dame: 'q', dames: 'q', roi: 'k', rois: 'k',
  pawn: 'p', pawns: 'p', knight: 'n', knights: 'n', bishop: 'b', bishops: 'b', rook: 'r', rooks: 'r', queen: 'q', queens: 'q', king: 'k', kings: 'k',
};
const MOVE_RE = /(?<![\p{L}\p{N}])(O-O(?:-O)?|0-0(?:-0)?|[KQRBNDTFC][a-h]?[1-8]?x?[a-h][1-8](?:=[QRBNDTFC])?|[a-h]x[a-h][1-8](?:=[QRBNDTFC])?|[a-h][1-8]=[QRBNDTFC])[+#]?/gu;
const SQUARE_RE = /(?<![\p{L}\p{N}])[a-h][1-8](?![\p{L}\p{N}])/gu;
const WORD_RE = /\p{L}+/gu;
/**
 * Contexte qui fait d'une case nue un coup de pion : verbe de jeu (« jouer c3 », « play c3 »), numéro de coup
 * (« 12. c3 », « 12... c3 ») ou coup précédent d'une suite (« Cf6 Cg5 d5 »). « la case c3 » reste une case.
 */
const PAWN_MOVE_CONTEXT = /(?:(?<!\p{L})(?:jou|pouss|avan[cç]|play|push)\p{L}*|\d+\s*\.(?:\s*\.\.)?|(?<![\p{L}\p{N}])(?:[KQRBNDTFC][a-h]?[1-8]?x?|[a-h]x)?[a-h][1-8](?:=[QRBNDTFC])?[+#]?)\s+$/iu;

/** SAN anglaise sans échec ni mat, pour comparer. */
function normMove(tok: string, notation: 'fr' | 'en'): string {
  let s = tok.replace(/[+#]+$/, '').replace(/0/g, 'O');
  if (notation === 'fr') s = s.replace(/^[RDTFC]/, (p) => FR_TO_EN[p]!).replace(/=([DTFC])/, (_, p: string) => '=' + FR_TO_EN[p]!);
  return s;
}

type Allowed = { moves: Set<string>; squares: Set<string>; pieces: Set<string> };

function collect(i: ExplainInput): Allowed {
  const moves = new Set<string>(), squares = new Set<string>(), pieces = new Set<string>();
  const addLine = (fen: string, line: string[]) => {
    let c: Chess; try { c = new Chess(fen); } catch { return; }
    for (const san of line) {
      try { const m = c.move(san); moves.add(normMove(m.san, 'en')); squares.add(m.from); squares.add(m.to); } catch { break; }
    }
  };
  const before = new Chess(i.fen);
  for (const row of before.board()) for (const p of row) if (p) { squares.add(p.square); pieces.add(p.type); }
  let after: string | null = null;
  try { const m = new Chess(i.fen).move(i.move); after = m.after; moves.add(normMove(m.san, 'en')); squares.add(m.from); squares.add(m.to); if (m.promotion) pieces.add(m.promotion); } catch { /* coup refusé plus haut */ }
  addLine(i.fen, i.facts.bestLine);
  if (after) { addLine(after, i.facts.refutation); if (i.facts.mate) addLine(i.facts.mate.kind === 'allowed' ? after : i.fen, i.facts.mate.line); }
  // Tout ce que citent les faits fait partie des données : les faits structurés sont en SAN anglaise, les faits en
  // phrases dans la notation demandée. Chacun est lu dans sa propre notation, jamais dans les deux.
  const structured = JSON.stringify(i.facts), sentences = i.factsText.join('\n');
  for (const m of structured.matchAll(MOVE_RE)) moves.add(normMove(m[0], 'en'));
  // Champs SAN des faits (un coup de pion nu comme « e5 » échappe à MOVE_RE).
  const f = i.facts;
  for (const san of [f.missedWinningCapture?.san, f.threatIgnored?.san, f.opening?.samePieceTwice, ...f.motifs.map((m) => m.san)])
    if (san) moves.add(normMove(san, 'en'));
  for (const m of sentences.matchAll(MOVE_RE)) moves.add(normMove(m[0], i.notation));
  for (const m of (structured + '\n' + sentences).matchAll(SQUARE_RE)) squares.add(m[0]);
  for (const m of i.factsText.join(' ').toLowerCase().matchAll(WORD_RE)) { const p = PIECE_WORDS[m[0]]; if (p) pieces.add(p); }
  return { moves, squares, pieces };
}

export type Check = { ok: true; value: ExplainOutput } | { ok: false; reason: string };

export function checkExplanation(out: unknown, i: ExplainInput): Check {
  const parsed = ExplainOutputSchema.safeParse(out);
  if (!parsed.success) return { ok: false, reason: 'réponse mal formée' };
  const v = { short: parsed.data.short.trim(), why: parsed.data.why.map((s) => s.trim()).filter(Boolean) };
  if (!v.short || v.short.length > 300 || v.why.length < 1 || v.why.length > 6 || v.why.some((s) => s.length > 400))
    return { ok: false, reason: 'longueur hors limites' };
  const a = collect(i), text = [v.short, ...v.why].join('\n');
  const inMove = new Set<number>();
  // La réponse est lue dans la notation demandée seulement : en français, « Re2 » est un coup de roi.
  for (const m of text.matchAll(MOVE_RE)) {
    for (let k = m.index; k < m.index + m[0].length; k++) inMove.add(k);
    if (!a.moves.has(normMove(m[0], i.notation))) return { ok: false, reason: `coup absent des données : ${m[0]}` };
    for (const sq of m[0].match(/[a-h][1-8]/g) ?? []) if (!a.squares.has(sq)) return { ok: false, reason: `case absente des données : ${sq}` };
  }
  for (const m of text.matchAll(SQUARE_RE)) {
    if (!a.squares.has(m[0])) return { ok: false, reason: `case absente des données : ${m[0]}` };
    // Une case qui fait partie d'un coup complet (« e8=D ») a déjà été vérifiée avec ce coup.
    if (!inMove.has(m.index) && PAWN_MOVE_CONTEXT.test(text.slice(Math.max(0, m.index - 40), m.index)) && !a.moves.has(m[0]))
      return { ok: false, reason: `coup absent des données : ${m[0]}` };
  }
  for (const m of text.toLowerCase().matchAll(WORD_RE)) {
    const p = PIECE_WORDS[m[0]];
    if (p && !a.pieces.has(p)) return { ok: false, reason: `pièce absente des données : ${m[0]}` };
  }
  return { ok: true, value: v };
}

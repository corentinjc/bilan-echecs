// Validation Zod des réponses de l'API publique Chess.com (frontière système).
import { z } from 'zod';

export const PlayerSchema = z.object({
  username: z.string(),
  rating: z.number(),
  result: z.string(),
  '@id': z.string().optional(),
  uuid: z.string().optional(),
});

export const ApiGameSchema = z.object({
  url: z.string(),
  pgn: z.string().optional().default(''),
  time_control: z.string(),
  end_time: z.number(),
  rated: z.boolean(),
  uuid: z.string().min(1),
  initial_setup: z.string().optional(),
  fen: z.string().optional(),
  time_class: z.string(),
  rules: z.string(),
  eco: z.string().optional(),
  tcn: z.string().optional(),
  white: PlayerSchema,
  black: PlayerSchema,
  accuracies: z.object({ white: z.number(), black: z.number() }).optional(),
});
export type ApiGame = z.infer<typeof ApiGameSchema>;

export const ArchivesSchema = z.object({ archives: z.array(z.string()) });

/** Une partie invalide n'invalide pas tout le mois : on la compte et on l'ignore. */
export const MonthSchema = z.object({ games: z.array(z.unknown()) });

export const USERNAME_RE = /^[A-Za-z0-9_-]{3,25}$/;

/** Lien de partie affiché dans le bilan : uniquement https://www.chess.com/… (jamais javascript:, ni autre hôte). */
export const CHESSCOM_URL_RE = /^https:\/\/www\.chess\.com\/[^\s]*$/;

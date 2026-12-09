// Stockage local (IndexedDB via Dexie). Schéma : PROPOSITION.md §4.
import Dexie, { type Table } from 'dexie';
import type { Game } from './chesscom/parse';
import type { Category, CategoryCounts, Color, EngineSettings, MoveReview, PositionEval } from './types';
import type { Division } from './analysis/divider';

export type Archive = { key: string; username: string; ym: string; fetchedAt: number; frozen: boolean; gameCount: number; rejected: number };

export type Analysis = {
  gameUuid: string; settingsHash: string; settings: EngineSettings;
  startedAt: number; finishedAt: number | null;
  accuracy: Record<Color, number | null> | null;
  counts: Record<Color, CategoryCounts> | null;
  opening: { eco: string; name: string; ply: number } | null;
  division: Division | null;
  durationMs?: number;
};

export type PositionRow = PositionEval & { gameUuid: string; settingsHash: string };
export type MoveRow = MoveReview & { gameUuid: string; settingsHash: string };

export type ExplanationRow = {
  fen: string; uci: string; source: string; // 'template' | 'ai:<fournisseur>:<modèle>:<notation>' (anciennes lignes : 'llm:…')
  short: string; why: string[]; createdAt: number; costUsd?: number;
  rejected?: string; // raison du rejet par le validateur (le gabarit s'affiche à la place)
};

export type QueueState = 'pending' | 'running' | 'done' | 'cancelled' | 'error';
export type QueueItem = { id?: number; gameUuid: string; settingsHash: string; settings: EngineSettings; order: number; state: QueueState; addedAt: number; error?: string };

export type Setting = { key: string; value: unknown };

/** Carte d'entraînement (P2) : une position problématique, planifiée par répétition espacée (SM-2 simplifié). */
export type TrainingCard = {
  key: string; // FEN normalisée + coup attendu
  fen: string; bestUci: string; bestSan: string; playedSan: string;
  gameUuid: string; ply: number; errors: number; // errors : nombre de parties où l'erreur a été commise ici
  color: Color; category: Category; winBest: number; gameLoss: number; // pour juger un essai comme « Réessayer »
  due: number; interval: number; ease: number; reps: number; lastResult?: 'ok' | 'ko';
};

export class BilanDb extends Dexie {
  games!: Table<Game, string>;
  archives!: Table<Archive, string>;
  analyses!: Table<Analysis, [string, string]>;
  positions!: Table<PositionRow, [string, string, number]>;
  moves!: Table<MoveRow, [string, string, number]>;
  explanations!: Table<ExplanationRow, [string, string, string]>;
  queue!: Table<QueueItem, number>;
  settings!: Table<Setting, string>;
  training!: Table<TrainingCard, string>;

  constructor(name = 'bilan-echecs') {
    super(name);
    this.version(1).stores({
      games: 'uuid, username, endTime, timeClass, analysisStatus',
      archives: 'key, username',
      analyses: '[gameUuid+settingsHash], gameUuid, finishedAt',
      positions: '[gameUuid+settingsHash+ply], [gameUuid+settingsHash]',
      moves: '[gameUuid+settingsHash+ply], [gameUuid+settingsHash], gameUuid, category',
      explanations: '[fen+uci+source]',
      queue: '++id, gameUuid, state, order',
      settings: 'key',
      training: 'key, due, gameUuid',
    });
  }
}

export const db = new BilanDb();

/** Dernière analyse terminée d'une partie (la plus récente). */
export async function latestAnalysis(d: BilanDb, gameUuid: string): Promise<Analysis | undefined> {
  const all = await d.analyses.where('gameUuid').equals(gameUuid).toArray();
  return all.filter((a) => a.finishedAt).sort((a, b) => b.finishedAt! - a.finishedAt!)[0];
}

/** Toutes les analyses terminées, une par partie (la plus récente). */
export async function latestAnalyses(d: BilanDb): Promise<Map<string, Analysis>> {
  const out = new Map<string, Analysis>();
  for (const a of await d.analyses.toArray()) {
    if (!a.finishedAt) continue;
    const cur = out.get(a.gameUuid);
    if (!cur || cur.finishedAt! < a.finishedAt) out.set(a.gameUuid, a);
  }
  return out;
}

export async function getSetting<T>(d: BilanDb, key: string, fallback: T): Promise<T> {
  const r = await d.settings.get(key);
  return r === undefined ? fallback : (r.value as T);
}
export const setSetting = (d: BilanDb, key: string, value: unknown) => d.settings.put({ key, value });

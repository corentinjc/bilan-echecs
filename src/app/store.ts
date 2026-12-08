// État partagé de l'application (hors composants, pour que le rechargement à chaud de React reste stable).
import { createContext, useContext } from 'react';
import { db } from '../lib/db';
import { QueueRunner, type QueueStatus } from '../lib/services/queue';
import { getEngine } from '../lib/engine/instance';
import type { Mode } from '../lib/engine/settings';
import type { Notation } from '../lib/notation';

export type Settings = {
  username: string;
  mode: Mode;
  notation: Notation;
  theme: 'dark' | 'light';
  llm: boolean;
  insightMinN: number; // effectif minimal d'un enseignement
  insightMinGap: number; // écart minimal, en points de pourcentage
  pressureRatio: number; // pendule sous ce ratio du temps initial = « sous pression »
  winningThreshold: number; // Win% au-delà duquel une position est « gagnante »
};

export const DEFAULT_SETTINGS: Settings = {
  username: '', mode: 'standard', notation: 'fr', theme: 'dark', llm: false,
  insightMinN: 20, insightMinGap: 8, pressureRatio: 0.1, winningThreshold: 75,
};

export type AppState = { settings: Settings; ready: boolean; update: (p: Partial<Settings>) => Promise<void>; queue: QueueRunner; queueStatus: QueueStatus };
export const AppCtx = createContext<AppState | null>(null);

export const queue = new QueueRunner(db, getEngine);

export function useApp(): AppState {
  const c = useContext(AppCtx);
  if (!c) throw new Error('AppProvider manquant');
  return c;
}

import type { EngineSettings } from '../types';
import { CLASSIFICATION_CONFIG } from '../analysis/classify';

export const ENGINE_FILE = 'stockfish-19-lite-single.js';
export const ENGINE_URL = `/engine/${ENGINE_FILE}`;
export const ENGINE_NAME = 'Stockfish 19 lite (WASM, 1 thread)';

export type Mode = 'rapide' | 'standard' | 'approfondi';
export const MODES: Record<Mode, { depth: number; label: string }> = {
  rapide: { depth: 12, label: 'Rapide (profondeur 12)' },
  standard: { depth: 14, label: 'Standard (profondeur 14)' },
  approfondi: { depth: 16, label: 'Approfondi (profondeur 16)' },
};

/** Appareil modeste (téléphone) : le mode rapide descend à la profondeur 10. */
export function isLowEnd(): boolean {
  if (typeof navigator === 'undefined') return false;
  const coarse = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;
  return coarse && (navigator.hardwareConcurrency ?? 8) <= 8;
}

export function engineSettings(mode: Mode, lowEnd = isLowEnd()): EngineSettings {
  const depth = mode === 'rapide' && lowEnd ? 10 : MODES[mode].depth;
  return { engine: 'stockfish-lite-single', version: '19.0.1', depth, multipv: 3, configVersion: CLASSIFICATION_CONFIG.version };
}

export const settingsHash = (s: EngineSettings) => `${s.engine}@${s.version}|d${s.depth}|pv${s.multipv}|c${s.configVersion}`;

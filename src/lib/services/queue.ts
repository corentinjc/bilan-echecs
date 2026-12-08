// File d'analyse par lot persistante : survit aux rechargements (les positions sont enregistrées une à une),
// avec pause, reprise, annulation et estimation du temps restant.
import type { BilanDb, QueueItem } from '../db';
import { getSetting, setSetting } from '../db';
import type { UciEngine } from '../engine/client';
import { AbortedError } from '../engine/client';
import type { Progress } from '../engine/runner';
import { settingsHash } from '../engine/settings';
import type { EngineSettings } from '../types';
import { analyseGame } from './analysis';

export type QueueStatus = {
  running: boolean; paused: boolean;
  current: { gameUuid: string; progress: Progress | null } | null;
  pending: number; done: number; errors: number;
  etaMs: number | null;
};

const MS_KEY = (depth: number) => `msPerPosition:d${depth}`;

export class QueueRunner {
  private listeners = new Set<(s: QueueStatus) => void>();
  private ctrl: AbortController | null = null;
  private loop: Promise<void> | null = null;
  /** Demande de démarrage arrivée pendant qu'une boucle se termine (reprise pendant l'arrêt d'une analyse). */
  private again = false;
  status: QueueStatus = { running: false, paused: false, current: null, pending: 0, done: 0, errors: 0, etaMs: null };

  constructor(private d: BilanDb, private engine: () => Promise<UciEngine>) {}

  subscribe(fn: (s: QueueStatus) => void): () => void { this.listeners.add(fn); fn(this.status); return () => this.listeners.delete(fn); }
  private emit(patch: Partial<QueueStatus>) { this.status = { ...this.status, ...patch }; for (const l of this.listeners) l(this.status); }

  /** Au démarrage : un élément resté « running » (onglet fermé) redevient « pending » ; reprise si pas en pause. */
  async start(): Promise<void> {
    await this.d.queue.where('state').equals('running').modify({ state: 'pending' });
    const paused = await getSetting(this.d, 'queuePaused', false);
    await this.refresh({ paused });
    if (!paused) this.kick();
  }

  async enqueue(uuids: string[], settings: EngineSettings, front = false): Promise<void> {
    const hash = settingsHash(settings);
    const all = await this.d.queue.toArray();
    const orders = all.map((q) => q.order);
    let order = front ? Math.min(0, ...orders) - uuids.length : Math.max(0, ...orders) + 1;
    const active = new Set(all.filter((q) => q.state === 'pending' || q.state === 'running').map((q) => q.gameUuid + q.settingsHash));
    for (const gameUuid of uuids) {
      const done = await this.d.analyses.get([gameUuid, hash]);
      if (done?.finishedAt) continue; // pas de ré-analyse inutile
      if (active.has(gameUuid + hash)) {
        if (front) await this.d.queue.where('gameUuid').equals(gameUuid).and((q) => q.state === 'pending').modify({ order: order++ });
        continue;
      }
      await this.d.queue.add({ gameUuid, settingsHash: hash, settings, order: order++, state: 'pending', addedAt: Date.now() });
      await this.d.games.where('uuid').equals(gameUuid).and((g) => g.analysisStatus === 'none').modify({ analysisStatus: 'queued' });
    }
    await this.refresh();
    if (!this.status.paused) this.kick();
  }

  async pause(): Promise<void> { await setSetting(this.d, 'queuePaused', true); this.emit({ paused: true }); this.ctrl?.abort(); await this.loop; }
  async resume(): Promise<void> { await setSetting(this.d, 'queuePaused', false); this.emit({ paused: false }); this.kick(); }

  /** Annule tout ce qui reste ; les positions déjà calculées restent en base. */
  async cancel(): Promise<void> {
    await this.d.queue.where('state').anyOf('pending', 'running').modify({ state: 'cancelled' });
    this.ctrl?.abort(); await this.loop;
    const uuids = (await this.d.queue.where('state').equals('cancelled').toArray()).map((q) => q.gameUuid);
    await this.d.games.where('uuid').anyOf(uuids).and((g) => g.analysisStatus === 'queued').modify({ analysisStatus: 'none' });
    await this.refresh();
  }

  async clearFinished(): Promise<void> { await this.d.queue.where('state').anyOf('done', 'cancelled', 'error').delete(); await this.refresh(); }

  private kick() {
    if (this.loop) { this.again = true; return; }
    this.loop = this.run().finally(() => {
      this.loop = null;
      if (this.again) { this.again = false; if (!this.status.paused) this.kick(); }
    });
  }

  /** Prend l'élément seulement s'il est encore en attente (une annulation a pu passer entre-temps). */
  private claim(id: number): Promise<boolean> {
    return this.d.transaction('rw', this.d.queue, async () => {
      if ((await this.d.queue.get(id))?.state !== 'pending') return false;
      await this.d.queue.update(id, { state: 'running' });
      return true;
    });
  }

  private async refresh(extra: Partial<QueueStatus> = {}) {
    const items = await this.d.queue.toArray();
    const count = (s: QueueItem['state']) => items.filter((q) => q.state === s).length;
    this.emit({ pending: count('pending') + count('running'), done: count('done'), errors: count('error'), ...extra });
  }

  private async eta(current: Progress | null, settings: EngineSettings): Promise<number | null> {
    const ms = await getSetting<number | null>(this.d, MS_KEY(settings.depth), null);
    const pending = await this.d.queue.where('state').equals('pending').toArray();
    const games = await this.d.games.bulkGet(pending.map((q) => q.gameUuid));
    const plies = games.reduce((s, g) => s + (g ? g.plies + 1 : 0), 0);
    const rest = ms ? plies * ms : null;
    const cur = current?.etaMs ?? null;
    return rest === null && cur === null ? null : (rest ?? 0) + (cur ?? 0);
  }

  private async run(): Promise<void> {
    this.emit({ running: true });
    try {
      for (;;) {
        if (this.status.paused) break;
        const next = (await this.d.queue.where('state').equals('pending').sortBy('order'))[0];
        if (!next) break;
        const game = await this.d.games.get(next.gameUuid);
        if (!game) { await this.d.queue.update(next.id!, { state: 'error', error: 'Partie introuvable' }); continue; }
        // Contrôleur créé avant la prise : une pause ou une annulation pendant la prise l'interrompt aussi.
        const ctrl = new AbortController();
        this.ctrl = ctrl;
        if (!(await this.claim(next.id!))) { this.ctrl = null; continue; }
        const etaMs = await this.eta(null, next.settings).catch(() => null);
        this.emit({ current: { gameUuid: game.uuid, progress: null }, etaMs });
        const t0 = performance.now();
        let computedFrom: number | null = null;
        try {
          const engine = await this.engine();
          await analyseGame(this.d, game, next.settings, engine, {
            signal: ctrl.signal,
            onProgress: (p) => {
              computedFrom ??= p.done - 1;
              void this.eta(p, next.settings).catch(() => null)
                .then((etaMs) => { if (this.ctrl === ctrl) this.emit({ current: { gameUuid: game.uuid, progress: p }, etaMs }); });
            },
          });
          const n = (game.plies + 1) - (computedFrom ?? 0);
          if (n > 5) {
            const prevMs = await getSetting<number | null>(this.d, MS_KEY(next.settings.depth), null);
            const ms = (performance.now() - t0) / n;
            await setSetting(this.d, MS_KEY(next.settings.depth), prevMs ? prevMs * 0.6 + ms * 0.4 : ms);
          }
          await this.d.queue.update(next.id!, { state: 'done' });
        } catch (e) {
          if (e instanceof AbortedError || (e as Error).name === 'AbortError') {
            const cur = await this.d.queue.get(next.id!);
            if (cur?.state === 'running') await this.d.queue.update(next.id!, { state: 'pending' });
            break;
          }
          await this.d.queue.update(next.id!, { state: 'error', error: (e as Error).message });
        } finally {
          this.ctrl = null;
        }
        await this.refresh();
      }
    } finally {
      this.emit({ running: false, current: null, etaMs: null });
      await this.refresh();
    }
  }
}

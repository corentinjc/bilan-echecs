// Client UCI : une recherche à la fois, sur n'importe quel transport (Worker navigateur, module Node).
import type { EngineLine } from '../types';
import { LineCollector } from './uci';

export interface Transport {
  send(cmd: string): void;
  onLine(cb: (line: string) => void): void;
  terminate(): void;
  /** Échec du transport (script introuvable, plantage du Worker) : rejette le travail en cours. */
  onError?(cb: (err: Error) => void): void;
}

/** Stockfish WASM dans un Web Worker (le script de stockfish.js est lui-même un worker). */
export function workerTransport(url: string): Transport {
  const w = new Worker(url);
  let listener: (l: string) => void = () => {};
  let onErr: (err: Error) => void = () => {};
  w.onmessage = (e: MessageEvent) => { for (const l of String(e.data).split('\n')) if (l) listener(l); };
  w.onerror = (e: ErrorEvent) => { e.preventDefault(); onErr(new Error(`Moteur indisponible : ${e.message || 'erreur du Worker'}`)); };
  w.onmessageerror = () => onErr(new Error('Moteur indisponible : message illisible'));
  return {
    send: (c) => w.postMessage(c), onLine: (cb) => { listener = cb; }, terminate: () => w.terminate(),
    onError: (cb) => { onErr = cb; },
  };
}

export class AbortedError extends Error { constructor() { super('Analyse interrompue'); this.name = 'AbortedError'; } }

/** Délai maximal de démarrage (chargement du WASM compris) avant de déclarer le moteur indisponible. */
export const INIT_TIMEOUT_MS = 60_000;

export class UciEngine {
  private waiter: { test: (l: string) => boolean; done: () => void; fail: (e: Error) => void } | null = null;
  private broken: Error | null = null;
  private collector: LineCollector | null = null;
  private chain: Promise<unknown> = Promise.resolve();
  private multipv = 0;

  constructor(private t: Transport, private onFail?: (err: Error) => void) {
    t.onError?.((err) => this.fail(err));
    t.onLine((l) => {
      this.collector?.push(l);
      if (this.waiter?.test(l)) { const w = this.waiter; this.waiter = null; w.done(); }
    });
  }

  /** Moteur hors service : rejette l'attente en cours et toutes les recherches suivantes. */
  private fail(err: Error) {
    if (this.broken) return;
    this.broken = err;
    const w = this.waiter; this.waiter = null; this.collector = null;
    w?.fail(err);
    this.onFail?.(err);
    // Un moteur hors service ne sert plus : on libère le Worker et son WASM.
    try { this.t.terminate(); } catch { /* déjà arrêté */ }
  }

  private wait(cmd: string, re: RegExp, timeoutMs?: number): Promise<void> {
    if (this.broken) return Promise.reject(this.broken);
    return new Promise((done, fail) => {
      const timer = timeoutMs ? setTimeout(() => this.fail(new Error(`Moteur muet après ${timeoutMs / 1000} s`)), timeoutMs) : null;
      const clear = () => { if (timer) clearTimeout(timer); };
      this.waiter = { test: (l) => re.test(l), done: () => { clear(); done(); }, fail: (e) => { clear(); fail(e); } };
      this.t.send(cmd);
    });
  }

  async init(opts: { hash?: number; threads?: number } = {}): Promise<void> {
    await this.wait('uci', /^uciok/, INIT_TIMEOUT_MS);
    this.t.send(`setoption name Threads value ${opts.threads ?? 1}`);
    this.t.send(`setoption name Hash value ${opts.hash ?? 64}`);
    await this.wait('isready', /^readyok/, INIT_TIMEOUT_MS);
  }

  /** Lignes MultiPV du point de vue du camp au trait. Rejette avec AbortedError si `signal` est déclenché. */
  analyse(fen: string, depth: number, multipv: number, signal?: AbortSignal): Promise<EngineLine[]> {
    const run = async () => {
      if (signal?.aborted) throw new AbortedError();
      if (this.broken) throw this.broken;
      if (multipv !== this.multipv) { this.t.send(`setoption name MultiPV value ${multipv}`); this.multipv = multipv; }
      this.t.send(`position fen ${fen}`);
      this.collector = new LineCollector();
      const onAbort = () => this.t.send('stop');
      signal?.addEventListener('abort', onAbort, { once: true });
      try {
        await this.wait(`go depth ${depth}`, /^bestmove/);
      } finally {
        signal?.removeEventListener('abort', onAbort);
      }
      const lines = this.collector?.result() ?? [];
      this.collector = null;
      if (signal?.aborted) throw new AbortedError();
      return lines;
    };
    const p = this.chain.then(run, run);
    this.chain = p.catch(() => undefined);
    return p;
  }

  terminate(): void { this.fail(new Error('Moteur arrêté')); }
}

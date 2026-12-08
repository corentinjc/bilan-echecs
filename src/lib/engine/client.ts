// Client UCI : une recherche à la fois, sur n'importe quel transport (Worker navigateur, module Node).
import type { EngineLine } from '../types';
import { LineCollector } from './uci';

export interface Transport {
  send(cmd: string): void;
  onLine(cb: (line: string) => void): void;
  terminate(): void;
}

/** Stockfish WASM dans un Web Worker (le script de stockfish.js est lui-même un worker). */
export function workerTransport(url: string): Transport {
  const w = new Worker(url);
  let listener: (l: string) => void = () => {};
  w.onmessage = (e: MessageEvent) => { for (const l of String(e.data).split('\n')) if (l) listener(l); };
  return { send: (c) => w.postMessage(c), onLine: (cb) => { listener = cb; }, terminate: () => w.terminate() };
}

export class AbortedError extends Error { constructor() { super('Analyse interrompue'); this.name = 'AbortedError'; } }

export class UciEngine {
  private waiter: { test: (l: string) => boolean; done: () => void } | null = null;
  private collector: LineCollector | null = null;
  private chain: Promise<unknown> = Promise.resolve();
  private multipv = 0;

  constructor(private t: Transport) {
    t.onLine((l) => {
      this.collector?.push(l);
      if (this.waiter?.test(l)) { const w = this.waiter; this.waiter = null; w.done(); }
    });
  }

  private wait(cmd: string, re: RegExp): Promise<void> {
    return new Promise((done) => { this.waiter = { test: (l) => re.test(l), done }; this.t.send(cmd); });
  }

  async init(opts: { hash?: number; threads?: number } = {}): Promise<void> {
    await this.wait('uci', /^uciok/);
    this.t.send(`setoption name Threads value ${opts.threads ?? 1}`);
    this.t.send(`setoption name Hash value ${opts.hash ?? 64}`);
    await this.wait('isready', /^readyok/);
  }

  /** Lignes MultiPV du point de vue du camp au trait. Rejette avec AbortedError si `signal` est déclenché. */
  analyse(fen: string, depth: number, multipv: number, signal?: AbortSignal): Promise<EngineLine[]> {
    const run = async () => {
      if (signal?.aborted) throw new AbortedError();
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
      const lines = this.collector.result();
      this.collector = null;
      if (signal?.aborted) throw new AbortedError();
      return lines;
    };
    const p = this.chain.then(run, run);
    this.chain = p.catch(() => undefined);
    return p;
  }

  terminate(): void { this.t.terminate(); }
}

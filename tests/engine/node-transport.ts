/// <reference types="node" />
// Transport Node pour les tests moteur : même binaire lite-single que le navigateur.
import { createRequire } from 'node:module';
import type { Transport } from '../../src/lib/engine/client';

const require = createRequire(import.meta.url);

export function nodeTransport(flavor = 'lite-single'): Transport {
  let listener: (l: string) => void = () => {};
  const sf = require('stockfish')(flavor, (l: string) => listener(l));
  return {
    send: (c) => sf.processCommand(c),
    onLine: (cb) => { listener = cb; },
    terminate: () => sf.terminate?.(),
  };
}

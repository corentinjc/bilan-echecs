// Instances moteur partagées par l'application : une pour l'analyse des parties, une pour l'exploration libre.
import { UciEngine, workerTransport } from './client';
import { ENGINE_URL } from './settings';

let main: Promise<UciEngine> | null = null;
let live: Promise<UciEngine> | null = null;

const start = async (hash: number) => { const e = new UciEngine(workerTransport(ENGINE_URL)); await e.init({ hash, threads: 1 }); return e; };

export const getEngine = () => (main ??= start(64));
export const getLiveEngine = () => (live ??= start(16));

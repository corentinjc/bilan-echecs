// Copie Stockfish lite mono-thread (GPL-3.0) dans public/engine pour qu'il soit servi tel quel.
import { copyFileSync, mkdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = join(root, 'node_modules/stockfish/bin');
const dst = join(root, 'public/engine');
mkdirSync(dst, { recursive: true });
for (const f of ['stockfish-19-lite-single.js', 'stockfish-19-lite-single.wasm']) {
  if (!existsSync(join(src, f))) throw new Error(`Moteur introuvable : ${f} (npm install ?)`);
  copyFileSync(join(src, f), join(dst, f));
}
copyFileSync(join(root, 'node_modules/stockfish/Copying.txt'), join(dst, 'COPYING.txt'));
console.log('moteur copié dans public/engine');

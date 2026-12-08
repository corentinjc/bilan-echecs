// Construit src/data/openings.json depuis lichess-org/chess-openings (CC0-1.0, data/chess-openings).
// Sortie : { names: { epd: [eco, nom] } pour chaque fin de ligne, book: [epd] pour les autres positions de livre }.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { Chess } from 'chess.js';

const epd = (fen) => fen.split(' ').slice(0, 4).join(' ');
const names = {};
const book = new Set();
let lines = 0;
for (const f of ['a', 'b', 'c', 'd', 'e']) {
  const rows = readFileSync(`data/chess-openings/${f}.tsv`, 'utf8').trim().split('\n').slice(1);
  for (const row of rows) {
    const [eco, name, pgn] = row.split('\t');
    const c = new Chess();
    for (const tok of pgn.split(/\s+/)) {
      if (/^\d+\.+$/.test(tok) || tok === '') continue;
      c.move(tok);
      book.add(epd(c.fen()));
    }
    const k = epd(c.fen());
    // En cas de doublon de position finale, on garde le nom le plus long (le plus précis).
    if (!names[k] || names[k][1].length < name.length) names[k] = [eco, name];
    lines++;
  }
}
mkdirSync('src/data', { recursive: true });
writeFileSync('src/data/openings.json', JSON.stringify({ names, book: [...book].filter((k) => !names[k]) }));
console.log(`${lines} lignes, ${Object.keys(names).length} noms, ${book.size} positions de livre`);

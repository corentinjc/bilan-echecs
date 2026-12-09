// Choisit les 3 parties du banc dans un extrait de la base ouverte Lichess (CC0, https://database.lichess.org).
// Usage : curl -sfL -r 0-15000000 https://database.lichess.org/standard/lichess_db_standard_rated_2026-11.pgn.zst \
//           | zstd -dc > /tmp/lichess.pgn ; node pick.mjs /tmp/lichess.pgn
// Seules les positions (FEN) sont gardées : ni joueurs, ni classements, ni identifiants de partie.
import fs from 'fs'; import { Chess } from 'chess.js';
const text = fs.readFileSync(process.argv[2], 'utf8');
const games = text.split(/\n\n(?=\[Event )/).map(b => {
  const tc = /^\[TimeControl "([^"]+)"\]$/m.exec(b)?.[1];
  const body = b.split(/\n\n/)[1] ?? '';
  return { tc, body, n: (body.match(/%clk/g) ?? []).length };
});
function fens(body) { const c = new Chess(); c.loadPgn(body); const d = new Chess(); const out = [d.fen()]; for (const m of c.history()) { d.move(m); out.push(d.fen()); } return out; }
// une partie rapide d'environ 80 demi-coups, une blitz d'environ 120, une bullet d'environ 57
const want = [['rapid', '600+0', 80], ['blitz', '180+0', 120], ['bullet', '60+0', 57]];
const sel = want.map(([tc, lichessTc, plies], i) => {
  const g = games.find(g => g.tc === lichessTc && g.n === plies && !g.body.includes('%eval'));
  if (!g) throw new Error(`aucune partie ${lichessTc} de ${plies} demi-coups`);
  const f = fens(g.body);
  return { url: `lichess-cc0-${i + 1}`, tc, plies: f.length - 1, fens: f };
});
fs.writeFileSync('games.json', JSON.stringify(sel)); console.log(sel.map(s => [s.url, s.tc, s.plies]));

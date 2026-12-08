import fs from 'fs'; import { Chess } from 'chess.js';
const dir = process.argv[2]; const games = [];
for (const f of fs.readdirSync(dir).filter(f=>f.startsWith('m_')).sort()) games.push(...JSON.parse(fs.readFileSync(dir+'/'+f)).games);
function fens(pgn){ const c=new Chess(); c.loadPgn(pgn); const h=c.history(); const d=new Chess(); const out=[d.fen()]; for(const m of h){d.move(m); out.push(d.fen());} return out; }
// pick: a rapid game ~80 plies, a blitz ~120 plies, a bullet ~57 plies, recent
const want=[['rapid',80],['blitz',120],['bullet',57]]; const sel=[];
for (const [tc,pl] of want){ let best=null; for(const g of games.slice().reverse()){ if(g.time_class!==tc) continue; const n=fens(g.pgn).length-1; if(!best||Math.abs(n-pl)<Math.abs(best.n-pl)) best={g,n}; if(n===pl) break;} sel.push({url:best.g.url,tc,plies:best.n,fens:fens(best.g.pgn)}); }
fs.writeFileSync('games.json',JSON.stringify(sel)); console.log(sel.map(s=>[s.url,s.tc,s.plies]));

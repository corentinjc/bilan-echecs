// Minimal UCI helper for Phase 0 verification (not application code)
module.exports = function makeEngine(flavor, opts={}) {
  let resolver=null, buf=[];
  const sf=require('stockfish')(flavor, line=>{ buf.push(line); if(resolver&&resolver.test(line)){const r=resolver;resolver=null;const out=buf;buf=[];r.done(out);} });
  const cmd=(c,re)=>new Promise(done=>{ if(re) resolver={test:l=>re.test(l),done}; sf.processCommand(c); if(!re) done([]); });
  async function init(){ await cmd('uci',/^uciok/); await cmd(`setoption name Threads value ${opts.threads||1}`); await cmd(`setoption name Hash value ${opts.hash||64}`); await cmd('isready',/^readyok/); }
  // returns [{multipv, depth, score:{cp}|{mate}, pv:[uci...]}] from side-to-move POV
  async function analyse(fen, {depth, multipv=1, movetime}) {
    await cmd(`setoption name MultiPV value ${multipv}`); await cmd('position fen '+fen);
    const out=await cmd(movetime?`go movetime ${movetime}`:`go depth ${depth}`,/^bestmove/);
    const best={};
    for(const l of out){ if(!l.startsWith('info depth')||/ (lower|upper)bound/.test(l)||!/ pv /.test(l)) continue;
      const d=+l.match(/ depth (\d+)/)[1]; const k=+(l.match(/ multipv (\d+)/)||[0,1])[1];
      const sc=l.match(/ score (cp|mate) (-?\d+)/); const pv=l.split(' pv ')[1].trim().split(' ');
      if(!best[k]||d>=best[k].depth) best[k]={multipv:k,depth:d,score:sc[1]==='cp'?{cp:+sc[2]}:{mate:+sc[2]},pv}; }
    return Object.values(best).sort((a,b)=>a.multipv-b.multipv);
  }
  async function analyseSM(fen, depth, uci){ await cmd('setoption name MultiPV value 1'); await cmd('position fen '+fen);
    const out=await cmd(`go depth ${depth} searchmoves ${uci}`,/^bestmove/); let best=null;
    for(const l of out){ if(!l.startsWith('info depth')||/ (lower|upper)bound/.test(l)||!/ pv /.test(l)) continue; const sc=l.match(/ score (cp|mate) (-?\d+)/); best={score:sc[1]==='cp'?{cp:+sc[2]}:{mate:+sc[2]}}; }
    return best; }
  return {init, analyse, analyseSM, newGame:async()=>{await cmd('ucinewgame');await cmd('isready',/^readyok/);}, quit:()=>sf.terminate&&sf.terminate()};
};
// Win% (Lichess formula, scalachess eval.scala); mate convention for classification: 100 / 0
module.exports.winPct = s => s.mate!==undefined ? (s.mate>0?100:0) : 50+50*(2/(1+Math.exp(-0.00368208*s.cp))-1);
module.exports.neg = s => s.mate!==undefined?{mate:-s.mate}:{cp:-s.cp};

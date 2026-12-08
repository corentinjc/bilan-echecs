const fs=require('fs'); const games=JSON.parse(fs.readFileSync('games.json'));
const [flavor, depthS, threadsS, gamesSel, mpvS] = process.argv.slice(2);
const depth=+depthS, threads=+threadsS||1, mpv=+(mpvS||3); const gi=(gamesSel||'0,1,2').split(',').map(Number);
let resolver=null, lines=[];
const t0load=Date.now();
const sf=require('stockfish')(flavor, line=>{ lines.push(line); if(resolver && resolver.test(line)){const r=resolver; resolver=null; r.done(lines.slice()); lines=[];} });
const cmd=(c,re)=>new Promise(done=>{ if(re) resolver={test:l=>re.test(l),done}; sf.processCommand(c); if(!re) done(); });
(async()=>{
  await cmd('uci',/^uciok/); await cmd(`setoption name Threads value ${threads}`); await cmd('setoption name Hash value 64'); await cmd(`setoption name MultiPV value ${mpv}`); await cmd('isready',/^readyok/);
  const load=Date.now()-t0load; const res=[];
  for (const i of gi){ const g=games[i]; await cmd('ucinewgame'); await cmd('isready',/^readyok/);
    const t0=Date.now(); let maxPos=0; let nodes=0;
    for (const fen of g.fens){ const t=Date.now(); await cmd('position fen '+fen); const out=await cmd('go depth '+depth,/^bestmove/); const dt=Date.now()-t; maxPos=Math.max(maxPos,dt);
      const info=out.filter(l=>l.startsWith('info depth')).pop()||''; const m=info.match(/ nodes (\d+)/); if(m) nodes+=+m[1]; }
    const tot=Date.now()-t0; res.push({game:i,tc:g.tc,plies:g.plies,positions:g.fens.length,total_s:+(tot/1000).toFixed(1),per_pos_ms:Math.round(tot/g.fens.length),max_pos_ms:maxPos,knps:Math.round(nodes/tot)});
  }
  console.log(JSON.stringify({flavor,depth,threads,mpv,load_ms:load,res}));
  sf.terminate?.(); process.exit(0);
})();

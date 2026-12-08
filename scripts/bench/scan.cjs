// Phase 0: analyse whole games, compute expected-points loss per move with the proposed rules
const fs=require('fs'); const {Chess}=require('chess.js'); const E=require('./engine.cjs'); const {winPct,neg}=E;
const [flavor,depthS,which]=process.argv.slice(2); const depth=+depthS;
const games=JSON.parse(fs.readFileSync('games.json')); const sel=(which||'0').split(',').map(Number);
const base=l=> l<=0.00001?'Meilleur*':l<0.02?'Excellent':l<0.05?'Bon':l<0.10?'Imprécision':l<0.20?'Erreur':'Gaffe';
(async()=>{ const eng=E(flavor); await eng.init(); const rows=[];
 for(const gi of sel){ const g=games[gi]; await eng.newGame(); const res=[];
  for(const fen of g.fens){ const c=new Chess(fen); if(c.isGameOver()){res.push({over:true,mate:c.isCheckmate()});continue;} res.push({lines:await eng.analyse(fen,{depth,multipv:3}),legal:c.moves().length}); }
  for(let i=0;i<g.fens.length-1;i++){ const c=new Chess(g.fens[i]); const nxt=new Chess(g.fens[i+1]);
   const hist=c.moves({verbose:true}); const mv=hist.find(m=>new Chess(g.fens[i]).move(m.san)&&(()=>{const t=new Chess(g.fens[i]);t.move(m.san);return t.fen()===g.fens[i+1];})());
   const r=res[i]; const L=r.lines; const uci=mv.from+mv.to+(mv.promotion||'');
   const inTop=L.find(l=>l.pv[0]===uci);
   let playedWp; if(inTop) playedWp=winPct(inTop.score); else if(res[i+1].over) playedWp=res[i+1].mate?100:50; else playedWp=winPct(neg(res[i+1].lines[0].score));
   const w1=winPct(L[0].score), w2=L[1]?winPct(L[1].score):null; const loss=Math.max(0,(w1-playedWp)/100);
   const bestSan=(()=>{const t=new Chess(g.fens[i]);return t.move({from:L[0].pv[0].slice(0,2),to:L[0].pv[0].slice(2,4),promotion:L[0].pv[0][4]}).san;})();
   rows.push({game:gi,ply:i+1,fen:g.fens[i],san:mv.san,best:bestSan,isBest:L[0].pv[0]===uci,legal:r.legal,w1:+w1.toFixed(1),w2:w2==null?null:+w2.toFixed(1),played:+playedWp.toFixed(1),loss:+loss.toFixed(3),gap:w2==null?null:+((w1-w2)/100).toFixed(3),cat:L[0].pv[0]===uci?'Meilleur':base(loss)});
  } }
 fs.writeFileSync(`scan_${flavor}_${depth}.json`,JSON.stringify(rows)); 
 const C={}; rows.forEach(r=>C[r.cat]=(C[r.cat]||0)+1); console.log(C); eng.quit(); process.exit(0); })();

// Phase 0: compare played-move Win% via next-position eval vs `go searchmoves` from the same position
const fs=require('fs'); const {Chess}=require('chess.js'); const E=require('./engine.cjs'); const {winPct}=E;
const [flavor,depthS]=process.argv.slice(2); const depth=+depthS;
const rows=JSON.parse(fs.readFileSync('scan_lite-single_14.json')).filter(r=>!r.isBest && r.loss>=0.05 && r.loss<0.10);
(async()=>{ const eng=E(flavor); await eng.init(); const out=[];
 for(const r of rows){ const c=new Chess(r.fen); const m=c.move(r.san); const uci=m.from+m.to+(m.promotion||'');
  await eng.analyse(r.fen,{depth:1}); // set position
  const L=await new Promise(async res=>{ res(await eng.analyseSM(r.fen,depth,uci)); });
  const pw=winPct(L.score); out.push({g:r.game,ply:r.ply,san:r.san,w1:r.w1,nextPos:r.played,searchmoves:+pw.toFixed(1),lossOld:r.loss,lossNew:+Math.max(0,(r.w1-pw)/100).toFixed(3)}); }
 console.table(out); const cat=l=>l<0.02?'Exc':l<0.05?'Bon':l<0.10?'Impr':l<0.2?'Err':'Gaffe'; const C={}; out.forEach(o=>{const k=cat(o.lossNew);C[k]=(C[k]||0)+1}); console.log('nouvelles catégories des',out.length,'imprécisions:',C); eng.quit(); process.exit(0); })();

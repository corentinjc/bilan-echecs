const {Chess}=require('chess.js'); const E=require('./engine.cjs'); const {winPct,neg}=E; const cases=require('./cases.cjs');
const [flavor,depthS]=process.argv.slice(2); const depth=+depthS;
const san=(fen,u)=>new Chess(fen).move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]}).san;
const pvSan=(fen,pv)=>{const c=new Chess(fen);return pv.slice(0,6).map(u=>c.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]}).san).join(' ');};
(async()=>{ const eng=E(flavor); await eng.init(); const out=[];
 for(const k of cases){ const g=k.fen?new Chess(k.fen):new Chess(); (k.moves||[]).forEach(m=>g.move(m)); const fen=g.fen();
  await eng.newGame(); const L=await eng.analyse(fen,{depth,multipv:3}); const a=new Chess(fen); const mv=a.move(k.played); const uci=mv.from+mv.to+(mv.promotion||'');
  let pw; const top=L.find(l=>l.pv[0]===uci); if(top) pw=winPct(top.score); else if(a.isCheckmate()) pw=100; else { const A=await eng.analyse(a.fen(),{depth,multipv:1}); pw=winPct(neg(A[0].score)); }
  const w=L.map(l=>winPct(l.score));
  out.push({id:k.id,expect:k.expect,fen,played:k.played,lines:L.map((l,i)=>`${san(fen,l.pv[0])} [${l.score.cp!==undefined?(l.score.cp/100).toFixed(2):'#'+l.score.mate}] W%=${w[i].toFixed(1)} : ${pvSan(fen,l.pv)}`),playedWp:+pw.toFixed(1),loss:+Math.max(0,(w[0]-pw)/100).toFixed(3),gap12:L[1]?+((w[0]-w[1])/100).toFixed(3):null,depth:L[0].depth});
 }
 // proposed rules (Phase 0 subset: SEE for Brillant checked by hand, Théorie by chess-openings lookup)
 const band=w=>w>=70?2:w<=30?0:1; const base=l=>l<0.02?'Excellent':l<0.05?'Bon':l<0.10?'Imprécision':l<0.20?'Erreur':'Gaffe';
 for(const o of out){ const k=cases.find(c=>c.id===o.id); const c=new Chess(o.fen); const legal=c.moves().length; const mv=c.move(o.played);
  const w=o.lines.map(l=>+l.match(/W%=([\d.]+)/)[1]); const isBest=o.lines[0].startsWith(o.played+' ');
  let cat= legal===1?'Coup forcé': isBest?'Meilleur': o.loss<0.001?'Excellent': base(o.loss);
  if((isBest||o.loss<0.001)&&w.length>1&&o.gap12>=0.15&&!mv.captured&&band(w[0])>band(w[1])) cat='Très bon';
  const prev=k.prev&&out.find(x=>x.id===k.prev); if(prev&&['Erreur','Gaffe'].includes(prev.cat)&&w[0]>=70&&o.playedWp<70&&!isBest) cat='Occasion manquée';
  const mate=o.lines[0].match(/\[#(\d+)\]/); o.mateMissed= mate&&!isBest? +mate[1]:null; o.cat=cat; }
 console.log(JSON.stringify(out,null,1));
 console.error(out.map(o=>`${o.id.padEnd(4)} ${o.played.padEnd(6)} perte=${String(o.loss).padEnd(5)} écart12=${String(o.gap12).padEnd(5)} → ${o.cat}${o.mateMissed?' + mat en '+o.mateMissed+' manqué':''}   [attendu: ${o.expect}]`).join('\n')); eng.quit(); process.exit(0); })();

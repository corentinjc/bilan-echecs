const fs=require('fs'); const ref=JSON.parse(fs.readFileSync(process.argv[2])); const key=r=>r.game+':'+r.ply;
const R=new Map(ref.map(r=>[key(r),r])); const sev={'Meilleur':0,'Meilleur*':0,'Excellent':0,'Bon':1,'Imprécision':2,'Erreur':3,'Gaffe':4};
for(const f of process.argv.slice(3)){ const rows=JSON.parse(fs.readFileSync(f)); let n=0,same=0,near=0,big=0,refBad=0,hitBad=0,bestSame=0; const diffs=[];
 for(const r of rows){ const q=R.get(key(r)); if(!q) continue; n++; const a=sev[r.cat],b=sev[q.cat];
  if(r.cat.replace('*','')===q.cat.replace('*','')) same++; if(Math.abs(a-b)<=1) near++; else {big++; diffs.push(`${r.game}:${r.ply} ${r.san} ${r.cat}(${r.loss}) vs ${q.cat}(${q.loss})`);}
  if(r.best===q.best) bestSame++;
  if(b>=3){refBad++; if(a>=3) hitBad++;} }
 const mae=rows.reduce((s,r)=>{const q=R.get(key(r));return q?s+Math.abs(r.loss-q.loss):s;},0)/n;
 console.log(f, {n, memeCat:(100*same/n).toFixed(1)+'%', aUnCranPres:(100*near/n).toFixed(1)+'%', ecart2crans:big, erreursGaffesRef:refBad, retrouvees:hitBad, memeMeilleurCoup:(100*bestSame/n).toFixed(1)+'%', ecartMoyenPerte:mae.toFixed(3)}); diffs.forEach(d=>console.log('   ',d)); }

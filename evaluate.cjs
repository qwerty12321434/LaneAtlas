const fs=require('node:fs'),H=require('./pipeline.js')
process.chdir(__dirname)
const rows=[],summary=[]
let worst=null
global.loadScene=(scene,frames)=>{
 const start=performance.now()
 const local=[]
 for(let i=1;i<frames.length;i++){
  const {m,ms,out}=H.run(frames,i)
  const row={scene,frame:i+1,time:frames[i].time,lanes:out.lanes.length,rmse:m.rmse,chamfer:m.chamfer,coverage:m.coverage,f1:m.f1,tp:m.tp,fp:m.fp.length,fn:m.fn.length,missing:m.missing.length,ms}
  if(row.coverage!=null&&(!worst||row.coverage<worst.coverage))worst=row
  rows.push(row);local.push(row)
 }
 summary.push({scene,...aggregate(local),elapsed:performance.now()-start})
}
function aggregate(a){
 const avg=k=>H.mean(a.map(r=>r[k]).filter(v=>v!=null))
 return {frames:a.length,rmse:avg('rmse'),chamfer:avg('chamfer'),coverage:avg('coverage'),f1:avg('f1'),definedF1:a.filter(x=>x.f1!=null).length,ms:avg('ms')}
}
for(const file of fs.readdirSync('data').filter(f=>/^\d+.js$/.test(f)))require('./data/'+file)
function csv(name,a){fs.writeFileSync(name,[Object.keys(a[0]),...a.map(Object.values)].map(x=>x.join(',')).join('\n'))}
csv('frames.csv',rows);csv('scenes.csv',summary)
const report={...aggregate(rows),definedGeometry:rows.filter(x=>x.rmse!=null).length,definedCoverage:rows.filter(x=>x.coverage!=null).length,worst,scales:[1,10,50,150].map(n=>({scenes:n,total_ms:summary.slice(0,n).reduce((s,x)=>s+x.elapsed,0)}))}
console.log(report)
fs.writeFileSync('benchmark.json',JSON.stringify(report,null,2))

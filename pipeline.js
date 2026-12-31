"use strict";
const HD=(()=>{
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0)
const forward=({rotation:r,translation:t},p)=>r.map((row,i)=>dot(row,p)+t[i])
const inverse=({rotation:r,translation:t},p)=>t.map((_,j)=>r.reduce((s,row,i)=>s+row[j]*(p[i]-t[i]),0))
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
const length=p=>p.slice(1).reduce((s,q,i)=>s+dist(p[i],q),0)
function sample(p,step=1){
 if(!p.length)return []
 const out=[p[0]]
 let gap=step
 for(let i=1;i<p.length;i++){
  const a=p[i-1],b=p[i],d=dist(a,b)
  while(gap<=d){out.push(a.map((x,j)=>x+(b[j]-x)*gap/d));gap+=step}
  gap-=d
 }
 if(dist(out.at(-1),p.at(-1))>0.05)out.push(p.at(-1))
 return out
}
function generate(history,pose){
 const lanes=new Map()
 for(const f of history){
  for(const l of f.lanes){
   let part=[]
   function commit(){
    if(part.length>1){
     const len=length(part)
     if(len>=0.5 && len>=(lanes.get(l.id)?.len??0))lanes.set(l.id,{...l,p:part,len,source:f.time})
    }
    part=[]
   }
   for(const q of l.p){
    const p=inverse(pose,forward(f.pose,q))
    if(Math.abs(p[0])<=50&&Math.abs(p[1])<=25)part.push(p)
    else commit()
   }
   commit()
  }
 }
 const edges=[]
 for(const a of lanes.values())for(const b of lanes.values())
  if(a!==b && dist(a.p.at(-1),b.p[0])<=1)edges.push([a.id,b.id])
 return {lanes:[...lanes.values()],edges}
}
function distances(a,b){
 return a.map(([x,y])=>{
  let best=Infinity
  for(let i=0;i<b.length;i++){
   let dx=x-b[i][0],dy=y-b[i][1],v=dx*dx+dy*dy
   if(v<best)best=v
  }
  return Math.sqrt(best)
 })
}
const mean=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:null
function evaluate(out,gt){
 const points=m=>m.lanes.flatMap(l=>sample(l.p,.75))
 const a=points(out),b=points(gt),ab=distances(a,b),ba=distances(b,a)
 const valid=a.length&&b.length
 const missing=gt.lanes.filter(l=>!out.lanes.some(q=>q.id===l.id)).map(l=>l.id)
 const diff=(a,b)=>a.edges.filter(([x,y])=>!b.edges.some(([u,v])=>x===u&&y===v))
 const fp=diff(out,gt),fn=diff(gt,out),tp=out.edges.length-fp.length
 const hits=ba.filter(x=>x<=1).length
 return {rmse:valid?Math.sqrt(mean(ab.map(x=>x*x))):null,chamfer:valid?(mean(ab)+mean(ba))/2:null,coverage:b.length?hits/b.length:null,hits,total:b.length,f1:2*tp+fp.length+fn.length?2*tp/(2*tp+fp.length+fn.length):null,tp,fp,fn,missing}
}
function run(frames,i,n=5){
 const t=performance.now(),out=generate(frames.slice(Math.max(0,i-n),i),frames[i].pose)
 const ms=performance.now()-t
 return {out,ms,m:evaluate(out,frames[i])}
}
return {run,forward,inverse,sample,length,dist,generate,evaluate,mean}
})()
if(typeof module!=='undefined')module.exports=HD

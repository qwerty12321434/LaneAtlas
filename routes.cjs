// Infer continuous runs from the OpenLane-V2 data alone.
const fs=require('node:fs'),HD=require('./pipeline.js')
process.chdir(__dirname)
const list=[],routes=[],audit=[]
global.loadScene=(id,frames)=>{
 const a=frames[0],b=frames.at(-1)
 list.push({id,a,b,n:frames.length,d:HD.length(frames.map(f=>f.pose.translation))})
}
for(const file of fs.readdirSync('data').filter(f=>/^\d+\.js$/.test(f)))require('./data/'+file)
list.sort((a,b)=>Number(a.a.time)-Number(b.a.time))
const yaw=f=>Math.atan2(f.pose.rotation[1][0],f.pose.rotation[0][0])
let current
for(let i=0;i<list.length;i++){
 const item=list[i],p=list[i-1]?.b,q=item.a
 let join=false,dist=0
 if(p){
  const dt=(q.time-p.time)/1e6,delta=yaw(q)-yaw(p)
  const deg=Math.abs(Math.atan2(Math.sin(delta),Math.cos(delta)))*180/Math.PI
  dist=HD.dist(q.pose.translation,p.pose.translation)
  join=dt>0&&dt<=1&&dist<=10&&dist/dt<=20&&deg<=10
  audit.push([list[i-1].id,item.id,dt,dist.toFixed(3),deg.toFixed(3),+join])
 }
 if(!join){
  current={ids:[],n:0,d:0,t:item.a.time}
  routes.push(current)
 }
 current.ids.push(item.id)
 current.n+=item.n
 current.d+=item.d+(join?dist:0)
 current.seconds=+(Number(item.b.time-current.t)/1e6).toFixed(2)
 current.id=current.ids[0]+'-'+item.id
}
const groups=routes.filter(r=>r.ids.length>1).sort((a,b)=>b.d-a.d)
for(const g of groups)g.d=Math.round(g.d)
fs.writeFileSync('routes.js','const routes='+JSON.stringify(groups))
fs.writeFileSync('joins.csv',['from,to,seconds,distance_xy_m,yaw_delta_deg,join',...audit.map(x=>x.join(','))].join('\n'))
console.table(groups.map(({id,ids,d,n,seconds})=>({id,segments:ids.length,d,n,seconds})))
console.log(groups.length,groups.reduce((n,r)=>n+r.ids.length,0))

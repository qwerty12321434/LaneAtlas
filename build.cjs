const fs=require('node:fs'),HD=require('./pipeline.js')
process.chdir(__dirname)
const root='../OpenLane-V2/subset_B/',index=[]
fs.mkdirSync('data',{recursive:true})
for(const id of fs.readdirSync(root+'val')){
 const dir=root+'val/'+id+'/info/'
 const frames=fs.readdirSync(dir).filter(x=>x.endsWith('.json')).sort().map(name=>{
  const {pose,sensor,annotation:a}=JSON.parse(fs.readFileSync(dir+name))
  for(const cam of Object.values(sensor))if(!fs.existsSync(root+cam.image_path))throw Error(cam.image_path)
  const lanes=a.lane_centerline.map(l=>({id:l.id,c:l.is_intersection_or_connector,p:HD.sample(l.points,.65).map(p=>p.map(x=>+x.toFixed(3)))}))
  const edges=[],links=[]
  a.topology_lclc.forEach((r,i)=>r.forEach((v,j)=>{if(v)edges.push([lanes[i].id,lanes[j].id])}))
  a.topology_lcte.forEach((r,i)=>r.forEach((v,j)=>{if(v)links.push([lanes[i].id,a.traffic_element[j].id])}))
  return {time:name.split('.')[0],pose,sensor,lanes,edges,links,traffic:a.traffic_element}
 })
 const distance=HD.length(frames.map(f=>f.pose.translation))
 index.push({id,n:frames.length,d:Math.round(distance),max:Math.max(...frames.map(f=>f.lanes.length))})
 fs.writeFileSync('data/'+id+'.js','loadScene('+JSON.stringify(id)+','+JSON.stringify(frames)+')')
 if(index.length%25===0)console.log(index.length)
}
fs.writeFileSync('data/index.js','const scenes='+JSON.stringify(index))
console.log(index.reduce((s,x)=>s+x.n,0),'frames')

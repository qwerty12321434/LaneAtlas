// Reuse source files with their original local frame indices.
let journey=null,sections=[],pending=null,routeDemo=location.hash==='#route'
const frameKey=()=>frame().part+'/'+frame().local
function scriptFile(path,fail){
 const el=document.createElement('script')
 el.src=path+'.js'
 el.onload=()=>el.remove()
 el.onerror=()=>{el.remove();fail()}
 document.head.append(el)
}
function load(){
 stop()
 const id=$('scene').value
 const route=routes.find(r=>r.id===id)
 pending={id,route,ids:route?.ids||[id],parts:new Map()}
 $('trip').textContent='Đang mở…'
 for(const part of pending.ids)scriptFile('data/'+part,()=>{
  if(pending?.id===id)alert('Thiếu dữ liệu chuỗi '+part)
 })
}
function loadScene(id,rows){
 if(!pending?.ids.includes(id))return
 pending.parts.set(id,rows)
 if(pending.parts.size!==pending.ids.length)return
 const previous=journey
 journey=pending.route
 scene=pending.id
 frames=[]
 sections=pending.ids.map(part=>{
  const data=pending.parts.get(part),start=frames.length
  data.forEach((f,local)=>{f.part=part;f.local=local;frames.push(f)})
  return {part,start,n:data.length,origin:data[0].pose.translation}
 })
 pending=null
 tiles=new Map()
 $('seek').min=journey?0:1
 $('seek').max=frames.length-1
 idx=journey?frames.length-1:Math.max(1,Math.min(idx,frames.length-1))
 $('trip').textContent=frames.length+' khung · '+(journey||scenes.find(s=>s.id===scene)).d+' m'+(journey?' · '+journey.seconds+' s':'')
 $('parts').hidden=!journey
 $('parts').innerHTML=journey?'<span>Đoạn gốc</span>'+sections.map(s=>'<button data-start="'+s.start+'">'+s.part+'</button>').join('')+'<button id="endRoute">Cuối tuyến ↗</button>':''
 $('parts').querySelectorAll('button').forEach(b=>b.onclick=()=>{stop();step(+(b.dataset.start??frames.length-1))})
 if(journey||previous){
  zoom=1;pan=[0,0];mapType='hd'
  $('street').classList.remove('active')
 }
 results=[]
 fetchPoints();fetchRoad()
 rebuild()
 if(journey||previous)changeView(journey?'world':'tilt')
 if(denseDemo){denseDemo=false;$('street').classList.add('active');setMapType('base')}
 if(example){example=false;inspect()}
}
function chunks(kind,finish){
 const order=sections
 const run=async()=>{
  for(const part of order){
   if(order!==sections)return
   await new Promise(resolve=>{
    part[kind+'Ready']=resolve
    scriptFile(kind+'/'+part.part,()=>{if(order===sections)$('trip').textContent='Thiếu '+kind+' / '+part.part;resolve()})
   })
  }
  if(order===sections&&order.every(part=>part[kind]))finish(order)
 }
 run()
}
function storeChunk(kind,id,chunk){
 const part=sections.find(s=>s.part===id)
 if(!part?.[kind+'Ready'])return
 part[kind]=chunk
 part[kind+'Ready']()
}
function mergeChunks(order,kind){
 const count=order.reduce((sum,s)=>sum+s[kind].colors.length,0)
 const ends=new Uint32Array(frames.length),xyz=new Float32Array(count*3),colors=new Uint32Array(count)
 const origin=order[0].origin
 let cursor=0
 for(const part of order){
  const chunk=part[kind]
  const delta=part.origin.map((v,j)=>v-origin[j])
  for(let i=0;i<chunk.xyz.length;i++)xyz[cursor*3+i]=chunk.xyz[i]+delta[i%3]
  colors.set(chunk.colors,cursor)
  for(let j=0;j<part.n;j++)ends[part.start+j]=cursor+chunk.ends[j]
  cursor+=chunk.colors.length
  delete part[kind]
 }
 return {ends,xyz,colors,origin,meta:{origin,count,medianPx:null,method:'temporal'}}
}

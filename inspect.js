// Keep hover rendering separate from the expensive map and camera rasters.
const inspectCanvas=document.getElementById('inspectCanvas'),ink=inspectCanvas.getContext('2d')
const bubble=document.getElementById('objectTip')
const worldFlags=[true,true,false,false,false,false,true]
let objects=[],cursor=null,legend=-1
const rows=[...document.querySelectorAll('#checks label')]
function bindInspector(){
 for(const [i,row] of rows.entries()){
  row.insertAdjacentHTML('beforeend','<small></small>')
  row.onpointerenter=()=>{legend=i;preview()}
  row.onpointerleave=()=>{legend=-1;preview()}
  row.querySelector('input').onchange=e=>{
   (world?worldFlags:flags)[i]=e.target.checked
   const selected=result()?.out.lanes.find(l=>l.id===key)
   if(selected)return pick(show(selected)?key:null)
   draw();project()
  }
 }
 canvas.addEventListener('pointermove',e=>{
  if(drag||e.pointerType==='touch'||mapType==='base')return
  cursor=[e.offsetX,e.offsetY];preview()
 })
 const leave=()=>{cursor=null;preview()}
 canvas.addEventListener('pointerleave',leave)
 canvas.addEventListener('pointerdown',leave)
 canvas.addEventListener('pointercancel',leave)
}
function startInspect(w,h,dpr){
 objects=[]
 inspectCanvas.width=w*dpr;inspectCanvas.height=h*dpr
 ink.scale(dpr,dpr);ink.lineCap=ink.lineJoin='round'
 bubble.hidden=true;canvas.style.cursor=''
}
function record(layer,p,l=null,extra='',dots=false){
 if(p.length)objects.push({layer,p,l,extra,dots})
}
function endInspect(){
 if(mapType==='base')return
 const enabled=world?worldFlags:flags
 for(const [i,row] of rows.entries()){
  row.hidden=world?![0,1,6].includes(i):i===3&&mapType!=='hd'
  row.querySelector('input').checked=enabled[i]
  row.querySelector('small').textContent=enabled[i]?objects.filter(o=>o.layer===i).length:'–'
 }
 preview()
}
function nearObjects(x,y){
 const hits=[]
 for(const o of objects){
  const pts=o.p
  let best=Infinity
  for(let j=0;j<pts.length;j++){
   const [a,b]=pts[j]
   let dx=x-a,dy=y-b
   if(!o.dots&&j){
    const vx=pts[j-1][0]-a,vy=pts[j-1][1]-b
    const t=Math.min(1,Math.max(0,(dx*vx+dy*vy)/(vx*vx+vy*vy||1)))
    dx-=vx*t;dy-=vy*t
   }
   best=Math.min(best,dx*dx+dy*dy)
  }
  const radius=o.layer<2&&!world&&flags[3]&&mapType==='hd'?Math.min(18,Math.max(8,unit*1.5)):7
  if(best<=radius*radius)hits.push({o,best})
 }
 return hits.sort((a,b)=>a.best-b.best||a.o.layer-b.o.layer).map(v=>v.o)
}
function highlight(o,col,width=3){
 if(o.dots||o.p.length===1){
  ink.fillStyle=col
  for(const [x,y] of o.p){
   ink.beginPath();ink.arc(x,y,o.dots?2.7:5,0,Math.PI*2);ink.fill()
  }
 }else{
  path(ink,o.p,col+'33',width+6)
  path(ink,o.p,col,width)
 }
}
function relationIds(id,edges){
 return [edges.filter(e=>e[1]===id).map(e=>e[0]),edges.filter(e=>e[0]===id).map(e=>e[1])]
}
function preview(){
 ink.clearRect(0,0,inspectCanvas.width,inspectCanvas.height)
 bubble.hidden=true
 canvas.style.cursor=''
 rows.forEach(row=>row.classList.remove('under'))
 if(!result()||mapType==='base'||report)return
 if(legend>=0){
  const items=objects.filter(o=>o.layer===legend)
  if(items.length){
   ink.fillStyle='#07101d8c';ink.fillRect(0,0,canvas.clientWidth,canvas.clientHeight)
   items.forEach(o=>highlight(o,Object.values(layers)[legend]))
  }
  return
 }
 if(!cursor||drag)return
 const hits=nearObjects(...cursor)
 if(!hits.length)return
 const lane=hits.find(o=>o.layer<2),main=lane||hits[0],l=main.l
 const labels=Object.keys(layers)
 const title=labels[main.layer]+(l?' · '+l.id.slice(0,8):'')
 const details=[]
 const extra=new Set()
 for(const hit of hits){
  rows[hit.layer].classList.add('under')
  if(hit!==main)extra.add(labels[hit.layer]+(hit.l&&hit.l.id!==l?.id?' '+hit.l.id.slice(0,8):''))
 }
 if(lane&&!world){
  const [before,after]=relationIds(l.id,result().out.edges)
  const paintLinks=(ids,col)=>{
   const visible=objects.filter(o=>o.layer<2&&ids.includes(o.l.id))
   visible.forEach(o=>highlight(o,col,3.5))
   return visible.length===ids.length?ids.length:visible.length+'/'+ids.length
  }
  const a=paintLinks(before,'#59c2ff'),b=paintLinks(after,'#5bf49b')
  details.push(fmt(l.len,1)+' m · Nguồn khung '+(frames.findIndex(f=>f.time===l.source)+1))
  details.push('<span style="color:#59c2ff">← Đi vào '+a+'</span>　<span style="color:#5bf49b">Đi ra '+b+' →</span>')
  details.push('Bấm để ghim và xem ID kết nối')
  canvas.style.cursor='pointer'
 }else if(main.extra)details.push(main.extra)
 if(extra.size)details.push('Cùng vị trí · '+[...extra].slice(0,4).join(', ')+(extra.size>4?'…':''))
 highlight(main,'#ffca63',4)
 bubble.innerHTML='<b>'+title+'</b>'+details.map(t=>'<div>'+t+'</div>').join('')
 bubble.hidden=false
 const [x,y]=cursor,w=bubble.offsetWidth,h=bubble.offsetHeight
 bubble.style.left=Math.max(6,x+w+20<canvas.clientWidth?x+15:x-w-15)+'px'
 bubble.style.top=Math.max(6,Math.min(y-h/2,canvas.clientHeight-h-6))+'px'
}
bindInspector()
load()

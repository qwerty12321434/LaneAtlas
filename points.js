// Local point chunks sorted by the second observation, XYZ cm relative to first pose.
let reconstruction=null,pointState='',pitch=.49
function loadPoints(meta,encoded){
 if(!sections.some(s=>s.part===meta.scene))return
 const bin=Uint8Array.from(atob(encoded),ch=>ch.charCodeAt(0))
 const data=new DataView(bin.buffer)
 const xyz=new Float32Array(meta.count*3),colors=new Uint32Array(meta.count)
 const ends=new Uint32Array(frames.length)
 for(let i=0,j=0;i<meta.count;i++,j+=10){
  for(let k=0;k<3;k++)xyz[i*3+k]=data.getInt16(j+2*k,true)/100
  colors[i]=(data.getUint32(j+6,true)|0xff000000)>>>0
  ends[bin[j+9]]++
 }
 for(let i=1;i<ends.length;i++)ends[i]+=ends[i-1]
 if(journey)return storeChunk('points',meta.scene,{xyz,colors,ends})
 reconstruction={meta,xyz,colors,ends,bin}
 draw()
}
function fetchPoints(){
 reconstruction=null;pointState='Đang đọc điểm 3D…'
 if(journey)return chunks('points',order=>{reconstruction=mergeChunks(order,'points');draw()})
 const el=document.createElement('script'),id=scene
 el.src='points/'+id+'.js'
 el.onerror=()=>{if(scene===id){pointState='Chưa có dữ liệu · chạy reconstruct.py '+id;draw()}el.remove()}
 el.onload=()=>el.remove()
 document.head.append(el)
}
function usingPoints(){return mapType!=='hd'&&$('surface').value!=='ipm'}
const gradient=Array.from({length:256},(_,i)=>{
 const stops=[[85,95,229],[43,195,248],[66,241,188],[255,208,92],[255,102,98]]
 const j=Math.min(3,Math.floor(i/64)),t=(i-j*64)/64
 const [r,g,b]=stops[j].map((v,k)=>Math.round(v*(1-t)+t*stops[j+1][k]))
 return (0xff000000|r|g<<8|b<<16)>>>0
})
const raster=document.createElement('canvas'),paint=raster.getContext('2d')
let depths,pixels,rgba
function initRaster(w,h){
 if(!pixels||w!==raster.width||h!==raster.height){
  raster.width=w;raster.height=h
  pixels=paint.createImageData(w,h)
  rgba=new Uint32Array(pixels.data.buffer);depths=new Float32Array(w*h)
 }
 rgba.fill(0);depths.fill(-Infinity)
}
function drawPoints(P){
 const dense=isDense()
 const source=dense?currentDense():reconstruction
 if(dense&&!source)return
 if(dense)denseInfo(source)
 if(!dense){
 $('cloudStats').textContent=pointState
 if(!reconstruction){$('status').textContent=pointState;return}
 const {meta,ends}=reconstruction
 const count=ends[idx]
 $('status').textContent=count?count.toLocaleString('vi-VN')+' điểm · '+(meta.method==='adjacent'?'Cặp camera':'Đa khung')+' · '+(world||!oblique?'XY':Math.round(pitch*180/Math.PI)+'°'):'Chưa đủ thị sai · thử tua tiếp'
 $('cloudStats').innerHTML=cells({'Tới hiện tại':count.toLocaleString('vi-VN'),'Cả chuỗi':meta.count.toLocaleString('vi-VN'),'Lỗi chiếu¹':meta.medianPx==null?'—':meta.medianPx+' px'})
 $('cloudStats').title='¹ Trung vị của sai số chiếu ngược lớn hơn trong từng cặp ảnh 640 × 360, tính trên cả chuỗi.'
 if(meta.count<1000)$('status').textContent=meta.count?count+' điểm · Vùng chồng camera rất hẹp':'Không đủ thị sai · Chọn IPM'
 if(!count)return
 }
 const {meta,xyz,colors}=source
 const count=dense?meta.count:source.ends[idx]
 const w=canvas.clientWidth,h=canvas.clientHeight
 initRaster(w,h)
 // P is orthographic. Evaluate its two rows and cross product once per draw.
 const [x0,y0]=P(meta.origin)
 const rows=[0,1,2].map(j=>P(meta.origin.map((v,k)=>v+(j===k?1:0))))
 const [a,b,c]=rows.map(q=>q[0]-x0),[d,e,f]=rows.map(q=>q[1]-y0)
 const g=c*e-b*f,l=a*f-c*d,m=b*d-a*e
 const height=$('surface').value==='height',size=+$('size').value
 if(dense)rasterRoad(w,h,meta.origin,(x,y,col)=>{
  const u=Math.round(x0+a*x+b*y),v=Math.round(y0+d*x+e*y)
  const sz=Math.min(6,Math.max(1,Math.ceil(.09*unit)))
  if(u<0||v<0||u>=w-sz||v>=h-sz)return
  for(let r=0;r<sz;r++)rgba.fill(col,(v+r)*w+u,(v+r)*w+u+sz)
 })
 for(let i=0,j=0;i<count;i++,j+=3){
  const x=xyz[j],y=xyz[j+1],z=xyz[j+2]
  if(dense&&(x*x+y*y>850||z>10))continue
  const u=Math.round(x0+a*x+b*y+c*z),v=Math.round(y0+d*x+e*y+f*z)
  const footprint=dense&&size>1?Math.min(5,size+Math.floor((x*x+y*y)/260)):size
  if(u<0||u>=w-footprint||v<0||v>=h-footprint)continue
  const depth=g*x+l*y+m*z
  const col=height?gradient[Math.max(0,Math.min(255,Math.round((z+1)*22)))]:colors[i]
  for(let r=0;r<footprint;r++)for(let s=0;s<footprint;s++){
   const p=(v+r)*w+u+s
   if(depth>depths[p]){depths[p]=depth;rgba[p]=col}
  }
 }
 paint.putImageData(pixels,0,0);ctx.drawImage(raster,0,0)
}
function exportPly(dense=false){
 const {meta,xyz,bin,ends,colors}=dense?activeDense:reconstruction,n=dense?meta.count:ends[idx]
 const header=['ply','format binary_little_endian 1.0','comment OpenLane-V2 '+scene+(dense?' AI relative depth scaled to approximate global metres frame ':' global XYZ metres through frame ')+(idx+1),'element vertex '+n,'property float x','property float y','property float z','property uchar red','property uchar green','property uchar blue','end_header',''].join('\n')
 const out=new DataView(new ArrayBuffer(15*n))
 for(let i=0;i<n;i++)for(let k=0;k<3;k++){
  out.setFloat32(i*15+4*k,xyz[3*i+k]+meta.origin[k],true)
  out.setUint8(i*15+12+k,(dense||!bin)?(colors[i]>>>(8*k))&255:bin[10*i+6+k])
 }
 download((dense?'dense-':'camera-')+frame().time+'.ply',new Blob([header,out.buffer]),'application/octet-stream')
}

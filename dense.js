// Per-frame depth surfaces. Each output vertex corresponds to an RGB pixel.
let activeDense=null,loadingDense=new Set(),denseError='',denseKey=''
const isDense=()=>usingPoints()&&$('surface').value==='dense'
const streetMode=()=>isDense()&&oblique&&mapType==='base'&&$('street').classList.contains('active')
function requestDense(){
 const tag=frameKey()
 if(loadingDense.has(tag)||denseError===tag)return
 const script=document.createElement('script')
 loadingDense.add(tag)
 script.src='dense/'+tag+'.js'
 script.onerror=()=>{denseError=tag;loadingDense.delete(tag);script.remove();draw()}
 script.onload=()=>script.remove()
 document.head.append(script)
}
async function denseFrame([id,i,color,depth]){
 const tag=id+'/'+i
 try{
  if(tag!==frameKey()||!isDense())return
  const images=await Promise.all([color,depth].map(async (data,k)=>{
   const img=new Image()
   img.src='data:image/'+(k?'png':'jpeg')+';base64,'+data
   await img.decode()
   return img
  }))
  if(tag!==frameKey()||!isDense())return
  const layer=document.createElement('canvas');layer.width=640;layer.height=2160
  const c=layer.getContext('2d',{willReadFrequently:true})
  const [rgb,disp]=images.map(im=>{
   c.drawImage(im,0,0,640,2160)
   return c.getImageData(0,0,640,2160).data
  })
  activeDense=makeDense(frame(),rgb,disp)
  denseKey=tag;denseError=''
 }catch(e){denseError=tag;console.error(e)}
 finally{loadingDense.delete(tag);if(tag===frameKey()&&isDense())draw()}
}
function makeDense(f,rgb,disp){
 const max=640*2160,xyz=new Float32Array(max*3),colors=new Uint32Array(max),sections=[]
 const origin=f.pose.translation
 let count=0,road=0

 for(const [camera,s] of Object.entries(f.sensor)){
  const offset=sections.length*640*360
  const {intrinsic:{K},extrinsic:{rotation:R,translation:T}}=s
  const start=count
  const worldCam=HD.forward(f.pose,T)
  const C=worldCam.map((v,k)=>v-origin[k])
  // Unproject pixels using the calibrated global camera basis.
  const rot=f.pose.rotation.map(row=>[0,1,2].map(j=>row.reduce((t,v,k)=>t+v*R[k][j],0)))
  const u0=(1.25-K[0][2])/K[0][0],v0=(1.25-K[1][2])/K[1][1]
  const [a,b,c]=rot.map(row=>row[0]*2.5/K[0][0])
  const [d,e,g]=rot.map(row=>row[1]*2.5/K[1][1])
  const [l,m,n]=rot.map(row=>row[0]*u0+row[1]*v0+row[2])
  // Robust approximate inverse-depth scale from near-ground rays.
  const anchors=[]
  for(let y=285;y<353;y+=3)for(let x=85;x<555;x+=5){
   const vz=n+g*y+c*x
   const value=disp[4*(offset+y*640+x)]
   if(vz<-.06&&value>24)anchors.push((-vz/worldCam[2]-.007)/value)
  }
  anchors.sort((a,b)=>a-b)
  const scale=anchors[Math.floor(anchors.length*.62)]||.001
  for(let y=0;y<360;y++){
   const dx=l+d*y,dy=m+e*y,dz=n+g*y
   for(let x=0;x<640;x++){
    const k=4*(offset+y*640+x)
    const smooth=(x>0&&x<639&&y>0&&y<359)?(4*disp[k]+disp[k-4]+disp[k+4]+disp[k-2560]+disp[k+2560])/8:disp[k]
    const inv=smooth*scale+.007
    if(inv<1/85)continue
    let range=1/inv
    const vz=dz+c*x
    let z=worldCam[2]+range*vz
    if(z>25||z< -2.5)continue
    // Weak ground prior only for samples close to the road.
    if(z<.16&&vz<-.04){
     range=-worldCam[2]/vz
     z=0;road++
    }
    xyz[3*count]=C[0]+range*(dx+a*x)
    xyz[3*count+1]=C[1]+range*(dy+b*x)
    xyz[3*count+2]=z-origin[2]
    colors[count]=(0xff000000|rgb[k]|rgb[k+1]<<8|rgb[k+2]<<16)>>>0
    count++
   }
  }
  sections.push({camera,start,end:count})
 }
 return {meta:{origin,count},xyz,colors,road,sections}
}
function currentDense(){
 if(denseKey===frameKey())return activeDense
 if(denseError!==frameKey())requestDense()
 $('status').textContent=denseError===frameKey()?'Chưa có tệp độ sâu · Chọn RGB cũ':'Đang dựng điểm từ 6 ảnh…'
 $('cloudStats').textContent=$('status').textContent
 return null
}
function setupSurface(){
 $('fit').hidden=!usingPoints()||streetMode()
 $('street').hidden=!isDense()||mapType!=='base'||!oblique

 $('roadControl').hidden=!isDense()
 if(isDense())$('hint').textContent=streetMode()?'Kéo để nhìn quanh · Cuộn để zoom':'RGB ước lượng · Kéo để xoay · Shift + kéo để dịch'
}
let yawStreet=0,downStreet=.07,focalStreet=1
function streetDraw(w,h){
 paths=[]
 const data=currentDense()
 if(!data)return
 denseInfo(data)
 const pose=frame().pose,R=pose.rotation
 const yaw=Math.atan2(R[1][0],R[0][0])+yawStreet
 const co=Math.cos(yaw),si=Math.sin(yaw),cs=Math.cos(downStreet),sn=Math.sin(downStreet)
 const focal=Math.min(.84*w,h*1.18)*focalStreet
 const {xyz,colors,meta}=data
 initRaster(w,h)
 const baseSize=+$('size').value
 rasterRoad(w,h,meta.origin,(x,y,col)=>{
  const along=co*x+si*y-1.05,depth=along*cs+1.87*sn
  if(depth<2)return
  const u=Math.round(w*.5+(x*si-y*co)*focal/depth)
  const v=Math.round(h*.54-(along*sn-1.87*cs)*focal/depth)
  const sz=Math.max(1,Math.min(18,Math.ceil(.089*focal/depth)))
  if(u<0||v<0||u>=w-sz||v>=h-sz)return
  for(let r=0;r<sz;r++)rgba.fill(col,(v+r)*w+u,(v+r)*w+u+sz)
 })
 for(let i=0,j=0;i<meta.count;i++,j+=3){
  const x=xyz[j],y=xyz[j+1],z=xyz[j+2]-1.87
  const along=co*x+si*y-1.05,depth=along*cs-z*sn
  if(depth<2)continue
  const u=Math.round(w*.5+(x*si-y*co)*focal/depth)
  const v=Math.round(h*.54-(along*sn+z*cs)*focal/depth)
  const size=baseSize===1?1:Math.min(6,Math.max(baseSize,Math.ceil(focal/345)))+Number(depth<11&&baseSize>1)
  if(u<0||v<0||u>=w-size||v>=h-size)continue
  for(let r=0;r<size;r++)for(let s=0;s<size;s++){
   const k=(v+r)*w+u+s
   if(-depth>depths[k]){depths[k]=-depth;rgba[k]=colors[i]}
  }
 }
 paint.putImageData(pixels,0,0);ctx.drawImage(raster,0,0)
}
function denseInfo(data){
 $('status').textContent='6 camera · Chiều sâu AI · Khung '+(idx+1)
 $('cloudStats').innerHTML=cells({'Điểm RGB':data.meta.count.toLocaleString('vi-VN'),'Sát mặt đường':data.road.toLocaleString('vi-VN'),'Nguồn':'6 ảnh'})
 $('cloudStats').title='Độ sâu tương đối, tỷ lệ ước lượng từ mặt đường. Số điểm không phải thước đo độ chính xác.'
}
let roadCache=null
function fetchRoad(){
 roadCache=null
 const el=document.createElement('script')
 if(journey)return chunks('roads',order=>{roadCache=mergeChunks(order,'roads');draw()})
 el.src='roads/'+scene+'.js'
 el.onload=el.onerror=()=>el.remove()
 document.head.append(el)
}
function loadRoad(id,str){
 if(!sections.some(s=>s.part===id))return
 const data=Uint8Array.from(atob(str),ch=>ch.charCodeAt(0))
 const v=new DataView(data.buffer)
 const n=data.length/8
 const ends=new Uint32Array(frames.length)
 const xyz=new Float32Array(n*3),colors=new Uint32Array(n)
 for(let i=0,j=0;i<n;i++,j+=8){
  xyz[i*3]=v.getInt16(j,true)*.08
  xyz[i*3+1]=v.getInt16(j+2,true)*.08
  colors[i]=(v.getUint32(j+4,true)|0xff000000)>>>0
  ends[data[j+7]]++
 }
 for(let i=1;i<ends.length;i++)ends[i]+=ends[i-1]
 if(journey)return storeChunk('roads',id,{ends,colors,xyz})
 roadCache={ends,colors,xyz,origin:frames[0].pose.translation}
 if(isDense())draw()
}
function rasterRoad(w,h,origin,project){
 if(!roadCache||!$('prior').checked)return
 const {ends,colors,xyz}=roadCache
 const dx=roadCache.origin[0]-origin[0],dy=roadCache.origin[1]-origin[1]
 for(let i=0;i<ends[idx];i++)project(xyz[3*i]+dx,xyz[3*i+1]+dy,colors[i])
}

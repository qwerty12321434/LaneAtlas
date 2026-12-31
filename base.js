// Inverse perspective mapping on global Z=0. No lane annotations in the image mosaic.
let mapType='hd',tiles=new Map(),building=false
function triangle(c,image,[a,b,d]){
 // Vertices hold canvas x,y and image u,v. Solve the inverse affine map.
 const [x,y,u,v]=a, j=b[2]-u,k=b[3]-v,l=d[2]-u,m=d[3]-v,det=j*m-l*k
 if(Math.abs(det)<.001)return
 const A=((b[0]-x)*m-(d[0]-x)*k)/det,B=((b[1]-y)*m-(d[1]-y)*k)/det
 const C=((d[0]-x)*j-(b[0]-x)*l)/det,D=((d[1]-y)*j-(b[1]-y)*l)/det
 c.save();c.beginPath()
 const cx=(x+b[0]+d[0])/3,cy=(y+b[1]+d[1])/3
 for(const p of [a,b,d])c.lineTo(cx+(p[0]-cx)*1.12,cy+(p[1]-cy)*1.12)
 c.closePath();c.clip()
 c.setTransform(A,B,C,D,x-A*u-C*v,y-B*u-D*v)
 c.drawImage(image,0,0)
 c.restore()
}
function tile(f,images){
 const el=document.createElement('canvas')
 el.width=448;el.height=288
 const c=el.getContext('2d'),origin=f.pose.translation
 const yaw=Math.atan2(f.pose.rotation[1][0],f.pose.rotation[0][0]),co=Math.cos(yaw),si=Math.sin(yaw)
 const globalPoint=(x,y)=>[origin[0]+co*x-si*y,origin[1]+si*x+co*y,0]
 const sensors=Object.values(f.sensor)
 const cams=sensors.map(({intrinsic:{K},extrinsic},i)=>{
  const toCam=(x,y)=>HD.inverse(extrinsic,HD.inverse(f.pose,globalPoint(x,y)))
  const t=toCam(0,0),dx=toCam(1,0).map((v,j)=>v-t[j]),dy=toCam(0,1).map((v,j)=>v-t[j])
  return {image:images[i],uv(x,y){
   const z=t[2]+dx[2]*x+dy[2]*y
   return [16*(x+14),16*(y+9),K[0][2]+K[0][0]*(t[0]+dx[0]*x+dy[0]*y)/z,K[1][2]+K[1][1]*(t[1]+dx[1]*x+dy[1]*y)/z,z]
  }}
 })
 for(let x=-14;x<14;x++)for(let y=-9;y<9;y++){
  let best=Infinity,cam
  for(const s of cams){
   const [,,u,v,z]=s.uv(x+.5,y+.5)
   if(z<1||u<0||u>1600||v<0||v>900)continue
   const score=Math.abs(u-800)
   if(score<best){best=score;cam=s}
  }
  if(!cam)continue
  const a=cam.uv(x,y),b=cam.uv(x+1,y),d=cam.uv(x,y+1),e=cam.uv(x+1,y+1)
  triangle(c,cam.image,[a,b,d]);triangle(c,cam.image,[e,d,b])
 }
 // Fade the far edge of each observation to reduce seams.
 c.globalCompositeOperation='destination-in'
 const fade=c.createRadialGradient(224,144,78,224,144,220)
 fade.addColorStop(0,'#fff');fade.addColorStop(1,'#fff0');c.fillStyle=fade;c.fillRect(0,0,448,288)
 return {el,corners:[globalPoint(-14,-9),globalPoint(14,-9),globalPoint(-14,9)]}
}
async function buildTiles(){
 if(building)return
 building=true
 try{
  while(mapType!=='hd'&&!report){
   const f=frames.slice(0,idx+1).reverse().find(f=>!tiles.has(f))
   if(!f)break
   const cache=tiles
   try{
    const images=await Promise.all(Object.values(f.sensor).map(async s=>{
     const img=new Image();img.src='../OpenLane-V2/subset_B/'+s.image_path;await img.decode();return img
    }))
    if(cache!==tiles)continue
    cache.set(f,tile(f,images))
   }catch(error){console.error(error);cache.set(f,null)}
   draw()
   await new Promise(resolve=>setTimeout(resolve,10))
  }
 }finally{building=false}
}
function baseLayer(P){
 if(mapType==='hd')return
 if(usingPoints())return drawPoints(P)
 const visible=frames.slice(0,idx+1)
 let n=0
 for(const f of visible){
  const t=tiles.get(f)
  if(!t)continue
  n++
  const [[x,y],[u,v],[s,r]]=t.corners.map(P)
  ctx.save()
  ctx.transform((u-x)/448,(v-y)/448,(s-x)/288,(r-y)/288,x,y)
  ctx.drawImage(t.el,0,0);ctx.restore()
 }
 $('status').textContent='IPM · 6 camera · '+n+'/'+visible.length+(visible.some(f=>tiles.get(f)===null)?' · lỗi ảnh':'')
 buildTiles()
}
function setMapType(type){
 mapType=type
 $('fit').hidden=!usingPoints()
 $('spectrum').hidden=!usingPoints()||$('surface').value!=='height'
 $('cloudStats').hidden=!usingPoints()||type!=='base'
 $('counts').hidden=$('quality').hidden=!$('cloudStats').hidden
 $('pointControls').hidden=type==='hd'
 $('size').hidden=!usingPoints()
 $("checks").children[3].hidden=type!=="hd"
 for(const id of ['hd','base','mix'])$(id).classList.toggle('active',type===id)
 $('layers').hidden=type==='base'
 $('status').hidden=type==='hd'
 $('overlay').disabled=type==='base'
 $('map').querySelector('small').textContent=({hd:'HD MAP',base:'BASE MAP',mix:'BASE + HD'})[type]+(world?'　/　GLOBAL':'　/　EGO')
 $('hint').textContent=usingPoints()?(oblique?'Kéo để xoay 3D · Shift + kéo để di chuyển':'Kéo để di chuyển · Cuộn để thu phóng'):type!=='hd'?'Ảnh chiếu mặt phẳng Z = 0 m　·　Không có LiDAR':world?'Điểm tim làn từ đầu chuỗi　·　Hồng: quỹ đạo　·　Vàng: vùng cục bộ':'Kéo để di chuyển　·　Shift + kéo để xoay　·　Rê để xem · Bấm để ghim'
 document.querySelector('#summary b').textContent=$("cloudStats").hidden?"HD Map cục bộ":"Base Map · Điểm camera"
 setupSurface();key=null;$('picked').hidden=true
 draw();project()
}

'use strict'
const $=id=>document.getElementById(id),on=(id,f)=>$(id).onclick=f
const fmt=(x,d=2)=>x==null?'—':x.toFixed(d),pct=x=>x==null?'—':fmt(100*x,1)+'%'
const green='#52efd0',blue='#63acff',gold='#ffbc60',pink='#ff678b'
const layers={'Tim làn':green,'Làn nối':blue,'Hướng đi':'#e2f7ff','Biên giả định':'#a9b9cb','Nút nối':'#bb91ff','Nhãn GT':gold,'Quỹ đạo':pink}
let flags=[true,true,true,true,false,false,false]
$('checks').innerHTML=Object.entries(layers).map(([k,v],i)=>'<label><input type=checkbox style="accent-color:'+v+'" '+(flags[i]?'checked':'')+'><span style="color:'+v+'">━</span>'+k+'</label>').join('')

on('toggle',()=>{$('checks').hidden=!$('checks').hidden})
let example=false,frames=[],idx=12,scene,cam='CAM_FRONT',key=null,timer,results=[],report=false
let zoom=1,angle=-.54,oblique=true,pan=[0,0],paths=[],unit
const canvas=$('bev'),ctx=canvas.getContext('2d'),frame=()=>frames[idx],result=()=>results[idx]
const color=l=>l.id===key?gold:l.c?blue:green
const show=l=>flags[+!!l.c]
function path(c,points,col,w,dash=[]){
 if(points.length<2)return
 c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y))
 c.lineWidth=w;c.strokeStyle=col;c.setLineDash(dash);c.stroke();c.setLineDash([])
}
function draw(){
 if(!result()||report)return
 const W=canvas.clientWidth,H=canvas.clientHeight,dpr=devicePixelRatio
 startInspect(W,H,dpr)
 canvas.width=W*dpr;canvas.height=H*dpr;ctx.scale(dpr,dpr);$("scale").hidden=streetMode();if(streetMode())return streetDraw(W,H);if(world)return drawWorld(W,H)
 const a=Math.cos(angle),b=Math.sin(angle),k=oblique?Math.sin(pitch):1
 unit=Math.min(W/73,H/(83*k))*zoom
 const P=([x,y,z=0])=>[W*.51+pan[0]-(y*a+x*b)*unit,H*.53+pan[1]-((x*a-y*b)*k+(oblique?z*Math.cos(pitch):0))*unit]
 const line=(p,col,w,d)=>path(ctx,p.map(P),col,w,d)
 const circle=(q,r,c)=>{ctx.fillStyle=c;ctx.beginPath();ctx.arc(...P(q),r,0,7);ctx.fill()}
 for(let i=-200;i<=200;i+=5){
  const col=i%20?'#7393bb15':'#7393bb27'
  line([[i,-200],[i,200]],col,1);line([[-200,i],[200,i]],col,1)
 }
 ctx.lineJoin='round';ctx.lineCap='round'
 baseLayer(q=>P(HD.inverse(frame().pose,q)))
 const lanes=mapType==='base'?[]:result().out.lanes.filter(show)
 for(const l of lanes)record(+!!l.c,l.p.map(P),l)
 function strip(l,offset){
  return l.p.map(([x,y,z],i,p)=>{
   const u=p[Math.max(i-1,0)],v=p[Math.min(i+1,p.length-1)],r=offset/(HD.dist(u,v)||1)
   return [x-(v[1]-u[1])*r,y+(v[0]-u[0])*r,z]
  })
 }
 if(flags[3]&&mapType==='hd'){
  for(const l of lanes){
   const pts=strip(l,1.7).concat(strip(l,-1.7).reverse())
   ctx.beginPath();pts.forEach(q=>ctx.lineTo(...P(q)));ctx.fillStyle=l.c?'#203755':'#243b49';ctx.fill()
  }
  for(const l of lanes)for(const o of [-1.7,1.7]){const edge=strip(l,o);line(edge,l.c?'#88a9ce45':'#bad1de90',1.2,[6,6]);record(3,edge.map(P),l,'Biên minh họa · cách tim 1,7 m')}
 }
 for(const l of lanes){
  const c=color(l)
  line(l.p,c+'22',7);line(l.p,c,key===l.id?4:2)
  if(flags[2]){
   const p=HD.sample(l.p,1)
   for(let i=4;i<p.length;i+=10){
    const [x,y]=P(p[i]),[u,v]=P(p[i-1])
    record(2,[[x,y]],l,'Mũi tên theo thứ tự điểm của làn')
    ctx.save();ctx.translate(x,y);ctx.rotate(Math.atan2(y-v,x-u))
    path(ctx,[[-5,-4],[1,0],[-5,4]],c,2.4);ctx.restore()
   }
  }
 }
 if(mapType!=='base'&&flags[5])for(const l of frame().lanes){line(l.p,gold,2,[4,5]);record(5,l.p.map(P),l,'Nhãn đối chiếu · '+fmt(HD.length(l.p),1)+' m')}
 if(mapType!=='base'&&(flags[4]||key))for(const [s,t] of result().out.edges){
  if(!flags[4]&&key!==s&&key!==t)continue
  const l=result().out.lanes.find(l=>l.id===s),r=result().out.lanes.find(l=>l.id===t)
  if(!show(l)||!show(r))continue
  if(flags[4]){
   circle(l.p.at(-1),4,'#cf9bff')
   record(4,[P(l.p.at(-1))],l,'Tới '+t.slice(0,8))
  }
  if(key===s)line(r.p,'#d7a6ff',3)
 }
 if(mapType!=='base'&&flags[6]){
  const track=frames.slice(0,idx+1).map(f=>HD.inverse(frame().pose,f.pose.translation))
  line(track,pink,3,[6,5]);record(6,track.map(P),null,fmt(HD.length(track),1)+' m · '+track.length+' khung')
 }
 endInspect()
 // Ego vehicle, dimensions in metres
 const poly=(p,c)=>{ctx.fillStyle=c;ctx.beginPath();p.forEach(q=>ctx.lineTo(...P(q)));ctx.closePath();ctx.fill()}
 const box=(x,y,w,h,z,c)=>poly([[x,y,z],[x+w,y,z],[x+w,y+h,z],[x,y+h,z]],c)
 ctx.shadowColor='#000';ctx.shadowBlur=12
 box(-1.5,-1.04,4.8,2.08,0,'#060b17');ctx.shadowBlur=0
 box(-1.5,-1,4.8,2,.35,'#899db6');box(-1.5,-1,4.8,2,.7,'#eff6ff')
 box(-1.15,-.86,3.25,1.72,.74,'#122337');box(-.7,-.72,1.92,1.44,1.1,'#cde4fa')
 for(const y of [-.92,.38]){box(-1.51,y,.22,.54,.72,'#ff4855');box(3,y,.3,.54,.72,'#fff9bc')}
 $('scale').style.width=unit*5+'px';$('scale').textContent='5 m'
}
function reset(){yawStreet=0;downStreet=.07;focalStreet=1;pitch=.49;zoom=1;pan=[0,0];angle=oblique?-.54:0;draw()}
function resize(z){if(streetMode()){focalStreet=Math.max(.4,Math.min(3,focalStreet*z));draw();return}zoom=Math.min(5,Math.max(.3,zoom*z));draw()}
on('plus',()=>resize(1.22));on('minus',()=>resize(1/1.22));on('reset',reset)
canvas.onwheel=e=>{e.preventDefault();resize(e.deltaY<0?1.1:1/1.1)}
let drag
canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY,...pan,angle,pitch,yawStreet,downStreet]}
canvas.onpointermove=e=>{
 if(!drag)return
 const dx=e.clientX-drag[0],dy=e.clientY-drag[1]
 if(streetMode()){yawStreet=drag[6]+dx*.005;downStreet=Math.max(-.6,Math.min(1.2,drag[7]-dy*.004))}else if(usingPoints()&&oblique&&!e.shiftKey){
  angle=drag[4]+dx*.008
  pitch=Math.min(1.55,Math.max(.035,drag[5]+dy*.006))
 }else if(e.shiftKey&&!world&&!(usingPoints()&&oblique))angle=drag[4]+dx*.008
 else pan=[drag[2]+dx,drag[3]+dy]
 draw()
}
canvas.onpointercancel=()=>drag=null
canvas.onpointerup=e=>{
 if(!world&&drag&&HD.dist(drag,[e.clientX,e.clientY])<4){
  const id=nearObjects(e.offsetX,e.offsetY).find(o=>o.layer<2)?.l.id??null
  pick(id)
 }
 drag=null
}
function pick(id){
 key=id;const l=result().out.lanes.find(l=>l.id===key)
 $('picked').hidden=!l
 if(l){
  stop()
  const [incoming,links]=relationIds(key,result().out.edges)
  const buttons=ids=>ids.map(t=>'<button data-id="'+t+'" '+(show(result().out.lanes.find(o=>o.id===t))?'':'disabled title="Lớp đang tắt"')+'>'+t.slice(0,8)+' ↗</button>').join('')||'—'
  $('picked').innerHTML='<button style="float:right" id="unpick">×</button><b style="color:'+gold+'">'+(l.c?'Làn nối':'Tim làn')+' · '+id.slice(0,8)+'</b><br>Chiều dài XY　'+fmt(l.len)+' m<br>Khung nguồn　'+(1+frames.findIndex(f=>f.time===l.source))+'<br>Đi vào　'+buttons(incoming)+'<br>Đi ra　'+buttons(links)
  on('unpick',()=>pick(null));$('picked').querySelectorAll('[data-id]').forEach(b=>b.onclick=()=>pick(b.dataset.id))
 }
 draw();project()
}
new ResizeObserver(draw).observe(canvas)
for(const [id,target] of [['full','map'],['bigcam','camera']])on(id,()=>document.fullscreenElement?document.exitFullscreen():$(target).requestFullscreen())
const cams={CAM_FRONT_LEFT:'Trước T',CAM_FRONT:'Trước',CAM_FRONT_RIGHT:'Trước P',CAM_BACK_LEFT:'Sau T',CAM_BACK:'Sau',CAM_BACK_RIGHT:'Sau P'}
function project(){
 const c=$('projection').getContext('2d')
 c.clearRect(0,0,1600,900)
 if(mapType==='base'||!$('overlay').checked||!result())return
 const {extrinsic,intrinsic:{K}}=frame().sensor[cam]
 c.lineJoin='round'
 function trace(l,col,dash){
  let pts=[]
  const flush=()=>{path(c,pts,'#0007',7,dash);path(c,pts,col,4,dash);pts=[]}
  for(const q of l.p){
   const [x,y,z]=HD.inverse(extrinsic,q)
   if(z>.5)pts.push([K[0][0]*x/z+K[0][2],K[1][1]*y/z+K[1][2]])
   else flush()
  }
  flush()
 }
 for(const l of result().out.lanes.filter(show))trace(l,color(l),[])
 if(mapType!=='base'&&flags[5])for(const l of frame().lanes)trace(l,gold,[9,9])
 if(cam==='CAM_FRONT')for(const t of frame().traffic){
  const [[x,y],[u,v]]=t.points
  c.strokeStyle=gold;c.lineWidth=3;c.strokeRect(x,y,u-x,v-y)
 }
}
$('overlay').onchange=project
function camera(){
 const url=k=>'../OpenLane-V2/subset_B/'+frame().sensor[k].image_path
 $('shot').src=url(cam);$('shot').alt=cam;$('camname').textContent=cam.slice(4)
 $('thumbs').innerHTML=Object.entries(cams).map(([k,n])=>'<button title="'+k+'" data-cam="'+k+'" class="'+(cam===k?'active':'')+'"><img src="'+url(k)+'"><span>'+n+'</span></button>').join('')
 $('thumbs').querySelectorAll('button').forEach(b=>b.onclick=()=>{cam=b.dataset.cam;camera();if(streetMode()){const rot=frame().sensor[cam].extrinsic.rotation;yawStreet=Math.atan2(rot[1][2],rot[0][2]);draw()}})
 project()
}
function cells(o){return Object.entries(o).map(([k,v])=>'<div>'+k+'<b>'+v+'</b></div>').join('')}
function render(){
 if(journey)$('parts').querySelectorAll('[data-start]').forEach(b=>b.classList.toggle('active',b.textContent===frame().part))
 const {out,m}=result()
 $('time').textContent=(journey?frame().part+" · ":"")+frame().time;$('counter').textContent=String(idx+1).padStart(2,'0')+' / '+frames.length;$('seek').value=idx
 $('counts').innerHTML=cells({'Đoạn làn':out.lanes.length,'Kết nối':out.edges.length,'Tổng dài':Math.round(out.lanes.reduce((s,l)=>s+l.len,0))+' m'})
 $('quality').innerHTML=cells({'RMSE':m.rmse==null?'—':fmt(m.rmse,3)+' m','F1 kết nối':pct(m.f1),'Độ phủ ≤ 1 m':pct(m.coverage)})
 key=null;$('picked').hidden=true
 if(report)renderReport()
 else{camera();draw()}
}
function rebuild(){
 stop();results=frames.map((_,i)=>HD.run(frames,i,+$('history').value))
 render()
}
$('scene').innerHTML='<optgroup label="Tuyến ghép · '+routes.length+'">'+routes.map(r=>'<option value="'+r.id+'">'+r.ids[0]+' → '+r.ids.at(-1)+' · '+r.d+' m</option>').join('')+'</optgroup><optgroup label="Chuỗi gốc">'+scenes.map(s=>'<option>'+s.id+'</option>').join('')+'</optgroup>'
let denseDemo=location.hash==='#dense'
if(denseDemo)idx=38
$('scene').value=routeDemo?routes[0].id:denseDemo?'11003':'11005';$('scene').onchange=load;$('history').onchange=rebuild
function step(i){idx=Math.max(journey?0:1,Math.min(frames.length-1,i));render()}
function stop(){clearTimeout(timer);timer=null;$('play').textContent='▶'}
function play(){
 if(timer)return stop()
 if(idx===frames.length-1)step(journey?0:1)
 $('play').textContent='Ⅱ'
  const schedule=()=>{
  const delay=(frames[idx+1].time-frames[idx].time)/1000*(+$('speed').value/500)
  timer=setTimeout(()=>{step(idx+1);if(idx===frames.length-1)stop();else schedule()},Math.max(20,delay))
 }
 schedule()
}
on('play',play);on('next',()=>{stop();step(idx+1)});on('prev',()=>{stop();step(idx-1)})
$('seek').oninput=e=>{stop();step(+e.target.value)}
$('speed').onchange=()=>{if(timer){stop();play()}}
document.onkeydown=e=>{
 if($('modal').open||['SELECT','INPUT'].includes(e.target.tagName))return
 if(e.code==='Space'){e.preventDefault();play()}
 if(e.code==='ArrowLeft')$('prev').click()
 if(e.code==='ArrowRight')$('next').click()
}
function mode(v){
 stop();report=v;$('workspace').hidden=v;$('report').hidden=!v
 $('studio').classList.toggle('active',!v);$('evaluation').classList.toggle('active',v);render()
}
on('studio',()=>mode(false));on('evaluation',()=>mode(true));on('detail',()=>mode(true))
function stats(){
 const rows=results.slice(1),mean=k=>HD.mean(rows.map(r=>r.m[k]).filter(v=>v!=null))
 return {rmse:mean('rmse'),chamfer:mean('chamfer'),coverage:mean('coverage'),f1:mean('f1'),ms:HD.mean(rows.map(r=>r.ms))}
}
function renderReport(){
 const a=stats(),{m}=result(),rows=results.slice(1)
 const worst=rows.map(({m},i)=>({i:i+1,...m})).sort((a,b)=>(a.coverage??2)-(b.coverage??2)).slice(0,5)
 const metrics=x=>cells({'RMSE (m)':fmt(x.rmse,3),'Chamfer (m)':fmt(x.chamfer,3),'F1 kết nối':pct(x.f1),'Độ phủ ≤ 1 m':pct(x.coverage)})
 $('report').innerHTML=`<small>PHASE 03　/　SEQUENCE ${scene}</small><h2>Chất lượng bản đồ · ${rows.length} khung kiểm tra</h2>
 <p>Trung bình từng khung có giá trị. Khung 01 chỉ làm nguồn. Kết quả đo khả năng tái dựng từ nhãn lịch sử cùng chuỗi, không phản ánh độ chính xác nhận diện từ ảnh.</p>
 <div id="metrics">${metrics(a)}</div>
 <b>Độ phủ theo thời gian</b>　<span style="color:#faab62">■ dưới 95%</span>　·　Chọn cột để xem khung
 <div id="bars">${rows.map(({m},i)=>`<button title="Khung ${i+2} · ${pct(m.coverage)}" class="${idx===i+1?'active ':''}${m.coverage<.95?'bad':''}" data-frame="${i+1}" style="height:${Math.max(3,m.coverage*100)}%"></button>`).join('')}</div>
 <div class="note"><button id="inspect" style="float:right">Xem trên bản đồ ↗</button><b>Khung ${idx+1}</b>　·　RMSE ${fmt(m.rmse,3)} m　·　Chamfer ${fmt(m.chamfer,3)} m　·　Phủ ${pct(m.coverage)}<br>
 Kết nối đúng <em>${m.tp}</em>　/　thừa ${m.fp.length}　/　thiếu ${m.fn.length}　·　Thiếu ${m.missing.length} ID làn　·　F1 ${pct(m.f1)}</div>
 <h3>5 khung có độ phủ thấp nhất</h3>
 <table><tr><th>Khung</th><th>Độ phủ</th><th>Thiếu ID</th><th>Cạnh thừa / thiếu</th><th>Chamfer (m)</th></tr>${worst.map(x=>`<tr><td><button data-frame="${x.i}">${x.i+1} ↗</button></td><td>${pct(x.coverage)}</td><td>${x.missing.length}</td><td>${x.fp.length} / ${x.fn.length}</td><td>${fmt(x.chamfer,3)}</td></tr>`).join('')}</table>
 <div class="note"><button id="failure" style="float:right">Mở ca thiếu làn ↗</button><b>Mốc tham chiếu · 150 chuỗi · lịch sử 5 khung</b><p>5.869 khung · RMSE 0,072 m · Chamfer 0,084 m · F1 96,1% (5.804 khung) · Độ phủ 97,5%.</p>Chuỗi 11086 / khung 29 chỉ phủ 64,4%. Nút bên phải đặt lại lịch sử về 5 khung và bật GT.</div><h3>Hiệu năng và giới hạn</h3><p>Trung bình ${fmt(a.ms,3)} ms/khung để dựng vector trên trình duyệt (không tính đọc tệp, đánh giá và vẽ). Tổng thời gian dựng của ${[5,15,rows.length].map(n=>n+' khung ≈ '+fmt(rows.slice(0,n).reduce((s,r)=>s+r.ms,0))+' ms').join(' · ')}. Đồng hồ trình duyệt có thể làm tròn. Tìm cạnh so sánh mọi cặp làn, chi phí tăng theo bình phương số làn.</p>
 <p>Kiểm tra vùng mới vào tầm nhìn, đoạn bị cắt ở mép bản đồ và các nhánh gần nhau. Ưu tiên bổ sung nhận diện từ cảm biến, kiểm tra hướng tiếp tuyến khi nối, rồi dùng chỉ mục không gian để giảm số cặp cần xét. Xem Hướng dẫn để đọc công thức.</p>`
 $('report').querySelectorAll('[data-frame]').forEach(b=>b.onclick=()=>{stop();step(+b.dataset.frame);if(b.closest('td'))inspect()})
 on('failure',()=>{example=true;idx=28;$("scene").value="11086";$("history").value="5";load()})
 on('inspect',inspect)
}
function inspect(){mapType="hd";changeView("tilt");flags[5]=true;$('checks').querySelectorAll('input')[5].checked=true;mode(false)}
function modal(html){stop();$('body').innerHTML=html;$('modal').showModal()}
on('close',()=>$('modal').close())
on('help',()=>modal(`<h2>Khám phá LaneAtlas</h2>
<h3>Base Map · HD Map · Chồng lớp</h3><p>Chọn RGB dày · AI, sau đó bấm Góc phố để xem điểm từ gần vị trí xe. Chọn hình camera để đổi hướng, kéo để nhìn quanh và cuộn để zoom. Chọn 1 px để nhìn rõ từng điểm. Độ sâu tương đối được quy đổi gần đúng theo mặt đường. Lớp Nền đường tích lũy dùng các ảnh đến khung hiện tại. Tệp RGB dày · PLY lưu điểm của 6 ảnh hiện tại, không kèm lớp nền tích lũy. Vùng bị khuất hoặc thiếu góc nhìn vẫn có thể bị thủng.</p><p>Chọn Độ cao · Đa khung hoặc RGB cũ · Đa khung để xem tọa độ XYZ ước lượng bằng tam giác hóa từ các khung của từng camera. Xanh lam gần mặt đất, xanh lục khoảng 5 m, đỏ từ khoảng 11 m. Kéo để xoay 3D, Shift + kéo để dịch. Nút Vừa khung thu toàn bộ mây điểm đã tích lũy vào màn hình. Lỗi chiếu¹ đo trên cả chuỗi, lấy trung vị sai số lớn hơn của hai ảnh ở độ phân giải 640 × 360. Tua đến cuối chuỗi trước khi xuất PLY để lấy toàn bộ điểm. Điểm có thể sai do xe chuyển động, vùng ít họa tiết hoặc sai số pose.</p><p>Riêng IPM ghép ảnh 6 camera từ đầu chuỗi đến khung đang xem lên mặt phẳng Z = 0 bằng pose và hiệu chuẩn của OpenLane-V2. Vật cao, xe đang chạy và mặt đường dốc có thể bị kéo dài hoặc lặp ảnh. Khi chọn IPM, 3D chỉ nghiêng mặt phẳng. Chồng lớp hiển thị tim làn HD trên ảnh, ẩn biên giả định. Các chỉ số Phase 3 đánh giá HD Map.</p><h3>02　Dựng bản đồ</h3>
<p>Ở mục Chuỗi / tuyến, nhóm Tuyến ghép mở ở cuối hành trình. Bấm ▶ để chạy lại từ đầu, chọn ID để đến đoạn tương ứng. Các điểm nối được suy ra từ thời gian, vị trí và hướng xe. Không có ảnh nội suy. Chọn chuỗi và số khung lịch sử, bấm ▶ hoặc Space để phát. Khung đầu dùng làm nguồn. Dùng ← → để đi từng bước. Kéo bản đồ để di chuyển, cuộn để zoom, Shift + kéo để xoay. Rê chuột lên làn để xem làn đi vào màu xanh dương và đi ra màu xanh lá. Bấm để ghim, chọn ID để lần theo kết nối. Rê lên tên lớp để làm nổi đối tượng trong lớp đang bật. Số bên cạnh tên lớp thể hiện số đối tượng được vẽ trong khung, kể cả ngoài vùng zoom.</p>
<p>Hệ trục xe tính bằng mét, X về trước, Y sang trái, Z lên trên. 2D nhìn từ trên, 3D là góc nghiêng trực giao. Biên đứt nét cách tim ±1,7 m để minh họa. Ô vàng trên camera trước là nhãn phần tử giao thông. Phép chiếu dùng K và nghịch đảo ngoại chuẩn, có thể lệch do mặt đường phẳng và không xét che khuất.</p>
<p>Tim làn nhãn cũ → pose toàn cục → hệ xe hiện tại → cắt ±50 × ±25 m → giữ đoạn dài nhất mỗi ID → nối cuối với đầu trong 1 m. Dữ liệu có pose sẵn, thiếu quét LiDAR. Demo không chạy SLAM, không suy luận từ pixel. Bật Nhãn GT để so với khung hiện tại.</p>
<h3>03　Đọc kết quả</h3>
<p>Lấy mẫu XY cách 0,75 m và giữ đầu mút. RMSE lấy căn trung bình bình phương khoảng cách mỗi điểm dựng tới điểm GT gần nhất. Chamfer lấy trung bình hai khoảng cách trung bình hai chiều. Độ phủ là tỷ lệ điểm GT cách điểm dựng gần nhất ≤ 1 m.</p>
<p>F1 = 2TP / (2TP + FP + FN) trên cặp ID có hướng. Dấu — biểu thị không có mẫu hoặc mẫu số bằng 0. Đây là phép đo nội bộ trên cùng nguồn nhãn. RMSE nhỏ vẫn có thể bỏ sót cả một nhánh.</p>`))
function download(name,data,type='application/json'){
 const link=document.createElement('a')
 link.href=URL.createObjectURL(new Blob([data],{type}));link.download='LaneAtlas-'+scene+'-'+name;link.click();setTimeout(()=>URL.revokeObjectURL(link.href),3000)
}
on('save',()=>{
 modal(`<h2>Xuất dữ liệu · ${scene}</h2><p>Khung ${idx+1} · ${frame().time} µs · hệ xe (m)</p>
 <button id="json" class="mint">↓ Bản đồ JSON</button>　<button id="csv">↓ Chỉ số CSV</button>　<button id="all">↓ Báo cáo JSON</button><p><button id="cloud">↓ Tim làn XYZ · JSON</button> <button id="ply">↓ Đa khung · PLY</button> <button id="densePLY" class="mint">↓ RGB dày · PLY</button></p>
 <p>Bản đồ gồm tim làn XYZ, ID, cạnh có hướng, pose và thông số camera. Báo cáo chứa các cạnh thừa, thiếu và ID bị bỏ sót cho cả chuỗi.</p>`)
 const meta={scene,sourceScenes:sections.map(s=>s.part),historyLimit:+$('history').value,method:'previous annotated centerlines + supplied poses, longest per ID, directed endpoint gap <= 1m'}
 $('ply').disabled=!reconstruction?.ends[idx]
 on('ply',()=>exportPly(false))
 $('densePLY').hidden=!(isDense()&&denseKey===frameKey())
 on('densePLY',()=>exportPly(true))
 on('cloud',()=>download('global-'+frame().time+'.json',JSON.stringify({scene,axes:'global XYZ metres',cell_m:.5,source:'all prior annotated frames',track:frames.slice(0,idx+1).map(f=>f.pose.translation),points:cloud()})))
 on('json',()=>download(frame().time+'.json',JSON.stringify({...meta,time:frame().time,axes:'ego XYZ forward left up, metres',pose:frame().pose,sensor:frame().sensor,...result().out},null,2)))
 on('all',()=>download('report.json',JSON.stringify({...meta,mean:stats(),frames:results.slice(1).map(({m,ms},i)=>({time:frames[i+1].time,ms,...m}))},null,2)))
 on('csv',()=>download('metrics.csv','frame,time_us,history,rmse_m,chamfer_m,coverage,f1,tp,fp,fn,missing_ids,generation_ms\n'+results.slice(1).map(({m,ms},i)=>[i+2,frames[i+1].time,Math.min(i+1,meta.historyLimit),m.rmse,m.chamfer,m.coverage,m.f1,m.tp,m.fp.length,m.fn.length,m.missing.length,ms].join(',')).join('\n'),'text/csv'))
})

// Accumulate prior map samples in the supplied global frame, one sample per ID and XY cell.

let world=false
function cloud(){
 const cells=new Map()
 for(const f of frames.slice(0,idx))for(const l of f.lanes)for(const p of l.p){
  const q=HD.forward(f.pose,p)
  const cell=l.id+':'+Math.floor(q[0]*2)+','+Math.floor(q[1]*2)
  cells.set(cell,{id:l.id,c:l.c,p:q})
 }
 return [...cells.values()]
}
function drawWorld(W,H){
 paths=[]
 const points=cloud(),track=frames.slice(0,idx+1).map(f=>f.pose.translation)
 const all=points.map(v=>v.p).concat(track)
 const bounds=j=>all.reduce(([lo,hi],p)=>[Math.min(lo,p[j]),Math.max(hi,p[j])],[Infinity,-Infinity])
 const [x,X]=bounds(0),[y,Y]=bounds(1)
 unit=zoom*Math.min((W-60)/Math.max(40,X-x),(H-155)/Math.max(40,Y-y))
 const P=q=>[W/2+pan[0]+(q[0]-(X+x)/2)*unit,H/2+pan[1]+15-(q[1]-(Y+y)/2)*unit]
 const gridStep=unit<1.8?50:unit<4?20:10
 const extent=Math.ceil((Math.max(W,H)+Math.max(...pan.map(Math.abs)))/unit/gridStep)*gridStep
 for(let j=-extent;j<=extent;j+=gridStep){
  const a=Math.floor((X+x)/20)*10,b=Math.floor((Y+y)/20)*10
  path(ctx,[P([a+j,b-extent]),P([a+j,b+extent])],'#779fbb22',1)
  path(ctx,[P([a-extent,b+j]),P([a+extent,b+j])],'#779fbb22',1)
 }
 baseLayer(P)
 const groups=new Map()
 if(mapType!=='base')for(const l of points){
  if(!worldFlags[+!!l.c])continue
  if(!groups.has(l.id))groups.set(l.id,{l,p:[]})
  groups.get(l.id).p.push(P(l.p))
  ctx.fillStyle=l.c?blue:green
  ctx.beginPath();ctx.arc(...P(l.p),Math.max(1.15,Math.min(2.6,unit*.23)),0,7);ctx.fill()
 }
 const ego=p=>P(HD.forward(frame().pose,[...p,0]))
 const roi=[[-50,-25],[50,-25],[50,25],[-50,25],[-50,-25]].map(ego)
 path(ctx,roi,'#ffcf82',1.5,[6,6])
 for(const {l,p} of groups.values())record(+!!l.c,p,l,p.length+' điểm tích lũy',true)
 if(mapType==='base'||worldFlags[6]){
  path(ctx,track.map(P),pink,3)
  record(6,track.map(P),null,fmt(HD.length(track),1)+' m · '+track.length+' khung')
 }
 endInspect()
 ctx.beginPath();for(const q of [[3,0],[-2,2],[-1,0],[-2,-2]])ctx.lineTo(...ego(q))
 ctx.closePath();ctx.fillStyle='white';ctx.fill()
 const scaleMeters=[1,2,5,10,20,50,100,200,500].find(v=>v*unit>=42)||1000
 $('scale').style.width=unit*scaleMeters+'px';$('scale').textContent=scaleMeters+' m'
}
function changeView(v){
 document.querySelector("#summary b").textContent=v==="world"?"Kết quả cục bộ":"Kết quả dựng bản đồ";world=v==='world';oblique=v==='tilt'
 for(const id of ['world','tilt','flat'])$(id).classList.toggle('active',id===v)
 $('map').querySelector('h2').textContent=world?'Bản đồ tích lũy':'Bản đồ cục bộ'
 $('map').querySelector('small').textContent=world?'GLOBAL　/　XY':'HD MAP　/　EGO'
 $('hint').textContent=world?'Điểm tim làn từ đầu chuỗi　·　Hồng: quỹ đạo　·　Vàng: vùng cục bộ':'Kéo để di chuyển　·　Shift + kéo để xoay　·　Rê để xem · Bấm để ghim'
 $('layers').hidden=world
 reset();setMapType(mapType)
}
for(const v of ['world','tilt','flat'])on(v,()=>changeView(v))
for(const id of ["hd","base","mix"])on(id,()=>setMapType(id))
$("surface").onchange=()=>setMapType(mapType);$("size").onchange=draw
on('fit',()=>{
 if(isDense()){zoom=world?1:Math.min(canvas.clientWidth,canvas.clientHeight)/(unit/zoom*60);pan=[0,0];draw();return}if(!reconstruction||!reconstruction.ends[idx])return
 const {meta,xyz,ends}=reconstruction
 const origin=meta.origin, pose=frame().pose
 const co=Math.cos(angle),si=Math.sin(angle)
 let loX=Infinity,hiX=-Infinity,loY=Infinity,hiY=-Infinity
 for(let i=0;i<ends[idx]*3;i+=3){
  const p=[xyz[i]+origin[0],xyz[i+1]+origin[1],xyz[i+2]+origin[2]]
  const [x,y,z]=world?p:HD.inverse(pose,p)
  const u=world?x:-(y*co+x*si)
  const v=world?-y:oblique?-(x*co-y*si)*Math.sin(pitch)-z*Math.cos(pitch):-(x*co-y*si)
  loX=Math.min(loX,u);hiX=Math.max(hiX,u);loY=Math.min(loY,v);hiY=Math.max(hiY,v)
 }
 const w=canvas.clientWidth,h=canvas.clientHeight
 const desired=Math.min((w-60)/Math.max(10,hiX-loX),(h-145)/Math.max(10,hiY-loY))
 const newZoom=Math.min(5,desired*zoom/unit)
 const scale=unit*newZoom/zoom
 if(world){
  const all=cloud().map(v=>v.p).concat(frames.slice(0,idx+1).map(f=>f.pose.translation))
  const mid=j=>all.reduce(([a,b],p)=>[Math.min(a,p[j]),Math.max(b,p[j])],[Infinity,-Infinity]).reduce((a,b)=>(a+b)/2)
  pan=[(mid(0)-(loX+hiX)/2)*scale,(-mid(1)-(loY+hiY)/2)*scale]
 }else pan=[-w*.01-(loX+hiX)*scale/2,10-(loY+hiY)*scale/2]
 zoom=newZoom;draw()
})
on("street",()=>{$("street").classList.toggle("active");setupSurface();draw()})
$("prior").onchange=draw

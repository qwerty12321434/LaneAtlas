const fs=require('node:fs'),assert=require('node:assert/strict')
process.chdir(__dirname)
const rows=[]
for(const file of fs.readdirSync('points').filter(f=>/^\d+\.js$/.test(f))){
 const js=fs.readFileSync('points/'+file,'ascii')
 const [meta,b64]=JSON.parse('['+js.slice('loadPoints('.length,-1)+']')
 const bin=Buffer.from(b64,'base64')
 assert.equal(bin.length,meta.count*10)
 assert.equal(meta.scene+'.js',file)
 const frames=JSON.parse(fs.readFileSync('data/'+file,'utf8').split(/,(?=\[\{"time")/)[1].slice(0,-1))
 let prev=-1,above=0,road=0
 const ply=meta.scene==='11005'?Buffer.alloc(meta.count*15):null
 for(let i=0;i<meta.count;i++){
  const off=i*10,frame=bin[off+9]
  assert.ok(frame>=prev&&frame<frames.length)
  prev=frame
  const z=bin.readInt16LE(off+4)/100+meta.origin[2]
  assert.ok(z>=-1.21&&z<=22.01)
  if(z>2)above++
  if(Math.abs(z)<.4)road++
  if(ply){
   for(let j=0;j<3;j++)ply.writeFloatLE(bin.readInt16LE(off+2*j)/100+meta.origin[j],i*15+4*j)
   bin.copy(ply,i*15+12,off+6,off+9)
  }
 }
 if(ply){
  const header=['ply','format binary_little_endian 1.0','comment OpenLane-V2 11005 global XYZ metres','element vertex '+meta.count,'property float x','property float y','property float z','property uchar red','property uchar green','property uchar blue','end_header',''].join('\n')
  fs.writeFileSync('11005.ply',Buffer.concat([Buffer.from(header),ply]))
 }
 rows.push({scene:meta.scene,method:meta.method??'temporal',points:meta.count,near_zero_m:road,above_2m:above,median_error_px:meta.medianPx})
}
fs.writeFileSync('point-summary.csv',[Object.keys(rows[0]),...rows.map(Object.values)].map(x=>x.join(',')).join('\n'))
console.log(rows.length,rows.reduce((s,r)=>s+r.points,0),rows.find(r=>r.scene==='11005'),rows.filter(r=>r.points<1000).map(r=>[r.scene,r.points]))

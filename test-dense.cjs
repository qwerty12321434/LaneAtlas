const {chromium}=require('playwright'),fs=require('fs'),assert=require('assert/strict')
;(async()=>{
 const b=await chromium.launch({channel:'chrome',args:['--disable-gpu']})
 try{
 const p=await b.newPage({viewport:{width:1440,height:900}})
 p.setDefaultTimeout(10000)
 const errors=[]
 p.on('pageerror',e=>{console.log(e);errors.push(e)})
 p.on('console',m=>{if(m.type()==='error')console.log(m.text())})
 await p.goto(process.env.ATLAS_URL ? process.env.ATLAS_URL+'' : require('url').pathToFileURL(__dirname+'/index.html').href)
 await p.waitForSelector('#thumbs img')
 await p.click('#base')
 const wait=()=>p.waitForFunction(()=>denseKey===scene+'/'+idx)
 const shot=async name=>{await wait();console.log(name,await p.evaluate(()=>[activeDense.meta.count,activeDense.road]));await p.screenshot({path:__dirname+'/'+name+'.png'})}
 await shot('dense-map')
 await p.click('#street')
 await shot('dense-street')
 await p.selectOption('#scene','11003')
 await p.waitForFunction(()=>scene==='11003')
 await p.evaluate(()=>step(38))
 await shot('dense-bus')
 await p.click('#save')
 const [dl]=await Promise.all([p.waitForEvent('download'),p.click('#densePLY')])
 await dl.saveAs(__dirname+'/11003-frame39.ply')
 const buf=fs.readFileSync(await dl.path()),off=buf.indexOf('end_header\n')+11
 assert.equal(buf.length-off,await p.evaluate(()=>activeDense.meta.count*15))
 await p.click('#close')
 await p.click('#mix')
 await shot('dense-mix')
 await p.click('#world')
 await p.click('#flat')
 await p.selectOption('#surface','rgb')
 await p.selectOption('#surface','dense')
 await p.click('#next')
 await wait()
 await p.goto(process.env.ATLAS_URL ? process.env.ATLAS_URL+'?demo#dense' : require('url').pathToFileURL(__dirname+'/demo-3d.html').href)
 await p.waitForFunction(()=>location.hash==='#dense'&&typeof denseKey!=='undefined'&&denseKey==='11003/38'&&streetMode()&&roadCache)
 await p.selectOption('#size','1')
 await p.screenshot({path:__dirname+'/dense-dots.png'})
 assert.equal(errors.length,0)
 }finally{await b.close()}
})()



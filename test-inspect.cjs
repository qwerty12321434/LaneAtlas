const {chromium}=require('playwright'),assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--disable-gpu']})
 try{
  const p=await browser.newPage({viewport:{width:1440,height:900}})
  p.setDefaultTimeout(6000)
  const errors=[];p.on('pageerror',e=>{errors.push(e);console.log(e.message)})
  await p.goto(process.env.ATLAS_URL ? process.env.ATLAS_URL+'' : require('url').pathToFileURL(__dirname+'/index.html').href)
  await p.waitForFunction(()=>typeof objects!=='undefined'&&objects.length>0)
  const spot=()=>p.evaluate(()=>{
   const rect=canvas.getBoundingClientRect()
   for(const o of objects.filter(o=>o.layer<2)){
    if(!world&&relationIds(o.l.id,result().out.edges).some(v=>!v.length))continue
    for(const [x,y] of o.p.slice(Math.floor(o.p.length/2))){
     if(x>270&&y>105&&y<rect.height-110&&x<rect.width-110&&document.elementFromPoint(rect.x+x,rect.y+y)===canvas)return [rect.x+x,rect.y+y]
    }
   }
  })
  const [x,y]=await spot()
  await p.mouse.move(x,y)
  await p.waitForSelector('#objectTip')
  console.log(await p.innerText('#objectTip'))
  await p.screenshot({path:__dirname+'/hover.png'})
  await p.mouse.click(x,y)
  await p.waitForSelector('#picked')
  await p.click('#unpick')
  await p.hover('#checks label:nth-child(2)')
  assert.equal(await p.evaluate(()=>legend),1)
  await p.screenshot({path:__dirname+'/hover-layer.png'})
  await p.click('#checks label:nth-child(2)')
  assert.equal(await p.evaluate(()=>objects.some(o=>o.layer===1)),false)
  await p.click('#flat')
  await p.click('#world')
  await p.mouse.move(...await spot())
  await p.waitForSelector('#objectTip')
  console.log(await p.innerText('#objectTip'))
  await p.click('#checks label:first-child')
  assert.equal(await p.evaluate(()=>objects.some(o=>o.layer===0)),false)
  await p.click('#tilt')
  assert.equal(await p.evaluate(()=>flags[1]),false)
  assert.equal(errors.length,0)
 }finally{await browser.close()}
})()



const browsers = require('playwright')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const browserName = process.env.BROWSER || "chromium"
const baseUrl = process.env.BSKY_BASE_URL || "http://127.0.0.1:19009"
const browserType = browsers[browserName]
;(async()=>{
 const browser = await browserType.launch(browserName === "chromium"
   ? {channel:"chromium",headless:true,args:["--window-size=1363,936"]}
   : {headless:true})
 try {
 const context = await browser.newContext({viewport:process.env.NATIVE_VIEWPORT==='1'?null:{width:1363,height:936},...(process.env.NATIVE_VIEWPORT==='1'?{}:{screen:{width:1363,height:936}})})
 const page=await context.newPage()
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
   const real=JSON.parse(fs.readFileSync(require.resolve('./quote-fixture.json'),'utf8'))
   const quote=real.feed.find(i=>i.post.uri.endsWith('/3n5bfhr2igk2c'))
   assert.ok(quote,'exact quote in archived anonymous fixture')
   await page.route('**/xrpc/app.bsky.feed.getAuthorFeed?*',async route=>{
    const actor=new URL(route.request().url()).searchParams.get('actor')
    if(![quote.post.author.did,'iskamag.com'].includes(actor)) return route.continue()
    const fake=(j)=>({post:{...quote.post,uri:quote.post.uri.replace(/[^/]+$/, '3n5bfsynth'+j.toString(32).padStart(3,'2').replaceAll('0','a').replaceAll('1','b')),record:{...quote.post.record,text:'Synthetic feed row '+j+'\n\n'+('Ordinary filler text keeps the target deep in a scrolling feed. ').repeat(3),embed:undefined,facets:undefined},embed:undefined,replyCount:0,likeCount:0,repostCount:0,quoteCount:0}})
    await route.fulfill({json:{feed:[...Array.from({length:20},(_,i)=>fake(i)),quote,...Array.from({length:10},(_,i)=>fake(20+i))]},headers:{'access-control-allow-origin':'*'}})
   })
 await page.addInitScript(forceEarlyObserver=>{
  let holder,row,quote,armed=false
  const nearObservers=new Map()
  const trace=[]
  const mark=(event,extra)=>{if(!armed)return;trace.push({event,t:Math.round(performance.now()),y:scrollY,fs:!!document.fullscreenElement,row:row?.isConnected??null,quote:quote?.isConnected??null,holder:holder?.isConnected??null, ...extra})}
  window.repro={trace,getContext:()=>({row,quote,holder})}
  const request=Element.prototype.requestFullscreen
  Element.prototype.requestFullscreen=function(...args){
   holder=this; row=this.closest('[data-list-row]');quote=this.closest('[aria-label="Post by danluu.com"]');armed=true
   mark('request',{top:this.getBoundingClientRect().top})
   new MutationObserver(()=>{if(!holder.isConnected)mark('detach')}).observe(document.documentElement,{childList:true,subtree:true})
   return request.apply(this,args).then(v=>{
    mark('fulfilled')
    if(forceEarlyObserver) for(const [observer, {cb, targets}] of nearObservers) for(const target of targets){
      if(!quote || !target.isConnected || (!target.contains(quote) && !quote.contains(target))) continue
      const box=target.getBoundingClientRect()
      if(box.top>innerHeight*1.5 || box.bottom< -innerHeight*0.5){
        mark('early-observer-test',{top:Math.round(box.top)})
        cb([{target,boundingClientRect:box,isIntersecting:false,intersectionRatio:0}],observer)
      }
    }
    return v
   },e=>{mark('rejected',{error:String(e)});throw e})
  }
  for(const event of ['fullscreenchange','fullscreenerror'])document.addEventListener(event,()=>mark(event),true)
  for(const event of ['scroll','resize'])window.addEventListener(event,()=>mark(event),{passive:true})
  const IO=window.IntersectionObserver
  window.IntersectionObserver=class extends IO {
   constructor(cb, opts){
    super((entries, observer)=>{
     const hit=entries.find(e=>quote&&(e.target.contains(quote)||quote.contains(e.target)))
     if(hit)mark('io',{margin:opts?.rootMargin??null,intersect:hit.isIntersecting,top:Math.round(hit.boundingClientRect.top)})
     cb(entries,observer)
    },opts)
    if(opts?.rootMargin==='50% 0px')nearObservers.set(this,{cb,targets:new Set()})
   }
   observe(target){nearObservers.get(this)?.targets.add(target);return super.observe(target)}
   unobserve(target){nearObservers.get(this)?.targets.delete(target);return super.unobserve(target)}
   disconnect(){nearObservers.delete(this);return super.disconnect()}
  }
 },process.env.FORCE_EARLY_OBSERVER==='1')
 await page.goto(baseUrl+'/profile/iskamag.com',{waitUntil:'domcontentloaded',timeout:120000})
 const q=page.getByRole('link',{name:'Post by danluu.com',exact:true}).filter({hasText:'I had Opus 5.6 make Vancouver'})
   await page.getByText(/Synthetic feed row 0/).first().waitFor({timeout:20000})
   for(let i=0;i<22 && !await q.count();i++){
     await page.mouse.move(710,700)
     await page.mouse.wheel(0,620)
     await page.waitForTimeout(160)
   }
 await q.first().waitFor({timeout:20000})
 await q.evaluate(e=>e.scrollIntoView({block:'center'}))
 const v=q.locator('video')
 await v.waitFor({state:'attached',timeout:12000})
 try {await page.waitForFunction(()=>{const v=document.querySelector('[aria-label="Post by danluu.com"] video');return v?.readyState>=2},undefined,{timeout:12000})}catch(e){console.log('Media not ready:',e.message)}
 const button=q.getByRole('button',{name:'Enter fullscreen',exact:true})
 const bb=await button.boundingBox({timeout:12000})
 await page.mouse.move(bb.x+bb.width/2,bb.y+bb.height/2)
 const metrics=()=>page.evaluate(()=>({y:scrollY,fs:!!document.fullscreenElement,url:location.href,media:[...document.querySelectorAll('[aria-label="Post by danluu.com"] video')].map(v=>({time:v.currentTime,ready:v.readyState})),rows:document.querySelectorAll('[data-list-row]').length}))
 const before=await metrics()
 if(process.env.SHOTS) await page.screenshot({path:process.env.SHOTS+'-before.png'})
 await page.mouse.click(bb.x+bb.width/2,bb.y+bb.height/2)
 await page.waitForTimeout(700)
 const entry=await metrics();console.error(JSON.stringify({before,entry}))
 if(process.env.SHOTS) await page.screenshot({path:process.env.SHOTS+'-entry.png'})
 if(entry.fs){
   const exitControls=await page.evaluate(()=>[...document.fullscreenElement.querySelectorAll('button')].map(b=>b.getAttribute('aria-label')));console.error('exit controls:',exitControls);await page.evaluate(()=>document.exitFullscreen())
   await page.waitForTimeout(700)
 }
 const after=await metrics()
 if(process.env.SHOTS) await page.screenshot({path:process.env.SHOTS+'-after.png'})
 const originalPlayerStayedAttached=await page.evaluate(()=>window.repro.getContext().holder?.isConnected??false)
 const trace=await page.evaluate(()=>window.repro.trace.filter((m,i,a)=>m.event!=='detach'||a[i-1]?.event!=='detach').slice(0,50))
 console.log(JSON.stringify({browserName,version:browser.version(),before,entry,after,originalPlayerStayedAttached,trace,errors},null,2))
 if(process.env.EXPECT==='fixed'){
   assert.equal(entry.fs,true,'player stays fullscreen after entry')
   assert.equal(after.fs,false,'the browser intentionally exited fullscreen')
   assert.ok(Math.abs(after.y-before.y)<=1,'restored original feed position')
   assert.equal(originalPlayerStayedAttached,true,'same player survived entry and exit')
 }
 if(process.env.EXPECT==="broken"){
   assert.equal(entry.fs,false,"fullscreen was lost")
   assert.equal(entry.y,0,"feed jumped to the top")
   assert.equal(originalPlayerStayedAttached,false,"original player was removed")
   assert.ok(trace.some(e=>e.event==="early-observer-test"),"early callback was delivered")
 }
 assert.deepEqual(errors, [], "no unhandled browser errors")
 if(process.env.REPEAT==="1"){
   assert.equal(entry.fs,true)
   const next=await button.boundingBox()
   await page.mouse.click(next.x+next.width/2,next.y+next.height/2)
   await page.waitForTimeout(700)
   assert.equal((await metrics()).fs,true,"second fullscreen entry")
   await page.evaluate(()=>document.exitFullscreen())
   await page.waitForTimeout(700)
   const second=await metrics()
   assert.equal(second.fs,false,"second fullscreen exit")
   assert.ok(Math.abs(second.y-before.y)<=1,"second scroll restore")
   console.error("Second fullscreen entry/exit passed")
 }
 } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})


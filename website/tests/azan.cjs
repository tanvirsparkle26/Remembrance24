const {chromium}=require('playwright'), assert=require('node:assert/strict'),path=require('path');
(async()=>{
const origin='https://remembrance24.hatchable.site';
let b=await chromium.launch({executablePath:'/usr/bin/chromium',headless:true,args:['--autoplay-policy=user-gesture-required']});
try{
let p=await b.newPage({ignoreHTTPSErrors:true,viewport:{width:390,height:850},hasTouch:true,isMobile:true});
let errors=[];p.on('pageerror',e=>{console.log(e.message);errors.push(e.message)});
await p.addInitScript(()=>{
 const Native=window.Audio;
 window.Audio=function(){const el=window.testAudio=new Native();el.addEventListener('playing',()=>{window.elapsed=performance.now()-window.tapTime});return el};
 window.addEventListener('click',e=>{if(e.target.closest('.r-play'))window.tapTime=performance.now()},true)
})
p.on("response",r=>{if(r.status()>=400||r.url().includes("/api/"))console.log(r.status(),r.url().split("?")[0])})
p.on("requestfailed",r=>console.log(r.url().split("?")[0],r.failure().errorText))
p.on("console",m=>{if(m.type()==="error")console.log(m.text().slice(0,150))})
await p.goto(origin+'/prayers?lang=en',{waitUntil:'domcontentloaded',timeout:50000});
console.log((await p.innerText('body')).slice(0,350));await p.waitForSelector('.r-play',{timeout:40000});
let play=p.locator('.r-play'),stop=p.locator('.r-stop');
console.log("ready");await play.tap();console.log("tapped",await play.innerText());await stop.tap();await p.waitForTimeout(2050);
assert(await play.isEnabled());assert(await p.evaluate(()=>testAudio.paused));
for(let i=0;i<2;i++){
 await play.tap();await p.waitForFunction(()=>window.testAudio.currentTime>.22 && !testAudio.paused,null,{timeout:14000});
 console.log('playing',await play.innerText(),await p.evaluate(()=>[Math.round(window.elapsed),testAudio.currentTime,testAudio.duration]));
 await stop.tap();await p.waitForFunction(()=>testAudio.paused&&testAudio.currentTime<.01);
}
await p.locator('.lang-toggle').tap();await p.waitForSelector('html[lang=bn] .r-play');await play.tap();
await p.waitForFunction(()=>testAudio.currentTime>.22 && !testAudio.paused);console.log(await play.innerText());await stop.tap();
console.log('errors',errors);assert.equal(errors.length,0)
}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})

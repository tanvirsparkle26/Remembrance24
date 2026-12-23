const {chromium}=require("playwright"),assert=require("node:assert/strict");
(async()=>{
let b=await chromium.launch({executablePath:'/usr/bin/chromium',headless:true});
try{
const p=await b.newPage({hasTouch:true,isMobile:true,ignoreHTTPSErrors:true,viewport:{width:390,height:844}});
let errors=[];p.on('pageerror',err=>errors.push(err.message));
await p.goto('https://remembrance24.hatchable.site/community/zikr-50k?lang=en',{waitUntil:'domcontentloaded'});
await p.locator('.r-access button').first().tap();
let plus=p.locator('.r-guest .plus');
await plus.scrollIntoViewIfNeeded();let {x,y,width,height}=await plus.boundingBox();
for(let i=0;i<20;i++)await p.touchscreen.tap(x+width/2,y+height/2);
await p.waitForFunction(()=>document.querySelector('.r-guest .count')?.textContent==='20',null,{timeout:4000});
console.log("Rapid guest taps",await p.innerText(".r-guest .count"));
for(let page of ['prayers','feed','prayers','communities']){
 await p.locator('header button[aria-label=Menu]').first().tap();
 await p.locator('header nav a[href="/'+page+'"]').first().tap();
 await p.waitForURL('**/'+page);assert.equal(await p.locator("header").count(),1);
}
console.log('navigation complete',errors);assert.equal(errors.length,0)
}finally{await b.close()}
})()

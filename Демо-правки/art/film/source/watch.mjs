import {chromium} from 'playwright-core';
import {resolve} from 'node:path';import {pathToFileURL} from 'node:url';
import {existsSync,readFileSync,writeFileSync,mkdirSync,copyFileSync} from 'node:fs';
const path=resolve('../player');
mkdirSync(path,{recursive:true});
for(const [a,b] of Object.entries({'../source/player.html':'Пара — просмотр.html','../para.mp4':'Пара — Время между уроками.mp4','../cover.jpg':'Пара — Время между уроками.jpg'}))copyFileSync(a,resolve(path,b));
const chrome=await chromium.launch({executablePath:process.env.CHROME_BIN});
const results=[];
try{
 for(const [w,h] of [[1440,900],[390,844],[320,640]]){
   const page=await chrome.newPage({viewport:{width:w,height:h},offline:true,locale:'ru-RU',isMobile:w<800,hasTouch:w<800});
   const errs=[];page.on('pageerror',e=>errs.push(e.message));page.on('request',req=>{if(/^https?:/.test(req.url()))errs.push('network')});
   page.setDefaultTimeout(5800);
   await page.goto(pathToFileURL(resolve(path,'Пара — просмотр.html')).href);
   await page.waitForFunction(()=>document.querySelector('video').readyState>=1||document.querySelector('video').error);
   const item=await page.evaluate(()=>{let v=document.querySelector('video');return {width:innerWidth,extra:document.documentElement.scrollWidth-innerWidth,duration:v.duration,error:v.error?.message,cues:v.textTracks[0].cues?.length}});
   console.log(w,item);
   await page.waitForFunction(()=>document.querySelector('video').readyState>=2);
   await page.screenshot({path:resolve(path,w+'.jpg'),quality:92,fullPage:true});
   if(item.error||item.extra>0||Math.abs(item.duration-115.2)>.1||!item.cues)throw Error('player not ready');
   await page.locator('#cc').click();
   await page.waitForFunction(()=>document.querySelector('video').textTracks[0].mode==='showing');
   const btns=page.locator('nav button');
   for(let j=0;j<7;j++){
     await btns.nth(j).click();
     await page.waitForFunction(i=>{let v=document.querySelector('video'),b=document.querySelectorAll('nav button')[i];return !v.paused&&!v.seeking&&v.readyState>=2&&b.getAttribute('aria-current')==='true'&&Math.abs(v.currentTime-Number(b.dataset.at))<2},j);
     if(j===2&&w>400){
       await page.waitForFunction(()=>document.querySelector('video').textTracks[0].activeCues.length>0);
       await page.screenshot({path:resolve(path,'captions.jpg'),quality:90});
     }
     await page.locator('video').evaluate(v=>v.pause())
   }
   await page.locator('#cc').click();
   if(await page.locator('#cc').getAttribute('aria-pressed')!=='false'||errs.length)throw Error('error '+errs);
   const target=await page.locator('a.cta').getAttribute('href');if(target!=='Пара — Стекло.html')throw Error('wrong link');
   results.push({...item,chapters:7,captionToggle:true,errs});await page.close();
 }
}finally{await chrome.close();writeFileSync(resolve(path,'test.json'),JSON.stringify(results,null,2))}
console.log('OK',results.length)

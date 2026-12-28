import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
const url=process.argv[2]||pathToFileURL(process.cwd()+'/design/compare/index.html').href
const b=await chromium.launch({channel:'chrome'})
try{
 for(const width of [1440,390]){
 const p=await b.newPage({viewport:{width,height:width===390?844:980}})
 const errors=[]
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 p.on('pageerror',e=>errors.push(e.message))
 const response=await p.goto(url,{waitUntil:'networkidle',timeout:30000})
 console.log(width,response?.status(),await p.title(),p.frames().length)
 assert.equal(p.frames().length,4)
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 await p.screenshot({path:'evidence/gallery-'+width+'.png',fullPage:true})
 for(const k of ['a','b','current']){
 await p.locator('nav [data-tab="'+k+'"]').click()
 await p.locator('#board-'+k+':visible').waitFor({timeout:3000})
 await p.locator('#plus').click();await p.locator('#fit').click()
 const content=await p.frameLocator('#board-'+k+' iframe').locator('body').innerText()
 assert(content.includes('София Орлова'))
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 }
 console.log('verified A, B and current; errors',errors)
 assert.deepEqual(errors,[])
 await p.close()
 }
}finally{await b.close()}

const sharp=require('sharp');
(async()=>{for(const [id,frames] of [['pencils',[0,12,24,36]],['bloom',[0,18,29,54]]]){
const src='public/'+id+'-live.webp'
const m=await sharp(src,{animated:true}).metadata()
console.log(id,m.pages,m.delay.reduce((a,b)=>a+b))
const a=await Promise.all(frames.map(async(page,i)=>({input:await sharp(src,{page}).resize(200).png().toBuffer(),top:0,left:i*200})))
await sharp({create:{width:800,height:138,channels:3,background:'#174e40'}}).composite(a).png().toFile('evidence/'+id+'-frames.png')
}})()

const sharp=require('sharp'),fs=require('fs');
const num=(n,size=3)=>{const a=Buffer.alloc(size);a.writeUIntLE(n,0,size);return a}
const chunk=(id,...parts)=>{const data=Buffer.concat(parts);return Buffer.concat([Buffer.from(id),num(data.length,4),data,Buffer.alloc(data.length%2)])}
async function encode(){
const frames=[]
for(let i=1;i<=30;i++){
const src=__dirname+'/frames/cat'+String(i).padStart(4,'0')+'.png'
const frame=await sharp(src).resize(616,440).webp({quality:86,alphaQuality:85,effort:5}).toBuffer()
if(i===5) fs.writeFileSync('public/kitten.webp',frame)
let offset=12
if(frame.toString('ascii',12,16)==='VP8X') offset+=8+frame.readUInt32LE(16)
frames.push(chunk('ANMF',Buffer.alloc(6),num(615),num(439),num(i%3===0?34:33),Buffer.from([2]),frame.subarray(offset)))
}
const file=chunk('RIFF',Buffer.from('WEBP'),chunk('VP8X',num(18,4),num(615),num(439)),chunk('ANIM',Buffer.alloc(6)),...frames)
fs.writeFileSync('public/steps.webp',file)
console.log(file.length,(await sharp(file,{animated:true}).metadata()).pages)
}
encode()

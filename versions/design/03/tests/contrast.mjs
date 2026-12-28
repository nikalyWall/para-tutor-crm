// Diagnostic for ordinary painted text. Excludes imagery and gradients:
// check those against the rendered screen separately.
export function contrastReport(){
 const items=[],excluded=[],unique=new Set();
 const channel=x=>{x/=255;return x<=0.04045?x/12.92:((x+.055)/1.055)**2.4};
 const lum=([r,g,b])=>.2126*channel(r)+.7152*channel(g)+.0722*channel(b);
 function unpack(v){if(!/^rgba?\(/.test(v))return null;const arr=v.match(/[\d.]+/g).map(Number);if(arr.length===3)arr.push(1);return arr}
 function blend(a,b){
  const k=a[3]+b[3]*(1-a[3]);
  if(!k)return [0,0,0,0];
  return [...[0,1,2].map(n=>(a[n]*a[3]+b[n]*b[3]*(1-a[3]))/k),k];
 }
 const root=document.querySelector("dialog[open]")||document.body;
 let checked=0;
 for(const el of root.querySelectorAll("*")){
   if(el.closest("svg,script,style,[hidden],.para-sr,button:disabled,option,[aria-hidden=true]"))continue;
   const box=el.getBoundingClientRect();
   if(box.width<2||box.height<2)continue;
   const label=[...el.childNodes].filter(n=>n.nodeType===3).map(n=>n.nodeValue).join(" ").trim();
   if(!label&&!el.matches("input,textarea,select"))continue;
   const cs=getComputedStyle(el);
   if(cs.visibility!=="visible")continue;
   const color=unpack(cs.color);
   if(!color)continue;
   let bg=[0,0,0,0],skip=false;
   for(let p=el;p&&bg[3]<.999;p=p.parentElement){
     const pc=getComputedStyle(p),c=unpack(pc.backgroundColor);
     if(!c||pc.backgroundImage!=="none"||pc.opacity<1){skip=true;break}
     bg=blend(bg,c);
   }
   if(skip){excluded.push(label.slice(0,22));continue}
   bg=blend(bg,[255,255,255,1]);
   const a=lum(blend(color,bg)),b=lum(bg);
   const ratio=(Math.max(a,b)+.05)/(Math.min(a,b)+.05);
   const size=parseFloat(cs.fontSize),bold=Number(cs.fontWeight)>=700;
   checked++;
   if(ratio+.001>=(size>=24||bold&&size>=18.667?3:4.5))continue;
   const loc=el.tagName+"."+el.className+" in "+el.parentElement.className;
   const id=loc+" "+cs.color+" "+bg;
   if(unique.has(id))continue;
   unique.add(id);
   items.push([loc.slice(0,86),label.slice(0,32),+ratio.toFixed(2),cs.color,bg.slice(0,3).map(Math.round).join(",")]);
 }
 return {checked,excluded:excluded.length,items};
}

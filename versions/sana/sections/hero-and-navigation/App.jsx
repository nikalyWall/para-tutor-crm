import {useEffect, useRef, useState} from 'react';

const source = 'https://sanalabs.com';
const destinations = {
  products: [['Sana', '/products/sana/'], ['Sana Learn', '/products/sana-learn/']],
  intro: [['Sana', '/products/sana/book-intro'], ['Sana Learn', '/products/sana-learn/book-intro']]
};
function Chevron(){return <svg className="chevron" viewBox="0 0 32 32" aria-hidden="true"><path d="M22.494 12.436c-.415-.415-1.058-.402-1.433-.013l-5.196 5.504-5.17-5.504c-.375-.402-1.045-.388-1.433.027-.362.375-.348.991.040 1.406l5.263 5.571c.696.763 1.929.763 2.625 0l5.263-5.571c.348-.375.375-1.071.040-1.42z"/></svg>}
function Links({type}){return destinations[type].map(([label,path])=><a key={path} href={source+path}>{label}</a>)}
function Dropdown({type}){
  const [open,setOpen]=useState(false);
  const ref=useRef(null);
  useEffect(()=>{const close=e=>{if(!ref.current?.contains(e.target))setOpen(false)};document.addEventListener('pointerdown',close);return()=>document.removeEventListener('pointerdown',close)},[]);
  const label=type==='intro'?'Book an intro':'Products';
  return <div ref={ref} className={`dropdown ${type} ${open?'open':''}`} onKeyDown={e=>{if(e.key==='Escape'){setOpen(false);e.currentTarget.querySelector('button').focus()}}} onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))setOpen(false)}}>
    <button className="trigger" aria-expanded={open} aria-haspopup="true" onClick={e=>{if(e.detail===0||matchMedia('(hover: none)').matches)setOpen(!open)}}>{label}<Chevron/></button>
    <div className="dropdown-panel"><Links type={type}/></div>
  </div>
}
export default function App(){
  const [mobile,setMobile]=useState(false);
  const [products,setProducts]=useState(false);
  useEffect(()=>{document.body.style.overflow=mobile?'hidden':'';return()=>{document.body.style.overflow=''}},[mobile]);
  useEffect(()=>{const reset=()=>{if(innerWidth>950)setMobile(false)};addEventListener('resize',reset);return()=>removeEventListener('resize',reset)},[]);
  return <main className="reconstruction">
    <header className={`site-header ${mobile?'mobile-open':''}`} onKeyDown={e=>{if(e.key==='Escape')setMobile(false)}}>
      <div className="header-inner">
        <a className="wordmark" href={source+'/'} aria-label="link to homepage"><img src="https://assets.21st.dev/42nd/studio/99b27185008b21604110269fbd5e9def6b43fb8d6dc5713a3724a7557fe387a3/assets/sana-logo.svg" alt="Sana"/></a>
        <nav aria-label="Main navigation"><Dropdown type="products"/><a href={source+'/about'}>Mission</a><a href={source+'/careers'}>Careers</a></nav>
        <Dropdown type="intro"/>
        <button className={`mobile-toggle ${mobile?'active':''}`} aria-label={mobile?'Close menu':'Open menu'} aria-expanded={mobile} onClick={()=>setMobile(!mobile)}>
          <svg className="menu-icon" viewBox="0 0 32 32" aria-hidden="true"><path d="M1.186 10.359c-.664 0-1.186-.516-1.186-1.172S.522 8 1.186 8h29.611c.664 0 1.202.531 1.202 1.188s-.538 1.172-1.202 1.172H1.186zM1.186 17.172C.522 17.172 0 16.656 0 16c0-.672.522-1.203 1.186-1.203h29.611c.664 0 1.202.531 1.202 1.203 0 .656-.538 1.172-1.202 1.172H1.186zM1.186 24C.522 24 0 23.469 0 22.797c0-.656.522-1.172 1.186-1.172h29.611c.664 0 1.202.516 1.202 1.172 0 .672-.538 1.203-1.202 1.203H1.186z"/></svg>
          <svg className="close-icon" viewBox="0 0 32 32" aria-hidden="true"><path d="M27.608 25.701c.515.515.515 1.378 0 1.907s-1.408.515-1.922 0L16 17.92l-9.686 9.688c-.515.515-1.392.515-1.922 0s-.515-1.393 0-1.907L14.078 16 4.392 6.312c-.515-.515-.515-1.377 0-1.907.515-.545 1.408-.53 1.922 0L16 14.093l9.686-9.688c.53-.545 1.392-.53 1.922 0 .53.515.515 1.393 0 1.907L17.922 16l9.686 9.703z"/></svg>
        </button>
      </div>
      <nav className="mobile-navigation" aria-label="Mobile navigation" hidden={!mobile}>
        <div className="mobile-item"><button className={products?'expanded':''} aria-expanded={products} onClick={()=>setProducts(!products)}>Products<Chevron/></button>{products&&<div className="mobile-products"><Links type="products"/></div>}</div>
        <a className="mobile-item" href={source+'/about'}>Mission</a><a className="mobile-item" href={source+'/careers'}>Careers</a>
      </nav>
    </header>
    <section className="hero"><div className="hero-inner"><h1>Superintelligence for work</h1><p>Give your teams the tools they need to thrive in an AI-first world.</p></div></section>
  </main>
}

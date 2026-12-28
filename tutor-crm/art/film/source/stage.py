"""Пара. Компоновка кадров. Размеры и движения в пикселях Full HD."""
import cv2 as cv,numpy as np
from PIL import Image,ImageFont,ImageDraw,ImageFilter,ImageSequence,ImageColor
from pathlib import Path
from functools import lru_cache as memo
from math import *
import json
cv.setNumThreads(1)
W,H=1920,1080
P=Path(__file__).resolve().parents[1]
M=json.loads((P/'shots/all.json').read_text())
PUB=P/'app/public'
milk='#f7f9ff';mist='#b5c2d3';mint='#a5efd9';sky='#acd5ff';coral='#ffb794';lilac='#d1c5ff';ink='#0d2525';teal='#116052';smoke='#465c5b';copper='#a44b32';indigo='#3d4c95'
def color(s):return ImageColor.getrgb(s) if isinstance(s,str) else s
def sat(x):return max(0.,min(1.,x))
def sm(q):return q*q*(3-2*q)
def ease(t,a=0,b=1):return sm(sat((t-a)/(b-a)))
def out(t,a=0,b=1):return 1-(1-sat((t-a)/(b-a)))**4
def ler(a,b,q):return a+(b-a)*q
def pace(a,b,t,d):return ler(a,b,sat(t/d))
def blend(a,b,q):return tuple(int(ler(x,y,q)) for x,y in zip(color(a),color(b)))
def alpha(t,a=0,b=9.6,d=.32):return ease(t,a,a+d)*(1-ease(t,b-d,b))
def arr(im):return np.ascontiguousarray(im,dtype='uint8')
def box(mask,color_):
    im=Image.new('RGBA',mask.size,color_);im.putalpha(mask);return im
def rounded(size,r,aa=1):
    w,h=size;m=Image.new('L',(aa*w,aa*h));d=ImageDraw.Draw(m)
    d.rounded_rectangle((0,0,aa*w-1,aa*h-1),radius=int(r*aa),fill=255)
    return m.resize((w,h),Image.Resampling.LANCZOS) if aa>1 else m
@memo(None)
def font(z,weight=740):
    return ImageFont.truetype(str(P/f'fonts/{weight}.ttf'),int(z))
@memo(128)
def label(words,z,col=milk,weight=740,tight=0):
    # multi-sampled titles for smooth sub-pixel movement
    f=font(z*2,weight)
    kerning=round(2*tight)
    bbox=f.getbbox(words,anchor='lt')
    width=max(1,ceil(f.getlength(words))+kerning*(len(words)-1))
    height=bbox[3]-bbox[1]
    result=Image.new('RGBA',(width+24,max(height+24,24)),color(col)+(0,))
    d=ImageDraw.Draw(result)
    if not kerning:d.text((12,12),words,font=f,anchor='lt',fill=col)
    else:
        x=12; y=12-f.getbbox(words,anchor='ls')[1]
        for i,c in enumerate(words):
            d.text((round(x),y),c,font=f,anchor='ls',fill=col)
            x+=f.getlength(c)+kerning
    return arr(result)
def tw(words,z,weight=740,tight=0):
    return font(z*2,weight).getlength(words)/2+(len(words)-1)*round(tight*2)/2
def blit(im,obj,x,y,s=1,angle=0,op=1,anchor=(.5,.5),sharp=False,limit=None):
    if op<.001 or s<.0005:return
    h,w=obj.shape[:2];ar=radians(angle);ca=cos(ar)*s;si=sin(ar)*s
    tx=x-(anchor[0]*w*ca-anchor[1]*h*si)
    ty=y-(anchor[0]*w*si+anchor[1]*h*ca)
    xmin,ymin,xmax,ymax=limit or (0,0,im.width,im.height)
    x0=max(xmin,floor(tx+min(0,w*ca)+min(0,-h*si)-1))
    y0=max(ymin,floor(ty+min(0,h*ca)+min(0,w*si)-1))
    x1=min(xmax,ceil(tx+max(0,w*ca)+max(0,-h*si)+1))
    y1=min(ymax,ceil(ty+max(0,h*ca)+max(0,w*si)+1))
    if x0>=x1 or y0>=y1:return
    dst=cv.warpAffine(obj,np.float32([[ca,-si,tx-x0],[si,ca,ty-y0]]),(x1-x0,y1-y0),flags=cv.INTER_CUBIC if sharp and s>.85 else cv.INTER_LINEAR)
    if dst.shape[2]==4:
        if op<.999:dst[:,:,3]=cv.convertScaleAbs(dst[:,:,3],alpha=op)
        p=Image.fromarray(dst);im.paste(p,(x0,y0),p)
    elif op>=.999:im.paste(Image.fromarray(dst),(x0,y0))
    else:im.paste(Image.blend(im.crop((x0,y0,x1,y1)),Image.fromarray(dst),op),(x0,y0))
def txt(im,words,x,y,z,col=milk,weight=740,op=1,align=0,s=1,tight=None,mw=0,angle=0):
    if op<.001:return
    if tight==None:tight=(-.026*z if z>68 else -.013*z if z>37 else 0)
    m=label(words,z,col,weight,tight);w=(m.shape[1]-24)*.5
    scale=s*min(1,mw/w) if mw else s
    blit(im,m,x+(0.5-align)*w*scale,y,scale*.5,angle,op)
def intext(im,words,t,a,x,y,z,col=milk,weight=740,op=1,align=0,mw=0,d=.72,dy=55):
    v=out(t,a,a+d)
    if v<.001:return
    txt(im,words,x,y+(1-v)*dy,z,col,weight,ease(t,a,a+.55*d)*op,align,.98+.02*v,mw=mw)
def heading(im,t,cap,lines,x=118,y=385,z=96,accent=mint,primary=milk,op=1,a=0,mw=830,sub='',light=False):
    if cap:intext(im,cap,t,a,x+2,y-122,29,teal if light else mist,620,op,mw=mw,dy=22)
    for i,words in enumerate(lines):
        intext(im,words,t,a+.06+i*.116,x,y+i*z*1.07,z,accent if i==len(lines)-1 else primary,800,op,mw=mw)
    if sub:intext(im,sub,t,a+.13*len(lines)+.25,x+3,y+(len(lines)-1)*z*1.07+115,35,smoke if light else mist,500,op,mw=mw,dy=26)
def line(im,x1,y1,x2,y2,c,wide=2):
    ImageDraw.Draw(im).line((round(x1),round(y1),round(x2),round(y2)),c,wide)
def dot(im,x,y,r,c):
    ImageDraw.Draw(im).ellipse((round(x-r),round(y-r),round(x+r),round(y+r)),fill=c)
@memo(None)
def emblem(c):
    # Trace the two leaves and heads from public/brand.svg.
    m=Image.new('L',(640,640));d=ImageDraw.Draw(m)
    for s in [1,-1]:
        def pt(x,y):return np.array([16+(x-16)*s,y])
        def curve(*co):
            n=len(co)-1;q=np.linspace(0,1,24)
            r=sum(np.outer(comb(n,k)*(1-q)**(n-k)*q**k,pt(*v)) for k,v in enumerate(co))
            return [(round(x*20),round(y*20)) for x,y in r]
        x,y=pt(8,5.5)*20;d.ellipse((x-90,y-90,x+90,y+90),fill=255)
        ps=curve((.5,14),(.5,12),(2.5,12.2))+curve((2.5,12.2),(6.7,12.6),(10.6,14),(13.2,16.4))+curve((13.2,16.4),(14.4,17.5),(14.4,19.4))+curve((14.4,29.5),(14.4,31.9),(12.3,30.6))+curve((12.3,30.6),(9.4,28.8),(6.4,28),(3,27.5))+curve((3,27.5),(.5,27.2),(.5,24.7))
        d.polygon(ps,fill=255)
    return arr(box(m,c))
def logo(im,x,y,z=46,op=1,c=mint,c2=milk):
    blit(im,emblem(c),x+z*.5,y,z/640,op=op)
    txt(im,'Пара',x+z*1.3,y+z*.10,int(z*1.12),c2,800,op,tight=-.043*z)
def surface(im,name,t,x,y,w,angle=0,op=1):
    if op<.001:return
    seq,dur=motion(name);obj=seq[int((max(0,t)*1000)%dur*len(seq)/dur)]
    blit(im,obj,x,y,w/obj.shape[1],angle,op,sharp=True)
@memo(5)
def motion(name):
    f=Image.open(PUB/(name+'-live.webp'));seq=[];duration=0
    for fr in ImageSequence.Iterator(f):
        obj=arr(fr.convert('RGBA'));duration+=fr.info.get('duration',50);seq.append(obj)
    return seq,duration


palettes={
'coal': ((3,5,8),(21,34,41),(17,19,28),(53,76,81)),
'ink': ((3,3,6),(26,27,42),(14,20,25),(68,72,93)),
'pearl': ((249,248,241),(218,237,230),(240,230,216),(195,211,201)),
'peach': ((16,9,10),(49,31,26),(19,18,23),(87,57,51)),
'iris': ((9,8,17),(39,34,59),(20,21,35),(71,68,101)),
'ice': ((244,245,251),(209,221,248),(244,233,221),(181,199,213)),
'jade': ((2,14,15),(12,52,48),(10,22,32),(39,82,73))}
@memo(7)
def plate(style):
    base,a,b,c=palettes[style]
    y,x=np.mgrid[:1180:2,:2040:2].astype('f')
    first=np.exp(-(((x-1500)/675)**2+((y-345)/655)**2))[:,:,None]
    second=np.exp(-(((x-170)/885)**2+((y-1100)/530)**2))[:,:,None]
    pix=base+first*(np.float32(a)-base)+second*(np.float32(b)-base)
    # Offset contours shaped after two opening pages. Feather their edges.
    for i in [0,1,2]:
        dist=y-1190+i*41+(x-725)**2*.00038
        pix+=np.exp(-(dist**2)/(8+2*i))[:,:,None]*np.float32([6,8,9])*(1 if base[0]<100 else -1)
        if i==0:pix+=np.exp(-abs(dist)/92)[:,:,None]*np.float32([4,5,5])*(1 if base[0]<100 else -1)
    noise=np.random.default_rng(108).normal(0,.29,size=(1180,2040,1)).astype('f')
    return Image.fromarray(arr(np.clip(cv.resize(pix.astype('f'),(2040,1180),interpolation=cv.INTER_CUBIC)+noise+.5,0,255)))
def bg(style='coal',t=0):
    x=round(58+50*sin(t*.17));y=round(54+36*cos(t*.27))
    return plate(style).crop((x,y,x+W,y+H))
def header(im,t,cap='',light=False,op=1):
    if op<.001:return
    logo(im,110,94,43,op,teal if light else mint,ink if light else milk)
    if cap:
        txt(im,cap,1810,95,28,smoke if light else mist,620,op,1,mw=740)
@memo(9)
def shot(name):
    with Image.open(P/'shots'/(name+'.png')) as im:return im.convert('RGB')
@memo(24)
def bevel(w,h,r,kind):
    # All screen images here are double-resolution, with an independent rim.
    pad=84
    d=(19 if kind=='phone' else 4 if kind=='desk' else 2 if kind=='sheet' else 0)
    x=pad+d;y=pad+d
    l=w+2*x;u=h+2*y
    dest=Image.new('RGBA',(l,u))
    sh=Image.new('L',(l,u));dr=ImageDraw.Draw(sh)
    dr.rounded_rectangle((pad,pad+20,l-pad-1,u-pad+19),radius=r+d,fill=104 if kind=='phone' else 64)
    dest.putalpha(sh.filter(ImageFilter.GaussianBlur(30)))
    draw=ImageDraw.Draw(dest)
    if d:
        for i in range(d):
            c=['#999eaa','#f3f5ff','#b3b8c2','#595e67','#30333b','#5e626a','#17191d'][min(6,i)] if d>4 else (['#686d76','#8d9198','#31333a','#101114'][i] if d==4 else ['#56585f','#34363c'][i])
            if i>=7:c='#06070a'
            draw.rounded_rectangle((pad+i,pad+i,l-pad-i-1,u-pad-i-1),radius=r+d-i,fill=c)
    if kind=='phone':
        for top,length in ((.17,58),(.24,96),(.316,96),(.29,156)):
            x0=pad-4 if length<110 else l-pad-1
            draw.rounded_rectangle((x0,int(top*h)+y,x0+4,int(top*h)+y+length),2,fill='#696d79')
    return dest,rounded((w,h),r),x
@memo(20)
def tile(name,region,kind='sheet',radius=22):
    x,y,w,h=[int(round(x*2)) for x in region]
    pic=shot(name)
    if x<0 or y<0 or x+w>pic.width or y+h>pic.height:raise ValueError((name,region,pic.size))
    content=pic.crop((x,y,x+w,y+h))
    if kind=='bare':return arr(content)
    dest,mask,pad=bevel(w,h,round(radius*2),kind)
    d=dest.copy()
    d.paste(content,(pad,pad),mask)
    return arr(d)
def phone(im,name,x,y,w,t=0,scroll=0,angle=0,op=1,h=800):
    if op<.001:return
    pic=shot(name)
    scroll=min(max(0,scroll),pic.height/2-h)
    obj=tile(name,(0,round(scroll*2)/2,390,h),'phone',39)
    blit(im,obj,x,y,w/780,angle,op)
def panel(im,name,x,y,w,reg=None,angle=0,op=1,kind='sheet',r=22):
    reg=reg or tuple(M[name]['items']['dialog[open]'])
    if op>.001:blit(im,tile(name,tuple(reg),kind,r),x,y,w/(2*reg[2]),angle,op)
    # the projection is used for accurate pointer and focus anchors
    def pos(rect=None):
        rx,ry,rw,rh=rect or M[name]['target'];dx=(rx+.5*rw-reg[0]-.5*reg[2])*w/reg[2];dy=(ry+.5*rh-reg[1]-.5*reg[3])*w/reg[2]
        a=radians(angle)
        return x+dx*cos(a)-dy*sin(a),y+dx*sin(a)+dy*cos(a),rw*w/reg[2],rh*w/reg[2]
    return pos
def focus(im,rect,t,a,b,c=mint,r=20,pad=8,op=1):
    q=alpha(t,a,b,min(.25,(b-a)*.3))*op
    if q<.001:return
    x,y,w,h=rect
    pad+=7*(1-out(t,a,a+.38))
    w=round(w+2*pad);h=round(h+2*pad)
    if w<1 or h<1:return
    mark=Image.new('RGBA',(w+24,h+24))
    dd=ImageDraw.Draw(mark)
    for i in range(10,0,-1):
        dd.rounded_rectangle((12-i,12-i,12+w+i-1,12+h+i-1),radius=r+i,outline=color(c)+(int(q*55*(1-i/11)**2),),width=2)
    dd.rounded_rectangle((12,12,12+w-1,12+h-1),radius=r,outline=color(c)+(int(q*248),),width=3)
    im.paste(mark,(round(x-w/2)-12,round(y-h/2)-12),mark)
@memo(None)
def mouse():
    m=Image.new('RGBA',(288,356));d=ImageDraw.Draw(m)
    pts=[(33,21),(32,255),(94,203),(154,328),(204,305),(139,180),(237,173)]
    d.polygon(pts,fill='#050b13',outline=milk)
    d.line(pts+pts[:1],fill=milk,width=15,joint='curve')
    m2=Image.new('RGBA',m.size);m2.putalpha(m.getchannel('A').filter(ImageFilter.GaussianBlur(9)));m2.alpha_composite(m)
    return arr(m2)
def tap(im,x,y,t,a,c=mint,drag=(185,120),pointer=True,op=1,stay=.38):
    q=out(t,a-.73,a-.035)
    p=ease(t,a-.15,a-.01)-ease(t,a,a+.19)
    opacity=alpha(t,a-.75,a+stay,.19)*op
    if opacity<.001:return
    if t>a-.065:
        k=out(t,a-.065,a+.48)
        ring=Image.new('RGBA',(170,170));d=ImageDraw.Draw(ring)
        r=9+59*k
        d.ellipse((85-r,85-r,85+r,85+r),fill=color(c)+(round(68*(1-k)*opacity),),outline=color(c)+(round(245*(1-k)*opacity),),width=4)
        im.paste(ring,(round(x)-85,round(y)-85),ring)
    if pointer:blit(im,mouse(),x+drag[0]*(1-q),y+drag[1]*(1-q)-20*sin(q*pi),.165*(1-.18*p),-7,opacity,anchor=(.11,.06))
def cross(im,b,q):
    if q<=0:return im
    if q>=1:return b
    return Image.blend(im,b,q)

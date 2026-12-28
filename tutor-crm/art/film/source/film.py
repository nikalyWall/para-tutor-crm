from stage import *
import subprocess as sp,sys,time
FR=30
L=576
def camera(im,n,rect,center,size,v,angle=0,kind='desk',r=20):
    x,y=center;w,h=size
    return panel(im,n,x,y,w*ler(.94,1,v),rect,angle,v,kind,r)
def single(im,n,t,a,b,cx,cy,w,reg=None,angle=0,op=1,fade=.32,fromxy=(40,65),r=22,kind='sheet'):
    q=out(t,a,a+.68);leave=ease(t,b-fade,b)
    scale=(.92+.08*q+.02*sat((t-a)/(b-a))-.035*leave)
    return panel(im,n,cx+fromxy[0]*(1-q),cy+fromxy[1]*(1-q)-28*leave,w*scale,reg,angle,alpha(t,a,b,fade)*op,kind,r)
def clockface(im,t,x,y):
    # 40 illuminated minutes, with a matching initial clock illustration.
    q=out(t,-.25,2.38)
    d=ImageDraw.Draw(im)
    for i in range(60):
        a=i*pi/30
        v=ease(40*q-i,0,1.8)
        r=344+16*(1-v)+5*sin(i/9+t)
        s=33 if i%5==0 else 17
        c=blend('#2d3f49',mint if i%5 else milk,v)
        d.line((x+sin(a)*(r-s),y-cos(a)*(r-s),x+sin(a)*r,y-cos(a)*r),fill=c,width=6 if i%5==0 else 4)
    d.arc((x-377,y-377,x+377,y+377),start=-90,end=-90+240*q,fill='#70bda9',width=3)
    dot(im,x+377*sin(4*pi/3*q),y-377*cos(4*pi/3*q),9,mint)
def note(im,x,y,who,say,t,a,by=False,op=1):
    v=out(t,a,a+.69);q=ease(t,a,a+.33)*op
    if q<.001:return
    top=round(y+89*(1-v))
    m=Image.new('RGBA',(955,252))
    d=ImageDraw.Draw(m)
    d.rounded_rectangle((24,23,926,221),57,fill='#1d282c' if by else '#203343',outline='#3a4b4d' if by else '#344f63',width=2)
    d.ellipse((66,65,176,175),fill=mint if by else sky)
    txt(m,'М',121,121,45,ink,800,align=.5)
    txt(m,who,213,88,30,mint if by else sky,740)
    txt(m,say,212,150,43,milk,620,mw=670)
    blit(im,arr(m),x,top,.97+.03*v,(1-v)*-1.6,q)
def opening(t):
    x=1392;y=542
    if t<9.65:
        im=bg('coal',t)
        header(im,t,'',False,1-ease(t,9.25,9.64))
        q=ease(t,3.3,4.14)
        if q<1:
            cx=x+130*q
            lay=im.copy()
            clockface(lay,t,cx,y)
            surface(lay,'bell',t,cx+9,y-3,661+22*t,-2.5+2*sin(1.7*t))
            intext(lay,'До следующего урока',t,.08,114,311,49,mist,620,1-q)
            # animated counter, landing on forty before the number is spoken
            count=round(40*out(t,.1,2.23))
            txt(lay,str(count).zfill(2),99,535,371,milk,800,1-q,tight=-19)
            intext(lay,'минут',t,.57,113,809,128,mint,740,1-q,dy=35)
            im=cross(im,lay,1-q)
        if q>0:
            k=ease(t,6.32,7.05)
            bye=ease(t,9.17,9.65)
            x=1456+88*(1-q)+158*bye
            surface(im,'cat-curious',t-3.32,x+31*cos(t*1.1),553+32*(1-q)+12*sin(t*1.3),745+28*q+45*k,-2.2*sin(t*1.35),q*(1-bye))
            note(im,587-72*bye,536-133*k,'Максим','Можно перенести урок?',t,3.52,False,1-bye)
            note(im,599-72*bye,661,'Мама Максима','Что задали на дом?',t,6.32,True,1-bye)
        return im
    if t<14.34:
        im=bg('coal',t)
        q=ease(t,11.86,12.58)
        if q<1:
            intext(im,'Хорошо, когда',t,9.63,960,438-42*q,102,milk,740,1-q,.5)
            intext(im,'всё под рукой.',t,9.85,960,595-42*q,148,mint,800,1-q,.5)
        if q>0:
            by=ease(t,13.97,14.4);v=out(t,11.95,12.95)
            z=211*(.65+.35*v)
            blit(im,emblem(mint),ler(960,655,out(t,12.32,13.06)),477-80*by,z/640,-12*(1-v),q*(1-by))
            intext(im,'Пара',t,12.34,813,507-80*by,232,milk,800,1-by)
            intext(im,'Приложение для репетиторов',t,12.63,960,720-80*by,46,mist,620,1-by,.5)
        return im
    im=bg('ink',t)
    a=t-14.34
    v=out(a,-.08,.88);k=out(a,.68,1.68);r=out(a,1.51,2.53);by=ease(t,18.79,19.36)
    header(im,t,'',op=1-by)
    intext(im,'Один урок. Три кабинета.',a,-.06,962,143,80,milk,740,1-by,.5)
    panel(im,'home',960,606+(1-v)*370-90*by,1214+48*ease(a,0,5), (28,75,1384,779),0,v*(1-by),'desk',28)
    phone(im,'student',295-237*(1-k),621+155*(1-k)+94*by,330,a,132,-5.9+1.6*k,k*(1-by),769)
    phone(im,'family',1625+234*(1-r),619+178*(1-r)+94*by,330,a,130,6.4-2*r,r*(1-by),769)
    return im


def registration(t):
    if t<9.36:
        im=bg('pearl',t+20)
        header(im,t,'',True)
        a=ease(t,4.1,4.79);b=ease(t,8.85,9.52)
        if a<1:
            heading(im,t,'Анна Белова',['Репетитор по','математике'],y=399,z=98,accent=teal,primary=ink,light=True,sub='Запись по личной ссылке',op=1-a)
            v=out(t,-.28,1.08);s=ease(t,1.23,4.64)
            phone(im,'site',1400+226*(1-v)+222*a,619+(1-v)*394+47*s,526+36*s,t,s*349,3.8-4.9*v-a*4,v*(1-a),804)
        if a>0:
            lay=bg('pearl',t+20)
            header(lay,t,'Страница репетитора',True)
            rate=ease(t,5.48,6.18)
            times=ease(t,6.81,7.53)
            phase=0 if t<4.96 else 1 if t<5.49 else 2
            c=['#12574d',indigo,copper][phase]
            intext(lay,'Ваши правила',t,4.16,112,330,81,ink,800,1-b,mw=813)
            options=[('Оформление',1-rate),('Стоимость урока',rate-times),('Рабочее время',times)]
            for i,(tag,selected) in enumerate(options):
                y=502+i*110
                color_=blend('#8f9f9e',ink,selected)
                txt(lay,tag,178+selected*18,y,44,color_,740,op=1-b)
                dot(lay,132,y,8+selected*7,blend('#b8c5bd',c,selected))
            if times<1:
                tx=1392+135*(1-a)-48*times;ty=568+24*times
                name=['studio','studio-sea','studio-clay'][phase]
                f=panel(lay,name,tx,ty,752+32*rate,(810,344,468,487),0,1-times,'flat',23)
                focus(lay,f([1169,711,93,42]),t,5.68,6.98,c,20,3)
            if times>0:
                panel(lay,'hours',1338+75*(1-times),566+45*(1-times),921+20*times,(294,1049,670,277),-.65*(1-times),times,'flat',18)
                txt(lay,'Занятия и перерыв',1340,845,32,smoke,620,times,.5)
            im=cross(im,lay,a)
        if b>0:im=cross(im,bg('ink',t),b)
        return im
    im=bg('ink',t+19.2)
    if t<15.97:txt(im,'Запись на урок',1810,95,28,mist,620,1,1)
    else:header(im,t,'Запись на урок')
    if t<15.97:
        v=out(t,9.18,10.15)
        u=out(t,9.52,10.6)
        k=ease(t,10.63,11.44);m=ease(t,13.03,13.86)
        bye=ease(t,15.52,16.14)
        # Match the shot of an open site to the student booking sheet.
        if k<1:
            xx=491-(1-v)*365
            phone(im,'site',xx,595+(1-v)*130,474+25*u,t,379+232*u,-4.3+2.6*v,v*(1-k),796)
        if k>0:
            name='book-on' if t<13.63 else 'book-off'
            w=586+18*k+33*m
            f=panel(im,name,514-64*bye,567+230*(1-k),w,(0,221,390,623),0,k*(1-bye),'desk',30)
            focus(im,f([20,550,350,73]),t,11.25,12.79,sky,21)
            focus(im,f([20,384,350,57]),t,12.72,14.64,mint,19)
            tap(im,*f([199,388,171,46])[:2],t,13.64,mint,pointer=False)
        heading(im,t,'Кабинет ученика',['Когда вам','удобно?'],1010,397,101,sky,milk,1-bye,9.38,822)
        q=ease(t,12.02,12.65)
        if q<1:intext(im,'Выберите день и время',t,10.02,1013,677,41,mist,620,(1-q)*(1-bye),mw=788)
        if q>0:
            intext(im,'Онлайн или у репетитора',t,12.09,1011,672,43,milk,740,(1-bye),mw=813)
            intext(im,'Точный адрес появится',t,13.56,1012,784,35,mist,500,(1-bye))
            intext(im,'после подтверждения',t,13.66,1012,837,35,mist,500,(1-bye))
        return im
    q=out(t,15.87,16.5)
    b=ease(t,17.41,17.78)
    h=ease(t,18.62,19.1)
    heading(im,t,'Кабинет преподавателя',['Заявка','на занятие'],113,405,95,mint,milk,1-h,15.91,740,sub='Решение за Анной')
    if b<1:
        f=panel(im,'ask',1342+146*(1-q),570+42*(1-q),827+42*q,op=q*(1-b))
        tap(im,*f()[:2],t,17.44,sky)
    if b>0:
        f=panel(im,'accept',1341,569+66*(1-b)-42*h,850+23*b,op=b*(1-h))
        tap(im,*f()[:2],t,18.63,sky,drag=(131,68))
    return im


def calendar(t):
    if t<4.96:
        im=bg('coal',t+41)
        day=ease(t,2.52,2.89)
        punch=ease(t,3.54,4.69)
        z=out(t,-.28,.97)
        w=1608+57*z+642*punch
        cx=960-(w-1510)*.62*punch
        cy=634+(1-z)*130+12*day-184*punch
        txt(im,'Расписание',112,142-110*punch,85,milk,740,(1-punch)*z)
        txt(im,'Неделя',1801,145-110*punch,48,sky,740,z*(1-day),1)
        txt(im,'Сегодня',1801,145-110*punch,48,mint,740,day*(1-punch),1)
        q=(42,244,1356,680)
        if day<1:
            f=panel(im,'week',cx,cy,w,q,0,z,'desk',26)
            tap(im,*f([68,324,180,84])[:2],t,2.51,sky,drag=(224,-78))
        if day>0:
            f=panel(im,'day',cx,cy,w,q,0,day,'desk',26)
            focus(im,f([1014,461,358,437]),t,3.55,4.8,sky,r=47)
            tap(im,*f()[:2],t,4.79,mint,drag=(-181,84))
        return im
    if t<9.56:
        im=bg('coal',t+41)
        header(im,t,'')
        a=ease(t,6.91,7.26);v=out(t,4.83,5.63)
        b=ease(t,9.3,9.68)
        # One repeating booking, three consecutive dates
        heading(im,t,'Каждый понедельник',['Сразу три','занятия'],116,379,102,mint,milk,1-b,4.84,820)
        intext(im,'28 декабря',t,5.57,117,702,42,mist,620,1-b)
        line(im,395,704,395+round(92*out(t,5.77,6.31)),704,'#57787d',3)
        intext(im,'4 января',t,5.86,527,702,42,mist,620,1-b)
        line(im,735,704,735+round(66*out(t,6.02,6.53)),704,'#57787d',3)
        intext(im,'11 января',t,6.09,841,702,42,mist,620,1-b)
        if a<1:
            f=panel(im,'repeat',1443+83*(1-v),552+146*(1-v),656+26*v,op=v*(1-a))
            focus(im,f([730,558,219,65]),t,5.55,6.58,mint,15)
            tap(im,*f()[:2],t,6.95,sky,drag=(-94,108))
        if a>0:
            f=panel(im,'repeat-checked',1443,549+50*(1-a)-46*b,674+9*a,op=a*(1-b))
            focus(im,f([491,629,458,119]),t,7.26,9.3,mint,16,6)
            intext(im,'Все три окна свободны',t,7.3,118,837,37,mint,620,1-b)
        return im
    if t<13.75:
        im=bg('ink',t+38)
        txt(im,'Расписание',1810,95,28,mist,620,1,1)
        a=ease(t,10.96,11.31)
        k=out(t,9.47,10.19)
        v=ease(t,13.43,13.95)
        heading(im,t,'Перенос урока',['Планы','изменились?'],994,398,96,sky,milk,1-v,9.48,813)
        intext(im,'Предложите другое время',t,10.91,999,673,39,mist,620,1-v,mw=800)
        x=507+126*(1-k)
        if a<1:
            f=panel(im,'future',x,551,786+30*k,op=k*(1-a))
            tap(im,*f()[:2],t,10.93,sky)
        if a>0:
            f=panel(im,'shift',502-77*v,553+88*(1-a),807+11*a,op=a*(1-v))
            focus(im,f([489,553,464,101]),t,11.52,13.5,sky,21,6)
            tap(im,*f()[:2],t,12.49,sky,drag=(140,-58))
        return im
    im=bg('jade',t+39)
    header(im,t,'Telegram  ·  пилот')
    bye=ease(t,18.86,19.5)
    x=1417
    a=out(t,13.64,14.74)
    y=491+111*(1-a)-15*sin((t-13.6)*1.8)
    # A clock moving on real book illustrations is the notification metaphor.
    if a>0:
        l=im.copy()
        q=ImageDraw.Draw(l)
        for i in range(3):
            off=((t-13.72)*.43+i/3)%1
            r=233+177*off
            q.ellipse((x-r,491-r,x+r,491+r),outline=blend('#122e30','#559588',sin(pi*off)*.59),width=2)
        im=cross(im,l,a)
        surface(im,'bell',t-13.7,x,y,819+18*sin(t*1.35),-5*(1-a),a)
    heading(im,t,'Уведомления по желанию',['Свободное','время'],112,370,104,mint,milk,1-bye,13.68,853)
    intext(im,'Бот сообщит о новом окне.',t,15.25,117,672,43,milk,620,1-bye)
    intext(im,'Резерв на 30 минут.',t,16.33,117,763,39,mist,500,1-bye)
    intext(im,'Урок подтвердит репетитор.',t,16.45,117,820,39,mist,500,1-bye)
    return im


def journal(t):
    if t<2.66:
        im=bg('ink',t+57)
        q=ease(t,.61,2.04)
        enter=out(t,-.28,.6)
        rx,ry,rw,rh=858,265,514,277
        w=1680+1722*q
        # The camera travels from the full day to the pending lesson.
        r=(0,66,1440,859)
        x=960-(rx+rw/2-720)*w/1440*q
        y=543+96*(1-enter)+(66+859/2-ry-rh/2)*w/1440*q
        f=panel(im,'today',x,y,w,r,op=enter,kind='desk',r=27)
        focus(im,f([rx,ry,rw,rh]),t,1.63,2.61,sky,56,6)
        tap(im,*f()[:2],t,2.52,sky,(202,100))
        return im
    if t<7.09:
        im=bg('coal',t+58)
        q=out(t,2.54,3.3);a=ease(t,3.63,4.52);bye=ease(t,6.78,7.23)
        header(im,t,'Проведённый урок',op=1-bye)
        intext(im,'По плану',t,2.59,112,297,38,mist,620,1-bye)
        intext(im,'60 минут',t,2.7,110,398,96,mist,740,1-bye,mw=682)
        if a>0:line(im,112,411,112+round(453*a),396,coral,6)
        intext(im,'По факту',t,3.63,114,608,38,mint,620,1-bye)
        intext(im,'45 минут',t,3.74,107,744,130,milk,800,1-bye,mw=762)
        f=panel(im,'fact',1332+136*(1-q),561+85*(1-q)-65*bye,870+52*ease(t,2.8,6.31),op=q*(1-bye))
        focus(im,f([491,499,458,50]),t,4.72,6.28,mint,18,6)
        tap(im,*f()[:2],t,6.84,sky)
        return im
    if t<9.56:
        im=bg('jade',t+57)
        v=out(t,7.02,7.76)
        q=ease(t,9.23,9.64)
        intext(im,'К оплате за занятие',t,7.04,960,267,52,mist,620,1-q,.5)
        intext(im,'900 ₽',t,7.27,960,525,297,mint,800,1-q,.5,d=.93,dy=107)
        intext(im,'45 минут  ×  1 200 ₽ в час',t,7.59,960,815,55,milk,620,1-q,.5,mw=1310)
        return im
    if t<13.36:
        im=bg('ink',t+57)
        enter=out(t,9.43,10.05)
        # Match the instructor search to the card for this student.
        v=ease(t,10.14,10.57)
        if v<1:
            f=panel(im,'roster',960,537+142*(1-enter),1680+74*enter,(49,153,1341,661),op=enter*(1-v),kind='desk')
            tap(im,*f()[:2],t,10.12,mint,(-117,90))
        if v>0:
            s='blank' if t<10.47 else 'm' if t<10.71 else 'ma' if t<10.97 else 'max'
            name='search-'+s
            by=ease(t,12.97,13.43)
            heading(im,t,'Быстрый поиск',['Ученик','и его уроки'],111,405,98,sky,milk,1-by,10.18,839,sub='По имени, дате или времени')
            r=M[name]['items']['dialog[open]']
            w=799+18*ease(t,10.3,12.97)
            y=205+r[3]*w/1020
            f=panel(im,name,1382+151*(1-v)+121*by,y+(1-v)*85-67*ease(t,10.57,11.63),w,op=v*(1-by))
            if s=='max':
                focus(im,f(),t,11.32,12.98,sky,20,6)
                tap(im,*f()[:2],t,12.99,sky)
        return im
    im=bg('ink',t+57)
    v=out(t,13.23,14.18);by=ease(t,18.75,19.28)
    a=ease(t,15.78,16.49)
    heading(im,t,'Карточка ученика',['Задание','для семьи'],1019,320,77,mint,milk,(1-by)*(1-.72*a),13.3,792)
    intext(im,'Заметки',t,15.8,1018,685,77,milk,800,1-by)
    intext(im,'только для вас',t,15.89,1017,773,77,lilac,800,1-by,mw=789)
    # Reveal two separate privacy levels with their own focus colours.
    w=762+58*ease(t,13.48,17.92);r=(465,49,510,567)
    x=522-38*by;y=548+260*(1-v)-33*a
    f=panel(im,'card',x,y,w,r,op=v*(1-by),kind='desk',r=23)
    focus(im,f([491,355,458,70]),t,13.86,16.07,mint,21,5)
    focus(im,f([491,444,458,70]),t,16.01,18.74,lilac,21,5)
    tap(im,*f()[:2],t,18.73,sky,(110,63))
    return im


@memo(2)
def letterstops(i):
    b,e=[(1221,1243),(1244,1268)][i]
    pix=arr(shot('chat').crop((84,b*2,630,e*2)).convert('L'))
    blocked=(pix<215).any(axis=0).astype(np.int32)
    stops=[43.5]+[42+(p+q-1)*.25 for p,q in np.flatnonzero(np.diff(np.r_[1,blocked,1])).reshape(-1,2) if p>0 and q<len(blocked)]
    return b,e,stops
def families(t):
    if t<4.53:
        im=bg('ice',t+77)
        q=out(t,-.12,.86)
        k=ease(t,1.05,2.88)
        by=ease(t,4.23,4.67)
        logo(im,110,94,43,1-by,indigo,ink)
        x=1451+85*(1-q)-63*k
        y=628+194*(1-q)-84*k-49*by
        w=522+13*k
        phone(im,'student',x,y,w,t,163+664*k,3.8*(1-k),q*(1-by),783)
        heading(im,t,'Кабинет ученика',['Дневник','Максима'],y=354,z=105,accent=indigo,primary=ink,light=True,op=1-by,mw=830)
        if k<1:surface(im,'pencils',t,356+141*k,728+71*k,535,-4*(1-k),q*(1-k))
        if k>0:
            f=panel(im,'student',516-68*(1-k),762+64*(1-k),768+9*k,(16,1269,358,179),op=k*(1-by),kind='desk',r=20)
        return im
    if t<9.5:
        im=bg('ink',t+75)
        q=out(t,4.4,5.25)
        c=ease(t,5.81,6.17)
        ok=ease(t,7.11,7.47)
        progress=ease(t,7.5,8.17)
        x=485+142*(1-q)
        # Match the confirmation action to the new green state.
        if c<1:
            panel(im,'student',x,534+72*(1-q),702+18*q,(16,625,358,466),op=q*(1-c),r=22)
        if c>0:
            if ok<1:
                f=panel(im,'confirm',510,558+104*(1-c),830+13*c,op=c*(1-ok),r=23)
                tap(im,*f()[:2],t,7.14,sky,pointer=False)
            if ok>0:
                f=panel(im,'confirmed',494,559-219*progress,747+14*ok,(16,305,358,304),op=ok,r=23)
                focus(im,f([33,554,112,40]),t,7.23,8.56,mint,14,4)
        if progress>0:
            panel(im,'student',495,850+86*(1-progress),758,(16,1105,358,148),op=progress,r=22)
        val=1-ease(t,9.28,9.66)
        intext(im,'Кабинет ученика',t,4.44,1036,279,31,mist,620,val)
        for i,(tag,hit) in enumerate(zip(['Расписание','Подтверждение','Прогресс'],[4.47,6.23,7.75])):
            v=out(t,hit,hit+.66)
            if v<.001:continue
            co=[sky,milk,mint][i]
            intext(im,tag,t,hit,1028,435+i*128,82,co,740,val,mw=805,dy=50)
        return im
    if t<15.68:
        im=bg('pearl',t+73)
        q=out(t,9.39,10.48)
        s=ease(t,12.85,14.01)
        by=ease(t,15.25,15.91)
        logo(im,110,94,43,1-by,teal,ink)
        x=1395+213*(1-q)+36*s
        y=599+130*(1-q)-60*s
        phone(im,'family',x,y,482+24*q,t,142+575*s,-3+3*s,q*(1-by),786)
        if s>0:
            k=506/390
            focus(im,(x,y+(1172-717-393)*k,331*k,97*k),t,13.98,15.46,mint,16,5)
        if s<1:
            heading(im,t,'Кабинет родителя',['Как идут','занятия?'],x=111,y=347,z=97,accent=teal,primary=ink,light=True,op=(1-s)*(1-by),a=9.5)
            v=ease(t,11,11.74)
            surface(im,'bloom',t-9.25,349+145*v,741,594-158*v,-4+5*v,q*(1-v))
            intext(im,'Доступ подтверждает',t,11.23,114,664,44,ink,740,(1-s)*(1-by))
            intext(im,'преподаватель',t,11.36,114,738,44,teal,740,(1-s)*(1-by))
        if s>0:
            intext(im,'Посещаемость',t,12.91,111,316,89,teal,800,1-by,mw=902)
            intext(im,'и задания',t,13.04,111,418,89,ink,800,1-by)
            panel(im,'family',536,715+82*(1-s),837,(16,628,358,188),op=s*(1-by),kind='desk',r=17)
        return im
    im=bg('ice',t+72)
    q=out(t,15.45,16.49)
    heading(im,t,'Кабинет родителя',['Спросить','у Анны'],1032,373,102,indigo,ink,a=15.53,sub='Чат с преподавателем',light=True,mw=800)
    # Reveal the captured draft progressively. No message is sent.
    x=515-190*(1-q);y=546+56*(1-q)
    w=807+31*ease(t,15.68,19.2)
    reg=(16,1066,359,376)
    f=panel(im,'chat',x,y,w,reg,op=q,r=21,kind='flat')
    if t<18.27:
        for i,(start,end) in enumerate([(16.29,17.35),(17.35,18.19)]):
            prog=sat((t-start)/(end-start))
            if prog<1:
                b,e,stops=letterstops(i)
                left=stops[min(len(stops)-1,int(prog*len(stops)))]
                xx,yy,ww,hh=f([left,b,314-left,e-b])
                ImageDraw.Draw(im).rectangle((round(xx-ww*.5),round(yy-hh*.5),ceil(xx+ww*.5),ceil(yy+hh*.5)),fill='#ffffff')
    return im


def payoff(t):
    if t<4.37:
        im=bg('peach',t+89)
        intro=out(t,-.14,.72)
        a=ease(t,1.1,1.59)
        b=ease(t,3.98,4.52)
        if a<1:
            w=1780+53*intro
            f=panel(im,'debt',954,546+119*(1-intro),w,(46,157,1353,655),op=intro*(1-a),kind='desk')
            tap(im,*f()[:2],t,1.07,coral,(-152,94))
        if a>0:
            logo(im,110,94,43,a*(1-b),coral,milk)
            heading(im,t,'Учёт оплат',['Оплата','урока'],111,357,102,coral,milk,a*(1-b),1.08,823)
            intext(im,'900 ₽',t,1.98,105,734,157,milk,740,1-b,mw=768)
            f=panel(im,'pay',1408+123*(1-a),542+128*(1-a),743+15*ease(t,1.73,3.9),op=a*(1-b))
            focus(im,f([491,361,458,78]),t,1.66,3.55,coral,20)
            tap(im,*f()[:2],t,3.89,mint,(-130,90))
        return im
    if t<9.5:
        im=bg('ink',t+97)
        v=out(t,4.24,4.93)
        a=ease(t,6.61,7.14)
        z=ease(t,7.68,8.78)
        bye=ease(t,9.24,9.64)
        if a<1:
            intext(im,'К оплате',t,4.37,133,207,41,mist,620,1-a)
            intext(im,'600 ₽',t,4.41,125,373,188,coral,800,1-a)
            intext(im,'Авансы',t,4.64,1064,207,41,mist,620,1-a)
            intext(im,'900 ₽',t,4.72,1058,373,188,sky,800,1-a)
            panel(im,'balance',960,749+210*(1-v)+40*a,1644+41*v,(68,265,1304,246),op=v*(1-a),r=25)
        if a>0:
            y=617+81*(1-a)-103*z
            x=960-411*z
            w=1652+984*z
            intext(im,'Отчёт за декабрь',t,6.65,119,155-74*z,83,milk,740,1-z)
            intext(im,'Экспорт CSV',t,7.04,1794,156-74*z,46,mint,740,1-z,1)
            f=panel(im,'month',x,y,w,(49,411,1340,527),op=a*(1-bye),kind='desk')
            focus(im,f(),t,7.8,9.35,mint,45,7)
            tap(im,*f()[:2],t,9.18,sky,(-171,107))
        return im
    if t<14.04:
        im=bg('coal',t+99)
        leave=ease(t,13.4,14.18)
        intext(im,'Три роли. Четыре стиля.',t,9.47,960,112-101*leave,78,milk,740,1-leave,.5)
        for i,(tag,name,c) in enumerate(zip(['Мята','Ритм','Вечер','Стекло'],['mint','tempo','dusk','glass'],[mint,sky,coral,lilac])):
            start=9.51+i*.25
            q=out(t,start,start+.93)
            b=ease(t,13.27+(3-i)*.084,14.07+(3-i)*.028)
            off=(i-1.5)
            x=960+428*off+(1-q)*(off*47)
            y=586+584*(1-q)+469*b+13*sin((t-9.3)*1.6+i)
            angle=off*1.6+off*4*(1-q)-off*b*2
            phone(im,'look-'+name,x,y,340+q*7,t,103+47*ease(t,10.36,13.45),angle,q*(1-b),759)
            txt(im,tag,x,1007+(1-q)*65,34,c,740,q*(1-b),.5)
        return im
    im=bg('coal',t+99)
    q=out(t,13.96,14.70)
    k=out(t,14.35,15.72)
    x=1399+396*(1-k)
    y=540+89*(1-k)+13*sin(t*1.64)
    ly=328
    lay=im.copy()
    d=ImageDraw.Draw(lay)
    for i in range(3):
        off=((t-14)*.24+i/3)%1
        radius=299+194*off
        d.ellipse((1406-radius,534-radius,1406+radius,534+radius),outline=blend('#12222a','#488773',.39*sin(pi*off)),width=2)
    im=cross(im,lay,k)
    surface(im,'cat-happy',t-14.4,x,y,886+38*ease(t,14,19.1),-.6*cos(t*1.4),k)
    logo(im,112,ly+66*(1-q),165,q)
    intext(im,'Время между уроками',t,14.95,114,608,73,milk,740,1,0,882)
    intext(im,'теперь ваше.',t,16.56,109,745,117,mint,800,1,0,845)
    if t>18.91:im=cross(im,Image.new('RGB',(W,H),(4,7,9)),ease(t,18.91,19.26))
    return im

SCENES=[opening,registration,calendar,journal,families,payoff]
def frame(n):
    k=n//L
    return SCENES[k]((n%L)/FR)
def preview(times,folder='test'):
    path=P/folder;path.mkdir(exist_ok=True)
    st=time.time()
    for ts in times:
        n=int(round(float(ts)*FR));f=frame(n)
        f.save(path/(f'{n:04}.jpg'),quality=94,subsampling=0)
        print(f'{ts} {n:04}',end=' ')
    print('elapsed',time.time()-st)
def sequence(k,preset='veryfast',crf=16):
    path=P/'movie';path.mkdir(exist_ok=True)
    output=path/f'section-{k:02}.mp4'
    proc=sp.Popen(['ffmpeg','-hide_banner','-loglevel','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s','1920x1080','-r','30','-i','-','-filter_threads','1','-vf','scale=out_color_matrix=bt709:out_range=tv,format=yuv420p','-an','-c:v','libx264','-preset',preset,'-crf',str(crf),'-threads','2','-g','72','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-color_range','tv',str(output)],stdin=sp.PIPE)
    st=time.time()
    try:
        for i in range(L):
            fr=frame(k*L+i)
            proc.stdin.write(fr.tobytes())
            if i%96==95:print(k,i+1,round(time.time()-st,1),flush=True)
    finally:
        proc.stdin.close();err=proc.wait()
    assert err==0
    print('saved',output.name,output.stat().st_size)
if __name__=='__main__':
    if sys.argv[1]=='preview':preview(sys.argv[2:])
    if sys.argv[1]=='run':
        for k in sys.argv[2:]:sequence(int(k))

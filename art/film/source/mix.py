"""Пара. Сведение голоса и инструментальной фонограммы, дорожка субтитров."""
from pathlib import Path
import numpy as np
from scipy import signal
from scipy.ndimage import maximum_filter1d,gaussian_filter1d
from scipy.io import wavfile
import json
P=Path(__file__).resolve().parents[1]
A=P/'audio'
S=P/'source'
R=48000
one=round(19.2*R)
N=one*6
def read(n,l=one):
    r,y=wavfile.read(A/(n+'.wav'))
    sc=np.iinfo(y.dtype).max+1 if y.dtype.kind=='i' else 1
    y=y.astype(np.float32)/sc
    if y.ndim==1:y=y[:,None]
    if r!=R:y=signal.resample_poly(y,R,r,axis=0).astype('f')
    return np.pad(y[:l],[(0,max(0,l-len(y))),(0,0)])
def db(vol):
    return 20*np.log10(1e-8+np.abs(vol))
def rms(y):
    return np.sqrt(np.mean(y**2))
def gain(x):return 10**(x/20)
def voice(n):
    v=read(n).mean(axis=1)
    v=signal.sosfilt(signal.butter(2,76,'highpass',fs=R,output='sos'),v).astype('f')
    active=np.mean(v.reshape(-1,1200)**2,axis=1)
    v*=gain(-18.9-db(np.sqrt(active[active>1.e-4].mean())))
    return v

def envelope(y):
    # one value every 10 ms
    return np.sqrt(np.mean(y.reshape(-1,480)**2,axis=1))

def expand(e):
    return np.interp(np.arange(N),np.arange(len(e))*480+240,e).astype('f')

# Six edited dry speech stems, aligned to the picture before mixing.
v=np.concatenate([voice(f'ru{i:02}') for i in range(1,7)])
bed=read('piano',N)
# Soften prominent sibilants without filtering the entire recording.
bright=signal.sosfiltfilt(signal.butter(2,6100,'highpass',fs=R,output='sos'),v).astype('f')
hf=db(envelope(bright))
attenuation=gaussian_filter1d(np.clip((hf+30)*.42,0,3.8),.9)
v+=bright*expand(gain(-attenuation)-1)
e=db(envelope(v))
# Restrained compression and smooth anticipatory ducking.
compress=gaussian_filter1d(np.clip((maximum_filter1d(e,size=6)-(-15))*.48,0,7),2)
v*=expand(gain(-compress+1.60))
duck=gaussian_filter1d(maximum_filter1d(np.clip((e+46)/16,0,1),30,origin=-5),9)
be=db(envelope(bed.mean(axis=1)))
ratio=np.clip(-24.4-db(rms(bed)), -12, 21)
bed*=expand(gain(ratio-5.0*duck+np.clip((-19-gaussian_filter1d(be,80)-ratio)*.28,-2.5,2)))[:,None]
bed[:3000]*=np.linspace(0,1,3000)[:,None]
bed[-4800:]*=np.linspace(1,0,4800)[:,None]
total=bed+v[:,None]
lim=np.maximum(0,db(np.abs(total).reshape(-1,480*2).max(axis=1))+1.95)
total*=expand(gain(-gaussian_filter1d(maximum_filter1d(lim,8),1.25)))[:,None]
print('narration',round(db(rms(v)),2),'bed',round(db(rms(bed)),2),'total',round(db(rms(total)),2),'peak',round(db(abs(total).max()),2))
assert np.isfinite(total).all() and abs(total).max()<1
wavfile.write(P/'mix.wav',R,(total*32767).round().astype('<i2'))
words=json.loads((S/'words.json').read_text())
def tc(t):
    ms=round(t*1000)
    return f'00:{ms//60000:02d}:{ms//1000%60:02d},{ms%1000:03d}'
cues=json.loads((S/'subtitles.json').read_text())
assert ' '.join(v for group in cues for _,_,v in group).replace('\n',' ')==' '.join(v for group in words for _,_,v in group)
captions=[]
for i,lines in enumerate(cues):
    for j,(b,e,s) in enumerate(lines):
        start=i*19.2+b
        end=i*19.2+e
        assert 0<=b<e<=19.2 and (j==0 or b>=lines[j-1][1]) and '|' not in s
        captions.append(f'{len(captions)+1}\n{tc(start)} --> {tc(end)}\n{s}\n\n')
(P/'para.srt').write_text(''.join(captions).rstrip()+'\n')
chapters=['Сорок минут до урока','Страница репетитора и запись','Расписание и переносы','Урок и карточка ученика','Дневник и кабинет родителя','Оплаты и отчёт','Три роли и четыре стиля']
times=[0,19.2,38.4,57.6,76.8,96,105.6,115.2]
(P/'chapters.txt').write_text(';FFMETADATA1\ntitle=Пара — Время между уроками\nartist=Пара\n'+''.join(f'[CHAPTER]\nTIMEBASE=1/1000\nSTART={round(b*1000)}\nEND={round(e*1000)}\ntitle={s}\n' for s,b,e in zip(chapters,times,times[1:])))

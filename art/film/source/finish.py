from pathlib import Path
import subprocess as sp,sys,json,zipfile,hashlib,time,re,shutil
import cv2 as cv
from PIL import Image,ImageDraw
P=Path(__file__).resolve().parents[1]
def run(*a,timeout=500):
    return sp.run(list(map(str,a)),capture_output=True,check=True,timeout=timeout,text=True,cwd=P)
def read(p):
    return json.loads(run('ffprobe','-v','error','-show_format','-show_chapters','-show_streams','-of','json',p).stdout)
def ff(*opts):
    try:return run('ffmpeg','-hide_banner','-y',*opts)
    except sp.CalledProcessError as e:print(e.stderr[-720:]);raise
def check(p):
    v=read(p)
    assert v['streams'][0]['codec_name']=='h264' and int(v['streams'][0]['nb_frames'])==576
    return True
def build():
    cuts=[P/f'movie/section-{i:02}.mp4' for i in range(6)]
    for p in cuts:assert check(p)
    print('chapters checked',len(cuts),sum(p.stat().st_size for p in cuts))
    (P/'sections.txt').write_text(''.join(f"file '{p}'\n" for p in cuts))
    ff('-loglevel','warning','-f','concat','-safe','0','-i','sections.txt','-i','mix.wav','-f','srt','-i','para.srt','-f','ffmetadata','-i','chapters.txt',
       '-map','0:v:0','-map','1:a:0','-map','2:s:0','-map_metadata','3','-map_chapters','3',
       '-c:v','copy','-c:a','aac','-b:a','224k','-c:s','mov_text','-metadata:s:s:0','language=rus','-metadata:s:s:0','handler_name=Русские субтитры','-metadata:s:a:0','language=rus','-metadata:s:a:0','handler_name=Пара · Русская озвучка','-disposition:s:0','0','-movflags','+faststart','para.mp4')
    print('mp4', (P/'para.mp4').stat().st_size)
def verify():
    res=read('para.mp4')
    vid,au,su=res['streams'][:3]
    assert (vid['width'],vid['height'],vid['pix_fmt'])==(1920,1080,'yuv420p')
    assert int(vid['nb_frames'])==3456 and vid['avg_frame_rate']=='30/1'
    assert au['codec_name']=='aac' and au['channels']==2 and au['sample_rate']=='48000'
    assert su['codec_name']=='mov_text' and su['tags']['language']=='rus'
    assert abs(float(vid['duration'])-115.2)<.01 and abs(float(au['duration'])-115.2)<.04 and len(res['chapters'])==7
    print('tracks',[(s['codec_name'],s['duration'],s.get('nb_frames')) for s in res['streams']],len(res['chapters']))
    ff('-loglevel','error','-i','para.mp4','-map','0:s:0','check.srt','-map','0:a:0','-ac','1','-ar','16000','check.wav')
    def srt(name):
        return ' '.join(s for s in (P/name).read_text().splitlines() if s and not s[0].isdigit())
    assert srt('check.srt')==srt('para.srt')
    print('captions OK')
    loud=ff('-i','para.mp4','-map','0:a:0','-af','ebur128=peak=true:framelog=verbose','-f','null','-').stderr.split('Summary:')[-1]
    print('audio',re.sub(r'\s+',' ',loud.strip())[:400])
    print('decoding 3456 frames')
    decode=ff('-nostats','-xerror','-threads','2','-i','para.mp4','-map','0:v:0','-vf','scale=480:270,blackdetect=d=0.16:pix_th=0.021:pic_th=0.96,freezedetect=n=-60dB:d=1.5','-an','-f','null','-').stderr
    print('decode',decode.split('frame=')[-1][-300:])
    print('checks',[s for s in decode.splitlines() if 'black_start' in s or 'freeze_' in s or 'error' in s][:14])
    print('SHA256',hashlib.sha256((P/'para.mp4').read_bytes()).hexdigest())
    (P/'verification.json').write_text(json.dumps(res,ensure_ascii=False,indent=1))
    cv.setNumThreads(1)
    clip=cv.VideoCapture(str(P/'para.mp4'))
    for tag,n in [('cover',3431),('style',3261),('beginning',84),('roles',535)]:
        clip.set(cv.CAP_PROP_POS_FRAMES,n)
        ok,pic=clip.read();assert ok
        cv.imwrite(str(P/(tag+'.jpg')),pic,[cv.IMWRITE_JPEG_QUALITY,96])
    clip.release()
    print('checked poster')
def pack():
    with zipfile.ZipFile(P/'deliver.zip','w',zipfile.ZIP_STORED) as z:
        for name in ['para.mp4','para.srt','cover.jpg','style.jpg','roles.jpg','check.wav','verification.json']:
            z.write(P/name,name)
    print('archive',hashlib.sha256((P/'deliver.zip').read_bytes()).hexdigest(),(P/'deliver.zip').stat().st_size)
if __name__=='__main__':
    build();verify();pack()

from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.pens.recordingPen import DecomposingRecordingPen
from pathlib import Path
from PIL import Image,ImageSequence
from collections import Counter
import json
P=Path(__file__).resolve().parents[1]
F=P/'fonts'
F.mkdir(exist_ok=True)
def getfont(name,weight):
    path=P/f'app/node_modules/@fontsource-variable/manrope/files/manrope-{name}-wght-normal.woff2'
    a=TTFont(path)
    instantiateVariableFont(a,{'wght':weight},inplace=True)
    a.flavor=None
    return a
for weight in (500,620,740,800):
    a=getfont('cyrillic',weight)
    for name in ('latin','latin-ext','cyrillic-ext'):
        f=getfont(name,weight)
        lookup=f.getGlyphSet()
        cmap=a.getBestCmap()
        for u,g in f.getBestCmap().items():
            if u in cmap or u>65535:continue
            rec=DecomposingRecordingPen(lookup)
            lookup[g].draw(rec)
            pen=TTGlyphPen(None)
            rec.replay(pen)
            n='U_'+str(u)
            a['glyf'][n]=pen.glyph()
            a['hmtx'][n]=f['hmtx'][g]
            for t in a['cmap'].tables:
                if t.isUnicode() and t.format in (4,12):t.cmap[u]=n
    print(weight,len(a.getBestCmap()),''.join(c for c in 'АЗя,.?ё•₽№/»—–›«1234:%+×−→' if ord(c) not in a.getBestCmap()))
    a['maxp'].numGlyphs=len(a.getGlyphOrder())
    a.save(F/f'{weight}.ttf')
for f in sorted((P/'app/public').glob('*-live.webp')):
    im=Image.open(f)
    print(f.name,im.size,im.n_frames,im.getbbox())
meta={}
for f in sorted((P/'shots').glob('meta-*.json')):
    meta.update(json.loads(f.read_text()))
(P/'shots/all.json').write_text(json.dumps(meta))
print('shots',len(meta))

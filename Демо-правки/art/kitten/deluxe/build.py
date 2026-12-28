from pathlib import Path
src=Path('kitten.py').read_text()
src=src.replace(' shape(head,glint',' if j<0:shape(head,glint').replace('def key(o):',Path('deluxe/details.py').read_text()+'\ndef key(o):').replace("schoolcat.blend","deluxe/finish.blend").replace('samples=6','samples=12').replace('resolution_x=560','resolution_x=784').replace('resolution_y=400','resolution_y=560').replace('Walk final','Finish')
Path('deluxe/kitten.py').write_text(src)

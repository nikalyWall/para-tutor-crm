"""Pack the three Blender shots inside the Colab T4 runtime, without pip.

Run alongside motion.py and its final/ directory. The web versions are
transparent animated WebP files. The original renders stay untouched.
"""
import hashlib
import json
from pathlib import Path
from zipfile import ZipFile, ZIP_STORED

import numpy as np
from PIL import Image, ImageSequence
import torch

HERE = Path(__file__).resolve().parent
FRAMES = HERE / "final"
OUTPUT = HERE / "kitten-results"
OUTPUT.mkdir(exist_ok=True)
MOODS = ("offline", "curious", "happy")
PROOF = json.loads((FRAMES/"pose-checks.json").read_text())
N, FPS = PROOF["frames"], PROOF["fps"]
assert N == 56 and FPS == 20
assert "T4" in torch.cuda.get_device_name(0) and "Tesla T4" in PROOF["optix"]
WIDTHS = (56, 64, 72, 80, 88, 96, 108, 116, 124, 132, 144, 160, 180, 200,
          224, 240, 288, 320, 360, 400, 480, 512, 576, 640)


def digest(path):
    with path.open('rb') as f:
        return hashlib.file_digest(f, 'sha256').hexdigest()


def inspect_frames(decoded):
    """Measure transparency and verify actual motion on the decoded final files."""
    t = torch.as_tensor(np.stack([np.asarray(img) for img in decoded]), device='cuda')
    alpha = t[:, :, :, 3].unsqueeze(1).float()/255.
    width, height = decoded[0].size
    margins = []
    for mask in alpha[:, 0]:
        y,x = torch.where(mask > .1)
        margins.append([int(x.min()), int(y.min()), width-1-int(x.max()), height-1-int(y.max())])
    worst = 0.
    for w in WIDTHS:
        a = torch.nn.functional.interpolate(alpha, size=(round(w*.8), w), mode='area')
        edge = torch.cat([a[:,:,0,:],a[:,:,-1,:],a[:,:,:,0],a[:,:,:,-1]],dim=2)
        worst = max(worst, float(edge.max()))
        assert (a.amax(dim=(2,3)) > .99).all(), w
    assert worst < .05, ('edge',worst, np.min(margins,axis=0))
    # Composite on white before measuring movement to ignore invisible RGB values.
    rgb = t[:, :, :, :3].float().permute(0,3,1,2)
    opaque = (255-rgb)*alpha
    delta = (opaque-opaque[0]).abs().mean(dim=(1,2,3))
    assert delta.max() > 2 and delta[-1] < 2, (float(delta.max()), float(delta[-1]))
    return dict(minimum_margins_ltrb=np.min(margins,axis=0).tolist(),
                max_edge_alpha=round(worst,6), peak_difference=round(float(delta.max()),3),
                end_difference=round(float(delta[-1]),3), sizes_checked=len(WIDTHS)*len(decoded))


def encode(name):
    source = [FRAMES / f"{name}-{f:02d}.png" for f in range(1, N+1)]
    pictures = []
    for path in source:
        with Image.open(path) as im:
            assert im.mode=='RGBA' and im.size==(480,384)
            pictures.append(im.resize((320,256), Image.Resampling.LANCZOS))
    out = OUTPUT / f"cat-{name}-live.webp"
    pictures[0].save(out, 'WEBP', save_all=True, append_images=pictures[1:],
                     duration=1000//FPS, loop=1, quality=82, method=5,
                     background=(0,0,0,0), allow_mixed=False)
    with Image.open(out) as web:
        assert web.n_frames == N and web.info['loop'] == 1
        decoded = [im.convert("RGBA") for im in ImageSequence.Iterator(web)]
    metrics = inspect_frames(decoded)
    archive = OUTPUT / f"para-motion-{name}.zip"
    with ZipFile(archive,'w',compression=ZIP_STORED) as z:
        for path in source:
            z.write(path, path.name)
    metrics.update(file=out.name, sha256=digest(out), bytes=out.stat().st_size,
                   frames=archive.name, frames_sha256=digest(archive))
    print(name, metrics, flush=True)
    return metrics


if __name__ == '__main__':
    results = dict(blender=PROOF['blender'], renderer='Cycles OptiX',
                   gpu=torch.cuda.get_device_name(0), fps=FPS, frames_per_clip=N,
                   width=320, height=256, plays=1, checked_widths=WIDTHS,
                   clips={name:encode(name) for name in MOODS})
    quality = OUTPUT / 'motion-checks.json'
    quality.write_text(json.dumps(results,indent=2)+'\n')
    with ZipFile(OUTPUT/'para-motion-site.zip','w',compression=ZIP_STORED) as z:
        for path in [quality, *sorted(OUTPUT.glob('cat-*-live.webp'))]:
            z.write(path, path.name)
    print('PARA MOTION OK', len(WIDTHS)*len(MOODS)*N, 'checks', flush=True)

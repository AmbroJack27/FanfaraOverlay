"""Fanfara illustrated guide: PNG screenshots -> 1280x800 .webp (the panel is put over a game-like picture)."""
import json, os, sys
from PIL import Image
c = json.load(open(sys.argv[1]))
W, H, PW = c['W'], c['H'], c['PW']
bg = Image.open(c['bg']).convert('RGBA').resize((W, H), Image.LANCZOS)
for it in c['items']:
    im = Image.open(it['png']).convert('RGBA')
    if it['panel']:
        base = bg.copy(); base.alpha_composite(im, (W - PW, 0)); im = base
    os.makedirs(os.path.dirname(it['dst']), exist_ok=True)
    im.convert('RGB').resize((1280, 800), Image.LANCZOS).save(it['dst'], quality=80, method=6)
print('converted', len(c['items']))

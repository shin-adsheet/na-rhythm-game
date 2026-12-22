"""結果画面の「どこまで出世したか」の丸い絵 s{n}t.webp（112×112）を作る"""
import os
from PIL import Image
D = os.path.dirname(os.path.abspath(__file__)) + '/../../public/stage/'
for f in sorted(os.listdir(D)):
    n = f[:-6]
    if not f.endswith('l.webp') or n.startswith('e_'): continue
    im = Image.open(D + f).convert('RGB'); w, h = im.size
    if n[0] == 's' and n[1:].isdigit():
        k = int(n[1:]); s = int(h * .72); cx = int(w * (.36 if k == 0 else .5)); cy = int(h * (.5 if k < 2 else .45))
        im.crop((cx - s // 2, cy - s // 2, cx + s // 2, cy + s // 2)).resize((112, 112), Image.LANCZOS).save(f'{D}{n}t.webp', quality=80)

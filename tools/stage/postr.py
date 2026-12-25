"""してみた動画の背景の仕上げ：public/rh/bg/名前.webp（キャラが主役なので、すこしだけ落ち着かせる）"""
import os, sys; HERE=os.path.dirname(os.path.abspath(__file__))+'/'; sys.path.insert(0,HERE)
from post import post
OUT=sys.argv[2] if len(sys.argv)>2 else HERE+'../../public/rh/bg/'; SRC=sys.argv[1] if len(sys.argv)>1 else HERE+'out/'; os.makedirs(OUT,exist_ok=True)
for n in 'milk click juggle count band puddle march'.split():
    f=f'{SRC}{n}.png'
    if os.path.exists(f): post(f,f'{OUT}{n}.webp',(820,738),q=80,**(dict(bloom=.4,vig=.2) if n in('click','band') else dict(bloom=.2,vig=.14,con=1.1) if n=='puddle' else dict(bloom=.14,vig=.12,con=1.2)))

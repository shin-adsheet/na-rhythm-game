#!/bin/bash
# ステージ・エンディングの背景を焼いて public/stage に、してみた動画の背景を public/rh/bg に入れる
#   pip install bpy opencv-python-headless pillow numpy（bpy は Python のバージョンに合うもの）
#   このフォルダに mochiy.ttf（Google Fonts の Mochiy Pop One）を置く
#   bash tools/stage/build.sh               … 全部（CPU だけだと 2 時間半くらい）
#   bash tools/stage/build.sh s3 heaven     … 選んだものだけ
#   bash tools/stage/build.sh milk band     … してみた動画の背景（1 枚 2 分くらい。カメラは public/rh/play.js の CAM と同じにしておく）
cd "$(dirname "$0")"; mkdir -p out; [ -f led_a.png ] || python3 tex.py
ALL="s0 s1 s2 s3 s4 s5 city citynight alley heaven palace park arcade mirror clock nafy"
RH="milk click juggle count band puddle march"
for s in ${@:-$ALL $RH}; do
  case " $RH " in *" $s "*) python3 scenes_r.py $s 1.0 32 out/$s.png && python3 postr.py && echo $s; continue;; esac
  for a in p l; do
    case $s in s[0-5]) f=scenes.py; sc=.84; n=40;; *) f=scenes_e.py; sc=.7; n=26;; esac
    [ $a = p ] && size="720 1557" || size="1600 900"
    python3 $f $s $a $sc $n out/$s$a.png && python3 post.py out/$s$a.png ../../public/stage/$s$a.webp $size && echo $s$a
  done
done
python3 thumbs.py

import sys, math, random
import os; HERE=os.path.dirname(os.path.abspath(__file__))+'/'; sys.path.insert(0,HERE)
from kit import *
import kit
T=HERE
NEON=['#ff4fa3','#a24bff','#3fd8ff','#ffd24a']

def room_shell(P,W,D,H,wall,floor,ceil,back=0.0):
    """奥の壁 y=0、手前は y=-D。W 幅・H 高さ"""
    box(0,.06,0,W+.3,.12,H,mat(wall,.85),0); box(-W/2-.06,-D/2,0,.12,D+.2,H,mat(wall,.85),0); box(W/2+.06,-D/2,0,.12,D+.2,H,mat(wall,.85),0)
    box(0,-D/2,-.12,W+.3,D+.4,.12,mat(floor,.7),0); box(0,-D/2,H,W+.3,D+.4,.1,mat(ceil,.9),0)
    for x0,x1,y in ((-W/2,W/2,-.02),): box((x0+x1)/2,y,0,x1-x0,.03,.09,mat('#5b4638',.6),.008)

def window(x,z,w,h,frame='#e8e0f4'):
    quad([(x-w/2,-.012,z-h/2),(x+w/2,-.012,z-h/2),(x+w/2,-.012,z+h/2),(x-w/2,-.012,z+h/2)],imgmat(T+'city.png',emit=1.7))
    m=mat(frame,.5)
    for dx in(-w/2,0,w/2): box(x+dx,-.04,z-h/2,.05,.07,h,m,.008)
    for dz in(-h/2,0,h/2): box(x,-.04,z+dz-.025,w+.05,.07,.05,m,.008)
    box(x,-.09,z-h/2-.06,w+.24,.18,.05,m,.01)

def curtain(x,z0,h,w,col,n=7):
    for i in range(n):
        t=i/(n-1); cyl((x-w/2+w*t,-.11-.03*math.sin(i*2.2),z0),(x-w/2+w*t,-.09-.02*math.sin(i*2.2+1),z0+h),w/n*.62,mat(col,.9),14)

def s0(P):
    """四畳半の部屋（底辺）"""
    W=3.7 if P else 8.2; D=5.2; H=3.05
    room_shell(P,W,D,H,'#6d5fa0','#7d8a55','#54497f')
    # 畳
    nx=2 if P else 5; tw=W/nx
    for i in range(nx):
        for j in range(3):
            y=-.02-D/3*(j+.5); x=-W/2+tw*(i+.5)
            box(x,y,.0,tw-.02,D/3-.02,.02,mat('#8f9a5c' if (i+j)%2 else '#99a466',.85),.004)
            for s in(-1,1): box(x+s*(tw/2-.05),y,.005,.07,D/3-.02,.02,mat('#2f4a3c',.7),.002)
    wx=-.72 if P else -1.9
    window(wx,1.95,1.35,1.25); curtain(wx-.86,1.18,1.5,.34,'#d97fb6'); curtain(wx+.86,1.18,1.5,.34,'#d97fb6'); cyl((wx-1.1,-.12,2.7),(wx+1.1,-.12,2.7),.018,mat('#c9a15a',.4,.8))
    # 机と古いパソコン
    dx=.95 if P else .7
    kenney('desk',dx,-.42,0,2.0,0); kenney('televisionVintage',dx+.1,-.36,.76,1.5,0,pal={'metal':'#4a4760','_defaultMat':'#5b5778'})
    quad([(dx-.2,-.572,.835),(dx+.24,-.572,.835),(dx+.24,-.572,1.13),(dx-.2,-.572,1.13)],imgmat(T+'scr0.png',emit=5.5,extend='EXTEND'))
    area(dx+.02,-.62,1.0,.45,.32,16,'#9fb4ff',target=(dx-.5,-3,.6)); kenney('chairDesk',dx-.12,-1.12,0,1.75,200,pal={'carpet':'#e2619a','purpleLight':'#e2619a'}); kenney('mug',dx-.52,-.55,.76,.34,20); kenney('radio',dx+.62,-.3,.76,.6,-14) if not P else None
    quad([(dx-.25,-.012,1.72),(dx+.31,-.012,1.72),(dx+.31,-.012,2.5),(dx-.25,-.012,2.5)],imgmat(T+'p_goal.png',rough=.6))
    # 段ボール・本・ごみ箱
    kenney('cardboardBoxClosed',-W/2+.42,-.5,0,2.1,8,pal={'_defaultMat':'#c69a63'}); kenney('cardboardBoxClosed',-W/2+.36,-.46,.6,1.6,-14); kenney('cardboardBoxOpen',-W/2+.5,-1.35,0,2.0,28)
    kenney('books',-W/2+.98,-.4,0,2.4,10); kenney('books',-W/2+.96,-.38,.24,2.2,-20); kenney('trashcan',W/2-.34,-1.35,0,.85,0)
    if not P:
        kenney('bedSingle',3.1,-1.35,0,2.0,180,pal={'carpet':'#8f7bd6'}); kenney('bookcaseOpen',-.35,-.3,0,2.2,0); kenney('books',-.35,-.3,1.95,2.2,0); kenney('lampRoundFloor',2.1,-.4,0,2.2,0,emit={'lamp':4}); point(2.1,-.6,1.75,22,'#ffce8a',.15)
        quad([(3.0,-.012,1.6),(3.7,-.012,1.6),(3.7,-.012,2.55),(3.0,-.012,2.55)],imgmat(T+'p_na.png',rough=.6))
        for bz in(.12,.76,1.38): kenney('books',-.5+.12*bz,-.3,bz,1.9,int(bz*90)%30-10,pal={'_defaultMat':random.choice(['#e2619a','#5fa8e0','#ffcf5a'])})
        kenney('plantSmall1',-.12,-.3,1.38,2.2)
    # 裸電球とイルミネーション
    lx=.15; cyl((lx,-1.5,2.45),(lx,-1.5,H),.008,mat('#222233')); cyl((lx,-1.5,2.4),(lx,-1.5,2.5),.035,mat('#2c2a3a',.4)); sph(lx,-1.5,2.33,.085,mat('#fff3d0',emit=26,ecol='#ffcf87')); point(lx,-1.5,2.25,62,'#ffc27a',.1)
    n=17 if P else 34
    for i in range(n):
        t=i/(n-1); x=-W/2+.05+(W-.1)*t; z=2.86-.13*abs(math.sin(t*math.pi*(3 if P else 7))); sph(x,-.07,z,.026,glow(NEON[i%4],22),2)
        if i: cyl(prev,(x,-.07,z+.02),.005,mat('#1b1830'),6)
        prev=(x,-.07,z+.02)
    area(wx,-.25,2.0,1.2,1.1,34,'#8fa6ff',target=(wx+.6,-4,0)); area(0,-4.6,2.7,2.5,.8,26,'#c08bff',target=(0,-1,.8))
    world('#2a2150',.35)
    return dict(cam=((0,-D+.35 if P else -D-1.7,1.42),78 if P else 41,.585 if P else .6),exposure=.25)


def glow(col,power=12):
    """色の残る光（強すぎると白く飛ぶので、見た目の明るさはおさえる。にじみは仕上げの post.py）"""
    return mat('#000000',emit=max(.9,min(power,24)*.17),ecol=col)
def strip(p0,p1,col,power=12,r=.018): return cyl(p0,p1,r,glow(col,power),10)
def hexa(x,y,z,R,col,power=6):
    vs=[(x+R*math.cos(math.pi/6+k*math.pi/3),y,z+R*math.sin(math.pi/6+k*math.pi/3)) for k in range(6)]
    me=bpy.data.meshes.new('h'); me.from_pydata(vs+[(a,b-.05,c) for a,b,c in vs],[],[tuple(reversed(range(6,12)))]+[(k,(k+1)%6,(k+1)%6+6,k+6) for k in range(6)]); link(bpy.data.objects.new('h',me),glow(col,power))

def s1(P):
    """ゲーミング部屋（登録者 1000 人）"""
    W=3.7 if P else 8.2; D=5.2; H=3.05
    room_shell(P,W,D,H,'#2b2f63','#3a2a4a','#1d1f45')
    n=int(W/.42)
    for i in range(n):      # 床板
        x=-W/2+W/n*(i+.5); box(x,-D/2,0,W/n-.012,D,.012,mat(['#6a4a72','#5e4168','#734f7a'][i%3],.35),.003)
    # 天井と床の光るライン
    for z,c in((H-.06,'#ff3fa8'),(.1,'#2fd8ff')):
        strip((-W/2,-.05,z),(W/2,-.05,z),c,16); strip((-W/2+.04,-.05,z),(-W/2+.04,-D,z),c,12); strip((W/2-.04,-.05,z),(W/2-.04,-D,z),c,12)
    area(0,-.4,H-.15,W*.8,.3,95 if P else 170,'#ff4fb0',target=(0,-.25,0)); area(0,-.5,.2,W*.8,.3,46 if P else 90,'#2fd8ff',target=(0,-.1,3)); area(0,-3.2,H-.12,W*.7,.6,40 if P else 90,'#8f6bff',target=(0,-2.4,0))
    dx=.55 if P else .3
    kenney('desk',dx,-.42,0,2.2,180,pal={'wood':'#23243f','woodDark':'#1a1b32'}); kenney('desk',dx+1.3,-.42,0,2.2,180,pal={'wood':'#23243f','woodDark':'#1a1b32'}) if not P else None
    top=.84
    def monitor(x,z,w,h,tex,rz=0,p=5):
        R=Euler((0,0,math.radians(rz))).to_matrix(); c=Vector((x,-.36,z+h/2))
        box(x,-.36,z-.03,w+.06,.05,h+.06,mat('#0f1020',.4),.012,rot=(0,0,math.radians(rz)))
        q=[c+R@Vector((a*w/2,-.03,b*h/2)) for a,b in((-1,-1),(1,-1),(1,1),(-1,1))]; quad([tuple(v) for v in q],imgmat(T+tex,emit=p,extend='EXTEND'))
        cyl((x,-.34,top),(x,-.34,z),.025,mat('#0f1020',.4)); box(x,-.36,top,.26,.18,.015,mat('#0f1020',.4),.005)
    monitor(dx-.08,top+.13,.86,.49,'scr1.png'); 
    if not P: monitor(dx+1.0,top+.13,.8,.46,'led_side_w.png',-8,3)
    area(dx,-.6,1.2,.8,.5,20,'#b69cff',target=(dx,-4,.4))
    kenney('chairDesk',dx-.1,-1.15,0,1.85,196,pal={'carpet':'#f4f4ff','metalMedium':'#ff4fa3'})
    tx=dx+.68 if P else dx+2.3      # パソコン本体
    box(tx,-.4,top if P else 0,.24,.44,.5,mat('#0e0f1c',.3),.015); quad([(tx-.09,-.625,top+.05 if P else .05),(tx+.09,-.625,top+.05 if P else .05),(tx+.09,-.625,top+.45 if P else .45),(tx-.09,-.625,top+.45 if P else .45)],mat('#1c1440',.2,emit=.4,ecol='#a24bff'))
    for k in range(3): torus(tx,-.63,(top if P else 0)+.12+.13*k,.05,.009,glow(NEON[k],18),rot=(math.pi/2,0,0),seg=28)
    # 六角のライトとネオン
    hx=-.98 if P else -2.9
    for (a,b,c) in((0,0,0),(1,0,1),(.5,.87,2),(1.5,.87,0),(0,1.74,1),(1,1.74,2),(2,0,2) if not P else (0,0,0)):
        hexa(hx+a*.36,-.02,1.35+b*.36,.19,NEON[c],4.5)
    neon('な',.78 if P else 1.05,-.09,2.3,.78 if P else .95,'#ff3fa8',22,.02); point(.78 if P else 1.05,-.4,2.3,18,'#ff4fb0',.2)
    # 棚と「な」の置き物・銅の盾
    if not P:
        kenney('bookcaseOpen',-1.25,-.3,0,2.3,0,pal={'wood':'#2a2c50'})
        for z in(.12,.78,1.44): kenney('books',-1.4,-.3,z,1.8,0); text('な',-1.05,-.42,z+.17,.3,mat(NEON[int(z*3)%3],.3),.05)
        kenney('loungeSofa',-3.0,-.75,0,2.0,0,pal={'carpet':'#7a5bd0','_defaultMat':'#7a5bd0'}); kenney('pillow',-3.4,-.95,.62,1.4,10,pal={'carpet':'#ff7fc0'}); kenney('lampRoundFloor',3.6,-.4,0,2.2,0,emit={'lamp':4},pal={'lamp':'#ffc0e6'}); point(3.6,-.6,1.75,20,'#ff9fdc',.15)
        quad([(2.5,-.012,1.55),(3.15,-.012,1.55),(3.15,-.012,2.45),(2.5,-.012,2.45)],imgmat(T+'p_live.png',rough=.5))
    # リングライト
    rx=-W/2+.55 if P else -W/2+1.0
    cyl((rx,-1.5,0),(rx,-1.5,1.25),.014,mat('#15162a',.4)); torus(rx,-1.5,1.47,.21,.026,glow('#fff0e0',11),rot=(math.pi/2-.12,0,.35),seg=48); point(rx+.1,-1.7,1.45,16,'#fff0e4',.2)
    for a in range(3): cyl((rx,-1.5,.3),(rx+.26*math.cos(a*2.1+.5),-1.5+.26*math.sin(a*2.1+.5),0),.01,mat('#15162a',.4))
    kenney('rugRounded',0,-2.4,.012,1.7,0,pal={'carpet':'#6b58c8','carpetWhite':'#c9b9ff','carpetDarker':'#4d3ea0'})
    area(0,-4.8,2.7,3,.8,22,'#b48bff',target=(0,-1,.6)); world('#1a1b45',.35)
    return dict(cam=((0,-D+.35 if P else -D-1.7,1.42),78 if P else 41,.585 if P else .6),exposure=.2)

def drums(x,y,z,s=1,shell='#d0397f'):
    ch=mat('#c8ccda',.2,.9); sh=mat(shell,.3,coat=.6); sk=mat('#f2efe6',.5); gold=mat('#e0b050',.25,.95)
    cyl((x,y-.28*s,z+.33*s),(x,y+.2*s,z+.33*s),.33*s,sh,40); cyl((x,y-.29*s,z+.33*s),(x,y-.284*s,z+.33*s),.315*s,sk,40); text('な',x,y-.3*s,z+.33*s,.34*s,mat('#ff4fa3',.4),.005)
    for dx,dy,dz,r,h in((-.24,-.05,.72,.16,.18),(.24,-.05,.72,.17,.19),(.62,-.1,.32,.22,.32),(-.6,-.12,.5,.19,.13)): cyl((x+dx*s,y+dy*s,z+dz*s),(x+dx*s,y+dy*s-.03*s,z+(dz+h)*s),r*s,sh,32); cyl((x+dx*s,y+dy*s-.03*s,z+(dz+h)*s),(x+dx*s,y+dy*s-.032*s,z+(dz+h+.008)*s),r*.97*s,sk,32)
    for dx,dy,dz,r in((-.72,.1,1.15,.27),(.74,.1,1.25,.3),(-.95,-.1,.86,.2)): cyl((x+dx*s,y+dy*s,z),(x+dx*s,y+dy*s,z+dz*s),.012*s,ch,8); cyl((x+dx*s,y+dy*s,z+dz*s),(x+dx*s,y+dy*s-.02*s,z+(dz+.03)*s),r*s,gold,40,r2=.03*s)
def micstand(x,y,z=0,h=1.35):
    m=mat('#20222e',.3,.7); cyl((x,y,z),(x,y,z+.03),.15,m,28); cyl((x,y,z),(x,y,z+h),.013,m,10); cyl((x,y,z+h),(x,y-.13,z+h+.06),.02,m,12); sph(x,y-.16,z+h+.075,.037,mat('#b7bccb',.35,.8))

def s2(P):
    """ライブハウス（1 万人）"""
    W=5.2 if P else 11; H=5.2; D=9
    # れんがの壁
    random.seed(3); wall=[mat(c,.85) for c in('#4a2c4e','#53325a','#3f2547','#5b3860')]
    box(0,.2,0,W+.6,.2,H,mat('#1c1026',.95),0); bw,bh=.44,.17
    for r in range(int(H/bh)):
        for k in range(int(W/bw)+2):
            box(-W/2+(k-.5*(r%2))*bw,.09,r*bh,bw-.022,.06+.02*random.random(),bh-.022,random.choice(wall),.012,seg=1)
    for sx in(-1,1): box(sx*(W/2+.1),-D/2,0,.2,D,H,mat('#22142f',.9),0)
    # 舞台の床
    n=int(W/.3)
    for i in range(n): box(-W/2+W/n*(i+.5),-D/2,-.1,W/n-.01,D,.1,mat(['#5a3340','#4e2c39','#643a48'][i%3],.28),.004,seg=1)
    box(0,-1.0,0,2.7 if P else 3.4,1.8,.32,mat('#17131f',.5),.02); strip((-1.35 if P else -1.7,-1.92,.3),(1.35 if P else 1.7,-1.92,.3),'#ff4fa3',14,.014)
    drums(0,-1.05,.32,1.05)
    # ネオンの看板
    torus(0,-.02,2.72,.86,.026,glow('#2fd8ff',20),rot=(math.pi/2,0,0),seg=90); neon('な',0,-.03,2.7,1.3,'#ff3fa8',24,.026); point(0,-.5,2.7,60,'#ff5fb4',.4)
    # アンプの壁
    for sx in(-1,1):
        for k in range(1 if P else 3):
            x=sx*(1.98+k*1.0)
            for j in range(2): speaker(x,-.62,j*.92,.86,.88,.42,0,1)
            box(x,-.62,1.84,.86,.36,.28,mat('#1a1b26',.5),.02); box(x,-.81,1.9,.74,.02,.13,mat('#c9a15a',.3,.7),.004); [cyl((x-.26+q*.1,-.82,1.96),(x-.26+q*.1,-.845,1.96),.018,mat('#f3ead2',.4),10) for q in range(6)]; sph(x+.32,-.835,1.96,.013,glow('#ff3040',30),2)
    for sx in(-1,1): speaker(sx*(1.5 if P else 2.6),-4.1,0,.62,.36,.44,180+sx*14,1)
    micstand(-1.15 if P else -1.5,-2.7); micstand(1.15 if P else 1.7,-2.5,h=1.25)
    # トラスと灯り
    for y,z in((-1.6,4.25),(-3.6,4.55)):
        truss((-W/2,y,z),(W/2,y,z),.28); m=5 if P else 9
        for i in range(m):
            x=-W/2+W*(i+.5)/m; c=NEON[(i+int(-y))%4]; par(x,y,z-.3,(x*.35+(1 if i%2 else -1)*.9,y+.2,0),c,120,1.15,beam=3.6,bw=.17,bs=.5 if y>-2 else .34)
    area(0,-7,4.5,4,1,70,'#c9a0ff',target=(0,-1,1)); area(0,-6,.3,4,.5,30,'#ff7fc0',target=(0,-1,2)); [area(sx*3.4,-3.6,2.6,1.6,1.6,60,'#9f7bff',target=(sx*3.2,-.6,1.2)) for sx in(-1,1)]; world('#1a1030',.45)
    return dict(cam=((0,-8.6,1.55),60 if P else 40,.6),exposure=.35,bounces=8)

def floor_grid(W,D,y0,step,col,power=2.4,r=.012):
    k=int(W/2/step)
    for i in range(-k,k+1): cyl((i*step,y0,.004),(i*step,y0-D,.004),r,glow(col,power),6)
    for j in range(int(D/step)+1): cyl((-W/2,y0-j*step,.004),(W/2,y0-j*step,.004),r,glow(col,power),6)

def s3(P):
    """アリーナ（10 万人）"""
    W=9 if P else 26; D=16
    box(0,-D/2,-.2,W+8,D+4,.2,mat('#12101f',.12,spec=.8),0); floor_grid(W+4,D,0,1.2,'#7a5cff',1.6,.01)
    # まん中の大きな画面
    lw,lh=(6.6,5.0) if P else (9.2,6.6); z0=1.5
    quad([(-lw/2,-.1,z0),(lw/2,-.1,z0),(lw/2,-.1,z0+lh),(-lw/2,-.1,z0+lh)],imgmat(T+'led_a.png',emit=.62,extend='EXTEND')); area(0,-.4,z0+lh/2,lw,lh,420,'#b06bff',target=(0,-8,1))
    fr=mat('#23233a',.3,.6)
    for sx in(-1,1): box(sx*(lw/2+.12),-.05,z0-.2,.2,.3,lh+.4,fr,.03)
    for z in(z0-.2,z0+lh): box(0,-.05,z,lw+.4,.3,.2,fr,.03)
    # 横の画面とスピーカーの柱
    for sx in(-1,1):
        x=sx*(lw/2+(1.55 if P else 2.3)); w=1.8 if P else 3.2; a=math.radians(-sx*22); c,s=math.cos(a),math.sin(a)
        pts=[(x+c*u*w/2,-1.0+s*u*w/2,z) for u,z in((-1,1.9),(1,1.9),(1,6.4),(-1,6.4))]; quad(pts,imgmat(T+'led_side.png',emit=.6,extend='EXTEND'))
        for j in range(7):
            xx=sx*(lw/2+(.62 if P else .7)); speaker(xx,-1.7+.03*j*j,7.0-.62*j,1.0,.56,.6,sx*-6,1)
        if not P:
            for j in range(3): x2=sx*(10.6+j*.02); box(x2,-2,j*.02,.1,.1,.1,fr,0)
    # 階段（光るふち）
    for i in range(5):
        sw=(5.2 if P else 9)-.0*i; box(0,-.6-.42*(4-i),0,sw+1.0*(4-i)*.25,.42,.28*(i+1),mat('#191528',.25),.01); strip((-sw/2-.12*(4-i),-.6-.42*(4-i)-.215,.28*(i+1)-.02),(sw/2+.12*(4-i),-.6-.42*(4-i)-.215,.28*(i+1)-.02),NEON[i%3],16,.016)
    # 天井のトラスと灯り
    for y,z in((-1.6,8.4),(-4.6,8.9),(-7.6,9.4)):
        truss((-W/2-3,y,z),(W/2+3,y,z),.45,r=.03); m=7 if P else 17; ww=W+2
        for i in range(m):
            x=-ww/2+ww*(i+.5)/m; c=NEON[(i*(1 if y>-3 else 3)+int(-y))%4]; t=(x+(2.6 if i%2 else -2.6),y-1.5,0); par(x,y,z-.5,t,c,0,2.0,beam=8.5,bw=.075,bs=.5,lens=60)
    for sx in(-1,1): truss((sx*(W/2+1.5),-1.6,0),(sx*(W/2+1.5),-1.6,8.4),.45,r=.03)
    if P: [truss((sx*3.95,-3.2,0),(sx*3.95,-3.2,8.7),.34,r=.022) for sx in(-1,1)]
    # 床の灯り
    for i in range(8 if P else 18):
        ww=7.4 if P else 22; x=-ww/2+ww*(i+.5)/(8 if P else 18); par(x,-3.4,.16,(x*1.25,-1.4,7),NEON[i%3],0,1.4,beam=6.5,bw=.06,bs=.42,lens=60)
    for sx in(-1,1): speaker(sx*(2.5 if P else 5),-6.6,0,.9,.42,.6,180+sx*12,1)
    area(0,-13,7,8,1,300,'#a48bff',target=(0,-3,1)); world('#14102c',.35)
    return dict(cam=((0,-14.2,1.75),60 if P else 48,.62 if P else .7),exposure=.1,bounces=6)

def penlights(rows,seed=1,size=.05,h=.32,cols=['#ff4fa3','#ff4fa3','#a24bff','#3fd8ff','#3fd8ff','#ffc23a'],power=9):
    """客席の光：カメラを向いた細長い四角をまとめて"""
    random.seed(seed); buf={c:([],[]) for c in cols}; size0,h0=size,h
    for (x,y,z) in rows:
        far=max(.45,min(2.2,(y+11)/34)); size,h=size0*far,h0*far
        c=random.choice(cols); vs,fs=buf[c]; a=random.uniform(-.5,.5); hh=h*random.uniform(.7,1.15); dx,dz=math.sin(a)*hh,math.cos(a)*hh; px,pz=math.cos(a)*size/2,-math.sin(a)*size/2; k=len(vs)
        vs+=[(x-px,y,z-pz),(x+px,y,z+pz),(x+px+dx,y,z+pz+dz),(x-px+dx,y,z-pz+dz)]; fs.append((k,k+1,k+2,k+3))
    for c,(vs,fs) in buf.items():
        me=bpy.data.meshes.new('pl'); me.from_pydata(vs,[],fs); link(bpy.data.objects.new('pl',me),glow(c,power))

def s4(P):
    """ドーム（1000 万人）：舞台の上から、客席の光の海"""
    # 丸い舞台
    cyl((0,-4,-.5),(0,-4,0),5.2,mat('#171329',.1,spec=.8),96); torus(0,-4,-.02,5.2,.05,glow('#ff4fa3',16),seg=128); torus(0,-4,.0,3.6,.022,glow('#3fd8ff',9),seg=128); torus(0,-4,.0,2.0,.018,glow('#a24bff',8),seg=96)
    text('な',0,-2.6,.004,2.6,glow('#c79bff',1.4),.002,rot=(0,0,0))
    # 花道
    box(0,14,-.5,3.4,26,.5,mat('#171329',.12,spec=.8),0); [strip((sx*1.7,1.2,0),(sx*1.7,27,0),'#3fd8ff',14,.04) for sx in(-1,1)]
    random.seed(5); pts=[]
    # アリーナ席（平ら）
    for r in range(46):
        y=2.5+r*.95
        for k in range(int(46+r*1.3)):
            x=(k-(46+r*1.3)/2)*.92+random.uniform(-.25,.25)
            if abs(x)<2.2: continue
            (pts.append((x,y+random.uniform(-.3,.3),-1.0+random.uniform(0,.35))) if random.random()<.5+.012*r else None)
    # スタンド席（すり鉢）
    R0=46; base=mat('#0f0c20',.9)
    for t in range(34):
        tier=t//12; R=R0+t*1.15+tier*2.2; z=1.2+t*.82+tier*2.6
        n=int(R*2.6)
        for k in range(n):
            a=math.pi*(k+random.random()*.6)/n; pts.append((R*math.cos(a),-6+R*math.sin(a),z+random.uniform(0,.4)))
    for tier in range(3):
        t0=tier*12; R=R0+t0*1.15+tier*2.2-1.2; z=1.2+t0*.82+tier*2.6
        o=cyl((0,-6,z-2.6),(0,-6,z-.3),R,mat('#1a1536',.5),160,caps=False); torus(0,-6,z-.35,R-.1,.16,glow(['#ff4fa3','#3fd8ff','#ffd24a'][tier],7),seg=200)
        if tier: 
            for k in range(60): a=math.pi*(k+.5)/60; 
    # 段のかげ（光のうしろ）
    cyl((0,-6,-1),(0,-6,40),R0+50,base,96,caps=False)
    for t in range(3):
        a=1.2+t*12*.82+t*2.6; r0=R0+t*12*1.15+t*2.2; cyl((0,-6,a-.5),(0,-6,a-.5+11*.82),r0+.6,mat('#120e26',.95),160,r2=r0+.6+11*1.15,caps=False)
    penlights(pts,2,.085,.5,power=7)
    box(0,20,-1.2,120,60,.2,base,0)
    # ドームの屋根
    for k in range(25):
        a=math.pi*k/24; q=None
        for j in range(15):
            e=j/14*math.pi/2; R=88*math.cos(e); p=(R*math.cos(a),-6+R*math.sin(a),34+30*math.sin(e))
            if q: cyl(q,p,.32,mat('#7f86b8',.5,.3),6)
            q=p
    for e in(.28,.62,.95,1.25): torus(0,-6,34+30*math.sin(e),88*math.cos(e),.3,glow('#8f9bff',2.6),seg=160)
    sph(0,-6,30,96,mat('#141238',.95),6)
    # つり下げの大画面
    for sx,w in((0,15),(-1,8),(1,8)):
        x=sx*17; y=44-abs(sx)*5; a=math.radians(-sx*20); c,s=math.cos(a),math.sin(a); z=25 if sx==0 else 22; h=6.8 if sx==0 else 9
        if P and sx: x=sx*11.5; w=5.4
        if P and not sx: w=13
        quad([(x+c*u*w/2,y+s*u*w/2,zz) for u,zz in((-1,z),(1,z),(1,z+h),(-1,z+h))],imgmat(T+('led_dome.png' if sx==0 else 'led_side.png'),emit=2.4,extend='EXTEND'))
    # 光の筋
    m=9 if P else 17
    for i in range(m):
        x=-34+68*i/(m-1); 
        if P: x*=.5
        par(x,38,.5,(x*1.7+(9 if i%2 else -9),30,40),NEON[i%4],0,4,beam=44,bw=.035,bs=.5,lens=80)
    for i in range(6 if P else 12):
        x=(i-(2.5 if P else 5.5))*(5 if P else 7); par(x,10,30,(x*.3+(4 if i%2 else -4),4,0),NEON[(i+1)%4],0,3.5,beam=26,bw=.05,bs=.32,lens=80)
    area(0,-9.5,4.5,6,1,240,'#c6a4ff',target=(0,-3,0)); area(0,6,8,14,4,500,'#7a6bff',target=(0,-4,0)); world('#0d0b22',.4)
    return dict(cam=((0,-11.4,1.9),60 if P else 50,.62 if P else .74),exposure=.15,bounces=4)

def s5(P):
    """宇宙ステージ（1 億人）"""
    w=bpy.data.worlds.new('w'); bpy.context.scene.world=w; w.use_nodes=True; nt=w.node_tree; b=nt.nodes['Background']; L=nt.links.new
    tc=nt.nodes.new('ShaderNodeTexCoord'); no=nt.nodes.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value=2.3; no.inputs['Detail'].default_value=9; no.inputs['Distortion'].default_value=.9; L(tc.outputs['Generated'],no.inputs['Vector'])
    cr=nt.nodes.new('ShaderNodeValToRGB'); L(no.outputs['Fac'],cr.inputs[0]); e=cr.color_ramp.elements; e[0].position=.36; e[0].color=(*lin('#060418'),1); e[1].position=.74; e[1].color=(*lin('#ff8fc8'),1)
    for p,c in((.47,'#1a1050'),(.56,'#5a2c9c'),(.65,'#c04aa8')): q=e.new(p); q.color=(*lin(c),1)
    L(cr.outputs[0],b.inputs[0]); b.inputs[1].default_value=.42
    random.seed(9); pts=[]
    for i in range(2600):
        a=random.uniform(-1.3,1.3); el=random.uniform(-.5,1.25); R=900; pts.append((R*math.sin(a)*math.cos(el),R*math.cos(a)*math.cos(el),R*math.sin(el)))
    buf={}
    for (x,y,z) in pts:
        c=random.choice(['#ffffff','#bfe4ff','#ffd9f0','#fff0c0']); r=random.choice([.7,.8,1.0,1.0,1.4,2.3]); vs,fs=buf.setdefault(c,([],[])); k=len(vs); vs+=[(x-r,y,z),(x,y,z-r),(x+r,y,z),(x,y,z+r)]; fs.append((k,k+1,k+2,k+3))
    for c,(vs,fs) in buf.items(): me=bpy.data.meshes.new('st'); me.from_pydata(vs,[],fs); link(bpy.data.objects.new('st',me),glow(c,9))
    # 大きな星（しま模様）と輪
    def planet(x,y,z,R,cs,ring=None,tilt=.35):
        o=sph(x,y,z,R,None or mat('#ffffff',.8),6); o.data=o.data.copy(); m=bpy.data.materials.new('pl'); m.use_nodes=True; nt=m.node_tree; bs=nt.nodes['Principled BSDF']; L=nt.links.new; bs.inputs['Roughness'].default_value=.8
        tc=nt.nodes.new('ShaderNodeTexCoord'); wv=nt.nodes.new('ShaderNodeTexWave'); wv.bands_direction='Z'; wv.inputs['Scale'].default_value=.55; wv.inputs['Distortion'].default_value=2.2; wv.inputs['Detail'].default_value=3; cr=nt.nodes.new('ShaderNodeValToRGB')
        mp=nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(1,1,3); L(tc.outputs['Generated'],mp.inputs[0]); L(mp.outputs[0],wv.inputs['Vector']); L(wv.outputs['Fac'],cr.inputs[0]); el=cr.color_ramp.elements; el[0].color=(*lin(cs[0]),1); el[1].color=(*lin(cs[-1]),1)
        for i,c in enumerate(cs[1:-1]): q=el.new((i+1)/(len(cs)-1)); q.color=(*lin(c),1)
        L(cr.outputs[0],bs.inputs['Base Color']); o.data.materials.clear(); o.data.materials.append(m); o.rotation_euler=(tilt,tilt*.7,0)
        if ring:
            for i,(rr,cc) in enumerate(ring):
                t=torus(x,y,z,R*rr,R*.045,mat(cc,.7,emit=.5),rot=(tilt,tilt*.7,0),seg=160); t.scale=(1,1,.06)
    planet(95 if P else 190,300,150,64,['#ffb36b','#ff7f8f','#ffd9a0','#e0609a','#ffc27a'],[(1.45,'#ffd9b0'),(1.57,'#ff9fc4'),(1.69,'#c9a0ff'),(1.8,'#ffe6c8')],.42)
    planet(-70 if P else -210,260,96 if P else 60,26,['#58c8ff','#2f7fe0','#a8f0ff','#3fd0c0'],None,.2)
    # 地球（下から大きく）
    e=sph(0,420,-222,235,mat('#2f7fe8'),8); e.data=e.data.copy(); m=bpy.data.materials.new('earth'); m.use_nodes=True; nt=m.node_tree; bs=nt.nodes['Principled BSDF']; L=nt.links.new; bs.inputs['Roughness'].default_value=.55
    tc=nt.nodes.new('ShaderNodeTexCoord'); n1=nt.nodes.new('ShaderNodeTexNoise'); n1.inputs['Scale'].default_value=5.2; n1.inputs['Detail'].default_value=8; L(tc.outputs['Generated'],n1.inputs['Vector']); r1=nt.nodes.new('ShaderNodeValToRGB'); L(n1.outputs['Fac'],r1.inputs[0]); q=r1.color_ramp.elements; q[0].position=.5; q[0].color=(*lin('#1f5fd0'),1); q[1].position=.56; q[1].color=(*lin('#3fae6a'),1)
    n2=nt.nodes.new('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value=7; n2.inputs['Detail'].default_value=10; n2.inputs['Distortion'].default_value=1.4; mp=nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(1,1,2.6); L(tc.outputs['Generated'],mp.inputs[0]); L(mp.outputs[0],n2.inputs['Vector']); r2=nt.nodes.new('ShaderNodeValToRGB'); L(n2.outputs['Fac'],r2.inputs[0]); q=r2.color_ramp.elements; q[0].position=.5; q[0].color=(0,0,0,1); q[1].position=.68; q[1].color=(1,1,1,1)
    mx=nt.nodes.new('ShaderNodeMix'); mx.data_type='RGBA'; L(r2.outputs[0],mx.inputs[0]); L(r1.outputs[0],mx.inputs[6]); mx.inputs[7].default_value=(.9,.95,1,1); L(mx.outputs[2],bs.inputs['Base Color']); e.data.materials.clear(); e.data.materials.append(m)
    at=sph(0,420,-222,240,mat('#000000'),8); at.data=at.data.copy(); m=bpy.data.materials.new('atm'); m.use_nodes=True; nt=m.node_tree; nt.nodes.clear(); L=nt.links.new; o_=nt.nodes.new('ShaderNodeOutputMaterial'); mxs=nt.nodes.new('ShaderNodeMixShader'); tr=nt.nodes.new('ShaderNodeBsdfTransparent'); em=nt.nodes.new('ShaderNodeEmission'); em.inputs[0].default_value=(*lin('#5fc0ff'),1); em.inputs[1].default_value=1.1; lw=nt.nodes.new('ShaderNodeLayerWeight'); lw.inputs[0].default_value=.12; pw=nt.nodes.new('ShaderNodeMath'); pw.operation='MULTIPLY'; pw.inputs[1].default_value=.55; L(lw.outputs['Facing'],pw.inputs[0]); L(pw.outputs[0],mxs.inputs[0]); L(tr.outputs[0],mxs.inputs[1]); L(em.outputs[0],mxs.inputs[2]); L(mxs.outputs[0],o_.inputs[0]); at.data.materials.clear(); at.data.materials.append(m)
    key=bpy.data.lights.new('sun','SUN'); key.energy=4.2; key.color=lin('#ffe2c0'); key.angle=.02; o=bpy.data.objects.new('sun',key); link(o); o.rotation_euler=(math.radians(52),math.radians(-38),0)
    # 浮かぶ舞台
    gl=mat('#1b1640',.08,spec=.9,coat=.5); cyl((0,-4,-.35),(0,-4,0),4.6,gl,96); cyl((0,-4,-2.4),(0,-4,-.35),1.2,mat('#2a2358',.4),64,r2=4.3)
    for R,c,p in((4.6,'#ff4fa3',18),(3.3,'#3fd8ff',10),(1.9,'#ffd24a',8)): torus(0,-4,.0,R,.03 if R>4 else .018,glow(c,p),seg=128)
    text('な',0,-2.7,.004,2.3,glow('#9fe4ff',1.5),.002,rot=(0,0,0))
    # 光の輪のゲート
    for i,(y,R,c) in enumerate(((0,4.6,'#a24bff'),(3,5.6,'#3fd8ff'),(6.5,7,'#ff4fa3'))): torus(0,y,2.9+i*.6,R,.05,glow(c,12),rot=(math.pi/2,0,0),seg=128)
    # 浮かぶ小さな島（スピーカーつき）
    for sx in(-1,1):
        for k,(x,y,z) in enumerate(((3.1 if P else 6.4,1.5,1.5),(4.6 if P else 9.5,5,4.6))):
            X=sx*x; Z=z+(.6 if sx>0 else 0); cyl((X,y,Z-.25),(X,y,Z),1.1,gl,48,r2=1.2); torus(X,y,Z,1.2,.025,glow(NEON[k+1],14),seg=64); cyl((X,y,Z-1.1),(X,y,Z-.25),.2,mat('#2a2358',.4),32,r2=1.05); speaker(X,y-.1,Z,.9,1.5,.7,-sx*16,2)
    # 金の「な」
    text('な',0,16,11.5 if P else 9.6,5.2 if P else 6,mat('#ffd24a',.18,1.0,emit=.35,ecol='#ffb020'),.55,bev=.12); point(0,8,9,1800,'#ffd9a0',1)
    area(0,-10,5,6,1,260,'#c6a4ff',target=(0,-3,0)); area(-7,-6,5,3,3,260,'#ff7fc4',target=(0,-3,1)); area(7,-6,5,3,3,260,'#6fdcff',target=(0,-3,1))
    return dict(cam=((0,-10.9,1.9),60 if P else 50,.62 if P else .74),exposure=.0,bounces=5)

SC={'s0':s0,'s1':s1,'s2':s2,'s3':s3,'s4':s4,'s5':s5}
def main(name,P,scale,spp,out):
    kit.reset(); r=SC[name](P); (pos,fov,hz)=r['cam']; W,H=((860,1860) if P else (1920,1080)); 
    cam(P,fov,hz,pos,res=(int(W*scale)//2*2,int(H*scale)//2*2)); render(out,spp,exposure=r.get('exposure',0),bounces=r.get('bounces',6))
if __name__=='__main__':
    a=sys.argv[1:]; main(a[0],a[1]=='p',float(a[2]),int(a[3]),a[4])

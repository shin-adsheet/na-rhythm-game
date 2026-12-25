"""してみた動画（リズム天国風）の背景。カメラは public/rh/play.js の CAM と同じ（ゲームの 500 が、ここの 1）"""
import sys, math, random, os
HERE=os.path.dirname(os.path.abspath(__file__))+'/'; sys.path.insert(0,HERE)
from kit import *
import kit
from scenes import glow, strip, NEON, T, drums
from scenes_e import sky, sun, cloud, tree, building
CAM=dict(milk=(-60,640,4350,9),click=(0,590,3500,4),juggle=(0,560,4500,4),count=(10,570,5000,8),band=(40,540,4000,4),puddle=(0,540,4100,6),march=(20,540,4100,5))
def planks(x0,x1,y0,y1,w,cols,z=0,L=1.6,seed=1,rough=.45):
    r=random.Random(seed); n=int((y1-y0)/w)
    for i in range(n):
        y=y0+(i+.5)*w; x=x0-r.random()*L
        while x<x1: l=L*r.uniform(.8,1.2); box(x+l/2,y,z-.03,l-.012,w-.012,.03,mat(r.choice(cols),rough,coat=.15),.004,seg=1); x+=l
def wall_win(x,z,w,h,y,frame,glass='#bfe8ff',power=1.6,mull=True):
    """窓：外は明るい空"""
    m=mat(frame,.5); n=10
    for k in range(n):   # 上は青、下は白っぽい空
        u=k/(n-1); c=[lin('#e9f8ff')[q]*(1-u)+lin('#8fd2ff')[q]*u for q in range(3)]; quad([(x-w/2,y-.012,z+h*k/n),(x+w/2,y-.012,z+h*k/n),(x+w/2,y-.012,z+h*(k+1)/n),(x-w/2,y-.012,z+h*(k+1)/n)],glow(tuple(round(q,3) for q in c),power*2.4))
    for cx,r_,cc in((x-w*.28,w*.42,'#8fdc8a'),(x+w*.26,w*.5,'#79cf7c')):   # 丘
        pts=[(cx+r_*math.cos(a*math.pi/16),y-.016,z+max(0,r_*.62*math.sin(a*math.pi/16))) for a in range(17)]; pts=[(min(x+w/2,max(x-w/2,p[0])),p[1],p[2]) for p in pts]; me=bpy.data.meshes.new('hl'); me.from_pydata(pts,[],[tuple(range(17))]); link(bpy.data.objects.new('hl',me),glow(cc,power*1.5))
    for dx,dz,rr in((-.16,.78,.09),(-.06,.8,.12),(.05,.775,.085)): cyl((x+w*dx+w*.1,y-.014,z+h*dz),(x+w*dx+w*.1,y-.018,z+h*dz),rr*w,glow('#ffffff',power*3),24)
    for a in((x-w/2,z+h/2,.09,h+.16),(x+w/2,z+h/2,.09,h+.16)): box(a[0],y-.05,a[1]-a[3]/2,a[2],.12,a[3],m,.015)
    box(x,y-.05,z+h-.02,w+.18,.12,.1,m,.015); box(x,y-.09,z-.1,w+.3,.24,.09,m,.02)
    if mull: box(x,y-.03,z,.045,.05,h,m,.005); box(x,y-.03,z+h*.52,w,.05,.045,m,.005)
def pendant(x,y,z,col,H=3.6,power=60):
    cyl((x,y,z+.28),(x,y,H),.012,mat('#4a3040'),6); cyl((x,y,z),(x,y,z+.26),.29,mat(col,.45,coat=.4),40,r2=.07,caps=False); cyl((x,y,z+.25),(x,y,z+.31),.075,mat('#ffffff',.4),20); sph(x,y,z+.05,.1,glow('#fff0c0',16),3); point(x,y,z-.06,power,'#ffd9a0',.12)
def bunting(p0,p1,sag,n,cols,s=.2,y=None):
    p0,p1=Vector(p0),Vector(p1); f=lambda u:p0.lerp(p1,u)-Vector((0,0,4*sag*u*(1-u))); L=(p1-p0).length
    for i in range(n*2): cyl(f(i/n/2),f((i+1)/n/2),.007,mat('#ffffff',.7),5)
    for i in range(n):
        a,b=f((i+.12)/n),f((i+.88)/n); c=(a+b)/2-Vector((0,0,s*1.25)); me=bpy.data.meshes.new('f'); me.from_pydata([a,b,c],[],[(0,1,2)]); link(bpy.data.objects.new('f',me),mat(cols[i%len(cols)],.7,emit=.12))
def bulbs(p0,p1,sag,n,cols,r=.045,power=14):
    p0,p1=Vector(p0),Vector(p1); f=lambda u:p0.lerp(p1,u)-Vector((0,0,4*sag*u*(1-u)))
    for i in range(n*2): cyl(f(i/n/2),f((i+1)/n/2),.008,mat('#1b1c30',.7),5)
    for i in range(n): q=f((i+.5)/n); cyl(q,q-Vector((0,0,.05)),.018,mat('#1b1c30',.6),8); sph(q.x,q.y,q.z-.09,r,glow(cols[i%len(cols)],power),3)

def milk():
    """カフェ"""
    planks(-3.4,3.4,-3.6,2.3,.19,['#d3a273','#c99767','#dcae80','#c08c5c'],seed=2); Y=2.3
    box(0,Y+.1,0,9,.2,4.2,mat('#ffeed6',.85),0)
    for i in range(24): box(-4.2+i*.36,Y-.004,0,.18,.012,4.2,mat('#ffe2be',.85),0)
    box(0,Y-.03,0,9,.06,.98,mat('#8fd0bd',.55),0); box(0,Y-.07,.96,9,.1,.07,mat('#f6fff9',.45),.015); box(0,Y-.05,0,9,.09,.12,mat('#6fb8a2',.5),.01)
    for i in range(30): box(-4.3+i*.3,Y-.063,.16,.018,.02,.76,mat('#74bfa9',.6),0)
    for x in(-1.22,1.12):
        wall_win(x,1.22,.86,1.12,Y,'#c98a54')
        for sx in(-1,1):
            for k in range(4): cyl((x+sx*(.5-.05*k),Y-.13,1.15),(x+sx*(.5-.045*k),Y-.13,2.42),.036,mat('#ff9ec4',.8),10)
        cyl((x-.62,Y-.14,2.44),(x+.62,Y-.14,2.44),.018,mat('#c98a54',.4),8)
    # 棚とカップ・まん中の看板
    box(-.05,Y-.16,1.42,.98,.26,.045,mat('#c98a54',.5),.01); box(-.05,Y-.16,1.95,.98,.26,.045,mat('#c98a54',.5),.01)
    cs=['#ffffff','#ffb3cf','#a8dcff','#ffe08a','#ffffff']
    for i in range(5): x=-.42+i*.185; cyl((x,Y-.17,1.465),(x,Y-.17,1.59),.05,mat(cs[i],.3,coat=.6),20,r2=.066); torus(x+.075,Y-.17,1.53,.032,.01,mat(cs[i],.3),rot=(math.pi/2,0,0),seg=20)
    kenney('plantSmall1',-.36,Y-.17,1.99,1.5); kenney('plantSmall2',.3,Y-.17,1.99,1.4); kenney('books',-.02,Y-.17,1.995,1.3,0,pal={'carpetDarker':'#ff8fb8'})
    # 右のカウンター
    for i in range(3): box(2.1+i*.86-.43,1.55,0,.84,.62,.98,mat('#ffb7d0',.5),.03)
    box(2.5,1.55,.98,2.7,.76,.07,mat('#d69a62',.35,coat=.3),.02); kenney('kitchenCoffeeMachine',2.25,1.55,1.05,2.0,0,pal={'metalMedium':'#ff8fb8','metal':'#fff4e2','carpetWhite':'#5b3b2a'}); kenney('cupcake',1.82,1.4,1.05,.7); kenney('croissant',2.75,1.4,1.05,.8)
    kenney('pottedPlant',-2.05,1.55,0,2.3,20); kenney('bookcaseOpen',-2.9,1.95,0,2.0)
    for x in(-1.42,1.3): pendant(x,.95,2.12,'#ff8fb8',power=42)
    cyl((-.02,-.25,0),(-.02,-.25,.012),1.5,mat('#ffc4d8',.9),80); cyl((-.02,-.25,.012),(-.02,-.25,.018),1.22,mat('#ffe6ee',.9),80); cyl((-.02,-.25,.018),(-.02,-.25,.022),.95,mat('#ffc4d8',.9),80)
    area(-3,-5,5,4,3,330,'#fff0dc',target=(0,0,.8)); area(3,-4,3.4,2,2,120,'#ffe0c8',target=(0,.5,.6)); world('#ffe9d8',.42)
    return dict(exposure=-.32,day=1,f=1.1)
def click():
    """屋上の夜"""
    r=random.Random(4)
    for i in range(12):
        for j in range(9): box(-3.3+i*.6,-3+j*.6,-.05,.585,.585,.05,mat(r.choice(['#4a5290','#454c88','#505898']),.45),.008,seg=1)
    m=mat('#c9d2f2',.35,.5)
    for i in range(27): x=-3.9+i*.3; cyl((x,1.55,.08),(x,1.55,.98),.014,m,8)
    for z in(.1,.98): cyl((-4.2,1.55,z),(4.2,1.55,z),.026,m,10)
    box(0,1.62,-.05,9,.3,.13,mat('#5a62a4',.6),.02)
    for x in(-1.72,1.72): cyl((x,1.35,0),(x,1.35,2.6),.03,mat('#2a2f5c',.5,.4),10)
    C=['#ffd98a','#ff9ec4','#9fe0ff','#ffe9b0']; bulbs((-1.72,1.35,2.56),(1.72,1.35,2.56),.17,11,C); bulbs((-4.4,1.35,2.7),(-1.72,1.35,2.56),.2,8,C); bulbs((1.72,1.35,2.56),(4.4,1.35,2.7),.2,8,C); bulbs((-2.4,-.2,2.75),(2.6,.5,2.9),.2,14,C,r=.05)
    cols=['#5b56a4','#4a509e','#6f5698','#435598']
    box(0,70,-6.2,400,124,.2,mat('#2b2f78',.9,emit=.25,ecol='#3a3f9c'),0)
    for j,(y,h0,h1,n,w) in enumerate(((17,3.6,5.6,9,2.7),(28,5.4,7.6,12,3.1),(44,7.2,9.6,13,4.0),(68,8.4,12.4,16,5.0))):
        for i in range(n):
            before=set(bpy.data.objects); bw=w*r.uniform(.72,1.02); building((i-(n-1)/2)*w*1.04+r.uniform(-.2,.2),y+r.uniform(-1,1),bw,2.4,r.uniform(h0,h1),r.choice(cols),True,j*40+i,1)
            for o in set(bpy.data.objects)-before: o.location.z-=6
    for i in range(150): sph(r.uniform(-22,22),r.uniform(9,60),-5.7+r.uniform(0,.5),r.uniform(.05,.1),glow(r.choice(['#ffd08a','#ff9ec4','#ffe9b0','#9fe0ff']),16),1)
    sky('#161650','#40369c','#b066b8',1.0); sph(-8.2,120,15.2,2.6,mat('#fff2d0',emit=1.7,ecol='#fff0c8'),5); rr=random.Random(3)
    for i in range(120): sph(rr.uniform(-26,26),120,rr.uniform(16,34),rr.choice([.07,.1,.15]),glow('#ffffff',16),1)
    kenney('pottedPlant',-1.62,1.1,0,1.7,10,pal={'plant':'#3fae86'}); box(1.95,1.0,0,.7,.5,.62,mat('#8a93c8',.5,.2),.03)
    area(-2.5,-5,4,4,3,300,'#b0a4ff',target=(0,0,.6)); area(3,-3,3,2,2,120,'#ffb8d8',target=(0,0,.5)); point(0,.6,2.3,40,'#ffdca0',.6)
    return dict(exposure=.32,f=2.2)
def juggle():
    """夕方の原っぱ"""
    r=random.Random(7); g=mat('#8fd068',.95); box(0,30,-.4,140,72,.4,g,0)
    for i in range(420): x,y=r.uniform(-3.2,3.2),r.uniform(-3.4,3.2); s=r.uniform(.03,.07); cyl((x,y,0),(x+r.uniform(-.03,.03),y,s*1.6),.012,mat(r.choice(['#7cc258','#9bdc74','#6fb450']),.9),4,r2=.001)
    for i in range(30): x,y=r.uniform(-3,3),r.uniform(-2.8,2.6); c=r.choice(['#ffffff','#ffe066','#ff9ec4']); cyl((x,y,0),(x,y,.08),.006,mat('#5aa048',.9),4); [sph(x+.026*math.cos(a),y+.026*math.sin(a),.09,.02,mat(c,.7),1) for a in(0,1.57,3.14,4.71)]; sph(x,y,.095,.015,mat('#ffc23a',.6),1)
    w=mat('#fffaf0',.6)
    for i in range(34): x=-5.1+i*.31; box(x,3.0,0,.17,.05,.62,w,.02); cyl((x,3.0,.62),(x,3.0,.72),.085,w,4,r2=.01).rotation_quaternion
    for z in(.18,.46): box(0,3.05,z,11,.04,.08,w,.01)
    for i,(x,y,s) in enumerate(((-7,34,6),(8,38,7),(0,52,10),(-22,46,9),(22,44,8))): sph(x,y,-s*.72,s,mat(['#86cc6a','#76c064','#98d880','#6cb85e','#84ca70'][i],.95),5,(1.7,1,1))
    for i,(x,y,s,k) in enumerate(((-2.75,7.5,1.0,0),(3.05,8.5,1.05,0),(-4.6,13,1.2,1),(4.4,14,1.2,1),(-2.2,19,1.2,0),(2.2,22,1.3,1),(5.4,22,1.5,0),(-5.6,21,1.5,0))): tree(x,y,s,i,k)
    # 遠くの家
    for x,y,c,rf in((-.6,17,'#fff0dc','#ff7a6a'),(.9,19,'#ffe8f0','#5fb8d8')): box(x,y,0,1.7,1.4,1.2,mat(c,.8),.03); cyl((x,y,1.2),(x,y,2.1),1.35,mat(rf,.7),4,r2=.02).rotation_mode='XYZ'
    sky('#5fb0ff','#ffc88c','#ff9e6c',1.45); sun(66,-42,4.4,'#ffb870',3); sph(6.6,100,12.5,2.5,glow('#fff2c8',12),4)
    m=mat('#ffd9c4',.95,emit=.3,ecol='#ffb8a0')
    for i,(x,z,s) in enumerate(((-9,14,1.9),(1.5,17.5,1.6),(-3,11.5,1.2),(16,14,2.2),(-19,17,2.2))): cloud(x,90,z,s,m,i)
    area(-2,-6,5,5,3,200,'#fff0dc',target=(0,0,.6))
    return dict(exposure=-.3,day=1,f=1.2)
def bear(x,y,z,s):
    b,l,d=mat('#c98a54',.85),mat('#f3d3a8',.85),mat('#3a2620',.4)
    sph(x,y,z+.34*s,.36*s,b,4,(1,.8,1)); sph(x,y-.2*s,z+.32*s,.22*s,l,3,(1,.6,1)); sph(x,y-.04*s,z+.88*s,.32*s,b,4); sph(x,y-.3*s,z+.82*s,.12*s,l,3); sph(x,y-.41*s,z+.85*s,.04*s,d,2)
    for q in(-1,1): sph(x+q*.24*s,y,z+1.14*s,.11*s,b,3); sph(x+q*.24*s,y-.07*s,z+1.14*s,.06*s,l,2); sph(x+q*.11*s,y-.32*s,z+.94*s,.035*s,d,2); sph(x+q*.36*s,y-.1*s,z+.42*s,.13*s,b,3,(1,1,1.5)); sph(x+q*.22*s,y-.26*s,z+.1*s,.15*s,b,3); sph(x+q*.22*s,y-.4*s,z+.1*s,.08*s,l,2,(1,.4,1))
def count():
    """子ども部屋"""
    planks(-3.8,3.8,-3.6,2.3,.2,['#f0cfa4','#e8c292','#f6dab4','#e4ba88'],seed=5); Y=2.3
    box(0,Y+.1,0,10,.2,4.4,mat('#d6f3e6',.85),0); rr=random.Random(5)
    for i in range(16):
        for j in range(8): x,z=-3.9+i*.52+(j%2)*.26,1.12+j*.36; sph(x,Y,z,.035,mat('#ffffff',.8),1,(1,.1,1))
    box(0,Y-.03,0,10,.06,.86,mat('#ffb9cf',.55),0); box(0,Y-.07,.84,10,.1,.06,mat('#ffffff',.45),.015); box(0,Y-.05,0,10,.09,.12,mat('#f29ab6',.5),.01)
    for x in(-1.05,1.35): wall_win(x,1.2,.9,1.05,Y,'#ffffff')
    for x in(-1.05,1.35):
        for sx in(-1,1):
            for k in range(4): cyl((x+sx*(.52-.05*k),Y-.13,1.12),(x+sx*(.52-.045*k),Y-.13,2.32),.036,mat('#ffe08a',.8),10)
        cyl((x-.64,Y-.14,2.34),(x+.64,Y-.14,2.34),.018,mat('#ffffff',.4),8)
    bunting((-3.4,Y-.2,2.85),(.1,Y-.2,2.7),.16,12,['#ff8fb8','#ffd24a','#6fd0ff','#a88bff','#7fe0a8'],.17); bunting((.1,Y-.2,2.7),(3.6,Y-.2,2.85),.16,12,['#a88bff','#7fe0a8','#ff8fb8','#ffd24a','#6fd0ff'],.17)
    box(.15,Y-.16,1.5,.86,.25,.04,mat('#e0a868',.5),.01); bear(-.06,Y-.18,1.54,.3); sph(.38,Y-.18,1.64,.1,mat('#ff6a8a',.35,coat=.5),4)
    for i,(x,y,z,c,rz) in enumerate(((-1.35,1.35,0,'#ff7aa8',.2),(-1.08,1.42,0,'#ffd24a',-.2),(-1.22,1.4,.26,'#6fd0ff',.5),(2.2,1.3,0,'#7fe0a8',.3),(2.45,1.45,0,'#a88bff',-.2))): box(x,y,z,.26,.26,.26,mat(c,.45,coat=.3),.025,rot=(0,0,rz))
    kenney('bookcaseOpen',2.75,1.95,0,2.1); kenney('lampRoundFloor',-2.25,1.6,0,2.5,0,emit={'lamp':2.4},pal={'lamp':'#fff2d0'}); point(-2.25,1.4,1.9,24,'#ffe0b0',.15)
    box(.1,-.1,0,5.8,2.6,.014,mat('#cfe6ff',.92),.004); box(.1,-.1,.014,5.4,2.2,.006,mat('#ffffff',.92),.002); box(.1,-.1,.018,5.2,2.0,.006,mat('#cfe6ff',.92),.002)
    area(-3,-5,5,4,3,340,'#fff6ea',target=(0,0,.8)); area(3,-4,3.4,2,2,130,'#ffeee0',target=(0,.5,.6)); world('#f4fff8',.45)
    return dict(exposure=-.4,day=1,f=1.2)
def band():
    """ライブハウス"""
    box(0,-1,-.1,14,8,.1,mat('#17103a',.12,spec=.9),0); planks(-4,4,-3,2.6,.24,['#2b1f5e','#251a54','#322567'],z=.004,rough=.22); Y=2.7
    box(0,Y+.1,0,14,.2,6,mat('#1a1048',.8),0); led=imgmat(T+'led_side_w.png',emit=.9,extend='EXTEND'); random.seed(3)
    for i in range(15):
        for j in range(8): x,z=-2.94+i*.42,.55+j*.36; box(x,Y-.03,z,.4,.05,.34,mat(random.choice(['#3a1f8a','#4a279c','#2d1a74','#5a2fae']),.4,emit=.32),.01,seg=1)
    neon('な',.05,Y-.12,1.66,1.35,'#ff4fa3',26,.04); torus(.05,Y-.1,1.66,.96,.03,glow('#3fd8ff',22),rot=(math.pi/2,0,0),seg=100); point(.05,Y-.7,1.8,80,'#ff5fb4',.4)
    drums(.05,1.65,.0,1.0) if drums.__code__.co_argcount>=4 else None
    for sx in(-1,1): speaker(sx*1.98,1.75,0,.92,1.35,.7,-sx*10,2); speaker(sx*1.98,1.75,1.36,.8,.95,.6,-sx*10,1)
    truss((-4,1.4,2.75),(4,1.4,2.75),.24)
    for i,(x,c) in enumerate(((-1.55,'#3fd8ff'),(-.75,'#ff4fa3'),(.85,'#a24bff'),(1.65,'#ffd24a'))): par(x,1.35,2.6,(x*.55,-.2,0),c,240,1,2.7,.2,1.5)
    for sx,c in((-1,'#3fd8ff'),(1,'#ff4fa3')): strip((sx*1.45,Y-.1,.4),(sx*1.45,Y-.1,3.6),c,18,.025)
    spot(-1.6,-3.4,4.6,(-.6,0,.4),620,'#ffe9ff',26,.6,.2); spot(1.8,-3.4,4.6,(.6,0,.4),620,'#fff4d8',26,.6,.2); area(0,-6,3,5,2,60,'#a88bff',target=(0,0,.8)); world('#1a1048',.5)
    return dict(exposure=.1,f=1.4)
def puddle():
    """雨の町（夕ぐれ）"""
    box(0,-1.5,-.1,16,7,.1,mat('#3c4a72',.09,spec=1),0); box(0,2.55,0,16,1.2,.09,mat('#8a94b8',.35,spec=.7),.02); r=random.Random(3)
    for i in range(24): box(-4.8+i*.4,2.55,.09,.385,1.18,.012,mat(r.choice(['#929cc0','#868fb4','#9aa4c8']),.3,spec=.7),.004,seg=1)
    Y=3.2
    def shop(x,w,h,wall,aw,lit,name):
        box(x,Y+1,.09,w,2,h,mat(wall,.75),.03); box(x,Y-.02,.55,w*.62,.06,.95,glow(lit,5.5),0); [box(x-w*.24+q*w*.12,Y-.055,.62+lv*.42,w*.075,.02,.14+.05*((q+lv)%3),mat(['#8a4a30','#c05a50','#5a4a8a','#4a7a6a'][(q+lv)%4],.7),.01) for lv in(0,1) for q in range(5)]; [box(x,Y-.05,.6+lv*.42,w*.6,.03,.025,mat('#6a4636',.6),0) for lv in(0,1)]; [box(x+(k-1)*w*.21,Y-.06,.53,.03,.05,1.0,mat('#5a3a4a',.5),0) for k in range(3)]; box(x,Y-.05,.42,w*.7,.1,.1,mat('#ffffff',.5),.01)
        for k in range(7): a=x-w*.37+k*w*.74/6.1; o=box(a+w*.02,Y-.25,1.6,w*.118,.5,.03,mat(aw if k%2 else '#ffffff',.6),.005,rot=(.42,0,0))
        box(x,Y-.05,1.95,w*.8,.08,.34,mat('#fff4e0',.6),.02); text(name,x,Y-.11,2.12,.24,mat(aw,.5),.012); point(x,Y-.6,1.0,46,lit,.3).visible_glossy=False
        for k in(-1,1): box(x+k*w*.24,Y-.02,2.62,.4,.05,.5,glow('#ffd98a',1.6) if k<0 else mat('#5a6a9c',.2,spec=.9),0); box(x+k*w*.24,Y-.05,2.55,.5,.08,.06,mat('#ffffff',.5),.01)
    shop(-1.95,1.9,3.6,'#e8a0a8','#e0506a','#ffc87a','パン'); shop(.05,1.95,3.3,'#a8c4e8','#3a7ac0','#ffe0a0','な屋'); shop(2.08,1.95,3.8,'#c8b0e0','#7a4ab8','#ffb0c8','はな')
    # バス停と街灯
    cyl((1.42,2.2,.09),(1.42,2.2,1.75),.025,mat('#e8ecff',.4,.3),12); cyl((1.42,2.17,1.86),(1.42,2.2,1.86),.21,mat('#ffffff',.4),40); cyl((1.42,2.155,1.86),(1.42,2.17,1.86),.17,mat('#3a7ac0',.4),40); text('バス',1.42,2.14,1.86,.12,mat('#ffffff',.5),.004); box(1.42,2.18,1.2,.3,.03,.4,mat('#ffffff',.5),.01)
    for sx in(-1,1): x=sx*1.38 if sx<0 else 2.9; cyl((x,2.1,.09),(x,2.1,2.35),.03,mat('#2a3052',.4,.5),12); sph(x,2.1,2.45,.13,glow('#ffe0a0',12),4).visible_glossy=False; cyl((x,2.1,2.55),(x,2.1,2.66),.17,mat('#2a3052',.4,.5),20,r2=.04); point(x,2.0,2.4,70,'#ffd08a',.15).visible_glossy=False
    kenney('pottedPlant',-.98,2.35,.1,1.3,0,pal={'plant':'#3f9e7a'}); kenney('trashcan',.98,2.3,.1,1.3,0,pal={'metal':'#8a94c0','_defaultMat':'#8a94c0'})
    for i,(x,y,s) in enumerate(((-.7,-.9,.22),(1.05,.7,.3),(-1.35,.75,.26),(.2,1.3,.2))): cyl((x,y,0),(x,y,.003),s,mat('#2c3860',.01,spec=1),40)
    sky('#3f4e94','#6f78c0','#b898cc',.6); area(-2,-6,5,5,3,260,'#c4ccff',target=(0,0,.6)); area(0,-3,5,4,2,120,'#ffe0d0',target=(0,1.5,.8))
    return dict(exposure=-.05,f=1.6)
def march():
    """お祭りの広場"""
    r=random.Random(9); box(0,30,-.4,140,60,.4,mat('#8fd878',.95),0)
    for i in range(20):
        for j in range(13): x=-3.6+i*.38+(j%2)*.19; box(x,-3+j*.38,-.02,.365,.365,.028,mat(r.choice(['#f2e2cc','#ead6bc','#f8ecda','#e6d0b4']),.7),.012,seg=1)
    # お城
    wl=mat('#fff6ec',.7); rf=mat('#ff7aa8',.5); bl=mat('#6fb8f0',.5)
    before=set(bpy.data.objects)
    box(0,21,0,7,2.6,3.0,wl,.05); [box(-3.2+i*.58,19.75,3.0,.32,.3,.34,wl,.02) for i in range(12)]; box(0,19.6,0,1.5,.2,1.7,mat('#8a5a3c',.6),.02); cyl((0,19.55,1.7),(0,19.75,1.7),.75,mat('#8a5a3c',.6),40)
    for x,h,R,c in((-3.6,4.4,.85,rf),(3.6,4.4,.85,rf),(-1.6,5.6,.7,bl),(1.6,5.6,.7,bl),(0,7.0,.85,rf)):
        y=20.4 if abs(x)>2 else 22; cyl((x,y,0),(x,y,h),R,wl,36); cyl((x,y,h),(x,y,h+1.7*R+.6),R*1.25,c,36,r2=.02); cyl((x,y,h+1.7*R+.6),(x,y,h+1.7*R+1.5),.03,mat('#ffffff'),6); q=h+1.7*R+1.45
        me=bpy.data.meshes.new('fl'); me.from_pydata([(x,y,q),(x,y,q-.5),(x+.8,y,q-.25)],[],[(0,1,2)]); link(bpy.data.objects.new('fl',me),mat('#ffd24a',.6,emit=.2)); [box(x,y-R-.0,h*.5+k*.9,.26,.06,.42,mat('#5a86b8',.3),.02) for k in range(2)]
    for o in set(bpy.data.objects)-before: o.location=Vector((o.location.x*1.25,(o.location.y-21)*1.25+100,o.location.z*1.25)); o.scale=[q*1.25 for q in o.scale]
    for i in range(30): x=r.choice([-1,1])*r.uniform(6.5,17); tree(x,r.uniform(56,90),r.uniform(1.7,2.5),i,i%3)
    # テントと木
    def tent(x,y,c):
        for a in(-1,1):
            for b in(-1,1): cyl((x+a*.62,y+b*.5,0),(x+a*.62,y+b*.5,1.25),.03,mat('#ffffff',.5),8)
        n=12
        for k in range(n):
            a0,a1=2*math.pi*k/n,2*math.pi*(k+1)/n; me=bpy.data.meshes.new('t'); R=.98; me.from_pydata([(x,y,1.95),(x+R*math.cos(a0),y+R*.8*math.sin(a0),1.22),(x+R*math.cos(a1),y+R*.8*math.sin(a1),1.22),(x+R*math.cos(a1),y+R*.8*math.sin(a1),1.06),(x+R*math.cos(a0),y+R*.8*math.sin(a0),1.06)],[],[(0,1,2),(1,4,3,2)]); link(bpy.data.objects.new('t',me),mat(c if k%2 else '#ffffff',.6))
        box(x,y-.35,0,1.2,.35,.62,mat('#d69a62',.5),.02); sph(x,y,2.0,.06,mat('#ffd24a',.4),2)
    tent(-2.25,4.2,'#ff6f9c'); tent(2.4,4.4,'#4fa8f0'); [tree(x,y,s,i,i%2) for i,(x,y,s) in enumerate(((-3.3,9,.95),(3.5,10,1.0),(-4.6,16,1.3),(4.9,17,1.3),(-3.3,24,1.4),(3.4,26,1.4)))]
    F=['#ff7aa8','#ffd24a','#5fc4ff','#a87bff','#7fe0a8']
    for sx in(-1,1): cyl((sx*1.95,2.6,0),(sx*1.95,2.6,2.75),.035,mat('#ffffff',.5),10); sph(sx*1.95,2.6,2.78,.07,mat('#ffd24a',.4),2)
    bunting((-1.95,2.6,2.68),(1.95,2.6,2.68),.2,14,F,.21); bunting((-4.6,2.6,2.9),(-1.95,2.6,2.68),.18,10,F,.21); bunting((1.95,2.6,2.68),(4.6,2.6,2.9),.18,10,F[::-1],.21); bunting((-3,.6,2.72),(3,.9,2.86),.16,18,F[::-1],.2)
    for i in range(12): x,y,z=r.uniform(-4,4),r.uniform(9,18),r.uniform(3.4,6.6); sph(x,y,z,.3,mat(F[i%5],.25,coat=.6),4,(1,1,1.2)); cyl((x,y,z-.35),(x,y,z-1.2),.008,mat('#ffffff'),5)
    sky('#3fa4ff','#8fd2ff','#dff4ff',.95); sun(44,-34,3.7,'#fff0cc',2); wm=mat('#ffffff',.95,emit=.25)
    for i,(x,z,s) in enumerate(((-11,18,2.0),(10,21,2.0),(-2,25,1.6),(20,17,2.4),(-21,22,2.2))): cloud(x,120,z,s,wm,i)
    area(-2,-6,5,5,3,160,'#fff6e8',target=(0,0,.6))
    return dict(exposure=-.42,day=1,f=1.2)
SC=dict(milk=milk,click=click,juggle=juggle,count=count,band=band,puddle=puddle,march=march)
def main(n,scale,spp,out):
    kit.reset(); r=SC[n](); tx,ty,dist,pit=CAM[n]; p=math.radians(pit); U=1/500; sc=bpy.context.scene
    W,H=int(1012*scale)//2*2,int(911*scale)//2*2; ASP=1012/911; keep=1-.34*min(1,(16/9-ASP)/(16/9-.6)); t=math.tan(math.radians(7))*16/9*keep/ASP
    c=bpy.data.cameras.new('c'); o=bpy.data.objects.new('c',c); sc.collection.objects.link(o); sc.camera=o; sc.render.resolution_x=W; sc.render.resolution_y=H; c.sensor_fit='VERTICAL'; c.sensor_height=24; c.lens=12/t; c.clip_end=5000
    o.location=(tx*U,-math.cos(p)*dist*U,(ty+math.sin(p)*dist)*U); o.rotation_euler=(math.pi/2-p,0,0)
    if r.get('f'): c.dof.use_dof=True; c.dof.focus_distance=dist*U; c.dof.aperture_fstop=r['f']
    render(out,spp,exposure=r.get('exposure',0),bounces=r.get('bounces',5))
if __name__=='__main__': a=sys.argv[1:]; main(a[0],float(a[1]),int(a[2]),a[3])

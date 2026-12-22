"""エンディングの背景"""
import sys, math, random
import os; HERE=os.path.dirname(os.path.abspath(__file__))+'/'; sys.path.insert(0,HERE)
from kit import *
import kit
from scenes import glow, strip, hexa, NEON, T, floor_grid, box
import scenes

def sky(top,mid,low,strength=1.0,sun=None):
    w=bpy.data.worlds.new('w'); bpy.context.scene.world=w; w.use_nodes=True; nt=w.node_tree; b=nt.nodes['Background']; L=nt.links.new
    tc=nt.nodes.new('ShaderNodeTexCoord'); sp=nt.nodes.new('ShaderNodeSeparateXYZ'); L(tc.outputs['Generated'],sp.inputs[0]); cr=nt.nodes.new('ShaderNodeValToRGB'); L(sp.outputs['Z'],cr.inputs[0]); e=cr.color_ramp.elements
    e[0].position=0; e[0].color=(*lin(low),1); e[1].position=.62; e[1].color=(*lin(top),1); q=e.new(.2); q.color=(*lin(mid),1); L(cr.outputs[0],b.inputs[0]); b.inputs[1].default_value=strength
def sun(rx,rz,power,col,ang=2):
    l=bpy.data.lights.new('s','SUN'); l.energy=power; l.color=lin(col); l.angle=math.radians(ang); o=bpy.data.objects.new('s',l); link(o); o.rotation_euler=(math.radians(rx),0,math.radians(rz)); return o
def cloud(x,y,z,s,m,seed=0,flat=.55):
    r=random.Random(seed)
    for i in range(9): sph(x+r.uniform(-1.6,1.6)*s,y+r.uniform(-.5,.5)*s,z+r.uniform(-.12,.32)*s,s*r.uniform(.45,.95),m,3,(1,1,flat+.2))
def tree(x,y,s,seed=0,kind=0):
    r=random.Random(seed); cyl((x,y,0),(x,y,1.1*s),.13*s,mat('#8a5a3c',.8),12)
    g=['#5fc46a','#74d07a','#4db56a','#8bd97c'][seed%4]
    if kind==0:
        for i in range(5): sph(x+r.uniform(-.5,.5)*s,y+r.uniform(-.4,.4)*s,(1.7+r.uniform(-.3,.7))*s,r.uniform(.55,.8)*s,mat(g,.8),3)
    else:
        for i in range(3): cyl((x,y,(.7+i*.62)*s),(x,y,(1.75+i*.62)*s),(.85-.2*i)*s,mat(g,.8),18,r2=.03)

def building(x,y,w,d,h,col,night,seed,face=-1):
    """窓つきのビル（face：通りに向く側）"""
    r=random.Random(seed); box(x,y,0,w,d,h,mat(col,.75),.05); box(x,y,h,w*.94,d*.94,.18,mat('#5c5870' if night else '#cfc8d8',.8),.03)
    if r.random()<.6: box(x+w*.15,y,h+.15,w*.3,d*.3,.7,mat(col,.8),.03)
    nx=max(2,int(w/.85)); nz=int(h/1.05); lit=['#ffd98a','#ffc27a','#a8dcff','#ffb0d8']
    for k in range(nz):
        for i in range(nx):
            z=.95+k*1.05; 
            if z+.7>h: continue
            xx=x-w/2+w*(i+.5)/nx; on=night and r.random()<.5; m=glow(r.choice(lit),9) if on else mat('#2b2f55' if night else '#8fc8e8',.15,spec=.9)
            box(xx,y-d/2-.01,z,w/nx*.62,.05,.62,m,0)
        ny=max(2,int(d/.95))
        for i in range(ny):
            z=.95+k*1.05
            if z+.7>h: continue
            yy=y-d/2+d*(i+.5)/ny; on=night and r.random()<.5; m=glow(r.choice(lit),9) if on else mat('#2b2f55' if night else '#8fc8e8',.15,spec=.9)
            box(x-face*(w/2+.01),yy,z,.05,d/ny*.6,.62,m,0)

def city(P,night=False):
    gw=1.0 if P else 2.0; r=random.Random(5)
    box(0,18,-.2,90,70,.2,mat('#4a4a66' if night else '#b9b4c6',.9),0); box(0,14,0,5.2 if P else 9,60,.02,mat('#2a2a40' if night else '#5d5b72',.7 if not night else .25),0)
    for k in range(18): box(0,-12+k*3.0,.02,.16,1.4,.01,mat('#ffffff',.6),0)
    for k in range(9 if P else 15): box(-2.2+k*.55 if P else -4+k*.57,-7.4,.02,.32,1.5,.012,mat('#ffffff',.6),0)
    cols=['#7a6fb0','#5f5a94','#8a6aa8','#5a6aa4'] if night else ['#ffb8a0','#ffe0a0','#a8d8f0','#c8b8f0','#ffc8d8','#b8e8c8']
    for sx in(-1,1):
        y=-6.5; k=0
        while y<34:
            w=r.uniform(3,4.6); d=r.uniform(3.2,4.8); h=r.uniform(4.5,9)*(1+y*.022); building(sx*((2.6 if P else 4.6)+.9+w/2),y+d/2,w,d,h,r.choice(cols),night,k*2+(1 if sx>0 else 0),sx); y+=d+.35; k+=1
        for q in range(6):   # 街灯
            yy=-6+q*5; x=sx*(3.0 if P else 5.0); cyl((x,yy,0),(x,yy,3.0),.05,mat('#3a3850',.4,.5),10); cyl((x,yy,3.0),(x-sx*.6,yy,3.15),.04,mat('#3a3850',.4,.5),8); sph(x-sx*.62,yy,3.08,.13,glow('#ffd9a0',22) if night else mat('#fff7e0',.4),2)
            if night and q<4: point(x-sx*.62,yy,2.9,60,'#ffc27a',.1)
    for i in range(16): bw=r.uniform(4,8); building(-40+i*5.4+r.uniform(-1,1),40+r.uniform(0,10),bw,5,r.uniform(12,24),r.choice(cols),night,99+i,1)
    if night:
        sky('#0a0a2c','#2a1c64','#7a3a86',.7); 
        rr=random.Random(3)
        for i in range(240): x,z=rr.uniform(-90,90),rr.uniform(20,130); sph(x,150,z,rr.choice([.16,.2,.32]),glow('#ffffff',18),1)
        sph(-13 if P else -32,120,62,6.5,mat('#fff2d0',emit=1.3,ecol='#fff0c8'),4); area(0,-12,9,10,4,500,'#8f7bff',target=(0,0,0))
    else:
        sky('#4fb4ff','#a8deff','#ffe8d8',1.0); sun(48,-30,3.4,'#fff0d8'); wm=mat('#ffffff',.9,emit=.25)
        for i,(x,z,s) in enumerate(((-14,38,4.2),(16,46,5),(2,58,4),(-34,52,6),(38,40,5.5))): cloud(x*(.7 if P else 1.4),110,z,s,wm,i)
    return dict(cam=((0,-13.5,1.8),62 if P else 42,.62 if P else .66),exposure=.1 if night else -.1,bounces=4)

def alley(P):
    """雨の路地裏（底辺）"""
    W=3.6 if P else 7.5; bw,bh=.5,.2; random.seed(8); ms=[mat(c,.8) for c in('#3a4266','#424b72','#33395a','#4a5480')]
    box(0,.2,0,W+.4,.2,9,mat('#1a1d34',.9),0)
    for rr_ in range(40):
        for k in range(int(W/bw)+2): box(-W/2+(k-.5*(rr_%2))*bw,.09,rr_*bh,bw-.022,.05+.02*random.random(),bh-.022,random.choice(ms),.01,seg=1)
    for sx in(-1,1):
        for rr_ in range(40):
            for k in range(20): box(sx*(W/2+.06),-.25-(k+.5*(rr_%2))*bw,rr_*bh,.06,bw-.022,bh-.022,random.choice(ms),0)
    box(0,-5,-.1,W+1,11,.1,mat('#2a3050',.12,spec=.8),0)
    for i,(x,y,r) in enumerate(((-.7,-2.6,.7),(.8,-4.4,.9),(-.3,-6.2,.8))): cyl((x,y,0),(x,y,.006),r,mat('#1a2040',.02,spec=1),40)
    box(-W/2+.75,-.4,0,1.2,.75,1.05,mat('#3f6a5a',.5,.2),.05); box(-W/2+.75,-.42,1.05,1.28,.82,.09,mat('#2f5246',.5,.2),.03)
    kenney('trashcan',W/2-.5,-.8,0,1.9,0,pal={'metal':'#8a90a8','_defaultMat':'#8a90a8'}); kenney('cardboardBoxOpen',W/2-.75,-2.3,0,2.4,-20,pal={'_defaultMat':'#b98f5c'}); kenney('cardboardBoxClosed',W/2-.42,-1.7,0,2.0,10,pal={'_defaultMat':'#a57f50'}); kenney('books',-W/2+.6,-1.4,0,2.4,20)
    box(.35 if P else 1,-.06,2.35,1.5,.12,.72,mat('#14142a',.5),.04); neon('0人',.35 if P else 1,-.15,2.7,.62,'#ff4f7a',22,.02); point(.35 if P else 1,-.8,2.6,110,'#ff5f8a',.2)
    for sx in(-1,1): cyl((sx*(W/2-.12),.02,0),(sx*(W/2-.12),.02,8),.07,mat('#59618a',.4,.5),12)
    lx=-W/2+.7; cyl((lx,0,3.7),(lx,-.7,3.9),.035,mat('#2b2f4a',.4,.5),10); cyl((lx,-.7,3.9),(lx,-.7,3.72),.24,mat('#2b2f4a',.4,.5),20,r2=.05); sph(lx,-.7,3.68,.1,glow('#ffd08a',24),2); spot(lx,-.7,3.6,(lx+.5,-1.6,0),1500,'#ffc27a',95,.8,.15); point(lx,-1.1,3.3,90,'#ffc27a',.2)
    area(0,-8.5,6,4,2,900,'#7f9aff',target=(0,-1,1)); area(0,-3,8,3,2,420,'#8f7bff',target=(0,0,1)); world('#2a3570',1.0)
    return dict(cam=((0,-8.2,1.55),64 if P else 42,.6),exposure=.25)

def heaven(P):
    """雲の上（神）"""
    sky('#3f8cf0','#ffb8a8','#ffd9b0',.62); sun(38,28,2.3,'#ffdca0',4); m=mat('#ffffff',.95,emit=.12,ecol='#ffe8f4'); m2=mat('#ffe6f2',.95,emit=.08,ecol='#ffd0ea'); r=random.Random(2)
    for i in range(46 if P else 80):
        y=r.uniform(-6,30); x=r.uniform(-1,1)*(4+y*.5+(0 if P else 6)); cloud(x,y,-1.0+r.uniform(-.2,.1),r.uniform(.9,1.7)*(1+y*.03),m if i%3 else m2,i,.4)
    st=mat('#fff4e2',.35,coat=.4); go=mat('#ffc94a',.2,1.0)
    for sx in(-1,1):
        for k in range(4):
            x=sx*((1.9 if P else 3.6)+k*.35); y=3+k*4.2; cyl((x,y,-.4),(x,y,4.6),.3,st,28); cyl((x,y,4.6),(x,y,4.9),.32,go,28,r2=.5); box(x,y,4.9,1.1,1.1,.2,st,.04); box(x,y,-.45,1.0,1.0,.3,st,.04); torus(x,y,.1,.34,.04,go)
    for k in range(4):
        R=(1.9 if P else 3.6)+k*.35
        for q in range(24): a0,a1=math.pi*q/24,math.pi*(q+1.15)/24; cyl((R*math.cos(a0),3+k*4.2,5.1+R*math.sin(a0)),(R*math.cos(a1),3+k*4.2,5.1+R*math.sin(a1)),.17,st if k%2 else go,18)
    for i in range(9): box(0,2+i*1.4,-.62+i*.14,2.6 if P else 4,1.4,.14,mat('#fff8ec',.4,coat=.3),.03)
    text('な',0,19,7.4,4.2,go,.4,bev=.07); point(0,14,5,900,'#ffd98a',2)
    for i in range(14):
        a=math.pi*i/13; cyl((0,24,6),(60*math.cos(a),26,6+60*math.sin(a)),.05,beam_mat('#ffe9a0',.6),20,r2=2.2,caps=False).visible_shadow=False
    area(0,-9,5,6,2,120,'#ffe4f4',target=(0,-2,0))
    return dict(cam=((0,-10.5,1.7),60 if P else 42,.62),exposure=-.45,bounces=5)

def palace(P):
    """独裁者の広間"""
    W=5 if P else 11; D=16; H=9; wall=mat('#5a1626',.7); go=mat('#e8b03a',.22,1.0); mb=mat('#2a1018',.08,spec=.9)
    box(0,.1,0,W+2,.2,H,wall,0); box(0,-D/2,-.1,W+4,D+4,.1,mb,0); [box(sx*(W/2+.6),-D/2,0,.2,D,H,wall,0) for sx in(-1,1)]
    for i in range(int(W/1.0)+1): x=-W/2+i*W/int(W/1.0); box(x,-.02,0,.08,.06,H,go,.01)
    box(0,-7,0,1.9 if P else 2.6,14,.03,mat('#b3121f',.85),.004); [box(sx*(.9 if P else 1.25),-7,.03,.09,14,.012,go,0) for sx in(-1,1)]
    for i in range(5): box(0,-.9-.42*(4-i),0,(2.6 if P else 5)+.3*(4-i),.42+.02,.17*(i+1),mat('#6e1c2c',.3),.015); box(0,-1.12-.42*(4-i),.17*(i+1)-.03,(2.6 if P else 5)+.3*(4-i),.02,.03,go,0)
    # 玉座
    z=.85; box(0,-.62,z,1.15,.8,.5,mat('#b3121f',.6),.08); box(0,-.24,z,1.25,.22,2.1,mat('#b3121f',.6),.1); [box(sx*.66,-.55,z,.17,.9,.9,go,.05) for sx in(-1,1)]; [sph(sx*.62,-.24,z+2.2,.13,go,3) for sx in(-1,1)]; torus(0,-.36,z+2.35,.34,.05,go,rot=(math.pi/2,0,0)); text('な',0,-.38,z+2.35,.42,go,.03)
    for sx in(-1,1):
        for k in range(4):
            x=sx*(W/2-.15); y=-1.6-k*3.4; cyl((x,y,.3),(x,y,H),.34,mat('#c9a0a0',.25,coat=.5),28); box(x,y,0,.95,.95,.32,go,.03); torus(x,y,.45,.38,.05,go)
        for k in range(3):
            x=sx*(W/2-.55); y=-3.2-k*3.4; q=[(x-sx*.02,y-.55,6.8),(x-sx*.02,y+.55,6.8),(x-sx*.02,y+.55,2.7),(x-sx*.02,y-.55,2.7)]
        x=sx*(1.65 if P else 3.4); box(x,-.12,2.9,1.0 if P else 1.7,.03,4.4,mat('#d11f33',.75),.01); box(x,-.14,2.86,1.05 if P else 1.75,.05,.12,go,.01); box(x,-.14,7.25,1.15 if P else 1.9,.07,.1,go,.01); text('な',x,-.17,5.1,.95 if P else 1.5,go,.02)
    for y in(-3,-8): 
        torus(0,y,6.9,.95,.05,go,seg=60); cyl((0,y,6.9),(0,y,H),.02,go,8)
        for i in range(10): a=i*math.pi/5; sph(.95*math.cos(a),y+.95*math.sin(a),7.08,.07,glow('#ffd08a',24),2)
        point(0,y,6.6,620,'#ffe0b8',.5)
    spot(0,-6,8.5,(0,-.5,1.4),1500,'#ffe6b0',26,.5,.3); area(0,-14,6,4,1,620,'#ffd8d0',target=(0,-3,0)); world('#4a2030',.7)
    return dict(cam=((0,-12.6,1.75),60 if P else 42,.61),exposure=.05)

def park(P):
    """平和な公園"""
    sky('#58bcff','#b8e8ff','#fff4dc',1.0); sun(46,34,3.6,'#fff2d0',2); g=mat('#7fd06a',.9); r=random.Random(4)
    box(0,20,-.3,120,80,.3,g,0)
    for i,(x,y,s) in enumerate(((-16,34,13),(14,38,16),(0,50,20),(-34,44,18),(36,46,19))): sph(x*(.55 if P else 1),y,-s*.55,s,mat(['#74c862','#86d672','#6cc066','#94de80','#7ccc6c'][i],.9),5,(1.5,1,1))
    for i in range(26): sph(math.sin(i*.35)*1.1*(1+i*.07),-7+i*1.35,-.02,.95*(1+i*.02),mat('#ffe9c0',.9),3,(1,1,.03))
    for i in range(22 if P else 46):
        y=r.uniform(0,30); x=r.choice([-1,1])*(2.4+r.random()*(2+y*.45+(0 if P else 6))); tree(x,y,r.uniform(.8,1.3),i,i%3==0)
    fl=[mat(c,.7) for c in('#ff7fb0','#ffd24a','#ffffff','#c08bff','#ff9a5a')]
    for i in range(160 if P else 320):
        y=r.uniform(-7,8); x=r.choice([-1,1])*(1.4+r.random()*(2.4 if P else 8)); sph(x,y,.12,.06,fl[i%5],1); cyl((x,y,0),(x,y,.11),.012,mat('#4da858',.8),5)
    for sx in(-1,1): kenney('bench',sx*(2.2 if P else 4),-1.0,0,2.6,sx*-18,pal={'wood':'#d08a50'})
    # 風船と噴水
    cyl((0,5.5,0),(0,5.5,.45),1.7,mat('#e8e4f4',.4),48); cyl((0,5.5,.4),(0,5.5,.46),1.52,mat('#5fc4ff',.05,spec=1),48); cyl((0,5.5,0),(0,5.5,1.6),.18,mat('#e8e4f4',.4),20); cyl((0,5.5,1.5),(0,5.5,1.65),.3,mat('#e8e4f4',.4),32,r2=.75); sph(0,5.5,2.0,.3,mat('#ffd24a',.2,1.0),3)
    wm=mat('#ffffff',.95,emit=.22)
    for i,(x,z,s) in enumerate(((-15,34,4),(17,42,5),(1,54,4.4),(-38,46,6),(40,34,5))): cloud(x*(.65 if P else 1.3),95,z,s,wm,i)
    for i in range(9): x,y,z=r.uniform(-1,1)*(3 if P else 9),r.uniform(3,14),r.uniform(3.6,8); sph(x,y,z,.36,mat(['#ff5fa8','#ffd24a','#5fc4ff','#a87bff'][i%4],.2,coat=.6),4,(1,1,1.2)); cyl((x,y,z-.42),(x,y,z-1.7),.008,mat('#ffffff'),5)
    return dict(cam=((0,-11,1.7),60 if P else 42,.62),exposure=-.15,bounces=4)

def cabinet(x,y,rz,col,tex,seed=0):
    R=Euler((0,0,math.radians(rz))).to_matrix(); O=Vector((x,y,0)); f=lambda a,b,c:tuple(O+R@Vector((a,b,c)))
    body=mat('#17123a',.4,coat=.4); prof=[(.45,0),(-.45,0),(-.45,.85),(-.62,.95),(-.62,1.05),(-.28,1.2),(-.12,1.85),(-.42,2.0),(-.42,2.3),(.45,2.3)]
    n=len(prof); vs=[f(-.42,b,c) for b,c in prof]+[f(.42,b,c) for b,c in prof]; me=bpy.data.meshes.new('cab'); me.from_pydata(vs,[],[tuple(reversed(range(n))),tuple(range(n,2*n))]+[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]); link(bpy.data.objects.new('cab',me),body)
    quad([f(-.35,-.285,1.24),f(.35,-.285,1.24),f(.35,-.135,1.82),f(-.35,-.135,1.82)],imgmat(T+tex,emit=2.0,extend='EXTEND')); quad([f(-.38,-.425,2.03),f(.38,-.425,2.03),f(.38,-.425,2.27),f(-.38,-.425,2.27)],glow(col,8)); 
    t=text('な',*f(0,-.44,2.15),.24,mat('#ffffff',.5),.004,rot=(math.pi/2,0,math.radians(rz)))
    for s in(-1,1):
        for (a,b),(c,d) in zip(prof[1:-1],prof[2:]): strip(f(s*.425,a,b),f(s*.425,c,d),col,12,.012)
    for i in range(5): p=f(-.22+i*.11,-.5,1.1); sph(*p,.032,mat(NEON[i%4],.2,emit=.6),2)

def arcade(P):
    """世界中がゲーセン"""
    W=5 if P else 12; D=18; H=4.6; box(0,-D/2,-.1,W+6,D+4,.1,mat('#140c30',.1,spec=.9),0); box(0,.2,0,W+6,.2,H,mat('#22124e',.7),0); box(0,-D/2,H,W+6,D+4,.1,mat('#120a2c',.8),0)
    [box(sx*(W/2+.6),-D/2,0,.2,D,H,mat('#22124e',.7),0) for sx in(-1,1)]; floor_grid(W+1,D,0,1.0,'#a24bff',1.3,.01); tx=['led_a.png','led_side_w.png','scr1.png','led_dome.png','p_live.png']
    for k in range(6):
        for sx in(-1,1): cabinet(sx*(W/2-.05),-1.6-k*1.9,sx*-90,NEON[(k+(sx>0))%4],tx[(k*2+(sx>0))%5])
    for i in range(3 if P else 8): cabinet((i-(1 if P else 3.5))*1.25,-.55,0,NEON[i%4],tx[i%5])
    neon('NA GAMES',0,-.05,3.45,.62 if P else 1.0,'#ff4fa3',24,.022); point(0,-1,3.4,120,'#ff5fb4',.4)
    for k in range(5):
        for sx in(-1,1): strip((sx*1.1 if P else sx*2.6,-1-k*3.4,H-.04),(sx*1.1 if P else sx*2.6,-3.6-k*3.4,H-.04),NEON[(k+(sx>0)*2)%4],20,.03); point(sx*1.1 if P else sx*2.6,-2.3-k*3.4,H-.5,90,NEON[(k+(sx>0)*2)%4],.4)
    area(0,-14,4,4,1,130,'#b48bff',target=(0,-3,0)); world('#1a1040',.4)
    return dict(cam=((0,-13.2,1.6),58 if P else 42,.6),exposure=.25)

def mirror(P):
    """鏡の世界：左右がまったく同じ部屋"""
    W=5.2 if P else 11; H=5.6; D=11; box(0,.1,0,W+2,.2,H,mat('#9a86dc',.6),0); box(0,-D/2,-.1,W+2,D+2,.1,mat('#cbbcf2',.08,spec=.9),0); box(0,-D/2,H,W+2,D+2,.1,mat('#8f7ccc',.8),0); [box(sx*(W/2+.1),-D/2,0,.2,D,H,mat('#8a76cc',.6),0) for sx in(-1,1)]
    go=mat('#f0c860',.2,1.0)
    for sx in(-1,1):
        n=2 if P else 4
        for i in range(n):
            x=sx*(.72+i*1.3); box(x,-.03,.5,1.0,.08,3.4,go,.05); box(x,-.08,.6,.84,.03,3.2,mat('#e8f4ff',.02,1.0),.02)
            for k in range(6): sph(x-.5*0+sx*0+(-.46),-.12,.9+k*.52,.05,glow('#fff0c8',22),2); sph(x+.46,-.12,.9+k*.52,.05,glow('#fff0c8',22),2)
        kenney('pottedPlant',sx*(W/2-.55),-.7,0,2.3,0); kenney('stoolBar',sx*(1.75 if P else 3.4),-1.6,0,1.9,0,pal={'carpet':'#ff8fc4','wood':'#c39a6b'}); kenney('lampRoundFloor',sx*(W/2-.5),-2.6,0,2.4,0,emit={'lamp':3},pal={'lamp':'#fff0d8'}); point(sx*(W/2-.5),-2.8,2.0,50,'#ffe0b0',.2)
    for y in(-2.5,-6): torus(0,y,H-.7,1.1,.04,go,seg=60); [sph(1.1*math.cos(a*math.pi/6),y+1.1*math.sin(a*math.pi/6),H-.62,.07,glow('#fff0c8',24),2) for a in range(12)]; point(0,y,H-1,150,'#fff0d8',.6)
    q=area(0,-9,4,5,1.5,120,'#d8c8ff',target=(0,-2,1)); q.visible_glossy=False; world('#8a7ad0',.35)
    return dict(cam=((0,-9.6,1.65),60 if P else 42,.6),exposure=-.95)

def clock(P):
    """時計の空間（タイムループ）"""
    w=bpy.data.worlds.new('w'); bpy.context.scene.world=w; w.use_nodes=True; nt=w.node_tree; b=nt.nodes['Background']; L=nt.links.new; tc=nt.nodes.new('ShaderNodeTexCoord'); no=nt.nodes.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value=2; no.inputs['Detail'].default_value=6; no.inputs['Distortion'].default_value=2.5; L(tc.outputs['Generated'],no.inputs['Vector']); cr=nt.nodes.new('ShaderNodeValToRGB'); L(no.outputs['Fac'],cr.inputs[0]); e=cr.color_ramp.elements; e[0].position=.35; e[0].color=(*lin('#0a0628'),1); e[1].position=.72; e[1].color=(*lin('#8a4ad8'),1); q=e.new(.55); q.color=(*lin('#2c1470'),1); L(cr.outputs[0],b.inputs[0]); b.inputs[1].default_value=.7
    r=random.Random(6); go=mat('#e8b84a',.22,1.0); face=mat('#fff4d8',.5); ink=mat('#2a1450',.5)
    def ck(x,y,z,R,rx,rz,hh):
        M=Matrix.Translation((x,y,z))@Euler((rx,0,rz)).to_matrix().to_4x4(); f=lambda a,b_,c:tuple(M@Vector((a,b_,c)))
        cyl(f(0,.06*R,0),f(0,-.04*R,0),R,face,72); t=torus(*f(0,0,0),R,.09*R,go,seg=90); t.rotation_euler=(M.to_3x3()@Euler((math.pi/2,0,0)).to_matrix()).to_euler()
        for k in range(12): a=k*math.pi/6; cyl(f(math.sin(a)*R*.74,-.05*R,math.cos(a)*R*.74),f(math.sin(a)*R*.88,-.05*R,math.cos(a)*R*.88),(.035 if k%3==0 else .018)*R,ink,8)
        for a,l,wd in((hh,.48,.045),(hh*5.3,.72,.03)): cyl(f(0,-.07*R,0),f(math.sin(a)*R*l,-.07*R,math.cos(a)*R*l),wd*R,ink,10)
        sph(*f(0,-.08*R,0),.07*R,go,3)
    ck(0,14,5.4,4.0 if P else 4.6,-.1,0,1.0)
    for i in range(26 if P else 52):
        a=i*.62; d=3.4+i*(.32 if P else .34); y=2+i*1.1; ck(math.cos(a)*d*(.72 if P else 1.35),y,2.8+math.sin(a)*d*.9,r.uniform(.45,1.0)*(1+y*.02),r.uniform(-.5,.5),r.uniform(-.7,.7),r.uniform(0,6))
    cyl((0,-3,-.3),(0,-3,0),3.6,mat('#1c1048',.1,spec=.9),96); torus(0,-3,0,3.6,.03,glow('#c08bff',18),seg=120)
    for k in range(12): a=k*math.pi/6; box(3.1*math.sin(a),-3+3.1*math.cos(a),0,.12,.5,.02,glow('#ffd24a',12),0,rot=(0,0,-a))
    for a,l in((.7,1.8),(3.9,2.6)): cyl((0,-3,.02),(l*math.sin(a),-3+l*math.cos(a),.02),.05,glow('#ffd24a',12),8)
    area(-6,-7,7,4,4,900,'#ffe0b0',target=(0,6,3)); area(6,-4,2,4,4,500,'#b07bff',target=(0,6,3)); area(0,-9,5,4,1,160,'#d8c0ff',target=(0,-3,0))
    return dict(cam=((0,-9.8,1.8),60 if P else 42,.62),exposure=.1)

def nafy(P):
    """すべてが「な」"""
    sky('#ff5fae','#ff8fc8','#ffd0e8',1.0); sun(42,-28,3.0,'#fff0f8',3); r=random.Random(3); ms=[mat(c,.3,coat=.6) for c in('#ff3f9b','#ffffff','#ffd24a','#a24bff','#3fc8ff','#ff8fc8')]
    box(0,20,-.3,140,90,.3,mat('#ff9fd0',.5),0)
    for j in range(22):
        y=1.5+j*1.55; n=int((4 if P else 9)+j*.75)
        for i in range(-n,n+1):
            x=i*1.3+(.65 if j%2 else 0)+r.uniform(-.1,.1); s=r.uniform(1.0,1.5)
            text('な',x,y,s*.42,s,r.choice(ms),.16,rot=(math.pi/2+r.uniform(-.2,.2),0,r.uniform(-.35,.35)),bev=.03)
    for i in range(34 if P else 70):
        y=r.uniform(4,34); x=r.uniform(-1,1)*(2+y*.42)*(1 if P else 2); z=r.uniform(3.5,5+y*.6); s=r.uniform(.8,1.9)*(1+y*.03); text('な',x,y,z,s,r.choice(ms),.2,rot=(math.pi/2+r.uniform(-.6,.6),r.uniform(-.5,.5),r.uniform(-.8,.8)),bev=.035)
    text('な',0,44,17,17,mat('#ffffff',.35,coat=.6),1.4,bev=.25); area(0,-10,5,6,2,200,'#ffffff',target=(0,0,0))
    return dict(cam=((0,-10.5,1.8),60 if P else 42,.62),exposure=-.2,bounces=4)

SC=dict(city=city,citynight=lambda P:city(P,True),alley=alley,heaven=heaven,palace=palace,park=park,arcade=arcade,mirror=mirror,clock=clock,nafy=nafy)
if __name__=='__main__':
    a=sys.argv[1:]; scenes.SC.update(SC); scenes.main(a[0],a[1]=='p',float(a[2]),int(a[3]),a[4])

# LED の画面・モニターの絵を作る
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import math, random, os
F=lambda s: ImageFont.truetype(os.path.dirname(os.path.abspath(__file__))+'/mochiy.ttf',s)
def grad(w,h,cs,ang=0):
    im=Image.new('RGB',(w,h)); px=im.load()
    c=[tuple(int(x[i:i+2],16) for i in(1,3,5)) for x in cs]; n=len(c)-1
    ca,sa=math.cos(ang),math.sin(ang)
    for y in range(h):
        for x in range(w):
            t=max(0,min(.9999,(x/w-.5)*ca+(y/h-.5)*sa+.5))*n; k=int(t); f=t-k; px[x,y]=tuple(int(c[k][i]*(1-f)+c[k+1][i]*f) for i in range(3))
    return im
def led(path,w,h,cs,word='な',size=.8,rays=True,small=True,bars=False):
    s=2; im=grad(w//4,h//4,cs,.9).resize((w,h),Image.BICUBIC); d=ImageDraw.Draw(im,'RGBA'); cx,cy=w/2,h/2
    if rays:
        R=max(w,h)*1.2
        for i in range(24):
            if i%2: continue
            a0,a1=i*math.pi/12,(i+1)*math.pi/12; d.polygon([(cx,cy),(cx+R*math.cos(a0),cy+R*math.sin(a0)),(cx+R*math.cos(a1),cy+R*math.sin(a1))],fill=(255,255,255,34))
    if small:
        random.seed(4); f=F(int(h*.09))
        for i in range(26): d.text((random.random()*w,random.random()*h),'な',font=f,fill=(255,255,255,60),anchor='mm')
    if bars:
        for i in range(28):
            bh=h*(.08+.3*abs(math.sin(i*1.7)*math.cos(i*.6))); d.rounded_rectangle((w*(i+.15)/28,h-bh,w*(i+.85)/28,h+20),8,fill=(255,255,255,90))
    f=F(int(h*size)); 
    for sw,col in((int(h*.07),(40,10,80,255)),(int(h*.035),(255,255,255,255))): d.text((cx,cy),word,font=f,fill=col,anchor='mm',stroke_width=sw,stroke_fill=col)
    d.text((cx,cy),word,font=f,fill=(255,70,160,255),anchor='mm')
    # LED のつぶつぶ
    g=Image.new('L',(w,h),255); gd=ImageDraw.Draw(g)
    for x in range(0,w,6): gd.line([(x,0),(x,h)],fill=150)
    for y in range(0,h,6): gd.line([(0,y),(w,y)],fill=150)
    im=Image.composite(im,Image.new('RGB',(w,h),(6,4,14)),g); im.save(path)
def screen_stream(path,w=640,h=360,viewers='0'):
    im=grad(w//4,h//4,['#1b1340','#3b1d6e','#0f1030'],.7).resize((w,h)); d=ImageDraw.Draw(im,'RGBA')
    d.rounded_rectangle((20,20,w*.68,h*.74),14,fill=(120,90,220,255)); d.ellipse((w*.24,h*.22,w*.46,h*.6),fill=(190,140,255,255)); d.ellipse((w*.27,h*.3,w*.43,h*.55),fill=(255,250,255,255))
    d.rounded_rectangle((30,30,100,56),8,fill=(230,40,60,255)); d.text((65,43),'LIVE',font=F(18),fill='white',anchor='mm')
    d.text((34,h*.82),f'登録者 {viewers}人',font=F(30),fill='white'); 
    for i in range(9): d.rounded_rectangle((w*.72,24+i*36,w*(.8+.15*((i*37)%7)/7),44+i*36),8,fill=(255,255,255,70+((i*53)%90)))
    im.save(path)
def poster(path,lines,bg,fg,w=400,h=560,sub=None):
    im=grad(w//4,h//4,bg,1.3).resize((w,h)); d=ImageDraw.Draw(im,'RGBA')
    n=len(lines)
    for i,(t,s) in enumerate(lines): d.text((w/2,h*(i+1)/(n+1)),t,font=F(int(h*s)),fill=fg,anchor='mm',stroke_width=max(2,int(h*s*.06)),stroke_fill=(30,16,60,255))
    d.rectangle((8,8,w-9,h-9),outline=(255,255,255,120),width=4); im.save(path)
def city(path,w=700,h=700):
    im=grad(w//4,h//4,['#0a0f2e','#27215e','#6b3a86','#c0607a'],math.pi/2).resize((w,h)); d=ImageDraw.Draw(im,'RGBA'); random.seed(7)
    for i in range(90): d.ellipse((x:=random.random()*w,y:=random.random()*h*.5,x+2.5,y+2.5),fill=(255,255,255,random.randint(80,220)))
    d.ellipse((w*.66,h*.12,w*.82,h*.28),fill=(255,244,214,255))
    for lay,(b,c) in enumerate(((.5,(44,34,96)),(.62,(26,20,66)),(.74,(14,11,40)))):
        x=0
        while x<w:
            bw=random.randint(34,80); top=h*(b+random.random()*.16); d.rectangle((x,top,x+bw,h),fill=(*c,255))
            for yy in range(int(top)+10,h,16):
                for xx in range(x+7,x+bw-8,13):
                    if random.random()<.38: d.rectangle((xx,yy,xx+6,yy+8),fill=random.choice([(255,214,130,230),(255,180,200,210),(170,220,255,210)]))
            x+=bw+random.randint(0,6)
    im.save(path)
if __name__=='__main__':
    led('led_a.png',1200,900,['#ff5fae','#a24bff','#3a6bff','#29d3ff'],size=.62,bars=True)
    led('led_side.png',600,900,['#29d3ff','#a24bff','#ff5fae'],size=.42)
    led('led_side_w.png',640,360,['#29d3ff','#a24bff','#ff5fae'],size=.7)
    led('led_dome.png',1600,700,['#ffb347','#ff5fae','#a24bff','#29d3ff'],size=.86)
    screen_stream('scr0.png',viewers='0'); screen_stream('scr1.png',viewers='1,024')
    poster('p_goal.png',[('目標',.12),('登録者',.13),('100人',.2)],['#fff3c4','#ffd56b'],(230,60,90,255))
    poster('p_na.png',[('な',.62)],['#a7e8ff','#c9a5ff','#ff9fd0'],(255,255,255,255))
    poster('p_live.png',[('な',.4),('LIVE',.18)],['#2b1b66','#7a2fb0','#ff5fae'],(255,240,150,255))
    city('city.png')

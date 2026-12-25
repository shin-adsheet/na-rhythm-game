"""してみた動画の効果音を作る（numpy だけで合成。素材は使っていない）
    python3 tools/sfx/make.py   … sfx/g_*.mp3 を作り直す（ffmpeg が要る）
どれも頭の 1ms 以内に立ち上がる（拍ぴったりに予約して鳴らすため）。高さは曲のキー（ラ・ミ）にそろえてある。"""
import numpy as np, subprocess, os, wave
SR=44100; OUT=os.path.dirname(os.path.abspath(__file__))+'/../../sfx/'; rng=np.random.default_rng(3)
T=lambda s:np.arange(int(SR*s))/SR
def env(t,a,d): return np.minimum(1,t/max(a,1e-5))*np.exp(-t/d)
def sweep(t,f0,f1,k): f=f1+(f0-f1)*np.exp(-t/k); return np.sin(2*np.pi*np.cumsum(f)/SR)
def noise(n): return rng.uniform(-1,1,n)
def bp(x,lo,hi):   # 帯域だけ残す（FFT）
    X=np.fft.rfft(x); f=np.fft.rfftfreq(len(x),1/SR); m=1/(1+(lo/np.maximum(f,1))**6)/(1+(f/hi)**6); return np.fft.irfft(X*np.sqrt(m),len(x))
def modes(t,f0,rs): return sum(a*np.sin(2*np.pi*f0*r*t+i)*np.exp(-t/d) for i,(r,a,d) in enumerate(rs))
def pluck(f,sec,bright=.5,damp=.996,seed=1):   # 弦をはじく音（カープラス・ストロング）
    n=int(SR*sec); p=int(SR/f); r=np.random.default_rng(seed); b=r.uniform(-1,1,p); b=bright*b+(1-bright)*np.convolve(np.r_[b,b],np.ones(5)/5,'same')[:p]; y=np.zeros(n); y[:p]=b; fr=SR/f-p
    for i in range(p+1,n): y[i]=damp*(.5*y[i-p]+.5*y[i-p-1])
    return y
def save(name,x,gain=.95):
    x=np.asarray(x,float); n=int(SR*.012); x[-n:]*=np.linspace(1,0,n); x=x/np.abs(x).max()*gain; w=wave.open('/tmp/_s.wav','wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x*32767).astype('<i2').tobytes()); w.close()
    subprocess.run(['ffmpeg','-v','error','-y','-i','/tmp/_s.wav','-codec:a','libmp3lame','-b:a','112k',OUT+name+'.mp3'],check=True)
    e=np.sqrt(np.convolve(x*x,np.ones(132)/132,'same')); print(f'{name:10s} {len(x)/SR:.2f}s  立ち上がり(半分) {np.argmax(e>e.max()*.5)/44.1:.1f}ms')
# ミルク「ぽちょん」とスプーン「チン」
t=T(.30); save('g_milk',sweep(t,660,1320,.028)*env(t,.0008,.055)+.35*sweep(np.maximum(t-.055,0),990,1980,.02)*env(np.maximum(t-.055,0),.001,.05)*(t>.055)+.06*bp(noise(len(t)),2500,7000)*np.exp(-t/.006))
t=T(.60); save('g_spoon',modes(t,1760,[(1,1,.22),(2.32,.55,.12),(4.25,.35,.07),(6.63,.2,.04)])*np.minimum(1,t/.0004)+.5*bp(noise(len(t)),4000,12000)*np.exp(-t/.003))
# スマホ「ポッ」（きあきあ）「ピッ」（しあしあ）
t=T(.14); save('g_tap1',(np.sin(2*np.pi*440*t)+.45*np.sin(2*np.pi*880*t)+.2*np.sin(2*np.pi*1760*t))*env(t,.0006,.034)+.25*bp(noise(len(t)),1500,6000)*np.exp(-t/.002))
t=T(.16); save('g_tap2',(np.sin(2*np.pi*880*t)+.4*np.sin(2*np.pi*1760*t)+.18*np.sin(2*np.pi*2640*t))*env(t,.0005,.038)+.25*bp(noise(len(t)),2500,9000)*np.exp(-t/.002))
# ボール：ひざ「ぽん」・頭「ぽこっ」・ける「しゅっ」
t=T(.26); save('g_knee',sweep(t,340,170,.022)*env(t,.0008,.055)+.85*sweep(t,1020,560,.014)*np.exp(-t/.026)+.32*bp(noise(len(t)),800,3600)*np.exp(-t/.007))
t=T(.24); save('g_head',sweep(t,300,660,.02)*env(t,.0006,.045)+.5*sweep(t,1320,880,.01)*np.exp(-t/.02)+.2*bp(noise(len(t)),900,4000)*np.exp(-t/.006))
t=T(.30); save('g_kick',sweep(t,260,90,.02)*env(t,.0008,.05)*1.1+.55*bp(noise(len(t)),1200,5200)*np.exp(-((t-.05)/.045)**2)+.3*bp(noise(len(t)),700,3000)*np.exp(-t/.005))
# かぞえうた：木の台「コン」・飛び出す「ポンッ！」
t=T(.20); save('g_wood',modes(t,880,[(1,1,.035),(1.71,.6,.022),(2.63,.4,.012),(.5,.5,.03)])*np.minimum(1,t/.0004)+.4*bp(noise(len(t)),1500,6000)*np.exp(-t/.0025))
t=T(.34); save('g_cork',sweep(t,240,880,.010)*env(t,.0005,.030)*1.2+.5*bp(noise(len(t)),900,6500)*np.exp(-t/.010)+.4*modes(np.maximum(t-.02,0),1760,[(1,1,.07),(1.5,.6,.05)])*(t>.02))
# バンド：ギター（ラ・ミ・ラを歪ませて）・ベース「ボンッ」（スマホでも聞こえるように倍音を足す）
n=.55; g=pluck(220,n,.9,.9965,1)+.9*pluck(330,n,.9,.9965,2)+.8*pluck(440,n,.9,.996,3); g=np.tanh(3.2*g/np.abs(g).max()); t=T(n)[:len(g)]; save('g_guitar',bp(g,140,5200)*np.exp(-t/.20)*np.minimum(1,t/.0006))
b=pluck(110,n,.6,.9975,4)[:len(t)]; b=b/np.abs(b).max(); save('g_bass',(np.tanh(2.4*b)+.55*np.sin(2*np.pi*110*t)*np.exp(-t/.25)+.4*np.sin(2*np.pi*220*t)*np.exp(-t/.14)+.35*bp(noise(len(t)),800,3500)*np.exp(-t/.004))*np.exp(-t/.24)*np.minimum(1,t/.0008))
# 水たまり「ばしゃっ」「ぴちゃっ」
def splash(sec,lo,hi,d,bub,seed):
    r=np.random.default_rng(seed); t=T(sec); x=bp(noise(len(t)),lo,hi)*env(t,.0006,d)
    for _ in range(bub): t0=r.uniform(.004,sec*.55); f=r.uniform(900,2600); u=np.maximum(t-t0,0); x+=r.uniform(.12,.3)*sweep(u,f,f*1.7,.012)*np.exp(-u/.014)*(t>t0)
    return x+.5*sweep(t,210,90,.02)*np.exp(-t/.03)
save('g_splash1',splash(.34,500,4200,.060,9,5)); save('g_splash2',splash(.30,1100,8000,.045,12,6))
# 行進：ふえ「ピッ」・足ぶみ「ザッ」（小太鼓）
t=T(.17); am=.72+.28*np.sin(2*np.pi*38*t); save('g_whistle',(np.sin(2*np.pi*2637*t)+.8*np.sin(2*np.pi*2793*t))*am*np.minimum(1,t/.0015)*np.exp(-np.maximum(t-.085,0)/.02)+.18*bp(noise(len(t)),2000,8000)*np.exp(-t/.05))
t=T(.26); save('g_step',bp(noise(len(t)),900,9000)*env(t,.0004,.045)+.8*sweep(t,260,170,.015)*np.exp(-t/.045)+.35*bp(noise(len(t)),200,900)*np.exp(-t/.03))
# 「せー・の」の合図・ぜんぶできた「キラン」・しっぱい「ぽひゅ〜」
t=T(.10); save('g_stick',modes(t,1760,[(1,1,.016),(1.52,.7,.010),(2.4,.4,.006)])*np.minimum(1,t/.0003)+.4*bp(noise(len(t)),3000,9000)*np.exp(-t/.002))
t=T(.75); x=np.zeros(len(t))
for k,f in enumerate((1760,2637,3520)): u=np.maximum(t-k*.055,0); x+=(modes(u,f,[(1,1,.20),(2,.35,.10),(3.01,.15,.05)])*np.minimum(1,u/.0006))*(t>=k*.055)
save('g_good',x)
t=T(.46); f=np.interp(t,[0,.07,.46],[620,560,170])*(1+.05*np.sin(2*np.pi*17*t)); save('g_fail',(np.sign(np.sin(2*np.pi*np.cumsum(f)/SR))*.35+np.sin(2*np.pi*np.cumsum(f)/SR))*np.minimum(1,t/.001)*np.exp(-t/.22)+.5*bp(noise(len(t)),500,2500)*np.exp(-t/.012))

# ふつうの「な」を打った音「パンッ」・大きい「な」「パァンッ」（前の素材は低音だけで、スマホのスピーカーではほとんど聞こえなかった）
t=T(.12); save('g_hit',1.0*bp(noise(len(t)),1000,5200)*env(t,.0004,.013)+.45*bp(noise(len(t)),3500,11000)*np.exp(-t/.0035)+.75*sweep(t,1480,880,.007)*env(t,.0004,.020)+.35*sweep(t,420,190,.012)*np.exp(-t/.022))
t=T(.46); burst=sum(np.exp(-np.maximum(t-d,0)/.010)*(t>=d)*a for d,a in ((0,1),(.011,.75),(.022,.85)))
save('g_hit_big',1.1*bp(noise(len(t)),850,5600)*(burst+.42*np.exp(-t/.075))+.55*modes(t,1760,[(1,1,.17),(1.498,.8,.15),(2,.5,.10),(3.01,.25,.05)])*np.minimum(1,t/.0005)+.7*sweep(t,300,110,.02)*np.exp(-t/.05))

# 低音だけの素材（tools/sfx/src の元の音）に、スマホのスピーカーでも聞こえるよう倍音（ひずみ）を足す
def load(p):
    r=subprocess.run(['ffmpeg','-v','error','-i',p,'-ac','1','-ar',str(SR),'-f','f32le','-'],capture_output=True,check=True).stdout; return np.frombuffer(r,np.float32).astype(float)
def phone(name,drive,mix,lo=420,hi=4200,air=0.0):
    x=load(os.path.dirname(os.path.abspath(__file__))+f'/src/{name}.mp3'); x=x/np.abs(x).max(); low=bp(x,40,900)
    h=np.tanh(drive*low+.35)-np.tanh(.35); y=.62*x+mix*bp(h,lo,hi); e=np.sqrt(np.convolve(x*x,np.ones(441)/441,'same'))
    if air: y=y+air*bp(noise(len(x)),700,5200)*e/ e.max()
    save(name,y)
phone('boom_low',9,1.0); phone('knock',9,.9); phone('fire',7,.9,air=.45); phone('down',7,.9); phone('punch',8,.8,air=.2); phone('ban',8,.8); phone('poke_shy',9,.9)

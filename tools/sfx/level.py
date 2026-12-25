import subprocess,numpy as np,re,glob,os,sys
SR=32000
def load(p):
    raw=subprocess.run(['ffmpeg','-v','error','-i',p,'-ac','1','-ar',str(SR),'-f','f32le','-'],capture_output=True).stdout
    return np.frombuffer(raw,np.float32)
def phone(x):   # スマホのスピーカー（500Hz より下は出ない）＋耳の感度
    N=len(x)*2; X=np.fft.rfft(x,N); f=np.fft.rfftfreq(N,1/SR); f2=f*f
    A=(12194**2*f2*f2)/((f2+20.6**2)*np.sqrt((f2+107.7**2)*(f2+737.9**2))*(f2+12194**2)+1e-9)*1.2589
    hp=1/np.sqrt(1+(520/np.maximum(f,1))**6); return np.fft.irfft(X*A*hp,N)[:len(x)]
def st(x,win=.05):
    w=int(SR*win); x=np.pad(x,(0,max(0,w-len(x)))); return np.sqrt(np.convolve(x*x,np.ones(w)/w,'valid'))
src=open('utils/sfx.ts').read(); lv=dict((k,float(v)) for k,v in re.findall(r'(\w+): ([\d.]+)',src[src.index('const LEVEL'):src.index('const ASSET_BASE')]))
if __name__=='__main__':
    b=phone(load('bgm/bgm.mp3')); e=st(b); print('曲  ふつう %.1f  大きい所 %.1f'%(20*np.log10(np.median(e)),20*np.log10(np.percentile(e,95))))
    rows=[]
    for f in sorted(glob.glob('sfx/*.mp3')):
        k=os.path.basename(f)[:-4]; x=phone(load(f)); rows.append((20*np.log10(st(x).max()*lv.get(k,.8)+1e-9),k))
    rows.sort(); print('  '.join('%s %.0f'%(k,v) for v,k in rows))

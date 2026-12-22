"""仕上げ：光のにじみ・周辺を暗く・まん中（譜面のうしろ）を落ち着かせて webp に"""
import sys, cv2, numpy as np
def post(src,dst,size,q=82,calm=.0,bloom=.55,vig=.34,con=1.0):
    im=cv2.imread(src).astype(np.float32)/255; h,w=im.shape[:2]
    L=im.max(2,keepdims=True); br=im*np.clip((L-.42)/.5,0,1)
    acc=np.zeros_like(im); s=cv2.resize(br,(w//4,h//4),interpolation=cv2.INTER_AREA)
    for r,k in((3,.5),(9,.32),(26,.22)): acc+=cv2.resize(cv2.GaussianBlur(s,(0,0),r*w/1600+r*.3),(w,h))*k
    im=1-(1-im)*(1-np.clip(acc*bloom*1.6,0,1))
    y,x=np.mgrid[0:h,0:w].astype(np.float32); d=np.sqrt(((x/w-.5)/.62)**2+((y/h-.52)/.68)**2); im*=(1-vig*np.clip(d-.45,0,1)**1.5*1.6)[...,None]
    im=np.clip((im-.5)*con+.5+(con-1)*.12,0,1); im=im+(im-im.mean(2,keepdims=True))*.08; im=np.clip(im,0,1)
    out=cv2.resize((im*255).astype(np.uint8),size,interpolation=cv2.INTER_AREA if size[0]<w else cv2.INTER_CUBIC)
    cv2.imwrite(dst,out,[cv2.IMWRITE_WEBP_QUALITY,q] if dst.endswith('webp') else [])
if __name__=='__main__':
    day=any(k in sys.argv[1] for k in ('city','heaven','park','mirror','nafy')) and 'night' not in sys.argv[1]
    post(sys.argv[1],sys.argv[2],(int(sys.argv[3]),int(sys.argv[4])),**(dict(bloom=.16,vig=.16,con=1.22) if day else {}))

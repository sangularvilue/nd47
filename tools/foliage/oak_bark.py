# assets/tex/bark_oak_diff.webp from the CC0 scan Poly Haven bark_willow_02 (run once on the untouched file): moss greyed, colour of an oak, furrows darkened by the height worked out from its own normal map, which the bark shader reads from green.
# python3 oak_bark.py REPO PREVIEW.jpg
import numpy as np,cv2,sys
R=sys.argv[1]+'/assets/tex/'
def lin(s): return np.where(s<=.04045,s/12.92,((s+.055)/1.055)**2.4)
def srgb(l): l=np.maximum(l,1e-6); return np.where(l<=.0031308,l*12.92,1.055*l**(1/2.4)-.055)
for d in ('','512/'):
    f=R+d+'bark_oak_diff.webp'; c0=cv2.imread(f); 
    if c0 is None: continue
    n=cv2.imread(R+d+'bark_oak_nor.webp')[...,::-1].astype(np.float32)/127.5-1
    c=lin(c0[...,::-1].astype(np.float32)/255); N=c.shape[0]; assert n.shape==c.shape
    nx,ny=-n[...,0]/np.maximum(n[...,2],.3),n[...,1]/np.maximum(n[...,2],.3); fx=np.fft.fftfreq(N)[None]*2*np.pi; fy=np.fft.fftfreq(N)[:,None]*2*np.pi; k=fx**2+fy**2; k[0,0]=1
    H=(-1j*fx*np.fft.fft2(nx)-1j*fy*np.fft.fft2(ny))/k; H*=np.exp(-k*0.15)*(1-np.exp(-(np.sqrt(fx**2+fy**2)*N/2/np.pi/7)**2)); h=np.real(np.fft.ifft2(H)); lo,hi=np.percentile(h,[4,70]); h=np.clip((h-lo)/(hi-lo),0,1).astype(np.float32)
    L=c@np.array([.3,.6,.1],np.float32); moss=np.clip((c[...,1]-c[...,2]*2.2)/np.maximum(c[...,1],.02)*2.2,0,1); low=cv2.blur(cv2.copyMakeBorder(L,99,99,99,99,cv2.BORDER_WRAP),(N//10|1,N//10|1))[99:-99,99:-99]; D=np.clip(L/low,.3,1.9)**1.35
    v=(.20+.80*h**.75)*(.22+.78*D); v*=L.mean()/v.mean()*.94
    warm=np.array([1.09,.985,.84],np.float32); tint=warm+(np.array([.93,1.03,.66],np.float32)-warm)*moss[...,None]*.55; tint=tint+(np.array([1.,1.,.97])-tint)*(np.clip(D-1.15,0,.6)/.6*.7)[...,None]
    out=np.clip(srgb(v[...,None]*tint),0,1); print(d,'corr height/light',np.corrcoef(h.ravel(),L.ravel())[0,1].round(2),'mean',c.mean((0,1)).round(3),'->',lin(out).mean((0,1)).round(3))
    cv2.imwrite(f,(out[...,::-1]*255+.5).astype(np.uint8),[cv2.IMWRITE_WEBP_QUALITY,84])
    if d=='': cv2.imwrite(sys.argv[2],np.concatenate([c0,(out[...,::-1]*255).astype(np.uint8)],1)[::2,::2])

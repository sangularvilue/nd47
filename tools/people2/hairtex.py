# strand atlas shared by all hair cards: 8 long columns (v .25-1, root at the top) and 8 short ones (v 0-.25)
import numpy as np, sys, os; from PIL import Image, ImageDraw; from scipy.ndimage import gaussian_filter as gf, zoom
def column(rng,W,H,n,taper,wav,width,spread):
    K=3; tone=np.zeros((H*K,W*K),np.float32); dep=np.zeros_like(tone); al=np.zeros_like(tone); o=np.argsort(rng.uniform(size=n))
    for r,i in enumerate(o):
        d=r/n; x0=W*K*(.5+(rng.beta(1.25,1.25)-.5)*.92); L=H*K*(1-taper*rng.uniform()**1.5); t=np.linspace(0,1,40); st=(rng.uniform()*.20 if H>300 else rng.uniform()**2*.34); a=rng.normal()*wav*W*K; f=rng.uniform(.6,1.8); ph=rng.uniform(0,6.28); cl=(.5*W*K-x0)*spread*t**1.6; x=x0+cl+a*np.sin(f*3.1*t+ph)*t; y=(st+(1-st)*t)*L; im=Image.new('L',(W*K,H*K)); dr=ImageDraw.Draw(im); w=width*K*rng.uniform(.7,1.25)
        for s in range(39): dr.line([x[s],y[s],x[s+1],y[s+1]],fill=255,width=max(1,int(round(w*(1-.65*t[s]**2)))))
        m=np.asarray(im)>127; tone[m]=np.clip(.5+rng.normal()*.17,.08,.95); dep[m]=.35+.65*d; al[m]=1
    dn=lambda a:a.reshape(H,K,W,K).mean((1,3)); A=dn(al); T=dn(tone)/np.maximum(A,1e-3); D=dn(dep)/np.maximum(A,1e-3); return np.where(A>0,T,.5),np.where(A>0,D,.4),A
def main(out):
    rng=np.random.default_rng(4); S=1024; I=np.zeros((S,S,4),np.float32); I[...,0]=.5; I[...,1]=.5
    for c in range(8):
        n=[150,150,125,125,80,80,22,12][c]; t,d,a=column(rng,128,768,n,[.32,.34,.38,.42,.45,.5,.6,.6][c],[.03,.05,.05,.08,.08,.1,.16,.2][c],1.6,[.15,.2,.3,.35,.5,.5,.3,.1][c]); I[:768,c*128:c*128+128]=np.stack([t,d,np.linspace(0,1,768)[:,None]*np.ones((1,128)),a],-1)
        n=[64,64,54,54,38,38,18,10][c]; t,d,a=column(rng,128,256,n,.5,.05,2.0,[.2,.2,.3,.3,.4,.4,.2,.1][c]); I[768:,c*128:c*128+128]=np.stack([t,d,np.linspace(0,1,256)[:,None]*np.ones((1,128)),a],-1)
    # colour under transparent texels so mips do not darken
    Image.fromarray((np.clip(I,0,1)*255).astype(np.uint8),'RGBA').save(out,quality=92,method=6,exact=True); print(os.path.getsize(out)//1024,'KB')
main(os.path.join(os.environ['OUT'],'hair.webp'))

# street widths off the aerial: how far even grey asphalt reaches to either side of our centre line
import json,numpy as np
from ov24 import crop
from scipy import ndimage as N
from PIL import Image
d=json.load(open('g3.bin.json'));M=np.asarray(Image.open('mos.png')).astype(np.float32)
def samp(x,y): # 0.5 m mosaic
    c=[(921-y)*2-.5,(x+910)*2-.5];return np.stack([N.map_coordinates(M[...,k],c,order=1,mode='nearest') for k in range(3)],-1)
rows=[]
o=np.arange(-13,13.01,.25)
for i,r in enumerate(d['roads']):
    if r['f'] or r['w']<5: continue
    P=np.array(r['p']);seg=np.hypot(*np.diff(P,axis=0).T);s=np.r_[0,np.cumsum(seg)]
    if s[-1]<18: continue
    t=np.arange(6,s[-1]-6,1.5)
    if len(t)<4: continue
    X=np.interp(t,s,P[:,0]);Y=np.interp(t,s,P[:,1]);dx=np.gradient(X);dy=np.gradient(Y);n=np.hypot(dx,dy);dx/=n;dy/=n
    if X.min()<-880 or X.max()>1000 or Y.min()<-1165 or Y.max()>700: continue
    C=samp(X[:,None]-dy[:,None]*o,Y[:,None]+dx[:,None]*o); L=C.mean(-1);ch=C[...,0]-C[...,2]
    c=np.abs(o)<2.2;Lc=np.median(L[:,c],1)[:,None];cc=np.median(ch[:,c],1)[:,None]
    ok=(np.abs(L-Lc)<24)&(np.abs(ch-cc)<11);ok=N.uniform_filter1d(ok.astype(float),4,axis=1)>.45
    W=len(o)//2;l=[];q=[]
    for k in ok:
        a=W
        while a<len(o)-1 and k[a+1]: a+=1
        b=W
        while b>0 and k[b-1]: b-=1
        l.append(o[a]);q.append(-o[b])
    l,q=np.array(l),np.array(q);iq=lambda v:np.percentile(v,75)-np.percentile(v,25)
    L_,R_=np.median(l),np.median(q)
    if abs(L_+R_-r['w'])>.8 or abs(L_-R_)>1.2: print(i,r['t'][:6],r['n'][:14],'w',r['w'],'L%.1f(%.1f) R%.1f(%.1f)'%(L_,iq(l),R_,iq(q)),'len',round(s[-1]),[round(v) for v in (*P[0],*P[-1])],end=' ; ')

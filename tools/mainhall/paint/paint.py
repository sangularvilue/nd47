"""paint.py <work folder> <out.webp>: the painted dome and the corridor panels of the Main Building.
The composition is our own: seven robed figures on clouds about a light. They are painted over our own sculptures (assets/statues), no picture was copied
or traced and nobody is portrayed. Below them a strip for the panels of the hall: a lake in the mist with woods and reeds, invented."""
import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '../../basilica'))
import heaven as K
import numpy as np, cv2
WORK=sys.argv[1]
def load(n):
    b=open(f'{WORK}/{n}.raw','rb').read(); v,i=np.frombuffer(b,np.uint32,2); vb=np.frombuffer(b,np.uint8,v*12,8).reshape(-1,12); P=vb[:,:6].copy().view(np.uint16).reshape(-1,3).astype(np.float32)/65535; ao=vb[:,6]/255.; q=vb[:,8:12].copy().view(np.int16).reshape(-1,2)
    x,y=[(q[:,k]/8/4095.) for k in (0,1)]; z=1-abs(x)-abs(y); t=np.clip(-z,0,None); x=x-np.sign(x)*t; y=y-np.sign(y)*t; N=np.stack([x,y,z],1); N/=np.linalg.norm(N,axis=1)[:,None]+1e-9
    return P-P.mean(0)*[1,0,1],N.astype(np.float32),ao.astype(np.float32),np.frombuffer(b,np.uint32,i,8+v*12).reshape(-1,3)
def render(n,yaw,pitch,H=900):
    P,N,A,I=load(n); c,s=np.cos(yaw),np.sin(yaw); R=np.array([[c,0,s],[0,1,0],[-s,0,c]]); cp,sp=np.cos(pitch),np.sin(pitch); R=np.array([[1,0,0],[0,cp,-sp],[0,sp,cp]])@R
    p=P@R.T; m=N@R.T; lo,hi=p.min(0),p.max(0); f=(H*0.94)/(hi[1]-lo[1]); W=int((hi[0]-lo[0])*f+H*0.06); X=(p[:,0]-lo[0])*f+H*0.03; Y=(hi[1]-p[:,1])*f+H*0.03; Q=np.stack([X,Y],1); t=I[np.argsort(p[I,2].mean(1))]
    fn=m[t].mean(1); keep=fn[:,2]>-0.05; t=t[keep]; fn=fn[keep]; o=np.zeros((H,W,4),np.float32); v=np.concatenate([fn*0.5+0.5,A[t].mean(1)[:,None]],1); poly=np.round(Q[t]*16).astype(np.int32); a=np.zeros((H,W),np.uint8); hh=np.zeros((H,W),np.float32); y=P[t,1].mean(1)
    for k in range(len(t)): cv2.fillConvexPoly(o,poly[k],v[k].tolist(),shift=4); cv2.fillConvexPoly(a,poly[k],255,shift=4); cv2.fillConvexPoly(hh,poly[k],float(y[k]),shift=4)
    return o,a,hh
sm=K.smooth
def figure(n,yaw,pitch,robe,mantle,hair,H=760,flip=False,seed=1):
    o,a,h=render(n,yaw,pitch,H); N=o[...,:3]*2-1; ao=o[...,3]; A=(a>0).astype(np.float32); N=cv2.GaussianBlur(N,(0,0),1.6); ao=cv2.GaussianBlur(ao,(0,0),1.2); HH,W=A.shape; yy,xx=np.mgrid[0:HH,0:W].astype(np.float32); y=yy/HH; hy=np.clip((y-.15)*.75,0,9)+np.where(y<.15,.2 if n=='moses' else 0,0) if n=='moses' else y; r=np.random.default_rng(seed)
    if flip: N=N[:,::-1]*[-1,1,1]; ao=ao[:,::-1]; A=A[:,::-1]
    nz=K.noise(HH,W,60,5,seed); L=np.clip(N@np.array([-.35,.75,.5]),-.2,1)*0.75+0.25*nz; L=L*(0.45+0.6*ao)
    ramp=lambda t,c:np.stack([np.interp(t,[0,.28,.55,.85],[c[0][k],c[1][k],c[2][k],c[3][k]]) for k in range(3)],-1)
    tone=lambda c:[np.array(c)*.16+[.03,.015,.02],np.array(c)*.5,np.array(c)*.95,np.array(c)*.55+[.36,.43,.45]]
    cx=(A*xx).sum(1)/np.maximum(A.sum(1),1); half=np.maximum(A.sum(1),1)/2; off=np.abs(xx-cx[:,None])/half[:,None]
    C=ramp(L,tone(robe)); m=sm(.42,.56,off+(nz-.5)*.25)*sm(.13,.2,hy)*(y>.16 if n=='moses' else 1); C+= (ramp(L,tone(mantle))-C)*m[...,None]
    hd=sm(.165,.14,hy); face=hd*sm(.62,.4,off)*sm(.035,.06,hy); C+=(ramp(L,tone(hair))-C)*hd[...,None]; C+=(ramp(L*1.1,tone((.45,.58,.82)))-C)*face[...,None]; C+=(ramp(L*1.1,tone((.45,.58,.82)))-C)*((n=='moses')*sm(.17,.14,y))[...,None]; l=(C@K.W)[...,None]; C=l+(C-l)*.72
    C=C.astype(np.float32); q=(np.clip(C,0,1)*255).astype(np.uint8); q=cv2.edgePreservingFilter(q,flags=1,sigma_s=9,sigma_r=.28); C=q.astype(np.float32)/255; g=K.noise(HH,W,5,3,seed+9)[...,None]; C*=.88+.24*g
    A=cv2.GaussianBlur(cv2.erode(A,np.ones((3,3))),(0,0),1.0); k=int(HH*.90); return C[:k].astype(np.float32),A[:k]
def dome(S=2048):
    yy,xx=np.mgrid[0:S,0:S].astype(np.float32); u=(xx-S/2)/(S/2); v=(yy-S/2)/(S/2); r=np.hypot(u,v); a=np.arctan2(v,u); N=K.noise(S,S,300,6,3); N2=K.noise(S,S,70,5,8); rng=np.random.default_rng(4)
    t=r+(N-.5)*.35; st=[(0,(.45,.80,.98)),(.16,(.36,.68,.88)),(.34,(.44,.53,.50)),(.6,(.40,.36,.24)),(1.05,(.29,.22,.13))]; C=np.dstack([np.interp(t,[s[0] for s in st],[s[1][i] for s in st]) for i in range(3)]).astype(np.float32); C*=(.86+.28*N2)[...,None]
    ry=np.interp((a/(2*np.pi)+.5)*180,np.arange(181),np.random.default_rng(2).random(181)); C+=(np.array([.5,.82,.98],np.float32)-C)*((sm(.62,.1,r)*sm(.45,.95,ry))*.35)[...,None]
    at=lambda th,q:(S/2+np.cos(th)*q*S/2,S/2+np.sin(th)*q*S/2)
    def bank(q,rad,n,lit,dark,op,jit=.03):
        for th in rng.permutation(np.linspace(0,2*np.pi,n,endpoint=False)):
            x,y=at(th+rng.normal(0,.04),q+rng.normal(0,jit)); l=np.array([S/2-x,S/2-y]); K.puff(C,N2,x,y,rad*S/2*rng.uniform(.6,1.35),l/(np.linalg.norm(l)+1),lit,dark,op,.7)
    bank(.40,.10,34,(.62,.80,.90),(.45,.58,.66),.45,.06); bank(.80,.15,44,(.60,.72,.82),(.36,.36,.40),.85); 
    B=lambda *c:c # colours are B, G, R
    F=[('mary',0.3,B(.62,.40,.16),B(.78,.80,.84),B(.10,.18,.30),1.16),('st_joseph',-.4,B(.20,.36,.55),B(.24,.44,.28),B(.14,.2,.3),1.0),('st_mary',.5,B(.62,.68,.74),B(.52,.30,.22),B(.7,.75,.8),1.0),('moses',.2,B(.26,.28,.66),B(.30,.62,.80),B(.6,.64,.68),1.06),('mary',-.6,B(.30,.62,.76),B(.24,.26,.62),B(.08,.14,.22),.98),('st_joseph',.7,B(.55,.42,.30),B(.70,.74,.78),B(.45,.5,.55),1.0),('st_mary',-.5,B(.36,.50,.30),B(.26,.50,.72),B(.4,.5,.62),1.0)]
    for i,(n,yw,rb,mt,hr,sz) in enumerate(F):
        th=-np.pi/2+i*2*np.pi/7+rng.normal(0,.03); f=figure(n,yw,-.28,rb,mt,hr,seed=20+i,flip=i%2==1); x,y=at(th,.875); K.paste(C,f,x,y,th-np.pi/2,sz*.53*S/2/f[1].shape[0],False,((.36,.52,.62),.10))
        for _ in range(18):
            X,Y=at(th+rng.uniform(-.26,.26),rng.uniform(.80,.93)); l=np.array([S/2-X,S/2-Y]); K.puff(C,N2,X,Y,rng.uniform(.045,.085)*S/2,l/np.linalg.norm(l),(.66,.78,.86),(.38,.38,.42),.95)
    bank(.985,.10,64,(.52,.60,.70),(.28,.26,.30),.95,.02)
    for i in range(5): # birds of light round the middle
        th=i*2*np.pi/5+.4; x,y=at(th,.17+.03*(i%2)); 
        for s in (-1,1): p=np.array([[x,y],[x+s*26*np.cos(th+.6),y+26*np.sin(th+.6)*s-8],[x+s*50*np.cos(th+.2),y+s*50*np.sin(th+.2)]],np.float32); cv2.fillPoly(C,[np.round(p).astype(np.int32)],(.88,.96,1.0),cv2.LINE_AA)
    gl=np.exp(-(r/.085)**2)[...,None]; C+=(np.array([.80,.97,1.0],np.float32)-C)*gl; C=cv2.GaussianBlur(C,(0,0),.8); C*=(.92+.16*K.noise(S,S,8,3,33))[...,None]; return (np.clip(C,0,1)*255).astype(np.uint8)

def panels(W=1536,H=512):
    yy,xx=np.mgrid[0:H,0:W].astype(np.float32); y=yy/H; N=K.noise(H,W,220,6,3); F=K.noise(H,W,26,4,5); hor=.56; r=np.random.default_rng(9)
    lerp=lambda C,c,a:C+(np.array(c,np.float32)-C)*a[...,None]
    C=np.dstack([np.interp(y+(N-.5)*.25,[0,.3,.56],[a,b,c]) for a,b,c in ((.60,.66,.74),(.72,.76,.82),(.72,.80,.90))]).astype(np.float32)
    ridge=lambda base,amp,cell,s:base-amp*(np.interp(np.arange(W),np.arange(0,W+cell,cell),r.random(len(np.arange(0,W+cell,cell))))+.35*K.noise(4,W,14,4,s)[1])
    for k,(b,amp,cell,c,op) in enumerate([(hor+.005,.10,190,(.62,.68,.68),.75),(hor+.012,.17,120,(.46,.55,.52),.8)]):
        top=ridge(b,amp,cell,11+k); a=sm(0,.012,y-top[None]+(F-.5)*.05)*sm(b+.008,b-.004,y)*op; tint=F[...,None]*.28-.12; C+=(np.array(c,np.float32)+tint-C)*a[...,None]
    for k in range(26): # trees of the near shore, autumn among the green
        x=r.uniform(0,W); h=r.uniform(.12,.30); w=r.uniform(.035,.075)*H*2.2; c=[(.24,.36,.34),(.20,.34,.44),(.16,.32,.56),(.30,.40,.34)][k%4]; u=(xx-x)/w; v=(y-(hor+.02-h*.55))/(h*.58); d=np.sqrt(u*u+v*v)+(F-.5)*.9; a=sm(1.0,.78,d)*.8; lit=np.clip(.75-.35*v-.25*u+(F-.5),.35,1.25); C+=(np.array(c,np.float32)*lit[...,None]*1.25-C)*a[...,None]
        a=(np.abs(xx-x)<2)*(y>hor-.05)*(y<hor+.02)*.7; C=lerp(C,(.18,.22,.26),a)
    m=int(hor*H)+8; n=H-m; src=np.clip(m-1-(np.arange(n)*.92).astype(int),0,m-1); w=C[src].copy(); w=cv2.GaussianBlur(w,(0,0),sigmaX=2.5,sigmaY=5); rip=K.noise(n,W//5,9,4,6); rip=cv2.resize(rip,(W,n)); w=w*(.80+.26*rip)[...,None]; C[m:]=w*.88+np.array([.62,.68,.68])*.10
    fog=np.exp(-((y-hor-.01)/.055)**2)*(.35+.6*N); C=lerp(C,(.78,.84,.90),fog)
    for k in range(520): # reeds and goldenrod along the foot
        x=r.uniform(-20,W+20); clump=np.sin(x*.011)+np.sin(x*.027+1); h=H*(.13+.10*clump*.5+r.uniform(0,.16)); b=r.uniform(-.30,.30)*h; t=np.linspace(0,1,9); pts=np.stack([x+b*t**2,H-h*t],1); c=np.array([(.22,.38,.36),(.26,.44,.48),(.18,.30,.32),(.30,.48,.60)][k%4])*r.uniform(.75,1.2); cv2.polylines(C,[np.round(pts*8).astype(np.int32)],False,c.tolist(),int(r.integers(1,4)),cv2.LINE_AA,3)
        if k%5==0:
            for j in range(9): q=pts[-1]+[r.normal(0,4),r.uniform(0,.16)*h]; cv2.circle(C,tuple(np.round(q).astype(int)),int(r.integers(2,4)),(.20,.58,.78) if k%10 else (.24,.26,.36),-1,cv2.LINE_AA)
    q=cv2.edgePreservingFilter((np.clip(C,0,1)*255).astype(np.uint8),flags=1,sigma_s=8,sigma_r=.25).astype(np.float32)/255; l=(q@K.W)[...,None]; q=l+(q-l)*.8; q=q*.86+np.array([.68,.76,.80])*.12; q*=(.93+.14*K.noise(H,W,5,3,8))[...,None]; return (np.clip(q,0,1)*255).astype(np.uint8)
if __name__=='__main__':
    fit=lambda a,w,h:cv2.resize(a,(w,h),interpolation=cv2.INTER_AREA); D=fit(dome(),768,768); P=fit(panels(),768,256); O=np.vstack([D,P]); cv2.imwrite(sys.argv[2],O,[cv2.IMWRITE_WEBP_QUALITY,90])

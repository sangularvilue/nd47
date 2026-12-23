"""Hair combed over a smooth skull: every strip follows one flow field, so neighbours lie parallel and overlap instead of crossing."""
import numpy as np, hair as HR
from mathutils.bvhtree import BVHTree
from scipy.ndimage import gaussian_filter as gf, map_coordinates
from scipy.spatial import cKDTree
nrm=lambda a:a/np.maximum(np.linalg.norm(a,axis=-1,keepdims=True),1e-9)
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
class Skull:
    """distance of the skin from a centre inside the head as a smooth map over directions; the ears are bridged"""
    def __init__(s,V,F,eye,blur=1.6):
        s.eye=eye; s.C=C=np.array([0,eye[1]+.085,eye[2]+.030]); s.na,s.ne=180,110; t=BVHTree.FromPolygons(V.tolist(),F[(F<11248).all(1)].tolist()); R=np.full((s.na,s.ne),np.nan)
        for i in range(s.na):
            for j in range(s.ne):
                d=s.dir(-np.pi+2*np.pi*i/s.na,np.radians(-75)+np.radians(165)*j/(s.ne-1)); h=t.ray_cast((C+d*.3).tolist(),(-d).tolist())
                if h[0] is None: continue
                p=np.array(h[0])-eye
                if abs(p[0])>.070 and .050<p[1]<.128 and -.070<p[2]<.016: continue
                R[i,j]=np.linalg.norm(np.array(h[0])-C)
        bad=np.isnan(R); G=np.where(bad,np.nanmedian(R),R)
        for _ in range(400): B=gf(G,1.2,mode=['wrap','nearest']); G=np.where(bad,B,R)
        s.R=gf(G,blur,mode=['wrap','nearest'])
    def dir(s,a,e): return np.stack([np.sin(a)*np.cos(e),-np.cos(a)*np.cos(e),np.sin(e)],-1)
    def r(s,d): a=np.arctan2(d[...,0],-d[...,1]); e=np.arcsin(np.clip(d[...,2],-1,1)); return map_coordinates(np.pad(s.R,((4,4),(0,0)),mode='wrap'),[(a+np.pi)/(2*np.pi)*s.na+4,(np.degrees(e)+75)/165*(s.ne-1)],order=1,mode='nearest')
    def put(s,p,o=0.): d=nrm(p-s.C); return s.C+d*(s.r(d)+o)[...,None]
    def n(s,p):
        d=nrm(p-s.C); a=nrm(np.cross(d,[0,0.3,1.])); b=np.cross(d,a); h=.05; f=lambda q:(lambda u:u*s.r(u)[...,None])(nrm(q)); A=f(d+a*h)-f(d-a*h); B=f(d+b*h)-f(d-b*h); n=nrm(np.cross(A,B)); return n*np.sign((n*d).sum(-1,keepdims=True))
def strips(X,N,w,cols,short,rng,tip=.5,root=.6,round_=.38,pal=0,ao=None):
    """ribbons with rounded normals, so a strip shades like a lock"""
    n,m,_=X.shape; h=HR.ribbons(X,N,w,cols,short,rng,pal=pal,tipw=tip,rt=(.10,.45) if short else (.20,.12)); T=nrm(np.gradient(X,axis=1)); S=nrm(np.cross(T,N)); nn=np.stack([nrm(N-S*round_),nrm(N+S*round_)],2).reshape(-1,3); h['n']=nn; h['ao']=np.ones(len(h['v'])) if ao is None else np.repeat(ao.reshape(-1),2); return h
def merge(hs):
    o=0; F=[]
    for h in hs: F.append(h['F']+o); o+=len(h['v'])
    return {**{k:np.concatenate([h[k] for h in hs]) for k in('v','n','uv','K','ao')},'F':np.concatenate(F)}
def roots(V,F,eye,sex,rng,n,lo=0.,hi=1.):
    P,_=HR.scalp(V,F,eye,sex,rng,n*6); r=HR.region(P,eye,sex); k=(r>lo)&(r<hi); return P[k][:n],r[k][:n]
def march(sk,P,dirf,ln,m,off):
    """walk over the skull; dirf(p, s, i) gives the way at arc length s, off(t) the height above the skin"""
    n=len(P); X=[];N=[]; q=sk.put(P); k=6; h=ln/(m-1)/k; s=np.zeros(n)
    for i in range(m):
        nn=sk.n(q); X.append(q+nn*(off(i/(m-1),s,q)*np.ones(n))[:,None]); N.append(nn)
        if i<m-1:
            for _ in range(k): d=dirf(q,s); nn_=sk.n(q); d=nrm(d-(d*nn_).sum(1,keepdims=True)*nn_); q=sk.put(q+d*h[:,None]); s=s+h
    return np.stack(X,1),np.stack(N,1)
def smooth_noise(P,rng,cell): return HR.flow_noise(P,rng,24,cell)
# ---- woman: side parting, combed back behind the ears into a low knot
def updo(V,F,eye,rng,sk,part=.022,knot=True):
    e=eye; G=sk.put(e+np.array([[0,.21,-.040]]))[0]; Gs=[sk.put(e+np.array([[g*.050,.175,-.075]]))[0] for g in(-1,1)]; ear=np.array([.088,-.022])
    pe=e[1]+.095 # the parting ends here
    def dirf(q,s):
        x=q[:,0]-part*ss(pe+.03,pe-.02,q[:,1]); sd=np.where(np.abs(x)<1e-4,1,np.sign(x)); y=q[:,1]-e[1]; z=q[:,2]-e[2]; top=ss(.045,.100,z); near=np.exp(-np.abs(x)/.030)*ss(pe+.045,pe-.03,q[:,1])
        d0=np.stack([sd*(.25+1.0*near)*top,.75+.0*y,-.10-.25*top],1); tg=nrm((G if knot else np.where(sd[:,None]>0,Gs[1],Gs[0]))-q); u=ss(.015,.15,y)[:,None]*(1-.75*near[:,None]); d=nrm(d0)*(1-u)+tg*u
        w=np.stack([y-ear[0],z-ear[1]],1); r=np.linalg.norm(w,axis=1)+1e-6; k=ss(.050,.036,r)*(np.abs(q[:,0])>.045); d[:,1]+=k*w[:,0]/r*.9; d[:,2]+=k*w[:,1]/r*1.5; return d
    def length(P): # until the knot is reached
        q=sk.put(P); L=np.zeros(len(P)); on=np.ones(len(P),bool)
        for _ in range(110):
            n_=sk.n(q); d=dirf(q,L); d=nrm(d-(d*n_).sum(1,keepdims=True)*n_); on&=np.linalg.norm(q-(G if knot else np.where(q[:,:1]>0,Gs[1],Gs[0])),axis=1)>.016; q=np.where(on[:,None],sk.put(q+d*.003),q); L+=on*.003
        return np.maximum(L,.02)
    out=[]; thick=lambda q:.0035+.0085*ss(.03,.10,q[:,2]-e[2])+.0045*ss(.10,.17,q[:,1]-e[1])
    A,_=roots(V,F,e,'f',rng,440,.0005,.010); ty=rng.uniform(-.010,.105,210); tz=np.full(210,.12); B=sk.put(np.c_[part+rng.choice([-1,1],210)*rng.uniform(.0006,.004,210),e[1]+ty,e[2]+tz]); I,_=roots(V,F,e,'f',rng,120,.012); P=np.r_[A,B,I]; edge=np.r_[np.ones(len(A)),np.ones(len(B)),np.zeros(len(I))]
    B_ok=HR.region(P,e,'f')>0; P=P[B_ok]; edge=edge[B_ok]; n=len(P); lay=rng.uniform(.25,1,n); jit=rng.uniform(-.0006,.0006,n); L=length(P); m=8
    wob=smooth_noise(P,rng,.02)[:,:1]*.0; X,N=march(sk,P,dirf,L,m,lambda t,s,q:thick(q)*lay*ss(0,.030,s+.004)*(1-.25*ss(.8,1,t))+.0006+jit); w=rng.uniform(.010,.016,n); t=np.linspace(0,1,m)
    tone=rng.uniform(.25,1,n); ao=(.74+.26*lay)[:,None]*np.ones(m); h=strips(X,N,w,rng.choice(6,n,p=[.26,.26,.2,.16,.07,.05]),False,rng,tip=.55,ao=ao); out.append(h)
    out+=[wisps(V,e,rng,sk),baby(V,F,e,'f',rng,sk,dirf),fly(V,F,e,'f',rng,sk,dirf,thick)]
    if not knot: return merge(out)
    nG=sk.n(G[None])[0]; nG=nrm(nG+np.array([0,.35,-.1])); u=nrm(np.cross(nG,[0,0,1.])); v=np.cross(nG,u); c=G+nG*.016; k=70; f0=rng.uniform(0,2*np.pi,k); th0=np.radians(rng.uniform(70,115,k)); th1=np.radians(rng.uniform(1,55,k)); m=9; tt=np.linspace(0,1,m); f=f0[:,None]+tt*rng.uniform(2.4,3.9,k)[:,None]; th=th0[:,None]*(1-tt)+th1[:,None]*tt; rr=1+.05*np.sin(f*2+f0[:,None])+rng.uniform(-.05,.05,k)[:,None]
    ax=lambda a:np.stack([a]*3,-1); D=ax(np.sin(th)*np.cos(f))*u*.034+ax(np.sin(th)*np.sin(f))*v*.031+ax(np.cos(th))*nG*.027; X=c+D*rr[...,None]; N=nrm(ax(np.sin(th)*np.cos(f))*u/.034+ax(np.sin(th)*np.sin(f))*v/.031+ax(np.cos(th))*nG/.027); out.append(strips(X,N,rng.uniform(.011,.017,k),rng.choice(5,k),False,rng,tip=.6,ao=(.62+.38*ss(1.9,1.2,th))))
    return merge(out)
def wisps(V,e,rng,sk,k=8):
    X=[];N=[];W=[]
    for sd in (-1,1):
        for i in range(k): # loose strands in front of the ear
            y0=e[1]+rng.uniform(.034,.058); z0=e[2]+rng.uniform(.012,.034); p=sk.put(np.array([[sd*.09,y0,z0]]))[0]; L=rng.uniform(.055,.105)*(1.1 if sd>0 else .8); t=np.linspace(0,1,8); o=.0015+.007*np.sin(np.pi*np.minimum(1,t*1.1)*.9)+.004*t; y=p[1]+(-.013*np.sin(t*3.0)+.010*t*t)+rng.normal()*.010*t; z=p[2]-L*t; q=np.stack([p[0]*np.ones(8),y,z],1); s_=sk.put(q); x=np.where(z<e[2]-.045,np.minimum(abs(s_[:,0]),abs(p[0])),abs(s_[:,0])); x=np.maximum(gf(x,1.),abs(p[0])*.80); X.append(np.stack([sd*(x+o),y,z],1)); N.append(np.tile([sd*.93,-.35,.05],(8,1))); W.append(rng.uniform(.0025,.0050))
    n=len(X); return strips(np.array(X),nrm(np.array(N,float)),np.array(W),rng.choice([4,5,6],n,p=[.4,.35,.25]),False,rng,tip=.35)
def baby(V,F,e,sex,rng,sk,dirf,n=230,ln=(.010,.022),wd=(.0016,.0030)): # fine short hairs that soften the hairline
    P,r=roots(V,F,e,sex,rng,n,-.0035,.003) if 0 else roots(V,F,e,sex,rng,n,.0,.004); n=len(P); P=P+np.array([0,-.0015,-.001]); a=smooth_noise(P,rng,.01)*.35+rng.normal(size=(n,3))*.30; X,N=march(sk,P,lambda q,s:nrm(dirf(q,s))+a,rng.uniform(*ln,n),3,lambda t,s,q:.0005+.0022*t); return strips(X,N,rng.uniform(*wd,n),rng.choice([4,5,6],n,p=[.4,.35,.25]),True,rng,tip=.5,ao=np.full((n,3),.62))
def fly(V,F,e,sex,rng,sk,dirf,thick,n=46): # single hairs standing off the mass
    P,r=roots(V,F,e,sex,rng,n,.02); n=len(P); a=smooth_noise(P,rng,.02)*.25+rng.normal(size=(n,3))*.12; h=rng.uniform(.001,.0065,n); X,N=march(sk,P,lambda q,s:nrm(dirf(q,s))+a,rng.uniform(.05,.10,n),7,lambda t,s,q:thick(q)+h*np.sin(np.pi*min(1,t*1.15))+.0005); return strips(X,N,rng.uniform(.006,.011,n),np.full(n,7),False,rng,tip=.8)
# ---- man: tapered sides, longer top swept up from the forehead and back
def quiff(V,F,eye,rng,sk,hat=None,n=1500):
    e=eye; P,r=roots(V,F,e,'m',rng,n,.0004)
    if hat is not None: k=P[:,2]<hat(P[:,1])+.012; P,r=P[k],r[k]
    y=P[:,1]-e[1]; z=P[:,2]-e[2]; x=P[:,0]; top=ss(.050,.082,z+.10*np.clip(y-.09,0,.1)*0-.22*np.clip(np.abs(x)-.045,0,.03)); 
    if hat is not None: top=top*0
    n=len(P); keep=rng.uniform(size=n)<np.where(top>.35,.90,.88); P,r,y,z,x,top=[a[keep] for a in(P,r,y,z,x,top)]; n=len(P); N=sk.n(P); front=ss(.075,-.02,y)*top
    d_side=np.stack([np.zeros(n),.62-.2*ss(.1,.16,y),-np.full(n,.85)],1); swirl=np.stack([-.55*np.ones(n),.85-.9*ss(.11,.16,y),np.zeros(n)-.5*ss(.12,.17,y)],1); swirl[:,1]+=.35*front; tp=top[:,None]; D=d_side*(1-tp)+swirl*tp; D+=smooth_noise(P,rng,.011)*(.10+.26*tp)+rng.normal(size=(n,3))*.07
    D=nrm(D-(D*N).sum(1,keepdims=True)*N); ln=(.0055+.0065*ss(.0,.06,z)+.004*ss(.10,.17,y))*(1-top)+top*(.031+.021*front+.004*ss(.02,.07,y)); ln*=rng.uniform(.80,1.12,n)*np.clip(.45+r/.016,0,1)**(1-.55*front); depth=rng.uniform(size=n)
    a0=np.radians(16+top*(24+26*depth)+front*24); bend=np.radians(10*(1-top)+top*(44+18*depth)+front*24); m=5; X=[P-N*.0008]; q=P.copy(); NN=[]; S=nrm(np.cross(N,D)); bl=smooth_noise(P,rng,.009)[:,0]
    for i in range(1,m):
        a=a0-bend*((i-.5)/(m-1))+bl*.12*top; d=D*np.cos(a)[:,None]+N*np.sin(a)[:,None]; q=q+d*(ln/(m-1))[:,None]; s0=sk.put(q); n_=sk.n(q); pen=((q-s0)*n_).sum(1); q=q+np.maximum(0,.0012+.0004*i-pen)[:,None]*n_; X.append(q)
    X=np.stack(X,1); t=np.linspace(0,1,m)
    # neighbours gather into locks towards the tips
    K=max(20,int(150*n/1100)); cen=rng.choice(n,K,replace=False); w=((X[:,None,0]-X[None,cen,0])**2).sum(-1)+.15*((X[:,None,-1]-X[None,cen,-1])**2).sum(-1); w=w.argmin(1); tipc=X[cen]; g=(t**1.4)[None,:,None]*(.62*top)[:,None,None]; X=X*(1-g)+(tipc[w]+(X[:,:1]-tipc[w][:,:1])*.35)*g
    T=nrm(np.gradient(X,axis=1)); base=N[:,None]*np.ones((1,m,1)); up=nrm(X-(sk.C+np.array([0,0,-.02]))); Nn=base*.35+up*.65; Nn=nrm(Nn-(Nn*T).sum(-1,keepdims=True)*T*.8); wd=np.interp(ln,[.006,.02,.045],[.0062,.0088,.0120])*rng.uniform(.8,1.2,n); ao=np.clip((.42+.28*(1-top)+.40*depth*np.clip(top+.45,0,1))[:,None]+.30*t[None]+.12*(1-top)[:,None],0,1)
    h=strips(X,Nn,wd,rng.choice(7,n,p=[.18,.18,.17,.17,.12,.12,.06]),True,rng,tip=.62,ao=ao); dirf=lambda q,s:np.stack([0*q[:,0]-.2,.6+0*q[:,0],-.6*ss(.07,.03,q[:,2]-e[2])+.05],1)
    b=baby(V,F,e,'m',rng,sk,dirf,230,(.006,.012),(.0014,.0024)); b={**b,'F':b['F'][b['v'][b['F'][:,0],1]<e[1]+.035]}
    if hat is not None: k=(b['v'][b['F'][:,0],2]<hat(b['v'][b['F'][:,0],1])-.002); b={**b,'F':b['F'][k]}
    return merge([h,b])

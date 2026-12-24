import bpy, numpy as np, ict, mh, rast, json
from mathutils.bvhtree import BVHTree
from skin import L68, uv_of_vertex
def vnormals(V,T):
    n=np.zeros_like(V); f=V[T]; fn=np.cross(f[:,1]-f[:,0],f[:,2]-f[:,0]); [np.add.at(n,T[:,k],fn) for k in range(3)]; return n/np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-12)
def hemis(n=48):
    i=np.arange(n)+.5; ph=np.pi*(1+5**.5)*i; z=np.sqrt(1-i/n); r=np.sqrt(i/n); return np.stack([np.cos(ph)*r,np.sin(ph)*r,z],1) # cosine weighted
def ao(P,N,trees,n=40,dist=.35,eps=1.5e-3):
    H=hemis(n); out=np.zeros(len(P)); a=np.where(np.abs(N[:,2:3])<.9,[[0,0,1.]],[[1.,0,0]]); T=np.cross(a,N); T/=np.maximum(np.linalg.norm(T,axis=1,keepdims=True),1e-9); B=np.cross(N,T); D=H[:,0][None,:,None]*T[:,None]+H[:,1][None,:,None]*B[:,None]+H[:,2][None,:,None]*N[:,None]; O=P+N*eps
    for i in range(len(P)):
        s=0.; o=O[i].tolist()
        for d in D[i].tolist():
            h=1.
            for t in trees:
                q=t.ray_cast(o,d,dist)
                if q[0] is not None: h=min(h,(q[3]/dist)**.7*.85)
            s+=h
        out[i]=s/n
    return out
def identity(seed,scale=.85,expr={},override={}):
    m=ict.load(); r=np.random.default_rng(seed); c=r.normal(size=100)*scale; 
    for k,x in override.items(): c[k]=x
    v=m['v']+np.tensordot(c,m['ids'],1)
    for k,w in expr.items(): v=v+m['x_'+k]*w
    return v[:,[0,2,1]]*[1,-1,1]*.01
def fitsphere(p):
    for _ in range(6): A=np.c_[2*p,np.ones(len(p))]; s=np.linalg.lstsq(A,(p**2).sum(1),rcond=None)[0]; c=s[:3]; R=np.sqrt(s[3]+c@c); e=abs(np.linalg.norm(p-c,axis=1)-R); p=p[e<=np.quantile(e,.85)]
    return c,R
def eye_part(c,R,X,skin):
    # polar patch of the eyeball that the lids can uncover; occlusion is baked from the lids, the iris moves in the shader
    nr,na=13,30; rr=np.r_[0,np.linspace(.06,.985,nr)]; P=[(0,0)]+[(r*np.cos(a),r*np.sin(a)) for r in rr[1:] for a in np.arange(na)/na*2*np.pi]; e=np.array(P); v=np.stack([e[:,0],-np.sqrt(np.maximum(0,1-(e**2).sum(1))),e[:,1]],1); F=[[0,1+(a+1)%na,1+a] for a in range(na)]
    for k in range(nr-1):
        for a in range(na): A=1+k*na+a; B=1+k*na+(a+1)%na; F+=[[A,B,A+na],[B,B+na,A+na]]
    F=np.array(F)[:,[0,2,1]]; bul=.0009*np.clip(1-((e/.52)**2).sum(1),0,1); V=c+v*(R+bul)[:,None]; f=V[F[40]]; 
    if np.cross(f[1]-f[0],f[2]-f[0])@(f.mean(0)-c)<0: F=F[:,::-1]
    a=ao(V,v,[skin],64,.03,2e-4); a=np.clip((a-.10)/.62,0,1); return dict(v=V,n=v,F=F,uv=e/4+.5,ao=a)
def lashes(m,V,rng,n=(64,30),full=1.):
    U=uv_of_vertex(m); VV=[];FF=[];NN=[]
    for a in (25351,26035):
        for up,(lo,hi),cnt in ((1,(0,342),n[0]),(0,(342,684),n[1])):
            u=U[a:a+684][lo:hi]; v=V[a:a+684][lo:hi]; rows=np.round((u[:,1]%1)*1e4).astype(int); G=[]
            for vals in np.array_split(np.unique(rows),3):
                g=np.isin(rows,vals); o=np.lexsort((-rows[g],u[g,0])); G.append(v[g][o].reshape(19,6,3)) # along lid, root..tip
            for k in range(cnt):
                x=(k+rng.uniform(.2,.8))/cnt*18; g=G[rng.integers(3)]; clump=.35*np.sin(x*4.3); L=rng.uniform(.62,1.)*(1 if up else .8)*full*np.interp(x,[0,3,12,18],[.9,1,.75,.45]) # full outer, short inner
                def at(x,t): x=np.clip(x,0,17.999); i=int(x); f=x-i; t=min(t*5,4.999); j=int(t); h=t-j; return (g[i,j]*(1-f)+g[i+1,j]*f)*(1-h)+(g[i,j+1]*(1-f)+g[i+1,j+1]*f)*h
                ts=np.array([0,.5,1.])*L; pts=np.array([at(x+(clump+.0)*t,t) for t in ts]); d=at(x+.4,0)-at(x-.4,0); d/=np.linalg.norm(d)+1e-9; w=(.00013 if up else .00009)*np.array([1,.8,0]); b=len(VV)
                VV+=[pts[0]-d*w[0],pts[0]+d*w[0],pts[1]-d*w[1],pts[1]+d*w[1],pts[2]]; FF+=[[b,b+1,b+2],[b+1,b+3,b+2],[b+2,b+3,b+4]]; nn=np.cross(d,pts[2]-pts[0]); nn/=np.linalg.norm(nn)+1e-9; NN+=[nn]*5
    VV=np.array(VV); return dict(v=VV,n=np.array(NN),F=np.array(FF),uv=np.zeros((len(VV),2))+.5,ao=np.full(len(VV),.6))

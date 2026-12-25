# small-step XPBD cloth (numba). Stretch along edges and quad diagonals, bending across shared edges, contact with moving
# point-normal colliders (body, inner garments), vertex self-contact, soft pins to the skinned rest shape.
import numpy as np, numba as nb, time
from scipy.spatial import cKDTree
nb.set_num_threads(2)
def color(C,n):
    """greedy colouring so constraints of one colour share no vertex"""
    return _col(C,n)
@nb.njit(cache=True)
def _col(C,n):
    m=np.zeros(n,np.uint64); c=np.zeros(len(C),np.int32)
    for i in range(len(C)):
        u=np.uint64(0)
        for a in C[i]: u|=m[a]
        k=0
        while (u>>np.uint64(k))&np.uint64(1): k+=1
        c[i]=k
        for a in C[i]: m[a]|=np.uint64(1)<<np.uint64(k)
    return c
@nb.njit(cache=True,parallel=True,fastmath=True)
def dist_pass(x,w,C,L,kt,kc,st,dt2):
    for q in range(len(st)-1):
        for i in nb.prange(st[q],st[q+1]):
            a=C[i,0];b=C[i,1]; dx=x[a,0]-x[b,0];dy=x[a,1]-x[b,1];dz=x[a,2]-x[b,2]; l=np.sqrt(dx*dx+dy*dy+dz*dz)+1e-12; e=l-L[i]; k=kt[i] if e>0 else kc[i]; ws=w[a]+w[b]
            if ws==0 or k==0: continue
            s=-e/(ws+1/(k*dt2))/l; x[a,0]+=w[a]*s*dx;x[a,1]+=w[a]*s*dy;x[a,2]+=w[a]*s*dz;x[b,0]-=w[b]*s*dx;x[b,1]-=w[b]*s*dy;x[b,2]-=w[b]*s*dz
@nb.njit(cache=True,parallel=True,fastmath=True)
def contact(x,p,w,cp,cn,cd,gap,fric):
    for i in nb.prange(len(x)):
        if w[i]==0: continue
        for k in range(cp.shape[1]):
            if gap[i,k]<0: continue
            nx=cn[i,k,0];ny=cn[i,k,1];nz=cn[i,k,2]; d=(x[i,0]-cp[i,k,0])*nx+(x[i,1]-cp[i,k,1])*ny+(x[i,2]-cp[i,k,2])*nz
            if d<gap[i,k] and d>-.05:
                q=gap[i,k]-d; x[i,0]+=q*nx;x[i,1]+=q*ny;x[i,2]+=q*nz
                tx=x[i,0]-p[i,0]-cd[i,k,0];ty=x[i,1]-p[i,1]-cd[i,k,1];tz=x[i,2]-p[i,2]-cd[i,k,2]; tn=tx*nx+ty*ny+tz*nz; tx-=tn*nx;ty-=tn*ny;tz-=tn*nz; t=np.sqrt(tx*tx+ty*ty+tz*tz)+1e-12; f=min(1.,fric*q/t); x[i,0]-=f*tx;x[i,1]-=f*ty;x[i,2]-=f*tz
@nb.njit(cache=True)
def selfpass(x,w,P,r):
    for i in range(len(P)):
        a=P[i,0];b=P[i,1]; dx=x[a,0]-x[b,0];dy=x[a,1]-x[b,1];dz=x[a,2]-x[b,2]; d2=dx*dx+dy*dy+dz*dz
        if d2<r*r and d2>1e-14:
            d=np.sqrt(d2); s=.5*(r-d)/d; ws=(w[a]>0)+(w[b]>0)
            if ws==0: continue
            s*=2/ws
            if w[a]>0: x[a,0]+=s*dx;x[a,1]+=s*dy;x[a,2]+=s*dz
            if w[b]>0: x[b,0]-=s*dx;x[b,1]-=s*dy;x[b,2]-=s*dz
def vnorm(x,Q):
    n=np.zeros_like(x); fn=np.cross(x[Q[:,2]]-x[Q[:,0]],x[Q[:,3]]-x[Q[:,1]]); [np.add.at(n,Q[:,k],fn) for k in range(4)]; return n/np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-12)
def edges_of(Q):
    E=np.concatenate([Q[:,[k,(k+1)%4]] for k in range(4)]); E=E[E[:,0]!=E[:,1]]; return np.unique(np.sort(E,1),axis=0)
class Cloth:
    def __init__(s,x0,rest,Q,kstretch=6000.,kshear=900.,kbend=6.,kcomp=.35,mass=.3,bendmul=None,seams=None,rest2=None,mix=None):
        Q=np.asarray(Q); s.Q=Q; n=len(x0); s.x=x0.astype(np.float64).copy(); s.v=np.zeros_like(s.x); E=edges_of(Q); D=np.concatenate([Q[:,[0,2]],Q[:,[1,3]]]); D=D[D[:,0]!=D[:,1]]
        # bending: opposite vertices of the two quads that share an edge (skip-one along the grid)
        from collections import defaultdict
        nb_=defaultdict(list)
        for q in Q.tolist():
            for k in range(4): nb_[(min(q[k],q[(k+1)%4]),max(q[k],q[(k+1)%4]))].append((q[k-1] if q[k]<q[(k+1)%4] else q[(k+2)%4],q[(k+2)%4] if q[k]<q[(k+1)%4] else q[k-1]))
        Bd=[(a[i],b[i]) for v in nb_.values() if len(v)==2 for a,b in [v] for i in (0,1) if a[i]!=b[i]]; Bd=np.array(Bd); C=np.concatenate([E,D,Bd]); L=np.linalg.norm(rest[C[:,0]]-rest[C[:,1]],axis=1); L=L if rest2 is None else (lambda L2,m:L*(1-m)+np.minimum(L,L2)*m)(np.linalg.norm(rest2[C[:,0]]-rest2[C[:,1]],axis=1),np.minimum(mix[C[:,0]],mix[C[:,1]])); k=np.r_[np.full(len(E),kstretch),np.full(len(D),kshear),np.full(len(Bd),kbend)]
        if bendmul is not None: k[len(E)+len(D):]*=np.maximum(bendmul[Bd[:,0]],bendmul[Bd[:,1]])
        k[len(E)+len(D):]*=np.clip((np.median(L[len(E)+len(D):])/np.maximum(L[len(E)+len(D):],1e-4))**2,.5,30); kc=k.copy(); kc[:len(E)]*=kcomp; c=_col(C,n); o=np.argsort(c,kind='stable'); s.C=C[o]; s.L=L[o]; s.kt=k[o]; s.kc=kc[o]; s.st=np.searchsorted(c[o],np.arange(c.max()+2)); s.E=E
        A=np.zeros(n); a=.5*np.linalg.norm(np.cross(rest[Q[:,2]]-rest[Q[:,0]],rest[Q[:,3]]-rest[Q[:,1]]),axis=1)/4; [np.add.at(A,Q[:,j],a) for j in range(4)]; s.w=1/(A*mass+1e-9); s.h=np.median(L[:len(E)]); s.rest=rest
    def run(s,frames,colliders,target=None,pins=None,sub=12,it=2,damp=.6,self_r=None,fric=.6,fps=30,log='',grav=9.81,maxv=2.5,rec=False):
        """colliders: list of (fn(t)->(points,normals), gap); target(t)-> pinned positions; pins 0..1 softness"""
        t0=time.time(); s.track=[s.x.astype(np.float32).copy()] if rec is True or not rec else {}; # rec: True for every frame, or the frames wanted
        x,v,w=s.x,s.v,s.w; dt=1/fps/sub; dt2=dt*dt; pin=None if pins is None else np.where(pins>1e-3)[0]; K=len(colliders); prev=[f(0) for f,*_ in colliders]; tg0=target(0) if target else None
        for f in range(1,frames+1):
            cur=[c(f) for c,*_ in colliders]; tg1=target(f) if target else None; cp0=np.zeros((len(x),K*2,3));cp1=cp0.copy();cn=cp0.copy();gp=-np.ones((len(x),K*2))
            for k,((P0,N0),(P1,N1),(_,g,la,lc)) in enumerate(zip(prev,cur,colliders)):
                # arms, left and right, collide only with arms; the trunk only with the trunk (they press together where arms hang)
                sets=[(None,None)] if la is None else [(np.where(np.abs(la)<.75)[0],np.where(np.abs(lc)<=.5)[0]),(np.where(la>.25)[0],np.where(lc>.5)[0]),(np.where(la<-.25)[0],np.where(lc<-.5)[0])]
                for sp_,sc_ in sets:
                    if sp_ is None: sp_=np.arange(len(P0)); sc_=np.arange(len(x))
                    if len(sp_)<4 or len(sc_)==0: continue
                    d,i=cKDTree(P0[sp_]).query(x[sc_],k=2,workers=2); i=sp_[i]
                    for j in (0,1): cp0[sc_,k*2+j]=P0[i[:,j]]; cp1[sc_,k*2+j]=P1[i[:,j]]; cn[sc_,k*2+j]=N1[i[:,j]]; gp[sc_,k*2+j]=np.where(d[:,j]<.06,g,-1)
            pr=None
            if self_r:
                pr=cKDTree(x).query_pairs(self_r*1.6,output_type='ndarray'); r0=np.linalg.norm(s.rest[pr[:,0]]-s.rest[pr[:,1]],axis=1); pr=pr[r0>self_r*1.8]
            cd=(cp1-cp0)/sub
            for u in range(sub):
                p=x.copy(); v[:,2]-=grav*dt; v*=max(0,1-damp*dt*6); sp=np.linalg.norm(v,axis=1); v*=np.minimum(1,maxv/np.maximum(sp,1e-9))[:,None]; x+=v*dt; a=(u+1)/sub
                if pin is not None: t=tg0[pin]*(1-a)+tg1[pin]*a; x[pin]+=(t-x[pin])*(pins[pin]**2)[:,None]
                cp=cp0+cd*(u+1)
                for _ in range(it): dist_pass(x,w,s.C,s.L,s.kt,s.kc,s.st,dt2)
                if pr is not None and len(pr): selfpass(x,w,pr,self_r)
                contact(x,p,w,cp,cn,cd,gp,fric); v=(x-p)/dt
            prev=cur; tg0=tg1
            if rec is True or rec and f in rec: s.track.append(x.astype(np.float32).copy()) if rec is True else s.track.__setitem__(f,x.astype(np.float32).copy())
        s.x,s.v=x,v; print(log,len(x),'verts',len(s.C),'constraints',round(time.time()-t0,1),'s','settled',float(np.percentile(np.linalg.norm(v,axis=1),95).round(4))); return x

"""Plain hats laid over the skull of one head: a six-panel cap and a ribbed knit beanie. Everything is made here."""
import numpy as np; from strands import ss,nrm
from scipy.ndimage import gaussian_filter as gf
import xpbd
UVM=4.
def rim(eye,h,tilt): return lambda y:eye[2]+h-tilt*np.clip(y-eye[1],-.06,.2)
def _pos(sk,a,e,o): d=sk.dir(a,e); return sk.C+d*(sk.r(d)+o)[...,None]
def _rim_e(sk,a,rf): # elevation at which the skull meets the rim line
    es=np.radians(np.linspace(-60,85,150)); p=_pos(sk,np.full(150,a),es,np.zeros(150)); return np.interp(0,p[:,2]-rf(p[:,1]),es)
def _weld(v,Q,na,m):
    n=xpbd.vnorm(v,Q); a,b=np.arange(m),na*m+np.arange(m); s=nrm(n[a]+n[b]); n[a]=n[b]=s; return n
def _tri(Q): t=np.concatenate([Q[:,[0,1,2]],Q[:,[0,2,3]]]); return t
def cap(sk,eye):
    rf=rim(eye,.050,.27); na,nb=60,14; an=np.linspace(-np.pi,np.pi,na+1); v=[];uv=[]
    for a in an:
        e0=_rim_e(sk,a,rf); f=np.linspace(0,1,nb); e=e0+(np.pi/2-e0)*f; front=np.exp(-(a/.75)**2); pan=np.cos(((a/(np.pi/3)+.5)%1-.5)*np.pi); st=.0050+front*(.0025+.0165*np.sin(np.pi*np.minimum(1,f*1.0)**.72)**1.2)*(1-.35*f)+(1-front)*.0050*np.sin(np.pi*f**.8)+.0050*f+.0016*pan*np.sin(np.pi*f); st+=.0010*np.sin(5*a+9*f)*np.sin(np.pi*f)
        w=_pos(sk,np.full(nb,a),e,st); inn=_pos(sk,np.array([a,a]),np.array([e0+.10,e0]),np.array([.0015,.0035])); v+=list(inn)+list(w); uv+=[(a*.1,-.02),(a*.1,-.008)]+[(a*.1,x*.16) for x in f]
    m=nb+2; q=(np.arange(na)[:,None]*m+np.arange(m-1)[None]).ravel(); Q=np.c_[q,q+m,q+m+1,q+1]; v=np.array(v); n=_weld(v,Q,na,m); d=nrm(v-sk.C); out=(n*d).sum(1); n[m//2::m]*=1; 
    if np.median(out)<0: n=-n; Q=Q[:,::-1]
    K=np.zeros((len(v),4)); K[:,0]=4; K[:,1]=5; parts=[(v,n,np.array(uv),_tri(Q),K)]
    # brim: a curved board, top and underside
    nx,ny=26,6; B=[]
    for a in np.linspace(-1,1,nx+1)*np.radians(55): # the peak: long in the middle, bent down over the sides like a slice of a pipe
        e0=_rim_e(sk,a,rf); r=_pos(sk,np.array([a]),np.array([e0+.012]),np.array([.0058]))[0]; s=a/np.radians(55); L=.084*max(0,1-abs(s)**2.2)**.5
        for f in np.linspace(0,1,ny+1): x=r[0]+np.sin(a)*L*f*.20; g=min(1,L*f/.045); B.append(np.array([x,r[1]-L*f,r[2]-.11*L*f-.22*(L*f)**2/.08-2.3*x*x*g*(2-g)]))
    B=np.array(B); k=(np.arange(nx)[:,None]*(ny+1)+np.arange(ny)[None]).ravel(); Q=np.c_[k,k+ny+1,k+ny+2,k+1]; n=xpbd.vnorm(B,Q); 
    if n[:,2].mean()<0: n=-n; Q=Q[:,::-1]
    edge=np.tile(np.r_[np.zeros(ny),1],nx+1); 
    for sg in (1,-1):
        vv=B+n*(.0015*sg); nn=nrm(n*sg+np.array([0,-1.,0])*edge[:,None]*.9); K=np.zeros((len(B),4)); K[:,0]=4; K[:,1]=5; K[:,3]=255; K[:,2]=0 if sg>0 else 255; parts.append((vv,nn,B[:,:2]*[1,-1],_tri(Q if sg>0 else Q[:,::-1]),K))
    # covered button
    top=v[m-1]; a=np.linspace(0,2*np.pi,11)[:-1]; bv=np.concatenate([np.c_[.0075*np.cos(a),.0075*np.sin(a),0*a-.001],np.c_[.005*np.cos(a),.005*np.sin(a),0*a+.0032],[[0,0,.0042]]])+top; bn=nrm(bv-top+np.array([0,0,.003])); i=np.arange(10); j=(i+1)%10; F=np.r_[np.c_[i,j,j+10],np.c_[i,j+10,i+10],np.c_[i+10,j+10,0*i+20]]; K=np.zeros((21,4)); K[:,0]=4; K[:,1]=5; K[:,3]=255; parts.append((bv,bn,bv[:,:2],F,K))
    return _join(parts),rf
def beanie(sk,eye):
    rf=rim(eye,.052,.42); na=56; an=np.linspace(-np.pi,np.pi,na+1); rng=np.random.default_rng(5); k1,k2,k3=rng.uniform(0,6,3); prof=[(.004,.0025),(.000,.0035),(-.003,.0085),(.001,.0135),(.009,.0145),(.024,.0155),(.038,.0150),(.044,.0125),(.046,.0095)]; nb=13; v=[];uv=[]
    for a in an:
        e0=_rim_e(sk,a,rf)+.012*np.sin(2*a+k3)+.006*np.sin(5*a+k1); r0=sk.r(sk.dir(a,e0)[None])[0]
        for s,o in prof: v.append(_pos(sk,np.array([a]),np.array([e0+s/r0]),np.array([o+.0010*np.sin(4*a+k2)]))[0]); uv.append((a*.098,-s if o>.012 else s))
        e1=e0+.043/r0
        for k in range(nb):
            f=k/(nb-1); e=e1+(np.pi/2-e1)*f; bk=.5-.5*np.cos(a); sl=.0080+(.008+.013*bk)*np.sin(np.pi*min(1,f*.98+.02)**.85)**1.3+.010*f+.0034*np.sin(3*a+k1+4*f)*np.sin(np.pi*f)+.0022*np.sin(7*a+k2-6*f)*np.sin(np.pi*f)+.0012*np.sin(12*a+9*f)*np.sin(np.pi*f); p=_pos(sk,np.array([a]),np.array([e]),np.array([sl]))[0]; p[1]+=.012*f*f; p[2]-=.004*bk*np.sin(np.pi*f); v.append(p); uv.append((a*.098,.05+f*.17))
    m=len(prof)+nb; q=(np.arange(na)[:,None]*m+np.arange(m-1)[None]).ravel(); Q=np.c_[q,q+m,q+m+1,q+1]; v=np.array(v); n=_weld(v,Q,na,m)
    if (n*nrm(v-sk.C)).sum(1)[m-3::m].mean()<0: n=-n; Q=Q[:,::-1]
    n[m-1::m]=nrm(n[m-1::m].sum(0)); K=np.zeros((len(v),4)); K[:,0]=4; K[:,1]=5; K[:,3]=255; return _join([(v,n,np.array(uv),_tri(Q),K)]),rf
def _join(ps):
    o=0;F=[]
    for p in ps: F.append(p[3]+o); o+=len(p[0])
    F=np.concatenate(F); F=F[(F[:,0]!=F[:,1])&(F[:,1]!=F[:,2])&(F[:,0]!=F[:,2])]; return dict(v=np.concatenate([p[0] for p in ps]),n=np.concatenate([p[1] for p in ps]),uv=np.concatenate([p[2] for p in ps])/UVM+.5,F=F,K=np.concatenate([p[4] for p in ps]))

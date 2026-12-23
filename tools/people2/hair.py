import numpy as np, ict
from scipy.spatial import cKDTree
from head import vnormals
def region(p,e,sex): # p relative to the point between the eyes (x, y back, z up), metres; >0 inside the hairline
    x,y,z=np.abs(p[:,0]),p[:,1]-e[1],p[:,2]-e[2]
    # hairline height as a function of depth along the side of the head
    Y=[-.05,.000,.020,.036,.046,.060,.074,.082,.100,.116,.140,.22]; Z=[.058,.056,.051,.042,.026,-.012,-.022,.010,.004,-.028,-.052,-.058] if sex=='m' else [.058,.056,.050,.040,.022,-.006,-.010,.010,.002,-.030,-.050,-.052]
    return z-np.interp(y,Y,Z)
def scalp(V,F,eye,sex,rng,n,extra=None):
    c=V[F].mean(1); r=region(c,eye,sex); ok=(r>.002)&(F<11248).all(1); 
    # leave the ears out
    ear=(np.abs(c[:,0])>.079)&(c[:,1]-eye[1]>.06)&(c[:,1]-eye[1]<.112)&(c[:,2]-eye[2]<.004); ok&=~ear
    if extra is not None: ok&=extra(c)
    f=F[ok]; a=np.linalg.norm(np.cross(V[f[:,1]]-V[f[:,0]],V[f[:,2]]-V[f[:,0]]),axis=1); k=rng.choice(len(f),n,p=a/a.sum()); u=rng.uniform(size=(n,2)); u=np.where(u.sum(1,keepdims=True)>1,1-u,u); w=np.c_[1-u.sum(1),u]; return (V[f[k]]*w[...,None]).sum(1),k
def ribbons(P,N,width,cols,short,rng,kind=3,pal=0,tipw=.55,rt=(.10,.45)):
    """P: n x m x 3 centre lines, N: n x m x 3 facing normals"""
    n,m,_=P.shape; T=np.gradient(P,axis=1); T/=np.linalg.norm(T,axis=2,keepdims=True)+1e-9; S=np.cross(T,N); S/=np.linalg.norm(S,axis=2,keepdims=True)+1e-9; t=np.linspace(0,1,m); w=width[:,None]*(1-(1-tipw)*t**2)*np.interp(t,[0,rt[0]],[rt[1],1])*.5; A=P-S*w[...,None]; B=P+S*w[...,None]; v=np.stack([A,B],2).reshape(-1,3); u0=cols/8; uu=np.stack([np.broadcast_to(u0[:,None]+.002,(n,m)),np.broadcast_to(u0[:,None]+.123,(n,m))],2); vv=(.249-t*.247) if short else (.998-t*.745); uv=np.stack([uu,np.broadcast_to(vv[None,:,None],(n,m,2))],-1).reshape(-1,2)
    i=(np.arange(n)[:,None]*m+np.arange(m-1)[None]).ravel()*2; F=np.concatenate([np.c_[i,i+1,i+2],np.c_[i+1,i+3,i+2]]); nn=np.repeat(N,2,axis=1).reshape(-1,3); K=np.zeros((len(v),4)); K[:,0]=kind; K[:,1]=pal; K[:,2]=np.tile(np.repeat(t,2),n)*255; K[:,3]=np.repeat(rng.uniform(size=n),2*m)*255
    return dict(v=v,n=nn,uv=uv,F=F,K=K,row=np.repeat(np.arange(n),2*m),t=np.tile(np.repeat(t,2),n))
def short_hair(V,F,eye,rng,n=520,cap=None,length=(.014,.024),top=1.):
    """combed short hair lying on the head; cap(p) -> True where a hat covers"""
    P,_=scalp(V,F,eye,'m',rng,n,cap); t=cKDTree(V[:11248]); VN=vnormals(V[:14062],F[(F<14062).all(1)])[:11248]; c=np.array([0,eye[1]+.085,eye[2]+.02]); m=5; L=[P]; r=P-c; up=np.clip((P[:,2]-eye[2]-.055)/.05,0,1); ln=(rng.uniform(*length,size=n)*(1+up*1.2*top)); out=[P]; q=P.copy(); d,i=t.query(q); nn=VN[i]
    dirn=np.where((up>.4)[:,None],[[.25,-.75,.1]],np.c_[np.zeros(n),np.full(n,.55),np.full(n,-1.)]); dirn=dirn+rng.normal(size=(n,3))*.16; NN=[nn]
    for s in range(1,m):
        d_=dirn-(dirn*nn).sum(1,keepdims=True)*nn; d_/=np.linalg.norm(d_,axis=1,keepdims=True)+1e-9; q=q+(d_+nn*(.42-.09*s))*ln[:,None]/(m-1); d,i=t.query(q); nn=VN[i]; pen=((q-V[i])*nn).sum(1); q=q+np.maximum(0,.0012+.0006*s-pen)[:,None]*nn; out.append(q); NN.append(nn)
    return ribbons(np.stack(out,1),np.stack(NN,1),rng.uniform(.009,.015,n),rng.choice(6,n),True,rng,tipw=.8)
def long_hair(V,F,eye,rng,cols,n=225,length=.36,part=.012,m=12,wave=.013):
    """guides fall from a side parting, slide over head and shoulders (point-normal colliders), then settle"""
    P,_=scalp(V,F,eye,'f',rng,n); t=cKDTree(V[:11248]); VN=vnormals(V[:14062],F[(F<14062).all(1)])[:11248]; x0=P[:,0]-part; s=np.sign(x0+rng.normal(size=n)*.002); d,i=t.query(P); N=VN[i]; back=np.clip((P[:,1]-eye[1])/.17,0,1)
    def keep(q): # hair frames the face: in front of the temples it is combed back past the cheeks
        q=q.copy(); z=q[:,2]-eye[2]; y0=eye[1]-.03+.082*np.clip((.066-z)/.030,0,1)-.022*np.clip((-.075-z)/.05,0,1)-.05*np.clip((-.13-z)/.08,0,1); a=q[:,1]<y0; q[a,1]=y0[a]; return q
    dirn=np.c_[s*(1.0-.93*back),.35+.6*back,-.35-.6*back]; q=P.copy(); pts=[q]; nn=N; ln=length*rng.uniform(.80,1.04,n)*(1-.10*(1-back)); sg=np.linspace(.55,1.35,m-1); sg/=sg.sum(); h=ln[:,None]*sg[None]
    lift=.0022+.0042*rng.uniform(size=n)*np.clip((P[:,2]-eye[2]-.02)/.06,0,1)
    for k in range(1,m):
        g=np.clip((k-1)/3,0,1); d0=dirn*(1-g)+np.array([0,.12,-1.])*g; tn=d0-(d0*nn).sum(1,keepdims=True)*nn*(1 if k<5 else 0); tn/=np.linalg.norm(tn,axis=1,keepdims=True)+1e-9; q=q+tn*h[:,k-1:k]; q=keep(q); d,i=t.query(q); nn=VN[i]; pen=((q-V[i])*nn).sum(1); near=d<.05; q=q+(np.maximum(0,lift+.004-pen)*near)[:,None]*nn; pts.append(q)
    X=np.stack(pts,1); prev=X.copy(); fix=2; cl=[(cKDTree(a),a,b,g) for a,b,g in cols]+[(t,V[:11248],VN,.0045)]; L=np.linalg.norm(np.diff(X,axis=1),axis=2); L[:]=h
    for it in range(160):
        v=(X-prev)*.90; prev=X.copy(); X[:,fix:]+=v[:,fix:]+np.array([0,0,-9.8*.0016])*np.linspace(.4,1,m-fix)[None,:,None]
        for _ in range(4):
            for j in range(m-1):
                e=X[:,j+1]-X[:,j]; l=np.linalg.norm(e,axis=1,keepdims=True)+1e-9; c=e/l*(l-L[:,j:j+1]); 
                if j>=fix: X[:,j]+=.5*c; X[:,j+1]-=.5*c
                elif j+1>=fix: X[:,j+1]-=c
            b=X[:,2:]-X[:,:-2]; # resist sharp bends
            mid=.5*(X[:,2:]+X[:,:-2])-X[:,1:-1]; X[:,1:-1][:,fix:]+=.12*mid[:,fix:]
        Y=X[:,fix:].reshape(-1,3)
        lay=np.repeat(lift+rng.uniform(0,.0004,n),m-fix)
        for tr,a,nr,g in cl:
            d,i=tr.query(Y,k=1,workers=2); pen=((Y-a[i])*nr[i]).sum(1); hit=(d<.045)&(pen<g+lay); Y[hit]+=((g+lay)[hit]-pen[hit])[:,None]*nr[i][hit]
        X[:,fix:]=keep(Y).reshape(n,m-fix,3)
    # neighbours form locks; a soft wave grows towards the ends
    k=max(8,n//9); cen=X[rng.choice(n,k,replace=False)]; w=((X[:,None,0]-cen[None,:,0])**2).sum(-1).argmin(1); g=np.linspace(0,1,m)[None,:,None]**1.5; X=X*(1-.25*g)+cen[w]*.25*g+(rng.normal(size=(n,1,3))*.004)*g; ph=rng.uniform(0,.8,k)[w]*6; a=np.linspace(0,1,m); tt=a[None]*9+ph[:,None]; X[...,0]+=wave*np.sin(tt)*a**1.2; X[...,1]+=wave*.8*np.cos(tt*1.1)*a**1.2
    mid_=X[:,m//2:].reshape(-1,3); d_=cKDTree(mid_).query(mid_,k=26)[0].mean(1).reshape(n,-1).max(1); ok_=d_<np.quantile(d_,.94); X=X[ok_]; n=len(X) # no lone cards
    c=np.array([0,eye[1]+.085,0]); N=X-c; N[...,2]=np.maximum(0,X[...,2]-eye[2]-.01)*1.; N/=np.linalg.norm(N,axis=2,keepdims=True)+1e-9
    return ribbons(X,N,rng.uniform(.015,.027,n),rng.choice(8,n,p=[.2,.2,.18,.16,.1,.08,.05,.03]),False,rng,tipw=.75)

def dist_scalp(V,eye,p,sex): # how far a point of skin is from the hairline, on the bare side; large elsewhere
    r=region(p,eye,sex); return np.where(r<0,-r,.0+r*0)
def flow_noise(P,rng,k=14,scale=.03): # smooth random vectors over the head, so neighbours lean the same way
    c=P[rng.choice(len(P),min(k*6,len(P)),replace=False)]; g=rng.normal(size=(len(c),3)); w=np.exp(-((P[:,None]-c[None])**2).sum(-1)/(2*scale**2)); return (w@g)/np.sqrt((w**2).sum(1,keepdims=True)+1e-9)
def crop(V,F,eye,rng,n=1240,m=4):
    """short tapered sides, longer top pushed forward and across; hair grows out of a whorl at the back of the crown"""
    P,_=scalp(V,F,eye,'m',rng,n*2); r=region(P,eye,'m'); up=np.clip((P[:,2]-eye[2]-.040)/.050,0,1); keep=rng.uniform(size=len(P))<np.where(up>.3,1.,.62)*np.clip(.35+r/.010,0,1); P=P[keep][:n]; up=up[keep][:n]; r=r[keep][:n]; n=len(P)
    t=cKDTree(V[:11248]); VN=vnormals(V[:14062],F[(F<14062).all(1)])[:11248]; N=VN[t.query(P,k=6)[1]].mean(1); N/=np.linalg.norm(N,axis=1,keepdims=True)
    whorl=np.array([-.012,eye[1]+.150,eye[2]+.092]); d=P-whorl; d-= (d*N).sum(1,keepdims=True)*N; d/=np.linalg.norm(d,axis=1,keepdims=True)+1e-6; front=np.clip((eye[1]+.075-P[:,1])/.07,0,1); sweep=np.array([-.75,-.45,.12]); side=np.c_[np.zeros(n),np.full(n,.42),np.full(n,-1.)]
    dirn=np.where((up>.05)[:,None],d*(1-.75*front[:,None]*up[:,None])+sweep*(.35+.75*front)[:,None]*up[:,None],0)*np.clip(up*1.6,0,1)[:,None]+side*(1-np.clip(up*1.6,0,1))[:,None]; dirn+=flow_noise(P,rng,18,.012)*.20+rng.normal(size=(n,3))*.10
    dirn-=(dirn*N).sum(1,keepdims=True)*N; dirn/=np.linalg.norm(dirn,axis=1,keepdims=True)+1e-9
    ln=(.010+.030*np.clip(up*1.25,0,1)**1.1)*(1+.10*front*up)*rng.uniform(.78,1.12,n)*np.clip(.55+r/.018,0,1); depth=rng.uniform(size=n); ang=np.radians(14+34*up*(.35+.65*depth)+18*front*up)+flow_noise(P,rng,14,.015)[:,0]*.10
    X=[P-N*.001]; q=P.copy(); D=dirn*np.cos(ang)[:,None]+N*np.sin(ang)[:,None]; NN=[N]
    for s in range(1,m):
        q=q+D*(ln/(m-1))[:,None]; i=t.query(q)[1]; nn=VN[i]; pen=((q-V[i])*nn).sum(1); q=q+np.maximum(0,.0014+.0007*s-pen)[:,None]*nn; X.append(q); D=D-nn*(.34+.10*(1-depth))[:,None]*np.sin(ang)[:,None]*1.3+dirn*.10; D/=np.linalg.norm(D,axis=1,keepdims=True); f=nn*.75+N*.25+D*.12; NN.append(f/np.linalg.norm(f,axis=1,keepdims=True))
    wd=np.interp(ln,[.006,.02,.04],[.0055,.0095,.0125])*rng.uniform(.8,1.2,n); X=np.stack(X,1); h=ribbons(X,np.stack(NN,1),wd,rng.choice(8,n,p=[.2,.2,.17,.17,.1,.1,.04,.02]),True,rng,tipw=.7); T=np.tile(np.repeat(np.linspace(0,1,m),2),n); h['ao']=np.clip(.42+.45*np.repeat(depth,2*m)*np.repeat(np.clip(up,.45,1),2*m)+.22*T,0,1); return h
def drop_cards(hs):
    ok=np.all([h['ok'] for h in hs],0); out=[]
    for h in hs:
        kv=ok[h['row']]; mp=np.cumsum(kv)-1; g={k:(a[kv] if isinstance(a,np.ndarray) and len(a)==len(kv) else a) for k,a in h.items() if k not in('ok','m','F')}; g['F']=mp[h['F'][kv[h['F'][:,0]]]]; out.append(g)
    return out
def lob(V,F,eye,rng,cols,n=660,m=9,length=.292,part=.022,below=None,tucked=False):
    """loose shoulder-length hair from a side parting. Roots near the parting end up outside, roots near the ears underneath"""
    P,_=scalp(V,F,eye,'f',rng,int(n*(1.5 if below is None and not tucked else 4))); r=region(P,eye,'f'); k=rng.uniform(size=len(P))<np.clip(.40+r/.012,0,1); k&=(P[:,1]>eye[1]+.10) if tucked else True if below is None else (P[:,2]<below(P[:,1])+.030)&(P[:,2]>eye[2]-.055); P=P[k][:n]; r0=r[k][:n]; n=len(P); t=cKDTree(V[:11248]); VN=vnormals(V[:14062],F[(F<14062).all(1)])[:11248]; N=VN[t.query(P,k=6)[1]].mean(1); N/=np.linalg.norm(N,axis=1,keepdims=True)
    hi=np.clip((P[:,2]-eye[2])/.095,0,1); back=np.clip((P[:,1]-eye[1]-.02)/.15,0,1); s=np.sign(P[:,0]-part+rng.normal(size=n)*.0012); lift=.0020+.0070*hi**1.5+.0030*rng.uniform(size=n)+.006*np.exp(-(((P[:,1]-eye[1]-.085)/.030)**2+((P[:,2]-eye[2]+.01)/.04)**2)); ramp=np.minimum(1,np.arange(m)/3.5)
    dirn=np.c_[s*(1.-.90*back),.30+.75*back,-.30-.75*back]+flow_noise(P,rng,16,.018)*.10; fr=np.clip((eye[1]+.035-P[:,1])/.05,0,1)[:,None]; dirn=dirn*(1-fr)+np.c_[s*.85,np.full(n,.95),np.full(n,.10)]*fr; ln=length*(1+.05*hi)*rng.uniform(.93,1.03,n)-.55*np.clip(eye[2]+.05-P[:,2],0,.12)
    def keep(q): # combed back past the temples and cheeks, a little further on the right
        q=q.copy(); z=q[:,2]-eye[2]; y0=eye[1]-.030+.074*np.clip((.066-z)/.030,0,1)-.010*np.clip((-.075-z)/.05,0,1)-.035*np.clip((-.13-z)/.08,0,1)-.006*(q[:,0]>0)+(q[:,0]<0)*.105*np.clip((-.050-z)/.075,0,1); y0=np.maximum(y0,eye[1]+.108) if tucked else y0; a=q[:,1]<y0; q[a,1]=y0[a]; return q
    sg=np.linspace(.38,1.3,m-1); sg/=sg.sum(); h=ln[:,None]*sg[None]; q=P-N*.001; pts=[q]; nn=N
    for k in range(1,m):
        g=np.clip((k-1)/2.2,0,1); d0=dirn*(1-g)+np.array([0,.10,-1.])*g; tn=d0-(d0*nn).sum(1,keepdims=True)*nn*(k<4); tn/=np.linalg.norm(tn,axis=1,keepdims=True)+1e-9; q=keep(q+tn*h[:,k-1:k]); d,i=t.query(q); nn=VN[i]; pen=((q-V[i])*nn).sum(1); q=q+(np.maximum(0,lift*ramp[k]+.0015-pen)*(d<.05))[:,None]*nn; pts.append(q)
    X=np.stack(pts,1); prev=X.copy(); fix=2; cl=[(cKDTree(a),a,b,g) for a,b,g in cols]+[(t,V[:11248],VN,.0015)]; L=np.linalg.norm(np.diff(X,axis=1),axis=2)
    L[:]=np.maximum(L,h)
    for it in range(120):
        v=(X-prev)*.88; prev=X.copy(); X[:,fix:]+=v[:,fix:]+np.array([0,0,-9.8*.0016])*np.linspace(.4,1,m-fix)[None,:,None]
        for _ in range(4):
            for j in range(m-1):
                e=X[:,j+1]-X[:,j]; l=np.linalg.norm(e,axis=1,keepdims=True)+1e-9; c=e/l*(l-L[:,j:j+1])
                if j>=fix: X[:,j]+=.5*c; X[:,j+1]-=.5*c
                elif j+1>=fix: X[:,j+1]-=c
            mid=.5*(X[:,2:]+X[:,:-2])-X[:,1:-1]; X[:,1:-1][:,fix:]+=.16*mid[:,fix:]
        Y=X[:,fix:].reshape(-1,3); lay=(lift[:,None]*ramp[None,fix:]).ravel()
        for tr,a,nr,g in cl:
            d,i=tr.query(Y,workers=2); pen=((Y-a[i])*nr[i]).sum(1); hit=(d<.045)&(pen<g+lay); Y[hit]+=((g+lay)[hit]-pen[hit])[:,None]*nr[i][hit]
        X[:,fix:]=keep(Y).reshape(n,m-fix,3)
    a=np.linspace(0,1,m); c=np.array([0,eye[1]+.085,0]); th=np.arctan2(X[:,m//2,0],-(X[:,m//2,1]-c[1])) # neighbours share a lock and a soft wave
    kl=46; cen=X[rng.choice(n,kl,replace=False)]; w=((X[:,None,m//2]-cen[None,:,m//2])**2).sum(-1).argmin(1); g=(a**1.6)[None,:,None]; lm=np.stack([X[w==j].mean(0) if (w==j).any() else cen[j] for j in range(kl)]); X=X*(1-.30*g)+lm[w]*.30*g
    ph=th*2.6+rng.normal(size=kl)[w]*.7+rng.normal(size=n)*.25; amp=.0125*np.clip((a-.30)/.5,0,1)[None]; tt=a[None]*8.5+ph[:,None]; tan=np.stack([np.cos(th),np.sin(th),0*th],1); rad=np.stack([np.sin(th),-np.cos(th),0*th],1); X=X+(amp*np.sin(tt))[...,None]*tan[:,None]+(amp*.6*np.cos(tt))[...,None]*rad[:,None]+rad[:,None]*(-.010*np.clip((a-.75)/.25,0,1)**2)[None,:,None]
    for tr,aa,nr,gg in cl: # clear of clothes again after shaping
        Y=X[:,fix:].reshape(-1,3); d,i=tr.query(Y,workers=2); pen=((Y-aa[i])*nr[i]).sum(1); hit=(d<.045)&(pen<gg); Y[hit]+=(gg-pen[hit])[:,None]*nr[i][hit]; X[:,fix:]=Y.reshape(n,m-fix,3)
    e_=X[:,3:].reshape(-1,3); dd=cKDTree(e_).query(e_,k=14)[0].mean(1).reshape(n,-1).max(1); ok_=dd<=np.quantile(dd,.94); # lone cards are dropped by the caller, the same ones in every pose
    N=X-c; N[...,2]=np.maximum(0,X[...,2]-eye[2]-.01); N/=np.linalg.norm(N,axis=2,keepdims=True)+1e-9; o=np.clip((lift-.002)/.009,0,1); h=ribbons(X,N,rng.uniform(.009,.015,n)*np.interp(o,[0,1],[1.5,.85])*np.clip(.45+r0/.03,.45,1),rng.choice(8,n,p=[.24,.24,.20,.18,.08,.06,0,0]),False,rng,tipw=.42); T=np.tile(np.repeat(a,2),n); h['ao']=np.clip(.50+.38*np.repeat(np.clip(r0/.05,0,1),2*m)+.12*T,0,1); h['ok']=ok_; h['m']=m; return h

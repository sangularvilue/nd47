from garment import *
from head import identity
import person
def neck_to_ict(B,V): # the collision body takes over the scanned neck
    m=ict.load(); F=np.array([[a for a in f] for f in m['F'][:11144] if f[3]>=0 and max(f)<11248]); t=BVHTree.FromPolygons(V.tolist(),F.tolist()); z0=B.J['neck_01'][2]; v=B.v.copy(); d=np.zeros_like(v); w=np.zeros(len(v)); low=V[:11248,2].min()
    for i in np.where((v[:,2]>low+.01)&(abs(v[:,0])<.12))[0]:
        q=t.find_nearest(v[i].tolist(),.05)
        if q[0] is not None: d[i]=np.array(q[0])-v[i]; w[i]=np.clip((v[i,2]-low-.01)/.03,0,1)
    d[np.abs(v[:,0])<1e-5,0]=0; B.v=v+d*w[:,None]; return B # the centre line stays a line
def clothes(d,B,obj=None):
    """fit a MakeHuman community garment (mhclo) to the body"""
    import glob; d=glob.glob(ict.R+'/dl/*/*/'+d)[0]; L=[l.split() for l in open(glob.glob(d+'/*.mhclo')[0],errors='ignore')]; full=B.full; o=np.stack([full[:,0],full[:,2],-full[:,1]],1)*10; sc=np.ones(3); i=0; refs=[]
    for k,l in enumerate(L):
        if l and l[0] in('x_scale','y_scale','z_scale'): ax='xyz'.index(l[0][0]); sc[ax]=abs(o[int(l[1]),ax]-o[int(l[2]),ax])/float(l[3])
        if l and l[0]=='verts': i=k+1; break
    for l in L[i:]:
        if len(l)==1 and l[0].isdigit(): refs.append((int(l[0]),)*3+(1,0,0,0,0,0))
        elif len(l)>=9: refs.append(tuple(int(x) for x in l[:3])+tuple(float(x) for x in l[3:9]))
        elif l and refs and not l[0][0].isdigit(): break
    R=np.array(refs); v=sum(o[R[:,k].astype(int)]*R[:,3+k:4+k] for k in range(3))+R[:,6:9]*sc
    vt=[];F=[];T=[]
    for l in open(glob.glob(d+'/*.obj')[0],errors='ignore'):
        a=l.split()
        if not a: continue
        if a[0]=='vt': vt.append(a[1:3])
        if a[0]=='f': q=[x.split('/') for x in a[1:]]; q=q+[q[-1]]*(4-len(q)); F.append([int(x[0])-1 for x in q[:4]]); T.append([int(x[1])-1 for x in q[:4]])
    v=v[:,[0,2,1]]*[1,-1,1]*.1; i=np.array([int(x) for x in R[:,0]]); return dict(v=v,vt=np.array(vt,float),F=np.array(F),T=np.array(T),dir=d,near=i)
def split_front(v,F,z0,z1,extra,also=None):
    """open the centre front between z0 and z1: vertices on x=0 get a twin for the wearer's right side"""
    F=np.array(F); front=vn(v,[list(f) for f in F])[:,1]<0; front=front if also is None else front|also; m0=v[F].mean(1)[:,0]; Lf=np.zeros(len(v),bool); Rf=Lf.copy(); Lf[F[m0>0].ravel()]=1; Rf[F[m0<0].ravel()]=1; on=np.where(Lf&Rf&(v[:,2]>z0)&front)[0]; twin={int(i):len(v)+k for k,i in enumerate(on)}; F2=F.copy()
    for k in np.where((v[F].mean(1)[:,0]<0)&np.isin(F,on).any(1))[0]: F2[k]=[twin.get(int(i),int(i)) for i in F[k]]
    q=v[F]; m=q.mean(1); bad=(m[:,2]>z0)&front[F].all(1)&(q[:,:,0].min(1)<-1e-3)&(q[:,:,0].max(1)>1e-3); F2=F2[~bad] # nothing may bridge the opening
    sel=np.r_[np.arange(len(v)),on]; tw=np.arange(len(v),len(v)+len(on)); from scipy.sparse.csgraph import connected_components; E=np.concatenate([F2[:,[k,(k+1)%4]] for k in range(4)]); nc,c=connected_components(sp.coo_matrix((np.ones(len(E)),E.T),(len(sel),)*2),False); n=np.bincount(c[F2[:,0]],minlength=nc); f=n[c[F2[:,0]]]>.15*n.max(); F2=F2[f]; u=np.unique(F2); mp=-np.ones(len(sel),int); mp[u]=np.arange(len(u)); g=(mp[on]>=0)&(mp[tw]>=0) # and no loose scraps
    return v[sel][u],mp[F2],[e[sel][u] for e in extra],mp[on][g],mp[tw][g]
def zipstiff(v,z): # zip tape does not crumple
    if z is None: return {}
    from scipy.spatial import cKDTree; d=cKDTree(v[np.r_[z[0],z[1]]]).query(v)[0]; return dict(bendmul=1+14*np.exp(-(d/.016)**2))
def capm(B,v,n):
    m=np.zeros(len(v))
    for x in 'lr': d=np.linalg.norm(v-B.J['upperarm_'+x],axis=1); m=np.maximum(m,np.clip((.17-d)/.05,0,1)*np.clip(n[:,2]*2.5+.3,0,1))
    return m
def undot(B,v,F,L,free):
    for p,r in B.dots: # flatten what is left of a merged patch
        w=np.clip((r+.045-np.linalg.norm(v-np.array(p),axis=1))/.03,0,1)*free
        for _ in range(60): v=v+(.6*w)[:,None]*(L@v-v)
    return v
def neck_cut(B): # plane through the pit of the neck in front and the root of the neck behind
    zc=B.J['neck_01'][2]; arms=B.arm['l']+B.arm['r']; zf=zc-.018; yf=B.v[(abs(B.v[:,0])<.02)&(abs(B.v[:,2]-zf)<.015)&(arms<.3)][:,1].min(); n=np.array([0,-.42,1.]); return np.array([0,yf,zf]),n/np.linalg.norm(n)
def add_collar(B,v,F,p0,nr,height,off,flare=0.,rows=7):
    """a stand-up band grown from the neck opening, following the neck; returns the band parameter (0 at its seam, 1 at the top)"""
    F=np.array(F); E=np.concatenate([F[:,[k,(k+1)%4]] for k in range(4)]); E=E[E[:,0]!=E[:,1]]; u,iv,c=np.unique(np.sort(E,1),axis=0,return_inverse=True,return_counts=True); on=(np.abs((v-p0)@nr)<7e-3)&(np.abs(v[:,0])<.12); near=(np.abs((v-p0)@nr)<.03)&(np.abs(v[:,0])<.12); be=E[c[iv.ravel()]==1]; e=be[near[be].all(1)]
    for _ in range(400):
        w=on.copy(); w[e[on[e].any(1)].ravel()]=1
        if (w==on).all(): break
        on=w
    e=e[on[e].all(1)]; r=np.unique(e); mp=-np.ones(len(v),int); mp[r]=np.arange(len(r)); ax=B.J['head']-B.J['neck_01']; ax=ax/np.linalg.norm(ax)*.6+np.array([0,-.12,1.])*.4; ax/=np.linalg.norm(ax)
    q0=v[r].copy(); V=[v]; FF=[F]; cr=[np.zeros(len(v))]; prev=r; nz=nr; fy=np.array([0,-1.,0]); fy=fy-(fy@nz)*nz; fy/=np.linalg.norm(fy); fx=np.array([1.,0,0]); arms=B.arm['l']+B.arm['r']
    # the neck as a smooth tube: low harmonics of its cross-section a little above the seam
    cen=q0.mean(0); h=(B.v-p0)@nz; m=(np.abs(h-.028)<.010)&(np.abs(B.v[:,0])<.10)&(arms<.3); nb_=B.v[m]; c1=(nb_.min(0)+nb_.max(0))/2; c1[0]=0; har=lambda f:np.stack([np.ones_like(f),np.cos(f),np.cos(2*f),np.cos(3*f)],1)
    def polar(p,c): d=p-c; return np.arctan2(d@fx,d@fy),np.hypot(d@fx,d@fy)
    f,rr=polar(nb_,c1); co_=np.linalg.lstsq(har(f),rr,rcond=None)[0]; f0,r0=polar(q0,c1); f0[np.abs(q0[:,0])<4e-4]=np.where(np.abs(f0[np.abs(q0[:,0])<4e-4])<1.5,0,np.pi); h0=((q0-p0)@nz)
    for k in range(1,rows+1):
        z=k/rows; w=np.clip(z*2.2,0,1); w=w*w*(3-2*w); R=r0*(1-w)+w*(har(f0)@co_+off+flare*z); c=c1-nz*((c1-p0)@nz)+ax*height*z; q=c+R[:,None]*(np.sin(f0)[:,None]*fx+np.cos(f0)[:,None]*fy); q[np.isclose(np.abs(np.sin(f0)),0,atol=1e-6),0]=0
        cur=sum(len(a) for a in V)+np.arange(len(r)); V.append(q); cr.append(np.full(len(r),z)); a,b=mp[e[:,0]],mp[e[:,1]]; FF.append(np.c_[prev[b],prev[a],cur[a],cur[b]]); prev=cur
    fr=q0[(q0[:,1]<cen[1])]; print('collar loop',len(r),'nearest to centre front',np.sort(np.abs(fr[:,0]))[:3].round(4),'tube',co_.round(3))
    return np.concatenate(V),np.concatenate(FF),np.concatenate(cr)
def top(B,name,ease=.008,arm=(.064,.046),long=.032,sleeve_long=.09,hem=-.012,collar='zip',fit=.75,wrist=.012,hemfit=.93,relax=14,hempin=.16,opening=.026,front=.095,short=None,kind='top',fab={},coll=None,cuffpin=.75):
    J=B.J; zc=J['neck_01'][2]; hem=J['pelvis'][2]+hem; hands=B.hand['l']+B.hand['r']; armv=(B.arm['l']+B.arm['r'])>.5; keep=((B.v[:,2]<zc+.09)&(B.v[:,2]>hem-.05)&~armv|armv&(hands<.99)); chin=B.chin
    pn,nrm=neck_cut(B)
    cuts=[((0,0,hem),(0,0,-1),~armv),(pn,nrm,~armv)]
    for x in 'lr': d=J['hand_'+x]-J['lowerarm_'+x]; d/=np.linalg.norm(d); cuts.append((J['hand_'+x]+d*wrist,d,armv)) if short is None else cuts.append((lambda a,b:(a+(b-a)*short,(b-a)/np.linalg.norm(b-a),armv))(J['upperarm_'+x],J['lowerarm_'+x]))
    v,F=extract(B,keep,cuts); ex=[]
    v,F,cr=add_collar(B,v,F,pn,nrm,*dict(zip=(.052,.009,.010),crew=(.016,.004,0.),roll=(.050,.007,.004),rib=(.040,.012,.006))[collar])
    full=front>1; z_open=pn[2]-front
    if collar in('zip','rib'): v,F,(cr,),sa,sb=split_front(v,F,z_open,9,[cr])
    F=[list(f) for f in F]; L=lap(F,len(v)); W=transfer(B,v,sm=L); al,ar=[transfer(B,v,B.arm[x][:,None],sm=L)[:,0] for x in 'lr']; body=v.copy(); bn=vn(v,F); bnd=boundary(F,len(v)); tors=1-np.clip(al+ar,0,1)
    nk=np.maximum(np.clip((v[:,2]-(zc-.045))/.04,0,1)*tors*.6,cr>0); v=v+bn*.005; ztop=J['upperarm_l'][2]-.10; o=v.copy()
    v=drape_env(v,tors,ztop,fit,ease); s=np.zeros(len(v))
    for x,a in (('l',al),('r',ar)): v,t=sleeve(v,a,B,x,ease,*arm); s=np.where(a>.5,t,s)
    free=(1-nk)*(1-bnd); 
    for _ in range(relax): v=v+(.6*free)[:,None]*(L@v-v)
    v=v+(v*0+bn*.004)*(1-nk)[:,None]; v=undot(B,even(v,F,1-bnd),F,L,1-bnd)
    cuff=np.clip((s-.915)/.012,0,1)*(short is None)*(np.maximum(al,ar)>.5); hemb=np.clip((hem+.05-v[:,2])/.008,0,1)*(tors>.5); coll=np.clip(cr*6,0,1)
    start=v+(body+bn*.005-v)*(np.maximum(cuff,coll)*.8)[:,None]; rest=start.copy()
    for x,a in (('l',al),('r',ar)):
        S,E,H=J['upperarm_'+x],J['lowerarm_'+x],J['hand_'+x]; m=np.clip(a*2-.6,0,1)[:,None]; t1,_,d1,L1=seg(rest,S,E); t2,_,d2,L2=seg(rest,E,H); rest=rest+m*(np.clip((t1-.35)/.65,0,1)[:,None]*d1*L1*sleeve_long*.6+np.clip(t2,0,1)[:,None]*d2*L2*sleeve_long*1.2)
    tt=np.clip(tors*1.5-.25,0,1); rest[:,2]-=tt*np.clip(ztop-v[:,2],0,9)*long*2; cy=np.median(v[tors>.5][:,1]); k=1-hemb*(1-hemfit); rest[:,0]*=np.where(tors>.5,k,1); rest[:,1]=np.where(tors>.5,cy+(rest[:,1]-cy)*k,rest[:,1])
    pins=np.maximum(cuff*cuffpin,coll*(.55 if collar not in('zip','rib') else .30)); zipd=None
    pins=np.maximum(pins,hemb*hempin)
    if collar in('zip','rib'):
        zb=z_open; h=np.clip((v[:,2]-zb)/.145,0,1.1) if not full else np.ones(len(v)); side=np.where(np.isin(np.arange(len(v)),sb),-1.,np.where(np.isin(np.arange(len(v)),sa),1.,np.sign(v[:,0]+1e-9))); dx=side*h*opening*np.exp(-(np.abs(v[:,0])/.055)**2)*(bn[:,1]<.2); start[:,0]+=dx; start[:,1]-=.35*np.abs(dx); rest[:,0]+=dx; rest[:,1]-=.35*np.abs(dx); pins*=np.where(coll>0,np.clip(.5+np.abs(v[:,0])/.05,0,1),1); zipd=(sa,sb)
    aS=[al.copy(),ar.copy()]
    for _ in range(60): aS=[.5*q+.5*(L@q) for q in aS]
    lab=np.where(aS[0]>.5,1,np.where(aS[1]>.5,2,np.where(bn[:,1]>0,3,0))); lab=np.where(cr>0,4,lab); return dict(name=name,F=np.array(F),start=start,rest=rest,W=W,pins=pins,rib=np.maximum(np.maximum(cuff,hemb),coll if collar!='zip' else 0),coll=coll,band=np.where(cr>0,cr,np.where(np.maximum(al,ar)>.5,np.clip((s-.915)/np.maximum(s.max()-.915,1e-3),0,1),np.clip((hem+.05-v[:,2])/.05,0,1))),al=al,ar=ar,tors=tors,s=s,kind=kind,fab={**zipstiff(start,zipd),**fab},bodyv=body,bn=bn,cap=capm(B,start,bn),lab=lab,wear=np.zeros(len(v)),zipd=zipd)
def boundary(F,n):
    F=np.asarray(F); E=np.sort(np.concatenate([F[:,[k,(k+1)%4]] for k in range(4)]),1); E=E[E[:,0]!=E[:,1]]; u,c=np.unique(E,axis=0,return_counts=True); b=np.zeros(n); b[u[c==1].ravel()]=1; return b
def find_dots(B):
    from scipy.sparse.csgraph import connected_components
    E=np.unique(np.sort(np.concatenate([B.F[:,[k,(k+1)%4]] for k in range(4)]),1),axis=0); l=np.linalg.norm(B.v[E[:,0]]-B.v[E[:,1]],axis=1); arms=B.arm['l']+B.arm['r']; ok=(B.v[:,2]>B.J['pelvis'][2]-.02)&(B.v[:,2]<B.J['upperarm_l'][2]-.05)&(arms<.3); e=E[(l<.0085)&ok[E].all(1)]; n,c=connected_components(sp.coo_matrix((np.ones(len(e)),e.T),(B.n,B.n)),False); B.dots=[]
    for k in range(n):
        i=np.where(c==k)[0]
        if len(i)>12:
            p=B.v[i].mean(0); p[0]*=abs(p[0])>.02; r=np.linalg.norm(B.v[i]-p,axis=1).max()
            if r<.05: B.dots.append((p.tolist(),max(r*1.05,.018)))
    print('dense patches',[(np.round(p,2).tolist(),round(r,3)) for p,r in B.dots])
def trapezius(B,h=None): # the muscle that runs from the neck to the shoulder point; the base mesh is flat there
    J=B.J; sx=J['upperarm_l'][0]; x=np.abs(B.v[:,0]); y=B.v[:,1]-J['neck_01'][1]; top_=np.clip((B.v[:,2]-J['upperarm_l'][2]+.03)/.05,0,1); h=B.trap; w=np.exp(-((x-.42*sx)/(.24*sx))**2)*np.exp(-((y-.005)/.045)**2)*top_; B.v=B.v+np.array([0,0,1.])*(h*w)[:,None]
    w2=np.exp(-(np.linalg.norm(np.c_[x-sx*1.10,B.v[:,1]-J['upperarm_l'][1],B.v[:,2]-J['upperarm_l'][2]-.01],axis=1)/.055)**2); B.v[:,0]+=np.sign(B.v[:,0])*w2*B.delt; B.v[:,2]+=w2*B.delt*.6
def smooth_chest(B): # clothes hide it, and small dense features of the body mesh only disturb the drape
    mid=np.abs(B.v[:,0])<1e-4
    L=lap(B.F,B.n); t=np.clip((B.v[:,2]-B.J['pelvis'][2]+.1)/.1,0,1)*np.clip((B.J['neck_01'][2]-.03-B.v[:,2])/.05,0,1)*(1-np.clip(B.arm['l']+B.arm['r'],0,1))
    for p,r in B.dots:
        w=np.exp(-(np.linalg.norm(B.v-np.array(p),axis=1)/(r+.02))**2)*t*B.flat
        for _ in range(150): B.v=B.v+(.7*w)[:,None]*(L@B.v-B.v)
    for k in range(90): d=L@B.v-B.v; n=vn(B.v,B.F) if k%6==0 else n; dn=(d*n).sum(1,keepdims=True)*n; B.v=B.v+(.6*t)[:,None]*(d-dn)
    trapezius(B); B.v[mid,0]=0
def jacket(B,name): # open varsity jacket: ribbed collar, cuffs and hem
    g=top(B,name,collar='rib',front=9.,opening=.010,ease=.013,arm=(.067,.052),long=.0,sleeve_long=.085,relax=12,hempin=0.,hemfit=.97,hem=-.004,wrist=.004,kind='jacket',cuffpin=.8); f=np.exp(-(np.abs(g['start'][:,0])/.045)**2)*(g['bn'][:,1]<.2); g['pins']=np.maximum(g['pins'],.045*f); return g
def shirt(B,name): return top(B,name,collar='crew',ease=.015,arm=(.056,.054),short=.27,long=.040,sleeve_long=.03,relax=6,hempin=0.,hemfit=1.,hem=-.026,fit=.85)
def quarterzip(B,name): return top(B,name,collar='zip',ease=.006,arm=(.051,.041),long=.030,sleeve_long=.07,relax=10,hempin=0.,hemfit=.96,hem=.008)
def tee(B,name): # only its collar shows
    g=top(B,name,collar='crew',ease=.001); g['start']=g['bodyv']+g['bn']*(.0040+.0022*g['coll'])[:,None]; keep=(g['start'][:,2]>B.J['neck_01'][2]-.17)&(g['tors']>.8)&(np.abs(g['start'][:,0])<.105+.1*(g['coll']>.5))&((g['bn'][:,1]<.1)|(g['coll']>.5)); f=keep[g['F']].all(1); u=np.unique(g['F'][f]); m=-np.ones(len(keep),int); m[u]=np.arange(len(u)); return {**{k:(x[u] if isinstance(x,np.ndarray) and len(x)==len(keep) and k!='F' else x) for k,x in g.items()},'F':m[g['F'][f]],'static':1,'kind':'tee'}
def sweater(B,name): return top(B,name,collar='roll',ease=.009,arm=(.055,.045),hem=-.050,long=.050,hempin=.06,sleeve_long=.105,wrist=.012,hemfit=.95,fit=.45)
def vest(B,name):
    J=B.J; zc=J['neck_01'][2]; hem=J['pelvis'][2]-.004; arma=B.arm['l']+B.arm['r']; keep=(B.v[:,2]<zc+.09)&(B.v[:,2]>hem-.05)&(arma<.93); chin=B.chin; pn,nrm=neck_cut(B)
    cuts=[((0,0,hem),(0,0,-1),None),(pn,nrm,None)]
    for x,sg in (('l',1),('r',-1)): p=J['upperarm_'+x]; cuts.append((p+np.array([-sg*.014,0,0]),np.array([sg*.995,0,.10]),None))
    v,F=extract(B,keep,cuts); v,F,cr=add_collar(B,v,F,pn,nrm,.046,.022,.010); v,F,(cr,),sa,sb=split_front(v,F,-9,9,[cr]); F=[list(f) for f in F]; L=lap(F,len(v)); W=transfer(B,v,sm=L,it=20); bn=vn(v,F); bnd=boundary(F,len(v)); tors=np.ones(len(v)); body=v.copy(); v=v+bn*.014*(cr<=0)[:,None]; ztop=J['upperarm_l'][2]-.10; v=drape_env(v,tors,ztop,.55,.010)
    for _ in range(16): v=v+(.6*(1-bnd)*(cr<=0))[:,None]*(L@v-v)
    v=undot(B,even(v+bn*.004,F,(1-bnd)*(cr<=0),40),F,L,1-bnd); side=np.where(np.isin(np.arange(len(v)),sb),-1.,np.where(np.isin(np.arange(len(v)),sa),1.,np.sign(v[:,0]+1e-9))); fr=np.exp(-(np.abs(v[:,0])/.07)**2)*(bn[:,1]<.2); start=v.copy(); start[:,0]+=side*fr*(.030+.012*np.clip((1.25-v[:,2])/.3,0,1))
    rest=v.copy(); sh=np.clip((v[:,2]-(J['upperarm_l'][2]-.005))/.03,0,1); lab=np.where(cr>0,4,np.where(bn[:,1]>0,3,0))
    return dict(name=name,F=np.array(F),start=start,rest=rest,W=W,pins=np.maximum(np.maximum(sh*.45,(cr>0)*.65),.03*np.exp(-(np.abs(v[:,0])/.03)**2)*(bn[:,1]<.2)),rib=np.zeros(len(v)),kind='vest',fab=dict(bendmul=np.maximum(zipstiff(start,(sa,sb))['bendmul'],1+7*(cr>0))),coll=(cr>0)*1.,lab=lab,wear=np.zeros(len(v)),zipd=(sa,sb),hz=body[:,2],tors=tors)
def jeans(B,name,leg=(.071,.061),rise=.05,length=.004,long=.045):
    J=B.J; waist=J['pelvis'][2]+rise; armv=(B.arm['l']+B.arm['r'])>.02; foot=J['foot_l'][2]; zc=.028+length; ft=(B.W[:,[B.names.index(b) for b in('ball_l','ball_r')]].sum(1)>.02); keep=~armv&(B.v[:,2]<waist+.05)&~ft
    # the ankle is open at the front once the foot is removed: end the body part above the instep and extend the tube down from there
    zi=foot+.045; v,F=extract(B,keep,[((0,0,waist),(0,.12,1),None),((0,0,zi),(0,0,-1),None)]); L=lap(F,len(v)); W=transfer(B,v,sm=L); body=v.copy(); n=vn(v,F); v=v+n*.004; crotch=J['thigh_l'][2]-.075
    kz=np.clip((crotch-.18-v[:,2])/(crotch-.18-zi),0,1); v0=v.copy(); v[:,2]-=kz*(zi-zc) # stretch the calf down to the shoe
    for x,sg in (('l',1),('r',-1)):
        T,K,A=J['thigh_'+x],J['calf_'+x],J['foot_'+x]; m=(v[:,0]*sg>0); cx=np.interp(v[:,2],[0,A[2],K[2],T[2]],[A[0],A[0],K[0],T[0]]); cy=np.interp(v[:,2],[0,A[2],K[2],T[2]],[A[1]-.012,A[1]-.012,K[1],T[1]]); o=np.c_[v[:,0]-cx,v[:,1]-cy]; r=np.linalg.norm(o,axis=1); s=np.clip((T[2]-v[:,2])/(T[2]-zc),0,1); R=np.maximum(r+.004,np.interp(s,[.15,.45,.72,1.],[.05,leg[0],leg[0]*.93,leg[1]])); mk_=(m*np.clip((crotch+.02-v[:,2])/.12,0,1))[:,None]; v[:,:2]+=o/np.maximum(r,1e-6)[:,None]*(R-r)[:,None]*mk_
    bnd=boundary(F,len(v))
    for _ in range(10): v=v+(.5*(1-bnd))[:,None]*(L@v-v)
    v=even(v,F,1-bnd,40)
    wb=np.clip((v[:,2]-(waist-.045))/.01,0,1); start=v.copy(); rest=v.copy(); lk=np.clip((crotch-v[:,2])/.05,0,1); rest[:,2]-=lk*np.clip(crotch-v[:,2],0,9)*long
    out=np.where(v[:,0]>0,1,-1); side=np.interp(v[:,2],[0,crotch,crotch+.1],[0,0,0]); lab=np.where(v[:,0]>0,0,2)+(n[:,1]>0); T=J['thigh_l']; wear=np.exp(-(((v[:,2]-(crotch-.12))/.17)**2))*np.clip(-n[:,1],0,1)**2*.8+.5*np.exp(-(((v[:,2]-J['calf_l'][2]-.01)/.07)**2))*np.clip(-n[:,1],0,1)**2
    return dict(name=name,F=np.array(F),start=start,rest=rest,W=W,pins=wb*.95,rib=wb*0,kind='jeans',fab=dict(bendmul=1+5*np.clip((zc+.05-start[:,2])/.02,0,1)),lab=lab,wear=wear,tors=np.ones(len(v)))
def rest_uv(g): pass
POSES={'stand':('Neutral_ID.bvh',1200),'walk':('Neutral_FW.bvh',535)}
WALK={'man':dict(swing=1.35,bend=10,look=10),'woman':dict(swing=1.25,bend=12,out=2,look=-8)}
GRIP=[[34,18,10],[38,46,26],[42,50,28],[46,52,28],[50,54,28]]
STAND={ # [bend, lean, turn] per part; + lean = wearer's left side down
 'man':dict(weight='l',shift=(.034,.0),knee=.997,hips=(2,-3.5,-6),waist=(0,-2,-4),ribs=(2,3,-1),chest=(3,3,2),neck=(8,2,10),head=(1,-1,24),foot_l=(.085,.0,14),foot_r=(.165,-.10,26),
   arm_l=dict(shrug=-2,fwd=-2,**{'raise':-4},out=11,**{'in':20},bend=22,wrist=4,roll=0),arm_r=dict(shrug=-1,**{'raise':8},out=14,**{'in':28},bend=84,wrist=0)),
 'woman':dict(weight='r',shift=(-.038,.0),knee=.997,hips=(3,6,8),waist=(-1,3,5),ribs=(0,-2,2),chest=(1,-4,-2),neck=(7,-2,-8),head=(0,3,-20),foot_r=(.070,.0,10),foot_l=(.135,-.09,24),
   arm_r=dict(shrug=-2,**{'raise':-3},out=9,**{'in':22},bend=20,wrist=4),arm_l=dict(shrug=-2,**{'raise':2},out=12,**{'in':30},bend=38,wrist=6))}
def get_pose(B,person_,which):
    relax=[[18,12,8],[14,18,12],[18,24,15],[23,28,18],[27,32,20]]
    if which=='stand': return pose.stance(B.rig,B.names,STAND[person_],dict(l=relax,r=GRIP if person_=='man' else relax))[0]
    if which.startswith('walk'): M=pose.stride(B.rig,B.names,float(which[4:] or 0),dict(l=relax,r=relax),WALK[person_])[0]; v=pose.lbs(B.v,B.W,M); M[:,2,3]-=v[:,2].min(); return M
    f,k=POSES[which]; J,D=pose.load(f); W=pose.world(J,D[k]); relax=[[22,14,10],[16,20,14],[20,24,16],[24,27,18],[27,30,20]]; cur=dict(l=relax,r=relax); R=pose.rodr; adj={'neck_01':R([1,0,0],-9),'head':R([1,0,0],-9),'clavicle_l':R([0,1,0],5),'clavicle_r':R([0,1,0],-5),'upperarm_l':R([0,1,0],-5),'upperarm_r':R([0,1,0],5)}
    if which=='stand':
        if person_=='man': # weight on one leg, a cup in the right hand
            adj.update({'upperarm_r':R([0,1,0],4)@R([1,0,0],-14)@R([0,0,1],10),'lowerarm_r':R([1,0,0],-78)@R([0,0,1],22),'thigh_l':R([0,1,0],1)@R([0,0,1],14),'calf_l':R([1,0,0],7),'thigh_r':R([0,1,0],0),'head':R([1,0,0],-9)@R([0,0,1],8)}); g=[[34,18,10],[38,46,26],[42,50,28],[46,52,28],[50,54,28]]; cur['r']=g
        else: adj.update({'thigh_r':R([0,1,0],6)@R([0,0,1],-10),'calf_r':R([1,0,0],9),'spine_02':R([0,1,0],-2),'head':R([1,0,0],-10)@R([0,1,0],-4)@R([0,0,1],-6),'lowerarm_l':R([1,0,0],-16)})
    M,Q,H=pose.solve(B.rig,B.names,W,cur,adj); v=pose.lbs(B.v,B.W,M); M[:,2,3]-=v[:,2].min(); return M
def body_of(name):
    H=person.build_head(name); q,m,V,Bv,rig,names,Wt,_=H; B=neck_to_ict(Body(Bv,rig,names,Wt),V); man=name.startswith('man'); B.flat=1. if man else .5; B.trap,B.delt=(.022,.008) if man else (.012,.003); find_dots(B); smooth_chest(B); B.full=Bv; from skin import L68; B.chin=V[L68[8]]; return B,H
def smooth_pose(B,M,frames):
    """bone matrices blended from the rest pose, bone by bone in the hierarchy"""
    from scipy.spatial.transform import Rotation as Ro
    par=[B.names.index(B.rig[b]['parent']) if B.rig[b]['parent'] in B.names else -1 for b in B.names]; order=[]
    while len(order)<len(par): order+=[i for i in range(len(par)) if i not in order and (par[i]<0 or par[i] in order)]
    def at(a):
        o=[None]*len(par)
        for i in order: l=np.linalg.inv(M[par[i]])@M[i] if par[i]>=0 else M[i]; m=np.eye(4); rv=Ro.from_matrix(l[:3,:3]).as_rotvec()*a; m[:3,:3]=Ro.from_rotvec(rv).as_matrix(); h=B.rig[B.names[i]]['head']; e=l[:3,:3]@h+l[:3,3]; m[:3,3]=h*(1-a)+e*a-m[:3,:3]@h; o[i]=m if par[i]<0 else o[par[i]]@m
        return np.array(o)
    return [at((lambda t:t*t*(3-2*t))(min(1,f/frames))) for f in range(frames+1)]
class Dense: # body as a dense point-normal collider
    def __init__(s,B):
        keep=(B.hand['l']+B.hand['r']<.9999)
        me=mk('d',B.v,B.F); md=me.modifiers.new('s','SUBSURF'); md.levels=1; m2=bpy.data.meshes.new_from_object(me.evaluated_get(bpy.context.evaluated_depsgraph_get())); s.v,s.F=co(m2),np.array(quads(m2)); s.W=transfer(B,s.v,k=4); s.cache={}
        # keep the original surface, not the shrunken subdivision
    def fn(s,Ms):
        import xpbd
        def f(t):
            t=min(t,len(Ms)-1)
            if t not in s.cache: x=pose.lbs(s.v,s.W,Ms[t]); s.cache[t]=(x,xpbd.vnorm(x,s.F))
            return s.cache[t]
        return f
FAB={'top':dict(kstretch=3000,kshear=300,kbend=3.2,kcomp=.3,mass=.34),'jacket':dict(kstretch=6000,kshear=900,kbend=13.,kcomp=.5,mass=.55),'jeans':dict(kstretch=9000,kshear=1100,kbend=13.,kcomp=.6,mass=.46),'vest':dict(kstretch=5000,kshear=700,kbend=16.,kcomp=.55,mass=.34)}
def drape(B,M,G,D,inner=(),move=30,settle=30,gap=.0055,Ms=None,rec=True):
    import xpbd; Ms=Ms or smooth_pose(B,M,move); rk={}
    if 'cap' in G: J0,D0=pose.load('Neutral_ID.bvh'); Mc,_,_=pose.solve(B.rig,B.names,pose.world(J0,D0[1200]),dict(l=[10]*5,r=[10]*5),{'clavicle_l':pose.rodr([0,1,0],-3),'clavicle_r':pose.rodr([0,1,0],3)}); rk=dict(rest2=pose.lbs(G['rest'],G['W'],Mc),mix=G['cap']) # sleeve heads are cut for hanging arms
    c=xpbd.Cloth(G['start'],G['rest'],G['F'],**rk,**{**FAB[G['kind']],**G.get('fab',{})}); last=len(Ms)-1; tg=lambda t:pose.lbs(G['start'],G['W'],Ms[min(t,last)])
    al=lambda W:W@np.array([(1. if n.endswith('_l') else -1.)*(n.split('_')[0] in('upperarm','lowerarm','hand','thumb','index','middle','ring','pinky')) for n in B.names]); me=al(G['W'])
    cols=[(D.fn(Ms),gap,al(D.W),me)]+[((lambda x,n:lambda t:(x,n) if not callable(x) else x(t))(*q),g,al(w) if w is not None else None,me) for q,g,w in inner]
    G['cl']=c; return c.run(max(move+settle,last),cols,tg,G['pins'],self_r=.0055 if G.get('selfc',1) else None,fric=.3 if G['kind']=='jeans' else .6,log=G['name'],damp=.5,rec=rec),c.track
def shell(B,M,G,inner,gap=.007):
    """a down vest is too stiff to simulate as cloth: carried by the trunk, eased clear of the layer below and smoothed"""
    import xpbd; from scipy.spatial import cKDTree; W=G['W'].copy(); j=[i for i,n in enumerate(B.names) if n.split('_')[0] in('upperarm','lowerarm','hand','thumb','index','middle','ring','pinky','thigh','calf')]; W[:,j]*=.12; W/=W.sum(1,keepdims=True); F=G['F']; n=len(W); L=lap([list(f) for f in F],n)
    for _ in range(25): W=.5*W+.5*(L@W)
    G['W']=W; x=pose.lbs(G['start'],W,M); x0=x.copy(); edge=np.zeros(n); edge[np.r_[G['zipd'][0],G['zipd'][1]]]=1; E=np.sort(np.concatenate([F[:,[k,(k+1)%4]] for k in range(4)]),1); E=E[E[:,0]!=E[:,1]]; u,c=np.unique(E,axis=0,return_counts=True); be=u[c==1]; A=sp.coo_matrix((np.ones(2*len(be)),(np.r_[be[:,0],be[:,1]],np.r_[be[:,1],be[:,0]])),(n,n)).tocsr(); d=np.asarray(A.sum(1)).ravel(); b=d>0; Lb=sp.diags(1/np.maximum(d,1))@A; g0,gn,gw=inner; arms=np.array([k.split('_')[0] in('upperarm','lowerarm','hand') for k in B.names]); k_=gw[:,arms].sum(1)<.22; P,N=g0[k_],gn[k_]; t=cKDTree(P)
    for it in range(90):
        y=np.where(b[:,None],Lb@x,L@x); x=x+(.35 if it<80 else .15)*(y-x); q,i=t.query(x,k=4,workers=2); n0=xpbd.vnorm(x,F); s=((x-P[i[:,0]])*n0).sum(-1); m=(q[:,0]<.05)*np.clip((N[i[:,0]]*n0).sum(1)*3-.6,0,1)*(G['coll']<.5); p_=np.clip(gap-s,0,.004)*m
        for _ in range(2): p_=np.maximum(p_*.6,L@p_)
        x=x+p_[:,None]*n0; x=x+edge[:,None]*.35*(x0-x) # the zip edges hang where they were cut
    return x
def track(G,tr): 
    """a draped garment as a moving collider for the next layer"""
    import xpbd; c={}
    def f(t):
        t=min(t,len(tr)-1)
        if t not in c:
            x=tr[t].astype(float); n=xpbd.vnorm(x,G['F'])
            if G['name']=='man' and G['kind']=='top': x=np.where((G['al']+G['ar']>.3)[:,None],1e3,x) # a tee sleeve does not print through the jacket
            c[t]=(x,n)
        return c[t]
    return f
WARD={'man':['jeans','shirt','jacket'],'woman':['jeans','sweater','vest']}; SHOE={'man':'punkduck_tennis_shoes','woman':'toigo_ankle_boots_female'}
OPT={('woman','jeans'):dict(leg=(.061,.057),length=.050,long=.030)}
NC,FR=8,40 # phases kept from the walk; solver frames per stride
def walk_track(B,name,cycles=2):
    """rest pose -> first heel strike -> strides"""
    M0=get_pose(B,name,'walk0'); a=smooth_pose(B,M0,30); cyc_=[get_pose(B,name,'walk%.6f'%(k/FR)) for k in range(FR)]; return a+[cyc_[(k+1)%FR] for k in range(cycles*FR)]
def dress(name,which):
    B,H=body_of(name); walk=which=='walk'; Ms=walk_track(B,name) if walk else smooth_pose(B,get_pose(B,name,which),30); M=Ms[-1]; last=len(Ms)-1; ph=[last-FR+int(round(k*FR/NC)) for k in range(NC)] if walk else [last]
    D=Dense(B); S=clothes(SHOE[name],B); S['W']=transfer(B,S['v'],k=6); sF=S['F']
    import xpbd; sn=xpbd.vnorm(S['v'],sF); ax=np.where(S['v'][:,0]>0,1,-1)*B.J['foot_l'][0]; so=np.where((S['v'][:,2]<.072)&(sn[:,2]>-.3)&((((S['v'][:,0]-ax)*sn[:,0]+(S['v'][:,1]-B.J['foot_l'][1])*sn[:,1])>.01)|(sn[:,2]>.7)))[0]
    Sf=lambda t:(lambda x:(x[so],xpbd.vnorm(x,sF)[so]))(pose.lbs(S['v'],S['W'],Ms[min(t,last)])); inner=[]; Gs={}
    import pickle; pc=f'{ict.R}/cache/pat_{name}.pkl'
    if which=='stand' or not os.path.exists(pc): pickle.dump({g:globals()[g](B,g,**OPT.get((name,g),{})) for g in WARD[name]},open(pc,'wb'))
    GG=pickle.load(open(pc,'rb'))
    for g in WARD[name]:
        G=GG[g]; Gs[g]=G
        if G['kind']=='vest':
            q=Gs['sweater']; W0=G['W']; o=[]
            for k,t in enumerate(ph): G['W']=W0; x=np.asarray(q['cyc'][k],float); o.append(shell(B,Ms[t],G,(x,xpbd.vnorm(x,q['F']),q['W'])))
            G['cyc']=o
        else:
            r,tr=drape(B,M,G,D,[(( track(q,t),None),gp,q['W']) for q,t,gp in inner]+([((Sf,None),.004,None)] if g=='jeans' and name=='man' else []),Ms=Ms); G['cyc']=[r] if not walk else [tr[t].astype(float) for t in ph]; inner.append((G,tr,dict(jeans=.0085,shirt=.0065).get(g,.0075)))
        G['drape']=G['cyc'][0]
    return B,H,[Ms[t] for t in ph],Gs,S
def clay(name,which,B,Ms,Gs,S,ks,views,out,res=(560,1000)):
    import cyc; from PIL import Image; col=dict(shirt=(.6,.6,.58),jeans=(.10,.13,.20),jacket=(.03,.045,.11),sweater=(.55,.47,.36),vest=(.02,.07,.045)); ims=[]
    for k in ks:
        cyc.reset(); M=Ms[k]; up=B.v[:,2]<B.chin[2]+9; cyc.mesh('b',pose.lbs(B.v,B.W,M),B.F); cyc.mesh('sh',pose.lbs(S['v'],S['W'],M),S['F'],(.5,.5,.5))
        for g,G in Gs.items(): cyc.mesh(g,G['cyc'][k],G['F'],col[g],rough=.9)
        for e,a,l in views: cyc.shot('%s/out/_c.jpg'%ict.R,e,a,l,res); ims.append(Image.open('%s/out/_c.jpg'%ict.R).copy())
    s=Image.new('RGB',(res[0]*len(ims),res[1])); [s.paste(i,(k*res[0],0)) for k,i in enumerate(ims)]; s.save(out)
if __name__=='__main__':
    import pickle; name,which=sys.argv[1:3]; reset(); B,H,Ms,Gs,S=dress(name,which); [G.pop('cl',None) for G in Gs.values()]; pickle.dump((Ms,Gs,S),open(f'{ict.R}/cache/dress_{name}_{which}.pkl','wb'))
    V=[((1.6,-6,1.4),(0,0,.88),110),((-3,-5.4,1.4),(0,0,.88),110),((-1.6,6,1.4),(0,0,.88),110)]; clay(name,which,B,Ms,Gs,S,[0] if which=='stand' else range(0,8,2),V if which=='stand' else V[:1],'%s/out/d_%s_%s.jpg'%(ict.R,name,which))

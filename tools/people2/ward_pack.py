"""Packs the draped garments of ward_make.py into one file per sex, each garment a separate piece that src/people2/wardrobe.js joins to people.
ward_pack.py garment man hoodie jeans ...   one cache/g_<sex>_<garment>.pkl each (light mesh, detail levels, detail map)
ward_pack.py body man                       the bare body, hands and shoes
ward_pack.py join man                       -> assets: ward_<sex>.bin.gz, ward_<sex>.webp (detail maps, one tile per garment)"""
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import json, glob, gzip, pack, pickle, rast, person
from ward_make import *
import assemble as AS
from assemble import unwrap,layout,simplify,tri,subdiv
from scipy.spatial import cKDTree
OUT=os.environ['OUT'].rstrip('/')+'/'; Q=512 # texels of one pose quadrant
TARGET=dict(jeans=2300,slim=2300,leggings=1500,skirt=1500,tee=1500,flannel=2700,sweater=2300,qzip=2500,hoodie=3300,bomber=3500,fleece=2900,puffer=3600,coat=3600,overshirt=3100,jersey=2000,vest=2500)
ORDER=['jeans','slim','leggings','skirt','tee','flannel','sweater','qzip','hoodie','bomber','fleece','puffer','coat','overshirt','jersey','vest']; SHOES=['punkduck_tennis_shoes','punkduck_running_shoes_01','punkduck_comfortable_sneakers','toigo_ankle_boots_female','toigo_ankle_boots_male','mindfront_shoes_oxford_male','culturalibre_hero_boots_1']
WEAR=dict(man=[0,1,2,4,5],woman=[0,1,2,3,6]); BUILDS=dict(man=['man_slim','man_heavy','man_older'],woman=['woman_slim','woman_heavy','woman_older'])
unit=lambda n:n/np.maximum(np.linalg.norm(n,axis=-1,keepdims=True),1e-9)
def keys(sex):
    """three phases of the walk that every garment keeps, and their weights along it (chosen once per sex, so that garments can be mixed)"""
    p=f'{ict.R}/cache/wk_{sex}.pkl'
    if os.path.exists(p): return pickle.load(open(p,'rb'))
    Gw={};Ms=None
    for g in ('jeans','sweater','fleece'): Ms,Gw[g]=pickle.load(open(f'{ict.R}/cache/w_{sex}_{g}_walk.pkl','rb'))
    r=AS.keyfit(Gw,Gw,Ms); pickle.dump(r,open(p,'wb')); return r
def flat_hem(G,x,L):
    """cloth that has rolled over itself above a hem or a cuff is drawn flat; the edges stay"""
    st=G['start']; b=boundary(G['F'],len(x))>0; arm=np.zeros(len(x)) if G['sleeveless'] else np.maximum(G['al'],G['ar']); z=st[:,2]; tors=arm<.5; hem=z[b&tors&(G['cr']<=0)&(z<1.15)]; hz=np.median(hem) if len(hem) else z.min()
    w=np.where(tors,1-ss(.09,.16,z-hz),0.)*(G['cr']<=0); 
    if not G['sleeveless'] and G['s'].max()>.8: w=np.maximum(w,ss(.80,.88,G['s'])*(arm>.5))
    w=np.where(b,0,w); y=x.copy()
    for _ in range(70): y=y+.6*w[:,None]*(L@y-y)
    return y
SLACK=dict(tee=.008,flannel=.011,sweater=.010,qzip=.010,hoodie=.017,bomber=.019,fleece=.018,puffer=.026,coat=.022,overshirt=.017,jersey=.018,vest=.019) # how far a garment stands off the body on average, metres
def anchors(G,B):
    """garment vertex -> body point it belongs to"""
    N=len(G['bodyv']); arms=B.arm['l']-B.arm['r']; av=G['al']-G['ar'] if 'al' in G else np.zeros(N); an=np.zeros(N,int)
    for lo,hi in ((-9,-.5),(-.5,.5),(.5,9)):
        a=np.where((av>=lo)&(av<=hi))[0]; b=np.where((arms>=lo)&(arms<=hi))[0]
        if len(a): an[a]=b[cKDTree(B.v[b]).query(G['bodyv'][a])[1]]
    return an
def takein(G,g,x,M,B,L):
    """the drapes stand too far off the body: draw the cloth in by what its average distance is too large, the folds stay"""
    bv=pose.lbs(B.v,B.W,M); bn=xpbd.vnorm(bv,B.F); arm=np.zeros(len(x)) if G['sleeveless'] else np.maximum(G['al'],G['ar']); an=np.zeros(len(x),int); ba=B.arm['l']+B.arm['r']
    for w in (0,1): # nearest body point now, arm to arm and trunk to trunk
        a=np.where((arm>.5)==w)[0]; b=np.where((ba>.5)==w)[0]
        if len(a): an[a]=b[cKDTree(bv[b]).query(x[a])[1]]
    n=bn[an]; d=((x-bv[an])*n).sum(1)
    for _ in range(12): n=unit(.5*n+.5*(L@n))
    for _ in range(30): d=.5*d+.5*(L@d)
    z=G['start'][:,2]; J=B.J; hip=J['pelvis'][2]; mid=hip+.55*(J['upperarm_l'][2]-.10-hip); T=SLACK[g]+np.where(arm<.5,.014*np.exp(-((z-mid)/.10)**2)+.010*(1-ss(hip-.12,hip-.02,z)),.002); q=np.clip(d-T,0,.06)*.9*(G['cr']<=0)
    for _ in range(12): q=.5*q+.5*(L@q)
    return x-n*(q*(G['cr']<=0))[:,None]
def trim(G,x):
    """hems, cuffs and openings run in smooth lines"""
    F=np.asarray(G['F']); E=np.concatenate([F[:,[k,(k+1)%4]] for k in range(4)]); E=E[E[:,0]!=E[:,1]]; u,c=np.unique(np.sort(E,1),axis=0,return_counts=True); e=u[c==1]; N=len(x); nb=-np.ones((N,2),int); cnt=np.zeros(N,int)
    for a,b in e:
        for p,q in ((a,b),(b,a)):
            if cnt[p]<2: nb[p,cnt[p]]=q
            cnt[p]+=1
    st=G['start']; ok=np.where(cnt==2)[0]; t=(unit(st[nb[ok,0]]-st[ok])*unit(st[nb[ok,1]]-st[ok])).sum(1); ok=ok[(t<-.6)&(G['cr'][ok]<=0)]; y=x.copy(); d=np.zeros_like(x)
    for _ in range(40): y[ok]+=.5*(.5*(y[nb[ok,0]]+y[nb[ok,1]])-y[ok])
    d[ok]=(y-x)[ok]; L=lap([list(f) for f in F],N); w=np.zeros(N); w[ok]=1; o=d.copy()
    for _ in range(4): d=np.where(w[:,None]>0,o,L@d) # the cloth beside the edge goes along
    return x+d
def laydown(G,x,M):
    """a turned collar lies on its stand as it was cut, carried by the neck seam, and rests on the cloth beneath"""
    cr=G['cr']; F=np.asarray(G['F']); p=pose.lbs(G['start'],G['W'],M); c=np.where(cr>0)[0]; inn=(cr[F]>0).any(1); seam=np.unique(F[inn][cr[F[inn]]<=0]); d=x[seam]-p[seam]; dd,ii=cKDTree(G['start'][seam]).query(G['start'][c],k=6); w=1/(dd+.004)**2; w/=w.sum(1)[:,None]; y=x.copy(); y[c]=p[c]+(d[ii]*w[...,None]).sum(1); L=lap([list(f) for f in F],len(x)); f=F[(cr[F]<=0).all(1)]; t=BVHTree.FromPolygons(x.tolist(),[list(dict.fromkeys(q)) for q in f.tolist()]); fall=c[cr[c]>.5]
    for _ in range(3):
        push=np.zeros_like(x)
        for a in fall:
            h=t.find_nearest(y[a].tolist(),.05)
            if h[0] is not None: n=np.array(h[1]); s=(y[a]-np.array(h[0]))@n; push[a]=n*max(0,.0045-s)
        for _ in range(3): push=np.where((cr>.42)[:,None],np.where((np.linalg.norm(push,axis=1)>0)[:,None],push,L@push),0)
        y=y+push
    b=boundary(F,len(x))<=0
    for _ in range(4): y=y+(.4*(cr>.05)*b)[:,None]*(L@y-y)
    return y
def baffles(G,x):
    """down: tubes across the trunk, rings round the sleeves"""
    n=xpbd.vnorm(x,G['F']); N=len(x); L=lap([list(f) for f in G['F']],N); b=boundary(G['F'],N); e=np.maximum(b,(G['cr']>.0)*(G['cr']<.05))
    for _ in range(5): e=np.maximum(e,.84*(L@e))
    e=np.clip(e*1.5,0,1); st=G['start']; z=st[:,2]+.004*np.sin(st[:,2]*37); th=np.arctan2(st[:,1]-np.median(st[:,1]),st[:,0]); per=.078; arm=np.zeros(N) if G['sleeveless'] else ss(.35,.65,np.maximum(G['al'],G['ar'])); sa=G['s']*.56/per; sb=z/per; r=np.random.default_rng(1); out=np.zeros(N); rows=[]
    for s,w,t in ((sb,1-arm,th),(sa,arm,np.arctan2(st[:,1],st[:,2]-1.4)*1.)):
        s=s+.10*np.sin(s*2.1+w*3)+.05*np.sin(t*2+s*.9)+.03*np.sin(t*5+s*3); rows.append(np.abs(s-np.round(s))); k=np.floor(s); f=s-k; pk=np.zeros(N)
        for i in range(24): q=r.integers(6,60); pk+=np.sin(t*q+r.uniform(0,6.3)+k*r.uniform(1,9))*r.normal()
        pk/=4.; pr=(1-np.abs(2*f-1)**3.4)**1.5; big=.72+.20*np.sin(k*2.3+t*2)+.18*np.sin(k*5.1+t*3+1); out+=w*(.0058*pr*big*(1+.10*pk)+.0024*pk*np.sqrt(np.maximum(1-pr,0))*np.exp(-((.5-np.abs(f-.5))/.16)**2)*1.3)
    col=(G['cr']>.02)*.0045*(1-np.abs(2*np.clip(G['cr'],0,1)-1)**4); G['quilt']=np.where(arm>.5,rows[1],rows[0])*per; return x+n*(np.where(G['cr']>0,col,out*(1-e))+.002)[:,None]
def lines(G,g,U):
    """drawn construction lines (distance in metres) and trim (1 body, 0 other colour)"""
    src=U['src']; v=G['start']; N=len(v); fr=G['bn'][:,1]<.1; cz=v[:,2]; ln=np.full(N,1.); trim=np.ones(N); body=(G['lab']==0)|(G['lab']==3)
    if g in('jeans','slim'): return AS.seams(G,g,U,'')
    box=lambda x0,x1,z0,z1,r=0:np.abs(np.maximum(np.abs(v[:,0]-(x0+x1)/2)-(x1-x0)/2,np.abs(cz-(z0+z1)/2)-(z1-z0)/2))
    if not G.get('sleeveless') and g not in('leggings','skirt'):
        a=G['al']+G['ar']; Lr=lap([list(f) for f in G['F']],N)
        for _ in range(12): a=a+.5*(Lr@a-a)
        F=G['F']; e=np.unique(np.sort(np.concatenate([F[:,[i,(i+1)%4]] for i in range(4)]),1),axis=0); arm=np.isin(G['lab'],(1,2)); bd=np.unique(e[arm[e[:,0]]!=arm[e[:,1]]]); th=np.quantile(a[bd],.02)-.02; c=e[(a[e[:,0]]-th)*(a[e[:,1]]-th)<0]; t=((th-a[c[:,0]])/(a[c[:,1]]-a[c[:,0]]))[:,None]; P=v[c[:,0]]*(1-t)+v[c[:,1]]*t; dd,ii=cKDTree(P).query(v,k=4); w=1/(dd+1e-3); pm=(P[ii]*w[...,None]).sum(1)/w.sum(1)[:,None]; da=np.linalg.norm(v-pm,axis=1)*np.sign(a-th); G['sleeve']=da; ln=np.minimum(ln,np.abs(da)); trim=np.minimum(trim,np.clip(.5-da/.012,0,1)) if g=='bomber' else trim
    hz=G['hemz']; f=fr&body
    if g=='hoodie': # kangaroo pocket: top edge, slanted openings
        x=np.abs(v[:,0]); z0,z1=hz+.055,hz+.255; pts=[(0,z1),(.095,z1),(.155,z0+.045),(.155,z0),(0,z0)]; p=np.c_[x,cz]; d=np.full(N,9.)
        for a,b in zip(pts[:-1],pts[1:]): a,b=np.array(a),np.array(b); u=b-a; t=np.clip((p-a)@u/(u@u),0,1); d=np.minimum(d,np.linalg.norm(p-a-t[:,None]*u,axis=1))
        ln=np.where(f,np.minimum(ln,d),ln)
    if g in('flannel','overshirt'):
        top=G['pit']-.115; 
        for s in ((1,-1) if g=='overshirt' else (1,)): ln=np.where(f,np.minimum(ln,box(*sorted((s*.045,s*.155)),top-.135,top)),ln)
        yk=v[:,2]-(G['pit']-.005+.03); ln=np.where(~fr&body,np.minimum(ln,np.abs(yk)),ln)
    if g in('fleece','bomber','puffer','coat','vest'):
        for s in (1,-1):
            c=np.array([s*(.125 if g!='coat' else .115),hz+(.150 if g!='coat' else .30 if hz>.65 else .36)]); an=np.radians(20 if g!='coat' else 78)*s; u=np.array([np.sin(an),np.cos(an)]); w_=np.array([u[1],-u[0]]); p=np.c_[v[:,0],cz]-c; q=np.maximum(np.abs(p@u)-.078,np.abs(p@w_)-(.0115 if g!='coat' else .022)); ln=np.where(f,np.minimum(ln,np.abs(q)),ln)
            if g in('bomber','fleece'): trim=np.where(f,np.minimum(trim,np.clip(q/.006+.5,0,1)),trim)
    if 'quilt' in G: ln=np.minimum(ln,G['quilt'])
    if g=='bomber': trim=np.where(G['rib']>.5,.75-.6*np.clip(G['band'],0,1),trim); trim=np.where(G['cr']>0,.75-.6*G['cr'],trim)
    return ln[src],trim[src]
def shoeclear(xs,Ms,B,which):
    """trouser legs always lie outside the shoe, whichever is worn"""
    for i in which:
        S=clothes(SHOES[i],B); W=transfer(B,S['v'],k=6)
        for k,(x,M) in enumerate(zip(xs,Ms)):
            sv=pose.lbs(S['v'],W,M); t=BVHTree.FromPolygons(sv.tolist(),[list(dict.fromkeys(f)) for f in S['F'].tolist()]); low=np.where(x[:,2]<.17)[0]
            for _ in range(5):
                d=np.zeros_like(x)
                for a in low:
                    h=t.find_nearest(x[a].tolist(),.035)
                    if h[0] is not None: n=np.array(h[1]); s=(x[a]-np.array(h[0]))@n; d[a]=n*max(0,.0045-s) if s>-.03 else 0
                x=x+d
            xs[k]=x
    return xs
def levels(F,x,n,uv,T): # nested detail levels over one vertex set
    ext=np.ptp(x,axis=0).max(); o=[]
    for t in (.34,.12,.022): f,_=simplify(F,x,np.c_[n,uv],[.02 if t>.03 else .004]*3+[(.02 if t>.03 else .001)/ext]*2,int(T*t)); o.append(f)
    return o
def garment(sex,g):
    B,_=body_w(sex); ks,wk=keys(sex); Ms,G=pickle.load(open(f'{ict.R}/cache/w_{sex}_{g}_stand.pkl','rb')); Mw,Gw=pickle.load(open(f'{ict.R}/cache/w_{sex}_{g}_walk.pkl','rb')); M=[Ms[0]]+[Mw[k] for k in ks]; xs=[np.asarray(G['cyc'][0],float)]+[np.asarray(Gw['cyc'][k],float) for k in ks]; F=G['F']; L=lap([list(f) for f in F],len(xs[0])); N=len(xs[0]); nK=4; G.setdefault('cr',np.zeros(N)); G.setdefault('band',np.zeros(N))
    if g in SLACK:
        xs=[takein(G,g,x,m,B,L) for x,m in zip(xs,M)]
        if g in('flannel','overshirt','coat'): xs=[laydown(G,x,m) for x,m in zip(xs,M)]
    if g in SLACK or g in('jeans','slim','skirt'): xs=[trim({'cr':np.zeros(N),**G},x) for x in xs]
    if g in('puffer','vest'): 
        keep=np.maximum(boundary(F,N)>0,G['cr']>0).astype(float)
        for _ in range(7): keep=np.maximum(keep,(L@keep>.02)*1.)
        soft=1-keep
        for _ in range(4): soft=np.minimum(soft,L@soft)
        for i in range(45): xs=[x+.5*(L@x-x)*(soft if i>9 else 1-.8*(boundary(F,N)>0))[:,None] for x in xs]
        xs=[baffles(G,x) for x in xs]
    if g in('hoodie','sweater','qzip','fleece','bomber'): xs=[flat_hem(G,x,L) for x in xs]
    if g in('jeans','slim'): xs=shoeclear(xs,M,B,WEAR[sex][:-1] if sex=='woman' else WEAR[sex])
    if g not in('puffer','vest'):
        for _ in range(2): xs=[x+.35*(L@x-x) for x in xs]
    ns=[xpbd.vnorm(x,F) for x in xs]; Gu=dict(G)
    if G.get('sleeveless'): Gu['kind']='vest'
    if g=='coat' or g=='skirt': pass
    U=unwrap(Gu); side=layout([U]); src=U['src']; T0=tri(U['F']); ext=np.ptp(xs[0],axis=0).max(); A=np.concatenate([n[src] for n in ns]+[(x[src]-x.mean(0)) for x in xs[1:]]+[U['uv']],1); t2,err=simplify(T0,xs[0][src],A,[.06]*12+[1/ext*.5]*9+[.3/ext]*2,TARGET[g]); used=np.unique(t2); m=-np.ones(len(src),int); m[used]=np.arange(len(used)); f=m[t2]; vs=src[used]; uv=U['uv'][used]; print(g,len(T0),'->',len(f),'err',round(err,4),'sheet',round(side,2),flush=True)
    lod=levels(f,xs[0][vs],ns[0][vs],uv,len(f))
    # detail map: fold normals per pose, creases, construction distances
    S=Q; xy=np.full((nK,S,S,2),.5,np.float32); cav=np.full((nK,S,S),.857,np.float32); aux=np.ones((4,S,S),np.float32); aux[3]=1; tH,bH=rast.uvraster(U['uv']/side,T0,0,S); tL,bL=rast.uvraster(uv/side,f,0,S); ok=(tH>=0)&(tL>=0); ys,xx=np.where(ok); inH=tH>=0; ras=lambda a:(a[T0[np.maximum(tH,0)]]*bH).sum(2); dt=side/S
    for w in range(nK):
        nh=unit((ns[w][src[T0[tH[ys,xx]]]]*bH[ys,xx][...,None]).sum(1)); nl=unit((ns[w][vs][f[tL[ys,xx]]]*bL[ys,xx][...,None]).sum(1)); P=xs[w][vs][f]; q=uv[f]; e1,e2=P[:,1]-P[:,0],P[:,2]-P[:,0]; d1,d2=q[:,1]-q[:,0],q[:,2]-q[:,0]; D=d1[:,0]*d2[:,1]-d1[:,1]*d2[:,0]; D=np.where(abs(D)<1e-14,1e-14,D)[:,None]; Tn=(e1*d2[:,1:2]-e2*d1[:,1:2])/D; Bn=(e2*d1[:,0:1]-e1*d2[:,0:1])/D; Tn=Tn[tL[ys,xx]];Bn=Bn[tL[ys,xx]]; Tn=unit(Tn-nl*(Tn*nl).sum(1,keepdims=True)); Bn=unit(Bn-nl*(Bn*nl).sum(1,keepdims=True)); z=np.maximum((nh*nl).sum(1),.25); xy[w][ys,xx]=np.clip(np.stack([(nh*Tn).sum(1)/z,(nh*Bn).sum(1)/z],1)*.5,-.5,.5)+.5
        x_=xs[w]; y=x_.copy(); c=np.zeros(N)
        for it in range(40):
            y=y+.5*(L@y-y)
            if it==7: c+=75*((y-x_)*ns[w]).sum(1)
        c+=45*((y-x_)*ns[w]).sum(1); c*=1-.75*(G['cr']>0)
        for _ in range(5): c=c+.6*(L@c-c)
        cav[w]=np.where(inH,ras(((np.clip(1-c,.5,1.2)-.5)/1.4+.5)[src]),cav[w])
    mid=G.get('mid',np.zeros(0,int)); mid=np.r_[mid,*(G['zipd'] if G.get('zipd') is not None else [])].astype(int)
    if len(mid) and g not in('tee','sweater','hoodie','jersey'):
        zd=cKDTree(G['rest'][mid]).query(G['rest'])[0]; zd=np.where((G['cr']>.05),np.where(np.isin(g,['fleece','puffer','vest','qzip']),zd,1.),zd); zd=np.where((G['start'][:,2]<G['pit']-.02) if g=='qzip' else False,1.,zd); aux[1]=np.where(inH,np.clip(ras(zd[src])/.025,0,1),aux[1])
    ln,tr=lines(G,g,U) if g not in('leggings','skirt') else (np.ones(len(src)),np.ones(len(src)))
    aux[2]=np.where(inH,np.clip(ras(np.minimum(ln,.04))/.025,0,1),aux[2]); aux[3]=np.where(inH,ras(tr),aux[3]); ins=np.clip(edt(inH)*dt/.025,0,1)
    if 'sleeve' in G: ins=np.maximum(ins,ras((np.abs(G['sleeve'][src])<.05).astype(float)))
    if g in('tee','sweater','hoodie','jersey','qzip'): # the slit under a one-piece collar is not a seam
        ins=np.maximum(ins,ras((G['cr'][src]>.02).astype(float)))
    aux[0]=np.where(inH,ins,1); ii=tuple(edt(~inH,return_distances=False,return_indices=True)); q=[np.dstack([xy[w][ii],aux[w][ii],cav[w][ii]]) for w in range(4)]; big=np.concatenate([np.concatenate([q[0],q[1]],1),np.concatenate([q[2],q[3]],1)],0); img=(np.clip(big[::-1],0,1)*255+.5).astype(np.uint8)
    # which parts of the body it hides, in every pose and with a margin at its edges
    bj=np.arange(B.n); cov=np.ones(B.n,bool); near=np.linalg.norm(0*B.v,axis=1)
    for w in range(nK):
        bv=pose.lbs(B.v,B.W,M[w]); bn=xpbd.vnorm(bv,B.F); t=BVHTree.FromPolygons(xs[w].tolist(),F.tolist()); lo,hi=xs[w].min(0)-.05,xs[w].max(0)+.05; box=((bv>lo)&(bv<hi)).all(1); h=np.zeros(B.n,bool)
        for a in np.where(box&cov)[0]: h[a]=t.ray_cast((bv[a]-bn[a]*.004).tolist(),bn[a].tolist(),.16)[0] is not None
        cov&=h
    # vertex -> body point it belongs to
    an=anchors(G,B)
    free=(G['cr']>0)&(g=='hoodie') # a hood hangs outside whatever is worn over it
    p=dict(x=[x[vs] for x in xs],nn=[n[vs] for n in ns],uv=uv,F=f,W=G['W'][vs],an=np.where(free[vs],-1,an[vs]),wear=np.asarray(G['wear'])[vs],rib=np.maximum(G['rib'],(G['cr']>0)*(g not in('flannel','overshirt','coat','fleece','puffer','vest','hoodie','jersey')))[vs],band=np.clip(G['band'][vs],0,1),lip=np.zeros(len(vs)))
    parts=[p]; opn=boundary(F,N)>0; th=dict(vest=.010,puffer=.010,coat=.006,bomber=.0055,fleece=.0055,hoodie=.0045,sweater=.004).get(g,.0025); wid=vs; ed=np.concatenate([wid[f[:,[a,(a+1)%3]]] for a in range(3)]); loc=np.concatenate([f[:,[a,(a+1)%3]] for a in range(3)]); opp=np.concatenate([f[:,(a+2)%3] for a in range(3)]); uq,iv,ct=np.unique(np.sort(ed,1),axis=0,return_inverse=True,return_counts=True); b=(ct[iv.ravel()]==1)&opn[ed].all(1); eb,op=loc[b],opp[b]
    if len(eb) and g!='leggings':
        r=np.unique(eb); mp=-np.ones(len(vs),int); mp[r]=np.arange(len(r)); X=[];NN=[]
        for x,n in zip(p['x'],p['nn']):
            dr=np.zeros((len(vs),3)); np.add.at(dr,eb[:,0],x[op]-x[eb[:,0]]); np.add.at(dr,eb[:,1],x[op]-x[eb[:,1]]); e_=x[eb[:,1]]-x[eb[:,0]]; tg=np.zeros((len(vs),3)); np.add.at(tg,eb[:,0],e_); np.add.at(tg,eb[:,1],e_); tg=unit(tg); dr-=tg*(dr*tg).sum(1,keepdims=True); dr-=n*(dr*n).sum(1,keepdims=True); dr=unit(dr); q_,n_,d_=x[r],n[r],dr[r]; X.append(np.concatenate([q_,q_-n_*th*.5-d_*th*.4,q_-n_*th,q_-n_*(th+.001)+d_*.022])); NN.append(np.concatenate([n_,-d_,-n_*.6-d_*.5,-n_]))
        nr=len(r); ff=[]
        for a in range(3): i0,i1=mp[eb[:,0]]+a*nr,mp[eb[:,1]]+a*nr; ff+=[np.c_[i1,i0,i0+nr],np.c_[i1,i0+nr,i1+nr]]
        R=lambda a:np.concatenate([a[r]]*4); parts.append(dict(x=X,nn=NN,uv=R(uv),F=np.concatenate(ff),W=R(p['W']),an=R(p['an']),wear=0*R(p['wear']),rib=R(p['rib']),band=R(p['band']),lip=np.ones(4*nr)))
    if g=='hoodie': # two cords
        for s in (1,-1): parts.append(cord(G,xs,ns,s,side))
    # shade of the garment and the body on itself
    sol=[]
    for w in range(nK): bv=pose.lbs(B.v,B.W,M[w]); sol.append(BVHTree.FromPolygons(np.concatenate([bv,xs[w]]).tolist(),[list(q_) for q_ in B.F.tolist()]+[list(q_) for q_ in (F+B.n).tolist()]))
    for p in parts:
        a=[AS.ao(p['x'][w],p['nn'][w],[sol[w]],16,.30,5e-3) for w in (0,1)]; p['A']=[a[0]]+[a[1]]*3; J4,W4=pack.top4(p['W']); W=np.zeros_like(p['W']); np.put_along_axis(W,J4,W4,1); p['J'],p['W4']=J4,W4; p['V']=[];p['N']=[]
        for w in range(nK): A=np.einsum('vb,bij->vij',W,M[w]); p['V'].append(np.linalg.solve(A[:,:3,:3],(p['x'][w]-A[:,:3,3])[...,None])[...,0]); p['N'].append(unit(np.linalg.solve(A[:,:3,:3],p['nn'][w][...,None])[...,0]))
    pickle.dump(dict(name=g,layer=M_(g),parts=[{k:p[k] for k in('V','N','A','uv','F','J','W4','an','wear','rib','band','lip')} for p in parts],lod=lod,img=img,side=side,cov=cov,pit=G.get('pit',0),hemz=G['hemz']),open(f'{ict.R}/cache/g_{sex}_{g}.pkl','wb')); Image.fromarray(img).convert('RGB').resize((512,512)).save(f'{ict.R}/out/g_{sex}_{g}.png')
def M_(g): return M_LAYER[g]
M_LAYER={k:v[0] for k,v in M.items()}
from PIL import Image
from scipy.ndimage import distance_transform_edt as edt
def cord(G,xs,ns,s,side):
    """a drawstring lying on the chest: a thin square tube that follows the cloth in every pose"""
    st=G['start']; z=np.linspace(G['pit']+.012,G['pit']-.17-.02*(s>0),12); f=np.where((G['bn'][:,1]<.1)&(G['cr']<=0))[0]; t=cKDTree(st[f][:,[0,2]]); x0=s*(.030+.010*np.sin(np.linspace(0,3,12)+s)); d,i=t.query(np.c_[x0,z],k=3); w=1/(d+1e-3); w/=w.sum(1,keepdims=True); ix=f[i]; X=[];N=[]; r=.0024; m=6; an=np.arange(m)*2*np.pi/m
    for x,n in zip(xs,ns):
        c=(x[ix]*w[...,None]).sum(1); nn=unit((n[ix]*w[...,None]).sum(1)); c=c+nn*(r+.0015); tg=unit(np.gradient(c,axis=0)); sd=unit(np.cross(tg,nn)); rr=np.r_[np.full(11,1.),1.5][:,None,None]; q=c[:,None]+r*rr*(np.cos(an)[None,:,None]*sd[:,None]+np.sin(an)[None,:,None]*nn[:,None]); X.append(q.reshape(-1,3)); N.append(unit((q-c[:,None]).reshape(-1,3)))
    k=(np.arange(11)[:,None]*m+np.arange(m)[None]).ravel(); k2=(np.arange(11)[:,None]*m+(np.arange(m)+1)%m).ravel(); F=np.r_[np.c_[k,k2,k2+m],np.c_[k,k2+m,k+m]]; n=12*m; W=np.repeat((G['W'][ix]*w[...,None]).sum(1),m,0); return dict(x=X,nn=N,uv=np.c_[np.tile(an*.001,12),np.repeat(z,m)],F=F,W=W,an=np.full(n,-1),wear=np.zeros(n),rib=np.zeros(n),band=np.zeros(n),lip=np.full(n,.5))
def body(sex):
    """bare body below the collar, hands and shoes; and how far every vertex of the other builds lies from this one"""
    B,H=body_w(sex); q,m,V,Bv,rig,_,Wt,_=H; Bb=mh.base(); bf=np.where(Bb[4]=='body')[0]; vt=Bb[1]; T=Bb[3][bf]; J=B.J; o=[]; hm=np.zeros(B.n,bool); names=B.names
    for x in 'lr': d=J['hand_'+x]-J['lowerarm_'+x]; d/=np.linalg.norm(d); hm|=(((Bv[:B.n]-J['hand_'+x])@d)>-.05)&(B.arm[x]>.5)
    n0=vn(Bv[:B.n],B.F)
    def part(fm,skin,target):
        Qd=B.F[fm]; key,ix,inv=np.unique(np.c_[Qd.ravel(),T[fm].ravel()],axis=0,return_index=True,return_inverse=True); vi=key[:,0]; F=tri(inv.reshape(-1,4)); uv=person.hand_uv(vt[key[:,1]]) if skin else np.tile(person.hand_uv(np.array([[.43,.12]])),(len(vi),1)); f,_=simplify(F,Bv[vi],np.c_[n0[vi],uv],[.03]*3+[.05]*2,target); u=np.unique(f); mp=-np.ones(len(vi),int); mp[u]=np.arange(len(u)); return vi[u],uv[u],mp[f]
    neck=Bv[:B.n,2]<B.chin[2]-.055; feet=B.W[:,[names.index('ball_l'),names.index('ball_r')]].sum(1)<.4
    for fm,skin,t in ((hm[B.F].all(1),1,1700),(~hm[B.F].all(1)&neck[B.F].all(1)&feet[B.F].all(1),0,2600)): vi,uv,f=part(fm,skin,t); o.append(dict(v=Bv[vi],n=n0[vi],uv=uv,F=f,W=Wt[vi],an=np.full(len(vi),-1) if skin else vi,kind=0,name='hands' if skin else 'skin'))
    for i in WEAR[sex]:
        S=clothes(SHOES[i],B); W=transfer(B,S['v'],k=6); key,ix,inv=np.unique(np.c_[S['F'].ravel(),S['T'].ravel()],axis=0,return_index=True,return_inverse=True); vi=key[:,0]; sn=vn(S['v'],[list(a) for a in S['F']]); uv=S['vt'][key[:,1]]; f,_=simplify(tri(inv.reshape(-1,4)),S['v'][vi],np.c_[sn[vi],uv*2],[.03]*3+[.05]*2,1300); u=np.unique(f); mp=-np.ones(len(vi),int); mp[u]=np.arange(len(u)); uv=(np.clip(uv[u]%1.0001,.004,.996)*[1,1]+[i%2,3-i//2])*[.5,.25]; o.append(dict(v=S['v'][vi][u],n=sn[vi][u],uv=uv,F=mp[f],W=W[vi][u],an=np.full(len(u),-1),kind=5,name='shoe%d'%i))
    ks,wk=keys(sex); M=[get_pose(B,sex,'stand')]+[get_pose(B,sex,'walk%.6f'%(round(k*FR/NC)/FR)) for k in ks]
    for p in o:
        J4,W4=pack.top4(p['W']); W=np.zeros_like(p['W']); np.put_along_axis(W,J4,W4,1); bv=pose.lbs(B.v,B.W,M[0]); t=BVHTree.FromPolygons(bv.tolist(),B.F.tolist()); nn=unit(np.einsum('vij,vj->vi',np.einsum('vb,bij->vij',W,M[0])[:,:3,:3],p['n'])); a=AS.ao(pose.lbs(p['v'],W,M[0]),nn,[t],16,.12,4e-3); k=len(a); p.update(V=[p['v']]*4,N=[p['n']]*4,A=[a]*4,J=J4,W4=W4,wear=np.zeros(k),rib=np.zeros(k),band=np.zeros(k),lip=np.zeros(k),lod=levels(p['F'],p['v'],p['n'],p['uv']*.3,len(p['F'])))
    ms={}
    for b in [sex]+BUILDS[sex]:
        B2,H2=(B,H) if b==sex else body_of(b); po=[get_pose(B2,sex,'stand')]+[get_pose(B2,sex,'walk%.6f'%(k/AS.NROW)) for k in range(AS.NROW)]; ms[b]=dict(d=H2[3][:B.n]-Bv[:B.n],poses=np.stack(po),J=B2.J,chin=B2.chin,eye=(H2[7][0]+H2[7][2])/2)
    pickle.dump(dict(parts=o,builds=ms,base=Bv[:B.n],names=names,wk=wk,F=B.F),open(f'{ict.R}/cache/g_{sex}_body.pkl','wb'))
def join(sex,gs):
    """one file: common tables, then every piece on its own so that the page can take what it needs"""
    import gzip; Bd=pickle.load(open(f'{ict.R}/cache/g_{sex}_body.pkl','rb')); base=Bd['base']; n=len(base); L=lap(Bd['F'],n); names=[b for b in Bd['builds'] if b!=sex]; D=[]
    for b in names:
        d=Bd['builds'][b]['d'].copy(); d0=d.copy()
        for _ in range(12): d=.5*d+.5*(L@d)
        D.append((d0,d))
    # body points: a coarse even subset
    g=np.floor(base/.024).astype(int); _,first=np.unique(g,axis=0,return_index=True); A=np.sort(first); near=cKDTree(base[A]).query(base)[1]; tn={'int16':'Int16Array','int8':'Int8Array','uint16':'Uint16Array','uint8':'Uint8Array','uint32':'Uint32Array','float32':'Float32Array'}; blob=b''; H=dict(sex=sex,anchors=len(A),builds=names,walkw=np.round(Bd['wk'],4).tolist(),bones=len(Bd['names']),names=Bd['names'],pieces=[],anim={})
    def put(a):
        nonlocal blob; a=np.ascontiguousarray(a); r=[tn[str(a.dtype)],len(blob),a.size]; b=a.tobytes(); blob+=b+b'\0'*(-len(b)%4); return r
    for b,x in Bd['builds'].items(): H['anim'][b]=dict(rows=len(x['poses']),at=put(pack.anim_rows(x['poses'])),chin=pack.three(x['chin']).round(4).tolist(),eye=pack.three(x['eye']).round(4).tolist(),neck=pack.three(x['J']['neck_01']).round(4).tolist(),head=pack.three(x['J']['head']).round(4).tolist())
    items=[(p['name'],[p],p['lod'],None,None,-1 if p['kind']==0 else .5,p) for p in Bd['parts']]; tiles=[]
    for q in gs:
        G=pickle.load(open(f'{ict.R}/cache/g_{sex}_{q}.pkl','rb')); items.append((q,G['parts'],G['lod'],G['cov'],G['side'],G['layer'],G)); tiles.append(G['img'])
    for nm,parts,lod,cov,side,layer,G in items:
        c=lambda k:np.concatenate([p[k] for p in parts]); V=np.stack([np.concatenate([p['V'][w] for p in parts]) for w in range(4)]); N=np.stack([np.concatenate([p['N'][w] for p in parts]) for w in range(4)]); Ao=np.stack([np.concatenate([p['A'][w] for p in parts]) for w in range(2)]); o=0;F=[]
        for p in parts: F.append(p['F']+o); o+=len(p['uv'])
        P=np.clip(np.round(pack.three(V)*12000),-32767,32767).astype(np.int16); dP=P.copy(); dP[1:]-=P[:1]; nn=np.round(unit(pack.three(N))*127).astype(np.int8); dN=nn.copy(); dN[1:]-=nn[:1]; W=np.round(c('W4')*255).astype(int); W[:,0]+=255-W.sum(1); an=c('an'); near0=cKDTree(base).query(V[0],k=6); w_=1/(near0[0]+.012)**2; w_/=w_.sum(1,keepdims=True)
        mor=[pack.three((((d0 if side is None and layer<0 else d)[near0[1]])*w_[...,None]).sum(1)) for d0,d in D]; uv=c('uv')
        h=dict(name=nm,layer=layer,n=o,side=side or 0,tile=len([1 for i in H['pieces'] if i['side']]) if side else -1,kind=4 if side else (5 if nm.startswith('shoe') else 0),pit=round(float(G.get('pit',0) or 0),4),hem=round(float(G.get('hemz',0) or 0),4),pos=put(dP.transpose(0,2,1)),nrm=put(dN.transpose(0,2,1)),ao=put(np.clip(np.round(Ao*255),0,255).astype(np.uint8)),uv=put(np.round(np.clip(uv/(side or 1),0,1)*65535).astype(np.uint16)),J=put(c('J').astype(np.uint8)),W=put(W.astype(np.uint8)),K=put(np.clip(np.round(np.stack([c('wear'),c('rib'),c('band'),c('lip')],1)*255),0,255).astype(np.uint8)),an=put(np.where(an<0,65535,near[np.maximum(an,0)]).astype(np.uint16)),mor=put(np.clip(np.round(np.stack(mor).transpose(0,2,1)*12000),-32767,32767).astype(np.int16)),ix=[put(np.concatenate(F).astype(np.uint16)),put(np.concatenate([lod[0]]+[]).astype(np.uint16)),put(lod[1].astype(np.uint16)),put(lod[2].astype(np.uint16))])
        if cov is not None:
            t=cKDTree(base[~cov]); dist=np.where(cov,t.query(base)[0],0); h['cov']=put((np.clip(np.round(dist*2000),0,255)).astype(np.uint8)[A]) # how deep under the garment each body point lies, in half millimetres
        H['pieces'].append(h)
    hd=json.dumps(H).encode(); hd+=b' '*(-len(hd)%4); z=gzip.compress(len(hd).to_bytes(4,'little')+hd+blob,9,mtime=0); open(f'{OUT}ward_{sex}.bin.gz','wb').write(z); cols=4; S=tiles[0].shape[0]; rows=-(-len(tiles)//cols); im=np.full((rows*S,cols*S,4),(128,128,255,219),np.uint8)
    for i,t in enumerate(tiles): im[(i//cols)*S:(i//cols+1)*S,(i%cols)*S:(i%cols+1)*S]=t
    Image.fromarray(im).save(f'{OUT}ward_{sex}.webp',quality=82,alpha_quality=80,method=6,exact=True); print(sex,'pieces',len(H['pieces']),'KB',len(z)//1024,'maps KB',os.path.getsize(f'{OUT}ward_{sex}.webp')//1024,[ (p['name'],p['ix'][0][2]//3,p['ix'][1][2]//3,p['ix'][2][2]//3,p['ix'][3][2]//3) for p in H['pieces']])
def shoes():
    A=Image.new('RGB',(1024,1024),(120,120,120))
    for i,n in enumerate(SHOES):
        d=glob.glob(f'{ict.R}/dl/*/clothes/{n}')[0]; t=[l.split()[1] for l in open(glob.glob(d+'/*.mhmat')[0],errors='ignore') if l.lower().startswith('diffusetexture')][0]; im=np.asarray(Image.open(d+'/'+os.path.basename(t)).convert('RGB').resize((512,256),Image.LANCZOS))/255.; sat=im.max(-1)-im.min(-1)
        if i in(0,1): # maker's marks are the only coloured parts: paint them over with the leather around them
            m=sat>.10; from scipy.ndimage import binary_dilation as bd; m=bd(m,iterations=2); ii=edt(m,return_distances=False,return_indices=True); im=im[tuple(ii)]; k=im.mean(-1,keepdims=True); im=.85*k+.15*im
        if i==3: im=np.clip(im.mean(-1,keepdims=True)*1.15,0,1)*np.array([1,1,1.]); 
        if i==6: r=np.random.default_rng(0); from scipy.ndimage import gaussian_filter as gf; im=np.full((256,512,3),.62)*(1+.10*gf(r.normal(size=(256,512)),1.2)[...,None]*2+.35*gf(r.normal(size=(256,512)),9)[...,None]*3)
        A.paste(Image.fromarray((np.clip(im,0,1)*255).astype(np.uint8)),((i%2)*512,(i//2)*256))
    A.save(OUT+'ward_shoes.webp',quality=88,method=6)
if __name__=='__main__':
    reset(); c=sys.argv[1]
    if c=='garment':
        t0=time.time()
        for g in sys.argv[3:]:
            if os.environ.get('RESUME') and os.path.exists(f'{ict.R}/cache/g_{sys.argv[2]}_{g}.pkl'): continue
            if time.time()-t0>300: print('MORE'); break
            garment(sys.argv[2],g); print('PACKED',sys.argv[2],g,round(time.time()-t0),flush=True)
    elif c=='body': body(sys.argv[2])
    elif c=='shoes': shoes()
    else: join(sys.argv[2],sys.argv[3:] or [g for g in ORDER if os.path.exists(f'{ict.R}/cache/g_{sys.argv[2]}_{g}.pkl')])

"""One man and one woman done properly: own bodies, stances, hands and clothes (src/people2/pair.js).
pair.py clay man|woman     the bare body in its poses, a quick look
pair.py drape man|woman stand|walk
pair.py pack man|woman"""
import sys,os,re,pickle; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from ward_make import *
HERO=dict(man='man_hero',woman='woman_hero')
RELAX=[[16,10,14],[24,30,16],[29,36,18],[34,40,20],[37,42,22]] # thumb to little finger, a hand that does nothing
OF.STAND.update({
 'man_hero':dict(weight='l',shift=(.044,-.004),knee=.999,hips=(-4,-5,-6),waist=(-4,-1,-3),ribs=(-3,3,1),chest=(-3,3,3),neck=(5,0,4),head=(-3,-2,10),foot_l=(.056,.0,7),foot_r=(.084,-.050,15),
   arm_l=dict(shrug=-3,fwd=-2,**{'raise':-3},out=15,**{'in':12},bend=13,wrist=6,roll=0),arm_r=dict(shrug=-3,fwd=-1,**{'raise':-2},out=14,**{'in':16},bend=19,wrist=8)),
 'woman_hero':dict(weight='r',shift=(-.046,-.004),knee=.999,hips=(-3,7,6),waist=(-3,2,3),ribs=(-4,-3,-1),chest=(-3,-4,-3),neck=(5,0,-4),head=(-3,3,-11),foot_r=(.044,.0,6),foot_l=(.070,-.048,13),
   arm_r=dict(shrug=-4,fwd=-2,**{'raise':-3},out=15,**{'in':12},bend=14,wrist=6),arm_l=dict(shrug=-4,fwd=-1,**{'raise':-2},out=14,**{'in':16},bend=20,wrist=8))})
OF.WALK.update(man_hero=dict(swing=1.15,bend=6,out=4,shrug=8,look=3),woman_hero=dict(swing=1.1,bend=8,out=4,shrug=8,look=-3))
def get_pose(B,person_,which):
    c=dict(l=RELAX,r=RELAX)
    if which=='stand': return pose.stance(B.rig,B.names,OF.STAND[person_],c)[0]
    M=pose.stride(B.rig,B.names,float(which[4:] or 0),c,OF.WALK[person_])[0]; v=pose.lbs(B.v,B.W,M); M[:,2,3]-=v[:,2].min(); return M
OF.get_pose=get_pose
def clay(sex):
    import cyc; from PIL import Image; n=HERO[sex]; B,H=body_w(n); rows=[]
    def view(M,vs,res=(300,620),l=110,at=(0,0,.90)):
        v=pose.lbs(B.full if len(B.full)==len(B.v) else B.v,B.W,M); cyc.reset(); cyc.mesh('b',v,B.F); o=[]
        for e in vs: cyc.shot(f'{ict.R}/out/_p{sex}.jpg',e,at,l,res); o.append(np.asarray(Image.open(f'{ict.R}/out/_p{sex}.jpg')))
        return o
    M=get_pose(B,n,'stand'); r=view(M,[(0,-6.2,1.3),(-4,-4.8,1.3),(-6.2,0,1.3),(1,6.1,1.3)])
    for p in (0,.12,.3,.5): r+=view(get_pose(B,n,'walk%f'%p),[(-4,-4.8,1.3)])
    j=pose.lbs(B.v,B.W,M)[(B.hand['l']>.9)].mean(0); r+=view(M,[tuple(j+[.55,-.75,.15])],l=70,at=tuple(j)); Image.fromarray(np.concatenate(r,1)).save(f'{ict.R}/out/clay_{sex}.jpg',quality=90)
KS,KW=8,40 # keys of the standing loop (breath and a slow shift of weight) and of the stride
def idle(n,k):
    """the stance at step k of its loop"""
    import copy; a=2*np.pi*k/KS; q=copy.deepcopy(OF.STAND[n]); sg=1 if q['weight']=='l' else -1; add=lambda key,d:q.__setitem__(key,tuple(x+y for x,y in zip(q[key],d)))
    br=np.sin(2*a); sw=np.sin(a); add('chest',(-.7*br,.5*sw*sg,.8*sw)); add('ribs',(-.4*br,0,0)); add('hips',(0,-.6*sw*sg,.6*np.cos(a))); add('neck',(.5*br,0,1.5*np.sin(a+.6))); add('head',(.6*np.sin(a+1),.5*sw,3*np.sin(a+.4))); q['shift']=(q['shift'][0]+.005*sw*sg,q['shift'][1]+.003*np.cos(a))
    for x in 'lr': q['arm_'+x]['shrug']+=.5*br
    return q
def targets(sex):
    """the rest body, its joints, and the bones of every pose: what mhr_fit.py brings the rig to"""
    n=HERO[sex]; B,H=body_w(n); J=np.array([B.J[b] for b in B.names]); c=dict(l=RELAX,r=RELAX); Ms=[pose.stance(B.rig,B.names,idle(n,k),c)[0] for k in range(KS)]+[get_pose(B,n,'walk%.6f'%(k/KW)) for k in range(KW)]
    FQ,GQ=mh.base()[2],mh.base()[4]; np.savez(f'{ict.R}/cache/pair_{sex}.npz',eye=B.full[np.unique(np.r_[FQ[GQ=='joint-l-eye'].ravel(),FQ[GQ=='joint-r-eye'].ravel()])].mean(0),v=B.full,J=J,names=np.array(B.names),chin=np.asarray(B.chin),M=np.stack(Ms))
def bone(n):
    """a joint name of the rig in the words the garment code uses"""
    s=n[0] if n[:2] in('l_','r_') else ''; b=n[2:] if s else n.replace('c_','',1); k=re.match(r'([a-z]+?)(\d?)(_.*)?$',b); a=dict(uparm='upperarm',lowarm='lowerarm',wrist='lowerarm' if '_twist' in b else 'hand',upleg='thigh',lowleg='calf',talocrural='foot',subtalar='foot',transversetarsal='foot',root='pelvis',spine='spine').get(k[1],k[1]); t=(k[2] or '')+(k[3] or ''); t=(k[1] if k[1] in('talocrural','subtalar','transversetarsal','wrist') and b!='wrist' else '')+t
    return '_'.join(x for x in (a,re.sub('[^a-z0-9]','',t),s) if x)
class Hero:
    """the rig's own skin as the body: garments are cut on our mesh wrapped onto it, and hang on its posed, corrected surface"""
    def __init__(s,sex):
        from scipy.spatial import cKDTree; B,H=body_w(HERO[sex]); Z=np.load(f'{ict.R}/cache/mhr_{sex}.npz'); s.sex=sex; s.Z=Z; s.F=Z['F']; s.rest=Z['rest'].astype(float); s.M=Z['M'].astype(float); s.pose=Z['pose'].astype(np.float32); s.KS=KS; names=[bone(str(x)) for x in Z['joints']]; assert len(set(names))==len(names),[n for n in names if names.count(n)>1]
        n=len(s.rest); s.W=np.zeros((n,len(names))); [np.add.at(s.W,(np.arange(n),np.maximum(Z['wi'][:,k],0)),Z['ww'][:,k]) for k in range(Z['wi'].shape[1])]; s.W/=s.W.sum(1,keepdims=True); s.names=names
        f3=[tuple(int(a) for a in f) for f in s.F]; t=BVHTree.FromPolygons(s.rest.tolist(),f3); no=vn3(s.rest,s.F); bn_=vn(B.v,B.F); d=np.zeros_like(B.v); ok=np.zeros(B.n,bool)
        for i,p in enumerate(B.v):
            q=t.find_nearest(p.tolist(),.07)
            if q[0] is not None and np.dot(q[1],bn_[i])>.2: d[i]=np.array(q[0])-p; ok[i]=1
        L=lap(B.F,B.n)
        for _ in range(60): d=np.where(ok[:,None],d,L@d) # fill what found no partner
        for _ in range(4): d=.5*d+.5*(L@d)
        mid=np.abs(B.v[:,0])<1e-4; d[mid,0]=0; print('wrapped',ok.mean().round(3),'moved mm',(np.linalg.norm(d,axis=1).mean()*1000).round(1)); B.v=B.v+d; B.names=names; tr=cKDTree(s.rest); q,i=tr.query(B.v,k=4); w=1/(q+.002)**2; B.W=(s.W[i]*w[...,None]).sum(1)/w.sum(1)[:,None]; J=dict(B.J); J.update({k:v.astype(float) for k,v in zip(names,Z['J']) if k.split('_')[0] in('upperarm','lowerarm','hand')}); B.J=J
        grp=lambda x,ks:B.W[:,[k for k,a in enumerate(names) if a.endswith('_'+x) and a.split('_')[0] in ks]].sum(1); fin=('hand','thumb','index','middle','ring','pinky'); B.arm={x:grp(x,('upperarm','lowerarm')+fin) for x in 'lr'}; B.hand={x:grp(x,fin) for x in 'lr'}; find_dots(B); s.B=B; s.side=s.W@np.array([(1. if a.endswith('_l') else -1.)*(a.split('_')[0] in ('upperarm','lowerarm')+fin) for a in names])
    def track(s,which):
        """bone matrices and skin per solver frame: in from the rest pose, settle, twice round the loop; and which frames are the keys"""
        a=0 if which=='stand' else 30+s.KS; n=s.KS if which=='stand' else KW; st=6 if which=='stand' else 1; ids=list(range(a,a+30))+[a+30]*(20 if which=='stand' else 0); mix=[(i,i,0.) for i in ids]+[(a+30+(k//st)%n,a+30+(k//st+1)%n,(k%st)/st) for k in range(1,2*n*st+1)]; last=len(mix)-1; per=n*st; keys=[last-per+k*(st if which=='stand' else 2) for k in range(n if which=='stand' else n//2)]
        return [s.M[i]*(1-t)+s.M[j]*t for i,j,t in mix],(lambda k:(lambda i,j,t:s.pose[i]*(1-t)+s.pose[j]*t)(*mix[min(k,last)])),keys,[mix[k][0] for k in keys]
def vn3(v,F): n=np.zeros_like(v); fn=np.cross(v[F[:,1]]-v[F[:,0]],v[F[:,2]]-v[F[:,0]]); [np.add.at(n,F[:,k],fn) for k in range(3)]; return n/np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-12)
WEAR=dict(man=['jeans','hoodie'],woman=['jeans','sweater'])
def flathood(z,f): # a hood that has fallen flat on the back
    a,d,h=hood(z,f); b=ss(1.35,2.75,f); return a,d*(1-.42*b),h*(1+.12*b)
BANDS['flathood']=(flathood,22)
CUT=dict(man=dict(jeans=lambda B,n:pants(B,n,leg=(.061,.060),length=.030,long=.024),hoodie=lambda B,n:upper(B,n,'flathood',ease=.006,arm=(.054,.039),long=.018,sleeve_long=.035,hem=-.045,hemfit=.98,hempin=0.,fit=.35,cpin=.36,stiffc=1.3,wrist=.004,fab=dict(KNIT,kbend=6.))),
 woman=dict(jeans=lambda B,n:pants(B,n,leg=(.054,.052),length=.034,long=.022),sweater=lambda B,n:upper(B,n,'crew',ease=.004,arm=(.051,.038),long=.014,sleeve_long=.030,hem=-.035,hemfit=.98,hempin=0.,fit=.12,wrist=.004,fab=KNIT)))
def shoes(H,kind='punkduck_tennis_shoes'):
    """the sneaker (community asset, CC0) set on the rig's foot"""
    def ax(a): # where a foot points, as an angle on the ground
        g=np.linalg.eigh(np.cov((a[:,:2]-a[:,:2].mean(0)).T))[1][:,1]; g=g*(-1 if g[1]>0 else 1); return np.arctan2(g[0],g[1])
    B=H.B; S=clothes(kind,B); v=S['v']; names=H.names
    for x,sg in (('l',1),('r',-1)): m=v[:,0]*sg>0; f=(H.W[:,[k for k,a in enumerate(names) if a.split('_')[0] in('foot','ball') and a.endswith('_'+x)]].sum(1)>.6); p=H.rest[f]; q=v[m]; c=(q[:,:2].min(0)+q[:,:2].max(0))/2; e=(p[:,:2].min(0)+p[:,:2].max(0))/2; k=((p[:,1].max()-p[:,1].min())+.020)/(q[:,1].max()-q[:,1].min()); t=ax(q)-ax(p); cs,sn_=np.cos(t),np.sin(t); Rz=np.array([[cs,-sn_],[sn_,cs]]); c=q[:,:2].mean(0); q2=q.copy(); q2[:,:2]=(q[:,:2]-c)@Rz.T; u=np.array([np.sin(ax(p)),np.cos(ax(p))]); n_=np.array([-u[1],u[0]]); a0,a1=(p[:,:2]@u).min()-.005,(p[:,:2]@u).max()+.005; b0,b1=(q2[:,:2]@u).min(),(q2[:,:2]@u).max(); k=(a1-a0)/(b1-b0); wd=lambda a:(a@n_).max()-(a@n_).min(); kw=(wd(p[:,:2])+.001)/wd(q2[:,:2]); al=(q2[:,:2]@u-b0)*k+a0; la=(q2[:,:2]@n_-((q2[:,:2]@n_).max()+(q2[:,:2]@n_).min())/2)*kw+((p[:,:2]@n_).max()+(p[:,:2]@n_).min())/2; v[m]=np.c_[al[:,None]*u+la[:,None]*n_,(q[:,2]-q[:,2].min())*k*.96+p[:,2].min()-.012]; print('shoe',x,'length',round(k,3),'width',round(kw,3),'turn',round(np.degrees(t),1))
    W=np.zeros((len(v),len(names))); jb=B.names
    for x,sg in (('l',1),('r',-1)): m=v[:,0]*sg>0; b=H.Z['J'][names.index('ball_'+x)]; t=np.clip((b[1]+.012-v[:,1])/.03,0,1); t=t*t*(3-2*t); W[m,names.index('foot_'+x)]=(1-t)[m]; W[m,names.index('ball_'+x)]=t[m]
    S['v'],S['W']=v,W; return S
def fixfeet(H,S):
    """whoever stands has both soles flat on the ground, and they stay where they are"""
    H.M=H.M.copy(); a=30; n=H.KS; ns=H.names; lo=[]
    for x,sg in (('l',1),('r',-1)):
        m=S['v'][:,0]*sg>0; f=ns.index('foot_'+x); h=H.Z['J'][f].astype(float); R=H.M[a:a+n,f,:3,:3].mean(0); t=np.arctan2(R[1,0]-R[0,1],R[0,0]+R[1,1]); c,s=np.cos(t),np.sin(t); Rz=np.array([[c,-s,0],[s,c,0],[0,0,1.]]); p=np.mean([H.M[k,f,:3,:3]@h+H.M[k,f,:3,3] for k in range(a,a+n)],0); t=p-Rz@h; lo.append((m,Rz,t,(S['v'][m]@Rz.T+t)[:,2].min(),[k for k,b in enumerate(ns) if b.endswith('_'+x) and b.split('_')[0] in('foot','ball')]))
    g=np.mean([q[3] for q in lo])
    for m,R,t,z,j in lo:
        t=t+np.array([0,0,g-z])
        for k in range(a,a+n):
            for q in j: H.M[k,q,:3,:3]=R; H.M[k,q,:3,3]=t
    return H
def drape_pair(sex):
    H=Hero(sex); B=H.B; S=shoes(H); fixfeet(H,S); pickle.dump(S,open(f'{ict.R}/cache/pair_{sex}_shoes.pkl','wb')); F4=np.c_[H.F,H.F[:,2]]; keep=np.where((H.W[:,[k for k,a in enumerate(H.names) if a.split('_')[0] in('hand','thumb','index','middle','ring','pinky','jaw','teeth','tongue','eye')]].sum(1)<.95)&~((H.rest[:,2]<H.rest[:,2].min()+.085)&(np.abs(H.rest[:,0])<.4)))[0]; side=H.side[keep]; sn=xpbd.vnorm(S['v'],S['F']); ax=np.where(S['v'][:,0]>0,1,-1)*H.Z['J'][H.names.index('foot_l')][0]; so=np.where((S['v'][:,2]<.075)&(sn[:,2]>-.3)&((((S['v'][:,0]-ax)*sn[:,0])>.004)|(sn[:,2]>.6)))[0]
    pat={g:CUT[sex][g](B,g) for g in WEAR[sex]}
    for which in ('stand','walk'):
        Ms,skin,keys,ids=H.track(which); last=len(Ms)-1; memo={}
        def body(t,c=memo):
            t=min(t,last)
            if t not in c: v=skin(t); c.clear() if len(c)>3 else 0; c[t]=(v[keep],vn3(v,H.F)[keep])
            return c[t]
        def shoe(t): x=pose.lbs(S['v'],S['W'],Ms[min(t,last)]); return x[so],xpbd.vnorm(x,S['F'])[so]
        done=[]
        for g in WEAR[sex]:
            G=pat[g]; sd=H.names; G['dots']=B.dots; me=G['W']@np.array([(1. if a.endswith('_l') else -1.)*(a.split('_')[0] in('upperarm','lowerarm','hand','thumb','index','middle','ring','pinky')) for a in sd]); rk=dict(rest2=pose.lbs(G['rest'],G['W'],H.M[30]),mix=G['cap']) if 'cap' in G else {}
            c=xpbd.Cloth(G['start'],G['rest'],G['F'],**rk,**{**FAB[G['kind']],**G.get('fab',{}),**(dict(kbend=2.6,kcomp=.35) if g=='jeans' else {})}); cols=[(body,.0055,side,me)]
            if g=='jeans': cols.append((shoe,.004,None,None))
            for tr,q in done: cols.append(((lambda t,tr=tr,q=q:(lambda x:(x,xpbd.vnorm(x,q['F'])))(tr[min(t,last)].astype(float))),.0085,q['W']@np.zeros(len(sd)),me))
            c.run(last,cols,lambda t:pose.lbs(G['start'],G['W'],Ms[min(t,last)]),G['pins'],self_r=.0055,fric=.3 if g=='jeans' else .6,log=f'{sex} {which} {g}',damp=.5,rec=True); done.append((c.track,G)); pickle.dump((ids,np.stack([c.track[t] for t in keys]),G),open(f'{ict.R}/cache/pair_{sex}_{g}_{which}.pkl','wb')); print('DONE',sex,which,g,flush=True)
def look(sex):
    import cyc; from PIL import Image; Z=np.load(f'{ict.R}/cache/mhr_{sex}.npz'); S=pickle.load(open(f'{ict.R}/cache/pair_{sex}_shoes.pkl','rb')); row=[]
    for which,k,es in (('stand',0,[(0,-6.2,1.3),(-4,-4.8,1.3),(6.2,-.5,1.3),(1,6.1,1.3)]),('walk',0,[(-4,-4.8,1.3)]),('walk',6,[(-4,-4.8,1.3)]),('walk',14,[(-4,-4.8,1.3)])):
        cyc.reset(); G=[pickle.load(open(f'{ict.R}/cache/pair_{sex}_{g}_{which}.pkl','rb')) for g in WEAR[sex]]; i=G[0][0][k]; sv=pose.lbs(S['v'],S['W'],Z['M'][i].astype(float)); dz=np.array([0,0,sv[:,2].min()]); cyc.mesh('b',Z['pose'][i]-dz,Z['F']); cyc.mesh('s',sv-dz,S['F'],(.7,.7,.7))
        for (_,c,g),col in zip(G,((.10,.14,.24),(.42,.42,.44))): cyc.mesh(g['name'],c[k]-dz,g['F'],col,rough=.9)
        for e in es: cyc.shot(f'{ict.R}/out/_d.jpg',e,(0,0,.9),110,(420,860)); row.append(np.asarray(Image.open(f'{ict.R}/out/_d.jpg')))
    Image.fromarray(np.concatenate(row,1)).save(f'{ict.R}/out/pdrape_{sex}.jpg',quality=90)
YUP=lambda v:np.stack([v[...,0],v[...,2],-v[...,1]],-1)
def thin(v,F,n,flat):
    """fewer triangles, but only corners that exist in the draped cloth: returns their indices and the new triangles"""
    from scipy.spatial import cKDTree; bpy.ops.object.select_all(action='DESELECT') if bpy.context.scene.objects else None; o=mk('t',v,[list(dict.fromkeys(f)) for f in F.tolist()]); m=o.modifiers.new('t','TRIANGULATE'); d=o.modifiers.new('d','DECIMATE'); d.ratio=min(1,n/(2*len(F))); me=bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); q,T=co(me),np.array([list(p.vertices) for p in me.polygons]); bpy.data.objects.remove(o); near,c=cKDTree(v).query(q,k=40); i=c[:,0].copy(); E=np.concatenate([T[:,[0,1]],T[:,[1,2]],T[:,[2,0]]]); E=np.r_[E,E[:,::-1]]; E=E[np.argsort(E[:,0],kind='stable')]; at=np.split(E[:,1],np.searchsorted(E[:,0],np.arange(1,len(q))))
    for _ in range(6): # where a sleeve touches the trunk the nearest corner may be on the other one: the neighbours on the pattern decide
        md=np.array([np.median(flat[i[a]],0) if len(a) else flat[i[k]] for k,a in enumerate(at)]); bad=np.linalg.norm(flat[i]-md,axis=1)>.03; i[bad]=c[bad][np.arange(bad.sum()),(near[bad]+.5*np.linalg.norm(flat[c[bad]]-md[bad][:,None],axis=-1)).argmin(1)]
    T=i[T]; e=np.max([np.linalg.norm(flat[T[:,a]]-flat[T[:,b]],axis=1) for a,b in((0,1),(1,2),(2,0))],0); print('-> corners put back',int((i!=c[:,0]).sum()),'faces dropped',int((e>.18).sum()),flush=True); T=T[e<=.18]; T=T[(T[:,0]!=T[:,1])&(T[:,1]!=T[:,2])&(T[:,0]!=T[:,2])]; u,inv=np.unique(T,return_inverse=True); return u,inv.reshape(-1,3)
def part(P,Nn,T,aR,aN,aK): return dict(P=P,N=Nn,T=T,aR=aR,aN=aN,aK=aK) # P,N: keys x verts x 3
def split(T,lab,n):
    """corners shared by two pieces of cloth are doubled along the seam"""
    fl=np.array([np.bincount(lab[t],minlength=8).argmax() for t in T]); k=T+fl[:,None]*n; u,inv=np.unique(k,return_inverse=True); return u%n,u//n,inv.reshape(-1,3)
def lip(p,t=.0028,w=.014):
    """turned-in edge at hems, cuffs and openings, so that cloth has a thickness"""
    T=p['T']; E=np.concatenate([T[:,[0,1]],T[:,[1,2]],T[:,[2,0]]]); P0=np.round(p['P'][0]/1e-6).astype(np.int64); _,wid=np.unique(P0,axis=0,return_inverse=True); wid=wid.ravel(); se=np.sort(wid[E],1); u,iv,c=np.unique(se,axis=0,return_inverse=True,return_counts=True); be=E[c[iv.ravel()]==1]; r=np.unique(be); 
    if not len(r): return p
    n=p['P'].shape[1]; mp=-np.ones(n,int); mp[r]=np.arange(len(r)); A=sp.coo_matrix((np.ones(len(E)*2),(np.r_[E[:,0],E[:,1]],np.r_[E[:,1],E[:,0]])),(n,n)).tocsr(); A.data[:]=1; inn=np.ones(n); inn[r]=0; A2=A@sp.diags(inn); A3=A2@A2+A2; g=np.maximum(np.asarray(A3.sum(1)).ravel(),1e-9)[:,None]
    sg=p['flip'][r][:,None] if 'flip' in p else np.ones((len(r),1)); b=p['P'][:,r]; nn=p['N'][:,r]*sg; d=np.stack([(A3@q/g)[r] for q in p['P']])-b; d-=(d*nn).sum(-1,keepdims=True)*nn; ea,eb=mp[be[:,0]],mp[be[:,1]]; cnt=np.maximum(np.bincount(np.r_[ea,eb],minlength=len(r)),1)[:,None]
    for _ in range(8): # the way in, evened out along the edge
        d/=np.maximum(np.linalg.norm(d,axis=-1,keepdims=True),1e-6); q=np.zeros_like(d); [np.add.at(x,ea,y[eb]) for x,y in zip(q,d)]; [np.add.at(x,eb,y[ea]) for x,y in zip(q,d)]; d=.4*d+.6*q/cnt
    d/=np.maximum(np.linalg.norm(d,axis=-1,keepdims=True),1e-6); bb=[b,b-nn*t*.35-d*.0012,b-nn*t*1.1-d*.0004,b-nn*t*1.4+d*w]; bn=[nn,(nn-d)*.7,-d,-nn]; V=[p['P']];M=[p['N']];F=[T]; idx=[r,*[n+k*len(r)+np.arange(len(r)) for k in range(3)]]
    for k in range(3): V.append(bb[k+1]);M.append(bn[k+1]); a,c_=mp[be[:,0]],mp[be[:,1]]; fl=(sg[a,0]+sg[c_,0])<0; F+=[np.where(fl[:,None],x[:,::-1],x) for x in(np.c_[idx[k][c_],idx[k][a],idx[k+1][a]],np.c_[idx[k][c_],idx[k+1][a],idx[k+1][c_]])]
    rep=lambda x:np.concatenate([x]+[x[r]]*3); return {**part(np.concatenate(V,1),np.concatenate(M,1),np.concatenate(F),rep(p['aR']),rep(p['aN']),rep(p['aK'])),**({'src':rep(p['src'])} if 'src' in p else {})}
def strings(G,C,N,zt,x0=.034,L=.17):
    """the two cords of a hood: they lie on the chest and follow the cloth"""
    from scipy.spatial import cKDTree; out=[]; R=G['start']; fr=np.where((G['cr']<=0)&(G['bn'][:,1]<0)&(G['tors']>.6))[0]; t=cKDTree(R[fr][:,[0,2]]); m=22; S=6
    for sg,ln in ((1,L),(-1,L*1.06)):
        s=np.linspace(0,1,m); path=np.c_[sg*(x0-.006*s+.004*np.sin(s*4+sg)),zt-.004-ln*s]; q,i=t.query(path,k=5); w=1/(q+.003)**2; w/=w.sum(1,keepdims=True); c=(C[:,fr[i]]*w[None,...,None]).sum(2); n=(N[:,fr[i]]*w[None,...,None]).sum(2)
        for _ in range(6): c[:,1:-1]=.5*c[:,1:-1]+.25*(c[:,:-2]+c[:,2:]); n[:,1:-1]=.5*n[:,1:-1]+.25*(n[:,:-2]+n[:,2:])
        n/=np.linalg.norm(n,axis=-1,keepdims=True); c=c+n*(.0045+.004*np.exp(-s*8))[None,:,None]; tg=np.gradient(c,axis=1); tg/=np.linalg.norm(tg,axis=-1,keepdims=True); b=np.cross(tg,n); rad=np.where(s>.93,.0021,.0026); rad[-1]=.0008; P=[];Q=[]
        for a in np.arange(S)*2*np.pi/S: o=np.cos(a)*n+np.sin(a)*b; P.append(c+o*rad[None,:,None]); Q.append(o)
        P=np.stack(P,2).reshape(len(c),-1,3); Q=np.stack(Q,2).reshape(len(c),-1,3); T=[(i*S+a,i*S+(a+1)%S,(i+1)*S+a) for i in range(m-1) for a in range(S)]+[(i*S+(a+1)%S,(i+1)*S+(a+1)%S,(i+1)*S+a) for i in range(m-1) for a in range(S)]; ss_=np.repeat(s,S); k=np.zeros((m*S,4)); k[:,0]=7; k[:,1]=ss_; out.append(part(P,Q,np.array(T),np.c_[np.tile(np.arange(S)/S,m),ss_*ln,ss_*0],np.tile([0,0,1.],(m*S,1)),k))
    return out
def pack(sex):
    import json,gzip; H=Hero(sex); B=H.B; Z=H.Z; S=pickle.load(open(f'{ict.R}/cache/pair_{sex}_shoes.pkl','rb')); D={g:[pickle.load(open(f'{ict.R}/cache/pair_{sex}_{g}_{w}.pkl','rb')) for w in ('stand','walk')] for g in WEAR[sex]}; ids=np.array(D['jeans'][0][0]+D['jeans'][1][0]); K=len(ids); nS=len(D['jeans'][0][0]); parts=[]; full=[]; fixfeet(H,S); names=H.names; J=dict(zip(names,Z['J'].astype(float)))
    SV=np.stack([pose.lbs(S['v'],S['W'],H.M[i]) for i in ids]); dz=SV[:,:,2].min(1); sx=S['v'][:,0]>0; print('soles, stand, left and right above ground mm',((SV[:nS][:,sx,2].min(1)-dz[:nS]).max()*1000).round(1),((SV[:nS][:,~sx,2].min(1)-dz[:nS]).max()*1000).round(1)); off=np.stack([dz*0,dz*0,dz],1)[:,None]
    for g in WEAR[sex]:
        G=D[g][0][2]; C=np.concatenate([D[g][0][1],D[g][1][1]]).astype(float)-off; F=G['F']; L=lap([list(f) for f in F],len(G['start'])); wd=np.zeros(len(G['start']))
        for q,rr in (G.get('dots') or B.dots): wd=np.maximum(wd,np.clip((rr+.045-np.linalg.norm(G['start']-np.array(q),axis=1))/.035,0,1)*(g!='jeans'))
        E=xpbd.edges_of(F); l0=np.linalg.norm(G['rest'][E[:,0]]-G['rest'][E[:,1]],axis=1)+.004; far=0
        for q in C: # single corners the solver threw out
            for _ in range(60):
                bad=np.zeros(len(q),bool); e=np.linalg.norm(q[E[:,0]]-q[E[:,1]],axis=1)>2.2*l0; bad[E[e].ravel()]=1
                if not bad.any(): break
                far+=1; q[bad]=.3*q[bad]+.7*(L@q)[bad]
        print(g,'-> rounds for stretched corners',far)
        for q in C:
            for _ in range(120): q+=(.6*wd)[:,None]*(L@q-q)
            for _ in range(2): q+=.35*(L@q-q)*(g=='jeans')
        if g=='jeans': # the shoe stays inside the trouser leg
            zz=G['start'][:,2]-G['start'][:,2].min(); lo=np.where(zz<.21)[0]; sf=[tuple(dict.fromkeys(int(a) for a in f)) for f in S['F']]
            for k_,q in enumerate(C):
                sv=SV[k_]-off[k_]; t=BVHTree.FromPolygons(sv.tolist(),sf); mv=np.zeros_like(q)
                for x_ in lo:
                    h=t.find_nearest(q[x_].tolist(),.05)
                    if h[0] is not None:
                        nn_=np.array([h[1][0],h[1][1],0.]); ln_=np.linalg.norm(nn_); e=np.dot(q[x_]-np.array(h[0]),np.array(h[1])); c_=np.array(h[0])
                        if ln_>.35 and e<.008: mv[x_]=nn_/ln_*min(.008-e,.035)
                for _ in range(3): mv=np.maximum(np.abs(mv),np.abs(L@mv))*np.sign(np.where(np.abs(mv)>1e-9,mv,L@mv))
                q+=mv; q[:,2]=np.maximum(q[:,2],.004)
        N=np.stack([xpbd.vnorm(c,F) for c in C]); full.append((C,F)); u,T=thin(C[0],F,22000 if g!='jeans' else 16000,G['start']); print(g,'-> longest edge in any frame, cm',round(100*max(np.linalg.norm(c[u][T[:,a]]-c[u][T[:,b]],axis=1).max() for c in C for a,b in((0,1),(1,2),(2,0))),1),flush=True); n=len(F and u) if 0 else len(u); R=G['start'][u]; bn=xpbd.vnorm(G['start'],F)[u]
        if g=='jeans': lab=np.zeros(n,int); base=4
        else: l=G['lab'][u]; lab=np.where(l==1,1,np.where(l==2,2,np.where(l==4,3,0))); base=1
        i,l,T=split(T,lab,n); aR=R[i].copy(); aN=bn[i].copy(); k=np.zeros((len(i),4))
        if g=='jeans': k[:,0]=4; k[:,1]=np.clip(R[i][:,2]-G['start'][:,2].min(),0,2); k[:,2]=G['wear'][u][i]; Ax=np.array([J['foot_l'],J['calf_l'],J['thigh_l']]); k[:,3]=R[i][:,1]-np.interp(R[i][:,2],Ax[:,2],Ax[:,1])
        else:
            k[:,0]=np.where(l==0,1,np.where(l==3,3,2)); ar_=np.maximum(G['al'],G['ar'])[u][i]>.5; LA=np.linalg.norm(J['hand_l']-J['upperarm_l']); k[:,1]=np.where(l==3,-.2,np.where(ar_&(l>0),(G['s'][u][i]-.915)*LA,G['hemz']+.05-R[i][:,2])); k[:,2]=np.where(l==3,G['cr'][u][i],0); aS=np.clip(G['al']+G['ar'],0,1)
            for _ in range(25): aS=.5*aS+.5*(L@aS)
            k[:,3]=aS[u][i]
            for x,q in (('l',1),('r',2)):
                d=J['hand_'+x]-J['upperarm_'+x]; d/=np.linalg.norm(d); a=np.cross(d,[0,1.,0]); a/=np.linalg.norm(a); b=np.cross(d,a); m=l==q; o=R[i][m]-J['upperarm_'+x]; aR[m]=np.stack([o@a,o@b,-(o@d)],1); aN[m]=np.stack([bn[i][m]@a,bn[i][m]@b,-(bn[i][m]@d)],1)
        p=part(C[:,u][:,i],N[:,u][:,i],T,aR,aN,k); parts.append(lip(p)); print(g,len(F),'->',len(T),'lip',len(parts[-1]['T'])-len(T))
        if g=='hoodie': parts+=strings(G,C,N,G['start'][G['cr']>0][:,2].min())
    # shoes: one corner per uv
    F=S['F'];FT=S['T']; k=F.astype(np.int64)*100000+FT; uq,inv=np.unique(k,return_inverse=True); vi,ti=uq//100000,uq%100000; q=inv.reshape(-1,4); T=np.concatenate([q[:,[0,1,2]],q[:,[0,2,3]]]); T=T[(T[:,0]!=T[:,1])&(T[:,1]!=T[:,2])&(T[:,0]!=T[:,2])]; SV=SV-off; N=np.stack([xpbd.vnorm(c,F) for c in SV]); a=np.zeros((len(vi),4)); a[:,0]=5; a[:,1]=S['v'][vi][:,2]-S['v'][:,2].min(); uv=S['vt'][ti]; parts.append(part(SV[:,vi],N[:,vi],T,np.c_[uv,uv[:,0]*0],np.tile([0,0,1.],(len(vi),1)),a)); full.append((SV,F))
    # skin: hands and the end of the forearm, neck; the rig's own head stays apart until the new one is there
    V=H.pose[ids]-off; F=H.F; N=np.stack([vn3(v,F) for v in V]); full.append((V,np.c_[F,F[:,2]])); v=H.rest; arm=H.W[:,[k for k,a in enumerate(names) if a.split('_')[0] in('lowerarm','hand','thumb','index','middle','ring','pinky')]].sum(1)>.6; tt=np.zeros(len(v))
    for x in 'lr': d=J['hand_'+x]-J['lowerarm_'+x]; m=(v[:,0]>0)==(x=='l'); tt=np.where(m&arm,((v-J['lowerarm_'+x])@d)/(d@d),tt)
    zn=B.J['neck_01'][2]; hand=tt>.72; neck=(np.abs(v[:,0])<.115)&(v[:,2]>zn-.085)&~arm; kk=np.zeros((len(v),4)); kk[:,1]=9; kk[:,2]=0; hd=(v[:,2]>zn+.01)&neck; F1=F[hand[F].all(1)]; F2=F[hd[F].all(1)]
    red=np.zeros(len(v)); rn=vn3(v,F)
    for x,sg in (('l',1),('r',-1)):
        w=J['hand_'+x]; a,b,c=[J[f'{f}_1_{x}'] for f in('index','pinky','middle')]; dn=np.cross(a-w,b-w); dn/=np.linalg.norm(dn); dn*=np.sign(dn@np.array([sg,0,.6])); out_=(a-b)/np.linalg.norm(a-b)
        for f in('thumb','index','middle','ring','pinky'):
            p0,p1=J[f'{f}_3_{x}'],J[f'{f}_null_{x}']; d=p1-p0; Ln=np.linalg.norm(d); d/=Ln; up_=dn if f!='thumb' else dn*.55+out_*.8; up_=up_-(up_@d)*d; up_/=np.linalg.norm(up_); sd=np.cross(d,up_); fi=H.W[:,[k for k,a_ in enumerate(names) if a_ in(f'{f}_3_{x}',f'{f}_null_{x}')]].sum(1)>.5; o=v-p0; t=(o@d)/((o@d)[fi].max() if fi.any() else Ln); hw=np.abs(o@sd)[fi].max() if fi.any() else .008; m=fi&(rn@up_>.05); kk[m,1]=(o@sd)[m]/hw; kk[m,3]=t[m]; red=np.maximum(red,fi*np.clip(t,0,1)*.8)
            if f==('index'): print('finger',x,'tip mm',round(Ln*1000,1),'half width',round(hw*1000,1),'verts',int(fi.sum()))
            for q in ((f'{f}_1_{x}',.011),(f'{f}_2_{x}',.008)): red=np.maximum(red,np.exp(-(np.linalg.norm(v-J[q[0]]-dn*.006,axis=1)/q[1])**2)*np.clip(rn@dn,0,1))
    kk[:,2]=red; tree=None
    for FF,kind in ((F1,0),):
        u,inv=np.unique(FF,return_inverse=True); kq=kk[u].copy(); kq[:,0]=kind; parts.append(part(V[:,u],N[:,u],inv.reshape(-1,3),v[u],rn[u],kq))
    # shade where surfaces meet, by casting rays at the whole dressed body
    n=[p['P'].shape[1] for p in parts]; o=np.cumsum([0]+n); P=np.concatenate([p['P'] for p in parts],1); Nn=np.concatenate([p['N'] for p in parts],1); Nn/=np.maximum(np.linalg.norm(Nn,axis=-1,keepdims=True),1e-9); rg=np.random.default_rng(1); u1,u2=(np.arange(24)+.5)/24,(np.arange(24)*.618034)%1; h=np.c_[np.sqrt(u1)*np.cos(2*np.pi*u2),np.sqrt(u1)*np.sin(2*np.pi*u2),np.sqrt(1-u1)]; ak=[0]+[nS+int(x) for x in range(0,K-nS,4)]; AO=[]
    for k_ in ak:
        vv=[];ff=[];b=0
        for C,F in full: vv.append(C[k_]); ff+=[[b+int(a) for a in dict.fromkeys(f)] for f in F.tolist()]; b+=len(C[k_])
        t=BVHTree.FromPolygons(np.concatenate(vv).tolist(),ff); q=P[k_];m_=Nn[k_]; a=np.where(np.abs(m_[:,[0]])<.9,[[1.,0,0]],[[0,1.,0]]); e1=np.cross(m_,a); e1/=np.linalg.norm(e1,axis=1,keepdims=True); e2=np.cross(m_,e1); occ=np.zeros(len(q))
        for d in h:
            D_=e1*d[0]+e2*d[1]+m_*d[2]; O=q+m_*.0035+D_*.002
            for i in range(len(q)):
                r=t.ray_cast(O[i],D_[i],.45); r=r[3] if r[0] is not None else 9
                if D_[i][2]<-.05: r=min(r,max(O[i][2],0)/-D_[i][2]*1.6)
                if r<.45: occ[i]+=(1-r/.45)**.5
        AO.append(1-occ/24)
    AO=np.stack(AO); AO[:,o[-3]:o[-2]]=np.maximum(AO[:,o[-3]:o[-2]],.5); A=np.zeros((K,len(P[0]))); A[:nS]=AO[0]; W_=AO[1:]
    for k_ in range(K-nS): x=k_/4; i=int(x); A[nS+k_]=W_[i%len(W_)]*(1-(x-i))+W_[(i+1)%len(W_)]*(x-i)
    base=P.mean(0); base=np.round(base/2e-4)*2e-4; run=lambda q:np.concatenate([q[:1],np.diff(q,axis=0)]).transpose(2,0,1) # component by component, each key as the change from the last: packs five times smaller
    pa=run(np.round(YUP(P-base)/2e-4).astype(np.int16)); aa=run(np.round(A*127).astype(np.int8)[...,None]); nb_=np.clip(np.round(YUP(Nn)*127),-127,127).astype(np.int8); nb_=run(nb_); T=np.concatenate([p['T']+o[i] for i,p in enumerate(parts)]); head=0
    # bones the head needs, feet for the shadow on the ground, length of the stride
    r3=np.array([[1.,0,0],[0,0,1],[0,-1,0]]); bones={}
    for a,b in (('spine_03','spine_3'),('neck_01','neck'),('head','head')): m=H.M[ids][:,names.index(b)].copy(); m[:,2,3]-=dz; Q=np.tile(np.eye(4),(K,1,1)); Q[:,:3,:3]=r3@m[:,:3,:3]@r3.T; Q[:,:3,3]=m[:,:3,3]@r3.T; bones[a]=np.round(Q[:,:3].reshape(K,12),5).tolist()
    ft=[np.stack([H.M[i][names.index('foot_'+x)][:3,:3]@(J['foot_'+x]+np.array([0,-.07,-.06]))+H.M[i][names.index('foot_'+x)][:3,3] for i in ids])-off[:,0] for x in 'lr']; w=np.stack([f[nS:] for f in ft]); y=np.concatenate([w[:,:,1],w[:,:1,1]],1); zz=np.concatenate([w[:,:,2],w[:,:1,2]],1); st=0
    for k_ in range(K-nS): f=np.argmin(zz[:,k_]+zz[:,k_+1]); st+=y[f,k_+1]-y[f,k_]
    hd=dict(sex=sex,verts=int(o[-1]),tris=len(T),head=head,keys=K,stand=nS,walk=K-nS,stride=round(float(st),4),feet=[np.round(YUP(f),4).tolist() for f in ft],collar=[np.round(np.mean(q,0),4).tolist() for q in (lambda G:(lambda v:(v[v[:,1]<np.quantile(v[:,1],.12)],v[v[:,1]>np.quantile(v[:,1],.88)]))(G['start'][(G['cr']>0)&(G['cr']<(.2 if sex=='man' else .6))]))(D[WEAR[sex][1]][0][2])],marks=dict(pocket=round(float(D[WEAR[sex][1]][0][2]['hemz'])+.052,4),waist=round(float(D['jeans'][0][2]['start'][:,2].max()),4)),bones=bones,eye=np.round(YUP((J['eye_l']+J['eye_r'])/2),4).tolist(),joints={a:np.round(YUP(J[b]),5).tolist() for a,b in (('spine_03','spine_3'),('neck_01','neck'),('head','head'))},neckline=float(zn+.01),height=float((V[0][:,2]).max()))
    bufs=[('base',YUP(base).astype(np.float32).T.copy()),('aR',np.concatenate([p['aR'] for p in parts]).astype(np.float32).T.copy()),('aN',np.round(np.concatenate([p['aN'] for p in parts])*127).astype(np.int8).T.copy()),('aK',np.concatenate([p['aK'] for p in parts]).astype(np.float32).T.copy()),('index',np.diff(T.ravel().astype(np.int32),prepend=np.int32(0)).astype(np.int32)),('pos',pa),('nrm',nb_),('ao',aa)]; hd['buf']={};b=b''
    for k_,x in bufs: x=np.ascontiguousarray(x); hd['buf'][k_]=[len(b),x.size]; b+=x.tobytes(); b+=b'\0'*(-len(b)%4)
    js=json.dumps(hd).encode(); js+=b' '*(-len(js)%4); open(f'{ict.R}/out/pair_{sex}.bin.gz','wb').write(gzip.compress(np.uint32(len(js)).tobytes()+js+b,6)); print('PACKED',sex,'verts',o[-1],'tris',len(T),'keys',K,'stride',hd['stride'],'height',round(hd['height'],3),'MB',round(os.path.getsize(f'{ict.R}/out/pair_{sex}.bin.gz')/1e6,2),'parts',n)
    # what the head has to fit
    m=neck|hd_if(names,H); u,inv=np.unique(F[m[F].all(1)] if 0 else H.F[m[H.F].all(1)],return_inverse=True); np.savez(f'{ict.R}/out/neck_{sex}.npz',verts=YUP(v[u]),tris=inv.reshape(-1,3),normals=YUP(rn[u]),neck_01=YUP(J['neck']),head=YUP(J['head']),spine_03=YUP(J['spine_3']),eye_l=YUP(J['eye_l']),eye_r=YUP(J['eye_r']),height=hd['height'],rest_ground=float(dz[0]))
def hd_if(names,H): return H.W[:,[k for k,a in enumerate(names) if a.split('_')[0] in('head','jaw','eye','neck')]].sum(1)>.3
if __name__=='__main__':
    reset(); c,sex=sys.argv[1:3]
    if c=='clay': clay(sex)
    if c in('clay','targets'): targets(sex)
    if c=='drape': drape_pair(sex)
    if c=='look': look(sex)
    if c=='pack': pack(sex)

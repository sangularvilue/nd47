"""The people kit: bodies, clips and single garments that are combined in the page (src/people2/kit.js).
kit.py targets man|woman            poses for mhr_fit.py
kit.py drape man|woman garment clip   (resumes: skips what is there)
kit.py pack man|woman garment|rig
A garment is stored as bones (four weights a corner) plus what the bones do not do, a few fold shapes shared by all clips."""
import sys,os,copy; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from pair import *
CLIPS=dict(stand=8,walk=32,talk=8,pocket=4,cup=4,phone=4,cheer=8,sit=4) # keys that are fitted; the walk is draped at every second one
SOLVE=dict(CLIPS,walk=40) # our own stances as mhr_fit.py solves them; mhr_takes.py then swaps in captured ones
SEC=dict(stand=7.2,walk=1.12,talk=4.4,pocket=6.4,cup=6.0,phone=6.6,cheer=1.5,sit=6.8)
def act(n,clip,k):
    """the stance of a clip at key k of its loop, and what each hand does: 0 flat, 1 at rest, 2 round something, 3 fist"""
    K=SOLVE[clip]; q=idle(n,k*KS/K); a=2*np.pi*k/K; s,c=np.sin(a),np.cos(a); L,R=q['arm_l'],q['arm_r']; g=[1.,1.]; add=lambda key,d:q.__setitem__(key,tuple(x+y for x,y in zip(q[key],d)))
    if clip=='talk':
        s2=np.sin(2*a+.5); R.update(to=(.02+.05*s,.25+.03*s2,-.20+.045*s2+.02*c),dir=(.05+.25*s,.95,.22+.25*s2),palm=(-.75,-.1,.62+.2*s),pole=(.35,-.45,-1.)); L.update(bend=L['bend']+8); g=[1.,.6+.25*s]; add('head',(2.5*s2,0,4*s)); add('chest',(1.,0,2.5*s))
    if clip=='pocket':
        for A in (L,R): A.update(to=(-.022,(.135 if n[0]=='m' else .115)+.002*s,-.345+.003*c),dir=(-.90,-.10,-.34),palm=(0.,-1.,.10),pole=(.55,-1.,-.35),shrug=A['shrug']+2)
        g=[0.,0.]; add('head',(0,0,-8+3*s))
    if clip=='cup': R.update(to=(-.05,.245+.004*s,-.205+.006*c),dir=(-.35,.93,.16),palm=(-.90,-.38,.05),pole=(.25,-.35,-1.)); g=[1.,2.]; add('head',(2,0,7+4*s))
    if clip=='phone': R.update(to=(-.115,.235,-.135+.004*s),dir=(-.50,.52,.70),palm=(-.25,-.72,.62),pole=(.25,-.2,-1.)); g=[1.,1.7]; add('neck',(10,0,-3)); add('head',(12+1.2*s,0,-6))
    if clip=='cheer':
        u=.5-.5*c; b=.03*u
        L.update(to=(.13+.02*s,.09,.405+b),dir=(.10,.12,1.),palm=(-.35,.9,0.),pole=(1.,.35,-.2),shrug=20); R.update(to=(.08-.02*s,.13,.36+.08*u),dir=(-.02,.25-.2*u,1.),palm=(-.9,.3,0.),pole=(1.,.45,-.3),shrug=18); g=[.3,3.]; add('chest',(-5-3*u,0,3*s)); add('head',(-7,0,2*s))
    if clip=='sit':
        w=.0; q.update(shift=(w,.0),drop=.0,hips=(-9,0,2),waist=(9,0,-1),ribs=(8,0,1),chest=(6,0,1+.6*s),neck=(10,0,3),head=(-4+s,-1,9+3*c),foot_l=(.115,-.43,8),foot_r=(.135,-.37,12)); L.update(to=(-.035,.325,-.355),dir=(-.42,.90,-.12),palm=(-.1,.05,-1.),pole=(.75,-.45,-.5),shrug=-4); R.update(to=(-.03,.335,-.350),dir=(-.45,.88,-.12),palm=(-.1,.05,-1.),pole=(.75,-.45,-.5),shrug=-4); g=[.7,.7]
    return q,g
SEAT=.46 # height of a seat
def kit_targets(sex):
    n=HERO[sex]; B,H=body_w(n); J=np.array([B.J[b] for b in B.names]); c=dict(l=RELAX,r=RELAX); Ms=[];gr=[]
    for clip,K in SOLVE.items():
        for k in range(K):
            if clip=='walk': Ms.append(get_pose(B,n,'walk%.6f'%(k/K))); gr.append([1.,1.]); continue
            q,g=act(n,clip,k)
            if clip=='sit': q['drop']=B.J['thigh_l'][2]-SEAT-.085
            Ms.append(pose.stance(B.rig,B.names,q,c)[0]); gr.append(g)
    FQ,GQ=mh.base()[2],mh.base()[4]; np.savez(f'{ict.R}/cache/pair_{sex}.npz',eye=B.full[np.unique(np.r_[FQ[GQ=='joint-l-eye'].ravel(),FQ[GQ=='joint-r-eye'].ravel()])].mean(0),v=B.full,J=J,names=np.array(B.names),chin=np.asarray(B.chin),M=np.stack(Ms),clips=np.array(list(CLIPS)),count=np.array(list(SOLVE.values())),grip=np.array(gr))
def touch(sex):
    """how deep the hands go into the trunk or the legs, clip by clip, millimetres"""
    Z=np.load(f'{ict.R}/cache/mhr_{sex}.npz'); nm=[bone(str(x)) for x in Z['joints']]; n=len(Z['rest']); W=np.zeros((n,len(nm))); [np.add.at(W,(np.arange(n),np.maximum(Z['wi'][:,k],0)),Z['ww'][:,k]) for k in range(Z['wi'].shape[1])]; g=lambda ks:W[:,[k for k,a in enumerate(nm) if a.split('_')[0] in ks]].sum(1)>.6; hand=np.where(g(('hand','thumb','index','middle','ring','pinky')))[0]; arm=g(('hand','thumb','index','middle','ring','pinky','lowerarm','upperarm')); F=Z['F']; B=F[~arm[F].any(1)]; o=0; out={}
    for c,m in zip(Z['clips'],Z['count']):
        d=[]
        for k in range(0,m,2):
            v=Z['pose'][o+30+k].astype(float); t=BVHTree.FromPolygons(v.tolist(),B.tolist()); q=[t.find_nearest(v[i].tolist(),.12) for i in hand]; d.append(min([np.dot(v[i]-np.array(h[0]),np.array(h[1])) for i,h in zip(hand,q) if h[0] is not None]+[.12]))
        out[str(c)]=round(min(d)*1000); o+=30+m
    print('HANDS',sex,'clear of the body by mm',out,flush=True)
def clay_all(sex):
    """every clip on the bare body: feet, hands, elbows"""
    import cyc; from PIL import Image; Z=np.load(f'{ict.R}/cache/mhr_{sex}.npz'); row=[]; o=0
    for c,n in zip(Z['clips'],Z['count']):
        cyc.reset(); v=Z['pose'][o+30].astype(float); v=v-[0,0,v[:,2].min()]; cyc.mesh('b',v,Z['F']); im=[]
        for e in ((0,-6.2,1.3),(-4.4,-4.4,1.3)): cyc.shot(f'{ict.R}/out/_k.jpg',e,(0,0,1.02),100,(330,700)); im.append(np.asarray(Image.open(f'{ict.R}/out/_k.jpg')))
        row.append(np.concatenate(im,0)); o+=30+n
    Image.fromarray(np.concatenate(row,1)).save(f'{ict.R}/out/kclay_{sex}.jpg',quality=88)
# ---- garments: what is under them, how they are cut
K_=dict(KNIT,kbend=3.4)
KIT=dict(man=dict(
  jeans=((),lambda B,n:pants(B,n,leg=(.062,.069),length=.022,long=.026)), chino=((),lambda B,n:pants(B,n,leg=(.060,.064),length=.014,long=.022)),
  hoodie=(('jeans',),lambda B,n:upper(B,n,'flathood',ease=.007,arm=(.055,.041),long=.020,sleeve_long=.066,hem=-.045,hemfit=1.0,fit=.30,cpin=.36,stiffc=1.3,wrist=.0,fab=dict(KNIT,kbend=3.4))),
  longsleeve=(('jeans',),lambda B,n:upper(B,n,'crew',ease=.003,arm=(.050,.036),long=.0,sleeve_long=.060,hem=-.035,hemfit=1.0,fit=.12,wrist=.0,fab=dict(KNIT,kbend=2.6))),
  jersey=(('jeans','longsleeve'),lambda B,n:upper(B,n,'vee',ease=.012,arm=(.072,.080),short=.80,long=.012,sleeve_long=.02,relax=8,hem=-.085,hemrib=0,fit=.55,neck=.012,cpin=.35,fab=dict(kstretch=2500,kshear=250,kbend=2.2,mass=.30))),
  qzip=(('chino',),lambda B,n:upper(B,n,'stand',front=.065,opening=.006,zip_=True,ease=.005,arm=(.053,.039),long=.012,sleeve_long=.062,hem=-.035,hemfit=1.0,fit=.22,cpin=.4,stiffc=3,wrist=.0,fab=dict(KNIT,kbend=3.2))),
  vest=(('chino','qzip'),lambda B,n:upper(B,n,'tall',front=9,opening=.022,zip_=True,ease=.012,long=.0,hem=-.030,hemrib=0,sleeveless=True,kind='jacket',cpin=.65,stiffc=5,fit=.35,fab=dict(kbend=20.,kstretch=5000,mass=.36))),
  tee=(('jeans',),lambda B,n:upper(B,n,'crew',ease=.006,arm=(.056,.060),short=.42,long=.0,hem=-.050,hemrib=0,fit=.25,fab=dict(KNIT,kbend=2.6))),
  shirt=(('jeans',),lambda B,n:upper(B,n,'shirt',front=.022,opening=.006,ease=.010,arm=(.058,.044),long=.012,sleeve_long=.055,hem=-.060,hemrib=0,fit=.62,cpin=.72,stiffc=5,cuffrib=.92,wrist=.004,fab=dict(kbend=5.))),
  coat=(('jeans','longsleeve'),lambda B,n:upper(B,n,'shirt',front=.17,opening=.030,ease=.020,arm=(.072,.058),long=.0,sleeve_long=.036,hem=-.035,down=.36,flare=.34,hemrib=0,fit=.72,cpin=.66,stiffc=6,cuffrib=.94,wrist=.004,kind='jacket',fab=dict(kbend=34.,kstretch=8000,kcomp=.6,mass=.55))),
  djacket=(('jeans','longsleeve'),lambda B,n:upper(B,n,'shirt',front=9,opening=.012,ease=.014,arm=(.064,.050),long=.0,sleeve_long=.040,hem=-.020,hemrib=.045,hemfit=.98,fit=.55,cpin=.70,stiffc=7,cuffrib=.93,wrist=.002,kind='jacket',fab=dict(kbend=26.,kstretch=9000,mass=.5)))),
 woman=dict(
  jeans=((),lambda B,n:pants(B,n,leg=(.055,.061),length=.024,long=.026)), leggings=((),None),
  qzip=((),lambda B,n:upper(B,n,'stand',front=.065,opening=.006,zip_=True,ease=.004,arm=(.050,.037),long=.008,sleeve_long=.060,hem=-.045,hemfit=1.03,fit=.14,cpin=.4,stiffc=3,wrist=.0,fab=dict(KNIT,kbend=3.))),
  sweater=(('jeans',),lambda B,n:upper(B,n,'crew',ease=.005,arm=(.052,.040),long=.010,sleeve_long=.064,hem=-.030,hemfit=1.03,fit=.16,wrist=.0,fab=dict(KNIT,kbend=3.2))),
  djacket=(('jeans','sweater'),lambda B,n:upper(B,n,'shirt',front=9,opening=.012,ease=.014,arm=(.064,.050),long=.0,sleeve_long=.040,hem=-.020,hemrib=.045,hemfit=.98,fit=.55,cpin=.70,stiffc=7,cuffrib=.93,wrist=.002,kind='jacket',fab=dict(kbend=26.,kstretch=9000,mass=.5))),
  parka=(('jeans','sweater'),lambda B,n:upper(B,n,'flathood',front=.045,opening=.006,zip_=True,ease=.018,arm=(.070,.056),long=.0,sleeve_long=.035,hem=-.035,down=.20,flare=.42,hemrib=.0,fit=.70,cpin=.5,stiffc=2,cuffrib=.94,wrist=.004,kind='jacket',fab=dict(kbend=42.,kstretch=8000,kcomp=.6,mass=.50))),
  tee=(('jeans',),lambda B,n:upper(B,n,'crew',ease=.006,arm=(.056,.060),short=.42,long=.0,hem=-.050,hemrib=0,fit=.25,fab=dict(KNIT,kbend=2.6))),
  shirt=(('jeans',),lambda B,n:upper(B,n,'shirt',front=.022,opening=.006,ease=.010,arm=(.058,.044),long=.012,sleeve_long=.055,hem=-.060,hemrib=0,fit=.62,cpin=.72,stiffc=5,cuffrib=.92,wrist=.004,fab=dict(kbend=5.))),
  coat=(('jeans','sweater'),lambda B,n:upper(B,n,'shirt',front=.17,opening=.030,ease=.020,arm=(.072,.058),long=.0,sleeve_long=.036,hem=-.035,down=.36,flare=.34,hemrib=0,fit=.72,cpin=.66,stiffc=6,cuffrib=.94,wrist=.004,kind='jacket',fab=dict(kbend=34.,kstretch=8000,kcomp=.6,mass=.55)))))
COLLAR=('shirt','djacket','coat'); CUFF=dict(djacket=.93,parka=.94,shirt=.92,coat=.94,tee=9.); RIB=dict(shirt=.012,coat=.03,tee=.018,djacket=.045,parka=.02,vest=.02,jersey=.02)
STEP=dict(stand=(6,20),walk=(1,0),talk=(8,14),pocket=(8,14),cup=(8,14),phone=(8,14),cheer=(5,10),sit=(8,24)) # solver frames per key, frames to settle
def start_of(clip):
    o=0
    for c,n in CLIPS.items():
        if c==clip: return o,n
        o+=30+n
def track(H,clip):
    a,n=start_of(clip); st,hold=STEP[clip]; ids=list(range(a,a+30))+[a+30]*hold; mix=[(i,i,0.) for i in ids]+[(a+30+(k//st)%n,a+30+(k//st+1)%n,(k%st)/st) for k in range(1,2*n*st+1)]; last=len(mix)-1; per=n*st; keys=[last-per+k*(2 if clip=='walk' else st) for k in range(n//2 if clip=='walk' else n)]
    return [H.M[i]*(1-t)+H.M[j]*t for i,j,t in mix],(lambda k:(lambda i,j,t:H.pose[i]*(1.-t)+H.pose[j]*t)(*mix[min(k,last)])),keys,[mix[k][0] for k in keys]
def plant(H,S):
    """whoever does not walk has both soles flat on the ground and keeps them there"""
    H.M=H.M.copy(); ns=H.names; H.dz=np.zeros(len(H.M))
    for clip in CLIPS:
        a,n=start_of(clip); a+=30
        if clip!='walk':
            lo=[]
            for x,sg in (('l',1),('r',-1)):
                m=S['v'][:,0]*sg>0; f=ns.index('foot_'+x); h=H.Z['J'][f].astype(float); R=H.M[a:a+n,f,:3,:3].mean(0); t=np.arctan2(R[1,0]-R[0,1],R[0,0]+R[1,1]); c,s=np.cos(t),np.sin(t); Rz=np.array([[c,-s,0],[s,c,0],[0,0,1.]]); p=np.mean([H.M[k,f,:3,:3]@h+H.M[k,f,:3,3] for k in range(a,a+n)],0); t=p-Rz@h; lo.append((m,Rz,t,(S['v'][m]@Rz.T+t)[:,2].min(),[k for k,b in enumerate(ns) if b.endswith('_'+x) and b.split('_')[0] in('foot','ball')]))
            g=np.mean([q[3] for q in lo])
            for m,R,t,z,j in lo:
                t=t+np.array([0,0,g-z])
                for k in range(a,a+n):
                    for q in j: H.M[k,q,:3,:3]=R; H.M[k,q,:3,3]=t
        for k in range(a,a+n): H.dz[k]=pose.lbs(S['v'],S['W'],H.M[k])[:,2].min()
    return H
def hero(sex):
    H=Hero(sex); p=f'{ict.R}/cache/kit_{sex}_shoes.pkl'
    if not os.path.exists(p): S={'sneaker':shoes(H),'boot':shoes(H,'toigo_ankle_boots_'+('male' if sex=='man' else 'female'))}; pickle.dump(S,open(p,'wb'))
    H.shoe=pickle.load(open(p,'rb')); plant(H,H.shoe['sneaker']); HM[sex]=H.M; return H
def drape_kit(sex,clips):
    H=hero(sex); B=H.B; S=H.shoe['sneaker']; F4=np.c_[H.F,H.F[:,2]]; keep=np.where((H.W[:,[k for k,a in enumerate(H.names) if a.split('_')[0] in('hand','thumb','index','middle','ring','pinky','jaw','teeth','tongue','eye')]].sum(1)<.95)&~((H.rest[:,2]<H.rest[:,2].min()+.085)&(np.abs(H.rest[:,0])<.4)))[0]; side=H.side[keep]; sn=xpbd.vnorm(S['v'],S['F']); ax=np.where(S['v'][:,0]>0,1,-1)*H.Z['J'][H.names.index('foot_l')][0]; so=np.where((S['v'][:,2]<.075)&(sn[:,2]>-.3)&((((S['v'][:,0]-ax)*sn[:,0])>.004)|(sn[:,2]>.6)))[0]; A=('upperarm','lowerarm','hand','thumb','index','middle','ring','pinky'); arm=np.array([(1. if a.endswith('_l') else -1.)*(a.split('_')[0] in A) for a in H.names]); pat={}; used={h for v in KIT[sex].values() for h in v[0]}; path=lambda g,c:f'{ict.R}/cache/kit_{sex}_{g}_{c}.pkl'
    for g,(_,f) in KIT[sex].items():
        if f is None: continue
        p=f'{ict.R}/cache/kitp_{sex}_{g}.pkl'
        if not os.path.exists(p): G=f(B,g); G['dots']=B.dots; pickle.dump(G,open(p,'wb'))
        pat[g]=p
    def load(p): G=pickle.load(open(p,'rb')); return {k:(v.astype(np.float32) if k=='W' else v) for k,v in G.items() if k not in('bodyv','band','coll','rib','wear')}
    if hasattr(H.Z,'close'): H.Z=dict(J=H.Z['J'])
    import gc; H.W=None; B.W=None; H.M=H.M.astype(np.float32); gc.collect()
    for clip in clips:
        todo=[g for g in pat if not os.path.exists(path(g,clip))]
        if not todo: continue
        Ms,skin,keys,ids=track(H,clip); last=len(Ms)-1; memo={}; tr={}
        def body(t,c=memo):
            t=min(t,last)
            if t not in c: v=skin(t).astype(float); c.clear() if len(c)>3 else 0; c[t]=(v[keep],vn3(v,H.F)[keep])
            return c[t]
        def shoe(t): x=pose.lbs(S['v'],S['W'],Ms[min(t,last)]); return x[so],xpbd.vnorm(x,S['F'])[so]
        for g in pat:
            if g not in todo and not any(g in KIT[sex][h][0] for h in todo): continue
            G=load(pat[g]); me=G['W']@arm; rk=dict(rest2=pose.lbs(G['rest'],G['W'],H.M[30]).astype(float),mix=G['cap']) if 'cap' in G else {}; leg=G['kind']=='jeans'
            c=xpbd.Cloth(G['start'],G['rest'],G['F'],**rk,**{**FAB[G['kind']],**G.get('fab',{}),**(dict(kbend=3.4,kcomp=.38) if g=='jeans' else dict(kbend=2.6,kcomp=.34,mass=.38) if g=='chino' else {})}); cols=[(body,.0055,side,me)]
            if leg: cols.append((shoe,.004,None,None))
            for h in KIT[sex][g][0]: q,_t=tr[h]; cols.append(((lambda t,x=_t,q=q:(lambda x:(x,xpbd.vnorm(x,q['F'])))(x[min(t,last)].astype(float))),.0085,q['W']@arm if q['kind']!='jeans' else np.zeros(len(q['start'])),me))
            c.run(last,cols,lambda t:pose.lbs(G['start'],G['W'],Ms[min(t,last)]),G['pins'],self_r=.0055,fric=.3 if leg or G['kind']=='jacket' else .6,log=f'{sex} {clip} {g}',damp=.5,rec=True if any(g in KIT[sex][h][0] and h in todo for h in pat) else set(keys)); tr.update({g:(dict(F=G['F'],W=G['W'],kind=G['kind'],start=G['start']),c.track)} if g in used else {}); pickle.dump((ids,np.stack([c.track[t] for t in keys])),open(path(g,clip),'wb')); print('DONE',sex,clip,g,'MB',__import__('resource').getrusage(__import__('resource').RUSAGE_SELF).ru_maxrss//1024,flush=True); del c,G; gc.collect()
# ---- packing
NEAR=dict(jeans=9000,chino=9000,leggings=5200,hoodie=13000,longsleeve=9000,jersey=8500,qzip=12000,sweater=12000,vest=9000,djacket=13000,parka=14000,tee=6500,shirt=12000,coat=14000); LODS=(.27,.085)
WITH=dict(man=dict(jeans='hoodie',chino='vest',hoodie='jeans',longsleeve='jersey',jersey='jeans',qzip='vest',vest='chino',tee='djacket',shirt='jeans',coat='longsleeve',djacket='longsleeve'),woman=dict(jeans='sweater',leggings='qzip',qzip='leggings',sweater='djacket',djacket='jeans',parka='jeans',tee='djacket',shirt='jeans',coat='jeans')) # what else is worn when the shade is cast
def four(W,n=4):
    i=np.argsort(-W,1)[:,:n]; w=np.take_along_axis(W,i,1); w=w/w.sum(1,keepdims=True); q=np.round(w*255).astype(int); q[:,0]+=255-q.sum(1); return i,q
def hems(q,F,skip):
    """a cut edge runs in an even line"""
    E=np.concatenate([F[:,[k,(k+1)%4]] for k in range(4)]); E=E[E[:,0]!=E[:,1]]; u,c=np.unique(np.sort(E,1),axis=0,return_counts=True); b=u[c==1]; n=q.shape[1]; A=sp.coo_matrix((np.ones(len(b)*2),(np.r_[b[:,0],b[:,1]],np.r_[b[:,1],b[:,0]])),(n,n)).tocsr(); g=np.asarray(A.sum(1)).ravel(); on=(g>=2)&~skip; A=sp.diags(1/np.maximum(g,1))@A; return A,on
def scene(H,sex,gs,ids,first):
    """all cloth and skin of an outfit at some keys, for the shade"""
    out=[]
    for g in gs:
        G=pickle.load(open(f'{ict.R}/cache/kitp_{sex}_{g}.pkl','rb')); C=clip_keys(sex,g)[1]; out.append((C[first],G['F'])); del G
    S=H.shoe['sneaker']; out.append((np.stack([pose.lbs(S['v'],S['W'],H.M[i]) for i in ids[first]]),S['F'])); out.append((H.pose[ids[first]],np.c_[H.F,H.F[:,2]])); return out
HM={}
def clip_keys(sex,g):
    ids=[];C=[]
    for c in CLIPS:
        p=f'{ict.R}/cache/kit_{sex}_{g}_{c}.pkl'
        if not os.path.exists(p) and os.environ.get('DRAFT'): # a first look before everything is draped: the cloth goes with the bones
            G=pickle.load(open(f'{ict.R}/cache/kitp_{sex}_{g}.pkl','rb')); a=start_of(c)[0]+30; a=list(range(a,a+CLIPS[c],2 if c=='walk' else 1)); b=np.stack([pose.lbs(G['start'],G['W'],HM[sex][i]) for i in a]); print('DRAFT',g,c)
        else: a,b=pickle.load(open(p,'rb'))
        ids+=a; C.append(b)
    return np.array(ids),np.concatenate(C).astype(np.float32)
def key_ids():
    ids=[];clip=[]
    for c,n in CLIPS.items(): a=start_of(c)[0]+30; q=list(range(a,a+n,2 if c=='walk' else 1)); ids+=q; clip+=[c]*len(q)
    return np.array(ids),np.array(clip)
def shade(P,N,full,rays=20):
    """share of the sky a corner sees, keys x corners"""
    u1,u2=(np.arange(rays)+.5)/rays,(np.arange(rays)*.618034)%1; h=np.c_[np.sqrt(u1)*np.cos(2*np.pi*u2),np.sqrt(u1)*np.sin(2*np.pi*u2),np.sqrt(1-u1)]; out=[]
    for k in range(len(P)):
        vv=[];ff=[];b=0
        for C,F in full: vv.append(C[k]); ff+=[[b+int(a) for a in dict.fromkeys(f)] for f in F.tolist()]; b+=len(C[k])
        vv=np.concatenate(vv); z0=P[k][:,2].min()*0+full[-2][0][k][:,2].min(); t=BVHTree.FromPolygons(vv.tolist(),ff); q=P[k].astype(float); m=N[k].astype(float); a=np.where(np.abs(m[:,[0]])<.9,[[1.,0,0]],[[0,1.,0]]); e1=np.cross(m,a); e1/=np.linalg.norm(e1,axis=1,keepdims=True); e2=np.cross(m,e1); occ=np.zeros(len(q))
        for d in h:
            D=e1*d[0]+e2*d[1]+m*d[2]; O=q+m*.0035+D*.002
            for i in range(len(q)):
                r=t.ray_cast(O[i],D[i],.45); r=r[3] if r[0] is not None else 9
                if D[i][2]<-.05: r=min(r,max(O[i][2]-z0,0)/-D[i][2]*1.6)
                if r<.45: occ[i]+=(1-r/.45)**.5
        out.append(1-occ/rays)
    return np.stack(out)
def frames(co,clip):
    """fold weights at every frame of the bone table: the walk has twice as many frames as draped keys"""
    out=[]
    for c,n in CLIPS.items():
        x=co[clip==c]
        if c=='walk': m=len(x); f=np.fft.rfft(x,axis=0); g=np.zeros((n//2+1,x.shape[1]),complex); g[:len(f)]=f; g[len(f)-1]*=.5; x=np.fft.irfft(g*(n/m),n,axis=0)
        out.append(x)
    return np.concatenate(out)
def write(path,hd,bufs):
    import json,gzip; hd['buf']={}; b=b''; tn={'float32':'Float32Array','int16':'Int16Array','int8':'Int8Array','uint8':'Uint8Array','uint16':'Uint16Array','int32':'Int32Array'}; size={}
    for k,x in bufs: x=np.ascontiguousarray(x); hd['buf'][k]=[len(b),x.size,tn[str(x.dtype)]]; b+=x.tobytes(); size[k]=len(gzip.compress(x.tobytes(),6))//1024; b+=b'\0'*(-len(b)%4)
    js=json.dumps(hd).encode(); js+=b' '*(-len(js)%4); open(path,'wb').write(gzip.compress(np.uint32(len(js)).tobytes()+js+b,9)); return round(os.path.getsize(path)/1e6,3),size
def store(H,sex,name,p,lods,marks,full,rows,aosel,floor=0.):
    """p: part with P,N per key and W per corner. Takes the bones out and keeps the rest as a few shapes"""
    ids,clip=key_ids(); wi,wq=four(p['W']); n=len(wi); K=len(ids); M=H.M[ids]; w=wq/255.; RP=np.zeros((K,n,3),np.float32); RN=np.zeros((K,n,3),np.float32)
    for k in range(K): A=(M[k][wi]*w[...,None,None]).sum(1); I=np.linalg.inv(A[:,:3,:3]); RP[k]=np.einsum('vij,vj->vi',I,p['P'][k]-A[:,:3,3]); r=np.einsum('vij,vj->vi',I,p['N'][k]); RN[k]=r/np.maximum(np.linalg.norm(r,axis=1,keepdims=True),1e-9)
    # near corners together: smaller differences, and quicker to read for the graphics card
    b0=RP.mean(0); q=((b0-b0.min(0))/.02).astype(int); o=np.lexsort((q[:,0],q[:,1],q[:,2]//2)); inv=np.empty(n,int); inv[o]=np.arange(n); RP,RN,wi,wq=RP[:,o],RN[:,o],wi[o],wq[o]; aR,aN,aK=p['aR'][o],p['aN'][o],p['aK'][o]; lods=[inv[T] for T in lods]; Pq,Nq=p['P'][:,o],p['N'][:,o]
    nb=RN.mean(0); nb/=np.maximum(np.linalg.norm(nb,axis=1,keepdims=True),1e-9); b0=RP.mean(0); lam=.012; X=np.concatenate([(RP-b0).reshape(K,-1),((RN-nb)*lam).reshape(K,-1)],1).astype(np.float64); wt=np.where(clip=='walk',1.,.8)[:,None]; U,s_,V=np.linalg.svd(X*wt,full_matrices=False); U=U/wt; best=None
    for m in range(4,33 if name in('djacket','parka','coat','vest') else 25,4):
        Y=(U[:,:m]*s_[:m])@V[:m]; e=np.linalg.norm((X-Y)[:,:3*n].reshape(K,n,3),axis=-1)*1000; rm,p99=float(np.sqrt((e**2).mean())),float(np.percentile(e,99)); en=float(np.sqrt((((X-Y)[:,3*n:]/lam)**2).reshape(K,n,3).sum(-1).mean())); best=(m,rm,p99,en)
        if rm<1.25 and p99<4.6 or m==16 and name in('skin','sneaker','boot','neck'): break
    m=best[0]; C=U[:,:m]*s_[:m]; V=V[:m]; sc=np.abs(C).max(0); C=C/sc; V=V*sc[:,None]; vp=V[:,:3*n].reshape(m,n,3); vn_=V[:,3*n:].reshape(m,n,3)/lam; st=np.maximum(np.abs(vp).reshape(m,-1).max(1)/127,.0006); sn=np.maximum(np.abs(vn_).reshape(m,-1).max(1)/127,.045); qp=np.round(vp/st[:,None,None]).astype(np.int8); qn=np.round(vn_/sn[:,None,None]).astype(np.int8)
    A=shade(Pq[aosel],Nq[aosel]*(p['flip'][o][:,None] if 'flip' in p else 1.),full); A=np.maximum(A,max(floor,.42)); Am=A.mean(0); D=C[aosel]; G=np.linalg.solve(D.T@D+.35*np.eye(m),D.T@(A-Am)); sa=max(np.abs(G).max()/127,.02); qa=np.round(G/sa).astype(np.int8); co=frames(C,clip); y=lambda v:np.stack([v[...,0],v[...,2],-v[...,1]],-1)
    d8=lambda a:np.diff(a.astype(np.int16),axis=-1,prepend=0).astype(np.int8); d16=lambda a:np.diff(a.astype(np.int32),axis=-1,prepend=0).astype(np.int16); bufs=[('base',d16(np.round(y(b0)*1e4).T)),('nrm',d8(np.clip(np.round(y(nb)*127),-127,127).T)),('ao',d8(np.round(np.clip(Am,0,1)*127)[None])),('bi',wi.astype(np.uint8).T.copy()),('bw',d8(wq.T.astype(np.int16))),('aR',d16(np.round(aR*8192).T)),('aN',d8(np.round(aN*127).T)),('aK',d16(np.round(np.clip(aK,-3.9,9)*3500).T)),('fp',d8(y(qp).transpose(0,2,1)) if 0 else d8(np.stack([qp[...,0],qp[...,2],-qp[...,1]],1))),('fn',d8(np.stack([qn[...,0],qn[...,2],-qn[...,1]],1))),('fa',d8(qa)),('co',co.astype(np.float32).T.copy())]
    for i,T in enumerate(lods): bufs.append((f'ix{i}',np.diff(T.ravel().astype(np.int32),prepend=np.int32(0)).astype(np.int32)))
    mb,size=write(f'{ict.R}/out/kit_{sex}_{name}.bin.gz',dict(sex=sex,name=name,verts=n,shapes=m,sp=st.tolist(),sn=sn.tolist(),sa=float(sa),tris=[len(T) for T in lods],frames=len(co),marks=marks),bufs); print('PACKED',sex,name,'verts',n,'tris',[len(T) for T in lods],'shapes',m,'rms mm',round(best[1],2),'p99 mm',round(best[2],2),'normal rms',round(best[3],3),'MB',mb,'KB',{k:v for k,v in size.items() if v>8},flush=True)
FOLDS=dict(hoodie=1.,qzip=.8,longsleeve=.7,sweater=.85,jersey=.6,djacket=.6,parka=.7,jeans=1.,chino=.9,shirt=.8,coat=.6,tee=.7)
def fold_field(g,G,R0,s,lab,J,leg):
    """soft ridges, each running part of the way round, metres outwards"""
    rg=np.random.default_rng(len(g)*7+ord(g[0])); up=np.zeros(len(R0)); wrap=lambda a:(a+np.pi)%(2*np.pi)-np.pi
    def ridge(t,a,t0,a0,wide,slope,span,h): # t: metres along the limb, a: angle round it
        d=wrap(a-a0); x=(t-t0-slope*d-.006*np.sin(3*d+t0*90))/wide; f=np.where(x<0,np.exp(-x*x*.8),np.exp(-x*x*2.2)); return h*f*np.exp(-(d/span)**4)
    if leg:
        z=R0[:,2]-R0[:,2].min(); kn=J['calf_l'][2]-R0[:,2].min(); cr=J['thigh_l'][2]-.09-R0[:,2].min()
        for sg in(1,-1):
            m=R0[:,0]*sg>0; cx=np.interp(R0[:,2],[J['foot_l'][2],J['calf_l'][2],J['thigh_l'][2]],[J['foot_l'][0],J['calf_l'][0],J['thigh_l'][0]])*sg; cy=np.interp(R0[:,2],[J['foot_l'][2],J['calf_l'][2],J['thigh_l'][2]],[J['foot_l'][1],J['calf_l'][1],J['thigh_l'][1]]); a=np.arctan2((R0[:,0]-cx)*sg,-(R0[:,1]-cy)); q=np.zeros(len(R0)) # 0 in front, half a turn behind
            for t0,h in((.055,.0050),(.105,.0042),(.165,.0030)): q=np.maximum(q,ridge(z,a,t0+rg.normal()*.006,rg.uniform(-.9,.9),.016,rg.uniform(-.018,.018),rg.uniform(1.3,2.2),h)); q=np.maximum(q,ridge(z,a,t0+.02,np.pi+rg.uniform(-.7,.7),.014,rg.uniform(-.02,.02),1.2,h*.7))
            for i in range(5): q=np.maximum(q,ridge(z,a,kn-.075+.042*i,np.pi+rg.uniform(-.5,.5),.014,rg.uniform(-.03,.03),rg.uniform(.9,1.5),.0050))
            for i in range(3): q=np.maximum(q,ridge(z,a,kn-.06+.06*i,rg.uniform(-.4,.4),.018,rg.uniform(-.03,.03),.9,.0028))
            for i in range(4): q=np.maximum(q,ridge(z,a,cr-.03+.028*i,-.8,.010,.030+.006*i,.75,.0036))
            for i in range(5): q=np.maximum(q,ridge(z,a,cr-.06-.055*i,(-.5,.7,-.1,1.6,-1.4)[i],.017,(.055,-.045,.04,-.05,.05)[i],.85,.0044)) # the thigh: long slanting pulls from crotch and hip
            for i in range(3): q=np.maximum(q,ridge(z,a,cr-.02-.045*i,np.pi+rg.uniform(-.4,.4),.015,rg.uniform(-.03,.03),1.0,.0050)) # under the seat
            up=np.where(m,q,up)
        return up*ss(.0,.03,z)
    if s is not None:
        LA=np.linalg.norm(J['hand_l']-J['upperarm_l']); end=CUFF.get(g,.915) if g not in('jersey','tee') else 0
        for l,x,sg in((1,'l',1),(2,'r',-1)):
            m=lab==l; d=J['hand_'+x]-J['upperarm_'+x]; d=d/np.linalg.norm(d); e1=np.cross(d,[0,1.,0]); e1/=np.linalg.norm(e1); e2=np.cross(d,e1); o=R0-J['upperarm_'+x]; a=np.arctan2(o@e2,(o@e1)*sg); t=s*LA; q=np.zeros(len(R0)); el=.52*LA
            if end:
                for i in range(5): q=np.maximum(q,ridge(t,a,end*LA-.014-.030*i,rg.uniform(-3,3),.013,rg.uniform(-.022,.022),rg.uniform(1.4,2.4),(.0062,.0062,.0052,.0040,.0030)[i]))
                for i in range(7): q=np.maximum(q,ridge(t,a,el-.085+.028*i,rg.uniform(-3,3),.013,rg.uniform(-.035,.035),rg.uniform(.9,1.6),.0052))
                for i in range(3): q=np.maximum(q,ridge(t,a,.10+.045*i,rg.uniform(-3,3),.018,rg.uniform(-.04,.04),1.1,.0030))
                q=q*(1-ss(-.012,.0,t-end*LA))
            up=np.where(m,q,up)
    tr=(lab!=1)&(lab!=2)&(lab!=4)
    if g not in('qzip','longsleeve'):
        h=R0[:,2]-(float(G['hemz'])+RIB.get(g,.05)); a=np.arctan2(R0[:,0]/1.4,-R0[:,1]); q=np.zeros(len(R0)); r=.16
        for i in range(14): q=np.maximum(q,ridge(h*1.,a,.016+.0135*i*(1 if i%2 else .8),rg.uniform(-3.1,3.1),.013,rg.uniform(-.02,.02),rg.uniform(.45,.9),.0068*(1-i/20)))
        for sg in(1,-1):
            for i in range(4): q=np.maximum(q,ridge(R0[:,2],a,J['upperarm_l'][2]-.13-.05*i,sg*(1.25-.05*i),.014,sg*(.10+.03*i),.55,.0042))
        up=np.where(tr,q*ss(.0,.012,h)*(1-ss(-.05,.0,R0[:,2]-J['upperarm_l'][2])),up)
    return up
def ss(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def pack_garment(sex,g):
    H=hero(sex); B=H.B; ids,clip=key_ids(); J=dict(zip(H.names,H.Z['J'].astype(float))); dz=H.dz[ids]; aosel=np.array([int(np.where(clip==c)[0][0]+k) for c,k in (('stand',0),('stand',4),('walk',0),('walk',5),('walk',10),('walk',15),('talk',2),('pocket',0),('cup',0),('phone',0),('cheer',0),('cheer',4),('sit',0))])
    off=np.stack([dz*0,dz*0,dz],1)[:,None].astype(np.float32)
    def done(name,p,lods,marks,floor=0.,gs=None): full=scene(H,sex,gs if gs is not None else [],ids,aosel); store(H,sex,name,p,lods,marks,full,None,aosel,floor)
    if g=='skin': # hands, forearms, socks
        V=H.pose[ids]; F=H.F; v=H.rest; names=H.names; N=np.stack([vn3(x.astype(float),F) for x in V]).astype(np.float32); arm=H.W[:,[k for k,a in enumerate(names) if a.split('_')[0] in('lowerarm','hand','thumb','index','middle','ring','pinky')]].sum(1)>.6; tt=np.zeros(len(v))
        for x in 'lr': d=J['hand_'+x]-J['lowerarm_'+x]; m=(v[:,0]>0)==(x=='l'); tt=np.where(m&arm,((v-J['lowerarm_'+x])@d)/(d@d),tt)
        leg=np.abs(v[:,0])<.4; z0=v[:,2].min(); shaft=leg&~arm&(v[:,2]>z0+.085)&(v[:,2]<z0+.30); rn=vn3(v,F); kk=np.zeros((len(v),4)); kk[:,1]=9; red=np.zeros(len(v))
        for x,sg in (('l',1),('r',-1)):
            w=J['hand_'+x]; a,b=[J[f'{f}_1_{x}'] for f in('index','pinky')]; dn=np.cross(a-w,b-w); dn/=np.linalg.norm(dn); dn*=np.sign(dn@np.array([sg,0,.6])); out_=(a-b)/np.linalg.norm(a-b)
            for f in('thumb','index','middle','ring','pinky'):
                p0,p1=J[f'{f}_3_{x}'],J[f'{f}_null_{x}']; d=p1-p0; Ln=np.linalg.norm(d); d/=Ln; up_=dn if f!='thumb' else dn*.55+out_*.8; up_=up_-(up_@d)*d; up_/=np.linalg.norm(up_); sd=np.cross(d,up_); fi=H.W[:,[k for k,a_ in enumerate(names) if a_ in(f'{f}_3_{x}',f'{f}_null_{x}')]].sum(1)>.5; o=v-p0; t=(o@d)/((o@d)[fi].max() if fi.any() else Ln); hw=np.abs(o@sd)[fi].max() if fi.any() else .008; m=fi&(rn@up_>.05); kk[m,1]=(o@sd)[m]/hw; kk[m,3]=t[m]; red=np.maximum(red,fi*np.clip(t,0,1)*.8)
                for q in ((f'{f}_1_{x}',.011),(f'{f}_2_{x}',.008)): red=np.maximum(red,np.exp(-(np.linalg.norm(v-J[q[0]]-dn*.006,axis=1)/q[1])**2)*np.clip(rn@dn,0,1))
        kk[:,2]=red; hand=tt>.80; P=[];
        def cut(sel,kid,shr):
            FF=F[sel[F].all(1)]; u,inv=np.unique(FF,return_inverse=True); k=kk[u].copy(); k[:,0]=kid; return part(V[:,u]-N[:,u]*shr,N[:,u],inv.reshape(-1,3),v[u],rn[u],k)|dict(W=H.W[u],u=u)
        a,b=cut(hand,0,0.),cut(shaft,8,.001); n=a['P'].shape[1]; p=dict(P=np.concatenate([a['P'],b['P']],1),N=np.concatenate([a['N'],b['N']],1),aR=np.concatenate([a['aR'],b['aR']]),aN=np.concatenate([a['aN'],b['aN']]),aK=np.concatenate([a['aK'],b['aK']]),W=np.concatenate([a['W'],b['W']])); T0=np.concatenate([a['T'],b['T']+n]); lods=[T0]
        for r in LODS: u,T=thin(p['P'][0].astype(float),T0,2*int(len(T0)*r*.55),p['aR']); lods.append(u[T])
        return done('skin',p,lods,{},gs=[WITH[sex]['jeans'],'jeans'])
    if g=='neck': # throat, nape and upper chest, up into the head's own neck
        v=H.rest; F=H.F; ez=(J['eye_l'][2]+J['eye_r'][2])/2; arm=H.W[:,[k for k,a in enumerate(H.names) if a.split('_')[0] in('lowerarm','upperarm','hand')]].sum(1)>.3; sel=~arm&(v[:,2]>ez-.36)&(v[:,2]<ez-.115)&(np.abs(v[:,0])<.13); V=H.pose[ids]; N=np.stack([vn3(x.astype(float),F) for x in V]).astype(np.float32); FF=F[sel[F].all(1)]; u,inv=np.unique(FF,return_inverse=True); T=inv.reshape(-1,3); k=np.zeros((len(u),4)); k[:,0]=6; k[:,1]=9; k[:,2]=.15; p=part(V[:,u]-N[:,u]*(.0008+.0075*(1-ss(ez-.29,ez-.225,v[u][:,2]))[:,None]),N[:,u],T,v[u],vn3(v,F)[u],k)|dict(W=H.W[u]); lods=[T]
        for r in LODS: a,b=thin(p['P'][0].astype(float),T,2*int(len(T)*r),v[u]); lods.append(a[b])
        return done(g,p,lods,{},gs=[WITH[sex]['jeans'],'jeans'])
    if g=='scarf': # two turns round the neck and an end down the chest, lying on the pullover
        from scipy.spatial import cKDTree
        base='sweater' if sex=='woman' else 'longsleeve'; G=pickle.load(open(f'{ict.R}/cache/kitp_{sex}_{base}.pkl','rb')); C=clip_keys(sex,base)[1]; R0=G['start']; tr=cKDTree(R0); nk=J['neck']; rg=np.random.default_rng(5); PP=[];TT=[];KK=[];o=0
        def tube(path,wide,thick,m,closed,up): # section: a soft flat roll with long folds
            nonlocal o
            n_=len(path); tn=np.gradient(path,axis=0) if not closed else np.roll(path,-1,0)-np.roll(path,1,0); tn/=np.linalg.norm(tn,axis=1)[:,None]; out_=np.cross(tn,up); out_/=np.linalg.norm(out_,axis=1)[:,None]; hi=np.cross(out_,tn); th=np.arange(m)/m*2*np.pi; ph=np.arange(n_)/n_*2*np.pi
            fold=1+.16*np.sin(5*th[None]+1.6*np.sin(2*ph)[:,None]+.7)+.09*np.sin(9*th[None]-2*np.sin(3*ph)[:,None]); q=path[:,None]+(np.cos(th)[None]*fold*np.asarray(thick)[:,None])[...,None]*out_[:,None]+(np.sin(th)[None]*fold*np.asarray(wide)[:,None])[...,None]*hi[:,None]
            s_=np.r_[0,np.cumsum(np.linalg.norm(np.diff(path,axis=0),axis=1))]; i,j=np.meshgrid(np.arange(n_ if closed else n_-1),np.arange(m),indexing='ij'); a=i*m+j; b=i*m+(j+1)%m; c=((i+1)%n_)*m+(j+1)%m; d=((i+1)%n_)*m+j; T=np.concatenate([np.stack([a,b,c],-1).reshape(-1,3),np.stack([a,c,d],-1).reshape(-1,3)])
            if not closed: # shut the ends
                for e,f in((0,1),((n_-1)*m,-1)): T=np.concatenate([T,[[e,e+k+1,e+k][::f] for k in range(1,m-1)]])
            v=q.reshape(-1,3); vol=np.einsum('ij,ij->i',v[T[:,0]]-v.mean(0),np.cross(v[T[:,1]]-v.mean(0),v[T[:,2]]-v.mean(0))).sum(); T=T if vol>0 else T[:,::-1]
            k=np.zeros((len(v),4)); k[:,0]=1; k[:,1]=np.repeat(s_,m); k[:,2]=np.tile(np.sin(th),n_)*np.repeat(wide,m); PP.append(v);TT.append(T+o);KK.append(k); o+=len(v)
        f=np.arange(72)/72*2*np.pi; fr=(1-np.cos(f))/2 # 0 at the nape, 1 in front
        for lo,r,w_,t_,ph in((.034,.074,.034,.017,.0),(.004,.092,.036,.018,.8)):
            c=np.stack([np.sin(f)*(r+.004),nk[1]+.012-(-np.cos(f)+0)*0+np.cos(f)*(r+.002)-fr*.012,nk[2]+lo+.030*(1-fr)-.030*fr+.006*np.sin(2*f+ph)],1); tube(c,np.full(72,w_)*(1+.12*np.sin(3*f+ph)),np.full(72,t_)*(1+.15*np.sin(2*f+ph)),20,True,np.array([0,0,1.]))
        z=np.linspace(nk[2]-.030,nk[2]-.36,34); x=.030+.030*np.linspace(0,1,34)+.004*np.sin(np.arange(34)*.5); fm=(R0[:,1]<nk[1])&(np.abs(R0[:,0])<.14); q2=cKDTree(R0[fm][:,[0,2]]); y=np.array([R0[fm][q2.query([a,b],6)[1]][:,1].min() for a,b in zip(x,z)]); y=np.convolve(np.pad(y,3,'edge'),np.ones(7)/7,'valid')-.014; y[:4]-=np.array([.024,.016,.009,.004]); tube(np.stack([x,y,z],1),np.linspace(.040,.062,34),np.linspace(.015,.008,34),18,False,np.array([1.,0,0]))
        v=np.concatenate(PP); T=np.concatenate(TT); k=np.concatenate(KK); d,nn=tr.query(v,8); w=1/(d+.01)**2; w/=w.sum(1,keepdims=True); W=np.einsum('ij,ijk->ik',w,G['W'][nn]); a=.45*ss(-.05,.05,v[:,2]-nk[2])[:,None]; W=W*(1-a); W[:,H.names.index('neck')]+=a[:,0]
        P=[]
        for k_ in range(len(C)): b=pose.lbs(R0,G['W'],H.M[ids[k_]]); e=C[k_]-b; P.append(pose.lbs(v,W,H.M[ids[k_]])+np.einsum('ij,ijk->ik',w,e[nn])*(1-a))
        P=np.stack(P).astype(np.float32); N=np.stack([vn3(x.astype(float),T) for x in P]).astype(np.float32); p=part(P,N,T,v,vn3(v,T),k)|dict(W=W); lods=[T]
        for r in(.4,.15): a_,b_=thin(P[0].astype(float),T,2*int(len(T)*r),v); lods.append(a_[b_])
        return done(g,p,lods,{},gs=[base])
    if g in('sneaker','boot'):
        S=H.shoe[g]; F=S['F'];FT=S['T']; k=F.astype(np.int64)*100000+FT; uq,inv=np.unique(k,return_inverse=True); vi,ti=uq//100000,uq%100000; q=inv.reshape(-1,4); T=np.concatenate([q[:,[0,1,2]],q[:,[0,2,3]]]); T=T[(T[:,0]!=T[:,1])&(T[:,1]!=T[:,2])&(T[:,0]!=T[:,2])]; SV=np.stack([pose.lbs(S['v'],S['W'],H.M[i]) for i in ids]).astype(np.float32); N=np.stack([xpbd.vnorm(c,F) for c in SV]).astype(np.float32); a=np.zeros((len(vi),4)); a[:,0]=5; a[:,1]=S['v'][vi][:,2]-S['v'][:,2].min(); uv=S['vt'][ti]; p=part(SV[:,vi],N[:,vi],T,np.c_[uv,uv[:,0]*0] if g=='sneaker' else S['v'][vi],xpbd.vnorm(S['v'],F)[vi],a)|dict(W=S['W'][vi]); lods=[T]
        for r in LODS: u,T1=thin(S['v'][vi].astype(float),T,2*int(len(T)*r*1.1),S['v'][vi]); lods.append(u[T1])
        return done(g,p,lods,{},floor=.5,gs=['jeans'] if g=='sneaker' else [])
    if g=='leggings': # the skin itself, a little above it
        v=H.rest; F=H.F; z0=v[:,2].min(); nm=H.names; arm=H.W[:,[k for k,a in enumerate(nm) if a.split('_')[0] in('lowerarm','upperarm','hand','clavicle','thumb','index','middle','ring','pinky')]].sum(1)>.05; sel=~arm&(v[:,2]>z0+.095)&(v[:,2]<J['pelvis'][2]+.13); V=H.pose[ids]; N=np.stack([vn3(x.astype(float),F) for x in V]).astype(np.float32); FF=F[sel[F].all(1)]; u,inv=np.unique(FF,return_inverse=True); T=inv.reshape(-1,3); C=V[:,u]+N[:,u]*.0028; N=N[:,u]; R=v[u]; bn=vn3(v,F)[u]; k=np.zeros((len(u),4)); k[:,0]=4; k[:,1]=R[:,2]-R[:,2].min(); k[:,3]=R[:,1]-np.interp(R[:,2],[J['foot_l'][2],J['calf_l'][2],J['thigh_l'][2]],[J['foot_l'][1],J['calf_l'][1],J['thigh_l'][1]]); pp=part(C,N,T,R,bn,k)|dict(src=np.arange(len(u))); p=lip(pp); p['W']=H.W[u][p['src']]; lods=[p['T']]
        for r in LODS: a,b=thin(C[0].astype(float),T,2*int(NEAR[g]*r*1.2),R); lods.append(a[b])
        return done(g,p,lods,dict(waist=float(R[:,2].max()),crotch=float(J['thigh_l'][2]-.09),knee=float(J['calf_l'][2])),gs=['qzip'])
    G=pickle.load(open(f'{ict.R}/cache/kitp_{sex}_{g}.pkl','rb')); _,C=clip_keys(sex,g); F=G['F']; nv=len(G['start']); L=lap([list(f) for f in F],nv); leg=G['kind']=='jeans'; wd=np.zeros(nv)
    for q,rr in (G.get('dots') or B.dots): wd=np.maximum(wd,np.clip((rr+.045-np.linalg.norm(G['start']-np.array(q),axis=1))/.035,0,1)*(not leg))
    E=xpbd.edges_of(F); l0=np.linalg.norm(G['rest'][E[:,0]]-G['rest'][E[:,1]],axis=1)+.004; far=0; skip=np.zeros(nv,bool)
    if G.get('zipd'): skip[np.concatenate([np.asarray(z) for z in G['zipd']])]=1
    HA,on=hems(C,F,skip); onb=on.astype(float); SV=None
    if leg: S=H.shoe['sneaker']; sf=[tuple(dict.fromkeys(int(a) for a in f)) for f in S['F']]; zz=G['start'][:,2]-G['start'][:,2].min(); lo=np.where(zz<.21)[0]
    col=(np.asarray(G['cr'])>0)&(g in COLLAR) if not leg else np.zeros(nv,bool) # a turned collar keeps the shape it was cut in and only follows the neckline: opened up like a slit it would fall to pieces
    turned=col&(np.asarray(G['cr'])>.45) if col.any() else col
    if g in COLLAR: la_=np.asarray(G['lab']); s0_=np.asarray(G['s'],float); a_=J['hand_l']-J['lowerarm_l']; a_=a_/np.linalg.norm(a_); e_=(G['start']*np.where(G['start'][:,:1]>0,1,-1)**np.array([1,0,0])-J['hand_l'])@a_; cuf=((la_==1)|(la_==2))&(s0_>.5)&(e_>-.20); col=col|cuf; cu=np.where(cuf)[0]; way=np.where(cuf,1-ss(0,.16,e_+.20),1.)[:,None] # and so does a cuff: a clean tube round the wrist instead of a heap
    for k_ in range(len(C)):
        q=C[k_].astype(float)
        if col.any():
            if k_==0:
                hv=H.W[:,[k for k,a in enumerate(H.names) if a.split('_')[0] in('lowerarm','hand','thumb')]].sum(1)>.5; HF=H.F[hv[H.F].all(1)].tolist()
            b=pose.lbs(G['start'],G['W'],H.M[ids[k_]]); d=q-b; d[col]=0
            own=(~col).astype(float); d=d*own[:,None]
            for _ in range(400): m_=L@d; w_=L@own; d=np.where(col[:,None],m_/np.maximum(w_,1e-6)[:,None]*(w_>1e-6)[:,None],d); own=np.where(col,(w_>1e-6)*1.,own)
            d=d*np.where(col[:,None],way,1.) # cloth that slid down over the hand goes back up the arm
            q=np.where(col[:,None],b+d,q); fo=[f for f in(tuple(dict.fromkeys(int(a) for a in f)) for f in F) if not any(np.asarray(G['cr'])[list(f)]>.43)]; mv=np.zeros_like(q); t=BVHTree.FromPolygons(q.tolist(),fo)
            for x_ in np.where(turned)[0]: # the turned part lies on the shoulders, not in them
                h=t.find_nearest(q[x_].tolist(),.06)
                if h[0] is not None: n_=np.array(h[1]); mv[x_]=n_*np.clip(.005-(q[x_]-np.array(h[0]))@n_,0,.035)
            for _ in range(4): a=L@mv; mv=np.where((np.linalg.norm(mv,axis=1)>=np.linalg.norm(a,axis=1))[:,None],mv,a)*turned[:,None]
            for _ in range(5): mv=(.5*mv+.5*(L@mv))*turned[:,None]
            q=q+mv; mv=np.zeros_like(q); t=BVHTree.FromPolygons(H.pose[ids[k_]].astype(float).tolist(),HF); on_=np.zeros(nv,bool); on_[cu]=1
            for x_ in cu:
                h=t.find_nearest(q[x_].tolist(),.06)
                if h[0] is not None: n_=np.array(h[1]); mv[x_]=n_*np.clip(.008-(q[x_]-np.array(h[0]))@n_,0,.03)
            for _ in range(4): a=L@mv; mv=np.where((np.linalg.norm(mv,axis=1)>=np.linalg.norm(a,axis=1))[:,None],mv,a)
            for _ in range(5): mv=.5*mv+.5*(L@mv)
            q=q+mv*on_[:,None]
        for _ in range(60):
            bad=np.zeros(nv,bool); e=np.linalg.norm(q[E[:,0]]-q[E[:,1]],axis=1)>2.2*l0; bad[E[e].ravel()]=1
            bad&=~col
            if not bad.any(): break
            far+=1; q[bad]=.3*q[bad]+.7*(L@q)[bad]
        for _ in range(60): q+=(.8*wd)[:,None]*(L@q-q)
        for _ in range(14): # cloth folded onto itself inside an elbow or under an arm would show as a black slit: opened until it faces out again
            nn=xpbd.vnorm(q,F); a=nn
            for _ in range(6): a=.3*a+.7*(L@a)
            bad=((nn*a).sum(1)<.62*np.linalg.norm(a,axis=1)).astype(float)*~col
            if not bad.any(): break
            for _ in range(3): bad=np.maximum(bad,.75*(L@bad>.05))*~col
            q+=(.7*bad)[:,None]*(L@q-q)
        z=q.copy()
        if leg: # the last centimetres hang as a smooth tube: no crumpled edge on the shoe
            low=1-ss(.05,.16,zz)
            for _ in range(80): z=np.where(on[:,None],.5*z+.5*(HA@z),z+(.6*low)[:,None]*(L@z-z))
            q=z.copy()
        for _ in range(24): z=np.where(on[:,None],.5*z+.5*(HA@z),z)
        d=z-q
        for _ in range(10): d=np.where(on[:,None],z-q,.92*(L@d))
        q+=d
        if leg:
            sv=pose.lbs(S['v'],S['W'],H.M[ids[k_]]); t=BVHTree.FromPolygons(sv.tolist(),sf); mv=np.zeros_like(q)
            for x_ in lo:
                h=t.find_nearest(q[x_].tolist(),.05)
                if h[0] is not None:
                    n_=np.array([h[1][0],h[1][1],0.]); ln=np.linalg.norm(n_); e=np.dot(q[x_]-np.array(h[0]),np.array(h[1]))
                    if ln>.35 and e<.008: mv[x_]=n_/ln*min(.008-e,.035)
            for _ in range(5): mv=np.where(np.linalg.norm(mv,axis=1,keepdims=True)>np.linalg.norm(L@mv,axis=1,keepdims=True),mv,L@mv)
            for _ in range(8): mv=.4*mv+.6*(L@mv)
            q+=mv; q[:,2]=np.maximum(q[:,2],dz[k_]+.004)
        C[k_]=q
    R0=G['start']; sl=G['lab'][:] if not leg else np.zeros(nv); s_=np.asarray(G['s'],float) if not leg and not G['sleeveless'] else None
    if g in('hoodie','qzip','longsleeve','sweater','parka'): # a cuff sits on the wrist
        cf=CUFF.get(g,.915); LA=np.linalg.norm(J['hand_l']-J['upperarm_l']); w=np.where((sl==1)|(sl==2),ss(-.045,.0,(s_-cf)*LA),0.); idx=np.where(w>0)[0]; armv=H.W[:,[k for k,a in enumerate(H.names) if a.split('_')[0] in('lowerarm','hand','thumb','index','middle','ring','pinky')]].sum(1)>.5; FA=H.F[armv[H.F].all(1)].tolist()
        for k_ in range(len(C)):
            q=C[k_].astype(float); t=BVHTree.FromPolygons(H.pose[ids[k_]].astype(float).tolist(),FA)
            for x_ in idx:
                h=t.find_nearest(q[x_].tolist(),.09)
                if h[0] is None: continue
                a,n_=np.array(h[0]),np.array(h[1]); d=(q[x_]-a)@n_; q[x_]-=n_*w[x_]*max(0.,d-dict(sweater=.0085,shirt=.0085,djacket=.013,coat=.015,parka=.015).get(g,.0045))
            for _ in range(4 if g not in COLLAR else 30): q+=(.5*w)[:,None]*(L@q-q)
            C[k_]=q
    if g in FOLDS: # what gravity and wear leave in cloth: rings pushed up over cuff and shoe, folds across elbow and knee, a roll above the hem band
        up=fold_field(g,G,R0,s_,sl,J,leg)*FOLDS[g]
        for k_ in range(len(C)): nn=xpbd.vnorm(C[k_].astype(float),F); C[k_]+=(nn*up[:,None]).astype(np.float32)
    if g=='hoodie': # hands in the pouch: its front lies over them, open at the slanted sides
        y=R0[:,2]-(float(G['hemz'])+.052); hw=.150-.052*ss(.075,.185,y); inside=(G['lab'][:]!=1)&(G['lab'][:]!=2)&(G['lab'][:]!=4)&(R0[:,1]<0)&(np.abs(R0[:,0])<hw)&(y>0)&(y<.185); hv=np.where(H.W[:,[k for k,a in enumerate(H.names) if a.split('_')[0] in('hand','thumb','index','middle','ring','pinky')]].sum(1)>.5)[0]
        for k_ in np.where(clip=='pocket')[0]:
            q=C[k_].astype(float); nn=xpbd.vnorm(q,F); h=H.pose[ids[k_]][hv].astype(float); h=h-[0,0,0]; up=np.zeros(nv)
            for _ in range(8): nn=.4*nn+.6*(L@nn)
            for x_ in np.where(inside)[0]:
                n_=nn[x_]/np.linalg.norm(nn[x_]); d=h-q[x_]; t=d@n_; m=np.linalg.norm(d-t[:,None]*n_,axis=1)<.012
                if m.any(): up[x_]=np.clip(t[m].max()+.006,0,.09)
            top=up.copy()
            for _ in range(30): up=np.where(inside,np.maximum(.3*up+.7*(L@up),top),0)
            C[k_]=(q+nn/np.linalg.norm(nn,axis=1,keepdims=True)*up[:,None]).astype(np.float32); print('pouch',k_,'out by mm',round(up.max()*1000),flush=True)
    if g=='vest': # quilted channels
        zq=R0[:,2]-R0[:,2].min(); edge=np.ones(nv)
        for _ in range(8): edge=np.where(on|skip,0,.5*edge+.5*(L@edge))
        puff=(.011*np.abs(np.sin(np.pi*zq/.072))**.55-.003)*np.clip(edge*1.6,0,1)*(G['cr']<=0)
        for k_ in range(len(C)): C[k_]+=(xpbd.vnorm(C[k_].astype(float),F)*puff[:,None]).astype(np.float32)
    N=np.stack([xpbd.vnorm(c.astype(float),F) for c in C]).astype(np.float32); u,T=thin(C[0].astype(float),F,NEAR[g],G['start']); n=len(u); R=R0[u]; bn=xpbd.vnorm(R0,F)[u]
    if leg: lab=np.zeros(n,int)
    else: l=G['lab'][u]; lab=np.where(l==1,1,np.where(l==2,2,np.where((l==4)&(g!='jersey'),3,0)))
    i,l,Ts=split(T,lab,n); aR=R[i].copy(); aN=bn[i].copy(); k=np.zeros((len(i),4)); mk={}
    if leg:
        k[:,0]=4; k[:,1]=np.clip(R[i][:,2]-R0[:,2].min(),0,2); k[:,2]=G['wear'][u][i]; Ax=np.array([J['foot_l'],J['calf_l'],J['thigh_l']]); k[:,3]=R[i][:,1]-np.interp(R[i][:,2],Ax[:,2],Ax[:,1]); mk=dict(waist=float(R0[:,2].max()),crotch=float(J['thigh_l'][2]-.09),knee=float(J['calf_l'][2]))
    else:
        cf=CUFF.get(g,.915); rib=RIB.get(g,.05); k[:,0]=np.where(l==0,1,np.where(l==3,3,2)); ar_=np.maximum(G['al'],G['ar'])[u][i]>.5; LA=np.linalg.norm(J['hand_l']-J['upperarm_l']); sm=G['s'].max() if not G['sleeveless'] else 1; cf=cf if g not in('jersey','tee') else sm-.02/LA; k[:,1]=np.where(l==3,-.2,np.where(ar_&(l>0),(G['s'][u][i]-cf)*LA,G['hemz']+rib-R[i][:,2])); k[:,2]=np.where(l==3,G['cr'][u][i],np.where(l>0,G['s'][u][i],0)); aS=np.clip(G['al']+G['ar'],0,1)
        if g=='jersey': # way from the neck hole, for a collar band with an even edge
            from scipy.spatial import cKDTree; ring=R0[on&(np.abs(R0[:,0])<.16)&(R0[:,2]>G['pit']-.04)]; print('neck hole',len(ring),np.round(ring.min(0),2),np.round(ring.max(0),2),float(G['pit'])); k[:,2]=np.where(l==0,cKDTree(ring).query(R[i])[0],k[:,2])
        for _ in range(25): aS=.5*aS+.5*(L@aS)
        k[:,3]=aS[u][i]*(not G['sleeveless']); mk=dict(pocket=float(G['hemz'])+.052,hem=float(G['hemz']),waist=float(J['pelvis'][2]),pit=float(G['pit']),chest=float(J['upperarm_l'][2]-.10),rib=rib)
        cr=(G['cr']>0)&(G['cr']<(.2 if 'hood' in str(KIT[sex][g][1].__code__.co_consts) else .6)); q=R0[cr]
        mk['arm']=[float(J['upperarm_l'][0]),float(J['upperarm_l'][2]),float(J['hand_l'][0]),float(J['hand_l'][2]),float(J['upperarm_l'][1]),float(J['hand_l'][1])]
        if len(q)>20: mk['collar']=[np.round(q[q[:,1]<np.quantile(q[:,1],.12)].mean(0),4).tolist(),np.round(q[q[:,1]>np.quantile(q[:,1],.88)].mean(0),4).tolist()]
        for x,q in (('l',1),('r',2)):
            d=J['hand_'+x]-J['upperarm_'+x]; d/=np.linalg.norm(d); a=np.cross(d,[0,1.,0]); a/=np.linalg.norm(a); b=np.cross(d,a); m=l==q; o=R[i][m]-J['upperarm_'+x]; aR[m]=np.stack([o@a,o@b,-(o@d)],1); aN[m]=np.stack([bn[i][m]@a,bn[i][m]@b,-(bn[i][m]@d)],1)
    tu=np.where((g in COLLAR)&(k[:,0]==3)&(k[:,2]>.42),-1.,1.) # the turned part of a collar shows the back of the cloth
    p=lip(part(C[:,u][:,i],N[:,u][:,i],Ts,aR,aN,k)|dict(src=u[i],flip=tu)); p['flip']=np.r_[tu,np.ones(p['P'].shape[1]-len(tu))]; W=G['W'][p['src']]; lods=[p['T']]; pairs={(int(a),int(b)):j for j,(a,b) in enumerate(zip(i,l))}; anyof={int(a):j for j,a in enumerate(i)}
    for r in LODS:
        a,b=thin(C[0][u].astype(float),T,2*int(NEAR[g]*r*1.15),G['start'][u]); t=a[b]; lb=[int(np.bincount(lab[x],minlength=8).argmax()) for x in t]; lods.append(np.array([[pairs.get((int(c),x),anyof[int(c)]) for c in y] for x,y in zip(lb,t)]))
    if g=='hoodie':
        from scipy.spatial import cKDTree; tr=cKDTree(C[0])
        for q in strings(G,C.astype(float),N.astype(float),G['start'][G['cr']>0][:,2].min()): o=p['P'].shape[1]; s0=tr.query(q['P'][0])[1]; W=np.concatenate([W,G['W'][s0]]); lods[0]=np.concatenate([lods[0],q['T']+o]); p={**p,**{x:np.concatenate([p[x],q[x].astype(np.float32)],1) for x in 'PN'},**{x:np.concatenate([p[x],q[x]]) for x in('aR','aN','aK')}}
    p['W']=W; print(g,'rounds for stretched corners',far,'triangles',[len(t) for t in lods]); w=WITH[sex][g]; gs=[x for x in {g,w,*KIT[sex][g][0]} if KIT[sex][x][1] is not None]; del G,C,N; done(g,p,lods,mk,gs=gs)
def pack_rig(sex):
    """bones at every frame, feet, and what a head has to know"""
    H=hero(sex); J=dict(zip(H.names,H.Z['J'].astype(float))); fr=np.concatenate([np.arange(start_of(c)[0]+30,start_of(c)[0]+30+n) for c,n in CLIPS.items()]); M=H.M[fr].copy(); M[:,:,2,3]-=H.dz[fr][:,None]; from scipy.spatial.transform import Rotation as Ro; r3=np.array([[1.,0,0],[0,0,1],[0,-1,0]]); F_,B_=M.shape[:2]; R=np.einsum('ab,kibc,dc->kiad',r3,M[:,:,:3,:3],r3); q=Ro.from_matrix(R.reshape(-1,3,3)).as_quat().reshape(F_,B_,4)
    for k in range(1,F_): s=np.sign((q[k]*q[k-1]).sum(-1,keepdims=True)); q[k]*=np.where(s==0,1,s)
    t=M[:,:,:3,3]@r3.T; ft=[np.round(YUP(np.stack([H.M[i][H.names.index('foot_'+x)][:3,:3]@(J['foot_'+x]+np.array([0,-.07,-.06]))+H.M[i][H.names.index('foot_'+x)][:3,3]-[0,0,H.dz[i]] for i in fr])),4) for x in 'lr']; a=CLIPS['stand']; n=CLIPS['walk']; w=np.stack([f[a:a+n] for f in ft]); y=np.concatenate([-w[:,:,2],-w[:,:1,2]],1); zz=np.concatenate([w[:,:,1],w[:,:1,1]],1); st=0
    for k in range(n): f=np.argmin(zz[:,k]+zz[:,k+1]); st+=y[f,k+1]-y[f,k]
    o=0;cl={}
    for c,m in CLIPS.items(): cl[c]=[o,m,SEC[c]]; o+=m
    zn=H.B.J['neck_01'][2]; d=lambda a:np.diff(a.astype(np.int32),axis=0,prepend=0).astype(np.int16).transpose(2,1,0).copy(); mb,_=write(f'{ict.R}/out/kit_{sex}_rig.bin.gz',dict(sex=sex,bones=[x for x in H.names],joints=[np.round(YUP(J[x]),4).tolist() for x in H.names],clips=cl,stride=round(float(st),4),seat=SEAT,eye=np.round(YUP((J['eye_l']+J['eye_r'])/2),4).tolist(),neckline=float(zn+.01),frames=F_),[('q',d(np.round(q*32000))),('t',d(np.round(t*1e4))),('feet',np.stack(ft).astype(np.float32))]); print('PACKED',sex,'rig bones',B_,'frames',F_,'stride',round(float(st),4),'MB',mb)
OUTFIT=dict(man=[('jeans','hoodie'),('jeans','longsleeve','jersey'),('chino','qzip','vest')],woman=[('qzip',),('jeans','sweater','djacket'),('jeans','sweater','parka')])
COL=dict(jeans=(.10,.14,.24),chino=(.45,.36,.24),hoodie=(.35,.37,.42),longsleeve=(.6,.6,.6),jersey=(.2,.26,.42),qzip=(.6,.55,.45),vest=(.25,.32,.28),sweater=(.62,.56,.46),djacket=(.24,.32,.45),parka=(.36,.38,.26))
def look_kit(sex,clips):
    import cyc; from PIL import Image; H=hero(sex); ids,cl=key_ids(); S=H.shoe['sneaker']; rows=[]
    for gs in OUTFIT[sex]:
        row=[]
        for c in clips:
            i=ids[cl==c][0]; cyc.reset(); z=np.array([0,0,H.dz[i]]); cyc.mesh('b',H.pose[i]-z,H.F); cyc.mesh('s',pose.lbs(S['v'],S['W'],H.M[i])-z,S['F'],(.7,.7,.7))
            for g in gs: G=pickle.load(open(f'{ict.R}/cache/kitp_{sex}_{g}.pkl','rb')); cyc.mesh(g,pickle.load(open(f'{ict.R}/cache/kit_{sex}_{g}_{c}.pkl','rb'))[1][0]-z,G['F'],COL[g],rough=.9)
            for e in ((-3.2,-5.4,1.4),(1.5,6,1.5)): cyc.shot(f'{ict.R}/out/_k.jpg',e,(0,0,.92),118,(400,760)); row.append(np.asarray(Image.open(f'{ict.R}/out/_k.jpg')))
        rows.append(np.concatenate(row,1))
    Image.fromarray(np.concatenate(rows,0)).save(f'{ict.R}/out/klook_{sex}.jpg',quality=88)
if __name__=='__main__':
    reset(); c,sex=sys.argv[1:3]
    if c=='targets': kit_targets(sex)
    if c=='clay': touch(sex); clay_all(sex)
    if c=='drape': drape_kit(sex,sys.argv[3:] or list(CLIPS))
    if c=='pack':
        for g in sys.argv[3:]: pack_rig(sex) if g=='rig' else pack_garment(sex,g)
    if c=='look': look_kit(sex,sys.argv[3:])

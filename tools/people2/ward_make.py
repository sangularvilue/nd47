"""The game-day wardrobe: single garments, each draped on its own over the body so that they can be mixed freely.
ward_make.py man|woman stand|walk [garment ...]   -> cache/w_<sex>_<garment>_<pose>.pkl
Bottoms hang on the body, tops on body and trousers, outer layers on a middling sweater, so any outer fits any top."""
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import pickle, time
from outfits import *
import outfits as OF, xpbd
ss=lambda a,b,x:(lambda q:q*q*(3-2*q))(np.clip((x-a)/(b-a),0,1))
def add_band(B,v,F,p0,nr,prof,rows):
    """grow a collar or a hood from the neck opening. prof(z,f)->(share of the neck's own shape, distance from the neck, height), z 0..1 along it, f the angle round the neck (0 in front)"""
    F=np.array(F); E=np.concatenate([F[:,[k,(k+1)%4]] for k in range(4)]); E=E[E[:,0]!=E[:,1]]; u,iv,c=np.unique(np.sort(E,1),axis=0,return_inverse=True,return_counts=True); d0=np.abs((v-p0)@nr); on=(d0<7e-3)&(np.abs(v[:,0])<.12); near=(d0<.03)&(np.abs(v[:,0])<.12); be=E[c[iv.ravel()]==1]; e=be[near[be].all(1)]
    for _ in range(400):
        w=on.copy(); w[e[on[e].any(1)].ravel()]=1
        if (w==on).all(): break
        on=w
    e=e[on[e].all(1)]; r=np.unique(e); mp=-np.ones(len(v),int); mp[r]=np.arange(len(r)); ax=B.J['head']-B.J['neck_01']; ax=ax/np.linalg.norm(ax)*.6+np.array([0,-.12,1.])*.4; ax/=np.linalg.norm(ax)
    q0=v[r].copy(); nz=nr; fy=np.array([0,-1.,0]); fy=fy-(fy@nz)*nz; fy/=np.linalg.norm(fy); fx=np.array([1.,0,0]); arms=B.arm['l']+B.arm['r']; h=(B.v-p0)@nz; m=(np.abs(h-.028)<.010)&(np.abs(B.v[:,0])<.10)&(arms<.3); nb_=B.v[m]; c1=(nb_.min(0)+nb_.max(0))/2; c1[0]=0
    har=lambda f:np.stack([np.ones_like(f),np.cos(f),np.cos(2*f),np.cos(3*f)],1); polar=lambda p:(np.arctan2((p-c1)@fx,(p-c1)@fy),np.hypot((p-c1)@fx,(p-c1)@fy)); f,rr=polar(nb_); co_=np.linalg.lstsq(har(f),rr,rcond=None)[0]; f0,r0=polar(q0); mid=np.abs(q0[:,0])<4e-4; f0[mid]=np.where(np.abs(f0[mid])<1.5,0,np.pi)
    V=[v];FF=[F];cr=[np.zeros(len(v))];prev=r;c0=c1-nz*((c1-p0)@nz)
    for k in range(1,rows+1):
        z=k/rows; w,off,hh=prof(z,np.abs(f0)); R=r0*(1-w)+w*(har(f0)@co_)+off; q=c0+ax*np.broadcast_to(hh,f0.shape)[:,None]+R[:,None]*(np.sin(f0)[:,None]*fx+np.cos(f0)[:,None]*fy); q[mid,0]=0
        cur=sum(len(a) for a in V)+np.arange(len(r)); V.append(q); cr.append(np.full(len(r),z)); a,b=mp[e[:,0]],mp[e[:,1]]; FF.append(np.c_[prev[b],prev[a],cur[a],cur[b]]); prev=cur
    return np.concatenate(V),np.concatenate(FF),np.concatenate(cr)
def shirt_collar(z,f): # a stand of 32 mm, then the fall outside it, longer towards the points
    st=np.clip(z/.42,0,1); fl=np.clip((z-.42)/.58,0,1); pt=np.exp(-(f/.55)**2); return ss(0,.5,st), .004+.004*st+.0065*ss(0,.25,fl)+(.010+.012*pt)*fl**1.5, .034*st-(.036+.030*pt)*fl
def lapel(z,f): # a coat's turned collar: broad behind, running into the front
    st=np.clip(z/.4,0,1); fl=np.clip((z-.4)/.6,0,1); return ss(0,.6,st)*.8, .010+.006*st+.012*ss(0,.25,fl)+.030*fl**1.3, .038*st-.062*fl
HP=np.array([[(0,.000,.000),(.006,.018,.006),(.030,.020,-.060),(.050,.026,-.125),(.078,.036,-.150),(.108,.046,-.120),(.112,.050,-.055),(.098,.052,.005),(.072,.050,.035),(.048,.044,.022),(.040,.036,-.030)], # pouch behind the neck: distance, (unused), height
             [(0,.0,.0),(.006,.0,.012),(.016,.0,.030),(.026,.0,.042),(.036,.0,.040),(.044,.0,.028),(.046,.0,.018),(.042,.0,.022),(.034,.0,.034),(.024,.0,.040),(.014,.0,.032)],
             [(0,.0,.0),(.005,.0,.006),(.010,.0,.014),(.016,.0,.020),(.022,.0,.022),(.027,.0,.018),(.028,.0,.012),(.026,.0,.010),(.021,.0,.014),(.015,.0,.018),(.008,.0,.016)]])
def hood(z,f):
    b=ss(1.35,2.75,f); s=ss(.25,1.2,f)*(1-b); w=np.stack([b,s,1-b-s]); i=z*(HP.shape[1]-1); j=min(int(i),HP.shape[1]-2); t=i-j; p=HP[:,j]*(1-t)+HP[:,j+1]*t; o=(w[...,None]*p[:,None]).sum(0); return .5*ss(0,.3,z), o[:,0]+.004, o[:,2]
BANDS=dict(shirt=(shirt_collar,14),lapel=(lapel,14),hood=(hood,22),stand=(lambda z,f:(ss(0,.45,z),.010*ss(0,.4,z)+.004*z,.055*z),8),vee=(lambda z,f:(0.,.001,.012*z),3),tall=(lambda z,f:(ss(0,.45,z),.014*ss(0,.4,z)+.006*z,.068*z),9),crew=(lambda z,f:(ss(0,.45,z),.004*ss(0,.45,z),.016*z),7),roll=(lambda z,f:(ss(0,.45,z),.007*ss(0,.45,z)+.004*z,.050*z),7),rib=(lambda z,f:(ss(0,.45,z),.012*ss(0,.45,z)+.006*z,.040*z),7))
def skirt_down(v,F,z,flare,step=.012,cut_z=None):
    """continue an open lower edge downwards as one tube (the body has two legs there)"""
    F=np.array(F); E=np.concatenate([F[:,[k,(k+1)%4]] for k in range(4)]); E=E[E[:,0]!=E[:,1]]; u,iv,c=np.unique(np.sort(E,1),axis=0,return_inverse=True,return_counts=True); be=E[c[iv.ravel()]==1]; low=v[:,2]<cut_z+.012; e=be[low[be].all(1)]; r=np.unique(e); mp=-np.ones(len(v),int); mp[r]=np.arange(len(r)); q=v[r].copy(); cy=q[:,1].mean(); th=np.arctan2(q[:,1]-cy,q[:,0]); V=[v];FF=[F];prev=r; n=max(2,int(round((cut_z-z)/step)))
    for k in range(1,n+1):
        d=(cut_z-z)*k/n; p=q.copy(); s=1+flare*d; p[:,0]=q[:,0]*s; p[:,1]=cy+(q[:,1]-cy)*s; p[:,2]=cut_z-d; cur=sum(len(a) for a in V)+np.arange(len(r)); V.append(p); a,b=mp[e[:,0]],mp[e[:,1]]; FF.append(np.c_[prev[b],prev[a],cur[a],cur[b]]); prev=cur
    return np.concatenate(V),np.concatenate(FF)
def upper(B,name,band='crew',front=None,ease=.008,arm=(.064,.046),long=.03,sleeve_long=.08,hem=-.012,down=None,flare=.25,fit=.7,wrist=.012,hemfit=1.,hemrib=.05,relax=12,hempin=0.,opening=.02,short=None,kind='top',fab={},cuffpin=.75,cuffrib=.915,cpin=.55,zip_=False,neck=0.,sleeveless=False,selfc=1,env=.0,stiffc=1.):
    """any garment for the trunk. front: None closed, a length in metres opened from the neck down, or 9 for a coat front. band: see BANDS. down: carry the hem this far below the hips"""
    J=B.J; zc=J['neck_01'][2]
    if hem<-.038 and down is None and not sleeveless: down,hem,flare=-hem,-.035,0. # past the hips a garment is one tube, the body two
    if B.sex=='woman': arm=tuple(a*.89 for a in arm)
    hz=J['pelvis'][2]+hem; hands=B.hand['l']+B.hand['r']; aw=B.arm['l']+B.arm['r']; armv=aw>.5; keep=(B.v[:,2]<zc+.09)&(B.v[:,2]>hz-.05)&(aw<.93) if sleeveless else ((B.v[:,2]<zc+.09)&(B.v[:,2]>hz-.05)&~armv|armv&(hands<.99)); pn,nrm=neck_cut(B); pn=pn+np.array([0,0,-neck]); cuts=[((0,0,hz),(0,0,-1),None if sleeveless else ~armv),(pn,nrm,None if sleeveless else ~armv)]
    for x,sg in (('l',1),('r',-1)):
        if sleeveless: cuts.append((J['upperarm_'+x]+np.array([-sg*.014,0,0]),np.array([sg*.995,0,.10]),None)); continue
        d=J['hand_'+x]-J['lowerarm_'+x]; d/=np.linalg.norm(d)
        if short is None: cuts.append((J['hand_'+x]+d*wrist,d,armv))
        else: a,b=J['upperarm_'+x],J['lowerarm_'+x]; cuts.append((a+(b-a)*short,(b-a)/np.linalg.norm(b-a),armv))
    v,F=extract(B,keep,cuts); hem_z=hz
    if down is not None: v,F=skirt_down(v,F,J['pelvis'][2]-down,flare,cut_z=hz,step=.012 if down>.1 else .009); hem_z=J['pelvis'][2]-down
    fn,rows=BANDS[band]; v,F,cr=add_band(B,v,F,pn,nrm,fn,rows); full=front is not None and front>1; sa=sb=None
    if front is not None: z_open=pn[2]-front; v,F,(cr,),sa,sb=split_front(v,F,z_open,9,[cr],(cr>0)&(v[:,1]<J['neck_01'][1]-.02))
    F=[list(f) for f in F]; n=len(v); L=lap(F,n); ext=(v[:,2]<hz-.006); W=transfer(B,v,sm=L,it=20 if sleeveless else 12)
    if ext.any(): # skirts and coat tails move with both thighs, less the lower they hang
        T=[B.names.index('thigh_'+x) for x in 'lr']; pv=B.names.index('pelvis'); a=np.clip((hz-v[:,2])/.12,0,1); s=ss(-.07,.07,v[:,0]); W2=np.zeros_like(W); W2[:,T[0]]=s*.7; W2[:,T[1]]=(1-s)*.7; W2[:,pv]=.3; W=np.where(ext[:,None],W*(1-a)[:,None]+W2*a[:,None],W)
        for _ in range(12): W=.5*W+.5*(L@W)
    al,ar=[np.zeros(n) if sleeveless else transfer(B,v,B.arm[x][:,None],sm=L)[:,0]*~ext for x in 'lr']; body=v.copy(); bn=vn(v,F); bnd=boundary(F,n); tors=1-np.clip(al+ar,0,1); nk=np.maximum(np.clip((v[:,2]-(zc-.045))/.04,0,1)*tors*.6,cr>0); v=v+(bn*.005)*(cr<=0)[:,None]; ztop=J['upperarm_l'][2]-.10; up=~ext
    if fit>0: q=drape_env(v,tors,ztop,fit,ease); v=q
    s=np.zeros(n)
    if not sleeveless:
        for x,a in (('l',al),('r',ar)): v,t=sleeve(v,a,B,x,ease,*arm); s=np.where(a>.5,t,s)
    free=(1-nk)*(1-bnd)
    for _ in range(relax): v=v+(.6*free)[:,None]*(L@v-v)
    v=v+(bn*.004)*(1-nk)[:,None]; v=undot(B,even(v,F,(1-bnd)*(cr<=0)),F,L,(1-bnd)*(cr<=0)); arms=np.maximum(al,ar)>.5; cuff=ss(cuffrib,cuffrib+.012,s)*(short is None)*arms*(cuffpin>0); hemb=np.clip((hem_z+hemrib-v[:,2])/.008,0,1)*(tors>.5)*(hemrib>0); coll=np.clip(cr*6,0,1); start=v+(body+bn*.005-v)*(np.maximum(cuff,coll*0)*.8)[:,None]; rest=start.copy()
    for x,a in (('l',al),('r',ar)):
        S,E,H=J['upperarm_'+x],J['lowerarm_'+x],J['hand_'+x]; m=np.clip(a*2-.6,0,1)[:,None]; t1,_,d1,L1=seg(rest,S,E); t2,_,d2,L2=seg(rest,E,H); rest=rest+m*(np.clip((t1-.35)/.65,0,1)[:,None]*d1*L1*sleeve_long*.6+np.clip(t2,0,1)[:,None]*d2*L2*sleeve_long*1.2)
    tt=np.clip(tors*1.5-.25,0,1); rest[:,2]-=tt*np.clip(ztop-np.maximum(v[:,2],hz),0,9)*long*2; cy=np.median(v[tors>.5][:,1]); k=1-hemb*(1-hemfit); rest[:,0]*=np.where(tors>.5,k,1); rest[:,1]=np.where(tors>.5,cy+(rest[:,1]-cy)*k,rest[:,1]); pins=np.maximum(np.maximum(cuff*cuffpin,coll*cpin),hemb*hempin); zipd=None; mul=np.ones(n); mul=np.maximum(mul,1+(stiffc-1)*(cr>0))
    if sleeveless: pins=np.maximum(pins,ss(J['upperarm_l'][2]-.005,J['upperarm_l'][2]+.025,v[:,2])*.4)
    if front is not None:
        h=np.ones(n) if full else np.clip((v[:,2]-z_open)/.145,0,1.1); ix=np.arange(n); side=np.where(np.isin(ix,sb),-1.,np.where(np.isin(ix,sa),1.,np.sign(v[:,0]+1e-9))); dx=side*h*opening*np.exp(-(np.abs(v[:,0])/.055)**2)*(bn[:,1]<.2); start[:,0]+=dx; start[:,1]-=.35*np.abs(dx)*(cr<=0); rest[:,0]+=dx; rest[:,1]-=.35*np.abs(dx)*(cr<=0); zipd=(sa,sb); mul=np.maximum(mul,zipstiff(start,zipd)['bendmul']*(1. if zip_ else .4))
        if full: pins=np.maximum(pins,.045*np.exp(-(np.abs(start[:,0])/.045)**2)*(bn[:,1]<.2))
    aS=[al.copy(),ar.copy()]
    for _ in range(60): aS=[.5*q+.5*(L@q) for q in aS]
    lab=np.where(aS[0]>.5,1,np.where(aS[1]>.5,2,np.where(bn[:,1]>0,3,0))); lab=np.where(cr>0,4,lab); up_=np.where(cr>0,cr,np.where(arms,np.clip((s-cuffrib)/np.maximum(s.max()-cuffrib,1e-3),0,1),np.clip((hem_z+max(hemrib,.02)-v[:,2])/max(hemrib,.02),0,1)))
    g=dict(name=name,F=np.array(F),start=start,rest=rest,W=W,pins=pins,rib=np.maximum(cuff,hemb),coll=coll,cr=cr,band=up_,al=al,ar=ar,tors=tors,s=s,kind='jacket' if kind=='jacket' else 'top',fab={'bendmul':mul,**fab},bodyv=body,bn=bn,lab=lab,wear=np.zeros(n),zipd=zipd,mid=np.where((np.abs(body[:,0])<1.2e-3)&(bn[:,1]<.2))[0],selfc=selfc,style=name,zip=zip_,pit=pn[2]-(front if front is not None and front<1 else 0),hemz=hem_z,sleeveless=sleeveless)
    if not sleeveless: g['cap']=capm(B,start,bn)
    return g
def skirt(B,name):
    J=B.J; waist=J['pelvis'][2]+.055; hz=J['pelvis'][2]-.035; aw=B.arm['l']+B.arm['r']; keep=(aw<.02)&(B.v[:,2]<waist+.05)&(B.v[:,2]>hz-.05); v,F=extract(B,keep,[((0,0,waist),(0,.12,1),None),((0,0,hz),(0,0,-1),None)]); z=J['calf_l'][2]+.115; v,F=skirt_down(v,F,z,1.05,cut_z=hz); n=len(v); L=lap(F,n); bn=vn(v,F); ext=v[:,2]<hz-.006; W=transfer(B,v,sm=L); T=[B.names.index('thigh_'+x) for x in 'lr']; pv=B.names.index('pelvis'); a=np.clip((hz-v[:,2])/.12,0,1); s=ss(-.08,.08,v[:,0]); W2=np.zeros_like(W); W2[:,T[0]]=s*.75; W2[:,T[1]]=(1-s)*.75; W2[:,pv]=.25; W=np.where(ext[:,None],W*(1-a)[:,None]+W2*a[:,None],W)
    for _ in range(12): W=.5*W+.5*(L@W)
    bnd=boundary(F,n); body=v.copy(); v=v+bn*np.where(ext,.010,.005)[:,None]
    for _ in range(14): v=v+(.6*(1-bnd))[:,None]*(L@v-v)
    v=even(v+bn*.003,F,1-bnd,60); wb=np.clip((v[:,2]-(waist-.035))/.008,0,1); rest=v.copy(); th=np.arctan2(v[:,1],v[:,0]); a=np.clip((waist-.05-v[:,2])/.25,0,1); r=1+.10*a; rest[:,0]*=r; rest[:,1]*=r
    return dict(name=name,F=np.array(F),start=v,rest=rest,W=W,pins=wb*.95,rib=wb*0,kind='jeans',fab=dict(kstretch=5000,kshear=500,kbend=6.,mass=.42),lab=np.where(v[:,1]>np.median(v[:,1]),3,0),wear=np.zeros(n),tors=np.ones(n),style=name,bodyv=body,bn=bn,hemz=z,zipd=None)
def leggings(B,name):
    J=B.J; waist=J['pelvis'][2]+.07; aw=B.arm['l']+B.arm['r']; ft=B.W[:,[B.names.index(b) for b in('ball_l','ball_r')]].sum(1)>.02; z=J['foot_l'][2]+.012; keep=(aw<.02)&(B.v[:,2]<waist+.05)&~ft; v,F=extract(B,keep,[((0,0,waist),(0,.12,1),None),((0,0,z),(0,0,-1),None)],levels=1); n=len(v); L=lap(F,n); W=transfer(B,v,sm=L); bn=vn(v,F); bnd=boundary(F,n); body=v.copy()
    for _ in range(4): v=v+(.5*(1-bnd))[:,None]*(L@v-v)
    v=v+bn*.0045; lab=np.where(v[:,0]>0,0,2)+(bn[:,1]>0); return dict(name=name,F=np.array(F),start=v,rest=v,W=W,pins=np.zeros(n),rib=np.zeros(n),kind='legs',lab=lab,wear=np.zeros(n),tors=np.ones(n),style=name,bodyv=body,bn=bn,hemz=z,zipd=None,tight=1)
def pants(B,name,**k): g=jeans(B,name,**k); g.update(style=name,bodyv=g['start'].copy(),bn=xpbd.vnorm(g['start'],g['F']),zipd=None,hemz=.03); return g
KNIT=dict(kstretch=2600,kshear=260,kbend=4.,mass=.40); SHELL=dict(kstretch=5000,kshear=800,kbend=11.,kcomp=.5,mass=.42)
M=dict( # name: (layer, maker)      layers: 0 bottoms, 1 tops, 2 outer
 jeans=(0,lambda B,n:pants(B,n,leg=(.068,.056),length=.016,long=.035)), slim=(0,lambda B,n:pants(B,n,leg=(.060,.048),length=.012,long=.035)),
 tee=(1,lambda B,n:upper(B,n,'crew',ease=.013,arm=(.062,.066),short=.62,long=.035,sleeve_long=.02,relax=6,hem=-.050,hemrib=0,fit=.75)),
 flannel=(1,lambda B,n:upper(B,n,'shirt',front=.075,opening=.012,ease=.011,arm=(.060,.044),long=.04,sleeve_long=.09,hem=-.070,hemrib=0,fit=.7,cpin=.72,stiffc=5,cuffrib=.90,fab=dict(kbend=5.))),
 sweater=(1,lambda B,n:upper(B,n,'crew',ease=.010,arm=(.060,.046),long=.05,sleeve_long=.10,hem=-.035,hemfit=.95,hempin=.05,fit=.6,fab=KNIT)),
 qzip=(1,lambda B,n:upper(B,n,'stand',front=.13,opening=.016,zip_=True,ease=.009,arm=(.057,.043),long=.035,sleeve_long=.08,hem=-.030,hemfit=.97,fit=.65,cpin=.4,stiffc=3)),
 hoodie=(1,lambda B,n:upper(B,n,'hood',ease=.016,arm=(.070,.052),long=.06,sleeve_long=.12,hem=-.045,hemfit=.92,hempin=.08,fit=.8,cpin=.50,stiffc=2.5,fab=dict(KNIT,kbend=7.),selfc=1)),
 bomber=(2,lambda B,n:upper(B,n,'rib',front=9,opening=.012,ease=.014,arm=(.072,.056),long=0.,sleeve_long=.085,hem=-.012,hemfit=.97,wrist=.004,kind='jacket',cuffpin=.8,cpin=.3)),
 fleece=(2,lambda B,n:upper(B,n,'stand',front=.10,opening=.018,zip_=True,ease=.013,arm=(.070,.052),long=.03,sleeve_long=.08,hem=-.040,hemrib=.02,wrist=.004,kind='jacket',cpin=.45,stiffc=2,cuffrib=.94,fab=dict(kbend=9.,kstretch=4000))),
 puffer=(2,lambda B,n:upper(B,n,'tall',front=.085,opening=.020,zip_=True,ease=.020,arm=(.078,.058),long=.0,sleeve_long=.06,hem=-.045,hemrib=.0,wrist=.004,kind='jacket',cpin=.55,stiffc=3,cuffrib=.955,fab=dict(kbend=22.,kstretch=5000,mass=.36))),
 coat=(2,lambda B,n:upper(B,n,'lapel',front=.20,opening=.022,ease=.016,arm=(.074,.060),long=.0,sleeve_long=.05,hem=-.035,down=.42 if B.sex=='woman' else .30,flare=.30,hemrib=0.,wrist=.010,kind='jacket',cuffpin=0.,cpin=.6,stiffc=4,neck=.012,fab=dict(kbend=20.,kstretch=8000,mass=.60))),
 overshirt=(2,lambda B,n:upper(B,n,'shirt',front=9,opening=.030,ease=.014,arm=(.070,.052),long=.02,sleeve_long=.08,hem=-.085,hemrib=0,fit=.75,cpin=.62,stiffc=5,cuffrib=.90,kind='jacket',fab=dict(kbend=6.,kstretch=4000,mass=.36))),
 jersey=(2,lambda B,n:upper(B,n,'vee',ease=.020,arm=(.082,.090),short=.92,long=.03,sleeve_long=.02,relax=8,hem=-.085,hemrib=0,fit=.95,neck=.012,cpin=.35,fab=dict(kstretch=2500,kshear=250,kbend=2.6,mass=.32))),
 vest=(2,lambda B,n:upper(B,n,'tall',front=9,opening=.030,zip_=True,ease=.012,long=.0,hem=-.020,hemrib=0,sleeveless=True,kind='jacket',cpin=.65,stiffc=5,fab=dict(kbend=24.,kstretch=5000,mass=.36))),
 leggings=(0,leggings), skirt=(1.5,skirt))
SETS=dict(man=['jeans','slim','tee','sweater','flannel','qzip','hoodie','bomber','fleece','puffer','coat','overshirt','jersey','vest'],woman=['jeans','slim','leggings','skirt','tee','sweater','flannel','qzip','hoodie','bomber','fleece','puffer','coat','overshirt','jersey','vest'])
WOM=dict(jeans=dict(leg=(.066,.066),length=.020,long=.030),slim=dict(leg=(.052,.044),length=.030,long=.02))
SEX=lambda name:'man' if name.startswith(('man','boy')) else 'woman'
def body_w(name):
    B,H=body_of(name); B.sex=SEX(name); L=lap(B.F,B.n) # small dense features print through a thin shirt: take them off the collision body
    for p,r in B.dots:
        if abs(p[0])<.02: continue
        w=np.clip((.050-np.linalg.norm(B.v-np.array(p),axis=1))/.022,0,1)
        for _ in range(500): B.v=B.v+(.8*w)[:,None]*(L@B.v-B.v)
    return B,H
def make(sex,which,want):
    B,H=body_w(sex); walk=which=='walk'; Ms=walk_track(B,sex) if walk else smooth_pose(B,get_pose(B,sex,which),30); last=len(Ms)-1; ph=[last-FR+int(round(k*FR/NC)) for k in range(NC)] if walk else [last]; D=Dense(B); S=clothes(SHOE[sex],B); S['W']=transfer(B,S['v'],k=6); trk={}; path=lambda g:f'{ict.R}/cache/w_{sex}_{g}_{which}.pkl'; pc=lambda g:f'{ict.R}/cache/wp_{sex}_{g}.pkl'
    def run(g):
        layer,f=M[g]
        if which=='stand' or not os.path.exists(pc(g)): G=(pants(B,g,**WOM[g]) if sex=='woman' and g in WOM else f(B,g)); pickle.dump(G,open(pc(g),'wb'))
        else: G=pickle.load(open(pc(g),'rb'))
        if G['kind']=='legs': tr=[pose.lbs(G['start'],G['W'],m).astype(np.float32) for m in Ms]; G['cyc']=[tr[t] for t in ph]
        else:
            if layer>=1 and layer!=1.5 and 'jeans' not in trk: run('jeans')
            if layer==2 and 'sweater' not in trk: run('sweater')
            inn=[(track(*trk[k]),gp,trk[k][0]['W']) for k,gp in ((() if layer in(0,1.5) else (('jeans',.0085),))+((('sweater',.0085),) if layer==2 else ()))]; r,tr=drape(B,Ms[-1],G,D,[((q,None),gp,w) for q,gp,w in inn],Ms=Ms); G['cyc']=[r] if not walk else [tr[t].astype(float) for t in ph]
        if g in('jeans','sweater'): trk[g]=(G,tr)
        G.pop('cl',None); pickle.dump(([Ms[t] for t in ph],G),open(path(g),'wb')); return G
    t0=time.time(); todo=[g for g in sorted(want,key=lambda g:M[g][0]) if not (os.environ.get('RESUME') and os.path.exists(path(g)))]
    for g in todo:
        if os.environ.get('RESUME') and time.time()-t0>270: print('MORE',flush=True); return
        if g not in trk:
            try: run(g); print('DONE',sex,which,g,flush=True)
            except Exception as e: import traceback; traceback.print_exc(); print('FAILED',sex,which,g,e,flush=True)
def look(sex,which,gs,out): # clay sheet
    import cyc; from PIL import Image; B,H=body_w(sex); ims=[]; col=[(.35,.36,.40),(.62,.60,.55),(.12,.18,.32)]
    for g in gs:
        for k in ([0] if which=='stand' else [0,3]):
            Ms,G=pickle.load(open(f'{ict.R}/cache/w_{sex}_{g}_{which}.pkl','rb')); Mx=Ms[k]; row=[]; cyc.reset(); cyc.mesh('b',pose.lbs(B.v,B.W,Mx),B.F)
            if M[g][0]>=1 and g!='skirt': J=pickle.load(open(f'{ict.R}/cache/w_{sex}_jeans_{which}.pkl','rb'))[1]; cyc.mesh('j',J['cyc'][k],J['F'],(.10,.13,.20),rough=.9)
            cyc.mesh('g',G['cyc'][k],G['F'],col[int(M[g][0])],rough=.9)
            for e,l in (((1.6,-6,1.5),110),((-3,-5.4,2.2),110),((-1.6,6,1.9),110)): p=f'{ict.R}/out/_l{os.getpid()}.jpg'; cyc.shot(p,e,(0,0,.92),l,(360,620)); row.append(np.asarray(Image.open(p)))
            ims.append(np.concatenate(row,1))
    n=len(ims); c=2 if n>1 else 1; ims+= [ims[0]*0]*(-n%c); Image.fromarray(np.concatenate([np.concatenate(ims[i:i+c],1) for i in range(0,len(ims),c)],0)).save(out,quality=88)
if __name__=='__main__':
    sex,which=sys.argv[1:3]; reset()
    if which.startswith('look'): look(sex,which[5:] or 'stand',sys.argv[4:],sys.argv[3])
    else: make(sex,which,sys.argv[3:] or SETS[sex])

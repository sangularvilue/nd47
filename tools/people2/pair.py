"""One man and one woman done properly: own bodies, stances, hands and clothes (src/people2/pair.js).
pair.py clay man|woman     the bare body in its poses, a quick look
pair.py drape man|woman stand|walk
pair.py pack man|woman"""
import sys,os,re,pickle; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from ward_make import *
HERO=dict(man='man_hero',woman='woman_hero')
RELAX=[[16,10,14],[24,30,16],[29,36,18],[34,40,20],[37,42,22]] # thumb to little finger, a hand that does nothing
OF.STAND.update({
 'man_hero':dict(weight='l',shift=(.040,.0),knee=.998,hips=(1,-4.5,-5),waist=(0,-1,-3),ribs=(1,4,0),chest=(2,3.5,2),neck=(9,1,4),head=(-1,-1,9),foot_l=(.075,.0,10),foot_r=(.150,-.07,24),
   arm_l=dict(shrug=-9,fwd=-2,**{'raise':-5},out=5,**{'in':12},bend=15,wrist=3,roll=0),arm_r=dict(shrug=-9,fwd=-2,**{'raise':-3},out=7,**{'in':16},bend=22,wrist=4)),
 'woman_hero':dict(weight='r',shift=(-.040,.0),knee=.998,hips=(3,6,6),waist=(-1,2,3),ribs=(-1,-3,1),chest=(0,-4.5,-2),neck=(9,-2,-4),head=(-1,2,-10),foot_r=(.062,.0,9),foot_l=(.120,-.075,22),
   arm_r=dict(shrug=-9,fwd=-2,**{'raise':-6},out=6,**{'in':10},bend=14,wrist=4),arm_l=dict(shrug=-9,fwd=-2,**{'raise':-3},out=8,**{'in':16},bend=24,wrist=5))})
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
KS,KW=12,40 # keys of the standing loop (breath and a slow shift of weight) and of the stride
def idle(n,k):
    """the stance at step k of its loop"""
    import copy; a=2*np.pi*k/KS; q=copy.deepcopy(OF.STAND[n]); sg=1 if q['weight']=='l' else -1; add=lambda key,d:q.__setitem__(key,tuple(x+y for x,y in zip(q[key],d)))
    br=np.sin(2*a); sw=np.sin(a); add('chest',(-.7*br,.5*sw*sg,.8*sw)); add('ribs',(-.4*br,0,0)); add('hips',(0,-.6*sw*sg,.6*np.cos(a))); add('neck',(.5*br,0,1.5*np.sin(a+.6))); add('head',(.6*np.sin(a+1),.5*sw,3*np.sin(a+.4))); q['shift']=(q['shift'][0]+.005*sw*sg,q['shift'][1]+.003*np.cos(a))
    for x in 'lr': q['arm_'+x]['shrug']+=.5*br
    return q
def targets(sex):
    """the rest body, its joints, and the bones of every pose: what mhr_fit.py brings the rig to"""
    n=HERO[sex]; B,H=body_w(n); J=np.array([B.J[b] for b in B.names]); c=dict(l=RELAX,r=RELAX); Ms=[pose.stance(B.rig,B.names,idle(n,k),c)[0] for k in range(KS)]+[get_pose(B,n,'walk%.6f'%(k/KW)) for k in range(KW)]
    np.savez(f'{ict.R}/cache/pair_{sex}.npz',v=B.full,J=J,names=np.array(B.names),chin=np.asarray(B.chin),M=np.stack(Ms))
def bone(n):
    """a joint name of the rig in the words the garment code uses"""
    s=n[0] if n[:2] in('l_','r_') else ''; b=n[2:] if s else n.replace('c_','',1); k=re.match(r'([a-z]+?)(\d?)(_.*)?$',b); a=dict(uparm='upperarm',lowarm='lowerarm',wrist='lowerarm' if '_twist' in b else 'hand',upleg='thigh',lowleg='calf',talocrural='foot',subtalar='foot',transversetarsal='foot',root='pelvis',spine='spine').get(k[1],k[1]); t=(k[2] or '')+(k[3] or ''); t=(k[1] if k[1] in('talocrural','subtalar','transversetarsal','wrist') and b!='wrist' else '')+t
    return '_'.join(x for x in (a,re.sub('[^a-z0-9]','',t),s) if x)
class Hero:
    """the rig's own skin as the body: garments are cut on our mesh wrapped onto it, and hang on its posed, corrected surface"""
    def __init__(s,sex):
        from scipy.spatial import cKDTree; B,H=body_w(HERO[sex]); Z=np.load(f'{ict.R}/cache/mhr_{sex}.npz'); s.sex=sex; s.Z=Z; s.F=Z['F']; s.rest=Z['rest'].astype(float); s.M=Z['M'].astype(float); s.pose=Z['pose'].astype(float); s.KS=int(Z['KS']); names=[bone(str(x)) for x in Z['joints']]; assert len(set(names))==len(names),[n for n in names if names.count(n)>1]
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
        a=0 if which=='stand' else 30+s.KS; n=s.KS if which=='stand' else KW; st=4 if which=='stand' else 1; ids=list(range(a,a+30))+[a+30]*(20 if which=='stand' else 0); mix=[(i,i,0.) for i in ids]+[(a+30+(k//st)%n,a+30+(k//st+1)%n,(k%st)/st) for k in range(1,2*n*st+1)]; last=len(mix)-1; per=n*st; keys=[last-per+k*(st if which=='stand' else 2) for k in range(n if which=='stand' else n//2)]
        return [s.M[i]*(1-t)+s.M[j]*t for i,j,t in mix],(lambda k:(lambda i,j,t:s.pose[i]*(1-t)+s.pose[j]*t)(*mix[min(k,last)])),keys,[mix[k][0] for k in keys]
def vn3(v,F): n=np.zeros_like(v); fn=np.cross(v[F[:,1]]-v[F[:,0]],v[F[:,2]]-v[F[:,0]]); [np.add.at(n,F[:,k],fn) for k in range(3)]; return n/np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-12)
WEAR=dict(man=['jeans','hoodie'],woman=['jeans','sweater'])
CUT=dict(man=dict(jeans=lambda B,n:pants(B,n,leg=(.063,.053),length=.014,long=.030),hoodie=lambda B,n:upper(B,n,'hood',ease=.010,arm=(.061,.046),long=.045,sleeve_long=.10,hem=-.045,hemfit=.94,hempin=.07,fit=.72,cpin=.50,stiffc=2.5,wrist=.004,fab=dict(KNIT,kbend=6.))),
 woman=dict(jeans=lambda B,n:pants(B,n,leg=(.056,.047),length=.018,long=.026),sweater=lambda B,n:upper(B,n,'crew',ease=.008,arm=(.060,.047),long=.040,sleeve_long=.10,hem=-.040,hemfit=.95,hempin=.06,fit=.62,wrist=.004,fab=KNIT)))
def shoes(H):
    """the sneaker (community asset, CC0) set on the rig's foot"""
    B=H.B; S=clothes(SHOE['man'],B); v=S['v']; names=H.names
    for x,sg in (('l',1),('r',-1)): m=v[:,0]*sg>0; f=(H.W[:,[k for k,a in enumerate(names) if a.split('_')[0] in('foot','ball') and a.endswith('_'+x)]].sum(1)>.6); p=H.rest[f]; q=v[m]; c=(q[:,:2].min(0)+q[:,:2].max(0))/2; e=(p[:,:2].min(0)+p[:,:2].max(0))/2; k=((p[:,1].max()-p[:,1].min())+.020)/(q[:,1].max()-q[:,1].min()); w=np.array([.95*k,k,k]); o=np.array([c[0],c[1],q[:,2].min()]); v[m]=(q-o)*w+np.array([e[0],e[1],p[:,2].min()-.012]); print('shoe',x,'scale',round(k,3))
    W=np.zeros((len(v),len(names))); jb=B.names
    for x,sg in (('l',1),('r',-1)): m=v[:,0]*sg>0; b=H.Z['J'][names.index('ball_'+x)]; t=np.clip((b[1]+.012-v[:,1])/.03,0,1); t=t*t*(3-2*t); W[m,names.index('foot_'+x)]=(1-t)[m]; W[m,names.index('ball_'+x)]=t[m]
    S['v'],S['W']=v,W; return S
def drape_pair(sex):
    H=Hero(sex); B=H.B; S=shoes(H); pickle.dump(S,open(f'{ict.R}/cache/pair_{sex}_shoes.pkl','wb')); F4=np.c_[H.F,H.F[:,2]]; keep=np.where(H.W[:,[k for k,a in enumerate(H.names) if a.split('_')[0] in('hand','thumb','index','middle','ring','pinky','jaw','teeth','tongue','eye')]].sum(1)<.95)[0]; side=H.side[keep]; sn=xpbd.vnorm(S['v'],S['F']); ax=np.where(S['v'][:,0]>0,1,-1)*H.Z['J'][H.names.index('foot_l')][0]; so=np.where((S['v'][:,2]<.075)&(sn[:,2]>-.3)&((((S['v'][:,0]-ax)*sn[:,0])>.004)|(sn[:,2]>.6)))[0]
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
            G=pat[g]; sd=H.names; me=G['W']@np.array([(1. if a.endswith('_l') else -1.)*(a.split('_')[0] in('upperarm','lowerarm','hand','thumb','index','middle','ring','pinky')) for a in sd]); rk=dict(rest2=pose.lbs(G['rest'],G['W'],H.M[30]),mix=G['cap']) if 'cap' in G else {}
            c=xpbd.Cloth(G['start'],G['rest'],G['F'],**rk,**{**FAB[G['kind']],**G.get('fab',{})}); cols=[(body,.0055,side,me)]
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
if __name__=='__main__':
    reset(); c,sex=sys.argv[1:3]
    if c=='clay': clay(sex)
    if c in('clay','targets'): targets(sex)
    if c=='drape': drape_pair(sex)
    if c=='look': look(sex)

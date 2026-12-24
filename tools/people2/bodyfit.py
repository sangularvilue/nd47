# finds the slider values that give a body real adult measurements (metres); result cached as cache/body_<name>.json
import sys,os,json; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); import numpy as np, mh, ict
from scipy.spatial import ConvexHull; from scipy.optimize import least_squares
GOAL={ # stature is without the head: eye height above the floor
 'man':dict(eye=1.655,crotch=.825,shoulder=.386,chest=1.05,waist=.91,belly=.93,hips=.98,thigh=.575,knee=.39,calf=.385,uarm=.335,farm=.28,neck=.385,ual=.285,fal=.255,shin=.415),
 'woman':dict(eye=1.553,crotch=.775,shoulder=.322,chest=.92,waist=.735,belly=.84,hips=.98,thigh=.565,knee=.365,calf=.36,uarm=.285,farm=.24,neck=.325,ual=.268,fal=.235,shin=.385)}
CUP={'man':{},'woman':{'breast/female-young-averagemuscle-averageweight-maxcup-averagefirmness':.38}}
MACRO={'man':dict(gender=1.,age=.60,muscle=.62,weight=.55,height=.45,prop=.55),'woman':dict(gender=0.,age=.56,muscle=.50,weight=.50,height=.45,prop=.6)}
# further builds: the same measurements, changed where the build differs (stature stays within 5 cm, so clips and clothes carry over)
def build_of(base,**d): GOAL[d['n']]={**GOAL[base],**{k:round(GOAL[base][k]*v,4) for k,v in d['f'].items()}}; CUP[d['n']]={k:v*d.get('cup',1.) for k,v in CUP[base].items()}; MACRO[d['n']]={**MACRO[base],**d['m']}
build_of('man',n='man_slim',m=dict(weight=.36,muscle=.50,age=.52),f=dict(eye=1.02,crotch=1.025,shin=1.02,chest=.915,waist=.86,belly=.87,hips=.93,thigh=.90,knee=.94,calf=.93,uarm=.87,farm=.92,neck=.95,shoulder=.97))
build_of('man',n='man_heavy',m=dict(weight=.86,muscle=.60,age=.66),f=dict(eye=1.005,chest=1.13,waist=1.22,belly=1.21,hips=1.12,thigh=1.12,knee=1.07,calf=1.08,uarm=1.13,farm=1.06,neck=1.07,shoulder=1.02))
build_of('man',n='man_older',m=dict(weight=.62,muscle=.42,age=.92),f=dict(eye=.975,crotch=.975,shin=.98,chest=1.0,waist=1.09,belly=1.11,hips=1.01,thigh=.95,calf=.95,uarm=.93,farm=.96,shoulder=.965))
build_of('woman',n='woman_slim',m=dict(weight=.36,muscle=.46,age=.52),cup=.6,f=dict(eye=1.02,crotch=1.025,shin=1.02,chest=.94,waist=.92,belly=.91,hips=.93,thigh=.91,knee=.95,calf=.94,uarm=.90,farm=.94,neck=.97))
build_of('woman',n='woman_heavy',m=dict(weight=.84,muscle=.45,age=.64),cup=1.3,f=dict(eye=1.0,chest=1.14,waist=1.24,belly=1.20,hips=1.13,thigh=1.13,knee=1.08,calf=1.09,uarm=1.18,farm=1.08,neck=1.06,shoulder=1.02))
build_of('woman',n='woman_older',m=dict(weight=.62,muscle=.38,age=.92),cup=1.,f=dict(eye=.975,crotch=.975,shin=.98,chest=1.06,waist=1.15,belly=1.12,hips=1.04,thigh=1.0,calf=.98,uarm=1.04,farm=1.0))
build_of('man',n='man_hero',m=dict(weight=.46,muscle=.55,age=.55),f=dict(shoulder=.945,chest=.94,waist=.93,belly=.92,hips=.975,thigh=.95,knee=.97,calf=.97,uarm=.90,farm=.95,neck=.985))
build_of('woman',n='woman_hero',m=dict(weight=.43,muscle=.40,age=.52),cup=1.1,f=dict(shoulder=.92,chest=.95,waist=.90,belly=.94,hips=1.0,thigh=.98,uarm=.86,farm=.92,neck=.95))
both=lambda s:['arms/l-'+s,'arms/r-'+s]; legs=lambda s:['legs/l-'+s,'legs/r-'+s]
S=[['torso/measure-shoulder-dist'],['torso/measure-bust-circ'],['torso/measure-underbust-circ'],['torso/measure-waist-circ'],['torso/measure-hips-circ'],['torso/torso-scale-vert'],['torso/torso-scale-horiz'],['torso/torso-scale-depth'],['arms/measure-upperarm-length'],['arms/measure-lowerarm-length'],['arms/measure-upperarm-circ'],both('lowerarm-fat'),['neck/measure-neck-circ'],['neck/neck-scale-vert'],['legs/measure-upperleg-height'],['legs/measure-lowerleg-height'],['legs/measure-thigh-circ'],['legs/measure-knee-circ'],['legs/measure-calf-circ'],['hip/hip-scale-vert'],['hip/hip-scale-horiz'],['stomach/stomach-tone']]
F,G=mh.base()[2],mh.base()[4]; BF=F[G=='body']; nb=BF.max()+1
def setup(name):
    v0=mh.body(**MACRO[name],raw=True,extra=CUP[name]); D=[]
    for g in S:
        r=[]
        for sfx in ('-incr','-decr'):
            d=np.zeros_like(v0)
            for n in g:
                p=n+sfx; assert os.path.exists(mh.D+'targets/'+p+'.target.gz'),p
                i,x=mh.tgt(p); d[i]+=x
            r.append(d)
        D.append(r)
    return v0,D
def build(v0,D,x): 
    v=v0.copy()
    for (a,b),k in zip(D,x): v=v+(a*k if k>0 else b*-k)
    v=v*.1; v[:,1]-=v[:nb,1].min(); return np.stack([v[:,0],-v[:,2],v[:,1]],1)
W0=None
def circ(v,mask,p,n):
    d=(v[:nb]-p)@n; E=EDG; s=mask[E].all(1)&(d[E[:,0]]*d[E[:,1]]<0); e=E[s]; t=d[e[:,0]]/(d[e[:,0]]-d[e[:,1]]); q=v[e[:,0]]*(1-t[:,None])+v[e[:,1]]*t[:,None]; a=np.array([1.,0,0]) if abs(n[0])<.8 else np.array([0,1.,0]); u=np.cross(n,a); u/=np.linalg.norm(u); w=np.cross(n,u); h=ConvexHull(np.c_[q@u,q@w]); return h.area
EDG=np.unique(np.sort(np.concatenate([BF[:,[k,(k+1)%4]] for k in range(4)]),1),axis=0)
def measure(v):
    r,names,Wt=RIG(v); J={k:x['head'] for k,x in r.items()}; z=np.array([0,0,1.]); arm=ARM>.5; tor=ARM<.4; P=lambda h:np.array([0,0,h]); m={}
    m['eye']=v[EYE].mean(0)[2]; c=(np.abs(v[:nb,0])<.012)&(v[:nb,2]<J['pelvis'][2])&(v[:nb,2]>.4); m['crotch']=v[:nb][c][:,2].min(); m['shoulder']=2*J['upperarm_l'][0]; sh=J['upperarm_l'][2]; pz=J['pelvis'][2]; wz=pz+.4*(sh-pz)
    m['chest']=circ(v,tor,P(sh-.10),z); m['waist']=circ(v,tor,P(wz),z); m['belly']=circ(v,tor,P(pz+.045),z); m['hips']=circ(v,tor&(v[:nb,2]>m['crotch']-.05),P(m['crotch']+.075),z)
    leg=lambda a,b,t,k:circ(v,(v[:nb,0]>0)&tor,J[a]+(J[b]-J[a])*t,z); m['thigh']=leg('thigh_l','calf_l',.27,0); m['knee']=leg('calf_l','foot_l',.0,0); m['calf']=leg('calf_l','foot_l',.28,0)
    ax=lambda a,b:(lambda d:d/np.linalg.norm(d))(J[b]-J[a]); m['uarm']=circ(v,(v[:nb,0]>0)&arm,J['upperarm_l']*.5+J['lowerarm_l']*.5,ax('upperarm_l','lowerarm_l')); m['farm']=circ(v,(v[:nb,0]>0)&arm,J['lowerarm_l']*.78+J['hand_l']*.22,ax('lowerarm_l','hand_l')); nd=ax('neck_01','head'); m['neck']=circ(v,tor&(v[:nb,2]>sh),J['neck_01']*.35+J['head']*.65,nd)
    d=lambda a,b:np.linalg.norm(J[a]-J[b]); m['ual']=d('upperarm_l','lowerarm_l'); m['fal']=d('lowerarm_l','hand_l'); m['shin']=d('calf_l','foot_l'); return m
def RIG(v): return mh.rig(v)
_,nm,Wt=mh.rig(mh.body()); ARM=Wt[:nb][:,[i for i,n in enumerate(nm) if n.split('_')[0] in('upperarm','lowerarm','hand','thumb','index','middle','ring','pinky')]].sum(1); EYE=np.unique(np.r_[F[G=='joint-l-eye'].ravel(),F[G=='joint-r-eye'].ravel()])
if __name__=='__main__':
    for name in sys.argv[1:]:
        v0,D=setup(name); g=GOAL[name]; ks=list(g); print('before',{k:round(x,3) for k,x in measure(build(v0,D,np.zeros(len(S)))).items()})
        f=lambda x:np.r_[[(m[k]-g[k])/g[k]*30*(2 if k in('eye','crotch') else 1) for k in ks],x*.12] if (m:=measure(build(v0,D,x))) else None
        s=least_squares(f,np.zeros(len(S))+.01,bounds=(-1.6,1.6),diff_step=.05,max_nfev=25); m=measure(build(v0,D,s.x)); print(name,{k:(round(m[k],3),g[k]) for k in ks}); print({a[0]:round(float(k),2) for a,k in zip(S,s.x)}); json.dump(dict(macro=MACRO[name],x=s.x.tolist()),open(f'{ict.R}/cache/body_{name}.json','w'))

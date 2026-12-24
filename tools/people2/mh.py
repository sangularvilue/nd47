# MakeHuman CC0 base mesh + targets, in metres, z up, facing -y (same axes as Blender)
import numpy as np, gzip, json, os, functools
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); D=R+'/dl/mpfb/data/'
@functools.lru_cache(None)
def base():
    v=[];vt=[];F=[];T=[];G=[];names=[];g=None
    for l in open(D+'3dobjs/base.obj'):
        a=l.split()
        if not a: continue
        if a[0]=='v': v.append(a[1:4])
        elif a[0]=='vt': vt.append(a[1:3])
        elif a[0]=='g': g=a[1]
        elif a[0]=='f': q=[x.split('/') for x in a[1:]]; F.append([int(x[0])-1 for x in q]); T.append([int(x[1])-1 for x in q]); G.append(g)
    return np.array(v,float),np.array(vt,float),np.array(F),np.array(T),np.array(G)
@functools.lru_cache(None)
def tgt(n):
    p=D+'targets/'+n+'.target.gz'; i=[];d=[]
    for l in gzip.open(p,'rt'):
        a=l.split()
        if len(a)==4 and a[0]!='#': i.append(int(a[0])); d.append([float(x) for x in a[1:]])
    return np.array(i,int),np.array(d).reshape(-1,3)
def body(gender=1.,age=.5,muscle=.5,weight=.5,height=.5,prop=.5,race={'caucasian':1.},extra={},raw=False):
    """gender 1=male; age .5=25y, 1=old; others 0..1"""
    v=base()[0].copy()
    def add(n,w):
        if w>1e-4 and os.path.exists(D+'targets/'+n+'.target.gz'): i,d=tgt(n); v[i]+=d*w
    G={'male':gender,'female':1-gender}; A={'young':1-max(0,(age-.5)*2),'old':max(0,(age-.5)*2)}
    tri=lambda x,lo,mid,hi:{lo:max(0,1-2*x),mid:1-abs(2*x-1),hi:max(0,2*x-1)}
    M=tri(muscle,'minmuscle','averagemuscle','maxmuscle'); W=tri(weight,'minweight','averageweight','maxweight'); H=tri(height,'minheight','','maxheight'); P=tri(prop,'uncommonproportions','','idealproportions')
    for g,wg in G.items():
        for a,wa in A.items():
            for r,wr in race.items(): add(f'macrodetails/{r}-{g}-{a}',wg*wa*wr)
            for m,wm in M.items():
                for w,ww in W.items():
                    k=wg*wa*wm*ww; add(f'macrodetails/universal-{g}-{a}-{m}-{w}',k)
                    for h,wh in H.items():
                        if h: add(f'macrodetails/height/{g}-{a}-{m}-{w}-{h}',k*wh)
                    for p,wp in P.items():
                        if p: add(f'macrodetails/proportions/{g}-{a}-{m}-{w}-{p}',k*wp)
    for n,w in extra.items(): add(n,w)
    if raw: return v
    F=base()[2]; Gn=base()[4]; b=np.unique(F[Gn=='body']); v=v*.1; v[:,1]-=v[b,1].min(); return np.stack([v[:,0],-v[:,2],v[:,1]],1)
def rig(v,name='game_engine'):
    j=json.load(open(D+f'rigs/standard/rig.{name}.json')); j=j.get('bones',j); F,G=base()[2],base()[4]; out={}
    cube=lambda n:v[np.unique(F[G==n])].mean(0)
    def pt(e): return cube(e['cube_name']) if e.get('strategy')=='CUBE' else v[e['vertex_index']] if e['strategy']=='VERTEX' else v[e['vertex_indices']].mean(0)
    for n,b in j.items(): out[n]=dict(head=pt(b['head']),tail=pt(b['tail']),parent=b['parent'])
    w=json.load(open(D+f'rigs/standard/weights.{name}.json'))['weights']; names=list(out); Wt=np.zeros((len(v),len(names)))
    for n,l in w.items():
        for i,x in l: Wt[i,names.index(n)]=x
    return out,names,Wt/np.maximum(Wt.sum(1,keepdims=True),1e-9)
if __name__=='__main__':
    F,G=base()[2],base()[4]; bi=np.unique(F[G=='body'])
    for g in (1,0):
        v=body(g); print(g,v[bi].min(0),v[bi].max(0),(v[bi].max(0)-v[bi].min(0))[2]); r,n,W=rig(v); print({k:r[k]['head'].round(3).tolist() for k in ['head','neck_01','hand_l','foot_l','pelvis','thumb_01_l']}, W.sum(1)[bi].min())

"""Head, hair and hats of one person, put on the cached body: heads.py man woman"""
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import bpy, pickle, numpy as np, ict, rast, pose, person, pack, hair as HR, strands as ST, hats
from assemble import simplify, NROW, UVM; from head import ao; from mathutils.bvhtree import BVHTree
unit=lambda n:n/np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-9)
def take(p,f): u=np.unique(f); mp=-np.ones(len(p['v']),int); mp[u]=np.arange(len(u)); return {**{k:x[u] for k,x in p.items() if k!='F'},'F':mp[f]}
def light(p,target): return take(p,simplify(p['F'],p['v'],np.c_[p['n'],p['uv']*2],[.03]*3+[.05]*2,target)[0])
def neck(Hf,C,name): # the scanned neck flares out at its base: draw it in under the collar
    J,chin,yf=C['J'],C['chin'],C['yf']; tilt=(.36,.100) if name=='man' else (.40,.030); nr=np.array([0,-tilt[0],1.]); nr/=np.linalg.norm(nr); v=Hf['v']; dn=(v-np.array([0,yf,chin[2]-tilt[1]]))@nr; jn,jh=J['neck_01'],J['head']; ax=(jh-jn)/np.linalg.norm(jh-jn); w=v-jn; h=w@ax; radial=w-h[:,None]*ax; rad=np.linalg.norm(radial,axis=1); R=.067 if name=='man' else .058
    k=np.clip((chin[2]-.030-v[:,2])/.03,0,1)*np.clip((.085-h)/.02,0,1); Hf['v']=v-radial*((1-np.minimum(1,R/np.maximum(rad,1e-6)))*k)[:,None]; F0=Hf['F'][dn[Hf['F']].min(1)>-.035]
    f,err=simplify(F0,Hf['v'],np.c_[Hf['n'],Hf['uv'],Hf['K'][:,2]/255],[.05]*3+[.3]*2+[.05],5900); return take(Hf,f)
PAL=dict(man=[(.031,.019,.012,0),(.30,.305,.32,8),(.0105,.0165,.040,7),(.050,.078,.135,3),(0,0,0,0),(.010,.015,.033,4),(.62,.60,.56,4),(.52,.44,.31,5)],woman=[(.085,.042,.021,0),(.6,.6,.6,0),(.50,.42,.31,2),(.026,.034,.052,3),(.010,.030,.019,5),(.30,.165,.035,2),(.5,.4,.1,4),(0,0,0,0)])
def main(name):
    C=pickle.load(open(f'{ict.R}/cache/final_{name}.pkl','rb')); M,names=C['M'],C['names']; nK=len(M); hb=names.index('head'); H=person.build_head(name); q,m,V,Bv,rig,_,Wt,(c1,R1,c2,R2)=H; eye=(c1+c2)/2
    person.skin_atlas(name); heads=person.head_parts(name,H); heads[0]=neck(heads[0],C,name); heads[1]=light(heads[1],260); heads[2]=light(heads[2],420); heads[3]=light(heads[3],420)
    Ff,_=rast.tris(m['F'][:14034],m['T'][:14034]); sk=ST.Skull(V,Ff,eye); R=np.random.default_rng; hair={}
    if name=='man': hair[1]=ST.quiff(V,Ff,eye,R(12),sk); hat,rf=hats.cap(sk,eye); hair[2]=ST.quiff(V,Ff,eye,R(12),sk,hat=rf)
    else:
        top=ST.updo(V,Ff,eye,R(21),sk,knot=False); cs=(C['cols'][0],sum(C['cols'][1:],[])); hair[1]=[ST.merge([top,x]) for x in HR.drop_cards([HR.lob(V,Ff,eye,R(22),c,n=300,tucked=True,below=lambda y:0*y+eye[2]+.055) for c in cs])]; hat,rf=hats.beanie(sk,eye); res=[HR.lob(V,Ff,eye,R(21),cols,n=560,below=rf) for cols in (C['cols'][0],sum(C['cols'][1:],[]))]; hair[2]=HR.drop_cards(res)
    solid=[]
    for k in range(nK):
        o=0;v=[];F=[]
        for x,f in [(pose.lbs(heads[0]['v'],heads[0]['W_'],M[k]),heads[0]['F'])]+C['sol'][k]: v.append(x); F.append(f+o); o+=len(x)
        solid.append(BVHTree.FromPolygons(np.concatenate(v).tolist(),np.concatenate(F).tolist()))
    hc=np.exp(-(HR.dist_scalp(V,eye,heads[0]['v'],'m' if name=='man' else 'f')/.010)**2)*.28; onehot=np.zeros(len(names)); onehot[hb]=1; final=[]
    hat['W_']=np.tile(onehot,(len(hat['v']),1))
    for p in heads+[hat]:
        kind=p['K'][0,0]
        if kind in(1,2): A=[p['ao']]*nK
        else:
            A=[ao(pose.lbs(p['v'],p['W_'],M[k]),unit(np.einsum('vij,vj->vi',np.einsum('vb,bij->vij',p['W_'],M[k])[:,:3,:3],p['n'])),[solid[k]],20,.30,2.5e-3) for k in (0,1)]; A=[A[0]]+[A[1]]*(nK-1)
            if 'ao' in p: A=[np.minimum(a*1.05,p['ao'])*(1-(hc if p is heads[0] else 0)) for a in A]
        final.append(dict(V=[p['v']]*nK,N=[p['n']]*nK,A=A,uv=p['uv'],W_=p['W_'],K=p['K'],F=p['F'],set=2 if p is hat else 0))
    for s,h in hair.items():
        hs=[h[0]]+[h[1]]*(nK-1) if isinstance(h,list) else [h]*nK; h=hs[0]; final.append(dict(V=[x['v'] for x in hs],N=[x['n'] for x in hs],A=[x['ao'] for x in hs],uv=h['uv'],W_=np.tile(onehot,(len(h['v']),1)),K=h['K'],F=h['F'],set=s)); print('set',s,'hair',len(h['F']),'hat',len(hat['F']) if s==2 else 0)
    if os.environ.get('PREV'): import prev; prev.EYE[0]=q.get('eye',[.03])[0]; prev.sheet(final,PAL[name],name,eye,f'{ict.R}/out/p_{name}.jpg')
    c=pack.three(sk.C); person.finish(name,final+C['final'],names,C['poses'],[PAL[name]],{**q,'det':UVM/C['scale'],'cap':[float(c[0]),0.,float(c[2]),float(pack.three(hat['v'])[:,1].max())],'walkw':np.round(C['wk'],4).tolist()},None); 
if __name__=='__main__':
    for n in sys.argv[1:]: main(n)

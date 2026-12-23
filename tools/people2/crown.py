"""Puts one of the campus heads (assets/people, MIT) on a cached body: where it sits, which of our bones carry it, a hat made on its skull.
crown.py man:Male_Adult_08:cap woman:Female_Adult_01:beanie   (the head itself is not copied: the page draws it from its own file)"""
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import bpy, json, struct, pickle, numpy as np, ict, pack, person, strands as ST, hats, pose, rast; from PIL import Image; from head import ao; from mathutils.bvhtree import BVHTree
REPO=os.environ.get('REPO',os.path.join(os.path.dirname(os.path.abspath(__file__)),'../..'))+'/'
from heads import PAL, unit
def donor(n):
    b=open(f'{REPO}assets/people/{n}.bin','rb').read(); k=struct.unpack('<I',b[:4])[0]; H=json.loads(b[4:4+k]); T=dict(Int16Array='i2',Int8Array='i1',Uint16Array='u2',Uint8Array='u1'); P,N,U,J,W,K,I=[np.frombuffer(b,T[t],l,4+k+o) for t,o,l in H['parts']][:7]
    K=K.reshape(-1,4); I=I.reshape(-1,3).astype(int); F=json.load(open(REPO+'assets/faces/faces.json'))[n]; return dict(nm=n,v=P.reshape(-1,3)/12000.,n=N.reshape(-1,4)[:,:3]/127.,uv=U.reshape(-1,2)/65535.,J=J.reshape(-1,4).astype(int),W=W.reshape(-1,4)/255.,K=K,F=I[(K[I,0]==1).all(1)],cards=I[(K[I,0]==2).all(1)],skull=np.array(H['skull']),face=F)
CUT=dict(man=1.40,woman=1.375); COL=dict(man=(1.445,1.50),woman=(1.425,1.455)); RIM=dict(cap=(.050,.27),beanie=(.052,.42)); TAIL=dict(Female_Adult_01=(-.040,-.075,1.12)) # cloth line in front and behind; hat rim over the eyes and its tilt; how far a pony tail moves under a hat
S=dict(man=(1.0,.012,-.012),woman=(1.0,.003,-.004)) # size, then a shift back and up in metres
def behind(v,c,r): q=(v-c)/r; q[:,2]=np.maximum(q[:,2],0); return np.linalg.norm(q,axis=1) # below the middle of the skull the neck does not count
def main(name,dn,hk):
    C=pickle.load(open(f'{ict.R}/cache/final_{name}.pkl','rb')); M,names=C['M'],C['names']; nK=len(M); hb=names.index('head'); D=donor(dn); H=person.build_head(name); q=H[0]; c1,_,c2,_=H[7]; mine=(c1+c2)/2; e=np.array([0,*D['face']['eye'][1:3]]); s,dy,dz=S[name]
    T=np.array([0,mine[1]+dy,mine[2]+dz])-s*e; fit=lambda v:v*s+T; V=fit(D['v']); eye=fit(e); el=behind(D['v'],D['skull'][:3],D['skull'][3:]); tailv=(el>1.12)&(dn in TAIL)&(D['v'][:,1]>D['skull'][1]+.6*D['skull'][4]); sk=ST.Skull(V,D['F'][~tailv[D['F']].any(1)],eye); hat,rf=getattr(hats,hk)(sk,eye); one=np.zeros(len(names)); one[hb]=1; hat['W_']=np.tile(one,(len(hat['v']),1))
    vi=np.unique(D['F']); nb={3:'spine_03',4:'neck_01',5:'head'}; Wh=np.zeros((len(V),len(names)))
    for c in range(4):
        for b in np.unique(D['J'][:,c]): k=D['J'][:,c]==b; Wh[k,names.index(nb.get(int(b),'spine_03'))]+=D['W'][k,c]
    Wh/=np.maximum(Wh.sum(1,keepdims=True),1e-9); solid=[]
    for k in range(nK):
        o=0;v=[];F=[]
        for x,f in [(pose.lbs(V,Wh,M[k]),D['F'][~tailv[D['F']].any(1)])]+C['sol'][k]: v.append(x); F.append(f+o); o+=len(x)
        solid.append(BVHTree.FromPolygons(np.concatenate(v).tolist(),np.concatenate(F).tolist()))
    A=[ao(pose.lbs(hat['v'],hat['W_'],M[k]),unit(hat['n']@M[k][hb][:3,:3].T),[solid[k]],20,.30,2.5e-3) for k in (0,1)]; A=[A[0]]+[A[1]]*(nK-1)
    final=[dict(V=[hat['v']]*nK,N=[hat['n']]*nK,A=A,uv=hat['uv'],W_=hat['W_'],K=hat['K'],F=hat['F'],set=2)]
    im=np.asarray(Image.open(person.OUT+name+'_c.webp').convert('RGB'))/255.; im=np.where(im<=.04045,im/12.92,((im+.055)/1.055)**2.4); hu=C['final'][0]['uv']; hand=im[np.clip(((1-hu[:,1])*im.shape[0]).astype(int),0,im.shape[0]-1),np.clip((hu[:,0]*im.shape[1]).astype(int),0,im.shape[1]-1)].mean(0)
    top=max(p['V'][0][:,2].max() for p in C['final'] if p['K'][0,0]==4 and p['K'][0,1]!=6); cc=pack.three(sk.C); print(name,dn,'eye',np.round(eye,3),'shift',np.round(T,4),'collar top',round(top,3),'neck rim',np.round(V[vi][:,2].min(),3),'hat',len(hat['F']),'head',len(D['F'])+len(D['cards']),'hand',np.round(hand,3))
    meta={**q,'det':hats.UVM/C['scale'],'cap':[float(cc[0]),0.,float(cc[2]),float(pack.three(hat['v'])[:,1].max())],'walkw':np.round(C['wk'],4).tolist()}
    person.EXTRA=dict(head=dict(name=dn,scale=s,shift=np.round(T,5).tolist(),bones=[names.index(x) for x in ('spine_03','neck_01','head')],hand=np.round(hand,4).tolist(),cut=round(float((CUT[name]-T[2])/s),4),collar=[round(float((x-T[2])/s),4) for x in COL[name]],rim=[round(float(e[2]+RIM[hk][0]/s),4),RIM[hk][1],round(float(e[1]),4)],eyeY=round(float(e[1]),4),tail=TAIL.get(dn)))
    D['meta']=person.EXTRA['head']
    if os.environ.get('PREV'): preview(name,D,V,final+C['final'],hat,eye,sk,M,Wh)
    person.finish(name,final+C['final'],names,C['poses'],[PAL[name]],meta,None)
def tuck(v,c,r,rim,tail): # same as src/people2/head.js
    v=v.copy(); el=lambda v:np.linalg.norm((v-c)/r,axis=1); e=behind(v,c,r)
    if tail: t=1.*(e>tail[2])*(v[:,1]>c[1]+.6*r[1]); v[:,1]+=tail[0]*t; v[:,2]+=tail[1]*t
    h=v[:,2]-(rim[0]-rim[1]*np.clip(v[:,1]-rim[2],-.06,.2)); l=el(v); t=np.clip((h+.012)/.012,0,1)*(l>.96); return c+(v-c)*(1+(.96/l-1)*t)[:,None]
def preview(name,D,V,parts,hat,eye,sk,M,Wh):
    import prev; L=prev.lin; h=np.asarray(Image.open(f"{REPO}assets/people/{D['nm']}_h.webp").convert('RGBA'))/255.; h[...,:3]=L(h[...,:3]); w=h.shape[1]//2; rows=[]; m0=lambda p,w_:pose.lbs(p,w_,M[0]); vp=m0(V,Wh); c0,r0=D['skull'][:3],D['skull'][3:]
    for hatted in (0,1):
        v=D['v'].copy()
        if hatted: v=tuck(v,c0,r0,D['meta']['rim'],D['meta']['tail'])
        mm=D['meta']; vv=m0(v*mm['scale']+mm['shift'],Wh); ps=[]
        F1=D['F'][D['v'][D['F'],2].max(1)>D['meta']['cut']]; tl=D['meta']['tail']
        if hatted and tl: q=behind(D['v'],c0,r0)>tl[2]; q&=D['v'][:,1]>c0[1]+.6*r0[1]; F1=F1[q[F1].all(1)|~q[F1].any(1)]
        for kd,F in ((6,F1),(7,D['cards'])):
            u=D['uv'].copy(); u[:,0]=(np.clip(u[:,0],.003,.997)+(kd==7))*.5; u[:,1]=1-u[:,1]; K=np.zeros((len(v),4)); K[:,0]=kd; ps.append(dict(V=[vv],N=[D['n']],A=[np.ones(len(v))],uv=u,K=K,F=F))
        for p in parts:
            if p.get('set',0) in (0,2 if hatted else 0): ps.append({**p,'V':[m0(p['V'][0],p['W_'])],'N':[unit(np.einsum('vij,vj->vi',np.einsum('vb,bij->vij',p['W_'],M[0])[:,:3,:3],p['N'][0]))]})
        ey=(vv[np.linalg.norm(D['v']-[.03,*D['face']['eye'][1:3]],axis=1).argmin()])*[0,1,1]; prev.DON=h
        rows.append(np.concatenate([prev.view(ps,PAL[name],name,ey+np.array([x,y+.08,z]),ey+np.array([0,.075,-.05+dz]),36) for x,y,z,dz in ((.20,-.70,.02,0),(-.70,-.08,.03,0),(.35,.62,.12,0))],1))
    Image.fromarray(np.concatenate(rows)).save(f'{ict.R}/out/p_{name}.jpg',quality=90)
if __name__=='__main__':
    for a in sys.argv[1:]: main(*a.split(':'))

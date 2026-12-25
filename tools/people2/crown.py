"""Puts one of the campus heads (assets/people, MIT) on a cached body: where it sits, which of our bones carry it, a hat made on its skull.
crown.py man:Male_Adult_08:cap,Male_Adult_10:beanie woman:Female_Adult_01:beanie,Female_Adult_04:-   (the head itself is not copied: the page draws it from its own file)"""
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
def neckline(name,C,Vs):
    """the head's own neck is wider than the one the clothes were cut for: lift the shirt out of it, open the jacket a little and lay a knitted crew band round the neck"""
    P=[{**p,'V':[np.array(x,float) for x in p['V']],'N':[np.array(x,float) for x in p['N']]} for p in C['final']]; ts=[BVHTree.FromPolygons(V.tolist(),F.tolist()) for V,F in Vs]; yn=C['J']['neck_01'][1]; ss=lambda a,b,x:(lambda q:q*q*(3-2*q))(np.clip((x-a)/(b-a),0,1))
    def sd(x): # the nearest of all the heads this body may wear
        best=None
        for t in ts:
            a,n,_,d=t.find_nearest(x.tolist()); a=np.array(a); n=np.array(n); q=(a,n,(x-a)@n)
            if best is None or -.04<q[2]<best[2]: best=q
        return best
    for p in P:
        k=p['K'][0]
        if k[0]!=4: continue
        for v in p['V']:
            if k[1]==1:
                for i in np.where((v[:,2]>1.385)&(np.abs(v[:,0])<.085))[0]:
                    for _ in range(3):
                        a,n,d=sd(v[i])
                        if d>=.0035 or d<-.04: break
                        v[i]=a+n*.0036
            elif k[1] in (2,7):
                for i in np.where((v[:,2]>1.30)&(v[:,1]<yn-.02)&(np.abs(v[:,0])<.10))[0]:
                    x=v[i].copy(); _,_,d0=sd(x); w=.020*ss(1.30,1.41,x[2])*max(0,1-abs(x[0])/.10); x[0]+=np.sign(x[0])*w
                    if x[2]>1.41 and d0<.03: a,n,d=sd(x); x=a+n*max(d0,.0095)
                    v[i]=x
    # the band follows a plane, low in front and high behind
    na=56; an=np.linspace(-np.pi,np.pi,na+1); zf,sl=BAND; c=np.array([0,yn-.004]); prof=[(.0175,-.0015),(.0190,.0022),(.0165,.0046),(.0090,.0058),(.0015,.0050),(-.0080,.0032)]; v=[];n=[];uv=[];L=0;last=None
    # the skin ends in a ragged edge under the shirt: measure the neck a little above it, all round, and carry that shape down
    def rad(a): return np.nanmax([np.r_[rad1(a,t),0] for t in ts],0)[:4]
    def rad1(a,t):
        d=np.array([np.sin(a),-np.cos(a),0]); y=c[1]-.055*np.cos(a); r=[]
        for up in (.017,.022,.027,.032):
            for _ in range(4): z=zf+sl*(y-(c[1]-.055))+up; o=np.array([0,c[1],z])+d*.2; q=t.ray_cast(o.tolist(),(-d).tolist()); y=q[0][1] if q[0] else y
            k=(np.array(q[0])[:2]-c)@d[:2] if q[0] else 0; r.append(k if k>.040 else np.nan)
        return r
    R=np.array([rad(a) for a in an[:-1]]); R=np.where(np.isnan(R)|(R>.095),np.nan,R); r0=np.nanmax(R,1); r0=np.where(np.isnan(r0),np.interp(an[:-1],an[:-1][~np.isnan(r0)],r0[~np.isnan(r0)]),r0)
    for _ in range(3): r0=.5*r0+.25*(np.roll(r0,1)+np.roll(r0,-1))
    r0=np.minimum(r0,.080-.024*np.clip(-np.cos(an[:-1])+.3,0,1)); r0=np.r_[r0,r0[:1]] # behind, it stays inside the collar
    for a,r in zip(an,r0):
        d=np.array([np.sin(a),-np.cos(a),0]); b=np.r_[c,0]+d*r; L+=0 if last is None else np.linalg.norm(b-last); last=b
        for h,o in prof: x=b+d*(o+.10*(.017-h)); x[2]=zf+sl*(x[1]-(c[1]-.055))+h; v.append(x); uv.append((L,h))
    v=np.array(v); m=len(prof)
    v=v.reshape(na+1,m,3); q=v[:-1].copy()
    for _ in range(2): q=.5*q+.25*(np.roll(q,1,0)+np.roll(q,-1,0))
    v=np.concatenate([q,q[:1]]).reshape(-1,3); i=(np.arange(na)[:,None]*m+np.arange(m-1)[None]).ravel(); Q=np.c_[i,i+m,i+m+1,i+1]; import xpbd; n=xpbd.vnorm(v,Q); a,b=np.arange(m),na*m+np.arange(m); s=unit(n[a]+n[b]); n[a]=n[b]=s
    if ((n*(v-np.r_[c,0]*[1,1,0]))[:,:2].sum(1)).mean()<0: n=-n; Q=Q[:,::-1]
    K=np.zeros((len(v),4)); K[:,0]=4; K[:,1]=1; K[:,2]=255; K[:,3]=255; band=dict(v=v,n=n,uv=np.array(uv)/4+.25,F=np.concatenate([Q[:,[0,1,2]],Q[:,[0,2,3]]]),K=K)
    return P,band
BAND=(1.431,.40) # height of the band's lower edge in front, and how it climbs to the back
def phone(B,rig):
    """a plain dark phone lying in the right hand"""
    h=lambda b:rig[b]['head']; w=h('hand_r'); k=(h('index_01_r')+h('pinky_01_r'))/2; f=unit((h('middle_02_r')-h('hand_r'))[None])[0]; a=h('index_01_r')-h('pinky_01_r'); a=unit((a-(a@f)*f)[None])[0]; n=np.cross(f,a); n*=-np.sign(n[2]) # out of the palm
    c=k+f*.022+n*.030; L,Wd,T=.147,.071,.008; v=[];nn=[];F=[]
    cs=[(x*(L/2-.006)+np.cos(t)*.006*0+.006*np.cos(t),y*(Wd/2-.006)+.006*np.sin(t)) for x,y,t0 in ((1,1,0),(-1,1,np.pi/2),(-1,-1,np.pi),(1,-1,1.5*np.pi)) for t in t0+np.linspace(0,np.pi/2,4)]; m=len(cs)
    for z,sg in ((T/2,1),(-T/2,-1)): o=len(v); v+=[c+f*x+a*y+n*z for x,y in cs]; nn+=[n*sg]*m; F+=[(o,o+i,o+i+1)[::1] for i in range(1,m-1)]
    for i in range(m): (x,y),(x2,y2)=cs[i],cs[(i+1)%m]; e=unit((f*(y2-y)-a*(x2-x))[None])[0]; o=len(v); v+=[c+f*x+a*y+n*T/2,c+f*x2+a*y2+n*T/2,c+f*x2+a*y2-n*T/2,c+f*x+a*y-n*T/2]; nn+=[e]*4; F+=[(o,o+1,o+2),(o,o+2,o+3)]
    K=np.zeros((len(v),4)); K[:,0]=4; K[:,1]=6; return dict(v=np.array(v),n=np.array(nn),uv=np.full((len(v),2),.5),F=np.array(F),K=K)
def main(name,*specs):
    specs=[x.split(':') for x in specs]; dn,hk=specs[0]
    C=pickle.load(open(f'{ict.R}/cache/final_{name}.pkl','rb')); M,names=C['M'],C['names']; nK=len(M); hb=names.index('head'); D=donor(dn); H=person.build_head(name); q=H[0]; c1,_,c2,_=H[7]; mine=(c1+c2)/2; e=np.array([0,*D['face']['eye'][1:3]]); s,dy,dz=S[name]
    T=np.array([0,mine[1]+dy,mine[2]+dz])-s*e; fit=lambda v:v*s+T; V=fit(D['v']); eye=fit(e); el=behind(D['v'],D['skull'][:3],D['skull'][3:]); tailv=(el>1.12)&(dn in TAIL)&(D['v'][:,1]>D['skull'][1]+.6*D['skull'][4]); sk=ST.Skull(V,D['F'][~tailv[D['F']].any(1)],eye); hat,rf=getattr(hats,hk)(sk,eye); one=np.zeros(len(names)); one[hb]=1; hat['W_']=np.tile(one,(len(hat['v']),1))
    vi=np.unique(D['F']); nb={3:'spine_03',4:'neck_01',5:'head'}; Wh=np.zeros((len(V),len(names)))
    for c in range(4):
        for b in np.unique(D['J'][:,c]): k=D['J'][:,c]==b; Wh[k,names.index(nb.get(int(b),'spine_03'))]+=D['W'][k,c]
    Wh/=np.maximum(Wh.sum(1,keepdims=True),1e-9); solid=[]; from scipy.spatial import cKDTree
    if name=='man': C['final'],band=neckline(name,C,[(fit(d['v']),d['F']) for d in [donor(x[0]) for x in specs]]); band['W_']=Wh[vi][cKDTree(V[vi]).query(band['v'])[1]]
    for k in range(nK):
        o=0;v=[];F=[]
        for x,f in [(pose.lbs(V,Wh,M[k]),D['F'][~tailv[D['F']].any(1)])]+C['sol'][k]: v.append(x); F.append(f+o); o+=len(x)
        solid.append(BVHTree.FromPolygons(np.concatenate(v).tolist(),np.concatenate(F).tolist()))
    A=[ao(pose.lbs(hat['v'],hat['W_'],M[k]),unit(hat['n']@M[k][hb][:3,:3].T),[solid[k]],20,.30,2.5e-3) for k in (0,1)]; A=[A[0]]+[A[1]]*(nK-1)
    # what a person may carry or wear, each a set of triangles of its own: 0 always, 1 nothing, then cup, phone and the hats
    names_=['base','bare','cup','phone']; rigid=lambda p,b,A,k:dict(V=[p['v']]*nK,N=[p['n']]*nK,A=A,uv=p['uv'],W_=np.tile(np.eye(len(names))[names.index(b)],(len(p['v']),1)),K=p['K'],F=p['F'],set=k)
    for p in C['final']:
        if p['K'][0,0]==4 and p['K'][0,1]==6 and name=='man': p['set']=2
    ph=phone(H[3],H[4]); final=[rigid(ph,'hand_r',[np.full(len(ph['v']),.8)]*nK,3)]; hats_=[]
    for i,(d_,k_) in enumerate(specs):
        if k_=='-': continue
        if i==0: h_,A_=hat,A
        else:
            Dd=donor(d_); V2=fit(Dd['v']); e2=behind(Dd['v'],Dd['skull'][:3],Dd['skull'][3:]); tv=(e2>1.12)&(Dd['v'][:,1]>Dd['skull'][1]+.6*Dd['skull'][4]); f2=Dd['F'][~tv[Dd['F']].any(1)]; s2=ST.Skull(V2,f2,eye); h_,_=getattr(hats,k_)(s2,eye); t2=BVHTree.FromPolygons(V2.tolist(),f2.tolist()); A_=[ao(h_['v'],h_['n'],[t2],20,.30,2.5e-3)]*nK
        final.append(rigid(h_,'head',A_,len(names_))); names_.append(d_+':'+k_); hats_.append((d_,k_,len(h_['F'])))
    print('hats',hats_)
    if name=='man':
        A=[ao(pose.lbs(band['v'],band['W_'],M[k]),unit(np.einsum('vij,vj->vi',np.einsum('vb,bij->vij',band['W_'],M[k])[:,:3,:3],band['n'])),[solid[k]],20,.30,2.5e-3) for k in (0,1)]; C['final'].append(dict(V=[band['v']]*nK,N=[band['n']]*nK,A=[A[0]]+[A[1]]*(nK-1),uv=band['uv'],W_=band['W_'],K=band['K'],F=band['F']))
    im=np.asarray(Image.open(person.OUT+name+'_c.webp').convert('RGB'))/255.; im=np.where(im<=.04045,im/12.92,((im+.055)/1.055)**2.4); hu=C['final'][0]['uv']; hand=im[np.clip(((1-hu[:,1])*im.shape[0]).astype(int),0,im.shape[0]-1),np.clip((hu[:,0]*im.shape[1]).astype(int),0,im.shape[1]-1)].mean(0)
    top=max(p['V'][0][:,2].max() for p in C['final'] if p['K'][0,0]==4 and p['K'][0,1]!=6); cc=pack.three(sk.C); print(name,dn,'eye',np.round(eye,3),'shift',np.round(T,4),'collar top',round(top,3),'neck rim',np.round(V[vi][:,2].min(),3),'hat',len(hat['F']),'head',len(D['F'])+len(D['cards']),'hand',np.round(hand,3))
    meta={**q,'det':hats.UVM/C['scale'],'cap':[float(cc[0]),0.,float(cc[2]),float(pack.three(hat['v'])[:,1].max())],'walkw':np.round(C['wk'],4).tolist()}
    person.EXTRA=dict(head=dict(name=dn,scale=s,shift=np.round(T,5).tolist(),bones=[names.index(x) for x in ('spine_03','neck_01','head')],hand=np.round(hand,4).tolist(),cut=round(float((CUT[name]-T[2])/s),4),collar=[round(float((x-T[2])/s),4) for x in COL[name]],rim=[round(float(e[2]+RIM[hk][0]/s),4),RIM[hk][1],round(float(e[1]),4)],rims={k:[round(float(e[2]+a/s),4),b,round(float(e[1]),4)] for k,(a,b) in RIM.items()},tails=TAIL,line=[round(float((BAND[0]-T[2])/s),4),BAND[1],round(float((C['J']['neck_01'][1]-.059-T[1])/s),4)] if name=='man' else None,eyeY=round(float(e[1]),4),tail=TAIL.get(dn)))
    rg=H[4]; person.EXTRA['setNames']=names_; person.EXTRA['rig']=dict(names=names,parent=[names.index(rg[b]['parent']) if rg[b]['parent'] in names else -1 for b in names],head=[np.round(rg[b]['head'],4).tolist() for b in names])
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
        rows.append(np.concatenate([prev.view(ps,PAL[name],name,ey+np.array([x,y+.08,z]),ey+np.array([0,.075,-.05+dz]),36) for x,y,z,dz in ((.0,-.75,.0,-.06),(.20,-.70,.02,0),(-.70,-.08,.03,0),(.35,.62,.12,0))],1))
    Image.fromarray(np.concatenate(rows)).save(f'{ict.R}/out/p_{name}.jpg',quality=90)
if __name__=='__main__':
    for a in sys.argv[1:]: main(a.split(':')[0],*a.split(':',1)[1].split(','))

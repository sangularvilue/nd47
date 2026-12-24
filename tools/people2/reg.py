# one-time map: ICT face texel -> MakeHuman skin UV
import sys,os; sys.path.insert(0,os.path.dirname(__file__))
import bpy, numpy as np, json, gzip, ict, mh
from mathutils.bvhtree import BVHTree
from scipy.interpolate import RBFInterpolator
from scipy.spatial import cKDTree
L68=[int(x) for x in "1225 1888 1052 367 1719 1722 2199 1447 966 3661 4390 3927 3924 2608 3272 4088 3443 268 493 1914 2044 1401 3615 4240 4114 2734 2509 978 4527 4942 4857 1140 2075 1147 4269 3360 1507 1542 1537 1528 1518 1511 3742 3751 3756 3721 3725 3732 5708 5695 2081 0 4275 6200 6213 6346 6461 5518 5957 5841 5702 5711 5533 6216 6207 6470 5517 5966".split()]
m=ict.load(); I=m['v'][:,[0,2,1]]*[1,-1,1]*.01; IF=m['F'][:11144]; IF=IF[(IF[:,0]<6706)|(IF[:,0]>6705)]
B=mh.body(.5); BF=mh.base()[2]; BT=mh.base()[3]; vt=mh.base()[1]; G=mh.base()[4]
fl=lambda n:np.unique(BF[[int(k) for k in json.load(gzip.open(mh.D+f'uv_layers/{n}.json.gz'))]])
r,_,_=mh.rig(B); hz=r['neck_01']['head'][2]-.02
hf=np.where((G=='body')&(B[BF][:,:,2].min(1)>hz))[0]
_bv=BVHTree.FromPolygons(B.tolist(),BF[hf].tolist()); _c=B[BF[hf]].mean(1); _eye=[B[np.unique(BF[G==f'helper-{n}-eye'])].mean(0) for n in 'lr']; keep=[]
for i,c in zip(hf,_c):
    f=B[BF[i]]; n=np.cross(f[2]-f[0],f[3]-f[1]); n/=np.linalg.norm(n)+1e-12; dirs=[n+[0,-.4,0]]+([] if min(np.linalg.norm(c-e) for e in _eye)<.022 or (abs(c[0])<.035 and c[1]<-.08 and c[2]<1.525 and c[2]>1.48) else [n,n+[0,.4,0],[np.sign(c[0]),0,0]])
    ok=min(np.linalg.norm(c-e) for e in _eye)>.0168 and any(_bv.ray_cast((c+n*1.5e-3).tolist(),(np.array(d)/np.linalg.norm(d)).tolist())[0] is None for d in dirs); keep.append(ok)
hf=hf[np.array(keep)]; H=BF[hf]; HT=BT[hf]
used=np.unique(H)
lips=fl('lips_solid'); lids=fl('eyelids_solid')
def ext(idx,f): return idx[np.argmax(f(B[idx]))]
P={} # name->(MH vertex, ICT point)
cube=lambda n:B[np.unique(BF[G==n])].mean(0)
# visible lips: ray from front
bv=BVHTree.FromPolygons(B.tolist(),H.tolist()); 
def vis(i): h=bv.ray_cast((B[i]+[0,-.3,0]).tolist(),(0,1,0)); return h[0] is not None and abs(h[0].y-B[i][1])<.0015
lv=np.array([i for i in lips if vis(i)]); mid=lv[abs(B[lv,0])<.004]
print('lips',len(lips),len(lv),len(mid))
P['mR']=(ext(lv,lambda p:-p[:,0]),I[L68[48]]);P['mL']=(ext(lv,lambda p:p[:,0]),I[L68[54]]);P['mT']=(ext(mid,lambda p:p[:,2]),I[L68[51]]);P['mB']=(ext(mid,lambda p:-p[:,2]),I[L68[57]])
for s,n,o,i_,t,b in [(1,'l',45,42,(43,44),(46,47)),(-1,'r',36,39,(37,38),(40,41))]:
    c=cube(f'joint-{n}-eye'); d=np.linalg.norm(B[used]-c,axis=1); eye=B[np.unique(BF[G==f'helper-{n}-eye'])]; rad=np.linalg.norm(eye-c,axis=1).max(); print('eye',c,rad)
    e=used[(d<rad*1.12)&(B[used,1]<c[1]-rad*.3)]; e=np.array([k for k in e if vis(k)]); print(len(e))
    P['o'+n]=(ext(e,lambda p:s*p[:,0]),I[L68[o]]);P['i'+n]=(ext(e,lambda p:-s*p[:,0]),I[L68[i_]])
    col=e[abs(B[e,0]-c[0])<.004]; z=np.sort(np.array([B[k,2] for k in col])); g=np.argmax(np.diff(z)); print('open',z[g],z[g+1]) if len(z)>1 else 0
    if len(z)>1: P['t'+n]=(col[np.argmin(abs(B[col,2]-z[g+1]))],(I[L68[t[0]]]+I[L68[t[1]]])/2);P['b'+n]=(col[np.argmin(abs(B[col,2]-z[g]))],(I[L68[b[0]]]+I[L68[b[1]]])/2)
ctr=used[abs(B[used,0])<.002]; P['nose']=(ext(ctr,lambda p:-p[:,1]),I[L68[30]])
ch=ctr[B[ctr,2]<B[P['mB'][0],2]-.015]; P['chin']=(ext(ch,lambda p:-p[:,1]-.5*p[:,2]),I[np.array(range(9409))[abs(I[:9409,0])<.002]][np.argmax((-I[:9409][abs(I[:9409,0])<.002][:,1]-.5*I[:9409][abs(I[:9409,0])<.002][:,2])*(I[:9409][abs(I[:9409,0])<.002][:,2]<I[L68[57],2]-.012)-9*(I[:9409][abs(I[:9409,0])<.002][:,2]>=I[L68[57],2]-.012))])
for s,n in [(1,'L'),(-1,'R')]:
    for nm,f in [('eo',lambda p:s*p[:,0]),]:
        up=used[B[used,2]>B[P['mT'][0],2]]; iu=np.arange(9409)[I[:9409,2]>I[L68[51],2]]
        P[nm+n]=(ext(up,f),I[iu[np.argmax(f(I[iu]))]])
P['top']=(ext(used,lambda p:p[:,2]),I[np.argmax(I[:11248,2])])
for k,(a,b) in P.items(): print(k,a,B[a].round(4),np.round(b,4))
A=np.array([B[a] for a,_ in P.values()]); T=np.array([b for _,b in P.values()])
# similarity, then thin plate, then closest-point refinement
s=np.sqrt(((T-T.mean(0))**2).sum()/((A-A.mean(0))**2).sum()); U,_,Vt=np.linalg.svd((T-T.mean(0)).T@(A-A.mean(0))); Rm=U@np.diag([1,1,np.linalg.det(U@Vt)])@Vt
X=(B[used]-A.mean(0))@Rm.T*s+T.mean(0); A2=(A-A.mean(0))@Rm.T*s+T.mean(0); X=X+RBFInterpolator(A2,T-A2,kernel='thin_plate_spline',smoothing=1e-7)(X)
rm=-np.ones(len(B),int); rm[used]=np.arange(len(used)); Hf=rm[H]
def normals(V,F):
    n=np.zeros_like(V); f=V[F]; fn=np.cross(f[:,2]-f[:,0],f[:,3]-f[:,1]); [np.add.at(n,F[:,k],fn) for k in range(4)]; return n/np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-12)
ib=BVHTree.FromPolygons(I.tolist(),[[int(x) for x in f if x>=0] for f in IF]); In=normals(I,np.where(IF<0,IF[:,:1],IF))
E=np.concatenate([Hf[:,[a,(a+1)%4]] for a in range(4)]); import scipy.sparse as sp
W=sp.coo_matrix((np.ones(len(E)*2),(np.r_[E[:,0],E[:,1]],np.r_[E[:,1],E[:,0]])),(len(X),len(X))).tocsr(); W.data[:]=1; W=sp.diags(1/W.sum(1).A1)@W
L=np.array([rm[a] for a,_ in P.values()])
for it in range(40):
    N=normals(X,Hf); d=np.zeros_like(X); w=np.zeros(len(X))
    for i in range(len(X)):
        q=ib.find_nearest(X[i].tolist(),.03)
        if q[0] is None: continue
        if np.dot(np.array(q[1]),N[i])>.5: d[i]=np.array(q[0])-X[i]; w[i]=1
    d[L]=T-X[L]; w[L]=8
    k=max(2,int(30-it*.8)); D=d*w[:,None]; Q=w.copy()
    for _ in range(k): D=.5*D+.5*(W@D); Q=.5*Q+.5*(W@Q)
    X+=D/np.maximum(Q,1e-3)[:,None]*.6
    if it%10==9: print(it,'median residual mm',np.median(np.linalg.norm(d[w==1],axis=1))*1000)
np.savez(ict.R+'/cache/reg.npz',X=X,Hf=Hf,HT=HT)
import cyc
cyc.reset(); im=[f for f in os.listdir(ict.R+'/dl/makehuman_system_assets_cc0/skins/young_caucasian_female2') if f.endswith('.png')][0]
cyc.mesh('a',X,Hf,uv=vt,T=HT,img=ict.R+'/dl/makehuman_system_assets_cc0/skins/young_caucasian_female2/'+im); cyc.shot(ict.R+'/out/reg.jpg',(.28,-1.1,.02),(0,0,-.005),100,(700,800))

"""Second reading of the 2017 USGS lidar for rooftop plant: what stands on the flat roofs as the campus draws them now (after every hall was reworked) and is not in units.json yet.

  python tools/roofs_rest.py points.npz buildings.json assets/roofs/units.json [extra ids to leave out ...]
points.npz: P (x, y, z in plan metres, z over sea level), N (returns), C (class). buildings.json: {b: [{id, k, ax, g (base over the datum), bt, m}]} as the page has them after prepareSignature.
Appends rows [x, y, size along, size across, turn, roof height, height above roof]. Left out: residence halls (theirs is another reading), halls younger than the lidar, strips along parapets, and what has the returns of a tree.
"""
import json,numpy as np,sys
from scipy import ndimage as nd
d=json.load(open(sys.argv[2]));U=json.load(open(sys.argv[3]));OUT={int(v) for v in sys.argv[4:]}
z=np.load(sys.argv[1]);P=z['P'];N=z['N'];C=z['C'];k=(P[:,0]>-760)&(P[:,0]<1060)&(P[:,1]>-1140)&(P[:,1]<700)&(C!=2);P=np.c_[P[k],(N[k]%16>1)].astype('f4')
o=np.lexsort((P[:,0],np.floor(P[:,1]/10)));P=P[o];row=np.floor(P[:,1]/10).astype(int);R=np.unique(row,return_index=True);start=dict(zip(R[0],R[1]));
def grab(x0,x1,y0,y1):
  L=[]
  for r in range(int(np.floor(y0/10)),int(np.floor(y1/10))+1):
    if r not in start: continue
    a=start[r];nx=[v for q,v in start.items() if q==r+1];b=nx[0] if nx else len(P);i,j=a+np.searchsorted(P[a:b,0],x0),a+np.searchsorted(P[a:b,0],x1);L.append(P[i:j])
  q=np.concatenate(L) if L else P[:0];return q[(q[:,1]>y0)&(q[:,1]<y1)]
out={}
for b in d['b']:
  if not b['m'] or b['id']>=2**32 or b['k']==1 or b['bt'] in('roof','dormitory') or b['id'] in OUT or b['nu']: continue
  c,s=np.cos(b['ax']),np.sin(b['ax']);M=b['m'];A=np.array([[m[0]*c+m[1]*s,-m[0]*s+m[1]*c,*((m[3],m[2]) if m[4] else (m[2],m[3])),m[5],m[6],m[7],m[4],m[8]] for m in M],float)
  u0,u1=(A[:,0]-A[:,2]).min(),(A[:,0]+A[:,2]).max();v0,v1=(A[:,1]-A[:,3]).min(),(A[:,1]+A[:,3]).max();cw=.5;nu,nv=int((u1-u0)/cw)+1,int((v1-v0)/cw)+1
  if nu*nv>400000: continue
  X=[(u*c-v*s,u*s+v*c) for u in(u0,u1) for v in(v0,v1)];xs=[p[0] for p in X];ys=[p[1] for p in X];q=grab(min(xs),max(xs),min(ys),max(ys))
  if len(q)<200: continue
  qu,qv=q[:,0]*c+q[:,1]*s,-q[:,0]*s+q[:,1]*c;i,j=((qu-u0)/cw).astype(int),((qv-v0)/cw).astype(int);ok=(i>=0)&(i<nu)&(j>=0)&(j<nv);T=np.full((nu,nv),np.nan,'f4');t=np.full(nu*nv,-99,'f4');np.maximum.at(t,i[ok]*nv+j[ok],q[ok,2]-223-b['g']);t[t<-90]=np.nan;T=t.reshape(nu,nv);mr=(np.bincount(i[ok]*nv+j[ok],q[ok,3],nu*nv)/np.maximum(1,np.bincount(i[ok]*nv+j[ok],minlength=nu*nv))).reshape(nu,nv)
  gu,gv=np.meshgrid(u0+(np.arange(nu)+.5)*cw,v0+(np.arange(nv)+.5)*cw,indexing='ij');Z=np.full((nu,nv),-99.);flat=np.zeros((nu,nv),bool)
  for a in A:
    du,dv=np.abs(gu-a[0]),np.abs(gv-a[1]);ins=(du<a[2]+.3)&(dv<a[3]+.3)
    if a[5]==0: h=np.full_like(Z,a[4])
    else:
      al,ac=(a[3],a[2]) if a[7] else (a[2],a[3]);dl,dc=(dv,du) if a[7] else (du,dv);half=ac if a[5]==1 else min(al,ac);t2=(ac-dc)/half
      if a[5]==2:t2=np.minimum(t2,(al-dl)/half)
      h=a[4]+a[6]*np.clip(t2,0,1)
      if a[8]:h=np.minimum(h,a[8])
    up=ins&(h>Z);Z[up]=h[up];flat[up]=a[5]==0
  F=T.copy();mi=np.isnan(F);
  if mi.any() and (~mi).any():ii=nd.distance_transform_edt(mi,return_distances=False,return_indices=True);F=F[tuple(ii)]
  F=nd.median_filter(F,3);ed=nd.maximum_filter(Z,5)-nd.minimum_filter(Z,5)>.4
  zz=np.where(flat&~ed,F-Z,np.nan);lev=np.nanmedian(zz) if np.isfinite(zz).any() else 0
  Z=Z+(lev if .15<lev<1 else 0)  # the whole roof read a little low
  res=np.where(flat&(Z>2.4)&~nd.binary_dilation(ed,iterations=1),F-Z,0)
  m=nd.binary_opening((res>.65)&(res<6),np.ones((2,2)));l,n=nd.label(m);L=[]
  for g in range(1,n+1):
    iu,iv=np.nonzero(l==g);ar=len(iu)*cw*cw
    if ar<1.5: continue
    a0,a1,b0,b1=[np.percentile(w,p) for w,p in((iu,2),(iu,98),(iv,2),(iv,98))];wu,wv=(a1-a0+1)*cw,(b1-b0+1)*cw;fill=ar/(wu*wv);cu,cv=u0+(a0+a1+1)/2*cw,v0+(b0+b1+1)/2*cw;r=res[iu,iv];hh=float(np.percentile(r,60));e=float(np.median(Z[iu,iv]));px,py=cu*c-cv*s,cu*s+cv*c;rec=[round(px,1),round(py,1),round(wu,1),round(wv,1),0,round(e,2),round(hh,2)]
    lo,hi=min(wu,wv),max(wu,wv)
    if mr[iu,iv].mean()>.2 or hh>4.2 or (hh>2.6 and ar<5) or lo<.9 or hi/lo>8 or fill<(.8 if ar>60 else .55) or (ar>60 and hh<1.2) or ar>260: continue
    if any(np.hypot(px-w[0],py-w[1])<max(w[2],w[3])/2+hi/2*.6+.3 for w in U.get(str(b['id']),[])): continue
    L.append([float(v) for v in rec])
  if L: out[b['id']]=L
for i,L in out.items(): U.setdefault(str(i),[]).extend(L)
json.dump(U,open(sys.argv[3],'w'),separators=(',',':'));nm={b['id']:b['n'] for b in d['b']}
print(sum(map(len,out.values())),'more on',len(out))
for i,L in out.items(): print(i,nm[i],len(L),'largest',max(L,key=lambda r:r[2]*r[3])[2:4])

# ICT texel -> MH uv for the face tile (0) and scalp/neck tile (1); row 0 = v 0
import sys,os; sys.path.insert(0,os.path.dirname(__file__))
import bpy,numpy as np, ict, mh, rast
from mathutils.bvhtree import BVHTree
z=np.load(ict.R+'/cache/reg.npz'); X,Hf,HT=z['X'],z['Hf'],z['HT']; vt=mh.base()[1]
Ht=np.concatenate([Hf[:,[0,1,2]],Hf[:,[0,2,3]]]); Tt=np.concatenate([HT[:,[0,1,2]],HT[:,[0,2,3]]]); bv=BVHTree.FromPolygons(X.tolist(),Ht.tolist())
m=ict.load(); I=m['v'][:,[0,2,1]]*[1,-1,1]*.01; F,T=rast.tris(m['F'][:11144],m['T'][:11144]); out={}
for tile,S in [(0,512),(1,384)]:
    tid,bc=rast.uvraster(m['vt'],T,tile,S); uv=np.full((S,S,2),np.nan,np.float32); ys,xs=np.where(tid>=0); p=(I[F[tid[ys,xs]]]*bc[ys,xs][...,None]).sum(1)
    for k in range(len(p)):
        q,_,i,_=bv.find_nearest(p[k].tolist())
        a,b,c=X[Ht[i]]; v0,v1,v2=b-a,c-a,np.array(q)-a; d00,d01,d11,d20,d21=v0@v0,v0@v1,v1@v1,v2@v0,v2@v1; de=d00*d11-d01*d01+1e-20; w1=(d11*d20-d01*d21)/de; w2=(d00*d21-d01*d20)/de; uv[ys[k],xs[k]]=np.array([1-w1-w2,w1,w2])@vt[Tt[i]]
    out[f't{tile}']=uv; print(tile,(tid>=0).mean())
np.savez(ict.R+'/cache/uvmap.npz',**out)

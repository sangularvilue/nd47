"""Which clips work with the folds the garments have: how much of each garment lies inside the body, clip by clip, next to the draped clips themselves.
motion_cloth.py <kit folder> <motion2 folder> <cache folder> man|woman garment...   (columns: per thousand of the corners more than 4 mm under the skin / the worst 0.2 percent, mm)"""
import sys,gzip,json,struct,numpy as np
from scipy.spatial import cKDTree
from scipy.spatial.transform import Rotation as Ro
K,M2,C,sex=sys.argv[1:5]; T=dict(Float32Array='<f4',Int16Array='<i2',Int8Array='i1',Uint8Array='u1',Uint16Array='<u2',Int32Array='<i4')
def rd(f): b=gzip.open(f).read(); n=struct.unpack('<I',b[:4])[0]; H=json.loads(b[4:4+n]); return H,lambda k,t=None:np.frombuffer(b,t or T[H['buf'][k][2]],H['buf'][k][1],4+n+H['buf'][k][0])
def mats(q,t,B,F): q=np.cumsum(q.reshape(4,B,F).astype(np.int64),2).transpose(2,1,0); t=np.cumsum(t.reshape(3,B,F).astype(np.int64),2).transpose(2,1,0)*1e-4; return Ro.from_quat(q.reshape(-1,4)).as_matrix().reshape(F,B,3,3),t
H,g=rd(f'{K}/kit_{sex}_rig.bin.gz'); B,F0=len(H['bones']),H['frames']; R0,t0=mats(g('q'),g('t'),B,F0); A,ga=rd(f'{M2}/move_{sex}.bin.gz'); R1,t1=mats(ga('q','<i2'),ga('t','<i2'),B,A['frames']); at=H['bones'].index
Z=np.load(f'{C}/mhr_{sex}.npz'); Y=np.array([[1.,0,0],[0,0,1],[0,-1,0]]); bv=Z['rest']@Y.T; wi=np.maximum(Z['wi'],0); ww=Z['ww']/Z['ww'].sum(1,keepdims=True); f=Z['F']; hand=np.array([b.split('_')[0] in('hand','index','middle','ring','pinky','thumb','head','jaw','teeth','tongue','eye') for b in H['bones']]); keep=(ww*hand[wi]).sum(1)<.3; f=f[keep[f].all(1)]
def pose(v,i,w,R,t): r=R[i]; return (w[...,None]*(np.einsum('nkab,nb->nka',r,v)+t[i])).sum(1)
LEGS=[('thigh_l','pelvis',1),('thigh_r','pelvis',1),('calf_l','thigh_l',.8),('calf_r','thigh_r',.8),('spine_2','pelvis',.6)]; TOP=[('spine_3','pelvis',1.2),('upperarm_l','spine_3',1),('upperarm_r','spine_3',1),('lowerarm_l','upperarm_l',.7),('lowerarm_r','upperarm_r',.7),('thigh_l','pelvis',.3),('thigh_r','pelvis',.3)]
feat=lambda R,q:np.concatenate([(np.swapaxes(R[:,at(b)],1,2)@R[:,at(a)]).reshape(len(R),9)*w**.5 for a,b,w in q],1); clips={'* '+c:(0,range(o,o+n)) for c,(o,n,_) in H['clips'].items()}|{c:(1,range(k['o'],k['o']+k['n'])) for c,k in A['move'].items()}; G={}
for nm in sys.argv[5:]:
    h,gg=rd(f'{K}/kit_{sex}_{nm}.bin.gz'); N,S=h['verts'],h['shapes']; q=LEGS if nm in('jeans','chino','leggings') else TOP; d=((feat(R1,q)[:,None]-feat(R0,q)[None])**2).sum(-1); w=np.exp(-(d-d.min(1,keepdims=True))/(2*.42**2)); w/=w.sum(1,keepdims=True); co=gg('co').reshape(S,-1).astype(float); fp=np.cumsum(gg('fp').reshape(S,3,N).astype(np.int16),2)*np.array(h['sp'])[:S].reshape(-1,1,1)
    G[nm]=dict(v=np.cumsum(gg('base').reshape(3,N).astype(np.int64),1).T*1e-4,fp=fp,co=(co,co@w.T),i=gg('bi').reshape(4,N).T.astype(int),w=(lambda a:a/a.sum(1,keepdims=True))(np.cumsum(gg('bw').reshape(4,N).astype(np.int8),1).astype(np.uint8).T.astype(float)),near=d.min(1)**.5)
print(sex.ljust(16),' '.join(n.rjust(14) for n in G),'   pose distance to the draped frames')
for c,(k,fr) in clips.items():
    R,t=((R0,t0),(R1,t1))[k]; sel=np.unique(np.linspace(fr[0],fr[-1],4 if k==0 else 7).astype(int)); out={n:[] for n in G}
    for x in sel:
        b=pose(bv,wi,ww,R[x],t[x]); fn=np.cross(b[f[:,1]]-b[f[:,0]],b[f[:,2]]-b[f[:,0]]); vn=np.zeros_like(b); [np.add.at(vn,f[:,j],fn) for j in range(3)]; u=np.unique(f); vn=vn[u]/np.maximum(np.linalg.norm(vn[u],axis=1),1e-12)[:,None]; tr=cKDTree(b[u])
        for n,g_ in G.items(): p=pose(g_['v']+np.einsum('s,scn->nc',g_['co'][k][:,x],g_['fp']),g_['i'],g_['w'],R[x],t[x]); dd,ii=tr.query(p); e=((p-b[u][ii])*vn[ii]).sum(1)*1000; e[dd>.05]=0; out[n].append(((e<-4).mean()*1000,-np.quantile(e,.002)))
    print(c.ljust(16),' '.join(f'{np.mean([a for a,_ in v]):6.0f} /{max(b for _,b in v):6.1f}' for v in out.values()),'   ' if k==0 else '   '+' '.join(f'{g_["near"][list(fr)].mean():.2f}' for g_ in G.values()),flush=True)

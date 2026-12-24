import numpy as np, os, glob, re, json
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D=R+'/dl/ict/ICT-FaceKit-master/FaceXModel/'; C=R+'/cache/ict.npz'
def readv(p): return np.array([l.split()[1:4] for l in open(p) if l.startswith('v ')],np.float32)
def load():
    if not os.path.exists(C):
        os.makedirs(R+'/cache',exist_ok=True); P=D+'generic_neutral_mesh.obj'; v=readv(P)
        vt=np.array([l.split()[1:3] for l in open(P) if l.startswith('vt ')],np.float32); F=[];T=[]
        for l in open(P):
            if l.startswith('f '):
                a=[tuple(int(x or 0) for x in q.split('/')[:2]) for q in l.split()[1:]]; F.append([x[0]-1 for x in a]+[-1]*(4-len(a))); T.append([x[1]-1 for x in a]+[-1]*(4-len(a)))
        ids=np.stack([readv(D+f'identity{i:03d}.obj')-v for i in range(100)]).astype(np.float32)
        ex={os.path.basename(p)[:-4]:readv(p)-v for p in glob.glob(D+'*.obj') if not re.search('identity|generic',p)}
        np.savez(C,v=v,vt=vt,F=np.array(F),T=np.array(T),ids=ids,**{'x_'+k:e.astype(np.float32) for k,e in ex.items()})
    z=np.load(C); return {k:z[k] for k in z.files}
if __name__=='__main__':
    m=load(); print({k:v.shape for k,v in m.items() if not k.startswith('x_')}); v=m['v']; print(v.min(0),v.max(0)); s=np.sqrt((m['ids']**2).sum((1,2))); print(s[:5],s[-3:]); print(m['vt'].min(0),m['vt'].max(0))
    for a,b,n in [(0,9409,'face'),(9409,11248,'neck'),(21451,22221,'scleraL'),(22221,23021,'irisL'),(24591,24795,'lac'),(24999,25023,'blend'),(25047,25199,'occ'),(25351,26035,'lash')]: print(n,v[a:b].min(0),v[a:b].max(0))

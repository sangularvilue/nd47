"""Step 3: checks what motion_fit.py solved and writes assets/motion2/move_<sex>.bin.gz for src/people2/motion.js.   motion_pack.py <work folder> <out folder> man|woman"""
import sys,json,gzip,struct,numpy as np
from scipy.spatial.transform import Rotation as Ro
WK,OUT,sex=sys.argv[1:4]; Z=np.load(f'{WK}/fit_{sex}.npz'); R,t,J=Z['R'].astype(float),Z['t'].astype(float),Z['J']; jn=[str(x) for x in Z['joints']]; j=jn.index; names=[str(x) for x in Z['names']]; F,B=R.shape[:2]; fl=float(Z['floor']); P=np.einsum('kiab,ib->kia',R,J)+t # joints, floor at 0
pt=lambda b,p:np.einsum('kab,b->ka',R[:,j(b)],p)+t[:,j(b)]; sole=np.stack([np.stack([pt(f'{s}_{"ball" if c==2 else "foot"}',Z['sole'][i,c]) for c in range(3)],1) for i,s in enumerate('lr')],1)
ang=lambda a,b,c:np.degrees(np.pi-np.arccos(np.clip((((a-b)/np.linalg.norm(a-b,axis=1)[:,None])*((c-b)/np.linalg.norm(c-b,axis=1)[:,None])).sum(1),-1,1)))
print(sex,'clip          frames  sink mm  float mm  slide mm/stance  knee deg min..max  knee jerk deg  seam/step cm'); move={}
for c,n0 in zip(names,range(len(names))):
    a,n,fps,sp,lp=[Z[k][n0] for k in('at','n','fps','speed','loop')]; i=np.arange(a,a+n); y,go=Z['yaw'][i],Z['trav'][i]; s=sole[i]; con=Z['con'][i]>.5; c_,s_=np.cos(y)[:,None,None],np.sin(y)[:,None,None]; w=np.stack([s[...,0]*c_+s[...,2]*s_,-s[...,0]*s_+s[...,2]*c_+go[:,None,None]],-1); sl=0
    for f in range(2):
        for k in range(2): 
            run=0; m=2*n if lp else n; 
            for q in range(1,m):
                p0,p1=(q-1)%n,q%n; d=np.linalg.norm(w[p1,f,k]-w[p0,f,k]+[0,sp*n/fps*(p1==0)]); run=run+d if con[p0,f,k] and con[p1,f,k] else 0; sl=max(sl,run if (sp>0 or not lp) else d)
    low=s[...,1].min(-1); kb=np.stack([ang(P[i,j(x+'_upleg')],P[i,j(x+'_lowleg')],P[i,j(x+'_foot')]) for x in 'lr'],1); ac=np.abs(np.diff(kb,2,axis=0)).max()*(fps/30)**2; st=np.linalg.norm(np.diff(P[i],axis=0),axis=2).max(1); seam=np.linalg.norm(P[i[0]]-P[i[-1]],axis=1).max() if lp else 0
    print('  ',c.ljust(14),n,f'{max(0,-low.min())*1000:7.1f} {np.maximum(0,low.min(1)).max()*1000:8.1f} {sl*1000:9.1f}      {kb.min():6.1f} {kb.max():6.1f} {ac:8.1f}    {seam*100:6.1f} {st.max()*100:6.1f}',flush=True)
    move[c]=dict(o=int(a),n=int(n),fps=round(float(fps),4),speed=round(float(sp),4),loop=int(lp)); 
    if not lp: move[c].update(go=np.round(go,4).tolist(),yaw=np.round(y,4).tolist())
q=Ro.from_matrix(R.reshape(-1,3,3)).as_quat().reshape(F,B,4)
for k in range(1,F): g=np.sign((q[k]*q[k-1]).sum(-1,keepdims=True)); q[k]*=np.where(g==0,1,g)
d=lambda a:np.diff(a.astype(np.int32),axis=0,prepend=0).astype(np.int16).transpose(2,1,0).copy(); feet=np.stack([pt(s+'_foot',J[j(s+'_foot')]+np.array([0,-.06,.07])) for s in 'lr']); bufs=[('q',d(np.round(q*32000))),('t',d(np.round(t*1e4))),('feet',np.round(feet*2000).astype(np.int16))]; o=0; b={}; raw=b''
for k,a in bufs: b[k]=[o,int(a.size)]; raw+=a.tobytes()+b'\0'*(-a.nbytes%4); o=len(raw)
h=json.dumps(dict(sex=sex,frames=F,bones=B,move=move,buf=b),separators=(',',':')).encode(); h+=b' '*(-len(h)%4); f=f'{OUT}/move_{sex}.bin.gz'; open(f,'wb').write(gzip.compress(struct.pack('<I',len(h))+h+raw,9,mtime=0)); import os; print('wrote',f,F,'frames',round(os.path.getsize(f)/1e6,2),'MB')

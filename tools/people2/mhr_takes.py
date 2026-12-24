"""Step 4 of the kit's poses: the keys the clothes are draped in, taken from the captured clips (motion_fit.py) so that folds belong to poses people really stand in.
Where the capture has no clip with a full hand, the arm of our own stance (mhr_fit.py) is put on a captured idle.   mhr_takes.py <assets folder> <solve folder> <motion work folder> <out folder> man|woman"""
import sys,numpy as np,torch
from mhr import MHR
A,C,WK,OUT,sex=sys.argv[1:6]; torch.set_num_threads(1); m=MHR.from_files(folder=A,device=torch.device('cpu'),lod=1); Z=dict(np.load(f'{C}/mhr_{sex}.npz')); X=np.load(f'{WK}/fit_{sex}.npz'); pn=[str(x) for x in Z['names']]; at={str(c):(int(a),int(n)) for c,a,n in zip(X['names'],X['at'],X['n'])}; T=X['params'].astype(np.float32); O=np.cumsum([0]+[int(c) for c in Z['count']]); own={str(c):Z['params'][a:a+n] for c,a,n in zip(Z['clips'],O,Z['count'])}
take=lambda c,k:np.stack([T[at[c][0]+int(round(at[c][1]*i/k))%at[c][1]] for i in range(k)])
ARM=('clavicle','uparm','elbow','lowarm','wrist','thumb','index','middle','ring','pinky'); arm=lambda s:[i for i,p in enumerate(pn) if p[:2]==s+'_' and any(a in p for a in ARM)]; head=[i for i,p in enumerate(pn) if p.split('_')[0] in('neck','head')]
def put(c,src,ix): y=take(c,4); y[:,ix]=own[src][:,ix]; return y
K=dict(stand=np.concatenate([take(c,2) for c in('idle_a','idle_b','idle_c','idle_d')]),walk=take('walk_neutral',32),talk=np.concatenate([take(c,2) for c in('talk_a','talk_b','talk_c','talk_d')]),pocket=put('idle_b','pocket',arm('l')+arm('r')),cup=put('idle_c','cup',arm('r')),phone=put('idle_d','phone',arm('r')+head),cheer=np.concatenate([take('cheer_a',4),take('cheer_b',2),take('clap',2)]),sit=np.concatenate([take('sit_a',2),take('sit_b',2)]))
r0=Z['rest_params'].astype(np.float32); ss=lambda t:t*t*(3-2*t); lead=lambda y:np.stack([r0*(1-ss(t))+y*ss(t) for t in np.arange(30)/30]); seq=np.concatenate([q for y in K.values() for q in(lead(y[0]),y)]); beta=torch.tensor(Z['beta'],dtype=torch.float32)
R0=np.array([[1.,0,0],[0,0,1],[0,-1,0]]); back=lambda x:np.asarray(x)@R0/100
def mat(q): x,y,z,w=(q/q.norm(dim=-1,keepdim=True)).unbind(-1); return torch.stack([1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w),2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w),2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)],-1).reshape(*q.shape[:-1],3,3)
P=[];S=[]
with torch.no_grad():
    vr,sr=m(beta,torch.tensor(r0)[None],None)
    for y in seq: v,s=m(beta,torch.tensor(y,dtype=torch.float32)[None],None); P.append(back(v[0].numpy()).astype(np.float32)); S.append(s[0])
S=torch.stack(S); Rd=mat(S[...,3:7])@mat(sr[...,3:7]).transpose(-1,-2); td=S[...,:3]-torch.einsum('kiab,ib->kia',Rd,sr[0,:,:3]); G=np.tile(np.eye(4),(*Rd.shape[:2],1,1)); G[...,:3,:3]=np.einsum('ba,kibc,cd->kiad',R0,Rd.numpy(),R0); G[...,:3,3]=back(td.numpy())
Z.update(pose=np.stack(P),M=G,clips=np.array(list(K)),count=np.array([len(y) for y in K.values()]),params=np.concatenate(list(K.values()))); np.savez(f'{OUT}/mhr_{sex}.npz',**Z); print('TAKES',sex,G.shape)

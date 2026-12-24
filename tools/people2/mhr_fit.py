"""Brings the Momentum Human Rig (Meta, Apache 2.0, code and model data) to the measures and poses of our pair. Needs torch and the mhr package.
mhr_fit.py <assets folder> <cache folder> man|woman   reads pair_<sex>.npz (pair.py), writes mhr_<sex>.npz: posed vertices with their correctives and joint matrices from the rest pose, metres, z up, facing -y"""
import sys,re,os,numpy as np,torch
from mhr import MHR
A,C,sex=sys.argv[1:4]; torch.set_num_threads(3); torch.manual_seed(0); m=MHR.from_files(folder=A,device=torch.device('cpu'),lod=1); ch=m.character_torch; rig=np.load(A+'/rig.npz'); pn=[str(x) for x in rig['parameter_names']]; jn=[str(x) for x in rig['joint_names']]; T=np.load(f'{C}/pair_{sex}.npz'); names=[str(x) for x in T['names']]; j=jn.index; nP=len([p for p in pn if not p.startswith('blend_')]); ix={p:i for i,p in enumerate(pn[:nP])}
lim=[(int(i),float(a),float(b)) for i,a,b in zip(rig['limit_parameter_index'],rig['limit_min'],rig['limit_max']) if i<nP]; LI=torch.tensor([l[0] for l in lim]); LO=torch.tensor([l[1] for l in lim]); HI=torch.tensor([l[2] for l in lim]); over=lambda p:(torch.relu(LO-p[:,LI])**2+torch.relu(p[:,LI]-HI)**2).sum()
R0=np.array([[1.,0,0],[0,0,1],[0,-1,0]]); up=lambda x:np.asarray(x)@R0.T*100; back=lambda x:np.asarray(x)@R0/100 # ours: z up, facing -y, metres; theirs: y up, facing +z, centimetres
def skel(p): return ch.joint_parameters_to_skeleton_state(ch.model_parameters_to_joint_parameters(torch.cat([p,torch.zeros(len(p),len(pn)-nP)],1)))
def mat(q): x,y,z,w=(q/q.norm(dim=-1,keepdim=True)).unbind(-1); return torch.stack([1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w),2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w),2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)],-1).reshape(*q.shape[:-1],3,3)
mask=lambda f:torch.tensor([bool(f(p)) for p in pn[:nP]]); fingers=('index','middle','ring','pinky','thumb'); scal=mask(lambda p:p.startswith('scale_') and not any(k in p for k in fingers+('eye',))); hold=mask(lambda p:any(k in p for k in fingers) or 'flexible' in p or 'eye' in p)
# rest: shape, bone lengths and pose; left and right alike
ri=torch.tensor([ix.get(('l_' if p[0]=='r' else 'r_')+p[2:],i) if p[:2] in('l_','r_') else i for i,p in enumerate(pn[:nP])]); mid=mask(lambda p:'twist' in p and p[:2] not in('l_','r_') or 'lean' in p and p[:2] not in('l_','r_') or p in('root_tx','root_ry','root_rz','head_bend'))
sym=lambda q:torch.where(hold|mid,torch.zeros_like(q),.5*(q+q[:,ri]))
tv=up(T['v']); tv=torch.tensor(tv[tv[:,1]<up(T['chin'])[1]-3],dtype=torch.float32); tJ={n:up(T['J'][i]) for i,n in enumerate(names)}
pairs={f'{t}_{s}':f'{s}_{b}' for s in 'lr' for t,b in dict(thigh='upleg',calf='lowleg',foot='foot',ball='ball',upperarm='uparm',lowerarm='lowarm',hand='wrist').items()}; ib=[j(b) for b in pairs.values()]; tj=torch.tensor(np.stack([tJ[a] for a in pairs]),dtype=torch.float32)
beta=torch.zeros(1,45,requires_grad=True); q=torch.zeros(1,nP,requires_grad=True)
with torch.no_grad(): v0,s0=m(beta,q,None); vis=torch.where(v0[0,:,1]<s0[0,j('c_head'),1]+1)[0]; print('rest height',float(v0[0,:,1].max()-v0[0,:,1].min()))
opt=torch.optim.Adam([dict(params=[beta],lr=.05),dict(params=[q],lr=.02)]); reg=.003 if sex=='woman' else .02; eye=torch.tensor(up(T['eye']),dtype=torch.float32)
again=os.environ.get('CLIPS_AGAIN','').split(); old=np.load(f'{C}/mhr_{sex}.npz') if again else None # only some clips anew: body and all other clips stay as they are
for it in range(0 if again else 300):
    if it==220: [g.__setitem__('lr',g['lr']*.3) for g in opt.param_groups]
    pp=sym(q); v,s=m(beta,pp,None); a=v[0][vis[torch.randperm(len(vis))[:6000]]]; d=torch.cdist(a,tv[torch.randperm(len(tv))[:6000]]); cd=(torch.clamp(d.min(1)[0],max=6)**2).mean()+(torch.clamp(d.min(0)[0],max=6)**2).mean(); jl=((s[0,ib,:3]-tj)**2).sum(1).mean()
    loss=.6*((s[0,[j('l_eye'),j('r_eye')],:3].mean(0)-eye)[1:]**2).sum()+cd*(.2 if it<80 else 1.5)+(.6 if it<120 else .1)*jl+reg*(beta**2).sum()+.05*(pp[:,~scal]**2).sum()+(.7 if sex=='woman' else 2)*(pp[:,scal]**2).sum()+20*over(pp); opt.zero_grad(); loss.backward(); opt.step()
    if it%75==74: print(it,'eye',(s[0,[j('l_eye'),j('r_eye')],:3].mean(0)-eye).detach().numpy().round(1),'surface',round(float(cd.detach()),2),'joints',round(float(jl.detach())**.5,2),'beta',round(float((beta**2).sum()),1),flush=True)
beta=beta.detach(); rest=sym(q.detach())
if again: beta=torch.tensor(old['beta']); rest=torch.tensor(old['rest_params'])[None]
# poses: every joint keeps its place on the bone that carried it at rest; trunk, feet, hands and head also their direction
with torch.no_grad(): sr=skel(rest)[0]; pr=sr[:,:3]; Rr=mat(sr[:,3:7])
M=T['M']; K=len(M); RM=torch.tensor(np.einsum('ab,kibc,dc->kiad',R0,M[:,:,:3,:3],R0),dtype=torch.float32); tM=torch.tensor(up(M[:,:,:3,3]),dtype=torch.float32)
at={'root':'pelvis','c_spine1':'spine_01','c_spine2':'spine_02','c_spine3':'spine_03','c_neck':'spine_03','c_head':'neck_01','c_head_null':'head'}
for s in 'lr': at.update({f'{s}_upleg':'pelvis',f'{s}_lowleg':'thigh_'+s,f'{s}_foot':'calf_'+s,f'{s}_ball':'foot_'+s,f'{s}_uparm':'clavicle_'+s,f'{s}_lowarm':'upperarm_'+s,f'{s}_wrist':'lowerarm_'+s,f'{s}_middle1':'hand_'+s,f'{s}_index1':'hand_'+s,f'{s}_pinky1':'hand_'+s})
at={a:b for a,b in at.items() if b in names}; jt=[j(a) for a in at]; jb=[names.index(b) for b in at.values()]; P=torch.einsum('kiab,ib->kia',RM[:,jb],pr[jt])+tM[:,jb]
turn={'root':'pelvis','c_spine3':'spine_03','c_head':'head','l_foot':'foot_l','r_foot':'foot_r','l_wrist':'hand_l','r_wrist':'hand_r'}; rt=[j(a) for a in turn]; rb=[names.index(b) for b in turn.values()]; RT=RM[:,rb]@Rr[rt][None]; wr=torch.tensor([1.,1,1,14,14,.5,.5]).repeat(K,1); GR=torch.tensor(T['grip'],dtype=torch.float32); wr[:,5:]=torch.where((GR-1).abs()>.01,torch.tensor(5.),torch.tensor(.5)) # a hand that does something keeps its direction
jw=torch.tensor([10. if 'foot' in a or 'ball' in a else 1. for a in at]); curl=dict(index=(.30,.42,.22),middle=(.40,.50,.27),ring=(.48,.56,.30),pinky=(.50,.58,.30)); x0=rest.repeat(K,1)
for s in 'lr':
    for f,c in curl.items():
        for k in (1,2,3): i=ix[f'{s}_{f}{k}_rz']; g_=GR[:,'lr'.index(s)].numpy(); x0[:,i]=torch.tensor(np.stack([np.interp(q,[0,1,2,3],[c[k-1]*.25,c[k-1],(.72,.95,.55)[k-1],(1.25,1.5,.85)[k-1]]) for q in g_]),dtype=torch.float32)
thumb=mask(lambda p:'thumb' in p and p.endswith(('rx','ry','rz'))); free=~(scal|hold)|thumb; soft=mask(lambda p:any(k in p for k in('twist','lean','clav','spine','neck','head'))); CN=[str(c) for c in T['clips']]; CK=[int(c) for c in T['count']]; CO=np.cumsum([0]+CK); sel=np.concatenate([np.arange(a,a+n) for c,n,a in zip(CN,CK,CO) if not again or c in again]); d0=torch.zeros(K,nP)
if again: d0=torch.where(free,torch.tensor(old['params'],dtype=torch.float32)-x0,d0)
P,RT,wr,GR,x0=[a[sel] for a in(P,RT,wr,GR,x0)]; K=len(sel); d=d0[sel].clone().requires_grad_(True); o=torch.optim.Adam([d],lr=.02 if again else .04)
for it in range(300,900) if again else range(900):
    if it in(500,750): o.param_groups[0]['lr']*=.3
    dd=torch.where(free,d,torch.zeros_like(d)); y=x0+dd; s=skel(y); e=(((s[:,jt,:3]-P)**2).sum(-1)*jw).mean(); r=(((mat(s[:,rt,3:7])-RT)**2).sum((-1,-2))*wr).mean(); tip=sum(((GR[:,'lr'.index(h)]-1).abs()<.01)*(((s[:,j(f'{h}_thumb_null'),:3]-s[:,j(f'{h}_index2'),:3]).norm(dim=-1)-2.6)**2)+(((s[:,j(f'{h}_thumb_null'),:3]-s[:,j(f'{h}_index1'),:3]).norm(dim=-1)-3.6)**2) for h in 'lr').mean()
    loss=e+25*r+.25*tip+(dd[:,soft]**2).sum(1).mean()+.05*(dd**2).sum(1).mean()+4*(dd[:,thumb]**2).sum(1).mean()+60*over(y)/K; o.zero_grad(); loss.backward(); o.step()
    if it%300==299: print(it,'pose rms cm',round(float(e.detach())**.5,2),'turn',round(float(r.detach())**.5,3),'thumb',round(float(tip.detach()),2),flush=True)
y=(x0+torch.where(free,d,torch.zeros_like(d))).detach().numpy()
if again: q=np.array(old['params'],np.float32); q[sel]=y; y=q
def smooth(a,w=(.25,.5,.25)): return w[0]*np.roll(a,1,0)+w[1]*a+w[2]*np.roll(a,-1,0)
y=np.concatenate([y[a:a+n] if again and c not in again else smooth(smooth(y[a:a+n])) if c=='walk' else smooth(y[a:a+n]) if n>4 else y[a:a+n] for c,n,a in zip(CN,CK,CO)]); r0=rest.numpy()[0]; ss=lambda t:t*t*(3-2*t); lead=lambda k:np.stack([r0*(1-ss(t))+y[k]*ss(t) for t in np.arange(30)/30]); seq=np.concatenate([q for a,n in zip(CO,CK) for q in (lead(a),y[a:a+n])]) # 30 frames in from the rest pose, then the keys, clip by clip
O=[];S_=[]
with torch.no_grad():
    vr,sr=m(beta,rest,None)
    for k in range(len(seq)): v,s=m(beta,torch.tensor(seq[k:k+1],dtype=torch.float32),None); O.append(back(v[0].numpy()).astype(np.float32)); S_.append(s[0])
S_=torch.stack(S_); Rd=mat(S_[...,3:7])@mat(sr[...,3:7]).transpose(-1,-2); k_=(S_[...,7]/sr[...,7]).numpy() if S_.shape[-1]>7 else 1.; print('bone scale',np.min(k_),np.max(k_)); td=S_[...,:3]-torch.einsum('kiab,ib->kia',Rd,sr[0,:,:3]); G=np.tile(np.eye(4),(*Rd.shape[:2],1,1)); G[...,:3,:3]=np.einsum('ba,kibc,cd->kiad',R0,Rd.numpy(),R0); G[...,:3,3]=back(td.numpy())
z=np.load(A+'/lod1.npz'); np.savez(f'{C}/mhr_{sex}.npz',rest=back(vr[0].numpy()),pose=np.stack(O),M=G,J=back(sr[0,:,:3].numpy()),F=z['faces'],uv=z['texcoords'],Fuv=z['texcoord_faces'],wi=z['skin_indices'],ww=z['skin_weights'],joints=np.array(jn),clips=np.array(CN),count=np.array(CK),params=y,rest_params=r0,names=np.array(pn[:nP]),beta=beta.numpy()); print('DONE',sex)

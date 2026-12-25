"""Step 2: puts the captured motion (motion_src.mjs) on the skeleton of the kit people, for one sex. All frames of all clips are solved together: limbs take the
directions of the capture, soles stay where they stand on the ground, knees never lock, hands keep clear of the clothes, fingers are never flat.
Needs torch, rig.npz of the mhr assets, mhr_<sex>.npz (mhr_fit.py) and kit_<sex>_shoes.pkl (kit.py).   motion_fit.py <assets folder> <cache folder> <work folder> man|woman [steps]"""
import os,sys,json,pickle,time,numpy as np,torch
A,C,WK,sex=sys.argv[1:5]; steps=int(sys.argv[5]) if len(sys.argv)>5 else 700; torch.set_num_threads(1); torch.manual_seed(0); FT=torch.float32
rig=np.load(A+'/rig.npz'); pn=[str(x) for x in rig['parameter_names']]; jn=[str(x) for x in rig['joint_names']]; j=jn.index; nP=len([p for p in pn if not p.startswith('blend_')]); ix={p:i for i,p in enumerate(pn[:nP])}
lim=[(int(i),float(a),float(b)) for i,a,b in zip(rig['limit_parameter_index'],rig['limit_min'],rig['limit_max']) if i<nP]; LI=torch.tensor([l[0] for l in lim]); LO=torch.tensor([l[1] for l in lim],dtype=FT); HI=torch.tensor([l[2] for l in lim],dtype=FT)
R0=np.array([[1.,0,0],[0,0,1],[0,-1,0]]); up=lambda x:np.asarray(x)@R0.T*100; T_=lambda a:torch.tensor(np.asarray(a),dtype=FT)
def mat(q): x,y,z,w=(q/q.norm(dim=-1,keepdim=True)).unbind(-1); return torch.stack([1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w),2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w),2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)],-1).reshape(*q.shape[:-1],3,3)
# the skeleton, level by level: each joint has 3 moves, 3 turns and a size
PT=T_(rig['parameter_transform'][:,:nP]); par=rig['joint_parents'].astype(int); off_=T_(rig['joint_offsets']); PM=mat(T_(rig['joint_prerotations'])); lev=np.zeros(len(par),int)
for i in range(len(par)): lev[i]=0 if par[i]<0 else lev[par[i]]+1
LV=[np.where(lev==k)[0] for k in range(lev.max()+1)]; LP=[None]+[torch.tensor([int(np.where(LV[k-1]==par[i])[0][0]) for i in LV[k]]) for k in range(1,len(LV))]; LB=torch.tensor(np.argsort(np.concatenate(LV))); LV=[torch.tensor(l) for l in LV]
def skel(p):
    q=(p@PT.T).reshape(len(p),len(par),7); cx,cy,cz=torch.cos(q[...,3:6]).unbind(-1); sx,sy,sz=torch.sin(q[...,3:6]).unbind(-1); r=PM[None]@torch.stack([cy*cz,sx*sy*cz-cx*sz,cx*sy*cz+sx*sz,cy*sz,sx*sy*sz+cx*cz,cx*sy*sz-sx*cz,-sy,sx*cy,cx*cy],-1).reshape(len(p),len(par),3,3); t=off_[None]+q[...,:3]; c=torch.exp2(q[...,6]); R,T,S=[r[:,LV[0]]],[t[:,LV[0]]],[c[:,LV[0]]]
    for l,k in zip(LV[1:],LP[1:]): Rp,Tp,Sp=R[-1][:,k],T[-1][:,k],S[-1][:,k]; T.append(Tp+Sp[...,None]*(Rp@t[:,l][...,None])[...,0]); R.append(Rp@r[:,l]); S.append(Sp*c[:,l])
    return torch.cat(T,1)[:,LB],torch.cat(R,1)[:,LB]
def nmat(q): return mat(T_(q)).numpy().astype(float)
Z=np.load(f'{C}/mhr_{sex}.npz'); r0=Z['rest_params'].astype(np.float32); ky=Z['params'].astype(np.float32); KC=[str(c) for c in Z['clips']]; KO=np.cumsum([0]+[int(c) for c in Z['count']]); key=lambda c,k=0:ky[KO[KC.index(c)]+k]
with torch.no_grad(): pr,Rr=[a[0] for a in skel(T_(r0[None]))]; sk=skel(T_(ky)); kP=sk[0].numpy(); kR=(sk[1]@Rr.transpose(-1,-2)).numpy()
prn=pr.numpy().astype(float)
# --- the shoe: floor, and three places of each sole
sv=up(np.asarray(np.load(f'{C}/shoes_{sex}.npy') if os.path.exists(f'{C}/shoes_{sex}.npy') else pickle.load(open(f'{C}/kit_{sex}_shoes.pkl','rb'))['sneaker']['v'])); FLOOR=float(sv[:,1].min()); sole={}
for s,g in (('l',1),('r',-1)): v=sv[sv[:,0]*g>0]; f,b=prn[j(s+'_foot')],prn[j(s+'_ball')]; sole[s]=np.array([[f[0],FLOOR,v[:,2].min()+2.5],[b[0],FLOOR,b[2]],[b[0],FLOOR,v[:,2].max()-3.]])
# --- the capture
sid='m' if sex=='man' else 'f'; H=json.load(open(f'{WK}/src_{sid}.json')); D=np.fromfile(f'{WK}/src_{sid}.f32',np.float32).reshape(-1,len(H['bones']),7).astype(float); bi=H['bones'].index; BP=np.array(H['bind'])*100; un=lambda v:v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-9)
def frame(x,y): x=un(x); y=un(y-(x*y).sum(-1,keepdims=True)*x); return np.stack([x,y,np.cross(x,y)],-1)
Ry=lambda a:np.stack([np.stack([np.cos(a),0*a,np.sin(a)],-1),np.stack([0*a,0*a+1,0*a],-1),np.stack([-np.sin(a),0*a,np.cos(a)],-1)],-2); ss=lambda t:np.clip(t,0,1)**2*(3-2*np.clip(t,0,1))
L=lambda P,a,b:np.linalg.norm(P[b]-P[a]); legT=L(prn,j('l_upleg'),j('l_lowleg'))+L(prn,j('l_lowleg'),j('l_foot'))+prn[j('l_foot')][1]-FLOOR; legS=L(BP,bi('L Thigh'),bi('L Calf'))+L(BP,bi('L Calf'),bi('L Foot'))+BP[bi('L Foot')][1]; K=legT/legS; PACE=105/K; LEAN=dict(man=2.,woman=2.); print(sex,'leg',round(legT,1),'of',round(legS,1),'scale',round(K,3),'floor',round(FLOOR,2))
FH={s:un(np.array([1,0,1])*(BP[bi(s+' Toe0')]-BP[bi(s+' Foot')])) for s in 'LR'}; TH={s:un(np.array([1,0,1])*(prn[j(s.lower()+'_ball')]-prn[j(s.lower()+'_foot')])) for s in 'LR'}; UP=np.array([0,1.,0]); footS={s:frame(FH[s],UP) for s in 'LR'}; footT={s:frame(TH[s],UP) for s in 'LR'}
handS={s:frame(BP[bi(s+' Finger2')]-BP[bi(s+' Hand')],BP[bi(s+' Finger1')]-BP[bi(s+' Finger4')]) for s in 'LR'}; handT={s:frame(prn[j(s.lower()+'_middle1')]-prn[j(s.lower()+'_wrist')],prn[j(s.lower()+'_index1')]-prn[j(s.lower()+'_pinky1')]) for s in 'LR'}
SEG=[('Thigh','Calf','upleg','lowleg',1.),('Calf','Foot','lowleg','foot',.6),('UpperArm','Forearm','uparm','lowarm',2.),('Forearm','Hand','lowarm','wrist',3.)]
def take(name): # one clip as places and turns, metres to cm, travel put back in
    c=H['clips'][name]; x=D[c['at']:c['at']+c['n']]; P=x[...,:3]*100; R=nmat(x[...,3:7].reshape(-1,4)).reshape(*x.shape[:2],3,3)
    a=un(np.einsum('kab,b->ka',R[:,0],BP[bi('L Thigh')]-BP[bi('R Thigh')])); b=un(P[:,bi('L Thigh')]-P[:,bi('R Thigh')]); v=np.cross(a,b); X_=np.zeros((len(v),3,3)); X_[:,0,1],X_[:,0,2],X_[:,1,2]=-v[:,2],v[:,1],-v[:,0]; X_-=np.swapaxes(X_,1,2); R[:,0]=(np.eye(3)+X_+X_@X_/(1+(a*b).sum(1))[:,None,None])@R[:,0] # the pelvis lies along the line between the two hips as filmed; the turn of its bone alone rolls about twice as much
    return dict(P=P,R=R,trav=np.arange(c['n'])/c['fps']*c['speed']*100,fps=c['fps'],speed=c['speed']*100,loop=c['loop'])
def sub(c,i,z=0.): i=np.asarray(i); n=len(c['P']); P=c['P'][i%n].copy(); P[...,2]+=(c['trav'][i%n]+(i//n)*c['speed']*n/c['fps']+z)[:,None]; return dict(P=P,R=c['R'][i%n].copy())
def feat(P,k): p=P[k]; return (p-p[0]*[1,0,1])[[bi(b) for b in('Pelvis','L Calf','R Calf','L Foot','R Foot','L Hand','R Hand')]]
def mixR(a,b,w): r=a*(1-w)+b*w; u,_,v=np.linalg.svd(r); return u@v
def join(a,b,m): # a then b, the last m of a over the first m of b
    w=ss((np.arange(m)+1)/(m+1))[:,None,None]; dz=(a['P'][-m:,0,2]-b['P'][:m,0,2]).mean(); b=dict(P=b['P']+[0,0,dz],R=b['R']); return dict(P=np.concatenate([a['P'][:-m],a['P'][-m:]*(1-w)+b['P'][:m]*w,b['P'][m:]]),R=np.concatenate([a['R'][:-m],mixR(a['R'][-m:],b['R'][:m],w[...,None]),b['R'][m:]]))
def sm(x,s): n=len(x); t=np.arange(-3*s,3*s+1); g=np.exp(-t*t/(2*s*s)); g/=g.sum(); return np.convolve(np.concatenate([2*x[0]-x[1:3*s+1][::-1],x,2*x[-1]-x[-3*s-1:-1][::-1]]),g,'valid')[:n]
W=take('walk_neutral'); nW=len(W['P']); at=T_(0)
ONLY=[a[5:].split(',') for a in sys.argv if a.startswith('only=')]; LOOP=['walk_neutral','walk_easy','walk_calm','walk_stroll','walk_slow','walk_brisk','walk_pockets','walk_phone','walk_cup','walk_carry','talk_a','talk_b','talk_c','talk_d','listen_a','listen_b','laugh','idle_a','idle_b','idle_c','idle_d','sit_a','sit_b','cheer_a','cheer_b','clap','pal']; FROM=dict(walk_pockets='walk_calm',walk_phone='walk_slow',walk_cup='walk_calm'); HOLD={}; ARMS=dict(walk_pockets=('pocket','root','lr'),walk_phone=('phone','c_spine3','r'),walk_cup=('cup','c_spine3','r'),pal=('pocket','root','l') if sex=='man' else ('cup','c_spine3','r'))
Rx=lambda a:np.stack([np.stack([0*a+1,0*a,0*a],-1),np.stack([0*a,np.cos(a),-np.sin(a)],-1),np.stack([0*a,np.sin(a),np.cos(a)],-1)],-2); Rz=lambda a:np.stack([np.stack([np.cos(a),-np.sin(a),0*a],-1),np.stack([np.sin(a),np.cos(a),0*a],-1),np.stack([0*a,0*a,0*a+1],-1)],-2)
def pal(): # a stroll with a friend, 11 strides and no two alike: relaxed captures run into one another in phase, step by step at another pace; shoulders let go, trunk a little forward
    man=sex=='man'; rs=np.random.RandomState(5 if man else 11); K_=11; src=[take(c) for c in (['walk_calm','mat_cool','mat_slow'] if man else ['walk_calm','mat_slow','walk_neutral','mat_cool'])]; b=np.array([.62,.20,.18] if man else [.40,.18,.27,.15]); H_=2*K_
    a=np.stack([rs.dirichlet(b*3.2) for _ in range(H_)]); per=lambda v,x:(lambda i,f:v[i%H_]*(1-f)[:,None]+v[(i+1)%H_]*f[:,None])(np.floor(x).astype(int),ss(x-np.floor(x)))
    T=np.array([len(c['P'])/c['fps'] for c in src]); half=(a@T)/2*(1+rs.normal(0,.035,H_)); L_=np.array([c['speed']*t for c,t in zip(src,T)]); v0=(a@L_).sum()/2/half.sum(); half*=v0/PACE; tk=np.r_[0,np.cumsum(half)]; n=int(round(tk[-1]*30)); tk*=n/30/tk[-1]
    t=np.arange(n+1)/30; kk=np.arange(-6,H_+7); tt=np.array([tk[k%H_]+(k//H_)*tk[-1] for k in kk]); sl=np.gradient(kk.astype(float),tt); e_=np.clip(np.searchsorted(tt,t,'right')-1,0,len(tt)-2); h_=tt[e_+1]-tt[e_]; u_=(t-tt[e_])/h_; x=kk[e_]+u_*u_*(3-2*u_)+h_*(u_*(1-u_)**2*sl[e_]-u_*u_*(1-u_)*sl[e_+1]); ph=x/2; w=per(a,x)
    P=0;R=0;dz=0
    for i,c in enumerate(src):
        m=len(c['P']); f=(ph%1)*m; i0=np.floor(f).astype(int)%m; g=(f-np.floor(f)); q0,q1=sub(c,i0),sub(c,i0+1); Pi=q0['P']*(1-g)[:,None,None]+q1['P']*g[:,None,None]; Pi[...,2]-=((ph%1)*m/c['fps']*c['speed'])[:,None]; P=P+Pi*w[:,i,None,None]; R=R+(q0['R']*(1-g)[:,None,None,None]+q1['R']*g[:,None,None,None])*w[:,i,None,None,None]; dz=dz+w[:,i]*L_[i]
    u,_,v=np.linalg.svd(R); R=u@v; go=np.r_[0,np.cumsum((dz[1:]+dz[:-1])/2*np.diff(ph))]; P,R=P[:-1],R[:-1]; speed=go[-1]/(n/30); trav=t[:-1]*speed; np.save(f'{WK}/pal_src_{sex}.npy',P); P[...,2]+=go[:-1,None]; n_=lambda f,s:sum(rs.normal()*np.sin(2*np.pi*k*t[:-1]/t[-1]+rs.uniform(0,6.28))/1 for k in f)*s/np.sqrt(len(f)/2)
    yaw=lambda k:np.arctan2(R[:,bi(k),0,2],R[:,bi(k),2,2]); D=np.pi/180; sig=lambda y,s:np.convolve(np.r_[y,y,y],np.ones(s)/s,'same')[n:2*n]; yp,ys=yaw('Pelvis'),yaw('Spine2'); slow=range(2,9)
    R[:,0]=Ry((1.35 if man else 1.15)*0+(.35 if man else .15)*(yp-yp.mean()))@R[:,0]
    dy=(.55 if man else .6)*(ys-ys.mean())+n_(slow,1.4*D); dl=(LEAN[sex]*D)+n_(slow,.9*D); dr=n_(slow,.8*D); A=Ry(dy)@Rx(dl)@Rz(dr); R[:,bi('Spine2')]=A@R[:,bi('Spine2')]; tot=ys+dy; lag=np.roll(sig(tot,5),3)
    for s,g in (('L',1),('R',-1)): R[:,bi(s+' Clavicle')]=A@Ry(np.full(n,-7*D*g))@Rz(np.full(n,-6*D*g))@R[:,bi(s+' Clavicle')]
    hp=np.arctan2(-R[:,bi('Head'),1,2],R[:,bi('Head'),2,2]); R[:,bi('Head')]=Ry(.35*(lag-lag.mean())+n_(range(1,7),2.*D))@Rx(3.5*D-hp.mean()+.6*(hp-hp.mean())*0+n_(range(3,14),1.3*D))@Rz(.4*np.roll(dr,3)+n_(slow,1.2*D))@R[:,bi('Head')]
    ge=[('R','talk_b',int(4.7*30),75)] if man else [('L','talk_a',0,80),('L','talk_c',int(7.9*30),70)]
    print(' stroll',n,'frames',round(speed/100,3),'m/s as captured, steps cm',np.round((dz.mean())/2,1),'step seconds',np.round(half,2))
    return dict(P=P,R=R,fps=30.,loop=1,speed=speed,trav=trav,yaw=0*trav,swing=dict(L=.80+n_(slow,.12),R=.92+n_(slow,.12)),gest=ge,neck=dl+(3*D if man else 5*D),lean=dl)
# --- standing about: weight on one leg, feet close, a shift now and then. Everybody keeps the feet of his own stance (a-f), so st_, say_ and ha_ of one letter fade into each other
#   feet: left x z toe-out, right x z toe-out (cm, degrees); weight: +1 left leg, -1 right leg from these seconds on; hands left, right; the capture that breathes in it
STAND=dict(a=dict(feet=(9.5,3.5,16,-10.5,-3.,24),man=[(0,-1),(8.4,.9)],woman=[(0,.95),(11.7,-1)],l='free',r='jeans',src=('idle_a','idle_b')),
    b=dict(feet=(10.5,-2.5,22,-10.,2.5,14),man=[(0,1),(12.6,-.75)],woman=[(0,-1),(7.1,1)],l='foldo',r='foldi',src=('idle_b','idle_c'),back=-1.3),
    c=dict(feet=(9.,-3.5,20,-9.5,4.5,12),man=[(0,.95),(6.8,-1),(14.4,.6)],woman=[(0,1),(13.1,-.9)],l='free',r='cup',src=('idle_c','idle_a')),
    d=dict(feet=(10.,2.,12,-9.,-1.5,20),man=[(0,-.9),(10.6,.95)],woman=[(0,-1),(13.4,.7)],l='free',r='phone',src=('idle_b','idle_a'),down=25),
    e=dict(feet=(11.,5.5,26,-8.5,-2.,10),man=[(0,-1),(13.5,.7)],woman=[(0,-1),(12.2,.8)],l='free',r='hip',src=('idle_a','idle_c')),
    f=dict(feet=(8.5,-1.,14,-9.5,4.,28),man=[(0,1),(7.3,-.95)],woman=[(0,.8),(9.2,-1)],l='pocket' if sex=='man' else 'jeans',r='pocket' if sex=='man' else 'jeans',src=('idle_c','idle_b')))
SAY=dict(say_a=('talk_a',8.),say_b=('listen_a',6.),say_c=('talk_b',8.),ha_a=(None,4.2),ha_b=(None,4.2),ha_c=(None,4.2)); STN=['st_'+k for k in STAND]+list(SAY); LOOP+=STN
for k in STN:
    for h in 'lr':
        if STAND[k[-1]][h]!='free': HOLD.setdefault(k,{})[h]=STAND[k[-1]][h]
def standing(name):
    q=STAND[name[-1]]; man=sex=='man'; D=np.pi/180; m_=1. if man else .93; rs=np.random.RandomState(sum(map(ord,name))+7*man); say=name in SAY; T=SAY[name][1] if say else 20.; fps=20. if say else 12.; n=int(T*fps); t=np.arange(n)/fps
    lo=lambda f,s:sum(rs.normal()*np.sin(2*np.pi*k*t/T+rs.uniform(0,6.28)) for k in f)*s/np.sqrt(len(f)/2)
    gc=SAY[name][0] if say else None; srcs=[take(c) for c in (([gc] if gc else [])+list(q['src']))]; g_=.5+.5*np.sin(2*np.pi*t/T) ; W_=[np.ones(n)]+[0*t,0*t] if gc else [g_,1-g_]; P=0;R=0
    for c,w in zip(srcs,W_):
        m=len(c['P']); k=max(1,round(T/(m/c['fps']))); f=(t/T*k%1)*m; i0=np.floor(f).astype(int)%m; u=f-np.floor(f); i1=(i0+1)%m; P=P+(c['P'][i0]*(1-u)[:,None,None]+c['P'][i1]*u[:,None,None])*w[:,None,None]; R=R+(c['R'][i0]*(1-u)[:,None,None,None]+c['R'][i1]*u[:,None,None,None])*w[:,None,None,None]
    u,_,v=np.linalg.svd(R); R=u@v; sp=q['man' if man else 'woman']
    if say: a=sp[0][1]; sp=[(0,a),(T*.55,-.6*a)] if name[0]=='s' and name[-1]!='b' else [(0,a)]
    w=np.zeros(n)+sp[-1][1]; tt=np.arange(-n,2*n)/fps; ww_=np.zeros(3*n)+sp[-1][1]; prev=sp[-1][1]
    for o in (-T,0,T):
        for a,b in sp: d_=1.0+.5*rs.rand(); ww_=np.where(tt>=o+a,prev+(b-prev)*ss((tt-o-a)/d_),ww_); prev=b
    w=ww_[n:2*n]+lo(range(3,9),.05); f=np.array(q['feet'],float); 
    return dict(P=P,R=R,fps=fps,loop=1,speed=0.,trav=0*t,yaw=0*t,pose=dict(w=w,feet=f,lo=lo,q=q,t=t,T=T,m=m_,ha=name[:2]=='ha',say=say and name[0]=='s'))
def build(name):
    if name in STN: return standing(name)
    if name=='pal': return pal()
    if name in LOOP: c=take(FROM.get(name,name)); q=sub(c,np.arange(len(c['P']))); q.update(fps=c['fps'],loop=1,speed=c['speed'],trav=c['trav'],yaw=0*c['trav']); return q
    if name=='start':
        a=take('start'); e=np.mean([[np.abs(feat(a['P'],len(a['P'])-1-o)-feat(W['P'],(f-o)%nW)).mean() for f in range(nW)] for o in (0,3,6)],0); f=int(e.argmin()); print(' start runs into the walk at',f,'of',nW,'apart cm',round(float(e.min()),1)); M=9; q=join(sub(a,np.arange(len(a['P']))),sub(W,np.arange(f-M+1,(f//nW+1)*nW+1+(nW if nW-f<12 else 0))),M)
    elif name=='stop':
        b=take('stop'); e=np.mean([[np.abs(feat(b['P'],o)-feat(W['P'],(f+o)%nW)).mean() for f in range(nW)] for o in (0,3,6)],0); f=int(e.argmin()); print(' stop leaves the walk at',f,'of',nW,'apart cm',round(float(e.min()),1)); M=9; f+=nW if f<4 else 0; q=join(sub(W,np.arange(0,f+M)),sub(b,np.arange(len(b['P']))),M)
    else: q=sub(take(name),np.arange(H['clips'][name]['n']))
    n=len(q['P']); z=sm(q['P'][:,0,2],3); q.update(fps=30.,loop=0,speed=0.,trav=z-z[0],yaw=np.zeros(n)); 
    if name[:4]=='turn': h=q['P'][:,bi('L Thigh')]-q['P'][:,bi('R Thigh')]; y=np.unwrap(np.arctan2(-h[:,2],h[:,0])); y=sm(y,3); y=(y-y[0])*np.pi/2/abs(y[-1]-y[0]); q.update(yaw=y,trav=np.zeros(n))
    return q
NAMES=ONLY[0] if ONLY else LOOP+['start','stop','turn_l','turn_r']; Q={n:build(n) for n in NAMES}; st=key('stand'); kSt=kP[KO[KC.index('stand')]]; sit0=KO[KC.index('sit')]; rows=dict(); acc={k:[] for k in 'hip ank rPel rSp rHead rClL rClR rHaL rHaR rFoL rFoR rToL rToR seg con ho curl trav yaw wAnk wHand pull ref clear near nearT head headT neck lean stay'.split()}; nx=[]; at=0
kFoot={s:kR[KO[KC.index('stand')],j(s.lower()+'_foot')] for s in 'LR'}; mid0=(kSt[j('l_foot')]+kSt[j('r_foot')])/2
for name,q in Q.items():
    P,R=q['P'].copy(),q['R'].copy(); n=len(P); Y=Ry(q['yaw']); yT=np.swapaxes(Y,1,2); tr=q['trav'] ; P[...,2]-=tr[:,None]; stand=q['speed']==0 and q['loop'] and name[:3]!='sit'; walk=not q['loop'] or q['speed']>0
    pt={s:[P[:,bi(s+' Foot')]+np.einsum('kab,b->ka',R[:,bi(s+' Foot')]@nmat(H['footQ'][i]),np.array(v)*100) for v in H['feet'][i]] for i,s in enumerate('LR')} # heel and ball of the capture
    if name[:4]=='turn': P0=P.copy(); P=np.einsum('kab,kib->kia',yT,P); R=yT[:,None]@R
    else: P0=P
    if stand: # everybody who stands, stands on the same two feet: clips then change over without a foot moving
        h=sum(R[:,bi(s+' Foot')]@FH[s] for s in 'LR').mean(0); g=sum(kFoot[s]@TH[s] for s in 'LR'); a=np.arctan2(g[0],g[2])-np.arctan2(h[0],h[2]); G=Ry(np.array([a]))[0]; P=P@G.T; R=G@R
    fk={s:P[:,bi(s+' Foot')]*K for s in 'LR'}; hip=(P[:,bi('L Thigh')]+P[:,bi('R Thigh')])/2*K; hip[:,1]+=FLOOR; ank=np.stack([fk['L'],fk['R']],1); ank[...,1]+=FLOOR+(prn[j('l_foot')][1]-FLOOR)-BP[bi('L Foot')][1]*K; con=np.zeros((n,2,2)); fps=q['fps']; wa=np.ones((n,2))
    rF={s:R[:,bi(s+' Foot')]@footS[s]@footT[s].T for s in 'LR'}; rT={s:R[:,bi(s+' Toe0')]@footS[s]@footT[s].T for s in 'LR'}; pull=np.zeros(n); ref=np.zeros((n,nP),np.float32)
    if stand: mid=ank.mean((0,1)); hip+=(mid0-mid)*[1,0,1]; ank[:]=np.stack([kSt[j('l_foot')],kSt[j('r_foot')]]); rF={s:np.broadcast_to(kFoot[s],(n,3,3)) for s in 'LR'}; rT=rF; con[:]=1; wa[:]=6
    elif name[:3]=='sit':
        o=(kP[sit0:sit0+4,j('l_upleg')]+kP[sit0:sit0+4,j('r_upleg')]).mean(0)/2; d=o-hip.mean(0); hip+=d; ank+=d; lo=ank[:,:,1].mean(0); ank[...,1]=(prn[j('l_foot')][1]); con[:]=1; wa[:]=3
    else:
        for i,s in enumerate('LR'):
            for c in (0,1):
                p=pt[s][c]+[0,0,1]*tr[:,None] if name[:4]!='turn' else pt[s][c]; nxt=np.roll(p,-1,0) if q['loop'] else np.concatenate([p[1:],p[-1:]]); 
                if q['loop']: nxt[-1,2]+=q['speed']*n/fps
                v=np.linalg.norm((nxt-p)[:,[0,2]],axis=1)*fps; con[:,i,c]=((p[:,1]<max(0,p[:,1].min())+1.2)&(np.minimum(v,np.r_[v[-1:],v[:-1]])<25))
        if q['speed']>0: # the heel lets go a little before it leaves, and gently: held to the last frame, the leg snaps when it is released
            for i in (0,1):
                h0=con[:,i,0].copy(); con[:,i,0]=np.min([np.roll(h0,-k) for k in range(4)],0)
                for c in (0,1): o_=con[:,i,c].copy(); con[:,i,c]=o_*(.4+.3*np.roll(o_,-1)+.3*np.roll(o_,-2))
        if not q['loop']: # first and last stance are the common one
            f0=np.stack([kSt[j('l_foot')],kSt[j('r_foot')]]); 
            for i,s in enumerate('LR'):
                on=con[:,i].any(1); a=int(np.argmin(on)) if not on.all() else n; b=n-int(np.argmin(on[::-1])) if not on.all() else 0; o0=f0[i]-ank[0,i] if name!='stop' else 0*f0[0]
                o1=f0[i]-ank[-1,i] if name!='start' else 0*f0[0]; w=ss((np.arange(n)-a)/max(b-a,1))[:,None]; ank[:,i]+=o0*(1-w)+o1*w; wa[:,i]=np.where((np.arange(n)<a)&(name!='stop')|(np.arange(n)>=b)&(name!='start'),6,1)
                for r in (rF,rT): 
                    if name!='stop': r[s][:]=np.where((np.arange(n)<a)[:,None,None],kFoot[s],r[s])
                    if name!='start': r[s][:]=np.where((np.arange(n)>=b)[:,None,None],kFoot[s],r[s])
            hs=(kSt[j('l_upleg')]+kSt[j('r_upleg')])/2; u=np.arange(n)/(n-1); e0=(hs-hip[0])*(name!='stop'); e1=(hs-hip[-1])*(name!='start'); hip+=e0*ss(1-u*2.2)[:,None]+e1*ss(u*2.2-1.2)[:,None]; m_=10; w=ss(1-np.arange(n)/m_); pull=np.maximum(w,w[::-1])
            q['edge']=(('walk_neutral' if name=='stop' else 'idle_a'),('walk_neutral' if name=='start' else 'idle_a'),m_)
    seg=[]
    for s in 'LR':
        for a,b,ta,tb,w in SEG: l=prn[j(f'{s.lower()}_{tb}')]-prn[j(f'{s.lower()}_{ta}')]; seg.append(un(P[:,bi(f'{s} {b}')]-P[:,bi(f'{s} {a}')])*np.linalg.norm(l))
    ho=[];cu=[]
    for s in 'LR':
        hR=R[:,bi(s+' Hand')]; ho.append(hR@handS[s]@handT[s].T); f4=[]
        for f in (1,2,3,4): d=np.einsum('kba,kb->ka',hR,un(P[:,bi(f'{s} Finger{f}1')]-P[:,bi(f'{s} Finger{f}')]))@handS[s]; nrm=np.cross([1,0,0],[0,1,0]); f4.append(np.arctan2(d[:,2],d[:,0]))
        f4=np.stack(f4,1); d0=[]; 
        for f in (1,2,3,4): d=un(BP[bi(f'{s} Finger{f}1')]-BP[bi(f'{s} Finger{f}')])@handS[s]; d0.append(np.arctan2(d[2],d[0]))
        cu.append((f4-np.array(d0))*(1 if s=='R' else -1))
    if 'pose' in q:
        z=q['pose']; w,lo,f,t_=z['w'],z['lo'],z['feet'],z['t']; D=np.pi/180; big=1. if sex=='man' else 1.25; ro=w*6.8*D*big+lo(range(2,7),.4*D); yp=-w*5*D+lo(range(1,5),1.5*D); fx=np.array([[f[0],f[1]],[f[3],f[4]]])*z['m']; toe=[f[2]*D,-f[5]*D]
        for i,s in enumerate('LR'):
            k0=kFoot[s]; g=k0@TH[s]; k1=Ry(np.array([toe[i]-np.arctan2(g[0],g[2])]))[0]@k0; rF[s]=np.broadcast_to(k1,(n,3,3)); rT[s]=rF[s]; ank[:,i]=[fx[i,0],kSt[j(s.lower()+'_foot')][1],fx[i,1]]
        hw=(prn[j('l_upleg')][0]-prn[j('r_upleg')][0])/2; leg=L(prn,j('l_upleg'),j('l_lowleg'))+L(prn,j('l_lowleg'),j('l_foot')); c_=np.stack([w*5.8*z['m']+lo(range(3,9),.35),0*w,(fx[0,1]*(1+w)+fx[1,1]*(1-w))/2+2.6+lo(range(3,9),.4)],1); y_=[]
        for i,g in ((0,1),(1,-1)): d=np.hypot(c_[:,0]+g*hw*np.cos(ro)*np.cos(yp)-ank[0,i,0],c_[:,2]-g*hw*np.sin(yp)-ank[0,i,2]); y_.append(ank[0,i,1]+np.sqrt((leg*.9965)**2-d*d)-g*hw*np.sin(ro))
        c_[:,1]=np.minimum(*y_); hip=c_; pit=lambda b:np.arctan2(-R[:,bi(b),1,2],R[:,bi(b),2,2]); br=pit('Spine2'); br=br-br.mean(); hp_=pit('Head'); hp_=hp_-hp_.mean(); yh=np.arctan2(R[:,bi('Head'),0,2],R[:,bi('Head'),2,2]); yh=(yh-yh.mean())*(.5 if z['say'] else .15); bend=0*t_
        if z['ha']: e_=ss(t_/.35)*ss((z['T']-t_)/1.3); bend=e_*(13.+2.5*np.sin(2*np.pi*t_*.7))*D+e_*1.6*D*np.sin(2*np.pi*t_*4.4)
        A=Ry(yp*.25+lo(range(2,7),1.8*D))@Rz(-w*3.8*D*big+lo(range(2,7),.6*D))@Rx(br*.8+bend+(2.-abs(z['q'].get('back',0)))*D); Rs_=R[:,bi("Spine2")].copy(); back_=A@np.swapaxes(Rs_,1,2); R[:,0]=Ry(yp)@Rz(ro)@Rx(np.full(n,1.*D)+.35*bend); R[:,bi('Spine2')]=A
        R[:,bi('Head')]=Ry(yp*.2+yh+lo(range(1,6),2.5*D))@Rx(hp_*.7+(z['q'].get('down',0)+2.)*D-.9*bend+lo(range(3,10),1.*D))@Rz(w*1.5*D+lo(range(2,7),1.6*D))
        for s in 'LR': R[:,bi(s+' Clavicle')]=back_@R[:,bi(s+' Clavicle')]
        for h,s in enumerate('LR'):
            for k in range(4):
                if k>=2: seg[h*4+k]=np.einsum('kab,kb->ka',back_,seg[h*4+k])
                else: seg[h*4+k]=seg[h*4+k]*np.nan
            ho[h]=back_@ho[h]
        q['lean']=(.6+z['q'].get('back',0))*D+lo(range(2,7),.5*D)+.75*bend; q['neck']=(q['lean']*0+(2. if sex=='man' else 3.)*D+.3*bend+z['q'].get('down',0)*.35*D)
    if 'swing' in q:
        md=lambda x:un(x.mean(0))
        for h,s in enumerate('LR'):
            for k in (2,3): l=seg[h*4+k]; ln=np.linalg.norm(l[0]); d_=un(l); seg[h*4+k]=un(md(d_)+q['swing'][s][:,None]*(d_-md(d_)))*ln
        for s,c,a,m in q['gest']: # the liveliest stretch of a talking clip
            h='LR'.index(s); g=take(c); S0,HR0=g['P'],g['R']; n0=len(S0); up_=S0[:,bi(s+' Hand'),1]-S0[:,bi('Spine2'),1]; o=int(np.argmax([up_[np.arange(i,i+m)%n0].mean() for i in range(n0)])); ii=np.arange(o,o+m)%n0; w=(ss(np.arange(m)/16)*ss((m-1-np.arange(m))/20))[:,None]; f_=(a+np.arange(m))%n
            for k,(x,y) in ((2,('UpperArm','Forearm')),(3,('Forearm','Hand'))): l=seg[h*4+k]; ln=np.linalg.norm(l[0]); d_=un(S0[ii,bi(f'{s} {y}')]-S0[ii,bi(f'{s} {x}')]); l[f_]=un(un(l[f_])*(1-w)+d_*w)*ln
            ho[h][f_]=mixR(ho[h][f_],HR0[ii,bi(s+' Hand')]@handS[s]@handT[s].T,w[...,None])
    stay=np.full((n,2,2,2),np.nan)
    if 'pose' in q:
        for i,s in enumerate('LR'):
            for c in (0,1): v_=rF[s][0]@(sole[s.lower()][c]-prn[j(s.lower()+'_foot')])+ank[0,i]; stay[:,i,c]=v_[[0,2]]
    lean=np.full(n,np.nan) # how far the line from the hips to the neck leans forward: a little, as people do who are going somewhere; its small changes as filmed
    if 'pose' in q: lean=q['lean']
    elif q['speed']>0 or name in('start','stop'):
        d_=P[:,bi('Neck')]-(P[:,bi('L Thigh')]+P[:,bi('R Thigh')])/2; lean=np.arctan2(d_[:,2],d_[:,1]); lean=q['lean'] if 'lean' in q else lean; lean=lean-(lean.mean() if q['speed']>0 else lean)+np.radians(4.2 if name=='walk_brisk' else 3.)
        if not q['loop']: lean=np.radians(1.2)+(lean-np.radians(1.2))*(ss(np.arange(n)/n) if name=='start' else 1-ss(np.arange(n)/n))
    aL,aR,hd=[P[:,bi(b)] for b in ('L Finger2','R Finger2','Head')]; k_=(np.linalg.norm(prn[j('l_middle1')]-prn[j('l_uparm')]))/np.linalg.norm(BP[bi('L Finger2')]-BP[bi('L UpperArm')]); near=1-ss((np.linalg.norm(aL-aR,axis=1)-16)/12); cap=np.stack([1-ss((np.linalg.norm(a-hd-[0,8,0],axis=1)-20)/9) for a in(aL,aR)],1)
    o=np.arange(at,at+n); rows[name]=(at,n); nxi=np.r_[o[1:],o[0] if q['loop'] else o[-1]]; nx.append(nxi); add=dict(hip=hip,ank=ank,rPel=R[:,0],rSp=R[:,bi('Spine2')],rHead=R[:,bi('Head')],rClL=R[:,bi('L Clavicle')],rClR=R[:,bi('R Clavicle')],rHaL=ho[0],rHaR=ho[1],rFoL=rF['L'],rFoR=rF['R'],rToL=rT['L'],rToR=rT['R'],seg=np.stack(seg,1),con=con,curl=np.stack(cu,1),trav=tr*K,yaw=q['yaw'],wAnk=wa,pull=pull,ref=ref,clear=np.ones((n,2)),near=near,nearT=(aL-aR)*k_,head=cap,headT=np.stack([aL-hd,aR-hd],1)*k_,wHand=np.ones((n,2)),neck=np.full(n,np.nan) if 'neck' not in q else q['neck'],lean=lean,stay=stay)
    if name in ARMS: HOLD[name]={s:ARMS[name][0] for s in ARMS[name][2]}
    if name in HOLD: 
        for s in HOLD[name]: add['wHand'][:,'lr'.index(s)]=0; add['clear'][:,'lr'.index(s)]=0; add['head'][:,'lr'.index(s)]=0
        add['near'][:]=0
    for k_,v in add.items(): acc[k_].append(v)
    at+=n
N=at; nx=torch.tensor(np.concatenate(nx)); X={k:T_(np.concatenate(v)) for k,v in acc.items() if v}; last=torch.tensor([i for a,n in rows.values() for i in [a+n-1]]); loopw=torch.zeros(N); loopw[:]=X['trav']*0; wrap=torch.zeros(N)
for name,(a,n) in rows.items(): wrap[a+n-1]=Q[name]['speed']*K*n/Q[name]['fps']
live=torch.ones(N); [live.__setitem__(rows[c][0]+rows[c][1]-1,0.) for c in rows if not Q[c]['loop']]; pv=torch.empty_like(nx); pv[nx]=torch.arange(N); 
for c,(a,n) in rows.items():
    if not Q[c]['loop']: pv[a]=a
fps=torch.cat([torch.full((n,),float(Q[c]['fps'])) for c,(a,n) in rows.items()])
print(sex,N,'frames; heel or ball on the ground',round(float(X['con'].amax(-1).mean()),2),flush=True)
# --- fingers: at ease, and what the capture closes them by
CURL=dict(index=(.30,.42,.22),middle=(.40,.50,.27),ring=(.48,.56,.30),pinky=(.50,.58,.30)); x0=T_(r0).repeat(N,1); cu=X['curl']; EASE=torch.cat([torch.full((n,),1.65 if Q[c]['speed']>0 or not Q[c]['loop'] else 1.45 if c[:4] in('idle','list','sit_') else 1.1) for c,(a,n) in rows.items()]); cu=.25*cu[pv]+.5*cu+.25*cu[nx]
for h,s in enumerate('lr'):
    for f,(nm,c) in enumerate(CURL.items()):
        g=torch.clamp(c[0]*EASE+.7*torch.clamp(cu[:,h,f],-.35,1.2),.16+.05*f,1.15); r=(g/c[0])**.8
        for k in (1,2,3): x0[:,ix[f'{s}_{nm}{k}_rz']]=g if k==1 else torch.clamp(c[k-1]*r,.2,1.35)
# fingers side by side and the thumb along the index finger: found once on a hand at ease, then worn in every clip
hx=[i for i,p in enumerate(pn[:nP]) if 'thumb' in p and p.endswith(('rx','ry','rz')) or any(f in p for f in CURL) and p.endswith('1_ry')]; q0=x0[rows[next(iter(rows))][0]:][:1].clone(); dh=torch.zeros(1,nP,requires_grad=True); hm=torch.zeros(nP); hm[hx]=1; oh=torch.optim.Adam([dh],lr=.03)
for it in range(400):
    yh=q0+dh*hm; Ph=skel(yh)[0][0]; e=0
    for s_ in 'lr':
        J_=lambda b:Ph[j(f'{s_}_{b}')]
        for a_,b_ in (('index','middle'),('middle','ring'),('ring','pinky')): e=e+((J_(a_+'3')-J_(b_+'3')).norm()-1.75)**2
        ax=J_('index3')-J_('index1'); pal=torch.linalg.cross(J_('index1')-J_('wrist'),J_('pinky1')-J_('wrist')); pal=pal/pal.norm()*torch.sign((pal*(J_('index_null')-J_('index1'))).sum()); e=e+.8*((J_('thumb_null')-(J_('index1')+.75*ax+1.7*pal)).norm()-1.0).relu()**2
    ov=(torch.relu(LO-yh[:,LI])**2+torch.relu(yh[:,LI]-HI)**2).sum(); l_=e+60*ov+.6*((dh*hm)**2).sum(); oh.zero_grad(); l_.backward(); oh.step()
print(' hand at ease, left over',round(float(e.detach()),2)); x0=x0+(dh*hm).detach()
# what a held hand holds on to: a pose of the kit (pocket, cup, phone), arms folded, a hand on the hip; place of wrist and elbow and the turn of the hand, seen from the pelvis or the chest
BASE=dict(pocket='root',cup='c_spine3',phone='c_spine3',foldo='c_spine3',foldi='c_spine3',hip='root',jeans='root')
def grip(kind,s,name):
    b=j(BASE[kind]); g=1. if s=='l' else -1.; w_,e_=j(s+'_wrist'),j(s+'_lowarm')
    if kind in('pocket','cup','phone'):
        k0=KO[KC.index(kind)]; f=lambda t:kR[k0,b].T@(kP[k0,t]-kP[k0,b]); o=np.array([0.,-1.,-5.5]) if name=='pal' and kind=='pocket' else 0.; return b,f(w_)+o,f(e_),kR[k0,b].T@kR[k0,w_],{i:float(key(kind)[i]) for i,p in enumerate(pn[:nP]) if p.startswith(s+'_') and any(q in p for q in list(CURL)+['thumb'])}
    m=1. if sex=='man' else .93; dz=0. if sex=='man' else 2.; base=prn[b]; top=prn[j('c_spine3')][1]
    if kind=='foldo': W_,E_,f,th,cu=(-6.,-12.5,26.5+dz),(20.5,-19.,15.),(-.86,.12,-.50),(.1,.98,.1),(.22,.30,.16)
    if kind=='foldi': W_,E_,f,th,cu=(-5.,-17.,19.5+dz),(21.5,-20.5,8.),(-.90,.16,-.40),(.1,.95,.2),(.15,.25,.12)
    if kind=='hip': W_,E_,f,th,cu=(20.5,-27.5,-2.5),(41.,-13.,-6.),(-.22,-.42,.88),(-.1,.85,.4),(.35,.45,.25)
    if kind=='jeans': W_,E_,f,th,cu=(18.6,-37.5 if m==1. else -40.5,8.5+.5*dz),(29.,-22.5,-7.5),(-.24,-.95,.14),(-.25,.18,.95),(.30,.35,.2)
    v=lambda q:np.array([q[0]*g*m,top+q[1]*m,q[2]*m])-base; fr=frame(np.array([[f[0]*g,f[1],f[2]]]),np.array([[th[0]*g,th[1],th[2]]]))[0]; return b,v(W_),v(E_),fr@handT[s.upper()].T,{ix[f'{s}_{nm}{k}_rz']:cu[k-1]*(1+.12*a) for a,nm in enumerate(CURL) for k in (1,2,3)}
armk=[]
for c in rows:
    a,n=rows[c]
    for s,kind in HOLD.get(c,{}).items():
        b,W_,E_,Rw,cu_=grip(kind,s,c); 
        for i,v in cu_.items(): x0[a:a+n,i]=v
        mv=np.zeros((n,3)); q=Q[c]
        if 'pose' in q and kind in('cup','phone'): lo=q['pose']['lo']; mv=np.stack([lo(range(2,8),.5),lo(range(1,6),1.1),lo(range(2,8),.8)],1)+(np.array([5.,-3.,2.]) if kind=='phone' else 0.)
        armk.append((c,a,n,s,b,T_(W_+mv),T_(E_+.4*mv),T_(Rw),2.5 if kind[:4]!='fold' else 4.,.5 if kind in('pocket','cup','phone') else 2.5))
mask=lambda f:torch.tensor([bool(f(p)) for p in pn[:nP]]); fing=mask(lambda p:any(k in p for k in list(CURL)+['thumb'])); fixed=mask(lambda p:p.startswith('scale_') or 'flexible' in p or 'eye' in p)|fing; free=~fixed; soft=mask(lambda p:any(k in p for k in('clav','spine','neck','head'))); twist=mask(lambda p:'twist' in p or 'foot_lean' in p); arm=mask(lambda p:any(k in p for k in('uparm','elbow','lowarm','wrist')))
J=lambda *a:[j(x) for x in a]; SA=J(*[f'{s}_{SEG[k][2]}' for s in 'lr' for k in range(4)]); SB=J(*[f'{s}_{SEG[k][3]}' for s in 'lr' for k in range(4)]); SWt=T_([SEG[k][4] for s in 'lr' for k in range(4)])
kn=[ix['l_knee_bend'],ix['r_knee_bend']]; ksgn=float(np.sign(key('sit')[kn[0]])); ck=j('l_clavicle'),j('r_clavicle'); 
# body surface that hands keep away from: trunk and thighs, some hundred places with their outward direction
bv=up(Z['rest']); F=Z['F']; wi=np.maximum(Z['wi'],0); ww=Z['ww']/Z['ww'].sum(1,keepdims=True); fn=np.cross(bv[F[:,1]]-bv[F[:,0]],bv[F[:,2]]-bv[F[:,0]]); vn=np.zeros_like(bv); [np.add.at(vn,F[:,k],fn) for k in range(3)]; vn=un(vn); trunk=np.array([a.startswith(('root','c_spine','l_upleg','r_upleg','l_clav','r_clav')) for a in jn]); ok=((ww*trunk[wi]).sum(1)>.9)&(bv[:,1]>prn[j('l_lowleg')][1]+4)&(bv[:,1]<prn[j('c_spine3')][1]+6); pick=[]; far=np.full(len(bv),1e9); c=np.where(ok)[0][0]
for _ in range(420): pick.append(c); far=np.minimum(far,np.linalg.norm(bv-bv[c],axis=1)); c=int(np.argmax(np.where(ok,far,-1)))
bvT,bnT,bw,bj=T_(bv[pick]),T_(vn[pick]),T_(ww[pick]),torch.tensor(wi[pick]); HP=[[j(f'{s}_{b}') for b in('wrist','middle1','middle3','index2','pinky1','pinky3','thumb2','thumb_null','lowarm_twist3_proc')] for s in 'lr']; HR=T_([4.6,3.6,3.0,3.0,3.4,2.8,3.0,2.6,5.4]) # half a hand or arm and the cloth between
solP={s:T_(sole[s]) for s in 'lr'}
def solve(x0,d0,sel,steps,lr=.05,coarse=False,warm=0.):
    # sel: frames solved together (whole clips), or with coarse a frame here and there without regard to its neighbours
    X={k:v[sel] for k,v in XA.items()}; N=len(sel); mp=torch.zeros(NA,dtype=torch.long); mp[sel]=torch.arange(N); nx=torch.arange(N) if coarse else mp[nxA[sel]]; pv=torch.arange(N) if coarse else mp[pvA[sel]]; live,wrap,fps=liveA[sel]*(not coarse),wrapA[sel],fpsA[sel]; here=set(sel.tolist()); arms=[(mp[a+k_],k_,s_,b,W_[k_],E_[k_],Rw,q1,q2,c) for c,a,n,s_,b,W_,E_,Rw,q1,q2 in armk for k_ in [torch.tensor([i-a for i in range(a,a+n) if i in here],dtype=torch.long)] if len(k_)]
    idx=None; nk=~torch.isnan(X['neck']); x0=x0[sel]; d=d0[sel].clone().requires_grad_(True); o=torch.optim.Adam([d],lr=lr); t0=time.time(); w=slice(None)
    for it in range(steps):
        for g in o.param_groups: g['lr']=lr*(1 if it<steps*.55 else .35 if it<steps*.8 else .12)
        dd=torch.where(free,d,torch.zeros_like(d)); y=x0+dd; P,R=skel(y); R=R@Rr.transpose(-1,-2)[None]; t=min(1,warm+it/(steps*.35)); l={}
        hp=(P[:,j('l_upleg')]+P[:,j('r_upleg')])/2; l['hip']=((hp-X['hip'])**2*T_([1,.7,1])).sum(-1); A_=torch.stack([P[:,j('l_foot')],P[:,j('r_foot')]],1); l['ank']=(((A_-X['ank'])**2).sum(-1)*X['wAnk']).sum(1)*.8
        rl=lambda b,k,q:((R[:,j(b)]-X[k])**2).sum((-1,-2))*q; ln_=~torch.isnan(X['lean']); q_=((R[:,j('c_spine3')]-X['rSp'])**2).sum(1); l['trunk']=rl('root','rPel',5000)+q_[:,0]*90+(q_[:,1]+q_[:,2])*torch.where(ln_,12.,60.)+rl('c_head','rHead',50); nd_=P[:,j('c_neck')]-hp; l['lean']=torch.where(ln_,(nd_[:,2]-nd_[:,1]*torch.tan(torch.nan_to_num(X['lean'])))**2,torch.zeros(N))*4.
        free_=X['wHand']; dv=torch.where(torch.isnan(X['seg']),torch.zeros(1),P[:,SB]-P[:,SA]-torch.nan_to_num(X['seg'])); aw=torch.ones(N,8); aw[:,2:4]=free_[:,:1]; aw[:,6:8]=free_[:,1:]; l['seg']=((dv**2).sum(-1)*SWt*aw).sum(1)*.35
        l['hand']=rl('l_wrist','rHaL',12)*free_[:,0]+rl('r_wrist','rHaR',12)*free_[:,1]
        for q,b in (('L','l_'),('R','r_')): l['cl'+q]=(((P[:,j(b+'uparm')]-P[:,j(b+'clavicle')])-torch.einsum('kab,b->ka',X['rCl'+q],pr[j(b+'uparm')]-pr[j(b+'clavicle')]))**2).sum(-1)*.10; l['foot'+q]=rl(b+'foot','rFo'+q,40)+rl(b+'ball','rTo'+q,8)
        S_=torch.stack([torch.stack([torch.einsum('kab,b->ka',R[:,j(f'{b}_{"ball" if c==2 else "foot"}')],solP[b][c]-pr[j(f'{b}_{"ball" if c==2 else "foot"}')])+P[:,j(f'{b}_{"ball" if c==2 else "foot"}')] for c in range(3)],1) for b in 'lr'],1) # frame, foot, place
        l['sink']=(torch.relu(FLOOR-S_[...,1])**2).sum((-1,-2))*(4+110*t); cs,sn=torch.cos(X['yaw']),torch.sin(X['yaw']); wx=S_[...,0]*cs[:,None,None]+S_[...,2]*sn[:,None,None]; wz=-S_[...,0]*sn[:,None,None]+S_[...,2]*cs[:,None,None]+X['trav'][:,None,None]
        on=X['con']; l['flat']=((S_[:,:,:2,1]-FLOOR)**2*on).sum((-1,-2))*(1+12*t); both=on*on[nx]*live[:,None,None]; l['slide']=(((wx[nx]-wx)[:,:,:2]**2+(wz[nx]+wrap[:,None,None]-wz)[:,:,:2]**2)*both).sum((-1,-2))*(4+240*t)
        sy=torch.isnan(X['stay'][:,0,0,0]); l['stay']=torch.where(sy,torch.zeros(N),((S_[:,:,:2][...,[0,2]]-torch.nan_to_num(X['stay']))**2).sum((-1,-2,-3)))*60*t
        if bool(nk.any()): nd=P[nk][:,j('c_head')]-P[nk][:,j('c_neck')]; a_=X['neck'][nk]; r_=pr[j('c_head')]-pr[j('c_neck')]; l['neck']=torch.zeros(N).index_put((nk.nonzero()[:,0],),((nd[:,2]-(r_[2]*torch.cos(a_)+r_[1]*torch.sin(a_)))**2)*3.)
        kb=y[:,kn]*ksgn; l['knee']=(torch.relu(.10-kb)**2).sum(1)*1500; l['lim']=(torch.relu(LO-y[:,LI])**2+torch.relu(y[:,LI]-HI)**2).sum(1)*400
        aL,aR,hd=P[:,j('l_middle1')],P[:,j('r_middle1')],P[:,j('c_head')]; l['near']=((aL-aR-X['nearT'])**2).sum(-1)*X['near']*.6+(((torch.stack([aL,aR],1)-hd[:,None]-X['headT'])**2).sum(-1)*X['head']).sum(1)*.4
        if it>=60 or warm:
            H_=P[:,HP]
            if idx is None or it%12==0:
                with torch.no_grad():
                    B_=torch.zeros(N,len(pick),3); Nn=torch.zeros_like(B_)
                    for k in range(bw.shape[1]): r_=R[:,bj[:,k]]; B_+=bw[:,k][None,:,None]*(torch.einsum('kvab,vb->kva',r_,bvT-pr[bj[:,k]])+P[:,bj[:,k]]); Nn+=bw[:,k][None,:,None]*torch.einsum('kvab,vb->kva',r_,bnT)
                    q=torch.cdist(H_.reshape(N,-1,3),B_); idx=q.argmin(-1); fB=torch.gather(B_,1,idx[...,None].expand(-1,-1,3)); fN=torch.nn.functional.normalize(torch.gather(Nn,1,idx[...,None].expand(-1,-1,3)),dim=-1)
            dep=torch.relu(HR.repeat(2)-((H_.reshape(N,-1,3)-fB)*fN).sum(-1)); near_=((H_.reshape(N,-1,3)-fB).norm(dim=-1)<16).float(); l['clear']=((dep*near_)**2).reshape(N,2,-1).sum(-1).mul(X['clear']).sum(1)*(.3+2.*t)
        for ai,_,s_,b,W_,E_,Rw,q1,q2,c in arms:
            bR=R[ai,b]; e=lambda t_,to:((torch.einsum('kba,kb->ka',bR,P[ai,t_]-P[ai,b])-to)**2).sum(-1); q=e(j(s_+'_wrist'),W_)*q1+e(j(s_+'_lowarm'),E_)*q2+((bR.transpose(1,2)@R[ai,j(s_+'_wrist')]-Rw)**2).sum((-1,-2))*60; l['hold'+c+s_]=torch.zeros(N).index_put((ai,),q)
        ac=y[nx]-2*y+y[pv]; l['calm']=(ac[:,free]**2).sum(1)*(fps/30)**2*(0. if coarse else 10.); l['reg']=(dd[:,soft]**2).sum(1)*2.+(dd[:,twist]**2).sum(1)*3.+(dd**2).sum(1)*.05
        if 'edge' in X: l['edge']=((y-X['edge'])[:,free]**2).sum(1)*X['pull']*500
        loss=sum(v[w].mean() for v in l.values()); o.zero_grad(); loss.backward(); o.step()
        if it%100==99 or it==steps-1: print(' ',it+1,round(time.time()-t0),'s',' '.join(f'{k}:{float(v.detach()[w].mean()):.2f}' for k,v in l.items()),flush=True)
    return d.detach()
def parts(cl,size=420):
    out=[[]] if cl else []
    for c in cl:
        if out[-1] and sum(rows[k][1] for k in out[-1])+rows[c][1]>size: out.append([])
        out[-1].append(c)
    return [torch.cat([torch.arange(rows[c][0],rows[c][0]+rows[c][1]) for c in g]) for g in out]
NA=N; XA,nxA,pvA,liveA,wrapA,fpsA=X,nx,pv,live,wrap,fps; d=torch.zeros(N,nP)
if '--again' in sys.argv or 'skip' in sys.argv: d=torch.load(f'{WK}/d{len(ONLY)}_{sex}.pt')
else:
    ke={c:sorted(set(list(range(a,a+n,5))+[a+n-1])) for c,(a,n) in rows.items()}; al=torch.tensor(sum(ke.values(),[])); print('coarse',len(al)); dc=solve(x0,d,al,steps,coarse=True); mp=torch.zeros(N,dtype=torch.long); mp[al]=torch.arange(len(al))
    for _ in range(2): # frames solved alone may have landed in different valleys: start each again from between its neighbours
        e0=torch.zeros(N,nP)
        for c in rows:
            k=mp[ke[c]]; m=len(k)
            if 'pose' in Q[c]: q_=dc[k]; e0[al[k]]=q_[torch.cdist(q_,q_,p=1).sum(1).argmin()]; continue # one stance, one way to stand it: all start from the most usual frame
            e0[al[k]]=(dc[k[(np.arange(m)+1)%m if Q[c]['loop'] else np.minimum(np.arange(m)+1,m-1)]]+dc[k[(np.arange(m)-1)%m if Q[c]['loop'] else np.maximum(np.arange(m)-1,0)]])/2
        dc=solve(x0,e0,al,steps//2,coarse=True,warm=.5)
    for c,(a,n) in rows.items(): k=np.array(ke[c]); v=dc[mp[k]].numpy(); d[a:a+n]=T_(np.stack([np.interp(np.arange(a,a+n),k,v[:,i]) for i in range(nP)],1))
fine=int(steps*.45)
for sel in [] if 'skip' in sys.argv else parts([c for c in rows if Q[c]['loop']]): d[sel]=solve(x0,d,sel,fine,.02,warm=.3)
torch.save(d,f'{WK}/d{len(ONLY)}_{sex}.pt'); y=x0+torch.where(free,d,torch.zeros_like(d))
# the clips that begin or end something now join the solved loops
E_=x0.clone()
for c,(a,n) in rows.items():
    if Q[c]['loop'] or 'edge' not in Q[c]: continue
    e0,e1,m_=Q[c]['edge']; f=lambda nm,k:(rows[nm][0]+k%rows[nm][1])
    for k in range(m_): E_[a+k]=y[f(e0,k if e0[:4]=='walk' else 0)]; E_[a+n-1-k]=y[f(e1,-k if e1[:4]=='walk' else 0)]
XA['edge']=E_; w=XA['pull'][:,None]; x0=torch.where(fing[None],x0*(1-w)+E_*w,x0)
for sel in parts([c for c in rows if not Q[c]['loop']]): d[sel]=solve(x0,d,sel,fine,.03,warm=.3)
y=x0+torch.where(free,d,torch.zeros_like(d))
with torch.no_grad(): P,R=skel(y); R=R@Rr.transpose(-1,-2)[None]; t=P-torch.einsum('kiab,ib->kia',R,pr); t[...,1]-=FLOOR
np.savez(f'{WK}/{"walk" if ONLY else "fit"}_{sex}.npz',R=R.numpy().astype(np.float32),t=(t/100).numpy(),J=prn/100,floor=FLOOR/100,params=y.numpy(),names=np.array(list(rows)),at=np.array([a for a,n in rows.values()]),n=np.array([n for a,n in rows.values()]),fps=np.array([Q[c]['fps'] for c in rows]),speed=np.array([Q[c]['speed']*K/100 for c in rows]),loop=np.array([Q[c]['loop'] for c in rows]),trav=X['trav'].numpy()/100,yaw=X['yaw'].numpy(),con=X['con'].numpy(),sole=np.stack([sole['l'],sole['r']])/100,joints=np.array(jn),scale=K); print('DONE',sex)

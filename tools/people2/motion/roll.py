import json,sys,numpy as np
W=sys.argv[1]; WW=W; pre=sys.argv[2] if len(sys.argv)>2 else 'fit' # roll.py <work folder> [fit|walk]: pelvis roll, yaw and lean beside the capture
A=lambda y,x:np.degrees(np.arctan2(y,x)); r34=lambda x:np.median([np.ptp(x[i:i+34]) for i in range(0,max(1,len(x)-33),8)])
for sex,sid in(('man','m'),('woman','f')):
    try: Z=np.load(f'{WW}/{pre}_{sex}.npz')
    except FileNotFoundError: continue
    H=json.load(open(f'{W}/src_{sid}.json')); D=np.fromfile(f'{W}/src_{sid}.f32',np.float32).reshape(-1,len(H['bones']),7); b=H['bones'].index; j=[str(x) for x in Z['joints']].index; P=np.einsum('kiab,ib->kia',Z['R'],Z['J'])+Z['t']; q=dict(walk_pockets='walk_calm',walk_phone='walk_slow',walk_cup='walk_calm')
    for k,c in enumerate(map(str,Z['names'])):
        if not c.startswith(('walk','pal')): continue
        a,n=Z['at'][k],Z['n'][k]; X=P[a:a+n]; R=Z['R'][a:a+n,j('root')]
        if c=='pal': S=np.load(f'{W}/pal_src_{sex}.npy')/100
        else: h=H['clips'][q.get(c,c)]; S=D[h['at']:h['at']+h['n'],:,:3]
        f=lambda L,R_:A(L[:,1]-R_[:,1],np.hypot(L[:,0]-R_[:,0],L[:,2]-R_[:,2])); g=lambda L,R_:A(-(L-R_)[:,2],(L-R_)[:,0]); le=lambda n_,m:A((n_-m)[:,2],(n_-m)[:,1]).mean()
        so,ss_=f(X[:,j('l_upleg')],X[:,j('r_upleg')]),f(S[:,b('L Thigh')],S[:,b('R Thigh')]); print(sex,c.ljust(13),'hip line roll ours %.1f capture %.1f | yaw %.1f / %.1f | lean %.1f / %.1f | root bone roll %.1f pitch %.1f'%(r34(so),r34(ss_),r34(g(X[:,j('l_upleg')],X[:,j('r_upleg')])),r34(g(S[:,b('L Thigh')],S[:,b('R Thigh')])),le(X[:,j('c_neck')],(X[:,j('l_upleg')]+X[:,j('r_upleg')])/2),le(S[:,b('Neck')],(S[:,b('L Thigh')]+S[:,b('R Thigh')])/2),r34(A(R[:,1,0],R[:,1,1])),r34(A(-R[:,1,2],R[:,2,2]))))

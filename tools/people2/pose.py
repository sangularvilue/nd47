# BVH (100STYLE, CC BY 4.0) -> bone matrices on the MakeHuman game_engine rig
import numpy as np, functools, ict
def bvh(p):
    J=[];st=[];ch=[];lines=open(p).read().split('\n'); i=0
    while True:
        a=lines[i].split(); i+=1
        if not a: continue
        if a[0] in('ROOT','JOINT'): J.append(dict(n=a[1],p=st[-1] if st else -1)); cur=len(J)-1
        elif a[0]=='End': cur=-9
        elif a[0]=='{': st.append(cur)
        elif a[0]=='}': st.pop()
        elif a[0]=='OFFSET':
            o=np.array(a[1:],float)
            if st[-1]>=0: J[st[-1]]['o']=o
            else: J[st[-2]]['end']=o
        elif a[0]=='CHANNELS': J[st[-1]]['c']=(len(ch),a[2:]); ch+=a[2:]
        elif a[0]=='MOTION': break
    n=int(lines[i].split()[1]); D=np.array([l.split() for l in lines[i+2:i+2+n]],float); return J,D
@functools.lru_cache(None)
def load(f): return bvh(ict.R+'/dl/style/'+f)
def rot(ax,a): a=np.radians(a); c,s=np.cos(a),np.sin(a); return {'X':np.array([[1,0,0],[0,c,-s],[0,s,c]]),'Y':np.array([[c,0,s],[0,1,0],[-s,0,c]]),'Z':np.array([[c,-s,0],[s,c,0],[0,0,1]])}[ax]
C=np.array([[1.,0,0],[0,0,-1],[0,1,0]]) # y up, facing +z -> z up, facing -y
def world(J,row):
    R={}
    for i,j in enumerate(J):
        k,c=j['c']; r=np.eye(3)
        for q,x in enumerate(c):
            if x.endswith('rotation'): r=r@rot(x[0],row[k+q])
        R[i]=(R[j['p']]@r) if j['p']>=0 else r
    return {j['n']:C@R[i]@C.T for i,j in enumerate(J)}
def rodr(ax,a): ax=np.asarray(ax,float); ax/=np.linalg.norm(ax); K=np.array([[0,-ax[2],ax[1]],[ax[2],0,-ax[0]],[-ax[1],ax[0],0]]); a=np.radians(a); return np.eye(3)+np.sin(a)*K+(1-np.cos(a))*K@K
def align(a,b):
    a=a/np.linalg.norm(a);b=b/np.linalg.norm(b);v=np.cross(a,b);c=a@b
    return np.eye(3) if np.linalg.norm(v)<1e-8 else rodr(v,np.degrees(np.arctan2(np.linalg.norm(v),c)))
MAP={'pelvis':('Hips',None),'spine_01':('Chest',None),'spine_02':('Chest3',None),'spine_03':('Chest4',None),'neck_01':('Neck',None),'head':('Head',None)}
for s,S in (('l','Left'),('r','Right')):
    x=1 if s=='l' else -1
    MAP.update({'clavicle_'+s:(S+'Collar',None),'upperarm_'+s:(S+'Shoulder',[x,0,0]),'lowerarm_'+s:(S+'Elbow',[x,0,0]),'hand_'+s:(S+'Wrist',[x,0,0]),'thigh_'+s:(S+'Hip',[0,0,-1]),'calf_'+s:(S+'Knee',[0,0,-1]),'foot_'+s:(S+'Ankle',None),'ball_'+s:(S+'Toe',None)})
def solve(rig,names,W,curl=None,adj=None,upright=0.,yaw0=True):
    """W: mocap world rotations; curl: finger bend per side; adj: extra world rotations {bone:R} applied to the bone and its children"""
    Q={}; f=W['Hips']@np.array([0,-1.,0]); yaw=rot('Z',-np.degrees(np.arctan2(f[0],-f[1]))) if yaw0 else np.eye(3)
    kids=lambda b:[c for c in names if rig[c]['parent']==b]
    for b in names:
        if b in MAP:
            j,d=MAP[b]; r=yaw@W[j]
            if d is not None: rd=(rig[{'upperarm':'lowerarm','lowerarm':'hand','hand':'middle_01','thigh':'calf','calf':'foot'}[b[:-2]]+b[-2:]]['head']-rig[b]['head']); r=r@align(rd,np.array(d,float))
            Q[b]=r
    order=[]; 
    def visit(b): order.append(b); [visit(c) for c in kids(b)]
    [visit(b) for b in names if not rig[b]['parent'] or rig[b]['parent'] not in names]
    for b in order:
        p=rig[b]['parent']
        if b not in Q: Q[b]=Q[p] if p in Q else np.eye(3)
        if b.split('_')[0] in('index','middle','ring','pinky','thumb'):
            s=b[-1]; k=int(b.split('_')[1])-1; fi=['thumb','index','middle','ring','pinky'].index(b.split('_')[0]); c=curl[s][fi]; c=c[k] if np.ndim(c) else c
            # flexion axis: across the knuckles, in rest space
            ax=rig['pinky_01_'+s]['head']-rig['index_01_'+s]['head']; ax=ax*(1 if s=='l' else -1)
            if fi==0:
                d=rig['thumb_03_'+s]['head']-rig['thumb_01_'+s]['head']; hd=rig['middle_02_'+s]['head']-rig['middle_01_'+s]['head']; tuck=np.cross(d,hd); ax=tuck/np.linalg.norm(tuck)*(1. if k==0 else .6)+(ax/np.linalg.norm(ax))*(.45 if k==0 else .5)
            Q[b]=Q[p]@rodr(ax,c)
    if adj:
        for b,R in adj.items():
            def ap(b): Q[b]=R@Q[b]; [ap(c) for c in kids(b)]
            ap(b)
    M=np.zeros((len(names),4,4)); H={}
    for b in order:
        p=rig[b]['parent']; h=rig[b]['head']; H[b]=H[p]+Q[p]@(h-rig[p]['head']) if p in H else h.copy(); m=np.eye(4); m[:3,:3]=Q[b]; m[:3,3]=H[b]-Q[b]@h; M[names.index(b)]=m
    return M,Q,H
def lbs(v,W,M): h=np.c_[v,np.ones(len(v))]; return np.einsum('vb,bij,vj->vi',W,M,h,optimize=True)[:,:3]
def unlbs(v,W,M): A=np.einsum('vb,bij->vij',W,M,optimize=True); return np.linalg.solve(A[:,:3,:3],(v-A[:,:3,3])[...,None])[...,0]

def leg_ik(rig,s,hip,ankle,pole):
    """world rotations of thigh and calf that put the ankle there with the knee towards the pole"""
    T,K,A=[rig[b+'_'+s]['head'] for b in('thigh','calf','foot')]; a,b=np.linalg.norm(K-T),np.linalg.norm(A-K); d=ankle-hip; D=min(np.linalg.norm(d),(a+b)*.9995); u=d/np.linalg.norm(d); p=pole-(pole@u)*u; p/=np.linalg.norm(p); c=(a*a+D*D-b*b)/(2*a*D); knee=hip+u*a*c+p*a*np.sqrt(max(0,1-c*c)); ank=hip+u*D
    def fr(x,f): x=x/np.linalg.norm(x); f=f-(f@x)*x; f/=np.linalg.norm(f); return np.stack([x,f,np.cross(x,f)],1)
    f0=np.array([0,-1.,0]); return fr(knee-hip,pole)@fr(K-T,f0).T, fr(ank-knee,pole)@fr(A-K,f0).T
def stance(rig,names,spec,curl):
    """a standing pose from a few numbers (degrees, metres). Contrapposto: hips and shoulders tilt against each other, the weight foot under the body"""
    X,Y,Z=(lambda a:rodr([1,0,0],a)),(lambda a:rodr([0,1,0],a)),(lambda a:rodr([0,0,1],a)); W={}; g=spec.get
    E=lambda t:Z(t[2])@Y(t[1])@X(t[0]) # bend forward (+x), lean, turn
    W['Hips']=E(spec['hips']); W['Chest']=E(spec['waist']); W['Chest3']=E(spec['ribs']); W['Chest4']=E(spec['chest']); W['Neck']=E(spec['neck']); W['Head']=E(spec['head'])
    for s,S,x in (('l','Left',1),('r','Right',-1)):
        a=spec['arm_'+s]; ch=W['Chest4']; W[S+'Collar']=ch@Y(-x*a['shrug'])@Z(x*a.get('fwd',0)); U=ch@Z(-x*a.get('swing',0)*0)@X(-a['raise'])@Y(x*(90-a['out']))@X(a.get('twist',0)); W[S+'Shoulder']=U
        # forearm: bend in the plane given by the elbow's facing
        f=U@np.array([x,0,0]); side=np.cross(f,Z(-x*a['in'])@W['Chest4']@np.array([0,-1.,0])); R=rodr(side,a['bend']); W[S+'Elbow']=R@U; h=R@f; W[S+'Wrist']=rodr(h,x*a.get('roll',0))@rodr(side,a.get('wrist',0))@R@U
        if 'to' in a: # the hand is somewhere: to=(outwards, forwards, up) from the shoulder, seen from the chest; dir and palm: where the hand points and where its palm faces
            c=W['Chest4']; q=lambda t:c@np.array([x*t[0],-t[1],t[2]]); l1=np.linalg.norm(rig['lowerarm_'+s]['head']-rig['upperarm_'+s]['head']); l2=np.linalg.norm(rig['hand_'+s]['head']-rig['lowerarm_'+s]['head']); t=q(a['to']); d=np.linalg.norm(t); d_=min(d,(l1+l2)*.985); t=t/d; po=q(a.get('pole',(.5,-.3,-1.))); po=po-(po@t)*t; po/=np.linalg.norm(po); ca=(l1*l1+d_*d_-l2*l2)/(2*l1*d_); u=t*ca+po*np.sqrt(max(0,1-ca*ca)); fd=t*d_-u*l1; fd/=np.linalg.norm(fd)
            tri=lambda f,g:(lambda f,g:np.stack([f,g,np.cross(f,g)],1))(f,(g-(g@f)*f)/np.linalg.norm(g-(g@f)*f)); h0=np.cross(u,fd); h0/=np.linalg.norm(h0); W[S+'Shoulder']=tri(u,h0)@tri(np.array([x,0,0.]),np.array([0,0,-x*1.])).T; W[S+'Elbow']=tri(fd,h0)@tri(np.array([x,0,0.]),np.array([0,0,-x*1.])).T; hd=q(a['dir']); hd/=np.linalg.norm(hd); W[S+'Wrist']=tri(hd,q(a['palm']))@tri(np.array([x,0,0.]),np.array([0,0,-1.])).T
        for k in('Hip','Knee'): W[S+k]=W['Hips']
        W[S+'Ankle']=Z(x*spec['foot_'+s][2]); W[S+'Toe']=W[S+'Ankle']
    M,Q,H=solve(rig,names,W,curl,None,yaw0=False); px,py=spec['shift']; root=[b for b in names if rig[b]['parent'] not in names]; low=0
    base=(rig['foot_l']['head']+rig['foot_r']['head'])/2
    def legs(drop):
        off=np.array([px,py,-drop]); LQ={}
        for s,x in (('l',1),('r',-1)):
            f=spec['foot_'+s]; ank=np.array([f[0]*x,base[1]+f[1],rig['foot_'+s]['head'][2]]); hip=H['thigh_'+s]+off; L=np.linalg.norm(rig['calf_'+s]['head']-rig['thigh_'+s]['head'])+np.linalg.norm(rig['foot_'+s]['head']-rig['calf_'+s]['head']); LQ[s]=(np.linalg.norm(ank-hip)/L,leg_ik(rig,s,hip,ank,Z(x*f[2]*.8)@np.array([0,-1.,0])))
        return off,LQ
    w=spec['weight']; lo,hi=0,.25 # lower the hips until the weight leg is as straight as asked
    for _ in range(30):
        m_=(lo+hi)/2; r=legs(m_)[1][w][0]; lo,hi=(m_,hi) if r>spec.get('knee',.996) else (lo,m_)
    off,LQ=legs(spec.get('drop',hi))
    for s in 'lr':
        Q['thigh_'+s],Q['calf_'+s]=LQ[s][1]
    kids=lambda b:[c for c in names if rig[c]['parent']==b]; H2={}; M=np.zeros((len(names),4,4))
    def go(b,p):
        h=rig[b]['head']; H2[b]=H2[p]+Q[p]@(h-rig[p]['head']) if p else H[b]+off; m=np.eye(4); m[:3,:3]=Q[b]; m[:3,3]=H2[b]-Q[b]@h; M[names.index(b)]=m; [go(c,b) for c in kids(b)]
    [go(b,None) for b in root]; return M,Q,H2

CYC=(571,651) # one stride of Neutral_FW: left heel strike to left heel strike
@functools.lru_cache(None)
def cycle(n=80):
    """world rotations over one stride, made periodic, facing the way it walks"""
    from scipy.spatial.transform import Rotation as Ro, Slerp
    J,D=load('Neutral_FW.bvh'); a,b=CYC; L=b-a; w=[world(J,D[f]) for f in range(a-8,b+1)]; k=list(w[0]); A={j:np.stack([x[j] for x in w]) for j in k}
    f=(A['Hips'][8:]@np.array([0,-1.,0])).mean(0); yaw=rot('Z',-np.degrees(np.arctan2(f[0],-f[1]))); out={}
    for j in k:
        R=yaw@A[j]; o=[]
        for i in range(L):
            r=R[8+i]
            if i>=L-8: t=(i-(L-8)+1)/9; r=Slerp([0,1],Ro.from_matrix(np.stack([r,R[8+i-L]])))(t).as_matrix() # run into the frames before the strike
            o.append(r)
        out[j]=np.stack(o)
    return out
def stride(rig,names,ph,curl,st={}):
    """the walk at phase 0..1; st: arm swing, elbow bend and posture of this person"""
    from scipy.spatial.transform import Rotation as Ro
    A=cycle(); L=len(A['Hips']); x=(ph%1)*L; i=int(x)%L; f=x-int(x); W={j:Ro.from_matrix(np.stack([a[i],a[(i+1)%L]])).mean([1-f+1e-6,f+1e-6]).as_matrix() for j,a in A.items()}; mean=lambda j:Ro.from_matrix(A[j]).mean().as_matrix()
    amp=lambda j,k:(lambda m:Ro.from_rotvec(Ro.from_matrix(W[j]@m.T).as_rotvec()*k).as_matrix()@m)(mean(j))
    for S,x in (('Left',1),('Right',-1)):
        a0=W[S+'Shoulder'].copy(); s=amp(S+'Shoulder',st.get('swing',1.35)); s=rodr([0,1,0],-x*st.get('out',3))@s; d=s@a0.T; e=d@W[S+'Elbow']; ax=np.cross(s@np.array([x,0,0]),np.array([0,-1.,0])); e=rodr(ax,st.get('bend',8))@e; W[S+'Wrist']=e@W[S+'Elbow'].T@W[S+'Wrist']; W[S+'Shoulder']=s; W[S+'Elbow']=e
        W[S+'Collar']=rodr([0,1,0],x*st.get('shrug',3))@W[S+'Collar']
    up=st.get('up',4)
    for j,k in (('Chest3',.4),('Chest4',.7),('Neck',2.),('Head',2.4)): W[j]=rodr([1,0,0],-up*k)@W[j]
    W['Head']=rodr([0,0,1],st.get('look',0))@W['Head']; W['Neck']=rodr([0,0,1],st.get('look',0)*.4)@W['Neck']
    return solve(rig,names,W,curl,None,yaw0=False)

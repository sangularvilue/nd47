import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import bpy, numpy as np, ict, mh, rast, json, pack
from mathutils.bvhtree import BVHTree
from head import *
from PIL import Image
P={
 'man':dict(id=45,sc=.75,hs=1.03,body=dict(gender=1.,age=.62,muscle=.50,weight=.62,height=.535,prop=.6),expr=dict(mouthSmile_L=.30,mouthSmile_R=.42,cheekSquint_L=.35,cheekSquint_R=.35,eyeSquint_L=.22,eyeSquint_R=.16,eyeBlink_L=.17,eyeBlink_R=.14,browDown_L=.16,browDown_R=.10),iris=[.075,.095,.105],lash=.75),
 'woman':dict(id=113,sc=.62,fem=1.,hs=1.01,body=dict(gender=0.,age=.5,muscle=.45,weight=.48,height=.58,prop=.7),expr=dict(mouthSmile_L=.56,mouthSmile_R=.44,mouthDimple_L=.2,mouthDimple_R=.2,cheekSquint_L=.30,cheekSquint_R=.30,eyeSquint_L=.18,eyeSquint_R=.22,eyeBlink_L=.17,eyeBlink_R=.20,browOuterUp_L=.14,browOuterUp_R=.08),iris=[.075,.042,.020],lash=1.05),
}
for _n in ('slim','heavy','older','hero'): P['man_'+_n]=P['man']; P['woman_'+_n]=P['woman'] # more builds; the face comes from a campus head
OUT=os.environ['OUT'].rstrip('/')+'/'
def tri_uvsplit(V,F,T,vt,cols): # split vertices at uv seams; F,T triangles
    key=F.astype(np.int64)*1000003+T; k,i,inv=np.unique(key.ravel(),return_index=True,return_inverse=True); vi=F.ravel()[i]; ti=T.ravel()[i]; return vi,vt[ti],inv.reshape(-1,3)
# atlas: 1536 x 1024 -> face (0,0)-(1024,1024), neck/scalp 512x512, hands 512x256
AT=np.array([1536.,1024.])
def atlas_uv(uv):
    o=np.empty_like(uv); f=uv[:,0]<1; o[f]=uv[f]*1024/AT; n=~f; o[n]=((uv[n]-[1,0])*512+[1024,512])/AT; return o # v up: scalp in the top right quarter
HAND=(.355,.785,.0,.21) # MakeHuman skin region of both hands (v up)
def hand_uv(uv): a,b,c,d=HAND; return ((uv-[a,c])/[b-a,d-c]*[512,256]+[1024,0])/AT
def refine(V,k): # softer jaw, chin and brow ridge, smaller nose and ears
    if not k: return V
    from strands import ss
    V=V.copy(); e=(V[21451:22221].mean(0)+V[23021:23791].mean(0))/2; n0=V[L68[30]].copy(); b=V[L68[33]].copy(); d=np.linalg.norm(V-n0,axis=1); w=np.exp(-(d/.016)**2)*k; piv=b+np.array([0,.012,.004]); V=V+(piv-V)*(.13*w)[:,None]*[1.25,1,.55]
    z=V[:,2]-e[2]; y=V[:,1]-e[1]; s=V[:,0]>0; jw=ss(-.030,-.085,z)*ss(.110,.060,y)*k; V[:,0]*=1-.085*jw; br=np.exp(-((z-.022)/.011)**2)*ss(.03,.0,y)*k; V[:,1]+=.0016*br*np.exp(-(np.abs(V[:,0])/.045)**4)
    ear=ss(.066,.074,np.abs(V[:,0]))*ss(.045,.060,y)*ss(.135,.115,y)*ss(-.075,-.060,z)*ss(.03,.012,z)*k; c=np.stack([np.where(s,1,-1)*.070,np.full(len(V),e[1]+.080),np.full(len(V),e[2]-.022)],1); return V+(c-V)*(.16*ear)[:,None]*[1.6,1,1]
def build_head(name):
    q=P[name]; m=ict.load(); V=refine(identity(q['id'],q.get('sc',.85),q['expr']),q.get('fem',0)); import bodyfit; fj=json.load(open(ict.R+f'/cache/body_{name}.json')); v0,Dt=bodyfit.setup(name); B=bodyfit.build(v0,Dt,fj['x']); rig,names,Wt=mh.rig(B); G=mh.base()[4]; cube=lambda n:B[np.unique(mh.base()[2][G==n])].mean(0)
    e=(cube('joint-l-eye')+cube('joint-r-eye'))/2; c1,R1=fitsphere(V[21451:22221]); c2,R2=fitsphere(V[23021:23791]); print('eyes',c1,R1,c2,R2)
    s=q.get('hs',1.); off=e-(c1+c2)/2*s; off[0]=0; V=V*s+off; return q,m,V,B,rig,names,Wt,(c1*s+off,R1*s,c2*s+off,R2*s)
def head_parts(name,H,nose=None):
    q,m,V,B,rig,names,Wt,(c1,R1,c2,R2)=H; F,T=rast.tris(m['F'][:14034],m['T'][:14034]); rng=np.random.default_rng(3)
    skinT=F; N=vnormals(V[:14062],F); tree=BVHTree.FromPolygons(V[:14062].tolist(),F.tolist()); eyes=[eye_part(c1,R1,V,tree),eye_part(c2,R2,V,tree)]
    et=BVHTree.FromPolygons(np.r_[eyes[0]['v'],eyes[1]['v']].tolist(),np.r_[eyes[0]['F'],eyes[1]['F']+len(eyes[0]['v'])].tolist()); A=ao(V[:14062],N,[tree,et],40,.12,4e-4)
    keep=(F<11248).all(1)|(T>=0).all(1)&(F<14062).all(1); mouth=(F>=11248).any(1); vi,uv,Fn=tri_uvsplit(V,F[~mouth],T[~mouth],m['vt'],None)
    v=V[vi]; ey=v[:,1]-c1[1]; ez=v[:,2]-c1[2]; ear=np.clip((abs(v[:,0])-.0795)/.006,0,1)*np.clip((ey-.062)/.008,0,1)*np.clip((.122-ey)/.01,0,1)*np.clip((.012-ez)/.008,0,1)*np.clip((ez+.062)/.008,0,1); nose=np.exp(-((np.linalg.norm(v-V[L68[33]],axis=1)/.014)**2)); K=np.zeros((len(v),4)); K[:,2]=np.clip(ear*.8+nose*.08,0,1)*255
    parts=[dict(v=v,n=N[vi],F=Fn,uv=atlas_uv(uv),ao=A[vi],K=K)]
    # mouth bag and eye sockets: flat dark skin so nothing shows through
    vi2,_,F2=tri_uvsplit(V,F[mouth],F[mouth]*0,m['vt'],None); K=np.zeros((len(vi2),4)); parts.append(dict(v=V[vi2],n=N[vi2],F=F2,uv=np.tile(atlas_uv(m['vt'][[0]]*0+[.5,.42]),(len(vi2),1)),ao=np.zeros(len(vi2)),K=K))
    for p in eyes: K=np.zeros((len(p['v']),4)); K[:,0]=1; parts.append({**p,'K':K})
    l=lashes(m,V,rng,full=q['lash']); K=np.zeros((len(l['v']),4)); K[:,0]=2; parts.append({**l,'K':K})
    # weights: head bone above the jaw line, body weights on the neck
    from scipy.spatial import cKDTree
    b=np.unique(mh.base()[2][mh.base()[4]=='body']); t=cKDTree(B[b]); hb,nb=names.index('head'),names.index('neck_01')
    for p in parts:
        d,i=t.query(p['v'],k=6); w=1/(d+.004); W=(Wt[b][i]*w[...,None]).sum(1)/w.sum(1)[:,None]; z=p['v'][:,2]; jaw=V[L68[8],2]; back=np.clip((p['v'][:,1]-V[L68[8],1])/.12,0,1); k=np.clip((z-(jaw-.035+.055*back))/.05,0,1)[:,None]; H1=np.zeros_like(W); H1[:,hb]=1; p['W_']=W*(1-k)+H1*k
        if (p['K'][:,0]>0).any(): p['W_']=H1
    return parts
def skin_atlas(name):
    c=Image.open(ict.R+f'/cache/skin_{name}_c.png'); n=Image.open(ict.R+f'/cache/skin_{name}_n.png'); k=Image.open(ict.R+f'/cache/skin_{name}_k.png'); tone=np.load(ict.R+f'/cache/skin_{name}_tone.npy')
    a=Image.new('RGB',(1536,1024)); a.paste(c,(0,0)); a.paste(k,(1024,0)); b=Image.new('RGB',(1536,1024),(128,128,140)); b.paste(n,(0,0))
    import skin,glob; s=Image.open(glob.glob(f"{ict.R}/dl/*/skins/{skin.CAST[name]['skin']}/*.png")[0]).convert('RGB'); S=s.size[0]; a_,b_,c_,d_=HAND; h=np.asarray(s.crop((int(a_*S),int((1-d_)*S),int(b_*S),S)).resize((512,256),Image.LANCZOS))/255.; h=skin.lin(h)
    from scipy.ndimage import gaussian_filter as gf; md=np.median(h[60:200,60:450],axis=(0,1)); h=np.clip(h/md,.2,2.2)**1.15*tone*np.array([1.06,1.12,1.16]); a.paste(Image.fromarray((np.clip(skin.srgb(h),0,1)*255).astype(np.uint8)),(1024,768))
    hh=np.log(np.maximum(h.mean(-1),.01)); hh=(hh-gf(hh,5))*1.6; N=np.stack([.5-np.gradient(hh,axis=1)*.9,.5+np.gradient(hh,axis=0)*.9,np.full_like(hh,.55)],-1); b.paste(Image.fromarray((np.clip(N,0,1)*255).astype(np.uint8)),(1024,768))
    d=glob.glob(ict.R+'/dl/*/clothes/'+{'man':'punkduck_tennis_shoes','woman':'toigo_ankle_boots_female'}[name])[0]
    if name=='man':
        x=np.asarray(Image.open(d+'/tennisshoes.png').convert('RGB').resize((512,256),Image.LANCZOS))/255.; blue=np.clip((x[...,2]-x[...,0]-.04)*8,0,1)[...,None]; x=x*(1-blue)+blue*np.array([.80,.80,.77]); x=np.clip(x,0,1)*np.array([.86,.85,.82]); a.paste(Image.fromarray((x*255).astype(np.uint8)),(1024,512)); y=np.asarray(Image.open(d+'/tennisshoes_normals.png').convert('RGB').resize((512,256),Image.LANCZOS))/255.; y[...,2]=.55; b.paste(Image.fromarray((y*255).astype(np.uint8)),(1024,512))
    else:
        x=np.asarray(Image.open(d+'/BootsAnkle.png').convert('L').resize((512,256),Image.LANCZOS))/255.; x=np.clip(x/np.median(x),0,1.3)[...,None]*np.array([.36,.21,.13]); g=np.random.default_rng(0).normal(size=(256,512)); x*=1+.05*gf(g,3)[...,None]*6; a.paste(Image.fromarray((np.clip(x,0,1)*255).astype(np.uint8)),(1024,512)); y=np.full((256,512,3),.5); y[...,2]=.38; b.paste(Image.fromarray((y*255).astype(np.uint8)),(1024,512))
    import hair,skin as SK; V=identity(P[name]['id'],P[name].get('sc',.85),{}); m=ict.load(); c1,_=fitsphere(V[21451:22221]); c2,_=fitsphere(V[23021:23791]); F_,T_=rast.tris(m['F'][:11144],m['T'][:11144]); A=np.asarray(a).astype(float)/255.; rg=np.random.default_rng(2); import strands; from scipy.ndimage import distance_transform_edt as edt; sk=strands.Skull(V,F_,(c1+c2)/2); man=name=='man'; hc=np.array(SK.CAST[name]['hair'])
    for tile,S,ox,oy in ((0,1024,0,0),(1,512,1024,0)):
        tid,bc=rast.uvraster(m['vt'],T_,tile,S); p=(V[F_[np.maximum(tid,0)]]*bc[...,None]).sum(2); dd,ii=edt(tid<0,return_indices=True); p=p[tuple(ii)]; tid=np.where(dd<7,1,-1); r=hair.region(p.reshape(-1,3),(c1+c2)/2,'m' if name=='man' else 'f').reshape(S,S); k=np.clip((r+.001+.0018*SK.noise(S,7,rg)+.0028*SK.noise(S,1.6,rg))/(.020 if man else .013),0,1)*(tid>=0); d_=p-sk.C; out=np.linalg.norm(d_,axis=-1)-sk.r(d_/np.linalg.norm(d_,axis=-1,keepdims=True)); k=k*(1-strands.ss(.0035,.008,out)*(abs(p[...,0])>.055)); k=k*((.80+.15*strands.ss(.010,.050,r)) if man else .97); k=gf(k,.7)[::-1][...,None]; q=A[oy:oy+S,ox:ox+S]; A[oy:oy+S,ox:ox+S]=SK.srgb(SK.lin(q)*(1-k)+hc*(.75 if name=='man' else 1.25)*k)
    a=Image.fromarray((np.clip(A,0,1)*255).astype(np.uint8)); a.save(OUT+name+'_c.webp',quality=90,method=6); b.save(OUT+name+'_n.webp',quality=90,method=6)
EXTRA={}
def finish(name,parts,names,poses,pal,q,eyes): # parts carry one bind-space drape per key pose: V, N, A (occlusion)
    ps=[]
    for p in parts: J,W=pack.top4(p['W_']); ps.append(dict(V=np.stack(p['V'],1),N=np.stack(p['N'],1),A=np.stack(p['A'],1),uv=p['uv'],J=J,W=W,K=p['K'],F=p['F'],set=p.get('set',0)))
    o=pack.merge(ps)
    if 'setNames' in EXTRA: # a coarse version of everything in set 0, for people further away; it shares the vertices
        from assemble import simplify; b=o['F'][:o['sets'][0]//3]; at=np.c_[pack.three(o['N'])[:,0],o['uv']*2,o['K'][:,0]/4,o['K'][:,1]/8]; f,e=simplify(b,o['V'][:,0],at,[.03]*3+[.05]*2+[.5]*2,3800); o['F']=np.concatenate([o['F'],f]); o['sets'].append(len(f)*3); EXTRA['setNames']=EXTRA['setNames']+['far']; print('far',len(f),'error',round(e,4))
    n,g=pack.write(OUT+name+'.bin',o,poses,dict(eye=q.get('eye',[0.03,-0.02,.37,.36]),iris=q['iris'],pal=pal,det=q.get('det',1),cap=q.get('cap'),walkw=q.get('walkw'),**EXTRA)); print(name,'tris',len(o['F']),'verts',len(o['uv']),'KB',n//1024,'gzip',g//1024)
if __name__=='__main__':
    for name in sys.argv[1:]:
        H=build_head(name); parts=head_parts(name,H); skin_atlas(name); I=np.tile(np.eye(4),(2,len(H[5]),1,1)); finish(name,parts,H[5],I,[[[.1,.1,.1,0]]*8],H[0],None)

"""Last step of a garment: what makes it an item of the character kit. Adds to every packed file a header 'item' (slot, layer, material class, what it hides, chains for the
parts that swing) and one more value per corner, 'sway' = chain A, chain B, share of B, way from root to tip (0 = fixed). Can be run again at any time.   kit_items.py <folder with kit_*.bin.gz>
Chain numbers belong to the slot, so that items never clash: 0-7 lower hem, counted from the front over the person's left; 8 hood; 9-10 strings; 11-12 scarf ends; 13 bag; 14 strap. Five joints each."""
import sys,json,gzip,glob,os,numpy as np
SLOT=dict(skin=('skin',0,'skin'),neck=('skin',0,'skin'),sneaker=('shoes',0,'shoe'),boot=('shoes',0,'leather'),jeans=('bottom',1,'denim'),chino=('bottom',1,'twill'),leggings=('bottom',1,'jersey'),tee=('top',2,'jersey'),longsleeve=('top',2,'jersey'),shirt=('top',2,'twill'),sweater=('top',2,'knit'),hoodie=('top',2,'fleece'),qzip=('top',2,'fleece'),jersey=('outer',3,'jersey'),vest=('outer',3,'nylon'),djacket=('outer',3,'denim'),parka=('outer',3,'twill'),coat=('outer',3,'wool'),scarf=('neck',4,'knit'))
# swinging hem: how far up from the edge (m), furthest from rest at the edge (m), way back to rest per step root..tip, loss per step, gravity, wind, open in front
HEM=dict(coat=(.34,.110,(1,.30,.12,.06,.035),.07,.6,.7,1),parka=(.20,.045,(1,.45,.25,.15,.10),.09,.5,.5,0),djacket=(.13,.018,(1,.5,.35,.25,.20),.12,.4,.4,1),vest=(.12,.014,(1,.5,.4,.3,.25),.12,.4,.4,1),jersey=(.20,.040,(1,.40,.20,.11,.07),.08,.6,.8,0),shirt=(.15,.026,(1,.40,.22,.13,.09),.08,.5,.8,0),tee=(.12,.016,(1,.45,.30,.20,.14),.09,.5,.6,0),hoodie=(.12,.012,(1,.55,.40,.30,.25),.13,.4,.2,0),sweater=(.10,.010,(1,.55,.40,.30,.25),.13,.4,.2,0),qzip=(.10,.010,(1,.55,.40,.30,.25),.13,.4,.2,0))
T=dict(Float32Array=np.float32,Int16Array=np.int16,Int8Array=np.int8,Uint8Array=np.uint8,Uint16Array=np.uint16,Int32Array=np.int32); NM={v().dtype.name:k for k,v in T.items()}; ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1)); r4=lambda a:np.round(np.asarray(a,float),4).tolist()
def load(p):
    b=gzip.open(p).read(); n=int(np.frombuffer(b[:4],np.uint32)[0]); H=json.loads(b[4:4+n]); return H,{k:np.frombuffer(b,T[t],c,4+n+o).copy() for k,(o,c,t) in H['buf'].items()}
def save(p,H,D):
    H['buf']={}; b=b''
    for k,x in D.items(): H['buf'][k]=[len(b),x.size,NM[x.dtype.name]]; b+=x.tobytes(); b+=b'\0'*(-len(b)%4)
    js=json.dumps(H).encode(); js+=b' '*(-len(js)%4); open(p,'wb').write(gzip.compress(np.uint32(len(js)).tobytes()+js+b,9,mtime=0))
def flat(D,k,c,s): n=len(D[k])//c; return np.stack([np.cumsum(D[k][q*n:(q+1)*n].astype(np.int64)) for q in range(c)],1)*s
for p in sorted(glob.glob(sys.argv[1]+'/kit_*.bin.gz')):
    sex,g=os.path.basename(p)[4:-7].split('_',1)
    if g=='rig': continue
    H,D=load(p); R=flat(D,'aR',3,1/8192); R=np.stack([R[:,0],R[:,2],-R[:,1]],1); P=flat(D,'base',3,1e-4); K=flat(D,'aK',4,1/3500); kid=np.round(K[:,0]).astype(int); n=len(R); sw=np.zeros((n,4),np.uint8); off=np.abs(P-R)[kid<7].max(0) if (kid<7).any() else 0; ch=[]; slot,layer,mat=SLOT[g]; m_=H.get('marks',{})
    if g in HEM:
        up,lim,st,da,gr,wi,op=HEM[g]; t=kid==1; z0=np.quantile(R[t][:,1],.004) if g not in('coat',) else R[t][:,1].min(); a=np.arctan2(R[:,0]/1.25,R[:,2]-np.median(R[t][:,2])); u=((a/(2*np.pi))%1)*8-.5; A=np.floor(u).astype(int)%8; f=u-np.floor(u); f=f*f*(3-2*f); B=(A+1)%8
        if op: seam=A==7; near=R[:,0]>0; A=np.where(seam,np.where(near,0,7),A); f=np.where(seam,0,f); B=np.where(seam,A,B) # the two fronts swing apart
        al=1-np.clip((R[:,1]-z0)/up,0,1); w=t&(al>0); sw[w]=np.stack([A,B,np.round(f*255),np.round(al*255)],1)[w]
        for c in range(8):
            an=(c+.5)/8*2*np.pi; J=[]
            for i in range(5):
                y=z0+up*(1-i/4); q=t&(np.abs(R[:,1]-y)<.03)&(np.abs((a-an+np.pi)%(2*np.pi)-np.pi)<.35); J.append(P[q].mean(0) if q.any() else np.array([np.sin(an)*.17,y,np.cos(an)*.13]))
            ch.append(dict(id=c,name=f'hem{c}',bone='pelvis',joints=r4(J),stiff=list(st),damp=da,limit=r4(lim*np.linspace(0,1,5)**1.5),gravity=gr,wind=wi,radius=.006 if layer==3 else .003))
    if g in('hoodie','parka'):
        t=kid==3; z0,z1=np.quantile(P[t][:,2],[.01,.55]); al=np.clip((z1-P[:,2])/(z1-z0),0,1); sw[t]=np.stack([al*0+8,al*0+8,al*0,np.round(al*255)],1)[t]; J=np.array([P[t&(np.abs(al-x)<.10)&(np.abs(P[:,0])<.10)].mean(0) for x in(.03,.25,.5,.75,.97)]); J[:,0]=J[:,0].mean() # sewn to the neck, free towards the back
        ch.append(dict(id=8,name='hood',bone='spine_3',joints=r4(J),stiff=[1,.5,.35,.25,.2],damp=.12,limit=r4([0,.004,.010,.018,.025]),gravity=.6,wind=.3,radius=.012))
    if g=='hoodie': # the cords are kept apart from the cloth: kid 7, K1 = way down, R is their own place, so the joints come from where they lie at rest
        t=kid==7
        if t.any():
            for c,sg in((9,1),(10,-1)):
                q=t&(np.sign(P[:,0]-P[t][:,0].mean())==sg); sw[q]=np.stack([K[:,1]*0+c,K[:,1]*0+c,K[:,1]*0,np.round(np.clip(K[:,1],0,1)*255)],1)[q]; ch.append(dict(id=c,name='string'+'lr'[c-9],bone='spine_3',joints=r4([P[q&(np.abs(K[:,1]-x)<.06)].mean(0) for x in np.linspace(0,1,5)]),stiff=[1,.12,.06,.03,.02],damp=.05,limit=[0,.012,.025,.040,.055],gravity=1,wind=.8,radius=.003))
    if g=='scarf':
        tail=np.arange(n)>=0; tp=R[:,1].max()-.10; lo=R[:,1].min(); al=ss(tp-.06,lo,R[:,1])*0+np.clip((tp-.05-R[:,1])/(tp-.05-lo),0,1); w=al>0; sw[w]=np.stack([al*0+11,al*0+11,al*0,np.round(al*255)],1)[w]
        ch.append(dict(id=11,name='scarf',bone='spine_3',joints=r4([P[np.abs(R[:,1]-(tp-.05+(lo-tp+.05)*x))<.02].mean(0) for x in np.linspace(.03,.97,5)]),stiff=[1,.16,.08,.04,.025],damp=.06,limit=[0,.02,.05,.09,.13],gravity=1,wind=.9,radius=.012))
    H['item']=dict(slot=slot,layer=layer,material=mat,chains=ch,hides=dict(neck=m_['collar'] if 'collar' in m_ and slot in('top','outer') else None,arms=g not in('vest','tee','jersey') and slot in('top','outer'),legs=slot=='bottom'))
    D.pop('sway',None)
    if ch: D['sway']=sw.reshape(-1)
    save(p,H,D); print('ITEM',sex,g,slot,layer,mat,'chains',[c['name'] for c in ch],'base-rest',r4(off),'moving corners',int((sw[:,3]>0).sum()),'of',n,'MB',round(os.path.getsize(p)/1e6,3))

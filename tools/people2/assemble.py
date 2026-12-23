import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import bpy, bmesh, pickle, numpy as np, meshoptimizer as mo
from outfits import *; import person, pack, rast, xpbd, hair as HR, skin as SK
from head import ao, vnormals
from PIL import Image
from scipy.ndimage import distance_transform_edt as edt, gaussian_filter as gf, zoom
OUT=person.OUT; UVM=4.; DET=2.2 # metres covered by the full uv range / by the detail map
def unwrap(G):
    """panels cut along the pattern labels, flattened by angle, in metres, grain pointing up"""
    v,F,lab=G['rest'],G['F'],G['lab']; fl=np.sort(lab[F],1)[:,2]; o=mk('u',v,F); me=o.data; bm=bmesh.new(); bm.from_mesh(me); bm.faces.ensure_lookup_table()
    for e in bm.edges: 
        if len(e.link_faces)==2 and fl[e.link_faces[0].index]!=fl[e.link_faces[1].index]: e.seam=True
    # a sleeve is one panel: slit it along the underside
    if G['kind'] in('top','jacket'):
        import scipy.sparse.csgraph as cg; E=G['F']; E=xpbd.edges_of(E); J=None
        for k in (1,2)+((4,) if G.get('zipd') is None and G['kind']=='top' else ()):
            ar_=np.zeros(len(v),bool); ar_[F[fl==k].ravel()]=1; ot=np.zeros(len(v),bool); ot[F[fl!=k].ravel()]=1; m=ar_; hole_=np.where(ar_&ot)[0]; e=E[m[E].all(1)]; n=vn(v,[list(f) for f in F]); cost=np.linalg.norm(v[e[:,0]]-v[e[:,1]],axis=1)*(1+30*np.clip(n[e].mean(1)[:,2]+.9,0,2)**2); A=sp.coo_matrix((cost,(e[:,0],e[:,1])),(len(v),)*2).tocsr(); idx=np.where(m)[0]; s=G['s'][idx]; a=hole_[np.argmin(G['start'][hole_,2]+.0*s.min())]; bnd=boundary(F,len(v)); w=idx[(bnd[idx]>0)&(s>.8)]; b=w[np.argmin(n[w,2])] if len(w) else idx[np.argmax(s)]; _,pr=cg.dijkstra(A,directed=False,indices=a,return_predecessors=True); 
            if k==4: a=hole_[np.argmax(v[hole_,1])]; w=idx[bnd[idx]>0]; b=w[np.argmax(v[w,1])]; _,pr=cg.dijkstra(A,directed=False,indices=a,return_predecessors=True)
            p=b; path=set()
            while p!=a and p>=0: q=pr[p]; path.add((min(p,q),max(p,q))); p=q
            bm.verts.ensure_lookup_table()
            for e_ in bm.edges:
                if (min(e_.verts[0].index,e_.verts[1].index),max(e_.verts[0].index,e_.verts[1].index)) in path: e_.seam=True
    bm.to_mesh(me); bm.free(); bpy.context.view_layer.objects.active=o; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.unwrap(method='ANGLE_BASED',margin=0.0); bpy.ops.object.mode_set(mode='OBJECT'); l=me.uv_layers.active.data; uv=np.empty(len(me.loops)*2,np.float32); l.foreach_get('uv',uv); uv=uv.reshape(-1,2); vi=np.empty(len(me.loops),np.int32); me.loops.foreach_get('vertex_index',vi); bpy.data.objects.remove(o)
    # weld loops that agree -> split vertices; quads stay quads
    key=np.c_[vi,np.round(uv*1e5).astype(int)]; u,ix,inv=np.unique(key,axis=0,return_index=True,return_inverse=True); inv=inv.ravel(); Fu=inv.reshape(-1,4); src=vi[ix]; uv=uv[ix].astype(float)
    from scipy.sparse.csgraph import connected_components; E=np.concatenate([Fu[:,[k,(k+1)%4]] for k in range(4)]); nc,c=connected_components(sp.coo_matrix((np.ones(len(E)),E.T),(len(src),)*2),False); isl=[]
    for k in range(nc):
        i=np.where(c==k)[0]; f=Fu[c[Fu[:,0]]==k]; p=uv[i]; a3=np.linalg.norm(np.cross(v[src[f[:,2]]]-v[src[f[:,0]]],v[src[f[:,3]]]-v[src[f[:,1]]]),axis=1).sum(); d1=uv[f[:,2]]-uv[f[:,0]]; d2=uv[f[:,3]]-uv[f[:,1]]; cr=d1[:,0]*d2[:,1]-d1[:,1]*d2[:,0]; a2=abs(cr).sum(); q=(p-p.mean(0))*np.sqrt(a3/max(a2,1e-12)); up=v[src[i],2] if G['kind'] not in('top','jacket') or G['lab'][src[i]].mean() in(0,3) else None
        z=v[src[i],2]; g=np.linalg.lstsq(np.c_[q,np.ones(len(q))],z,rcond=None)[0][:2]; an=np.arctan2(g[0],g[1]); R=np.array([[np.cos(an),-np.sin(an)],[np.sin(an),np.cos(an)]]); q=q@R.T; isl.append((i,q-q.min(0)))
    lb=np.zeros(len(src),int); lb[Fu.ravel()]=np.repeat(fl,4); return dict(uv=uv*0,F=Fu,src=src,isl=isl,lab=lb)
def layout(US): # shelf packing of all panels into the detail square
    it=sorted([(q.max(0)[1],q.max(0)[0],k,i,q) for k,U in enumerate(US) for i,q in U['isl']],key=lambda t:-t[0]); g=.025; x=g;y=g;h=0;W=0
    big=max(DET,max(t[1] for t in it)+2*g)
    for hh,ww,k,i,q in it:
        if x+ww+g>big: x=g; y+=h+g; h=0
        US[k]['uv'][i]=q+[x,y]; x+=ww+g; h=max(h,hh); W=max(W,x)
    print('panels',len(it),'sheet',round(W,2),'x',round(y+h+g,2)); return max(W,y+h+g)
def simplify(F,pos,attr,wts,target,lock=None):
    import ctypes as C; from meshoptimizer import simplifier as ms; f=ms.lib.meshopt_simplifyWithAttributes; fp,up=C.POINTER(C.c_float),C.POINTER(C.c_uint)
    f.restype=C.c_size_t; f.argtypes=[up,up,C.c_size_t,fp,C.c_size_t,C.c_size_t,fp,C.c_size_t,fp,C.c_size_t,C.c_void_p,C.c_size_t,C.c_float,C.c_uint,fp]
    I=np.ascontiguousarray(F,np.uint32).ravel(); d=np.zeros_like(I); P=np.ascontiguousarray(pos,np.float32); A=np.ascontiguousarray(attr,np.float32); w=np.array(wts,np.float32); e=C.c_float(0); g=lambda a,t:a.ctypes.data_as(t)
    n=f(g(d,up),g(I,up),len(I),g(P,fp),len(P),12,g(A,fp),A.shape[1]*4,g(w,fp),len(w),None,target*3,.2,0,C.byref(e)); return d[:n].reshape(-1,3).astype(int),e.value
def tri(Q): t=np.concatenate([Q[:,[0,1,2]],Q[:,[0,2,3]]]); return t[(t[:,0]!=t[:,1])&(t[:,1]!=t[:,2])&(t[:,0]!=t[:,2])]
def puffer(G,x):
    """down baffles: raised between the quilting lines, puckered along them"""
    n=xpbd.vnorm(x,G['F']); z=G['start'][:,2]; b=boundary(G['F'],len(x)); L=lap([list(f) for f in G['F']],len(x)); e=b.copy()
    for _ in range(6): e=np.maximum(e,.86*(L@e)*1.0)
    e=np.clip(e*1.6,0,1); z=z+.004*np.sin(z*37); s=(z/.062)%1; r=np.random.default_rng(1); th=np.arctan2(G['start'][:,1],G['start'][:,0]); pk=np.zeros(len(x))
    for k in range(26): f=r.uniform(20,95); pk+=np.sin(th*f+r.uniform(0,6.3)+np.floor(z/.062)*r.uniform(1,9))*r.normal()
    pk=pk/4.; prof=1-np.abs(2*s-1)**2.6; h=.0085*prof*(1+.07*pk)*(1+.14*np.sin(np.floor(z/.062)*2.3+th*2))+.0011*pk*(1-prof)**.5*np.exp(-((.5-np.abs(s-.5))/.16)**2)*1.3; return x+n*(h*(1-e)+.002)[:,None]
def subdiv(G,arrs): # one Catmull-Clark step shared by several arrays (topology only depends on F)
    o=mk('t',arrs[0],G['F']); o.modifiers.new('s','SUBSURF').levels=1; r=[]
    for a in arrs:
        o.data.vertices.foreach_set('co',np.asarray(a,np.float32).ravel()); o.data.update(); m2=bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); r.append(co(m2)); F=np.array(quads(m2)); bpy.data.meshes.remove(m2)
    bpy.data.objects.remove(o); return r,F
TARGET=dict(shirt=1300,jeans=2900,jacket=4700,sweater=2200,vest=3000); MAT=dict(shirt=1,jacket=2,sweater=2,jeans=3,vest=4)
def beanie(V,F,eye):
    """ribbed knit hat with a turned-up cuff, laid over the skull"""
    t=BVHTree.FromPolygons(V.tolist(),F.tolist()); C=np.array([0,eye[1]+.085,eye[2]+.035]); rim=lambda y:eye[2]+.046-.40*np.clip(y-eye[1],0,.2); na=48; an=np.linspace(-np.pi,np.pi,na+1); th=np.radians(np.linspace(-50,90,90)); R=np.zeros((na+1,90))
    for i,a in enumerate(an):
        for j,e in enumerate(th):
            d=np.array([np.sin(a)*np.cos(e),-np.cos(a)*np.cos(e),np.sin(e)]); h=t.ray_cast((C+d*.25).tolist(),(-d).tolist()); R[i,j]=np.linalg.norm(np.array(h[0])-C) if h[0] is not None else .09
    R[-1]=R[0]; R=gf(R,[2.2,2.5],mode=['wrap','nearest']); pos=lambda i,e,o:C+(np.interp(e,th,R[i])+o)*np.array([np.sin(an[i])*np.cos(e),-np.cos(an[i])*np.cos(e),np.sin(e)]); rows=[]; rng=np.random.default_rng(5); k1,k2=rng.uniform(0,6,2); v=[];uv=[]
    prof=[(.000,.005),(-.003,.011),(.000,.017),(.006,.0195),(.024,.0205),(.042,.0195),(.048,.017),(.050,.012)]; nb=11
    for i in range(na+1):
        z=np.array([pos(i,e,0)[2]-rim(pos(i,e,0)[1]) for e in th]); e0=np.interp(0,z,th); r0=np.interp(e0,th,R[i]); e1=e0+.044/r0
        for s,o in prof: v.append(pos(i,e0+s/r0,o)); uv.append((an[i]*.098,(s if o<.012 else -s)))
        for k in range(nb): f=k/(nb-1); e=e1+(np.pi/2-e1)*f; sl=.011+.016*np.sin(np.pi*min(1,f*1.1)*.5)**2+.0022*np.sin(3*an[i]+k1+5*f)*np.sin(np.pi*f)+.0014*np.sin(7*an[i]+k2-6*f)*np.sin(np.pi*f); p=pos(i,e,sl); p[1]+=.010*f*f; v.append(p); uv.append((an[i]*.098,.05+f*.17))
    m=len(prof)+nb; q=(np.arange(na)[:,None]*m+np.arange(m-1)[None]).ravel(); Q=np.c_[q,q+m,q+m+1,q+1]; Q=Q[(np.arange(len(q))%(m-1))!=len(prof)-1] if 0 else Q; T=np.concatenate([Q[:,[0,1,2]],Q[:,[0,2,3]]]); v=np.array(v); n=xpbd.vnorm(v,Q); a,b=np.arange(m),na*m+np.arange(m); s=n[a]+n[b]; s/=np.linalg.norm(s,axis=1,keepdims=True)+1e-9; n[a]=n[b]=s; K=np.zeros((len(v),4)); K[:,0]=4; K[:,1]=5; K[:,3]=255; return dict(v=v,n=n,uv=np.array(uv)/UVM+.5,F=T,K=K),rim
def keyfit(Gs,Gw,Ms,nk=3):
    """three drapes whose blend, in bind space, comes closest to all phases of the walk; one set of weights per phase for the whole outfit"""
    import itertools; from scipy.optimize import nnls; U=[]
    for g in Gw:
        J4,W4=pack.top4(Gw[g]['W']); W=np.zeros_like(Gw[g]['W']); np.put_along_axis(W,J4,W4,1); U.append(np.stack([pose.unlbs(np.asarray(x,float),W,M)[::3] for x,M in zip(Gw[g]['cyc'],Ms)]).reshape(len(Ms),-1))
    U=np.concatenate(U,1); n=len(Ms); c=U.mean(0); U=U-c; Q=U@U.T; best=None
    for ks in itertools.combinations(range(n),nk):
        w=np.zeros((n,nk)); e=0
        for i in range(n):
            K=Q[np.ix_(ks,ks)]; L=np.linalg.cholesky(K+np.eye(nk)*K.trace()*1e-6); big=1e3*np.sqrt(K.trace()); A=np.r_[L.T,np.full((1,nk),big)]; y=np.r_[np.linalg.solve(L,Q[list(ks),i]),big]; w[i],_=nnls(A,y); d=w[i]@U[list(ks)]-U[i]; e+=(d**2).sum()
        if best is None or e<best[0]: best=(e,ks,w)
    e,ks,w=best; err=np.array([np.linalg.norm((w[i]@U[list(ks)]-U[i]).reshape(-1,3),axis=1) for i in range(n)])*1000; plain=np.array([np.linalg.norm((U.mean(0)-U[i]).reshape(-1,3),axis=1) for i in range(n)])*1000
    print('walk keys',ks,'mean error mm %.1f, 95%% %.1f, worst phase %.1f | one drape only: %.1f, 95%% %.1f'%(err.mean(),np.percentile(err,95),err.mean(1).max(),plain.mean(),np.percentile(plain,95))); print(w.round(2).tolist()); return ks,w
def seams(G,g,U,name): # drawn lines (distance in metres) and trim, in panel space
    src=U['src']; v=G['start'][src]; line=np.full(len(src),1.); trim=np.ones(len(src)); W=U['lab']; sd=lambda P,Q:(lambda p,a,b:np.linalg.norm(p-a-np.clip(((p-a)@(b-a))/((b-a)@(b-a)),0,1)[:,None]*(b-a),axis=1))
    def poly(p,pts,closed=False):
        d=np.full(len(p),9.); pts=np.array(pts,float); n=len(pts)
        for i in range(n if closed else n-1): a,b=pts[i],pts[(i+1)%n]; e=b-a; t=np.clip((p-a)@e/(e@e),0,1); d=np.minimum(d,np.linalg.norm(p-a-t[:,None]*e,axis=1))
        return d
    if G['kind']=='jeans':
        for i,q in U['isl']:
            lb=G['lab'][src[i]]; lb=int(np.median(lb)); py=q[:,1]; b=py.max()-py; tp=b<.02; ax=np.abs(v[i][:,0]); c0=np.median(q[tp][np.argsort(ax[tp])[:20],0]); s0=np.median(q[tp][np.argsort(-ax[tp])[:20],0]); A=abs(s0-c0); a=(q[:,0]-c0)*np.sign(s0-c0); p=np.c_[a,b]; d=np.minimum(9,np.abs(b-.040))
            if lb in(0,2): t=np.linspace(0,1,9)*np.pi/2; d=np.minimum(d,poly(p,np.c_[.50*A+(.56*A)*np.sin(t),.040+.095*(1-np.cos(t))])); 
            if lb==0: d=np.minimum(d,poly(p,[(.036,.04),(.036,.15),(.030,.170),(.016,.185),(-.01,.190)]))
            if lb in(1,3): x0=.30*A; d=np.minimum(d,poly(p,[(-.02,.090),(A+.03,.055)])); d=np.minimum(d,poly(p,[(x0,.105),(x0+.150,.098),(x0+.143,.225),(x0+.076,.255),(x0+.010,.232)],True))
            line[i]=d
    if G['kind']=='jacket':
        hz=G['start'][:,2].min(); m=(G['bn'][src][:,1]<.1)&(W==0)
        for sg in (1,-1):
            c=np.array([sg*.125,hz+.168]); an=np.radians(24)*sg; u=np.array([np.sin(an),np.cos(an)]); w_=np.array([u[1],-u[0]]); p=np.c_[v[:,0],v[:,2]]-c; q=np.maximum(np.abs(p@u)-.078,np.abs(p@w_)-.0125); line=np.where(m,np.minimum(line,np.abs(q)),line); trim=np.where(m,np.minimum(trim,np.clip(q/.006+.5,0,1)),trim)
        # armhole: a smooth curve just on the body side of the panel edge, which follows mesh edges and is ragged
        a=G['al']+G['ar']; Lr=lap([list(f) for f in G['F']],len(a))
        for _ in range(12): a=a+.5*(Lr@a-a)
        e=np.unique(np.sort(np.concatenate([G['F'][:,[i,(i+1)%G['F'].shape[1]]] for i in range(G['F'].shape[1])]),1),axis=0); arm=np.isin(G['lab'],(1,2)); bd=np.unique(e[arm[e[:,0]]!=arm[e[:,1]]]); th=np.quantile(a[bd],.02)-.02
        c=e[(a[e[:,0]]-th)*(a[e[:,1]]-th)<0]; t=((th-a[c[:,0]])/(a[c[:,1]]-a[c[:,0]]))[:,None]; Pc=G['start'][c[:,0]]*(1-t)+G['start'][c[:,1]]*t
        from scipy.spatial import cKDTree; dd,ii=cKDTree(Pc).query(G['start'],k=4); w_=1/(dd+1e-3); pm=(Pc[ii]*w_[...,None]).sum(1)/w_.sum(1)[:,None]; da=np.linalg.norm(G['start']-pm,axis=1)*np.sign(a-th); G['sleeve']=da
        up=G['rib'][src]<.02; trim=np.where(up,np.minimum(trim,np.clip(.5-da[src]/.012,0,1)),trim); line=np.where(up,np.minimum(line,np.abs(da[src])),line); print('armhole level',th,len(c))
    return line,trim
def cloth_parts(name,Gs,X0,Ms,Bd,S0):
    """X0[g]: one dense drape per key pose (standing + three of the walk). returns parts + detail maps"""
    US=[];keys=list(Gs); nK=len(Ms); Xd={g:[np.asarray(x,float) for x in X0[g]] for g in keys}
    for g in keys: US.append(unwrap(Gs[g]))
    side=layout(US); S=1024; parts=[]; cov=np.zeros((S,S),bool); xy=np.full((nK,S,S,2),.5,np.float32); cavM=np.full((nK,S,S),.857,np.float32); aux=np.ones((4,S,S),np.float32); scale=side
    def hidden(i):
        r=np.ones(len(Gs[keys[i]]['rest']),bool)
        for w in range(nK):
            x=Xd[keys[i]][w]; n=xpbd.vnorm(x,Gs[keys[i]]['F']); h=np.zeros(len(x),bool)
            for j in range(i+1,len(keys)):
                t=BVHTree.FromPolygons(Xd[keys[j]][w].tolist(),Gs[keys[j]]['F'].tolist())
                for a in np.where(~h&r)[0]: h[a]=t.ray_cast((x[a]-n[a]*.006).tolist(),n[a].tolist(),.05)[0] is not None
            r&=h
        G=Gs[keys[i]]; L=lap([list(f) for f in G['F']],len(r)); k=(~r).astype(float)
        for _ in range(3 if keys[i]=='jeans' else 9): k=np.maximum(k,(L@k>1e-9)) # keep a margin
        r=k<.5
        if keys[i]=='jeans': o_=Gs[keys[i+1]]; r|=G['start'][:,2]>o_['start'][o_['tors']>.9][:,2].min()-.012
        if keys[i]=='shirt': r|=(G['al']+G['ar'])>.35
        return r
    for gi,(g,U) in enumerate(zip(keys,US)):
        G=Gs[g]; xs=Xd[g]; W=G['W']; src=U['src']; L=lap([list(f) for f in G['F']],len(xs[0]))
        if G['kind']=='vest': xs=[puffer(G,x) for x in xs]
        if G['kind']=='jeans':
            o_=[]
            for x,M in zip(xs,Ms): # denim always lies outside the shoe
                sv=pose.lbs(S0['v'],S0['W'],M); t=BVHTree.FromPolygons(sv.tolist(),[list(dict.fromkeys(f)) for f in S0['F'].tolist()]); low=np.where(x[:,2]<sv[:,2].max()+.02)[0]
                for _ in range(6):
                    d=np.zeros_like(x)
                    for i in low:
                        h=t.find_nearest(x[i].tolist(),.035)
                        if h[0] is not None: n=np.array(h[1]); s=(x[i]-np.array(h[0]))@n; d[i]=n*max(0,.0045-s) if s>-.03 else 0
                    for _ in range(2): d=np.where(np.linalg.norm(d,axis=1,keepdims=True)>0,d,.8*(L@d))
                    x=x+d
                o_.append(x)
            xs=o_
        if G['kind']!='vest':
            for _ in range(2): xs=[x+.35*(L@x-x) for x in xs] # take off single-vertex noise
        ns=[xpbd.vnorm(x,G['F']) for x in xs]; Xd[g]=xs
        T=tri(U['F']); hid=hidden(gi) if gi<len(keys)-1 else np.zeros(len(xs[0]),bool); T0=T; T=T[~hid[src[T]].all(1)]; opn=boundary(G['F'],len(xs[0]))>0
        A=np.concatenate([n[src] for n in ns]+[(x[src]-x.mean(0)) for x in xs[1:]]+[U['uv']],1); ext=np.ptp(xs[0],axis=0).max(); t2,err=simplify(T,xs[0][src],A,[.075]*12+[1/ext*.5]*9+[.3/ext]*2,TARGET[g]); used=np.unique(t2); m=-np.ones(len(src),int); m[used]=np.arange(len(used)); f=m[t2]; vs=src[used]; print(g,len(T),'->',len(f),'err',round(err,4))
        uv=U['uv'][used]/UVM; mat=np.full(len(vs),MAT[g],float)
        if g=='jacket': mat[np.isin(U['lab'][used],(1,2))]=7
        K=np.zeros((len(vs),4)); K[:,0]=4; K[:,1]=mat; K[:,2]=G['wear'][vs]*255; K[:,3]=G['rib'][vs]*255
        if G['kind']!='jeans': K[:,2]=0
        if G['kind']=='jacket': K[:,2]=np.clip(G['band'][vs],0,1)*255*(G['rib'][vs]>.02)
        p=dict(x=[x[vs] for x in xs],nn=[n[vs] for n in ns],uv=uv,F=f,K=K,W_=W[vs],g=g)
        # normal difference between the dense drape and the light mesh
        px=lambda u:u*UVM/scale; tidH,bcH=rast.uvraster(px(U['uv']/UVM),T0,0,S); tidL,bcL=rast.uvraster(px(uv),f,0,S); ok=(tidH>=0)&(tidL>=0); ys,xs_=np.where(ok); inH=tidH>=0; ras=lambda a:(a[T0[np.maximum(tidH,0)]]*bcH).sum(2)
        for w in range(nK):
            nn_h,nn_l,x_l=ns[w],ns[w][vs],xs[w][vs]; nh=(nn_h[src[T0[tidH[ys,xs_]]]]*bcH[ys,xs_][...,None]).sum(1); nl=(nn_l[f[tidL[ys,xs_]]]*bcL[ys,xs_][...,None]).sum(1); nh/=np.linalg.norm(nh,axis=1,keepdims=True)+1e-9; nl/=np.linalg.norm(nl,axis=1,keepdims=True)+1e-9
            P=x_l[f]; q=uv[f]; e1,e2=P[:,1]-P[:,0],P[:,2]-P[:,0]; d1,d2=q[:,1]-q[:,0],q[:,2]-q[:,0]; D=d1[:,0]*d2[:,1]-d1[:,1]*d2[:,0]; D=np.where(abs(D)<1e-14,1e-14,D)[:,None]; Tn=(e1*d2[:,1:2]-e2*d1[:,1:2])/D; Bn=(e2*d1[:,0:1]-e1*d2[:,0:1])/D; Tn=Tn[tidL[ys,xs_]];Bn=Bn[tidL[ys,xs_]]; Tn-=nl*(Tn*nl).sum(1,keepdims=True); Bn-=nl*(Bn*nl).sum(1,keepdims=True); Tn/=np.linalg.norm(Tn,axis=1,keepdims=True)+1e-9; Bn/=np.linalg.norm(Bn,axis=1,keepdims=True)+1e-9
            z=np.maximum((nh*nl).sum(1),.25); xy[w][ys,xs_]=np.clip(np.stack([(nh*Tn).sum(1)/z,(nh*Bn).sum(1)/z],1)*.5,-.5,.5)+.5
            x_=xs[w]; n_=ns[w]; y=x_.copy(); c=np.zeros(len(x_)) # creases gather shade, ridges catch light
            for it in range(40):
                y=y+.5*(L@y-y)
                if it==7: c+=75*((y-x_)*n_).sum(1)
            c+=45*((y-x_)*n_).sum(1); c=c*(1-.75*G['coll']) if 'coll' in G else c
            for _ in range(5): c=c+.6*(L@c-c)
            a=(np.clip(1-c,.5,1.2)-.5)/1.4+.5; cavM[w]=np.where(inH,ras(a[src]),cavM[w])
        if G.get('zipd') is not None:
            from scipy.spatial import cKDTree; r0=G['rest']; zdv=cKDTree(r0[np.r_[G['zipd'][0],G['zipd'][1]]]).query(r0)[0]; zdv=np.where(G['coll']>.5,np.where(g=='jacket',1.,zdv),zdv); aux[1]=np.where(inH,np.clip(ras(zdv[src])/.025,0,1),aux[1])
        ln,trm=seams(G,g,U,name)
        if g=='jacket': trm=np.where(G['rib'][src]>.5,.75-.6*np.clip(G['band'][src],0,1),trm) # the striped knit bands
        aux[2]=np.where(inH,np.clip(ras(np.minimum(ln,.04))/.025,0,1),aux[2]); aux[3]=np.where(inH,ras(trm),aux[3])
        cov|=inH; inside=edt(inH)*scale/S; sm_=np.clip(inside/.025,0,1)
        if 'sleeve' in G: sm_=np.maximum(sm_,ras((np.abs(G['sleeve'][src])<.05).astype(float))) # its own seam line is drawn instead
        aux[0]=np.where(inH,sm_,aux[0])
        # rolled hem: a lip and a strip of lining along every open edge
        wid=vs; ed=np.concatenate([wid[f[:,[a,(a+1)%3]]] for a in range(3)]); loc=np.concatenate([f[:,[a,(a+1)%3]] for a in range(3)]); opp=np.concatenate([f[:,(a+2)%3] for a in range(3)]); key=np.sort(ed,1); uq,iv,ct=np.unique(key,axis=0,return_inverse=True,return_counts=True); b=(ct[iv.ravel()]==1)&opn[ed].all(1); eb,op=loc[b],opp[b]
        if len(eb):
            th=dict(vest=.008,jeans=.0022,jacket=.0055).get(G['kind'],.0028); r=np.unique(eb); mp=-np.ones(len(vs),int); mp[r]=np.arange(len(r)); q=dict(x=[],n=[])
            for x,n in zip(p['x'],p['nn']):
                dr=np.zeros((len(vs),3)); np.add.at(dr,eb[:,0],x[op]-x[eb[:,0]]); np.add.at(dr,eb[:,1],x[op]-x[eb[:,1]]); e_=x[eb[:,1]]-x[eb[:,0]]; tg=np.zeros((len(vs),3)); np.add.at(tg,eb[:,0],e_); np.add.at(tg,eb[:,1],e_); tg/=np.linalg.norm(tg,axis=1,keepdims=True)+1e-9; dr-=tg*(dr*tg).sum(1,keepdims=True); dr-=n*(dr*n).sum(1,keepdims=True); dr/=np.linalg.norm(dr,axis=1,keepdims=True)+1e-9
                X=x[r];Nn=n[r];Dd=dr[r]; q['x'].append(np.concatenate([X,X-Nn*th*.5-Dd*th*.4,X-Nn*th,X-Nn*th*.3+Dd*.005])); q['n'].append(np.concatenate([Nn,-Dd,-Nn*.6-Dd*.5,-Nn]))
            nr=len(r); ff=[]
            for a in range(3): i0,i1=mp[eb[:,0]]+a*nr,mp[eb[:,1]]+a*nr; ff+=[np.c_[i1,i0,i0+nr],np.c_[i1,i0+nr,i1+nr]]
            Kr=np.tile(K[r],(4,1)); Kr[:,2]=np.where(G['kind'] not in('jeans','jacket'),255,Kr[:,2]); parts.append(dict(x=q['x'],nn=q['n'],uv=np.tile(uv[r],(4,1)),F=np.concatenate(ff),K=Kr,W_=np.tile(p['W_'][r],(4,1)),g=g,lip=1))
        parts.append(p)
    ii=tuple(edt(~cov,return_distances=False,return_indices=True)); q=[np.dstack([xy[w][ii],aux[w][ii],cavM[w][ii]]) for w in range(4)]; big=np.concatenate([np.concatenate([q[0],q[1]],1),np.concatenate([q[2],q[3]],1)],0) # v up: standing | key 1 / key 2 | key 3
    Image.fromarray((np.clip(big[::-1],0,1)*255+.5).astype(np.uint8)).save(OUT+name+'_d.webp',quality=90,alpha_quality=85,method=6,exact=True); return parts,scale
def cap_mesh(V,F,eye,skew=0.):
    """a plain six-panel cap made from the skull itself: crown stood off the head, curved brim"""
    t=BVHTree.FromPolygons(V.tolist(),F.tolist()); C=np.array([0,eye[1]+.088,eye[2]+.045]); na,nb=60,16; an=np.linspace(-np.pi,np.pi,na+1); R=np.zeros((na+1,nb)); el=np.linspace(np.radians(-2),np.pi/2,nb); D=lambda a,e:np.array([np.sin(a)*np.cos(e),-np.cos(a)*np.cos(e),np.sin(e)])
    for i,a in enumerate(an):
        for j,e in enumerate(el): h=t.ray_cast((C+D(a,e)*.3).tolist(),(-D(a,e)).tolist()); R[i,j]=np.linalg.norm(np.array(h[0])-C) if h[0] is not None else .1
    R[-1]=R[0]; R=gf(R,[3,2],mode=['wrap','nearest']); v=[];uv=[];Q=[]
    for i,a in enumerate(an):
        for j,e in enumerate(el): pan=np.cos(((a/(np.pi/3)+.5)%1-.5)*np.pi)*.0022*np.sin(j/(nb-1)*np.pi); stand=.006+.012*np.sin(min(1,j/(nb-1)*1.15)*np.pi)**1.2*(1+.35*np.cos(a)); v.append(C+D(a,e)*(R[i,j]+stand+pan)); uv.append((a*.1,(j/(nb-1))*.16))
    for i in range(na):
        for j in range(nb-1): k=i*nb+j; Q.append([k,k+nb,k+nb+1,k+1])
    o=len(v); nx,ny=24,7 # brim: grows out of the front of the rim, bowed across and dipping forward
    for i in range(nx+1):
        a=(i/nx-.5)*2*np.radians(66); r=np.array(v[int(round((a+np.pi)/(2*np.pi)*na))*nb]); s=i/nx*2-1
        for j in range(ny+1): f=j/ny; L=.072*np.sqrt(max(0,1-abs(s)**2.6)); v.append(r+np.array([np.sin(a)*L*f*.25,-L*f,-.30*L*f-.020*s*s*f-.004*f*f+.001])); uv.append((r[0]+np.sin(a)*L*f*.25,-L*f))
    for i in range(nx):
        for j in range(ny): k=o+i*(ny+1)+j; Q.append([k,k+1,k+ny+2,k+ny+1])
    v=np.array(v); Q=np.array(Q); n=xpbd.vnorm(v,Q); n*=np.where((n*(v-C)).sum(1)>0,1,-1)[:,None]; n[o:]*=np.where(n[o:,2:3]<0,-1,1); K=np.zeros((len(v),4)); K[:,0]=4; K[:,1]=5; return dict(v=v,n=n,uv=np.array(uv)/UVM+.5,F=tri(Q),K=K)
NROW=32 # animation rows of one stride
def main(name):
    B,H=body_of(name); (MsS,Gs,S)=pickle.load(open(f'{ict.R}/cache/dress_{name}_stand.pkl','rb')); (MsW,Gw,_)=pickle.load(open(f'{ict.R}/cache/dress_{name}_walk.pkl','rb')); names=B.names; hb=names.index('head'); reset(); rng=np.random.default_rng(12); ks,wk=keyfit(Gs,Gw,MsW); M=[MsS[0]]+[MsW[k] for k in ks]; nK=len(M)
    q,m,V,Bv,rig,_,Wt,(c1,R1,c2,R2)=H; eye=(c1+c2)/2; heads=person.head_parts(name,H); Hf=heads[0]
    tilt=(.36,.100) if name=='man' else (.40,.030); nr_=np.array([0,-tilt[0],1.]); nr_/=np.linalg.norm(nr_); yf=B.v[(abs(B.v[:,0])<.02)&(abs(B.v[:,2]-(B.chin[2]-.035))<.02)&((B.arm['l']+B.arm['r'])<.5)][:,1].min(); dn=(Hf['v']-np.array([0,yf,B.chin[2]-tilt[1]]))@nr_; jn,jh=B.J['neck_01'],B.J['head']; ax=(jh-jn)/np.linalg.norm(jh-jn); w_=Hf['v']-jn; rad=np.linalg.norm(w_-(w_@ax)[:,None]*ax,axis=1); R_=.067 if name=='man' else .058; k_=np.clip((B.chin[2]-.030-Hf['v'][:,2])/.03,0,1)*np.clip((.085-w_@ax)/.02,0,1); pull=np.minimum(1,R_/np.maximum(rad,1e-6)); radial=w_-(w_@ax)[:,None]*ax; Hf['v']=Hf['v']-radial*((1-pull)*k_)[:,None]; F0=Hf['F'][dn[Hf['F']].min(1)>-.035] # the scanned neck flares out at its base: draw it in under the collar
   
    f,err=simplify(F0,Hf['v'],np.c_[Hf['n'],Hf['uv'],Hf['K'][:,2]/255],[.05]*3+[.3]*2+[.05],5900); print('head',len(Hf['F']),len(f),err); us=np.unique(f); mp=-np.ones(len(Hf['v']),int); mp[us]=np.arange(len(us)); heads[0]={**{k:x[us] for k,x in Hf.items() if k!='F'},'F':mp[f]}
    X0={g:[Gs[g]['cyc'][0]]+[Gw[g]['cyc'][k] for k in ks] for g in Gs}; parts,scale=cloth_parts(name,Gs,X0,M,B,S)
    hm=np.zeros(B.n,bool)
    for x in 'lr': J=B.J; d=J['hand_'+x]-J['lowerarm_'+x]; d/=np.linalg.norm(d); hm|=(((Bv[:B.n]-J['hand_'+x])@d)>-.05)&(B.arm[x]>.5)
    fF=hm[B.F].all(1); bf=np.where(mh.base()[4]=='body')[0]; vt=mh.base()[1]; T=mh.base()[3][bf][fF]; Q=B.F[fF]; key,ix,inv=np.unique(np.c_[Q.ravel(),T.ravel()],axis=0,return_index=True,return_inverse=True); vi=key[:,0]; hF=tri(inv.reshape(-1,4)); hn=vn(Bv[:B.n],B.F)[vi]; K=np.zeros((len(vi),4)); K[:,2]=25; hands=dict(v=Bv[vi],n=hn,uv=person.hand_uv(vt[key[:,1]]),F=hF,K=K,W_=Wt[vi])
    def light(p,target):
        f2,_=simplify(p['F'],p['v'],np.c_[p['n'],p['uv']*2],[.03]*3+[.05]*2,target); u=np.unique(f2); mp=-np.ones(len(p['v']),int); mp[u]=np.arange(len(u)); return {**{k:(x[u] if k!='F' else mp[f2]) for k,x in p.items()}}
    hands=light(hands,1700); heads[2]=light(heads[2],420); heads[3]=light(heads[3],420); heads[1]=light(heads[1],260)
    key,ix,inv=np.unique(np.c_[S['F'].ravel(),S['T'].ravel()],axis=0,return_index=True,return_inverse=True); vi=key[:,0]; sn=vn(S['v'],[list(a) for a in S['F']]); K=np.zeros((len(vi),4)); K[:,0]=5; shoe=light(dict(v=S['v'][vi],n=sn[vi],uv=(S['vt'][key[:,1]]*[512,256]+[1024,256])/person.AT,F=tri(inv.reshape(-1,4)),K=K,W_=S['W'][vi]),1400)
    onehot=np.zeros(len(names)); onehot[hb]=1; extra=[]; Ff,_=rast.tris(m['F'][:14034],m['T'][:14034])
    if name=='man': h=HR.crop(V,Ff,eye,np.random.default_rng(12)); hs=[h]*nK
    else:
        res=[]
        for ws in ([0],range(1,nK)): # standing hair, and one that clears the shoulders all through the stride
            cols=[]
            for w in ws:
                inv_=np.linalg.inv(M[w][hb])
                for g in ('sweater','vest'): x=np.asarray(X0[g][w],float); x=puffer(Gs[g],x) if g=='vest' else x; n=xpbd.vnorm(x,Gs[g]['F']); k=x[:,2]>B.J['pelvis'][2]+.15; cols.append(((x[k]@inv_[:3,:3].T+inv_[:3,3]),n[k]@inv_[:3,:3].T,.004))
            res.append(HR.lob(V,Ff,eye,np.random.default_rng(21),cols))
        res=HR.drop_cards(res); hs=[res[0]]+[res[1]]*(nK-1)
    if name=='man': # a plain paper cup, standing upright in the curled right hand; it is folded away in the other poses
        jp=lambda b:(lambda i:M[0][i][:3,:3]@B.rig[b]['head']+M[0][i][:3,3])(names.index(b)); tips=np.array([jp(f'{f}_{k}_r') for f in('index','middle','ring') for k in('02','03')]); th=np.array([jp('thumb_03_r')]); c=(tips.mean(0)+th[0])/2; kn=np.array([jp(f'{f}_01_r') for f in('index','middle','ring')]).mean(0); c=c*.75+kn*.25; prof=[(0,-.052),(.027,-.052),(.028,-.050),(.0385,.052),(.0402,.054),(.0402,.057),(.0380,.057),(.0350,.040),(0,.040)]; ns_=20; vv=[];nn=[];ff=[];rr=[]
        for i,(r,h) in enumerate(prof):
            a_=prof[max(i-1,0)]; b_=prof[min(i+1,len(prof)-1)]; tr_,tz=b_[0]-a_[0],b_[1]-a_[1]
            for k in range(ns_+1): an=2*np.pi*k/ns_; vv.append([r*np.cos(an),r*np.sin(an),h]); q_=np.array([tz*np.cos(an),tz*np.sin(an),-tr_]); nn.append(q_/(np.linalg.norm(q_)+1e-9)); rr.append([k/ns_*.25/UVM+.5,h/UVM+.5])
        for i in range(len(prof)-1):
            for k in range(ns_): a_=i*(ns_+1)+k; ff+=[[a_,a_+1,a_+ns_+2],[a_,a_+ns_+2,a_+ns_+1]]
        W1=np.zeros(len(names)); W1[names.index('hand_r')]=1; Mi=np.linalg.inv(M[0][names.index('hand_r')]); wv=np.array(vv)+c; K=np.zeros((len(vv),4)); K[:,0]=4; K[:,1]=6; extra.append(dict(v=wv@Mi[:3,:3].T+Mi[:3,3],n=np.array(nn)@Mi[:3,:3].T,uv=np.array(rr),F=np.array(ff),K=K,W_=np.tile(W1,(len(vv),1)),cup=1))
    # occlusion in posed space, then everything back to bind space
    solid=[]
    for k in range(nK):
        a=[(pose.lbs(p['v'],p['W_'],M[k]),p['F']) for p in [heads[0],hands,shoe]+([] if k else extra)]+[(p['x'][k],p['F']) for p in parts]; o=0; v=[];F=[]
        for x,f in a: v.append(x); F.append(f+o); o+=len(x)
        solid.append(BVHTree.FromPolygons(np.concatenate(v).tolist(),np.concatenate(F).tolist()))
    unit=lambda n:n/np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-9); final=[]; nr=20
    hcap=np.exp(-(HR.dist_scalp(V,eye,heads[0]['v'],'m' if name=='man' else 'f')/.012)**2)*.35 # skin at the hairline sits in the shade of the hair
    for p in heads+[hands,shoe]+extra:
        is_=p['K'][0,0]
        if is_ in(1,2): A_=[p['ao']]*nK
        else:
            A_=[ao(pose.lbs(p['v'],p['W_'],M[k]),unit(np.einsum('vij,vj->vi',np.einsum('vb,bij->vij',p['W_'],M[k])[:,:3,:3],p['n'])),[solid[k]],nr,.30,2.5e-3) for k in (0,1)]; A_=[A_[0]]+[A_[1]]*(nK-1)
            if 'ao' in p and is_==0: A_=[np.minimum(a*1.05,p['ao'])*(1-(hcap if p is heads[0] else 0)) for a in A_]
        vv_=[p['v']]*nK
        if p.get('cup'): vv_=[p['v']]+[np.tile(B.J['hand_r'],(len(p['v']),1))]*(nK-1)
        final.append(dict(V=vv_,N=[p['n']]*nK,A=A_,uv=p['uv'],W_=p['W_'],K=p['K'],F=p['F']))
    for p in parts:
        J4,W4=pack.top4(p['W_']); W=np.zeros_like(p['W_']); np.put_along_axis(W,J4,W4,1); VV=[];NN=[];AA=[] # weights are cut to four bones before unposing, so the pose comes back exactly
        for k in range(nK): A=np.einsum('vb,bij->vij',W,M[k]); VV.append(np.linalg.solve(A[:,:3,:3],(p['x'][k]-A[:,:3,3])[...,None])[...,0]); NN.append(unit(np.linalg.solve(A[:,:3,:3],p['nn'][k][...,None])[...,0])); AA.append(ao(p['x'][k],p['nn'][k],[solid[k]],nr,.30,4e-3))
        final.append(dict(V=VV,N=NN,A=AA,uv=p['uv'],W_=W,K=p['K'],F=p['F']))
    h=hs[0]; final.append(dict(V=[x['v'] for x in hs],N=[x['n'] for x in hs],A=[h['ao']]*nK,uv=h['uv'],W_=np.tile(onehot,(len(h['v']),1)),K=h['K'],F=h['F'])); print('hair',len(h['F']),{g:sum(len(p['F']) for p in parts if p['g']==g) for g in Gs},'head',[len(p['F']) for p in heads],'hands',len(hands['F']),'shoes',len(shoe['F']))
    PAL=dict(man=[(.034,.021,.013,0),(.30,.305,.32,8),(.0105,.0165,.040,7),(.050,.078,.135,3),(0,0,0,0),(.010,.015,.033,4),(.62,.60,.56,4),(.52,.44,.31,5)],woman=[(.072,.036,.018,0),(.6,.6,.6,0),(.50,.42,.31,2),(.026,.034,.052,3),(.010,.030,.019,5),(.010,.015,.033,4),(.5,.4,.1,4),(0,0,0,0)])[name]
    cyc_=np.stack([get_pose(B,name,'walk%.6f'%(k/NROW)) for k in range(NROW)]); person.finish(name,final,names,np.concatenate([M[0][None],cyc_]),[PAL],{**q,'det':UVM/scale,'cap':[0,0,0,0,0],'walkw':np.round(wk,4).tolist()},None); person.skin_atlas(name)
if __name__=='__main__':
    for n in sys.argv[1:]: main(n)

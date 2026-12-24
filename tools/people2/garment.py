import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import bpy, bmesh, numpy as np, mh, ict, pose
from mathutils import Matrix, Vector, Quaternion
from mathutils.bvhtree import BVHTree
import scipy.sparse as sp
from scipy.ndimage import gaussian_filter as gf
def reset(): bpy.ops.wm.read_factory_settings(use_empty=True); bpy.context.scene.render.fps=24
def mk(name,v,F): m=bpy.data.meshes.new(name); m.from_pydata(np.asarray(v).tolist(),[],[[int(x) for x in f] for f in F]); m.update(); o=bpy.data.objects.new(name,m); bpy.context.scene.collection.objects.link(o); return o
def co(m): a=np.empty(len(m.vertices)*3,np.float32); m.vertices.foreach_get('co',a); return a.reshape(-1,3).astype(float)
def quads(m): return [list(p.vertices) for p in m.polygons]
def lap(F,n): 
    E=np.array([(f[i],f[(i+1)%len(f)]) for f in F for i in range(len(f))]); A=sp.coo_matrix((np.ones(len(E)*2),(np.r_[E[:,0],E[:,1]],np.r_[E[:,1],E[:,0]])),(n,n)).tocsr(); A.data[:]=1; return sp.diags(1/np.maximum(np.asarray(A.sum(1)).ravel(),1))@A
def vn(v,F):
    n=np.zeros_like(v)
    for f in F: n[f]+=np.cross(v[f[2]]-v[f[0]],v[f[-1]]-v[f[1]])
    return n/np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-12)
class Body:
    def __init__(s,v,rig,names,Wt):
        F,G=mh.base()[2],mh.base()[4]; s.F=F[G=='body']; n=s.F.max()+1; s.v=v[:n]; s.W=Wt[:n]; s.rig=rig; s.names=names; s.n=n
        ix=lambda *k:[names.index(a) for a in names if a.startswith(k)]
        s.arm={x:s.W[:,[names.index(a) for a in names if a.endswith('_'+x) and a.split('_')[0] in('upperarm','lowerarm','hand','thumb','index','middle','ring','pinky')]].sum(1) for x in 'lr'}
        s.hand={x:s.W[:,[names.index(a) for a in names if a.endswith('_'+x) and a.split('_')[0] in('hand','thumb','index','middle','ring','pinky')]].sum(1) for x in 'lr'}
        s.leg={x:s.W[:,[names.index(a) for a in names if a.endswith('_'+x) and a.split('_')[0] in('thigh','calf','foot','ball')]].sum(1) for x in 'lr'}
        s.J={b:rig[b]['head'] for b in names}
def cut(bm,co_,no,verts=None):
    """remove what lies on the +no side of the plane, only among faces whose verts satisfy the mask layer"""
    fs=[f for f in bm.faces if verts is None or all(v[LAY(bm)]>.5 for v in f.verts)]; g=list({v for f in fs for v in f.verts})+list({e for f in fs for e in f.edges})+fs
    bmesh.ops.bisect_plane(bm,geom=g,plane_co=co_,plane_no=no,clear_outer=True,dist=1e-5)
def LAY(bm): return bm.verts.layers.float.get('m') or bm.verts.layers.float.new('m')
def extract(B,keep,cuts,levels=2):
    """keep: vertex mask; cuts: (point, normal, vertex mask or None). returns smooth quad mesh + interpolated body weights"""
    bm=bmesh.new(); L=bm.verts.layers.float.new('m'); vs=[bm.verts.new(p) for p in B.v]; bm.verts.index_update()
    for f in B.F:
        if keep[f].all(): bm.faces.new([vs[i] for i in f])
    bmesh.ops.delete(bm,geom=[v for v in bm.verts if not v.link_faces],context='VERTS')
    # concentric rings on chest and navel: merge each patch to a point, or the cloth crumples there
    for c,r in getattr(B,'dots',[]):
        g=[v for v in bm.verts if (v.co-Vector(c)).length<r]
        if len(g)>3: keepv=set(g); bmesh.ops.pointmerge(bm,verts=g,merge_co=Vector(c))
    alive=[v if v.is_valid else None for v in vs]
    for p,n,m in cuts:
        if m is not None:
            t=BVHTree.FromBMesh(bm) if 0 else None
            for i,v in enumerate(vs):
                if v.is_valid: v[L]=float(m[i])
            # verts made by earlier cuts carry interpolated values
        cut(bm,p,n,True if m is not None else None)
    bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=.0015); me=bpy.data.meshes.new('x'); bm.to_mesh(me); bm.free(); o=bpy.data.objects.new('x',me); bpy.context.scene.collection.objects.link(o)
    md=o.modifiers.new('s','SUBSURF'); md.levels=levels; md.boundary_smooth='PRESERVE_CORNERS'; dg=bpy.context.evaluated_depsgraph_get(); m2=bpy.data.meshes.new_from_object(o.evaluated_get(dg)); v,F=co(m2),quads(m2); bpy.data.objects.remove(o); return v,F
def transfer(B,v,W=None,k=8,sm=None,it=12):
    from scipy.spatial import cKDTree
    t=cKDTree(B.v); d,i=t.query(v,k=k); w=1/(d+.004)**2; W=B.W if W is None else W; o=(W[i]*w[...,None]).sum(1)/w.sum(1)[:,None]
    if sm is not None:
        for _ in range(it): o=.5*o+.5*(sm@o)
    return o
def seg(v,a,b): d=b-a; L=np.linalg.norm(d); d=d/L; t=(v-a)@d; return t/L,(v-a)-t[:,None]*d,d,L
def sleeve(v,A,B,x,ease,r0,r1,stretch=1.):
    """push arm vertices out to a tapering tube; A = arm mask (0..1)"""
    S,E,H=B.J['upperarm_'+x],B.J['lowerarm_'+x],B.J['hand_'+x]; t1,o1,d1,L1=seg(v,S,E); t2,o2,d2,L2=seg(v,E,H); k=np.clip((t1-.9)/.2,0,1)[:,None]; o=o1*(1-k)+o2*k; s=np.where(t1<1,t1*L1,L1+np.clip(t2,0,2)*L2)/(L1+L2); r=np.linalg.norm(o,axis=1); R=np.maximum(r+ease,r0+(r1-r0)*np.clip(s,0,1)); m=(A*np.clip((s-.15)/.40,0,1)**1.3)[:,None]; return v+o/np.maximum(r,1e-6)[:,None]*(R-r)[:,None]*m,s
def drape_env(v,tors,ztop,fit,ease,taper=0.):
    """fabric below the widest point of the chest hangs down instead of following the waist"""
    cy=np.median(v[(tors>.5)&(v[:,2]<ztop)][:,1]); X=v[:,0]; Y=v[:,1]-cy; th=np.arctan2(Y,X); r=np.hypot(X,Y); nt,dz=72,.012; zb=((ztop-v[:,2])/dz).astype(int); ok=(tors>.6)&(zb>=0); nz=zb[ok].max()+1; g=np.zeros((nz,nt)); np.maximum.at(g,(zb[ok],((th[ok]+np.pi)/(2*np.pi)*nt).astype(int)%nt),r[ok])
    for z in range(nz):
        q=g[z]>0
        if q.sum()>5: g[z]=np.interp(np.arange(nt),np.arange(-nt,2*nt)[np.tile(q,3)],np.tile(g[z][q],3))
        elif z: g[z]=g[z-1]
    e=g.copy()
    for z in range(1,nz): e[z]=np.maximum(g[z],e[z-1]*(1-taper*dz))
    e=gf(e,(1.2,2.),mode=('nearest','wrap')); from scipy.ndimage import map_coordinates
    R=map_coordinates(e,[np.clip((ztop-v[:,2])/dz-.5,0,nz-1),((th+np.pi)/(2*np.pi)*nt-.5)%nt],order=1,mode='grid-wrap'); R=r+(R-r)*fit+ease; m=np.clip(tors*1.3-.15,0,1)*np.clip((ztop+.02-v[:,2])/.06,0,1); k=1+(np.maximum(R,r+ease)/np.maximum(r,1e-6)-1)*m; o=v.copy(); o[:,0]=X*k; o[:,1]=cy+Y*k; return o
def armature(B,M,Q,H,f0,f1):
    a=bpy.data.armatures.new('a'); o=bpy.data.objects.new('a',a); bpy.context.scene.collection.objects.link(o); bpy.context.view_layer.objects.active=o; bpy.ops.object.mode_set(mode='EDIT')
    for b in B.names: e=a.edit_bones.new(b); e.head=B.rig[b]['head']; e.tail=e.head+Vector((0,0,.05))
    for b in B.names:
        p=B.rig[b]['parent']
        if p in B.names: a.edit_bones[b].parent=a.edit_bones[p]
    bpy.ops.object.mode_set(mode='POSE')
    order=[]; 
    def visit(b): order.append(b); [visit(c) for c in B.names if B.rig[c]['parent']==b]
    [visit(b) for b in B.names if B.rig[b]['parent'] not in B.names]
    for f,on in ((f0,0),(f1,1)):
        for b in order:
            pb=o.pose.bones[b]; pb.rotation_mode='QUATERNION'; rest=a.bones[b].matrix_local; m=Matrix(M[B.names.index(b)].tolist())@rest if on else rest.copy(); p=pb.parent
            loc=(p.bone.matrix_local.inverted()@rest).inverted()@((Matrix(M[B.names.index(p.name)].tolist())@p.bone.matrix_local if on else p.bone.matrix_local).inverted()@m) if p else rest.inverted()@m
            pb.matrix_basis=loc; 
            if on and pb.rotation_quaternion.w<0: pb.rotation_quaternion=-pb.rotation_quaternion
            pb.keyframe_insert('rotation_quaternion',frame=f); pb.keyframe_insert('location',frame=f)
    bpy.ops.object.mode_set(mode='OBJECT'); return o
def groups(o,W,names):
    for j,n in enumerate(names):
        g=o.vertex_groups.new(name=n); w=W[:,j]
        for i in np.where(w>1e-3)[0]: g.add([int(i)],float(w[i]),'REPLACE')
def collider(B,arm,name='body',extra=None,thick=.0035,fric=8):
    o=mk(name,B.v,B.F); groups(o,B.W,B.names); m=o.modifiers.new('a','ARMATURE'); m.object=arm; o.modifiers.new('c','COLLISION'); c=o.collision; c.thickness_outer=thick; c.thickness_inner=.02; c.cloth_friction=fric; c.use_culling=False; return o
def simulate(o,arm,W,B,pins,rest=None,frames=60,mass=.3,tension=25,comp=25,shear=8,bend=1.,quality=6,selfc=True,dist=.003,air=1.5,press=0,pinstiff=1.,edges=None):
    groups(o,W,B.names); g=o.vertex_groups.new(name='pin'); 
    for i in np.where(pins>1e-3)[0]: g.add([int(i)],float(pins[i]),'REPLACE')
    if rest is not None: o.shape_key_add(name='Basis'); k=o.shape_key_add(name='rest'); k.data.foreach_set('co',np.asarray(rest,np.float32).ravel()); k.value=0
    m=o.modifiers.new('a','ARMATURE'); m.object=arm; c=o.modifiers.new('cl','CLOTH'); s=c.settings; s.quality=quality; s.mass=mass; s.air_damping=air; s.bending_model='ANGULAR'; s.tension_stiffness=tension; s.compression_stiffness=comp; s.shear_stiffness=shear; s.bending_stiffness=bend; s.tension_damping=s.compression_damping=s.shear_damping=10; s.bending_damping=.8; s.vertex_group_mass='pin'; s.pin_stiffness=pinstiff
    if rest is not None: s.rest_shape_key=o.data.shape_keys.key_blocks['rest']
    q=c.collision_settings; q.use_collision=True; q.distance_min=dist; q.collision_quality=3; q.use_self_collision=selfc; q.self_distance_min=.0025; q.self_friction=5; c.point_cache.frame_start=1; c.point_cache.frame_end=frames; sc=bpy.context.scene; sc.frame_start=1; sc.frame_end=frames
    import time; t=time.time()
    for f in range(1,frames+1): sc.frame_set(f)
    e=o.evaluated_get(bpy.context.evaluated_depsgraph_get()); r=co(e.data); print(o.name,len(r),'verts',round(time.time()-t),'s','max',np.abs(r).max().round(2)); return r

def even(v,F,free,it=80):
    """slide vertices along the surface until the mesh is even; dense patches of the body mesh would otherwise crumple"""
    F=np.asarray(F); L=lap(F,len(v)); import xpbd; t=None
    for k in range(it):
        n=xpbd.vnorm(v,F); d=L@v-v; v=v+(.55*free)[:,None]*(d-(d*n).sum(1,keepdims=True)*n)
    return v

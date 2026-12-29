# data/lake_trees.json: the trees round St. Mary's Lake that the survey list lacks, those it holds as the wrong kind, and trunks that lean over the water.
# Reads IndianaMap LiDAR (2018 QL2, leaf off, points relative to the campus origin) as lpts.npz { p: x, y, z; c: class; n: return number | number of returns << 4 } and data/campus.json.
# A leaf-off broadleaf lets most first returns through to the ground; an evergreen stops them high in the crown, and nearly all of these are single returns.
import numpy as np,cv2,json,sys
from scipy import ndimage as nd
from scipy.spatial import cKDTree as K
root,lidar=sys.argv[1:3];z=np.load(lidar);p,c,n=z['p'],z['c'],z['n'];d=json.load(open(root+'/data/campus.json'));fx=json.load(open(root+'/data/tree_fixes.json'))
x0,y0,W,H=-820,-290,690,520;I=lambda a:np.clip((np.asarray(a)-y0).astype(int),0,H-1);J=lambda a:np.clip((np.asarray(a)-x0).astype(int),0,W-1)
g=np.zeros((H,W));k=np.zeros((H,W));m=c==2;np.add.at(g,(I(p[m,1]),J(p[m,0])),p[m,2]);np.add.at(k,(I(p[m,1]),J(p[m,0])),1)
a,b=nd.gaussian_filter(g,1.5),nd.gaussian_filter(k,1.5);gr=np.where(b>.02,a/np.maximum(b,1e-9),np.nan);gr=gr[tuple(nd.distance_transform_edt(np.isnan(gr),return_distances=False,return_indices=True))];ht=p[:,2]-gr[I(p[:,1]),J(p[:,0])]
chm=np.zeros((H,W));mm=(c==1)&(ht<45);np.maximum.at(chm,(I(p[mm,1]),J(p[mm,0])),ht[mm])
def mask(polys,z_=4):
    o=np.zeros((H*z_,W*z_),'u1')
    for q in polys: cv2.fillPoly(o,[np.array([[(v[0]-x0)*z_,(v[1]-y0)*z_] for v in q],'f4').round().astype('i4')],1)
    return o
Z=4;far=lambda o:nd.distance_transform_edt(o==0)/Z;at=lambda f,x,y:f[min(H*Z-1,max(0,int((y-y0)*Z))),min(W*Z-1,max(0,int((x-x0)*Z)))]
house=far(mask([q['o'] for q in d['buildings']]));wm=mask([q['o'] for q in d['areas'] if q['t']=='water']);water=far(wm)-far(1-wm)   # < 0: out on the lake
pave=mask([q['o'] for q in d['areas'] if q['t'] in('paved','parking','plaza')])
for r in d['roads']: cv2.polylines(pave,[np.array([[(v[0]-x0)*Z,(v[1]-y0)*Z] for v in r['p']],'f4').round().astype('i4')],False,1,max(1,int(round(r.get('w',2)*Z))))
walk=far(pave);gy,gx=np.gradient(nd.gaussian_filter(water,8))
def toward(x,y): j,i=min(W*Z-1,max(0,int((x-x0)*Z))),min(H*Z-1,max(0,int((y-y0)*Z)));v=-np.array([gx[i,j],gy[i,j]]);return v/max(np.hypot(*v),1e-6)
BARE=[(-728,-148),(-159,-91),(-296,-237),(-312,-148),(-485,-261),(-797,-92),(-464,-121),(-738,34),(-369,-171),(-773,-79),(-662,-56),(-789,92),(-340,48),(-231,38),(-718,-85),(-797,98),(-666,-53),(-288,-118),(-615,-54)]   # dense twigs that pass for evergreen: bare on the leaf-off aerial
kd=K(p[:,:2]);ROOF=[(-475,-260)]
WOOD=(('woodoak',.32),('woodelm',.56),('woodsycamore',.68),('woodlinden',.80))   # the rest keep their chance kind, so some maples stay among them
def kind(x,y,h):
    if any(np.hypot(x-q[0],y-q[1])<2.2 for q in BARE): return 1,0,99
    ix=np.array(kd.query_ball_point((x,y),2.2));q=ht[ix];f=(n[ix]&15)==1;up=(q>1.5)&(q>.35*h);return (q[f]<1.5).mean() if f.any() else 1,((n[ix]==17)&up).sum()/max(up.sum(),1),up.sum()
key=lambda x,y:(round(x,1),round(y,1));mv={key(*q[:2]):q for q in fx['move']};gone={key(*q[:2]) for q in fx['drop']};T=[]
for t in d['trees']:
    q=key(*t[:2])
    if q in gone or not(x0+5<t[0]<-150 and y0+5<t[1]<y0+H-5): continue
    X,Y=mv[q][2:4] if q in mv else t[:2];T.append((X,Y,t[2]*16,t[3],t[0],t[1],len(t)>4 and bool(t[4])))
tr=K([t[:2] for t in T]);rng=np.random.default_rng(7);near=110
def lean(x,y,h):  # where the trunk stands and how far the crown is carried out over the water, in metres per metre of height
    w=at(water,x,y)
    if h<6 or w>6: return x,y,None
    v=toward(x,y);l=.05+.11*rng.random();need=1.3-w
    if need>0: x,y=x-v[0]*need,y-v[1]*need;l=max(l,min(.42,need/(.62*h)))
    return x,y,[round(float(v[0]*l),3),round(float(v[1]*l),3)]
out={'kind':[],'lean':[],'add':[]};stat=dict(evergreen=0,leaf=0)
for t in T:
    x,y,h,con,ox,oy,named=t
    if at(water,x,y)>near: continue
    gnd,one,cnt=kind(x,y,h);ev=gnd<.25 and one>.33 and h>5 and at(house,x,y)>1
    if not named and ev and not con: out['kind'].append([ox,oy,1]);stat['evergreen']+=1;con=1
    elif not named and con and gnd>.6 and h>=12: out['kind'].append([ox,oy,0]);stat['leaf']+=1;con=0
    if not named and h<8 and np.hypot(x+271,y+161)<16: out['kind'].append([ox,oy,0,'youngmaple']);named=1   # by the door of the Log Chapel, on photographs
    if not named and not con and h>7.5:
        r=rng.random();sp=next((k_ for k_,u in WOOD if r<u),None)
        if sp and at(water,x,y)<75 and at(house,x,y)>12:
            if out['kind'] and out['kind'][-1][:2]==[ox,oy]: out['kind'][-1].append(sp)
            else: out['kind'].append([ox,oy,0,sp])
    if not con:
        X,Y,l=lean(x,y,h)
        if l: out['lean'].append([ox,oy,round(float(X),2),round(float(Y),2),*l])
s=nd.gaussian_filter(chm,1.2);pk=(s==nd.maximum_filter(s,7))&(s>3.5);ys,xs=np.nonzero(pk);tops=sorted(((nd.maximum(chm[max(0,j-1):j+2,max(0,i-1):i+2]),i+x0+.5,j+y0+.5) for j,i in zip(ys,xs)),reverse=True);new=[];why={}
for h,x,y in tops:
    no=None
    if not(x0+8<x<-155 and y0+8<y<y0+H-8) or h<4.5 or h>40 or at(water,x,y)>near: continue
    gap=max(3.6,.2*h)
    if any(np.hypot(x-q[0],y-q[1])<3 for q in ROOF): no='roof'
    elif tr.query((x,y))[0]<gap or any(np.hypot(x-q[0],y-q[1])<gap for q in new): no='crown of its neighbour'
    elif at(house,x,y)<3.2: no='at a house'
    else:
        gnd,one,cnt=kind(x,y,h)
        if cnt<8: no='thin: lamp or wire'
    if no: why[no]=why.get(no,0)+1;continue
    ev=int(gnd<.25 and one>.33);X,Y,l=(x,y,None) if ev else lean(x,y,h)
    if at(walk,X,Y)<.5:
        best=None
        for r in np.arange(.3,2.6,.2):
            for e in np.arange(0,6.28,.26):
                u,v=X+np.cos(e)*r,Y+np.sin(e)*r
                if at(walk,u,v)>=.5 and at(water,u,v)>1.2: best=(u,v);break
            if best: break
        if not best: why['on a walk']=why.get('on a walk',0)+1;continue
        X,Y=best
    r=rng.random();sp='' if ev else ('multistem' if r<.7 else 'crabapple') if h<7.5 else next(k_ for k_,u in (('woodoak',.36),('woodelm',.62),('woodsycamore',.76),('woodlinden',.92),('maple',1.01)) if r<u)
    new.append((X,Y));out['add'].append([round(float(X),1),round(float(Y),1),round(float(h),1),ev,sp]+([l] if l else []))
for q in ((-267.5,-163.0,4.9),(-270.4,-158.4,5.2)): out['add'].append([*q,0,'redbud'])   # the two small ones in the gravel at the corners of the front, on photographs
print(stat,'leaning',len(out['lean']),'added',len(out['add']),'evergreen',sum(q[3] for q in out['add']),'left out',why)
json.dump({'note':"St. Mary's Lake, from the leaf-off LiDAR of 2018 (tools/foliage/laketrees.py). kind: x, y of a surveyed tree, 1 evergreen 0 broadleaf, species. lean: x, y, root x, y, lean east, north per metre of height. add: x, y, height, evergreen, species, lean. Species of the broadleaves are a guess after photographs of the far shore: oak, elm, sycamore, linden, few maples.",**out},open(root+'/data/lake_trees.json','w'),separators=(',',':'))

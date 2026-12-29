# data/quad_trees.json: God Quad and South Quad: trees the campus lacked, those of the wrong kind, crowns too wide or narrow, and things taken for trees.
# usage: quadtrees.py ROOT POINTS.npz PLANTED.json AIR. PLANTED: what stands today, [x, y, height, variant, crown radius, conifer]. AIR: leaf-off aerial in squares <x>_<y>_<metres>.jpg.
# Reads IndianaMap LiDAR (2018 QL2, leaf off, points relative to the campus origin) as lpts.npz { p: x, y, z; c: class; n: return number | number of returns << 4 } and data/campus.json.
# A leaf-off broadleaf lets most first returns through to the ground; an evergreen stops them high in the crown, and nearly all of these are single returns.
import numpy as np,cv2,json,sys
from scipy import ndimage as nd
from scipy.spatial import cKDTree as K
import glob
root,lidar,planted,airdir=sys.argv[1:5];z=np.load(lidar);p,c,n=z['p'],z['c'],z['n'];d=json.load(open(root+'/data/campus.json'))
x0,y0,W,H=-445,-450,665,520;I=lambda a:np.clip((np.asarray(a)-y0).astype(int),0,H-1);J=lambda a:np.clip((np.asarray(a)-x0).astype(int),0,W-1)
g=np.zeros((H,W));k=np.zeros((H,W));m=c==2;np.add.at(g,(I(p[m,1]),J(p[m,0])),p[m,2]);np.add.at(k,(I(p[m,1]),J(p[m,0])),1)
a,b=nd.gaussian_filter(g,1.5),nd.gaussian_filter(k,1.5);gr=np.where(b>.02,a/np.maximum(b,1e-9),np.nan);gr=gr[tuple(nd.distance_transform_edt(np.isnan(gr),return_distances=False,return_indices=True))];ht=p[:,2]-gr[I(p[:,1]),J(p[:,0])]
chm=np.zeros((H,W));mm=(c==1)&(ht<45);np.maximum.at(chm,(I(p[mm,1]),J(p[mm,0])),ht[mm])
def mask(polys,z_=4):
    o=np.zeros((H*z_,W*z_),'u1')
    for q in polys: cv2.fillPoly(o,[np.array([[(v[0]-x0)*z_,(v[1]-y0)*z_] for v in q],'f4').round().astype('i4')],1)
    return o
Z=4;far=lambda o:nd.distance_transform_edt(o==0)/Z;at=lambda f,x,y:f[min(H*Z-1,max(0,int((y-y0)*Z))),min(W*Z-1,max(0,int((x-x0)*Z)))]
house=far(mask([q['o'] for q in d['buildings']]))
pave=mask([q['o'] for q in d['areas'] if q['t'] in('paved','parking','plaza')])
for r in d['roads']: cv2.polylines(pave,[np.array([[(v[0]-x0)*Z,(v[1]-y0)*Z] for v in r['p']],'f4').round().astype('i4')],False,1,max(1,int(round(r.get('w',2)*Z))))
walk=far(pave);kd=K(p[:,:2]);air={}
def colour(x,y):   # green less red, brightness, of 4 m round the point
    for px in (150,300):
        for f in glob.glob(f'{airdir}/*_{px}.jpg'):
            tx,ty=map(int,f.split('/')[-1].split('_')[:2])
            if tx+2<x<tx+px-2 and ty+2<y<ty+px-2:
                if f not in air: air[f]=cv2.imread(f)
                im=air[f];k_=im.shape[0]/px;X,Y=int((x-tx)*k_),int((ty+px-y)*k_);r=int(2*k_);b_,g_,r_=im[Y-r:Y+r,X-r:X+r].reshape(-1,3).mean(0);return g_-r_,.11*b_+.59*g_+.3*r_
    return 0,99
def look(x,y,h):   # share of first returns on the ground, share of single returns in the crown, how many
    ix=np.array(kd.query_ball_point((x,y),2.2))
    if not len(ix): return 1,0,0
    q=ht[ix];f=(n[ix]&15)==1;up=(q>1.5)&(q>.35*h);return (q[f]<1.5).mean() if f.any() else 1,((n[ix]==17)&up).sum()/max(up.sum(),1),up.sum()
def green(x,y,h):
    g_,o_,c_=look(x,y,h);dg,lum=colour(x,y);return h>5 and g_<.25 and o_>.33 and (dg>0 or (dg>-3 and lum<62))
T=json.load(open(planted));T=[t for t in T if x0+6<t[0]<x0+W-10 and y0+10<t[1]<y0+H-10];A=np.array([[t[0],t[1],t[2],t[4]] for t in T]);tr=K(A[:,:2]);rng=np.random.default_rng(11)
HANDS=lambda x,y:(-130<x<-55 and -32<y<60) or x<-430 or (x<-235 and y<-338) or (x>205)            # the Grotto and Corby have their own lists; building site south of the Rockne Memorial
LEAF=[(-23.4,-98.1),(-8.3,-120.2)]              # bare on the aerial
POLE=[(62.5,-309.5)]                             # the flagpole of South Quad, not a tree
out={'kind':[],'width':[],'drop':[],'add':[]};mx=nd.maximum_filter(chm,9);rows=lambda x,y,h:8<h<14 and (-312<y<-278 or -350<y<-326) and -330<x<205
for t in T:
    x,y,h,v,cr,con=t
    if HANDS(x,y): continue
    if any(np.hypot(x-q[0],y-q[1])<2 for q in POLE): out['drop'].append([x,y]);continue
    if h>8 and mx[I(y),J(x)]<.35*h and at(house,x,y)>4: out['drop'].append([x,y]);continue
    if not con and green(x,y,h): out['kind'].append([x,y,1]);con=1
    elif con and any(np.hypot(x-q[0],y-q[1])<2 for q in LEAF): out['kind'].append([x,y,0]);con=0
    elif not con and rows(x,y,h) and rng.random()<.7: out['kind'].append([x,y,0,'maplerow'])
    near=np.sort(np.hypot(A[:,0]-x,A[:,1]-y))[1]
    if h>6 and at(house,x,y)>5:   # a crown that stands free: its outline is the breadth where the canopy falls under a third of the height
        R=[next((r for r in np.arange(1,14,.5) if chm[I(y+np.sin(e)*r),J(x+np.cos(e)*r)]<.33*h and chm[I(y+np.sin(e)*(r+.8)),J(x+np.cos(e)*(r+.8))]<.33*h),14) for e in np.arange(0,6.28,.39)];r=float(np.median(R))+.4
        if near>r*1.5 and r<13 and abs(np.log(r/cr))>.16: out['width'].append([x,y,round(float(np.clip(r/cr,.68,1.4)),2)])
s=nd.gaussian_filter(chm,1.2);pk=(s==nd.maximum_filter(s,7))&(s>3.5);ys,xs=np.nonzero(pk);tops=sorted(((float(chm[max(0,j-1):j+2,max(0,i-1):i+2].max()),i+x0+.5,j+y0+.5) for j,i in zip(ys,xs)),reverse=True);new=[];why={}
def one(x,y,h,X,Y,H_):  # the same crown: no dip between the two tops
    e=np.hypot(X-x,Y-y)
    if e>max(3.6,.42*max(h,H_)): return False
    if e<max(3.6,.2*max(h,H_)): return True
    u=np.linspace(0,1,12);return s[I(y+(Y-y)*u),J(x+(X-x)*u)].min()>.7*min(s[I(y),J(x)],s[I(Y),J(X)])
for h,x,y in tops:
    if not(x0+8<x<205 and y0+12<y<y0+H-12) or h<4.5 or h>36 or HANDS(x,y): continue
    no=None
    if any(one(x,y,h,*A[i,:3]) for i in tr.query_ball_point((x,y),14)) or any(one(x,y,h,*q) for q in new): no='crown of its neighbour'
    elif at(house,x,y)<3.2: no='at a house'
    elif look(x,y,h)[2]<8: no='thin: lamp or wire'
    X,Y=x,y
    if not no and at(walk,X,Y)<.5:
        best=next(((x+np.cos(e)*r,y+np.sin(e)*r) for r in np.arange(.3,2.6,.2) for e in np.arange(0,6.28,.26) if at(walk,x+np.cos(e)*r,y+np.sin(e)*r)>=.5),None)
        if best: X,Y=best
        else: no='on a walk'
    if no: why[no]=why.get(no,0)+1;continue
    ev=int(green(x,y,h));sp='maplerow' if not ev and rows(x,y,h) and rng.random()<.7 else 'multistem' if not ev and h<6 and rng.random()<.5 else ''
    new.append((X,Y,h));out['add'].append([round(float(X),1),round(float(Y),1),round(h,1),ev,sp])
print({k:len(v) for k,v in out.items()},'evergreen among the kinds',sum(q[2] for q in out['kind']),'among the added',sum(q[3] for q in out['add']),'left out',why);print(out['drop'])
json.dump({'note':'God Quad and South Quad, from the leaf-off LiDAR of 2018 and the leaf-off aerial (tools/foliage/quadtrees.py). kind: x, y, 1 evergreen 0 broadleaf, species. width: x, y, crown against what stood there. drop: x, y, no tree in the survey. add: x, y, height, evergreen, species. The maples of the rows on South Quad after photographs, 7 of 10.',**out},open(root+'/data/quad_trees.json','w'),separators=(',',':'))

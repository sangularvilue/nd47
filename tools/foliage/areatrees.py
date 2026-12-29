# data/campus_trees.json: the trees round the other quads and the ways in, put right by the survey as quadtrees.py did for God Quad and South Quad: missing ones, wrong kinds, crowns too wide or narrow, things taken for trees.
# usage: areatrees.py ROOT POINTS.npz PLANTED.json AIR [write]. The inputs are those of quadtrees.py; without "write" it only counts.
# Survey of 2018, aerial leaf-off: where the campus was built over since then (NEWER) nothing is added or taken away.
import numpy as np,cv2,json,sys
from scipy import ndimage as nd
from scipy.spatial import cKDTree as K
import glob
root,lidar,planted,airdir=sys.argv[1:5];z=np.load(lidar);p,c,n=z['p'],z['c'],z['n'];d=json.load(open(root+'/data/campus.json'))
x0,y0,W,H=-445,-1015,1240,1310;I=lambda a:np.clip((np.asarray(a)-y0).astype(int),0,H-1);J=lambda a:np.clip((np.asarray(a)-x0).astype(int),0,W-1)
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
AREAS={'North Quad and Library':lambda x,y:(205<x<620 and -190<y<290) or (40<x<=205 and 62<y<290),'DeBartolo Quad':lambda x,y:100<x<345 and -1000<y<-440,'Stadium and Joyce':lambda x,y:345<=x<785 and -780<y<=-190,'West Quad':lambda x,y:-435<x<-140 and -720<y<-452,'Bookstore and avenue':lambda x,y:-140<=x<=100 and -1000<y<-440}
NEWER=[]                                          # x, y, radius
def area(x,y): return next((k for k,f in AREAS.items() if f(x,y)),None) if not any(np.hypot(x-a,y-b)<r for a,b,r in NEWER) else None
HANDS=lambda x,y:area(x,y) is None
LEAF=[]
# looked at one by one on the aerial, which is younger than the survey: felled since (lawn, new roofs, a building site); no evergreen after all; no tree there (roof edges, lamps, felled)
POLE=[[573.5,-337.5],[714.5,-536.5],[666,-394],[144,-570],[638,-394],[148,-576],[474,-190],[-114,-802],[-114,-454],[-120,-456],[222,158],[-418,-636],[320,148],[-416,-624],[-298,-464],[574,-338],[576,-342],[-334,-460],[-330,-476],[82,-586],[486,162],[-400,-626],[142,-536],[-284,-462],[-292,-474],[506,214],[534,90]]
NOKIND=[[506,214],[534,90],[380,-322],[148,-576],[-418,-636],[388,160],[-416,-624],[-86,-444],[-410,-670],[220,-646]]
NOADD=[[303,-55],[-150,-608],[-79,-974],[424,204],[224,24],[648,-394],[-93,-593],[351,-402],[244,-596],[448,222],[516,-128],[-100,-558],[600,-766],[58,-650],[308,-188],[-124,-706],[110,-562],[-107,-759],[375,-779],[-222,-682],[94,-563],[-26,-838],[96,-576],[116,-570],[260,96],[118,-580],[90,-584],[34,-644],[-6,-848],[236,-586],[82,-574],[-152,-488],[160,198],[60,-668],[192,-838],[50,-470],[484,170],[380,-376],[252,-798],[272,-796],[678,-206],[174,-972],[170,-942],[418,-96],[770,-306],[362,-658],[228,-452],[-66,-866],[-60,-870]]
IN=lambda L,x,y:any(abs(x-q[0])<1.2 and abs(y-q[1])<1.2 for q in L)
out={'kind':[],'width':[],'drop':[],'add':[]};mx=nd.maximum_filter(chm,9);rows=lambda x,y,h:False;chk=[]
for t in T:
    x,y,h,v,cr,con=t
    if HANDS(x,y): continue
    if any(np.hypot(x-q[0],y-q[1])<2 for q in POLE): out['drop'].append([x,y]);continue
    if h>8 and mx[I(y),J(x)]<.35*h and at(house,x,y)>4: out['drop'].append([x,y]);continue
    if not con and green(x,y,h) and not IN(NOKIND,x,y): out['kind'].append([x,y,1]);con=1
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
    if not(x0+8<x<x0+W-8 and y0+12<y<y0+H-12) or h<4.5 or h>36 or HANDS(x,y): continue
    no='no tree on the aerial' if IN(NOADD,x,y) or IN(POLE,x,y) else None
    if no: pass
    elif any(one(x,y,h,*A[i,:3]) for i in tr.query_ball_point((x,y),14)) or any(one(x,y,h,*q) for q in new): no='crown of its neighbour'
    elif at(house,x,y)<3.2: no='at a house'
    elif look(x,y,h)[2]<8: no='thin: lamp or wire'
    X,Y=x,y
    if not no and at(walk,X,Y)<.5:
        best=next(((x+np.cos(e)*r,y+np.sin(e)*r) for r in np.arange(.3,2.6,.2) for e in np.arange(0,6.28,.26) if at(walk,x+np.cos(e)*r,y+np.sin(e)*r)>=.5),None)
        if best: X,Y=map(float,best)
        else: no='on a walk'
    if no: why[no]=why.get(no,0)+1;continue
    ev=int(green(x,y,h));sp='maplerow' if not ev and rows(x,y,h) and rng.random()<.7 else 'multistem' if not ev and h<6 and rng.random()<.5 else ''
    new.append((X,Y,h));out['add'].append([round(float(X),1),round(float(Y),1),round(h,1),ev,sp])
S_=lambda k,q:[t for t in q if area(t[0],t[1])==k];med=lambda v:'%.2f'%np.median(v) if len(v) else '-'
for k in AREAS:
    mine=S_(k,T);t2=K(np.array([[t[1],t[2]] for t in tops]));hit=[(t,tops[i]) for t in mine for d_,i in [t2.query(t[:2])] if d_<3.5]
    print(f"{k}: planted {len(mine)}, survey top within 3.5 m for {len(hit)}, height ours/survey {med([a[2]/b[0] for a,b in hit])}; wrong kind {len(S_(k,out['kind']))}, crown breadth {len(S_(k,out['width']))}, taken away {len(S_(k,out['drop']))}, added {len(S_(k,out['add']))}, {sum(q[3] for q in S_(k,out['add']))} of them evergreen")
print('left out',why);json.dump({'T':T,**out},open('/dev/shm/area.json','w'))
if len(sys.argv)>5: json.dump({'note':'North Quad and Library, DeBartolo Quad, Stadium and Joyce, West Quad, bookstore and the avenue from the Main Gate, from the leaf-off LiDAR of 2018 and the leaf-off aerial (tools/foliage/areatrees.py). Fields as in quad_trees.json.',**out},open(root+'/data/campus_trees.json','w'),separators=(',',':'))

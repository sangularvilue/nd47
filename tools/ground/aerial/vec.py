import json,sys
from cls import *
from skimage import measure
from shapely.geometry import Polygon,Point
from shapely.validation import make_valid
REJ={0,2,4,16,20,22,24,25,37,40,42,43,56,59,60,61,66,72,77,78,85,86,87,91,92,93,96,97,98,100,104,109,111,113,117,119,124,130,150,154,156,158,159,164,165,171,172,175,180,182,185,187,188,191,196,197,198,199,207,209,213,218,219,223,228,229,233,237,238,244,246,250,251,253,258,260,262,269,277,279,283,286,293,294,302,307,309,310,313,314,316,318,320,326,330,331,333,335,338,341,345,348,349,355,356,358,359,362,368,369,378,379,384,386,393,397,399,403,404,69,33 if False else 9999}
g=ours(S+'/out_east/g0.bin'); A=aerial(); z=np.load('cls.npz'); p=z['p'].astype(np.float32); R=z['R']; l=np.load('lab.npy'); c=json.load(open('cand.json'))
F=N.gaussian_filter(A.astype(np.float32),(2,2,0)); L=F.mean(-1); pale=L>150
D=lambda r:np.hypot(*np.ogrid[-r:r+1,-r:r+1])<=r
hard=(g==1)|(g==2); lut=np.zeros(l.max()+1,bool)
for k,o in enumerate(c):
    if k not in REJ: lut[o['i']+1]=True
M=lut[l]
# the promenade between the stadium and the Joyce Center and the square at its south end: all the concrete there as one piece
def box(x0,y0,x1,y1): m=np.zeros_like(M); m[int((y0+1180)*2):int((y1+1180)*2),int((x0+1010)*2):int((x1+1010)*2)]=1; return m
def rings(m,tol=.4,amin=25,hmin=18):
    out=[]; f=N.gaussian_filter(np.pad(m,4).astype(np.float32),1.9); l2,n=N.label(f>.5)
    for q in measure.find_contours(f,.5):
        P=Polygon([((x-4+.5)/2,(y-4+.5)/2) for y,x in q]) if len(q)>8 else None
        if P is None or P.area<min(amin,hmin): continue
        P=P.simplify(tol)
        if not P.is_valid: P=P.buffer(0)
        if P.geom_type!='Polygon': P=max(P.geoms,key=lambda a:a.area)
        q0=q.mean(0); out.append(P)
    out.sort(key=lambda P:-P.area); res=[]
    for P in out:
        r=P.representative_point(); host=[h for h in res if h[0].contains(P)]
        x=int(r.x*2)+4; y=int(r.y*2)+4; inside=f[min(y,f.shape[0]-1),min(x,f.shape[1]-1)]>.5
        if not inside and host:
            if P.area>=hmin: host[-1][1].append(P)
        elif inside and P.area>=amin: res.append((P,[]))
    return res
areas=[]
def add(m,t,x0,y0,**k):
    for P,H in rings(m,**k):
        pt=lambda Q:[[round(x+x0,1),round(y+y0,1)] for x,y in list(Q.exterior.coords)[:-1]]
        areas.append(dict(t=t,a=round(P.area-sum(h.area for h in H)),o=pt(P),hl=[pt(h) for h in H]))
ah=(p>.55)&(L>62)
prom=(ah&(L>146)|((g==1)&(L>146)))&box(478,-690,602,-385); prom=N.binary_opening(N.binary_closing(prom,D(4)),D(3))
near=N.binary_dilation(M&box(478,-690,602,-385),iterations=4); l2,n=N.label(prom); hit=np.unique(l2[near&(l2>0)]); prom=np.isin(l2,hit); prom=N.binary_closing(prom|(M&box(540,-640,612,-388)),D(5))&(g!=5)&(p>.3)
add(prom,'plaza',478-478-1010,-1180,amin=40)
M2=M&~N.binary_dilation(prom,iterations=1); l3,n=N.label(M2); ob=N.find_objects(l3)
for i in range(n):
    s=ob[i]; y0=max(0,s[0].start-14); x0=max(0,s[1].start-14); w=(slice(y0,s[0].stop+14),slice(x0,s[1].stop+14)); m=l3[w]==i+1
    if m.sum()<100: continue
    pal=N.binary_opening(m&(N.uniform_filter(pale[w].astype(np.float32),9)>.5),D(2)); f=(m&pale[w]).sum()/m.sum(); dark=m&~pal
    if pal.sum()<480 and f<.55 or f<.25: pal=np.zeros_like(m); dark=m
    elif dark.sum()<400 or f>.55: dark=np.zeros_like(m); pal=m
    for q,t,own in ((pal,'plaza',g[w]==1),(dark,'asphalt',g[w]==2)):
        if q.sum()<60: continue
        # tuck it under what is paved already beside it, so that no thread of grass is left
        tuck=N.binary_dilation(q,D(4))&(hard[w]|m)&(g[w]!=5); q2=N.binary_closing(N.binary_opening(q|tuck,D(1)),D(3))&(g[w]!=5)
        add(q2,t,x0/2-1010,y0/2-1180)
for a in areas:
    if a['t']=='plaza' and (a['a']<220): a['t']='paved'
# islands of lawn or bark inside the lots that ours pave over
a0=np.where(p<.3,1,0)*(L>40)*(g==2); a0=N.binary_opening(a0,D(3)); lots=[(i,Polygon(q['o'])) for i,q in enumerate(json.load(open('g0.bin.json'))['areas']) if q['t']=='parking' and len(q['o'])>3]; holes=[]
for P,H in rings(a0,tol=.35,amin=45,hmin=999):
    Q=Polygon([(x-1010,y-1180) for x,y in P.exterior.coords]); h=[i for i,q in lots if q.buffer(0).contains(Q)]
    if h: holes.append([[round(x,1),round(y,1)] for x,y in list(Q.exterior.coords)[:-1]]); print('island',round(Q.area),[round(v) for v in Q.centroid.coords[0]])
json.dump(dict(areas=areas,holes=holes),open('patch.json','w'),separators=(',',':'))
print(len(areas),{t:(sum(a['t']==t for a in areas),sum(a['a'] for a in areas if a['t']==t)) for t in('plaza','paved','asphalt')},'points',sum(len(a['o'])+sum(map(len,a['hl'])) for a in areas),len(holes))
C=dict(plaza=(255,60,60),paved=(255,160,0),asphalt=(60,120,255)); im=Image.fromarray(aerial()[::-1]); dr=ImageDraw.Draw(im); T=lambda o:[((x+1010)*2,(720-y)*2) for x,y in o]
for a in areas:
    for o in [a['o']]+a['hl']: dr.line(T(o)+T(o)[:1],fill=C[a['t']],width=3)
for o in holes: dr.line(T(o)+T(o)[:1],fill=(0,255,0),width=3)
im.save('vec.png')

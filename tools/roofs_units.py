"""Rooftop plant: compact, flat-topped things the 2017 USGS lidar shows standing on the fitted flat roofs.

  python tools/roofs_units.py points.pkl data/campus.json assets/roofs/units.json
(campus.json with the three student-centre blocks settled first, see settle() in src/extras/crossroads/table.js)
points.pkl: {building index: array [x, y, height above b['g'], ...]} of non-ground returns, as used by tools/roof_features.py.
Output per building id: [x, y, size along, size across, turn, roof height, height above roof].
"""
import json,math,pickle,sys
import numpy as np
from scipy import ndimage
B=pickle.load(open(sys.argv[1],'rb'));c=json.load(open(sys.argv[2]))
out={};cell=.5
for i,q in B.items():
  b=c['buildings'][i]
  if not b.get('m') or b.get('k')==1: continue
  rows=[];cs,sn=math.cos(b['ax']),math.sin(b['ax']);x,y,z=q[:,0],q[:,1],q[:,2]
  for wi,m in enumerate(b['m']):
    if m[6]: continue
    cx,cy,hu,hv,turn,e=m[:6];u=(-sn,cs) if turn else (cs,sn);v=(-u[1],u[0])
    a=(x-cx)*u[0]+(y-cy)*u[1];d=(x-cx)*v[0]+(y-cy)*v[1];ok=(abs(a)<hu-.7)&(abs(d)<hv-.7)
    for wj,o in enumerate(b['m']):   # not under a taller wing
      if wj==wi or o[5]+o[7]<e+.4: continue
      ou=(-sn,cs) if o[4] else (cs,sn);oa=abs((x-o[0])*ou[0]+(y-o[1])*ou[1]);od=abs(-(x-o[0])*ou[1]+(y-o[1])*ou[0]);ok&=~((oa<o[2]+.8)&(od<o[3]+.8))
    if ok.sum()<60: continue
    a,d,Z=a[ok],d[ok],z[ok];r=Z-np.median(Z)   # roof plane = median return
    I=((a+hu)/cell).astype(int);J=((d+hv)/cell).astype(int);w,h=I.max()+1,J.max()+1
    hi=np.full((w,h),-9.);np.maximum.at(hi,(I,J),r);n=np.zeros((w,h));np.add.at(n,(I,J),1)
    up=(n>0)&(hi>.7)&(hi<6);up=ndimage.binary_closing(up,np.ones((2,2)));lab,k=ndimage.label(up,np.ones((3,3)))
    for g in range(1,k+1):
      s=(lab[I,J]==g)&(r>.5)
      if s.sum()<8: continue
      a0,a1=np.percentile(a[s],[3,97]);d0,d1=np.percentile(d[s],[3,97]);sa,sd=a1-a0+.3,d1-d0+.3;top=np.percentile(r[s],85);area=sa*sd
      if min(sa,sd)<.9 or area>220 or max(sa,sd)/min(sa,sd)>9: continue
      box=(a>a0)&(a<a1)&(d>d0)&(d<d1);fill=(r[box]>.5).mean();spread=np.percentile(r[s],85)-np.percentile(r[s],35)
      if fill<.62 or spread>.75: continue    # ragged = foliage or an antenna
      # it has to stand on the roof that is drawn: the returns round it lie at the fitted height, its top well above. Else it is another roof level, or a yard where the building came after the survey
      ring=(a>a0-2)&(a<a1+2)&(d>d0-2)&(d<d1+2)&~((a>a0-.5)&(a<a1+.5)&(d>d0-.5)&(d<d1+.5));ht=np.percentile(Z[s],85)-e
      if min(sa,sd)<1.5 and (hu-max(abs(a0),abs(a1))<1.3 and sa<sd or hv-max(abs(d0),abs(d1))<1.3 and sd<sa): continue   # a strip along the edge is the parapet
      if ring.sum()<5 or abs(np.median(Z[ring])-e)>.8 or ht<.6: continue
      al,ac=(a0+a1)/2,(d0+d1)/2
      rows.append([round(cx+u[0]*al+v[0]*ac,2),round(cy+u[1]*al+v[1]*ac,2),round(sa,2),round(sd,2),turn,round(e,2),round(float(ht),2)])
  if rows: out[b['id']]=rows
# tidy: plain numbers, drop repeats and anything that is really an unmodelled storey
fin={}
for k,r in out.items():
  keep=[]
  for q in sorted(r,key=lambda q:-q[2]*q[3]):
    q=[round(float(v),2) for v in q]
    if q[6]>4.2 or q[5]<2.9 or any(math.hypot(q[0]-p[0],q[1]-p[1])<max(1.2,.5*(min(p[2],p[3])+min(q[2],q[3]))) for p in keep): continue
    keep.append(q)
  if keep: fin[k]=keep
json.dump(fin,open(sys.argv[3],'w'),separators=(',',':'));print(len(fin),'roofs',sum(map(len,fin.values())),'units')

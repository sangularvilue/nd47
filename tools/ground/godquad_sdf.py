import json,sys,numpy as np
from PIL import Image,ImageDraw
from scipy.ndimage import distance_transform_edt as edt, binary_closing
T=json.load(open('/tmp/godquad_tri.json'))
X0,Y0=-1010,-1180
bb=[1e9,1e9,-1e9,-1e9]
for m in T:
  t=np.array(m['t'],float).reshape(-1,4); bb=[min(bb[0],t[:,0].min()),min(bb[1],(-t[:,2]).min()),max(bb[2],t[:,0].max()),max(bb[3],(-t[:,2]).max())]
x0,y0=[int(np.floor((v-o)-3))+o for v,o in ((bb[0],X0),(bb[1],Y0))];x1,y1=[int(np.ceil(v+3)) for v in bb[2:]]
K=8;W,H=(x1-x0)*K,(y1-y0)*K;print(bb,x0,y0,x1,y1,W,H)
ch={'conc':0,'asphalt':1}
M=[Image.new('L',(W,H)) for _ in range(3)];D=[ImageDraw.Draw(q) for q in M]
for m in T:
  if m['c']=='plain':continue
  d=D[ch.get(m['c'],2)];t=np.array(m['t'],float).reshape(-1,3,4)
  for a in t:
    d.polygon([((p[0]-x0)*K,(-p[2]-y0)*K) for p in a],fill=255)
out=[]
for i,q in enumerate(M):
  a=np.asarray(q)>0; a=binary_closing(np.pad(a,4),iterations=2)[4:-4,4:-4]
  sd=(edt(~a)-edt(a))/K
  # texel centres at 0.5 m
  c=(sd[1::4,1::4]+sd[2::4,1::4]+sd[1::4,2::4]+sd[2::4,2::4])/4
  out.append(np.clip(.5-c/4,0,1)*255+.5);print(a.mean())
im=np.dstack(out).astype(np.uint8);print(im.shape)
Image.fromarray(im).save(sys.argv[1])

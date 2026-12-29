import numpy as np,json,os
from PIL import Image,ImageDraw
from scipy import ndimage as N
from cls import *
g=ours(S+'/out_east/g0.bin'); A=aerial(); z=np.load('cls.npz'); p,R=z['p'].astype(np.float32),z['R']; F=N.gaussian_filter(A.astype(np.float32),(1.5,1.5,0)); L=F.mean(-1)
hard=(g==1)|(g==2); ex=(g>=4)|~R
D=lambda r:np.hypot(*np.ogrid[-r:r+1,-r:r+1])<=r
ah=(p>.6)&(L>62)&~N.binary_dilation(ex&R,iterations=2)&R
bad=N.binary_opening(ah&~hard,D(2)); bad=N.binary_closing(bad,D(5))&~hard&~ex&(p>.35); bad=N.binary_opening(bad,D(2))
l,n=N.label(bad); s=N.sum_labels(np.ones_like(l),l,range(1,n+1))/4; ob=N.find_objects(l); keep=[i for i in np.argsort(-s) if s[i]>=60]
print(n,len(keep),sum(s[i] for i in keep)); out=[]
for i in keep:
    m=l[ob[i]]==i+1; y,x=ob[i]; c=N.center_of_mass(m); f=F[ob[i]][m]; med=np.median(f,0)
    out.append(dict(i=int(i),a=round(float(s[i])),x=round((c[1]+x.start)/2-1010),y=round((c[0]+y.start)/2-1180),bx=[x.start/2-1010,y.start/2-1180,x.stop/2-1010,y.stop/2-1180],rgb=[int(v) for v in med]))
np.save('lab.npy',l.astype(np.int32)); json.dump(out,open('cand.json','w'))
for k,o in enumerate(out): print(k,o['a'],o['x'],o['y'],'%dx%d'%(o['bx'][2]-o['bx'][0],o['bx'][3]-o['bx'][1]),*o['rgb'],end=' | ' if k%3<2 else '\n')

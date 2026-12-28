# The brush map of src/lakeshore.data.js, from tiles of the leaf-off aerial (CC0) in air/, 10 pixels to the metre, named <x>_<y>_150.jpg by their south-west corner.
import cv2,numpy as np,json
import sys; P=sys.argv[1]  # data/campus.json
d=json.load(open(P)); L=[a for a in d['areas'] if a['t']=='water' and 'Lake' in (a.get('n') or '')]
C=3; X0,Y0,X1,Y1=-840,-240,220,560; W=(X1-X0)//C;H=(Y1-Y0)//C; k=2 # px per m*? 
def rings(a): return [a['o']]+(a.get('hl') or [])
sd=np.full((H,W),99.,np.float32); xs=X0+(np.arange(W)+.5)*C; ys=Y0+(np.arange(H)+.5)*C; GX,GY=np.meshgrid(xs,ys); ins=np.zeros((H,W),bool)
for a in L:
    m=np.zeros((H,W),bool)
    for r in rings(a):
        for i in range(len(r)):
            ax,ay=r[i-1];bx,by=r[i];ex,ey=bx-ax,by-ay;t=np.clip(((GX-ax)*ex+(GY-ay)*ey)/(ex*ex+ey*ey+1e-9),0,1);sd=np.minimum(sd,np.hypot(GX-ax-ex*t,GY-ay-ey*t))
            if abs(ey)>1e-9: m^=((ay>GY)!=(by>GY))&(GX<ax+(GY-ay)*ex/ey)
    ins|=m
road=np.full((H,W),99.,np.float32)
for r in d['roads']:
    for a,b in zip(r['p'],r['p'][1:]):
        if max(a[0],b[0])<X0 or min(a[0],b[0])>X1 or max(a[1],b[1])<Y0 or min(a[1],b[1])>Y1: continue
        ex,ey=b[0]-a[0],b[1]-a[1];t=np.clip(((GX-a[0])*ex+(GY-a[1])*ey)/(ex*ex+ey*ey+1e-9),0,1);road=np.minimum(road,np.hypot(GX-a[0]-ex*t,GY-a[1]-ey*t)-r['w']/2)
out=np.zeros((H,W),np.uint8); tiles={}
for j in range(H):
    for i in range(W):
        if ins[j,i] and sd[j,i]>1.5 or sd[j,i]>20: continue
        x,y=xs[i],ys[j]; ti,tj=int(x//150)*150,int(y//150)*150
        if (ti,tj) not in tiles: tiles[ti,tj]=cv2.imread(f'air/{ti}_{tj}_150.jpg')
        im=tiles[ti,tj]
        if im is None: continue
        u,v=int((x-ti)*10),1500-int((y-tj)*10); c=im[max(0,v-20):v+20,max(0,u-20):u+20].astype(np.float32); R,G,B=c[...,2],c[...,1],c[...,0]; lum=(R+G+B)/3
        green=((G>R*1.03)&(G>B*1.03)).mean(); st=lum.std(); bright=(lum>150).mean(); q=(1-green)*min(1,st/22)*(1-min(1,bright*2.2)); out[j,i]=0 if q<.3 else 1 if q<.5 else 2 if q<.7 else 3
np.savez('brush.npz', out=out)

# ---- lawn.py: takes the lawns out again. naip_rgb.jpg: USGSNAIPPlus, x -840..220, y -240..560 at 2 pixels to the metre
import cv2,numpy as np
z=np.load('brush.npz');out=z['out'].copy();H,W=out.shape;a=cv2.imread('naip_rgb.jpg').astype(np.float32);T={}
R=np.full((H,W),np.nan,np.float32);S=R.copy();NL=R.copy();NS=R.copy()
for j in range(H):
  for i in range(W):
    if z['sd'][j,i]>20 or (z['ins'][j,i] and z['sd'][j,i]>1.5): continue
    x,y=-840+3*i+1.5,-240+3*j+1.5;k=(int(x//150)*150,int(y//150)*150);t=T.setdefault(k,cv2.imread(f'air/{k[0]}_{k[1]}_150.jpg'))
    if t is None: continue
    u,v=int((x-k[0])*10),1500-int((y-k[1])*10);c=t[max(0,v-22):v+22,max(0,u-22):u+22].astype(np.float32).reshape(-1,3)
    land=c[(c[:,2]>c[:,1]*1.0)|(c.mean(1)>75)]
    if len(land)<300: continue
    R[j,i]=np.percentile(land[:,2],50);S[j,i]=np.percentile(land.mean(1),25)
    u,v=int((x+840)*2),int((560-y)*2);s=a[v-3:v+3,u-3:u+3].mean(2);NL[j,i]=s.mean();NS[j,i]=s.std()
def sm(m):
  k=np.isfinite(m).astype(np.float32);q=np.nan_to_num(m);g=lambda v:cv2.blur(v,(3,3));return g(q)/np.maximum(g(k),1e-3)
r,s=sm(R),sm(S);nl,ns=sm(NL),sm(NS)
lawn=((s>72)&(r>88))|((nl>108)&(ns<8)&(s>60)); lawn&=np.isfinite(R)
lawn=cv2.morphologyEx(lawn.astype(np.uint8),cv2.MORPH_OPEN,np.ones((2,2),np.uint8)); lawn=cv2.morphologyEx(lawn,cv2.MORPH_CLOSE,np.ones((3,3),np.uint8)).astype(bool)&np.isfinite(R)
new=np.where(lawn,0,out); np.savez('brush2.npz',out=new,lawn=lawn)
print([(out==n).sum() for n in range(4)],[(new==n).sum() for n in range(4)],lawn.sum())
# by hand: x -446..-385, y 5..60 (round the lake start) is lawn: smooth ground under single trees

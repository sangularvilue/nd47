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

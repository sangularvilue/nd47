# 4/4  Hold the result to the photo, trace the stones, measure their grain, write the textures. Run from the working folder; argument: path to assets/tex/
import cv2,numpy as np,time
from scipy import ndimage as nd
from skimage.segmentation import watershed
from skimage.measure import regionprops
t=time.time();S=cv2.imread('SR.png').astype(np.float32);F=cv2.imread('F.png').astype(np.float32);H,W=S.shape[:2];h,w=F.shape[:2];B=lambda x,s:cv2.GaussianBlur(x,(0,0),s)
s=cv2.resize(S,(w,h),interpolation=cv2.INTER_AREA)
# 1. never leave the photograph: low-frequency colour is the photo's; where detail drifts far, fall back to the photo
s8,f8=B(s,7),B(F,7);d=abs(s8-f8).max(2);bad=B(cv2.dilate((d>20).astype(np.float32),np.ones((9,9))),6);print('drift>20 share',(d>20).mean(),'med',np.median(d))
soft=cv2.bilateralFilter(F,9,40,4);fix=cv2.resize(f8-s8,(W,H),interpolation=cv2.INTER_LINEAR);b=cv2.resize(bad,(W,H))[...,None].clip(0,1);S=(S+fix)*(1-b)+cv2.resize(soft,(W,H),interpolation=cv2.INTER_CUBIC)*b
# 2. lens colour fringes: chroma follows its neighbourhood, luminance keeps the edge
L=cv2.cvtColor((S/255).clip(0,1),cv2.COLOR_BGR2LAB);sm=cv2.resize(L,(w,h),interpolation=cv2.INTER_AREA);ch=np.dstack([cv2.medianBlur(sm[...,i],5) for i in(1,2)]);ch=np.dstack([cv2.medianBlur(ch[...,i],5) for i in(0,1)]);ch=cv2.resize(ch,(W,H));C0,C1=np.hypot(L[...,1],L[...,2]),np.hypot(ch[...,0],ch[...,1]);k=np.clip((C0-C1-4)/8,0,1)*(np.hypot(L[...,1]-ch[...,0],L[...,2]-ch[...,1])>5);k=B(k.astype(np.float32),1)[...,None];L[...,1:]=L[...,1:]*(1-k)+ch*k
S=cv2.cvtColor(L,cv2.COLOR_LAB2BGR).clip(0,1);cv2.imwrite('S2.png',(S*255).astype(np.uint8));print('clean',time.time()-t)
# 3. the stones: watershed on the clean picture, joints as ridges
q=cv2.resize(S,(w,h),interpolation=cv2.INTER_AREA);l=cv2.cvtColor(q,cv2.COLOR_BGR2LAB);g=0
for c,a in((0,1),(1,1.3),(2,1)): x=B(l[...,c],1.0);g=g+a*(cv2.Sobel(x,5,1,0,scale=.125)**2+cv2.Sobel(x,5,0,1,scale=.125)**2)
g=np.sqrt(g);flat=g<1.1;flat=cv2.erode(flat.astype(np.uint8),np.ones((3,3)));lab,n=nd.label(flat);ar=np.bincount(lab.ravel());keep=ar>=14;keep[0]=False;rm=np.cumsum(keep)*keep;mk=rm[lab];Z=watershed(g,mk);n=int(Z.max());print('stones',n,time.time()-t);np.save('Z.npy',Z.astype(np.int32))
A=np.bincount(Z.ravel(),minlength=n+1).clip(1);mean=lambda x:np.bincount(Z.ravel(),x.ravel(),n+1)/A
# grain measured in the photograph inside each stone
D=cv2.cvtColor(cv2.imread('D.png').astype(np.float32)/255,cv2.COLOR_BGR2LAB)[...,0];r=abs(D-B(D,3));dd=cv2.distanceTransform((nd.maximum_filter(Z,3)==nd.minimum_filter(Z,3)).astype(np.uint8),2,5);inner=(dd>5);cn=np.bincount(Z.ravel(),inner.ravel(),n+1).clip(1);gr=np.bincount(Z.ravel(),(r*inner).ravel(),n+1)/cn;big=np.clip((cn-150)/900,0,1);gr=np.where(cn>150,gr,2)*big+2*(1-big);print('grain pct',np.percentile(gr,[10,50,90]))
Lm,am,bm=mean(l[...,0]),mean(l[...,1]),mean(l[...,2]);rg=np.random.default_rng(1964);hs=rg.integers(0,256,n+1)
gs=np.clip((gr-1.6)/5.5,0.06,1);gs=np.where(Lm>84,np.minimum(gs,.12),gs);gs=np.where((Lm>70)&(A<9000),np.minimum(gs,.25),gs);sp=np.where((am<-4)&(bm>-1)&(rg.random(n+1)<.7),2,np.where(gr>4.2,1,0))   # 0 fine, 1 coarse crystals, 2 the green, faintly clouded stones
po=np.clip(.16+.32*rg.random(n+1)**1.6,0,.63)
data=np.zeros((h,w,3),np.uint8);data[...,2]=hs[Z];data[...,1]=(gs*255)[Z];data[...,0]=(sp*64+po*100)[Z]  # B(gr) file order -> R hash, G grain, B species*64+polish
# speckled stones: the network draws scribbles there; where the photo's texture has no direction, use the stone's own colour
D1=B(D,1.0);gx,gy=cv2.Sobel(D1,5,1,0),cv2.Sobel(D1,5,0,1);jx,jy,jz=B(gx*gx,6),B(gy*gy,6),B(gx*gy,6);co=np.sqrt((jx-jy)**2+4*jz**2)/(jx+jy+1e-3)
tx=np.clip((gr-3.6)/2.2,0,1);md=np.zeros((n+1,3),np.float32)
for c in range(3): md[:,c]=nd.median(q[...,c],Z,np.arange(n+1))
dist=np.clip(cv2.distanceTransform((nd.maximum_filter(Z,3)==nd.minimum_filter(Z,3)).astype(np.uint8),2,3)/3-.7,0,1)
far=np.exp(-(np.sqrt(((B(q,5)-md[Z])**2).sum(2))/.09)**2)
wt=B((tx[Z]*dist*far*np.clip((.62-co)/.25,0,1)*(A[Z]>120)).astype(np.float32),1.2)*np.minimum(1,dist*2);print('flattened share',wt.mean());W4=cv2.resize(wt.astype(np.float32),(W,H))[...,None];S=S*(1-W4)+cv2.resize(md[Z],(W,H),interpolation=cv2.INTER_LINEAR)*W4;q=cv2.resize(S,(w,h),interpolation=cv2.INTER_AREA)
# 4. gilding
hv=cv2.cvtColor(B(q,1.2),cv2.COLOR_BGR2HSV);hu,sa,va=hv[...,0],hv[...,1]*255,hv[...,2]*255;k=w/889;yy,xx=np.mgrid[0:h,0:w];X=xx/k+43;Y=yy/k+2;rr=np.hypot(xx/k-442,yy/k-158);G=(rr>108)&(rr<128)&(hu>33)&(hu<62)&(sa>50)
for x0,x1,y0,y1 in((82,170,1058,1335),(505,642,1310,1560),(440,642,1430,1735),(730,785,1325,1365),(775,865,1375,1525)): G|=(X>x0)&(X<x1)&(Y>y0)&(Y<y1)&(hu>36)&(hu<68)&(sa>36)&(va>(178 if y0==1430 else 150))
G=B(cv2.medianBlur((G*255).astype(np.uint8),7),1.2)
al=lambda s:np.where(s<=.04045,s/12.92,((s+.055)/1.055)**2.4);en=lambda x:np.where(x<=.0031308,x*12.92,1.055*x**(1/2.4)-.055)
O=(en(.72*al(S)**.92).clip(0,1)*255+.5).astype(np.uint8)
import sys;T=sys.argv[1].rstrip('/')+'/'
wq=lambda p,i,q:cv2.imwrite(T+p,i,[cv2.IMWRITE_WEBP_QUALITY,q])
wq('word_of_life.webp',O,86);wq('512/word_of_life.webp',cv2.resize(O,(w,h),interpolation=cv2.INTER_AREA),84)
cv2.imwrite(T+'word_of_life_stones.png',data,[cv2.IMWRITE_PNG_COMPRESSION,9]);cv2.imwrite(T+'512/word_of_life_stones.png',data[::2,::2],[cv2.IMWRITE_PNG_COMPRESSION,9])
cv2.imwrite(T+'word_of_life_gold.jpg',cv2.resize(G,(1024,1989)),[1,88]);cv2.imwrite(T+'512/word_of_life_gold.jpg',cv2.resize(G,(512,994)),[1,88])
# 5. granite sheet, 1.5 m, tileable: R fine salt-and-pepper, G coarse crystals, B clouded marble
def sheet(M):
  r=np.random.default_rng(7);gf=lambda s,x=None:nd.gaussian_filter(r.standard_normal((M,M)) if x is None else x,s,mode='wrap');nz=lambda x:(x-x.mean())/x.std()
  u=M/1024;a=nz(gf(.8*u));f=.5+.11*a+.10*nz(gf(1.7*u));f-=.32*(nz(gf(1.5*u))>1.75)
  N=int(M*M/(46*u*u));p=r.integers(0,M,(N,2));sd=np.zeros((M,M),int);sd[p[:,0],p[:,1]]=np.arange(1,N+1);big=np.tile(sd,(3,3))[M-64:2*M+64,M-64:2*M+64];ix=nd.distance_transform_edt(big==0,return_distances=False,return_indices=True);v=big[ix[0],ix[1]][64:-64,64:-64];val=r.choice([.13,.3,.48,.56,.66,.82],N+1,p=[.09,.1,.25,.28,.2,.08]);c=gf(.55*u,val[v]);c+=.05*nz(gf(1*u))
  m=.5+.05*nz(gf(38*u))+.05*nz(gf(9*u))+.05*nz(gf(2.5*u))+.06*a
  return (np.dstack([m,c,f]).clip(0,1)*255).astype(np.uint8)
wq('granite.webp',sheet(1024),90);wq('512/granite.webp',sheet(512),88)
import os
for p in('word_of_life.webp','word_of_life_stones.png','word_of_life_gold.jpg','granite.webp'): print(p,[os.path.getsize(T+x+p)//1024 for x in('','512/')])


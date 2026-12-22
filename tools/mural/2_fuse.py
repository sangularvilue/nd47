# 2/4  Fuse the two photographs where they agree.
import cv2,numpy as np
S='';D=cv2.imread(S+'D.png').astype(np.float32);N=cv2.imread(S+'N.png').astype(np.float32);v=(cv2.imread(S+'V.png',0)>250).astype(np.uint8);v[:14]=0
v=cv2.GaussianBlur(cv2.erode(v,np.ones((31,31))).astype(np.float32),(0,0),12)[...,None]
B=lambda x,s:cv2.GaussianBlur(x,(0,0),s)
D=cv2.cvtColor(D/255,cv2.COLOR_BGR2LAB);N=cv2.cvtColor(N/255,cv2.COLOR_BGR2LAB)
# refine alignment locally at fine scale
g=lambda x:cv2.createCLAHE(2,(16,16)).apply((B(x[...,0],1.2)*2.55).clip(0,255).astype(np.uint8))
F=cv2.DISOpticalFlow_create(1).calc(g(D),g(N),None);F=np.clip(F,-5,5);F=B(np.dstack([cv2.medianBlur(F[...,i],5) for i in(0,1)]),14);H,W=D.shape[:2];yy,xx=np.mgrid[0:H,0:W].astype(np.float32);N=cv2.remap(N,xx+F[...,0],yy+F[...,1],cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE)
s=16;mD,mN=B(D,s),B(N,s);sd=lambda x,m:np.sqrt(np.maximum(B(x*x,s)-m*m,0))+.6
r=np.clip(sd(D,mD)/sd(N,mN),.3,2.2);T=mD+(N-mN)*r
agree=np.exp(-((B(T,1.5)-B(D,1.5))**2).sum(2,keepdims=True)/2/9.**2)   # trust the second photo only where it says the same thing
w=.55*v*agree;O=D*(1-w)+T*w
O[...,1:]=O[...,1:]*.35+B(O[...,1:],1.6)*.65
o=(cv2.cvtColor(O.astype(np.float32),cv2.COLOR_LAB2BGR).clip(0,1)*255).astype(np.uint8);cv2.imwrite('F.png',o);print(w.mean())

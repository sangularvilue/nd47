# 1/4  Register the night photo (sharp joints) to the daylight photo (true colour) on the mural rectangle.
# Inputs in the working folder: day.jpg, night.jpg (see README credits). Needs numpy, opencv, scipy, scikit-image.
import cv2,numpy as np
W,H=2048,3978
d=cv2.imread('day.jpg');Q=np.float32([[44,2],[932,2],[929,1841],[42,1841]]);R=np.float32([[0,0],[W,0],[W,H],[0,H]])
D=cv2.warpPerspective(d,cv2.getPerspectiveTransform(Q,R),(W,H),flags=cv2.INTER_LANCZOS4)
n=cv2.imread('night.jpg');cl=cv2.createCLAHE(3,(8,8));g=lambda i:cl.apply(cv2.cvtColor(i,cv2.COLOR_BGR2GRAY))
s=cv2.SIFT_create(12000);Ds=cv2.resize(D,None,fx=.5,fy=.5,interpolation=cv2.INTER_AREA);k1,f1=s.detectAndCompute(g(n),None);k2,f2=s.detectAndCompute(g(Ds),None)
m=[a for a,b in cv2.BFMatcher().knnMatch(f1,f2,k=2) if a.distance<.75*b.distance];print(len(m))
A=np.float32([k1[a.queryIdx].pt for a in m]);B=np.float32([k2[a.trainIdx].pt for a in m])*2
M,ok=cv2.findHomography(A,B,cv2.USAC_MAGSAC,8);print('inl',ok.sum(),M)
N=cv2.warpPerspective(n,M,(W,H),flags=cv2.INTER_LANCZOS4);V=cv2.warpPerspective(np.full(n.shape[:2],255,np.uint8),M,(W,H))
# residual lens curvature: smooth flow day->night
fl=cv2.DISOpticalFlow_create(2);S=.5;a=cv2.GaussianBlur(cv2.resize(g(N),None,fx=S,fy=S),(0,0),1.5);b=cv2.GaussianBlur(cv2.resize(g(D),None,fx=S,fy=S),(0,0),1.5)
F=fl.calc(b,a,None);F=np.dstack([cv2.medianBlur(F[...,i].astype(np.float32),5) for i in(0,1)]);F=cv2.resize(F,(W,H))/S;v=V>250;v[3270:]=0;w=v.astype(np.float32);F=np.clip(F,-9,9)*w[...,None];bw=cv2.GaussianBlur(w,(0,0),45)+1e-4;F=cv2.GaussianBlur(F,(0,0),45)/bw[...,None]
print('flow px abs med/95',np.median(abs(F[v])),np.percentile(abs(F[v]),95))
yy,xx=np.mgrid[0:H,0:W].astype(np.float32);N=cv2.remap(N,xx+F[...,0],yy+F[...,1],cv2.INTER_LANCZOS4);V=cv2.remap(V,xx+F[...,0],yy+F[...,1],cv2.INTER_LINEAR)
V[3300:]=0;cv2.imwrite('N.png',N);cv2.imwrite('D.png',D);cv2.imwrite('V.png',V);print('bottom row covered',np.where(V.min(1)>250)[0][[0,-1]])

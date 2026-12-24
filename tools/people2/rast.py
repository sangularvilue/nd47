import numpy as np
def uvraster(uv,T,tile,S,flip=False):
    """per texel: triangle id and barycentrics. T: tri uv indices"""
    P=uv[T]-np.array([tile,0]); P=P*S-.5; tid=-np.ones((S,S),np.int32); bc=np.zeros((S,S,3),np.float32)
    ok=(P[...,0].max(1)>=0)&(P[...,0].min(1)<S)&(P[...,1].max(1)>=0)&(P[...,1].min(1)<S)
    for t in np.where(ok)[0]:
        a,b,c=P[t]; x0=max(0,int(np.floor(min(a[0],b[0],c[0])))); x1=min(S-1,int(np.ceil(max(a[0],b[0],c[0])))); y0=max(0,int(np.floor(min(a[1],b[1],c[1])))); y1=min(S-1,int(np.ceil(max(a[1],b[1],c[1]))))
        d=(b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1])
        if abs(d)<1e-12 or x1<x0 or y1<y0: continue
        X,Y=np.meshgrid(np.arange(x0,x1+1),np.arange(y0,y1+1)); w1=((X-a[0])*(c[1]-a[1])-(c[0]-a[0])*(Y-a[1]))/d; w2=((b[0]-a[0])*(Y-a[1])-(X-a[0])*(b[1]-a[1]))/d; w0=1-w1-w2
        m=(w0>-.02)&(w1>-.02)&(w2>-.02)
        if m.any(): tid[Y[m],X[m]]=t; bc[Y[m],X[m]]=np.stack([w0[m],w1[m],w2[m]],1)
    return tid,bc
def tris(F,T=None):
    q=F[:,3]>=0; a=np.concatenate([F[:,[0,1,2]],F[q][:,[0,2,3]]]); 
    return a if T is None else (a,np.concatenate([T[:,[0,1,2]],T[q][:,[0,2,3]]]))
def sample(im,uv):
    h,w=im.shape[:2]; x=np.clip(uv[...,0]*w-.5,0,w-1.001); y=np.clip((1-uv[...,1])*h-.5,0,h-1.001); i=x.astype(int); j=y.astype(int); fx=(x-i)[...,None]; fy=(y-j)[...,None]
    return im[j,i]*(1-fx)*(1-fy)+im[j,i+1]*fx*(1-fy)+im[j+1,i]*(1-fx)*fy+im[j+1,i+1]*fx*fy

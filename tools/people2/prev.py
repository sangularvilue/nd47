"""quick look at a head without the browser: numba z-buffer, alpha-tested strands, sun and sky"""
import numpy as np, numba as nb, ict, person; from PIL import Image
lin=lambda s:np.where(s<=.04045,s/12.92,((s+.055)/1.055)**2.4)
@nb.njit(cache=True)
def draw(P,F,A,kind,hair,don,zb,ib,bb):
    H,W=zb.shape; hh,hw=hair.shape
    for f in range(len(F)):
        a,b,c=F[f]; xa,ya,za=P[a]; xb,yb,zb_=P[b]; xc,yc,zc=P[c]
        if za<.05 or zb_<.05 or zc<.05: continue
        d=(xb-xa)*(yc-ya)-(xc-xa)*(yb-ya)
        if abs(d)<1e-9: continue
        x0=max(0,int(np.floor(min(xa,xb,xc)))); x1=min(W-1,int(np.ceil(max(xa,xb,xc)))); y0=max(0,int(np.floor(min(ya,yb,yc)))); y1=min(H-1,int(np.ceil(max(ya,yb,yc))))
        for y in range(y0,y1+1):
            for x in range(x0,x1+1):
                w1=((x+.5-xa)*(yc-ya)-(xc-xa)*(y+.5-ya))/d; w2=((xb-xa)*(y+.5-ya)-(x+.5-xa)*(yb-ya))/d; w0=1-w1-w2
                if w0<0 or w1<0 or w2<0: continue
                z=1/(w0/za+w1/zb_+w2/zc)
                if z>=zb[y,x]: continue
                q0=w0*z/za; q1=w1*z/zb_; q2=w2*z/zc
                if kind[a]==3:
                    u=q0*A[a,0]+q1*A[b,0]+q2*A[c,0]; v=q0*A[a,1]+q1*A[b,1]+q2*A[c,1]
                    if hair[min(hh-1,max(0,int((1-v)*hh))),min(hw-1,max(0,int(u*hw)))]<.4: continue
                if kind[a]==7:
                    u=q0*A[a,0]+q1*A[b,0]+q2*A[c,0]; v=q0*A[a,1]+q1*A[b,1]+q2*A[c,1]
                    if don[min(don.shape[0]-1,max(0,int((1-v)*don.shape[0]))),min(don.shape[1]-1,max(0,int(u*don.shape[1])))]<.4: continue
                zb[y,x]=z; ib[y,x]=f; bb[y,x,0]=q0; bb[y,x,1]=q1; bb[y,x,2]=q2
def view(parts,pal,name,cam,tgt,fov=26,res=560,ss=2,tex=None):
    S=res*ss; V=np.concatenate([p['V'][0] for p in parts]); N=np.concatenate([p['N'][0] for p in parts]); uv=np.concatenate([p['uv'] for p in parts]); K=np.concatenate([p['K'] for p in parts]); ao=np.concatenate([p['A'][0] for p in parts]); o=0;F=[]
    for p in parts: F.append(p['F']+o); o+=len(p['uv'])
    F=np.concatenate(F).astype(np.int64); w=tgt-cam; w=w/np.linalg.norm(w); r=np.cross(w,[0,0,1.]); r/=np.linalg.norm(r); u=np.cross(r,w); q=V-cam; f=S/2/np.tan(np.radians(fov/2)); z=q@w; P=np.c_[S/2+f*(q@r)/np.maximum(z,1e-3),S/2-f*(q@u)/np.maximum(z,1e-3),z]
    T=TEX(name) if tex is None else tex; zb=np.full((S,S),1e9); ib=np.full((S,S),-1,np.int64); bb=np.zeros((S,S,3)); draw(P,F,np.c_[uv],K[:,0],T['hair'][...,3],np.ascontiguousarray(DON[...,3]),zb,ib,bb); m=ib>=0; t=F[ib[m]]; b=bb[m]; g=lambda a:(a[t]*b[...,None]).sum(1) if a.ndim>1 else (a[t]*b).sum(1)
    n=g(N); n/=np.linalg.norm(n,axis=1,keepdims=True)+1e-9; k=K[t[:,0],0]; p=g(V); vd=cam-p; vd/=np.linalg.norm(vd,axis=1,keepdims=True); U=g(uv); Kk=g(K); col=np.zeros((len(t),3)); samp=lambda im,u:im[np.clip(((1-u[:,1])*im.shape[0]).astype(int),0,im.shape[0]-1),np.clip((u[:,0]*im.shape[1]).astype(int),0,im.shape[1]-1)]
    flip=np.where((n*vd).sum(1)<0,-1,1); n=np.where(np.isin(k,(3,4))[:,None],n*flip[:,None],n); pal=np.array(pal,float); pr=pal[np.clip(Kk[:,1].round().astype(int),0,7)]
    s=(k==0)|(k==5); col[s]=samp(T['c'],U[s]); h=k==3; hv=samp(T['hair'],U); col[h]=(pr[h,:3]*2.**((hv[h,:1]-.5)*1.15+(Kk[h,3:]/255-.5)*.2))*(.45+.55*hv[h,1:2]); c=k==4; col[c]=pr[c,:3]; col[k==2]=.01
    dn=k>5; col[dn]=samp(DON,U[dn])[:,:3]
    e=k==1; ev=(U-.5)*4; q_=person.P[name]; eg=np.array(EYE); side=np.where(p[:,0]>0,1,-1); rr=np.linalg.norm(ev-np.array([eg[0],eg[1]]),axis=1); iris=np.array(q_['iris']); wh=np.array([.55,.5,.47]); col[e]=np.where((rr<eg[2]*.36)[e,None],.004,np.where((rr<eg[2])[e,None],iris*.9,wh)); 
    L=np.array([-.62,-.66,.42]); L/=np.linalg.norm(L); nl=(n*L).sum(1); a=g(ao); dif=np.where((k==0)|(k==6),np.clip((nl+.12)/1.12,0,1),np.clip(nl,0,1)); amb=(.30+.16*n[:,2])*a; C=col*(2.3*dif*np.clip(a*2,0,1)[...]+amb*1.5)[:,None]
    tv=V[t[:,1]]-V[t[:,0]]; # strand direction from uv v
    d1=U*0; du=uv[t[:,1]]-uv[t[:,0]]; dv=uv[t[:,2]]-uv[t[:,0]]; e1=V[t[:,1]]-V[t[:,0]]; e2=V[t[:,2]]-V[t[:,0]]; det=du[:,0]*dv[:,1]-du[:,1]*dv[:,0]; Tn=(e2*du[:,:1]-e1*dv[:,:1])*np.sign(det)[:,None]; Tn/=np.linalg.norm(Tn,axis=1,keepdims=True)+1e-9; Hh=L+vd; Hh/=np.linalg.norm(Hh,axis=1,keepdims=True); sh=((Tn+n*.1)*Hh).sum(1); sp=np.clip(1-sh**2,0,1); sp=.06*sp**80; C[h]+=(sp*np.clip(nl+.3,0,1)*a*2.3)[h,None]+(col*(.9*np.clip(1-((Tn-n*.14)*Hh).sum(1)**2,0,1)**16*np.clip(nl+.3,0,1)*2.3*a)[:,None])[h]
    I=np.zeros((S,S,3)); I[:]=(.30,.38,.48); I[m]=C; I=I/(1+I*.35); I=I.reshape(res,ss,res,ss,3).mean((1,3)); return (np.clip(np.where(I<=.0031308,I*12.92,1.055*I**(1/2.4)-.055),0,1)*255).astype(np.uint8)
DON=np.ones((2,2,4)); EYE=[0.0,-0.02,.37]
_T={}
def TEX(name):
    if name not in _T: _T[name]=dict(c=lin(np.asarray(Image.open(person.OUT+name+'_c.webp').convert('RGB'))/255.),hair=np.asarray(Image.open(person.OUT+'hair.webp').convert('RGBA'))/255.)
    return _T[name]
def sheet(final,pal,name,eye,path,sets=(1,2),views=((.25,-.62,0,.0),(-.62,-.10,.03,0),(.35,.55,.12,0))):
    rows=[]
    for s in sets:
        ps=[p for p in final if p.get('set',0) in(0,s)]; rows.append(np.concatenate([view(ps,pal,name,eye+np.array([x,y+.08,z]),eye+np.array([0,.075,-.01+dz]),30) for x,y,z,dz in views],1))
    Image.fromarray(np.concatenate(rows)).save(path,quality=90)

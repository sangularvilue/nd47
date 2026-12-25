# bod.py <fit folder> <pre> <sex> <out.jpg> clip:u,... [views yaw,yaw]  the bare body in a clip, painted back to front
import sys,numpy as np; from PIL import Image,ImageDraw
W,pre,sex,out,cl=sys.argv[1:6]; views=[float(v) for v in (sys.argv[6] if len(sys.argv)>6 else '0.35,1.57').split(',')]
Z=np.load(f'{__import__('os').path.dirname(__import__('os').path.abspath(__file__))}/in/mhr_{sex}.npz'); V=np.asarray(Z['rest'],float)@np.array([[1.,0,0],[0,0,1],[0,-1,0]]).T; F=Z['F']; wi=np.maximum(Z['wi'],0); ww=Z['ww']/Z['ww'].sum(1,keepdims=True)
q=np.load(f'{W}/{pre}_{sex}.npz'); names=[str(x) for x in q['names']]; items=[(c.split(':')[0],float(c.split(':')[1])) for c in cl.split(',')]; w,h=230,430; cols=min(12,len(items)*len(views)); im=Image.new('RGB',(w*cols,h*(-(-len(items)*len(views)//cols))),(225,228,232)); k=0
for c,u in items:
    i=names.index(c); f=q['at'][i]+int(u*(q['n'][i]-1)); R,t=q['R'][f],q['t'][f]; P=sum(ww[:,b][:,None]*(np.einsum('vab,vb->va',R[wi[:,b]],V)+t[wi[:,b]]) for b in range(ww.shape[1]))
    for y in views:
        a=np.cos(y),np.sin(y); X=P[:,0]*a[0]-P[:,2]*a[1]; D=P[:,0]*a[1]+P[:,2]*a[0]; s=230; p=np.stack([w/2+X*s,h-18-P[:,1]*s],1); T=np.stack([X,P[:,1],D],1); n=np.cross(T[F[:,1]]-T[F[:,0]],T[F[:,2]]-T[F[:,0]]); n/=np.linalg.norm(n,axis=1)[:,None]+1e-12; o=np.where(n[:,2]>0)[0]; o=o[np.argsort(D[F[o]].mean(1))]; sh=np.clip(.28+.72*np.clip(n@np.array([-.45,.6,.66]),0,1),0,1)
        g=Image.new('RGB',(w,h),(225,228,232)); d=ImageDraw.Draw(g)
        for e in o: v=int(235*sh[e]); d.polygon([tuple(p[m]) for m in F[e]],fill=(v,int(v*.86),int(v*.76)))
        d.text((3,3),f'{c} {u}',fill='black'); im.paste(g,((k%cols)*w,k//cols*h)); k+=1
im.save(out,quality=88)

import numpy as np,json,os,sys
from PIL import Image,ImageDraw
from scipy import ndimage as N
S=os.environ['S']; W,H=4400,3800
def ours(f): return np.fromfile(f,np.uint8).reshape(H,W)          # [y,x] 0.5 m from (-1010,-1180), south first
def aerial():
    m=np.asarray(Image.open(S+'/out_east/mos.png'))[::-1]          # south first, y0=-1179, x0=-910
    A=np.zeros((H,W,3),np.uint8); A[2:H,200:4400]=m[:H-2]; return A
def region():
    d=json.load(open(S+'/wt/street3/data/campus.json')); im=Image.new('L',(W,H)); D=ImageDraw.Draw(im); c=[sorted(d['campus'],key=len)[-1]]
    for o in c: D.polygon([((x+1010)*2,(y+1180)*2) for x,y in o],fill=1)
    return np.asarray(im)>0
def classify(g):
    A=aerial(); R=region(); F=np.stack([N.gaussian_filter(A[...,i].astype(np.float32),1.2) for i in range(3)],-1)
    L=F.mean(-1); hard=(g==1)|(g==2); soft=(g==0)|(g==3)
    er=lambda m:N.binary_erosion(m,iterations=3)
    Lb=np.clip(L/6,0,42).astype(int); c1=np.clip((F[...,0]-F[...,2]+20)/3,0,29).astype(int); c2=np.clip((F[...,1]-(F[...,0]+F[...,2])/2+15)/2,0,19).astype(int)
    k=Lb*600+c1*20+c2; t=[]
    for m in (er(hard)&R,er(soft)&R):
        h=np.bincount(k[m],minlength=43*600).reshape(43,30,20).astype(float); t.append(N.gaussian_filter(h,1)/m.sum())
    p=(t[0]/(t[0]+t[1]+1e-9)).ravel()[k]; p=N.uniform_filter(p.astype(np.float32),5)
    a=np.where(p>.6,1,np.where(p<.4,0,2)).astype(np.uint8); a[L<62]=2   # 2: no verdict (shade, crowns, in between)
    a[(g==4)|(g==5)|(g==6)|~R]=3; return a,p,A,R
if __name__=='__main__':
    f=sys.argv[1]; g=ours(f); g0=ours(S+'/out_east/g0.bin')
    c=S+'/out_east/cls.npz'
    if not os.path.exists(c): a,p,A,R=classify(g0); np.savez_compressed(c,p=p.astype(np.float16),R=R)
    A=aerial(); z=np.load(c); p,R=z['p'],z['R']; L=A.astype(np.float32).mean(-1); L=N.gaussian_filter(L,1.2)
    a=np.where(p>.6,1,np.where(p<.4,0,2)).astype(np.uint8); a[L<62]=2; ex=(g==4)|(g==5)|(g==6)|~R; ex=N.binary_dilation(ex&R,iterations=3)|~R; a[ex]=3
    hard=((g==1)|(g==2)).astype(np.uint8); v=a<2; print('judged m2',int(v.sum()/4),'of ground',int(((a<3)).sum()/4),'agree %.2f%%'%(100*(hard==a)[v].mean()),'ours hard/aerial soft',int((v&(hard==1)&(a==0)).sum()/4),'ours soft/aerial hard',int((v&(hard==0)&(a==1)).sum()/4))
    bad=v&(hard!=a); bad=N.binary_opening(bad,iterations=2)
    out=[]
    for kind in (0,1):
        l,n=N.label(bad&(hard==kind)); s=N.sum_labels(np.ones_like(l),l,range(1,n+1))/4; ob=N.find_objects(l)
        for i in np.argsort(-s)[:45]:
            y,x=ob[i]; cy,cx=N.center_of_mass(l[ob[i]]==i+1); out.append((float(s[i]),'aerial paved, ours soft' if kind==0 else 'ours paved, aerial soft',round((cx+x.start)/2-1010),round((cy+y.start)/2-1180),(x.stop-x.start)//2,(y.stop-y.start)//2))
    out.sort(reverse=True)
    for i,o in enumerate(out[:50]): print(i,'%6d m2 %-24s at %d,%d box %dx%d'%o)
    V=np.zeros((H,W,3),np.uint8); V[...]=A//2; V[bad&(hard==0)]=(255,40,40); V[bad&(hard==1)]=(40,120,255); Image.fromarray(V[::-1]).resize((2200,1900),Image.BOX).save(S+'/out_east/bad.png')
    np.save(S+'/out_east/bad.npy',bad)

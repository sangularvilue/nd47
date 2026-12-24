"""Hair styles for any campus head: community hair meshes (CC0 / CC BY, see README) laid on the MakeHuman head, measured in units of that head
(half width, depth, eye to crown), thinned out and recoloured to grey, so that the page can fit and dye them.   ward_hair.py  -> assets hair_styles.bin.gz, hair_styles.webp"""
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import glob, json, gzip
from ward_make import *
from assemble import simplify,tri
from scipy.ndimage import gaussian_filter as gf, distance_transform_edt as edt
from PIL import Image
OUT=os.environ['OUT'].rstrip('/')+'/'
STYLES=['short01','short02','short04','afro01','elvs_braided_rows','toigo_curled_under_bob','toigo_blunt_bob','bob01','o4saken_long01','o4saken_curly01','elvs_inverted_curly_bob','elvs_french_braid_variation','ponytail01','rehmanpolanski_hair_bun_brown','elvs_double_mh_braid']
MEN={0,1,2,3,4}; T=512
def beard_tile(): # short tapering hairs, root at the top
    r=np.random.default_rng(4); a=np.zeros((T,T),np.float32); t=np.full((T,T),.5,np.float32); Y,X=np.mgrid[0:T,0:T]
    for i in range(420):
        x0=r.uniform(10,T-10); y0=r.uniform(-20,T*.45); L=r.uniform(.35,.6)*T; b=r.normal()*46; w=r.uniform(2.0,3.6); c=r.normal()*22
        for y in range(max(0,int(y0)),min(T,int(y0+L))):
            f=max(0.,(y-y0)/L); x=x0+b*f*f+c*np.sin(f*4); h=w*(1-f**2.2); lo,hi=int(max(0,x-h)),int(min(T-1,x+h))
            if hi<lo: continue
            a[y,lo:hi+1]=1; t[y,lo:hi+1]=np.clip(.5+.22*np.sin(i*1.7)+.15*(1-abs(np.arange(lo,hi+1)-x)/(h+1)),0,1)
    return np.dstack([t,np.full_like(t,.75),np.linspace(0,1,T)[:,None]*np.ones((1,T)),a])
def main():
    out=[]; blob=b''; at=Image.new('RGBA',(4*T,4*T)); tn={'int16':'Int16Array','int8':'Int8Array','uint16':'Uint16Array','uint8':'Uint8Array'}
    def put(a):
        nonlocal blob; a=np.ascontiguousarray(a); r=[tn[str(a.dtype)],len(blob),a.size]; b=a.tobytes(); blob+=b+b'\0'*(-len(b)%4); return r
    for sex in('man','woman'):
        B,H=body_of(sex); full=H[3]; bf=B.F; v=full[:B.n]; eye=(H[7][0]+H[7][2])/2; q=full[np.unique(mh.base()[2][mh.base()[4]=='joint-l-eye'])].mean(0); eye=np.array([0,q[1],q[2]]); hd=v[(v[:,2]>eye[2]+.02)]; box=np.array([np.abs(hd[:,0]).max(),hd[:,1].min(),hd[:,1].max(),hd[:,2].max()]); print(sex,'eye',eye.round(3),'box',box.round(3)); headT=BVHTree.FromPolygons(v.tolist(),bf.tolist())
        for i,n in enumerate(STYLES):
            if (i in MEN)!=(sex=='man'): continue
            S=clothes(n,B); d=S['dir']; mt=[l.split() for l in open(glob.glob(d+'/*.mhmat')[0],errors='ignore')]; df=[os.path.basename(l[1]) for l in mt if l and l[0].lower()=='diffusetexture'][0]; im=Image.open(d+'/'+df).convert('RGBA').resize((T,T),Image.LANCZOS); a=np.asarray(im)/255.; al=a[...,3]; L=a[...,:3].mean(-1)
            if al.min()>.5: print(n,'no alpha') # solid
            if n=='elvs_braided_rows': L=np.where(np.abs(a[...,0]-a[...,2])>.12,.3,L) # beads take the colour of the hair
            k=al>.5; ii=tuple(edt(~k,return_distances=False,return_indices=True)); L=L[ii]; med=np.median(L[k]); base=gf(L,T/10)*.6+med*.4; tone=np.clip(.5+(L/np.maximum(base,.02)-1)*.30,0,1); dep=np.clip(.70+.30*np.clip(L/max(med,.01)-1,-1,1),.25,1); t=np.dstack([tone,dep,np.full_like(L,.3),al]); at.paste(Image.fromarray((t*255).astype(np.uint8),'RGBA'),((i%4)*T,(i//4)*T))
            F=S['F']; key,ix,inv=np.unique(np.c_[F.ravel(),S['T'].ravel()],axis=0,return_index=True,return_inverse=True); vi=key[:,0]; nn=vn(S['v'],[list(x) for x in F])[vi]; vv=S['v'][vi]; uv=S['vt'][key[:,1]]; r=(uv.min(0).round(2),uv.max(0).round(2)); 
            if uv.max()>1.01 or uv.min()<-.01: uv=np.where((uv<0)|(uv>1),uv%1,uv)
            F3=tri(inv.reshape(-1,4)); target=min(len(F3),2600 if i not in(9,10) else 4200); f,e=simplify(F3,vv,np.c_[nn*.2,uv*2],[.01]*3+[.05]*2,target); u=np.unique(f); m=-np.ones(len(vv),int); m[u]=np.arange(len(u)); vv,nn,uv,f=vv[u],nn[u],uv[u],m[f]
            c=np.array([0,(box[1]+box[2])/2,eye[2]+.02]); o=vv-c; flip=(nn*o).sum(1)<0; nn[flip]*=-1; lod=[f]
            for t_ in (900,300): g,_=simplify(f,vv,np.c_[nn*.1,uv],[.005]*3+[.02]*2,t_); lod.append(g)
            # shade: deeper in the mass is darker
            tr=BVHTree.FromPolygons(np.r_[vv,v].tolist(),f.tolist()+[list(x) for x in (np.array(bf)+len(vv)).tolist()]); from head import ao; A=ao(vv,nn,[tr],16,.10,3e-3); un=np.c_[vv[:,0]/box[0],(vv[:,1]-box[1])/(box[2]-box[1]),(vv[:,2]-eye[2])/(box[3]-eye[2])]; dist=np.array([headT.find_nearest(x.tolist())[3] for x in vv]); uvA=(np.clip(uv,.004,.996)+[i%4,3-i//4])*.25; print(n,len(F3),'->',[len(x) for x in lod],'uv',r,'reach',np.round(dist.max(),3),flush=True)
            out.append(dict(name=n,n=len(vv),p=put(np.clip(np.round(un*6000),-32767,32767).astype(np.int16)),nrm=put(np.round(nn*127).astype(np.int8)),uv=put(np.round(uvA*65535).astype(np.uint16)),ao=put(np.round(A*255).astype(np.uint8)),ix=[put(x.astype(np.uint16)) for x in lod]))
    out.sort(key=lambda h:STYLES.index(h['name'])); b=(beard_tile()*255).astype(np.uint8); at.paste(Image.fromarray(b,'RGBA'),(3*T,3*T)); hd=json.dumps(dict(styles=out)).encode(); hd+=b' '*(-len(hd)%4); z=gzip.compress(len(hd).to_bytes(4,'little')+hd+blob,9,mtime=0); open(OUT+'hair_styles.bin.gz','wb').write(z); at.save(OUT+'hair_styles.webp',quality=85,alpha_quality=88,method=6,exact=True); print('KB',len(z)//1024,os.path.getsize(OUT+'hair_styles.webp')//1024)
if __name__=='__main__': reset(); main()

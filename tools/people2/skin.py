# head colour + (normal xy, roughness) maps in the ICT face tile, and the scalp/neck tile
import sys,os; sys.path.insert(0,os.path.dirname(__file__))
import numpy as np, ict, rast, glob
from PIL import Image, ImageDraw, ImageFilter
from scipy.ndimage import gaussian_filter as gf, zoom, map_coordinates, distance_transform_edt
L68=[int(x) for x in "1225 1888 1052 367 1719 1722 2199 1447 966 3661 4390 3927 3924 2608 3272 4088 3443 268 493 1914 2044 1401 3615 4240 4114 2734 2509 978 4527 4942 4857 1140 2075 1147 4269 3360 1507 1542 1537 1528 1518 1511 3742 3751 3756 3721 3725 3732 5708 5695 2081 0 4275 6200 6213 6346 6461 5518 5957 5841 5702 5711 5533 6216 6207 6470 5517 5966".split()]
lin=lambda s:np.where(s<=.04045,s/12.92,((s+.055)/1.055)**2.4); srgb=lambda l:np.where(l<=.0031308,l*12.92,1.055*np.clip(l,0,None)**(1/2.4)-.055)
sm=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def noise(S,cell,rng): # smooth value noise, unit variance
    n=int(np.ceil(S/cell))+3; g=rng.normal(size=(n,n)); z=map_coordinates(g,np.meshgrid(np.arange(S)/cell+1,np.arange(S)/cell+1,indexing='ij'),order=3,mode='wrap'); return z/z.std()
def worley(S,cell,rng):
    n=S//cell+3; px=(np.arange(n)[None]+rng.uniform(.1,.9,(n,n)))*cell-cell; py=(np.arange(n)[:,None]+rng.uniform(.1,.9,(n,n)))*cell-cell
    from scipy.spatial import cKDTree
    t=cKDTree(np.stack([px.ravel(),py.ravel()],1)); Y,X=np.mgrid[0:S,0:S]; d,_=t.query(np.stack([X.ravel(),Y.ravel()],1),k=2,workers=2); return (d[:,0].reshape(S,S)/cell,d[:,1].reshape(S,S)/cell)
def uv_of_vertex(m):
    u=np.full((len(m['v']),2),np.nan); F,T=m['F'],m['T']
    for k in range(4): q=F[:,k]>=0; u[F[q,k]]=m['vt'][T[q,k]]
    return u
def smoothpoly(pts,n=12):
    p=np.asarray(pts); N=len(p); o=[]
    for i in range(N):
        a,b,c,d=p[i-1],p[i],p[(i+1)%N],p[(i+2)%N]
        for t in np.arange(n)/n: o.append(.5*((2*b)+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t**3))
    return np.array(o)
def make(P,out,S=2048):
    rng=np.random.default_rng(P['seed']); m=ict.load(); uvm=np.load(ict.R+'/cache/uvmap.npz'); U=uv_of_vertex(m); mu=lambda v:np.array([U[v][0]*S,U[v][1]*S])
    src=lin(np.asarray(Image.open(glob.glob(f"{ict.R}/dl/*/skins/{P['skin']}/*.png")[0]).convert('RGB'))/255.)
    def base(t,S):
        uv=uvm[t]; bad=np.isnan(uv[...,0]); i=distance_transform_edt(bad,return_distances=False,return_indices=True); uv=uv[tuple(i)]
        # sample at the map's own resolution, then upsample the colour (the uv map has seams, so never interpolate uv)
        k=S//uv.shape[0]; big=np.stack([zoom(uv[...,c],k,order=1,grid_mode=True,mode='nearest') for c in (0,1)],-1); jump=np.abs(np.diff(uv,axis=0,prepend=uv[:1])).sum(-1)+np.abs(np.diff(uv,axis=1,prepend=uv[:,:1])).sum(-1); near=np.kron(uv,np.ones((k,k,1))); J=np.kron(gf((jump>.02).astype(float),1)>.02,np.ones((k,k)))>0
        big[J]=near[J]; return rast.sample(src,big)
    c=base('t0',S); X,Y=np.meshgrid((np.arange(S)+.5),(np.arange(S)+.5))
    mm=lambda a,b:np.linalg.norm(mu(a)-mu(b))/ (np.linalg.norm(m['v'][a]-m['v'][b])*10) ; px=mm(L68[31],L68[35])*.5+mm(L68[17],L68[21])*.5; print('px per mm',px)
    G=lambda v,sx,sy=None:np.exp(-.5*(((X-mu(v)[0])/(sx*px))**2+((Y-mu(v)[1])/((sy or sx)*px))**2))
    # split the photograph: keep pores, lines and blotches, replace the large scale with this person's tone
    lo=np.stack([gf(c[...,k],60) for k in range(3)],-1); hi=np.clip(c/np.maximum(lo,1e-3),.45,1.8); tone=np.array(P['tone']); L=lo/np.median(lo[600:1400,500:1500],axis=(0,1)); c=tone*np.clip(L,.6,1.4)**.35*hi**P.get('photo',.75)
    red=.8*(G(L68[31]-0,16,13)*0)+.9*G(L68[30],9,9); ck=[(np.array(mu(L68[a]))+np.array(mu(L68[b])))/2 for a,b in ((36,3),(45,13))]
    for q in ck: red+=.75*np.exp(-.5*(((X-q[0])/(17*px))**2+((Y-q[1]+4*px)/(12*px))**2))
    red+=.35*G(L68[8],12,8); ear=sm(.40,.47,abs(X/S-.5)); red+=.45*ear; red*=1+.35*noise(S,60,rng)+.2*noise(S,18,rng); red=np.clip(red,0,1.6)*P.get('red',1.)
    c*=np.exp(red[...,None]*np.array([.03,-.20,-.18]))
    fore=sm(mu(L68[19])[1]+6*px,mu(L68[19])[1]+30*px,Y); c*=np.exp(fore[...,None]*np.array([-.02,-.01,-.06]))
    for a,b in ((36,39),(42,45)):
        q=(mu(L68[a])+mu(L68[b]))/2; e=np.exp(-.5*(((X-q[0])/(15*px))**2+((Y-q[1])/(8*px))**2)); c*=np.exp(e[...,None]*np.array([-.16,-.26,-.20])*P.get('bags',1.))
        ri=np.exp(-.5*(((X-q[0])/(13*px))**2+((Y-q[1])/(1.7*px))**2)); c=c*(1-.55*ri[...,None])+ri[...,None]*.55*np.array(P.get('rim',[.40,.20,.17]))*(tone.mean()/.3)
    bl=noise(S,34,rng)*.5+noise(S,90,rng)*.5; c*=np.exp(bl[...,None]*np.array([.012,-.028,-.024])); c*=np.exp((noise(S,5,rng)*.018)[...,None])
    # moles and freckles
    ov=Image.new('L',(S,S)); d=ImageDraw.Draw(ov); vf=[v for v in range(6706) if np.isfinite(U[v]).all() and U[v][0]<1]
    for _ in range(P.get('freckles',25)):
        a,b=mu(vf[rng.integers(len(vf))]); r=rng.uniform(.25,.7)*px*rng.choice([.7,1,1.5],p=[.6,.33,.07]); d.ellipse([a-r,b-r,a+r,b+r],fill=int(rng.uniform(40,150)))
    fr=gf(np.asarray(ov)/255.,1.6); c*=np.exp(-fr[...,None]*np.array([.9,1.25,1.5]))
    # height field in mm
    w1,w2=worley(S,int(1.15*px),rng); pore=np.exp(-(w1/.22)**2); w3,w4=worley(S,int(.62*px),rng); cell=np.clip(w4-w3,0,.5)
    zone=np.clip(1.15*G(L68[30],14,18)+.8*sum(np.exp(-.5*(((X-q[0]*.75-.25*mu(L68[30])[0])/(12*px))**2+((Y-q[1]-2*px)/(13*px))**2)) for q in ck)+.5*fore+.35*G(L68[8],14,9)+.22,0,1.1)
    h=-.055*pore*zone*P.get('pores',1.)+.030*cell+.02*noise(S,3,rng)*.4; lum=c.mean(-1); hp=np.log(hi.mean(-1)); h+=np.clip(hp-gf(hp,14),-.25,.2)*.55*P.get('lines',1.)
    c*=1-.16*(pore*zone)[...,None]*P.get('pores',1.)
    rough=.50+.07*noise(S,40,rng)*.5+.10*pore-.11*zone; rough+=.03*noise(S,4,rng)
    # lips
    dr=lambda pts:Image.new('L',(S,S))
    ol=smoothpoly([mu(L68[i]) for i in range(48,60)]); im=Image.new('L',(S,S)); ImageDraw.Draw(im).polygon([tuple(p) for p in ol],fill=255); hard=np.asarray(im)>127; ds=distance_transform_edt(hard)-distance_transform_edt(~hard); ds+=noise(S,9,rng)*.35*px*.5
    lip=sm(-.9*px,1.5*px,ds); cx=mu(L68[51])[0]; gro=np.abs(np.sin((X-cx)/(.55*px)+1.3*noise(S,22,rng)+.6*noise(S,8,rng)))**.6
    lc=np.array(P['lips'])*(1+.10*noise(S,30,rng)[...,None])*(.82+.22*gro[...,None]); c=c*(1-lip[...,None]*P.get('lipk',.8))+lc*lip[...,None]*P.get('lipk',.8); h=h*(1-lip)+lip*(.07*gro+.02*noise(S,3,rng)); rough=rough*(1-lip)+lip*(P.get('liprough',.42)-.05*gro)
    h+=.10*np.exp(-(ds/(1.1*px))**2)
    inner=smoothpoly([mu(L68[i]) for i in range(60,68)]); im=Image.new('L',(S,S)); ImageDraw.Draw(im).polygon([tuple(p) for p in inner],fill=255); inn=gf((np.asarray(im)>127).astype(float),.5*px); c*=1-.55*inn[...,None]
    # stubble
    if P.get('beard',0)>0:
        yl=mu(L68[33])[1]; jaw=mu(L68[8])[1]; side=np.abs(X-cx)/px
        ch=mu(L68[48])[1]; topc=np.interp(side,[0,14,24,36,52,66,80],[yl-1*px,yl-3*px,ch-3*px,ch+2*px,ch+14*px,ch+34*px,ch+52*px]); z=sm(4*px,-7*px,Y-topc)*sm(jaw-34*px,jaw-12*px,Y)*sm(82,72,side); z*=1-lip; z*=1-.75*np.exp(-.5*((side-17)/5)**2)*sm(ch+1*px,ch-7*px,Y)*sm(ch-22*px,ch-10*px,Y); z*=1-.6*sm(yl+0*px,yl-3*px,Y)*(side<2.2)
        z*=np.clip(1.0+.10*noise(S,40,rng),0,1.2); B=P['beard']; c*=np.exp(-(gf(z,2*px)*B)[...,None]*np.array([.55,.46,.38])); st=Image.new('L',(S,S)); d=ImageDraw.Draw(st); n=int(P.get('nbeard',26000)); xs=rng.uniform(0,S,n*3); ys=rng.uniform(0,S,n*3); zz=z[ys.astype(int),xs.astype(int)]; k=rng.uniform(size=n*3)<zz*B*1.6
        for x,y in zip(xs[k],ys[k]):
            l=rng.uniform(.35,P.get('beardlen',1.1))*px; a=-np.pi/2+rng.normal()*.45+np.clip((x-cx)/(60*px),-1,1)*.5; d.line([x,y,x+np.cos(a)*l,y+np.sin(a)*l],fill=int(rng.uniform(110,240)),width=1 if rng.uniform()<.6 else 2)
        s=gf(np.asarray(st)/255.,.7); c=c*(1-.85*s[...,None])+.85*s[...,None]*np.array(P['hair'])*.8; h+=.05*s; rough+=.08*z
    # eyebrows: individual hairs, drawn along the brow landmarks
    br=Image.new('L',(S*2,S*2)); d=ImageDraw.Draw(br); und=np.zeros((S,S))
    for ids,sg in ((range(17,22),-1),(range(26,21,-1),1)):
        q=np.array([mu(L68[i]) for i in ids]); q[:,1]+=P.get('browup',0)*px; t=np.linspace(0,4,200); cv=np.stack([np.interp(t,range(5),q[:,k]) for k in (0,1)],1); cv=np.stack([gf(cv[:,k],14,mode='nearest') for k in (0,1)],1) # outer -> inner
        for _ in range(P.get('nbrow',520)):
            s=rng.beta(1.25,1.0); s=min(s,.999)
            if rng.uniform()>.25+.75*np.clip((1-s)/.22,0,1): continue
            p=cv[int(s*199)]; wd=P.get('browh',4.2)*px*(.25+.75*np.clip(s*1.9,0,1))*(1-.25*sm(.85,1,s)); v=rng.normal()*.36*wd; v=np.clip(v,-.6*wd,.6*wd)
            out_=np.array([sg*1.,0]); tang=cv[max(0,int(s*199)-6)]-cv[min(199,int(s*199)+6)]; tang/=np.linalg.norm(tang); upk=sm(.55,1,s); a=tang*(1-.75*upk)+np.array([0,1.])*(.95*upk+(-.45*np.sign(v)*.6 if s<.8 else 0)); a+=rng.normal(size=2)*.16; a/=np.linalg.norm(a); l=rng.uniform(3.8,7.5)*px*(.6+.4*np.clip(s*2,0,1)); 
            p0=p+np.array([0,v]); bend=tang*.45; pts=[tuple((p0+a*l*k+bend*l*k*k*.5)*2) for k in np.linspace(0,1,6)]; d.line(pts[:4],fill=int(rng.uniform(120,235)),width=2); d.line(pts[3:],fill=int(rng.uniform(60,140)),width=1)
    s=gf(np.asarray(br.resize((S,S),Image.BOX))/255.,.55)*1.35; s=np.clip(s,0,1); c*=np.exp(-gf(s,1.8*px)[...,None]*np.array([.75,.7,.65])); c=c*(1-s[...,None]*.74)+s[...,None]*.74*np.array(P.get('brow',np.array(P['hair'])*.28)); h+=.10*s; rough=rough*(1-s)+.55*s
    # lash line and wet lid edge
    for ids,up in (((36,37,38,39),1),((42,43,44,45),1),((36,41,40,39),0),((42,47,46,45),0)):
        q=np.array([mu(L68[i]) for i in ids]); t=np.linspace(0,1,60); from scipy.interpolate import CubicSpline; w_=np.r_[0,np.cumsum(np.linalg.norm(np.diff(q,axis=0),axis=1))]; cv=CubicSpline(w_/w_[-1],q)(t); im=Image.new('L',(S,S)); ImageDraw.Draw(im).line([tuple(x) for x in cv],fill=255,width=int((1.5 if up else .9)*px)); l=gf(np.asarray(im)/255.,.42*px); k=P.get('lash',.7)*(1 if up else .45); c=c*(1-k*l[...,None])+k*l[...,None]*np.array([.030,.016,.011] if up else [.16,.065,.05]); rough=rough*(1-l)+l*(.40 if up else .22)
    N=np.stack([-(np.roll(h,-1,1)-np.roll(h,1,1))/2*px,-(np.roll(h,-1,0)-np.roll(h,1,0))/2*px],-1); W=1024
    def small(a): return np.stack([zoom(gf(a[...,k],.45*S/W),W/S,order=1,grid_mode=True,mode='nearest') for k in range(a.shape[-1])],-1)
    cs,ns,rs=small(c),small(N),small(rough[...,None])
    # neck, back of the head
    S1=768; c1=base('t1',S1); lo=np.stack([gf(c1[...,k],25) for k in range(3)],-1); c1=tone*np.array([.97,.95,.96])*np.clip(c1.mean(-1,keepdims=True)/np.maximum(lo.mean(-1,keepdims=True),1e-3),.7,1.3)**.4
    c1=np.stack([zoom(c1[...,k],512/768,order=1,grid_mode=True,mode='nearest') for k in range(3)],-1)
    return dict(c=cs,n=ns,r=rs[...,0],neck=c1,tone=c.mean((0,1)))
CAST={
 'man':dict(id=28,seed=5,skin='middleage_caucasian_male',tone=[.40,.245,.165],lips=[.29,.145,.110],lipk=.45,beard=.5,hair=[.045,.028,.018],brow=[.034,.017,.009],nbrow=640,browh=4.3,photo=.8,pores=1.35,red=1.15,lines=1.2,lash=.62),
 'woman':dict(id=1,seed=9,skin='young_caucasian_female2',tone=[.43,.268,.183],lips=[.37,.155,.130],lipk=.62,liprough=.38,hair=[.075,.040,.020],nbrow=680,browh=3.1,browup=-2.0,brow=[.060,.027,.012],photo=.6,pores=.8,red=1.25,lines=.7,lash=.85,freckles=70,bags=.12,rim=[.46,.27,.20]),
}
def save(P,p):
    r=make(P,p); 
    im=lambda a:Image.fromarray((np.clip(a[::-1],0,1)*255+.5).astype(np.uint8)); im(srgb(r['c'])).save(p+'_c.png'); im(np.stack([r['n'][...,0]*.5+.5,r['n'][...,1]*.5+.5,r['r']],-1)).save(p+'_n.png'); im(srgb(r['neck'])).save(p+'_k.png'); np.save(p+'_tone.npy',r['tone'])
if __name__=='__main__':
    for n in sys.argv[1:]: save(CAST[n],ict.R+'/cache/skin_'+n)

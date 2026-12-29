# straight runs and arcs through the outlines of paving.data.js; IN = the old file (git), OUT = fit.json
import re,json,math,subprocess,os,numpy as np
from shapely.geometry import Polygon,LineString,Point
S=os.environ['S'];t=subprocess.run(['git','-C',S+'/wt/street3','show','950f63c:src/signature/paving.data.js'],capture_output=True,text=True).stdout
def rd(n):
    b=re.search(r'export const '+n+r' = \[(.*?)\n?\];',t,re.S)[1]; return [[[ (int(a)/10,int(c)/10) for a,c in zip(*[iter(s.split(','))]*2)] for s in re.findall(r"'([^']*)'",g)] for g in (re.findall(r"\[((?:'[^']*',?\s*)+)\]",b))]
def fit(ring,tol=.75):
    R=LineString(ring+ring[:1]);n=max(12,int(R.length/.4));Q=np.array([R.interpolate(i/n,normalized=True).coords[0] for i in range(n)])
    P=Polygon(Q)
    # corners: simplify, starting from the point farthest from the middle
    k=int(np.argmax(np.hypot(*(Q-Q.mean(0)).T)));Q=np.roll(Q,-k,0)
    s=list(LineString(np.r_[Q,Q[:1]]).simplify(tol,preserve_topology=False).coords)[:-1]
    if len(s)<3: return None
    ix=[int(np.argmin(np.hypot(*(Q-np.array(c)).T))) for c in s];m=len(ix);L=[]
    for i in range(m):
        a,b=ix[i],ix[(i+1)%m]
        if b<=a: b+=n
        pts=Q[np.arange(a,b+1)%n];l=len(pts);w=pts[int(l*.18):max(int(l*.18)+2,int(l*.82)+1)]
        c=w.mean(0);u=np.linalg.svd(w-c)[2][0] if len(w)>2 else (w[-1]-w[0])/ (np.hypot(*(w[-1]-w[0]))+1e-9)
        if u@(pts[-1]-pts[0])<0: u=-u
        L.append([c,u,l*R.length/n])
    # one main direction
    A=np.array([math.atan2(u[1],u[0])%(math.pi/2) for _,u,_ in L]);W=np.array([l**1.5 for *_,l in L]);best=max(np.linspace(0,math.pi/2,180,endpoint=False),key=lambda h:(W*np.exp(-(((A-h+math.pi/4)%(math.pi/2)-math.pi/4)/.035)**2)).sum())
    z=(((A-best+math.pi/4)%(math.pi/2)-math.pi/4)); near=np.abs(z)<.09
    if near.any(): best+=np.average(z[near],weights=W[near])
    for e,a in zip(L,A):
        d=(a-best+math.pi/4)%(math.pi/2)-math.pi/4
        if abs(d)<(.10 if e[2]<25 else .035): c,s_=math.cos(-d),math.sin(-d);e[1]=np.array([c*e[1][0]-s_*e[1][1],s_*e[1][0]+c*e[1][1]])
    V=[]
    for i in range(m):
        (c0,u0,_),(c1,u1,_)=L[i-1],L[i];v=np.array(s[i]);x=u0[0]*u1[1]-u0[1]*u1[0]
        if abs(x)>.2:
            r=c1-c0;tt=(r[0]*u1[1]-r[1]*u1[0])/x;q=c0+u0*tt
            if np.hypot(*(q-v))<3.2: V.append((q,1));continue
        # nearly in line: middle of the two lines beside the corner
        f=lambda c,u:c+u*((v-c)@u)
        V.append(((f(c0,u0)+f(c1,u1))/2,0))
    ring_=LineString(np.r_[Q,Q[:1]]);out=[];N=len(V)
    for i in range(N):
        p,a,b=V[i][0],V[i-1][0],V[(i+1)%N][0];la,lb=np.hypot(*(a-p)),np.hypot(*(b-p))
        if min(la,lb)<.3: out.append(tuple(p));continue
        ua,ub=(a-p)/la,(b-p)/lb;ca=np.clip(ua@ub,-1,1);th=math.pi-math.acos(ca)  # turn
        if th<.03: continue
        d=ring_.distance(Point(p));k=1/math.cos(th/2)-1
        r=(d-.45)/k if th>.6 else 1e9;T=min(max(r,.0)*math.tan(th/2),la*.48,lb*.48)
        if T<.5: out.append(tuple(p));continue
        r=T/math.tan(th/2);n_=max(2,int(math.ceil(th/.22)));A0,B0=p+ua*T,p+ub*T;bis=(ua+ub)/np.hypot(*(ua+ub));C=p+bis*math.hypot(r,T);g0=math.atan2(*(A0-C)[::-1]);g1=math.atan2(*(B0-C)[::-1]);dg=(g1-g0+math.pi)%(2*math.pi)-math.pi
        out+= [tuple(C+r*np.array([math.cos(g0+dg*j/n_),math.sin(g0+dg*j/n_)])) for j in range(n_+1)]
    F=Polygon(out)
    if not F.is_valid: F=F.buffer(0)
    if F.is_empty or F.geom_type!='Polygon' or abs(F.area/P.area-1)>.25: return None
    e=[F.exterior.distance(Point(q)) for q in Q]
    return [tuple(p) for p in F.exterior.coords[:-1]],float(np.percentile(e,50)),float(np.percentile(e,95))
if __name__=='__main__':
    res=[];E=[];bad=0
    for n in('PLAZA','PAVED','ASPHALT'):
        for g in rd(n):
            o=[]
            for q in g:
                f=None
                for tl in (.75,.5,.3):
                    f=fit(q,tl)
                    if f and f[2]<1.0: break
                if not f: bad+=1;f=(q,0,0)
                o.append(f[0]);E.append(f[1:])
            res.append(dict(t=n.lower(),o=[list(p) for p in o[0]],hl=[[list(p) for p in h] for h in o[1:]]))
    E=np.array(E);print(len(res),'unfitted',bad,'median',np.median(E[:,0]).round(2),'p95 med/90%',np.percentile(E[:,1],[50,90]).round(2),'points',sum(len(r['o']) for r in res));json.dump(res,open('fit.json','w'))

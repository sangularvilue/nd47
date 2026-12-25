# clips of B replace those of the same name in A
import sys,numpy as np
A,B,O=sys.argv[1:4]; a,b=np.load(A),np.load(B); nb=set(map(str,b['names'])); ord_=[str(x) for x in a['names']]; src=[(b if n in nb else a,n) for n in ord_]+[(b,str(n)) for n in b['names'] if str(n) not in ord_]; I=[(z,list(map(str,z['names'])).index(n)) for z,n in src]; o={}
D={id(z):{k:z[k] for k in z.files} for z in (a,b)}; a_,b_=D[id(a)],D[id(b)]; I=[(D[id(z)],i) for z,i in I]; at=np.cumsum([0]+[int(z['n'][i]) for z,i in I])
for k in a_:
    if k in('R','t','trav','yaw','con','params'): o[k]=np.concatenate([z[k][z['at'][i]:z['at'][i]+z['n'][i]] for z,i in I])
    elif k=='at': o[k]=at[:-1]
    elif k in('names','n','fps','speed','loop'): o[k]=np.array([z[k][i] for z,i in I])
    else: o[k]=a_[k]
np.savez(O,**o)

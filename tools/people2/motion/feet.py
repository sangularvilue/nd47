import numpy as np,sys
for s in('man','woman'):
    try: Z=np.load(f'{sys.argv[1]}/{sys.argv[2]}_{s}.npz')
    except Exception: continue
    j=[str(x) for x in Z['joints']].index; P=np.einsum('kiab,ib->kia',Z['R'],Z['J'])+Z['t']; n0=list(map(str,Z['names']))
    for g in 'abcdef':
        I=np.concatenate([np.arange(Z['at'][n0.index(c)],Z['at'][n0.index(c)]+Z['n'][n0.index(c)]) for c in ('st_'+g,'say_'+g,'ha_'+g) if c in n0]); print(s,g,'foot mm',[round(float(np.ptp(P[I,j(f+'_ball')][:,[0,2]],axis=0).max())*1000,1) for f in 'lr'],'max step cm',round(float(max(np.linalg.norm(np.diff(P[Z['at'][k]:Z['at'][k]+Z['n'][k]],axis=0),axis=2).max() for k in [n0.index(c) for c in ('st_'+g,'say_'+g,'ha_'+g) if c in n0]))*100,1),end='; ')
    print()

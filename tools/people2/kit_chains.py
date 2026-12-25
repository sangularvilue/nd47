import sys,gzip,json,numpy as np
for f in sys.argv[2:]:
    b=gzip.open(f'{sys.argv[1]}/kit_{f}.bin.gz').read(); n=int(np.frombuffer(b[:4],np.uint32)[0]); H=json.loads(b[4:4+n]); print(H['marks'])
    for c in H['item']['chains']: print(f,c['name'],[[round(x,2) for x in j] for j in c['joints']])

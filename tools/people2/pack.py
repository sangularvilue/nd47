import numpy as np, json, struct
three=lambda v:np.stack([v[...,0],v[...,2],-v[...,1]],-1) # z up, facing -y  ->  y up, facing +z
def merge(parts):
    o={};off=0;ix=[]; ns=max(p.get('set',0) for p in parts)+1; parts=sorted(parts,key=lambda p:p.get('set',0)); o['sets']=[sum(len(p['F']) for p in parts if p.get('set',0)==k)*3 for k in range(ns)]
    for p in parts: ix.append(p['F']+off); off+=len(p['uv'])
    for k in ('V','N','A','uv','J','W','K'): o[k]=np.concatenate([p[k] for p in parts])
    o['F']=np.concatenate(ix); return o
def anim_rows(M): # M: poses x bones x 4x4 (z up) -> rows of 3x4 in three axes
    C=np.array([[1,0,0,0],[0,0,1,0],[0,-1,0,0],[0,0,0,1.]]); Q=C@M@np.linalg.inv(C); return Q[:,:,:3,:].astype(np.float32).reshape(-1)
def write(path,o,M,meta):
    import gzip,meshoptimizer as mo; N=len(o['uv']); F=o['F'].astype(np.uint32)
    W=np.round(o['W']*255).astype(int); W[:,0]+=255-W.sum(1); P=np.clip(np.round(three(o['V'])*12000),-32767,32767).astype(np.int16); A=np.clip(np.round(o['A']*32767),0,32767).astype(np.int16); nn=three(o['N']); nn=np.round(nn/np.maximum(np.linalg.norm(nn,axis=-1,keepdims=True),1e-9)*127).astype(np.int8); nd=P.shape[1]
    # later drapes are stored as differences from the first: rigid parts become zeros and pack away
    dP=P.copy(); dP[:,1:]-=P[:,:1]; dA=A.copy(); dA[:,1:]-=A[:,:1]; dN=nn.copy(); dN[:,1:]-=nn[:,:1]
    parts={'pos':dP.transpose(1,2,0).ravel(),'ao':dA.T.ravel(),'nrm':dN.transpose(1,2,0).ravel(),'uv':np.round(np.clip(o['uv'],0,1)*65535).astype(np.uint16).ravel(),'J':o['J'].astype(np.uint8).ravel(),'W':W.astype(np.uint8).ravel(),'K':np.clip(np.round(o['K']),0,255).astype(np.uint8).ravel(),'ix':F.astype(np.uint32 if N>65535 else np.uint16).ravel(),'anim':anim_rows(M)}
    tn={'int16':'Int16Array','int8':'Int8Array','uint16':'Uint16Array','uint8':'Uint8Array','uint32':'Uint32Array','float32':'Float32Array'}; body=b'';H={}
    for k,a in parts.items(): H[k]=[tn[str(a.dtype)],len(body),len(a)]; b=a.tobytes(); body+=b+b'\0'*(-len(b)%4)
    h=json.dumps({**meta,'sets':o['sets'],'parts':H,'bones':M.shape[1],'drapes':nd,'verts':N}).encode(); h+=b' '*(-len(h)%4); raw=struct.pack('<I',len(h))+h+body; z=gzip.compress(raw,9,mtime=0); open(path+'.gz','wb').write(z); return len(raw),len(z)
def top4(W):
    J=np.argsort(-W,1)[:,:4]; w=np.take_along_axis(W,J,1); return J,w/np.maximum(w.sum(1,keepdims=True),1e-9)

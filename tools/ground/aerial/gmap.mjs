import {register} from 'module';register(process.env.RFT+'/hook.mjs',import.meta.url);globalThis.self=globalThis;globalThis.document={createElement:()=>({getContext:()=>null,style:{}})};globalThis.window=globalThis;globalThis.location={hash:'',search:''};
const fs=await import('fs'),zlib=await import('zlib');const R=process.env.ROOT,sig=await import(R+'/src/signature.js'),{Terrain,TER}=await import(R+'/src/terrain.js'),G=await import(R+'/src/ground.js'),W=await import(R+'/src/world.js');
const d=JSON.parse(fs.readFileSync(R+'/data/campus.json'));let u=Buffer.from(fs.readFileSync(R+'/data/dtm.b64.txt','utf8'),'base64');if(u[0]===0x1f)u=zlib.gunzipSync(u);TER.t=new Terrain(u.buffer.slice(u.byteOffset,u.byteOffset+u.length),d.bounds);sig.prepareSignature(d);
const RD=await import(R+'/src/roads.js');RD.smoothRoads(d);
const maps=new G.GroundMaps(d,{});const tags=JSON.parse(fs.readFileSync(R+'/data/walks.json'));
for(const q of tags.quad||[])maps.poly(0,q.o,q.hl);
const st=[];for(const [f,n] of [['survey','amend'],['squares','repave'],['front','front']]){try{const m=await import(R+`/src/extras/walks/${f}.js`);if(n==='front')m.front(d,maps,st.sq.all.filter(q=>q.quad),tags.pavers,tags.oval);else{const r=m[n](d,maps,tags);if(n==='repave')st.sq=r;}}catch(e){console.log(f,e.message)}}
const w=maps.W,h=maps.H,o=Buffer.alloc(w*h);const A=maps.A;for(let i=0;i<w*h;i++){o[i]=A[i*4+3]>140?4:A[i*4+1]>127?2:(A[i*4]>127||A[i*4+2]>127)?1:0}
const mark=(o0,hl,v)=>{const S=2;let y0=1e9,y1=-1e9;for(const p of o0){y0=Math.min(y0,p[1]);y1=Math.max(y1,p[1])}for(let j=Math.max(0,Math.floor((y0-maps.Y0)*S));j<Math.min(h,Math.ceil((y1-maps.Y0)*S));j++){const xs=maps.spans([o0,...(hl||[])],maps.Y0+(j+.5)/S);for(let k=0;k+1<xs.length;k+=2)for(let i=Math.max(0,Math.ceil((xs[k]-maps.X0)*S-.5));i<=Math.min(w-1,(xs[k+1]-maps.X0)*S-.5);i++)o[j*w+i]=v}};
for(const m of d.mulch||[])mark(m,[],3);for(const a of d.outdoors||[])mark(a.o,a.hl,3);
for(const a of d.areas)if(/pitch|court|turf|playground|sand/.test(a.t))mark(a.o,a.hl,6);
for(const a of d.areas)if(/^water$|fountain/.test(a.t))mark(a.o,a.hl,4);
for(const b of d.buildings)if(b.bt!=='roof')for(const q of b.foot||[b.o])mark(q,b.foot?[]:b.hl,5);
for(const b of d.buildings)if(b.bt==='roof')mark(b.o,b.hl,5);
fs.writeFileSync(process.argv[2],o);console.log(w,h,maps.X0,maps.Y0)
const B=await import(R+'/src/bays.js');fs.writeFileSync(process.argv[2]+'.json',JSON.stringify({areas:d.areas.map((a,i)=>({i,t:a.t,n:a.n,kind:a.kind,o:a.o,hl:a.hl})),roads:d.roads,trees:d.trees.map(t=>[t[0],t[1],t[2]]),mulch:d.mulch,cross:d.props.filter(p=>p.k==='crossing').map(p=>[p.x,p.y,p.a,p.w]),bays:[...B.lotBays(d)].map(([a,l])=>[a.o[0],!!a.rows,l]),plants:d.plants.length}))

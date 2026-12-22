import fs from 'fs';import {Pack,toWorld,D,gather,chunks,compact,lod} from './bake.mjs';import {Terrain} from './terrain.mjs';
const c=JSON.parse(fs.readFileSync(new URL('../../data/',import.meta.url).pathname+'campus.json'));const b=Buffer.from(fs.readFileSync(new URL('../../data/',import.meta.url).pathname+'dtm.b64.txt','utf8'),'base64');
const T=new Terrain(b.buffer.slice(b.byteOffset,b.byteOffset+b.length),c.bounds);const REG=[-128,-125,168,290];
const h=(x,y)=>T.h(x,y);const inR=(x,z)=>x>REG[0]&&x<REG[2]&&z>REG[1]&&z<REG[3];
const SKIP=new Set([0,60,61,385,481]);const skipMat=new Set([4,148,147]);
const mode=process.argv[3];
const isSite=r=>/^(ground|drive|Mesh|Group|Sacred)/.test(r.top)&&!r.inst&&!SKIP.has(r.id)&&!skipMat.has(r.mat);
// split triangles until edges ≤ L (flat ground only), so they follow the grade
function subdiv(v,i,L){const o=[],P=(k)=>v.subarray(k*13,k*13+13);const mid=(a,b)=>{const m=new Float32Array(13);for(let k=0;k<13;k++)m[k]=(a[k]+b[k])/2;return m};const d=(a,b)=>Math.hypot(a[0]-b[0],a[2]-b[2]);
 const rec=(a,b,c,n)=>{const x=d(a,b),y=d(b,c),z=d(c,a),m=Math.max(x,y,z);if(m<=L||n>14){o.push(a,b,c);return}if(m===x){const e=mid(a,b);rec(a,e,c,n+1);rec(e,b,c,n+1)}else if(m===y){const e=mid(b,c);rec(a,b,e,n+1);rec(a,e,c,n+1)}else{const e=mid(c,a);rec(a,b,e,n+1);rec(e,b,c,n+1)}};
 for(let t=0;t<i.length;t+=3)rec(P(i[t]),P(i[t+1]),P(i[t+2]),0);const V=new Float32Array(o.length*13);const K=new Map(),I=new Uint32Array(o.length);let n=0;o.forEach((p,q)=>{const k=p.join();let j=K.get(k);if(j==null){K.set(k,j=n++);V.set(p,j*13)}I[q]=j});return{v:V.slice(0,n*13),i:I};}
function clip(g){const k=[];for(let t=0;t<g.i.length;t+=3){let x=0,z=0;for(let q=0;q<3;q++){x+=g.v[g.i[t+q]*13]/3;z+=g.v[g.i[t+q]*13+2]/3}if(inR(x,z))k.push(g.i[t],g.i[t+1],g.i[t+2])}g.i=new Uint32Array(k);return compact(g.v,g.i);}
import sharp from 'sharp';
async function maskOut(recs){const K=2,W=(REG[2]-REG[0])*K,H=(REG[3]-REG[1])*K,A=Buffer.alloc(W*H*3);
 for(const [cls,g] of gather(recs)){const ch=cls==='asphalt'?1:0;for(let t=0;t<g.i.length;t+=3){const p=[0,1,2].map(q=>{const s=g.i[t+q]*13;return[(g.v[s]-REG[0])*K,(g.v[s+2]-REG[1])*K,g.v[s+1]]});if(p[0][2]>.6)continue;
  const x0=Math.max(0,Math.floor(Math.min(p[0][0],p[1][0],p[2][0]))),x1=Math.min(W-1,Math.ceil(Math.max(p[0][0],p[1][0],p[2][0]))),y0=Math.max(0,Math.floor(Math.min(p[0][1],p[1][1],p[2][1]))),y1=Math.min(H-1,Math.ceil(Math.max(p[0][1],p[1][1],p[2][1])));
  const e=(a,b,x,y)=>(b[0]-a[0])*(y-a[1])-(b[1]-a[1])*(x-a[0]);for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const X=x+.5,Y=y+.5,a=e(p[0],p[1],X,Y),b=e(p[1],p[2],X,Y),c=e(p[2],p[0],X,Y);if((a>=0&&b>=0&&c>=0)||(a<=0&&b<=0&&c<=0))A[(y*W+x)*3+ch]=255}}}
 await sharp(A,{raw:{width:W,height:H,channels:3}}).png({palette:false}).toFile('ship/mask.png');}
if(process.argv[2]==='site'){
 const flat=new Set(['field','band','conc','mulch','gravel','plaza','asphalt']);const near=new Pack(),far=new Pack(),stat={};
 const go=(recs,name,floor)=>{const C=gather(recs);for(const [cls,g0] of C){let g=clip(g0);if(!g.i.length)continue;const fl=floor&&(flat.has(cls)||cls==='plain');
   let m0=lod(g.v,g.i,fl?.0008:.004,1,cls==='plain'?0:1);let m1=lod(m0.v,m0.i,fl?.006:.03,1,cls==='plain'?0:.3);
   if(fl){m0=subdiv(m0.v,m0.i,2.6);m1=subdiv(m1.v,m1.i,4);}
   // furniture and pads ride the grade; flat ground gets a small lift clear of the terrain mesh
   for(const [m,P,s] of [[m0,near,38],[m1,far,150]]){if(fl)for(let q=1;q<m.v.length;q+=13)if(m.v[q]<.2)m.v[q]=m.v[q]*1.15+.03;else m.v[q]+=.03;toWorld(m.v,h);let n=0;for(const l of chunks(m,s).values()){const q=compact(m.v,l);n+=P.mesh(cls,q.v,q.i,{f:fl?1:0})}(stat[name+':'+cls]??=[]).push(Math.round(n));}}};
 const R=D.L.filter(isSite);
 // 0.5 m raster of everything the hero paves or beds: the lawn blades, leaf shrubs and old paths stay off it
 maskOut(R.filter(r=>/^(ground|drive)/.test(r.top)||['Mesh18','Mesh23','Mesh24','Group22'].includes(r.top)));
 go(R.filter(r=>/^(ground|drive)/.test(r.top)&&(r.top!=='drive20'||/GQ_|road|corby/.test(D.mats[r.mat].name+r.name))||['Mesh18','Mesh21','Mesh23','Mesh24','Mesh17','Group22'].includes(r.top)),'floor',true);
 go(R.filter(r=>!(/^(ground|drive)/.test(r.top)&&(r.top!=='drive20'||/GQ_|road|corby/.test(D.mats[r.mat].name+r.name))||['Mesh18','Mesh21','Mesh23','Mesh24','Mesh17','Group22'].includes(r.top))),'obj',false);
 // instanced bollards → merged
 console.log(stat,far.save('site.far.bin'),near.save('site.near.bin'));
 // Sacred Heart statue (CC-BY-4.0 scan)
 {const P=new Pack(),C=gather(D.L.filter(r=>[147,148].includes(r.mat)));for(const [cls,g] of C){const a=lod(g.v,g.i,.0025,1,0),b2=lod(a.v,a.i,.02,1,0);toWorld(a.v,h(...[0,0])*0);const base=h(...(()=>{const TH=.0412241;const x=.43,z=104.9;return[19.4+x*Math.cos(TH)+z*Math.sin(TH),-28.5+x*Math.sin(TH)-z*Math.cos(TH)]})());toWorld(b2.v,0);for(const m of[a,b2])for(let q=1;q<m.v.length;q+=13)m.v[q]+=base+.03;console.log('statue',P.mesh('plain',a.v,a.i,{l:0}),P.mesh('plain',b2.v,b2.i,{l:2}));}P.save('sacredheart.bin');}
}else{
 // plants: thin the leaf cards of each base, keep the matrices
 const P=new Pack();const rnd=(s=>()=>(s=(s*16807)%2147483647)/2147483647)(77);
 const thin=(g,keep,grow)=>{const n=g.v.length/13,p=new Uint32Array(n).map((_,i)=>i),f=x=>{while(p[x]!==x){p[x]=p[p[x]];x=p[x]}return x};for(let t=0;t<g.i.length;t+=3){const a=f(g.i[t]);p[f(g.i[t+1])]=a;p[f(g.i[t+2])]=a;}
  const C=new Map();for(let a=0;a<n;a++){const r=f(a);let q=C.get(r);if(!q)C.set(r,q={s:[0,0,0],n:0,k:rnd()<keep});for(let k=0;k<3;k++)q.s[k]+=g.v[a*13+k];q.n++}
  const v=g.v.slice();for(let a=0;a<n;a++){const q=C.get(f(a));for(let k=0;k<3;k++){const m=q.s[k]/q.n;v[a*13+k]=m+(v[a*13+k]-m)*grow}}const I=[];for(let t=0;t<g.i.length;t+=3)if(C.get(f(g.i[t])).k)I.push(g.i[t],g.i[t+1],g.i[t+2]);return compact(v,new Uint32Array(I));};
 const KEEP={BoxwoodLeaf:[.09,2.7],LavenderFoliage_Silver:[.07,2.6],HostaLeaf_Francee:null};let tot=0;
 for(const r of D.L){if(!r.inst||r.top==='drive20')continue;const m=D.mats[r.mat];const C=gather([{...r}]);let [cls,g]=[...C][0];if(m.map&&m.map.i===73||r.mat===131)cls='leafcard';
  const ins=[];for(let k=0;k<r.inst.length;k+=16){const M=r.inst.slice(k,k+16);if(inR(M[12],M[14]))ins.push(M);}
  if(!ins.length)continue;let a=g;if(KEEP[m.name])a=thin(g,...KEEP[m.name]);else if(r.ni/3>400)a=lod(g.v,g.i,/Tulip/.test(m.name)?.012:.02,.4,.3);
  // matrices to world: T(plan) · R(frame) · M
  const TH=.0412241,cs=Math.cos(TH),sn=Math.sin(TH);const out=ins.flatMap(M=>{const o=M.slice();for(let c0=0;c0<3;c0++){const x=M[c0*4],z=M[c0*4+2];o[c0*4]=x*cs+z*sn;o[c0*4+2]=-(x*sn-z*cs)}const x=M[12],z=M[14],px=19.4+x*cs+z*sn,py=-28.5+x*sn-z*cs;o[12]=px;o[13]=M[13]+h(px,py)+.03;o[14]=-py;return o.map(q=>+q.toFixed(3))});
  let b2=null;tot+=P.mesh(cls,a.v,a.i,{inst:out,icol:r.icol?r.icol.map(q=>+q.toFixed(3)):0,name:m.name})*ins.length;}
 // the clipped shrubs are one merged mesh: cores simplified, leaf cards thinned
 for(const id of[400,401]){const r=D.L.find(q=>q.id===id);const C=gather([r]);let[cls,g]=[...C][0];if(r.mat===131)cls='leafcard';g=clip(g);const a=id===400?thin(g,.3,1.6):lod(g.v,g.i,.03,1,0);toWorld(a.v,h);let n=0;for(const l of chunks(a,60).values()){const q=compact(a.v,l);n+=P.mesh(cls,q.v,q.i,{name:'shrub'})}console.log(id,n);}
 const trees=D.trees.map(t=>{const TH=.0412241;return{x:+(19.4+t.x*Math.cos(TH)+t.z*Math.sin(TH)).toFixed(2),y:+(-28.5+t.x*Math.sin(TH)-t.z*Math.cos(TH)).toFixed(2),sp:t.sp,s:+t.s.toFixed(3),sy:+(t.sy??t.s).toFixed(3),r:inR(t.x,t.z)?1:0}});
 fs.writeFileSync('ship/trees.json',JSON.stringify(trees));console.log('inst tris',tot,P.save('plants.bin'));}

// node bake.mjs <building|site|plants>  →  ship/<name>.{far,near,hi}.bin
import fs from 'fs';import {D,gather,chunks,compact,lod,E} from './lod.mjs';
const [,,what]=process.argv;const TH=.0412241,A0=[19.4,-28.5],ex=Math.cos(TH),ey=Math.sin(TH);
export const plan=(x,z)=>[A0[0]+x*ex+z*ey,A0[1]+x*ey-z*ex];
export const REG=[-128,-125,168,290];
const G={MainBuilding1:223.95,Basilica2:222.65,Sorin3:222.97,Washington4:223.7,KofC5:223.07,LaFortune6:223.33,Walsh7:223.36,Crowley8:223.26,HayesHurley9:223.62,StEdwards10:223.84,ZahmCavanaugh11:223.7};
const roughMean=JSON.parse(fs.readFileSync('roughmean.json'));
for(const m of D.mats)if(m.rough&&roughMean[m.rough.i]!=null)m.r*=roughMean[m.rough.i];
// hero frame → nd47 world (x, h, −y): rotate, then a building offset or the terrain
function toWorld(v,h){for(let s=0;s<v.length;s+=13){const [px,py]=plan(v[s],v[s+2]);const nx=v[s+3],nz=v[s+5];v[s+1]+=typeof h==='number'?h:h(px,py);v[s]=px;v[s+2]=-py;v[s+3]=nx*ex+nz*ey;v[s+5]=-(nx*ey-nz*ex);}return v;}
const cl=(x,a,b)=>x<a?a:x>b?b:x;
class Pack{constructor(){this.b=[];this.o=0;this.m=[];}
 put(u){const r=[this.o,u.length];this.b.push(Buffer.from(u));this.o+=u.length;const p=(4-this.o%4)%4;if(p){this.b.push(Buffer.alloc(p));this.o+=p;}return r;}
 mesh(cls,v,i,x={}){if(!i.length)return 0;const [rm,n]=E.reorderMesh(i,true,true);const N=v.length/13;const lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9],ul=[1e9,1e9],uh=[-1e9,-1e9];
  for(let s=0;s<v.length;s+=13){for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],v[s+k]);hi[k]=Math.max(hi[k],v[s+k]);}for(let k=0;k<2;k++){ul[k]=Math.min(ul[k],v[s+6+k]);uh[k]=Math.max(uh[k],v[s+6+k]);}}
  const tile=!/^d\d/.test(cls);if(tile)for(let k=0;k<2;k++){const f=Math.floor(ul[k]);ul[k]-=f;uh[k]-=f;for(let s=6+k;s<v.length;s+=13)v[s]-=f;}
  const sc=Math.max(hi[0]-lo[0],hi[1]-lo[1],hi[2]-lo[2])||1,us=Math.max(uh[0]-ul[0],uh[1]-ul[1])||1;const buf=Buffer.alloc(n*20);
  for(let a=0;a<N;a++){const t=rm[a];if(t===0xffffffff)continue;const s=a*13,o=t*20;for(let k=0;k<3;k++)buf.writeUInt16LE(Math.round((v[s+k]-lo[k])/sc*65535),o+k*2);
   for(let k=0;k<3;k++)buf.writeInt8(Math.round(cl(v[s+3+k],-1,1)*127),o+8+k);buf.writeInt8(Math.round(cl(v[s+12],0,1)*127),o+11);
   for(let k=0;k<2;k++)buf.writeUInt16LE(cl(Math.round((v[s+6+k]-ul[k])/us*65535),0,65535),o+12+k*2);
   for(let k=0;k<3;k++)buf[o+16+k]=cl(Math.round(Math.sqrt(Math.max(0,v[s+8+k])/4)*255),0,255);buf[o+19]=Math.round(cl(v[s+11],0,1)*255);}
  // unused verts removed by reorderMesh; indices were rewritten in place
  const ib=E.encodeIndexBuffer(new Uint8Array(i.buffer,i.byteOffset,i.byteLength),i.length,4),vb=E.encodeVertexBufferLevel(new Uint8Array(buf),n,20,3,0);
  this.m.push({c:cls,n,i:i.length,v:this.put(vb),x:this.put(ib),lo:lo.map(q=>+q.toFixed(4)),s:+sc.toFixed(5),u:ul.map(q=>+q.toFixed(4)),us:+us.toFixed(5),h:hi.map(q=>+q.toFixed(2)),...x});return i.length/3;}
 save(f,x={}){const j=Buffer.from(JSON.stringify({m:this.m,...x}));const pad=(4-(j.length+4)%4)%4;const h=Buffer.alloc(4);h.writeUInt32LE(j.length+pad);const out=Buffer.concat([h,j,Buffer.alloc(pad,32),...this.b]);fs.writeFileSync('ship/'+f,out);return out.length;}}
const log=[];
if(G[what]&&!process.argv[1].endsWith("site.mjs")){const C=gather(D.L.filter(r=>r.top===what&&!r.inst&&![119].includes(r.mat)));const far=new Pack(),near=new Pack(),hi=new Pack();const T=[0,0,0,0];
 for(const [c,g] of C){toWorld(g.v,G[what]-223);const uw=c==='plain'||/^glass/.test(c)?0:1;
  const w=compact(g.v,g.i);const U=c==='lime'||c.startsWith('slate')?[.15,.02,0,0]:[1,.3,.03,0].map(q=>q*uw);
  const m0=lod(w.v,w.i,.006,1,U[0]*uw);
  for(const l of chunks(m0,26).values()){const q=compact(m0.v,l);T[0]+=hi.mesh(c,q.v,q.i);}
  const m1=lod(m0.v,m0.i,.022,.8,U[1]);T[1]+=near.mesh(c,m1.v.slice(),m1.i.slice());
  const m2=lod(m1.v,m1.i,.09,.5,U[2]);T[2]+=far.mesh(c,m2.v.slice(),m2.i.slice(),{l:2});
  const m3=lod(m2.v,m2.i,.3,.3,0);T[3]+=far.mesh(c,m3.v.slice(),m3.i.slice(),{l:3});}
 console.log(what,T.map(Math.round),far.save(what+'.far.bin'),near.save(what+'.near.bin'),hi.save(what+'.hi.bin'));}
export {Pack,toWorld,D,gather,chunks,compact,lod};

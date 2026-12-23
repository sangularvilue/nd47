import fs from 'fs';import {MeshoptDecoder as M} from './dec.mjs';await M.ready;
const D=process.argv[2]+'/assets/godquad/';const out=[];
const b=new Uint8Array(fs.readFileSync(D+'site.near.bin')),n=new DataView(b.buffer,b.byteOffset).getUint32(0,true),j=JSON.parse(new TextDecoder().decode(b.subarray(4,4+n))),B=b.subarray(4+n);
for(const m of j.m){if(!m.f)continue;const v=new Uint8Array(m.n*20),x=new Uint8Array(m.i*4);M.decodeVertexBuffer(v,m.n,20,B.subarray(m.v[0],m.v[0]+m.v[1]));M.decodeIndexBuffer(x,m.i,4,B.subarray(m.x[0],m.x[0]+m.x[1]));
const u=new Uint16Array(v.buffer),i=new Uint32Array(x.buffer),nn=new Int8Array(v.buffer);const k=m.s/65535,t=[];for(const q of i)t.push(+(m.lo[0]+u[q*10]*65535*k/65535*1).toFixed(3),0,+(m.lo[2]+u[q*10+2]*k).toFixed(3),nn[q*20+9]);out.push({c:m.c,t,s:m.s,lo:m.lo,h:m.h});}
fs.writeFileSync('/tmp/godquad_tri.json',JSON.stringify(out));console.log(out.length,out[0].s,out[0].t.slice(0,12),out[0].lo,out[0].h);

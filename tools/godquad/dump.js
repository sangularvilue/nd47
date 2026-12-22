import * as THREE from 'three';
import { makeMaterials } from '/js/materials.js'; import { buildWorld } from '/js/world.js';
const r=new THREE.WebGLRenderer({canvas:document.getElementById('c')});const scene=new THREE.Scene();const mats=makeMaterials(r);
const w=await buildWorld(scene,mats,r,()=>{},{});scene.updateMatrixWorld(true);
const post=(p,b)=>fetch(p,{method:'POST',body:b});
const imgs=new Map(),texs=[];
async function tex(t){if(!t||!t.image)return null;const im=t.image;let k=imgs.get(im);if(k==null){k=imgs.size;imgs.set(im,k);const W=im.width,H=im.height,c=document.createElement('canvas');const s=Math.min(1,2048/Math.max(W,H));c.width=W*s;c.height=H*s;const x=c.getContext('2d');
  if(im.data){return null}x.drawImage(im,0,0,c.width,c.height);const b=await new Promise(q=>c.toBlob(q,'image/png'));await post('/tex_'+k+'.png',b);texs[k]={w:W,h:H,src:im.src?new URL(im.src).pathname:'canvas'};}
 return {i:k,rep:t.repeat.toArray(),off:t.offset.toArray(),flip:t.flipY,wrap:t.wrapS};}
const M=new Map(),ML=[];
async function mat(m){if(M.has(m))return M.get(m);const i=ML.length;M.set(m,i);ML.push(0);ML[i]={name:m.name,type:m.type,col:m.color?.toArray(),r:m.roughness,m:m.metalness,ns:m.normalScale?.toArray(),env:m.envMapIntensity,side:m.side,at:m.alphaTest,tr:m.transparent,op:m.opacity,em:m.emissive?.toArray(),emi:m.emissiveIntensity,vc:m.vertexColors,weather:m.userData.weather,obc:m.onBeforeCompile?.toString().length,ck:m.customProgramCacheKey?.().toString().slice(0,60),
 map:await tex(m.map),nor:await tex(m.normalMap),rough:await tex(m.roughnessMap),alpha:await tex(m.alphaMap),ao:await tex(m.aoMap),bump:await tex(m.bumpMap),bs:m.bumpScale,cc:m.clearcoat};return i;}
function pack(g,M4){const n=g.attributes.position.count,ix=g.index?g.index.array:null,N=ix?ix.length:n;const p=new Float32Array(n*3),q=new Float32Array(n*3),u=new Float32Array(n*2),c=new Float32Array(n*3).fill(1);const v=new THREE.Vector3(),nm=M4?new THREE.Matrix3().getNormalMatrix(M4):null;const A=g.attributes;if(!A.normal)g.computeVertexNormals();
 for(let i=0;i<n;i++){v.fromBufferAttribute(A.position,i);if(M4)v.applyMatrix4(M4);p[i*3]=v.x;p[i*3+1]=v.y;p[i*3+2]=v.z;v.fromBufferAttribute(g.attributes.normal,i);if(nm)v.applyMatrix3(nm).normalize();q[i*3]=v.x;q[i*3+1]=v.y;q[i*3+2]=v.z;if(A.uv){u[i*2]=A.uv.getX(i);u[i*2+1]=A.uv.getY(i)}if(A.color){c[i*3]=A.color.getX(i);c[i*3+1]=A.color.getY(i);c[i*3+2]=A.color.getZ(i)}}
 // dedupe on quantised attributes
 const K=new Int32Array(n*4);for(let i=0;i<n;i++){const h=i*4;K[h]=Math.round(p[i*3]*4000)*73856093^Math.round(q[i*3]*60);K[h+1]=Math.round(p[i*3+1]*4000)*19349663^Math.round(q[i*3+1]*60)<<4;K[h+2]=Math.round(p[i*3+2]*4000)*83492791^Math.round(q[i*3+2]*60)<<8;K[h+3]=(Math.round(u[i*2]*1000)*2654435^Math.round(u[i*2+1]*1000)*97531)^(Math.round(c[i*3]*200)+Math.round(c[i*3+1]*200)*256+Math.round(c[i*3+2]*200)*65536);}
 let sz=1;while(sz<n*2)sz*=2;const T=new Int32Array(sz).fill(-1),map=new Uint32Array(n);let U=0;const o=new Float32Array(n*11);
 for(let i=0;i<n;i++){const a=K[i*4],b=K[i*4+1],d=K[i*4+2],e=K[i*4+3];let h=(Math.imul(a^(a>>>15),0x2c1b3c6d)^Math.imul(b^(b>>>13),0x297a2d39)^Math.imul(d^(d>>>12),0x1b873593)^Math.imul(e^(e>>>16),0x85ebca6b));h=(h^h>>>15)&(sz-1);for(;;){const j=T[h];if(j<0){T[h]=i;map[i]=U;const k=U*11;o.set(p.subarray(i*3,i*3+3),k);o.set(q.subarray(i*3,i*3+3),k+3);o.set(u.subarray(i*2,i*2+2),k+6);o.set(c.subarray(i*3,i*3+3),k+8);U++;break;}if(K[j*4]===a&&K[j*4+1]===b&&K[j*4+2]===d&&K[j*4+3]===e){map[i]=map[j];break;}h=(h+1)&(sz-1);}}
 const I=[];const out=new Uint32Array(N);let t=0;for(let i=0;i+2<N;i+=3){const a=map[ix?ix[i]:i],b=map[ix?ix[i+1]:i+1],d=map[ix?ix[i+2]:i+2];if(a===b||b===d||a===d)continue;out[t++]=a;out[t++]=b;out[t++]=d;}
 return{v:o.slice(0,U*11),i:out.slice(0,t)};}
const L=[];let id=0;const skipTop=new Set(['trees']);
for(let ci=0;ci<scene.children.length;ci++){const top=scene.children[ci];if(skipTop.has(top.name))continue;const todo=[];top.traverse(o=>{if(o.isMesh&&o.visible)todo.push(o)});
 for(const o of todo){if(o.isSkinnedMesh){continue}const g=o.geometry;const m=Array.isArray(o.material)?o.material[0]:o.material;const mi=await mat(m);const inst=o.isInstancedMesh;const P=pack(g,inst?null:o.matrixWorld);const rec={id:id++,top:(top.name||top.type)+ci,name:o.name,par:o.parent.name,mat:mi,nv:P.v.length/11,ni:P.i.length};if(inst){const a=[];const q=new THREE.Matrix4();for(let k=0;k<o.count;k++){o.getMatrixAt(k,q);q.premultiply(o.matrixWorld);a.push(...q.elements.map(x=>+x.toFixed(4)))}rec.inst=a;rec.icol=o.instanceColor?Array.from(o.instanceColor.array.slice(0,o.count*3)):null}
  await post('/m'+rec.id+'.v',P.v.buffer);await post('/m'+rec.id+'.i',P.i.buffer);L.push(rec);}}
await post('/index.json',JSON.stringify({L,mats:ML,texs,trees:w.trees}));await post('/done','x');

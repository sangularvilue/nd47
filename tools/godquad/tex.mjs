import fs from 'fs';import sharp from 'sharp';
const D=JSON.parse(fs.readFileSync('out/index.json'));const rm={};const {classOf}=await import('./lod.mjs');fs.mkdirSync('ship/tex',{recursive:true});const man={};
for(const m of D.mats){if(!m.map)continue;const c=classOf(m);if(m.rough){const s=await sharp(`out/tex_${m.rough.i}.png`).stats();rm[m.rough.i]=s.channels[1].mean/255;}
 if(man[c]||m.map.i===73)continue;const t=D.texs[m.map.i];const small=/^d\d/.test(c);let W=Math.min(1024,t.w),H=Math.min(1024,t.h);if(!small){W=Math.min(W,1024);}
 await sharp(`out/tex_${m.map.i}.png`).resize(W,H,{fit:'fill'}).webp({quality:84}).toFile(`ship/tex/${c}.webp`);
 const st=await sharp(`out/tex_${m.map.i}.png`).stats();man[c]={flip:m.map.flip,ns:m.ns?.[0],w:m.weather,at:m.at,side:m.side,rgb:st.channels.slice(0,3).map(x=>Math.round(x.mean))};
 if(m.nor){await sharp(`out/tex_${m.nor.i}.png`).resize(W,H,{fit:'fill'}).webp({quality:88}).toFile(`ship/tex/${c}_n.webp`);man[c].n=1;}}
fs.writeFileSync('roughmean.json',JSON.stringify(rm));fs.writeFileSync('ship/tex.json',JSON.stringify(man));console.log(rm,man);

// ROOT=<worktree> node stage.cjs <outdir> <module[,module]> name=x,h,y,tx,th,ty[,fov] ...   small scene, one module
const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path');
const root=process.env.ROOT,cache=process.env.CDN||'cdn';
const T={'.html':'text/html','.js':'text/javascript','.json':'application/json','.jpg':'image/jpeg','.webp':'image/webp','.png':'image/png','.txt':'text/plain'};
const srv=http.createServer((q,r)=>{const p=path.join(root,decodeURIComponent(q.url.split('?')[0]));fs.readFile(p,(e,b)=>{if(e){console.log('404',q.url);r.writeHead(404);return r.end()}r.writeHead(200,{'Content-Type':T[path.extname(p)]||'application/octet-stream'});r.end(b)})});
(async()=>{await new Promise(r=>srv.listen(0,r));const [,,out,mod,...views]=process.argv;fs.mkdirSync(out,{recursive:true});
const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const pg=await b.newPage({viewport:{width:+(process.env.W||960),height:+(process.env.H||540)}}),logs=[];
pg.on('console',m=>{if(/error|warn/.test(m.type()))logs.push(m.text().slice(0,400))});pg.on('pageerror',e=>logs.push('PAGEERR '+e.stack.slice(0,600)));
await pg.route(/^https:/,rt=>{const f=path.join(cache,encodeURIComponent(rt.request().url()).slice(0,200));return fs.existsSync(f)?rt.fulfill({body:fs.readFileSync(f),contentType:'text/javascript',headers:{'access-control-allow-origin':'*'}}):rt.continue()});
const t=Date.now();await pg.goto(`http://localhost:${srv.address().port}/tools/stage.html?m=${mod}&${process.env.Q||''}`);
await pg.waitForFunction(()=>window.__stage,null,{polling:200,timeout:90000}).catch(e=>logs.push(e.message.slice(0,200)));
if(await pg.evaluate(()=>!!window.__stage))for(const v of views){const [n,s]=v.split('='),a=s.split(',').map(Number);const d=await pg.evaluate(a=>__stage.shot(a.slice(0,3),a.slice(3,6),a[6]||50),a);fs.writeFileSync(`${out}/${n}.jpg`,Buffer.from(d.split(',')[1],'base64'));console.log(n,(Date.now()-t)/1000)}
if(process.env.EV)console.log(JSON.stringify(await pg.evaluate(process.env.EV)));
console.log(logs.filter(l=>!/GPU stall|toNonIndexed|clip failed/.test(l)).slice(0,12).join('\n'));await b.close();process.exit(0)})();

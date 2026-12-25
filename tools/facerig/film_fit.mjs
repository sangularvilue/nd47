// node tools/facerig/film_fit.mjs : measured skin colours through a copy of the daylight film (film_look.mjs); looks for slope and pivot of src/people2/face/film.js. g = slope, m = pivot, E = light of the stage read off the grey ball
import {dl,enc,lin} from './film_look.mjs'; const A={light:[.78,.6,.5].map(lin),mid:[.62,.44,.34].map(lin),dark:[.33,.21,.16].map(lin),grey:[.5,.5,.5]};
const sun=[2.77,2.38,1.82], sky=[.13,.14,.15], T={light:[225,180,155],mid:[179,127,98],dark:[95,61,46]};
const E=(nl)=>sun.map((s,i)=>s*nl+sky[i]);
const run=(c,e,g,m)=>dl(c.map((a,i)=>{const x=a*e[i];return m**(1-g)*x**g;})).map(enc);
console.log('grey sun .8',dl(E(.8).map(e=>e*.5)).map(enc),'shade',dl(sky.map(e=>e*.5)).map(enc));
for(const g of [1,.8,.7,.6,.55,.5]) { let b=[9e9]; for(let m=.05;m<1.5;m*=1.03){let s=0;for(const k in T){const r=run(A[k],E(.75),g,m);s+=r.reduce((q,v,i)=>q+(v-T[k][i])**2,0);} if(s<b[0])b=[s,m];} const m=b[1]; console.log('g',g,'m',m.toFixed(3),'err',Math.sqrt(b[0]/9).toFixed(0),...['light','mid','dark'].map(k=>k+' sun '+run(A[k],E(.75),g,m)+' full '+run(A[k],E(1),g,m)+' shade '+run(A[k],sky,g,m)+' shade x2 '+run(A[k],sky.map(v=>v*2),g,m)+' |')); }

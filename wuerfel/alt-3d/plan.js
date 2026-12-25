// Plant: Loesung in Roboterschritte uebersetzen. K = kippen, D = ganzer Wuerfel drehen, T = untere Ebene drehen
(function(g){
const FL='URFDLB'; // o = welche Wuerfelseite zeigt nach [oben,rechts,vorne,unten,links,hinten]
const kipp=o=>[o[5],o[1],o[0],o[2],o[4],o[3]], dreh=o=>[o[0],o[2],o[4],o[3],o[5],o[1]]; // kipp: hinten->oben; dreh: +90 Grad von oben gegen die Uhr
const T={K:2.5,D:[0,1.9,2.4,1.9],T:[0,.9,1.4,.9]};
function wege(o0){const d=new Map([[o0.join(''),[0,[]]]]),q=[[0,o0,[]]];while(q.length){q.sort((a,b)=>a[0]-b[0]);const[c,o,p]=q.shift();if(d.get(o.join(''))[0]<c)continue;const n=[[kipp(o),T.K,'K']];let e=o;if(!(p.length&&p[p.length-1][0]=='D'))for(let i=1;i<4;i++){e=dreh(e);n.push([e,T.D[i],'D'+i])}for(const[x,k,s]of n){const w=d.get(x.join(''));if(!w||w[0]>c+k+1e-9){d.set(x.join(''),[c+k,[...p,s]]);q.push([c+k,x,[...p,s]])}}}return d}
const cache={};
function plan(sol,start){let Z=new Map([[start.join(''),[0,[]]]]);for(const m of sol){const f=m[0],n=m[1]=='2'?2:m[1]=="'"?3:1,N=new Map();for(const[k,[c,p]]of Z){const W=cache[k]??=wege([...k]);for(const[o,[w,q]]of W)if(o[3]==f){const t=c+w+T.T[n],a=N.get(o);if(!a||a[0]>t)N.set(o,[t,[...p,...q,'T'+n]])}}Z=N}return[...Z].map(([o,[c,p]])=>({o:[...o],t:c,p})).sort((a,b)=>a.t-b.t)[0]}
g.Plan={plan,kipp,dreh,T};
})(typeof window=='undefined'?globalThis:window);

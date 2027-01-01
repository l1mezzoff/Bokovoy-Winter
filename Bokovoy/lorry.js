// Рабочий грузовик: из каких частей он собран и какие листы у его кабины мнутся. Одни и те же числа берут truck10() в game.js,
// который его рисует, и dents.js, который готовит мятую копию. Без three.js, поэтому форму можно проверить в Node.
//   lorryShape.BOXES   части целого грузовика по порядку: [отделка, цвет, середина, размер, радиус скругления]. Отделка — имя сетки
//   lorryShape.pack()  то же в виде кузова из sedans-data.js, {rows, bytes, unit}: строка — [панель, отделка, точек, номеров, начало],
//                      unit — сколько метров в единице записи. Кабина здесь с проёмами под стёклами, внутри неё темно
// Оси кузова как везде: +X вправо, +Y вверх, −Z вперёд, метры. Чья часть отлетает и бьётся, написано в parts.js и crash.js.
'use strict';
const lorryShape=(()=>{
const COAL=0x202935,RED=0xb83829,DARK=0x151e2a,BOXES=[
 ['frame',COAL,[0,.68,0],[2.25,.4,7.27]],
 ['paint',RED,[0,1.79,-2.62],[2.42,2.25,2.16],.14],
 ['glass',0x293d4b,[0,2.2,-2.64],[2.44,1,2.17],.094],
 ['grille',0x151f26,[0,1.27,-3.713],[1.54,.59,.09]],
 ...[0,1,2,3,4].map(i=>['strip',0x8e9fa8,[0,1.04+i*.115,-3.767],[1.49,.033,.02]]),
 ['cargo',0xced6db,[0,2.12,1.19],[2.49,2.63,5.25]],
 ['door',0x324760,[0,2,3.825],[2.45,2.42,.09]],
 ['orange',0xff9439,[0,1.29,3.884],[2.45,.086,.04]],
 ['bumper',DARK,[0,.55,3.79],[2.46,.17,.22]],
 ['bumper',DARK,[0,.57,-3.63],[2.44,.27,.25]],
 ...[-1,1].flatMap(s=>[
  ['clear',0xf6f2de,[s*.98,1.19,-3.724],[.36,.25,.06]],
  ['mirror',COAL,[s*1.35,2.44,-3.38],[.38,.062,.07]],['mirror',COAL,[s*1.5,2.21,-3.39],[.14,.48,.21]],
  ['pillar',RED,[s*1.19,2.12,-3.58],[.08,1.15,.095]],
  ['blue',0x374963,[s*1.25,2.07,1.19],[.03,1.06,5.24]],['yellow',0xef8929,[s*1.25,1.44,1.19],[.038,.12,5.24]],
  ['lamp',0xff3420,[s*.918,.779,3.847],[.51,.19,.09]],
  ...[.075,1.118].map(k=>['rod',0x96a3b2,[k*s,1.99,3.914],[.037,2.32,.036]])])
];
// Чего у целого грузовика не видно: темнота в кабине, чаша и линза за стеклом фары.
const HIDDEN=[['inside',0,[0,1.83,-2.55],[2.3,1.98,1.98]],...[-1,1].flatMap(s=>[['bowl',0,[s*.98,1.19,-3.703],[.34,.23,.012]],['lens',0,[s*.98,1.19,-3.712],[.22,.16,.012]]])];

// ---------- Треугольники ----------
// Грань скруглённой коробки [середина, размер, r], как у curvedBox() в game.js. e — куда она смотрит: 0 x, 1 y, 2 z, side — ±1.
// u и v — линии сетки по двум другим осям от середины коробки, skip(u,v) — здесь проём.
const AXES=[[1,2],[0,2],[0,1]];
function wall(out,[c,size,r],e,side,us,vs,skip=()=>false){
 const m=size.map(v=>v/2),[a,b]=AXES[e],P=[],at=(u,v)=>{
  const q=[0,0,0];q[e]=side*m[e];q[a]=u;q[b]=v;const core=q.map((x,i)=>Math.min(m[i]-r,Math.max(r-m[i],x))),d=q.map((x,i)=>x-core[i]),l=Math.hypot(...d);
  return{p:core.map((x,i)=>x+d[i]/l*r+c[i]),n:d.map(x=>x/l)}};
 for(const u of us)for(const v of vs)P.push(at(u,v));
 for(let i=0;i<us.length-1;i++)for(let j=0;j<vs.length-1;j++){if(skip((us[i]+us[i+1])/2,(vs[j]+vs[j+1])/2))continue;const k=i*vs.length+j;quad(out,P[k],P[k+vs.length],P[k+vs.length+1],P[k+1])}
}
// Четыре угла по кругу — два треугольника, повёрнутые наружу: по нормали первого угла. Общий угол соседних граней записан один раз.
function quad(out,a,b,c,d){
 const face=(a,b,c)=>{const u=b.p.map((v,i)=>v-a.p[i]),v=c.p.map((v,i)=>v-a.p[i]),n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];if(Math.hypot(...n)<1e-9)return;
  if(n[0]*a.n[0]+n[1]*a.n[1]+n[2]*a.n[2]<0)[b,c]=[c,b];for(const q of [a,b,c]){if(!out.at.has(q)){out.at.set(q,out.P.length/3);out.P.push(...q.p);out.N.push(...q.n)}out.F.push(out.at.get(q))}};
 face(a,b,c);face(a,c,d)
}
function cube(out,c,size){
 const m=size.map(v=>v/2);
 for(let e=0;e<3;e++)for(const s of [-1,1]){const [a,b]=AXES[e],n=[0,0,0];n[e]=s;const q=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>{const p=[...c];p[e]+=s*m[e];p[a]+=u*m[a];p[b]+=v*m[b];return{p,n}});quad(out,...q)}
}
// Линии сетки: края со скруглением — как у целой кабины, чтобы мятая копия до удара не отличалась.
const rounded=(m,r,...inner)=>[-m,r/2-m,r-m,...inner,m-r,m-r/2,m];
let packed=null;const UNIT=1.25e-4,PANEL={glass:7,grille:15,strip:15,clear:15,bowl:15,lens:15};
function pack(){
 if(packed)return packed;
 const sets=new Map(),to=(panel,finish)=>{const k=panel+finish;if(!sets.has(k))sets.set(k,{panel,finish,P:[],N:[],F:[],at:new Map()});return sets.get(k)},box=k=>BOXES.find(q=>q[0]===k).slice(2);
 // Кабина: перёд, крыша и борта. Низ стоит на раме, зад не виден. Проёмы чуть меньше стёкол, за решёткой тоже проём.
 const cab=box('paint'),red=to(0,'paint'),[cx,cy,cz]=cab[1].map(v=>v/2),r=cab[2],Y=rounded(cy,r,1.03-1.79,1.51-1.79,1.79-1.79,2.61-1.79),X=rounded(cx,r,-1.03,-.72,.72,1.03),Z=rounded(cz,r,-.82,.88),glazed=v=>v>0&&v<.82;
 wall(red,cab,2,-1,X,Y,(x,y)=>Math.abs(x)<1.03&&glazed(y)||Math.abs(x)<.72&&y>-.76&&y<-.28);wall(red,cab,1,1,X,Z);
 for(const s of [-1,1])wall(red,cab,0,s,Y,Z,(y,z)=>glazed(y)&&z>-.82&&z<.88);
 // Стёкла — одна лента вокруг кабины: лобовое заходит за углы до стойки, дальше боковые.
 const band=box('glass'),[gx,gy,gz]=band[1].map(v=>v/2),q=band[2],post=-3.58+2.64,V=rounded(gy,q);
 wall(to(7,'glass'),band,2,-1,rounded(gx,q),V);for(const s of [-1,1]){wall(to(7,'glass'),band,0,s,V,[-gz,q/2-gz,q-gz,post]);wall(to(s<0?9:10,'glass'),band,0,s,V,[post,gz-q,gz-q/2,gz])}
 for(const [k,,c,size] of [...BOXES,...HIDDEN])if(k!=='paint'&&k!=='glass')cube(to(k==='mirror'?c[0]<0?11:12:PANEL[k]??0,k),c,size);
 // Запись: точки по 6 байт, нормали по 3, потом номера.
 let size=0;const rows=[...sets.values()].map(({panel,finish,P,F})=>{const n=P.length/3,row=[panel,finish,n,F.length,size];size+=n*9+(n&1)+F.length*2;return row}),bytes=new ArrayBuffer(size);
 [...sets.values()].forEach(({P,N,F},i)=>{const [,,n,m,off]=rows[i];new Int16Array(bytes,off,n*3).set(P.map(v=>Math.round(v/UNIT)));new Int8Array(bytes,off+n*6,n*3).set(N.map(v=>Math.round(v*127)));new Uint16Array(bytes,off+n*9+(n&1),m).set(F)});
 return packed={rows,bytes,unit:UNIT}
}
return{BOXES,pack}
})();
if(typeof module==='object')module.exports=lorryShape;

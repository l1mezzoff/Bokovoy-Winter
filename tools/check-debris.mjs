// Движение обломков из Bokovoy/debris.js: сначала расчёт в Node, потом настоящая игра в скрытом окне.
// Запуск: node tools/check-debris.mjs, около полутора минут. С ключом --calc — только расчёт, без окна, --tell — строка о каждой аварии.
// Глубину, зазоры и время меряет сама проверка: своими точками на поверхности детали и своей формулой, а не той, что в расчёте.
import {createRequire} from 'node:module';import fs from 'node:fs';import vm from 'node:vm';import {withGame} from './game.mjs';
const need=createRequire(import.meta.url),C=need('../Bokovoy/crash.js'),D=need('../Bokovoy/debris.js'),file=n=>fs.readFileSync(new URL('../Bokovoy/'+n,import.meta.url),'utf8');let bad=0;
const ok=(name,pass,info='')=>{if(!pass)bad++;console.log((pass?'  да  ':'  НЕТ ')+name.padEnd(62)+(info?' '+info:''))},cm=v=>(v*100).toFixed(1),DT=1/60;
const dice=seed=>()=>{seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};

// ---------- Настоящий Mark II ----------
// Треугольники кузова по деталям, теми же правилами, что режет parts.js.
const pack=vm.runInNewContext(file('sedans-data.js')+';sedanPacks')[0],bytes=new Uint8Array(Buffer.from(pack.data,'base64')).buffer;
const {piece}=vm.runInNewContext(file('parts.js')+';carParts.cars[0]',{THREE:new Proxy({},{get:()=>function(){}}),carCrash:C}),body={};
for(const [p,k,nv,ni,off] of pack.rows){if(p>18&&p!==20)continue;const v=new Int16Array(bytes,off,nv*3),ix=new Uint16Array(bytes,off+nv*9+(nv&1),ni);
 for(let q=0;q<ni;q+=3){const t=[0,1,2].flatMap(e=>[0,1,2].map(w=>v[ix[q+e]*3+w]*1e-4)),id=piece(p,k,(t[0]+t[3]+t[6])/3,(t[1]+t[4]+t[7])/3,(t[2]+t[5]+t[8])/3);(body[id]??=[]).push(...t)}}
// Номера в игре — отдельные сетки: здесь это пластины.
const slab=(a,b,c)=>{const out=[];for(const [n,u,v] of [[0,1,2],[1,2,0],[2,0,1]])for(const s of [-1,1]){const h=[a,b,c],q=(i,j)=>{const p=[0,0,0];p[n]=s*h[n];p[u]=i*h[u];p[v]=j*h[v];return p};out.push(...q(-1,-1),...q(1,-1),...q(1,1),...q(-1,-1),...q(1,1),...q(-1,1))}return out};
for(const [k,y,z] of [['plateF',.455,-2.2186],['plateR',.47,2.49]])body[k]=slab(.256,.06,.006).map((v,i)=>v+[0,y,z][i%3]);
// Колесо — обод с боками, середина в at. В кузов оно не входит: в игре это отдельная сетка на оси.
const rim=(at,R=.32,H=.1)=>{const tri=[];for(let i=0;i<32;i++){const a=i/16*Math.PI,b=(i+1)/16*Math.PI,p=(x,t,r=R)=>[x,Math.cos(t)*r,Math.sin(t)*r];tri.push(...p(-H,a),...p(-H,b),...p(H,a),...p(H,a),...p(-H,b),...p(H,b),...p(-H,a),...p(-H,b),...p(-H,a,.05),...p(H,a),...p(H,b),...p(H,a,.05))}return Float32Array.from(tri.map((v,i)=>v+at[i%3]))};
const corner=k=>{const n=C.CORNERS.indexOf(k),[x,z,R]=C.WHEELS[0][n>>1];return rim([n%2?x:-x,R,z],R)};
const list=Object.entries(body).map(([part,tri])=>({part,tri:Float32Array.from(tri)})),form=D.finish(D.mould(list));

// ---------- Мерки ----------
const turn=([x,y,z,w],[a,b,c])=>{const u=2*(y*c-z*b),v=2*(z*a-x*c),t=2*(x*b-y*a);return[a+w*u+y*t-z*v,b+w*v+z*u-x*t,c+w*t+x*v-y*u]};
// Случайные точки на поверхности детали: там, где у расчёта своих точек нет.
function skin(tri,n,rnd){const S=[],sum=[];let all=0;for(let i=0;i<tri.length;i+=9){const [a,b,c,d,e,f,g,h,k]=tri.slice(i,i+9),x=(e-b)*(k-c)-(f-c)*(h-b),y=(f-c)*(g-a)-(d-a)*(k-c),z=(d-a)*(h-b)-(e-b)*(g-a);sum.push(all+=Math.hypot(x,y,z))}
 for(let j=0;j<n;j++){const at=rnd()*all;let lo=0,hi=sum.length-1;while(lo<hi){const m=lo+hi>>1;if(sum[m]<at)lo=m+1;else hi=m}let u=rnd(),v=rnd();if(u+v>1){u=1-u;v=1-v}const t=tri.slice(lo*9,lo*9+9);S.push([0,1,2].map(e=>t[e]*(1-u-v)+t[3+e]*u+t[6+e]*v))}return S}
// На сколько точка внутри ствола или стены.
const into=(b,[x,y,z])=>{if(y>(b.top??3))return 0;if(b.r)return b.r-Math.hypot(x-b.x,z-b.z);const c=Math.cos(b.yaw||0),s=Math.sin(b.yaw||0),X=x-b.x,Z=z-b.z;return Math.min(b.hw-Math.abs(X*c-Z*s),b.hl-Math.abs(X*s+Z*c))};
const world=o=>{const r=turn.bind(null,o.q);return p=>{const a=r(p);return[a[0]+o.p[0],a[1]+o.p[1],a[2]+o.p[2]]}};
// Точки S детали o в мире, подряд по три числа, и самая глубокая из них в твёрдом L.
const out=(o,S,R=new Float64Array(S.length*3))=>{const [x,y,z]=[[1,0,0],[0,1,0],[0,0,1]].map(e=>turn(o.q,e));for(let i=0;i<S.length;i++){const [a,b,c]=S[i];for(let e=0;e<3;e++)R[i*3+e]=x[e]*a+y[e]*b+z[e]*c+o.p[e]}return R};
const worstIn=(o,S,L)=>{let top=-9;const R=out(o,S);for(const b of L)for(let i=0;i<R.length;i+=3){const d=into(b,[R[i],R[i+1],R[i+2]]);if(d>top)top=d}return top};
// Сколько точек детали между двумя кадрами прошли сквозь ствол или стену: прыжок на ту сторону в самих кадрах не виден.
// Точка, которая уже была внутри, не в счёт: она из ствола выходит.
const crossed=(A,B,L)=>{let n=0;for(const b of L)for(let i=0;i<A.length;i+=3)if(into(b,[A[i],A[i+1],A[i+2]])<.01)for(let k=1;k<8;k++)if(into(b,[0,1,2].map(e=>A[i+e]+(B[i+e]-A[i+e])*k/8))>.04){n++;break}return n};
// Тот же вид твёрдого, что отдаёт игра.
const solids=l=>C.world({solids:()=>l}).solids,tree=(x,z,r=.16)=>({x,z,r,kind:'tree',top:9}),wall=(x,z,hw,hl,yaw=0)=>({x,z,hw,hl,yaw,kind:'wall',top:3});

console.log('Деталь и твёрдое');
{
 // Капот летит в ствол плашмя, ребром и углом, бампер серединой и концом, дверь в стену и в угол дома.
 const rnd=dice(4),M=new Map(Object.entries({hood:[body.hood,17],bumperF:[body.bumperF,6.5],doorFL:[body.doorFL,27],plateF:[slab(.26,.06,.006),.2],mirrorL:[body.mirrorL,1]}));let deep=-9,who='',awake=0,high=0,shake=0,slow=0;
 for(let n=0;n<45;n++){
  const part=[...M.keys()][n%5],[tri,m]=M.get(part),T=Float32Array.from(tri),W=D.world({solids:solids(n%3?[tree(0,-3,[.06,.16,.3][n%3])]:[wall(1.5,-4.5,2,1.2,rnd()*.6)])}),L=W.env.solids(0,0,9),V=8+rnd()*20;
  const o=W.add({part,m,tri:T,p:[0,.3+rnd()*.6,1],v:[(rnd()-.5)*2,rnd()*3,-V],w:[0,1,2].map(()=>(rnd()-.5)*12)}),S=skin(T,1500,rnd);for(const p of S)for(let e=0;e<3;e++)p[e]-=o.mid[e];
  let t=0,last=null;const from=performance.now();for(;t<12&&!(o.still>.5);t+=DT){W.step(DT);const d=worstIn(o,S,L);if(d>deep){deep=d;who=part+' №'+n}}
  slow=Math.max(slow,(performance.now()-from));if(t>=12)awake++;const at=world(o),low=Math.min(...S.map(s=>at(s)[1]));high=Math.max(high,low);last=[...o.p,...o.q];for(let k=0;k<60;k++)W.step(DT);shake=Math.max(shake,Math.hypot(...last.map((v,i)=>v-[...o.p,...o.q][i])))
 }
 ok('не входит в ствол и стену глубже 4 см',deep<.04,cm(deep)+' см, '+who);ok('каждая легла и уснула',!awake,'не легло '+awake);ok('лежит на снегу или опирается, а не висит',high<.05,cm(high)+' см над снегом');ok('легла и не дрожит',!shake)
}
console.log('\nДеталь и машина');
// Поза кузова: 16 чисел, как матрица в three.js. SIT — на сколько кузов поднят над осями машины.
const SIT=.012,matrix=([x,y,z,w],[a,b,c])=>{const m=[...turn([x,y,z,w],[1,0,0]),0,...turn([x,y,z,w],[0,1,0]),0,...turn([x,y,z,w],[0,0,1]),0],u=turn([x,y,z,w],[0,SIT,0]);return[...m,a+u[0],b+u[1],c+u[2],1]};
const stand=(x,z,yaw,y=0)=>matrix([0,Math.sin(yaw/2),0,Math.cos(yaw/2)],[x,y,z]),back=(M,[x,y,z])=>{x-=M[12];y-=M[13];z-=M[14];return[x*M[0]+y*M[1]+z*M[2],x*M[4]+y*M[5]+z*M[6],x*M[8]+y*M[9]+z*M[10]]};
// На сколько точка внутри настоящего кузова: по каждой оси — от крайнего металла на том же месте, клетка 5 см.
const ray=pts=>{
 const far=Array.from({length:5},()=>new Float32Array(128*128).fill(-9)),cell=(a,b)=>(Math.round(a*20)+64)*128+Math.round(b*20)+64,see=(x,y,z,f)=>{f(x<0?0:1,cell(y,z),Math.abs(x));f(2,cell(y,x),-z);f(3,cell(y,x),z);f(4,cell(x,z),y)};
 for(const [x,y,z] of pts)see(x,y,z,(s,k,v)=>{if(v>far[s][k])far[s][k]=v});
 return([x,y,z])=>{if(Math.abs(x)>1.5||Math.abs(y)>2||Math.abs(z)>3)return -9;let d=y-.18;see(x,y,z,(s,k,v)=>{d=Math.min(d,far[s][k]-v)});return d}
};
const shell=skin(Float32Array.from(Object.values(body).flat()),90000,dice(1)),core=ray(shell);
{
 const rnd=dice(9),parts=['hood','bumperF','doorFL','mirrorL'].map(k=>[k,body[k],C.PARTS[0].parts[k].m]);let deep=-9,who='',through=0,near=0,sleep=0,gap=0;
 for(let n=0;n<48;n++){
  const [part,tri,m]=parts[n%4],T=Float32Array.from(tri),W=D.world(),a=rnd()*6.283,moving=n%3===2,V=moving?0:5+rnd()*15,from=[Math.cos(a)*5,.2+rnd()*.5,Math.sin(a)*5];
  const o=W.add({part,m,tri:T,p:[0,0,0],v:[-Math.cos(a)*V,1,-Math.sin(a)*V],w:[0,1,2].map(()=>(rnd()-.5)*8)}),S=skin(T,800,rnd);for(const p of S)for(let e=0;e<3;e++)p[e]-=o.mid[e];for(let e=0;e<3;e++)o.p[e]=from[e];
  // Каждый третий раз наоборот: обломок лежит, а машина наезжает на него 50 км/ч.
  let t=0,z=moving?9:0,start=null;if(moving){o.p=[(rnd()-.5)*1.4,.5,-1];o.v=[0,0,0]}
  for(;t<8;t+=DT){if(moving&&z>-6)z-=14*DT;const M=stand(0,z,0);W.follow('car',{form,M});W.step(DT);const at=world(o);start??=at;let d=-9;for(const s of S)d=Math.max(d,core(back(M,at(s))));if(d>deep){deep=d;who=part+' №'+n}if(d>-.02)near++}
  if(!moving&&o.p[0]*Math.cos(a)+o.p[2]*Math.sin(a)<-1)through+=Math.abs(back(stand(0,z,0),o.p)[0])<1?1:0;if(o.still>.5)sleep++
 }
 ok('обломок не проходит сквозь машину',deep<.13,cm(deep)+' см от борта внутрь, '+who);ok('и до неё долетает',near>40,near+' кадров у борта');ok('потом ложится и спит',sleep>=46,sleep+' из 48')
}
console.log('\nСлучайные аварии Mark II');
// Настоящая авария: машину ведёт carCrash.move(), детали рвёт он же, сетка — с настоящего кузова и помята теми же ударами.
const dentedTri=(c,ids)=>Float32Array.from(ids.flatMap(k=>{const T=body[k]||[],out=[];for(let i=0;i<T.length;i+=3)out.push(...C.dented(c,[T[i],T[i+1],T[i+2]]));return out}));
function accident({solid,x=0,z=0,yaw=0,slip=0,kmh,slow=1,sec=7,seed=1,force=null,height=()=>0}){
 const c=C.car(0),m=C.motion(),w=C.world({solids:()=>solid,height}),W=D.world({solids:w.solids,height}),L=solid.map(b=>({...b})),rnd=dice(seed),V=kmh/3.6,a={x,z,yaw,v:V*Math.cos(slip),side:V*Math.sin(slip),spin:0},born=[],wait=[],kin=[];c.none=['spoiler','sillL','sillR'];
 let t=0,jumps=0,edge=0,pop=0,popped='',deep=-9,who='',kick=0,rough='',ms=0,top=0,frames=0;
 // Колесо катится дольше, чем ложится лист.
 for(let f=0;f<sec*60*slow||slow===1&&f<1200&&born.some(b=>!(b.o.still>.5));f++){
  const dt=DT/slow;let M;for(let i=0;i<2;i++){const r=C.move(c,m,a,dt/2,w);for(const h of r.hits)for(const e of h.events)if(e.what==='lost')wait.push([t+(C.CORNERS.includes(e.part)?.06:.1),e]);if(!m.run){const k=Math.exp(-dt/2*(c.hits.length?1.5:0));a.v*=k;a.side*=k;a.spin*=k}}t+=dt;if(force&&c.hits.length){if(!c.lost.includes(force)){c.lost.push(force);wait.push([t+.1,{part:force,with:[],v:[0,2.5,-V*.5],w:[-3,.5,.5]}])}force=null}
  if(m.run)M=matrix(m.pose.q,[m.pose.x,m.pose.y,m.pose.z]);else M=stand(a.x,a.z,a.yaw);
  W.follow('car',{form,c,M});
  while(wait.length&&wait[0][0]<=t){const e=wait.shift()[1],own=C.PARTS[0].parts[e.part],tri=own?dentedTri(c,[e.part,...e.with]):corner(e.part),q=m.run?m.pose.q:[0,Math.sin(a.yaw/2),0,Math.cos(a.yaw/2)],spin=v=>turn(q,v);
   const o=W.add({part:e.part,m:own?own.m:17,tri,p:[M[12],M[13],M[14]],q:[...q],v:spin(e.v),w:spin(e.w),car:'car'}),S=skin(tri,700,rnd);for(const p of S)for(let i=0;i<3;i++)p[i]-=o.mid[i];born.push({o,S,t,fast:Math.hypot(...o.v),was:[...o.p],sunk:worstIn(o,S,L)>.02,at:out(o,S)})}
  const from=performance.now();W.step(dt);const spent=performance.now()-from;ms+=spent;top=Math.max(top,spent);frames++;
  for(const b of born){if(b.o.still<.6){const d=worstIn(b.o,b.S,L);if(d>deep){deep=d;who=b.o.part+' на '+t.toFixed(2)+' с'}if(slow>1||b.at){const at=out(b.o,b.S);const n=crossed(b.at,at,L);if(b.fresh!==false)edge=Math.max(edge,n/b.S.length);else jumps+=n;b.fresh=false;b.at=slow>1?at:null}}
   // Рывок: на сколько метров за кадр деталь ушла дальше, чем велит её скорость и скорость машины. Если нос машины в этот миг
   // сам в стволе или стене, деталь рождается в них и первым кадром выходит: pop — на сколько её при этом сдвинуло.
   const step=Math.hypot(...b.o.p.map((v,i)=>v-b.was[i]))-(Math.max(Math.hypot(...b.o.v),b.fast||0)+Math.hypot(a.v,a.side))*dt;if(b.sunk&&L[0].r&&step>pop){pop=step;popped=b.o.part}if(t-b.t<.6&&step>kick&&!b.sunk){kick=step;rough=b.o.part}b.sunk=false;b.was=[...b.o.p];b.fast=Math.hypot(...b.o.v)}
 }
 // Что от детали осталось внутри помятого кузова, когда всё улеглось.
 const M=m.run?matrix(m.pose.q,[m.pose.x,m.pose.y,m.pose.z]):stand(a.x,a.z,a.yaw),left=ray(skin(dentedTri(c,Object.keys(body).filter(k=>!c.lost.includes(k))),60000,rnd));let sunk=0,stuck='';for(const b of born){const at=world(b.o),d=Math.max(...b.S.map(s=>left(back(M,at(s)))));if(d>sunk){sunk=d;stuck=b.o.part}b.low=Math.min(...b.S.map(s=>{const p=at(s);return p[1]-height(p[0],p[2])}));b.near=d}
 return{c,W,born,jumps,edge,pop,popped,deep,who,kick,rough,sunk,stuck,ms:ms/frames,top,still:born.filter(b=>b.o.still>.5).length,name:kmh.toFixed(0)+' км/ч '+(solid[0].r?'в ствол '+(solid[0].r*200).toFixed(0)+' см':'в стену')}
}
{
 const rnd=dice(77),all=[],from=performance.now();
 for(let n=0;n<36;n++){const yaw=rnd()*6.283,slip=n%4===3?(rnd()-.5)*2.4:(rnd()-.5)*.5,off=(rnd()-.5)*1.5,way=yaw-slip,far=5,b=n%5<3?tree(0,0,.1+rnd()*.25):wall(0,0,2+rnd()*3,.6+rnd()*3,rnd()*3);
  const X=Math.sin(way)*(far+(b.hw||0)),Z=Math.cos(way)*(far+(b.hw||0));all.push({n,...accident({solid:[b],x:X+Math.cos(way)*off,z:Z-Math.sin(way)*off,yaw,slip,kmh:50+rnd()*60,seed:n,slow:n%8===7?4:1,sec:n%8===7?3:7})})}
 const bits=all.reduce((a,r)=>a+r.born.length,0),worst=(k,l=all)=>l.reduce((a,b)=>b[k]>a[k]?b:a),d=worst('deep'),j=worst('kick'),s=worst('sunk'),full=all.filter(r=>r.n%8!==7);
 if(process.argv.includes('--tell'))for(const r of all)console.log(String(r.n).padStart(3),r.name.padEnd(28),'деталей',r.born.length,'спят',r.still,'глубже всего',cm(r.deep),r.who,'| рывок',cm(r.kick),r.rough,'| в кузове',cm(r.sunk),r.stuck,'| мс',r.ms.toFixed(2),r.top.toFixed(1),'| низ',r.born.map(b=>cm(b.low)).join());
 const wheels=all.flatMap(r=>r.born).filter(b=>C.CORNERS.includes(b.o.part)).length;ok('детали летят, и колёса тоже',bits>75&&wheels>2,bits+' деталей, колёс '+wheels+', '+all.filter(r=>r.born.length).length+' аварий из '+all.length+', '+((performance.now()-from)/1000).toFixed(0)+' с');
 ok('ни одна не входит в ствол или стену глубже 4 см',d.deep<.04,cm(d.deep)+' см: '+d.who+', '+d.name);
 ok('обломок выходит из кузова без рывка',j.kick<.12,cm(j.kick)+' см за кадр: '+j.rough+', '+j.name);
 {const p=worst('pop'),c=worst('edge');ok('родилась со стволом внутри — выходит к машине, а не сквозь него',p.pop<.3&&c.edge<.05&&!worst('jumps').jumps,cm(p.pop)+' см: '+p.popped+', '+p.name+'; кромкой задело '+(c.edge*100).toFixed(0)+'% точек')}
 ok('улеглись все',full.every(r=>r.still===r.born.length),full.reduce((a,r)=>a+r.born.length-r.still,0)+' не спят');
 ok('в кузове никто не застрял',s.sunk<.1,cm(s.sunk)+' см: '+s.stuck+', '+s.name);
 const air=full.flatMap(r=>r.born.filter(b=>b.low>.06&&b.near<-.1).map(b=>b.o.part+' '+cm(b.low)+' №'+r.n));ok('никто не висит в воздухе',!air.length,air.slice(0,4).join(', '))
}
{
 // Капот после лобового в дерево на 90 и больше: летит вперёд, а ствол стоит прямо перед ним. Замедление — чтобы поймать прыжок между кадрами.
 const all=[];let n=0;for(const kmh of [90,110])for(const r of [.11,.2])for(const off of [-.5,-.2,0,.3])all.push({off,...accident({solid:[tree(0,0,r)],x:off,z:5,kmh,slow:4,sec:1.6,seed:n++,force:'hood'})});
 const hoods=all.filter(r=>r.born.some(b=>b.o.part==='hood')),far=r=>{const o=r.born.find(b=>b.o.part==='hood').o;return-o.p[2]},top=(k)=>all.reduce((a,b)=>b[k]>a[k]?b:a);
 if(process.argv.includes('--tell'))for(const r of hoods)console.log('   ',r.name,'сбоку',r.off,'| глубже всего',cm(r.deep),r.who,'| сквозь',r.jumps,'| сдвиг при рождении',cm(r.pop),r.popped,'| капот за стволом на',far(r).toFixed(2));
 ok('капот после лобового на 90 не пролетает сквозь ствол',hoods.length===16&&!all.some(r=>r.jumps)&&top('pop').pop<.4&&top('edge').edge<.05&&top('deep').deep<.04,hoods.length+' аварий, глубже всего '+cm(top('deep').deep)+' см, точек сквозь ствол '+top('jumps').jumps+', при рождении сдвинуло на '+cm(top('pop').pop)+' см, кромкой задело '+(top('edge').edge*100).toFixed(0)+'% точек')
}
console.log('\nЗажало, сдвинули, убрали');
{
 // Бампер и капот между машиной и стволом: машина прижимает их на 30 км/ч и стоит. Потом отъезжает.
 const rnd=dice(5);let deep=-9,sleep=0,back0=0,free=0;
 for(const part of ['bumperF','hood','doorFL','plateF'])for(const off of [0,.5]){
  const T=Float32Array.from(body[part]),L=solids([tree(off,0,.17)])(0,0,9),W=D.world({solids:()=>L}),o=W.add({part,m:C.PARTS[0].parts[part].m,tri:T,p:[0,0,0]}),S=skin(T,1200,rnd);for(const p of S)for(let e=0;e<3;e++)p[e]-=o.mid[e];
  // Деталь стоит на ребре прямо перед стволом.
  o.p=[off*.6,.75,.45];if(part==='hood')o.q=[Math.SQRT1_2,0,0,Math.SQRT1_2];if(part==='doorFL')o.q=[0,Math.SQRT1_2,0,Math.SQRT1_2];
  let z=4.2;const go=(to,v,sec)=>{for(let t=0;t<sec;t+=DT){z+=clamp(to-z,-v*DT,v*DT);W.follow('car',{form,M:stand(0,z,0)});W.step(DT);deep=Math.max(deep,worstIn(o,S,L))}},clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
  go(2.35,8,6);if(o.still>.5)sleep++;const was=[...o.p];go(6,5,4);if(o.still>.5)back0++;const low=Math.min(...S.map(s=>world(o)(s)[1]));if(low<.05)free++
 }
 ok('зажатая деталь в ствол не входит',deep<.04,cm(deep)+' см');ok('зажатая не дрожит, а лежит',sleep===8,sleep+' из 8');ok('машина отъехала — деталь упала и легла',back0===8&&free===8,back0+' и '+free+' из 8')
}
{
 // Деталь лежит на низкой скамье. Скамью сбили — деталь проснулась и упала. Скамью двигают — она толкает то, что лежит рядом.
 const L=solids([{x:0,z:0,hw:.9,hl:.4,top:.5,kind:'wall'}])(0,0,9),W=D.world({solids:()=>L,moving:()=>L.filter(b=>b.vx!==undefined)}),o=W.add({part:'hood',m:17,box:[.5,.02,.35],p:[0,.8,0]}),q=W.add({part:'mirrorL',m:1,box:[.1,.06,.06],p:[1.15,.2,0]});
 const run=sec=>{for(let t=0;t<sec;t+=DT)W.step(DT)};run(3);const on=o.p[1],slept=o.still>.5&&q.still>.5,b=L[0],x0=q.p[0];b.vx=2;b.vz=0;for(let t=0;t<.3;t+=DT){b.x+=2*DT;W.step(DT)}b.vx=b.vz=undefined;run(3);const moved=q.p[0]-x0;L.length=0;W.stir(.6,0,1);run(3);
 ok('на лавке лежит, без лавки падает',slept&&on>.5&&o.p[1]<.06&&o.still>.5,on.toFixed(2)+' → '+o.p[1].toFixed(2)+' м');ok('сдвинутая лавка толкает обломок перед собой',moved>.35,moved.toFixed(2)+' м')
}
{
 // Машину вернули на дорогу по R: обломок под ней и рядом не выстреливает.
 const W=D.world(),o=W.add({part:'bumperF',m:6.5,tri:Float32Array.from(body.bumperF),p:[0,0,0]}),f={form,M:stand(30,0,0)};W.follow('car',f);for(let t=0;t<3;t+=DT){W.follow('car',f);W.step(DT)}
 const was=[...o.p];let fast=0;f.M=stand(o.p[0]+.2,o.p[2]+1.9,.3);for(let t=0;t<3;t+=DT){W.follow('car',f);W.step(DT);fast=Math.max(fast,Math.hypot(...o.v))}ok('машина появилась поверх обломка — он не выстреливает',fast<2.5&&Math.hypot(...o.p.map((v,i)=>v-was[i]))<2.5,'до '+fast.toFixed(1)+' м/с');W.step(0);ok('пауза ничего не ломает',o.p.every(Number.isFinite))
}
{
 // В замедлении обломок летит туда же.
 const fly=k=>{const W=D.world({solids:solids([tree(0,-4,.16)])}),o=W.add({part:'hood',m:17,tri:Float32Array.from(body.hood),p:[.3,.2,1],v:[0,2,-12],w:[1,.5,0]});for(let t=0;t<.35-1e-9;t+=DT/k)W.step(DT/k);return o.p},a=fly(1),b=fly(5);ok('в замедлении обломок летит той же дорогой',Math.hypot(...a.map((v,i)=>v-b[i]))<.25,cm(Math.hypot(...a.map((v,i)=>v-b[i])))+' см разницы')
}
{
 // Оторванное колесо: катится на ободе, потом ложится.
 const R=.32,tri=rim([0,0,0],R);
 const L=solids([tree(.1,-9,.16)])(0,0,99),W=D.world({solids:()=>L}),o=W.add({part:'wheelFL',m:17,tri,p:[0,.5,0],v:[0,0,-9],w:[-20,0,0]}),S=skin(tri,1500,dice(3));let deep=-9,up=0,t=0,hop=0;for(;t<20&&!(o.still>.5);t+=DT){W.step(DT);deep=Math.max(deep,worstIn(o,S,L));if(o.p[2]<-3&&o.v[2]<0&&!o.hit)hop=Math.max(hop,Math.abs(o.p[1]-R));if(o.v[2]>0)o.hit=true;if(t>.3&&!o.hit)up=Math.max(up,Math.abs(turn(o.q,[1,0,0])[1]))}
 ok('колесо катится стоя и не подпрыгивает на гранях',hop<.03&&up<.35,cm(hop)+' см');ok('в ствол не входит и ложится',deep<.04&&t<20,cm(deep)+' см, '+t.toFixed(1)+' с');
 // На чистом месте: докатилось, потеряло ход и упало набок, а не стоит монетой и не ползёт минуту.
 const runs=[4,9,16].map(V=>{const W=D.world(),o=W.add({part:'wheelFL',m:17,tri,p:[0,.4,0],v:[.3,0,-V],w:[-V/R,0,0]});let t=0;for(;t<40&&!(o.still>.5);t+=DT)W.step(DT);return{t,far:-o.p[2],flat:Math.abs(turn(o.q,[1,0,0])[1])}});
 ok('на чистом месте катится недолго и падает набок',runs.every((r,i)=>r.flat>.9&&r.t<22&&r.far>[2,8,20][i]&&r.far<[15,35,75][i]),runs.map(r=>r.far.toFixed(0)+' м за '+r.t.toFixed(0)+' с'+(r.flat>.9?'':', стоит')).join('; '))
}
console.log('\nПорядок');
{
 const spread=(W,n,x=0)=>{for(let i=0;i<n;i++){W.add({part:'plateF',m:.2,box:[.26,.06,.01],p:[x+(i%10)*.8,.1,Math.floor(i/10)*.8]}).n=i;W.step(DT)}};
 const gone=[],W=D.world({seen:x=>x<20,gone:o=>gone.push(o)});spread(W,45,100);for(let t=0;t<9;t+=DT)W.step(DT);ok('лишние пропадают, самые старые первыми',W.items.length===40&&gone.map(o=>o.n).join()==='0,1,2,3,4',W.items.length+' обломков');
 gone.length=0;spread(W,12);for(let t=0;t<9;t+=DT)W.step(DT);ok('на виду ничего не пропадает, хоть он и старый',gone.length===12&&gone.every(o=>o.p[0]>20),gone.length+' ушли, видимых осталось '+W.items.filter(o=>o.p[0]<20).length);
 const V=D.world({seen:()=>true});spread(V,90);for(let t=0;t<2;t+=DT)V.step(DT);ok('даже на виду их не бесконечно',V.items.length<=64,V.items.length+'');
 const O=D.world({seen:()=>false});spread(O,3);for(let t=0;t<310;t+=.1)O.step(.1);ok('лежат пять минут',!O.items.length)
}
console.log('\nКрошка');
{
 // Осколки летят в ствол, в стену и на машину.
 const rnd=dice(8),L=solids([tree(0,-3,.16),wall(3,-3,.8,.15)])(0,0,9),W=D.world({solids:()=>L}),M=stand(-4,-3,0);let deep=-9,inside=0,far=0;const l=[];
 for(let i=0;i<300;i++){const k=i%3;l.push(W.chip({p:[[0,3,-4][k]+(rnd()-.5)*.5,.4+rnd()*.6,k===2?-6.5:0],v:[(rnd()-.5)*2,rnd()*2,k===2?8+rnd()*8:-8-rnd()*14],q:[0,0,0,1],w:[0,0,0]}))}
 for(let t=0;t<4;t+=DT){W.follow('car',{form,M});W.step(DT);for(const o of l){for(const b of L)deep=Math.max(deep,into(b,o.p));if(core(back(M,o.p))>.12)inside++}}
 for(const [i,o] of l.entries())if(i%3<2&&o.p[2]<-3.4&&Math.abs(o.p[0]-[0,3][i%3])<[.1,.5][i%3])far++;
 ok('осколки не проходят сквозь ствол и стену',deep<.01&&far<4,cm(deep)+' см, за препятствием '+far);ok('и сквозь машину',!inside,'внутри '+inside);ok('улеглись',l.every(o=>!o.on),l.filter(o=>o.lie).length+' лежат на машине');
 const n=l.filter(o=>o.lie).length;for(let t=0;t<3;t+=DT){M[14]-=3*DT;W.follow('car',{form,M});W.step(DT)}for(let t=0;t<3;t+=DT){W.follow('car',{form,M});W.step(DT)}const to=p=>{const q=back(M,p);let d=9;for(const a of shell)d=Math.min(d,Math.hypot(a[0]-q[0],a[1]-q[1],a[2]-q[2]));return d},left=l.filter(o=>o.p[1]>.03&&!(into(L[1],o.p)>-.05&&o.p[1]>2.9)).map(o=>to(o.p)),top=Math.max(0,...left);ok('машина уехала — осколки с неё не повисли в воздухе',n>3&&top<.06,n+' было на ней, осталось '+left.length+', до металла не дальше '+cm(top)+' см')
}
{
 // Осколки падают на капот, крышу и багажник: лежат на металле, а не над ним и не под ним.
 const rnd=dice(12),W=D.world(),M=stand(0,0,0),P=skin(Float32Array.from(Object.values(body).flat()),150000,rnd),l=[],gap=[];for(let i=0;i<200;i++)l.push(W.chip({p:[(rnd()-.5)*1.2,1.5,-1.9+rnd()*4.2],v:[0,0,0],q:[0,0,0,1],w:[0,0,0]}));for(let t=0;t<6;t+=DT){W.follow('car',{form,M});W.step(DT)}
 for(const o of l){if(o.p[1]<.5)continue;const [x,y,z]=back(M,o.p);let top=-9;for(const q of P)if(Math.hypot(q[0]-x,q[2]-z)<.02)top=Math.max(top,q[1]);if(top>-9)gap.push(y-top)}gap.sort((a,b)=>a-b);const k=q=>gap[Math.floor(gap.length*q)];ok('на машине лежат вплотную к металлу',gap.length>60&&k(.05)>-.03&&k(.95)<.03,'от '+cm(k(.05))+' до '+cm(k(.95))+' см, '+gap.length+' на машине')
}
console.log('\nЦена');
{
 // 40 обломков разом у стены и машины: самое тяжёлое, что бывает.
 const names=Object.keys(C.PARTS[0].parts).filter(k=>body[k]),tris=new Map(names.map(k=>[k,Float32Array.from(body[k])])),rnd=dice(2),ms=[],calm=[],born=[];
 for(let k=0;k<4;k++){const W=D.world({solids:solids([tree(0,-3),tree(2,-3.4),wall(-3,-4,1.5,.5)])});for(let i=0;i<40;i++){const part=names[i%names.length],from=performance.now();W.add({part,m:C.PARTS[0].parts[part].m,tri:tris.get(part),p:[(rnd()-.5)*5,.5+rnd(),1+rnd()*3],v:[(rnd()-.5)*4,rnd()*3,-6-rnd()*9],w:[rnd(),rnd(),rnd()]});born.push(performance.now()-from)}
  for(let t=0;t<12;t+=DT){const from=performance.now();W.follow('car',{form,M:stand(.5,5.5-Math.min(t,.4)*6,0)});W.step(DT);const d=performance.now()-from;if(k)(t<1.5?ms:t>10?calm:[]).push(d)}}
 const mid=(l,k=.5)=>l.sort((a,b)=>a-b)[Math.floor(l.length*k)];ok('40 летящих обломков',mid(ms)<2.5,'обычно '+mid(ms).toFixed(2)+' мс на кадр, 95% кадров до '+mid(ms,.95).toFixed(2));ok('40 лежащих',mid(calm)<.1,mid(calm).toFixed(3)+' мс');ok('рождение детали',mid(born,.95)<6,'обычно '+mid(born).toFixed(2)+' мс, до '+mid(born,.95).toFixed(1))
}
if(process.argv.includes('--calc')){console.log(bad?'\nНе прошло: '+bad:'\nВсё в порядке');process.exit(bad?1:0)}

// ---------- Настоящая игра ----------
console.log('\nВ игре');
await withGame({w:640,h:360,life:420},async game=>{
 await game.run(()=>{mskHour=()=>12;Object.assign(cfg(),{kit:true,wing:2,lightsOn:false});rebuild()});await game.seat(0,{x:-300,z:-400,yaw:0,speed:0});
 const ready=()=>game.run(async()=>{const t=performance.now();while((!dents.ready(auto)||!debris.ready(0))&&performance.now()-t<90000)await new Promise(requestAnimationFrame);return debris.ready(0)},{limit:100});
 ok('форма кузова снята до первой аварии',await ready());
 // Три дерева разной толщины и две стены, к которым есть подъезд.
 const spots=await game.run(()=>{
  const near=(x,z,r)=>solidsNear(x,z,r).length,out=[],seen=new Set();for(const l of hardGrid.values())for(const t of l){const n=out.length;if(n<3&&t.kind==='tree'&&t.r>[.1,.15,.2][n]&&Math.abs(t.x)<900&&Math.abs(t.z)<900&&!seen.has(t)&&near(t.x,t.z,4)===1&&!near(t.x,t.z+7,3)&&!near(t.x,t.z+13,3)){seen.add(t);out.push({x:t.x,z:t.z,yaw:0,name:'ствол '+(t.r*200).toFixed(0)+' см'})}}
  for(const o of [...obstacles,...village.walls]){if(out.length>4)break;if(o.kind!=='wall'||!(o.top>1.5)||o.breaks||!(o.hw>1))continue;const a=o.yaw||0,x=o.x+Math.sin(a)*o.hl,z=o.z+Math.cos(a)*o.hl;if(near(x+Math.sin(a)*7,z+Math.cos(a)*7,2.5)||near(x+Math.sin(a)*12,z+Math.cos(a)*12,2.5))continue;out.push({x,z,yaw:a,name:'стена'})}return out});
 const all=[];
 for(const [i,s] of spots.entries()){
  await game.run(()=>{carCrash.mend(carDamage());debris.clear();calm03()});await ready();
  // Глубина — по серединам треугольников на экране, каждый кадр.
  const r=await game.run((s,kmh,off,turn)=>new Promise(done=>{
   const yaw=s.yaw+turn,S=Math.sin(yaw),C=Math.cos(yaw),v=new T.Vector3(),old=animate;let warm=12,from=0,deep=-9,who='',over=false,calm=0;Object.assign(state,{x:s.x+S*8+C*off,z:s.z+C*8-S*off,yaw,v:0,side:0,spin:0});calm03();settle46();
   const into=(b,p)=>{if(p.y>(b.top??3))return -9;const X=p.x-b.x,Z=p.z-b.z;if(b.r)return b.r-Math.hypot(X,Z);const c=Math.cos(b.yaw||0),s=Math.sin(b.yaw||0);return Math.min(b.hw-Math.abs(X*c-Z*s),b.hl-Math.abs(X*s+Z*c))};
   const each=(o,f)=>{o.g.updateMatrixWorld(true);for(const m of o.g.children){const P=m.geometry.attributes.position,ix=m.geometry.index;for(let q=0;q<ix.count;q+=3){v.set(0,0,0);for(let e=0;e<3;e++){const a=ix.getX(q+e);v.x+=P.getX(a)/3;v.y+=P.getY(a)/3;v.z+=P.getZ(a)/3}f(v.applyMatrix4(m.matrixWorld))}}};
   animate=now=>{if(over)return old(now);old(now);if(warm-->0){if(!warm){state.v=kmh/3.6;from=performance.now()}return}
    for(const o of debris.items){if(o.still>.6&&o.seen08)continue;o.seen08=o.still>.6;const L=solidsNear(o.p[0],o.p[2],3);each(o,p=>{for(const b of L){const d=into(b,p);if(d>deep){deep=d;who=o.part}}})}
    calm=debris.items.length&&debris.items.every(o=>o.still>.5)?calm+1:0;if(calm<20&&performance.now()-from<14000)return;
    over=true;animate=old;const items=debris.items.map(o=>{let low=9;each(o,p=>low=Math.min(low,p.y-ground07(p.x,p.z)));return{part:o.part,low,still:o.still>.5,on:!!o.on,far:Math.hypot(o.p[0]-state.x,o.p[2]-state.z)}});
    // Ствол убрали — лежащее рядом просыпается.
    const near=solidsNear(s.x,s.z,1)[0],by=near?debris.items.filter(o=>{let d=-9;each(o,p=>d=Math.max(d,into(near,p)));return d>-.04}):[],put=near&&near.id>0?unfirm(near):null,slept=put?by.filter(o=>o.still>.5).length:0;put?.();done({deep,who,items,slept,by:put?by.length:0})}
  }),s,[90,70,80,75,85][i],[0,.4,-.5,0,.3][i],[0,.1,-.2,.15,-.35][i],{limit:60});all.push({...r,name:s.name})
 }
 const top=all.reduce((a,b)=>b.deep>a.deep?b:a),items=all.flatMap(r=>r.items);
 ok('пять аварий: детали есть после каждой',all.length===5&&all.every(r=>r.items.length),all.map(r=>r.name+': '+r.items.length).join(', '));ok('ни одна не входит в ствол или стену глубже 4 см',top.deep<.04,(top.deep*100).toFixed(1)+' см, '+top.who+', '+top.name);
 ok('все улеглись',items.every(o=>o.still));ok('на снегу, а не в воздухе',items.every(o=>o.low<.06||o.on||o.far<3.2),items.map(o=>(o.low*100).toFixed(0)+(o.low>.06?' '+o.part+(o.on?' на машине':' у машины '+o.far.toFixed(1)+' м'):'')).join(', ')+' см');ok('ствола не стало — прислонённое к нему проснулось',!all.some(r=>r.slept),all.reduce((a,r)=>a+r.by,0)+' было прислонено');
 await game.press('KeyR');await game.wait(1);ok('ошибок страницы нет',!game.errors.length,game.errors[0]||'')
});
console.log(bad?'\nНе прошло: '+bad:'\nВсё в порядке');process.exit(bad?1:0)

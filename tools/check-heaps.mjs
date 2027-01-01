// Проверка больших куч снега без браузера: node tools/check-heaps.mjs. Меньше минуты.
// Машины въезжают в кучи через тот же расчёт, что и в игре. Смотрим на то, что заметит игрок: где машина встала, перевернулась ли,
// что осталось от кучи и можно ли выехать. То же в настоящей игре: node tools/check-snow.mjs.
import {createRequire} from 'node:module';
const load=createRequire(import.meta.url),C=load('../Bokovoy/crash.js'),I=load('../Bokovoy/impact.js'),S=load('../Bokovoy/heaps.js');
let bad=0;const ok=(name,good,text='')=>{if(!good)bad++;console.log((good?'  да  ':'  НЕТ ')+name.padEnd(66)+' '+text)};
const DT=1/120,cars7=[0,1,2,3,4,5,6,7],R=Math.PI/180,span=l=>Math.min(...l).toFixed(1)+'–'+Math.max(...l).toFixed(1);
// Куча как в village.js: купол с неровностями. w и d — полуразмеры, flat — насколько плоский верх.
const wave=(x,z)=>.5*Math.sin(1.31*x+.72*z)+.3*Math.sin(2.93*z-1.74*x+1.3)+.2*Math.sin(5.3*x+4.1*z+.6);
function dome(x,z,w,d,h,flat=1.7,f=7){
 const n=24,m=7,pts=[],tri=[];
 for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){const a=i/n*Math.PI*2,r=j/m,k=1+.3*wave(2.1*Math.cos(a)+f,2.1*Math.sin(a)),X=Math.cos(a)*r*w*k,Z=Math.sin(a)*r*d*k;pts.push([x+X,-.03+h*(1-r**flat)*(r>.99?1:1+.42*wave(X*1.5+f,Z*1.5))-(r>.99?.05:0),z+Z,1])}
 for(let j=0;j<m;j++)for(let i=0;i<n;i++){const a=j*(n+1)+i;tri.push(a,a+n+1,a+1,a+1,a+n+1,a+n+2)}
 return[{pts,tri}]
}
// Самая узкая куча во дворе, у перекрёстка, на площади и в тупике улицы. Машина едет к ним вдоль −z.
const PILES={двор:[4.4,1.9,1.7],перекрёсток:[4.6,2.9,2.1],площадь:[4.6,4.4,2.5],тупик:[7.6,2.9,2.3,1.8]};
// Машина i едет к куче, которая стоит в нуле. x — на сколько левее или правее её середины, path — под каким углом, slip — занос.
// pedal(t,a) — что делает игрок, когда руль у него: вернёт толчок вперёд, м/с².
function plow(i,o){
 const H=S.world(),pile=H.add(dome(0,0,...PILES[o.pile||'перекрёсток'])),c=C.car(i),m=C.motion(),w=C.world({piles:H}),V=o.kmh/3.6,b=(o.slip||0)*R,yaw=-(o.path||0)*R;
 const a={x:(o.x||0)-Math.sin(-yaw)*(o.from||9),z:Math.cos(yaw)*(o.from||9),yaw:yaw+b,v:V*Math.cos(b),side:V*Math.sin(b),spin:0},row=[],hits=[];let dug=0,lost=0;
 for(let t=0;t<(o.sec||5);t+=DT){
  const r=C.move(c,m,a,DT,w);hits.push(...r.hits);if(r.dug)dug+=r.dug.v;lost=Math.max(lost,r.lost);const p=m.run&&m.pose;
  row.push({t,run:!!m.run,stage:m.stage,x:a.x,z:a.z,yaw:a.yaw,V:Math.hypot(a.v,a.side),v:a.v,up:p?p.up:1,y:p?p.y:0,e:p?C.energy(i,p):null});
  if(!m.run){const k=Math.exp(-DT*.35);a.v*=k;a.side*=k;a.spin*=k;const f=o.pedal?.(t,a)||0;a.v+=f*DT;
   // Как в drive.js: без газа стоящая машина стоит.
   if(!f&&Math.hypot(a.v,a.side)<.12)a.v=a.side=a.spin=0}
 }
 return{H,pile,c,m,a,w,row,hits,dug,lost,lean:Math.acos(Math.min(1,...row.map(q=>q.up)))/R}
}
// Насколько перёд зашёл за край кучи: край — первое место на пути, где снег выше бампера.
const nose=(i,q)=>{const b=I.bodies[i];return[q.x-Math.sin(q.yaw)*(b.hl-b.off),q.z-Math.cos(q.yaw)*(b.hl-b.off)]};
function depth(i,r){const [x,z]=nose(i,r.row.at(-1)),p=r.pile;let edge=9;const was=q=>S.top({...p,y:p.was[0]},x,q);while(edge>-9&&was(edge)<.2)edge-=.05;return edge-z}

console.log('Прямо в кучу');
{
 const all=Object.fromEntries([15,30,60,90].map(kmh=>[kmh,cars7.map(i=>plow(i,{kmh}))])),deep=kmh=>all[kmh].map((r,i)=>depth(i,r)),still=r=>r.row.at(-1).V<.3;
 ok('на 90 км/ч перёд уходит в снег глубже метра, и машина встаёт',deep(90).every(d=>d>1&&d<4.5)&&all[90].every(still),span(deep(90))+' м');
 ok('чем быстрее, тем глубже',cars7.every(i=>depth(i,all[90][i])>depth(i,all[60][i])+.3&&depth(i,all[60][i])>depth(i,all[30][i])+.3),'30 км/ч '+span(deep(30))+', 60 км/ч '+span(deep(60))+' м');
 // Скорость назад после остановки: у стены машина отлетает на 4–6 км/ч.
 const back=[30,60,90].flatMap(kmh=>all[kmh].map(r=>Math.max(0,...r.row.map(q=>-q.v))*3.6));ok('без отскока',back.every(v=>v<2),'назад до '+Math.max(...back).toFixed(1)+' км/ч');
 // Стена останавливает за 60 мс, куча — хотя бы втрое дольше.
 const time=all[90].map(r=>{const from=r.row.findIndex(q=>q.V<85/3.6),to=r.row.findIndex(q=>q.V<1);return(to-from)*DT}),jerk=Math.max(...[60,90].flatMap(kmh=>all[kmh].flatMap(r=>r.row.slice(1).map((q,k)=>r.row[k].V-q.V))));
 ok('скорость гаснет плавно',time.every(t=>t>.18&&t<1)&&jerk<1.8,'с 90 км/ч за '+span(time)+' с, за шаг не больше '+(jerk*3.6).toFixed(1)+' км/ч');
 ok('остаётся на колёсах, ложиться некуда',[30,60,90].every(kmh=>all[kmh].every(r=>r.lean<20&&!r.m.stage)),'наклон до '+Math.round(Math.max(...all[90].map(r=>r.lean)))+'°');
 ok('шагом: руль всё время у игрока, машина не бьётся',all[15].every(r=>r.row.every(q=>!q.run)&&!r.hits.length&&still(r)));
 const zones=kmh=>all[kmh].map(r=>r.c.zones.front);ok('на 90 км/ч бампер мнётся, на 30 — нет, аварии нет',zones(90).every(s=>s>0&&s<3)&&zones(30).every(s=>!s)&&all[90].every(r=>r.row.every(q=>q.stage!=='crash')),'ступени '+zones(90).join(' '));
 // lost больше 3,5 м/с сжигает занос, см. moveCar() в game.js.
 ok('быстрый въезд сжигает занос, как и раньше, когда куча была стеной, шаг — нет',[60,90].every(kmh=>all[kmh].every(r=>r.lost>3.5))&&all[15].every(r=>r.lost<.6),'потеря на 60 км/ч '+span(all[60].map(r=>r.lost))+' м/с');
 const yard=cars7.map(i=>plow(i,{kmh:80,pile:'двор'}));ok('узкую кучу во дворе на 80 км/ч насквозь не пробить',yard.every(r=>still(r)&&r.a.z>-1),span(yard.map((r,i)=>depth(i,r)))+' м');
}
console.log('\nОдной стороной на кучу');
{
 // Колёса одной стороны идут по краю кучи: от самого края до полуметра внутрь.
 const side=(i,kmh)=>['перекрёсток','тупик'].flatMap(pile=>[-1.9,-1.5,-1.1,-.7].map(d=>plow(i,{kmh,pile,x:PILES[pile][0]+d,sec:3}))),lean=l=>Math.max(...l.map(r=>r.lean)),laid=l=>l.filter(r=>r.lean>75).length;
 const fast=cars7.map(i=>side(i,120)),mid=side(3,80),slow=[20,30].map(kmh=>cars7.map(i=>side(i,kmh)));
 ok('на 120 км/ч может перевернуть любую',fast.filter(laid).length>=6,fast.map(l=>laid(l)+'/'+l.length).join(' '));ok('высокую ВАЗ — уже на 80 км/ч',laid(mid)>0,laid(mid)+'/'+mid.length);
 ok('на 20 и 30 км/ч не переворачивает никого',slow.flat().every(l=>lean(l)<20),'наклон до '+Math.round(Math.max(...slow.flat().map(lean)))+'°');
}
console.log('\nКуда угодно, под любым углом и в заносе');
{
 let seed=5,n=0,over=0,up=0,sunk=0;const rnd=()=>(seed=seed*16807%2147483647)/2147483647,stuck=[],broken=[];
 for(let k=0;k<260;k++){
  const i=k%cars7.length,pile=Object.keys(PILES)[k%4],[w,d]=PILES[pile],o={pile,kmh:10+rnd()*140,slip:(rnd()-.5)*(rnd()<.5?20:180),path:(rnd()-.5)*160,x:(rnd()-.5)*Math.max(w,d)*2.6,from:14,sec:5},r=plow(i,o);if(r.dug<.02)continue;
  n++;if(r.lean>75)over++;if(r.row.some(q=>!Number.isFinite(q.x+q.z+q.yaw+q.y)))broken.push(o);
  let low=0,base=0;for(const q of r.row){if(q.e===null){base=0;continue}if(!base)base=low=q.e;low=Math.min(low,q.e);up=Math.max(up,(q.e-low)/base)}
  if(r.row.at(-1).y<-.05)sunk++;
  // Машина стоит: газ вперёд или назад вывозит её. Лежит — ждёт R.
  if(r.m.stage==='lying')continue;const {x,z}=r.a;let far=0;
  for(const dir of [-1,1]){const a={...r.a,v:0,side:0,spin:0},m=C.motion();for(let t=0;t<5;t+=DT){C.move(r.c,m,a,DT,r.w);a.side*=.97;a.spin*=.97;if(Math.abs(a.v)<6)a.v+=dir*2*DT}far=Math.max(far,Math.hypot(a.x-x,a.z-z))}
  if(far<3)stuck.push({i,...o})
 }
 ok('из кучи всегда можно выехать своим ходом или нажать R',!stuck.length,n+' въездов, перевернулись '+over+(stuck.length?', застряли '+JSON.stringify(stuck.slice(0,3)):''));
 ok('числа целы, под землю не проваливается',!broken.length&&!sunk);ok('энергия не растёт: куча машину не подбрасывает',up<=.05,'поднималась на '+(up*100).toFixed(1)+' %')
}
console.log('\nВмятина');
{
 const r=plow(0,{kmh:60}),p=r.pile,H=r.H,b=I.bodies[0],under=(x,z)=>[H.top(r.a.x+x,r.a.z+z),S.top({...p,y:p.was[0]},r.a.x+x,r.a.z+z)];
 const nosed=under(0,b.off-b.hl+.3),far=[H.top(-3.5,0),S.top({...p,y:p.was[0]},-3.5,0)];
 ok('под машиной снег ниже, чем был, в стороне прежний',nosed[0]<nosed[1]-.5&&far[0]===far[1],nosed.map(h=>h.toFixed(2)).join(' вместо ')+' м');
 // Кузов не утоплен: снег под ним не выше днища, а колёса стоят на снегу, который видно.
 const wheel=C.WHEELS[0].flatMap(([x,z])=>[-x,x].map(x=>[r.a.x+x,r.a.z+z]));
 ok('колёса стоят на видимом снегу',wheel.every(([x,z])=>Math.abs(H.top(x,z)-H.firm(x,z))<.03||!H.top(x,z)),wheel.map(([x,z])=>H.top(x,z).toFixed(2)+'/'+H.firm(x,z).toFixed(2)).join(' '));
 const again=[...p.y];C.move(r.c,r.m,r.a,DT,r.w);ok('стоящая машина кучу дальше не мнёт',p.y.every((h,k)=>Math.abs(h-again[k])<.005));
 H.press(p,[{c:[0,0,0],e:[.1,.1,.1]}],[1,0,0,0,1,0,0,0,1],[-3.5,.3,0]);H.frame(1000,()=>false);
 const was=JSON.stringify([...p.y]);H.frame(1000+S.LIFE-1,()=>false);const soon=JSON.stringify([...p.y])===was;H.frame(1000+S.LIFE+1,()=>true);const seen=JSON.stringify([...p.y])===was;H.frame(1000+S.LIFE+1,()=>false);
 ok('через пять минут кучу сгребли заново, но не на глазах',soon&&seen&&p.y.every((h,k)=>h===p.was[0][k])&&!!p.dirty)
}
console.log('\nГрузовик');
{
 const r=[20,30,60].map(kmh=>plow(I.TRUCK,{kmh,sec:6})),v=r.map(r=>r.row.at(-1).V);ok('вязнет, но не бьётся, руль у игрока',r.every(r=>r.dug>1&&!r.m.run&&!r.m.lying&&r.lean<25&&r.row.every(q=>q.stage!=='crash'))&&!r[0].hits.length&&!r[1].hits.length&&r[0].row.every(q=>!q.run)&&r[2].hits.every(h=>h.step<2)&&v[1]<.3&&r[2].row.some(q=>q.V<45/3.6),'в снегу '+r.map(r=>(9-r.a.z).toFixed(1)+' м').join(', '))
}
console.log('\nМашина друга');
{
 // Считает её другой компьютер, сюда приходит только место. За кадр она проезжает и метр.
 const H=S.world(),p=H.add(dome(0,0,...PILES['площадь'])),W=C.world({piles:H}),line=[];let was={x:1,z:8,yaw:0},dug=0;
 for(let z=7.2;z>2;z-=.8){const a={x:1,z,yaw:0},q=C.trail(0,a,W,was);was=a;line.push(q);dug+=q?.dug?.v||0}
 const last=line.at(-1),b=I.bodies[0],nose=H.top(1,was.z+b.off-b.hl+.3),deep=S.top({...p,y:p.was[0]},1,was.z+b.off-b.hl+.3);
 ok('тоже мнёт кучу',dug>1&&nose<deep-.4,dug.toFixed(1)+' м³, перед ней '+nose.toFixed(2)+' вместо '+deep.toFixed(2)+' м');
 ok('стоит на снегу колёсами, а не на дороге под ним',last.y>.05&&Math.abs(last.pitch)<.5&&Math.abs(last.roll)<.5,'выше дороги на '+last.y.toFixed(2)+' м, нос вверх на '+(last.pitch*57.3).toFixed(0)+'°');
 ok('вдали от куч расчёт не нужен',C.trail(0,{x:40,z:0,yaw:0},W,{x:40,z:1,yaw:0})===null)
}
console.log('\nСколько это стоит');
{
 // Кадр — два шага. Считается всё, пока машина в снегу, с просмотром вперёд. Лучший из трёх проходов: компьютер бывает занят.
 const pass=()=>{let ms=0,n=0,top=0;for(let k=0;k<21;k++){const H=S.world();H.add(dome(0,0,...PILES['площадь']));const c=C.car(k%cars7.length),m=C.motion(),w=C.world({piles:H}),a={x:k%3*2,z:9,yaw:0,v:(50+k*4)/3.6,side:0,spin:0};
  for(let f=0;f<150;f++){const t=performance.now();C.move(c,m,a,DT,w);C.move(c,m,a,DT,w);const d=performance.now()-t;if(m.run){ms+=d;n++;top=Math.max(top,d)}}}return{mean:ms/n,top}};
 const best=[pass(),pass(),pass()].sort((a,b)=>a.mean-b.mean)[0];ok('в среднем не дороже 0,3 мс на кадр',best.mean<=.3,best.mean.toFixed(2)+' мс, самый долгий кадр '+best.top.toFixed(1)+' мс')
}
console.log(bad?'\nНе прошло: '+bad:'\nВсё в порядке');process.exitCode=bad?1:0;

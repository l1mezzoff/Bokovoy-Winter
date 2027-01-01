// Проверка тяжёлого, которое удар сдвигает: машины под снегом. node tools/check-shove.mjs, без браузера, меньше минуты.
// Машины едут через те же функции, что и в игре. Сколько скорости должно уйти — из docs/исследование-что-ломается.md.
// То же в настоящем посёлке, у всех 24 машин: node tools/check-snowcars.mjs.
import {createRequire} from 'node:module';
const load=createRequire(import.meta.url),C=load('../Bokovoy/crash.js'),I=load('../Bokovoy/impact.js'),F=load('../Bokovoy/fragile.js');
let bad=0;const ok=(name,good,text='')=>{if(!good)bad++;console.log((good?'  да  ':'  НЕТ ')+name.padEnd(64)+text)};
const DT=1/120,f=(x,n=1)=>x.toFixed(n),max=a=>Math.max(...a),min=a=>Math.min(...a),NAMES=['Mark II','Chaser','Silvia S13','ВАЗ-2107','Porsche 911','McLaren 720S','Supra Mk4','Maserati MC20','Грузовик'],TRUCK=I.TRUCK,CARS=NAMES.slice(0,TRUCK).map((_,i)=>i);
const deep=(a,b)=>{const h=b.r?I.boxRound(a,b):I.boxBox(a,b);return h?max(h.P.map(p=>p.p)):0};
let q=11;const rnd=(a,b)=>a+(b-a)*((q=q*16807%2147483647)/2147483647);

// Маленький мир: твёрдое одним списком, как в игре. more — стены вокруг.
function town(more=[],o={}){
 const list=[...more],near=(x,z,r)=>list.filter(o=>Math.hypot(o.x-x,o.z-z)<r+(o.r||Math.hypot(o.hw,o.hl)));let last=100;
 const w=F.world({
  number:o=>Object.assign(o,{kind:o.kind||'post',id:++last}),stand:o=>list.push(o),
  take(o){const i=list.indexOf(o);if(i>=0)list.splice(i,1);return()=>list.push(o)},
  park:o=>list.push(o),near,height:()=>0,mound:(x,z)=>w.mound?.(x,z)||0,seen:(x,z)=>w.eye?.(x,z)??false,moved(){}
 });
 Object.assign(w,{list,near});for(const p of [].concat(o))w.add('snowcar',{x:0,z:-8,hw:.9,hl:2.2,yaw:Math.PI/2,top:1.5,kind:'car',...p});w.start();return w
}
// Машина i едет сюда из z=0, c — её повреждения, новая — целая. off — сдвиг вбок, slip — угол заноса. deep — как глубоко коробки машины и предмета входят друг
// в друга, пока машина на колёсах; into — то же для предмета и стен.
// clock — сколько миллисекунд идёт в мире за секунду расчёта: замедление и пауза не должны развести картинку с расчётом.
function ride(w,i,{kmh,off=0,slip=0,sec=2.5,x=0,z=0,each,rivals=()=>[],clock=1000,c=C.car(i)}){
 const m=C.motion(),W=C.world({solids:w.near,rivals}),V=kmh/3.6,a={x:x+off,z,yaw:slip,v:V*Math.cos(slip),side:V*Math.sin(slip),spin:0,steer:0},item=[...w.items.values()][0];
 const out={c,m,a,w,item,hits:[],run:false,deep:0,into:0,v:[],pushed:-1,dent:0};
 for(let t=0;t<sec;t+=DT){
  const r=C.move(c,m,a,DT,W);out.run||=!!m.run;
  for(const h of r.hits){out.hits.push({...h,at:t});if(h.broke){w.knock(h,a,t*clock,I.bodies[i]);if(out.pushed<0)out.pushed=t}}
  for(const q of r.tow)w.sync(q.id,q.sec,t*clock);
  w.frame(t*clock);each?.(t,out);out.v.push(Math.hypot(a.v,a.side)*3.6);
  if(!Number.isFinite(a.x+a.z+a.yaw+a.v))throw new Error('координаты пропали');
  const s=item.spot||item.solid;
  if(!m.run||m.pose.up>.8)out.deep=Math.max(out.deep,deep({...I.bodies[i],x:a.x,z:a.z,yaw:a.yaw},s));
  if(item.spot)for(const b of w.list)if(b!==s&&!b.breaks)out.into=Math.max(out.into,deep(s,b))
 }
 // Сколько отнял сам удар: скорость до него против скорости через десятую секунды.
 out.lost=out.pushed<0?0:kmh-out.v[Math.min(out.v.length-1,Math.round((out.pushed+.1)/DT))];
 out.dent=max([0,...c.hits.map(h=>h.depth)]);out.moved=item.spot?Math.hypot(item.spot.x-item.x,item.spot.z-item.z):0;return out
}

console.log('Сколько скорости забирает стоящая машина');
{
 const all=[30,60,90].map(kmh=>CARS.map(i=>ride(town(),i,{kmh,sec:6}))),mean=all.map(r=>r.reduce((s,q)=>s+q.lost,0)/CARS.length);
 ok('примерно 15, 30 и 45 км/ч на 30, 60 и 90',mean.every((v,k)=>Math.abs(v-[15,30,45][k])<[15,30,45][k]*.12),mean.map(v=>f(v)).join(', ')+' в среднем');
 ok('у каждой легковой не дальше четверти от этого',all.every((r,k)=>r.every(q=>Math.abs(q.lost/[15,30,45][k]-1)<.25)),all.map(r=>f(min(r.map(q=>q.lost)))+'–'+f(max(r.map(q=>q.lost)))).join(', '));
 ok('сдвинулась и осталась твёрдой там, где встала',all.flat().every(q=>q.moved>.5&&q.w.list.length===1&&q.w.list[0]===q.item.spot&&q.item.spot.vx===undefined),all.map(r=>f(min(r.map(q=>q.moved)))+'–'+f(max(r.map(q=>q.moved)))).join(', ')+' м');
}

console.log('\nМашина мнётся, а предмет не проходит сквозь неё и стены');
{
 const by=kmh=>CARS.map(i=>ride(town(),i,{kmh})),[low,mid,fast]=[30,60,90].map(by);
 ok('перёд мнётся, и тем сильнее, чем быстрее удар',[low,mid,fast].every(r=>r.every(q=>q.dent>0&&q.c.zones.front>0))&&low.every((q,i)=>q.dent<mid[i].dent&&mid[i].dent<fast[i].dent),[low,mid,fast].map(r=>f(min(r.map(q=>q.dent))*100,0)+'–'+f(max(r.map(q=>q.dent))*100,0)).join(', ')+' см');
 ok('удар длится, а не случается за один шаг',fast.every(q=>{const k=Math.round(q.pushed/DT);return q.v[k-1]-q.v[k+1]<q.lost*.6}));
 // Уже помятый перёд жёстче, но веса у машин прежние.
 const worn=[0,3,6].map(i=>{const c=C.car(i);return Array.from({length:7},()=>ride(town(),i,{kmh:90,sec:1,c}).lost)});
 ok('седьмой удар подряд без ремонта отнимает как первый',worn.every(l=>l.every(v=>Math.abs(v/l[0]-1)<.15)),worn.map(l=>f(min(l),0)+'–'+f(max(l),0)).join(', ')+' км/ч');
 const slow=[3,6].map(kmh=>ride(town([],{z:-6}),0,{kmh,sec:20/kmh}));ok('на парковочной скорости стоит как стена',slow.every(q=>!q.item.spot&&q.a.z>-4));
 // Случайные удары: сбоку, углом, в заносе, в уже едущую, у стены, рядом с ещё одной машиной.
 const all=[],fixed=[];for(let k=0;k<600;k++){
  const wall=k%3===1&&{x:rnd(-4,4),z:-8-rnd(2.6,9),hw:rnd(1,6),hl:.3,top:3,yaw:rnd(-.6,.6),kind:'wall',id:7},yaw=rnd(-1.6,1.6),near=k%3===2?[{},{x:rnd(-3,3),z:-8-rnd(3.4,7),yaw:rnd(-1.6,1.6)}]:{};
  const w=town(wall?[wall]:[],near.length?[{yaw},near[1]]:{yaw}),i=k%8,drift=rnd(0,1)<.5;
  if(wall&&deep(wall,[...w.items.values()][0].solid))continue;
  const how={kmh:rnd(20,130),off:rnd(-1.8,1.8),slip:drift?rnd(-1.5,1.5):rnd(-.15,.15),sec:2};all.push(ride(w,i,how));
  // Тот же удар в такую же, но неподвижную: как глубоко расчёт пускает машину в твёрдое вообще.
  const o={x:0,z:-8,hw:.9,hl:2.2,yaw:yaw,top:1.5,kind:'car',id:101},still=[o,...wall?[wall]:[]];
  fixed.push(ride({items:new Map([[101,{solid:o,x:o.x,z:o.z}]]),list:still,near:()=>still,knock(){},sync(){},frame(){}},i,{...how,sec:1}))
 }
 const hit=all.filter(q=>q.item.spot),past=l=>l.map(q=>q.deep-q.dent).filter(x=>x>.35),over=past(hit),limit=past(fixed);
 // Коробка от угла до угла глубже, чем вмятина в середине.
 ok('сквозь сдвинутую машина не проезжает',hit.length>400&&max(over)<=max(limit)&&over.length<=limit.length,hit.length+' ударов, больше 35 см за вмятину — '+over.length+', до '+f(max(over)*100,0)+' см; о неподвижную '+limit.length+', до '+f(max(limit)*100,0)+' см');
 ok('сдвинутая не входит ни в стену, ни в соседнюю',hit.every(q=>q.into<.06),'глубже всего '+f(max(hit.map(q=>q.into))*100,0)+' см');
 ok('после любого удара она одна и твёрдая',all.every(q=>q.w.list.filter(b=>b.mass).length===q.w.items.size));
}

console.log('\nВместе с остальной игрой');
{
 const place=q=>[q.a.x,q.a.z,q.a.yaw,q.item.spot.x,q.item.spot.z,q.item.spot.yaw],far=(a,b)=>max(a.map((v,k)=>Math.abs(v-b[k]))),shot={kmh:75,off:.8,slip:.2,sec:4};
 const base=ride(town(),0,shot),slow=ride(town(),0,{...shot,clock:200}),again=ride(town(),0,shot);
 ok('замедление не разводит картинку с расчётом',far(place(base),place(slow))<.02,f(far(place(base),place(slow))*100)+' см');
 ok('тот же удар всегда кончается одинаково',JSON.stringify(place(base))===JSON.stringify(place(again)));
 // Друг бьёт ту машину, которую ведёт запись: она пишется заново, а сдвинутое остаётся там, где уехало.
 let n=0,wrong=0;for(let k=0;k<60;k++){
  const b=Object.assign(I.body(k%CARS.length),{x:-9-rnd(0,6),z:-7+rnd(-2,2),yaw:-Math.PI/2,vx:rnd(12,25),vz:0,w:0,apart:true}),w=town([],{yaw:rnd(-1.6,1.6)}),r=ride(w,k%7,{kmh:rnd(50,110),off:rnd(-1.2,1.2),slip:rnd(-.6,.6),sec:3,rivals:()=>[b]});
  if(!r.hits.some(h=>h.kind==='car'&&h.push===undefined&&h.id===undefined))continue;n++;if(w.list.length!==1||r.deep>r.dent+.8)wrong++
 }
 ok('въехал друг: сдвинутая цела и на своём месте',n>8&&!wrong,n+' таких ударов, ошибок '+wrong);
 // Забор на пути: сдвинутая ломает его, как машина. О дом останавливается.
 const w=town([],{});for(let k=-2;k<3;k++)w.add('fence',{x:k*3.2,z:-10.5,hw:1.6,hl:.1,top:1.1,row:'забор',kind:'wall'});w.start();const r=ride(w,0,{kmh:70,sec:1});
 ok('забор на пути падает от неё',[...w.down.keys()].length>1&&r.item.spot.z<-11.5,'сбито пролётов '+([...w.down.keys()].length-1)+', сдвиг '+f(r.moved)+' м');
 // Большая куча снега — рельеф, а не твёрдое. Въехать на неё сдвинутая не должна: упирается носом.
 const h=town([],{});h.mound=(x,z)=>Math.max(0,Math.min(2,(-12-z)*1.2));const q=ride(h,0,{kmh:90,sec:3}).item.spot;
 ok('в большую кучу утыкается, а не въезжает наверх',q.z-.9<-11.5&&q.z-.9>-12.6,'нос в снегу на '+f((-12-(q.z-.9))*100,0)+' см')
}

console.log('\nСнег и возврат');
{
 // Кузов, шапка снега, которая от удара пропадает, и спрятанные комья.
 const P=[],store={},w=town([],[]),box=(x,y,z,a,b,d)=>{const from=P.length/3;for(const i of [-a,a])for(const j of [-b,b])for(const k of [-d,d])P.push(x+i,y+j,z+k);w.note(store,from,8)},N=24;
 const item=w.add('snowcar',{x:0,z:-8,hw:2.2,hl:.9,top:1.5,kind:'car'},()=>{box(0,.7,-8,2.1,.6,.8);w.piece(()=>box(0,1.5,-8,2,.2,.8),true);for(let k=0;k<N;k++)w.piece(()=>box(k%6*.7-1.7,1.2,-8+(k%4-1.5)*.35,.15,.12,.15))});
 const attr=()=>({array:Float32Array.from(P),count:P.length/3,addUpdateRange(){},needsUpdate:false}),mesh={geometry:{attributes:{position:attr(),normal:attr()}},matrixWorld:{elements:[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]},userData:{pieces:store.pieces}};
 w.start([{traverse:f=>f(mesh)}]);const V=mesh.geometry.attributes.position,was=Float32Array.from(P),crate=i=>{const p=[0,0,0];let low=9;for(let k=i*24;k<i*24+24;k++){p[k%3]+=V.array[k]/8;if(k%3===1)low=Math.min(low,V.array[k])}return{p,low}};
 ok('целая стоит под снегом нетронутой',V.array.every((v,k)=>v===was[k]));
 const r=ride(w,0,{kmh:50,sec:1}),s=item.spot,late=t=>{for(let k=0;k<t;k+=20)w.frame(1000+k)};late(8000);
 const lumps=Array.from({length:N},(_,k)=>crate(k+2)),body=crate(0);
 ok('снег слетел: шапки нет, комья лежат на земле',crate(1).low<-5&&lumps.every(q=>Math.abs(q.low)<.02),'комья разлетелись на '+f(max(lumps.map(q=>Math.hypot(q.p[0],q.p[2]+8))))+' м');
 ok('кузов там же, где твёрдое',Math.hypot(body.p[0]-s.x,body.p[2]-s.z)<.02&&Math.abs(body.low)<.11,f(Math.hypot(body.p[0]-s.x,body.p[2]-s.z)*100)+' см');
 const rec=w.down.get(item.solid.id),nums=x=>Array.isArray(x)?x.every(nums):Number.isFinite(x);ok('запись о сдвиге — только числа',Object.values(rec).every(nums),JSON.stringify(rec));
 // Возврат по общему порядку: через пять минут и пока никто не видит ни дома, ни нового места.
 w.frame(290e3);const early=!!item.spot;w.eye=(x,z)=>Math.hypot(x,z+8)<2;w.frame(301e3);const home=!!item.spot;w.eye=(x,z)=>Math.hypot(x-s.x,z-s.z)<2;w.frame(302e3);const there=!!item.spot;w.eye=null;w.frame(303e3);
 ok('на глазах не возвращается, раньше пяти минут тоже',early&&home&&there);
 ok('потом стоит на месте под снегом',!item.spot&&!w.down.size&&w.list.length===1&&w.list[0]===item.solid&&V.array.every((v,k)=>v===was[k]));
 const c=C.car(0),m=C.motion(),W=C.world({solids:w.near}),a={x:0,z:0,yaw:0,v:14,side:0,spin:0,steer:0};for(let t=0;t<1.5;t+=DT){const now=400e3+t*1000,r=C.move(c,m,a,DT,W);for(const h of r.hits)if(h.broke)w.knock(h,a,now,I.bodies[0]);for(const q of r.tow)w.sync(q.id,q.sec,now);w.frame(now)}
 ok('и её можно сдвинуть снова',item.spot?.z<-9&&crate(1).low<-5)
}
console.log(bad?'\nНе прошло: '+bad:'\nВсё в порядке');process.exit(bad?1:0);

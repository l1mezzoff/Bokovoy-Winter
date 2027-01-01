// Проверка расчёта аварии без браузера: node tools/check-crash.mjs. Занимает около 30 секунд.
// Бьёт машины через те же функции, что и игра, и смотрит на итог: зону, ступень, глубину, позу и что накопилось.
// Тот же удар в настоящей игре: node tools/check-hit.mjs, переворот и возврат по R: node tools/check-roll.mjs.
// Числа взяты из плана аварий и docs/решения-аварии.md, а не из кода. Новые проверки дописывай разделами ниже.
import {createRequire} from 'node:module';
const load=createRequire(import.meta.url),C=load('../Bokovoy/crash.js'),I=load('../Bokovoy/impact.js');
const NAMES=['Mark II','Chaser','Silvia S13','ВАЗ-2107','Porsche 911','McLaren 720S','Supra Mk4','Maserati MC20','Грузовик'];
let bad=0;const ok=(name,good,text='')=>{if(!good)bad++;console.log((good?'  да  ':'  НЕТ ')+name.padEnd(50)+text)};
// Удар в середину переда, если не сказано другое. Скорость в км/ч.
const blow=(kmh,o={})=>({p:[0,.5,-2.2],dir:[0,0,1],kind:'wall',r:3,panel:-1,...o,speed:kmh/3.6});
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);

console.log('Ступени');
for(const [kmh,step] of [[2,0],[14.9,0],[15.1,1],[24.9,1],[25.1,2],[39.9,2],[40.1,3],[59.9,3],[60.1,4],[150,4]]){
 const got=NAMES.map((_,i)=>C.hit(C.car(i),blow(kmh)).step);ok(kmh+' км/ч поперёк — ступень '+step,got.every(s=>s===step),got.join(' '))
}

console.log('\nЗоны');
for(const [name,zone,p,dir] of [
 ['в лоб','front',[0,.5,-2.2],[0,0,1]],['углом переда','front',[.6,.5,-2.1],[-.5,0,.87]],['сзади','rear',[0,.5,2.2],[0,0,-1]],
 ['в левую дверь','left',[-.85,.6,0],[1,0,0]],['в правую дверь','right',[.85,.6,0],[-1,0,0]],
 ['крышей о снег','roof',[.4,1.35,.2],[0,-1,0]],['днищем о кочку','floor',[0,.15,.3],[0,1,0]]
]){const r=C.hit(C.car(0),blow(30,{p,dir}));ok(name,r.zone===zone&&!r.wheel,r.zone)}
// Центры колёс измерены на моделях игры, tools/check-game.mjs сверяет их с самими моделями.
for(const [i,x,z] of [[0,.77,1.37],[2,.79,1.24],[3,.69,1.2],[5,.83,1.3],[7,.83,1.35],[I.TRUCK,1.07,2.6]]){
 const got=[[-x,-z],[x,-z],[-x,z],[x,z]].map(([x,z])=>C.hit(C.car(i),blow(30,{p:[x*1.1,.35,z],dir:[-Math.sign(x),0,0]})).wheel);
 ok(NAMES[i]+': бок у каждого колеса',same(got,['wheelFL','wheelFR','wheelRL','wheelRR']),got.join(' '))
}
ok('над колесом, по стойке крыши',!C.hit(C.car(0),blow(30,{p:[-.8,1.2,-1.37],dir:[1,0,0]})).wheel);

console.log('\nПовреждения копятся');
{
 const after=(list,zone='front')=>{const c=C.car(0);for(const v of list)C.hit(c,blow(v));return c.zones[zone]};
 for(const [name,list,want] of [['целая машина',[],0],['царапины не копятся',[10,14,10,12],0],['слабый',[20],1],['два слабых — как средний',[20,20],2],
  ['слабые выше среднего не поднимают',[20,20,20,20],2],['слабый после сильного ничего не меняет',[50,20],3],['сильный после слабого',[20,50],3],['два сильных — как авария',[50,50],4],['выше четвёртой нет',[90,90,90],4]])
  {const got=after(list);ok(name,got===want,list.join(', ')+' км/ч → '+got)}
 ok('соседние зоны целы',after([50],'rear')===0&&after([50],'left')===0&&after([50],'wheelFL')===0);
 const c=C.car(0);C.hit(c,blow(30,{p:[-.8,.35,-1.37],dir:[1,0,0]}));ok('удар в колесо портит и борт, и колесо',c.zones.left===2&&c.zones.wheelFL===2&&c.zones.wheelFR===0);
 ok('зон десять',Object.keys(c.zones).length===10,Object.keys(c.zones).join(' '))
}

console.log('\nУ каждой машины своё состояние');
{
 let seed=7;const rnd=()=>(seed=seed*16807%2147483647)/2147483647;
 const list=Array.from({length:60},()=>{const a=rnd()*6.283;return blow(rnd()*100,{p:[(rnd()-.5)*1.8,rnd()*1.4,(rnd()-.5)*4.4],dir:[Math.cos(a),0,Math.sin(a)]})});
 const alone=n=>{const c=C.car(n);list.filter((_,k)=>k%2===n).forEach(h=>C.hit(c,h));return c};
 const a=C.car(0),b=C.car(1);list.forEach((h,k)=>C.hit(k%2?b:a,h));
 ok('две машины вперемежку — как каждая отдельно',same(a,alone(0))&&same(b,alone(1))&&!same(a.zones,b.zones));
 ok('состояние переживает запись и чтение',(()=>{const half=C.car(0);list.slice(0,30).forEach(h=>C.hit(half,h));const copy=JSON.parse(JSON.stringify(half));list.slice(30).forEach(h=>{C.hit(half,h);C.hit(copy,h)});return same(half,copy)})());
 const h=Object.freeze(blow(50));Object.freeze(h.p);Object.freeze(h.dir);let clean=true;try{C.hit(C.car(0),h)}catch{clean=false}ok('описание удара не меняется',clean)
}
console.log('\nГлубина и во что упёрлось');
{
 const at=(i,kmh,o)=>C.crush(i,blow(kmh,o)),tree={kind:'tree',r:.15},cm=r=>Math.round(r.depth*100);
 const list=[10,14.9,20,30,45,60,75,90],row=NAMES.slice(0,I.TRUCK).map((_,i)=>list.map(v=>at(i,v,tree).depth));
 ok('до 15 км/ч вмятины нет, дальше глубже и глубже',row.every(q=>!q[0]&&!q[1]&&q[2]>.01&&q.every((d,k)=>!k||d>=q[k-1])),row[0].map(d=>Math.round(d*100)).join(' ')+' см');
 ok('глубже полуметра кузов не мнётся',row.every(q=>q.every(d=>d<=.55)));
 ok('дерево входит глубже стены',at(0,60,tree).depth>at(0,60).depth*1.2,cm(at(0,60,tree))+' и '+cm(at(0,60))+' см');
 ok('слабый удар до мотора не доходит',!at(0,25,tree).met.length);
 ok('на 75 км/ч дерево посередине доходит до мотора',at(0,75,tree).met.includes('мотор'),at(0,75,tree).met.join(', '));
 ok('в лонжерон — мельче, чем между ними',at(0,60,{...tree,p:[.5,.5,-2.1]}).depth<at(0,60,{...tree,p:[.27,.5,-2.2]}).depth-.03);
 ok('в дверь — до порога и пола',at(0,60,{...tree,p:[-.88,.5,-.1],dir:[1,0,0]}).met.includes('пороги'),at(0,60,{...tree,p:[-.88,.5,-.1],dir:[1,0,0]}).met.join(', '));
 const end=(i,k)=>at(i,90,{...tree,p:[0,.5,I.bodies[i].off+k*I.bodies[i].hl],dir:[0,0,-k]}).met.includes('мотор'),ends=k=>NAMES.slice(0,I.TRUCK).filter((_,i)=>end(i,k)).join(', ');
 ok('сзади мотор только у Porsche, спереди его там нет',ends(1)==='Porsche 911'&&!end(4,-1)&&!end(5,-1)&&end(0,-1)&&end(3,-1),'спереди: '+ends(-1)+'; сзади: '+ends(1));
 // Мотор сзади: признак один на расчёт, подсказки и дым. Какие это машины, видно по самим машинам.
 const back=NAMES.filter((_,i)=>C.rearEngine(i)).join(', ');ok('мотор сзади у Porsche, McLaren и MC20',back==='Porsche 911, McLaren 720S, Maserati MC20',back);
 {
  const b=I.bodies[4],nose=b.off-b.hl,tail=b.off+b.hl,KMH=[30,40,50,60],hits=Object.entries({дерево:tree,стена:{},столб:{kind:'post',r:.13},машина:{kind:'car',r:.8}}),rear={p:[0,.5,tail],dir:[0,0,-1]};
  const soft=hits.map(([n,o])=>[n,KMH.map(v=>at(4,v,{...o,p:[0,.5,nose]}).depth/at(0,v,o).depth)]);ok('перёд Porsche складывается легче, чем у Mark II',soft.every(([,l])=>l.every(k=>k>=1.1)),soft.map(([n,l])=>n+' ×'+l.map(k=>k.toFixed(2)).join(' ')).join(', '));
  const met=(x,v)=>{const c=C.car(4);return Array.from({length:5},()=>C.hit(c,blow(v,{...tree,p:[x,.5,nose]})).met).flat()};ok('сколько ни бей Porsche спереди, мотор не задет',[60,90,150].every(v=>[0,.3,-.55].every(x=>!met(x,v).includes('мотор'))));
  ok('сильный удар сзади достаёт до мотора Porsche, слабый нет',at(4,45,{...tree,...rear}).met.includes('мотор')&&at(4,75,rear).met.includes('мотор')&&!at(4,24,{...tree,...rear}).met.length)
 }
 const r=C.hit(C.car(0),blow(75,tree));ok('удар отдаёт глубину и во что упёрлось',r.step===4&&r.depth>.35&&r.met.includes('мотор'));
 ok('готовая глубина не пересчитывается',C.hit(C.car(0),blow(60.1,{depth:.21})).depth===.21)
}
{
 // Слабый кузов: один и тот же удар в то же место машины, глубина против Mark II.
 const side=(i,k)=>{const b=I.bodies[i];return{front:{p:[0,.5,b.off-b.hl],dir:[0,0,1]},corner:{p:[b.hw*.75,.5,b.off-b.hl],dir:[0,0,1]},rear:{p:[0,.5,b.off+b.hl],dir:[0,0,-1]},door:{p:[-b.hw,.5,-.2],dir:[1,0,0]},roof:{p:[.3,C.SHELL[i].top,.2],dir:[0,-1,0],kind:'ground',r:.45}}[k]};
 const rows=['front','corner','rear','door','roof'].flatMap(k=>[30,45,60].flatMap(v=>(k==='roof'?[{}]:[{},{kind:'tree',r:.15},{kind:'car',r:.9}]).map(o=>{const [a,b]=[0,3].map(i=>C.crush(i,blow(k==='roof'?v*.5:v,{...o,...side(i,k)})).depth);return{k,v,kind:o.kind||'wall',a,b}})));
 const worst=rows.reduce((m,r)=>r.b/r.a<m.b/m.a?r:m),mid=rows.map(r=>r.b/r.a).sort((a,b)=>a-b)[rows.length>>1];
 ok('ВАЗ от того же удара мнётся заметно сильнее Mark II',mid>=1.25&&rows.every(r=>r.b>r.a*1.05),'обычно в '+mid.toFixed(2)+' раза, меньше всего '+worst.k+' '+worst.kind+' '+worst.v+': '+Math.round(worst.a*100)+' и '+Math.round(worst.b*100)+' см');
 ok('а ступень та же: езда, цена и сцена считаются как у всех',[16,26,41,61].every(v=>C.hit(C.car(3),blow(v)).step===C.hit(C.car(0),blow(v)).step));
}
{
 // Углепластик: капсулу салона не сминает ничто, глубина кончается перед ней, а детали вокруг страдают как у всех.
 // Точки сняты с моделей: крыша, стойка лобового, его нижний край, пол, сиденье, край окна, дуга за салоном.
 const CELL={5:[[0,1.19,0],[.5,1.12,.3],[-.5,1.1,-.35],[.62,.95,-.6],[0,.8,-1.28],[0,.2,-.2],[-.34,.5,0],[.69,.9,.1],[-.5,1.03,.8]]};
 const own=NAMES.filter((_,i)=>C.SHELL[i]?.carbon).join(', ');ok('капсулы из углепластика проверены у всех, у кого они есть',same(own,Object.keys(CELL).map(i=>NAMES[i]).join(', ')),own);
 const tree={kind:'tree',r:.15},land=kmh=>({...blow(kmh),kind:'ground',r:.45});
 for(const i of Object.keys(CELL).map(Number)){
  const {hw,hl,off}=I.bodies[i],{top}=C.SHELL[i],far=(c,p)=>Math.hypot(...C.dented(c,p).map((v,e)=>v-p[e])),cm=v=>Math.round(v*100);
  const sides={'крышей о землю':v=>({...land(v/2),p:[-.4,top,.1],dir:[0,-1,0]}),'крышей наискось':v=>({...land(v/2),p:[.5,top-.05,.3],dir:[-.5,-.866,0]}),'дерево в дверь':v=>blow(v,{...tree,p:[-hw,.5,-.2],dir:[1,0,0]}),
   'стена в борт':v=>blow(v,{p:[hw,.5,0],dir:[-1,0,0],r:.9}),'машина в дверь':v=>blow(v,{kind:'car',r:.8,p:[hw,.5,0],dir:[-1,0,0]}),'стена в нос':v=>blow(v,{p:[0,.5,off-hl]}),'дерево в нос':v=>blow(v,{...tree,p:[.2,.5,off-hl]}),
   'дерево в корму':v=>blow(v,{...tree,p:[0,.5,off+hl],dir:[0,0,-1]}),'днищем о землю':v=>({...land(v/2),p:[.2,.15,.1],dir:[0,1,0]})};
  for(const [name,h] of Object.entries(sides)){
   const c=C.car(i),m=C.car(0);for(let n=0;n<5;n++){C.hit(c,h(110));C.hit(m,h(110))}const all=CELL[i].map(p=>far(c,p)),deep=Math.max(...c.hits.map(q=>q.from+q.depth));
   ok(NAMES[i]+': пять раз '+name+' — капсула стоит',Math.max(...all)<1e-9,'вмятина '+cm(deep)+' см, у Mark II те же места ушли на '+cm(Math.max(...CELL[i].map(p=>far(m,p))))+' см')
  }
  const c=C.car(i),h=sides['крышей о землю'](60);C.hit(c,h);const d=C.car(i);C.hit(d,sides['дерево в дверь'](50));
  ok(NAMES[i]+': сама крыша цела, а стёкла бьются',c.zones.roof>1&&c.lost.some(k=>k.startsWith('glass'))&&C.parts(c).cracks.length>0,c.lost.join(', '));
  ok(NAMES[i]+': дверь вмята, но только до капсулы',far(d,[-hw+.04,.5,-.2])>.1&&d.hits[0].depth<.27,cm(d.hits[0].depth)+' см')
 }
}
// ---------- Удар с весом ----------
// Машина i едет в препятствие и считается до конца удара. o: kmh, off — сдвиг вбок, yaw — поворот, slip — угол заноса, solids.
// row — по строке на шаг: время, поза и скорость центра масс. Землю и снег заменяет ровная площадка.
const DT=1/120,cars7=I.bodies.slice(0,I.TRUCK).map((_,i)=>i);
const TREE=(x=0,z=-4)=>({x,z,r:.15,top:8,kind:'tree',id:1}),POST=(x=0,z=-4)=>({x,z,r:.13,top:7,kind:'post',id:2}),WALL=(x=0,z=-6)=>({x,z,hw:6,hl:2,top:3,kind:'wall',id:3});
const turn=([x,y,z,w],[a,b,c])=>{const p=2*(y*c-z*b),q=2*(z*a-x*c),r=2*(x*b-y*a);return[a+w*p+y*r-z*q,b+w*q+z*p-x*r,c+w*r+x*q-y*p]};
function ram(i,o){
 const c=C.car(i),m=Object.assign(C.motion(),o.sway&&{sway:{...C.motion().sway,...o.sway}}),w=C.world({solids:()=>o.solids}),yaw=o.yaw||0,b=yaw+(o.slip||0),V=o.kmh/3.6;
 // v вперёд, side вправо: slip поворачивает нос от пути, путь остаётся прежним.
 const a={x:(o.x||0)+(o.off||0),z:o.z||0,yaw:b,v:V*Math.cos(o.slip||0),side:V*Math.sin(o.slip||0),spin:0,steer:0},row=[],hits=[];
 let t=0,free=-1,lost=0;
 for(;t<(o.sec||4);t+=DT){
  const was=!!m.run,r=C.move(c,m,a,DT,w);for(const h of r.hits)hits.push({...h,at:t});lost=Math.max(lost,r.lost);
  if(was&&!m.run&&free<0)free=t;
  const p=m.run&&m.pose;row.push({t,run:!!m.run,x:a.x,z:a.z,yaw:a.yaw,y:p?p.y:0,q:p?[...p.q]:null,v:p?[...p.v]:[Math.cos(a.yaw)*a.side-Math.sin(a.yaw)*a.v,0,-Math.cos(a.yaw)*a.v-Math.sin(a.yaw)*a.side],e:p?C.energy(i,p):null,sway:{...m.sway}});
  if(!m.run){C.sway(c,m,a,DT,w);if(hits.length){const k=Math.exp(-DT*1.5);a.v*=k;a.side*=k;a.spin*=k}}
 }
 const tail=q=>q.q?q.y+turn(q.q,[0,.3,I.bodies[i].hl+I.bodies[i].off])[1]-.3:0;
 return{c,m,a,row,hits,free,lost,tail,first:hits[0],stern:Math.max(...row.map(tail))}
}
// Сколько длится удар: от касания до остановки поперёк препятствия.
const lasts=(r,n=[0,0,-1])=>{const f=q=>q.v[0]*n[0]+q.v[1]*n[1]+q.v[2]*n[2],k=row=>r.row.findIndex(row),from=k(q=>q.t>=r.first.at-1e-6);return(r.row.slice(from).findIndex(q=>f(q)<=.3))*DT*1000};

console.log('\nУдар в лоб, Mark II');
for(const [name,o] of [['дерево',TREE()],['столб',POST()],['стена',WALL()]]){
 const all=[30,60,90].map(kmh=>ram(0,{kmh,solids:[o]})),ms=all.map(r=>Math.round(lasts(r)));
 ok(name+': удар длится 50–70 мс на 30, 60 и 90 км/ч',ms.every(t=>t>=50&&t<=70),ms.join(', ')+' мс');
 const cm=all.map(r=>Math.round(r.stern*100));ok(name+': на 90 км/ч корма поднимается примерно на 60 см',cm[2]>=50&&cm[2]<=72&&cm[0]<15&&cm[0]<cm[1]&&cm[1]<cm[2],cm.join(', ')+' см');
 const r=all[2],top=r.row.findIndex(q=>r.tail(q)===r.stern),down=r.row.findIndex((q,k)=>k>top&&r.tail(q)<.05);
 ok(name+': корма падает обратно, руль возвращается',down>0&&r.row[down].t-r.first.at<1.2&&r.free>0&&r.free-r.first.at<1.5&&!r.m.lying,'корма внизу через '+(r.row[down].t-r.first.at).toFixed(2)+' с, руль через '+(r.free-r.first.at).toFixed(2)+' с');
 // Качок — размах кузова больше четверти градуса, считая от приземления кормы.
 const lean=r.row.map(q=>q.q?Math.asin(turn(q.q,[0,0,-1])[1]):q.sway.p),peaks=[];let last=lean[down];
 for(let k=down+1;k<lean.length-1;k++)if((lean[k]-lean[k-1])*(lean[k+1]-lean[k])<=0&&Math.abs(lean[k]-last)>.0044){peaks.push(lean[k]);last=lean[k]}
 ok(name+': подвеска качается ещё 2–3 раза',peaks.length>=2&&peaks.length<=4,peaks.map(p=>(p*57.3).toFixed(1)+'°').join(' '))
}
{
 // До удара машина тормозила, разгонялась или прыгала на бугре: кузов уже наклонён.
 const cm=[];for(const p of [-.035,0,.035])for(const vp of [-.2,0,.2])for(const y of [-.04,0,.04])cm.push(Math.round(ram(0,{kmh:90,sec:1.5,z:-1.5,solids:[TREE()],sway:{p,vp,y}}).stern*100));
 ok('кузов уже клюнул или присел: корма не остаётся внизу и не летит через крышу',Math.min(...cm)>=45&&Math.max(...cm)<=100,Math.min(...cm)+'–'+Math.max(...cm)+' см')
}
console.log('\nВсе легковые: дерево, столб, стена на 30, 60 и 90 км/ч');
// Препятствие в осях кузова. Внутрь оно входит не глубже смятия с запасом на упругость, в середине салона его не бывает.
const local=(q,o)=>{const s=Math.sin(q.yaw),c=Math.cos(q.yaw),X=o.x-q.x,Z=o.z-q.z;return[X*c-Z*s,X*s+Z*c]};
// Насколько энергия хоть раз поднялась после спада, доля от той, что была в начале удара. Смятый металл отдаёт назад до 2 %.
const grows=r=>{const e=r.row.filter(q=>q.e!==null).map(q=>q.e);let low=e[0],up=0;for(const x of e){low=Math.min(low,x);up=Math.max(up,x-low)}return e.length?up/e[0]:0};
const sane=r=>r.row.every(q=>[q.x,q.z,q.yaw,q.y,...q.v].every(Number.isFinite))&&(!r.m.run||r.m.lying);
for(const i of cars7){
 let through=0,energy=0,ends=true,line='';
 for(const o of [TREE(),POST(),WALL()])for(const kmh of [30,60,90]){
  const r=ram(i,{kmh,solids:[o]}),near=o.z+(o.r||o.hl),{hl,off}=I.bodies[i],into=Math.max(...r.row.map(q=>near-(q.z+off-hl)));
  through=Math.max(through,into);energy=Math.max(energy,grows(r));ends&&=sane(r)&&r.hits.length>0&&r.first.zone==='front'&&r.first.step===(kmh<60?2:kmh<90?3:4)
 }
 ok(NAMES[i]+': не проходит насквозь',through<.8,'вошло на '+Math.round(through*100)+' см');
 ok(NAMES[i]+': энергия не растёт, удар кончается',energy<=.02&&ends,'поднималась на '+(energy*100).toFixed(1)+' %')
}
{
 // 700 ударов как попало: любое место, угол, занос и скорость до 140 км/ч.
 let seed=11;const rnd=(a,b)=>a+(b-a)*((seed=seed*16807%2147483647)/2147483647);let through=0,energy=0,broken=0,slow=0,none=0;const t0=performance.now();
 for(let n=0;n<700;n++){
  const i=n%I.TRUCK,k=n%3,o=k?k===1?TREE():POST():{...WALL(0,-7),yaw:rnd(-1,1)},r=ram(i,{kmh:rnd(15,140),off:rnd(-1,1),slip:rnd(-3.1,3.1),solids:[o],sec:3,z:2});
  if(!r.hits.length)none++;if(!sane(r)&&r.m.run&&r.row.at(-1).run&&Math.hypot(r.a.v,r.a.side)>40)broken++;if(r.row.some(q=>!Number.isFinite(q.x+q.z+q.yaw+q.y)))broken++;
  energy=Math.max(energy,grows(r));
  if(r.row.some(q=>{const [x,z]=local(q,o);return o.r?!(q.q&&turn(q.q,[0,1,0])[1]<.8)&&Math.abs(x)<.15&&Math.abs(z-I.bodies[i].off)<1.1:Math.hypot(q.x-o.x,q.z-o.z)<1.5}))through++
 }
 ok('700 случайных ударов: насквозь ни разу',!through&&!broken,through+' насквозь, '+broken+' сломалось, без удара '+none);
 ok('700 случайных ударов: энергия не растёт',energy<=.05,'поднималась на '+(energy*100).toFixed(1)+' %, считались '+Math.round(performance.now()-t0)+' мс')
}
console.log('\nСила удара — скорость поперёк препятствия');
{
 // Стена стоит под углом к пути, поперёк неё идёт только часть скорости.
 const angled=(kmh,deg)=>ram(0,{kmh,x:0,solids:[{...WALL(0,-9),hw:9,yaw:deg*Math.PI/180}]}).first,want=v=>[15,25,40,60].filter(k=>v>=k).length;
 for(const deg of [0,30,50,70]){
  const list=[20,35,55,80,110].map(kmh=>[kmh*Math.cos(deg*Math.PI/180),angled(kmh,deg)]);
  ok('стена под '+deg+'°',list.every(([v,h])=>h.step===want(v)&&Math.abs(h.speed*3.6-v)<2.5),list.map(([v,h])=>Math.round(v)+' → '+h.step).join(', '))
 }
 const h=ram(2,{kmh:50,solids:[{...POST(),id:77}]}).first;
 ok('удар знает предмет, зону, ступень, глубину, длительность',h.id===77&&h.kind==='post'&&h.zone==='front'&&h.step===3&&h.depth>.15&&h.time>.04&&h.time<.08&&Array.isArray(h.met),JSON.stringify({id:h.id,kind:h.kind,zone:h.zone,step:h.step,depth:+h.depth.toFixed(2),time:+h.time.toFixed(3)}));
 const door=ram(0,{kmh:50,slip:Math.PI/2,solids:[TREE()]}).first,rear=ram(0,{kmh:40.5,slip:Math.PI,solids:[TREE()]}).first,wheel=ram(0,{kmh:45,slip:-Math.PI/2,x:-1.37,solids:[POST()]}).first;
 ok('боком — в дверь, назад — в корму, мимо двери — в колесо',door.zone==='right'&&!door.wheel&&door.met.includes('пороги')&&rear.zone==='rear'&&rear.step===3&&/^wheel/.test(wheel.wheel),door.zone+', '+rear.zone+', '+wheel.wheel);
 ok('одно касание — один удар',cars7.every(i=>[TREE(),POST(),WALL()].every(o=>ram(i,{kmh:50,solids:[o]}).hits.filter(h=>h.id).length===1)));
 // Два дома встык: стена одна, удар один, а борт едет мимо стыка и не цепляется.
 const row=[-1,0,1,2].map(k=>({x:0,z:0,hw:4,hl:3,top:5,kind:'wall',id:50+k}));row.forEach((b,k)=>b.x=(k-1)*8-4);
 const joint=ram(0,{kmh:60,z:7,solids:row});ok('в стык двух домов — один удар на все 60 км/ч',joint.hits.filter(h=>h.id).length===1&&joint.first.step===4&&Math.round(lasts(joint))<=70,joint.hits.map(h=>h.kind+' '+Math.round(h.speed*3.6)).join(', '));
}

console.log('\nВскользь и в твёрдое');
{
 const wall=[{x:0,z:0,hw:60,hl:2,top:3,kind:'wall',id:3}],along=(i,kmh,deg)=>ram(i,{kmh,x:-6,z:4.2,yaw:-Math.PI/2+deg*Math.PI/180,solids:wall,sec:1.5});
 for(const [kmh,deg] of [[60,6],[90,6],[90,12],[50,20]]){
  const all=cars7.map(i=>along(i,kmh,deg)),keep=all.map(r=>Math.hypot(r.row[150].v[0],r.row[150].v[2])*3.6/kmh/Math.exp(-1.5*(150/120-r.first.at)));
  ok('вдоль стены '+kmh+' км/ч под '+deg+'°: руль у игрока',all.every(r=>r.hits.length&&r.row.every(q=>!q.run))&&Math.min(...keep)>.75,'осталось от '+Math.round(Math.min(...keep)*100)+' % скорости, поперёк '+(all[0].lost*3.6).toFixed(0)+' км/ч')
 }
 ok('лёгкое касание занос не сжигает',along(0,60,6).lost<3.5);
 ok('сильный удар в твёрдое занос сжигает',cars7.every(i=>[TREE(),POST(),WALL()].every(o=>ram(i,{kmh:30,solids:[o]}).lost>3.5)));
}

console.log('\nПосле удара');
{
 // Машина стоит вмятым местом в дереве: в плоскую езду она возвращается без скачка, газом сквозь дерево не едет, назад выезжает.
 let jump=0,push=0,out=0;
 for(const i of cars7)for(const o of [TREE(),WALL()]){
  const c=C.car(i),m=C.motion(),w=C.world({solids:()=>[o]}),a={x:.2,z:0,yaw:0,v:22,side:0,spin:0};let px=a.x,pz=a.z,free=0;
  for(let k=0;k<720;k++){
   const was=!!m.run,v=Math.hypot(a.v,a.side);C.move(c,m,a,DT,w);if(!m.run)jump=Math.max(jump,Math.hypot(a.x-px,a.z-pz)-v*DT);
   if(was&&!m.run)free=k;px=a.x;pz=a.z;if(free&&!m.run){const back=k-free>240;a.v=a.v*.98+(back?-.12:.06);a.side*=.9;a.spin*=.9;if(back)out=Math.max(out,0);else push=Math.max(push,o.z+(o.r||o.hl)-(a.z+I.bodies[i].off-I.bodies[i].hl))}
  }
  if(a.z<2||m.nest.length)out=1
 }
 ok('руль вернулся без скачка',jump<.03,(jump*100).toFixed(1)+' см за шаг');ok('газом дальше в дерево не пускает',push<.75,Math.round(push*100)+' см');ok('назад от дерева отъезжает',!out);
 // R, гараж и смена места кончают удар.
 const c=C.car(0),m=C.motion(),w=C.world({solids:()=>[TREE()]}),a={x:0,z:0,yaw:0,v:25,side:0,spin:0};for(let k=0;k<30;k++)C.move(c,m,a,DT,w);const was=!!m.run;
 Object.assign(a,{x:50,z:50,v:0,side:0,spin:0});C.move(c,m,a,DT,w);ok('машину переставили — удар кончился',was&&!m.run&&a.x===50&&a.z===50&&c.zones.front===4)
}

console.log('\nДве машины сразу');
{
 // Один мир, один шаг, две машины бьются одновременно. Итог тот же, что у каждой отдельно, до последнего знака.
 const list=[TREE(),{...POST(20,-4),id:9},{...WALL(40,-6),id:10}],w=()=>C.world({height:(x,z)=>.03*Math.sin(x)*Math.cos(z),solids:(x,z,r)=>list.filter(o=>Math.abs(o.x-x)<r+(o.hw||0))});
 const car=(i,o)=>({i,c:C.car(i),m:C.motion(),a:{x:0,z:0,yaw:0,v:25,side:0,spin:0,...o},log:[]});
 const go=(list,W)=>{for(let k=0;k<360;k++)for(const q of list){const r=C.move(q.c,q.m,q.a,DT,W);if(!q.m.run)C.sway(q.c,q.m,q.a,DT,W);q.log.push([q.a.x,q.a.z,q.a.yaw,q.a.v,q.m.sway.p,...r.hits.map(h=>h.depth)])}return list.map(q=>JSON.stringify([q.log,q.c]))};
 const one=()=>car(0,{x:.3}),two=()=>car(3,{x:20.4,v:17,side:4}),three=()=>car(5,{x:41,v:30,yaw:.2});
 const apart=[one,two,three].map(f=>go([f()],w())[0]),mixed=go([one(),two(),three()],w());
 ok('вместе и по отдельности — одно и то же',same(apart,mixed)&&new Set(mixed).size===3)
 // Прогон на черновике идёт в свободное время, когда игра уже едет.
 const W=w();let bits=0;for(const _ of C.drill(0))bits++;ok('прогон по кусочкам ничего не меняет',bits>200&&same(go([one()],W)[0],apart[0]),bits+' кусочков')
}

console.log('\nКачка в обычной езде');
{
 const c=C.car(0),m=C.motion(),w=C.world(),a={x:0,z:0,yaw:.3,v:15,side:2,spin:.1,ride:{ax:4,ay:0}},was=JSON.stringify(a);let top=0;
 for(let k=0;k<240;k++)top=Math.max(top,C.sway(c,m,a,DT,w).p);
 ok('на газу приседает на корму, саму машину не трогает',top>.005&&top<.13&&JSON.stringify(a)===was,(top*57.3).toFixed(1)+'°');
 a.ride.ax=-6;for(let k=0;k<120;k++)C.sway(c,m,a,DT,w);const p=m.sway.p;a.ride.ax=0;a.ride.ay=5;for(let k=0;k<240;k++)C.sway(c,m,a,DT,w);
 ok('на тормозе клюёт носом, в повороте кренится',p<-.005&&Math.abs(m.sway.r)>.01,(p*57.3).toFixed(1)+'° и '+(m.sway.r*57.3).toFixed(1)+'°')
}

console.log('\nНа снегу и на кочках');
{
 let seed=5;const rnd=(a,b)=>a+(b-a)*((seed=seed*16807%2147483647)/2147483647);let energy=0,broken=0,big=0;
 for(let n=0;n<140;n++){
  // Склон, кочки и вал высотой до 60 см за дорогой: потенциальная энергия входит в счёт.
  const i=n%I.TRUCK,c=C.car(i),m=C.motion(),k=rnd(.3,1.2),H=(x,z)=>.12*Math.sin(x*k)*Math.cos(z*.7)+.5*Math.max(0,1-Math.abs(z+3)/1.2)+.02*x,w=C.world({height:H,solids:()=>[TREE(rnd(-1,1)*0,-5)]});
  const yaw=rnd(-3,3),V=rnd(20,110)/3.6,a={x:rnd(-1,1),z:3,yaw,v:V*Math.cos(yaw),side:V*Math.sin(yaw),spin:0};let low=1/0,e0=0;
  for(let s=0;s<480;s++){C.move(c,m,a,DT,w);if(m.run){const e=C.energy(i,m.pose);e0||=e;low=Math.min(low,e);energy=Math.max(energy,(e-low)/e0);big=Math.max(big,Math.abs(m.pose.y))}if(!Number.isFinite(a.x+a.z+a.yaw+a.v))broken++}
 }
 ok('140 ударов на буграх: числа целы, энергия не растёт',!broken&&energy<.08&&big<4,'поднималась на '+(energy*100).toFixed(1)+' %, выше всего '+big.toFixed(1)+' м')
}
console.log('\nУглы домов, тонкие стены и лавки');
{
 // Машину разворачивает об угол, она бьётся вторым концом, за тонкой стеной стоит ещё одна. Глубже смятия и надолго не заходит.
 let seed=21,through=0,energy=0,broken=0;const rnd=(a,b)=>a+(b-a)*((seed=seed*16807%2147483647)/2147483647),pick=a=>a[Math.floor(rnd(0,a.length))];
 for(let n=0;n<350;n++){
  const i=n%I.TRUCK,hw=pick([.1,.12,.5,1.2,5]),hl=pick([.3,1.7,4,9]),yaw=rnd(-1.6,1.6),list=[{x:0,z:0,hw,hl,yaw,top:pick([1.1,1.4,3.3,9]),kind:'wall',id:1}];
  if(hw<.2)list.push({x:.4*Math.cos(yaw),z:-.4*Math.sin(yaw),hw:.2,hl:hl*.8,yaw,top:4,kind:'wall',id:2});
  const q=rnd(0,6.283),R=Math.hypot(hw,hl)+4,slip=rnd(0,1)<.6?rnd(-.3,.3):rnd(-3.1,3.1);
  const r=ram(i,{kmh:rnd(25,115),x:Math.sin(q)*R,z:Math.cos(q)*R,yaw:q,slip,solids:list,sec:4});let deep=0,worst=0;
  for(const p of r.row){const s=Math.sin(p.yaw),c=Math.cos(p.yaw),{off}=I.bodies[i];deep=[-.9,0,.9].some(e=>list.some(b=>{const X=p.x+(off+e)*s-b.x,Z=p.z+(off+e)*c-b.z,C=Math.cos(yaw),S=Math.sin(yaw);return Math.abs(X*C-Z*S)<b.hw-.05&&Math.abs(X*S+Z*C)<b.hl-.05}))?deep+DT:0;worst=Math.max(worst,deep)}
  if(worst>.15)through++;energy=Math.max(energy,grows(r));if(!sane(r)&&!r.m.lying)broken++
 }
 ok('350 ударов: насквозь не проходит',!through&&!broken,through+' застряли, '+broken+' сломалось');ok('350 ударов: энергия не растёт',energy<=.06,'поднималась на '+(energy*100).toFixed(1)+' %')
}
{
 // Узкое посреди пути: стеллаж магазина и низкая лавка. Машина стоит на колёсах, а не висит, зажатая с двух сторон.
 let n=0,held=0;const at=[];
 for(const o of [{hw:1.3,hl:.255,top:2.3},{hw:1.175,hl:.305,top:1.15},{hw:.52,hl:4.1,top:2.5}])for(const i of cars7)for(const kmh of [45,90,103,107])for(const off of [-.7,-.45,.3,.55]){
  const r=ram(i,{kmh,off,sec:2.6,z:o.hl-2.5,solids:[{x:0,z:-6,yaw:0,kind:'wall',id:1,...o}]});n++;if(r.m.run||r.m.lying){held++;at.push(NAMES[i]+' '+kmh)}
 }
 ok('узкое препятствие: '+n+' ударов, машина не застревает',held<=n*.01,held+' застряли '+at.slice(0,4).join(', '))
}
console.log('\nСписок ударов и повторный удар');
{
 const tree={kind:'tree',r:.15},side={...tree,p:[-.89,.5,-.1],dir:[1,0,0]},roof={kind:'ground',r:.45,p:[.35,1.33,.1],dir:[0,-1,0]},all=h=>h.from+h.depth,cm=v=>Math.round(v*100);
 const list=(i,...hits)=>{const c=C.car(i);for(const [kmh,o] of hits)C.hit(c,blow(kmh,o));return c.hits};
 ok('до 15 км/ч в списке царапина, с 15 — вмятина',same([10,14.9,15.5,30].map(v=>list(0,[v,tree]).map(h=>h.depth>0)),[[false],[false],[true],[true]]));
 const one=list(0,[50,tree])[0];ok('удар помнит место, направление, предмет, глубину и своё зерно',same(one.p,[0,.5,-2.25])&&same(one.dir,[0,0,1])&&one.kind==='tree'&&one.r===.15&&Math.abs(one.speed*3.6-50)<.3&&one.depth>.2&&one.from===0&&Number.isFinite(one.seed),JSON.stringify(one));
 ok('у разных ударов зерно разное',new Set(list(0,[50,tree],[50,side],[50,tree],[50,{...tree,p:[.3,.5,-2.2]}]).map(h=>h.seed)).size===4);
 for(const [name,o] of [['дерево в перёд',tree],['дерево в дверь',side],['стена в перёд',{}],['крышей о землю',roof]]){
  const two=list(0,[45,o],[45,o]);ok('повторный удар мнёт дальше: '+name,two.length===2&&Math.abs(two[1].from-two[0].depth)<.04&&all(two[1])>all(two[0])+.03,two.map(h=>cm(all(h))).join(' → ')+' см')
 }
 const far=list(0,[50,{...tree,p:[-.7,.5,-2.2]}],[50,{...tree,p:[.7,.5,-2.2]}]);ok('рядом с вмятиной, но мимо неё — как по целому',far[1].from<.02);
 {const c=C.car(0),first=C.hit(c,blow(55,tree)),again=C.hit(c,blow(55,tree));ok('после первого удара до мотора ближе',!first.met.includes('мотор')&&again.met.includes('мотор'),first.met.join()+' → '+again.met.join())}
 for(const [name,o,max] of [['в перёд',tree,.95],['в дверь',side,.65],['в крышу',roof,.6]]){
  const many=NAMES.slice(0,I.TRUCK).map((_,i)=>list(i,...Array(60).fill([90,o])));
  ok('60 ударов подряд '+name+': предел есть, список короткий',many.every(l=>Math.max(...l.map(all))<=max&&l.length<=16),cm(Math.max(...many.flat().map(all)))+' см, в списке до '+Math.max(...many.map(l=>l.length)))
 }
 {
  let seed=3;const rnd=(a,b)=>a+(b-a)*((seed=seed*16807%2147483647)/2147483647),c=C.car(0);
  for(let k=0;k<4000;k++)C.hit(c,blow(rnd(2,14),{p:[rnd(-.9,.9),.5,-2.2],kind:'wall'}));ok('царапины список не раздувают',c.hits.length<=40,c.hits.length+' после 4000 касаний')
 }
 const bytes=JSON.stringify(C.hit(C.car(0),blow(77,{...tree,p:[.123456,.5,-2.234567],dir:[.6,0,.8]})).mark).length;ok('запись об ударе короткая',bytes<170,bytes+' знаков');
}
{
 // Помятая машина i подъезжает к тому же дереву. Возвращает, насколько ствол зашёл за целый габарит, когда машину остановило.
 const i=0,{hl,off}=I.bodies[i],o=TREE(),into=a=>o.z+o.r-(a.z+off-hl);
 const meet=(c,kmh,o,sec=1.2)=>{const m=C.motion(),w=C.world({solids:()=>[o]}),a={x:0,z:0,yaw:0,v:kmh/3.6,side:0,spin:0},hits=[],log=[];for(let t=0;t<sec;t+=DT){const was=into(a),r=C.move(c,m,a,DT,w);for(const h of r.hits)hits.push({...h,at:was});if(!m.run)a.v*=Math.exp(-DT*(hits.length?3:0));log.push(o.z+(o.r||o.hl)-(a.z+off-hl))}return{hits,max:Math.max(...log),c}};
 const hurt=()=>{const c=C.car(i);C.hit(c,blow(55,{kind:'tree',r:.15,p:[0,.5,off-hl]}));return c},deep=hurt().hits[0].depth,cm=v=>Math.round(v*100);
 const slow=meet(hurt(),9,o,3),whole=meet(C.car(i),9,o,3);
 ok('тихо к дереву: ствол входит в старую вмятину и упирается в металл',Math.abs(slow.max-deep)<.05&&whole.max<.03,'целая '+cm(whole.max)+' см, помятая '+cm(slow.max)+' см, вмятина '+cm(deep)+' см');
 const flat=meet(hurt(),9,WALL(),3);ok('тихо к стене: углы целы, стена встаёт у них',flat.max<.04,cm(flat.max)+' см');
 const hard=meet(hurt(),50,o),h=hard.hits[0];
 ok('с разгона: удар начинается там, где металл, и глубина считается от него',h&&hard.hits.length===1&&Math.abs(h.from-deep)<.04&&h.at>deep-.2,h&&'начало '+cm(h.at)+' см, было '+cm(h.from)+', прибавилось '+cm(h.depth));
 for(const kmh of [30,60,90]){const r=meet(hurt(),kmh,o),h=r.hits[0];ok('повторный удар на '+kmh+' км/ч: ствол не глубже салона',h&&r.max<1.15&&r.hits[0].from+r.hits[0].depth<=.95,cm(r.max)+' см')}
 const c=hurt(),m=C.motion(),w=C.world({solids:()=>[{...POST(-3,0),r:.13}]}),a={x:0,z:0,yaw:0,v:0,side:-6,spin:0};let left=0;for(let k=0;k<200;k++){C.move(c,m,a,DT,w);left=Math.max(left,-3+.13-(a.x-I.bodies[i].hw))}
 ok('борт у машины с мятым носом цел',c.hits.at(-1).from===0&&c.zones.left>0)
}
{
 // Глубина у физики и у вида одна: ствол остаётся там же, где кончается вмятина.
 const {hl,off}=I.bodies[0];
 for(const [name,o] of [['дерево',TREE()],['стена',WALL()]])for(const kmh of [30,60,90]){
  const c=C.car(0),m=C.motion(),w=C.world({solids:()=>[o]}),a={x:0,z:0,yaw:0,v:kmh/3.6,side:0,spin:0},gap=[];let h=null,n=0,into=0;
  for(let k=0;k<360;k++){
   const r=C.move(c,m,a,DT,w);h??=r.hits[0]||null;if(h)n++;into=o.z+(o.r||o.hl)-(a.z+off-hl);if(h&&!m.run){a.v*=.97;a.side*=.97}
   if(h&&n<9)gap.push(Math.abs(into-C.pressed(m,h.mark)*h.depth))
  }
  ok(name+' на '+kmh+' км/ч: металл идёт вместе с препятствием',h.mark===c.hits[0]&&h.depth===h.mark.depth&&Math.max(...gap)<.06&&C.pressed(m,h.mark)===undefined,'расходятся не больше '+Math.round(Math.max(...gap)*100)+' см');
  ok(name+' на '+kmh+' км/ч: в конце препятствие не глубже вмятины',into<h.depth+.04,Math.round(into*100)+' и '+Math.round(h.depth*100)+' см')
 }
}
{
 const load=()=>{const c=C.car(0);for(const [v,o] of [[45,{kind:'tree',r:.15}],[30,{kind:'post',r:.13,p:[.89,.5,.3],dir:[-1,0,0]}],[60,{}]])C.hit(c,blow(v,o));return c};
 const a=load(),b=JSON.parse(JSON.stringify(a)),next=blow(50,{kind:'tree',r:.15,p:[.2,.5,-2.2]});ok('записанная и прочитанная машина мнётся дальше так же',same(C.hit(a,next).mark,C.hit(b,next).mark)&&same(a,b));
 const list=a.hits.filter(h=>h.depth);ok('форма не зависит от царапин в списке',same(C.dented({...a,hits:list},[.1,.5,-2.2]),C.dented(a,[.1,.5,-2.2])));
}
console.log('\nБыстрый сдвиг точек: carry() против at()');
{
 // Листы двигает field().at(), мотор и салон — field().carry(): формула записана дважды, и менять её надо в обоих местах.
 // Разница должна быть одна: at() умножает расстояния на неровность. Поэтому сравниваем точки, где множитель равен единице.
 // Он виден по ответу at(), а сама точка находится делением отрезка пополам.
 let seed=11;const rnd=(a,b)=>a+(b-a)*((seed=seed*16807%2147483647)/2147483647),o={},hot=new Uint8Array(1);
 const rough=(f,q)=>{if(f.at(...q,o)===-1)return NaN;if(!o.g&&!o.q)return 1;return o.s>0?o.g*f.L/o.s:f.flat?NaN:o.q*f.w/(Math.abs(o.a)-f.core)};
 const even=(f,at)=>{
  let a=at(),x=rough(f,a);if(x===1)return a;let b=at(),y=rough(f,b);if(!((x-1)*(y-1)<0))return;
  for(let n=0;n<60;n++){const c=a.map((v,e)=>(v+b[e])/2),z=rough(f,c);if(Number.isNaN(z))return;if((z-1)*(x-1)>0){a=c;x=z}else b=c}
  return Math.abs(x-1)<1e-9?a:undefined
 };
 const KINDS=[['дерево в нос','tree',.15,[0,.5,-1],[0,0,1]],['столб в дверь','post',.13,[-1,.55,0],[1,0,0]],['стена','wall',1.2,[0,.5,-1],[0,0,1]],['машина в борт','car',.8,[1,.75,.1],[-1,0,0]],['снег на крышу','snow',.5,[.3,1.35,.1],[0,-1,0]],['днищем о землю','ground',.5,[.2,.15,.2],[0,1,0]]];
 const seen={'у жёсткого места':0,'перед листом':0,'верх при ударе в бок':0};let worst=0,same1=0,all=0,lost=0;
 for(const [name,kind,r,at,dir] of KINDS)for(let i=0;i<NAMES.length;i++)for(const depth of [.06,.2,.45]){
  const B=I.bodies[i],p=[at[0]*(Math.abs(at[0])===1?B.hw:1),at[1],at[2]===-1?B.off-B.hl:B.off+at[2]],f=C.field(i,{p,dir,kind,r,depth,from:0,seed:rnd(1,99)|0,speed:20,panel:-1});
  const near=()=>p.map((v,e)=>v+rnd(-1,1)*(e===1?.5:.9)+dir[e]*.3);
  for(let n=0;n<160;n++){
   // С неровностями carry() зовёт at() и обязан дать то же самое.
   const q=near(),u=Math.max(0,f.at(...q,o)),z=Float64Array.from(q);f.carry(z,[0],false,hot);all++;if(q.every((v,e)=>z[e]===v+dir[e]*f.D*u||Math.abs(z[e]-v-dir[e]*f.D*u)<1e-12))same1++;
   const m=even(f,near);if(!m)continue;const k=Math.max(0,f.at(...m,o)),Y=Float64Array.from(m);hot[0]=0;const any=f.carry(Y,[0],true,hot);
   worst=Math.max(worst,...m.map((v,e)=>Math.abs(Y[e]-v-dir[e]*f.D*k)||0));if(!Y.every(Number.isFinite)||any!==!!hot[0]||any!==k>0&&k>1e-9)lost++;
   if(k>0){seen[name]=(seen[name]||0)+1;if(o.k>0)seen['у жёсткого места']++;if(o.s<=0)seen['перед листом']++;if(m[1]>.92&&Math.abs(dir[0])>.6)seen['верх при ударе в бок']++}
  }
 }
 ok('с неровностями — то же, что at()',same1===all,same1+' точек из '+all);
 ok('без неровностей формула та же',worst<1e-7&&!lost,'расходятся не больше чем на '+(worst*1000).toFixed(6)+' мм');
 ok('сравнили все виды ударов',Object.values(seen).every(n=>n>=60)&&Object.keys(seen).length===9,Object.entries(seen).map(([k,n])=>k+' '+n).join(', '))
}
// ---------- Переворот ----------
// Прямая дорога вдоль z, по краям снежный вал высотой 30 см, как у лесной дороги.
const VAL=x=>{const u=Math.max(0,Math.min(1,(Math.abs(x)-5.3)/2.8,(11.5-Math.abs(x))/3.4));return .3*u*u*(3-2*u)};
// Машину i несёт со скоростью kmh под углом path к дороге, нос отвёрнут от пути на slip градусов. Руль никто не трогает:
// пока едет плоский расчёт, скорость только немного гаснет. stages — какими были состояния по порядку.
function slide(i,o){
 // Сбитое ломкое, как и в игре, сразу пропадает из мира.
 const gone=new Set(),c=C.car(i),m=C.motion(),w=C.world({height:o.height||VAL,solids:()=>(o.solids||[]).filter(q=>!gone.has(q.id)),rivals:()=>o.rivals||[]}),R=Math.PI/180,V=o.kmh/3.6,b=(o.slip||0)*R;
 const a={x:o.x??3,z:o.z||0,yaw:-(o.path||0)*R+b,v:V*Math.cos(b),side:V*Math.sin(b),spin:o.spin||0},row=[],stages=[''],hits=[];let jump=0;
 for(let t=0;t<(o.sec||8);t+=DT){
  const was=!!m.run,{x,z,v,side}=a,r=C.move(c,m,a,DT,w);for(const h of r.hits){hits.push({...h,at:t});if(h.broke)gone.add(h.id)}
  if(!was&&m.run)jump=Math.max(jump,Math.abs(Math.hypot(a.x-x,a.z-z)-Math.hypot(v,side)*DT));
  if((m.stage||'')!==stages.at(-1))stages.push(m.stage);
  const p=m.run&&m.pose;row.push({t,run:!!m.run,stage:m.stage,x:a.x,z:a.z,yaw:a.yaw,y:p?p.y:0,q:p?[...p.q]:null,up:p?p.up:1,e:p?C.energy(i,p):null});
  if(!m.run){C.sway(c,m,a,DT,w);const k=Math.exp(-DT*.35);a.v*=k;a.side*=k;a.spin*=k}
 }
 return{c,m,a,row,stages,hits,jump,lean:Math.acos(Math.min(1,...row.map(q=>q.up)))*57.3}
}
const laid=r=>r.lean>75,deg=l=>l.map(r=>Math.round(r.lean)+'°').join(' ');
console.log('\nБоком на снежный вал');
{
 const fast=cars7.map(i=>slide(i,{kmh:130,path:40,slip:80})),slow=cars7.map(i=>slide(i,{kmh:40,path:40,slip:80}));
 ok('на 130 км/ч ложится каждая легковая',fast.every(laid),deg(fast));
 ok('на 40 км/ч не ложится ни одна, руль у игрока',slow.every(r=>r.row.every(q=>!q.run)),deg(slow));
 // С какой скорости ложится: ВАЗ узкий и высокий, McLaren низкий и широкий.
 const from=cars7.map(i=>[50,60,70,80,90,100,110,120,130].find(kmh=>laid(slide(i,{kmh,path:40,slip:80,sec:3})))||999);
 ok('ВАЗ ложится раньше всех, McLaren позже всех',cars7.every(i=>from[3]<=from[i]&&from[5]>=from[i])&&from[3]<from[5],from.join(', ')+' км/ч');
 // У края дороги стоят столбики-отражатели: проба и запись сносят их так же, как плоский расчёт, и не дважды.
 const posts=()=>Array.from({length:20},(_,k)=>({x:6.08,z:4-k*4,r:.06,top:1.15,kind:'post',id:900+k,breaks:(v,mass)=>({lost:Math.min(.2*1300/mass,v/2),turn:.3})}));
 const rows=cars7.map(i=>slide(i,{kmh:140,path:40,slip:80,solids:posts()})),count=rows.map(r=>r.hits.filter(h=>h.broke)),calm=slide(0,{kmh:40,path:40,slip:80,solids:posts()});
 ok('столбики у дороги не мешают лечь, каждый сбит один раз',rows.every(laid)&&count.every(l=>l.length>0&&new Set(l.map(h=>h.id)).size===l.length),count.map(l=>l.length).join(' ')+' столбиков, '+deg(rows));
 ok('сбитый столбик сам аварию не начинает',calm.stages.length===1&&calm.hits.some(h=>h.broke),calm.hits.length+' ударов');
 // Обычный занос на дороге задевает вал краем: управление остаётся.
 const drift=cars7.map(i=>slide(i,{kmh:70,path:7,slip:35,x:4,sec:3}));ok('занос 35° вдоль вала на 70 км/ч: руль у игрока',drift.every(r=>r.row.every(q=>!q.run)));
 const all=fast.concat([80,95,150].flatMap(kmh=>cars7.map(i=>slide(i,{kmh,path:25,slip:90}))));
 ok('начало кувырка без скачка',Math.max(...all.map(r=>r.jump))<.05,'до '+(Math.max(...all.map(r=>r.jump))*100).toFixed(1)+' см');
 ok('энергия не растёт: игра машину не подкручивает',Math.max(...all.map(grows))<=.03,'поднималась на '+(Math.max(...all.map(grows))*100).toFixed(1)+' %');
 ok('под снег не проваливается, числа целы',all.every(r=>r.row.every(q=>Number.isFinite(q.x+q.z+q.yaw+q.y)&&(!q.q||q.y+turn(q.q,[0,.6,0])[1]>.2))));
 // Удар о снег и землю тоже портит машину, а крыша — отдельное место.
 ok('кто лёг на крышу, помял её или борта',fast.every(r=>r.lean<120||Math.max(r.c.zones.roof,r.c.zones.left,r.c.zones.right)>0),fast.map(r=>[r.c.zones.roof,r.c.zones.left,r.c.zones.right].join('')).join(' '));
 const end=all.filter(laid).map(r=>{const k=r.row.findIndex(q=>q.stage==='crash'),e=r.row.findIndex((q,j)=>j>k&&q.stage!=='crash');return r.row[e]?.t-r.row[k].t});
 ok('кувырок кончается быстрее пяти секунд',end.every(t=>t<5),Math.min(...end).toFixed(1)+'–'+Math.max(...end).toFixed(1)+' с')
}
console.log('\nКуча, низкий край и обрыв');
{
 // Рельеф приходит в расчёт одной функцией, поэтому новые кучи, канавы и насыпи работают сами.
 const heap=(x,z)=>{const u=1-(x/1.75)**2-(z/4.2)**2;return u>0?u*u*(3-2*u):0},kerb={x:9,z:0,hw:.3,hl:40,top:.33,kind:'wall',id:4},cut=x=>-1.2*Math.max(0,Math.min(1,(x-6)/2));
 const one=(i,kmh)=>slide(i,{kmh,x:1.05,z:12,height:heap,sec:6}),edge=(i,kmh)=>slide(i,{kmh,path:90,slip:90,x:5,height:()=>0,solids:[kerb],sec:6}),ditch=(i,kmh)=>slide(i,{kmh,path:60,slip:85,x:2,height:cut,sec:6});
 const heavy=[0,1,2,3,4,6]; // McLaren низкий и широкий, его проверяем отдельно
 ok('одной стороной на метровую кучу: на 90 км/ч ложится, на 20 — нет',heavy.filter(i=>laid(one(i,90))).length>=5&&cars7.every(i=>!laid(one(i,20))),deg(cars7.map(i=>one(i,90))));
 ok('боком о низкий край: на 80 км/ч ложится, на 15 — нет',heavy.every(i=>laid(edge(i,80)))&&cars7.every(i=>!laid(edge(i,15))),deg(cars7.map(i=>edge(i,80))));
 ok('боком в канаву: на 90 км/ч ложится, на 12 — нет',heavy.every(i=>laid(ditch(i,90)))&&cars7.every(i=>!laid(ditch(i,12))),deg(cars7.map(i=>ditch(i,90)))+'; '+deg(cars7.map(i=>ditch(i,12))));
 ok('носом через вал — как раньше, руль у игрока',cars7.every(i=>slide(i,{kmh:70,path:60,x:2,sec:2}).row.every(q=>!q.run)))
}
console.log('\nТри состояния аварии');
{
 const name=r=>r.stages.map(s=>s||'едет').join(' → '),tree=kmh=>slide(0,{kmh,x:0,z:4,solids:[TREE()],height:()=>0,sec:6});
 const all=[60,80,95,110,130].flatMap(kmh=>cars7.map(i=>slide(i,{kmh,path:40,slip:80}))),flip=all.filter(laid),up=all.filter(r=>!laid(r)&&r.stages.length>1);
 ok('кувырок: подбросило, авария, потом лежит или едет',flip.every(r=>/^,loose,crash,(lying)?$/.test(r.stages.join())),[...new Set(flip.map(name))].join('; '));
 ok('подбросило, но не легла: сцены нет, руль вернулся',up.length>0&&up.every(r=>!r.stages.includes('crash')&&!r.m.run),up.length+' раз, наклон '+deg(up));
 ok('лежит — кто на боку или на крыше, едет — кто на колёсах',flip.every(r=>r.m.lying===(r.m.pose.up<.85)&&!!r.m.run===r.m.lying),'легли '+flip.filter(r=>r.m.lying).length+', встали '+flip.filter(r=>!r.m.lying).length);
 ok('удар на 90 км/ч — сразу авария, на 45 — без сцены',name(tree(90))==='едет → crash → едет'&&name(tree(45))==='едет → loose → едет',name(tree(90))+'; '+name(tree(45)));
 // Порог у всех один: 60 км/ч у самого дерева. До дерева машина доезжает медленнее, чем ехала, и у каждой эта потеря своя.
 {const at=(i,kmh)=>{const o=TREE(),{hl,off}=I.bodies[i];return slide(i,{kmh,x:0,z:o.z+o.r+hl-off+.05,solids:[o],height:()=>0,sec:1}).stages.includes('crash')},odd=NAMES.filter((_,i)=>at(i,58)||!at(i,62));ok('сцена у всех машин начинается с 60 км/ч у дерева',!odd.length,odd.join(', ')||'на 58 нет, на 62 есть')}
 // Лежащая машина никуда не ползёт и ждёт. Когда её переставят на дорогу, всё начинается заново, повреждения остаются.
 const r=flip.find(r=>r.m.lying),{c,m,a}=r,w=C.world({height:VAL}),x=a.x,z=a.z,was=JSON.stringify(c);for(let k=0;k<1200;k++)C.move(c,m,a,DT,w);
 ok('лежит и ждёт сколько угодно',m.stage==='lying'&&Math.hypot(a.x-x,a.z-z)<.02&&a.v===0);
 Object.assign(a,{x:0,z:40,v:0,side:0,spin:0});C.move(c,m,a,DT,w);ok('переставили на дорогу — едет, повреждения те же',m.stage===''&&!m.run&&!m.lying&&JSON.stringify(c)===was)
}
{
 // Сцене нужно знать заранее: чем кончится, где остановится и когда ляжет.
 const c=C.car(0),m=C.motion(),w=C.world({height:VAL}),a={x:3,z:0,yaw:.7,v:5,side:30,spin:0};let t=0,from=-1,known=-1,end=null,flip=0;
 for(;t<8;t+=DT){C.move(c,m,a,DT,w);if(m.stage==='crash'){if(from<0)from=t;if(known<0&&m.run.done){known=t;end=C.sample(m.run,m.run.n*DT);flip=m.run.flip}}if(m.stage==='lying'||from>=0&&!m.run)break}
 ok('итог аварии известен заранее',from>0&&known-from<.8&&flip>0&&Math.hypot(end.x-a.x,end.z-a.z)<.6&&(end.up>.85)===!m.run,'через '+(known-from).toFixed(2)+' с после начала, за '+(t-known).toFixed(1)+' с до конца')
}
console.log('\nЗастряла');
{
 const m=C.motion(),a={x:0,z:0},go=(sec,gas,v=0)=>{let on;for(let t=0;t<sec;t+=DT){a.z-=v*DT;on=C.stuck(m,a,DT,gas)}return on};
 ok('стоит без газа — не застряла',!go(10,false));ok('газ держат, а машина стоит — застряла',!go(1,true)&&go(2.5,true));
 ok('подсказка держится, пока не сдвинулась',go(3,false)&&!go(1,true,3));ok('едет — не застряла',!go(10,true,3));
 ok('раскачка вперёд-назад на месте — тоже застряла',(()=>{let on;for(let k=0;k<8;k++)on=go(.5,true,k&1?.8:-.8);return on})())
}
console.log('\nМашина друга въезжает в ту, которую ведёт запись');
{
 const friend=o=>Object.assign(I.body(0),{apart:true,...o});
 // Лежит на обочине, друг едет в неё на 50 км/ч и тормозит только после удара.
 const r=slide(0,{kmh:95,path:40,slip:80}),{c,m,a}=r,was={x:a.x,z:a.z,zones:JSON.stringify(c.zones)},b=friend({x:a.x,z:a.z+9,yaw:0,vz:-50/3.6}),w=C.world({height:VAL,rivals:()=>[b]});
 let hit=null;const lay=m.stage;
 for(let t=0;t<5;t+=DT){
  const q=C.move(c,m,a,DT,w).hits.find(h=>h.kind==='car'),gave=b.vz+50/3.6;
  if(q&&!hit){hit=q;const vz=m.pose.v[2];ok('сколько скорости потерял друг, столько получила лежащая',Math.abs(vz+gave)<.6&&gave>4,'друг '+gave.toFixed(1)+' м/с, она '+(-vz).toFixed(1)+' м/с')}
  if(hit)b.vz*=.985
 }
 ok('лежачую сдвинуло, друг не проехал насквозь',lay==='lying'&&!!hit&&Math.hypot(a.x-was.x,a.z-was.z)>1&&b.z>a.z+1,'на '+Math.hypot(a.x-was.x,a.z-was.z).toFixed(1)+' м');
 ok('удар друга портит машину и не начинает новую аварию',hit?.step>=2&&JSON.stringify(c.zones)!==was.zones&&m.stage==='lying',hit&&hit.zone+', ступень '+hit.step);
 // Машина ещё летит от дерева, а друг уже бьёт её в бок.
 const c2=C.car(2),m2=C.motion(),b2=friend({x:-7,z:-1.5,yaw:-Math.PI/2,vx:14}),w2=C.world({solids:()=>[TREE()],rivals:()=>[b2]}),a2={x:0,z:0,yaw:0,v:22,side:0,spin:0};let car=0,far=-9;
 for(let t=0;t<3;t+=DT){const q=C.move(c2,m2,a2,DT,w2);car+=q.hits.filter(h=>h.kind==='car').length;far=Math.max(far,b2.x-a2.x);if(!m2.run){a2.v*=.98;a2.side*=.98;a2.spin*=.98}b2.vx*=.995}
 ok('во время удара о дерево друг тоже не проезжает насквозь',car>0&&far<0&&c2.zones.left>0,'касаний '+car+', левый борт '+c2.zones.left);
 // Запись после толчка пишется заново, но вмятина от дерева уже началась: металл идёт так же, как без друга.
 const press=push=>{const c=C.car(2),m=C.motion(),b=friend({x:-7,z:-1.5,yaw:-Math.PI/2,vx:14}),w=C.world({solids:()=>[TREE()],rivals:()=>push?[b]:[]}),a={x:0,z:0,yaw:0,v:22,side:0,spin:0},way=[];for(let k=0;k<70;k++){C.move(c,m,a,DT,w);const h=c.hits.find(h=>h.kind==='tree');if(h)way.push(C.pressed(m,h)??1)}return{c,way}};
 const one=press(false),two=press(true);ok('толчок друга не трогает вмятину от дерева, а добавляет свою',two.c.hits.some(h=>h.kind==='car'&&h.depth)&&same(one.c.hits[0],two.c.hits[0])&&one.way.every((v,k)=>Math.abs(v-two.way[k])<.02),two.c.hits.map(h=>h.kind+' '+Math.round(h.depth*100)).join(', ')+' см')
}
{
 // Машина на боку въехала крышей в ствол, и он прошёл в салон. Потом её толкают от ствола: держать её он не должен.
 const left=[];
 for(const i of [0,3,6])for(let k=0;k<13;k++){
  const o={...TREE(4,0),r:.18},r=C.begin(i,C.motion(),{x:0,z:-.9+k*.15,yaw:0,v:0,side:0,spin:0},C.world({solids:()=>[o]})),s=r.s;
  // Крыша смотрит на ствол: ось «вверх» машины легла вдоль x.
  Object.assign(s,{q:[0,0,-Math.SQRT1_2,Math.SQRT1_2],p:[0,.95,s.p[2]],v:[22,0,0],w:[0,0,0]});C.extend(r,240);
  const x=s.p[0],z=s.p[2];Object.assign(s,{v:[-5,0,0],w:[0,0,0],sleep:false,calm:0,t:0});Object.assign(r,{n:0,tau:0,done:false});C.extend(r,100);left.push(Math.hypot(s.p[0]-x,s.p[2]-z))
 }
 ok('ствол в салоне не держит лежащую машину, когда её толкают прочь',Math.min(...left)>1,'отъехала на '+Math.min(...left).toFixed(1)+'–'+Math.max(...left).toFixed(1)+' м, '+left.length+' мест')
}
console.log('\nСколько стоит кувырок');
{
 // Кадр — два шага по 1/120 с. Считается всё от первой пробы до остановки, вместе с просмотром вперёд.
 // За валом лес, как у настоящей дороги. Компьютер бывает занят чужой работой, поэтому берётся лучший из трёх проходов.
 const wood=Array.from({length:30},(_,k)=>({...TREE(),x:11.5+k%3*2,z:-k*2.5,id:500+k}));
 const pass=()=>{
  let ms=0,n=0;const list=[];
  for(let k=0;k<28;k++){
   const i=k%I.TRUCK,c=C.car(i),m=C.motion(),w=C.world({height:VAL,solids:(x,z,r)=>wood.filter(o=>Math.hypot(o.x-x,o.z-z)<r+o.r)}),V=(95+k)/3.6,b=1.4,a={x:3,z:0,yaw:-.7+b,v:V*Math.cos(b),side:V*Math.sin(b),spin:0};
   for(let f=0;f<480&&m.stage!=='lying';f++){const t=performance.now();C.move(c,m,a,DT,w);C.move(c,m,a,DT,w);const d=performance.now()-t;if(m.run||m.test){ms+=d;n++;list.push(d)}}
  }
  list.sort((a,b)=>a-b);return{mean:ms/n,top:list[Math.floor(list.length*.99)]}
 };
 const best=[pass(),pass(),pass()].sort((a,b)=>a.mean-b.mean)[0];
 ok('в среднем не дороже 0,2 мс на кадр',best.mean<=.2,best.mean.toFixed(3)+' мс, 99 % кадров до '+best.top.toFixed(2)+' мс')
}
console.log('\nДля звука: скрежет и колёса о землю');
{
 // Своя запись по шагам: что машина скребёт и как шлёпнулись колёса. steer — как водитель держит руль.
 const go=(a,o={})=>{const c=C.car(0),m=C.motion(),w=C.world({height:o.height,solids:()=>o.solids||[]}),row=[];a.spin=0;for(let t=0;t<(o.sec||2);t+=DT){o.steer?.(a);const r=C.move(c,m,a,DT,w);row.push({t,rub:r.rub,slam:r.slam,y:m.run?m.pose.y:0});if(!m.run)C.sway(c,m,a,DT,w)}return row};
 const wall=[{x:0,z:0,hw:60,hl:2,top:3,kind:'wall',id:3}],rubs=go({x:-6,z:3,v:60/3.6,side:0},{solids:wall,sec:.8,steer(a){a.yaw=.05-Math.PI/2;a.spin=a.side=0}}).filter(q=>q.rub),top=Math.max(...rubs.map(q=>q.rub.v));
 ok('бортом по стене: скребёт со скоростью машины',rubs.length>10&&rubs.every(q=>q.rub.kind==='wall')&&top>12&&top<18,'до '+(top*3.6).toFixed(0)+' км/ч, '+rubs.length+' шагов');
 ok('на пустой дороге ничего не скребёт и не шлёпает',go({x:0,z:0,yaw:0,v:25,side:0}).every(q=>!q.rub&&!q.slam));
 const R=Math.PI/180,V=95/3.6,lie=go({x:3,z:0,yaw:40*R,v:V*Math.cos(80*R),side:V*Math.sin(80*R)},{height:VAL,sec:8}),ground=lie.filter(q=>q.rub);
 ok('легла и скользит: скребёт по земле, встала — молчит',laid(slide(0,{kmh:95,path:40,slip:80}))&&ground.length>20&&ground.every(q=>q.rub.kind==='ground')&&lie.slice(-60).every(q=>!q.rub),(ground.length*DT).toFixed(1)+' с');
 // Трамплин. С высоты h колёса падают со скоростью √(2gh).
 const jump=go({x:0,z:0,yaw:0,v:25,side:0},{height:(x,z)=>z<-10&&z>-14?(-10-z)*.3:0}),high=Math.max(...jump.map(q=>q.y)),slam=Math.max(...jump.map(q=>q.slam||0)),fall=Math.sqrt(2*9.81*high);
 ok('после прыжка колёса шлёпаются со скоростью падения',high>.5&&slam>.6*fall&&slam<1.6*fall,'с '+high.toFixed(1)+' м — '+slam.toFixed(1)+' м/с')
}
console.log('\nГрузовик');
{
 // Низкий край вдоль дороги и откос за ней. v — скорость вбок, км/ч.
 const T=I.TRUCK,edge=top=>({x:9,z:0,hw:.3,hl:40,top,kind:'wall',id:4}),cut=x=>-1.2*Math.max(0,Math.min(1,(x-6)/2));
 const drift=[30,50,70,90].flatMap(kmh=>[8,15,30,60,90].map(slip=>slide(T,{kmh,slip,x:0,sec:4,height:()=>0})));
 ok('на ровной дороге ни в каком заносе не ложится',drift.every(r=>r.row.every(q=>!q.run)),drift.length+' заносов');
 // Тот же занос сразу в объёмном расчёте: ему ничто не мешает положить машину.
 const lean=Math.max(...[30,50,70,90].flatMap(kmh=>[8,15,30,60,90].map(slip=>{const V=kmh/3.6,b=slip*Math.PI/180,r=C.begin(T,C.motion(),{x:0,z:0,yaw:0,v:V*Math.cos(b),side:V*Math.sin(b),spin:0},C.world());let low=1;for(let k=0;k<60;k++){C.extend(r,10);low=Math.min(low,r.s.up)}return Math.acos(low)*57.3})));
 ok('  и объёмный расчёт его там не кладёт',lean<12,'крен до '+lean.toFixed(1)+'°');
 const kerb=(v,top)=>slide(T,{kmh:v,path:90,slip:90,x:5,height:()=>0,solids:[edge(top)],sec:7}),hit=[24,27,30].flatMap(v=>[.15,.3,.45].map(top=>kerb(v,top))),soft=[6,10].flatMap(v=>[.15,.3,.45].map(top=>kerb(v,top)));
 ok('боком в низкий край на 24–30 км/ч ложится, на 6–10 — нет',hit.filter(laid).length>=8&&!soft.some(laid),deg(hit)+'; '+deg(soft));
 ok('  и почти всегда на бок, а не на крышу',hit.filter(r=>r.lean<125).length>=8,deg(hit));
 ok('  лежит и ждёт R',hit.filter(laid).every(r=>r.m.lying&&r.m.stage==='lying'));
 const off=[45,60,75].map(kmh=>slide(T,{kmh,path:35,slip:40,x:2,height:cut,sec:7})),calm=[15,25].map(kmh=>slide(T,{kmh,path:20,x:2,height:cut,sec:5}));
 ok('на съезде с дороги в канаву ложится, тихо и прямо — нет',off.filter(laid).length>=2&&!calm.some(laid),deg(off)+'; '+deg(calm));
 const r=hit.find(laid),{c,m,a}=r,w=C.world(),was=JSON.stringify(c);Object.assign(a,{x:0,z:40,v:0,side:0,spin:0});C.move(c,m,a,DT,w);
 ok('переставили на дорогу — стоит на колёсах, повреждения те же',m.stage===''&&!m.run&&!m.lying&&JSON.stringify(c)===was)
}
{
 const c=C.car(I.TRUCK),m=C.motion(),W=C.world({solids:()=>[{id:1,kind:'house',x:0,z:-14,hw:9,hl:1,top:6}]}),a={x:0,z:0,yaw:0,v:0,side:0,spin:0},speeds=[];let error='';
 try{for(let n=0;n<4;n++){Object.assign(a,{z:0,v:60/3.6,side:0,spin:0});for(let k=0;k<240;k++)C.move(c,m,a,1/120,W);speeds.push(Math.abs(a.v))}}catch(e){error=e.message}
 ok('бьётся о стену снова и снова',!error&&speeds.length===4&&speeds.every(v=>v<3)&&c.hits.some(h=>h.depth)&&a.z>-14,error||'ударов '+c.hits.length+', до стены '+(a.z+13).toFixed(1)+' м')
}
{
 // Те же дерево, столб и стена, что у легковых, и удары как попало: место, угол, занос.
 const T=I.TRUCK,{hl,off}=I.bodies[T],ALL=[[TREE(0,-7)],[POST(0,-7)],[WALL(0,-9)]],list=ALL.flatMap(solids=>[30,60,90].map(kmh=>{const r=ram(T,{kmh,solids}),o=solids[0];return{r,kmh,ms:Math.round(lasts(r)),into:Math.max(...r.row.map(q=>o.z+(o.r||o.hl)-(q.z+off-hl)))}}));
 ok('дерево, столб, стена: удар длится 50–70 мс, насквозь не проходит',list.every(q=>q.ms>=50&&q.ms<=70&&q.into<.8),[...new Set(list.map(q=>q.ms))].join(', ')+' мс, вошло до '+Math.round(Math.max(...list.map(q=>q.into))*100)+' см');
 const up=k=>Math.round(Math.max(...list.filter(q=>q.kmh===k).map(q=>q.r.stern))*100);ok('  корма приподнимается и падает, но не встаёт свечкой, как у легковой',up(90)>15&&up(90)<50&&up(30)<15&&list.every(q=>!q.r.m.run),[30,60,90].map(up).join(', ')+' см');
 ok('  60 км/ч — уже авария, на 30 сцены нет',list.every(({r,kmh})=>r.first.step===(kmh<60?2:kmh<90?3:4)||kmh===60&&r.first.step===4));
 let seed=11,through=0,energy=Math.max(...list.map(q=>grows(q.r))),broken=0,held=0;const rnd=(a,b)=>a+(b-a)*((seed=seed*16807%2147483647)/2147483647),pick=a=>a[Math.floor(rnd(0,a.length))],see=r=>{energy=Math.max(energy,grows(r));if(r.row.some(q=>!Number.isFinite(q.x+q.z+q.yaw+q.y)))broken++};
 for(let n=0;n<150;n++){
  const o=n%3?n%3===1?TREE(0,-7):POST(0,-7):{...WALL(0,-11),yaw:rnd(-1,1)},r=ram(T,{kmh:rnd(15,100),off:rnd(-1.2,1.2),slip:rnd(-3.1,3.1),solids:[o],sec:2.5,z:3});see(r);
  if(r.row.some(q=>{const [x,z]=local(q,o);return o.r?!(q.q&&turn(q.q,[0,1,0])[1]<.8)&&Math.abs(x)<.15&&Math.abs(z-off)<2.4:Math.hypot(q.x-o.x,q.z-o.z)<1.5}))through++
 }
 for(let n=0;n<100;n++){
  const hw=pick([.1,.5,1.2,5]),hl=pick([.3,1.7,4,9]),yaw=rnd(-1.6,1.6),q=rnd(0,6.283),R=Math.hypot(hw,hl)+5.5,r=ram(T,{kmh:rnd(25,90),x:Math.sin(q)*R,z:Math.cos(q)*R,yaw:q,slip:rnd(-.3,.3),solids:[{x:0,z:0,hw,hl,yaw,top:pick([1.1,1.4,3.3,9]),kind:'wall',id:1}],sec:3});see(r);let deep=0,worst=0;
  for(const p of r.row){const s=Math.sin(p.yaw),c=Math.cos(p.yaw);deep=[-2,-.9,0,.9,2].some(e=>{const X=p.x+(off+e)*s,Z=p.z+(off+e)*c,C=Math.cos(yaw),S=Math.sin(yaw);return Math.abs(X*C-Z*S)<hw-.05&&Math.abs(X*S+Z*C)<hl-.05})?deep+DT:0;worst=Math.max(worst,deep)}if(worst>.15)through++
 }
 for(const o of [{hw:1.3,hl:.255,top:2.3},{hw:1.175,hl:.305,top:1.15},{hw:.52,hl:4.1,top:2.5}])for(const kmh of [45,90])for(const shift of [-.7,.3,.9])if(ram(T,{kmh,off:shift,sec:3,z:o.hl-.8,solids:[{x:0,z:-6,yaw:0,kind:'wall',id:1,...o}]}).m.run)held++;
 ok('250 случайных ударов: насквозь ни разу, энергия не растёт',!through&&!broken&&energy<=.05,through+' насквозь, энергия поднималась на '+(energy*100).toFixed(1)+' %');ok('на узком препятствии не застревает',!held,held+' застряли')
}
console.log('\nГрузовик: что мнётся');
{
 const T=I.TRUCK,{hl,off}=I.bodies[T],nose=off-hl,TR={kind:'tree',r:.17,panel:-1,p:[0,.5,nose],dir:[0,0,1]},cm=v=>Math.round(v*100),hurt=(...l)=>{const c=C.car(T);for(const [kmh,o] of l)C.hit(c,{...TR,...o,speed:kmh/3.6});return c};
 // На сколько ушла точка целого кузова.
 const went=(c,p)=>Math.hypot(...C.dented(c,p).map((v,e)=>v-p[e])),BUMPER=[0,.57,nose],CAB=[0,1.9,-3.69],BROW=[0,2.7,-3.68],ROOF=[0,2.9,-2.6],BOX=[1.24,2.1,1.2];
 const tree=hurt([60]);ok('дерево мнёт бампер и кабину на всю высоту, фургон цел',[BUMPER,CAB,BROW].every(p=>went(tree,p)>.2)&&went(tree,BOX)<.01,[BUMPER,CAB,BROW,BOX].map(p=>cm(went(tree,p))).join(' ')+' см');
 const low=hurt([60,{kind:'car',r:.8}]);ok('низкое мнёт бампер, до стекла не достаёт',went(low,BUMPER)>.1&&went(low,BROW)<.01&&went(low,ROOF)<.01,[BUMPER,CAB,BROW].map(p=>cm(went(low,p))).join(' ')+' см');
 const wall=(top,y)=>{const r=ram(T,{kmh:60,solids:[{...WALL(0,-9),top}]});return[r.c,r.first]},[high]=wall(5),[fence]=wall(1.2);
 ok('высокая стена мнёт всю кабину, метровая — только низ',went(high,BROW)>.1&&went(fence,BUMPER)>.1&&went(fence,BROW)<.01,cm(went(high,BROW))+' и '+cm(went(fence,BROW))+' см');
 const roof=hurt([35,{kind:'snow',r:.45,p:[.5,2.9,-2.6],dir:[0,-1,0]}]);ok('удар по крыше кабины сминает верх, пол на месте',went(roof,[.5,2.9,-2.6])>.1&&went(roof,[1.2,1.2,-2.6])<.01,cm(went(roof,[.5,2.9,-2.6]))+' см');
 // Легковая весит в семь раз меньше: в неё он въезжает, почти не заметив.
 const into=(i,kmh)=>{const c=C.car(i),m=C.motion(),b=Object.assign(I.body(0),{apart:true,x:0,z:-9,yaw:Math.PI/2}),w=C.world({rivals:()=>[b]}),a={x:0,z:0,yaw:0,v:kmh/3.6,side:0,spin:0,mass:i===T?9000:undefined,inertia:i===T?55e3:undefined},hits=[];for(let t=0;t<1.2;t+=DT)hits.push(...C.move(c,m,a,DT,w).hits);return{c,v:a.v*3.6,hits}},t=into(T,60),l=into(0,60);
 ok('в легковую на 60 км/ч: у него царапины, едет дальше',t.hits.length>0&&t.hits.every(h=>h.step<2)&&Math.max(...Object.values(t.c.zones))<2&&t.v>45&&Math.max(...Object.values(l.c.zones))===4,'осталось '+t.v.toFixed(0)+' км/ч, ступень '+Math.max(...t.hits.map(h=>h.step))+', у легковой '+Math.max(...l.hits.map(h=>h.step)));
 ok('колёс не теряет, как ни бей',(()=>{for(const x of [-1,1])for(const z of [-2.49,1.72,2.84])for(const o of [{dir:[-x,0,0],p:[x*1.28,.5,z]},{dir:[0,0,1],p:[x,.5,nose]},{kind:'ground',over:true,dir:[-x,0,0],p:[x*1.2,.5,z]}]){const c=hurt([130,o],[130,o],[130,o]);if(c.lost.some(k=>C.CORNERS.includes(k)))return false}return true})())
}
console.log('\nГрузовик: детали, фары и цена');
{
 const T=I.TRUCK,{hl,off}=I.bodies[T],nose=off-hl,tail=off+hl,hurt=(...l)=>{const c=C.car(T);c.seen=[];for(const [kmh,o] of l)c.seen.push(...C.hit(c,{kind:'tree',r:.17,panel:-1,p:[0,.5,nose],dir:[0,0,1],speed:kmh/3.6,...o}).events);return c},has=(c,k)=>c.lost.includes(k),off1=(c,k)=>has(c,k)||!!C.parts(c).loose[k];
 const wall={kind:'wall',r:.9,p:[0,1.25,nose]},left={p:[-.95,.5,nose],kind:'post',r:.2},back={...wall,p:[0,1.25,tail],dir:[0,0,-1]},side={kind:'snow',over:true,r:.5,p:[-1.28,2.3,-3.2],dir:[1,0,0]};
 const soft=hurt([18,wall]),front=hurt([60,wall]),corner=hurt([50,left]),rear=hurt([45,back]),fell=hurt([30,side]);
 ok('от лёгкого толчка ничего не отваливается',!soft.lost.length&&!Object.keys(C.parts(soft).loose).length);
 ok('60 км/ч в стену: бампер сорван, фары разбиты, лобовое треснуло',off1(front,'bumperF')&&has(front,'lampL')&&has(front,'lampR')&&C.parts(front).cracks.length>0,front.lost.join(' ')+' · болтаются '+Object.keys(C.parts(front).loose).join(' '));
 ok('  последняя фара ещё светит',[C.lamps(front).L,C.lamps(front).R].sort().join()==='0,0.3');
 ok('углом в столб: бьётся фара с этой стороны, вторая цела',has(corner,'lampL')&&!has(corner,'lampR')&&C.lamps(corner).L===0&&C.lamps(corner).R===1);
 ok('задом в стену: фонари разбиты, кабина цела',has(rear,'tailL')&&has(rear,'tailR')&&!has(rear,'lampL')&&!C.parts(rear).cracks.length,rear.lost.join(' '));
 ok('упал на левый бок: левого зеркала нет, правое на месте',has(fell,'mirrorL')&&!off1(fell,'mirrorR'),fell.lost.join(' '));
 const lain=[24,30].map(v=>slide(T,{kmh:v,path:90,slip:90,x:5,height:()=>0,solids:[{x:9,z:0,hw:.3,hl:40,top:.3,kind:'wall',id:4}],sec:4}).c);
 ok('лёг на правый бок на дороге — правое зеркало под ним отломано',lain.every(c=>has(c,'mirrorR')&&!off1(c,'mirrorL')),lain.map(c=>c.lost.join(' ')).join(', '));
 ok('каждая потеря — одно событие',[front,corner,rear,fell].every(c=>c.lost.every(k=>c.seen.filter(e=>(e.part===k||e.with?.includes(k)&&e.part!==k)&&e.what!=='loose').length===1)));
 // Готовая оценка для дальнобоя: сколько стоят повреждения, не дороже 1 500 ₽.
 const price=c=>C.repair(c,1e6)?.price??0,l=[hurt(),soft,corner,front,hurt([90,wall],[60,left],[60,back],[40,side],[60,{...side,p:[1.28,2.3,-3],dir:[-1,0,0]}])].map(price);
 ok('оценка повреждений растёт с ударом и не больше 1500 ₽',l[0]===0&&l.every((v,i)=>!i||v>l[i-1])&&l.at(-1)===1500,l.join(', ')+' ₽')
}
console.log('\nНа ровной дороге');
{
 let run=0,lean=0,n=0;
 for(const i of cars7)for(const kmh of [60,110,160])for(const slip of [20,45,70,90,135,180])for(const spin of [-4,0,4]){
  const r=slide(i,{kmh,slip,spin,sec:2.5,height:()=>0});n++;if(r.row.some(q=>q.run))run++;
  // Тот же занос, но сразу в объёмном расчёте: ему ничто не мешает положить машину.
  const V=kmh/3.6,b=slip*Math.PI/180,free=C.begin(i,C.motion(),{x:0,z:0,yaw:0,v:V*Math.cos(b),side:V*Math.sin(b),spin},C.world());
  for(let k=0;k<30;k++){C.extend(free,10);lean=Math.max(lean,Math.acos(Math.min(1,free.s.up))*57.3)}
 }
 ok('ни в одном заносе никто не ложится',!run&&lean<8,n+' заносов до 160 км/ч, крен до '+lean.toFixed(1)+'°')
}
console.log(bad?'\nНе прошло: '+bad:'\nВсё в порядке');process.exitCode=bad?1:0;

// Езда побитой машины, оторванное колесо и докатка: node tools/check-limp.mjs. Первая часть, только расчёт, — с --calc, полминуты; вторая — настоящая игра.
// Числа — из таблицы «Как повреждения меняют езду» плана аварий, а не из кода.
import {createRequire} from 'node:module';
import {D,NAMES,TRUCK,CARS,deg,make,start,slip,kmh,ride,lap} from './lap.mjs';
const C=createRequire(import.meta.url)('../Bokovoy/crash.js');
let bad=0;const ok=(name,good,text='')=>{if(!good)bad++;console.log((good?'  да  ':'  НЕТ ')+name.padEnd(58)+text);return good};
const REAR=[4,5,7]; // мотор сзади: Porsche, McLaren и MC20
// Удары с одной стороны света. Скорость поперёк препятствия, км/ч: 20 — слабый, 30 — средний, 45 — сильный.
const WALL={kind:'wall',r:.5,panel:-1},side=(i,s,a)=>{const w=C.WHEELS[i][a<0?0:1];return{p:[s*w[0],.35,w[1]],dir:[-s,0,0]}};
const PLACE={перед:()=>({p:[0,.5,-2.2],dir:[0,0,1]}),зад:()=>({p:[0,.5,2.2],dir:[0,0,-1]}),борт:()=>({p:[-.85,.5,0],dir:[1,0,0]}),днище:()=>({p:[0,.15,0],dir:[0,1,0]}),крыша:()=>({p:[0,1.3,.2],dir:[0,-1,0]}),
 ПЛ:i=>side(i,-1,-1),ПП:i=>side(i,1,-1),ЗЛ:i=>side(i,-1,1),ЗП:i=>side(i,1,1)};
const beat=(i,...list)=>{const c=C.car(i);for(const [where,v] of list)C.hit(c,{...WALL,...PLACE[where](i),speed:v/3.6});return c};

console.log('Таблица плана');
{
 // мощность, увод в градусах (плюс — влево), сцепление переда и зада, предел км/ч, тормозит ли
 const row=(power,bent,front,rear,cap,drags)=>({power,bent,front,rear,cap,drags}),WHOLE=row(1,0,1,1,0,false);
 const told=c=>{const e=C.limp(c);return row(+e.power.toFixed(3),+(e.bent*deg).toFixed(2)+0,e.mu[0],e.mu[1],+(e.cap*3.6).toFixed(1),e.drag[0]+e.drag[1]>0)};
 const FRONT=[[20,WHOLE],[30,row(.85,0,1,1,0,false)],[45,row(.55,0,1,1,80,false)]],TAIL=[[20,WHOLE],[30,WHOLE],[45,row(1,0,1,1,0,true)]];
 const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),test=(name,where,rows,cars=CARS)=>{
  const wrong=cars.flatMap(i=>rows.filter(([v,want])=>!same(told(beat(i,[where,v])),want)).map(([v])=>NAMES[i]+' '+v+' км/ч '+JSON.stringify(told(beat(i,[where,v])))));ok(name,!wrong.length,wrong.slice(0,2).join('; '))};
 ok('целая машина едет как прежде',CARS.every(i=>same(told(C.car(i)),WHOLE)));
 test('перед: ×0,85, потом ×0,55 и 80 км/ч','перед',FRONT,CARS.filter(i=>!REAR.includes(i)));test('у Porsche, McLaren и MC20 то же делает удар сзади','зад',FRONT,REAR);
 test('зад: тормозит только сильный','зад',TAIL,CARS.filter(i=>!REAR.includes(i)));test('у Porsche, McLaren и MC20 впереди мотора нет','перед',TAIL,REAR);
 test('борт: тормозит только сильный','борт',TAIL);test('днище: тормозит только сильный','днище',TAIL);test('крыша на езду не влияет','крыша',[[20,WHOLE],[30,WHOLE],[45,WHOLE],[90,WHOLE]]);
 // Сильный удар в колесо — это ещё и сильный удар в борт, крыло трёт.
 for(const [where,k] of [['ПЛ',1],['ПП',-1]])test('колесо '+where+': 0,4°, 0,8° и ×0,96, 1,5° и ×0,92 и 80 км/ч',where,[[20,row(1,.4*k,1,1,0,false)],[30,row(1,.8*k,.96,1,0,false)],[45,row(1,1.5*k,.92,1,80,true)]]);
 for(const [where,k] of [['ЗЛ',1],['ЗП',-1]])test('колесо '+where+': ничего, 0,4° и ×0,96, 0,8° и ×0,9 и 80 км/ч',where,[[20,WHOLE],[30,row(1,.4*k,1,.96,0,false)],[45,row(1,.8*k,1,.9,80,true)]]);
 // Потолок: как ни бей, ниже этого не падает.
 const all=CARS.map(i=>told(beat(i,...['перед','зад','борт','днище','ПЛ','ЗЛ','крыша'].flatMap(w=>[[w,58],[w,58]]))));
 // Грузовик слабеет по той же таблице, а целый едет ровно как прежде: те же числа, а не похожие.
 ok('грузовик: целый — как прежде, с разбитой мордой ×0,55 и 80 км/ч',(()=>{const e=C.limp(C.car(TRUCK)),p=make(TRUCK),g={f:{mu:1,drag:0},r:{mu:1,drag:0}};return C.weaken(p,e)===p&&C.drag(g,e,20)===g&&same(told(beat(TRUCK,['перед',45])),FRONT[2][1])})());
 ok('потолок на всё вместе',all.every(e=>e.power===.55&&e.bent===1.5&&e.front===.92&&e.rear===.9&&e.cap===80),JSON.stringify(all[0]))
}
console.log('\nЕзда побитой машины');
const zones=(i,z)=>{const c=C.car(i);Object.assign(c.zones,z);return c},ALL={front:4,rear:4,roof:4,floor:4};
const LEFT={...ALL,left:4,wheelFL:4,wheelRL:4},RIGHT={...ALL,right:4,wheelFR:4,wheelRR:4},SETS={'всё влево':LEFT,'всё вправо':RIGHT,'левое переднее':{wheelFL:3,left:3},'левое заднее':{wheelRL:3,left:3}};
// Машина и снег с повреждениями, как их видит игра.
const hurt=(i,c)=>{const e=C.limp(c);return{car:p=>C.weaken(p,e),ground:(g,s)=>C.drag(g,e,Math.hypot(s.v,s.side))}},snow=v=>({f:D.snow(0,0,v),r:D.snow(0,0,v),yaw:0});
{
 ok('у целой машины те же числа, а не похожие',CARS.every(i=>{const p=make(i),g=snow(20),h=hurt(i,C.car(i));return h.car(p)===p&&h.ground(g,start(20))===g}));
 // Газ и руль в одну сторону 14 секунд: занос не гаснет и не раскручивается, у предела скорости тоже.
 const hold=(i,z,keys)=>{const h=hurt(i,zones(i,z)),s=start(50/3.6);let sum=0,n=0,max=0;ride(h.car(make(i)),s,keys,14,{ground:s=>h.ground(snow(s.v),s),each:(s,t)=>{max=Math.max(max,Math.abs(slip(s)));if(t>9){sum+=slip(s);n++}}});return{mean:sum/n,max}};
 for(const [name,z] of Object.entries(SETS)){
  const l=CARS.map(i=>hold(i,z,'WA')),r=CARS.map(i=>hold(i,z,'WD'));
  ok(name+': занос держится в обе стороны',l.every(o=>o.mean>12&&o.max<60)&&r.every(o=>o.mean<-12&&o.max<60),'влево '+l.map(o=>o.mean.toFixed(0)).join(' ')+', вправо '+r.map(o=>-o.mean.toFixed(0)).join(' ')+'°')
 }
}
console.log('\nЛесное кольцо');
// Край дороги водитель задевает и на целой машине, обычно не больше двух раз за круг: так же считает check-drive.mjs.
// Снег в игре случайный, здесь он каждый раз один и тот же, чтобы ошибку можно было повторить.
{let q=7919;Math.random=()=>(q=q*16807%2147483647)/2147483647}
for(const i of [...CARS,TRUCK]){
 const out=Object.entries(SETS).map(([name,z])=>({name,...lap(i,hurt(i,zones(i,z)))}));
 ok(NAMES[i]+(i===6?' — отдельно':'')+' проезжает с любыми повреждениями',out.every(r=>r.ok&&r.hits<=2),out.map(r=>r.t.toFixed(0)+' с'+(r.hits?', край '+r.hits:'')).join('; '))
}
console.log('\nКолесо отрывается только в аварии');
const DT=1/120,isWheel=k=>k.startsWith('wheel'),TREE={r:.15,top:8,kind:'tree',id:1};
const VAL=x=>{const u=Math.max(0,Math.min(1,(Math.abs(x)-5.3)/2.8,(11.5-Math.abs(x))/3.4));return .3*u*u*(3-2*u)};
// Машина i на полном ходу через настоящий расчёт: удар, запись, полёт. slip — нос отвёрнут от пути, рад.
function crash(i,o){
 const c=o.c||C.car(i),m=C.motion(),w=C.world({height:o.height||(()=>0),solids:()=>o.solids||[]}),b=o.slip||0,V=o.kmh/3.6,a={x:o.x||0,z:0,yaw:(o.yaw||0)+b,v:V*Math.cos(b),side:V*Math.sin(b),spin:0},hits=[];let stage='',low=9,flip=false;
 for(let t=0;t<(o.sec||6);t+=DT){
  const r=C.move(c,m,a,DT,w);hits.push(...r.hits);if(m.stage==='crash')stage='crash';if(m.run?.flip>=0)flip=true;if(m.run)low=Math.min(low,m.pose.y);
  if(!m.run){const k=Math.exp(-DT*.35);a.v*=k;a.side*=k;a.spin*=k}
 }
 return{c,m,a,hits,stage,flip,low,lost:c.lost.filter(isWheel),events:hits.flatMap(h=>h.events||[]).filter(e=>isWheel(e.part))}
}
{
 // Углом о дерево: переднее левое колесо против ствола. Боком: ствол приходит в колесо.
 const corner=(i,kmh)=>crash(i,{kmh,solids:[{...TREE,x:-.72,z:-4}],sec:3}),flank=(i,kmh,k)=>crash(i,{kmh,slip:Math.PI/2,solids:[{...TREE,x:C.WHEELS[i][k][1],z:-4}],sec:3});
 const hard=CARS.map(i=>corner(i,90)),soft=CARS.map(i=>corner(i,58));
 ok('углом о дерево на 90 км/ч: оторвало левое переднее',hard.every(r=>r.lost.join()==='wheelFL'),hard.map(r=>r.lost.join('+')||'—').join(' '));
 ok('на 58 км/ч, ниже ступени 4: все колёса на месте',soft.every(r=>!r.lost.length));
 const sides=CARS.flatMap(i=>[flank(i,80,0),flank(i,80,1)]);ok('боком колесом о дерево на 80: оторвало именно его',sides.every((r,n)=>r.lost.join()===(n%2?'wheelRR':'wheelFR')),sides.map(r=>r.lost.join('+')||'—').join(' '));
 ok('серединой о дерево и в стену на 100 колёса целы',CARS.every(i=>!crash(i,{kmh:100,solids:[{...TREE,x:0,z:-4}],sec:3}).lost.length&&!crash(i,{kmh:100,solids:[{x:0,z:-6,hw:6,hl:2,top:3,kind:'wall',id:3}],sec:3}).lost.length));
 // Событие отрыва: одно на колесо, со своим местом и скоростью, для обломка.
 const all=[...hard,...sides];ok('об отрыве сказано один раз, с местом и скоростью',all.every(r=>r.events.length===1&&r.events[0].what==='lost'&&r.events[0].part===r.lost[0]&&[...r.events[0].p,...r.events[0].v,...r.events[0].w].every(Number.isFinite)&&Math.hypot(...r.events[0].v)>1));
 // Удары машины друга сильными не бывают настолько, чтобы сцена началась, поэтому и колесо не отрывают.
 const car=CARS.map(i=>{const c=C.car(i);C.hit(c,{p:[-.8,.5,C.WHEELS[i][0][1]],dir:[1,0,0],kind:'car',r:.5,speed:30,panel:-1});return c.lost.filter(isWheel).length});ok('друг колесо не отрывает',car.every(n=>!n));
 // Сотни случайных ударов и кувырков: колесо теряется, только если была авария.
 let n=0,torn=0,rolls=0,off=0,most=0;const wrong=[];let q=7;const R=()=>(q=q*16807%2147483647)/2147483647;
 for(let k=0;k<240;k++){
  const i=k%CARS.length,roll=k%2,o=roll?{kmh:60+R()*90,x:3,yaw:-(20+R()*25)*Math.PI/180,slip:1.2+R()*.4,height:VAL,sec:5}:{kmh:15+R()*85,slip:(R()-.5)*2*(R()<.5?.3:3.1),solids:[{...TREE,x:(R()-.5)*1.8,z:-4-R()}],sec:2.5},r=crash(i,o);
  n++;if(r.lost.length){torn++;if(r.stage!=='crash')wrong.push(NAMES[i]+' '+o.kmh.toFixed(0))}if(r.flip){rolls++;if(r.lost.length)off++}most=Math.max(most,r.lost.length)
 }
 ok('во всех случайных ударах — только в аварии',!wrong.length&&torn>8,n+' ударов, колесо теряли '+torn+(wrong.length?'; '+wrong.slice(0,3):''));
 ok('в перевороте бывает, но не каждый раз',off>0&&off<rolls*.5&&most<=2,off+' из '+rolls+', больше '+most+' сразу не теряли')
}
console.log('\nБез колеса и на докатке');
{
 // Машина без колеса k, которую больше ничего не портит. Потом R: докатка.
 const without=(i,...l)=>{const c=C.car(i);c.lost.push(...l);return c},fitted=(i,...l)=>{const c=without(i,...l);C.fitSpares(c);return c},FOUR=['wheelFL','wheelFR','wheelRL','wheelRR'];
 const go=(i,c,keys,sec,v=0)=>{const h=hurt(i,c),s=start(v/3.6);let top=0;ride(h.car(make(i)),s,keys,sec,{ground:s=>h.ground(snow(s.v),s),each:s=>{top=Math.max(top,kmh(s))}});return{s,top,far:Math.hypot(s.x,s.z),turn:s.yaw*deg}};
 const crawl=CARS.flatMap(i=>FOUR.map(k=>go(i,without(i,k),'W',6)));
 ok('без любого колеса почти не едет: за 6 секунд полного газа',crawl.every(r=>r.top<=9&&r.far<12&&r.far>.5),'до '+Math.max(...crawl.map(r=>r.top)).toFixed(0)+' км/ч, '+Math.min(...crawl.map(r=>r.far)).toFixed(1)+'–'+Math.max(...crawl.map(r=>r.far)).toFixed(1)+' м');
 const stop=CARS.map(i=>go(i,without(i,'wheelFL'),'W',12,100));ok('на ходу останавливается, а не едет дальше на трёх',stop.every(r=>kmh(r.s)<=9&&r.far<110),stop.map(r=>r.far.toFixed(0)).join(' ')+' м со 100 км/ч');
 // Докатка: 60 км/ч и увод 0,5° в её сторону, для любого места.
 const spare=(i,k)=>{const e=C.limp(fitted(i,k));return{cap:+(e.cap*3.6).toFixed(1),bent:+(e.bent*deg).toFixed(2),power:e.power,mu:e.mu.join(),drag:e.drag.join()}};
 ok('докатка: 60 км/ч и 0,5° в её сторону, остальное как у целой',CARS.every(i=>FOUR.every(k=>JSON.stringify(spare(i,k))===JSON.stringify({cap:60,bent:k.endsWith('L')?.5:-.5,power:1,mu:'1,1',drag:'0,0'}))));
 const fast=CARS.map(i=>go(i,fitted(i,'wheelRR'),'W',20)),off=CARS.map(i=>go(i,fitted(i,'wheelRR'),'W',7,40).turn),whole=CARS.map(i=>go(i,C.car(i),'W',7,40).turn);
 ok('разгоняется до 60 и не быстрее',fast.every(r=>r.top>57&&r.top<=60.5),fast.map(r=>r.top.toFixed(0)).join(' ')+' км/ч');ok('руль тянет вправо, но легко',off.every((v,i)=>v-whole[i]<-3&&v-whole[i]>-40),off.map(v=>v.toFixed(0)+'°').join(' '));
 // Удар, который оторвал колесо, помял и подвеску. После докатки тянет только она.
 const torn=C.car(0);C.hit(torn,{p:[-.72,.5,-2.05],dir:[0,0,1],kind:'tree',r:.15,speed:90/3.6,panel:-1});const was=C.limp(torn),fit=C.fitSpares(torn),now=C.limp(torn);
 ok('R ставит докатку вместо оторванного, второй раз нечего',torn.lost.includes('wheelFL')&&fit.join()==='wheelFL'&&torn.spare.join()==='wheelFL'&&!C.fitSpares(torn).length&&was.cap*3.6<=12&&Math.abs(now.cap*3.6-60)<.1,'было '+(was.cap*3.6).toFixed(0)+', стало '+(now.cap*3.6).toFixed(0)+' км/ч');
 // Докатку тоже отрывает, и своё колесо при этом второй раз не теряется.
 const again=C.hit(torn,{p:[-.72,.5,-2.05],dir:[0,0,1],kind:'tree',r:.15,speed:90/3.6,panel:-1}).events.filter(e=>e.part==='wheelFL');
 ok('докатка отлетает так же',again.length===1&&again[0].spare&&!torn.spare.length&&torn.lost.filter(k=>k==='wheelFL').length===1);C.fitSpares(torn);
 // Состояние — простые данные: переживает сохранение. Ремонт возвращает своё колесо.
 const saved=JSON.parse(JSON.stringify(torn));ok('состояние переживает сохранение',JSON.stringify(C.limp(saved))===JSON.stringify(C.limp(torn))&&saved.spare.join()==='wheelFL');
 C.mend(torn);ok('после ремонта своё колесо и езда целой машины',!torn.lost.length&&!torn.spare.length&&JSON.stringify(C.limp(torn))===JSON.stringify(C.limp(C.car(0))));
 // Кольцо на докатке с полностью разбитой машиной.
 const laps=CARS.map(i=>{const c=zones(i,LEFT);c.lost.push('wheelFL','wheelRR');C.fitSpares(c);return lap(i,hurt(i,c))});ok('кольцо на двух докатках в разбитой машине',laps.every(r=>r.ok&&r.hits<=2),laps.map(r=>r.t.toFixed(0)+' с'+(r.hits?', край '+r.hits:'')).join('; '))
}
if(process.argv.includes('--calc')){console.log(bad?'\nНе прошло: '+bad:'\nВсё в порядке');process.exit(bad?1:0)}

// ---------- Настоящая игра ----------
const {withGame}=await import('./game.mjs');
const ready=async()=>{const from=performance.now();while(!dents.ready(auto)&&performance.now()-from<60000)await new Promise(requestAnimationFrame);return performance.now()-from};
await withGame({w:960,h:540,life:420},async game=>{
 await game.run(()=>{
  mskHour=()=>12;
  // Что сейчас стоит на углах машины: сетки ступицы и докатки, видно ли своё колесо, где они относительно машины.
  window.corners=()=>{auto.root.updateMatrixWorld(true);const back=auto.root.matrixWorld.clone().invert(),out={};
   for(const t of auto.wheels){const seen=n=>{let k=null;t.mount.traverseVisible(m=>{if(m.isMesh&&m.name==='wheel '+n)k=m});return k},own=(()=>{let n=0;t.wheel.traverseVisible(m=>{if(m.isMesh)n++});return n>0})(),m=seen('disc')||seen('rubber'),b=m&&new THREE.Box3().setFromObject(m).applyMatrix4(back),c=b?.getCenter(new THREE.Vector3());
    out[carCrash.CORNERS[carWheels.at(t)]]={kind:seen('disc')?'ступица':seen('rubber')?'докатка':own?'своё':'пусто',own,at:c&&[c.x,c.y,c.z],r:b&&(b.max.y-b.min.y)/2}}return out};
  window.mended=()=>{carCrash.mend(carDamage());debris.clear();calm03()};
  window.blow=(p,dir,kmh,kind='tree',r=.15)=>{const h=carCrash.hit(carDamage(),{p,dir,kind,r,panel:-1,speed:kmh/3.6});for(const e of h.events)torn07(auto,e);return h.events.map(e=>e.part)};
  window.told='';const old=notice;notice=s=>{told+='|'+s;old(s)};
 });

 console.log('\nКолесо оторвало, R, докатка, ремонт');
 await game.seat(0,{x:-300,z:-400,yaw:0,speed:0});await game.run(ready,{limit:90});await game.wait(.5);
 // Дерево ставим сами: так место удара не зависит от леса. Левое переднее колесо против ствола, 90 км/ч.
 const crashed=await game.run(async()=>{
  const x=state.x-.72,z=state.z-14,old=solidsNear,tree={x,z,r:.15,top:8,kind:'tree',id:990001};solidsNear=(...a)=>[...old(...a),...Math.hypot(a[0]-x,a[1]-z)<8?[tree]:[]];world03.solids=(a,b,r)=>solidsNear(a,b,r).map(o=>{o.c??=1;o.s??=0;o.yaw??=0;return o});
  state.v=92/3.6;const slow=[];let last=performance.now(),stage='';const from=last;while(performance.now()-from<4500){await new Promise(requestAnimationFrame);const t=performance.now();slow.push(t-last);last=t;stage=stage||(moves.stage==='crash'?'crash':'')}
  solidsNear=old;world03.solids=(a,b,r)=>old(a,b,r).map(o=>{o.c??=Math.cos(o.yaw||0);o.s??=Math.sin(o.yaw||0);o.yaw??=0;o.top??=3;return o});
  return{lost:carDamage().lost.filter(k=>k.startsWith('wheel')),stage,at:corners(),items:debris.items.filter(o=>o.part==='wheelFL').map(o=>({box:o.box,far:Math.hypot(o.p[0]-state.x,o.p[2]-state.z)})),tip:document.querySelector('[data-h=tip]').textContent,lean:auto.body.rotation.z}
 },{limit:60});
 ok('удар углом о дерево на 90 км/ч: авария, левого переднего нет',crashed.stage==='crash'&&crashed.lost.join()==='wheelFL',crashed.lost.join());
 ok('на его месте ступица, остальные колёса на местах',crashed.at.wheelFL.kind==='ступица'&&!crashed.at.wheelFL.own&&['wheelFR','wheelRL','wheelRR'].every(k=>crashed.at[k].kind==='своё'));
 ok('колесо лежит в мире одним обломком',crashed.items.length===1&&crashed.items[0].far<60&&Math.max(...crashed.items[0].box)<.4,crashed.items.map(o=>o.far.toFixed(0)+' м').join());
 ok('машина осела на этот угол, подсказка объясняет',crashed.lean>.01&&crashed.tip==='Оторвало колесо',(crashed.lean*57.3).toFixed(1)+'°, «'+crashed.tip+'»');
 // Чуть в стороне: по свежему снегу, где ещё не было колёс.
 await game.seat(0,{x:-297.6,z:-392,yaw:0,speed:0});const slow=await game.drive('KeyW',6),far=Math.hypot(slow.x+297.6,slow.z+392);ok('без колеса на полном газу почти не едет',slow.kmh<9&&far<12&&far>.3,far.toFixed(1)+' м за 6 с');
 const trace=await game.run(()=>{const t=auto.wheels.find(t=>carWheels.at(t)===0),r=auto.wheels.find(t=>carWheels.at(t)===1),s=Math.sin(state.yaw),c=Math.cos(state.yaw),wide=t=>{let n=0;const p=t.mount.position;for(let e=-.4;e<=.4;e+=.02){const x=p.x+e,z=p.z+.45;if(snowSample(state.x+x*c+z*s,state.z+z*c-x*s)>.4)n++}return n*.02};return[wide(t),wide(r)]});ok('ступица режет борозду уже колеи',trace[0]>.04&&trace[0]<trace[1]*.8,trace.map(v=>(v*100).toFixed(0)).join(' и ')+' см');
 await game.run(()=>{told='';window.sets=ren.info.programs.length});await game.press('KeyR');await game.wait(.4);const fresh=await game.run(()=>ren.info.programs.length-sets);const spare=await game.run(()=>({at:corners(),told,lean:auto.body.rotation.z,c:{lost:carDamage().lost.includes('wheelFL'),spare:carDamage().spare}}));
 ok('после R там докатка, о ней сказано',spare.at.wheelFL.kind==='докатка'&&spare.c.lost&&spare.c.spare.join()==='wheelFL'&&/докатка, до 60/.test(spare.told),spare.told);
 // Новый шейдер на виду останавливает кадр на 0,3–0,5 с.
 ok('первая докатка не ждёт шейдеров',fresh===0,'новых '+fresh);
 await game.seat(0,{x:-300,z:-400,yaw:0,speed:0});await game.run(()=>{const c=carDamage();for(const k in c.zones)c.zones[k]=0;window.top60=0;const old=animate;animate=t=>{old(t);top60=Math.max(top60,Math.hypot(state.v,state.side)*3.6)}});await game.run(()=>{state.v=50/3.6});await game.drive('KeyW',6);
 const top=await game.run(()=>top60);ok('на докатке не быстрее 60 км/ч',top>55&&top<61,top.toFixed(0)+' км/ч');
 const kept=await game.run(async()=>{const tick=()=>new Promise(requestAnimationFrame),n=debris.items.length;rebuild();await tick();await tick();const a=corners().wheelFL.kind,born=debris.items.length-n;mended();await tick();await tick();return{a,born,at:corners(),own:carPhysics.car(save.index,cfg(),hp(save.index,cfg()),false).tune===rideCar().tune&&!rideCar().cap&&!rideCar().bent}});
 ok('пересобрали машину: докатка на месте, новых обломков нет',kept.a==='докатка'&&!kept.born);ok('ремонт вернул своё колесо и прежнюю езду',Object.values(kept.at).every(o=>o.kind==='своё')&&kept.own);

 console.log('\nУ всех машин, на заводских и покупных дисках');
 for(const i of CARS)for(const rim of [0,2]){
  await game.seat(i,{x:-300,z:-400,yaw:0,speed:0});const r=await game.run(async(rim,W)=>{
   const tick=()=>new Promise(requestAnimationFrame),was=cfg().rim,out=[];cfg().rim=rim;rebuild();mended();await tick();await tick();
   for(const [n,k] of carCrash.CORNERS.entries()){
    const c=carDamage(),[x,z,R]=W[n>>1],s=n%2?1:-1;c.lost.push(k);await tick();await tick();const hub=corners(),near=o=>o.at&&Math.hypot(o.at[0]-s*x,o.at[2]-z)<.06;const others=carCrash.CORNERS.every(q=>q===k||hub[q].kind==='своё');
    carCrash.fitSpares(c);await tick();await tick();const sp=corners();out.push(hub[k].kind==='ступица'&&near(hub[k])&&others&&Math.abs(hub[k].at[1]-.15)<.06&&sp[k].kind==='докатка'&&near(sp[k])&&Math.abs(sp[k].r-R)<.03?'':k+' '+JSON.stringify([hub[k],sp[k]]));mended();await tick();await tick();if(!Object.values(corners()).every(o=>o.kind==='своё'))out.push(k+' не вернулось')}
   cfg().rim=was;return out.filter(Boolean)
  },rim,C.WHEELS[i]);
  ok(NAMES[i]+(rim?', покупные диски':'')+': ступица и докатка на каждом углу',!r.length,r[0]||'')
 }

 console.log('\nПодсказки о поломках и пар');
 // Удар приходит в стоящую машину: дальше игрок просто смотрит на экран.
 const say=async(i,hits)=>{await game.seat(i,{x:-300,z:-400,yaw:0,speed:0});await game.run(()=>{mended();told=''});await game.wait(2.2);await game.run(hits=>{for(const h of hits)blow(...h)},hits);await game.wait(1.2);const first=await game.run(()=>({told,steam:!!scene.getObjectByName('steam')?.visible}));await game.run(()=>{told=''});await game.wait(.5);return{...first,again:await game.run(()=>told)}};
 const L=[[-.84,.35,-1.37],[1,0,0],32,'wall',.3],front=[[0,.5,-2.2],[0,0,1],50,'wall',.8],back=[[0,.5,2.2],[0,0,-1],50,'wall',.8];
 const a=await say(0,[L]);ok('погнута подвеска: сказано куда тянет и один раз',a.told==='|Погнута подвеска · Тянет влево'&&!a.again&&!a.steam,a.told);
 const b=await say(0,[front]);ok('пробит радиатор: подсказка и пар',b.told==='|Пробит радиатор'&&b.steam&&!b.again,b.told);
 const c=await say(4,[back]);ok('у Porsche удар сзади: мотор и пар',c.told==='|Повреждён мотор'&&c.steam,c.told);const d=await say(4,[front]);ok('у Porsche удар спереди мотора не касается',!d.told&&!d.steam,d.told);
 // У грузовика мотор под кабиной: пар идёт из решётки, а не сквозь сиденья.
 const e=await say('truck',[[[0,1.2,-3.75],[0,0,1],70,'wall',2.5]]),out=await game.run(()=>{const g=scene.getObjectByName('steam')?.geometry,P=g?.attributes.position,L=g?.attributes.life,D=g?.attributes.soot,v=V(),l=[];window.sooty=0;freight10.updateMatrixWorld(true);for(let i=0;P&&i<P.count;i++)if(L.getX(i)>0)sooty=Math.max(sooty,D.getX(i)),l.push(freight10.worldToLocal(v.fromBufferAttribute(P,i)).z);return l});
 ok('у грузовика пробит радиатор: белый пар перед кабиной',/радиатор/.test(e.told)&&await game.run('sooty===0')&&e.steam&&!e.again&&out.length>5&&out.every(z=>z<-3.1),e.told+', '+out.length+' клубов не дальше '+Math.max(...out).toFixed(1)+' м');await game.run('end10(false)');
 // Дым на снегу: сколько процентов кадра из-за машины он заметно меняет. Бледный пар давал днём 1,6, ночью 1,2.
 const smoke=i=>game.seat(i,{x:-300,z:-400,yaw:0,speed:0}).then(()=>game.run(async()=>{
  const tick=()=>new Promise(requestAnimationFrame),out=[],noon=mskHour;
  for(const hour of [12,.5]){mskHour=()=>hour;mended();for(let i=0;i<30;i++)await tick();blow([.15,.5,2.17],[0,0,-1],90,'wall',2.5);const from=performance.now();while(performance.now()-from<3500)await tick();
   const cloud=scene.getObjectByName('steam'),p=cam.position.clone(),q=cam.quaternion.clone(),fov=cam.fov,M=auto.root.matrixWorld;cam.position.set(0,2.1,6.6).applyMatrix4(M);cam.fov=38;cam.updateProjectionMatrix();cam.lookAt(V(0,.9,0).applyMatrix4(M));cam.updateMatrixWorld();
   const shot=on=>{cloud.visible=on;ren.render(scene,cam);const c=document.createElement('canvas');c.width=480;c.height=270;const x=c.getContext('2d');x.drawImage(ren.domElement,0,0,480,270);return x.getImageData(0,0,480,270).data},a=shot(true),b=shot(false);cloud.visible=true;
   let n=0;for(let k=0;k<a.length;k+=4)if(Math.abs(a[k]+a[k+1]+a[k+2]-b[k]-b[k+1]-b[k+2])>90)n++;out.push(n/a.length*400);cam.position.copy(p);cam.quaternion.copy(q);cam.fov=fov;cam.updateProjectionMatrix()}
  mskHour=noon;mended();return out},{limit:60}));
 for(const i of CARS.filter(C.rearEngine)){const [day,night]=await smoke(i);ok(NAMES[i]+': дым виден на снегу и днём, и ночью',day>2.3&&night>2.3,day.toFixed(1)+' и '+night.toFixed(1)+' % кадра')}
 const old=await game.run(async()=>{const tick=()=>new Promise(requestAnimationFrame);mended();told='';const c=carDamage();damages.set(cfg(),{...carCrash.car(c.i),zones:{...c.zones,rear:4,wheelFL:3}});for(let i=0;i<20;i++)await tick();const said=told;mended();return said});ok('о повреждениях из прошлой игры второй раз не говорит',old==='',old);
 ok('ошибок страницы нет',!game.errors.length,game.errors.slice(0,3).join(' | '))
});
console.log(bad?'\nНе прошло: '+bad:'\nВсё в порядке');process.exit(bad?1:0);

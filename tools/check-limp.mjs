// Езда побитой машины: node tools/check-limp.mjs. Числа — из таблицы «Как повреждения меняют езду» плана аварий, а не из кода.
import {createRequire} from 'node:module';
import {D,NAMES,CARS,deg,make,start,slip,kmh,ride,lap} from './lap.mjs';
const C=createRequire(import.meta.url)('../Bokovoy/crash.js');
let bad=0;const ok=(name,good,text='')=>{if(!good)bad++;console.log((good?'  да  ':'  НЕТ ')+name.padEnd(58)+text);return good};
const REAR=[4,5]; // мотор сзади: Porsche и McLaren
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
 test('перед: ×0,85, потом ×0,55 и 80 км/ч','перед',FRONT,CARS.filter(i=>!REAR.includes(i)));test('у Porsche и McLaren то же делает удар сзади','зад',FRONT,REAR);
 test('зад: тормозит только сильный','зад',TAIL,CARS.filter(i=>!REAR.includes(i)));test('у Porsche и McLaren впереди мотора нет','перед',TAIL,REAR);
 test('борт: тормозит только сильный','борт',TAIL);test('днище: тормозит только сильный','днище',TAIL);test('крыша на езду не влияет','крыша',[[20,WHOLE],[30,WHOLE],[45,WHOLE],[90,WHOLE]]);
 // Сильный удар в колесо — это ещё и сильный удар в борт, крыло трёт.
 for(const [where,k] of [['ПЛ',1],['ПП',-1]])test('колесо '+where+': 0,4°, 0,8° и ×0,96, 1,5° и ×0,92 и 80 км/ч',where,[[20,row(1,.4*k,1,1,0,false)],[30,row(1,.8*k,.96,1,0,false)],[45,row(1,1.5*k,.92,1,80,true)]]);
 for(const [where,k] of [['ЗЛ',1],['ЗП',-1]])test('колесо '+where+': ничего, 0,4° и ×0,96, 0,8° и ×0,9 и 80 км/ч',where,[[20,WHOLE],[30,row(1,.4*k,1,.96,0,false)],[45,row(1,.8*k,1,.9,80,true)]]);
 // Потолок: как ни бей, ниже этого не падает.
 const all=CARS.map(i=>told(beat(i,...['перед','зад','борт','днище','ПЛ','ЗЛ','крыша'].flatMap(w=>[[w,58],[w,58]]))));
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
// Край дороги водитель задевает и на целой машине, до двух раз за круг: так же считает check-drive.mjs.
for(const i of CARS){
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
  const i=k%7,roll=k%2,o=roll?{kmh:60+R()*90,x:3,yaw:-(20+R()*25)*Math.PI/180,slip:1.2+R()*.4,height:VAL,sec:5}:{kmh:15+R()*85,slip:(R()-.5)*2*(R()<.5?.3:3.1),solids:[{...TREE,x:(R()-.5)*1.8,z:-4-R()}],sec:2.5},r=crash(i,o);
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
console.log(bad?'\nНе прошло: '+bad:'\nВсё в порядке');process.exit(bad?1:0);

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
 const all=CARS.map(i=>told(beat(i,...['перед','зад','борт','днище','ПЛ','ЗЛ','крыша'].flatMap(w=>[[w,90],[w,90]]))));
 ok('потолок на всё вместе',all.every(e=>e.power===.55&&e.bent===1.5&&e.front===.92&&e.rear===.9&&e.cap===80),JSON.stringify(all[0]))
}
console.log('\nЕзда побитой машины');
const zones=(i,z)=>{const c=C.car(i);Object.assign(c.zones,z);return c},ALL={front:4,rear:4,roof:4,floor:4};
const LEFT={...ALL,left:4,wheelFL:4,wheelRL:4},RIGHT={...ALL,right:4,wheelFR:4,wheelRR:4},SETS={'всё влево':LEFT,'всё вправо':RIGHT,'левое переднее':{wheelFL:3,left:3},'левое заднее':{wheelRL:3,left:3}};
// Машина и снег с повреждениями, как их видит игра.
const hurt=(i,c)=>{const e=C.limp(c);return{car:p=>C.weaken(p,e),ground:g=>C.drag(g,e)}},snow=v=>({f:D.snow(0,0,v),r:D.snow(0,0,v),yaw:0});
{
 ok('у целой машины те же числа, а не похожие',CARS.every(i=>{const p=make(i),g=snow(20),h=hurt(i,C.car(i));return h.car(p)===p&&h.ground(g)===g}));
 // Газ и руль в одну сторону 14 секунд: занос не гаснет и не раскручивается, у предела скорости тоже.
 const hold=(i,z,keys)=>{const h=hurt(i,zones(i,z)),s=start(50/3.6);let sum=0,n=0,max=0;ride(h.car(make(i)),s,keys,14,{ground:s=>h.ground(snow(s.v)),each:(s,t)=>{max=Math.max(max,Math.abs(slip(s)));if(t>9){sum+=slip(s);n++}}});return{mean:sum/n,max}};
 for(const [name,z] of Object.entries(SETS)){
  const l=CARS.map(i=>hold(i,z,'WA')),r=CARS.map(i=>hold(i,z,'WD'));
  ok(name+': занос держится в обе стороны',l.every(o=>o.mean>12&&o.max<60)&&r.every(o=>o.mean<-12&&o.max<60),'влево '+l.map(o=>o.mean.toFixed(0)).join(' ')+', вправо '+r.map(o=>-o.mean.toFixed(0)).join(' ')+'°')
 }
}
console.log('\nЛесное кольцо');
for(const i of CARS){
 const out=Object.entries(SETS).map(([name,z])=>({name,...lap(i,hurt(i,zones(i,z)))}));
 ok(NAMES[i]+(i===6?' — отдельно':'')+' проезжает с любыми повреждениями',out.every(r=>r.ok&&r.hits===0),out.map(r=>r.t.toFixed(0)+' с'+(r.hits?', край '+r.hits:'')).join('; '))
}
console.log(bad?'\nНе прошло: '+bad:'\nВсё в порядке');process.exit(bad?1:0);

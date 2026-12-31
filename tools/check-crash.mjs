// Проверка расчёта аварии без браузера: node tools/check-crash.mjs. Занимает меньше секунды.
// Бьёт машины через те же функции, что и игра, и смотрит на итог: зону, ступень и что накопилось.
// Числа взяты из плана аварий и docs/решения-аварии.md, а не из кода. Новые проверки дописывай разделами ниже.
import {createRequire} from 'node:module';
const load=createRequire(import.meta.url),C=load('../Bokovoy/crash.js');
const NAMES=['Mark II','Chaser','Silvia S13','ВАЗ-2107','Porsche 911','McLaren 720S','Supra Mk4','Грузовик'];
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
for(const [i,x,z] of [[0,.77,1.37],[2,.79,1.24],[3,.69,1.2],[5,.83,1.3],[7,1.07,2.6]]){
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
console.log(bad?'\nНе прошло: '+bad:'\nВсё в порядке');process.exitCode=bad?1:0;

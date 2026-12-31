// Расчёт аварии: что удар сделал с машиной. Без three.js и без переменных игры, поэтому его можно проверять
// в Node.js: node tools/check-crash.mjs. В игре это общий объект carCrash, index.html подключает его после impact.js.
//
//   const c=carCrash.car(i)       целая машина. i — номер из models в game.js, последним грузовик, carImpact.TRUCK
//   const r=carCrash.hit(c,удар)  портит только машину c и возвращает {zone,step,wheel}
//
// удар = { p, dir, speed, kind, r, panel }, оси кузова: +X вправо, +Y вверх, −Z вперёд, метры, дорога на нуле
//   p      [x,y,z], точка удара
//   dir    [x,y,z], куда вдавливает металл, единичный вектор. Удар в лоб — [0,0,1]
//   speed  скорость поперёк препятствия, м/с
//   kind   tree | post | wall | ground | snow | car
//   r      радиус или полуширина препятствия, м
//   panel  номер панели кузова из sedans-data.js, −1 — неизвестна
// zone — часть кузова: front rear left right roof floor. step — ступень этого удара, 0–4.
// wheel — задетое колесо: wheelFL wheelFR wheelRL wheelRR (F перёд, R зад, потом L левое, R правое) или ''.
// c.zones — ступени, которые накопились в десяти зонах: шесть частей кузова и четыре колеса.
//
// Кто дополняет:
// — Всё, что помнит машина, лежит в её c, и только простыми данными: c целиком уходит в сохранение и друзьям.
//   Общих переменных «текущая машина» здесь нет, поэтому своя машина и машина друга считаются одинаково.
// — Мир (высота снега, твёрдое рядом) приходит аргументом, как solids в carImpact.move().
// — Math.random и часов здесь нет: одни и те же удары всегда дают одни и те же повреждения.
// — Разница между машинами — только в данных, по строке на машину в порядке models.
'use strict';
const carCrash=(()=>{
// Ступени 1–4 начинаются с этих скоростей поперёк препятствия, км/ч. Ниже первой только царапина, ступень 0.
const STEPS=[15,25,40,60];
// Колёса правой стороны: [x, z, радиус], м. Измерены на моделях, tools/check-game.mjs сверяет.
const WHEELS=[
 [[.767,-1.366,.321],[.767,1.366,.321]],
 [[.768,-1.364,.313],[.768,1.364,.313]],
 [[.789,-1.238,.323],[.789,1.238,.323]],
 [[.686,-1.202,.31],[.686,1.202,.31]],
 [[.763,-1.222,.328],[.75,1.222,.328]],
 [[.837,-1.214,.334],[.815,1.456,.346]],
 [[.765,-1.275,.332],[.765,1.275,.332]],
 // У грузовика сзади две оси, для повреждений это одно колесо с каждой стороны.
 [[1.066,-2.49,.5],[1.066,1.72,.5],[1.066,2.84,.5]]
];
const car=i=>({i,zones:{front:0,rear:0,left:0,right:0,roof:0,floor:0,wheelFL:0,wheelFR:0,wheelRL:0,wheelRR:0}});

function zoneOf([x,y,z]){
 if(Math.abs(y)>.6)return y<0?'roof':'floor';
 return Math.abs(z)>Math.abs(x)?z>0?'front':'rear':x>0?'left':'right'
}
// Колесо задето, если удар ближе полуметра от его центра и не выше арки.
function wheelOf(i,[x,y,z]){
 const w=WHEELS[i].find(([X,Z,R])=>Math.hypot(Math.abs(x)-X,z-Z)<.5&&y<R*2.5);
 return w?'wheel'+(w[1]<0?'F':'R')+(x<0?'L':'R'):''
}
// Повтор той же ступени поднимает зону на одну. Царапины не копятся, слабый удар после сильного ничего не меняет.
function raise(zones,k,step){if(step)zones[k]=Math.max(zones[k],step===zones[k]?Math.min(4,step+1):step)}

function hit(c,h){
 const kmh=h.speed*3.6,step=STEPS.filter(v=>kmh>=v).length,zone=zoneOf(h.dir),wheel=wheelOf(c.i,h.p);
 raise(c.zones,zone,step);if(wheel)raise(c.zones,wheel,step);
 return{zone,step,wheel}
}
return{WHEELS,car,hit}
})();
if(typeof module==='object')module.exports=carCrash;

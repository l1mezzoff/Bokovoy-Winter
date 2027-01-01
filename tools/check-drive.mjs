// Проверка езды без браузера: node tools/check-drive.mjs. Занимает меньше минуты.
// Модель берётся из Bokovoy/drive.js, снег и лесное кольцо — из Bokovoy/game.js, поэтому числа те же, что в игре.
import {D,NAMES,TRUCK,CARS,deg,make,start,slip,kmh,ride,snowWorld,lap} from './lap.mjs';

let bad=0;
const check=(name,value,ok)=>{if(!ok)bad++;console.log((ok?'  да  ':'  НЕТ ')+name.padEnd(46)+value)};
const accel=(p,o)=>{const s=start();let t60=99,t100=99;ride(p,s,'W',16,{...o,each:(s,t)=>{if(kmh(s)>=60)t60=Math.min(t60,t);if(kmh(s)>=100)t100=Math.min(t100,t)}});return{t60,t100,s}};
const drift=(p,v,T,o={})=>{const s=start(v);let max=0,sum=0,n=0,since=0;ride(p,s,'WA',T,{...o,each:(s,t)=>{const b=slip(s);max=Math.max(max,Math.abs(b));if(b>12&&!since)since=t;if(t>T/2){sum+=b;n++}}});return{s,max,mean:sum/n,since}};

for(const i of [...CARS,TRUCK]){
 const p=make(i),truck=i===TRUCK;console.log('\n'+NAMES[i]);
 const go=accel(p);check('разгон 0–60 и 0–100 км/ч, с',go.t60.toFixed(1)+' и '+(go.t100<99?go.t100.toFixed(1):'—'),truck?go.t60<12:i===4?go.t60<4.5:go.t60>4&&go.t60<8);
 let s=start(50/3.6),stop=0;ride(p,s,'S',6,{each:s=>{if(!stop&&s.v<.25)stop=-s.z}});check('торможение 50–0, м',stop.toFixed(1),stop>15&&stop<25);
 if(truck){const d=drift(p,14,8);check('W+A: спокойно, без заноса, °',d.max.toFixed(0),d.max<9)}
 else{
  const cold=drift(p,50/3.6,12);check('W+A 12 с при помощи 100 %: угол средний и предел',cold.mean.toFixed(0)+'° и '+cold.max.toFixed(0)+'°, '+kmh(cold.s).toFixed(0)+' км/ч',cold.max<60&&cold.mean>14);
  s=start(50/3.6);const snow=snowWorld(i,p,s);let max=0,sum=0,n=0;ride(p,s,'WA',12,{...snow,each:(s,t)=>{const b=slip(s);max=Math.max(max,Math.abs(b));if(t>4){sum+=b;n++}}});check('то же на настоящем снегу с колеёй',(sum/n).toFixed(0)+'° и '+max.toFixed(0)+'°',max<65&&sum/n>11);
  let t5=0,back=0;ride(p,cold.s,'W',4,{each:(s,t)=>{const b=slip(s);if(Math.abs(b)>5)t5=t;back=Math.min(back,b)}});check('отпустил A: ровно через, с; обратный мах',t5.toFixed(1)+'; '+(-back).toFixed(0)+'°',t5<2&&back>-12);
  s=start(50/3.6);max=0;ride(p,s,t=>t<.5?'AH':'A',2,{each:s=>max=Math.max(max,slip(s))});check('ручник 0,5 с на 50 км/ч с рулём, угол °',max.toFixed(0),max>28&&max<90);
  s=start(50/3.6);max=0;ride(p,s,t=>t%4.4<2.2?'WA':'WD',13.2,{each:s=>max=Math.max(max,Math.abs(slip(s)))});check('перекладки по 2,2 с, угол до °',max.toFixed(0),max>15&&max<65);
  s=start(50/3.6);max=0;ride(p,s,'WA',5,{help:0,each:s=>max=Math.max(max,Math.abs(slip(s)))});check('W+A при помощи 0 %: разворот',max.toFixed(0)+'°',max>90)
 }
 s=start(2);max2(s,snowWorld(i,p,s));
 function max2(s,snow){let b=0;ride(p,s,'W',9,{...snow,each:s=>b=Math.max(b,Math.abs(slip(s)))});check('W без руля по целине: угол и увод курса, °',b.toFixed(1)+' и '+(s.yaw*deg).toFixed(1),b<4&&Math.abs(s.yaw*deg)<6)}
 s=start(17);let tap=0;ride(p,s,t=>t<.25?'WA':'W',2.5,{each:s=>tap=Math.max(tap,Math.abs(slip(s)))});check('вильнуть (A 0,25 с): угол, курс, угол потом',tap.toFixed(0)+'°, '+(s.yaw*deg).toFixed(0)+'°, '+Math.abs(slip(s)).toFixed(1)+'°',tap<9&&Math.abs(slip(s))<1&&s.yaw>.02);
 const r=lap(i);check('кольцо: время, средняя, касаний края, угол',r.t.toFixed(0)+' с, '+r.speed.toFixed(0)+' км/ч, '+r.hits+', '+r.angle.toFixed(0)+'°',r.ok&&r.hits<=2);
 // Одна и та же езда на разной частоте кадров
 const end=[20,60,144,240].map(fps=>{const s=start(12);ride(p,s,t=>t<1?'W':t<3.5?'WA':t<5?'W':t<5.4?'AH':'S',6.2,{fps});return s}),spread=f=>Math.max(...end.map(f))-Math.min(...end.map(f));
 check('20–240 кадров/с: разница курса и скорости',spread(s=>s.yaw*deg).toFixed(1)+'° и '+spread(kmh).toFixed(1)+' км/ч',spread(s=>s.yaw*deg)<12&&spread(kmh)<3);
 // Стоянка, задний ход, передачи, мотор
 s=start();ride(p,s,'',4);const idle=[s.x,s.z,s.v,s.yaw].every(v=>v===0);s=start(8);s.side=1;s.spin=.4;ride(p,s,'S',4,{motor:false});const x=s.z;ride(p,s,'',3,{motor:false});
 check('стоит, не ползёт и не дрожит',idle&&s.v===0?'да':'v '+s.v,idle&&s.v===0&&s.z===x);
 s=start();ride(p,s,'S',5);const rev=s.v;ride(p,s,'W',4);check('задний ход и снова вперёд, м/с',rev.toFixed(1)+' → '+s.v.toFixed(1),rev<-3&&rev>-11&&s.v>1);
 s=start();ride(p,s,'W',3,{motor:false});check('мотор выключен: газ не везёт',s.v.toFixed(2)+' м/с, '+s.ride.rpm.toFixed(0)+' об/мин',s.v===0&&s.ride.rpm<1);
 if(!truck){
  let worst=0,top=[];s=start();for(const g of [1,2,3,4,5]){worst=Math.max(worst,ride(p,s,'W',5,{manual:true,gear:g}));top.push(kmh(s).toFixed(0))}
  worst=Math.max(worst,ride(p,s,'',2,{manual:true,gear:0}),ride(p,s,'S',16,{manual:true,gear:2}),ride(p,s,'WA',3,{manual:true,gear:-1}));
  check('механика 1–5, N, R: скорости, рывок до м/с²',top.join(' ')+' км/ч, '+worst.toFixed(0),worst<22&&s.v<-1);
  // Бросок сцепления на третьей: газ, выжал, отпустил
  const spin=k=>{const s=start(13);let m=0;ride(p,s,k,1.6,{manual:true,gear:3,help:0,each:(s,t)=>{if(t>.6)m=Math.max(m,s.wR-s.v)}});return m},plain=spin('W'),dump=spin(t=>t<.6?'WC':'W');
  check('бросок сцепления: пробуксовка без и с ним, м/с',plain.toFixed(1)+' и '+dump.toFixed(1),dump>plain)
 }
 s=start();ride(p,s,'W',8,{ground:s=>({f:D.deep(s.v),r:D.deep(s.v),yaw:0})});check('целина: вязнет, но едет, км/ч',kmh(s).toFixed(0),kmh(s)>12&&kmh(s)<75)
}

// Сугроб 0,3 м: первый проезд вязнет сильнее, чем езда по готовой колее, и не зависит от частоты кадров.
console.log('\nСугроб и колея');
{
 const p=make(1),way=(fps)=>{const s=start(),snow=snowWorld(1,p,s,.3),out=[];let clock=0;for(let k=0;k<2;k++){D.reset(Object.assign(s,{x:0,z:0,yaw:0,v:10,side:0,spin:0}));snow.press(clock+=1000);ride(p,s,'',1.5,{fps,ground:(s,dt)=>snow.ground(s,dt,false),press:snow.press,from:clock});clock+=1500;out.push(10-s.v)}return out};
 const rows=[30,60,144].map(way),[fresh,track]=rows[1],spread=Math.max(...rows.map(r=>r[0]))-Math.min(...rows.map(r=>r[0]));
 check('накатом с 36 км/ч за 1,5 с теряет: целина, колея, м/с',fresh.toFixed(2)+' и '+track.toFixed(2),fresh>track*1.25);
 check('30–144 кадра/с: разница на целине, м/с',spread.toFixed(2),spread<.25)
}

// Шипы: газ и руль не срывают зад, ручник срывает, отпустил — сцепление вернулось.
console.log('\nШипы');
for(const i of CARS){
 const p=make(i,{studs:true}),q=make(i),top=(p,keys,T)=>{const s=start(60/3.6);let m=0;ride(p,s,keys,T,{each:s=>m=Math.max(m,Math.abs(slip(s)))});return[m,s]};
 const [grip]=top(p,'WA',5),[hand]=top(p,t=>t<1.1?'AH':'A',1.4),[,s]=top(p,t=>t<1?'WAH':'W',3),stop=p=>{const s=start(50/3.6);let z=0;ride(p,s,'S',6,{each:s=>{if(!z&&s.v<.25)z=-s.z}});return z},a=stop(q),b=stop(p);
 check(NAMES[i]+': W+A, с ручником, через 2 с после него; торможение',grip.toFixed(0)+'°, '+hand.toFixed(0)+'°, '+Math.abs(slip(s)).toFixed(0)+'°; '+a.toFixed(0)+' → '+b.toFixed(0)+' м',grip<11&&hand>18&&Math.abs(slip(s))<4&&b<a*.85)
}

console.log('\nРегулировки и тюнинг (0–60 с · 50–0 м · сек. до 12° · угол W+A)');
for(const i of [0,3]){
 const line=(c,turbo)=>{const p=make(i,c,turbo),s=start(50/3.6);let stop=0;ride(p,s,'S',7,{each:s=>{if(!stop&&s.v<.25)stop=-s.z}});const d=drift(p,14,8);return[accel(p).t60,stop,d.since,d.mean]};
 const rows={'с завода':line({lower:0}),'для дрифта':line({grip:35,gear:4.4,lower:7}),'зацеп 15':line({grip:15}),'зацеп 95':line({grip:95}),'пара 3,2':line({gear:3.2}),'пара 4,8':line({gear:4.8}),'посадка 0':line({lower:0}),'посадка 10':line({lower:10}),'без турбины':line({},0),'турбина 3':line({},3)};
 console.log(' '+NAMES[i]);for(const [n,r] of Object.entries(rows))console.log('   '+n.padEnd(13)+r.map((v,k)=>v.toFixed(k===2?2:1)).join(' · '));
 const a=rows['с завода'],b=rows['для дрифта'];check('«Для дрифта» скользче и боком дальше',(b[1]/a[1]*100-100).toFixed(0)+' % пути, +'+(b[3]-a[3]).toFixed(0)+'°',b[1]>a[1]*1.08&&b[3]>a[3]+4)
}
// Побитая машина: перекос передних колёс bent и предел скорости cap. Наибольшие значения — из docs/решения-аварии.md и плана.
console.log('\nПерекос колёс 1,5° и предел 80 км/ч');
for(const i of [...CARS,TRUCK]){
 const p=make(i),bent=(b,c=0)=>({...p,bent:b/deg,cap:c/3.6}),course=(p,k)=>{const s=start(60/3.6);ride(p,s,k,2);return s.yaw*deg};
 const left=course(bent(1.5),'W'),right=course(bent(-1.5),'W'),same=course(p,'W');
 const held=start(60/3.6);let off=0;ride(bent(1.5),held,()=>held.yaw>.01?'WD':'W',4,{each:s=>off=Math.max(off,Math.abs(s.yaw*deg))});
 let top=0;ride(bent(0,80),start(),'W',40,{each:s=>top=Math.max(top,kmh(s))});
 const fast=start(110/3.6);let push=0;ride(bent(0,80),fast,'W',1,{each:s=>push=Math.max(push,kmh(s))});
 check(NAMES[i]+': увод влево, вправо и у целой, °',left.toFixed(0)+', '+right.toFixed(0)+', '+same.toFixed(0),left>2&&left<60&&Math.abs(left+right)<1&&Math.abs(same)<.1);
 check('  подруливая клавишей D, едет прямо: курс до, °',off.toFixed(1),off<5);
 check('  разгон с пределом, км/ч; выше предела газ не везёт',top.toFixed(0)+'; 110 → '+kmh(fast).toFixed(0),top>(i===TRUCK?70:75)&&top<80.5&&push<=110.01&&kmh(fast)<110);
 if(i===TRUCK)continue;
 const both=['WA','WD'].map(k=>{const s=start(50/3.6);let sum=0,n=0;ride(bent(1.5),s,k,8,{each:(s,t)=>{if(t>3){sum+=slip(s);n++}}});return sum/n});
 check('  занос держится в обе стороны, °',both.map(v=>v.toFixed(0)).join(' и '),both[0]>12&&both[1]< -12&&both.every(v=>Math.abs(v)<65))
}
console.log('\nТорможение 80–0 км/ч на укатанном снегу и выворот · уровни 0–III');
for(const i of CARS){
 const levels=[0,1,2,3],locks=levels.map(steering=>make(i,{steering}).lock*deg);
 check(NAMES[i]+' · выворот',locks.map(x=>Math.round(x)+'°').join(' → '),locks.every((x,j)=>x<=65.01&&(!j||x>locks[j-1])));
 for(const studs of [false,true]){
  const stops=levels.map(brakes=>{
   const p=make(i,{brakes,studs}),s=start(80/3.6);let distance=0;
   ride(p,s,'S',10,{each:s=>{if(!distance&&s.v<.25)distance=-s.z}});
   return distance
  });
  check(NAMES[i]+(studs?' · шипы':' · без шипов'),stops.map(x=>x.toFixed(1)).join(' → ')+' м',stops.every((x,j)=>x>0&&(!j||x<stops[j-1])))
 }
}
const hauler=make(TRUCK,{brakes:3,steering:3});
check('Тюнинг не переносится на грузовик',Math.round(hauler.lock*deg)+'°',hauler.lock===make(TRUCK).lock&&hauler.brakeBoost===0);
console.log('\n'+(bad?'Не прошло: '+bad:'Всё в порядке'));process.exitCode=bad?1:0;

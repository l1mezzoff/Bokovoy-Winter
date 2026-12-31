// Проверка езды без браузера: node tools/check-drive.mjs. Занимает меньше минуты.
// Модель берётся из Bokovoy/drive.js, снег и лесное кольцо — из Bokovoy/game.js, поэтому числа те же, что в игре.
import fs from 'fs';
import {createRequire} from 'module';
const dir=new URL('../Bokovoy/',import.meta.url),require=createRequire(dir),warn=console.warn;
console.warn=()=>{};const T=require('./three.min.js');console.warn=warn;
const D=require('./drive.js'),src=fs.readFileSync(new URL('game.js',dir),'utf8');
const NAMES=['Mark II','Chaser','Silvia S13','ВАЗ-2107','Porsche 911','McLaren 720S','Supra Mk4','Грузовик'],TRUCK=7,CARS=[0,1,2,3,4,5,6];
const HP=JSON.parse(src.match(/function hp\(i,c\)\{return (\[.*?\])/)[1]),TURBO=JSON.parse(src.match(/\[i\]\+(\[.*?\])/)[1]);
const stock={gear:3.9,grip:62,lower:4},deg=180/Math.PI;
const make=(i,c={},turbo=i===4||i===5?0:1)=>D.car(i,{...stock,...c},HP[i]+TURBO[turbo],i===TRUCK);
const start=(v=0)=>{const s={x:0,z:0,yaw:0,v,side:0,spin:0,steer:0};D.reset(s);return s};
const slip=s=>Math.atan2(s.side,s.v)*deg,kmh=s=>Math.hypot(s.v,s.side)*3.6;
const move=(s,dt)=>{s.x+=dt*(Math.cos(s.yaw)*s.side-Math.sin(s.yaw)*s.v);s.z-=dt*(Math.cos(s.yaw)*s.v+Math.sin(s.yaw)*s.side)};
const packed=s=>({f:D.snow(0,0,s.v),r:D.snow(0,0,s.v),yaw:0});
// Клавиши строкой: W A S D, H — ручник, C — сцепление, Y — колёса прямо.
const input=(k,o)=>{const on=c=>+k.includes(c);return{gas:on('W'),brake:on('S'),hand:on('H'),steer:on('A')-on('D'),clutch:on('C'),shift:0,straight:k.includes('Y')||on('A')&&on('D'),manual:!!o.manual,gear:o.gear??0,motor:o.motor??true,help:o.help??1}};
// Едет T секунд. keys(t) — нажатые клавиши, each(s,t) — смотрит после каждого шага.
function ride(p,s,keys,T,o={}){
 const frame=1/(o.fps||60),steps=Math.max(1,Math.ceil(frame*120-1e-9)),dt=frame/steps;let worst=0;
 for(let i=0,n=Math.round(T/dt);i<n;i++){
  const t=Math.floor(i/steps)*frame,v=s.v,w=s.spin,k=typeof keys==='string'?keys:keys(t);
  D.step(s,p,input(k,o),(o.ground||packed)(s,dt),dt);move(s,dt);
  if(![s.x,s.z,s.yaw,s.v,s.side,s.spin,s.steer,s.wF,s.wR,s.gas,s.ride.rpm,s.ride.roll,s.ride.pitch].every(Number.isFinite))throw new Error('NaN на '+t.toFixed(2)+' с');
  if(Math.abs(v)>.3)worst=Math.max(worst,Math.abs(s.v-v)/dt-Math.abs(s.spin*s.side),Math.abs(s.spin-w)/dt);
  o.each?.(s,t);if(o.press&&i%2)o.press((o.from||0)+i*dt*1000+1)
 }
 return worst
}
// Настоящий снег с колеёй и накатом.
const snowCode=src.slice(src.indexOf('const snowPatches=[]'),src.indexOf('// Split the ribbon into small'));
function snowWorld(i,p,s,high=0){
 const z=i===TRUCK?[-2.49,1.72,2.84]:i===4?[-1.2225,1.2225]:[-1.237,1.237],x=i===TRUCK?1.066:.738;
 const wheels=z.flatMap(z=>[-1,1].map(q=>({a:z<0?-1:i===TRUCK?.5:1,mount:{position:{x:q*x,y:.33,z}}})));
 const stub={Vector2:class{constructor(x,y){this.set(x,y)}set(x,y){this.x=x;this.y=y}},DataTexture:class{}};
 return new Function('T','carPhysics','truckMode','wheels','car','state',`const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),mix=(a,b,t)=>a+(b-a)*t,active=true,walking=false,project=true,economy=false,tires10=wheels,auto={wheels},isShopPoint=()=>false,rideCar=()=>car,ground46=()=>${high},heaps22={firm:()=>0};${snowCode}
 return{ground:(s,dt,road=true)=>snowForces(s,dt,road),press:pressSnow}`)(stub,D,i===TRUCK,wheels,p,s)
}

// ---- Лесное кольцо и водитель, который умеет только нажимать клавиши и видит дорогу с опозданием 0,2 с.
const points=JSON.parse(src.match(/const loopCurve=new T\.CatmullRomCurve3\((\[\[.*?\]\])\.map/)[1]).map(([x,z])=>new T.Vector3(x,0,z));
const curve=new T.CatmullRomCurve3(points,true);curve.arcLengthDivisions=3200;
const N=Math.ceil(curve.getLength()/1.6),loop=curve.getSpacedPoints(N),ds=curve.getLength()/N,at=i=>loop[((i%N)+N)%N],wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const yaw=i=>{const a=at(i-1),b=at(i+1);return Math.atan2(a.x-b.x,a.z-b.z)},bend=Array.from({length:N},(_,i)=>Math.max(1e-4,Math.abs(wrap(yaw(i+3)-yaw(i-3))/(6*ds))));
const near=(x,z,i)=>{let best=1e9,k=i;for(let j=i-14;j<=i+14;j++){const p=at(j),d=(p.x-x)**2+(p.z-z)**2;if(d<best){best=d;k=j}}const p=at(k),q=yaw(k);return{i:((k%N)+N)%N,yaw:q,off:(x-p.x)*Math.cos(q)-(z-p.z)*Math.sin(q)}};
function lap(i,lateral=.3){
 const p=make(i),s=start(3),dt=1/120,past=[],truck=i===TRUCK,edge=6.36-.7*(truck?1.26:.88);
 s.x=at(0).x;s.z=at(0).z;s.yaw=yaw(0);const snow=snowWorld(i,p,s);
 let idx=0,done=0,t=0,keys='',hold=0,hits=0,cool=0,angle=0,n=0,off=0;
 while(done<N&&t<260){
  past.push({...s});const e=past.length>24?past.shift():past[0];hold-=dt;
  if(hold<=0){
   const V=Math.hypot(e.v,e.side),here=near(e.x,e.z,idx).i,ahead=5+.75*V,g=at(Math.round(here+ahead/ds)),course=e.yaw-(V>1?Math.atan2(e.side,e.v):0);
   const need=wrap(Math.atan2(e.x-g.x,e.z-g.z)-course)*2*V/ahead-.8*e.spin;let max=30;
   for(let d=0;d<3*V+20;d+=4)max=Math.min(max,Math.sqrt(lateral*9.81/bend[Math.round(here+d/ds)%N]+4.4*Math.max(0,d-.3*V)));
   const k=(need>.1?'A':need<-.1?'D':'')+(V<max-.3?'W':V>max+1.2?'S':'');if(k!==keys){keys=k;hold=.09}
  }
  D.step(s,p,input(keys,{}),snow.ground(s,dt,Math.abs(off)<5.64),dt);move(s,dt);t+=dt;cool-=dt;if(n++%2)snow.press(t*1000+1);
  const r=near(s.x,s.z,idx);let d=r.i-idx;if(d>N/2)d-=N;if(d<-N/2)d+=N;done+=d;idx=r.i;off=r.off;angle=Math.max(angle,Math.abs(slip(s)));
  let out=0;for(const k of truck?[-1.95,1.95]:[-1,1]){const o=near(s.x+k*1.38*Math.sin(s.yaw),s.z+k*1.38*Math.cos(s.yaw),idx).off;if(Math.abs(o)-edge>Math.abs(out))out=o-Math.sign(o)*edge}
  if(out){if(cool<=0)hits++;cool=1;s.x-=Math.cos(r.yaw)*out;s.z+=Math.sin(r.yaw)*out;s.v*=.98;s.side*=.5;s.spin*=.5}
 }
 return{t,ok:done>=N,hits,angle,speed:done*ds/t*3.6}
}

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
console.log('\n'+(bad?'Не прошло: '+bad:'Всё в порядке'));process.exitCode=bad?1:0;

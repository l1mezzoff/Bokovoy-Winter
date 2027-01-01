// Езда без браузера: машины из Bokovoy/drive.js, клавиши, настоящий снег и лесное кольцо из Bokovoy/game.js и водитель, который
// проезжает по нему круг. Сам файл ничего не проверяет: им пользуются check-drive.mjs и check-limp.mjs.
//   const p=make(i),s=start(14);ride(p,s,'WA',5,{each:s=>…})   пять секунд с зажатыми W и A
//   lap(i,{car:p=>p,ground:g=>g})                             круг: {t, ok, hits — касаний края, angle, speed}; car(p) и ground(g,s) портят машину и снег под ней
import fs from 'fs';
import {createRequire} from 'module';
const dir=new URL('../Bokovoy/',import.meta.url),require=createRequire(dir),warn=console.warn;
console.warn=()=>{};const T=require('./three.min.js');console.warn=warn;
const D=require('./drive.js'),src=fs.readFileSync(new URL('game.js',dir),'utf8');
const NAMES=['Mark II','Chaser','Silvia S13','ВАЗ-2107','Porsche 911','McLaren 720S','Supra Mk4','Maserati MC20','Грузовик'],TRUCK=D.CARS.length,CARS=D.CARS.map((_,i)=>i);
const HP=JSON.parse(src.match(/function hp\(i,c\)\{return (\[.*?\])/)[1]),TURBO=JSON.parse(src.match(/\[i\]\+(\[.*?\])/)[1]);
const stock={gear:3.9,grip:62,lower:4},deg=180/Math.PI;
const make=(i,c={},turbo=i===4||i===5||i===7?0:1)=>D.car(i,{...stock,...c},HP[i]+TURBO[turbo],i===TRUCK);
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
 const z=i===TRUCK?[-2.49,1.72,2.84]:i===7?[-1.32,1.38]:i===4?[-1.2225,1.2225]:[-1.237,1.237],x=i===TRUCK?1.066:i===7?.826:.738;
 const wheels=z.flatMap(z=>[-1,1].map(q=>({a:z<0?-1:i===TRUCK?.5:1,mount:{position:{x:q*x,y:.33,z}}})));
 const stub={Vector2:class{constructor(x,y){this.set(x,y)}set(x,y){this.x=x;this.y=y}},DataTexture:class{}};
 return new Function('T','carPhysics','truckMode','wheels','car','state',`const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),mix=(a,b,t)=>a+(b-a)*t,active=true,walking=false,project=true,economy=false,tires10=wheels,auto={wheels},roadWheels=()=>wheels,saltRun=null,isShopPoint=()=>false,rideCar=()=>car,ground46=()=>${high},heaps22={firm:()=>0};${snowCode}
 return{ground:(s,dt,road=true)=>snowForces(s,dt,road),press:pressSnow}`)(stub,D,i===TRUCK,wheels,p,s)
}

// ---- Лесное кольцо и водитель, который умеет только нажимать клавиши и видит дорогу с опозданием 0,2 с.
const points=JSON.parse(src.match(/const loopCurve=new T\.CatmullRomCurve3\((\[\[.*?\]\])\.map/)[1]).map(([x,z])=>new T.Vector3(x,0,z));
const curve=new T.CatmullRomCurve3(points,true);curve.arcLengthDivisions=3200;
const N=Math.ceil(curve.getLength()/1.6),loop=curve.getSpacedPoints(N),ds=curve.getLength()/N,at=i=>loop[((i%N)+N)%N],wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const yaw=i=>{const a=at(i-1),b=at(i+1);return Math.atan2(a.x-b.x,a.z-b.z)},bend=Array.from({length:N},(_,i)=>Math.max(1e-4,Math.abs(wrap(yaw(i+3)-yaw(i-3))/(6*ds))));
const near=(x,z,i)=>{let best=1e9,k=i;for(let j=i-14;j<=i+14;j++){const p=at(j),d=(p.x-x)**2+(p.z-z)**2;if(d<best){best=d;k=j}}const p=at(k),q=yaw(k);return{i:((k%N)+N)%N,yaw:q,off:(x-p.x)*Math.cos(q)-(z-p.z)*Math.sin(q)}};
function lap(i,{lateral=.3,car=p=>p,ground=g=>g}={}){
 const p=car(make(i)),s=start(3),dt=1/120,past=[],truck=i===TRUCK,edge=6.36-.7*(truck?1.26:.88);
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
  D.step(s,p,input(keys,{}),ground(snow.ground(s,dt,Math.abs(off)<5.64),s),dt);move(s,dt);t+=dt;cool-=dt;if(n++%2)snow.press(t*1000+1);
  const r=near(s.x,s.z,idx);let d=r.i-idx;if(d>N/2)d-=N;if(d<-N/2)d+=N;done+=d;idx=r.i;off=r.off;angle=Math.max(angle,Math.abs(slip(s)));
  let out=0;for(const k of truck?[-1.95,1.95]:[-1,1]){const o=near(s.x+k*1.38*Math.sin(s.yaw),s.z+k*1.38*Math.cos(s.yaw),idx).off;if(Math.abs(o)-edge>Math.abs(out))out=o-Math.sign(o)*edge}
  if(out){if(cool<=0)hits++;cool=1;s.x-=Math.cos(r.yaw)*out;s.z+=Math.sin(r.yaw)*out;s.v*=.98;s.side*=.5;s.spin*=.5}
 }
 return{t,ok:done>=N,hits,angle,speed:done*ds/t*3.6}
}
export{D,NAMES,TRUCK,CARS,deg,make,start,slip,kmh,move,packed,ride,snowWorld,lap};

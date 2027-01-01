// Модель езды: оси, шины, мотор, привод и помощники для клавиатуры. Без three.js и без переменных игры,
// поэтому её можно проверять в Node.js: tools/check-drive.mjs. Игра вызывает её из carForces() в game.js.
// Знаки: side > 0 вправо, spin > 0 и поворот колёс > 0 влево. Скорость колёс wF, wR — по ободу, в м/с.
// Побитая машина — это те же числа из car() с двумя другими полями: {...rideCar(), bent, cap}.
// bent — перекос передних колёс, рад, > 0 тянет влево; cap — предел скорости, м/с, 0 — без предела. У целой оба 0.
// Слабый мотор — меньше tune, слабое сцепление — меньше mu в ground.
'use strict';
const carPhysics=(()=>{
const G=9.81,clamp=(x,a,b)=>x<a?a:x>b?b:x,mix=(a,b,t)=>a+(b-a)*t,ease=(x,to,step)=>x+clamp(to-x,-step,step);

// Масса с водителем, кг; база, м; front — доля веса спереди; h — высота центра масс, м; k — момент инерции в долях m·a·b;
// R — радиус колеса; tq — форма кривой момента (высоту задаёт мощность из игры); disp — литры; Ie — инерция мотора.
// Цифры k у Mark II и ВАЗ и вся вторая строка преувеличены, чтобы машины отличались в руках. lock — выворот, рад; angle — угол, после которого руль перестаёт помогать заносу;
// slip — пробуксовка на полном газу в заносе; bite — увод передних колёс от клавиши; turn — скорость рук;
// tail — запас сцепления задней оси; soft — крен.
// Mark II, Chaser, Silvia, Porsche — docs/исследование-физика-и-атмосфера.md. ВАЗ-2107: масса, передачи, главная пара,
// радиус разворота 5,6 м и шины 175/70R13 — vazbook.ru, база — auto.ru; развесовка и высота центра масс — оценка.
const CARS=[
 {m:1555,L:2.73,front:.54,h:.54,k:1.2,R:.316,gears:[3.251,1.955,1.31,1,.753],back:3.2,fd:3.727,disp:2.5,Ie:.25,idle:800,limit:7000,lag:.4,tq:[[800,150],[1500,250],[2400,378],[4000,375],[5000,360],[6200,317],[7000,250]],
  lock:.68,angle:27,slip:.3,bite:.18,turn:3,tail:1.09,soft:1.25},
 {m:1555,L:2.73,front:.54,h:.53,k:1.05,R:.316,gears:[3.251,1.955,1.31,1,.753],back:3.2,fd:3.727,disp:2.5,Ie:.22,idle:850,limit:7400,lag:.25,tq:[[800,150],[1500,235],[2800,360],[4000,378],[5200,370],[6400,340],[7400,265]],
  lock:.84,angle:41,slip:.5,bite:.23,turn:4.8,tail:1.04,soft:.9},
 {m:1225,L:2.475,front:.55,h:.51,k:1,R:.314,gears:[3.321,1.902,1.308,1,.759],back:3.38,fd:4.083,disp:2,Ie:.17,idle:850,limit:7400,lag:.3,tq:[[800,120],[2000,200],[3000,255],[4000,275],[5000,262],[6000,240],[7400,175]],
  lock:.82,angle:33,slip:.38,bite:.26,turn:7.5,tail:1.06,soft:1},
 {m:1060,L:2.424,front:.54,h:.56,k:1.12,R:.287,gears:[3.67,2.1,1.36,1,.82],back:3.53,fd:3.9,disp:1.5,Ie:.13,idle:850,limit:6800,lag:.15,tq:[[800,80],[2000,102],[3400,112],[4500,108],[5600,92],[6800,66]],
  lock:.64,angle:30,slip:.28,bite:.22,turn:5.5,tail:1,soft:1.7,tyre:.94},
 {m:1520,L:2.45,front:.402,h:.48,k:1,R:.342,gears:[3.91,2.29,1.55,1.3,1.08],back:3.55,fd:3.44,disp:3.8,Ie:.2,idle:800,limit:7800,lag:0,tq:[[800,250],[2000,340],[3500,400],[5600,440],[7400,379],[7800,340]],
  lock:.66,angle:21,slip:.42,bite:.21,turn:5.5,tail:1.06,soft:.75,tyre:1.04,awd:1},
 // McLaren 720S: числа приблизительные, по источникам не сверялись.
 {m:1500,L:2.67,front:.42,h:.45,k:1,R:.345,gears:[3.98,2.61,1.91,1.48,1.16],back:3.6,fd:3.31,disp:4,Ie:.18,idle:900,limit:8500,lag:.25,tq:[[900,260],[2000,480],[3000,610],[4000,690],[5500,770],[6500,765],[7500,674],[8500,500]],
  lock:.62,angle:24,slip:.34,bite:.2,turn:6.5,tail:1.12,soft:.6,tyre:1.05},
 // Supra RZ: передачи без шестой, главная пара, база и пик момента — j-garage.com, масса — auto-data.net; развесовка и высота центра масс — оценка.
 {m:1585,L:2.55,front:.53,h:.5,k:1.06,R:.332,gears:[3.724,2.246,1.541,1.205,1],back:3.192,fd:3.266,disp:3,Ie:.24,idle:800,limit:7000,lag:.35,tq:[[800,170],[1800,320],[3000,420],[3600,451],[4800,440],[5600,414],[6400,350],[7000,290]],
  lock:.76,angle:35,slip:.44,bite:.22,turn:5.8,tail:1.06,soft:.85},
 // MC20 Serie 03. База и радиусы колёс из модели. Момент и пять передач настроены для снежного кольца.
 {m:1550,L:2.70,front:.41,h:.448,k:1,R:.349,gears:[3.74,2.4,1.71,1.31,1.04],back:3.47,fd:3.55,disp:3,Ie:.17,idle:900,limit:8000,lag:.21,tq:[[900,202],[1700,358],[2400,545],[3000,730],[5000,730],[6100,681],[7500,590],[8000,510]],
  lock:.64,angle:26,slip:.36,bite:.205,turn:6.3,tail:1.14,soft:.65,tyre:1.035}
];
// Рейсовый грузовик: масса с грузом и мощность игровые. Обороты вдвое выше настоящих, под общий тахометр.
const TRUCK={m:9000,L:4.77,front:.42,h:1,k:1.1,R:.5,gears:[4.2,2.9,2,1.4,1],back:4,fd:10.5,disp:10.8,Ie:.7,idle:1100,limit:5600,lag:.3,tq:[[600,520],[3400,637],[5200,567],[5600,420]],
 lock:.6,angle:7,slip:.1,bite:.13,turn:2.6,tail:1.25,soft:.5,hp:330,top:25};

const MU=.56,LEAD=.35,WIDTH=.3,FLOOR=6;
// Снег с сильным скольжением почти не теряет сцепления, поэтому спад после пика мал: sin(C·pi/2) = 0,92.
const C=1.25,B=Math.tan(Math.PI/2/C),SX=.22,SY=.19,V0=2,DIG=.35;
function tyre(vx,vy,w,N){
 const V=Math.max(Math.abs(vx),Math.abs(w),V0),sx=(w-vx)/V/SX,sy=-vy/V/SY,r=Math.hypot(sx,sy);
 if(r<1e-9)return[0,0];
 const f=N*Math.sin(C*Math.atan(B*r))/r;
 // Буксующее колесо отбрасывает снег назад и толкает сильнее, но только пока мотору хватает мощности.
 return[f*sx*(1+DIG*clamp((Math.abs(w)-Math.abs(vx)-.5)/8,0,1)*(sx/r)**4),f*sy]
}
function curve(t,x){
 if(x<=t[0][0])return t[0][1];
 for(let i=1;i<t.length;i++)if(x<=t[i][0]){const[a,b]=t[i-1],[c,d]=t[i];return b+(d-b)*(x-a)/(c-a)}
 return t[t.length-1][1]
}

// Машина с её регулировками. Главная пара, зацеп и посадка идут от «заводских» 3,9 · 62 % · 0 см.
// Низкая острее слушается руля и дольше едет боком, но сильнее вязнет в рыхлом снегу.
// The same limits are used on the road, in the laptop and on remote cars.
const steeringLimit=(i,level=0)=>Math.min(CARS[i].lock+level*Math.PI/30,65*Math.PI/180);
const brakeGain=[0,.12,.24,.36];
function car(i,c,hp,truck){
 const o=truck?TRUCK:CARS[i],studs=!truck&&c.studs,L=o.L,a=L*(1-o.front),b=L-a,grip=truck?0:c.grip-62,pair=truck?1:c.gear/3.9,low=truck?0:c.lower;
 let top=0;for(const [n,t] of o.tq)top=Math.max(top,n*t);
 const power=(o.hp||hp)*735.5,scale=power/(top*Math.PI/30),kick=clamp(power/o.m/165,.4,2);
 const boost=truck?0:brakeGain[c.brakes]||0,lock=truck?o.lock:steeringLimit(i,c.steering||0);
 return{...o,lock,brakeBoost:boost,bent:0,cap:0,a,b,I:o.k*o.m*a*b,h:o.h-.012*low,mu:MU*(o.tyre||1)*(1+grip*(grip<0?.0042:.0036))*(studs?1.5:1),
  // На шипах газ и руль не срывают зад, боком едут только с ручником: он держит колёса сильнее.
  studs,hand:studs?1.1:.55,
  // Меньше зацепа — раньше уходит зад.
  tail:o.tail+grip*.0011+(studs?.22:0),fd:o.fd*pair,tune:scale,angle:(o.angle-grip*.16+(pair-1)*30+low*.4)*Math.PI/180+(lock-o.lock)*.55,
  pull:.16*(.5+.5*kick)*pair,slip:o.slip*(.5+.5*kick)*pair**1.5*(1-grip*.004)*(studs?.2:1),turn:o.turn*(1+.05*low)*(lock/o.lock),bite:o.bite*(1+.02*low)+(lock-o.lock)*.14,
  soft:o.soft*(1-.055*low),low,box:3.4*scale*Math.max(...o.tq.map(t=>t[1]))}
}
const ratio=(p,n)=>n?(n<0?-p.back:p.gears[Math.min(n,5)-1])*p.fd:0;
// Скорость на передаче при отсечке, м/с.
const limit=(p,n)=>n?p.limit*Math.PI/30*p.R/Math.abs(ratio(p,n)):1/0;

// Снег под одной осью: loose — рыхлость 0…1, polish — накат 0…1. mu — доля от укатанного, drag — торможение, м/с².
function snow(loose,polish,v){
 return{mu:mix(mix(1,.8,loose),.55,polish*(1-loose)),drag:loose*(.22+.012*Math.abs(v))}
}
// Целина за дорогой: едет, но вязнет. По готовой колее track (0…1) легче. Пол гаража не скользит.
const deep=(v,track=0)=>({mu:.85+.05*track,drag:(.35+.11*Math.abs(v)+.004*v*v)*(1-.45*track)}),floor=()=>({mu:1.8,drag:0});

function reset(s){
 s.wF=s.wR=s.v;s.gas=0;
 return s.ride={gear:0,rpm:900,we:94,boost:0,cut:false,link:1,since:9,key:0,gas:0,brake:0,hand:0,d:null,beta:0,open:0,age:0,ax:0,ay:0,roll:0,rollV:0,pitch:0,pitchV:0}
}

// Один шаг. u: gas, brake, hand, clutch, shift — 0 или 1; steer −1…1; straight, manual, motor — да/нет; gear; help 0…1.
// ground: f и r — снег под осями из snow(), yaw — добавка к вращению, рад/с². Возвращает поворот за шаг.
function step(s,p,u,ground,dt){
 const q=s.ride||reset(s),{a,b,m,R,lock}=p,W=m*G,L=a+b,help=u.help,V=Math.hypot(s.v,s.side);

 // ---- Коробка. В автомате S сначала тормозит, потом включает заднюю; на задней тормозит W.
 const was=q.gear;q.since+=dt;
 if(u.manual)q.gear=u.gear;
 else if(u.brake&&!u.gas&&s.v<.25||q.gear<0&&s.v<(u.gas?-.8:-.1))q.gear=-1;
 else{
  const at=n=>Math.abs(s.wR)/limit(p,n);
  if(q.gear<1){q.gear=1;while(q.gear<5&&at(q.gear)>.8)q.gear++}
  else if(q.since>.45){
   if(q.gear<5&&at(q.gear)>(u.gas?.87:.62)){q.gear++;q.since=0}
   else if(q.gear>1&&at(q.gear-1)<(u.gas?.6:.35)){q.gear--;q.since=0}
  }
 }
 // Автомат меняет передачу без рывка: мотор сразу получает нужные обороты.
 if(!u.manual&&q.gear!==was)q.we=Math.max(p.idle*Math.PI/30,Math.abs(ratio(p,q.gear)*s.wR/R));
 const back=!u.manual&&q.gear<0,dir=q.gear<0?-1:1,g=ratio(p,q.gear);

 // ---- Клавиши 0/1 превращаются в плавные педали.
 const pedal=(k,to,up,down)=>q[k]=ease(q[k],to,dt*(to>q[k]?up:down));
 pedal('gas',back?u.brake:u.gas,6,10);pedal('brake',back?u.gas||+(V>11):u.brake,7*(1+3*p.brakeBoost),10);pedal('hand',u.hand,6,2.6);
 const want=u.straight?0:u.steer;
 q.key=ease(q.key,want,dt*(want*q.key<0||Math.abs(want)<Math.abs(q.key)?7:p.turn));
 q.age=Math.abs(q.key)>.9?q.age+dt:0;

 // ---- Руль. Без клавиш колёса сами встают вдоль скорости передней оси, как от кастера; клавиша добавляет увод.
 const run=clamp((s.v-1)/2.5,0,1),slide=Math.atan2(-s.side+a*s.spin,Math.max(Math.abs(s.v),.5)),beta=Math.atan2(-s.side,Math.max(Math.abs(s.v),.5));
 const inward=q.key*beta<=0,angle=p.angle*mix(.5,1,clamp((V-2)/12,0,1)),over=.4+(Math.abs(beta)+LEAD*q.open-angle-q.hand*.55)/WIDTH;
 q.open+=((Math.abs(beta)-Math.abs(q.beta))/dt*run-q.open)*(1-Math.exp(-dt*18));q.beta=beta;
 let bite=p.bite*(inward?1-help*clamp(over,0,1.6):.8);
 const plain=q.key*lock/(1+.09*Math.max(0,Math.abs(s.v)-3)),self=clamp(slide-help*.09*s.spin,-lock,lock)+q.key*bite;
 q.d??=(s.steer||0)*lock;
 const aim=u.straight?0:!want&&V<.6?q.d:clamp(mix(plain,self,run),-lock,lock);
 q.d=ease(q.d,aim,dt*(u.straight||want?5:Math.min(5,.4+1.6*V)));s.steer=q.d/lock;

 // ---- Нагрузка на оси и скорости пятен контакта.
 const Nf=clamp(W*b/L-m*q.ax*p.h/L,W*.05,W*.95),Nr=W-Nf,cos=Math.cos(q.d+p.bent),sin=Math.sin(q.d+p.bent);
 const yF=s.side-s.spin*a,yR=s.side+s.spin*b,fx=s.v*cos-yF*sin,fy=s.v*sin+yF*cos;
 // Arcade service brakes: shorten the pedal ramp and raise the braking
 // traction limit only during deceleration, not under throttle or handbrake.
 const braking=1+p.brakeBoost*q.brake*(1-q.gas);
 const muF=p.mu*ground.f.mu*Nf*braking,muR=p.mu*p.tail*ground.r.mu*Nr*braking;
 const slope=(vx,vy,w,N)=>{const F=tyre(vx,vy,w,N)[0];return[F,Math.max((tyre(vx,vy,w+.02,N)[0]-F)/.02,Math.abs(F)/(Math.abs(w-vx)+.05))]};
 const [Xf,Kf]=slope(fx,fy,s.wF,muF),[Xr,Kr]=slope(s.v,yR,s.wR,muR);

 // ---- Мотор. С помощью W задаёт пробуксовку: небольшую на прямой, большую с повёрнутым рулём.
 const locked=u.clutch||u.shift||q.hand>.3||!g,axle=g*s.wR/R,rpm=q.we*30/Math.PI;
 q.boost+=(q.gas-q.boost)*(1-Math.exp(-dt/(q.gas>q.boost?Math.max(p.lag,.01):.15)));
 const full=curve(p.tq,rpm)*p.tune*(p.lag?.62+.38*q.boost:1);
 let gas=q.gas;
 if(help&&g&&!u.clutch){
  const deeper=1+.7*clamp(1-Math.abs(beta)/angle,0,1)*clamp(q.age,0,1),slip=mix(p.pull*Math.max(V,3),p.slip*deeper*Math.max(V,FLOOR),q.key*q.key)/help,to=(Math.max(dir*s.v,1.5)+slip)*q.gas,now=dir*(locked?q.we*R/g:s.wR);
  gas*=clamp(.85*muR*R/(Math.abs(g)*full)+(to-now)*.5,0,1)
 }
 if(p.top)gas*=clamp(p.top-V,0,1);
 // Побитая машина у своего предела на прямой не тянет. В заносе газ остаётся: без него зад перестаёт скользить и машина выпрямляется.
 if(p.cap)gas*=mix(clamp(p.cap-V,0,1),1,clamp((Math.abs(beta)-.05)/.07,0,1));
 if(back)gas*=clamp(10-V,0,1);
 if(!u.motor)gas=0;
 if(rpm>p.limit)q.cut=true;else if(rpm<p.limit-140)q.cut=false;
 const k=rpm/1000,rub=(97+15*k+5*k*k)*p.disp/12.57*(1-gas);
 let T=(q.cut?0:full*gas)-rub*(1-.4*help);
 if(u.motor)T+=clamp((p.idle-rpm)/150,0,1)*(60+rub);
 if(u.shift&&g&&!u.clutch)q.we+=(Math.max(p.idle*Math.PI/30,axle)-q.we)*(1-Math.exp(-dt*25));else q.we=Math.max(0,q.we+dt*T/p.Ie);

 // ---- Сцепление: само отпускает мотор на малых оборотах, чтобы он не глох.
 const slow=axle*30/Math.PI<p.idle*1.35,bitePoint=u.motor?slow?q.gas?clamp((rpm-p.idle*1.4)/(p.idle*2),0,1):0:1:u.manual?1:0;
 q.link=locked?0:Math.min(1,q.link+dt*14);
 const grab=p.box*q.link*bitePoint*dt;

 // ---- Колёса: неявный шаг, иначе лёгкое колесо раскачивается. Связи решаются накопленными импульсами.
 const Iw=p.top?60:p.awd?2.8:2,If=Iw+dt*R*R*Kf,Ir=Iw+dt*R*R*Kr;
 let wf=s.wF/R-dt*R*Xf/If,wr=s.wR/R-dt*R*Xr/Ir,Jc=0,Jm=0,Jf=0,Jr=0;
 // С помощью тормоз не блокирует колёса дальше пятой части скорости.
 const stop=q.brake*W*.9*R*(1+p.brakeBoost),abs=(M,X,w,v,N)=>V>3?mix(M,clamp((Math.abs(X)+(Math.abs(w)-.8*Math.abs(v))*N*.5)*R,0,M),help):M;
 const brF=dt*abs(stop*.62,Xf,s.wF,fx,muF),brR=dt*(abs(stop*.38,Xr,s.wR,s.v,muR)+q.hand*W*p.hand*R);
 // Полный привод Porsche: зад напрямую, перед через муфту. Ручник её размыкает.
 const joint=p.awd&&q.hand<.2?dt*(250+1100*gas)*(1-.85*Math.abs(q.key)):0;
 const Mc=g?1/(1/p.Ie+g*g/Ir):0,Mm=1/(1/If+1/Ir);
 let j;
 for(let n=0;n<8;n++){
  if(grab){j=clamp(Jc-(q.we-g*wr)*Mc,-grab,grab)-Jc;Jc+=j;q.we+=j/p.Ie;wr-=j*g/Ir}
  if(joint){j=clamp(Jm-(wr-wf)*Mm,-joint,joint)-Jm;Jm+=j;wr+=j/Ir;wf-=j/If}
  if(brF){j=clamp(Jf-wf*If,-brF,brF)-Jf;Jf+=j;wf+=j/If}
  if(brR){j=clamp(Jr-wr*Ir,-brR,brR)-Jr;Jr+=j;wr+=j/Ir}
 }
 s.wF=wf*R;s.wR=wr*R;

 // ---- Силы шин при новом вращении двигают кузов.
 const [xf,yf]=tyre(fx,fy,s.wF,muF),[xr,yr]=tyre(s.v,yR,s.wR,muR);
 const FX=xf*cos+yf*sin+xr,Fy=yf*cos-xf*sin;
 const v0=s.v,side0=s.side;
 s.v+=dt*FX/m;s.side+=dt*(Fy+yr)/m;
 // Быстрее предела не разгоняет и занос.
 if(p.cap){const V1=Math.hypot(s.v,s.side),most=Math.max(V,p.cap);if(V1>most){s.v*=most/V1;s.side*=most/V1}}
 s.spin+=dt*((b*yr-a*Fy)/p.I+ground.yaw*clamp(V/4,0,1));
 // Снег и воздух тормозят вдоль движения и не могут толкнуть назад.
 const now=Math.hypot(s.v,s.side),dirt=1+.08*p.low,loss=dt*(.13+(ground.f.drag+ground.r.drag)*.5*dirt+.42*now*now/m),left=now>loss?1-loss/now:0;
 s.v*=left;s.side*=left;if(!left)s.spin*=.8;
 const A=1-Math.exp(-dt/.12);q.ax+=((s.v-v0)/dt-q.ax)*A;q.ay+=((s.side-side0)/dt-q.ay)*A;
 if(!q.gas&&now<.12){s.v=s.side=s.spin=0;s.wF=s.wR=0}
 // Кузов на пружинах: крен от бокового ускорения, клевок от продольного.
 const spring=(x,to,w)=>{q[x+'V']+=dt*(w*w*(to-q[x])-.9*w*q[x+'V']);q[x]+=dt*q[x+'V']};
 spring('roll',q.ay*.0065*p.soft,10.5);spring('pitch',q.ax*.005*p.soft,11);

 // Массу и инерцию берут удары.
 s.gas=gas;s.mass=m;s.inertia=p.I;q.rpm=q.we*30/Math.PI;
 const turn=s.spin*dt,x=s.v,y=s.side;
 s.v=x*Math.cos(turn)-y*Math.sin(turn);s.side=y*Math.cos(turn)+x*Math.sin(turn);s.yaw+=turn;
 return turn
}
return{CARS,TRUCK,car,step,reset,snow,deep,floor,limit,steeringLimit,brakeGain}
})();
if(typeof module==='object')module.exports=carPhysics;

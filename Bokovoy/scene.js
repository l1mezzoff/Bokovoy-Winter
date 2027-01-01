// Сцена аварии: сколько она длится, как тянется время, откуда смотрит камера и когда её можно пропустить. Без three.js
// и без переменных игры, поэтому её можно проверять в Node.js: node tools/check-shot.mjs. Своей физики здесь нет: куда
// прилетит машина и ляжет ли она, сцена узнаёт из записи удара (crash.js). В игре это scene05 из game.js.
//
//   const s=crashScene.make({solids,trees,ground})   одна сцена на экран: только для своей машины
//     solids(x,z,R)  твёрдое рядом, как у carCrash.world(). Чего в этом списке нет, то машину и не закрывает: сбитое
//                    ломкий мир убирает оттуда сам. trees(x,z,R) — деревья с кронами {x,z,r,top,low,wide}, необязательно
//     ground(x,z)    высота снега
//   s.begin(run,{eye,sun})   авария началась: run — запись, eye — где сейчас камера, sun — откуда светит солнце, рад
//   s.step(dt,alone)  каждый кадр: сколько секунд прожила за него сцена. Вне сцены вернёт dt. alone — игрок один
//   s.view(dt,t)      откуда смотреть: {eye,at,fov,roll} или null, пока камера обычная
//   s.skip()          нажали клавишу: true — сцена кончилась, false — ещё рано или сцены нет
//   s.end()           конец раньше времени: R, гараж, другая машина
//   s.on, s.rate      идёт ли сцена и во сколько раз сейчас медленнее время, 1 — обычное. Отсюда её берут звук и обломки
//   s.shot            камера уже у сцены
//
// Пока сцена идёт, run.keep не даёт записи отдать руль, даже если машина уже стоит на колёсах.
'use strict';
const crashScene=(()=>{
const node=typeof module==='object',crash=node?require('./crash.js'):carCrash,DT=crash.DT,{sin,cos,hypot,atan2,abs,min,max,sign,PI}=Math;
const clamp=(x,a,b)=>x<a?a:x>b?b:x,smooth=(x,a,b)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x)},mix=(a,b,k)=>a+(b-a)*k,round=a=>atan2(sin(a),cos(a)),ease=(k,dt)=>1-Math.exp(-k*dt);
const mat=([x,y,z,w])=>[1-2*(y*y+z*z),2*(x*y-w*z),2*(x*z+w*y),2*(x*y+w*z),1-2*(x*x+z*z),2*(y*z-w*x),2*(x*z-w*y),2*(y*z+w*x),1-2*(x*x+y*y)];
const mul=(M,a)=>[M[0]*a[0]+M[1]*a[1]+M[2]*a[2],M[3]*a[0]+M[4]*a[1]+M[5]*a[2],M[6]*a[0]+M[7]*a[1]+M[8]*a[2]],unit=a=>{const l=hypot(...a)||1;return a.map(x=>x/l)};
// SLOW — во сколько раз тянется самый сильный миг; CUT — когда меняется камера, LATE — когда ждать её дальше нельзя;
// HIT — первые секунды заняты самим ударом: мнётся металл, и сцена в них ничего не считает;
// SKIP — раньше этого сцену не пропустить; FALL — сколько падает сбитое; BUDGET — сколько считать за кадр, мс.
// Секунды — по часам игрока.
const SLOW=.32,HIT=.1,CUT=.3,LATE=.6,SKIP=1,FALL=.5,BUDGET=3;

function make({solids,trees=()=>[],ground}){
 const s={on:false,run:null,rate:1,real:0,long:0,shot:null,flip:false,alone:true};
 let slow=null,from=0,key=null,plan=null,last=0,path=[],walls=[],crowns=[],K=1; // K — во сколько раз машина крупнее легковой: настолько дальше и выше камера
 // Скорость времени на секунде t записи. С друзьями время у всех общее, поэтому не меняется.
 const rate=t=>!slow||!s.alone?1:1-(1-SLOW)*smooth(t,slow[0]-.03,slow[0]+.02)*(1-smooth(t,slow[1],slow[1]+.09));
 const span=(a,b)=>{let r=0;for(let t=a;t<b;t+=DT)r+=DT/rate(t);return r};

 // Авария уже досчитана: известно, когда машина встанет. Замедление подбирается так, чтобы уложиться в длину сцены.
 function timing(){
  const r=s.run,at=t=>crash.sample(r,t),now=r.tau;let end=r.still;
  s.flip=r.flip>=0;const [lo,hi]=s.flip?[2.6,4]:[2,2.5],tail=.35,length=()=>s.real+span(now,end)+tail;key=null;
  if(s.flip){
   // Главное в кувырке — когда машина первый раз ложится бортом или крышей. Конец — когда скольжение почти затихло.
   key=r.hits.find(h=>h.id===undefined&&h.p[1]>.5&&h.real>2.2&&h.t>from+.2&&at(h.t).up<.55);
   let t=r.n*DT;for(;t>0;t-=DT*4){const [x,,z]=at(t).v;if(hypot(x,z)>=2)break}end=min(end,t+.1)
  }
  if(key&&key.t>now+.2){const b=key.t-.05,a=max(now,b-.34);slow=[a,b];while(length()>hi&&slow[0]<b-.16)slow=[slow[0]+.02,b]}
  else{
   // Корма поднимается и падает обратно: замедлить нужно подъём.
   let top=0,peak=from+.3;for(let t=from;t<from+.7;t+=DT){const [x,y,z,w]=at(t).q,p=abs(2*(w*x-y*z));if(p>top){top=p;peak=t}}
   const a=slow?slow[0]:max(now,from+.1);let b=max(a+.12,min(a+.34,peak+.03));slow=[a,b];while(length()>hi&&b>a+.12)slow=[a,b-=.02]
  }
  s.long=clamp(length(),lo,hi)
 }

 // ---------- Что может загородить машину ----------
 // Твёрдое собирается кругами по 15 м. Ломкое, которое машина собьёт в этой же аварии,
 // мешает, пока стоит и падает: till — до какой секунды записи. Камеру туда не ставить и потом: полетят обломки.
 function gather(x,z,R){
  const seen=new Map(),n=Math.ceil(R/10.5);
  for(let i=-n;i<=n;i++)for(let j=-n;j<=n;j++)for(const o of solids(x+i*10.5,z+j*10.5,15))if(hypot(o.x-x,o.z-z)<R+(o.r||hypot(o.hw,o.hl)))seen.set(o.id??o,o);
  const fall=new Map(s.run.hits.filter(h=>h.broke).map(h=>[h.id,h.t+FALL]));
  walls=[...seen.values()].map(o=>({x:o.x,z:o.z,top:o.top??3,till:fall.get(o.id)??Infinity,...o.r?{r:o.r}:{hw:o.hw,hl:o.hl,c:cos(o.yaw||0),s:sin(o.yaw||0)}}));
  crowns=trees(x,z,R);for(const t of crowns)if(!t.hard)walls.push({x:t.x,z:t.z,r:t.r,top:t.top,till:Infinity})
 }
 // Закрыт ли на секунде t записи отрезок a→b стволом, стеной или снегом.
 function hidden(ax,ay,az,bx,by,bz,t){
  const dx=bx-ax,dy=by-ay,dz=bz-az,l=dx*dx+dz*dz||1;
  for(const o of walls){
   if(t>o.till)continue;
   if(o.r){const u=((o.x-ax)*dx+(o.z-az)*dz)/l;if(u>0&&u<.97&&ay+dy*u<o.top&&(ax+dx*u-o.x)**2+(az+dz*u-o.z)**2<(o.r+.1)**2)return true;continue}
   let u0=0,u1=1;const X=ax-o.x,Z=az-o.z;
   for(const [p,d,h] of [[X*o.c-Z*o.s,dx*o.c-dz*o.s,o.hw],[X*o.s+Z*o.c,dx*o.s+dz*o.c,o.hl]]){if(abs(d)<1e-6){if(abs(p)>h)u1=-1;continue}const a=(-h-p)/d,b=(h-p)/d;u0=max(u0,min(a,b));u1=min(u1,max(a,b))}
   if(u0<u1&&u0<.985&&min(ay+dy*u0,ay+dy*u1)<o.top+.1)return true
  }
  for(let k=1;k<6;k++){const u=k/6;if(ay+dy*u<ground(ax+dx*u,az+dz*u)+.05)return true}
  return false
 }
 // Можно ли поставить сюда камеру: не в стволе, не в стене и не в снегу.
 const open=(x,y,z)=>!walls.some(o=>o.r?hypot(x-o.x,z-o.z)<o.r+.6:y<o.top+.5&&abs((x-o.x)*o.c-(z-o.z)*o.s)<o.hw+.6&&abs((x-o.x)*o.s+(z-o.z)*o.c)<o.hl+.6);
 // Сколько метров хвои на пути. Игра её перед камерой раздвигает, но просвет всё равно красивее.
 function needles(ax,ay,az,bx,by,bz){
  let n=0;const L=hypot(bx-ax,bz-az)/8;
  for(const t of crowns)for(let i=0;i<8;i++){const u=(i+.5)/8,y=mix(ay,by,u);if(y>t.low&&y<t.top&&hypot(mix(ax,bx,u)-t.x,mix(az,bz,u)-t.z)<t.wide*(1-(y-t.low)/(t.top-t.low)))n+=L}
  return min(n,4)
 }

 // ---------- За чем следит камера ----------
 // Путь машины вперёд до самого конца. x, y, z — точка, которая идёт за машиной с опозданием.
 function follow(){
  const r=s.run;path=[];let x,y,z;
  for(let t=r.tau;;t+=DT*4){const o=crash.sample(r,min(t,r.n*DT)),e=ease(4.5,DT*4);if(x===undefined)[x,y,z]=o.p;x+=(o.p[0]-x)*e;y+=(o.p[1]-y)*e;z+=(o.p[2]-z)*e;path.push({t,x,y,z,p:o.p,M:mat(o.q),v:o.v});if(t>=r.n*DT)break}
 }
 const near=t=>path[clamp(Math.round((t-path[0].t)/(DT*4)),0,path.length-1)];
 function track(t){const i=clamp((t-path[0].t)/(DT*4),0,path.length-1),a=path[Math.floor(i)],b=path[min(path.length-1,Math.floor(i)+1)],k=i-Math.floor(i);return[mix(a.x,b.x,k),mix(a.z,b.z,k)]}
 // Облёт: сначала быстрее, потом замирает. Лучший угол приходится на середину сцены.
 const sweep=t=>t+2.2*(1-Math.exp(-t*1.1));
 // Где камера ракурса c на секунде t записи, через real секунд после своего начала.
 function spot(c,t,real){
  const e=path[path.length-1],[X,Z]=track(t),q=c.q+c.turn*(sweep(real)-sweep(s.long)*.5),d=c.d-min(c.push*real,c.d*.22),x=mix(e.x,X,c.keep)+sin(q)*d,z=mix(e.z,Z,c.keep)+cos(q)*d;
  return[x,max(ground(x,z),0)+c.h,z]
 }
 // Что смято, куда это место смотрит и насколько важно. Точки — от центра масс. Угол кузова видно и с торца, и сбоку.
 function wounds(){
  const {B,hits}=s.run,list=[];
  for(const h of hits){
   if(h.broke||h.speed<5||h.dir[1]>.6)continue;
   const D=h.depth||0,p=[h.p[0]+h.dir[0]*D,h.p[1]-B.h+h.dir[1]*D,h.p[2]+h.dir[2]*D];let n=h.dir.map(x=>-x);
   if(abs(n[1])<.7){n[0]=sign(h.p[0])*max(abs(n[0]),.8*smooth(abs(h.p[0])/B.hw,.35,.75));n[2]=sign(h.p[2])*max(abs(n[2]),.75*smooth(abs(h.p[2])/B.hl,.6,.9))}
   n=unit(n);const w=min(1.3,(h.speed/16.7)**1.5),o=list.find(o=>hypot(o.p[0]-p[0],o.p[2]-p[2])<.7&&o.n[0]*n[0]+o.n[1]*n[1]+o.n[2]*n[2]>.6);
   if(o)o.w=max(o.w,w);else list.push({p,n,w,t:h.t})
  }
  return list.sort((a,b)=>b.w-a.w).slice(0,4)
 }
 // Какую долю смятого видно из P: место повёрнуто к камере и ничем не закрыто.
 function seen([X,Y,Z],o,list,t){
  let a=0,b=0;
  for(const w of list){
   if(t<w.t-.05)continue;b+=w.w;const n=mul(o.M,w.n),c=mul(o.M,w.p),x=o.p[0]+c[0]-n[0]*.2,y=max(o.p[1]+c[1]-n[1]*.2,.25),z=o.p[2]+c[2]-n[2]*.2,f=smooth((n[0]*(X-x)+n[1]*(Y-y)+n[2]*(Z-z))/(hypot(X-x,Y-y,Z-z)||1),-.05,.55);
   if(f>0&&!hidden(X,Y,Z,x,y,z,t))a+=w.w*f
  }
  return b?a/b:1
 }

 // ---------- Выбор ракурса ----------
 // Перебирает места вокруг машины и берёт то, откуда лучше всего видно машину и смятое. Считается по кусочку за кадр.
 function*search(){
  timing();follow();yield;
  const {B,hits}=s.run,first=path[0],end=path[path.length-1],far=hypot(end.x-first.x,end.z-first.z),mx=(first.x+end.x)/2,mz=(first.z+end.z)/2;
  gather(mx,mz,far/2+13*K);yield;
  // Куда смотрит удар: у препятствия — место на кузове, у кувырка — куда катится.
  const main=hits.filter(h=>h.id!==undefined&&!h.broke&&h.t<from+.6).sort((a,b)=>b.speed-a.speed)[0];let nx=0,nz=0,mark=null;
  if(main){[nx,,nz]=mul(first.M,[main.p[0]/B.hw*1.3,0,main.p[2]/B.hl]);mark=[main.p[0]*.82,main.p[1]-B.h+.1,main.p[2]*.82]}
  if(!main||s.flip&&far>5){nx=(end.x-first.x)/(far||1);nz=(end.z-first.z)/(far||1)}
  const face=atan2(nx,nz),chase=atan2(s.eye[0]-first.x,s.eye[2]-first.z),ahead=atan2(first.v[0],first.v[2]);
  // Шесть мигов сцены по часам игрока: замедление учтено.
  const pts=[],ride=[];{const start=max(CUT,s.real),when=[start,.2,.4,.6,.8,1].map((k,i)=>i?max(k*s.long,start):k);let t=s.run.tau,real=s.real;for(let k=0,n=0;k<6;real+=DT,n++){while(k<6&&real>=when[k]-1e-6){pts.push({...near(t),t,real:when[k]-start});k++}if(real>=start&&n%8===0)ride.push({t,real:real-start});t+=DT*rate(t)}}
  // Какую долю машины видно из P, когда она стоит как o.
  const whole=([X,Y,Z],{M,p},t)=>{let see=0,sum=0;for(const [l,w] of body){const e=mul(M,l);sum+=w;if(!hidden(X,Y,Z,p[0]+e[0],max(p[1]+e[1],ground(p[0],p[2])+.35),p[2]+e[2],t))see+=w}return see/sum};
  const list=wounds(),body=[[[0,.15,0],.6],[[0,.12,-.5],.35],[[0,.12,.5],.35],[[0,.1,-1],.35],[[0,.1,1],.35],[[0,.05,-1.45],.35],[[0,.05,1.45],.35],[[0,0,-1.9],.4],[[0,0,1.9],.3],[mark||[0,.6,0],mark?1.8:.6]].map(([p,w])=>[p===mark?p:p.map(v=>v*K),w]);
  let best=null;
  // Обычные ракурсы, потом шире, выше и сзади, в последнюю очередь сверху: например, в тупике между домами.
  for(const [D,H,side] of [[s.flip?[7.2,8.8,10.5]:[5.4,6.6,8],[.75,1.35,2.2],2.3],[[4.4,6,9.5],[1.8,2.6,4.2],PI],[[3.2,5],[5.6,8],PI]].map(([D,H,side])=>[D.map(v=>v*K),H.map(v=>v*K),side])){
   for(let a=0;a<30;a++)for(const d of D){
    yield;
    for(const h of H){
     const q=a*PI/15,off=abs(round(q-face)),c={q,d,h,turn:0,push:0,keep:far>7?.8:.35};if(off>side)continue;
     let see=0,sum=0,quarter=0,hurt=0,belly=0,leaf=0,bad=false;
     for(let i=0;i<6&&!bad;i++){
      const o=pts[i],P=spot(c,o.t,o.real),[X,Y,Z]=P,{M,p}=o,W=i<2?1.6:1;
      if(!open(X,Y,Z)){bad=true;break}
      const x=X-p[0],y=Y-p[1],z=Z-p[2];if(hypot(x,z)<(s.flip?4.8:h>5*K?2.6:3.1)*K){bad=true;break}
      if(i)quarter+=hypot(M[2],M[8])*abs(sin(2*(atan2(x,z)-atan2(M[2],M[8]))))/5;
      belly+=max(0,-(M[1]*x+M[4]*y+M[7]*z)/hypot(x,y,z))/6;hurt+=seen(P,o,list,o.t)/6;if(i%2)leaf+=needles(X,Y,Z,p[0],p[1]+.3,p[2])/3;
      sum+=W;see+=W*whole(P,o,o.t);
      // Хуже уже найденного: дальше можно не считать.
      if(best&&i===2&&see/sum<.4&&best.see>.7)bad=true
     }
     if(bad)continue;
     if(path.some(({t,p})=>{const [X,,Z]=spot(c,t,0);return hypot(X-p[0],Z-p[2])<(s.flip?4:2.6)*K}))continue;
     see/=sum;const front=abs(round(q-ahead));
     // Главное — видно место удара. Прямо по ходу в камеру летят обломки, там не стоять.
     let score=see*see*3.2+hurt*(s.flip?2.4:3.4)-(s.flip?0:max(0,.6-hurt)*5+max(0,.6-front)*2.5)-belly*2.6+Math.exp(-(((off-.95)/.42)**2))*(s.flip?1.15:.3)+quarter*.9+cos(q-s.sun)*.3+cos(q-chase)*.22+(h<K?.12:h<1.5*K?.2:0)+(d>6*K&&d<9*K?.12:0)-max(0,.88-see)*6-leaf*.3;
     if(best&&score<=best.score)continue;
     // Между шестью мигами машина могла пройти за стволом, а камера — задеть его.
     let lost=0;for(const {t,real} of ride){const P=spot(c,t,real);lost+=open(...P)?1-whole(P,near(t),t):9}
     score-=12*lost/ride.length;if(!best||score>best.score)best={...c,score,see:min(see,1-lost/ride.length),hurt}
    }
   }
   if(best&&best.see>.9)break
  }
  best||={q:chase,d:7*K,h:2.6*K,turn:0,push:0,keep:.8,see:0,hurt:0};
  // Медленный облёт в сторону смятого и лёгкий наезд. Если он прячет машину — в другую сторону или стоять на месте.
  const to=sign(round(face-best.q))||1;let top=-1,still=0;
  for(const k of [0,to,-to,to*.5,-to*.5]){
   const c={...best,turn:k*.13,push:k?.3:0};yield;
   // Камеру — по всему пути, машину и смятое — через раз.
   if(ride.some(({t,real})=>!open(...spot(c,t,real))))continue;
   let see=0,n=0;for(let i=0;i<ride.length;i+=3){const {t,real}=ride[i];see+=whole(spot(c,t,real),near(t),t);n++;yield}
   see/=n;if(!k)still=see;else if(see<still-.03)continue;
   const P=spot(c,end.t,s.long),v=see*8+abs(sin(2*(atan2(P[0]-end.p[0],P[2]-end.p[2])-atan2(end.M[2],end.M[8]))))+(k===to?.15:0)+abs(k)*.5+seen(P,end,list,end.t)*3;if(v>top){top=v;best.turn=c.turn;best.push=c.push}
  }
  return{...best,t0:0,look:null,fov:0,lean:!s.flip&&list[0]?[list[0].p[0]*.22,0,list[0].p[2]*.22]:null}
 }
 // Пока идёт первая треть секунды, досчитать полёт и выбрать ракурс: понемногу каждый кадр, чтобы картинка не споткнулась.
 function ready(){
  const r=s.run,t=performance.now(),more=()=>s.real>LATE||performance.now()-t<BUDGET;
  while(!r.done){if(!more())return;crash.extend(r,8)}
  plan??={next:search(),shot:null};while(!plan.shot&&more()){const q=plan.next.next();if(q.done)plan.shot=q.value}
  if(plan.shot&&s.real>=CUT-1e-6){s.shot=plan.shot;s.shot.t0=s.real}
 }

 Object.assign(s,{
  begin(run,{eye,sun=0}={}){Object.assign(s,{on:true,run,rate:1,real:0,long:4,shot:null,eye,sun});slow=plan=null;K=run.B.size;from=last=run.tau;run.keep=Infinity},
  end(){if(!s.on)return;s.on=false;s.shot=null;s.rate=1;s.run.keep=0;s.run=null},
  step(dt,alone=true){
   s.alone=alone;if(!s.on)return dt;
   if(s.shot&&s.real+dt/2>=s.long){s.end();return dt}
   const r=s.run;
   // Друг въехал в машину, и запись началась заново: прежний путь неверен, камера остаётся на месте и только смотрит.
   if(r.tau<last-1e-6){from=r.tau;plan=null;if(s.shot)s.shot.stay??=s.shot.eye}last=r.tau;
   // Удар мнёт металл в полную скорость, и только потом время тянется: иначе он кажется лёгким.
   if(!slow&&s.real>HIT&&r.hits.some(h=>h.id!==undefined&&!h.broke&&h.speed>15&&h.t<from+.12&&h.t>from-.1))slow=[r.tau,r.tau+.22];
   if(!s.shot&&s.real>HIT-1e-6)ready();
   let live=0;const n=max(1,Math.ceil(dt*240)),h=dt/n;for(let k=0;k<n;k++)live+=h*rate(r.tau+live);
   // Сумма дробных шагов чуть меньше целого, а обычное время должно быть ровно обычным.
   if(abs(live-dt)<1e-9)live=dt;s.real+=dt;s.rate=dt?live/dt:1;return live
  },
  skip(){if(!s.on||s.real<SKIP)return false;s.end();return true},
  view(dt,t){
   const c=s.shot;if(!c)return null;
   // Запись началась заново уже после step() этого кадра: по старому пути камера прыгнула бы к его началу.
   if(s.run.tau<last-1e-6)c.stay??=c.eye;
   const o=crash.sample(s.run,s.run.tau),real=s.real-c.t0,eye=c.eye=c.stay||spot(c,s.run.tau,real),g=[o.p[0],max(.45,o.p[1]-.05),o.p[2]];
   if(c.lean){const e=mul(mat(o.q),c.lean);g[0]+=e[0];g[2]+=e[2]}
   // Взгляд отстаёт от машины, поэтому она ходит по кадру, но из него не уходит.
   c.look??=[...g];const e=ease(s.flip?6:5,dt*(.4+.6*s.rate));for(let k=0;k<3;k++)c.look[k]+=(g[k]-c.look[k])*e;
   const D=hypot(eye[0]-c.look[0],eye[1]-c.look[1],eye[2]-c.look[2]),gone=hypot(...g.map((x,k)=>x-c.look[k])),most=D*.12;if(gone>most)for(let k=0;k<3;k++)c.look[k]=g[k]+(c.look[k]-g[k])*most/gone;
   // size — сколько метров должно влезть в кадр по высоте, половина.
   const want=2*atan2((s.flip?2.8:2.4)*K,D)*180/PI;c.fov=c.fov?mix(c.fov,want,ease(2.5,dt)):want+4;
   return{eye:[eye[0]+.02*sin(t*1.9),eye[1]+.018*sin(t*2.7+1),eye[2]+.02*cos(t*1.6)],at:[c.look[0],c.look[1]+.12,c.look[2]],fov:clamp(c.fov,24,62),roll:.012*sin(t*1.1)}
  }
 });
 return s
}
return{make,SKIP}
})();
if(typeof module==='object')module.exports=crashScene;

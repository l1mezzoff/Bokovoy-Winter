// Удары: машина о стены и деревья, машина о машину. Здесь же вес заноса для очков и движение чужих машин
// между пакетами: удар о них считается по продлённому положению. Без three.js и без переменных игры,
// поэтому их можно проверять в Node.js. Игра вызывает их из moveCar(), scoreDrift() и networking() в game.js.
'use strict';
const carImpact=(()=>{
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),deg=180/Math.PI,turnTo=a=>Math.atan2(Math.sin(a),Math.cos(a));
// Масса с водителем, момент инерции, половина ширины и длины кузова, сдвиг его середины назад от центра машины.
// Порядок как в models, последним грузовик. Размеры сняты с моделей без зеркал.
const bodies=[[1555,2950,.89,2.38,.13],[1555,2950,.89,2.33,.16],[1225,2000,.94,2.27,.04],[1105,1750,.83,2.06,.2],[1520,2150,.91,2.19,-.02],[1500,2250,.97,2.27,0],[1585,2650,.9,2.23,.04],[1550,2330,.983,2.335,-.089],[7155,29000,1.28,3.86,.08]]
 .map(([m,I,hw,hl,off])=>({m,I,hw,hl,off}));
const TRUCK=bodies.length-1;
const body=(i,m,I)=>{const b=bodies[i];return{x:0,z:0,yaw:0,vx:0,vz:0,w:0,im:1/(m||b.m),ii:1/(I||b.I),hw:b.hw,hl:b.hl,off:b.off}};

// ---------- Касание. Нормаль всегда смотрит от препятствия к машине ----------
// Оси прямоугольника: вправо (c,-s), назад (s,c).
const frame=o=>{const s=Math.sin(o.yaw||0),c=Math.cos(o.yaw||0),k=o.off||0;return{x:o.x+s*k,z:o.z+c*k,ax:[[c,-s],[s,c]],h:[o.hw,o.hl]}};
const reach=(f,x,z)=>f.h[0]*Math.abs(f.ax[0][0]*x+f.ax[0][1]*z)+f.h[1]*Math.abs(f.ax[1][0]*x+f.ax[1][1]*z);
// covered(x,z) — закрыта ли эта сторона стены соседней: о такой стык машина цепляться не должна.
function boxBox(A,B,covered){
 const a=frame(A),b=frame(B),dx=a.x-b.x,dz=a.z-b.z;let best=null,spare=null;
 for(let i=0;i<4;i++){
  const own=i>1,[x,z]=(own?a:b).ax[i&1],d=dx*x+dz*z,s=d<0?-1:1,o=reach(a,x,z)+reach(b,x,z)-Math.abs(d);
  if(o<=0)return null;
  const c={o:o+(own?.002:0),x:x*s,z:z*s,own,i:i&1};
  if(!spare||c.o<spare.o)spare=c;
  if(best&&c.o>=best.o)continue;
  if(covered&&!own){const t=b.ax[1-c.i],T=Math.max(0,b.h[1-c.i]-.02),q=clamp(dx*t[0]+dz*t[1],-T,T),k=b.h[c.i]+.05;if(covered(b.x+c.x*k+t[0]*q,b.z+c.z*k+t[1]*q))continue}
  best=c
 }
 best||=spare;
 // Грань одного прямоугольника режет ближнюю грань другого: остаются одна-две точки.
 const R=best.own?a:b,I=best.own?b:a,k=best.own?-1:1,nx=best.x*k,nz=best.z*k,t=R.ax[1-best.i],T=R.h[1-best.i];
 const da=I.ax[0][0]*nx+I.ax[0][1]*nz,db=I.ax[1][0]*nx+I.ax[1][1]*nz,j=Math.abs(da)>Math.abs(db)?0:1,s=(j?db:da)>0?-1:1,u=I.ax[1-j],L=I.h[1-j];
 const mx=I.x+I.ax[j][0]*I.h[j]*s,mz=I.z+I.ax[j][1]*I.h[j]*s,q0=(mx-R.x)*t[0]+(mz-R.z)*t[1],q=u[0]*t[0]+u[1]*t[1];
 let lo=-L,hi=L;
 if(Math.abs(q)>1e-6){const p=(-T-q0)/q,r=(T-q0)/q;lo=Math.max(lo,Math.min(p,r));hi=Math.min(hi,Math.max(p,r))}
 const P=[];
 if(lo<=hi)for(const w of hi-lo>.01?[lo,hi]:[(lo+hi)/2]){
  const x=mx+u[0]*w,z=mz+u[1]*w,p=R.h[best.i]-(x-R.x)*nx-(z-R.z)*nz;if(p>0)P.push({x,z,p})
 }
 return P.length?{x:best.x,z:best.z,P}:null
}
function boxRound(A,o){
 const a=frame(A),dx=o.x-a.x,dz=o.z-a.z,[r,b]=a.ax,[w,l]=a.h,lx=dx*r[0]+dz*r[1],lz=dx*b[0]+dz*b[1],qx=clamp(lx,-w,w),qz=clamp(lz,-l,l);
 let nx=qx-lx,nz=qz-lz,d=Math.hypot(nx,nz),p;
 if(d>=o.r)return null;
 if(d>1e-6){nx/=d;nz/=d;p=o.r-d}
 else if(w-Math.abs(lx)<l-Math.abs(lz)){nx=lx>0?-1:1;nz=0;p=o.r+w-Math.abs(lx)}
 else{nx=0;nz=lz>0?-1:1;p=o.r+l-Math.abs(lz)}
 return{x:nx*r[0]+nz*b[0],z:nx*r[1]+nz*b[1],P:[{x:a.x+qx*r[0]+qz*b[0],z:a.z+qx*r[1]+qz*b[1],p}]}
}

// ---------- Импульс ----------
const wall={x:0,z:0,vx:0,vz:0,w:0,im:0,ii:0};
const push=(o,rx,rz,x,z)=>{o.vx+=x*o.im;o.vz+=z*o.im;o.w+=(rz*x-rx*z)*o.ii};
// Толкает A от B. bounce=false — без отскока. Возвращает скорость сближения.
function solve(A,B,c,mu,bounce=true){
 const{x:nx,z:nz}=c,tx=-nz,tz=nx;let first=0;
 const pts=c.P.map(p=>{
  const ax=p.x-A.x,az=p.z-A.z,bx=p.x-B.x,bz=p.z-B.z;
  const mass=(x,z)=>1/(A.im+B.im+A.ii*(az*x-ax*z)**2+B.ii*(bz*x-bx*z)**2);
  const speed=(x,z)=>(A.vx+A.w*az-B.vx-B.w*bz)*x+(A.vz-A.w*ax-B.vz+B.w*bx)*z;
  const v=-speed(nx,nz);first=Math.max(first,v);
  // Чем быстрее удар, тем больше мнётся кузов. Медленнее 1 м/с отскока нет, иначе машина дрожит у стены.
  return{mn:mass(nx,nz),mt:mass(tx,tz),speed,goal:bounce&&v>1?v*clamp(.3-.03*v,.1,.3):0,N:0,T:0,go(x,z){push(A,ax,az,x,z);push(B,bx,bz,-x,-z)}}
 });
 if(first>0)for(let i=0;i<8;i++)for(const p of pts){
  let j=clamp(p.T-p.mt*p.speed(tx,tz),-mu*p.N,mu*p.N)-p.T;p.T+=j;p.go(j*tx,j*tz);
  j=Math.max(0,p.N-p.mn*(p.speed(nx,nz)-p.goal))-p.N;p.N+=j;p.go(j*nx,j*nz)
 }
 return first
}
// Выталкивает A из препятствия: сдвигом и поворотом, не дальше limit метров за раз.
function part(A,B,c,limit){
 let x=0,z=0,w=0;
 for(let i=0;i<3;i++)for(const p of c.P){
  const rx=p.x-A.x,rz=p.z-A.z,rn=rz*c.x-rx*c.z,bn=(p.z-B.z)*c.x-(p.x-B.x)*c.z;
  const left=p.p-(x+w*rz)*c.x-(z-w*rx)*c.z;if(left<=0)continue;
  const j=left/(A.im+A.ii*rn*rn+B.im+B.ii*bn*bn);x+=j*c.x*A.im;z+=j*c.z*A.im;w+=j*rn*A.ii
 }
 const k=Math.min(1,limit/(Math.hypot(x,z)+2*Math.abs(w)+1e-9));A.x+=x*k;A.z+=z*k;A.yaw+=w*k
}

// ---------- Сдвинутое ----------
// Где через t секунд предмет, который толкнули: {x,z,yaw,vx,vz,spin,done}. Тормозит о снег ровно. r — запись о сдвиге из
// fragile.js. По этой формуле его двигают и картинка, и расчёт аварии, поэтому для обоих он в одном месте.
function glide(r,t){
 const T=r.way?2*r.way/r.v:0,k=T?clamp(1-t/T,0,1):0,e=1-k*k,dx=Math.cos(r.dir),dz=Math.sin(r.dir);
 return{x:r.x+dx*r.way*e,z:r.z+dz*r.way*e,yaw:r.yaw+r.turn*e,vx:dx*r.v*k,vz:dz*r.v*k,spin:T?r.turn*2*k/T:0,done:k===0}
}

// ---------- Край карты ----------
// Через валы и сугробы ездят, их высота и сопротивление — в terrain46() и snowForces() из game.js. Глубокий снег,
// из которого машину возвращает назад, остался только на краю мира.
const RIM=1226,DEEP=1.3;
function rim(x,z){const X=Math.abs(x),Z=Math.abs(z),p=Math.max(X,Z)-RIM;return p>0?{p,x:X>Z?-Math.sign(x):0,z:X>Z?0:-Math.sign(z)}:null}
// Рыхлый снег только отнимает скорость, наружу не выбрасывает. Глубже DEEP он как стена.
function plough(A,dt,edge){
 let hard=0,snow=0;const a=frame(A);
 for(let i=0;i<4;i++){
  const s=i&1?1:-1,t=i&2?1:-1,x=a.x+a.ax[0][0]*a.h[0]*s+a.ax[1][0]*a.h[1]*t,z=a.z+a.ax[0][1]*a.h[0]*s+a.ax[1][1]*a.h[1]*t,e=edge(x,z);
  if(!e)continue;
  const rx=x-A.x,rz=z-A.z,rn=rz*e.x-rx*e.z,vn=-(A.vx+A.w*rz)*e.x-(A.vz-A.w*rx)*e.z,fill=Math.min(1,e.p/.5);
  if(vn>0){
   snow=Math.max(snow,vn);
   const J=Math.min(fill*.54*(25000+400*vn*vn)*dt,vn/(A.im+A.ii*rn*rn));push(A,rx,rz,J*e.x,J*e.z)
  }
  // Борозда вдоль вала.
  const v=Math.hypot(A.vx,A.vz);if(v>.1){const k=Math.min(.5,fill*dt*(.4+.02*v)/v);A.vx-=A.vx*k;A.vz-=A.vz*k}
  if(e.p>DEEP){const c={x:e.x,z:e.z,P:[{x,z,p:e.p-DEEP}]};hard=Math.max(hard,solve(A,wall,c,.25,false));part(A,wall,c,.5)}
 }
 return{hard,snow}
}

// Один шаг машины car (x, z, yaw, v, side, spin). A — её кузов из body(), solids — препятствия рядом:
// {x,z,hw,hl,yaw} или {x,z,r}; rivals — чужие машины из track(); edge(x,z) — снег за дорогой, см. rim().
// Возвращает скорость удара о твёрдое, о снег и о машину, м/с.
function move(car,dt,A,solids,edge,rivals){
 const s=Math.sin(car.yaw),c=Math.cos(car.yaw);
 A.x=car.x;A.z=car.z;A.yaw=car.yaw;A.vx=c*car.side-s*car.v;A.vz=-c*car.v-s*car.side;A.w=car.spin;
 let hard=0,snow=0;
 if(edge){const e=plough(A,dt,edge);hard=e.hard;snow=e.snow}
 A.x+=A.vx*dt;A.z+=A.vz*dt;
 for(const B of rivals||[]){
  B.x+=B.vx*dt;B.z+=B.vz*dt;B.yaw+=B.w*dt;
  const hit=boxBox(A,B),deep=hit?Math.max(...hit.P.map(p=>p.p)):0;
  // Машины появились друг в друге или их свело задержкой связи: проезжают насквозь, пока не разойдутся.
  if(!hit){B.apart=true;continue}
  if(deep>.9)B.apart=false;
  if(!B.apart)continue;
  hard=Math.max(hard,solve(A,B,hit,.3));part(A,B,hit,1.5*dt)
 }
 const covered=(x,z)=>solids.some(o=>!o.r&&!o.yaw&&Math.abs(x-o.x)<o.hw&&Math.abs(z-o.z)<o.hl);
 // Несколько проходов, чтобы в углу одна стена не вталкивала машину в другую.
 for(let i=0;i<4;i++){
  let any=false;
  for(const o of solids){const hit=o.r?boxRound(A,o):boxBox(A,o,covered);if(hit){any=true;hard=Math.max(hard,solve(A,wall,hit,.4));part(A,wall,hit,.5)}}
  if(!any)break
 }
 const S=Math.sin(A.yaw),C=Math.cos(A.yaw);
 car.x=A.x;car.z=A.z;car.yaw=A.yaw;car.v=-S*A.vx-C*A.vz;car.side=C*A.vx-S*A.vz;car.spin=A.w;
 return{hard,snow}
}

// ---------- Очки ----------
// Рублей за метр пути в заносе: 11° — 3,5, 25° — 7, с 40 до 60° около 10, к 80° падает до 4,5.
const slideWorth=a=>a<=11||a>=82?0:.32*a*Math.cos(a/deg);
// Прямизна пути, 0,05…1. Круги дают почти 0, поворот дороги 1. Проверок две:
// отрезок к пройденной дуге за 6 с ловит вращение на пятачке, сумма поворотов за 15 с — широкие круги по площади.
function path(){
 let t=0,s=0,h=0,X=null,Z,way=null,marks=[];
 return(x,z,dt)=>{
  const d=X===null?0:Math.hypot(x-X,z-Z);if(d>3){marks=[];way=null}s+=d;X=x;Z=z;t+=dt;
  const l=marks[marks.length-1];
  if(!l||t-l.t>=.1){
   if(l&&s-l.s>.2){const q=Math.atan2(z-l.z,x-l.x);if(way!==null)h+=turnTo(q-way);way=q}
   marks.push({x,z,s,h,t});if(marks.length>150)marks.shift()
  }
  const m=marks[Math.max(0,marks.length-60)];
  return clamp((Math.hypot(x-m.x,z-m.z)/Math.max(40,s-m.s)-.25)/.35,.05,1)*clamp((5.2-Math.abs(h-marks[0].h))/1.6,.05,1)
 }
}

// ---------- Чужие машины ----------
// Задержка канала. Часы у игроков разные, поэтому путь меряется туда и обратно, а разброс — от самого быстрого пакета.
function lag(){
 let base=null,trip=null,heard=-1,at=0;
 return{
  // t — часы отправителя, echo — моё время из последнего пакета, что он получил, hold — сколько он ждал с ответом.
  read(now,t,echo,hold){
   const raw=now-t;base=base===null||raw<base||raw-base>1500?raw:base+(raw-base)*.01;
   if(t>heard||heard-t>1500){heard=t;at=now}
   const way=now-echo-hold;if(echo>=0&&way>=0&&way<3000)trip=trip===null||way<trip?way:trip+(way-trip)*.02;
   return clamp(raw-base+(trip||0)/2,0,1000)
  },
  echo:now=>heard<0?[-1,0]:[heard,Math.round(now-at)]
 }
}
// Чужая машина: put() принимает пакет, frame() двигает её каждый кадр. Объект сразу служит кузовом для move().
// Между пакетами она едет прямо, а крутится как крутилась: на снегу направление езды меняется медленно.
// Продлевать путь дугой хуже: на змейке при задержке 80 мс ошибка 0,53 м вместо 0,11 м.
// q — {x,z,yaw,v,side,spin}, at — когда это было по моим часам, live — сидит ли хозяин за рулём.
// o.lead — reel() из share.js: пока машину друга ведёт запись удара, путь берётся оттуда. o.pose — её поза в записи или null.
function track(i){
 const o=Object.assign(body(i),{apart:false,last:0,live:false,lead:null,pose:null}),{im,ii}=o;
 let q=null,led=false,at=0,ex=0,ez=0,ey=0,bx=0,bz=0,bw=0,kx=0,kz=0,kw=0,hold=-1e4;
 const guess=now=>{const t=clamp((now-at)/1000,0,.35);return{x:q.x+t*q.vx,z:q.z+t*q.vz,yaw:q.yaw+t*q.spin}};
 o.put=(next,when,live,now)=>{
  const old=q&&!led&&{...guess(now),vx:bx,vz:bz},s=Math.sin(next.yaw),c=Math.cos(next.yaw);q={...next,vx:c*next.side-s*next.v,vz:-c*next.v-s*next.side};at=when;o.last=now;o.live=live;o.im=live?im:0;o.ii=live?ii:0;if(led)return;
  const g=guess(now);
  if(old){ex+=old.x-g.x;ez+=old.z-g.z;ey=turnTo(ey+old.yaw-g.yaw)}
  if(!old||Math.hypot(ex,ez)>6){ex=ez=ey=kx=kz=kw=0;o.apart=false;Object.assign(o,g)}
  else if(kx||kz){
   // Удар уже виден в пакете: свою добавку к скорости убираем.
   const x=kx+old.vx-q.vx,z=kz+old.vz-q.vz;
   if(Math.hypot(x,z)<Math.hypot(kx,kz)){kx=x;kz=z}
  }
 };
 o.frame=(now,dt)=>{
  const x=o.vx-bx-kx,z=o.vz-bz-kz,w=o.w-bw-kw;
  // move() толкнул эту машину: четверть секунды верим удару, потом данным хозяина, даже если толкают дальше.
  if(Math.hypot(x,z)+Math.abs(w)>.05){if(now>hold+500)hold=now+250;if(now<hold){kx+=x;kz+=z;kw+=w}}
  const s=o.pose=o.lead?o.lead.pose(now):null;
  // Запись началась, сменилась или кончилась: к новому пути машина подходит плавно, с того места, где её видно.
  if(s?s.cut||!led:led){const g=s||guess(now);led=!!s;ex=o.x-g.x;ez=o.z-g.z;ey=turnTo(o.yaw-g.yaw);if(Math.hypot(ex,ez)>6){ex=ez=ey=kx=kz=kw=0;o.apart=false}}
  if(now<hold){ex+=kx*dt;ez+=kz*dt;ey+=kw*dt}else{const k=Math.exp(-dt*10);ex*=k;ez*=k;ey*=k;kx*=k;kz*=k;kw*=k}
  const g=s||guess(now),on=now-at<350;bx=s?s.vx:on?q.vx:0;bz=s?s.vz:on?q.vz:0;bw=s?s.w:on?q.spin:0;
  o.x=g.x+ex;o.z=g.z+ez;o.yaw=g.yaw+ey;o.vx=bx+kx;o.vz=bz+kz;o.w=bw+kw
 };
 return o
}
return{bodies,TRUCK,body,boxBox,boxRound,solve,part,glide,rim,move,slideWorth,path,lag,track}
})();
if(typeof module==='object')module.exports=carImpact;

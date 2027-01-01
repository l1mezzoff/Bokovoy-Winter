// Проверка ударов, очков и сети без браузера. Запуск из корня репозитория: node tools/check-impact.mjs
// Сеть проверяется на настоящих link(), receive() и networking() из game.js, вырезанных из файла.
import fs from 'node:fs';import {createRequire} from 'node:module';
const file=n=>new URL('../Bokovoy/'+n,import.meta.url),load=createRequire(import.meta.url),I=load('../Bokovoy/impact.js'),physics=load('../Bokovoy/drive.js'),game=fs.readFileSync(file('game.js'),'utf8');
const DT=1/120,deg=180/Math.PI,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),f=(v,n=1)=>v.toFixed(n);
let failed=0;const ok=(name,good,text)=>{if(!good)failed++;console.log((good?'  ок   ':'  БЕДА ')+name+': '+text)};
let seed=7;const rnd=()=>(seed=seed*16807%2147483647)/2147483647;
const fresh=o=>({x:0,z:0,yaw:0,v:0,side:0,spin:0,...o}),speed=a=>Math.hypot(a.v,a.side);
// Поворот за шаг, как в carForces(): направление езды в мире при нём не меняется.
const turn=(a,dt)=>{const d=a.spin*dt,v=a.v,s=a.side;a.v=v*Math.cos(d)-s*Math.sin(d);a.side=s*Math.cos(d)+v*Math.sin(d);a.yaw+=d};
const energy=(a,b)=>.5*(a.v**2+a.side**2)/b.im+.5*a.spin**2/b.ii,step=(a,b,solids,edge,rivals)=>{turn(a,DT);return I.move(a,DT,b,solids,edge,rivals)};
const depth=(b,solids)=>Math.max(0,...solids.map(o=>{const c=o.r?I.boxRound(b,o):I.boxBox(b,o);return c?Math.max(...c.P.map(p=>p.p)):0}));

console.log('Удары о стену');
const wall=[{x:-6,z:0,hw:5,hl:400}];
for(const [angle,kmh,lo,hi] of [[10,60,0,15],[20,60,0,35],[45,60,40,80],[90,60,85,100],[90,150,85,100]]){
 const q=angle/deg,v=kmh/3.6,a=fresh({x:-.9+2.25*Math.sin(q)+.89*Math.cos(q),yaw:q,v}),b=I.body(0);let deep=0,through=false;
 for(let t=0;t<1;t+=DT){step(a,b,wall);deep=Math.max(deep,depth(b,wall));through||=a.x<-1}
 const loss=100-speed(a)/v*100;ok(angle+'° на '+kmh+' км/ч',loss>=lo&&loss<=hi&&!through&&deep<.05,'потеря скорости за секунду '+f(loss)+' %, угол к стене '+f(a.yaw*deg)+'°')
}
{
 const a=fresh({x:.1,yaw:35/deg}),b=I.body(0);let shake=0,last=0,deep=0;
 for(let t=0;t<6;t+=DT){a.v+=3*DT;a.spin*=.98;step(a,b,wall);deep=Math.max(deep,depth(b,wall));if(t>3)shake=Math.max(shake,Math.abs(a.x-last));last=a.x}
 ok('газ в стену под 35°, 6 с',-a.z>20&&shake<.002&&deep<.01,'проехала '+f(-a.z)+' м, дрожь '+f(shake*1000,2)+' мм за шаг, глубже стены '+f(deep*1000,2)+' мм')
}
{
 const corner=[{x:-6,z:0,hw:5,hl:50},{x:0,z:-6,hw:50,hl:3}],a=fresh({x:.6,yaw:.5,v:8}),b=I.body(0);let shake=0,X=0,Z=0;
 for(let t=0;t<4;t+=DT){a.v+=4*DT;step(a,b,corner);if(t>3)shake=Math.max(shake,Math.hypot(a.x-X,a.z-Z));X=a.x;Z=a.z}
 const x=a.x,z=a.z;for(let t=0;t<2;t+=DT){a.v-=4*DT;a.spin*=.98;step(a,b,corner)}
 ok('газ в угол 4 с и назад',shake<.003&&Math.hypot(a.x-x,a.z-z)>4,'дрожь '+f(shake*1000,2)+' мм за шаг, отъехала на '+f(Math.hypot(a.x-x,a.z-z))+' м')
}
{
 // Дома вплотную: на стыке машина не должна спотыкаться.
 const row=Array.from({length:9},(_,i)=>({x:-6,z:-i*10,hw:5,hl:5})),a=fresh({x:-.1,z:3,yaw:3/deg,v:10}),b=I.body(0);let worst=0;
 for(let t=0;t<6;t+=DT){const v=speed(a);a.spin*=.98;a.v+=1*DT;step(a,b,row);worst=Math.max(worst,v-speed(a))}
 ok('вдоль ряда домов',worst<.6&&a.z<-45,'наибольшая потеря за шаг '+f(worst,2)+' м/с, проехала '+f(3-a.z)+' м')
}

console.log('20 000 случайных ударов');
{
 let grow=0,bad=0,stuck=0,most=0;
 for(let i=0;i<20000;i++){
  const truck=rnd()<.15,b=I.body(truck?5:Math.floor(rnd()*5)),a=fresh({x:(rnd()-.5)*16,z:(rnd()-.5)*16,yaw:rnd()*6.28,v:(rnd()-.3)*55,side:(rnd()-.5)*30,spin:(rnd()-.5)*8});
  const solids=Array.from({length:1+Math.floor(rnd()*4)},()=>rnd()<.3?{x:(rnd()-.5)*24,z:(rnd()-.5)*24,r:.15}:{x:(rnd()-.5)*24,z:(rnd()-.5)*24,hw:.07+rnd()*5,hl:.07+rnd()*5,yaw:rnd()<.3?rnd()*3:0});
  Object.assign(b,a);if(depth(b,solids)>0)continue;
  let e=energy(a,b);
  for(let k=0;k<90;k++){step(a,b,solids);const n=energy(a,b);if(n>e*1.0001+.5){grow++;most=Math.max(most,n/e)}e=n;if(!Object.values(a).every(Number.isFinite)){bad++;break}}
  // Газ назад или вперёд должен вытащить машину: хотя бы одна сторона свободна.
  if(depth(b,solids)>.12)stuck++
 }
 ok('энергия, NaN, застревания',!grow&&!bad&&stuck<10,'рост энергии '+grow+' раз'+(most?' (до ×'+f(most,3)+')':'')+', NaN '+bad+', осталось глубже 12 см '+stuck)
}

console.log('Дерево и край карты');
{
 for(const off of [0,.8]){const a=fresh({x:off,z:4,v:12}),b=I.body(0);let first=null;for(let t=0;t<.6;t+=DT){step(a,b,[{x:0,z:0,r:.15}]);if(!first&&Math.abs(a.v)<11.9)first={v:a.v,w:a.spin*deg}}
  ok('дерево, смещение '+off+' м',first&&Math.abs(first.v)<9,'скорость 12 → '+f(first.v)+' м/с, вращение '+f(first.w,0)+' °/с')}
 // Дальше 1226 м снег останавливает и поворачивает назад.
 for(const [angle,v,least] of [[10,15,.85],[20,15,.7],[45,15,.3],[90,10,0]]){
  const q=angle/deg,a=fresh({x:-1222,z:-300,yaw:q,v}),b=I.body(0);let far=0,out=0;
  for(let t=0;t<2;t+=DT){step(a,b,[],I.rim);far=Math.max(far,Math.abs(a.x));out=Math.max(out,Math.cos(a.yaw)*a.side-Math.sin(a.yaw)*a.v)}
  ok('край под '+angle+'° на '+v+' м/с',speed(a)>=v*least&&far<1230&&out<1.5,'осталось '+f(speed(a))+' м/с, повернуло на '+f(a.yaw*deg-angle,0)+'°, отскок '+f(out)+' м/с, центр не дальше '+f(far)+' м от середины карты')
 }
}

console.log('Очки: старая формула и новая на одном пути');
{
 // Ровный занос: скорость V, угол к скорости beta, путь — дуга радиуса R. Перед ним 7 с обычной езды.
 const pay=(R,V,beta,T,lead=7)=>{const way=I.path();let old=0,now=0,x=0,z=0,h=0;
  for(let t=-lead;t<T;t+=DT){if(t>=0)h+=V/R*DT;x-=Math.sin(h)*V*DT;z-=Math.cos(h)*V*DT;const s=way(x,z,DT);if(t<0)continue;
   if(beta>11&&beta<82&&V*Math.cos(beta/deg)>4)old+=DT*V*Math.cos(beta/deg)*beta*.32;now+=DT*V*I.slideWorth(beta)*s}return[old,now]};
 for(const [name,R,V,beta,T,lo,hi] of [['поворот R 60, 28°',60,14,28,6,.95,1.05],['поворот R 30, 35°',30,12,35,4,.9,1.05],['шпилька R 15, 45°',15,9,45,4.5,.75,1.05],['круг R 6 с места, 25°',6,9,25,10.5,0,.15],['круг R 10 минуту, 30°',10,10,30,60,0,.12],['круг R 16 минуту, 25°',16,8.5,25,60,0,.16]]){
  const [o,n]=pay(R,V,beta,T,/круг/.test(name)?0:7);ok(name,n>=o*lo&&n<=Math.max(o,1)*hi,'было '+f(o,0)+' ₽, стало '+f(n,0)+' ₽')
 }
}

console.log('Сеть: задержка 80 мс, разброс до 30 мс, каждый десятый пакет опаздывает ещё на 70 мс, 3 % теряется');
const names=['clamp','pi','carImpact','carPhysics','flatSix','models','jobs10','roll33','display','car','disposeCar','notice','gameMenu','$','performance','mcID','terrain46'];
const source='let saltRun=null,project=true,active=true,walking=false,editing13=false,notebook=false,shop=false,chain=0;\n'+game.slice(game.indexOf('let peer=null,links'),game.indexOf('const engineEnd='))+
 '\nreturn{state,guests,links,link,networking,receive,start(isHost,own){host=isHost;peer=own},live(on){active=on}}';
const queue=[];let time=0;
const later=(ms,go)=>queue.push({at:time+ms,go});
const wire=()=>{const a={open:true,bufferSize:0},b={open:true,bufferSize:0};
 for(const [from,to] of [[a,b],[b,a]]){from.on=(e,go)=>from['on_'+e]=go;from.close=()=>{};from.send=msg=>{if(rnd()<.03)return;const s=JSON.stringify(msg);later(80+rnd()*30+(rnd()<.1?70:0),()=>to.on_data(JSON.parse(s)))}}
 return[a,b]};
function player(isHost,car=0){
 const skew=rnd()*1e6,rate=1+(rnd()-.5)*1e-4,clock={now:()=>skew+time*rate},own={},state=fresh({steer:0});
 const cfg={color:'#f4f3ef',rim:0,lower:4,wing:0,kit:1,rimPaint:'',headColor:'#fff1d2',under:false,neon:'#25caff',right:0};
 const values=[clamp,Math.PI,I,physics,4,physics.CARS,{hidden:true},()=>{},()=>{},()=>({headlights:false,root:{position:{}}}),()=>{},()=>{},{net(){}},()=>null,clock,5,()=>0];
 const p=new Function('state','save','cfg','auto',...names,source)(state,{index:car},()=>cfg,{headlights:false},...values);
 p.start(isHost,own);p.clock=clock;p.own=own;p.body=I.body(car);return p
}
const join=(host,guest,id)=>{const [a,b]=wire();a.peer=id;b.peer='bok4-room';host.link(a,host.own);guest.link(b,guest.own);a.on_open();b.on_open();return[a,b]};
// Прежний приём: 18 мс между пакетами, потом догонка последней точки.
const chaser=(from)=>{const o={x:0,z:0,yaw:0,then:-99,go:null};o.get=q=>{if(time-o.then<18)return;o.then=time;o.go=q};o.frame=dt=>{if(!o.go)return;const k=1-Math.exp(-dt*13);o.x+=(o.go.x-o.x)*k;o.z+=(o.go.z-o.z)*k;o.yaw+=(o.go.yaw-o.yaw)*k};return o};
// Занос на снегу: направление езды поворачивает боковое ускорение до 4,5 м/с², а нос уходит внутрь поворота до 35°.
const slider=phase=>{let key=0,next=0,steer=0,beta=0,h=0;return(a,dt,t)=>{if(t>next){key=[-1,-.5,0,.6,1][Math.floor(rnd()*5)];next=t+.4+rnd()*2}
 steer+=clamp(key-steer,-dt*4,dt*4);const V=12+4*Math.sin(t*.5+phase),b=beta;beta+=(.6*steer-beta)*(1-Math.exp(-dt*3.5));const d=4.5*steer/V*dt;h+=d;
 a.steer=steer;a.yaw=h+beta;a.spin=(d+beta-b)/dt;a.v=V*Math.cos(beta);a.side=V*Math.sin(beta)}};
const run=(all,seconds,tick)=>{const end=time+seconds*1000,due=all.map(()=>time+rnd()*16);let n=0;
 while(time<end){time++;for(let i=queue.length;i--;)if(queue[i].at<=time){const [q]=queue.splice(i,1);q.go()}
  all.forEach((p,i)=>{if(time<due[i])return;due[i]+=1000/60;tick(p,i,1/60,n++)})}};
{
 const host=player(true),one=player(false,1),two=player(false,7),all=[host,one,two];join(host,one,'one');join(host,two,'two');
 const drive=all.map((_,i)=>slider(i*2)),err={},add=(k,v,w)=>{(err[k]??=[]).push([v,w])},was=chaser(),begin=time;let sent=0;
 run(all,60,(p,i,dt)=>{
  const a=p.state;for(let k=0;k<2;k++){drive[i](a,dt/2,time/1000);a.x+=dt/2*(-Math.sin(a.yaw)*a.v+Math.cos(a.yaw)*a.side);a.z+=dt/2*(-Math.cos(a.yaw)*a.v-Math.sin(a.yaw)*a.side)}
  // Прежний путь того же пакета: хозяин → первый гость.
  if(i===0&&time>sent){sent=time+50;const q={x:a.x,z:a.z,yaw:a.yaw};if(rnd()>.03)later(80+rnd()*30+(rnd()<.1?70:0),()=>was.get(q))}
  if(i===1)was.frame(dt);
  p.networking(p.clock.now(),dt);if(time-begin<5000)return;
  const see=(name,g,q)=>{if(g)add(name,Math.hypot(g.x-q.x,g.z-q.z),Math.abs(Math.atan2(Math.sin(g.yaw-q.yaw),Math.cos(g.yaw-q.yaw)))*deg)};
  if(i===1){see('раньше: хозяин у гостя',was,host.state);see('теперь: хозяин у гостя',p.guests.get('host'),host.state);see('теперь: второй гость через хозяина',p.guests.get('two'),two.state)}
  if(i===0)see('теперь: гость у хозяина',p.guests.get('one'),one.state)
 });
 for(const [name,list] of Object.entries(err)){const e=list.map(v=>v[0]).sort((a,b)=>a-b),mean=e.reduce((a,b)=>a+b,0)/e.length,yaw=list.reduce((a,b)=>a+b[1],0)/list.length;
  ok(name,/раньше/.test(name)||mean<.35,'средняя ошибка '+f(mean,2)+' м, 95 % — '+f(e[Math.floor(e.length*.95)],2)+' м, угол '+f(yaw)+'°')}
 // Чужие и испорченные пакеты.
 const before=JSON.stringify([...host.guests.keys()]),row=host.guests.get('one').data,c=[...host.links][0];let thrown=0;
 const hit=(...v)=>{const q=[...row];for(let k=0;k<v.length;k+=2)q[v[k]]=v[k+1];return[43,1,-1,0,[['x',1e8,0,q]]]};
 const junk=[null,5,'text',{},[],row.slice(0,16),[['host',row.slice(0,16)]],[43],[43,1,2,3,null],[43,1,2,3,[null,[1],{}]],[43,'1',2,3,[]],[43,NaN,0,0,[]],[42,1,2,3,[]],
  hit(0,1e9),hit(16,1e6),hit(17,-500),hit(18,99),hit(4,77),hit(19,2),hit(0,null),hit(2,'1'),[43,1,-1,0,[['x',1.5,0,row]]],[43,1,-1,0,[['x',5,-1e9,row]]],[43,1,-1,0,[['x',5,'0',row]]],[43,1,-1,0,Array(99).fill(['x',5,0,row])]];
 const x=host.guests.get('one').data[0];
 for(const m of junk)try{c.on_data(m)}catch(e){thrown++;console.log(e.message,JSON.stringify(m)?.slice(0,80))}
 ok('старые и испорченные пакеты',!thrown&&before===JSON.stringify([...host.guests.keys()])&&host.guests.get('one').data[0]===x,junk.length+' штук, ошибок '+thrown+', лишних машин нет')
}

console.log('Машина в машину по сети');
{
 const crash=(name,set,test,seconds=2.5)=>{
  queue.length=0;const host=player(true,0),one=player(false,3),all=[host,one];join(host,one,'one');
  Object.assign(host.state,set[0]);Object.assign(one.state,set[1]);let top=0,jump=0;const last=[{},{}];
  run(all,seconds,(p,i,dt)=>{const a=p.state;p.networking(p.clock.now(),dt);const rivals=[...p.guests.values()].map(g=>g.ride);
   for(let k=0;k<2;k++){turn(a,dt/2);I.move(a,dt/2,p.body,[],null,rivals)}
   top=Math.max(top,speed(a));jump=Math.max(jump,Math.hypot(a.x-(last[i].x??a.x),a.z-(last[i].z??a.z))-Math.max(speed(a),last[i].v||0)*dt);last[i]={x:a.x,z:a.z,v:speed(a)}});
  test(name,host.state,one.state,top,jump)};
 const out=(a,b,top,jump)=>'первая '+f(speed(a))+' м/с, вторая '+f(speed(b))+' м/с, наибольшая '+f(top)+' м/с, рывок '+f(jump*100)+' см';
 crash('сзади 14 против 6 м/с',[{z:12,v:14},{z:0,v:6}],(n,a,b,top,jump)=>ok(n,a.v<12.5&&a.v>7&&b.v>8.5&&b.v<14&&top<14.5&&jump<.06,out(a,b,top,jump)));
 crash('лоб в лоб по 15 м/с',[{z:25,v:15},{z:-25,v:15,yaw:Math.PI}],(n,a,b,top,jump)=>ok(n,speed(a)<5&&speed(b)<9&&top<15.5&&jump<.06,out(a,b,top,jump)));
 crash('в бок 12 м/с',[{z:15,v:12},{z:0,yaw:Math.PI/2}],(n,a,b,top,jump)=>ok(n,speed(a)<10&&speed(b)>1&&top<13&&jump<.06,out(a,b,top,jump)));
 crash('появились в одной точке, стоят',[{},{x:.2,z:.3}],(n,a,b,top,jump)=>ok(n,top<.01&&jump<.001,out(a,b,top,jump)));
 crash('появились в одной точке, одна уехала',[{v:5},{}],(n,a,b,top,jump)=>ok(n,Math.abs(a.v-5)<.01&&speed(b)<.01&&jump<.001,out(a,b,top,jump)))
}
console.log(failed?'\nНе прошло: '+failed:'\nВсё прошло');process.exit(failed?1:0);

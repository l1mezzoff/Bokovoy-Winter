// Сбитое одинаково у всех друзей. node tools/check-fallen.mjs, полторы минуты: расчёт в Node.js и три игры в скрытых окнах, связанные
// через этот же компьютер, без серверов. С ключом --calc — только расчёт, десять секунд. С ключом --shots=папка кладёт туда снимки окон.
// Ожидания — из плана аварий и docs/решения-аварии.md, а не из кода.
import {createRequire} from 'node:module';
const need=createRequire(import.meta.url),C=need('../Bokovoy/crash.js'),I=need('../Bokovoy/impact.js'),F=need('../Bokovoy/fragile.js');
import {lobby,relay} from './room.mjs';import {open} from './game.mjs';
let bad=0;const ok=(name,good,text='')=>{if(!good)bad++;console.log((good?'  да  ':'  НЕТ ')+name.padEnd(70)+' '+text);return good};
let seed=11;const rnd=(a=0,b=1)=>a+(b-a)*((seed=seed*16807%2147483647)/2147483647),any=l=>l[Math.floor(rnd(0,l.length))],same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),wire=o=>JSON.parse(JSON.stringify(o));

// ---------- Посёлок ----------
// У каждого игрока свой, но построен одинаково: предметы всех видов рядами через 40 м, по ROWS каждого вида.
const ROWS=6,STEP=40,THINGS=[['marker',{r:.06,top:1.15}],['cone',{r:.24,top:.7}],['bin',{r:.22,top:.7}],['tyre',{r:.33,top:.8}],['sign',{r:.06,top:2.8}],['tree10',{r:.035,top:4,kind:'tree'}],['tree15',{r:.06,top:6,kind:'tree'}],['tree20',{r:.09,top:9,kind:'tree'}],
 ['lamp',{r:.15,top:7.6}],['line',{r:.13,top:8.8}],['fence',{hw:1.6,hl:.1,top:1.1,kind:'wall'},4],['board',{hw:1,hl:.08,top:1.1,kind:'wall'},3],['bench',{hw:.9,hl:.25,top:.8,kind:'wall'},5],['logs',{hw:1,hl:.4,top:1,kind:'wall'},6],['snowman',{r:.45,top:1.6},3],['rack',{hw:.9,hl:.05,top:1.4,kind:'wall'}],['snowcar',{hw:.9,hl:2.2,top:1.5,kind:'car'},6]];
const KIND=Object.fromEntries(THINGS.map(([k],i)=>[k,i])),spotOf=(kind,row)=>({x:(KIND[kind]-8)*STEP,z:(row-ROWS/2)*STEP});
// more — ещё твёрдое, стены. Мир рассказывает о себе: list — всё твёрдое, eyes — видит ли этот игрок место, car — где его машина.
function town(room,more=[]){
 const list=more.map(o=>({...o})),near=(x,z,r)=>list.filter(o=>Math.hypot(o.x-x,o.z-z)<r+(o.r||Math.hypot(o.hw,o.hl)));let last=100;
 const w=F.world({
  number:o=>Object.assign(o,{kind:o.kind||'post',id:++last}),stand:o=>list.push(o),take(o){const i=list.indexOf(o);if(i>=0)list.splice(i,1);return()=>list.push(o)},park:o=>list.push(o),
  near,height:()=>0,mound:()=>0,seen:(x,z,top)=>w.eyes?.(x,z,top)??false,moved(){},busy:o=>!!w.car&&Math.hypot(w.car.x-o.x,w.car.z-o.z)<3,may:room.may
 });
 for(let row=0;row<ROWS;row++)for(const [kind,o,bits=0] of THINGS){const solid={...spotOf(kind,row),yaw:row*.5,...o},item=w.add(kind,solid,()=>{for(let k=0;k<bits;k++)w.piece()});if(kind==='line')item.hang=[[solid.x+36,8.8,solid.z,36.3],[solid.x-36,8.8,solid.z,36.3]]}
 w.start();return Object.assign(w,{list,near})
}
const ids=new Map();{const w=town({});for(const [id,o] of w.items)ids.set(o.kind+Math.round(o.z/STEP+ROWS/2),id)}
// Посадить игрока за руль: едет от места в back метрах до предмета под углом yaw, off — сдвиг вбок, slip — занос.
function aim(p,{kind,row,kmh,yaw=0,off=0,slip=0,back=6}){
 const q=spotOf(kind,row),V=kmh/3.6,s=Math.sin(yaw),c=Math.cos(yaw),{c:own}=p;C.mend(own);
 Object.assign(p.state,{x:q.x+s*back+c*off,z:q.z+c*back-s*off,yaw:yaw+slip,v:V*Math.cos(slip),side:V*Math.sin(slip),spin:0});
 p.ride={c:own,m:C.motion(),W:C.world({solids:p.world.near})};p.drive(p.ride.m)
}
// Кадр игры: езда с ударами, письма, падение сбитого. Порядок тот же, что в animate().
const tick=(p,i,dt)=>{
 const now=p.clock.now(),w=p.world,a=p.state;
 if(p.ride)for(let e=0;e<2;e++){const {c,m,W}=p.ride,r=C.move(c,m,a,dt/2,W);for(const h of r.hits)if(h.broke)w.knock(h,a,now,p.body);else w.lean(h,a,now);for(const q of r.tow)w.sync(q.id,q.sec,now)}
 p.networking(now,dt);w.frame(now)
};
// То же, но о каждом вернувшемся предмете зовёт say(игрок, номер): у гостя он встаёт между кадрами, когда пришло письмо.
const returns=say=>(p,i,dt)=>{const was=p.lay||[...p.world.down.keys()];tick(p,i,dt);p.lay=[...p.world.down.keys()];const now=new Set(p.lay);for(const k of was)if(!now.has(k))say(p,k)};
const stop=p=>{p.ride=null;Object.assign(p.state,{v:0,side:0,spin:0});p.drive(C.motion())};
// Что стоит и что лежит в мире игрока: по чужому миру должно выйти то же самое.
const firm=p=>p.world.list.map(o=>[o.id,...[o.x,o.z,o.yaw||0].map(v=>Math.round(v*1e3))]).sort((a,b)=>a[0]-b[0]),fallen=p=>[...p.world.down.keys()].sort((a,b)=>a-b).map(id=>p.world.letter(id).data),age=(p,id)=>p.clock.now()-p.world.down.get(id).at;
const alike=all=>all.every(p=>same(firm(p),firm(all[0]))&&same(fallen(p),fallen(all[0]))),differ=all=>{const q=all.slice(1).map(p=>firm(p).filter((o,i)=>!same(o,firm(all[0])[i]))[0]).find(Boolean),W=firm(all[0]).find(o=>o[0]===q?.[0]),hard=q?"твёрдое "+JSON.stringify(q)+" вместо "+JSON.stringify(W)+" ":"";const a=new Map(fallen(all[0]).map(d=>[d[0],d]));return all.slice(1).flatMap((p,k)=>{const b=new Map(fallen(p).map(d=>[d[0],d]));return[...new Set([...a.keys(),...b.keys()])].filter(id=>!same(a.get(id),b.get(id))).map(id=>p.world.items.get(id).kind+' у '+(k+1)+': '+JSON.stringify(a.get(id))+' и '+JSON.stringify(b.get(id)))}).slice(0,2).concat(hard||[]).join(" | ")};
// Комната: хозяин и n гостей, все по разным углам.
function party(n,more){
 const L=lobby(rnd),build=room=>town(room,more),all=[],join=(name,i=0)=>{const p=L.player(!all.length,i,build);p.name=name;if(all.length)p.wire=L.join(all[0],p,name);all.push(p);return p};
 // Ушёл: у него комнаты больше нет, остальные видят, что связь закрыта.
 const part=p=>{for(const q of p===all[0]?all.slice(1):[p]){const [a,b]=q.wire;for(const [who,c,name] of [[all[0],a],[q,b]]){c.open=false;if(who!==p){c.on_close();who.links.delete(c)}}}p.leave();all.splice(all.indexOf(p),1)};
 join('host');for(let k=0;k<n;k++)join('гость'+k,k);all.forEach((p,i)=>Object.assign(p.state,{x:-600+i*400,z:900}));
 const run=(sec,on=all)=>L.run(on,sec,tick);run(1);return{L,all,host:all[0],join,part,run}
}

console.log('Письмо о сбитом');
{
 // Настоящие удары: все виды, скорости и углы. Запись должна пройти проверку и не измениться в пути.
 let n=0,wrong='',long=0;const forms=new Set();
 for(const [kind] of THINGS)for(let k=0;k<70;k++){
  const w=town({}),i=Math.floor(rnd(0,9)),q=spotOf(kind,2),a={x:0,z:0,v:0,side:0,spin:0,yaw:0,steer:0},kmh=rnd(10,k%5?130:280),yaw=rnd(-3,3),slip=k%2?rnd(-1.4,1.4):0,off=rnd(-1,1),s=Math.sin(yaw),c=Math.cos(yaw),car=C.car(i),m=C.motion(),W=C.world({solids:w.near});
  const check=r=>{if(!r)return;n++;const d=F.pack(r),back=F.unpack(wire(d));forms.add(d.length);long=Math.max(long,JSON.stringify(d).length);if(!back||!same(F.pack(back),d)||!w.heed(d,0,0)&&!same(w.letter(r.id).data,d))wrong||=kind+' '+JSON.stringify(r)};
  // Лавку сначала сдвигаем, потом бьём ещё раз, уже на новом месте.
  for(let t=0;t<(kind==='bench'?4:1.5);t+=1/120){
   if(!t||Math.abs(t-2)<.004){const o=w.items.get(ids.get(kind+2)).spot||q,V=(t?90:kind==='bench'&&k%2?25:kmh)/3.6;Object.assign(a,{x:o.x+s*6+c*off,z:o.z+c*6-s*off,yaw:yaw+slip,v:V*Math.cos(slip),side:V*Math.sin(slip),spin:0})}
   const r=C.move(car,m,a,1/120,W);for(const h of r.hits)check(h.broke?w.knock(h,a,t*1e3,I.bodies[i]):w.lean(h,a,t*1e3));for(const q of r.tow)w.sync(q.id,q.sec,t*1e3);w.frame(t*1e3)
  }
  // И тот же предмет, каким его узнал бы друг.
  const his=town({});for(const r of w.down.values()){const d=w.letter(r.id).data;if(!his.heed(wire(d),0,9e4)||!same(his.letter(r.id).data,d))wrong||='у друга '+kind+' '+JSON.stringify(d)}
 }
 ok('любая настоящая запись проходит проверку и доходит такой же',!wrong&&n>900&&forms.size===5,wrong||n+' ударов, видов письма '+forms.size+', самое длинное письмо '+long+' знаков')
}

console.log('\nСбил один — нет ни у кого');
{
 const {all,host,join,run}=party(2),[,one,two]=all;
 const fell=(p,kind,row,how={})=>{aim(p,{kind,row,kmh:70,...how});run(1.2);stop(p)},gone=(kind,row)=>all.every(p=>!p.world.list.includes(p.world.items.get(ids.get(kind+row)).solid));
 ok('сначала у всех одно и то же',alike(all)&&!fallen(host).length);
 fell(host,'tree10',0);ok('хозяин сбил дерево: твёрдого нет у обоих гостей',gone('tree10',0)&&alike(all),differ(all));
 fell(one,'sign',0);fell(two,'fence',0);ok('гости сбили знак и забор: нет ни у хозяина, ни друг у друга',gone('sign',0)&&gone('fence',0)&&alike(all),differ(all));
 for(const [kind] of THINGS){fell(any(all),kind,1);fell(any(all),kind,2,{kmh:35,yaw:rnd(-3,3),off:rnd(-.6,.6)})}run(1);
 const n=fallen(host).length;ok('любой вид предмета, быстро и медленно',n>=THINGS.length*1.6&&alike(all),n+' сбито. '+differ(all));
 const late=ids.get('snowcar1');ok('упало у всех в один миг',[...host.world.down.keys()].every(id=>all.every(p=>Math.abs(age(p,id)-age(host,id))<120)),'разница до '+Math.max(...[...host.world.down.keys()].flatMap(id=>all.map(p=>Math.abs(age(p,id)-age(host,id))))).toFixed(0)+' мс');
 // Новичок.
 const guest=join('поздний',3);run(1.5);ok('зашедший позже видит то же, что остальные',alike(all)&&fallen(guest).length===n,differ(all));
 ok('и у него это давно лежит',Math.abs(age(guest,late)-age(host,late))<120&&[...guest.world.down.keys()].every(id=>guest.world.items.get(id).still));
 fell(guest,'logs',3);ok('и то, что сбил он, видно всем',gone('logs',3)&&alike(all))
}

{
 // Падение каждого высокого надо посчитать, а зашедшему они достаются разом.
 const {host,all,join,run}=party(1),tall=[...host.world.items].filter(([,o])=>['tree15','tree20','line','lamp'].includes(o.kind)).map(([id])=>[id,1,id%6*1e3,0,20000,0]);for(const d of tall)host.world.strike(d,host.clock.now()-6e4,host.clock.now());
 run(1);const late=join('поздний');run(1);ok('сбитого много: новичок получил всё',fallen(late).length===tall.length&&alike(all),tall.length+' предметов');
 const w=town({}),busy=[];for(const d of tall)w.heed(d,0,6e4);const empty=tall.every(([id])=>!w.list.includes(w.items.get(id).solid));
 const lies=()=>tall.filter(([id])=>w.items.get(id).still).length;for(let t=0;t<60;t++){const was=lies();w.frame(6e4+t*16);if(lies()>was)busy.push(lies()-was)}
 ok('твёрдое пропало сразу, а ложится оно не за один кадр',empty&&busy.length>2&&lies()===tall.length,'по кадрам: '+busy.join(', '))
}

console.log('\nДвое сбили одно и то же');
{
 // Каждый раз два-три игрока бьют один предмет с разных сторон, с разницей до трети секунды: письма их встречаются в пути.
 const fight=(kinds,tries,how)=>{
  let n=0,both=0,wrong='';const jumps=[];
  for(let t=0;t<tries;t++){
   const {all,run}=party(t%4===3?3:2);
   for(let row=0;row<ROWS;row++){
    const kind=any(kinds),crew=all.filter(()=>rnd()<.75).concat(all).slice(0,t%3?2:3),id=ids.get(kind+row),hit=new Set();
    crew.forEach((p,k)=>{aim(p,{kind,row,yaw:k*2.1+rnd(-.5,.5),off:rnd(-.5,.5),kmh:rnd(...how),back:6});const V=p.state.v;p.state.x+=Math.sin(p.state.yaw)*V*rnd(0,.15);p.state.z+=Math.cos(p.state.yaw)*V*rnd(0,.15);const {knock}=p.world;p.world.knock=(h,...a)=>{const r=knock(h,...a);if(r&&h.id===id)hit.add(p.name);return r}});
    run(2.5);crew.forEach(stop);run(1);
    // Сравниваем, когда всё доехало: на ходу у каждого свой миг.
    for(let k=0;k<9&&all.some(p=>[...p.world.down.keys()].some(id=>!p.world.items.get(id).still));k++)run(1);
    n++;if(hit.size>1)both++;
    if(!alike(all))wrong||=kind+': '+differ(all);
    for(const p of all)if(p.world.down.has(id))jumps.push(Math.abs(age(p,id)-age(all[0],id)))
   }
  }
  return{n,both,wrong,late:Math.max(0,...jumps)}
 };
 const small=fight(['marker','sign','tree10','tree15','tree20','fence','logs','lamp','line','rack','snowman'],14,[30,110]);
 ok('дерево, знак, забор, фонарь: итог у всех один',!small.wrong&&small.both>small.n*.4,small.n+' раз, сбили сразу двое или трое — '+small.both+'. '+small.wrong);
 const bent=fight(['lamp'],9,[25,75]);ok('один согнул фонарь, другой свалил: итог один',!bent.wrong&&bent.both>3,bent.n+' раз, вдвоём '+bent.both+'. '+bent.wrong);
 const slid=fight(['bench','snowcar'],14,[15,70]);ok('лавку и машину под снегом толкают вдвоём: стоит у всех на одном месте',!slid.wrong&&slid.both>slid.n*.4,slid.n+' раз, вдвоём '+slid.both+'. '+slid.wrong)
}

console.log('\nВозвращается у всех сразу и не на глазах');
{
 const {L,all,host,join,run}=party(2),[,one,two]=all,id=(k,row)=>ids.get(k+row),down=(p,...a)=>p.world.down.has(id(...a)),look=(p,...list)=>p.world.eyes=(x,z)=>list.some(([k,row])=>{const q=spotOf(k,row);return Math.hypot(x-q.x,z-q.z)<20});
 const fell=(p,kind,row,how={})=>{aim(p,{kind,row,kmh:60,...how});run(1.5);stop(p)};
 fell(one,'sign',0);fell(two,'tree15',0);fell(host,'fence',0);fell(one,'snowcar',0);fell(two,'lamp',0,{kmh:80});fell(host,'bench',0,{kmh:25});
 // На каждый предмет смотрит кто-нибудь один, на машину под снегом — никто.
 look(host,['sign',0]);look(one,['tree15',0],['fence',0]);look(two,['lamp',0],['bench',0]);
 L.skip(280);run(8);ok('пять минут не прошло — лежит',fallen(host).length===6&&alike(all));
 const back=new Map(),watch=sec=>L.run(all,sec,returns((p,k)=>back.set(k,[...back.get(k)||[],L.time])));
 watch(20);ok('чего не видит никто — стоит на месте у всех',all.every(p=>!down(p,'snowcar',0))&&alike(all));
 ok('на что смотрит хоть кто-то один — лежит у всех',fallen(host).length===5,fallen(host).length+' из 5');
 for(const p of all)look(p);watch(4);ok('отвернулись — вернулось всё',all.every(p=>!p.world.down.size)&&alike(all));
 const apart=Math.max(...[...back.values()].map(l=>l.length===3?Math.max(...l)-Math.min(...l):1e9));ok('у всех в один миг',apart<250,'разница до '+apart+' мс');
 fell(two,'sign',0);ok('и его снова можно сбить',all.every(p=>down(p,'sign',0))&&alike(all));
 const late=join('поздний',2);run(1);ok('новичок знает только о том, что лежит',alike(all)&&fallen(late).length===1);
 // Гость замолчал: неизвестно, куда он уехал.
 L.skip(296);run(1);const rest=all.filter(p=>p!==two);L.run(rest,4.5,tick);const silent=rest.every(p=>down(p,'sign',0));L.run(rest,6,tick);
 ok('связь с гостем пропала — ждём, пока он не выйдет из комнаты',silent&&rest.every(p=>!down(p,'sign',0)));run(1);ok('ожил — у него то же самое',alike(all))
}
{
 // Все крутят камеры: видно на 50° в каждую сторону. Игра спрашивает с запасом, поэтому к мигу возврата место всё ещё не видно.
 const {L,all,run}=party(3);let seen=0,n=0,far=0;
 for(let round=0;round<4;round++){
  for(let row=0;row<ROWS;row++)for(const kind of ['marker','sign','tree10','tree20','rack'])all[row%4].world.strike([ids.get(kind+row),1,0,0,5000,['tree10','rack'].includes(kind)?1200:0],all[row%4].clock.now(),all[row%4].clock.now());
  all.forEach((p,k)=>{const x=rnd(-150,150),z=rnd(-120,120),turn=rnd(.3,2.5)*(k%2?1:-1);let yaw=rnd(-3,3);p.yaw=dt=>yaw+=turn*dt;const see=wide=>(X,Z)=>Math.hypot(X-x,Z-z)<30||Math.abs(Math.atan2(Math.sin(Math.atan2(Z-z,X-x)-yaw),Math.cos(Math.atan2(Z-z,X-x)-yaw)))<wide/57.3;p.world.eyes=see(70);p.sees=see(50)});
  run(1);L.skip(298);
  const go=returns((p,k)=>{n++;const o=p.world.items.get(k);if(p.sees(o.x,o.z))seen++});L.run(all,12,(p,i,dt)=>{p.yaw(dt);go(p,i,dt)});
  all.forEach(p=>p.world.eyes=null);run(3);if(!alike(all)||fallen(all[0]).length)far++
 }
 ok('камеры крутятся, а предметы встают только за спиной',n>100&&!seen&&!far,n+' возвратов, на глазах '+seen)
}

console.log('\nВошёл, вышел');
{
 const {L,all,host,join,part,run}=party(3),[,one,two,three]=all,id=(k,row)=>ids.get(k+row),fell=(p,kind,row,how={})=>{aim(p,{kind,row,kmh:60,...how});run(1.5);stop(p)};
 fell(one,'sign',0);fell(one,'snowcar',0);fell(two,'fence',0);const n=fallen(host).length;
 part(one);run(1);ok('кто сбил, ушёл — сбитое лежит',n>=3&&fallen(host).length===n&&alike(all)&&alike([host,one]));
 const late=join('поздний',1);run(1);ok('и новичок его видит',fallen(late).length===n&&alike(all));
 // Ушедший катается один, сбивает ещё, и возвращается.
 const alone=(p,sec)=>L.run([p],sec,tick);aim(one,{kind:'tree10',row:3,kmh:60});alone(one,1.5);aim(one,{kind:'marker',row:3,kmh:60});alone(one,1.5);stop(one);
 const q=spotOf('marker',3);Object.assign(one.state,{x:q.x,z:q.z});one.world.car=one.state;
 ok('один сбивает только у себя',one.world.down.has(id('tree10',3))&&!host.world.down.has(id('tree10',3)));
 one.start(false,one.own);one.wire=L.join(host,one,'снова');all.push(one);run(1.5);
 ok('вошёл в комнату — у него мир хозяина',!one.world.down.has(id('tree10',3))&&alike(all),differ(all));
 ok('а на чём стоит его машина, сбито у всех',all.every(p=>p.world.down.has(id('marker',3))));
 // Ушёл хозяин.
 const left=fallen(host);part(host);L.run(all,2,tick);ok('хозяин вышел — у каждого всё осталось, как было',all.every(p=>same(fallen(p),left))&&alike(all));
 L.skip(300);L.run(all,2,tick);ok('и дальше возвращается само',all.every(p=>!p.world.down.size)&&alike(all));
 aim(two,{kind:'sign',row:4,kmh:60});L.run(all,1.5,tick);ok('и сбивается тоже',two.world.down.size===1&&!three.world.down.size);
 // Он же открывает свою комнату: сбитое до неё видят все, кто вошёл.
 stop(two);two.leave();two.start(true,two.own);three.leave();three.start(false,three.own);L.join(two,three,'гость');L.run([two,three],1.5,tick);ok('сбитое до открытия комнаты видят вошедшие',fallen(three).length===1&&alike([two,three]))
}

console.log('\nИспорченное и лишнее');
{
 const {L,all,host,join,run}=party(2),[,one,two]=all,V=host.NET43,id=(k,row=0)=>ids.get(k+row);
 aim(one,{kind:'sign',row:5,kmh:60});run(1.5);stop(one);const was=all.map(p=>JSON.stringify([firm(p),fallen(p)])),good=F.pack({id:id('tree15'),k:1,dir:1,way:0,v:12,bend:0}),put=(k,v)=>{const d=[...good];d[k]=v;return d};
 const junk=[undefined,null,5,'',{},[],[null],['1'],[0],[-5],[1.5],[1e9],[999999,...good.slice(1)],[3,...good.slice(1)],good.slice(0,-1),[...good,5],[...good,...Array(2000).fill(1)],put(1,0),put(1,-1),put(1,1e7),put(1,'1'),put(2,9e9),put(2,NaN),put(2,null),put(3,-5),put(3,4000),put(3,1e9),put(4,0),put(4,-5e3),put(4,1e9),put(5,-500),put(5,9000),
  // Такого с этим предметом не бывает.
  [id('tree15'),1,0,0,5000,0,0,0,0,0],[id('tree10'),1,0,0,5000,0],[id('sign'),1,0,0,5000,0,0,1000],[id('fence'),1,0,500,5000,0],[id('fence'),1,0,0,5000,900],[id('snowcar'),1,0,500,5000,0],[id('snowcar'),1,0,500,5000,0,0,0,0,0],[id('bench'),1,0,500,5000,0,0,0,0,0,0,0,0],[id('bench'),1,0,500,5000,0,0,2e6,0,0],[id('bench'),1,0,500,5000,0,0,500,-5e6,0],[id('line'),1,0,0,5000,300],[id('marker'),1,0,500,5000,-1000],[id('rack'),1,0,0,5000,0]];
 let thrown='';const send=(c,...m)=>{try{c.on_data(m);c.on_data(wire(m))}catch(e){thrown||=e.message+' '+JSON.stringify(m).slice(0,90)}};
 for(const d of junk)for(const [c,who] of [[one.wire[0],'host'],[two.wire[1],'host'],[two.wire[1],'гость0']])send(c,V,1,'fell',who,1e6,0,d);
 send(one.wire[0],V,1,'fell','x',1e6,0,put(1,5000));
 for(const [t,who,n,age] of [[NaN,'host',1,0],[1,'гость0',1,0],[1,5,1,0],[1,'host',-1,0],[1,'host','1',0],[1,'host',1,-5],[1,'host',1,1e9]])send(two.wire[1],V,t,'fell',who,n,age,good);
 for(const d of [null,{},['а'],[1.5],[-1],Array(5000).fill(3),'1,2'])send(one.wire[0],V,1,'clear','x',1e6,0,d);
 run(.1);ok('испорченное отброшено, ошибок нет',!thrown&&all.every((p,i)=>JSON.stringify([firm(p),fallen(p)])===was[i]),thrown||junk.length+' видов порчи');run(1);ok('и после этого у всех одно и то же',alike(all));
 // Заваливает письмами о каждом предмете, по многу раз.
 const from=L.sent.length;for(let r=0;r<3;r++)for(const [k,o] of host.world.items)if(['marker','cone','sign'].includes(o.kind))send(one.wire[0],V,1,'fell','x',1e6+r,0,[k,1,r*100,500,9000,0]);run(2);
 ok('сбитого не больше, чем предметов',fallen(host).length===3*ROWS&&alike(all));const late=join('поздний',1);run(1.5);ok('и новичку это всё доходит',alike(all)&&fallen(late).length===3*ROWS);
 const letters=()=>L.sent.filter(m=>m.text.split(',',3)[2]==='"fell"'),n=letters().length;run(5);ok('пока ничего не меняется, писем нет',letters().length===n);
 aim(two,{kind:'logs',row:3,kmh:60});run(1.5);stop(two);run(1);ok('один сбитый предмет — одно письмо хозяину и по одному гостям',letters().length-n===1+3,letters().length-n+' писем, '+letters().slice(n).reduce((a,m)=>a+m.text.length,0)+' знаков')
}

// ---------- Настоящие игры ----------
// Предмет вида kind с ровным свободным подъездом и пустотой за ним: откуда ехать и под каким углом. both — чтобы и с другой стороны.
const way=(kind,both)=>{
 for(const o of fragile20.items.values()){
  if(o.kind!==kind||fragile20.down.has(o.solid.id)||used.has(o.solid.id)||Math.hypot(o.x-state.x,o.z-state.z)>700)continue;const own=q=>q===o.solid||o.solid.row&&q.row===o.solid.row;
  for(let k=0;k<32;k++){
   const yaw=k*Math.PI/16,s=Math.sin(yaw),c=Math.cos(yaw);let free=!o.solid.hw||Math.abs(Math.cos(yaw-(o.solid.yaw||0)-(o.solid.hw>o.solid.hl?0:Math.PI/2)))>.9;
   for(let d=both?-9:-3;d<=9&&free;d+=.6){const X=o.x+s*d,Z=o.z+c*d;if(solidsNear(X,Z,1.3).some(q=>!own(q))||isShopPoint(X,Z)||heaps22.top(X,Z)||Math.abs(terrain46(X,Z)-terrain46(o.x,o.z))>.35)free=false}
   if(free){used.add(o.solid.id);return{id:o.solid.id,x:o.x,z:o.z,yaw}}
  }
 }
};
if(!process.argv.includes('--calc')){
 console.log('\nТри настоящие игры');
 const shots=process.argv.find(a=>a.startsWith('--shots='))?.slice(8),net=await relay(),games=[],opened=[];let a,b,c;
 const until=(g,test,sec=10)=>g.run((test,sec)=>new Promise(ok=>{const t=performance.now(),f=()=>eval(test)?ok((performance.now()-t)/1000):performance.now()-t>sec*1000?ok(null):setTimeout(f,30);f()}),test,sec,{limit:sec+30});
 // Всё, что игра знает о сбитом. firm — что с твёрдым не так: сбитое ещё стоит или согнутый фонарь уже пропал. spots — где сдвинутое, сантиметры.
 const world=g=>g.run(()=>{const down=[...fragile20.down.keys()].sort((a,b)=>a-b),list=new Set([...obstacles,...village.walls,...[...hardGrid.values()].flatMap(s=>[...s])]);return{down:down.map(id=>fragile20.letter(id).data),firm:down.filter(id=>list.has(fragile20.items.get(id).solid)!==(!!fragile.KINDS[fragile20.items.get(id).kind].lean&&fragile20.down.get(id).bend>0)),spots:down.filter(id=>fragile20.items.get(id).spot).map(id=>{const s=fragile20.items.get(id).spot;return[id,list.has(s),...[s.x,s.z,s.yaw].map(v=>Math.round(v*100))]}),lies:down.every(id=>fragile20.items.get(id).still)}});
 const twins=async(all=games)=>{const l=await Promise.all(all.map(world));what=l.map(w=>w.down.length).join(', ')+' лежит';return l.every(w=>same(w,l[0]))&&l[0].lies};let what='';
 // Картинка: где середина каждого сбитого предмета и каждой его части. Возвращает, на сколько метров самое несхожее расходится вбок и по
 // высоте. Снег под ними у каждого свой — кто где ездил, — поэтому высота совпадает не до миллиметра.
 const apart=async(all=games)=>{
  const l=await Promise.all(all.map(g=>g.run(()=>[...fragile20.down.keys()].sort((a,b)=>a-b).map(id=>{const o=fragile20.items.get(id),v=V(),mid=list=>{let x=0,y=0,z=0,n=0;for(const {mesh,from=0,count=mesh.geometry.attributes.position.count} of list){const p=mesh.geometry.attributes.position;mesh.updateWorldMatrix(true,false);for(let i=from;i<from+count;i+=3){v.fromBufferAttribute(p,i).applyMatrix4(mesh.matrixWorld);x+=v.x;y+=v.y;z+=v.z;n++}}return[x/n,y/n,z/n]};return[o.kind,...o.pieces.length?[mid(o.pieces)]:[o.end],...(o.bits||[]).filter(b=>!b.gone&&b.pieces.length).map(b=>mid(b.pieces))]})))),far=[[0,''],[0,'']];
  for(const q of l.slice(1))q.forEach(([kind,...at],i)=>at.forEach((p,k)=>{const [x,y,z]=p.map((v,e)=>v-l[0][i][k+1][e]);[Math.hypot(x,z),Math.abs(y)].forEach((d,n)=>{if(!(d<=far[n][0]))far[n]=[d,kind]})}));return far
 };
 // Подъезжает и бьёт: скорость даём на странице, дальше машина катится сама. Потом уезжает с дороги других.
 // sec — время игры: её кадр не длиннее 0,06 с, и на занятом компьютере машина иначе не доезжала. when — общий миг старта: двое бьют вместе, даже если одному окну команда пришла позже.
 const ram=(g,at,kmh,back=7,sec=1.6,when=0)=>g.run((at,kmh,back,sec,when)=>new Promise(ok=>{const go=()=>{walking=false;if(!active)play();carCrash.mend(carDamage());calm03();Object.assign(state,{x:at.x+Math.sin(at.yaw)*back,z:at.z+Math.cos(at.yaw)*back,yaw:at.yaw,v:kmh/3.6,side:0,spin:0});settle46();let t=0,was;const f=now=>{t+=Math.min(.06,(now-(was??now))/1000);was=now;t>sec?ok(carDamage().hits.length):requestAnimationFrame(f)};requestAnimationFrame(f)},wait=()=>Date.now()<when?requestAnimationFrame(wait):go();wait()}),at,kmh,back,sec,when);
 const park=(g,x,z,yaw=0)=>g.run((x,z,yaw)=>{walking=false;if(!active)play();calm03();Object.assign(state,{x,z,yaw,v:0,side:0,spin:0});settle46()},x,z,yaw);
 const snap=async(name,at)=>{if(shots)for(const [k,g] of games.entries()){if(at)await park(g,at.x+Math.sin(at.yaw+.5+k*.1)*13,at.z+Math.cos(at.yaw+.5+k*.1)*13,at.yaw+.5+k*.1);await g.wait(.5);await g.shot(shots+'/'+name+'-'+k+'.png')}};
 const start=k=>{const g=(async()=>{const g=await open({w:640,h:360});await net.plug(g);await g.run('mskHour=()=>12;window.used=new Set();0');await g.seat(0,{x:-288+k*12,z:-390});return g})();opened.push(g);g.catch(()=>{});return g};
 try{
  [a,b]=await Promise.all([start(0),start(1)]);games.push(a,b);
  const maps=await Promise.all(games.map(g=>g.run(()=>[...fragile20.items].map(([id,o])=>[id,o.kind,o.x,o.z,!!o.bits]))));ok('предметы и номера одинаковы',same(...maps),maps[0].length+' предметов');
  // Каждый сбил что-то в одиночку. На место второго он сейчас и поставил машину.
  const old=await a.run(way,'sign'),[lone,under]=await b.run(way,'marker').then(async q=>[q,await b.run(way,'marker')]);await ram(a,old,60);await ram(b,lone,50);await ram(b,under,50);await park(b,under.x,under.z,under.yaw);
  const third=start(2);await net.meet(a,b);await a.wait(1);const w=await world(b);
  ok('вошёл: сбитое хозяином лежит, своё стоит, а под машиной сбито у обоих',w.down.some(d=>d[0]===old.id)&&!w.down.some(d=>d[0]===lone.id)&&w.down.some(d=>d[0]===under.id)&&await twins(),what);
  const places={};
  for(const [k,[kind,kmh]] of [['tree15',75],['fence',60],['lamp',85],['bench',28],['snowcar',55],['tree10',50]].entries()){const at=places[kind]=await a.run(way,kind,kind==='tree15');if(!at){ok('нашёлся подъезд: '+kind,false);continue}await b.run(id=>used.add(id),at.id);await ram(k%2?a:b,at,kmh)}
  await a.wait(5);ok('дерево, забор, фонарь, лавка, машина под снегом: у обоих одно и то же',await twins()&&Object.values(places).every(at=>at),what);
  const firm=(await world(a)).firm;ok('сбитого больше нет в твёрдом, сдвинутое твёрдо на новом месте',!firm.length&&(await world(b)).spots.every(s=>s[1])&&(await world(b)).spots.length>=2);
  // Проехать там, где у друга уже ничего нет.
  const free=await ram(a,places.tree15,50,7,.9);ok('друг проезжает там, где стояло дерево',!free&&await a.run(at=>Math.hypot(state.x-at.x,state.z-at.z)>3&&Math.sin(at.yaw)*(state.x-at.x)+Math.cos(at.yaw)*(state.z-at.z)<0,places.tree15));
  games.push(c=await third);await net.meet(a,c);await c.wait(2);ok('зашедший позже видит то же, что остальные',await twins(),what);const far=await apart();ok('и лежит оно у всех троих на одном месте',far[0][0]<.03&&far[1][0]<.15,'расходится вбок до '+(far[0][0]*100).toFixed(1)+' см, '+far[0][1]+', по высоте '+(far[1][0]*100).toFixed(1)+', '+far[1][1]);await snap('фонарь',places.lamp);await snap('машина под снегом',places.snowcar);
  // Двое навстречу друг другу в одно дерево, трое — в машину под снегом. Письма идут четверть секунды, поэтому о чужом ударе узнают уже после своего.
  let clash=0;for(const kind of ['tree15','tree20','marker','snowcar']){const at=await a.run(way,kind,true);if(!at)continue;for(const g of [b,c])await g.run(id=>used.add(id),at.id);const other={...at,yaw:at.yaw+Math.PI};for(const g of games)await g.run(id=>{const {knock}=fragile20;window.mineIs=0;fragile20.knock=(h,...a)=>{const r=knock(h,...a);if(r&&h.id===id)window.mineIs++;return r}},at.id);net.late(250);const when=Date.now()+700;await Promise.all([ram(a,at,70,8,1.6,when),ram(b,other,70,8,1.6,when),...kind==='snowcar'?[ram(c,{...at,yaw:at.yaw+.3},60,8,1.6,when)]:[]]);net.late(0);if((await Promise.all(games.map(g=>g.run('mineIs')))).filter(Boolean).length>1)clash++}
  await a.wait(5);ok('сбили одно и то же сразу: итог у всех один',clash>1&&await twins(),'вдвоём '+clash+' раза из 4. '+what);
  // Прошло пять минут. Гость вышел из машины и стоит у забора, хозяин у фонаря.
  const late=()=>Promise.all(games.map(g=>g.run(()=>{for(const r of fragile20.down.values())r.at-=301e3}))),has=(g,at)=>g.run(id=>fragile20.down.has(id),at.id);
  await park(a,places.lamp.x+20,places.lamp.z);await park(c,-300,-390);await park(b,-320,-390);await b.run(at=>{outside();walk.x=at.x+4;walk.z=at.z+4},places.fence);await b.wait(.5);
  const many=(await world(a)).down.length;await late();await a.wait(3);
  const seen=await Promise.all(games.flatMap(g=>[has(g,places.fence),has(g,places.lamp)])),left=(await world(a)).down.length;
  ok('рядом стоит пеший гость или хозяин — лежит у всех',seen.every(Boolean),'было '+many+', лежит '+left);ok('остальное вернулось, и у всех одинаково',left<many&&await twins(),what);
  for(const g of games)await park(g,-900,900);await a.wait(3);ok('никого рядом — вернулось всё и снова твёрдое',(await twins())&&!(await world(a)).down.length&&(await Promise.all(games.map(g=>g.run(at=>Object.values(at).every(q=>solidsNear(q.x,q.z).includes(fragile20.items.get(q.id).solid)),places)))).every(Boolean),what);
  // Хозяин ушёл.
  await park(c,-300,-390);const last=await c.run(way,'sign');await ram(c,last,60);await a.wait(2);const before=await twins();await a.run(()=>leave());await b.wait(1);const after=await twins();ok('хозяин вышел — сбитое осталось у каждого',before&&after&&(await world(b)).down.some(d=>d[0]===last.id),what);
  ok('ошибок на страницах нет',games.every(g=>!g.errors.length),games.flatMap(g=>g.errors).slice(0,3).join(' | '))
 }catch(e){ok('игры дошли до конца',false,e.stack)}finally{for(const g of await Promise.allSettled(opened))await g.value?.close();net.stop()}
}
console.log(bad?'\nНе прошло: '+bad:'\nВсё прошло');process.exit(bad?1:0);

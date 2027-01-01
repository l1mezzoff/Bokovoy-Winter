// Машины друзей: повреждения, авария и удар двух машин. node tools/check-friends.mjs, около двух минут: три игры в скрытых окнах,
// связанные напрямую, без серверов. С ключом --calc — только расчёт в Node.js, несколько секунд.
// Ожидания — из плана аварий и docs/решения-аварии.md, а не из кода.
import {createRequire} from 'node:module';
const need=createRequire(import.meta.url),C=need('../Bokovoy/crash.js'),I=need('../Bokovoy/impact.js'),S=need('../Bokovoy/share.js');
let bad=0;const ok=(name,good,text='')=>{if(!good)bad++;console.log((good?'  да  ':'  НЕТ ')+name.padEnd(70)+' '+text);return good};
let seed=7;const rnd=(a=0,b=1)=>a+(b-a)*((seed=seed*16807%2147483647)/2147483647);

console.log('Две машины: каждый хозяин считает свою');
// Каждый видит другого по пакетам: раз в 50 мс, с задержкой lat. set — откуда и как едут, до встречи около секунды.
function meet(lat,set){
 const queue=[],two=set.map(a=>({a:{x:0,z:0,yaw:0,v:0,side:0,spin:0,...a},c:C.car(0),m:C.motion(),see:I.track(0),send:rnd(0,50),due:rnd(0,16),top:0}));
 two.forEach((p,k)=>{p.other=two[1-k];p.W=C.world({rivals:()=>p.see.last?[p.see]:[]})});
 for(let t=1;t<2200;t++){
  for(let k=queue.length;k--;)if(queue[k].at<=t)queue.splice(k,1)[0].go(t);
  for(const p of two){
   if(t>=p.send){p.send+=50;const {x,z,yaw,v,side,spin}=p.a;queue.push({at:t+lat+rnd(0,15),go:now=>p.other.see.put({x,z,yaw,v,side,spin},t,true,now)})}
   if(t<p.due)continue;p.due+=1000/60;if(p.see.last)p.see.frame(t,1/60);
   for(let e=0;e<2;e++)for(const h of C.move(p.c,p.m,p.a,1/120,p.W).hits)p.top=Math.max(p.top,h.speed*3.6)
  }
 }
 return two
}
for(const lat of [20,100]){
 let n=0,both=0,near=0;
 for(let k=0;k<150;k++){
  const yaw=[rnd(-3.14,3.14),rnd(-3.14,3.14)],v=[rnd(6,25),k%4?rnd(6,25):0],off=rnd(-1,1);
  const [a,b]=meet(lat,yaw.map((y,i)=>({yaw:y,v:v[i],x:Math.sin(y)*v[i]+i*Math.cos(yaw[0])*off,z:Math.cos(y)*v[i]-i*Math.sin(yaw[0])*off}))).map(p=>p.top).sort((x,y)=>x-y);
  if(b<20)continue;n++;if(a>5)both++;if(a>b*.6)near++
 }
 ok('удар замечают оба, задержка '+lat+' мс',both>n*.95,both+' из '+n+', почти одинаково сильным '+near)
}

console.log('\nАвария у друга идёт так же');
// Хозяин играет аварию кадр за кадром, друг видит её по письмам с задержкой до 120 мс. Возвращает расхождения и размеры писем.
const TREE={x:.5,z:-4,r:.2,top:8,kind:'tree',id:1},BANK=x=>{const u=Math.max(0,Math.min(1,(Math.abs(x)-5.3)/2.8,(11.5-Math.abs(x))/3.4));return .3*u*u*(3-2*u)};
function show(a,{solids=[],height,sec=6,fps=60,hiccup=()=>0}={}){
 const c=C.car(0),m=C.motion(),W=C.world({height:height||(()=>0),solids:()=>solids}),film=S.camera(),reel=S.reel(),queue=[],out={size:[],far:0,turn:0,way:0,lean:0,same:null,n:0};let stop=0;
 a={x:0,z:0,yaw:0,v:0,side:0,spin:0,...a};
 for(let t=0;t<sec*1000;t+=1000/fps){
  const go=!hiccup(t);if(go)for(let e=0;e<120/fps;e++)C.move(c,m,a,1/120,W);
  const d=film(m.run,go,t);if(d!==undefined){const text=JSON.stringify(d);if(d)out.last=d;out.size.push(text.length);queue.push({at:t+rnd(40,120),from:t,d:JSON.parse(text)})}
  for(let k=queue.length;k--;)if(queue[k].at<=t){const q=queue.splice(k,1)[0];if(!(q.from<stop)){stop=q.from;reel.take(q.d,q.from)}}
  const p=reel.pose(t),h=m.run&&m.pose;if(h)out.lean=Math.max(out.lean,Math.acos(Math.min(1,Math.max(-1,h.up)))*57.3);
  if(h&&p){out.n++;const far=Math.hypot(p.x-h.x,p.y-h.y,p.z-h.z),turn=2*Math.acos(Math.min(1,Math.abs(p.q.reduce((s,v,e)=>s+v*h.q[e],0))))*57.3;out.way=Math.max(out.way,far);if(!queue.length){out.far=Math.max(out.far,far);out.turn=Math.max(out.turn,turn)}out.same={far,turn}}
 }
 out.lied=m.stage==='lying';out.left=reel.pose(sec*1000)!==null;return out
}
const say=r=>'разница '+(r.far*100).toFixed(0)+' см и '+r.turn.toFixed(1)+'°, пока письмо в пути — до '+(r.way*100).toFixed(0)+' см; писем '+r.size.length+', самое большое '+(Math.max(...r.size)/1024).toFixed(1)+' КБ';
{
 const tree=show({z:10,v:25},{solids:[TREE]}),roll=show({x:3,v:130/3.6*.17,side:130/3.6*.98,yaw:.7},{height:BANK}),slow=show({z:10,v:25},{solids:[TREE],hiccup:t=>t>900&&t<1500});
 ok('дерево на 90 км/ч',tree.n>20&&tree.far<.05&&tree.turn<2&&tree.way<.3,say(tree));
 ok('кувырок на снежном валу',roll.lean>80&&roll.far<.05&&roll.turn<2&&roll.way<.3,'наклон '+roll.lean.toFixed(0)+'°, '+say(roll));
 ok('машина легла — у друга она лежит так же',roll.lied&&roll.same.far<.01&&roll.same.turn<.3&&roll.left);
 ok('снова поехала — запись у друга кончилась',!tree.lied&&!tree.left);
 ok('хозяин посреди аварии открыл меню: у друга машина замерла там же',slow.far<.05&&slow.way<.5,say(slow));
 ok('вся авария — меньше 16 КБ',[tree,roll].every(r=>r.size.reduce((a,b)=>a+b)<16e3),[tree,roll].map(r=>(r.size.reduce((a,b)=>a+b)/1024).toFixed(1)).join(' и ')+' КБ');
}

console.log('\nПовреждения у друга те же');
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),wire=o=>JSON.parse(JSON.stringify(o)),any=l=>l[Math.floor(rnd(0,l.length))];
// Случайный удар, lo…hi км/ч поперёк препятствия.
function blow(lo,hi){
 const side=Math.floor(rnd(0,5)),t=rnd(-1,1),kind=side===4?'ground':any(['tree','post','wall','car']),e=rnd(-.5,.5),s=Math.sin(e),k=Math.cos(e);
 return{kind,r:{tree:.18,post:.13,ground:.45}[kind]||rnd(.3,.9),speed:rnd(lo,hi)/3.6,panel:-1,p:[[t*.8,.5,-2.25],[t*.8,.5,2.4],[-.89,.5,t*2],[.89,.5,t*2],[t*.5,1.33,t*.4]][side],dir:[[s,0,k],[s,0,-k],[k,0,s],[-k,0,s],[0,-1,0]][side]}
}
const SKIN=[];for(let z=-2.2;z<=2.35;z+=.35)for(const x of [-.86,0,.86])for(const y of [.3,.6,.9])SKIN.push([x,y,z]);for(let x=-.5;x<=.5;x+=.25)for(let z=-.25;z<=1.2;z+=.3)SKIN.push([x,1.33,z]);
const look=c=>({shape:SKIN.map(p=>C.dented(c,p)),parts:C.parts(c),lamps:C.lamps(c),limp:C.limp(c),stance:C.stance(c),zones:c.zones,lost:[...c.lost].sort(),spare:c.spare});
// Если в одно письмо попало несколько ударов, важен итог: сорванное, что тут же отлетело, — отлетело.
const names=l=>{const lost=new Set(l.flatMap(e=>e.what==='lost'?[e.part,...e.with]:[]));return[...new Set(l.filter(e=>!(e.what==='loose'&&lost.has(e.part))).map(e=>e.what+' '+e.part).concat([...lost].filter(k=>!k.startsWith('glass')).map(k=>'lost '+k)))].sort()};
{
 // Письмо уходит после одного, двух или трёх ударов.
 let alike=0,told=0,news=0,n=0,parts=0;const cost=[];
 for(let k=0;k<24;k++){
  const i=k%4?0:k/4%7,mine=C.car(i),his=C.car(i);if(k%5===0)mine.none=his.none=['spoiler','sillL','sillR'];
  for(let q=0;q<14;q++){
   const events=[],hits=[];for(let e=0;e<=q%3;e++){const r=C.hit(mine,blow(15,90));events.push(...r.events);if(r.mark)hits.push(r.mark.seed)}
   if(q===9)C.fitSpares(mine);const d=wire(C.pack(mine)),t=performance.now(),r=C.renew(his,d);cost.push(performance.now()-t);n++;
   if(same(look(mine),look(his)))alike++;if(same(names(r.events),names(events)))told++;parts+=events.length;if(same(r.hits.map(h=>h.seed),hits))news++
  }
 }
 ok('вмятины, детали, фары, стёкла и колёса те же после каждого письма',alike===n,alike+' из '+n);
 ok('друг узнаёт о новых ударах, что оторвалось и что разбилось',told===n&&news===n&&parts>100,told+' и '+news+' из '+n+', событий '+parts);
 ok('разбор письма не дольше трёх миллисекунд',cost.sort((a,b)=>a-b)[Math.floor(cost.length*.97)]<3,'обычно '+cost[cost.length>>1].toFixed(2)+', самый долгий '+cost.at(-1).toFixed(1)+' мс');
 const e=(()=>{const a=C.car(0),b=C.car(0),r=C.hit(a,{...blow(70,71),p:[0,.5,-2.25],dir:[0,0,1],kind:'wall',r:.9},{v:[0,0,-19],w:[0,0,0]}),q=C.renew(b,wire(C.pack(a)),{v:[0,0,-19],w:[0,0,0]});return[r.events,q.events]})();
 ok('и детали отлетают туда же',same(...e.map(l=>l.map(o=>[o.part,o.p,o.v,o.with]).sort())),e[1].length+' событий');
 // Длинная жизнь: сотни ударов, старые забываются.
 const a=C.car(0),b=C.car(0);let good=0;for(let k=0;k<200;k++){C.hit(a,blow(10,60));C.renew(b,wire(C.pack(a)));if(b.hits.length===a.hits.length&&same(look(a),look(b)))good++}
 ok('и после двухсот ударов',good===200,good+' из 200');
}
{
 const a=C.car(0),b=C.car(0);for(let k=0;k<8;k++)C.hit(a,blow(40,80));C.renew(b,wire(C.pack(a)));a.lost.push('spoiler');C.renew(b,wire(C.pack(a)));
 C.refit(a,'spoiler');let r=C.renew(b,wire(C.pack(a)));ok('новый спойлер на битой машине виден, ничего при этом не отлетает',!r.events.length&&same(look(a),look(b)));
 const was=JSON.stringify(b),junk=[undefined,5,'',[],{},{v:1},{...wire(C.pack(a)),hits:[[1,2]]},{...wire(C.pack(a)),zones:null}];
 ok('испорченное письмо машину не меняет',junk.every(d=>C.renew(b,d)===null)&&JSON.stringify(b)===was);
 C.mend(a);r=C.renew(b,wire(C.pack(a)));ok('после ремонта машина у друга целая',!r.events.length&&!r.hits.length&&!b.hits.length&&!b.lost.length&&same(look(b),look(C.car(0))));
}

console.log('\nПисьма');
{
 const a=C.car(0);C.hit(a,blow(50,60));const hurt=wire(C.pack(a)),take=(b,who='а',n=1,data={i:0,hurt},kind='car')=>b.take(kind,who,n,data,0),all=(b,told)=>{const out=[];for(let l;l=b.next(told);)out.push(l.kind+' '+l.who);return out.join(', ')};
 const host=S.mail(),one=new Map(),two=new Map();host.post('car','host',{i:0,hurt},5);
 ok('то же самое второй раз не уходит',all(host,one)==='car host'&&!host.post('car','host',{i:0,hurt},9)&&all(host,one)==='');
 take(host,'а');host.told(one,'car','а');ok('письмо друга уходит остальным, но не ему самому',all(host,one)===''&&all(host,two)==='car host, car а');
 host.post('run','host',null,0);host.post('car','host',{i:0,hurt:null},0);ok('новичок получает всё последнее и по одному разу',all(host,new Map())==='car host, car а, run host');
 ok('старое письмо, пришедшее позже нового, не нужно',take(host,'а',4)&&!take(host,'а',3)&&!take(host,'а',4)&&host.get('car','а').n===4);
 const box=S.mail(who=>who==='тут');take(box,'тут');for(let k=0;k<200;k++)take(box,'гость '+k);ok('писем не больше, чем надо, а от тех, кто в комнате, не теряются',all(box,new Map()).split(', ').length<=16&&!!box.get('car','тут'));
 // Испорченное и слишком большое.
 const way=show({z:10,v:25},{solids:[TREE]}),good=way.last,run=(k,v)=>{const d=[...good];d[k]=v;return['run',d]},car=(k,v)=>['car',{i:0,hurt:{...hurt,[k]:v}}],q=hurt.hits[0],long=n=>Array.from({length:n},(_,k)=>[...q.slice(0,8),k,...q.slice(9)]);
 const junk=[['car',null],['car',5],['car',{}],['car',{i:0}],['car',{i:99,hurt:null}],['car',{i:-1,hurt}],['car',{i:'0',hurt}],['car',{i:0,hurt:'вся'}],car('hits',long(101)),car('hits',long(1e5)),car('hits',{length:1}),car('hits',[['а']]),car('zones',[9,9,9]),car('lost',null),car('past',{n:1e9}),
  ...[0,1,2,3,6,9,11].map(k=>run(6+k%8,NaN)),run(0,-1),run(1,1e9),run(2,2),run(3,-5),run(3,199),run(4,9e9),run(6,4e5),run(7,1e6),run(9,5000),run(12,1),run(13,-1),run(13,1e9),run(8,1.5),run(8,'1'),run(8,null),['run',undefined],['run',{}],['run',[]],['run',good.slice(0,-3)],['run',[...good,...Array(8*300).fill(0)]],['хлам',{}],['constructor',{}],['__proto__',{}]];
 const b=S.mail();let thrown='';const t=performance.now();
 for(const [kind,d] of junk)for(const data of [d,d===undefined?d:wire(d)])try{if(b.take(kind,'а',1,data,0))thrown||='принято: '+kind+' '+JSON.stringify(data)?.slice(0,60)}catch(e){thrown||=e.message}
 for(const [who,n,at] of [['',1,0],[5,1,0],['я'.repeat(65),1,0],['а',0,0],['а',1.5,0],['а',1e12,0],['а','1',0],['а',1,NaN]])if(b.take('car',who,n,{i:0,hurt},at))thrown||='принято от '+who;
 ok('испорченное и слишком длинное отброшено',!thrown&&all(b,new Map())===''&&performance.now()-t<100,thrown||junk.length+' видов порчи');
 ok('а целое принято',b.take('car','а',1,{i:0,hurt},0)&&b.take('run','а',1,wire(good),0)&&b.take('run','а',2,null,0));
 const extra={...hurt,hits:[...hurt.hits.map(h=>[...h,'лишнее'])],lost:[...hurt.lost,'крыло самолёта'],junk:'x'.repeat(1e6)};b.take('car','а',2,{i:0,hurt:extra,more:1},0);ok('лишнее дальше не уходит',same(b.get('car','а').data,{i:0,hurt}));
}
console.log(bad?'\nНе прошло: '+bad:'\nВсё прошло');process.exit(bad?1:0);

// Машины друзей: повреждения, авария и удар двух машин. node tools/check-friends.mjs, около двух минут: две игры в скрытых окнах,
// связанные через этот же компьютер, без серверов. С ключом --calc — только расчёт в Node.js, две секунды.
// С ключом --shots=папка кладёт туда снимки обоих окон.
// Ожидания — из плана аварий и docs/решения-аварии.md, а не из кода.
import {createRequire} from 'node:module';
const need=createRequire(import.meta.url),C=need('../Bokovoy/crash.js'),I=need('../Bokovoy/impact.js'),S=need('../Bokovoy/share.js');
import {lobby,relay} from './room.mjs';import {open} from './game.mjs';
let bad=0;const ok=(name,good,text='')=>{if(!good)bad++;console.log((good?'  да  ':'  НЕТ ')+name.padEnd(70)+' '+text);return good};
let seed=7;const rnd=(a=0,b=1)=>a+(b-a)*((seed=seed*16807%2147483647)/2147483647);

// Прямые куски лесной дороги с высоким валом справа, не ближе 45 м друг к другу: сначала те, где за валом меньше деревьев.
// Столбики-отражатели не мешают: они ломаются.
const straight=()=>{
 const all=[],out=[];
 for(let k=40;k<loop.length-60;k++){
  const p=loop[k],f=curveFrame(loop,k,true),at=(s,d)=>[p.x+f.x*s-Math.sin(f.yaw)*d,p.z+f.z*s-Math.cos(f.yaw)*d],right=f.x*Math.cos(f.yaw)-f.z*Math.sin(f.yaw)>0?1:-1;
  const a=curveFrame(loop,k+20,true).yaw-f.yaw,bend=Math.abs(Math.atan2(Math.sin(a),Math.cos(a)));if(bend>.12)continue;
  let free=true;for(let d=-6;d<34&&free;d+=2)if(terrain46(...at(8.1*right,d))<.25||[0,5].some(s=>solidsNear(...at(s*right,d),1.6).some(o=>!o.breaks)))free=false;
  if(!free)continue;const trees=new Set();for(let d=4;d<34;d+=3)for(const s of [9,12,15])for(const o of solidsNear(...at(s*right,d),2))if(!o.breaks)trees.add(o);
  const [x,z]=at(1.5*right,0);all.push({x,z,yaw:f.yaw,trees:trees.size})
 }
 for(const q of all.sort((a,b)=>a.trees-b.trees))if(out.every(o=>Math.hypot(o.x-q.x,o.z-q.z)>45))out.push(q);return out
};

console.log('Две машины: каждый хозяин считает свою');
// Каждый видит другого по пакетам: раз в 50 мс, с задержкой lat. set — откуда и как едут, до встречи около секунды.
function meet(lat,set){
 const queue=[],two=set.map(a=>({a:{x:0,z:0,yaw:0,v:0,side:0,spin:0,...a},c:C.car(0),m:C.motion(),see:I.track(0),send:rnd(0,50),due:rnd(0,16),top:0,odd:0}));
 two.forEach((p,k)=>{p.other=two[1-k];p.W=C.world({rivals:()=>p.see.last?[p.see]:[]})});
 for(let t=1;t<2200;t++){
  for(let k=queue.length;k--;)if(queue[k].at<=t)queue.splice(k,1)[0].go(t);
  for(const p of two){
   if(t>=p.send){p.send+=50;const {x,z,yaw,v,side,spin}=p.a;queue.push({at:t+lat+rnd(0,15),go:now=>p.other.see.put({x,z,yaw,v,side,spin},t,true,now)})}
   if(t<p.due)continue;p.due+=1000/60;if(p.see.last)p.see.frame(t,1/60);
   for(let e=0;e<2;e++)for(const h of C.move(p.c,p.m,p.a,1/120,p.W).hits){p.top=Math.max(p.top,h.speed*3.6);if(h.kind!=='car'||![...h.p,...h.dir,h.depth,p.a.x,p.a.z,p.a.v].every(Number.isFinite))p.odd++}
  }
 }
 return two
}
for(const lat of [20,100]){
 let n=0,both=0,near=0,odd=0;
 for(let k=0;k<150;k++){
  const yaw=[rnd(-3.14,3.14),rnd(-3.14,3.14)],v=[rnd(6,25),k%4?rnd(6,25):0],off=rnd(-1,1);
  const two=meet(lat,yaw.map((y,i)=>({yaw:y,v:v[i],x:Math.sin(y)*v[i]+i*Math.cos(yaw[0])*off,z:Math.cos(y)*v[i]-i*Math.sin(yaw[0])*off}))),[a,b]=two.map(p=>p.top).sort((x,y)=>x-y);odd+=two[0].odd+two[1].odd;
  if(b<20)continue;n++;if(a>5)both++;if(a>b*.6)near++
 }
 ok('удар замечают оба, задержка '+lat+' мс',both>n*.95,both+' из '+n+', почти одинаково сильным '+near);ok('  и это удар о машину, а числа в нём настоящие',!odd,'не таких '+odd)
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
  const i=k%4?0:k/4%8,mine=C.car(i),his=C.car(i);if(k%5===0)mine.none=his.none=['spoiler','sillL','sillR'];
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
 const b=S.mail();let thrown='',spent=0;// Время — только на саму проверку письма.
 const taken=(...q)=>{const t=performance.now();try{return b.take(...q)}finally{spent+=performance.now()-t}};
 for(const [kind,d] of junk)for(const data of [d,d===undefined?d:wire(d)])try{if(taken(kind,'а',1,data,0))thrown||='принято: '+kind+' '+JSON.stringify(data)?.slice(0,60)}catch(e){thrown||=e.message}
 for(const [who,n,at] of [['',1,0],[5,1,0],['я'.repeat(65),1,0],['а',0,0],['а',1.5,0],['а',1e12,0],['а','1',0],['а',1,NaN]])if(taken('car',who,n,{i:0,hurt},at))thrown||='принято от '+who;
 ok('испорченное и слишком длинное отброшено',!thrown&&all(b,new Map())===''&&spent<100,thrown||junk.length+' видов порчи, '+spent.toFixed(0)+' мс');
 ok('а целое принято',b.take('car','а',1,{i:0,hurt},0)&&b.take('run','а',1,wire(good),0)&&b.take('run','а',2,null,0));
 const extra={...hurt,hits:[...hurt.hits.map(h=>[...h,'лишнее'])],lost:[...hurt.lost,'крыло самолёта'],junk:'x'.repeat(1e6)};b.take('car','а',2,{i:0,hurt:extra,more:1},0);ok('лишнее дальше не уходит',same(b.get('car','а').data,{i:0,hurt}));
}

console.log('\nКомната: сетевой код игры, задержка 80–180 мс, письма приходят не по порядку');
{
 const L=lobby(rnd),host=L.player(true,0),one=L.player(false,3),two=L.player(false,0),all=[host,one,two],links=[L.join(host,one,'one'),L.join(host,two,'two')];
 const idle=(sec,on=all)=>L.run(on,sec,(p,i,dt)=>p.networking(p.clock.now(),dt)),see=(p,id)=>p.guests.get(id)?.c,alike=()=>[[host,one,'one'],[host,two,'two'],[one,host,'host'],[one,two,'two'],[two,host,'host'],[two,one,'one']].every(([p,q,id])=>see(p,id)&&same(look(see(p,id)),look(q.c)));
 const smash=(p,n=3,lo=40,hi=90)=>{for(let k=0;k<n;k++)C.hit(p.c,blow(lo,hi))},letters=()=>L.sent.filter(m=>m.text.split(',',3)[2]?.startsWith('"'));
 all.forEach((p,i)=>{p.state.x=i*9});
 idle(2);ok('целые машины целы у всех',alike());
 let n=letters().length;idle(5);ok('пока ничего не меняется, писем нет',letters().length===n,n+' писем при встрече трёх игроков');
 smash(host);idle(1);ok('хозяина ударили: у обоих гостей та же машина',alike()&&see(one,'host').hits.length===3);
 ok('и слышен удар, и видно, что оторвалось',one.heard.length>0&&one.torn.length>0&&same(names(one.torn),names(two.torn)),'ударов '+one.heard.length+', событий '+one.torn.length);
 smash(one);smash(two);idle(1);ok('гостей ударили: второй гость узнаёт через хозяина',alike()&&one.c.hits.length===3);
 for(let k=0;k<12;k++){all.forEach(p=>smash(p,1,10,70));idle(.13)}idle(1);ok('удары один за другим у всех сразу',alike());
 C.fitSpares(two.c);smash(two,1);idle(1);ok('докатка видна',alike());
 const late=L.player(false,2);links.push(L.join(host,late,'late'));all.push(late);idle(1.5);
 ok('зашедший позже видит всех побитыми, и всё это уже случилось',same(look(see(late,'host')),look(host.c))&&same(look(see(late,'one')),look(one.c))&&same(look(see(late,'two')),look(two.c))&&!late.torn.length&&!late.heard.length&&alike());
 C.mend(one.c);idle(1);ok('ремонт виден всем',alike()&&!see(late,'one').hits.length&&!see(two,'one').lost.length);
 host.seat(1);idle(1);ok('другая машина — другие повреждения',alike()&&see(one,'host').i===1&&!see(one,'host').hits.length);
 host.seat(0);idle(1);ok('и снова прежняя, побитая',alike()&&see(one,'host').hits.length>3);
 // Рейс с солью: под хозяином чужой ВАЗ, у него свои повреждения.
 const salt=C.car(3);salt.none=[...host.c.none];for(let k=0;k<3;k++)C.hit(salt,blow(50,80));host.salt({damage:salt});idle(1);ok('в рейсе с солью друзья видят побитым тот ВАЗ',see(one,'host').i===3&&same(look(see(one,'host')),look(salt)));
 host.salt(null);idle(1);ok('а после рейса — снова свою машину',alike());
 host.cfg.color='#225588';idle(1.5);ok('перекраска повреждений не трогает',alike()&&see(one,'host').hits.length>3);
 // Авария: путь машины хозяина у остальных.
 const c=C.car(0),m=C.motion(),W=C.world({height:BANK}),a=host.state;Object.assign(a,{x:3,z:40,v:130/3.6*.17,side:130/3.6*.98,yaw:.7});host.drive(m);let far=0,lean=0,seen=0;
 L.run(all,7,(p,i,dt)=>{if(p===host)for(let e=0;e<2;e++)C.move(c,m,a,dt/2,W);p.networking(p.clock.now(),dt);
  if(p===late&&m.run&&m.run.tau>.5){const g=late.guests.get('host').ride,q=g.pose;if(!q)return;seen++;far=Math.max(far,Math.hypot(g.x-a.x,q.y-m.pose.y,g.z-a.z));lean=Math.max(lean,Math.acos(Math.max(-1,q.up))*57.3)}});
 ok('кувырок хозяина гость видит таким же',seen>100&&lean>75&&far<.4,'наклон '+lean.toFixed(0)+'°, не дальше '+(far*100).toFixed(0)+' см');
 const last=L.player(false,5);links.push(L.join(host,last,'last'));all.push(last);idle(1);const q=last.guests.get('host').ride.pose;
 ok('зашедший позже видит её лежащей',m.stage==='lying'&&!!q&&Math.abs(q.up-m.pose.up)<.01&&Math.hypot(q.x-a.x,q.y-m.pose.y,q.z-a.z)<.02);
 // Вместо грузовика друзья видят легковую: путь его кувырка ей не подходит.
 host.truck(true);idle(1);ok('хозяин в грузовике — его авария чужую легковую не кувыркает',all.slice(1).every(p=>!p.guests.get('host').ride.pose));host.truck(false);idle(1);
 host.drive(C.motion());Object.assign(a,{v:0,side:0,spin:0});idle(1);ok('хозяин нажал R — машина снова едет сама у всех',all.slice(1).every(p=>!p.guests.get('host').ride.pose));
 // Езда и письма по отдельности.
 const rides=L.sent.map(m=>JSON.parse(m.text)).filter(m=>m.length===5);
 ok('пакеты езды не выросли',rides.length>1000&&rides.every(m=>m[4].every(r=>r.length===4&&r[3].length===21))&&Math.max(...L.sent.filter(m=>!letters().includes(m)).slice(-50).map(m=>m.text.length))<800,'самый большой '+Math.max(...L.sent.filter(m=>JSON.parse(m.text).length===5).map(m=>m.text.length))+' знаков на четыре машины');
 ok('ни одно письмо не больше 16 КБ',letters().every(m=>new TextEncoder().encode(m.text).length<16e3),'самое большое '+(Math.max(...letters().map(m=>m.text.length))/1024).toFixed(1)+' КБ, всего '+letters().length);
 // Испорченное посреди игры. Гость шлёт хозяину, хозяин — гостю.
 const V=host.NET43,hurt=wire(C.pack(two.c)),junk=[[V,1,'car','x',1e6,0],[V,1,'car','x',1e6,0,null],[V,1,'car','x',1e6,0,{i:0,hurt:{...hurt,zones:[9]}}],[V,1,'car','x',1e6,0,{i:0,hurt:{...hurt,hits:Array(5000).fill(hurt.hits[0])}}],[V,1,'run','x',1e6,0,[1,2,3]],[V,1,'хлам','x',1e6,0,null],[V,1,'__proto__','x',1e6,0,null],
  [V,NaN,'car','x',1e6,0,{i:0,hurt}],[V,1,'car','x',1e6,-5,{i:0,hurt}],[V,1,'car','x',1e6,1e9,{i:0,hurt}],[V,1,'car','x',-1,0,{i:0,hurt}],[V,1,'car','x','1',0,{i:0,hurt}]],was=JSON.stringify(see(host,'two'));let thrown='';
 for(const [c] of links)for(const m of junk)try{c.on_data(m);c.on_data(wire(m))}catch(e){thrown||=e.message+' '+JSON.stringify(m).slice(0,60)}
 for(const m of junk)for(const who of ['host','one','',5,null])try{links[1][1].on_data(wire(Object.assign([...m],{3:who})))}catch(e){thrown||=e.message}
 idle(1);ok('испорченные письма отброшены, ошибок нет',!thrown&&JSON.stringify(see(host,'two'))===was&&alike(),thrown||junk.length+' видов порчи');
 links[0][0].on_data([V,1,'car','two',1e6,0,{i:0,hurt:null}]);idle(.5);ok('гость говорит только за себя',see(host,'two').hits.length>3&&see(late,'two').hits.length>3);
 // Одна из сторон ушла и вернулась.
 links[2][0].on_close();host.links.delete(links[2][0]);links[2][0].open=links[2][1].open=false;late.leave();idle(6,[host,one,two,last]);ok('ушедшего у других нет',!host.guests.has('late')&&!one.guests.has('late')&&!late.guests.size);late.start(false,late.own);
 L.join(host,late,'late2');idle(1.5);ok('вернувшийся снова видит всех',same(look(see(late,'host')),look(host.c))&&same(look(see(late,'two')),look(two.c))&&same(look(see(one,'late2')),look(late.c)));
}
{
 const L=lobby(rnd),p=L.player(true),note=v=>{const [a]=L.join(p,L.player(false),'старый'+v);const n=p.notes.length;a.on_data([v,1,-1,0,[]]);a.on_data([v,1,-1,0,[]]);return p.notes.slice(n)};const old=note(p.NET43-1),fresh=note(p.NET43+1);
 ok('со старой игрой понятно, кому обновиться, и сказано один раз',old.length===1&&fresh.length===1&&/У друга старая версия/.test(old[0])&&/Обнови/.test(fresh[0]),old[0]+' · '+fresh[0]);
}

if(!process.argv.includes('--calc')){
 console.log('\nДве настоящие игры');
 const shots=process.argv.find(a=>a.startsWith('--shots='))?.slice(8),net=await relay();let a,b;
 const snap=async name=>{if(shots)for(const [k,g] of [['хозяин',a],['гость',b]])await g.shot(shots+'/'+name+'-'+k+'.png')};
 // Повреждения машины: своей или единственного друга.
 const hurt=(g,his)=>g.run(his=>{const c=his?[...guests.values()][0]?.c:carDamage();return c?{i:c.i,hurt:carCrash.pack(c),parts:carCrash.parts(c),lamps:carCrash.lamps(c),none:c.none}:null},his),twins=async()=>{const [x,y,u,v]=await Promise.all([hurt(a),hurt(b,true),hurt(b),hurt(a,true)]);return same(x,y)&&same(u,v)};
 const until=(g,test,sec=20)=>g.run((test,sec)=>new Promise(ok=>{const t=performance.now(),f=()=>eval(test)?ok((performance.now()-t)/1000):performance.now()-t>sec*1000?ok(null):setTimeout(f,30);f()}),test,sec,{limit:sec+30});
 const place=(g,at)=>g.run(at=>{walking=false;play();calm03();Object.assign(state,{v:0,side:0,spin:0},at);settle46()},at);
 // Игра жива: кадры идут, место машин и все удары — настоящие числа. Ошибка в одном числе останавливает игру без единого сообщения.
 const alive=g=>g.run(()=>new Promise(done=>{const from=performance.now(),last=prev;setTimeout(()=>{const all=[auto,...[...guests.values()].map(p=>p.auto)].flatMap(o=>[...o.root.position.toArray(),...o.root.quaternion.toArray()]),hits=[carDamage(),...[...guests.values()].map(p=>p.c)].flatMap(c=>c.hits);
  const bad=[prev-last<100&&'кадры стоят',![state.x,state.z,state.yaw,state.v,state.side,...all].every(Number.isFinite)&&'место не число',!hits.every(h=>[...h.p,...h.dir,h.depth].every(Number.isFinite)&&carCrash.pack({...carDamage(),hits:[h]})&&h.kind)&&'удар испорчен'].filter(Boolean);done(bad.join(', '))},600)}),undefined,{limit:20});
 // Машины ещё могут касаться друг друга, а письмо об этом идёт до четверти секунды: ждём совпадения, но не дольше трёх секунд.
 const both=async name=>{const r=await Promise.all([alive(a),alive(b)]);let same=false;for(let k=0;k<12&&!(same=await twins());k++)await a.wait(.25);ok(name,!r[0]&&!r[1]&&same,r.map((q,i)=>['хозяин','гость'][i]+': '+(q||'жива')).join(', ')+(same?'':', повреждения разные'))};
 // Путь машины кадр за кадром по общим часам: своей или друга.
 const film=(g,his,sec)=>g.run((his,sec)=>new Promise(done=>{const log=[],from=performance.now(),f=()=>{const o=his?[...guests.values()][0].auto:auto;if(his||moves.run)log.push([performance.timeOrigin+performance.now(),...o.root.position.toArray(),...o.root.quaternion.toArray()]);performance.now()-from<sec*1000?requestAnimationFrame(f):done(log)};requestAnimationFrame(f)}),his,sec,{limit:sec+30});
 try{
  a=await open({w:960,h:540});b=await open({w:960,h:540});await net.plug(a);await net.plug(b);for(const g of [a,b])await g.run('mskHour=()=>12;0');
  await a.seat(0,{x:-300,z:-378});await b.seat(0,{x:-300,z:-400,yaw:Math.PI/2});await net.meet(a,b);ok('обе машины целы и у себя, и у друга',await twins());
  // Сквозь машину с открытым меню и без водителя.
  const through=async()=>{await place(a,{x:-300,z:-378,yaw:0});await a.wait(.4);await a.run(()=>{state.v=14});await until(a,'state.z<-403||state.v<2',8);const r=await a.run(()=>({z:state.z,hits:carDamage().hits.length,lost:carDamage().lost.length}));return{...r,his:await b.run(()=>carDamage().hits.length)}};
  await b.run(()=>pause());const menu=await through();ok('сквозь машину с открытым меню можно проехать',menu.z<-402&&!menu.hits&&!menu.his,'доехала до '+menu.z.toFixed(0)+', ударов '+menu.hits+' и '+menu.his);
  await b.run(()=>{play();outside()});const empty=await through();ok('сквозь машину без водителя тоже',empty.z<-402&&!empty.hits&&!empty.his,'доехала до '+empty.z.toFixed(0)+', ударов '+empty.hits+' и '+empty.his);
  // Хозяин вернулся за руль, пока в нём стоят: его не выкидывает.
  await place(a,{x:-300,z:-399,yaw:0});await a.wait(.5);await place(b,{x:-300,z:-400,yaw:Math.PI/2});await b.wait(1);const back=await b.where();ok('сел обратно, пока в его машине стоит друг: ничего не бьётся',Math.hypot(back.x+300,back.z+400)<.05&&await twins()&&!(await hurt(b)).hurt);
  // Удар: мнутся обе.
  await place(a,{x:-300,z:-378,yaw:0});const ready=await until(b,'[...guests.values()].every(p=>dents.ready(p.auto))',60);await until(a,'[...guests.values()].every(p=>dents.ready(p.auto))',60);
  ok('машина друга рядом готовится к вмятинам заранее',ready!==null,'через '+ready?.toFixed(1)+' с');
  await a.run(()=>{state.v=17});await a.wait(2.5);const [x,y]=[await hurt(a),await hurt(b)];
  ok('при ударе мнутся обе',!!x.hurt&&!!y.hurt&&x.hurt.zones.some(v=>v>1)&&y.hurt.zones.some(v=>v>1),JSON.stringify([x.hurt?.zones,y.hurt?.zones]));ok('и у друга каждая такая же, как у хозяина',await twins());await both('  обе игры после этого живы');
  await a.wait(.5);ok('вмятины на экране у обоих',(await Promise.all([a,b].map(g=>until(g,'[...guests.values()].every(p=>dents.shown(p.auto))',5)))).every(v=>v!==null));await snap('удар');
  // Навстречу и в бок, оба на ходу. Потом по очереди в одну и ту же машину под снегом: у всех одинаково она встанет в #27.
  const fix=async()=>{for(const g of [a,b])await g.run(()=>{carCrash.mend(carDamage());persist()});await a.wait(.6)};
  for(const [name,x,z,yaw,v] of [['лоб в лоб',-300,-404,Math.PI,13],['в бок на ходу',-293,-393,Math.PI/2,11]]){
   await fix();await place(a,{x:-300,z:-376,yaw:0});await place(b,{x,z,yaw});await a.wait(.8);await Promise.all([a.run(()=>{state.v=17}),b.run(v=>{state.v=v},v)]);await a.wait(2.5);
   const q=[await hurt(a),await hurt(b)];ok(name+': помяты обе',q.every(c=>c.hurt?.zones.some(v=>v)),JSON.stringify(q.map(c=>c.hurt?.zones)));await both('  обе игры живы, повреждения одинаковые')
  }
  await fix();const spot=await a.run(()=>{for(const o of fragile20.items.values())if(o.kind==='snowcar')for(let k=0;k<16;k++){const yaw=k*Math.PI/8,s=Math.sin(yaw),c=Math.cos(yaw);let free=true;for(let d=2.8;d<21&&free;d+=.7)free=!heaps22.top(o.x+s*d,o.z+c*d)&&!isShopPoint(o.x+s*d,o.z+c*d)&&!solidsNear(o.x+s*d,o.z+c*d,1.3).some(b=>b!==o.solid);if(free)return{id:o.solid.id,x:o.x,z:o.z,yaw}}});
  for(const [g,h,name] of [[a,b,'хозяин'],[b,a,'гость']]){
   const at=d=>({x:spot.x+Math.sin(spot.yaw)*d,z:spot.z+Math.cos(spot.yaw)*d,yaw:spot.yaw});await place(h,at(18));await place(g,at(8));await g.wait(.8);await g.run(()=>{state.v=19});await g.wait(3);
   const r=await g.run(id=>({far:fragile20.items.get(id).spot?Math.hypot(fragile20.items.get(id).spot.x-fragile20.items.get(id).x,fragile20.items.get(id).spot.z-fragile20.items.get(id).z):0,hits:carDamage().hits.length}),spot.id);ok(name+' бьёт машину под снегом: у него она сдвинулась',r.far>.2&&r.hits>0,r.far.toFixed(1)+' м');await both('  обе игры живы, повреждения одинаковые')
  }
  await fix();await place(a,{x:-300,z:-378,yaw:0});await place(b,{x:-300,z:-400,yaw:Math.PI/2});await a.wait(.6);
  // Кувырок.
  // Не на каждой прямой и не в каждом кадре машина ложится: бывает, встаёт обратно на колёса. Тогда пробуем на следующей.
  let own,seen;
  for(const at of (await a.run(straight)).slice(0,6)){
   await a.run(()=>carCrash.mend(carDamage()));await place(b,{x:at.x+Math.sin(at.yaw)*4,z:at.z+Math.cos(at.yaw)*4,yaw:at.yaw});await place(a,{x:at.x,z:at.z,yaw:at.yaw});await a.wait(1);
   const mine=film(a,false,5),his=film(b,true,5);
   await a.run(at=>{const R=Math.PI/180,V=115/3.6;Object.assign(state,{yaw:at.yaw-40*R+80*R,v:V*Math.cos(80*R),side:V*Math.sin(80*R),spin:0});settle46()},at);
   own=await mine;seen=await his;if(await until(a,"moves.stage==='lying'",2)!==null)break
  }
  const diff=[];let lean=0;
  for(const q of seen){const k=own.findIndex(p=>p[0]>=q[0]);if(k<1||own[k][0]-own[0][0]<400)continue;const p=own[k-1],n=own[k],u=(q[0]-p[0])/(n[0]-p[0]);if(u>1)continue;lean=Math.max(lean,Math.acos(1-2*(q[4]**2+q[6]**2))*57.3);diff.push([Math.hypot(...[1,2,3].map(e=>p[e]+(n[e]-p[e])*u-q[e])),2*Math.acos(Math.min(1,Math.abs([4,5,6,7].reduce((s,e)=>s+p[e]*q[e],0))))*57.3])}
  // Если компьютер занят, игра хозяина запинается, и друг на мгновение убегает вперёд: поэтому смотрим на обычный кадр и на худшие по отдельности.
  const top=(k,part=.95)=>diff.map(d=>d[k]).sort((a,b)=>a-b)[Math.floor(diff.length*part)]??99;
  ok('кувырок у друга тот же и в тот же миг',diff.length>60&&lean>75&&top(0,.5)<.1&&top(1,.5)<4&&top(0)<.5&&top(1)<25,'наклон '+lean.toFixed(0)+'°, обычно '+(top(0,.5)*100).toFixed(0)+' см и '+top(1,.5).toFixed(0)+'°, 95 % кадров не дальше '+(top(0)*100).toFixed(0)+' см и '+top(1).toFixed(0)+'°');
  await a.wait(1);const lie=async()=>{const [p,q]=await Promise.all([a.run(()=>[moves.stage,...auto.root.position.toArray(),...auto.root.quaternion.toArray()]),b.run(()=>{const o=[...guests.values()][0].auto.root;return[0,...o.position.toArray(),...o.quaternion.toArray()]})]);const far=Math.hypot(p[1]-q[1],p[2]-q[2],p[3]-q[3]),turn=2*Math.acos(Math.min(1,Math.abs([4,5,6,7].reduce((s,e)=>s+p[e]*q[e],0))))*57.3;lay='«'+p[0]+'», разница '+(far*100).toFixed(0)+' см и '+turn.toFixed(1)+'°';return p[0]==='lying'&&far<.03&&turn<1.7};let lay='';
  ok('и лежит так же',await lie(),lay);ok('повреждения после кувырка те же',await twins());await snap('лежит');
  // Вышел и вошёл снова: друг для него — новичок.
  await b.run(()=>leave());await b.wait(.3);await net.meet(a,b);await b.wait(1.2);ok('зашедший позже видит её побитой и лежащей',await lie()&&await twins(),lay);
  const late=await until(b,'[...guests.values()].every(p=>dents.shown(p.auto))',40);ok('и вмятины на ней появляются сами',late!==null,'через '+late?.toFixed(1)+' с');await snap('новичок');
  await a.press('KeyR');await a.wait(1);ok('после R машина у друга снова на колёсах',await b.run(()=>{const q=[...guests.values()][0].auto.root.quaternion;return 1-2*(q.x**2+q.z**2)>.97&&![...guests.values()][0].ride.pose}));
  await a.run(()=>{carCrash.mend(carDamage());persist()});await a.wait(1);ok('ремонт виден другу',await twins()&&!(await hurt(b,true)).hurt&&await until(b,'[...guests.values()].every(p=>!dents.shown(p.auto))',5)!==null);await snap('ремонт');
  // Машина, которую ещё не научили мяться на экране: расчёт и детали у неё есть, вмятин не видно.
  await a.seat(3,{x:-300,z:-378});await place(b,{x:-300,z:-400,yaw:Math.PI/2});await a.wait(1.5);await a.run(()=>{state.v=17});await a.wait(2.5);ok('машина без вмятин на экране: ошибок нет, повреждения те же',!!(await hurt(a)).hurt&&await twins());
  // Испорченное письмо и слишком большое.
  await a.run(()=>{for(const c of links)for(const d of [null,{},{i:3,hurt:{v:1}},{i:3,hurt:{v:1,zones:[],hits:Array(9000).fill([1]),lost:[],spare:[]}}]){c.send([NET43,1,'car','host',1e6,0,d]);c.send([NET43,1,'run','host',1e6,0,d]);c.send([NET43,1,'хлам','host',1e6,0,d])}});await a.wait(.6);ok('испорченное письмо ничего не ломает',await twins());
  const most=await a.run(()=>Math.max(...[...links].map(c=>c.sent.most)));ok('пакет езды одной машины не вырос',most<190,most+' знаков');
  ok('ошибок на страницах нет',!a.errors.length&&!b.errors.length,[...a.errors,...b.errors].slice(0,3).join(' | '))
 }catch(e){ok('игры дошли до конца',false,e.message)}finally{await a?.close();await b?.close();net.stop()}
}
console.log(bad?'\nНе прошло: '+bad:'\nВсё прошло');process.exit(bad?1:0);

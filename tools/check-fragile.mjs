// Проверка ломкого мира без браузера: node tools/check-fragile.mjs. Занимает несколько секунд.
// Машины едут в столбики, конусы, урны и знаки через те же функции, что и в игре. Числа — из docs/исследование-что-ломается.md.
// То же в настоящей игре: node tools/check-knock.mjs. Новый вид предмета — новая строка в THINGS и, если нужно, свой раздел.
import {createRequire} from 'node:module';
const load=createRequire(import.meta.url),C=load('../Bokovoy/crash.js'),I=load('../Bokovoy/impact.js'),P=load('../Bokovoy/drive.js'),F=load('../Bokovoy/fragile.js');
const NAMES=['Mark II','Chaser','Silvia S13','ВАЗ-2107','Porsche 911','McLaren 720S','Supra Mk4','Maserati MC20','Грузовик'],cars=I.bodies.map((_,i)=>i);
let bad=0;const ok=(name,good,text='')=>{if(!good)bad++;console.log((good?'  да  ':'  НЕТ ')+name.padEnd(60)+text)};
const DT=1/120,f=(x,n=1)=>x.toFixed(n);
// Предмет: вид, радиус, высота. Потеря скорости, км/ч: не меньше и не больше.
const THINGS=[['marker','столбик',.06,1.15,0,1],['cone','конус',.24,.7,0,1],['bin','урна',.22,.7,0,1],['tyre','покрышка',.33,.8,0,1],['sign','знак',.06,2.8,2,5]];

// Маленький мир: твёрдое одним списком, как в игре, и ломкое поверх него.
function town(more=[]){
 const list=[...more],near=(x,z,r)=>list.filter(o=>Math.hypot(o.x-x,o.z-z)<r+(o.r||Math.hypot(o.hw,o.hl)));let last=100;
 const w=F.world({
  number:o=>Object.assign(o,{kind:'post',id:++last}),stand:o=>list.push(o),
  take(o){const i=list.indexOf(o);if(i>=0)list.splice(i,1);return()=>list.push(o)},
  park:o=>list.push(o),near,height:(x,z)=>w.hill?.(x,z)??w.snow??0,seen:(x,z)=>w.eye?.(x,z)??false,moved(){}
 });
 return Object.assign(w,{list,near})
}
const one=(kind,o={},more)=>{const [,,r,top]=THINGS.find(t=>t[0]===kind),w=town(more);w.add(kind,{x:0,z:-6,r,top,...o});w.start();return w};
// Машина i едет в этот мир без газа и трения: меняют её только удары. kmh, off — сдвиг вбок, slip — угол заноса.
function ride(w,i,{kmh,off=0,slip=0,sec=1.2,z=0,x=0}){
 const c=C.car(i),m=C.motion(),W=C.world({solids:w.near}),V=kmh/3.6,a={x:x+off,z,yaw:slip,v:V*Math.cos(slip),side:V*Math.sin(slip),spin:0,steer:0},out={c,m,a,hits:[],run:false,lost:0,hard:0,spin:0,w,row:[]};
 for(let t=0;t<sec;t+=DT){
  const r=C.move(c,m,a,DT,W);out.lost=Math.max(out.lost,r.lost);out.hard=Math.max(out.hard,r.hard);out.run||=!!m.run;out.spin=Math.max(out.spin,Math.abs(a.spin));
  for(const h of r.hits){out.hits.push({...h,at:t});if(h.broke)w.knock(h,a,t*1000,I.bodies[i]);else w.lean?.(h,a,t*1000)}
  out.row.push({t,x:a.x,z:a.z,yaw:a.yaw})
 }
 out.gone=kmh-Math.hypot(a.v,a.side)*3.6;return out
}

console.log('Сколько скорости отнимает удар лбом');
for(const [kind,name,,,lo,hi] of THINGS){
 const all=[30,60,90].map(kmh=>cars.map(i=>ride(one(kind),i,{kmh}))),light=all.flatMap(q=>q.slice(0,-1));
 ok(name+': легковая теряет от '+lo+' до '+hi+' км/ч',light.every(r=>r.gone>=lo-1e-6&&r.gone<=hi),all.map(q=>f(Math.min(...q.slice(0,-1).map(r=>r.gone)))+'–'+f(Math.max(...q.slice(0,-1).map(r=>r.gone)))).join(', ')+' на 30, 60, 90');
 ok(name+': сбит с одного раза, машина едет дальше',all.flat().every(r=>r.hits.length===1&&r.hits[0].broke>0&&!r.run&&r.a.z<-8),'грузовик теряет до '+f(Math.max(...all.map(q=>q.at(-1).gone)),2))
}

console.log('\nЗанос, звук и авария смотрят на потерянную скорость');
{
 // Те же удары, что сжигают занос о стену: порог в game.js — 3,5 м/с потери.
 const all=THINGS.flatMap(([kind])=>[60,90,130].flatMap(kmh=>[0,.7,-1.2].flatMap(slip=>cars.slice(0,-1).map(i=>ride(one(kind),i,{kmh,slip,off:.4})))));
 ok('занос не сгорает: боком, носом, на любой скорости',all.every(r=>r.hits.length===1&&r.lost>0&&r.lost<1.5&&r.hard===0),'потеряно до '+f(Math.max(...all.map(r=>r.lost)),2)+' м/с');
 ok('аварии и вмятин нет',all.every(r=>r.hits[0].step===0&&r.hits[0].depth===0&&Object.values(r.c.zones).every(v=>!v)));
 ok('удар знает, на какой скорости сбит предмет',all.every(r=>r.hits[0].broke>r.hits[0].speed*2&&r.hits[0].id>100));
 const corner=THINGS.map(([kind,name,,,,hi])=>[name,hi,Math.max(...cars.slice(0,-1).map(i=>ride(one(kind),i,{kmh:90,off:.75,sec:.35}).spin*57.3))]);
 ok('краем бампера: лёгкое машину не крутит, знак — чуть',corner.every(([,hi,w])=>w<(hi>1?16:3)),corner.map(([n,,w])=>n+' '+f(w)).join(', ')+' °/с');
 const wall={x:0,z:-6,hw:4,hl:.3,top:3,kind:'wall',id:7},hard=ride(town([wall]),0,{kmh:60});ok('о стену потеря прежняя, полная',hard.lost>16&&hard.hits[0].step>=3&&hard.hits[0].broke===undefined,f(hard.lost)+' м/с')
}

console.log('\nПредмет во время удара и рядом с крепким');
{
 // Дерево останавливает машину, столбики стоят перед ним и там, куда её развернёт.
 const tree=()=>({x:0,z:-9,r:.15,top:8,kind:'tree',id:1});let n=0,stuck=0,same=0;
 for(const i of cars.slice(0,-1))for(const off of [0,.5,-.8]){
  const w=town([tree()]);for(const [x,z] of [[.3,-7],[-.6,-7.4],[2.2,-7.5],[-2.2,-7.5],[2,-10],[-2,-10]])w.add('marker',{x,z,r:.06,top:1.15});w.start();
  const r=ride(w,i,{kmh:80,off,sec:2.5}),plain=ride(town([tree()]),i,{kmh:80,off,sec:2.5}),soft=r.hits.filter(h=>h.broke);n+=soft.length;
  if(soft.length!==new Set(soft.map(h=>h.id)).size||soft.length!==w.down.size)stuck++;
  if(r.hits.some(h=>h.id===1&&h.step===plain.hits.find(q=>q.id===1)?.step))same++
 }
 ok('каждый столбик сбит один раз, твёрдого на его месте нет',n>40&&!stuck,n+' сбито, ошибок '+stuck);
 ok('удар в дерево за ним остаётся ударом той же силы',same===(cars.length-1)*3,same+' из '+(cars.length-1)*3)
}

console.log('\nМедленно');
{
 const slow=[1,3,7].map(kmh=>['cone','marker','bin'].map(k=>ride(one(k),0,{kmh,sec:14/kmh*2,z:-3})));
 ok('лёгкое уступает и на ходу пешехода',slow.flat().every(r=>r.w.down.size===1&&r.gone<1),slow.map(q=>q.map(r=>f(r.gone,2)).join(' ')).join(', ')+' км/ч');
 const park=ride(one('sign'),0,{kmh:5,sec:3,z:-3});ok('знак при парковке стоит и держит машину',!park.w.down.size&&park.w.list.length===1&&park.a.z>-4,'машина в '+f(park.a.z+6,2)+' м')
}

console.log('\nКуда и как падает');
// Форма предмета — ящики [полуширина, низ, верх, половина толщины]. LIES — на какой высоте его середина, когда он лежит как надо.
const SHAPE={marker:[[.05,0,1.15,.05]],cone:[[.24,0,.01,.24],[.01,.69,.7,.01]],bin:[[.22,0,.7,.22]],tyre:[[.33,0,.2,.33]],sign:[[.03,0,2.8,.03],[.58,2.2,3.2,.03]]},LIES={marker:.05,cone:.15,bin:.22,tyre:.1,sign:.03};
const shape=(kind,o)=>{const top=Math.max(...SHAPE[kind].map(b=>b[2])),s=Math.sin(o.yaw||0),c=Math.cos(o.yaw||0),pts=[];for(const [x,a,b,z] of SHAPE[kind])for(const i of [-x,x])for(const y of [a,b])for(const k of [-z,z])pts.push([i*c+k*s,y-top/2,k*c-i*s]);return{c:[o.x,top/2,o.z],pts}};
const turn=([x,y,z,w],[a,b,c])=>{const p=2*(y*c-z*b),q=2*(z*a-x*c),r=2*(x*b-y*a);return[a+w*p+y*r-z*q,b+w*q+z*p-x*r,c+w*r+x*q-y*p]};
{
 let through=0,under=0,high=0,late=0,flat=0,jump=0,n=0,way=[1e9,0];
 for(const [kind,,r] of THINGS)for(const kmh of [15,30,60,90,130])for(const off of [-.8,-.3,0,.6])for(const slip of [0,.6,-1.3])for(const i of [0,3,5,I.TRUCK]){
  if(i===I.TRUCK&&slip<-1)continue; // грузовик почти поперёк дороги не ездит
  const o={x:0,z:-6,yaw:.2,r,top:1},w=town(),item=w.add(kind,o);w.start();const car=ride(w,i,{kmh,off,slip,sec:3}),rec=[...w.down.values()][0];if(!rec)continue;
  n++;const S=shape(kind,o),B=I.bodies[i];let last=null,ended=0;
  for(const q of car.row){
   if(q.t*1000<rec.at)continue;
   const P=F.pose(item,rec,q.t-rec.at/1000,S,()=>0),low=Math.min(...S.pts.map(v=>P.p[1]+turn(P.q,v)[1]));under=Math.min(under,low+(rec.bend?.04:0));
   // Сквозь кузов: середина предмета внутри машины и выше бампера. Согнутый знак она переезжает.
   const s=Math.sin(q.yaw),c=Math.cos(q.yaw),X=P.p[0]-q.x,Z=P.p[2]-q.z,lx=X*c-Z*s,lz=X*s+Z*c-B.off;
   if(!rec.bend&&q.t-rec.at/1000>.05&&Math.abs(lx)<B.hw-.12&&Math.abs(lz)<B.hl-.12&&P.p[1]>.35)through++;
   if(last&&!rec.bend)jump=Math.max(jump,Math.hypot(P.p[0]-last[0],P.p[1]-last[1],P.p[2]-last[2])/DT/(kmh/3.6+6));last=P.p;
   if(P.done&&!ended){ended=q.t-rec.at/1000;high=Math.max(high,low);if(!rec.bend)flat=Math.max(flat,P.p[1]-LIES[kind])}
  }
  late=Math.max(late,ended||9);if(!rec.bend&&kmh===90&&kind!=='sign')way=[Math.min(way[0],rec.way),Math.max(way[1],rec.way)]
 }
 ok('не пролетает сквозь машину, которая его сбила',!through,n+' падений, внутри кузова '+through+' шагов');
 ok('не уходит под снег и не висит',under>-.001&&high<.02,f(under*100)+' и '+f(high*100)+' см');
 ok('лежит на боку, щит знака — плашмя',flat<.03,'выше на '+f(flat*100)+' см');
 ok('ложится за секунды, без рывков',late<4&&jump<1.6,'до '+f(late)+' с, скорость до '+f(jump,2)+' от машины');
 ok('на 90 км/ч отлетает на десяток-другой метров',way[0]>10&&way[1]<30,way.map(v=>f(v)).join('–')+' м')
}
{
 const bend=[20,40].map(kmh=>ride(one('sign'),0,{kmh}).w),cut=[50,90].map(kmh=>ride(one('sign'),0,{kmh}).w),rec=w=>[...w.down.values()][0];
 ok('знак: до 45 км/ч гнётся на месте, быстрее срезан',bend.every(w=>rec(w).bend>.8&&rec(w).way===0)&&cut.every(w=>!rec(w).bend&&rec(w).way>3),bend.map(w=>f(rec(w).bend*57.3,0)+'°').join(', ')+'; '+cut.map(w=>f(rec(w).way)+' м').join(', '));
 // Дом в 4 м за столбиком, стоит под углом.
 const wall={x:0,z:-14,hw:9,hl:3.5,yaw:.3,top:5,kind:'wall',id:5};let inside=0,near=1e9;
 for(const off of [-.8,-.4,0,.4,.8]){const w=one('marker',{},[wall]);ride(w,0,{kmh:90,off,sec:.4});const r=rec(w),X=Math.cos(r.dir)*r.way-wall.x,Z=-6+Math.sin(r.dir)*r.way-wall.z,c=Math.cos(.3),s=Math.sin(.3),lx=Math.abs(X*c-Z*s)-9,lz=Math.abs(X*s+Z*c)-3.5;if(lx<0&&lz<0)inside++;near=Math.min(near,Math.max(lx,lz))}
 ok('сквозь стену не улетает',!inside&&near<1.5,'лёг в '+f(near)+' м от стены');
 // Стопка покрышек: три на одном месте.
 const w=town();for(let k=0;k<3;k++)w.add('tyre',{x:0,z:-6,r:.33,top:.8});w.start();const r=ride(w,0,{kmh:60});ok('стопка разлетается вся с одного удара',w.down.size===3&&!w.list.length&&r.gone<2,'потеряно '+f(r.gone)+' км/ч')
}

console.log('\nКто сбит, когда вернётся');
{
 const w=town([{x:30,z:0,hw:2,hl:2,top:3,kind:'wall',id:9}]),firm={x:0,z:-6,r:.06,top:2.8,kind:'post',id:42};w.list.push(firm);
 w.add('sign',firm);w.add('marker',{x:3,z:-6,r:.06,top:1.15});w.add('cone',{x:5,z:-6,r:.24,top:.7});w.start();
 ok('номер прежнего твёрдого не меняется, новое — после всех',firm.id===42&&[...w.items.keys()].join()==='42,101,102',[...w.items.keys()].join(', '));
 const a={x:0,z:-3.8,yaw:0,v:20,side:0,spin:0},h=id=>({id,p:[0,.5,-2.2],dir:[0,0,1],broke:20}),B=I.bodies[0];
 const r=w.knock(h(42),a,1000,B);w.frame(1000);
 ok('сбитое сразу пропадает из твёрдого',r&&!w.near(0,-6,3).includes(firm)&&w.near(3,-6,1).length===1&&w.list.length===3);
 ok('второй раз сбить нельзя, чужой номер отброшен',w.knock(h(42),a,1500,B)===null&&w.knock(h(9),a,1500,B)===null&&w.knock(h(777),a,1500,B)===null&&w.down.get(42)===r);
 ok('запись — простые данные',JSON.stringify(JSON.parse(JSON.stringify(r)))===JSON.stringify(r)&&Object.values(r).every(Number.isFinite),JSON.stringify(r));
 w.frame(5*60e3-1000);ok('без одной секунды пять минут — лежит',w.down.size===1);
 w.eye=()=>true;w.frame(6*60e3);ok('пока на место смотрят, не возвращается',w.down.size===1&&!w.near(0,-6,1).length);
 // Смотрят только туда, где он лежит.
 w.eye=(x,z)=>Math.hypot(x,z+6)>3;w.frame(6*60e3+1000);ok('и пока видно, где он лежит, — тоже',w.down.size===1&&r.way>3);
 w.eye=()=>false;w.frame(6*60e3+2000);ok('отвернулись — стоит на месте, снова твёрдый',!w.down.size&&w.near(0,-6,1)[0]===firm&&firm.id===42);
 ok('и его снова можно сбить',!!w.knock(h(42),a,7*60e3,B)&&w.down.size===1);
 // Снег под лежащим примяли или насыпали: предмет вместе с ним, а не висит. Зовут item.show, картинка тут не нужна.
 {
  const w=town(),o=w.add('marker',{x:0,z:-6,r:.06,top:1.15});let y=null,calls=0;o.show=P=>{y=P&&P.p[1];calls++};w.snow=.1;w.start();w.knock(h(101),a,0,B);
  for(let t=0;t<=5000;t+=20)w.frame(t);const high=y;w.snow=.02;w.frame(6000);const low=y,n=calls;w.frame(7000);w.frame(8000);
  ok('снег под лежащим примялся — опускается вместе с ним',Math.abs(high-low-.08)<1e-6&&calls===n,'на '+((high-low)*100).toFixed(1)+' см')
 }
 // Тот же удар на другом компьютере: сбитое приходит записью.
 const [p,q]=[town(),town()].map(w=>{const o=w.add('marker',{x:0,z:-6,r:.06,top:1.15});w.start();return{w,o}}),rec=p.w.knock(h(101),{...a,x:.4,side:3},50,B);q.w.put(JSON.parse(JSON.stringify(rec)));
 const S=shape('marker',p.o),at=(o,t)=>JSON.stringify(F.pose(o.o,o.w.down.get(101),t,S,()=>0));
 ok('у друга по записи лежит так же',[0,.2,.7,5].every(t=>at(p,t)===at(q,t))&&!q.w.list.length)
}

console.log('\nФонари и столбы линии');
{
 // Фонарь — ящик 30 см, как solid() в игре. Столб линии висит на проводах: до соседних 36 м, провод провисает на 92 см.
 const SPAN=36,ROPE=SPAN+8*.92**2/(3*SPAN),LONG={lamp:[[.08,0,7.6,.08],[.37,7.1,7.7,.37]],line:[[.1,.9,9,.1],[1.77,8.4,8.7,.07]]};
 const tall=(kind,{more,along=0}={})=>{
  const w=town(more),solid=kind==='lamp'?{x:0,z:-6,hw:.15,hl:.15,top:7.6,kind:'post',id:50}:{x:0,z:-6,r:.11,top:9,yaw:along,kind:'post',id:50};w.list.push(solid);
  const it=w.add(kind,solid);if(kind==='line'){it.cut=.9;it.hang=[-1,1].map(k=>[k*SPAN*Math.sin(along),8.81,-6+k*SPAN*Math.cos(along),ROPE])}w.start();return Object.assign(w,{it,solid})
 };
 const body=(kind,o)=>{const top=LONG[kind][0][2],low=LONG[kind][0][1],s=Math.sin(o.yaw||0),c=Math.cos(o.yaw||0),mid=(top+low)/2,pts=[];for(const [x,a,b,z] of LONG[kind])for(const i of [-x,x])for(const y of [a,b])for(const k of [-z,z])pts.push([i*c+k*s,y-mid,k*c-i*s]);return{c:[o.x,mid,o.z],pts}};
 const rec=w=>[...w.down.values()][0],cars7=cars.slice(0,-1),NAME={lamp:'фонарь',line:'столб линии'};
 for(const [kind,lo,hi] of [['lamp',15,20],['line',20,25]]){
  const all=[52,60,90,130].map(kmh=>cars7.map(i=>ride(tall(kind),i,{kmh,sec:1.2})));
  ok(NAME[kind]+': легковая теряет '+lo+'–'+hi+' км/ч',all.flat().every(r=>r.gone>=lo&&r.gone<=hi),all.map(q=>f(Math.min(...q.map(r=>r.gone)))+'–'+f(Math.max(...q.map(r=>r.gone)))).join(', ')+' на 52, 60, 90, 130');
  ok(NAME[kind]+': упал с одного удара, на его месте пусто, машина едет дальше',all.flat().every(r=>r.hits.filter(h=>h.broke).length===1&&r.w.down.size===1&&!r.w.list.length&&!r.run&&r.a.z<-9));
  const slow=[20,30,45].flatMap(kmh=>cars7.map(i=>ride(tall(kind),i,{kmh,sec:1.5})));
  ok(NAME[kind]+': медленнее останавливает машину и остаётся твёрдым',slow.every(r=>r.w.list.length===1&&r.a.z>-5&&!r.hits.some(h=>h.broke)))
 }
 const bent=[15,30,45].map(kmh=>ride(tall('lamp'),0,{kmh,sec:2}).w),tilt=bent.map(w=>rec(w)?.bend*57.3);
 ok('фонарь при этом гнётся от машины, чем быстрее, тем сильнее',tilt.every((v,i)=>v>3&&v<30&&!(v<=tilt[i-1]))&&bent.every(w=>Math.sin(rec(w).dir)<-.9),tilt.map(v=>f(v,0)+'°').join(', '));
 ok('столб линии не гнётся',[20,45].every(kmh=>!ride(tall('line'),0,{kmh,sec:1.5}).w.down.size));
 {const w=ride(tall('lamp'),0,{kmh:30,sec:2}).w,r=ride(w,0,{kmh:80,sec:1});ok('согнутый от сильного удара падает',r.w.down.size===1&&!rec(w).bend&&!w.list.length&&r.a.z<-9)}

 // Поза в каждый миг: spot(точка стоящего предмета) — где она теперь.
 const see=(w,kind,t)=>{const r=rec(w),S=body(kind,w.solid),P=F.pose(w.it,r,t,S,()=>w.snow||0);return{P,r,pts:S.pts.map(p=>{const q=turn(P.q,p);return q.map((v,i)=>v+P.p[i])}),spot:p=>F.place(P,S.c,p)}};
 const END=30,deep=(w,kind)=>Math.min(...see(w,kind,END).pts.map(p=>p[1]));
 for(const kind of ['lamp','line']){
  let through=0,n=0,under=0,jump=0,long=0,far=0,worst='';const [,low,high]=LONG[kind][0];
  for(const kmh of [52,60,75,90,130])for(const off of [-.8,-.3,0,.6])for(const slip of [0,.6,-1.3])for(const i of [0,3,5,I.TRUCK])for(const along of kind==='line'?[0,.4,1.57]:[0]){
   if(i===I.TRUCK&&slip)continue; // грузовик боком не ездит
   const w=tall(kind,{along}),car=ride(w,i,{kmh,off,slip,sec:2.5}),r=rec(w);if(!r)continue;
   n++;const B=I.bodies[i],top=C.SHELL[i]?.top??3.4;let last=null;
   for(const q of car.row){
    const t=q.t-r.at/1000;if(t<0)continue;
    const now=see(w,kind,t),s=Math.sin(q.yaw),c=Math.cos(q.yaw);
    for(let k=0;k<=40;k++){
     const p=now.spot([0,low+(high-low)*k/40,-6]),X=p[0]-q.x,Z=p[2]-q.z,x=X*c-Z*s,z=X*s+Z*c-B.off;
     if(last)jump=Math.max(jump,Math.hypot(...p.map((v,e)=>v-last[k][e]))/DT/(kmh/3.6+8));(now.row??=[]).push(p);
     // Капот ниже крыши. Лежащее машина переезжает.
     if(t>.08&&p[1]>.45&&p[1]<(i<I.TRUCK&&z<-.6?.8:top)-.1&&Math.abs(x)<B.hw-.15&&Math.abs(z)<B.hl-.15){through++;worst||=[kmh,off,slip,i,along,f(t,2)].join(' ')}
    }
    last=now.row;under=Math.min(under,...now.pts.map(p=>p[1]))
   }
   let t=0;while(!see(w,kind,t).P.done&&t<20)t+=.1;long=Math.max(long,t);const e=see(w,kind,END).P.p;far=Math.max(far,Math.hypot(e[0],e[2]+6))
  }
  ok(NAME[kind]+': не пролетает сквозь машину',through<4,n+' падений, внутри кузова '+through+' точек '+worst);
  ok(NAME[kind]+': падает за секунды, без рывков, недалеко',long>1&&long<6&&jump<1.8&&far<30,'до '+f(long)+' с и '+f(far)+' м, скорость до '+f(jump,2)+' от машины');
  ok(NAME[kind]+': под снег не уходит',under>-.15,f(under*100)+' см')
 }
 {
  const all=[52,58,64,70,76,82,88,94,100,106,112,118,124,130].flatMap(kmh=>[-.6,0,.4].flatMap(off=>[0,3,I.TRUCK].map(i=>{const w=tall('lamp');w.snow=.12;ride(w,i,{kmh,off});return w}))),end=all.map(w=>{const q=see(w,'lamp',END);return[q.spot([0,0,-6])[1]-.12,q.spot([0,7.6,-6])[1]-.12,Math.min(...q.pts.map(p=>p[1]))-.12]});
  ok('фонарь лежит на снегу, а не висит',end.every(([a,b,low])=>a>0&&a<.25&&b>.2&&b<.5&&Math.abs(low)<.08),'низ '+f(Math.max(...end.map(e=>e[0]))*100)+' см, верх '+f(Math.max(...end.map(e=>e[1]))*100)+' см, самая нижняя точка '+f(Math.min(...end.map(e=>e[2]))*100)+' см');
  // Дом в 4 м за фонарём, стоит под углом.
  const house={x:0,z:-14,hw:9,hl:3.5,yaw:.3,top:5,kind:'wall',id:5};let inside=0,n=0;
  for(const kmh of [55,90])for(const off of [-.8,0,.6]){const w=tall('lamp',{more:[house]});ride(w,0,{kmh,off,sec:.5});for(let t=0;t<5;t+=.05){const q=see(w,'lamp',t);for(let y=.2;y<7.6;y+=.2){const p=q.spot([0,y,-6]),X=p[0]-house.x,Z=p[2]-house.z,c=Math.cos(.3),s=Math.sin(.3);n++;if(p[1]<4.7&&Math.abs(X*c-Z*s)<8.7&&Math.abs(X*s+Z*c)<3.2)inside++}}}
  ok('в дом фонарь не проваливается',!inside,'внутри '+inside+' точек из '+n)
 }
 {
  const all=[52,75,110].flatMap(kmh=>[0,.5,1.57].flatMap(along=>[0,5,I.TRUCK].map(i=>{const w=tall('line',{along});ride(w,i,{kmh,off:.3});return w}))),end=all.map(w=>{const q=see(w,'line',END),top=q.spot([0,8.81,-6]),low=q.spot([0,.9,-6]);return{top:top[1],low:low[1],side:Math.hypot(low[0],low[2]+6),drift:Math.hypot(top[0],top[2]+6),rope:Math.max(...w.it.hang.map(([x,y,z,size])=>Math.hypot(top[0]-x,top[1]-y,top[2]-z)/size))}}),span=k=>f(Math.min(...end.map(e=>e[k])))+'–'+f(Math.max(...end.map(e=>e[k])));
  ok('столб линии: верх висит на проводах, ниже прежнего',end.every(e=>e.top>6&&e.top<8.5&&e.drift<2.5),span('top')+' м вместо 8.8');
  ok('низ сломан и упёрся в снег в стороне от пня',end.every(e=>e.low<.3&&e.side>1.5),'в '+span('side')+' м');
  ok('провода не вытянулись',end.every(e=>e.rope<1.003),f((Math.max(...end.map(e=>e.rope))-1)*100,2)+' %')
 }
 {
  // Провод из 7 отрезков, как на линии. Натянут, провис, лежит.
  const size=P=>{let l=0;for(let i=0;i<P.length;i+=6)l+=Math.hypot(P[i+3]-P[i],P[i+4]-P[i+1],P[i+5]-P[i+2]);return l},low=P=>Math.min(...P.filter((_,i)=>i%3===1)),flat=()=>0;
  const whole=F.cable([0,8.81,0],[36,8.81,0],ROPE,7,flat),tight=F.cable([0,6.7,0],[36,8.81,0],ROPE,7,flat),loose=F.cable([0,8.81,0],[30,.3,0],ROPE,7,flat);
  ok('провод: целый висит как раньше, концы на своих местах',whole.length===42&&Math.abs(low(whole)-(8.81-.92*48/49))<.002&&whole.slice(0,3).join()==='0,8.81,0'&&whole.slice(-3).join()==='36,8.81,0'&&whole.slice(3,6).join()===whole.slice(6,9).join());
  ok('натянутый почти прямой, лишнее ложится на снег, а не под него',Math.abs(size(tight)-ROPE)<.01&&low(tight)>=6.69&&low(loose)>=.04,f(size(tight),2)+' из '+f(ROPE,2)+' м; ниже всего '+f(low(loose),2)+' м')
 }
 {
  for(const kind of ['lamp','line']){
   const w=tall(kind);ride(w,0,{kmh:80,off:.2});const r=rec(w),q=tall(kind);q.put(JSON.parse(JSON.stringify(r)));
   ok(NAME[kind]+': у друга по записи лежит так же',Object.values(r).every(Number.isFinite)&&[.1,.5,1.3,9].every(t=>JSON.stringify(see(w,kind,t).pts)===JSON.stringify(see(q,kind,t).pts))&&!q.list.length,JSON.stringify(r));
   const at=see(w,kind,END).P.p;w.frame(r.at+1e4);w.eye=(x,z)=>Math.hypot(x-at[0],z-at[2])<1;w.frame(r.at+301e3);const lies=w.down.size;w.eye=()=>false;w.frame(r.at+302e3);
   ok(NAME[kind]+': через пять минут встаёт, но не на глазах',lies===1&&!w.down.size&&w.list.includes(w.solid)&&w.solid.id===50)
  }
  const w=ride(tall('lamp'),0,{kmh:30,sec:2}).w,r=rec(w),q=tall('lamp');q.put(JSON.parse(JSON.stringify(r)));ok('согнутый у друга тоже согнут и твёрд, через пять минут прямой',q.list.length===1&&q.down.size===1&&(w.frame(r.at+302e3),!w.down.size&&w.list.length===1))
 }
}

console.log('\nДеревья');
{
 // Толщина ствола в сантиметрах, высота как у ели такой толщины. Вид по толщине выбирает сам расчёт.
 const wood=(cm,{more,x=0,z=-6}={})=>{const w=town(more),solid={x,z,r:cm/200,top:cm*.52,kind:'tree',id:60},kind=F.tree(solid.r);w.list.push(solid);w.it=kind?w.add(kind,solid):null;w.start();return Object.assign(w,{solid})};
 const cars7=cars.slice(0,-1),rec=w=>[...w.down.values()][0],span=q=>f(Math.min(...q.map(r=>r.gone)))+'–'+f(Math.max(...q.map(r=>r.gone)));
 for(const [name,list,speeds,lo,hi] of [['до 10 см',[4,7,9.9],[15,30,60,90],.5,1.5],['10–15 см',[10.1,12,14.9],[30,60,90],3.2,4.8],['15–20 см',[15.1,18,19.9],[60,75,90],8,10]]){
  const all=speeds.map(kmh=>list.flatMap(cm=>cars7.map(i=>ride(wood(cm),i,{kmh,sec:Math.max(1.2,36/kmh)}))));
  ok(name+': легковая теряет '+lo+'–'+hi+' км/ч',all.flat().every(r=>r.gone>=lo&&r.gone<=hi),all.map(span).join(', ')+' на '+speeds.join(', '));
  ok(name+': упало с одного удара, на его месте пусто, машина едет дальше',all.flat().every(r=>r.hits.filter(h=>h.broke).length===1&&r.w.down.size===1&&!r.w.list.length&&!r.run&&r.a.z<-6))
 }
 const slow=[20,30].flatMap(kmh=>[15.1,18].flatMap(cm=>cars7.map(i=>ride(wood(cm),i,{kmh,sec:1.5}))));
 ok('15–20 см: на 30 км/ч останавливает машину и стоит',slow.every(r=>r.w.list.length===1&&!r.w.down.size&&r.a.z>-5&&!r.hits.some(h=>h.broke)));
 const thick=[60,130,220].flatMap(kmh=>[20.1,24,40].flatMap(cm=>cars.map(i=>ride(wood(cm),i,{kmh,sec:2}))));
 ok('толще 20 см стоит на любой скорости, и от грузовика',!F.tree(.1001)&&thick.every(r=>r.w.list.length===1&&!r.hits.some(h=>h.broke)),'до 220 км/ч');
 const park=[7,12].map(cm=>ride(wood(cm,{z:-4}),0,{kmh:4,sec:4}));ok('на скорости пешехода и тонкое держит машину',park.every(r=>!r.w.down.size&&r.a.z>-2.5));

 // Ствол в каждый миг: точка на высоте y стоящего дерева — где она теперь.
 const ground=w=>(x,z)=>w.hill?.(x,z)??0,trunk=(w,t)=>{const o=w.solid,S={c:[o.x,o.top/2,o.z],pts:[]},P=F.pose(w.it,rec(w),t,S,ground(w));return{done:P.done,at:y=>F.place(P,S.c,[o.x,y,o.z])}};
 for(const [name,cm,speeds] of [['до 10 см',7,[15,30,60,90,130]],['10–15 см',12,[15,30,45,60,90,130]],['15–20 см',18,[52,60,75,90,130]]]){
  const low=F.KINDS[F.tree(cm/200)].cut||0,h=cm*.52;let n=0,through=0,worst='',along=1,late=0,far=0,high=0,under=0,jump=0,park=1e9;
  for(const kmh of speeds)for(const off of [-.8,-.3,0,.6])for(const slip of [0,.6,-1.3])for(const i of [0,3,5,I.TRUCK]){
   if(i===I.TRUCK&&slip)continue;
   const w=wood(cm),car=ride(w,i,{kmh,off,slip,sec:3}),r=rec(w);if(!r)continue;n++;
   const B=I.bodies[i],top=C.SHELL[i]?.top??3.4,from=car.row.find(q=>q.t*1000>=r.at),next=car.row[car.row.indexOf(from)+1];let last=null,close=1e9;
   for(const q of car.row){
    const t=q.t-r.at/1000;if(t<0)continue;const T=trunk(w,t),s=Math.sin(q.yaw),c=Math.cos(q.yaw),now=[];
    for(let k=0;k<=30;k++){
     const p=T.at(low+(h-low)*k/30),X=p[0]-q.x,Z=p[2]-q.z,x=X*c-Z*s,z=X*s+Z*c-B.off;now.push(p);
     if(last&&!r.bend)jump=Math.max(jump,Math.hypot(...p.map((v,e)=>v-last[k][e]))/DT/(kmh/3.6+8));
     // Лежащее и прижатое бампером машина переезжает.
     if(t>.05&&p[1]>.5&&p[1]<(i<I.TRUCK&&z<-.6?.8:top)-.1&&Math.abs(x)<B.hw-.15&&Math.abs(z)<B.hl-.15){through++;worst||=[kmh,off,slip,i,f(t,2),f(p[1],2)].join(' ')}
     under=Math.min(under,p[1])
    }
    last=now
   }
   let t=0;while(!trunk(w,t).done&&t<20)t+=.1;late=Math.max(late,t);
   const e=trunk(w,30),a=e.at(low),b=e.at(h),l=Math.hypot(b[0]-a[0],b[2]-a[2]),V=Math.hypot(next.x-from.x,next.z-from.z);
   along=Math.min(along,((b[0]-a[0])*(next.x-from.x)+(b[2]-a[2])*(next.z-from.z))/l/V);far=Math.max(far,Math.hypot(a[0],a[2]+6));high=Math.max(high,a[1],b[1])
  }
  ok(name+': не проходит сквозь машину',through<n*.02,n+' падений, внутри кузова '+through+' точек '+worst);
  ok(name+': падает по ходу удара',along>.7,'отклонение до '+f(Math.acos(along)*57.3,0)+'°');
  ok(name+': лежит на снегу, под него не уходит',high<.45&&under>-.05,f(under*100)+' и '+f(high*100)+' см');
  ok(name+': падает за секунды, без рывков, недалеко от пня',late<4&&jump<1.8&&far<28,'до '+f(late)+' с и '+f(far)+' м, скорость до '+f(jump,2)+' от машины')
 }
 // Вокруг лес и дом: лежит рядом с крепким стволом, а не сквозь него, и в стену не входит.
 {
  let cross=0,n=0,inside=0,m=0,gap=9;const house={x:0,z:-15,hw:9,hl:3.5,yaw:.3,top:5,kind:'wall',id:5};
  for(const cm of [7,12,18])for(const kmh of [55,75,110])for(const off of [-.6,0,.6]){
   for(const [x,z] of [[0,-9],[.5,-11],[-.8,-10],[2.5,-12],[-3,-13]]){
    const w=wood(cm,{more:[{x,z,r:.15,top:14,kind:'tree',id:1}]});ride(w,0,{kmh,off,sec:14/kmh});if(!rec(w))continue;n++;const e=trunk(w,30);let near=9;for(let y=.4;y<cm*.52;y+=.05){const p=e.at(y);near=Math.min(near,Math.hypot(p[0]-x,p[2]-z)-.15)}gap=Math.min(gap,near);if(near<cm/200-.03)cross++
   }
   const w=wood(cm,{more:[house]});ride(w,0,{kmh,off,sec:14/kmh});m++;for(let t=0;t<5;t+=.05){const T=trunk(w,t);for(let y=.4;y<cm*.52;y+=.2){const p=T.at(y),X=p[0]-house.x,Z=p[2]-house.z,c=Math.cos(.3),s=Math.sin(.3);if(p[1]<4.6&&Math.abs(X*c-Z*s)<8.7&&Math.abs(X*s+Z*c)<3.2)inside++}}
  }
  ok('сквозь крепкое дерево не ложится',n>100&&cross===0,n+' падений, сквозь '+cross+', ближе всего '+f(gap*100)+' см');
  ok('в дом не проваливается',!inside,m+' падений, внутри '+inside+' точек')
 }
 // Неровный снег: вал поперёк пути и склон.
 {
  let under=9,over=0,n=0;const hills=[(x,z)=>.6*Math.exp(-((z+9)**2)/2),(x,z)=>-.06*(z+6),(x,z)=>.1*Math.sin(x*.8)*Math.sin(z*.6),()=>-.11];
  for(const hill of hills)for(const cm of [4,7,12,18])for(const kmh of [55,90])for(const off of [-.5,.4]){
   const w=wood(cm);w.hill=hill;ride(w,0,{kmh,off});const e=trunk(w,30),low=F.KINDS[F.tree(cm/200)].cut||.1;n++;let near=9;for(let k=0;k<=20;k++){const p=e.at(low+(cm*.52-low)*k/20),h=p[1]-hill(p[0],p[2]);under=Math.min(under,h);near=Math.min(near,h)}over=Math.max(over,near)
  }
  ok('на неровном снегу лежит на нём, а не под ним',under>-.15&&over<.25,n+' падений, от '+f(under*100)+' см, просвет до '+f(over*100)+' см')
 }
 {
  let same=0;const list=[[7,40],[12,25],[12,80],[18,70]];
  for(const [cm,kmh] of list){const w=wood(cm);ride(w,0,{kmh,off:.2});const r=rec(w),q=wood(cm);q.put(JSON.parse(JSON.stringify(r)));if(Object.values(r).every(Number.isFinite)&&[.1,.5,1.3,9].every(t=>JSON.stringify([.3,3].map(trunk(w,t).at))===JSON.stringify([.3,3].map(trunk(q,t).at)))&&!q.list.length)same++}
  ok('у друга по записи лежит так же',same===list.length,JSON.stringify(rec(ride(wood(18),0,{kmh:70}).w)));
  const w=ride(wood(18),0,{kmh:70}).w,r=rec(w),tip=trunk(w,30).at(9);w.frame(r.at+1e4);w.eye=(x,z)=>Math.hypot(x-tip[0],z-tip[2])<6;w.frame(r.at+301e3);const lies=w.down.size;w.eye=()=>false;w.frame(r.at+302e3);
  ok('через пять минут встаёт, но не на глазах',lies===1&&!w.down.size&&w.list.includes(w.solid)&&w.solid.id===60)
 }
}

// ---------- Заборы, лавки, поленницы, снеговики ----------
// Вид: название, твёрдое и потеря на 30, 60 и 90 км/ч из таблицы исследования, для машины 1300 кг.
const YARD={
 fence:['забор',{hw:1.6,hl:.1,top:1.1},[3,4,5]],board:['борт катка',{hw:1.9,hl:.07,top:1.1},[3,5,7]],bench:['лавка',{hw:1.175,hl:.305,top:1.15},[3,5,7]],
 snowman:['снеговик',{r:.5,top:1.8},[4,7,11]],logs:['поленница',{hw:1.4,hl:.4,top:1.4},[10,21,32]],rack:['сушилка',{hw:3.45,hl:.1,top:2.1},[2,3,4]]
};
// Предмет с картинкой из ящиков, как в игре: несколько вершин в общей сетке. Части — bits: true, а gone — та, что пропадает.
const BOXES={
 fence:[...Array(11)].map((_,k)=>[-1.45+k*.29,.51,0,.06,.51,.014]),board:[[-1.4,.55,0,.47,.5,.07],[-.47,.55,0,.46,.5,.07],[.47,.55,0,.46,.5,.07],[1.4,.55,0,.47,.5,.07]],
 bench:[...[-.177,0,.177].map(z=>[0,.565,z,1.17,.037,.076]),...[.82,1.01].map(y=>[0,y,.257,1.17,.08,.04]),[-.87,.32,0,.055,.32,.25],[.87,.32,0,.055,.32,.25]],
 snowman:[[0,.48,0,.5,.48,.5,'gone'],[0,1.12,0,.36,.35,.36,'gone'],[0,1.6,0,.25,.24,.25],...[...Array(14)].map((_,k)=>[.25*Math.sin(k*2.4),.3+k*.07,.25*Math.cos(k*2.4),.11+k%3*.03,.1+k%3*.03,.11+k%3*.03])],
 logs:[...Array(105)].map((_,k)=>[-1.1+k%15*.155,.12+Math.floor(k/15)*.135,0,.07,.07,.27]),
 rack:[[-3.4,1.1,0,.045,1.1,.045],[3.4,1.1,0,.045,1.1,.045],[-3.4,2.1,0,.03,.03,.75],[3.4,2.1,0,.03,.03,.75],[0,1.3,0,.7,.65,.02]]
};
function drawn(w,list){
 const P=[],store={},I=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],items=list.map(([kind,o])=>w.add(kind,o,()=>{
  const s=Math.sin(o.yaw||0),c=Math.cos(o.yaw||0);
  for(const [x,y,z,a,b,d,gone] of BOXES[kind])w.more(kind==='rack'?w.part:w.bit(!!gone),()=>{const from=P.length/3;for(const i of [-a,a])for(const j of [-b,b])for(const k of [-d,d])P.push(o.x+(x+i)*c+(z+k)*s,y+j,o.z+(z+k)*c-(x+i)*s);w.note(store,from,8)})
 }));
 const attr=()=>({array:Float32Array.from(P),count:P.length/3,sent:0,addUpdateRange(a,n){this.sent++},needsUpdate:false}),mesh={geometry:{attributes:{position:attr(),normal:attr()}},matrixWorld:{elements:I},userData:{pieces:store.pieces}};
 w.start([{traverse:f=>f(mesh)}]);w.V=mesh.geometry.attributes.position;w.was=Float32Array.from(P);return items
}
// Восемь вершин ящика: середина, низ и верх.
const crate=(w,i)=>{const p=[0,0,0];let low=1e9,high=-1e9;for(let k=i*24;k<i*24+24;k+=3){for(let j=0;j<3;j++)p[j]+=w.V.array[k+j]/8;low=Math.min(low,w.V.array[k+1]);high=Math.max(high,w.V.array[k+1])}return{p,low,high}};
// Забор вдоль x: пролёты по 3,2 м, один ряд. at — где он стоит, z.
const paling=(n=5,at=-6,kind='fence')=>{const w=town();for(let k=0;k<n;k++)w.add(kind,{x:(k-(n-1)/2)*3.2,z:at,hw:1.6,hl:.1,top:1.1,row:'забор 1'});w.start();return w};
console.log('\nЗабор');
{
 // Где бы машина ни въехала: в середину пролёта, в столб между двумя, прямо или наискось.
 const all=[];for(const i of cars.slice(0,-1))for(const kmh of [30,60,90,130])for(const off of [-1.6,-1.1,-.4,0,.8,1.6])for(const slip of [0,.35,-.7])all.push({i,kmh,off,slip,r:ride(paling(),i,{kmh,off,slip,sec:100/kmh})});
 // Поперёк дороги машина длиннее пролёта: тогда падает и третий.
 const n=all.filter(q=>q.slip>=0).map(q=>q.r.w.down.size),wide=all.filter(q=>q.slip<0).map(q=>q.r.w.down.size),share=k=>Math.round(n.filter(v=>v===k).length/n.length*100)+' %';
 ok('удар носом роняет один-два пролёта из пяти, боком до трёх',n.filter(k=>k>2).length<=n.length*.05&&Math.max(...n,...wide)<=3,'один '+share(1)+', два '+share(2)+', три '+share(3));
 ok('машина проходит в дыру насквозь, аварии нет',all.every(({r})=>r.a.z<-9&&!r.run&&r.hard===0));
 ok('на месте упавших твёрдого нет, остальные стоят',all.every(({r})=>r.w.list.length===5-r.w.down.size&&[...r.w.down.keys()].every(id=>!r.w.list.some(o=>o.id===id))))
}
console.log('\nСколько отнимает двор');
for(const [kind,[name,o,want]] of Object.entries(YARD)){
 const got=[30,60,90].map(kmh=>cars.slice(0,-1).flatMap(i=>[0,.6,1.6].map(off=>{const w=kind==='fence'?paling():(w=>(w.add(kind,{x:0,z:-6,...o}),w.start(),w))(town());return ride(w,i,{kmh,off:Math.min(off,(o.hw||o.r)+.5)}).gone*I.bodies[i].m/1300})));
 ok(name+': потеря как в таблице',got.every((q,k)=>q.every(v=>v>want[k]*.75&&v<want[k]*1.25)),got.map((q,k)=>want[k]+' → '+f(Math.min(...q))+'–'+f(Math.max(...q))).join(', '))
}
console.log('\nРассыпается');
for(const kind of ['fence','board','bench','logs','snowman']){
 const [name,o]=YARD[kind],size=BOXES[kind].length;let inside=0,under=1e9,air=0,late=0,far=0,n=0,jump=0,steps=0,parts=0;
 for(const i of [0,3,5])for(const kmh of [45,70,110])for(const off of [-.8,0,.7])for(const slip of [0,.6])for(const yaw of [0,.4]){
  const w=town(),[item]=drawn(w,[[kind,{x:0,z:-6,yaw,...o}]]),car=ride(w,i,{kmh,off,slip,sec:2.5}),rec=[...w.down.values()][0];if(!rec||rec.turn!==undefined)continue;n++;
  // Второй раз те же удары, но с картинкой: ride() только считает.
  const B=I.bodies[i];let was=null,over=0;
  for(const q of car.row){
   if(q.t*1000<rec.at)continue;const t=q.t-rec.at/1000;w.frame(q.t*1000);if(!over&&item.still)over=t;
   const s=Math.sin(q.yaw),c=Math.cos(q.yaw),now=BOXES[kind].map((b,k)=>b[6]?null:crate(w,k));steps+=now.length;
   now.forEach((b,k)=>{
    if(!b)return;under=Math.min(under,b.low);const X=b.p[0]-q.x,Z=b.p[2]-q.z;
    if(t>.12&&Math.abs(X*c-Z*s)<B.hw-.2&&Math.abs(X*s+Z*c-B.off)<B.hl-.2&&b.p[1]>.45)inside++;
    if(was?.[k])jump=Math.max(jump,Math.hypot(...b.p.map((v,j)=>v-was[k].p[j]))/DT/(kmh/3.6*1.7+7))
   });was=now
  }
  for(let t=2.5;t<8;t+=.02)w.frame(rec.at+t*1000);late=Math.max(late,over||(item.still?2.5:9));
  BOXES[kind].forEach((b,k)=>{if(b[6])return;const q=crate(w,k);air=Math.max(air,q.low);far=Math.max(far,Math.hypot(q.p[0],q.p[2]+6))});parts=size
 }
 ok(name+': части не висят и не под снегом',n>60&&under>-.02&&air<.03,parts+' частей, '+f(under*100)+' и '+f(air*100)+' см');
 ok(name+': части не летят сквозь машину',inside<steps*.004,'внутри кузова '+f(inside/steps*100,2)+' % времени');
 ok(name+': ложатся за секунды, без рывков, недалеко',late<4&&jump<1.6&&far<45,f(late)+' с, до '+f(far)+' м')
}
{
 // За забором большая куча с крутым боком, по длине всей дороги. Доски летят к ней.
 const hill=(x,z)=>Math.min(2.2,Math.max(0,1.5*(-9-z+.25*Math.sin(x*1.7))));let deep=0,high=0,n=0;
 for(const [kind,o] of [['bench',YARD.bench[1]],['board',YARD.board[1]]])for(const kmh of [50,70,100])for(const off of [-.8,0,.7])for(const yaw of [0,.5]){
  const w=town();w.hill=hill;drawn(w,[[kind,{x:0,z:-6,yaw,...o}]]);ride(w,0,{kmh,off,sec:1});const rec=[...w.down.values()][0];if(!rec||rec.turn!==undefined)continue;for(let t=0;t<8;t+=.05)w.frame(rec.at+t*1000);
  BOXES[kind].forEach((b,k)=>{let low=1e9;for(let v=k*24;v<k*24+24;v+=3)low=Math.min(low,w.V.array[v+1]-hill(w.V.array[v],w.V.array[v+2]));deep=Math.min(deep,low);if(w.V.array[k*24+1]>.5)high++;n++})
 }
 ok('у большой кучи длинные доски не ложатся концом вглубь неё',n>80&&deep>-.3,n+' частей, на куче '+high+', глубже всего '+f(-deep*100)+' см')
}
{
 // Тот же удар у друга, возврат, работа видеокарты.
 const o={x:2,z:-6,yaw:.4,...YARD.logs[1]},[p,q]=[town(),town()].map(w=>{drawn(w,[['logs',{...o}],['bench',{x:9,z:-6,...YARD.bench[1]}]]);return w});ride(p,0,{kmh:70,x:2,sec:1});
 const rec=p.down.get(101);q.put(JSON.parse(JSON.stringify(rec)));let same=0;
 for(const t of [0,.2,.6,1.3,6]){for(const w of [p,q])w.frame(rec.at+t*1000);if(p.V.array.every((v,k)=>v===q.V.array[k]))same++}
 ok('у друга по записи каждая часть лежит там же',same===5&&!!rec&&Object.values(rec).every(Number.isFinite),JSON.stringify(rec));
 p.V.sent=0;q.down.clear();const [r]=[town()];drawn(r,[['logs',{...o}]]);ride(r,0,{kmh:70,x:2,sec:1});r.V.sent=0;r.frame(r.down.get(101).at+300);ok('сто частей уходят видеокарте одним куском за кадр',r.V.sent===1,r.V.sent+'');
 p.frame(rec.at+6*60e3);ok('через пять минут всё целое, вершина в вершину',!p.down.size&&p.V.array.every((v,k)=>v===p.was[k])&&p.near(2,-6,.5)[0]?.id===101)
}

console.log('\nЛавку сдвигает, и она остаётся твёрдой');
{
 const B=YARD.bench[1],one=(kmh,o={},more,opt)=>{const w=town(more),[item]=drawn(w,[['bench',{x:0,z:-6,...B,...o}]]);return{w,item,r:ride(w,0,{kmh,sec:20/kmh,...opt})}},end=(w,t=9e3)=>{for(let k=0;k<=t;k+=50)w.frame(k)};
 const slid=[15,25,35].map(kmh=>one(kmh)),at=slid.map(({w,item})=>{end(w);return item.spot});
 ok('медленнее 40 км/ч едет целой, быстрее ломается',at.every((s,k)=>s&&s.z<-6.2&&slid[k].w.list.length===1&&slid[k].w.list[0]===s)&&!one(60).item.spot&&!one(60).w.list.length,at.map(s=>f(-6-s.z)).join(', ')+' м');
 const bench=slid[1],box=[...Array(7)].map((_,k)=>crate(bench.w,k)),mid=box.reduce((s,b)=>[s[0]+b.p[0]/7,s[1]+b.p[2]/7],[0,0]);
 ok('картинка там же, где твёрдое, и на снегу',Math.hypot(mid[0]-at[1].x,mid[1]-at[1].z)<.25&&Math.abs(Math.min(...box.map(b=>b.low)))<.001,f(Math.hypot(mid[0]-at[1].x,mid[1]-at[1].z)*100)+' см');
 // Второй удар: по уже сдвинутой, медленно и быстро.
 const again=kmh=>{const {w,item}=one(25);end(w);const s=item.spot,z=s.z,first=[...w.down.values()][0];const c=C.car(0),m=C.motion(),W=C.world({solids:w.near}),a={x:s.x,z:z+4,yaw:0,v:kmh/3.6,side:0,spin:0,steer:0};let n=0;for(let t=0;t<.5;t+=DT)for(const h of C.move(c,m,a,DT,W).hits)if(h.broke&&w.knock(h,a,1e4+t*1000,I.bodies[0]))n++;for(let k=0;k<6e3;k+=50)w.frame(1.05e4+k);return{w,item,z,n,first}};
 const slow=again(25),fast=again(80);
 ok('сдвинутую толкает дальше, а быстрый удар ломает',slow.n>0&&slow.item.spot?.z<slow.z-.2&&slow.w.list.length===1&&fast.n===1&&!fast.item.spot&&!fast.w.list.length&&crate(fast.w,0).p[2]<fast.z,f(slow.z-slow.item.spot?.z)+' м');
 fast.w.frame(7*60e3);slow.w.frame(7*60e3);ok('возвращается домой целой',[slow,fast].every(({w,item})=>!item.spot&&w.list.length===1&&w.list[0].x===0&&w.list[0].z===-6&&w.V.array.every((v,k)=>v===w.was[k])));
 // Стена позади: лавка упирается, в стену не входит.
 const wall=(z,yaw=0)=>({x:0,z,hw:6,hl:.3,top:3,yaw,kind:'wall',id:7});let into=0,n=0;
 for(const z of [-7,-7.6,-8.5,-10])for(const yaw of [0,.3])for(const off of [-1,0,.8])for(const kmh of [20,35]){const {w,item}=one(kmh,{yaw:.2},[wall(z,yaw)],{off});n++;end(w);if(item.spot&&I.boxBox(item.spot,wall(z,yaw)))into++}
 ok('упирается в стену, а не проходит в неё',!into,n+' ударов, внутри '+into);
 // Прижатую к стене медленный толчок не ломает: она держит машину. Быстрый — раздавит.
 const press=kmh=>{const {w,item}=one(kmh,{},[wall(-6.65)],{sec:40/kmh});end(w);return{w,item}},soft=press(8),crush=press(30);
 ok('у стены медленный толчок держит, от быстрого ломается',!!soft.item.spot&&soft.w.list.length===2&&!crush.item.spot&&crush.w.list.length===1);
 // Машина за ней едет, лавка едет впереди. Одно и то же место они не занимают.
 let deep=0;for(const kmh of [15,30,38])for(const off of [-1.4,-.5,0,1])for(const slip of [0,.8]){const w=town(),[item]=drawn(w,[['bench',{x:0,z:-6,...B}]]),c=C.car(0),m=C.motion(),W=C.world({solids:w.near}),V=kmh/3.6,a={x:off,z:-1,yaw:slip,v:V*Math.cos(slip),side:V*Math.sin(slip),spin:0,steer:0};
  for(let t=0;t<2;t+=DT){for(const h of C.move(c,m,a,DT,W).hits)if(h.broke)w.knock(h,a,t*1000,I.bodies[0]);w.frame(t*1000);if(item.spot){const q=I.boxBox({...I.bodies[0],x:a.x,z:a.z,yaw:a.yaw},item.spot);if(q)deep=Math.max(deep,...q.P.map(p=>p.p))}}}
 ok('машина толкает её перед собой, а не проезжает насквозь',deep<.3,'глубже всего '+f(deep*100)+' см')
 // Запись аварии уже взяла сдвинутую лавку в соседи, и тут лавку толкают ещё раз, к машине и с поворотом.
 // Машина должна задеть её на новом месте.
 const gap=[0,.4,-.9].map(yaw=>{
  const w=town(),[item]=drawn(w,[['bench',{x:0,z:-9,...B}]]),id=item.solid.id,put=(at,way,turn,s)=>{w.put({id,at,dir:Math.PI/2,way,v:Math.sqrt(2*way*.6*9.8),bend:0,turn,x:s.x,z:s.z,yaw:s.yaw||0});for(let k=0;k<3e3;k+=50)w.frame(at+k)};
  put(0,1,0,item.solid);const a={x:0,z:-2.5,yaw:0,v:12,side:0,spin:0,steer:0},r=C.begin(0,C.motion(),a,C.world({solids:w.near}),[]);C.extend(r,2);const held=r.s.near.includes(item.spot);
  put(1e4,1.7,yaw,item.spot);C.extend(r,60);const h=r.hits.find(h=>h.id===id),p=h&&C.sample(r,h.t);if(!held||!p)return 9;
  // Нос в миг касания против самой близкой к машине точки лавки.
  const {hl,off}=I.bodies[0],{z,hw,hl:d}=item.spot;return Math.abs(p.z-hl+off-(z+Math.abs(Math.sin(yaw))*hw+Math.cos(yaw)*d))
 });
 ok('запись аварии видит лавку там, где она стоит сейчас',gap.every(g=>g<.25),gap.map(g=>g>8?'не задела':f(g*100)+' см').join(', '));
 // Лавка едет, а машину уже ведёт запись: рядом дерево. Координаты машины остаются числами.
 let q=11,lost=0,both=0;const rnd=(a,b)=>a+(b-a)*((q=q*16807%2147483647)/2147483647);
 for(let k=0;k<350;k++){
  const i=k%I.TRUCK,V=rnd(20,115)/3.6,slip=rnd(0,1)<.5?rnd(-.3,.3):rnd(-1.6,1.6),a={x:rnd(-1.6,1.6),z:0,yaw:slip,v:V*Math.cos(slip),side:V*Math.sin(slip),spin:0,steer:0},w=town([{x:rnd(-1.5,1.5),z:-6-rnd(1.5,9),r:.2,top:8,kind:'tree',id:7}]),[item]=drawn(w,[['bench',{x:0,z:-6,...B,yaw:rnd(-1.5,1.5)}]]),c=C.car(i),m=C.motion(),W=C.world({solids:w.near});let seen=false;
  for(let t=0;t<2&&Number.isFinite(a.x+a.z+a.yaw+a.v);t+=DT){for(const h of C.move(c,m,a,DT,W).hits)if(h.broke)w.knock(h,a,t*1000,I.bodies[i]);w.frame(t*1000);seen||=!!m.run&&!!item.spot}
  if(!Number.isFinite(a.x+a.z+a.yaw+a.v))lost++;if(seen)both++
 }
 ok('лавка едет, а машину ведёт запись: координаты целы',!lost&&both>20,both+' таких случаев, пропала '+lost)
}

{
 // Тяжёлое без частей: так поедет машина под снегом. Вид здесь временный, числа — из таблицы исследования.
 F.KINDS.test={loss:[[30,15],[60,30],[90,45]],turn:1,far:1,slide:1e9,kick:1.1,grip:.35};
 const go=(kmh,more,o={})=>{const w=town(more);w.add('test',{x:0,z:-7,hw:.9,hl:2.2,yaw:Math.PI/2,top:1.4,kind:'car',...o});w.start();const c=C.car(0),m=C.motion(),W=C.world({solids:w.near}),a={x:.3,z:0,yaw:0,v:kmh/3.6,side:0,spin:0,steer:0};let first=0,deep=0;const item=[...w.items.values()][0];
  for(let t=0;t<3;t+=DT){for(const h of C.move(c,m,a,DT,W).hits)if(h.broke){first||=h.speed*3.6*I.bodies[0].m/1300;w.knock(h,a,t*1000,I.bodies[0])}w.frame(t*1000);if(item.spot){const q=I.boxBox({...I.bodies[0],x:a.x,z:a.z,yaw:a.yaw},item.spot);if(q)deep=Math.max(deep,...q.P.map(p=>p.p))}}return{w,item,a,first,deep,m}};
 const free=[30,60,90].map(kmh=>go(kmh)),stuck=go(30,[{x:0,z:-10,hw:8,hl:1,top:4,kind:'wall',id:7}]);
 ok('тяжёлое без частей тоже едет и остаётся твёрдым',free.every(q=>q.item.spot&&q.w.list.length===1&&q.item.spot.z<-7.5&&q.deep<.4),free.map(q=>f(q.first)+' км/ч, '+f(-7-q.item.spot.z)+' м').join('; ')+'; глубже всего '+f(Math.max(...free.map(q=>q.deep))*100)+' см');
 ok('прижатое к стене держит машину',stuck.w.list.length===2&&stuck.a.z>-7&&!I.boxBox(stuck.item.spot||stuck.item.solid,stuck.w.list[0]),'машина в '+f(stuck.a.z+7)+' м');
 delete F.KINDS.test
}

console.log('\nГнётся и рассыпается кучей');
{
 const w=[30,60,110].map(kmh=>{const w=town(),[item]=drawn(w,[['rack',{x:0,z:-6,yaw:.3,...YARD.rack[1]}]]),r=ride(w,0,{kmh,off:.5,slip:.4});for(let t=0;t<4e3;t+=20)w.frame(t);return{w,item,r,rec:[...w.down.values()][0],low:Math.min(...BOXES.rack.map((_,k)=>crate(w,k).low)),high:Math.max(...BOXES.rack.map((_,k)=>crate(w,k).high))}});
 ok('сушилка гнётся на месте, под снег не уходит',w.every(({w,rec,low,high})=>rec?.bend>.8&&rec.way===0&&!w.list.length&&low>-.07&&high<1.7),w.map(q=>f(q.rec.bend*57.3,0)+'°, верх '+f(q.high)+' м').join('; '));
 // Куча у гаража: девять покрышек в трёх стопках. Одна потеря на всю кучу, как в исследовании.
 const heap=()=>{const w=town();for(const [x,z,n] of [[0,0,4],[.75,.1,3],[.3,.72,2]])for(let k=0;k<n;k++)w.add('tyre',{x,z:z-6,r:.33,top:n*.21,row:'покрышки'});w.start();return w};
 const all=[30,60,90].flatMap(kmh=>[-.6,0,.4,1].flatMap(off=>[0,.7].map(slip=>ride(heap(),0,{kmh,off,slip}))));
 ok('куча покрышек отнимает до 1 км/ч, а не за каждую',all.every(r=>r.gone<1&&r.w.down.size>3&&r.hard===0),'до '+f(Math.max(...all.map(r=>r.gone)),2)+' км/ч, сбито '+Math.min(...all.map(r=>r.w.down.size))+'–'+Math.max(...all.map(r=>r.w.down.size)))
}
console.log(bad?'\nНе прошло: '+bad:'\nВсё в порядке');process.exit(bad?1:0);

// Проверка ломкого мира без браузера: node tools/check-fragile.mjs. Занимает несколько секунд.
// Машины едут в столбики, конусы, урны и знаки через те же функции, что и в игре. Числа — из docs/исследование-что-ломается.md.
// То же в настоящей игре: node tools/check-knock.mjs. Новый вид предмета — новая строка в THINGS и, если нужно, свой раздел.
import {createRequire} from 'node:module';
const load=createRequire(import.meta.url),C=load('../Bokovoy/crash.js'),I=load('../Bokovoy/impact.js'),P=load('../Bokovoy/drive.js'),F=load('../Bokovoy/fragile.js');
const NAMES=['Mark II','Chaser','Silvia S13','ВАЗ-2107','Porsche 911','McLaren 720S','Supra Mk4','Грузовик'],cars=[0,1,2,3,4,5,6,7];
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
  near,height:()=>w.snow||0,seen:(x,z)=>w.eye?.(x,z)??false,moved(){}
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
 const all=[30,60,90].map(kmh=>cars.map(i=>ride(one(kind),i,{kmh}))),light=all.flatMap(q=>q.slice(0,7));
 ok(name+': легковая теряет от '+lo+' до '+hi+' км/ч',light.every(r=>r.gone>=lo-1e-6&&r.gone<=hi),all.map(q=>f(Math.min(...q.slice(0,7).map(r=>r.gone)))+'–'+f(Math.max(...q.slice(0,7).map(r=>r.gone)))).join(', ')+' на 30, 60, 90');
 ok(name+': сбит с одного раза, машина едет дальше',all.flat().every(r=>r.hits.length===1&&r.hits[0].broke>0&&!r.run&&r.a.z<-8),'грузовик теряет до '+f(Math.max(...all.map(q=>q[7].gone)),2))
}

console.log('\nЗанос, звук и авария смотрят на потерянную скорость');
{
 // Те же удары, что сжигают занос о стену: порог в game.js — 3,5 м/с потери.
 const all=THINGS.flatMap(([kind])=>[60,90,130].flatMap(kmh=>[0,.7,-1.2].flatMap(slip=>cars.slice(0,7).map(i=>ride(one(kind),i,{kmh,slip,off:.4})))));
 ok('занос не сгорает: боком, носом, на любой скорости',all.every(r=>r.hits.length===1&&r.lost>0&&r.lost<1.5&&r.hard===0),'потеряно до '+f(Math.max(...all.map(r=>r.lost)),2)+' м/с');
 ok('аварии и вмятин нет',all.every(r=>r.hits[0].step===0&&r.hits[0].depth===0&&Object.values(r.c.zones).every(v=>!v)));
 ok('удар знает, на какой скорости сбит предмет',all.every(r=>r.hits[0].broke>r.hits[0].speed*2&&r.hits[0].id>100));
 const corner=THINGS.map(([kind,name,,,,hi])=>[name,hi,Math.max(...cars.slice(0,7).map(i=>ride(one(kind),i,{kmh:90,off:.75,sec:.35}).spin*57.3))]);
 ok('краем бампера: лёгкое машину не крутит, знак — чуть',corner.every(([,hi,w])=>w<(hi>1?16:3)),corner.map(([n,,w])=>n+' '+f(w)).join(', ')+' °/с');
 const wall={x:0,z:-6,hw:4,hl:.3,top:3,kind:'wall',id:7},hard=ride(town([wall]),0,{kmh:60});ok('о стену потеря прежняя, полная',hard.lost>16&&hard.hits[0].step>=3&&hard.hits[0].broke===undefined,f(hard.lost)+' м/с')
}

console.log('\nПредмет во время удара и рядом с крепким');
{
 // Дерево останавливает машину, столбики стоят перед ним и там, куда её развернёт.
 const tree=()=>({x:0,z:-9,r:.15,top:8,kind:'tree',id:1});let n=0,stuck=0,same=0;
 for(const i of cars.slice(0,7))for(const off of [0,.5,-.8]){
  const w=town([tree()]);for(const [x,z] of [[.3,-7],[-.6,-7.4],[2.2,-7.5],[-2.2,-7.5],[2,-10],[-2,-10]])w.add('marker',{x,z,r:.06,top:1.15});w.start();
  const r=ride(w,i,{kmh:80,off,sec:2.5}),plain=ride(town([tree()]),i,{kmh:80,off,sec:2.5}),soft=r.hits.filter(h=>h.broke);n+=soft.length;
  if(soft.length!==new Set(soft.map(h=>h.id)).size||soft.length!==w.down.size)stuck++;
  if(r.hits.some(h=>h.id===1&&h.step===plain.hits.find(q=>q.id===1)?.step))same++
 }
 ok('каждый столбик сбит один раз, твёрдого на его месте нет',n>40&&!stuck,n+' сбито, ошибок '+stuck);
 ok('удар в дерево за ним остаётся ударом той же силы',same===21,same+' из 21')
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
 for(const [kind,,r] of THINGS)for(const kmh of [15,30,60,90,130])for(const off of [-.8,-.3,0,.6])for(const slip of [0,.6,-1.3])for(const i of [0,3,5,7]){
  if(i===7&&slip<-1)continue; // грузовик почти поперёк дороги не ездит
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
 const rec=w=>[...w.down.values()][0],cars7=cars.slice(0,7),NAME={lamp:'фонарь',line:'столб линии'};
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
  for(const kmh of [52,60,75,90,130])for(const off of [-.8,-.3,0,.6])for(const slip of [0,.6,-1.3])for(const i of [0,3,5,7])for(const along of kind==='line'?[0,.4,1.57]:[0]){
   if(i===7&&slip)continue; // грузовик боком не ездит
   const w=tall(kind,{along}),car=ride(w,i,{kmh,off,slip,sec:2.5}),r=rec(w);if(!r)continue;
   n++;const B=I.bodies[i],top=C.SHELL[i]?.top??3.4;let last=null;
   for(const q of car.row){
    const t=q.t-r.at/1000;if(t<0)continue;
    const now=see(w,kind,t),s=Math.sin(q.yaw),c=Math.cos(q.yaw);
    for(let k=0;k<=40;k++){
     const p=now.spot([0,low+(high-low)*k/40,-6]),X=p[0]-q.x,Z=p[2]-q.z,x=X*c-Z*s,z=X*s+Z*c-B.off;
     if(last)jump=Math.max(jump,Math.hypot(...p.map((v,e)=>v-last[k][e]))/DT/(kmh/3.6+8));(now.row??=[]).push(p);
     // Капот ниже крыши. Лежащее машина переезжает.
     if(t>.08&&p[1]>.45&&p[1]<(i<7&&z<-.6?.8:top)-.1&&Math.abs(x)<B.hw-.15&&Math.abs(z)<B.hl-.15){through++;worst||=[kmh,off,slip,i,along,f(t,2)].join(' ')}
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
  const all=[52,58,64,70,76,82,88,94,100,106,112,118,124,130].flatMap(kmh=>[-.6,0,.4].flatMap(off=>[0,3,7].map(i=>{const w=tall('lamp');w.snow=.12;ride(w,i,{kmh,off});return w}))),end=all.map(w=>{const q=see(w,'lamp',END);return[q.spot([0,0,-6])[1]-.12,q.spot([0,7.6,-6])[1]-.12,Math.min(...q.pts.map(p=>p[1]))-.12]});
  ok('фонарь лежит на снегу, а не висит',end.every(([a,b,low])=>a>0&&a<.25&&b>.2&&b<.5&&Math.abs(low)<.08),'низ '+f(Math.max(...end.map(e=>e[0]))*100)+' см, верх '+f(Math.max(...end.map(e=>e[1]))*100)+' см, самая нижняя точка '+f(Math.min(...end.map(e=>e[2]))*100)+' см');
  // Дом в 4 м за фонарём, стоит под углом.
  const house={x:0,z:-14,hw:9,hl:3.5,yaw:.3,top:5,kind:'wall',id:5};let inside=0,n=0;
  for(const kmh of [55,90])for(const off of [-.8,0,.6]){const w=tall('lamp',{more:[house]});ride(w,0,{kmh,off,sec:.5});for(let t=0;t<5;t+=.05){const q=see(w,'lamp',t);for(let y=.2;y<7.6;y+=.2){const p=q.spot([0,y,-6]),X=p[0]-house.x,Z=p[2]-house.z,c=Math.cos(.3),s=Math.sin(.3);n++;if(p[1]<4.7&&Math.abs(X*c-Z*s)<8.7&&Math.abs(X*s+Z*c)<3.2)inside++}}}
  ok('в дом фонарь не проваливается',!inside,'внутри '+inside+' точек из '+n)
 }
 {
  const all=[52,75,110].flatMap(kmh=>[0,.5,1.57].flatMap(along=>[0,5,7].map(i=>{const w=tall('line',{along});ride(w,i,{kmh,off:.3});return w}))),end=all.map(w=>{const q=see(w,'line',END),top=q.spot([0,8.81,-6]),low=q.spot([0,.9,-6]);return{top:top[1],low:low[1],side:Math.hypot(low[0],low[2]+6),drift:Math.hypot(top[0],top[2]+6),rope:Math.max(...w.it.hang.map(([x,y,z,size])=>Math.hypot(top[0]-x,top[1]-y,top[2]-z)/size))}}),span=k=>f(Math.min(...end.map(e=>e[k])))+'–'+f(Math.max(...end.map(e=>e[k])));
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
console.log(bad?'\nНе прошло: '+bad:'\nВсё в порядке');process.exit(bad?1:0);

// Детали, стёкла и фары: что решает расчёт из Bokovoy/crash.js и что от этого видно в настоящей игре.
// Запуск: node tools/check-parts.mjs, около минуты. С ключом --calc — только расчёт, без окна, две секунды.
// Расчёт проверяется у каждой машины из BODY, а окно — у одной: node tools/check-parts.mjs 3 — у ВАЗ, без номера — у Mark II.
// Ожидания взяты из плана аварий и docs/решения-аварии.md, а не из кода.
import {createRequire} from 'node:module';
const need=createRequire(import.meta.url),C=need('../Bokovoy/crash.js'),I=need('../Bokovoy/impact.js'),D=need('../Bokovoy/debris.js');
let bad=0;const ok=(name,good,text='')=>{if(!good)bad++;console.log((good?'  да  ':'  НЕТ ')+name.padEnd(62)+text);return good};
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);

// Готовые машины и где у них что, м: нос, корма, борт, угол, крыша, передняя и задняя дверь, переднее крыло.
// Для окна: deck — где смотреть под капот сверху и на какой он высоте, arch — где смотреть под крыло, see — кусок кузова от x, y, z до x, y, z,
// который принадлежит только этой детали, и его отделка, если это не краска, eye — где на экране середина обзора водителя.
// steps — три скорости для детали, если у этой машины она держится слабее обычного. deep — докуда в снег уходит середина лежащей детали,
// если не на 5 см: узкий бампер тонет глубже широкого, но верх его виден всегда.
const BODY={
 0:{name:'Mark II',nose:-2.25,tail:2.51,side:.89,corner:[.65,-2.2],roof:[-.4,1.33,.1],doors:[-.3,.7],wing:-1.4,eye:[.5,.19,.69,.44],deck:[[-1.7,-1.4,-1.15],.95],arch:[-1.6,-1.35,-1.05],
  see:{bumperF:[[-.8,.8],[.2,.56],[-3,-1.9]],bumperR:[[-.8,.8],[.2,.55],[2.2,3]],hood:[[-.45,.45],[.76,1],[-1.85,-1.05]],lid:[[-.6,.6],[.93,1.03],[1.95,2.4]],mirrorL:[[-1.1,-.88],[.9,1.1],[-.7,-.4]],wingR:[[.76,.9],[.45,.9],[-1.6,-1]],doorFL:[[-.9,-.75],[.4,.85],[-.7,.2]]}},
 3:{name:'ВАЗ-2107',nose:-1.86,tail:2.26,side:.83,corner:[.6,-1.84],roof:[-.37,1.37,.15],doors:[-.22,.68],wing:-1.2,eye:[.31,.19,.5,.44],steps:{wingR:[22,50,75]},deep:-.1,deck:[[-1.3,-1.1,-.9],.88],arch:[-1.5,-1.25,-.95],
  see:{bumperF:[[-.8,.8],[.34,.5],[-3,-1.7],'silver'],bumperR:[[-.8,.8],[.34,.53],[2.05,3],'silver'],hood:[[-.45,.45],[.72,1],[-1.7,-.95]],lid:[[-.55,.55],[.8,1.03],[1.65,2.1]],mirrorL:[[-1.1,-.8],[.85,1.1],[-.8,-.3],'.'],wingR:[[.755,.9],[.45,.85],[-1.55,-.85]],doorFL:[[-.9,-.74],[.4,.8],[-.55,.15]]}}
},CAR=+(process.argv.slice(2).find(a=>a in BODY)??0);
// Удары с настоящих сторон. Скорость поперёк препятствия, км/ч.
const TREE={kind:'tree',r:.17},WALL={kind:'wall',r:2.5},on=(o,p,dir)=>kmh=>({...o,p,dir,panel:-1,speed:kmh/3.6});
const hitsOf=({nose,tail,side,corner:[x,z],roof,doors:[front,rear],wing})=>({
 'дерево в середину':on(TREE,[0,.5,nose],[0,0,1]),'дерево в левый угол':on(TREE,[-x,.5,z],[0,0,1]),'дерево в правый угол':on(TREE,[x,.5,z],[0,0,1]),'стена спереди':on(WALL,[0,.5,nose],[0,0,1]),
 'дерево сзади':on(TREE,[.1,.5,tail],[0,0,-1]),'стена сзади':on(WALL,[0,.5,tail],[0,0,-1]),'дерево в левую дверь':on(TREE,[-side,.5,front],[1,0,0]),'дерево в правую дверь':on(TREE,[side,.5,front],[-1,0,0]),
 'дерево в заднюю левую':on(TREE,[-side,.5,rear],[1,0,0]),'дерево в заднюю правую':on(TREE,[side,.5,rear],[-1,0,0]),'стена в левый борт':on(WALL,[-side,.5,0],[1,0,0]),'стена в правый борт':on(WALL,[side,.5,0],[-1,0,0]),
 'дерево в левое крыло':on(TREE,[-side,.5,wing],[1,0,0]),'крыша о снег':on({kind:'snow',r:.45},roof,[0,-1,0])
});
const HITS=Object.fromEntries(Object.entries(BODY).map(([i,b])=>[i,hitsOf(b)])),hitOf=i=>HITS[i]||HITS[0];
const beatBy=(i,list)=>{const c=C.car(i),told=[];for(const [name,kmh] of list)told.push(...C.hit(c,hitOf(i)[name](kmh)).events);return{c,told}};
// Шаг детали: 0 на месте, 1 болтается, 2 отлетела.
const step=(c,id)=>c.lost.includes(id)?2:C.parts(c).loose[id]?1:0;
const SPEEDS=[10,18,22,26,30,35,40,45,50,55,60,65,70,75,80,90,100,110];

for(const ME of Object.keys(BODY).map(Number)){
const HIT=HITS[ME],beat=list=>beatBy(ME,list),{nose}=BODY[ME];
console.log((ME?'\n':'')+BODY[ME].name+'\n\nВмятина, болтается, отлетело');
for(const [name,id,hit,crash] of [['передний бампер','bumperF','дерево в середину'],['задний бампер','bumperR','дерево сзади'],['капот','hood','дерево в середину'],['крышка багажника','lid','дерево сзади'],['левое зеркало','mirrorL','дерево в левую дверь'],['правое зеркало','mirrorR','дерево в правую дверь'],
 ['спойлер','spoiler','дерево сзади'],['левый порог обвеса','sillL','дерево в левую дверь'],['правый порог обвеса','sillR','дерево в правую дверь'],['левое переднее крыло','wingL','дерево в левый угол',1],['правое переднее крыло','wingR','дерево в правый угол',1]]){
 // Два удара не одинаковы, поэтому граница шага может гулять, но не больше чем на 15 км/ч.
 const row=SPEEDS.map(v=>step(beat([[hit,v]]).c,id)),first=n=>SPEEDS[row.findIndex(s=>s>=n)];
 ok(name+': все три шага по порядку',row[0]===0&&row[1]===0&&first(1)<first(2)&&row.at(-1)===2&&row.every((s,k)=>row.every((q,j)=>SPEEDS[k]<SPEEDS[j]+15||s>=q)),'болтается с '+first(1)+', отлетает с '+first(2)+' км/ч');
 if(crash)ok(name+': отлетает только в аварии',first(2)>=60)
}
console.log('\nСобытия: что оторвалось и разбилось, где и с какой скоростью');
{
 const {c,told}=beat([['дерево в середину',65]]),lost=told.filter(e=>e.what==='lost'),fine=l=>l.length===3&&l.every(Number.isFinite);
 ok('у каждого события деталь, точка и скорость',told.length>2&&told.every(e=>['loose','lost','broken','cracked'].includes(e.what)&&typeof e.part==='string'&&fine(e.p)&&fine(e.v)&&fine(e.w)&&e.speed>17&&e.speed<19),told.map(e=>e.what+' '+e.part).join(', '));
 const b=lost.find(e=>e.part==='bumperF');ok('бампер отлетает с места, где он был',b&&b.p[2]<nose+.65&&Math.abs(b.p[0])<.3&&b.p[1]>.2&&b.p[1]<.7,b?.p.map(v=>v.toFixed(2)).join(' '));
 ok('дальше он летит вперёд, как ехала машина, но не быстрее',b.v[2]<-3&&b.v[2]>-22,b.v.map(v=>v.toFixed(1)).join(' ')+' м/с');
 ok('об одном и том же говорится один раз',new Set(told.map(e=>e.what+e.part)).size===told.length);
 const more=['дерево в середину','дерево в левую дверь','стена сзади','крыша о снег'].flatMap(n=>[45,50,70].map(v=>[n,v])),all=beat(more),gone=all.told.filter(e=>e.what==='lost'||e.what==='broken').map(e=>e.part);
 ok('оторвалось один раз за всю жизнь машины',new Set(gone).size===gone.length&&gone.every(k=>all.c.lost.includes(k)),gone.length+' событий');
 const weak=beat([['дерево в середину',12],['дерево в левую дверь',14],['дерево сзади',10]]);ok('царапины ничего не отрывают и не бьют',!weak.told.length&&!weak.c.lost.length);
 // Машина ехала боком и крутилась: деталь улетает туда же.
 const d=C.car(ME),e=C.hit(d,HIT['дерево в левую дверь'](50),{v:[-14,0,-3],w:[0,2,0]}).events.find(e=>e.part==='mirrorL');ok('скорость детали берётся от движения машины',e&&e.v[0]<-2&&e.v[0]>-16,e?.v.map(v=>v.toFixed(1)).join(' '));
}
console.log('\nСтёкла: разбито то, что задело');
{
 const glass=(...l)=>beat(l).c.lost.filter(k=>k.startsWith('glass')).sort().join(' '),was=(name,got,want)=>ok(name,got===want,got||'целы');
 was('в лоб на 50: стёкла целы',glass(['дерево в середину',50]),'');was('в переднюю дверь на 40: только её окно',glass(['дерево в левую дверь',40]),'glassFL');was('в заднюю дверь на 40: только её окно',glass(['дерево в заднюю правую',40]),'glassRR');
 was('в дверь на 18: окно держится',glass(['дерево в левую дверь',18]),'');was('в крыло на 50: окна целы',glass(['дерево в левое крыло',50]),'');was('сзади на 30: стекло цело',glass(['дерево сзади',30]),'');was('сзади на 60: рассыпалось заднее',glass(['дерево сзади',60]),'glassB');
 const wall=glass(['стена в левый борт',60]);ok('стеной в борт на 60: оба окна этого борта, другой цел',wall.includes('glassFL')&&wall.includes('glassRL')&&!/F?R$/.test(wall.replace('glassRL','')),wall);
 const roof=glass(['крыша о снег',35]);ok('на крышу: окна со стороны удара',roof.includes('glassFL')&&roof.includes('glassRL'),roof);
 const bits=beat([['дерево в левую дверь',40]]).told.filter(e=>e.what==='broken');ok('об этом есть событие с местом окна',bits.length===1&&bits[0].part==='glassFL'&&bits[0].p[0]<-.4&&bits[0].p[1]>.8);
 const cracks=(...l)=>C.parts(beat(l).c).cracks;
 ok('лобовое трескается, но не выпадает',cracks(['дерево в середину',90]).length===1&&cracks(['крыша о снег',35]).length===1&&!beat([['дерево в середину',90],['крыша о снег',50],['дерево в середину',90],['крыша о снег',60]]).told.some(e=>e.part==='screen'&&e.what!=='cracked'));
 ok('лобовое цело, если его не задело',!cracks(['дерево в середину',45]).length&&!cracks(['дерево сзади',110]).length&&!cracks(['дерево в заднюю левую',60]).length);
 const q=cracks(['крыша о снег',35])[0];ok('у трещины есть место и размер',q.p[0]<0&&q.p[1]>1.1&&q.r>.3&&q.r<1.2,JSON.stringify(q));
 ok('трещин не больше трёх',cracks(...Array(9).fill(0).map((_,k)=>[k%2?'крыша о снег':'дерево в левую дверь',40+k*5])).length<=3)
}
console.log('\nФары и фонари');
{
 const lamps=(...l)=>C.lamps(beat(l).c),show=q=>[q.L,q.R,q.tailL,q.tailR].join(' ');
 ok('целая машина светит всем',show(lamps())==='1 1 1 1');
 const side=lamps(['дерево в левый угол',35]);ok('в левый угол на 35: левая погасла, правая цела',side.L===0&&side.R===1&&side.tailL===1,show(side));
 let least=9;for(const a in HIT)for(const v of [40,70,100]){const q=lamps([a,v],['стена спереди',90],['дерево в левый угол',v],['дерево в правый угол',90],['стена сзади',90]);least=Math.min(least,q.L+q.R)}ok('после любых ударов одна фара немного светит',least>=.2&&least<=.5,'сила '+least);
 const both=beat([['дерево в левый угол',60],['дерево в правый угол',60]]).c,q=C.lamps(both);ok('светит та, что разбилась последней',q.L===0&&q.R>.1&&q.R<.6,show(q));
 const back=lamps(['стена сзади',60]);ok('фонари гаснут совсем',back.tailL===0&&back.tailR===0&&back.L===1,show(back))
}
console.log('\nДвери, спойлер и чего на машине нет');
{
 let off=0,n=0,jam=0;for(const name in HIT)for(const v of [30,40,50,60,70,80]){const {c}=beat([[name,v]]);n++;if(c.lost.some(k=>k.startsWith('door')))off++;if(Object.keys(C.parts(c).loose).some(k=>k.startsWith('door')))jam++}
 ok('до 80 км/ч дверь мнётся и отходит, но не отлетает',off===0&&jam>3,'отошла '+jam+' раз из '+n);
 const twice=beat([['дерево в левую дверь',70],['дерево в левую дверь',70],['дерево в левую дверь',70]]);ok('снова и снова в ту же дверь — отлетает с зеркалом и стеклом',['doorFL','mirrorL','glassFL'].every(k=>twice.c.lost.includes(k)));
 const lid=beat([['дерево сзади',110]]);ok('крышка уносит спойлер с собой',lid.c.lost.includes('lid')&&lid.c.lost.includes('spoiler'));
 const bare=C.car(ME);bare.none=['spoiler','sillL','sillR'];const told=[80,80,80].flatMap(v=>['дерево сзади','дерево в левую дверь'].flatMap(k=>C.hit(bare,HIT[k](v)).events));
 ok('чего на машине нет, то не отрывается',told.length>4&&!told.some(e=>bare.none.includes(e.part))&&!bare.lost.some(k=>bare.none.includes(k)))
}
console.log('\nСостояние зависит только от списка');
{
 const list=[['дерево в левый угол',38],['дерево в левую дверь',45],['стена сзади',40],['крыша о снег',30],['дерево в середину',62],['дерево в правую дверь',35]],a=beat(list),b=beat(list),all=c=>[c.lost,C.parts(c),C.lamps(c)];
 ok('те же удары — те же потери и события',same(a,b)&&a.c.lost.length>5,a.c.lost.join(' '));ok('записали и прочитали — то же самое',same(all(JSON.parse(JSON.stringify(a.c))),all(a.c)));
 const half=beat(list.slice(0,3)).c,copy=JSON.parse(JSON.stringify(half));C.parts(half);for(const [n,v] of list.slice(3)){C.hit(half,HIT[n](v));C.hit(copy,HIT[n](v))}ok('прочитанная машина теряет дальше то же самое',same(all(half),all(copy))&&same(all(half),all(a.c)));
 const d=beat(list).c;C.mend(d);ok('после ремонта машина как новая',same(d,C.car(ME))&&!Object.keys(C.parts(d).loose).length&&C.lamps(d).L===1);C.hit(d,HIT['дерево в середину'](30));ok('и снова бьётся с самого начала',same(all(d),all(beat([['дерево в середину',30]]).c)));
 const e=C.car(ME);e.lost.push('bumperF','wheelFL');ok('потерянное, про которое удары не знают, тоже потеряно',step(e,'bumperF')===2&&!C.parts(e).loose.bumperF&&!C.hit(e,HIT['дерево в середину'](70)).events.some(e=>e.part==='bumperF'))
}
console.log('\nНа ходу');
{
 // Настоящий удар: машина едет в дерево, расчёт отдаёт события в тот же шаг, что и сам удар.
 const drive=(kmh,x=0,o={})=>{const c=C.car(ME),m=C.motion(),w=C.world({solids:()=>[{x,z:-4,r:.17,top:8,kind:'tree',id:1}]}),a={x:0,z:0,yaw:0,v:kmh/3.6,side:0,spin:0,...o},out=[];let t=0;for(;t<3;t+=C.DT){const r=C.move(c,m,a,C.DT,w);for(const h of r.hits)for(const e of h.events)out.push({...e,t,at:h})}return{c,out}};
 const r=drive(70);ok('в дерево на 70: события пришли вместе с ударом',r.out.some(e=>e.part==='bumperF'&&e.what==='lost')&&r.out.every(e=>e.t===r.out[0].t),r.out.map(e=>e.what+' '+e.part).join(', '));
 const b=r.out.find(e=>e.part==='bumperF');ok('бампер летит с долей скорости машины',b.v[2]<-19.4*.2&&b.v[2]>-19.4*.8,b.v.map(v=>v.toFixed(1)).join(' ')+' м/с из 19.4');
 ok('расчёт вперёд ничего не отрывает дважды',new Set(r.out.map(e=>e.what+e.part)).size===r.out.length&&same(r.c.lost.slice().sort(),[...new Set(r.c.lost)].sort()));
 const s=drive(0,3.2,{z:-3.7,side:14});ok('боком в дерево: зеркало и окно со своей стороны',s.c.lost.includes('mirrorR')&&!s.c.lost.some(k=>k==='mirrorL'||k==='glassFL'),s.c.lost.join(' '));
 // Цена: удар по самой побитой машине.
 const c=C.car(ME);for(let k=0;k<40;k++)C.hit(c,HIT[Object.keys(HIT)[k%14]](20+k));const copy=JSON.stringify(c);const ms=[];for(let k=0;k<60;k++){const q=JSON.parse(copy);C.parts(q);const from=performance.now();C.hit(q,HIT['стена спереди'](70));ms.push(performance.now()-from)}const mid=ms.sort((a,b)=>a-b)[30];ok('решение укладывается в 2 мс',mid<2,mid.toFixed(2)+' мс, в списке '+c.hits.length+' ударов')
}
}
console.log('\nПравила — данные машины');
{
 const own=k=>!k.startsWith('wheel'),rest=[1,2,3,4,5,6,7,8].filter(i=>!C.PARTS[i]),none=rest.map(i=>{const c=C.car(i);return Object.values(HITS[0]).flatMap(h=>C.hit(c,h(90)).events).filter(e=>own(e.part)).length+c.lost.filter(own).length});ok('машина без своих данных теряет только колёса',none.every(n=>!n),'без данных: '+(rest.join(', ')||'нет'));
 ok('у каждой машины с данными есть проверка',[1,2,3,4,5,6,7,8].every(i=>!C.PARTS[i]||i in BODY));
 // Своя запись у другой машины: металлический бампер, который держится крепче, и единственная фара.
 // Запись подставная и на время, у машины, которой своя ещё не досталась.
 const any=rest[0]??1,mine=C.PARTS[any],z=I.bodies[any].off-I.bodies[any].hl;C.PARTS[any]={parts:{bumperF:{at:[[0,.45,z+.06]],ties:[[-.6,.45,z+.26],[.6,.45,z+.26]],give:.2,last:2,jolt:40,m:9,fly:[.16,.07,.03,.4]}},glass:{lampL:{at:[[-.6,.65,z+.11]],give:.03}},screen:null};
 const row=[30,50,110].map(v=>step(beatBy(any,[['дерево в середину',v]]).c,'bumperF'));ok('другая машина — только другая запись',row[0]===0&&row[1]===1&&row[2]===2&&beatBy(any,[['дерево в левый угол',60]]).c.lost.includes('lampL'),row.join(' '));if(mine)C.PARTS[any]=mine;else delete C.PARTS[any];
 // Железный бампер ВАЗ: держится дольше пластикового, уходит целиком, номер уносит только передний — сзади номер стоит на кузове.
 const off=(i,id,hit)=>SPEEDS.find(v=>step(beatBy(i,[[hit,v]]).c,id)===2),front=beatBy(3,[['дерево в середину',70]]),back=beatBy(3,[['стена сзади',20],['дерево сзади',45],['дерево сзади',45]]);
 ok('ВАЗ: бампер держится дольше, чем у Mark II',off(3,'bumperF','дерево в середину')>off(0,'bumperF','дерево в середину')&&off(3,'bumperR','дерево сзади')>=off(0,'bumperR','дерево сзади'),off(3,'bumperF','дерево в середину')+' и '+off(0,'bumperF','дерево в середину')+' км/ч');
 const gone=front.told.find(e=>e.part==='bumperF'&&e.what==='lost'),rear=back.told.find(e=>e.part==='bumperR'&&e.what==='lost');ok('ВАЗ: передний улетает с номером, задний один',same(gone?.with,['plateF'])&&same(rear?.with,[]),[gone,rear].map(e=>e?.part+' + '+(e?.with.join()||'ничего')).join(', '));
 ok('ВАЗ: бампер звучит железом, у Mark II — пластиком',gone.voice==='beam'&&!beatBy(0,[['дерево в середину',60]]).told.some(e=>e.voice))
}
console.log('\nОбломок падает и ложится');
{
 // Земля с уклоном: обломок должен лечь на неё, а не в неё, и заснуть.
 const land=(x,z)=>.3+x*.03,turn=(q,p)=>{const [x,y,z,w]=q,[a,b,c]=p,u=2*(y*c-z*b),v=2*(z*a-x*c),t=2*(x*b-y*a);return[a+w*u+y*t-z*v,b+w*v+z*u-x*t,c+w*t+x*v-y*u]};
 const list=[['бампер',[.82,.2,.25],[1,1.5,-9],[3,2,-1]],['капот',[.7,.06,.6],[.5,4,-12],[-5,.5,1]],['зеркало',[.1,.06,.06],[-3,1.5,-10],[6,-7,3]],['номер',[.26,.06,.01],[1,2,-6],[0,9,4]],['дверь',[.05,.4,.5],[-3,1,-5],[1,0,3]]].map(([name,box,v,w])=>{const W=D.world({height:land});return{W,box,o:W.add({part:name,m:5,box,v,w,p:[0,1,0]})}});
 const far=list.map(({W,o,box})=>{let t=0;for(;t<12&&!(o.still>.5);t+=1/60)W.step(1/60);const [low,x,z]=[0,1,2,3,4,5,6,7].map(c=>{const a=box.map((b,e)=>c>>e&1?b:-b),[r0,r1,r2]=turn(o.q,a);return[o.p[1]+r1-land(o.p[0]+r0,o.p[2]+r2),r0,r2]}).sort((a,b)=>a[0]-b[0])[0];return{t,gap:low,far:Math.hypot(o.p[0],o.p[2]),flat:Math.abs(o.p[1]-land(o.p[0],o.p[2]))}});
 ok('каждый лёг и уснул',far.every(o=>o.t<10),far.map(o=>o.t.toFixed(1)).join(', ')+' с');ok('на снегу, а не под ним и не в воздухе',far.every(o=>o.gap>-.06&&o.gap<.04),far.map(o=>(o.gap*100).toFixed(1)).join(', ')+' см');
 ok('лежит плашмя',list.every((o,i)=>far[i].flat<Math.min(...o.box)+.12));ok('отлетел недалеко',far.every(o=>o.far>.5&&o.far<25),far.map(o=>o.far.toFixed(1)).join(', ')+' м')
}
if(process.argv.includes('--calc')){console.log(bad?'\nНе прошло: '+bad:'\nВсё в порядке');process.exit(bad?1:0)}

// ---------- Настоящая игра ----------
const {withGame}=await import('./game.mjs');
const ready=async()=>{const from=performance.now();while(!dents.ready(auto)&&performance.now()-from<60000)await new Promise(requestAnimationFrame);return performance.now()-from},tick=n=>new Promise(done=>{const f=()=>n--?requestAnimationFrame(f):done();f()});
// Дерево, к которому можно подъехать с юга: вокруг и на пути ничего твёрдого.
const lonely=()=>{const near=(x,z,r)=>solidsNear(x,z,r).length;for(const l of hardGrid.values())for(const t of l)if(t.kind==='tree'&&t.r>.12&&t.r<.25&&!t.post&&Math.abs(t.x)<1000&&Math.abs(t.z)<1000&&near(t.x,t.z,4)===1&&near(t.x,t.z+7,3)===0&&near(t.x,t.z+14,3)===0)return{x:t.x,z:t.z};return null};
await withGame({w:960,h:540,life:420},async game=>{
 // Пока игра готовит детали, в кадр не должно попасть то, чей шейдер ещё собирается: такой кадр стоит полсекунды.
 const soon=await game.run(i=>new Promise(done=>{const R=ren.render,from=performance.now();let early=0,seen=0;save.index=i;rebuild();ren.render=function(s,...a){if(s===scene)scene.traverseVisible(o=>{if(o.name!=='chips')return;seen++;if(!ren.properties.get(o.material).programs?.size||!shaders03.ready(o.material))early++});return R.call(this,s,...a)};
  const f=()=>{if((!dents.ready(auto)||!seen)&&performance.now()-from<60000)return requestAnimationFrame(f);ren.render=R;done({early,seen})};f()}),CAR,{limit:90});
 ok('крошка появляется в кадре, когда её шейдер готов',soon.seen>0&&!soon.early,'раньше времени '+soon.early);
 await game.run(()=>{
  mskHour=()=>12;Object.assign(cfg(),{color:'#8f2a22',kit:true,wing:2,lightsOn:false});rebuild();
  window.whole=()=>{carCrash.mend(carDamage());debris.clear()};
  window.blow=(h,v)=>{const r=carCrash.hit(carDamage(),{...h,speed:v/3.6});for(const e of r.events)torn07(auto,e);return r.events};
  // Все видимые треугольники машины сейчас: [имя, отделка, место на экране машины]. Без водителя и мотора проекта.
  window.tris=test=>{let n=0;const M=auto.body.matrixWorld.clone().invert(),v=V();auto.root.updateMatrixWorld(true);auto.body.traverseVisible(m=>{if(!m.isMesh||!test(m))return;for(let p=m;p;p=p.parent)if(p===auto.driver)return;const a=m.geometry.attributes.rest||m.geometry.attributes.position,ix=m.geometry.index,k=ix?ix.count:a.count;for(let q=0;q<k;q+=3)if(test(m,v.fromBufferAttribute(a,ix?ix.getX(q):q)))n++});return n};
  // Снимок одной машины без мира, 320×180. inside — из-за руля.
  window.photo=(at,look=[0,.6,0])=>{const seen=scene.children.map(c=>c.visible),p=cam.position.clone(),q=cam.quaternion.clone();for(const c of scene.children)if(!c.isLight)c.visible=c===auto.root;auto.root.updateMatrixWorld(true);cam.position.set(...at).applyMatrix4(auto.root.matrixWorld);cam.lookAt(V(...look).applyMatrix4(auto.root.matrixWorld));cam.updateMatrixWorld();ren.render(scene,cam);const d=grab();scene.children.forEach((c,i)=>c.visible=seen[i]);cam.position.copy(p);cam.quaternion.copy(q);cam.updateMatrixWorld();return d};
  window.grab=()=>{const c=document.createElement('canvas');c.width=320;c.height=180;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(ren.domElement,0,0,320,180);return x.getImageData(0,0,320,180).data};
  // Насколько отличаются снимки в прямоугольнике, доли кадра: доля точек, %.
  window.differ=(a,b,[x0,y0,x1,y1]=[0,0,1,1],lim=40)=>{let n=0,k=0;for(let y=Math.round(y0*180);y<y1*180;y++)for(let x=Math.round(x0*320);x<x1*320;x++){const i=(y*320+x)*4;k++;if(Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2])>lim)n++}return n/k*100};
  window.bright=(a,[x0,y0,x1,y1])=>{let s=0,k=0;for(let y=Math.round(y0*180);y<y1*180;y++)for(let x=Math.round(x0*320);x<x1*320;x++){const i=(y*320+x)*4;k++;s+=a[i]+a[i+1]+a[i+2]}return s/k/3};
 });
 await game.seat(CAR,{x:-300,z:-400,yaw:0,speed:0});await game.run(ready,{limit:90});await game.wait(1.5);
 const ME=BODY[CAR],T=HITS[CAR];

 console.log('\nТри шага на экране: '+ME.name);
 // Для каждой детали: её кусок машины целиком, удар, скорости трёх шагов.
 const at=name=>{const {p,dir,kind,r}=T[name](36);return{p,dir,kind,r,panel:-1}};
 for(const [name,id,hit,usual] of [['передний бампер','bumperF','дерево в середину',[20,36,70]],['задний бампер','bumperR','дерево сзади',[20,36,70]],['капот','hood','дерево в середину',[25,60,120]],
  ['крышка багажника','lid','дерево сзади',[25,50,95]],['левое зеркало','mirrorL','дерево в левую дверь',[16,30,60]],['правое крыло','wingR','дерево в правый угол',[30,50,75]],['левая дверь','doorFL','дерево в левую дверь',[25,60,115]]]){
  const out=[],speeds=ME.steps?.[id]||usual;for(const v of speeds){await game.run(()=>whole());await game.wait(.15);out.push(await game.run(async(h,v,id,box,tick)=>{
   tick=eval(tick);const skin=new RegExp('^('+(box[3]||'paint')+')'),inside=(m,p)=>!p?skin.test(m.name):['x','y','z'].every((k,e)=>p[k]>=box[e][0]&&p[k]<=box[e][1]),was=tris(inside),told=blow(h,v);await tick(50);
   // Насколько деталь ушла от того места, где её оставила вмятина.
   let far=0;const part=[];auto.body.traverseVisible(m=>{if(m.isMesh&&m.userData.part===id)part.push(m)});auto.root.updateMatrixWorld(true);const M=auto.body.matrixWorld.clone().invert(),p=V(),q=V();for(const m of part){const a=m.geometry.attributes.position,ix=m.geometry.index;for(let i=0;i<ix.count;i+=9){p.fromBufferAttribute(a,ix.getX(i));q.copy(p).applyMatrix4(m.matrixWorld).applyMatrix4(M);far=Math.max(far,p.distanceTo(q))}}
   return{was,now:tris(inside),far,bits:debris.items.filter(o=>o.part===id).length,state:told.filter(e=>e.part===id).map(e=>e.what).join()}
  },at(hit),v,id,ME.see[id],String(tick)))}
  const [a,b,c]=out;ok(name+': мнётся, висит, отлетает',a.was>5&&a.now>a.was*.6&&a.far===0&&b.now>b.was*.6&&b.far>.02&&b.far<.6&&!b.bits&&c.now===0&&c.bits===1,'на '+speeds.join(', ')+' км/ч; висит на '+(b.far*100).toFixed(0)+' см ниже'+(c.now?', осталось '+c.now:''))
 }

 console.log('\nПод деталями нутро');
 const bare=await game.run(async(front,side,back,{nose,tail,side:edge,deck:[rows,top],arch},tick)=>{
  tick=eval(tick);const ray=new T.Raycaster(),see=(from,dir)=>{ray.set(V(...from).applyMatrix4(auto.body.matrixWorld),V(...dir).transformDirection(auto.body.matrixWorld));const l=[];auto.root.updateMatrixWorld(true);auto.root.traverseVisible(m=>{if(m.isMesh&&!m.material.transparent&&m.name!=='gap')l.push(m)});const h=ray.intersectObjects(l,false)[0];return h?h.distance:9};
  const out={};
  whole();await tick(3);blow(front,110);await tick(60);out.nose=[];for(const x of [-.6,-.4,-.2,0,.2,.4,.6])for(const y of [.38,.47,.55])out.nose.push(see([x,y,-4],[0,0,1])-(4+nose+.05));
  out.deck=[];for(const x of [-.4,-.2,0,.2,.4])for(const z of rows)out.deck.push(see([x,2,z],[0,-1,0])-(2-top));
  whole();await tick(3);blow(side,80);await tick(60);out.wing=[];for(const y of [.72,.8])for(const z of arch)out.wing.push(see([-2,y,z],[1,0,0])-(2-edge+.04));
  whole();await tick(3);blow(back,70);await tick(60);out.tail=[];for(const x of [-.6,-.3,0,.3,.6])for(const y of [.4,.48,.6])out.tail.push(see([x,y,5],[0,0,-1])-(5-tail+.01));
  whole();await tick(3);return out
 },at('дерево в середину'),at('дерево в левый угол'),at('дерево сзади'),ME,String(tick));
 // Глубина, на которой взгляд упирается в железо, от прежней поверхности: насквозь не видно нигде, а чаще всего железо близко.
 for(const [k,name,far] of [['nose','бампером',1],['deck','капотом',.9],['wing','крылом',1.6],['tail','задним бампером',1]]){const l=bare[k].sort((a,b)=>a-b);ok('под '+name+' железо, а не пустота',l.at(-1)<far&&l[l.length>>1]<.6,'обычно в '+l[l.length>>1].toFixed(2)+' м, самое дальнее '+l.at(-1).toFixed(2)+' м')}

 console.log('\nСтёкла и водитель');
 const glass=await game.run(async(door,roof,rear,front,tick)=>{
  tick=eval(tick);const panes=(p,lo,hi)=>tris((m,v)=>!v?m.name==='glass'&&m.userData.panel===p:true),man=()=>{let on=0;auto.driver.traverseVisible(m=>{if(m.isMesh)on++});return on+(man13.visible&&man13.parent?1:0)};
  // Царапина далеко в стороне: машина цела, но на экране уже та её копия, которая бьётся.
  const touch=()=>carDamage().hits.push({p:[60,0,60],dir:[0,0,1],speed:1,kind:'wall',r:.5,seed:1,depth:0,from:0});
  whole();await tick(3);touch();await tick(5);const all=[7,8,9,10].map(p=>panes(p));blow(door,40);await tick(60);const side=[7,8,9,10].map(p=>panes(p));whole();await tick(3);blow(rear,70);await tick(60);const back=[7,8,9,10].map(p=>panes(p));
  whole();await tick(3);touch();await tick(5);const a=photo([0,1.7,-3.4],[0,1.05,0]);const b=photo([0,1.7,-3.4],[0,1.05,0]);const d0=man();blow(roof,35);blow(front,100);await tick(60);const top=[7,8,9,10].map(p=>panes(p)),web=photo([0,1.7,-3.4],[0,1.05,0]);const d1=man();
  return{all,side,back,top,noise:differ(a,b),web:differ(a,web,[.35,.3,.65,.6]),d0,d1}
 },at('дерево в левую дверь'),{...at('крыша о снег')},at('дерево сзади'),at('дерево в середину'),String(tick));
 ok('в дверь: высыпалось её окно, остальные целы',glass.side[2]>0&&glass.side[2]<glass.all[2]*.8&&[0,1,3].every(i=>glass.side[i]===glass.all[i]),glass.side.join(' ')+' из '+glass.all.join(' '));
 ok('сзади: заднего нет, боковые целы',glass.back[1]===0&&[0,2,3].every(i=>glass.back[i]===glass.all[i]));ok('лобовое всегда на месте и в трещинах',glass.top[0]===glass.all[0]&&glass.web>2,'изменилось '+glass.web.toFixed(1)+' % вида спереди');
 ok('водитель остаётся в машине',glass.d0>0&&glass.d1===glass.d0);
 // Крышей о снег — над пассажиром: руль у машин стоит с разных сторон.
 const beside=at('крыша о снег');beside.p=[Math.abs(beside.p[0])*(ME.eye[0]<.5?1:-1),...beside.p.slice(1)];
 const seat=await game.run(async(front,roof,eye,tick)=>{
  tick=eval(tick);whole();await tick(3);view=1;look=0;await tick(20);const m=()=>{let c=null;interior.traverse(o=>{if(o.isMesh&&o.material.uniforms?.crackAt)c=o});return c};
  // Тот же кадр с трещинами и без них: видно только их.
  blow(front,100);blow(roof,32);await tick(60);const c=m(),shot=on=>{c.material.visible=on;post.render(scene,cam);inside(performance.now()+1e4,0);return grab()};const off=shot(false),on=shot(true);const R={seen:c.visible,mid:differ(off,on,eye,20),all:differ(off,on,[0,0,1,1],20)};view=0;whole();await tick(3);R.after=c.visible;return R
 },at('дерево в середину'),beside,ME.eye,String(tick));
 ok('из салона трещины видны, а середина обзора чистая',seat.seen&&seat.all>.6&&seat.mid<.5&&seat.all>seat.mid*4,'весь вид '+seat.all.toFixed(1)+' %, середина '+seat.mid.toFixed(1)+' %');

 console.log('\nФары ночью');
 const night=await game.run(async(left,wall,rear,tick)=>{
  tick=eval(tick);mskHour=()=>0;auto.headlights=true;whole();const old=camera;camera=(...a)=>{old(...a);cam.position.set(state.x,7,state.z-3);cam.lookAt(state.x,0,state.z-9);cam.updateMatrixWorld()};await tick(90);
  // Свет на снегу слева и справа перед машиной, без тёмного леса.
  const L=[.3,.45,.5,.8],R=[.5,.45,.7,.8],look=()=>{const a=grab();return[bright(a,L),bright(a,R)]},halos=()=>auto.halos.map(h=>h.visible?+h.material.opacity.toFixed(2):0),grabbed=async()=>{await tick(3);post.render(scene,cam);return{light:look(),halos:halos()}},out={};
  out.both=await grabbed();blow(left,38);await tick(50);out.one=await grabbed();blow(wall,80);await tick(50);out.last=await grabbed();auto.headlights=false;await tick(60);out.none=await grabbed();auto.headlights=true;await tick(60);
  const tail=()=>{const v=air.ground.tail.value;return v};whole();await tick(5);out.tail=tail();blow(rear,60);await tick(50);out.dark=tail();camera=old;mskHour=()=>12;auto.headlights=false;whole();await tick(60);return out
 },at('дерево в левый угол'),at('стена спереди'),at('стена сзади'),String(tick),{limit:120});
 const lit=k=>night[k].light[0]+night[k].light[1]-night.none.light[0]-night.none.light[1];
 ok('одна разбита: светит другая',night.one.halos[0]===0&&night.one.halos[1]>.5&&lit('one')<lit('both')*.85&&lit('one')>lit('both')*.2,'свет на снегу '+(lit('one')/lit('both')*100).toFixed(0)+' % от целых');
 ok('обе разбиты: одна ещё немного светит',night.last.halos.filter(v=>v>0).length===1&&lit('last')>lit('both')*.04&&lit('last')<lit('one'),(lit('last')/lit('both')*100).toFixed(0)+' %');
 ok('разбитые задние фонари гаснут',night.tail>0&&night.dark===0);

 console.log('\nВ движении');
 const tree=await game.run(lonely);
 // Первый заход каждой скорости может попасть на чужую работу на этом же компьютере, поэтому берётся лучший из двух.
 const best={};
 for(const kmh of [60,95,60,95]){
  await game.run(()=>{whole();calm03()});await game.seat(CAR,{x:tree.x+.2,z:tree.z+30,yaw:0,speed:0});await game.run(ready,{limit:90});await game.wait(1);
  const r=await game.run((x,z,v)=>new Promise(done=>{
   Object.assign(state,{x,z,v,side:0,spin:0});calm03();settle46();const c=carDamage(),log=[];let at=-1,n=0;const old=animate;let over=false;
   animate=now=>{if(over)return old(now);const from=performance.now();old(now);log.push(performance.now()-from);if(at<0&&c.hits.length)at=log.length-1;if(at>=0&&++n>260){over=true;animate=old;
    done({slow:Math.max(...log.slice(at,at+60)),lost:c.lost.filter(k=>!k.startsWith('lamp')&&!k.startsWith('tail')&&!k.startsWith('glass')),items:debris.items.map(o=>({part:o.part,still:o.still>.5,far:Math.hypot(o.p[0]-state.x,o.p[2]-state.z),over:o.p[1]-ground07(o.p[0],o.p[2]),up:(()=>{let up=-9;const p=V();o.g.updateMatrixWorld(true);o.g.traverse(m=>{if(!m.isMesh)return;const a=m.geometry.attributes.position,ix=m.geometry.index;for(let i=0;i<(ix?ix.count:a.count);i+=3){p.fromBufferAttribute(a,ix?ix.getX(i):i).applyMatrix4(m.matrixWorld);up=Math.max(up,p.y-ground07(p.x,p.z))}});return up})()}))})}}
  }),tree.x+.2,tree.z+9,kmh/3.6);
  if(!best[kmh]){best[kmh]=r.slow;continue}
  ok(kmh+' км/ч: кадр удара и отрыва не дольше 50 мс',Math.min(best[kmh],r.slow)<50,best[kmh].toFixed(0)+' и '+r.slow.toFixed(0)+' мс');
  ok(kmh+' км/ч: отлетевшее лежит на снегу у машины',r.items.length>0&&r.items.every(o=>r.lost.includes(o.part)&&o.still&&o.far<30&&o.over>(ME.deep??-.05)&&o.over<.5&&o.up>.02),r.items.map(o=>o.part+' '+o.far.toFixed(1)+' м'+(o.still?'':' ещё катится')+(o.over>(ME.deep??-.05)&&o.over<.5?'':' на высоте '+o.over.toFixed(2))+(o.up>.02?'':' под снегом')+(r.lost.includes(o.part)?'':' не потеряно')).join(', '))
 }
 console.log('\nРемонт, перекраска и вторая машина');
 const kept=await game.run(async(front,ready,tick)=>{
  ready=eval(ready);tick=eval(tick);whole();calm03();await tick(120);const at=[-2.6,1.5,-4.4],fresh=photo(at);blow(front,70);await tick(150);debris.clear();const hurt=photo(at),items=debris.items.length;
  // Машину собрали заново: детали не появились и второй раз не отлетели.
  rebuild();await ready();await tick(4);const again=photo(at),born=debris.items.length;whole();await tick(5);const mended=photo(at);return{items,born,again:differ(hurt,again),mended:differ(fresh,mended),hurt:differ(fresh,hurt)}
 },at('дерево в середину'),String(ready),String(tick),{limit:90});
 ok('пересобрали машину: выглядит так же, лишних обломков нет',kept.hurt>5&&kept.again<2&&!kept.born,'отличается '+kept.again.toFixed(1)+' % точек');ok('после ремонта как новая',kept.mended<1.5,kept.mended.toFixed(1)+' %');
 ok('ошибок страницы нет',!game.errors.length,game.errors.slice(0,3).join(' | '))
});
console.log(bad?'\nНе прошло: '+bad:'\nВсё в порядке');process.exit(bad?1:0);

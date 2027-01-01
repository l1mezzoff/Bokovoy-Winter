// Детали, стёкла и фары: что решает расчёт из Bokovoy/crash.js и что от этого видно в настоящей игре.
// Запуск: node tools/check-parts.mjs, около минуты. С ключом --calc — только расчёт, без окна, у всех готовых машин, несколько секунд.
// Окно открывается для одной машины: node tools/check-parts.mjs 6 — Supra, без номера — Mark II.
// Ожидания взяты из плана аварий и docs/решения-аварии.md, а не из кода.
import {createRequire} from 'node:module';import fs from 'node:fs';import vm from 'node:vm';
const need=createRequire(import.meta.url),C=need('../Bokovoy/crash.js'),D=need('../Bokovoy/debris.js');
let bad=0;const ok=(name,good,text='')=>{if(!good)bad++;console.log((good?'  да  ':'  НЕТ ')+name.padEnd(62)+text);return good};
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);

// Готовые машины: где у них что, м. Из этих мест бьют препятствия: нос и корма, борт, передняя и задняя дверь (у купе — боковое стекло
// за дверью), крыло, крыша. corner — насколько от середины угол, arch — верх крыла над колесом, edge — сколько треугольников
// заднего стекла лежит в модели среди боковых. show — как смотреть на деталь в окне: скорости трёх шагов, км/ч, и
// место на кузове, где краска принадлежит только ей.
const BODY={
 0:{name:'Mark II',nose:-2.25,tail:2.51,side:.89,front:-.3,rear:.7,wing:-1.4,roof:[-.4,1.33,.1],corner:[.65,-2.2],arch:.91,show:{
  bumperF:[[20,36,70],[[-.8,.8],[.2,.56],[-3,-1.9]]],bumperR:[[20,36,70],[[-.8,.8],[.2,.55],[2.2,3]]],hood:[[25,60,120],[[-.45,.45],[.76,1],[-1.85,-1.05]]],lid:[[25,50,95],[[-.6,.6],[.93,1.03],[1.95,2.4]]],
  mirrorL:[[16,30,60],[[-1.1,-.88],[.9,1.1],[-.7,-.4]]],wingR:[[30,50,75],[[.76,.9],[.45,.9],[-1.6,-1]]],doorFL:[[25,60,115],[[-.9,-.75],[.4,.85],[-.7,.2]]]}},
 1:{name:'Chaser',nose:-2.17,tail:2.49,side:.89,front:-.3,rear:.7,wing:-1.4,roof:[-.4,1.33,.15],corner:[.65,-2.1],arch:.84,edge:18,show:{
  bumperF:[[20,36,70],[[-.8,.8],[.17,.5],[-3,-1.85]]],bumperR:[[20,36,70],[[-.8,.8],[.43,.6],[2.2,3]]],hood:[[25,60,120],[[-.45,.45],[.74,1],[-1.85,-1.05]]],lid:[[25,50,95],[[-.55,.55],[.9,1.05],[1.95,2.47]]],
  mirrorL:[[16,26,60],[[-1.1,-.87],[.88,1.1],[-.7,-.35]]],wingR:[[30,50,75],[[.74,.9],[.42,.9],[-1.6,-.9]]],doorFL:[[25,60,115],[[-.9,-.74],[.35,.85],[-.7,.25]]]}},
 6:{name:'Supra',nose:-2.19,tail:2.27,side:.9,front:-.05,rear:.95,wing:-1.3,roof:[-.35,1.25,.35],corner:[.65,-2.05],arch:.82,coupe:true,show:{
  bumperF:[[20,36,70],[[-.67,.67],[.17,.55],[-3,-1.75]]],bumperR:[[20,36,70],[[-.8,.8],[.25,.7],[2,3]]],hood:[[25,60,120],[[-.45,.45],[.72,1],[-1.85,-.9]]],lid:[[25,50,95],[[-.55,.55],[.88,1.05],[1.8,2.09]]],
  mirrorL:[[16,26,60],[[-1.1,-.87],[.82,1.1],[-.5,-.1]]],wingR:[[30,50,75],[[.75,.9],[.42,.87],[-1.5,-.8]]],doorFL:[[25,60,120],[[-.91,-.75],[.35,.8],[-.45,.65]]]}}
},CAR=+(process.argv.slice(2).find(a=>a in BODY)??0),CARS=Object.keys(BODY).map(Number);
// Удары по машине с настоящих сторон. Скорость поперёк препятствия, км/ч.
const TREE={kind:'tree',r:.17},WALL={kind:'wall',r:2.5},on=(o,p,dir)=>kmh=>({...o,p,dir,panel:-1,speed:kmh/3.6});
const hits=({nose,tail,side,front,rear,wing,roof,corner:[x,z]})=>({
 'дерево в середину':on(TREE,[0,.5,nose],[0,0,1]),'дерево в левый угол':on(TREE,[-x,.5,z],[0,0,1]),'дерево в правый угол':on(TREE,[x,.5,z],[0,0,1]),'стена спереди':on(WALL,[0,.5,nose],[0,0,1]),
 'дерево сзади':on(TREE,[.1,.5,tail],[0,0,-1]),'стена сзади':on(WALL,[0,.5,tail],[0,0,-1]),'дерево в левую дверь':on(TREE,[-side,.5,front],[1,0,0]),'дерево в правую дверь':on(TREE,[side,.5,front],[-1,0,0]),
 'дерево в заднюю левую':on(TREE,[-side,.5,rear],[1,0,0]),'дерево в заднюю правую':on(TREE,[side,.5,rear],[-1,0,0]),'стена в левый борт':on(WALL,[-side,.5,0],[1,0,0]),'стена в правый борт':on(WALL,[side,.5,0],[-1,0,0]),
 'дерево в левое крыло':on(TREE,[-side,.5,wing],[1,0,0]),'крыша о снег':on({kind:'snow',r:.45},roof,[0,-1,0])
});
const SPEEDS=[10,18,22,26,30,35,40,45,50,55,60,65,70,75,80,90,100,110];
const file=n=>fs.readFileSync(new URL('../Bokovoy/'+n,import.meta.url),'utf8'),packs=vm.runInNewContext(file('sedans-data.js')+';sedanPacks'),views=vm.runInNewContext(file('parts.js')+';carParts.cars',{THREE:new Proxy({},{get:()=>function(){}}),carCrash:C});

// Шаг детали: 0 на месте, 1 болтается, 2 отлетела.
const step=(c,id)=>c.lost.includes(id)?2:C.parts(c).loose[id]?1:0;
const beatOf=(HIT,own)=>(list,i=own)=>{const c=C.car(i),told=[];for(const [name,kmh] of list)told.push(...C.hit(c,HIT[name](kmh)).events);return{c,told}};
for(const I of CARS){
const B=BODY[I],HIT=hits(B),beat=beatOf(HIT,I);
console.log('\n===== '+B.name+' =====');
console.log('Куски машины');
{
 // Каждой детали из расчёта достался кусок кузова, и места, по которым меряется её сдвиг, лежат на нём, а не в воздухе.
 const {parts,glass}=C.PARTS[I],{rows,data}=packs[I],b=new Uint8Array(Buffer.from(data,'base64')).buffer,own={},boxes={};
 for(const [p,k,nv,ni,off] of rows){if(p>16)continue;const v=new Int16Array(b,off,nv*3),ix=new Uint16Array(b,off+nv*9+(nv&1),ni);for(let q=0;q<ni;q+=3){const t=[0,1,2].map(e=>[0,1,2].map(w=>v[ix[q+e]*3+w]*1e-4)),id=views[I].piece(p,k,...[0,1,2].map(w=>(t[0][w]+t[1][w]+t[2][w])/3));(own[id]??=[]).push(t)}}
 for(const id in own){const P=own[id].flat();boxes[id]=[0,1,2].map(e=>[Math.min(...P.map(p=>p[e])),Math.max(...P.map(p=>p[e]))])}
 // Расстояние до треугольника — по точкам, насыпанным на него через 4 см.
 const near=(p,l)=>{let d=9;for(const [a,b,c] of l){const n=Math.min(40,Math.ceil(Math.max(Math.hypot(...a.map((v,e)=>v-b[e])),Math.hypot(...b.map((v,e)=>v-c[e])),Math.hypot(...a.map((v,e)=>v-c[e])))/.04));for(let i=0;i<=n;i++)for(let j=0;j<=n-i;j++)d=Math.min(d,Math.hypot(...p.map((v,e)=>v-a[e]-(b[e]-a[e])*i/n-(c[e]-a[e])*j/n)))}return d};
 // Обвес, спойлер и номера игра собирает сама, в файле моделей их нет.
 const shop=/^(spoiler|sill|plate)/,none=Object.keys({...parts,...glass}).filter(k=>!shop.test(k)&&!own[k]);ok('у каждой детали есть свой кусок',!none.length,none.join(' '));
 const off=Object.entries({...parts,...glass}).filter(([k])=>own[k]).flatMap(([k,o])=>o.at.map(p=>[near(p,own[k]),k,p])).sort((a,b)=>b[0]-a[0]);ok('места деталей лежат на самих деталях',off[0][0]<.09,off.slice(0,3).map(([d,k])=>k+' '+(d*100).toFixed(0)+' см').join(', '));
 const skin=Object.values(own).flat(),ties=Object.entries(parts).filter(([k])=>!shop.test(k)).flatMap(([k,o])=>o.ties.map(p=>[near(p,skin),k])).sort((a,b)=>b[0]-a[0]);ok('крепления — на кузове',ties[0][0]<.12,ties.slice(0,3).map(([d,k])=>k+' '+(d*100).toFixed(0)+' см').join(', '));
 // Правая сторона — зеркало левой.
 const side=Object.keys(own).filter(k=>k.endsWith('L')).map(k=>[k,Math.max(...boxes[k].flatMap(([a,b],e)=>{const [c,d]=boxes[k.slice(0,-1)+'R']?.[e]||[9,9];return e?[Math.abs(a-c),Math.abs(b-d)]:[Math.abs(a+d),Math.abs(b+c)]}))]).sort((a,b)=>b[1]-a[1]);ok('левые и правые одинаковые',side[0][1]<.15,side.slice(0,2).map(([k,d])=>k+' '+(d*100).toFixed(0)+' см').join(', '));
 if(I===6){const [x,y,z]=boxes.bumperR;ok('задний бампер — высокая накладка от порогов до фонарей',y[0]<.3&&y[1]>.68&&y[1]<.78&&x[1]>.85&&z[0]<1.7,y.map(v=>v.toFixed(2)).join('…')+' м');ok('боковое стекло за дверью глухое: с дверью не уходит',!parts.doorFL.with.includes('glassRL')&&!parts.doorRL)}
}
console.log('\nВмятина, болтается, отлетело');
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
 const b=lost.find(e=>e.part==='bumperF');ok('бампер отлетает с места, где он был',b&&b.p[2]<-1.6&&Math.abs(b.p[0])<.3&&b.p[1]>.2&&b.p[1]<.7,b?.p.map(v=>v.toFixed(2)).join(' '));
 ok('дальше он летит вперёд, как ехала машина, но не быстрее',b.v[2]<-3&&b.v[2]>-22,b.v.map(v=>v.toFixed(1)).join(' ')+' м/с');
 ok('об одном и том же говорится один раз',new Set(told.map(e=>e.what+e.part)).size===told.length);
 const more=['дерево в середину','дерево в левую дверь','стена сзади','крыша о снег'].flatMap(n=>[45,50,70].map(v=>[n,v])),all=beat(more),gone=all.told.filter(e=>e.what==='lost'||e.what==='broken').map(e=>e.part);
 ok('оторвалось один раз за всю жизнь машины',new Set(gone).size===gone.length&&gone.every(k=>all.c.lost.includes(k)),gone.length+' событий');
 const weak=beat([['дерево в середину',12],['дерево в левую дверь',14],['дерево сзади',10]]);ok('царапины ничего не отрывают и не бьют',!weak.told.length&&!weak.c.lost.length);
 // Машина ехала боком и крутилась: деталь улетает туда же.
 const d=C.car(I),e=C.hit(d,HIT['дерево в левую дверь'](50),{v:[-14,0,-3],w:[0,2,0]}).events.find(e=>e.part==='mirrorL');ok('скорость детали берётся от движения машины',e&&e.v[0]<-2&&e.v[0]>-16,e?.v.map(v=>v.toFixed(1)).join(' '));
}
console.log('\nСтёкла: разбито то, что задело');
{
 const glass=(...l)=>beat(l).c.lost.filter(k=>k.startsWith('glass')).sort().join(' '),was=(name,got,want)=>ok(name,got===want,got||'целы');
 was('в лоб на 50: стёкла целы',glass(['дерево в середину',50]),'');was('в переднюю дверь на 40: только её окно',glass(['дерево в левую дверь',40]),'glassFL');was(B.coupe?'в боковину за дверью на 40: только её стекло':'в заднюю дверь на 40: только её окно',glass(['дерево в заднюю правую',40]),'glassRR');
 was('в дверь на 18: окно держится',glass(['дерево в левую дверь',18]),'');was('в крыло на 50: окна целы',glass(['дерево в левое крыло',50]),'');was('сзади на 30: стекло цело',glass(['дерево сзади',30]),'');was('сзади на 60: рассыпалось заднее',glass(['дерево сзади',60]),'glassB');
 const wall=glass(['стена в левый борт',60]);ok('стеной в борт на 60: оба окна этого борта, другой цел',wall.includes('glassFL')&&wall.includes('glassRL')&&!/F?R$/.test(wall.replace('glassRL','')),wall);
 const roof=glass(['крыша о снег',35]);ok('на крышу: окна со стороны удара',roof.includes('glassFL')&&roof.includes('glassRL'),roof);
 const bits=beat([['дерево в левую дверь',40]]).told.filter(e=>e.what==='broken');ok('об этом есть событие с местом окна',bits.length===1&&bits[0].part==='glassFL'&&bits[0].p[0]<-.4&&bits[0].p[1]>.8);
 const cracks=(...l)=>C.parts(beat(l).c).cracks;
 // У Supra нос длиннее и мотор дальше от стекла: до лобового доходит только второй такой удар.
 const nose=Array(I===6?2:1).fill(['дерево в середину',90]);ok('лобовое трескается, но не выпадает',cracks(...nose).length===1&&cracks(['крыша о снег',35]).length===1&&!beat([['дерево в середину',90],['крыша о снег',50],['дерево в середину',90],['крыша о снег',60]]).told.some(e=>e.part==='screen'&&e.what!=='cracked'));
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
 const lid=beat([['дерево сзади',110]]),also={0:['spoiler'],1:['spoiler','plateR'],6:['spoiler','glassB']}[I];ok(I===6?'задняя дверь уносит антикрыло и стекло':I?'крышка уносит спойлер и номер':'крышка уносит спойлер с собой',['lid',...also].every(k=>lid.c.lost.includes(k)));
 const bare=C.car(I);bare.none=['spoiler','sillL','sillR'];const told=[80,80,80].flatMap(v=>['дерево сзади','дерево в левую дверь'].flatMap(k=>C.hit(bare,HIT[k](v)).events));
 ok('чего на машине нет, то не отрывается',told.length>4&&!told.some(e=>bare.none.includes(e.part))&&!bare.lost.some(k=>bare.none.includes(k)))
}
console.log('\nСостояние зависит только от списка');
{
 const list=[['дерево в левый угол',38],['дерево в левую дверь',45],['стена сзади',40],['крыша о снег',30],['дерево в середину',62],['дерево в правую дверь',35]],a=beat(list),b=beat(list),all=c=>[c.lost,C.parts(c),C.lamps(c)];
 ok('те же удары — те же потери и события',same(a,b)&&a.c.lost.length>5,a.c.lost.join(' '));ok('записали и прочитали — то же самое',same(all(JSON.parse(JSON.stringify(a.c))),all(a.c)));
 const half=beat(list.slice(0,3)).c,copy=JSON.parse(JSON.stringify(half));C.parts(half);for(const [n,v] of list.slice(3)){C.hit(half,HIT[n](v));C.hit(copy,HIT[n](v))}ok('прочитанная машина теряет дальше то же самое',same(all(half),all(copy))&&same(all(half),all(a.c)));
 const d=beat(list).c;C.mend(d);ok('после ремонта машина как новая',same(d,C.car(I))&&!Object.keys(C.parts(d).loose).length&&C.lamps(d).L===1);C.hit(d,HIT['дерево в середину'](30));ok('и снова бьётся с самого начала',same(all(d),all(beat([['дерево в середину',30]]).c)));
 const e=C.car(I);e.lost.push('bumperF','wheelFL');ok('потерянное, про которое удары не знают, тоже потеряно',step(e,'bumperF')===2&&!C.parts(e).loose.bumperF&&!C.hit(e,HIT['дерево в середину'](70)).events.some(e=>e.part==='bumperF'))
}
console.log('\nНа ходу');
{
 // Настоящий удар: машина едет в дерево, расчёт отдаёт события в тот же шаг, что и сам удар.
 const drive=(kmh,x=0,o={})=>{const c=C.car(I),m=C.motion(),w=C.world({solids:()=>[{x,z:-4,r:.17,top:8,kind:'tree',id:1}]}),a={x:0,z:0,yaw:0,v:kmh/3.6,side:0,spin:0,...o},out=[];let t=0;for(;t<3;t+=C.DT){const r=C.move(c,m,a,C.DT,w);for(const h of r.hits)for(const e of h.events)out.push({...e,t,at:h})}return{c,out}};
 const r=drive(70);ok('в дерево на 70: события пришли вместе с ударом',r.out.some(e=>e.part==='bumperF'&&e.what==='lost')&&r.out.every(e=>e.t===r.out[0].t),r.out.map(e=>e.what+' '+e.part).join(', '));
 const b=r.out.find(e=>e.part==='bumperF');ok('бампер летит с долей скорости машины',b.v[2]<-19.4*.2&&b.v[2]>-19.4*.8,b.v.map(v=>v.toFixed(1)).join(' ')+' м/с из 19.4');
 ok('расчёт вперёд ничего не отрывает дважды',new Set(r.out.map(e=>e.what+e.part)).size===r.out.length&&same(r.c.lost.slice().sort(),[...new Set(r.c.lost)].sort()));
 const s=drive(0,3.2,{z:-4-B.front,side:14});ok('боком в дерево: зеркало и окно со своей стороны',s.c.lost.includes('mirrorR')&&!s.c.lost.some(k=>k==='mirrorL'||k==='glassFL'),s.c.lost.join(' '));
 // Цена: удар по самой побитой машине.
 const c=C.car(I);for(let k=0;k<40;k++)C.hit(c,HIT[Object.keys(HIT)[k%14]](20+k));const copy=JSON.stringify(c);const ms=[];for(let k=0;k<60;k++){const q=JSON.parse(copy);C.parts(q);const from=performance.now();C.hit(q,HIT['стена спереди'](70));ms.push(performance.now()-from)}const mid=ms.sort((a,b)=>a-b)[30];ok('решение укладывается в 2 мс',mid<2,mid.toFixed(2)+' мс, в списке '+c.hits.length+' ударов')
}
}
console.log('\nПравила — данные машины');
{
 const HIT=hits(BODY[0]),beat=beatOf(HIT,0),own=k=>!k.startsWith('wheel'),none=[1,2,3,4,5,6,7,8].filter(i=>!C.PARTS[i]).map(i=>{const c=C.car(i);return Object.values(HIT).flatMap(h=>C.hit(c,h(90)).events).filter(e=>own(e.part)).length+c.lost.filter(own).length});ok('машина без своих данных теряет только колёса',none.every(n=>!n));
 // Своя запись у другой машины: металлический бампер, который держится крепче, и единственная фара.
 const was=C.PARTS[3];C.PARTS[3]={parts:{bumperF:{at:[[0,.45,-1.8]],ties:[[-.6,.45,-1.6],[.6,.45,-1.6]],give:.2,last:2,jolt:40,m:9,fly:[.16,.07,.03,.4]}},glass:{lampL:{at:[[-.6,.65,-1.75]],give:.03}},screen:null};
 const row=[30,50,110].map(v=>step(beat([['дерево в середину',v]],3).c,'bumperF'));ok('другая машина — только другая запись',row[0]===0&&row[1]===1&&row[2]===2&&beat([['дерево в левый угол',60]],3).c.lost.includes('lampL'),row.join(' '));if(was)C.PARTS[3]=was;else delete C.PARTS[3]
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
const {withGame}=await import('./game.mjs');const B=BODY[CAR],HIT=hits(B);console.log('\n===== '+B.name+' в игре =====');
const ready=async()=>{const from=performance.now();while(!dents.ready(auto)&&performance.now()-from<60000)await new Promise(requestAnimationFrame);return performance.now()-from},tick=n=>new Promise(done=>{const f=()=>n--?requestAnimationFrame(f):done();f()});
// Дерево, к которому можно подъехать с юга: вокруг и на пути ничего твёрдого.
const lonely=()=>{const near=(x,z,r)=>solidsNear(x,z,r).length;for(const l of hardGrid.values())for(const t of l)if(t.kind==='tree'&&t.r>.12&&t.r<.25&&!t.post&&Math.abs(t.x)<1000&&Math.abs(t.z)<1000&&near(t.x,t.z,4)===1&&near(t.x,t.z+7,3)===0&&near(t.x,t.z+14,3)===0)return{x:t.x,z:t.z};return null};
await withGame({w:960,h:540,life:420},async game=>{
 // Пока игра готовит детали, в кадр не должно попасть то, чей шейдер ещё собирается: такой кадр стоит полсекунды.
 await game.seat(CAR,{x:-300,z:-400,yaw:0,speed:0});
 const soon=await game.run(()=>new Promise(done=>{const R=ren.render,from=performance.now();let early=0,seen=0;rebuild();ren.render=function(s,...a){if(s===scene)scene.traverseVisible(o=>{if(o.name!=='chips')return;seen++;if(!ren.properties.get(o.material).programs?.size||!shaders03.ready(o.material))early++});return R.call(this,s,...a)};
  const f=()=>{if((!dents.ready(auto)||!seen)&&performance.now()-from<60000)return requestAnimationFrame(f);ren.render=R;done({early,seen})};f()}),{limit:90});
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

 console.log('\nТри шага на экране');
 // Для каждой детали: её кусок машины целиком, удар, скорости трёх шагов.
 const T=HIT;const at=name=>{const {p,dir,kind,r}=T[name](36);return{p,dir,kind,r,panel:-1}};
 for(const [name,id,hit] of [['передний бампер','bumperF','дерево в середину'],['задний бампер','bumperR','дерево сзади'],['капот','hood','дерево в середину'],['крышка багажника','lid','дерево сзади'],['левое зеркало','mirrorL','дерево в левую дверь'],['правое крыло','wingR','дерево в правый угол'],['левая дверь','doorFL','дерево в левую дверь']]){
  const out=[],[speeds,box]=B.show[id];for(const v of speeds){await game.run(()=>whole());await game.wait(.15);out.push(await game.run(async(h,v,id,box,tick)=>{
   tick=eval(tick);const inside=(m,p)=>!p?m.name==='paint':['x','y','z'].every((k,e)=>p[k]>=box[e][0]&&p[k]<=box[e][1]),was=tris(inside),told=blow(h,v);await tick(50);
   // Насколько деталь ушла от того места, где её оставила вмятина.
   let far=0;const part=[];auto.body.traverseVisible(m=>{if(m.isMesh&&m.userData.part===id)part.push(m)});auto.root.updateMatrixWorld(true);const M=auto.body.matrixWorld.clone().invert(),p=V(),q=V();for(const m of part){const a=m.geometry.attributes.position,ix=m.geometry.index;for(let i=0;i<ix.count;i+=9){p.fromBufferAttribute(a,ix.getX(i));q.copy(p).applyMatrix4(m.matrixWorld).applyMatrix4(M);far=Math.max(far,p.distanceTo(q))}}
   return{was,now:tris(inside),far,bits:debris.items.filter(o=>o.part===id).length,state:told.filter(e=>e.part===id).map(e=>e.what).join()}
  },at(hit),v,id,box,String(tick)))}
  const [a,b,c]=out;ok(name+': мнётся, висит, отлетает',a.was>5&&a.now>a.was*.6&&a.far===0&&b.now>b.was*.6&&b.far>.02&&b.far<.6&&!b.bits&&c.now===0&&c.bits===1,'на '+speeds.join(', ')+' км/ч; висит на '+(b.far*100).toFixed(0)+' см ниже'+(c.now?', осталось '+c.now:''))
 }

 console.log('\nПод деталями нутро');
 const bare=await game.run(async(front,side,back,[nose,tail,wing,arch],tick)=>{
  tick=eval(tick);const ray=new T.Raycaster(),see=(from,dir)=>{ray.set(V(...from).applyMatrix4(auto.body.matrixWorld),V(...dir).transformDirection(auto.body.matrixWorld));const l=[];auto.root.updateMatrixWorld(true);auto.root.traverseVisible(m=>{if(m.isMesh&&!m.material.transparent&&m.name!=='gap')l.push(m)});const h=ray.intersectObjects(l,false)[0];return h?h.distance:9};
  const out={};
  whole();await tick(3);blow(front,110);await tick(60);out.nose=[];for(const x of [-.6,-.4,-.2,0,.2,.4,.6])for(const y of [.38,.47,.55])out.nose.push(see([x,y,-4],[0,0,1])-4-nose-.05);
  out.deck=[];for(const x of [-.4,-.2,0,.2,.4])for(const z of [-.3,0,.25])out.deck.push(see([x,2,wing+z],[0,-1,0])-1.05);
  whole();await tick(3);blow(side,80);await tick(60);out.wing=[];for(const y of [arch-.19,arch-.11])for(const z of [-.2,.05,.35])out.wing.push(see([-2,y,wing+z],[1,0,0])-1.15);
  whole();await tick(3);blow(back,70);await tick(60);out.tail=[];for(const x of [-.6,-.3,0,.3,.6])for(const y of [.4,.48,.6])out.tail.push(see([x,y,5],[0,0,-1])-5+tail-.01);
  whole();await tick(3);return out
 },at('дерево в середину'),at('дерево в левый угол'),at('дерево сзади'),[B.nose,B.tail,B.wing,B.arch],String(tick));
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
 ok('сзади: заднего нет, боковые целы',glass.back[1]===0&&[0,2,3].every(i=>glass.back[i]===glass.all[i]-(i&&B.edge||0)),glass.back.join(' ')+' из '+glass.all.join(' '));ok('лобовое всегда на месте и в трещинах',glass.top[0]===glass.all[0]&&glass.web>2,'изменилось '+glass.web.toFixed(1)+' % вида спереди');
 ok('водитель остаётся в машине',glass.d0>0&&glass.d1===glass.d0);
 const seat=await game.run(async(front,roof,tick)=>{
  tick=eval(tick);whole();await tick(3);view=1;look=0;await tick(20);const m=()=>{let c=null;interior.traverse(o=>{if(o.isMesh&&o.material.uniforms?.crackAt)c=o});return c};
  // Тот же кадр с трещинами и без них: видно только их.
  blow(front,100);blow(roof,32);await tick(60);const c=m(),shot=on=>{c.material.visible=on;post.render(scene,cam);inside(performance.now()+1e4,0);return grab()};const off=shot(false),on=shot(true);const R={seen:c.visible,mid:differ(off,on,[.50,.19,.69,.44],20),all:differ(off,on,[0,0,1,1],20)};view=0;whole();await tick(3);R.after=c.visible;return R
 },at('дерево в середину'),at('крыша о снег'),String(tick));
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
    done({slow:Math.max(...log.slice(at,at+60)),lost:c.lost.filter(k=>!k.startsWith('lamp')&&!k.startsWith('tail')&&!k.startsWith('glass')),items:debris.items.map(o=>({part:o.part,still:o.still>.5,far:Math.hypot(o.p[0]-state.x,o.p[2]-state.z),over:o.p[1]-ground07(o.p[0],o.p[2])}))})}}
  }),tree.x+.2,tree.z+9,kmh/3.6);
  if(!best[kmh]){best[kmh]=r.slow;continue}
  ok(kmh+' км/ч: кадр удара и отрыва не дольше 50 мс',Math.min(best[kmh],r.slow)<50,best[kmh].toFixed(0)+' и '+r.slow.toFixed(0)+' мс');
  // Лёгкий капот Supra срывает уже на 95, и он может остаться лежать на её же носу: debris.js это разрешает.
  ok(kmh+' км/ч: отлетевшее лежит на снегу у машины',r.items.length>0&&r.items.every(o=>r.lost.includes(o.part)&&o.still&&o.far<30&&o.over>-.05&&(o.over<.5||B.coupe&&o.part==='hood'&&o.far<2.5&&o.over<1.3)),r.items.map(o=>o.part+' '+o.far.toFixed(1)+' м'+(o.still?'':', ещё едет')+(o.over<.5?'':', на высоте '+o.over.toFixed(1)+' м')).join('; '))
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

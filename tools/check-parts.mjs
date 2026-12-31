// Детали, стёкла и фары: что решает расчёт из Bokovoy/crash.js и что от этого видно в настоящей игре.
// Запуск: node tools/check-parts.mjs, около минуты. С ключом --calc — только расчёт, без окна, две секунды.
// Ожидания взяты из плана аварий и docs/решения-аварии.md, а не из кода.
import {createRequire} from 'node:module';
const C=createRequire(import.meta.url)('../Bokovoy/crash.js');
let bad=0;const ok=(name,good,text='')=>{if(!good)bad++;console.log((good?'  да  ':'  НЕТ ')+name.padEnd(62)+text);return good};
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);

// Удары по Mark II с настоящих сторон. Скорость поперёк препятствия, км/ч.
const TREE={kind:'tree',r:.17},WALL={kind:'wall',r:2.5},on=(o,p,dir)=>kmh=>({...o,p,dir,panel:-1,speed:kmh/3.6});
const HIT={
 'дерево в середину':on(TREE,[0,.5,-2.25],[0,0,1]),'дерево в левый угол':on(TREE,[-.65,.5,-2.2],[0,0,1]),'дерево в правый угол':on(TREE,[.65,.5,-2.2],[0,0,1]),'стена спереди':on(WALL,[0,.5,-2.25],[0,0,1]),
 'дерево сзади':on(TREE,[.1,.5,2.51],[0,0,-1]),'стена сзади':on(WALL,[0,.5,2.51],[0,0,-1]),'дерево в левую дверь':on(TREE,[-.89,.5,-.3],[1,0,0]),'дерево в правую дверь':on(TREE,[.89,.5,-.3],[-1,0,0]),
 'дерево в заднюю левую':on(TREE,[-.89,.5,.7],[1,0,0]),'дерево в заднюю правую':on(TREE,[.89,.5,.7],[-1,0,0]),'стена в левый борт':on(WALL,[-.89,.5,0],[1,0,0]),'стена в правый борт':on(WALL,[.89,.5,0],[-1,0,0]),
 'дерево в левое крыло':on(TREE,[-.89,.5,-1.4],[1,0,0]),'крыша о снег':on({kind:'snow',r:.45},[-.4,1.33,.1],[0,-1,0])
};
const beat=(list,i=0)=>{const c=C.car(i),told=[];for(const [name,kmh] of list)told.push(...C.hit(c,HIT[name](kmh)).events);return{c,told}};
// Шаг детали: 0 на месте, 1 болтается, 2 отлетела.
const step=(c,id)=>c.lost.includes(id)?2:C.parts(c).loose[id]?1:0;
const SPEEDS=[10,18,22,26,30,35,40,45,50,55,60,65,70,75,80,90,100,110];

console.log('Вмятина, болтается, отлетело');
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
 const d=C.car(0),e=C.hit(d,HIT['дерево в левую дверь'](50),{v:[-14,0,-3],w:[0,2,0]}).events.find(e=>e.part==='mirrorL');ok('скорость детали берётся от движения машины',e&&e.v[0]<-2&&e.v[0]>-16,e?.v.map(v=>v.toFixed(1)).join(' '));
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
 const bare=C.car(0);bare.none=['spoiler','sillL','sillR'];const told=[80,80,80].flatMap(v=>['дерево сзади','дерево в левую дверь'].flatMap(k=>C.hit(bare,HIT[k](v)).events));
 ok('чего на машине нет, то не отрывается',told.length>4&&!told.some(e=>bare.none.includes(e.part))&&!bare.lost.some(k=>bare.none.includes(k)))
}
console.log('\nСостояние зависит только от списка');
{
 const list=[['дерево в левый угол',38],['дерево в левую дверь',45],['стена сзади',40],['крыша о снег',30],['дерево в середину',62],['дерево в правую дверь',35]],a=beat(list),b=beat(list),all=c=>[c.lost,C.parts(c),C.lamps(c)];
 ok('те же удары — те же потери и события',same(a,b)&&a.c.lost.length>5,a.c.lost.join(' '));ok('записали и прочитали — то же самое',same(all(JSON.parse(JSON.stringify(a.c))),all(a.c)));
 const half=beat(list.slice(0,3)).c,copy=JSON.parse(JSON.stringify(half));C.parts(half);for(const [n,v] of list.slice(3)){C.hit(half,HIT[n](v));C.hit(copy,HIT[n](v))}ok('прочитанная машина теряет дальше то же самое',same(all(half),all(copy))&&same(all(half),all(a.c)));
 const d=beat(list).c;C.mend(d);ok('после ремонта машина как новая',same(d,C.car(0))&&!Object.keys(C.parts(d).loose).length&&C.lamps(d).L===1);C.hit(d,HIT['дерево в середину'](30));ok('и снова бьётся с самого начала',same(all(d),all(beat([['дерево в середину',30]]).c)));
 const e=C.car(0);e.lost.push('bumperF','wheelFL');ok('потерянное, про которое удары не знают, тоже потеряно',step(e,'bumperF')===2&&!C.parts(e).loose.bumperF&&!C.hit(e,HIT['дерево в середину'](70)).events.some(e=>e.part==='bumperF'))
}
console.log('\nНа ходу');
{
 // Настоящий удар: машина едет в дерево, расчёт отдаёт события в тот же шаг, что и сам удар.
 const drive=(kmh,x=0,o={})=>{const c=C.car(0),m=C.motion(),w=C.world({solids:()=>[{x,z:-4,r:.17,top:8,kind:'tree',id:1}]}),a={x:0,z:0,yaw:0,v:kmh/3.6,side:0,spin:0,...o},out=[];let t=0;for(;t<3;t+=C.DT){const r=C.move(c,m,a,C.DT,w);for(const h of r.hits)for(const e of h.events)out.push({...e,t,at:h})}return{c,out}};
 const r=drive(70);ok('в дерево на 70: события пришли вместе с ударом',r.out.some(e=>e.part==='bumperF'&&e.what==='lost')&&r.out.every(e=>e.t===r.out[0].t),r.out.map(e=>e.what+' '+e.part).join(', '));
 const b=r.out.find(e=>e.part==='bumperF');ok('бампер летит с долей скорости машины',b.v[2]<-19.4*.2&&b.v[2]>-19.4*.8,b.v.map(v=>v.toFixed(1)).join(' ')+' м/с из 19.4');
 ok('расчёт вперёд ничего не отрывает дважды',new Set(r.out.map(e=>e.what+e.part)).size===r.out.length&&same(r.c.lost.slice().sort(),[...new Set(r.c.lost)].sort()));
 const s=drive(0,3.2,{z:-3.7,side:14});ok('боком в дерево: зеркало и окно со своей стороны',s.c.lost.includes('mirrorR')&&!s.c.lost.some(k=>k==='mirrorL'||k==='glassFL'),s.c.lost.join(' '));
 // Цена: удар по самой побитой машине.
 const c=C.car(0);for(let k=0;k<40;k++)C.hit(c,HIT[Object.keys(HIT)[k%14]](20+k));const copy=JSON.stringify(c);const ms=[];for(let k=0;k<60;k++){const q=JSON.parse(copy);C.parts(q);const from=performance.now();C.hit(q,HIT['стена спереди'](70));ms.push(performance.now()-from)}const mid=ms.sort((a,b)=>a-b)[30];ok('решение укладывается в 2 мс',mid<2,mid.toFixed(2)+' мс, в списке '+c.hits.length+' ударов')
}
console.log('\nПравила — данные машины');
{
 const none=[1,2,3,4,5,6,7].map(i=>{const c=C.car(i);return Object.values(HIT).flatMap(h=>C.hit(c,h(90)).events).length+c.lost.length});ok('машина без своих данных ничего не теряет',none.every(n=>!n));
 // Своя запись у другой машины: металлический бампер, который держится крепче, и единственная фара.
 C.PARTS[3]={parts:{bumperF:{at:[[0,.45,-1.8]],ties:[[-.6,.45,-1.6],[.6,.45,-1.6]],give:.2,last:2,jolt:40,m:9,fly:[.16,.07,.03,.4]}},glass:{lampL:{at:[[-.6,.65,-1.75]],give:.03}},screen:null};
 const row=[30,50,110].map(v=>step(beat([['дерево в середину',v]],3).c,'bumperF'));ok('другая машина — только другая запись',row[0]===0&&row[1]===1&&row[2]===2&&beat([['дерево в левый угол',60]],3).c.lost.includes('lampL'),row.join(' '));delete C.PARTS[3]
}
if(process.argv.includes('--calc')){console.log(bad?'\nНе прошло: '+bad:'\nВсё в порядке');process.exit(bad?1:0)}

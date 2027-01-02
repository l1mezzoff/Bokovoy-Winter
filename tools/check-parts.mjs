// Детали, стёкла и фары: что решает расчёт из Bokovoy/crash.js и что от этого видно в настоящей игре.
// Запуск: node tools/check-parts.mjs, около минуты на машину; с номером машины (4) в окне будет только она. С ключом --calc — только расчёт, без окна, две секунды.
// Ожидания взяты из плана аварий и docs/решения-аварии.md, а не из кода.
import {createRequire} from 'node:module';import fs from 'node:fs';import vm from 'node:vm';
const need=createRequire(import.meta.url),C=need('../Bokovoy/crash.js'),D=need('../Bokovoy/debris.js');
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
 const own=k=>!k.startsWith('wheel'),none=[1,2,3,4,5,6,7,8].filter(i=>!C.PARTS[i]).map(i=>{const c=C.car(i);return Object.values(HIT).flatMap(h=>C.hit(c,h(90)).events).filter(e=>own(e.part)).length+c.lost.filter(own).length});ok('машина без своих данных теряет только колёса',none.every(n=>!n));
 // Своя запись у другой машины: металлический бампер, который держится крепче, и единственная фара. Запись подставная и на время, лучше у той, которой своя ещё не досталась.
 const any=[1,2,5,6,7].find(i=>!C.PARTS[i])??1,mine=C.PARTS[any],{off,hl}=need('../Bokovoy/impact.js').bodies[any],z=off-hl;C.PARTS[any]={parts:{bumperF:{at:[[0,.45,z+.06]],ties:[[-.6,.45,z+.26],[.6,.45,z+.26]],give:.2,last:2,jolt:40,m:9,fly:[.16,.07,.03,.4]}},glass:{lampL:{at:[[-.6,.65,z+.11]],give:.03}},screen:null};
 const row=[30,50,110].map(v=>step(beat([['дерево в середину',v]],any).c,'bumperF'));ok('другая машина — только другая запись',row[0]===0&&row[1]===1&&row[2]===2&&beat([['дерево в левый угол',60]],any).c.lost.includes('lampL'),row.join(' '));if(mine)C.PARTS[any]=mine;else delete C.PARTS[any]
}
// Остальные готовые машины: у каждой свои места и детали, а правила плана те же. Удары — с настоящих сторон по её габариту.
// name, lack — чего у машины нет, rear — что бьётся от удара в борт за дверью: у двухдверной там форточка, а не дверь.
// more — стёкла сверх обычных: огни в бампере. lid — что уносит с собой крышка багажника или мотора.
const READY={
 1:{name:'Chaser',lack:[],more:['fogL','fogR'],rear:'glassR',lid:['spoiler','plateR']},
 2:{name:'Silvia S13',lack:['sillL','sillR','wingL','wingR','doorFL','doorFR','doorRL','doorRR'],rear:'glassR',lid:['spoiler']},
 3:{name:'ВАЗ-2107',lack:[],rear:'glassR',lid:['spoiler']},
 4:{name:'Porsche 911',lack:['grille','doorRL','doorRR'],more:['fogL','fogR'],rear:'glassR',lid:['spoiler']},
 5:{name:'McLaren 720S',lack:['grille','plateR','doorRL','doorRR'],rear:'glassR',lid:['glassB']},
 6:{name:'Supra',lack:['grille','doorRL','doorRR'],rear:'glassR',lid:['spoiler','glassB']}
};
for(const [n,{name,lack,more=[],rear,lid}] of Object.entries(READY)){
 const i=+n,{hw,hl,off}=need('../Bokovoy/impact.js').bodies[i],{parts,glass}=C.PARTS[i],F=[0,0,1],B=[0,0,-1],L=[1,0,0],R=[-1,0,0],at={перёд:[[0,.5,off-hl],F],'левый угол':[[-hw*.73,.5,off-hl+.05],F],'правый угол':[[hw*.73,.5,off-hl+.05],F],зад:[[.1,.5,off+hl],B],'левая дверь':[[-hw,.5,-.05],L],'правая дверь':[[hw,.5,-.05],R],'за левой дверью':[[-hw,.5,.75],L]};
 const hit=(where,kmh,o=TREE)=>({...o,p:at[where][0],dir:at[where][1],panel:-1,speed:kmh/3.6}),roof=kmh=>({kind:'snow',r:.45,p:[-.35,C.SHELL[i].top,.2],dir:[0,-1,0],panel:-1,speed:kmh/3.6}),go=(...l)=>{const c=C.car(i),told=l.flatMap(h=>C.hit(c,h).events);return{c,told}};
 console.log('\n'+name);
 const all=Object.keys(C.PARTS[0].parts);ok('детали те же, что у Mark II, кроме тех, которых у машины нет',same(all.filter(k=>!parts[k]),all.filter(k=>lack.includes(k)))&&same(Object.keys(glass).sort(),[...Object.keys(C.PARTS[0].glass),...more].sort()),'нет: '+lack.join(', '));
 const mirror=(a,b)=>a&&b&&a.every((p,k)=>p[0]===-b[k][0]&&p[1]===b[k][1]&&p[2]===b[k][2]);ok('правая сторона как левая',Object.keys({...parts,...glass}).filter(k=>k.endsWith('L')).every(k=>{const o={...parts,...glass};return mirror(o[k].at,o[k.slice(0,-1)+'R'].at)}));
 const wrong=[],say=[];for(const [id,where,crash] of [['bumperF','перёд'],['bumperR','зад'],['hood','перёд'],['lid','зад'],['spoiler','зад'],['mirrorL','левая дверь'],['mirrorR','правая дверь'],['sillL','левая дверь'],['wingL','левый угол',1],['wingR','правый угол',1]]){
  if(lack.includes(id))continue;const row=SPEEDS.map(v=>step(go(hit(where,v)).c,id)),first=n=>SPEEDS[row.findIndex(s=>s>=n)];say.push(id+' '+first(1)+'/'+first(2));
  if(!(row[0]===0&&row[1]===0&&first(1)<first(2)&&row.at(-1)===2&&row.every((s,k)=>row.every((q,j)=>SPEEDS[k]<SPEEDS[j]+15||s>=q))||crash&&!(first(2)>=60)))wrong.push(id+' '+row.join(''))
 }
 ok('каждая деталь: вмятина, болтается, отлетела',!wrong.length,wrong.join('; ')||say.join(', '));
 const lost=(...l)=>go(...l).c.lost,panes=l=>l.filter(k=>k.startsWith('glass')).sort().join(' ');
 // Борт одной деталью: дверь и крылья только мнутся, сколько ни бей.
 if(lack.includes('doorFL')){const all=Object.keys(at).map(w=>go(...[60,90,110,110].map(v=>hit(w,v)))),fixed=/^(door|wing)/;ok('двери и крылья мнутся, но не болтаются и не отлетают',all.every(({c,told})=>c.hits.every(h=>h.depth>0)&&!told.some(e=>fixed.test(e.part))&&!Object.keys(C.parts(c).loose).some(k=>fixed.test(k))&&!c.lost.some(k=>fixed.test(k))))}
 else ok('до 80 км/ч дверь не отлетает, снова и снова — с зеркалом и стеклом',![30,50,70,80].some(v=>Object.keys(at).some(w=>lost(hit(w,v)).some(k=>k.startsWith('door'))))&&['doorFL','mirrorL','glassFL'].every(k=>lost(...Array(4).fill(hit('левая дверь',70))).includes(k)));
 ok('крышка уносит всё, что на ней стоит',lid.every(k=>lost(hit('зад',110)).includes(k)),lid.join(', '));
 const seen=[panes(lost(hit('перёд',50))),panes(lost(hit('левая дверь',18))),panes(lost(hit('левая дверь',40))),panes(lost(hit('за левой дверью',50))),panes(lost(hit('зад',25))),panes(lost(hit('зад',90)))];
 ok('бьётся то стекло, которое задело',!seen[0]&&!seen[1]&&seen[2].includes('glassFL')&&!/F?R$/.test(seen[2].replace('glassRL',''))&&seen[3].includes(rear+'L')&&!seen[4]&&seen[5].includes('glassB'),seen.map(s=>s||'целы').join(' | '));
 const cracks=(...l)=>C.parts(go(...l).c).cracks;ok('лобовое трескается от крыши, от слабого удара в перёд нет',cracks(roof(35)).length===1&&!cracks(hit('перёд',35)).length&&!cracks(hit('зад',110)).length&&cracks(...Array(9).fill(0).map((_,k)=>k%2?roof(30+k*4):hit('левая дверь',40+k*5))).length<=3);
 const q=C.lamps(go(hit('левый угол',35)).c),both=C.lamps(go(hit('левый угол',60),hit('правый угол',60)).c),back=C.lamps(go({...hit('зад',70,WALL),p:[0,.5,off+hl]}).c);ok('фары: гаснет задетая, последняя тлеет, фонари гаснут',q.L===0&&q.R===1&&both.L===0&&both.R>.1&&both.R<.6&&!back.tailL&&!back.tailR&&back.L===1,[q,both,back].map(o=>Object.values(o).join(' ')).join(' | '));
 // Сохранение и ремонт: список ударов переживает запись, после ремонта машина как новая.
 const c=go(hit('перёд',62),hit('левая дверь',48),hit('зад',55),roof(30)).c,d=C.unpack(i,JSON.parse(JSON.stringify(C.pack(c)))),told=c=>[c.lost,C.parts(c),C.lamps(c),C.limp(c)];ok('сохранили и загрузили — повреждения те же',same(told(c),told(d))&&c.lost.length>4,c.lost.join(' '));
 const r=C.repair(c,1e5);C.mend(c);ok('ремонт возвращает целую машину',r.price>=300&&same(c,C.car(i)),r.price+' ₽')
}
{
 console.log('\nЖелезный бампер ВАЗ');
 // Держится дольше пластикового, уходит целиком; номер уносит только передний — сзади номер стоит на кузове.
 const go=(...l)=>{const c=C.car(3);return{c,told:l.flatMap(([back,v,o=TREE])=>C.hit(c,{...o,p:[0,.5,back?2.26:-1.86],dir:[0,0,back?-1:1],panel:-1,speed:v/3.6}).events)}},gone=(r,id)=>r.told.find(e=>e.part===id&&e.what==='lost'),off=(id,f)=>SPEEDS.find(v=>step(f(v).c,id)===2);
 const own=[off('bumperF',v=>go([0,v])),off('bumperR',v=>go([1,v]))],soft=[off('bumperF',v=>beat([['дерево в середину',v]])),off('bumperR',v=>beat([['дерево сзади',v]]))];ok('держится дольше, чем у Mark II',own[0]>soft[0]&&own[1]>=soft[1],own.join(', ')+' против '+soft.join(', ')+' км/ч');
 const f=gone(go([0,70]),'bumperF'),r=gone(go([1,20,WALL],[1,45],[1,45]),'bumperR');ok('передний улетает с номером, задний один',same(f?.with,['plateF'])&&same(r?.with,[]),[f,r].map(e=>e?.part+' + '+(e?.with.join()||'ничего')).join(', '));
 ok('звучит железом, у Mark II — пластиком',f.voice==='beam'&&!beat([['дерево в середину',60]]).told.some(e=>e.voice))
}
ok('проверены все готовые легковые',C.PARTS.every((o,i)=>!o||!i||i>7||READY[i]),Object.values(READY).map(o=>o.name).join(', '));
console.log('\nКуски машины');
{
 const bent=need('../Bokovoy/dents.js'),load=(f,name,o={})=>vm.runInNewContext(fs.readFileSync(new URL('../Bokovoy/'+f,import.meta.url),'utf8')+';'+name,o),packs=load('sedans-data.js','sedanPacks'),back=load('porsche-data.js','porschePack'),iris=need('../Bokovoy/silvia.js').pack(load('iris-data.js','irisPack')),views=load('parts.js','carParts.cars',{THREE:new Proxy({},{get:()=>function(){}}),carCrash:C,dents:bent}),{rowOf}=bent;
 // Сетка McLaren лежит в самой игре, второй строкой.
 const mc=vm.runInNewContext(fs.readFileSync(new URL('../Bokovoy/game.js',import.meta.url),'utf8').split('\n').find(l=>l.startsWith('const mclarenPack='))+';mclarenPack'),own720=bent.packed(mc,bent.cars[5].panel),bytesOf=s=>new Uint8Array(Buffer.from(s,'base64')).buffer;
 for(const [n,{name}] of Object.entries({0:{name:'Mark II'},...READY})){
  // Каждой детали из расчёта достался кусок кузова, и места, по которым меряется её сдвиг, лежат на нём, а не в воздухе.
  const i=+n,{parts,glass}=C.PARTS[i],all={...parts,...glass},{rows,bytes:b}=i===5?own720:i===2?iris:{rows:packs[i]?.rows||back[0],bytes:bytesOf(packs[i]?.data||back[2])},own={},boxes={};
  for(const r of rows){const [p,k]=r;if(p>16&&p<30)continue;const {v,ix}=rowOf(b,r);for(let q=0;q<ix.length;q+=3){const t=[0,1,2].map(e=>[0,1,2].map(w=>v[ix[q+e]*3+w]*1e-4)),id=views[i].piece(p,k,...[0,1,2].map(w=>(t[0][w]+t[1][w]+t[2][w])/3));(own[id]??=[]).push(t)}}
  for(const id in own){const P=own[id].flat();boxes[id]=[0,1,2].map(e=>P.reduce(([a,b],p)=>[Math.min(a,p[e]),Math.max(b,p[e])],[9,-9]))}
  // Расстояние до треугольника — по точкам, насыпанным на него через 4 см.
  const near=(p,l)=>{let d=9;for(const [a,b,c] of l){const n=Math.min(40,Math.ceil(Math.max(1e-6,Math.hypot(...a.map((v,e)=>v-b[e])),Math.hypot(...b.map((v,e)=>v-c[e])),Math.hypot(...a.map((v,e)=>v-c[e])))/.04));for(let i=0;i<=n;i++)for(let j=0;j<=n-i;j++)d=Math.min(d,Math.hypot(...p.map((v,e)=>v-a[e]-(b[e]-a[e])*i/n-(c[e]-a[e])*j/n)))}return d};
  // Обвес, спойлер и номера игра собирает сама, в файле моделей их нет.
  const shop=/^(spoiler|sill|plate)/,none=Object.keys(all).filter(k=>!shop.test(k)&&!own[k]),off=Object.entries(all).filter(([k])=>own[k]).flatMap(([k,o])=>o.at.map(p=>[near(p,own[k]),k])).sort((a,b)=>b[0]-a[0]);
  ok(name+': у каждой детали свой кусок, места лежат на нём',!none.length&&off[0][0]<.09,none.length?'нет: '+none.join(' '):off.slice(0,3).map(([d,k])=>k+' '+(d*100).toFixed(0)+' см').join(', '));
  const skin=Object.values(own).flat(),ties=Object.entries(parts).filter(([k])=>!shop.test(k)).flatMap(([k,o])=>o.ties.map(p=>[near(p,skin),k])).sort((a,b)=>b[0]-a[0]);ok(name+': крепления — на кузове',ties[0][0]<.12,ties.slice(0,3).map(([d,k])=>k+' '+(d*100).toFixed(0)+' см').join(', '));
  const side=Object.keys(own).filter(k=>k.endsWith('L')).map(k=>[k,Math.max(...boxes[k].flatMap(([a,b],e)=>{const [c,d]=boxes[k.slice(0,-1)+'R']?.[e]||[9,9];return e?[Math.abs(a-c),Math.abs(b-d)]:[Math.abs(a+d),Math.abs(b+c)]}))]).sort((a,b)=>b[1]-a[1]);ok(name+': левые и правые куски одинаковые',side[0][1]<.15,side.slice(0,2).map(([k,d])=>k+' '+(d*100).toFixed(0)+' см').join(', '));
  if(i===6){const [x,y,z]=boxes.bumperR;ok('задний бампер Supra — высокая накладка от порогов до фонарей',y[0]<.3&&y[1]>.68&&y[1]<.78&&x[1]>.85&&z[0]<1.7,y.map(v=>v.toFixed(2)).join('…')+' м');ok('боковое стекло Supra за дверью глухое: с дверью не уходит',!parts.doorFL.with.includes('glassRL'))}
 }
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
// Каждая готовая машина: откуда бить, какой кусок кузова занимает деталь и где прежняя поверхность для взгляда внутрь.
// eyes — середина обзора водителя на экране: руль у машин с разных сторон. open — что открывается взгляду сверху,
// когда крышки нет: [название, деталь, место, имя сетки]. edge — сколько треугольников заднего стекла лежит в модели среди боковых.
// steps — [название, деталь, удар, скорости трёх шагов, коробка, отделка, если не краска: она считается там, где стоит после удара]; see — [сколько от глаза до прежней поверхности, ряды точек].
// deep — насколько середина лежащего бампера и решётки уходит в снег, если не на 5 см, как у остальных деталей: узкие, они тонут глубже, но верх их виден.
// stay — что не отрывается, сколько ни бей: [название, удар, коробка]. cabin — салон настоящий: трещины видно на самом лобовом, а не на стекле из салона.
const around=(nose,tail,side,front,corner,[x,y,z])=>{const roof=on({kind:'snow',r:.45},[x,y,z],[0,-1,0]);return{'дерево в середину':on(TREE,[0,.5,nose],[0,0,1]),'дерево в левый угол':on(TREE,[-.65,.5,corner],[0,0,1]),'дерево в правый угол':on(TREE,[.65,.5,corner],[0,0,1]),'стена спереди':on(WALL,[0,.5,nose],[0,0,1]),
 'дерево сзади':on(TREE,[.1,.5,tail],[0,0,-1]),'стена сзади':on(WALL,[0,.5,tail],[0,0,-1]),'дерево в левую дверь':on(TREE,[-side,.5,front],[1,0,0]),'крыша о снег':roof,'крыша над пассажиром':roof}};
const GAME={
 0:{name:'Mark II',hits:{...HIT,'крыша над пассажиром':HIT['крыша о снег']},eyes:[.50,.19,.69,.44],steps:[['передний бампер','bumperF','дерево в середину',[20,36,70],[[-.8,.8],[.2,.56],[-3,-1.9]]],['задний бампер','bumperR','дерево сзади',[20,36,70],[[-.8,.8],[.2,.55],[2.2,3]]],['капот','hood','дерево в середину',[25,60,120],[[-.45,.45],[.76,1],[-1.85,-1.05]]],
  ['крышка багажника','lid','дерево сзади',[25,50,95],[[-.6,.6],[.93,1.03],[1.95,2.4]]],['левое зеркало','mirrorL','дерево в левую дверь',[16,30,60],[[-1.1,-.88],[.9,1.1],[-.7,-.4]]],['правое крыло','wingR','дерево в правый угол',[30,50,75],[[.76,.9],[.45,.9],[-1.6,-1]]],['левая дверь','doorFL','дерево в левую дверь',[25,60,115],[[-.9,-.75],[.4,.85],[-.7,.2]]]],
  see:{nose:[1.8,[.38,.47,.55]],deck:[1.05,[-1.7,-1.4,-1.15]],wing:[1.15,[.72,.8],[-1.6,-1.35,-1.05]],tail:[2.5,[.4,.48,.6]]}},
 1:{name:'Chaser',hits:around(-2.17,2.49,.89,-.3,-2.1,[-.4,1.33,.15]),eyes:[.50,.19,.69,.44],edge:18,deep:-.1,
  steps:[['передний бампер','bumperF','дерево в середину',[20,36,70],[[-.8,.8],[.17,.5],[-3,-1.85]]],['задний бампер','bumperR','дерево сзади',[20,36,70],[[-.8,.8],[.43,.6],[2.2,3]]],['капот','hood','дерево в середину',[25,60,120],[[-.45,.45],[.74,1],[-1.85,-1.05]]],
  ['крышка багажника','lid','дерево сзади',[25,50,95],[[-.55,.55],[.9,1.05],[1.95,2.47]]],['левое зеркало','mirrorL','дерево в левую дверь',[16,26,60],[[-1.1,-.87],[.88,1.1],[-.7,-.35]]],['правое крыло','wingR','дерево в правый угол',[30,50,75],[[.74,.9],[.42,.9],[-1.6,-.9]]],['левая дверь','doorFL','дерево в левую дверь',[25,60,115],[[-.9,-.74],[.35,.85],[-.7,.25]]]],
  see:{nose:[1.88,[.38,.47,.55]],deck:[1.05,[-1.7,-1.4,-1.15]],wing:[1.15,[.65,.73],[-1.6,-1.35,-1.05]],tail:[2.52,[.4,.48,.6]]}},
 2:{name:'Silvia S13',hits:{'дерево в середину':on(TREE,[0,.5,-2.23],[0,0,1]),'дерево в левый угол':on(TREE,[-.6,.5,-2.15],[0,0,1]),'дерево в правый угол':on(TREE,[.6,.5,-2.15],[0,0,1]),'стена спереди':on(WALL,[0,.5,-2.23],[0,0,1]),
   'дерево сзади':on(TREE,[.1,.5,2.31],[0,0,-1]),'стена сзади':on(WALL,[0,.5,2.31],[0,0,-1]),'дерево в левую дверь':on(TREE,[-.84,.5,-.1],[1,0,0]),'крыша о снег':on({kind:'snow',r:.45},[-.35,1.2,.2],[0,-1,0]),'крыша над пассажиром':on({kind:'snow',r:.45},[-.35,1.2,.2],[0,-1,0])},eyes:[.4,.15,.6,.35],cabin:true,
  steps:[['передний бампер','bumperF','дерево в середину',[18,32,60],[[-.7,.7],[.1,.46],[-3,-2.02]]],['задний бампер','bumperR','дерево сзади',[18,36,70],[[-.8,.8],[.24,.51],[2.05,3]]],['капот','hood','дерево в середину',[30,75,130],[[-.45,.45],[.62,.85],[-1.95,-.9]]],
  ['крышка багажника','lid','дерево сзади',[30,60,95],[[-.6,.6],[.835,.9],[1.7,2]]],['спойлер','spoiler','дерево сзади',[20,37,70],[[-.9,.9],[.85,1.5],[1.3,2.5]],'wing'],['левое зеркало','mirrorL','дерево в левую дверь',[18,32,60],[[-1.05,-.86],[.78,.95],[-.5,-.25]],'coat']],
  stay:[['левая дверь','дерево в левую дверь',[[-.95,-.7],[.2,.75],[-.7,.5]]],['левое крыло','дерево в левый угол',[[-.95,-.7],[.52,.84],[-1.9,-.8]]]],
  see:{nose:[1.8,[.38,.47,.55]],deck:[1.25,[-1.6,-1.4,-1.15]],tail:[2.71,[.4,.48,.6]]},
  open:[['под капотом мотор','hood',[0,-1.5],'inner'],['под крышкой багажника багажник','lid',[-.4,1.75],'guts']]},
 3:{name:'ВАЗ-2107',hits:{'дерево в середину':on(TREE,[0,.5,-1.86],[0,0,1]),'дерево в левый угол':on(TREE,[-.6,.5,-1.84],[0,0,1]),'дерево в правый угол':on(TREE,[.6,.5,-1.84],[0,0,1]),'стена спереди':on(WALL,[0,.5,-1.86],[0,0,1]),
   'дерево сзади':on(TREE,[.1,.5,2.26],[0,0,-1]),'стена сзади':on(WALL,[0,.5,2.26],[0,0,-1]),'дерево в левую дверь':on(TREE,[-.83,.5,-.22],[1,0,0]),'крыша о снег':on({kind:'snow',r:.45},[-.37,1.37,.15],[0,-1,0]),'крыша над пассажиром':on({kind:'snow',r:.45},[.37,1.37,.15],[0,-1,0])},eyes:[.31,.19,.50,.44],deep:-.1,
  steps:[['передний бампер','bumperF','дерево в середину',[20,36,70],[[-.85,.85],[.2,.53],[-3,-1.2]],'silver'],['задний бампер','bumperR','дерево сзади',[20,36,70],[[-.85,.85],[.2,.54],[1.6,3]],'silver'],['капот','hood','дерево в середину',[25,60,120],[[-.45,.45],[.72,1],[-1.7,-.95]]],
  ['крышка багажника','lid','дерево сзади',[25,50,95],[[-.55,.55],[.8,1.03],[1.65,2.1]]],['левое зеркало','mirrorL','дерево в левую дверь',[16,30,60],[[-1.1,-.8],[.85,1.1],[-.8,-.3]],''],['правое крыло','wingR','дерево в правый угол',[22,50,75],[[.755,.9],[.45,.85],[-1.55,-.85]]],['левая дверь','doorFL','дерево в левую дверь',[25,60,115],[[-.9,-.74],[.4,.8],[-.55,.15]]]],
  see:{nose:[2.19,[.38,.47,.55]],deck:[1.12,[-1.3,-1.1,-.9]],wing:[1.21,[.72,.8],[-1.5,-1.25,-.95]],tail:[2.75,[.4,.48,.6]]}},
 4:{name:'Porsche 911',hits:{'дерево в середину':on(TREE,[0,.5,-2.2],[0,0,1]),'дерево в левый угол':on(TREE,[-.65,.5,-2.12],[0,0,1]),'дерево в правый угол':on(TREE,[.65,.5,-2.12],[0,0,1]),'стена спереди':on(WALL,[0,.5,-2.2],[0,0,1]),
   'дерево сзади':on(TREE,[.1,.5,2.17],[0,0,-1]),'стена сзади':on(WALL,[0,.5,2.17],[0,0,-1]),'дерево в левую дверь':on(TREE,[-.9,.5,-.05],[1,0,0]),'крыша о снег':on({kind:'snow',r:.45},[-.35,1.24,.2],[0,-1,0]),'крыша над пассажиром':on({kind:'snow',r:.45},[.35,1.24,.2],[0,-1,0])},eyes:[.31,.19,.50,.44],
  steps:[['передний бампер','bumperF','дерево в середину',[18,30,70],[[-.8,.8],[.2,.56],[-3,-1.85]]],['задний бампер','bumperR','дерево сзади',[18,40,80],[[-.8,.8],[.3,.6],[1.9,3]]],['передняя крышка','hood','дерево в середину',[25,55,110],[[-.42,.42],[.6,1.1],[-1.7,-1]]],
  ['крышка мотора','lid','дерево сзади',[25,50,110],[[-.4,.4],[.76,1],[1.62,2]]],['левое зеркало','mirrorL','дерево в левую дверь',[16,30,60],[[-1.1,-.88],[.8,1.1],[-.7,-.2]]],['правое крыло','wingR','дерево в правый угол',[30,50,80],[[.7,.92],[.7,.9],[-1.45,-.9]]],['левая дверь','doorFL','дерево в левую дверь',[25,60,120],[[-.9,-.72],[.4,.8],[-.6,.35]]]],
  see:{nose:[1.85,[.38,.47,.55]],deck:[1.25,[-1.5,-1.3,-1.1]],wing:[1.15,[.6,.68],[-1.5,-1.3,-1.05]],tail:[2.9,[.4,.48,.6]]},
  open:[['под передней крышкой багажник','hood',[-.24,-1.4],'trunk'],['под задней крышкой мотор','lid',[0,1.62],'inner']]},
 5:{name:'McLaren 720S',panes:[7,13,9,10],aero:true,hits:{'дерево в середину':on(TREE,[0,.5,-2.27],[0,0,1]),'дерево в левый угол':on(TREE,[-.68,.5,-2.1],[0,0,1]),'дерево в правый угол':on(TREE,[.68,.5,-2.1],[0,0,1]),'стена спереди':on(WALL,[0,.5,-2.27],[0,0,1]),
   'дерево сзади':on(TREE,[.1,.5,2.26],[0,0,-1]),'стена сзади':on(WALL,[0,.5,2.26],[0,0,-1]),'дерево в левую дверь':on(TREE,[-.97,.5,-.05],[1,0,0]),'крыша о снег':on({kind:'snow',r:.45},[-.35,1.16,.1],[0,-1,0]),'крыша над пассажиром':on({kind:'snow',r:.45},[.35,1.16,.1],[0,-1,0])},eyes:[.31,.19,.50,.44],
  steps:[['передний бампер','bumperF','дерево в середину',[18,32,70],[[-.73,.73],[.14,.37],[-2.3,-1.75]]],['задний бампер','bumperR','дерево сзади',[18,36,80],[[-.8,.8],[.2,.7],[1.9,3]]],['капот','hood','дерево в середину',[30,55,110],[[-.29,.29],[.51,.78],[-2.13,-1.39]]],
  ['крышка мотора','lid','дерево сзади',[45,65,110],[[-.383,.383],[.91,1.05],[1.07,1.31]],'satin'],['антикрыло','spoiler','дерево сзади',[20,35,80],[[-.84,.84],[.87,.92],[2.1,2.25]]],['левое зеркало','mirrorL','дерево в левую дверь',[35,55,80],[[-1.2,-.95],[.7,1.1],[-.95,-.45]],''],
  ['правое крыло','wingR','дерево в правый угол',[30,50,80],[[.63,.96],[.74,.81],[-1.62,-.9]]],['левая дверь','doorFL','дерево в левую дверь',[30,70,120],[[-.89,-.69],[.34,.78],[-.66,.09]]]],
  see:{nose:[1.8,[.38,.47,.55]],deck:[1.35,[-1.7,-1.5,-1.3]],wing:[1.1,[.55,.65],[-1.5,-1.25,-.95]],tail:[2.8,[.4,.48,.6]]},
  open:[['под капотом багажник','hood',[0,-1.6],'trunk'],['под крышкой мотор','lid',[-.2,.5],'inner']]},
 6:{name:'Supra',hits:around(-2.19,2.27,.9,-.05,-2.05,[-.35,1.25,.35]),eyes:[.50,.19,.69,.44],
  steps:[['передний бампер','bumperF','дерево в середину',[20,36,70],[[-.67,.67],[.17,.55],[-3,-1.75]]],['задний бампер','bumperR','дерево сзади',[20,36,70],[[-.8,.8],[.25,.7],[2,3]]],['капот','hood','дерево в середину',[25,60,120],[[-.45,.45],[.72,1],[-1.85,-.9]]],
  ['задняя дверь','lid','дерево сзади',[25,50,95],[[-.55,.55],[.88,1.05],[1.8,2.09]]],['левое зеркало','mirrorL','дерево в левую дверь',[16,26,60],[[-1.1,-.87],[.82,1.1],[-.5,-.1]]],['правое крыло','wingR','дерево в правый угол',[30,50,75],[[.75,.9],[.42,.87],[-1.5,-.8]]],['левая дверь','doorFL','дерево в левую дверь',[25,60,120],[[-.91,-.75],[.35,.8],[-.45,.65]]]],
  see:{nose:[1.86,[.38,.47,.55]],deck:[1.05,[-1.6,-1.3,-1.05]],wing:[1.15,[.63,.71],[-1.5,-1.25,-.95]],tail:[2.74,[.4,.48,.6]]}}
},only=process.argv.slice(2).filter(a=>/^\d$/.test(a)).map(Number);
if(!only.length)ok('в окне проверены все готовые легковые',C.PARTS.every((o,i)=>!o||i>7||GAME[i]),Object.values(GAME).map(o=>o.name).join(', '));
for(const i of Object.keys(GAME).map(Number).filter(i=>!only.length||only.includes(i)))await withGame({w:960,h:540,life:420},async game=>{
 const {name:title,hits:T,steps,see,eyes,edge=0,open=[],stay=[],cabin=false,deep=-.05,panes:windows=[7,8,9,10],aero}=GAME[i];console.log('\n=== '+title+' ===');
 // Пока игра готовит детали, в кадр не должно попасть то, чей шейдер ещё собирается: такой кадр стоит полсекунды.
 const soon=await game.run(i=>new Promise(done=>{const R=ren.render,from=performance.now();let early=0,seen=0;save.index=i;rebuild();ren.render=function(s,...a){if(s===scene)scene.traverseVisible(o=>{if(o.name!=='chips')return;seen++;if(!ren.properties.get(o.material).programs?.size||!shaders03.ready(o.material))early++});return R.call(this,s,...a)};
  const f=()=>{if((!dents.ready(auto)||!seen)&&performance.now()-from<60000)return requestAnimationFrame(f);ren.render=R;done({early,seen})};f()}),i,{limit:90});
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
 await game.seat(i,{x:-300,z:-400,yaw:0,speed:0});await game.run(ready,{limit:90});await game.wait(1.5);

 console.log('\nТри шага на экране');
 // Для каждой детали: её кусок машины целиком, удар, скорости трёх шагов.
 const at=name=>{const {p,dir,kind,r}=T[name](36);return{p,dir,kind,r,panel:-1}};
 for(const [name,id,hit,speeds,box,skin='paint'] of steps){
  const out=[];for(const v of speeds){await game.run(()=>whole());await game.wait(.15);out.push(await game.run(async(h,v,id,box,skin,tick)=>{
   // Счёт до удара — по той же копии, которая мнётся: у обычной машины треугольники другого размера.
   tick=eval(tick);const inside=(m,p)=>!p?m.name.startsWith(skin):['x','y','z'].every((k,e)=>p[k]>=box[e][0]&&p[k]<=box[e][1]);carDamage().hits.push({p:[60,0,60],dir:[0,0,1],speed:1,kind:'wall',r:.5,seed:1,depth:0,from:0});await tick(5);const was=tris(inside);whole();await tick(3);const told=blow(h,v);await tick(50);
   // Насколько деталь ушла от того места, где её оставила вмятина.
   let far=0;const part=[];auto.body.traverseVisible(m=>{if(m.isMesh&&m.userData.part===id)part.push(m)});auto.root.updateMatrixWorld(true);const M=auto.body.matrixWorld.clone().invert(),p=V(),q=V();for(const m of part){const a=m.geometry.attributes.position,ix=m.geometry.index;for(let i=0;i<ix.count;i+=9){p.fromBufferAttribute(a,ix.getX(i));q.copy(p).applyMatrix4(m.matrixWorld).applyMatrix4(M);far=Math.max(far,p.distanceTo(q))}}
   return{was,now:tris(inside),far,bits:debris.items.filter(o=>o.part===id).length,state:told.filter(e=>e.part===id).map(e=>e.what).join()}
  },at(hit),v,id,box,skin,String(tick)))}
  const [a,b,c]=out;ok(name+': мнётся, висит, отлетает',a.was>5&&a.now>a.was*.6&&a.far===0&&b.now>b.was*.6&&b.far>.02&&b.far<.6&&!b.bits&&c.now===0&&c.bits===1,'на '+speeds.join(', ')+' км/ч; висит на '+(b.far*100).toFixed(0)+' см ниже'+(c.now?', осталось '+c.now:''))
 }

 for(const [name,hit,box] of stay){
  const r=await game.run(async(h,box,tick)=>{
   tick=eval(tick);const inside=(m,p)=>!p?m.name==='paint'&&(m.userData.panel===3||m.userData.panel===4):['x','y','z'].every((k,e)=>p[k]>=box[e][0]&&p[k]<=box[e][1]),X=()=>{const out=[];auto.body.traverseVisible(m=>{if(!m.isMesh||!m.userData.common||!inside(m))return;const a=m.geometry.attributes.position,b=m.geometry.attributes.rest;for(let q=0;q<a.count;q++)if([b.getX(q),b.getY(q),b.getZ(q)].every((v,e)=>v>=box[e][0]&&v<=box[e][1]))out.push(Math.hypot(a.getX(q)-b.getX(q),a.getY(q)-b.getY(q),a.getZ(q)-b.getZ(q)))});return Math.max(0,...out)};
   whole();carDamage().hits.push({p:[60,0,60],dir:[0,0,1],speed:1,kind:'wall',r:.5,seed:1,depth:0,from:0});await tick(5);const was=tris(inside);whole();await tick(3);const told=[];for(const v of [60,90,110])told.push(...blow(h,v));await tick(60);
   const r={was,now:tris(inside),dent:X(),bad:[...told.map(e=>e.part),...debris.items.map(o=>o.part),...carDamage().lost].filter(k=>/^(door|wing)/.test(k))};whole();await tick(3);return r
  },at(hit),box,String(tick));
  ok(name+' мнётся, но остаётся на машине',r.was>50&&r.now===r.was&&r.dent>.15&&!r.bad.length,'до '+(r.dent*100).toFixed(0)+' см, треугольников '+r.now+' из '+r.was+(r.bad.length?', улетело: '+r.bad.join():''))
 }

 console.log('\nПод деталями нутро');
 const bare=await game.run(async(front,side,back,eye,tick)=>{
  tick=eval(tick);const ray=new T.Raycaster(),see=(from,dir)=>{ray.set(V(...from).applyMatrix4(auto.body.matrixWorld),V(...dir).transformDirection(auto.body.matrixWorld));const l=[];auto.root.updateMatrixWorld(true);auto.root.traverseVisible(m=>{if(m.isMesh&&!m.material.transparent&&m.name!=='gap')l.push(m)});const h=ray.intersectObjects(l,false)[0];return h?h.distance:9};
  const out={};
  whole();await tick(3);blow(front,110);await tick(60);out.nose=[];for(const x of [-.6,-.4,-.2,0,.2,.4,.6])for(const y of eye.nose[1])out.nose.push(see([x,y,-4],[0,0,1])-eye.nose[0]);
  out.deck=[];for(const x of [-.4,-.2,0,.2,.4])for(const z of eye.deck[1])out.deck.push(see([x,2,z],[0,-1,0])-eye.deck[0]);
  whole();await tick(3);blow(side,80);await tick(60);if(eye.wing)out.wing=[];if(eye.wing)for(const y of eye.wing[1])for(const z of eye.wing[2])out.wing.push(see([-2,y,z],[1,0,0])-eye.wing[0]);
  whole();await tick(3);blow(back,70);await tick(60);out.tail=[];for(const x of [-.6,-.3,0,.3,.6])for(const y of eye.tail[1])out.tail.push(see([x,y,5],[0,0,-1])-eye.tail[0]);
  whole();await tick(3);return out
 },at('дерево в середину'),at('дерево в левый угол'),at('дерево сзади'),see,String(tick));
 // Глубина, на которой взгляд упирается в железо, от прежней поверхности: насквозь не видно нигде, а чаще всего железо близко.
 for(const [k,name,far] of [['nose','бампером',1],['deck','капотом',.9],['wing','крылом',1.6],['tail','задним бампером',1]]){if(!bare[k])continue;const l=bare[k].sort((a,b)=>a-b);ok('под '+name+' железо, а не пустота',l.at(-1)<far&&l[l.length>>1]<.6,'обычно в '+l[l.length>>1].toFixed(2)+' м, самое дальнее '+l.at(-1).toFixed(2)+' м')}

 for(const [name,id,[x,z],mesh] of open){
  const top=await game.run(async(hit,id,x,z,tick)=>{tick=eval(tick);whole();await tick(3);blow(hit,55);const c=carDamage();if(!c.lost.includes(id))c.lost.push(id);await tick(60);auto.root.updateMatrixWorld(true);const ray=new T.Raycaster(V(x,2,z).applyMatrix4(auto.body.matrixWorld),V(0,-1,0).transformDirection(auto.body.matrixWorld)),l=[];auto.root.traverseVisible(m=>{if(m.isMesh&&!m.material.transparent)l.push(m)});const h=ray.intersectObjects(l,false)[0]?.object,dye=h?.geometry.attributes.color;whole();return{name:h?.name,black:!!h?.material.vertexColors&&!dye?.array.some(v=>v>.1)}},at(id==='hood'?'дерево в середину':'дерево сзади'),id,x,z,String(tick));
  ok(name,top.name===mesh&&!top.black,top.name)
 }

 if(aero){
  // Подвижное антикрыло, клавиша T. Поднято — ось выше, чем у опущенного; стойки под ним видны, пока оно на месте.
  const now=()=>game.run(()=>({up:auto.wing.position.y-auto.wing.userData.rest.y,rods:auto.jacks.every(m=>m.visible)})),T=async()=>{await game.press('KeyT');await game.wait(1.2);return now()},hurt=async v=>{await game.run(()=>whole());await game.wait(.2);await game.run((h,v)=>{blow(h,v)},at('дерево сзади'),v);await game.wait(1)};
  await game.run(()=>whole());const low=await now(),up=await T(),down=await T();ok('целое антикрыло поднимается и опускается',Math.abs(low.up)<.001&&up.up>.1&&Math.abs(down.up)<.001&&up.rods,(up.up*100).toFixed(0)+' см');
  await hurt(20);const bent=await T();ok('и на мятой корме, пока держится',bent.up>.1&&bent.rods,(bent.up*100).toFixed(0)+' см');await T();
  const out=[];for(const v of [35,80]){await hurt(v);out.push(await T())}await game.run(()=>whole());await game.wait(.3);const back=await T();await T();
  ok('сломанное и оторванное не поднимается, после ремонта — снова',out.every(q=>Math.abs(q.up)<.001&&!q.rods)&&back.up>.1&&back.rods,out.map(q=>(q.up*100).toFixed(0)).join(', ')+' и '+(back.up*100).toFixed(0)+' см')
 }

 console.log('\nСтёкла и водитель');
 const glass=await game.run(async(door,roof,rear,front,tick,windows)=>{
  tick=eval(tick);const panes=(p,lo,hi)=>tris((m,v)=>!v?m.name==='glass'&&m.userData.panel===p:true),man=()=>{let on=0;auto.driver.traverseVisible(m=>{if(m.isMesh)on++});return on+(man13.visible&&man13.parent?1:0)};
  // Царапина далеко в стороне: машина цела, но на экране уже та её копия, которая бьётся.
  const touch=()=>carDamage().hits.push({p:[60,0,60],dir:[0,0,1],speed:1,kind:'wall',r:.5,seed:1,depth:0,from:0});
  whole();await tick(3);touch();await tick(5);const all=windows.map(p=>panes(p));blow(door,40);await tick(60);const side=windows.map(p=>panes(p));whole();await tick(3);blow(rear,70);await tick(60);const back=windows.map(p=>panes(p));
  whole();await tick(3);touch();await tick(5);const a=photo([0,1.7,-3.4],[0,1.05,0]);const b=photo([0,1.7,-3.4],[0,1.05,0]);const d0=man();blow(roof,35);blow(front,100);await tick(60);const top=windows.map(p=>panes(p)),web=photo([0,1.7,-3.4],[0,1.05,0]);const d1=man();
  return{all,side,back,top,noise:differ(a,b),web:differ(a,web,[.35,.3,.65,.6]),d0,d1}
 },at('дерево в левую дверь'),{...at('крыша о снег')},at('дерево сзади'),at('дерево в середину'),String(tick),windows);
 ok('в дверь: высыпалось её окно, остальные целы',glass.side[2]>0&&glass.side[2]<glass.all[2]*.8&&[0,1,3].every(i=>glass.side[i]===glass.all[i]),glass.side.join(' ')+' из '+glass.all.join(' '));
 ok('сзади: заднего нет, боковые целы',glass.back[1]===0&&[0,2,3].every(i=>glass.back[i]===glass.all[i]-(i&&edge)),glass.back.join(' ')+' из '+glass.all.join(' '));ok('лобовое всегда на месте и в трещинах',glass.top[0]===glass.all[0]&&glass.web>2,'изменилось '+glass.web.toFixed(1)+' % вида спереди');
 ok('водитель остаётся в машине',glass.d0>0&&glass.d1===glass.d0);
 const seat=await game.run(async(front,roof,mid,cabin,tick)=>{
  tick=eval(tick);whole();await tick(3);view=1;look=0;await tick(20);const m=()=>{let c=null;(cabin?auto.root:interior).traverse(o=>{if(o.isMesh&&(cabin?o.name==='glass'&&o.userData.panel===7&&o.userData.common:o.material.uniforms?.crackAt))c=o});return c};
  // Тот же кадр с трещинами и без них: видно только их.
  blow(front,100);blow(roof,32);await tick(60);const c=m(),web=c.material,plain=web.clone();if(cabin){plain.onBeforeCompile=()=>{};plain.customProgramCacheKey=()=>'без трещин'}const shot=on=>{if(cabin)c.material=on?web:plain;else web.visible=on;post.render(scene,cam);if(!cabin)inside(performance.now()+1e4,0);return grab()};const off=shot(false),on=shot(true);const R={seen:c.visible,mid:differ(off,on,mid,20),all:differ(off,on,[0,0,1,1],20)};view=0;whole();await tick(3);R.after=cabin?dents.shown(auto):c.visible;return R
 },at('дерево в середину'),at('крыша над пассажиром'),eyes,cabin,String(tick));
 ok('из салона трещины видны, а середина обзора чистая',seat.seen&&seat.all>.6&&seat.mid<.5&&seat.all>seat.mid*4,'весь вид '+seat.all.toFixed(1)+' %, середина '+seat.mid.toFixed(1)+' %');

 console.log('\nФары ночью');
 const night=await game.run(async(left,wall,rear,tick)=>{
  tick=eval(tick);mskHour=()=>0;auto.headlights=true;whole();const old=camera;camera=(...a)=>{old(...a);cam.position.set(state.x,7,state.z-3);cam.lookAt(state.x,0,state.z-9);cam.updateMatrixWorld()};await tick(90);
  // Свет на снегу слева и справа перед машиной, без тёмного леса.
  const L=[.3,.45,.5,.8],R=[.5,.45,.7,.8],look=()=>{const a=grab();return[bright(a,L),bright(a,R)]},halos=()=>auto.halos.length?auto.halos.map(h=>h.visible?+h.material.opacity.toFixed(2):0):[auto.lamps?.L??1,auto.lamps?.R??1],grabbed=async()=>{await tick(3);post.render(scene,cam);return{light:look(),halos:halos()}},out={};
  out.both=await grabbed();blow(left,38);await tick(50);out.one=await grabbed();blow(wall,80);await tick(50);out.last=await grabbed();auto.headlights=false;await tick(60);out.none=await grabbed();auto.headlights=true;await tick(60);
  const tail=()=>{const v=air.ground.tail.value;return v};whole();await tick(5);out.tail=tail();blow(rear,60);await tick(50);out.dark=tail();camera=old;mskHour=()=>12;auto.headlights=false;whole();await tick(60);return out
 },at('дерево в левый угол'),at('стена спереди'),at('стена сзади'),String(tick),{limit:120});
 const lit=k=>night[k].light[0]+night[k].light[1]-night.none.light[0]-night.none.light[1];
 // У McLaren ореолов у фар нет ни у целой, ни у битой: там судим по свету на снегу.
 const plain=!night.both.halos.length;
 ok('одна разбита: светит другая',(plain||night.one.halos[0]===0&&night.one.halos[1]>.5)&&lit('one')<lit('both')*.85&&lit('one')>lit('both')*.2,'свет на снегу '+(lit('one')/lit('both')*100).toFixed(0)+' % от целых');
 ok('обе разбиты: одна ещё немного светит',(plain||night.last.halos.filter(v=>v>0).length===1)&&lit('last')>lit('both')*.04&&lit('last')<lit('one'),(lit('last')/lit('both')*100).toFixed(0)+' %');
 ok('разбитые задние фонари гаснут',night.tail>0&&night.dark===0);

 console.log('\nВ движении');
 const tree=await game.run(lonely);
 // Первый заход каждой скорости может попасть на чужую работу на этом же компьютере, поэтому берётся лучший из двух.
 const best={},low=o=>/^(bumper|grille)/.test(o.part)?deep:-.05;
 for(const kmh of [60,95,60,95]){
  await game.run(()=>{whole();calm03()});await game.seat(i,{x:tree.x+.2,z:tree.z+30,yaw:0,speed:0});await game.run(ready,{limit:90});await game.wait(1);
  const r=await game.run((x,z,v)=>new Promise(done=>{
   Object.assign(state,{x,z,v,side:0,spin:0});calm03();settle46();const c=carDamage(),log=[];let at=-1,n=0;const old=animate;let over=false;
   animate=now=>{if(over)return old(now);const from=performance.now();old(now);log.push(performance.now()-from);if(at<0&&c.hits.length)at=log.length-1;if(at>=0&&++n>260){over=true;animate=old;
    done({slow:Math.max(...log.slice(at,at+60)),lost:c.lost.filter(k=>!k.startsWith('lamp')&&!k.startsWith('tail')&&!k.startsWith('glass')),items:debris.items.map(o=>({part:o.part,still:o.still>.5,far:Math.hypot(o.p[0]-state.x,o.p[2]-state.z),over:o.p[1]-ground07(o.p[0],o.p[2]),up:(()=>{let up=-9;const p=V();o.g.updateMatrixWorld(true);o.g.traverse(m=>{if(!m.isMesh)return;const a=m.geometry.attributes.position,ix=m.geometry.index;for(let i=0;i<(ix?ix.count:a.count);i+=3){p.fromBufferAttribute(a,ix?ix.getX(i):i).applyMatrix4(m.matrixWorld);up=Math.max(up,p.y-ground07(p.x,p.z))}});return up})()}))})}}
  }),tree.x+.2,tree.z+9,kmh/3.6);
  if(!best[kmh]){best[kmh]=r.slow;continue}
  ok(kmh+' км/ч: кадр удара и отрыва не дольше 50 мс',Math.min(best[kmh],r.slow)<50,best[kmh].toFixed(0)+' и '+r.slow.toFixed(0)+' мс');
  // Лёгкий осколок может остаться и на самой машине.
  // Лёгкий капот Supra срывает уже на 95, и он может остаться лежать на её же носу: debris.js это разрешает.
  const high=o=>i===6&&o.part==='hood'&&o.far<2.5&&o.over<1.3;
  ok(kmh+' км/ч: отлетевшее лежит на снегу у машины',r.items.length>0&&r.items.every(o=>(r.lost.includes(o.part)||o.part==='shard'&&C.SHELL[i].carbon)&&o.still&&o.far<30&&o.over>low(o)&&(o.over<(o.part==='shard'&&o.far<2.5?1.4:.5)||high(o))&&o.up>.02),r.items.map(o=>o.part+' '+o.far.toFixed(1)+' м'+(o.still?'':' ещё катится')+(o.over>low(o)&&o.over<.5?'':' на высоте '+o.over.toFixed(2))+(o.up>.02?'':' под снегом')).join(', '))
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

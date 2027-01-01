// Сохранение повреждений и ремонт: node tools/check-repair.mjs, около минуты. С ключом --calc — только расчёт, без окна, несколько секунд.
// Ожидания — из плана аварий и docs/решения-аварии.md, а не из кода.
import {createRequire} from 'node:module';
const need=createRequire(import.meta.url),C=need('../Bokovoy/crash.js');
let bad=0;const ok=(name,good,text='')=>{if(!good)bad++;console.log((good?'  да  ':'  НЕТ ')+name.padEnd(62)+text);return good};
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),CARS=[0,1,2,3,4,5,6];
// Случайные удары, каждый раз одни и те же. lo, hi — скорость поперёк препятствия, км/ч.
let seed=11;const rnd=(a,b)=>a+(b-a)*((seed=seed*16807%2147483647)/2147483647),any=l=>l[Math.floor(rnd(0,l.length))];
function blow(lo,hi){
 const side=Math.floor(rnd(0,5)),t=rnd(-1,1),kind=side===4?'ground':any(['tree','post','wall','car']),a=rnd(-.5,.5),S=Math.sin(a),K=Math.cos(a);
 return{kind,r:{tree:.18,post:.13,ground:.45}[kind]||rnd(.3,.9),speed:rnd(lo,hi)/3.6,panel:-1,p:[[t*.8,.5,-2.25],[t*.8,.5,2.4],[-.89,.5,t*2],[.89,.5,t*2],[t*.5,1.33,t*.4]][side],dir:[[S,0,K],[S,0,-K],[K,0,S],[-K,0,S],[0,-1,0]][side]}
}
const wreck=(i,n,lo=10,hi=90)=>{const c=C.car(i);for(let k=0;k<n;k++)C.hit(c,blow(lo,hi));return c};
// Сохранили, закрыли игру, открыли.
const reopen=c=>C.unpack(c.i,JSON.parse(JSON.stringify(C.pack(c))));
// Точки по всему кузову: где они после всех ударов.
const SKIN=[];for(let z=-2.2;z<=2.35;z+=.18)for(const x of [-.86,.86])for(const y of [.3,.6,.85])SKIN.push([x,y,z]);for(let x=-.8;x<=.8;x+=.16)for(const z of [-2.2,2.35])for(const y of [.35,.6])SKIN.push([x,y,z]);for(let x=-.5;x<=.5;x+=.2)for(let z=-.25;z<=1.2;z+=.2)SKIN.push([x,1.33,z]);for(let x=-.7;x<=.7;x+=.2)for(const z of [-2,-1.6,-1.2,2.1])SKIN.push([x,.9,z]);
const shape=c=>SKIN.map(p=>C.dented(c,p)),gaps=(A,B)=>A.map((p,k)=>Math.hypot(...p.map((v,e)=>v-B[k][e]))),top=l=>Math.max(...l),mean=l=>l.reduce((a,b)=>a+b,0)/l.length,cm=v=>(v*100).toFixed(1);
// Всё, что видно и что меняет езду, кроме формы кузова.
const state=c=>({parts:C.parts(c),lamps:C.lamps(c),limp:C.limp(c),stance:C.stance(c),zones:c.zones,lost:c.lost,spare:c.spare});

console.log('После перезапуска машина та же');
{
 const all=CARS.flatMap(i=>[1,4,15].map(n=>wreck(i,n))),back=all.map(reopen);
 ok('вмятины те же до последнего знака',all.every((c,k)=>same(shape(c),shape(back[k]))),all.length+' машин');
 ok('потерянное, болтающееся, трещины, фары и езда те же',all.every((c,k)=>same(state(c),state(back[k]))));
 const c=wreck(0,3,50,70);c.lost.push('wheelFL','wheelRR');C.fitSpares(c);c.spare.pop();const d=reopen(c);ok('докатка и голая ступица на своих местах',same(d.spare,['wheelFL'])&&C.bare(d,'wheelRR')&&C.limp(d).cap<20);
 // Следующий удар после перезапуска портит машину так же, как без него.
 const next=blow(50,60),a=wreck(0,6),b=reopen(a),A=C.hit(a,{...next}),B=C.hit(b,{...next});ok('следующий удар действует так же',same(A.events,B.events)&&same(shape(a),shape(b))&&same(state(a),state(b)));
 ok('целая машина в сохранении ничего не занимает',CARS.every(i=>C.pack(C.car(i))===null));
}
console.log('\nИспорченная запись');
{
 const good=()=>{const c=wreck(0,70,40,80);c.lost.push('wheelFL');C.fitSpares(c);return JSON.parse(JSON.stringify(C.pack(c)))};
 // Каждое поле по очереди портится каждым из этих значений.
 const TRASH=[null,undefined,NaN,-1,1e9,'сломано','',[],{},true,[[]],{length:5}],spots=o=>[['v'],['zones'],['hits'],['lost'],['spare'],['zones',3],['hits',0],['lost',0],['spare',0],...o.hits[1].map((_,k)=>['hits',1,k]),['past'],['past','n'],['past','load'],['past','load','hood'],['past','hold'],['past','hold','bumperF'],['past','cracks'],['past','cracks',0]];
 const use=c=>{C.parts(c);C.lamps(c);C.limp(c);C.stance(c);shape(c);C.hit(c,blow(60,70));C.pack(c);return[...shape(c).flat(),...Object.values(C.limp(c)).flat(),...Object.values(c.zones)].every(v=>typeof v==='boolean'||Number.isFinite(v))};
 const wrong=[];let refused=0,n=0;
 for(const path of spots(good()))for(const junk of TRASH){const o=good();let at=o;for(const k of path.slice(0,-1))at=at[k];at[path.at(-1)]=junk;n++;
  try{const c=C.unpack(0,o);if(c===null)refused++;else if(!use(c))wrong.push(path.join('.')+' = '+JSON.stringify(junk))}catch(e){wrong.push(path.join('.')+' = '+JSON.stringify(junk)+': '+e.message)}}
 ok('ничего не роняет и не даёт бессмысленных чисел',!wrong.length&&refused>n/3,wrong.length?wrong.slice(0,4).join('; '):n+' видов порчи, целиком отброшено '+refused);
 ok('вместо записи мусор — машина целая',[...TRASH,7,'{}',[1,2]].every(o=>C.unpack(0,o)===null));
 const o=good();o.lost.push('hood','hood','крыло самолёта','__proto__','wheelFR','wheelRL','wheelRR');o.spare.push('wheelRR','hood');const c=C.unpack(0,o);
 ok('незнакомых и двойных деталей нет, колёс потеряно не больше двух',c&&new Set(c.lost).size===c.lost.length&&!c.lost.some(k=>k.startsWith('_')||k.startsWith('крыло'))&&c.lost.filter(k=>k.startsWith('wheel')).length===2&&c.spare.every(k=>c.lost.includes(k)&&k.startsWith('wheel')),c?.lost.join(' '));
 const long=good();for(let k=0;k<5e3;k++)long.hits.push([...long.hits[0]]);const t=performance.now();C.unpack(0,long);ok('бесконечный список не вешает игру',C.unpack(0,long)===null&&performance.now()-t<50);
}
console.log('\nСписок ударов не растёт без конца');
for(const [i,lo,hi] of [[0,10,90],[0,16,25],[5,10,90]]){
 // all — все удары, какими они были: так машина выглядит на экране, пока игру не закрыли.
 const c=C.car(i),all=[],at={};let parts=true,most=0;
 for(let n=1;n<=400;n++){
  const was=state(c),r=C.hit(c,blow(lo,hi));if(r.mark)all.push(r.mark);most=Math.max(most,c.hits.length);
  // Забытый удар ничего не чинит и не ломает: всё, что случилось с деталями, видно из событий этого удара.
  const now=state(c),told=new Set(r.events.map(e=>e.part));if(Object.keys(was.parts.loose).some(k=>!now.parts.loose[k]&&!c.lost.includes(k))||Object.keys(now.parts.loose).some(k=>!was.parts.loose[k]&&!told.has(k))||now.parts.cracks.length<was.parts.cracks.length)parts=false;
  if([60,100,400].includes(n)){const d=gaps(shape({i,hits:all}),shape(c));at[n]={mean:mean(d),deep:mean(gaps(shape({i,hits:all}),SKIN)),size:JSON.stringify(C.pack(c)).length,same:same(state(c),state(reopen(c)))&&same(shape(c),shape(reopen(c)))}}
 }
 const name='машина '+i+', удары '+lo+'–'+hi+' км/ч: ';
 ok(name+'400 ударов занимают не больше 10 КБ',most<100&&at[400].size<1e4,most+' в списке, '+(at[400].size/1024).toFixed(1)+' КБ');
 ok(name+'60 ударов помнятся точно, сотня почти точно',at[60].mean===0&&at[100].mean<.04,'в среднем '+cm(at[100].mean)+' см при вмятинах '+cm(at[100].deep)+' см');
 ok(name+'и после четырёхсот машина та же развалина',at[400].mean<at[400].deep*.3,'разница '+cm(at[400].mean)+' см при вмятинах '+cm(at[400].deep)+' см');
 ok(name+'забытое не чинит и не ломает детали',parts);ok(name+'после перезапуска то же самое',at[60].same&&at[100].same&&at[400].same)
}
{const c=C.car(0);for(let k=0;k<300;k++)C.hit(c,blow(4,14));ok('царапин тоже ограниченное число',c.hits.length<40&&same(shape(c),SKIN),c.hits.length+'')}
{
 const c=C.car(7);let died='';try{for(let k=0;k<150;k++)C.hit(c,blow(10,90))}catch(e){died=e.message}ok('грузовик считается так же',!died&&c.hits.length<90&&same(state(c),state(reopen(c))),died||c.hits.length+' ударов')
}
console.log('\nЦена и время ремонта');
{
 const TREE={kind:'tree',r:.17,panel:-1,p:[0,.5,-2.2],dir:[0,0,1]},one=(i,kmh)=>{const c=C.car(i);C.hit(c,{...TREE,speed:kmh/3.6});return c},ALL=[...CARS,7];
 ok('целую машину чинить незачем',ALL.every(i=>C.repair(C.car(i),1e5)===null));
 const row=[8,20,32,50,70].map(v=>C.repair(one(0,v),1e5));ok('сильнее удар — дороже и дольше',row.every((r,k)=>!k||r.price>row[k-1].price&&r.time>row[k-1].time),row.map(r=>r.price+' ₽ за '+r.time.toFixed(1)+' с').join(', '));
 let wrong='',top=0;for(const i of ALL){const c=C.car(i);let was={price:0,time:0};for(let k=0;k<60;k++){C.hit(c,blow(5,100));const r=C.repair(c,1e5);if(r.price<was.price||r.time<was.time||r.price>3000||r.price<50||!Number.isInteger(r.price)||r.time<3||r.time>6||r.pay!==r.price)wrong||=i+': '+JSON.stringify([was,r]);was=r}top=Math.max(top,was.price);if(i<7&&was.price<3000)wrong||=i+' дёшево: '+was.price}
 ok('до 3 000 ₽ и 3–6 секунд, с каждым ударом не дешевле',!wrong&&top===3000,wrong||'разбитая со всех сторон стоит '+top+' ₽');
 const c=one(0,70),{price}=C.repair(c,1e5);ok('хватает ровно — платит, не хватает рубля — бесплатно',C.repair(c,price).pay===price&&C.repair(c,price-1).pay===0&&C.repair(c,0).pay===0&&C.repair(c,price-1).price===price,price+' ₽');
 ok('испорченный счёт денег — тоже бесплатно',[NaN,undefined,null,'много',-500].every(v=>C.repair(c,v).pay===0));
 const w=C.car(0);w.lost.push('wheelFL');const bare=C.repair(w,1e5).price;C.fitSpares(w);ok('докатка вместо колеса цену не снижает',C.repair(w,1e5).price===bare&&bare>0,bare+' ₽');
 const d=wreck(0,8,50,90);d.lost.push('wheelRR','spoiler');C.fitSpares(d);d.none=['sillL'];C.mend(d);ok('после ремонта машина как новая',same(state(d),state(C.car(0)))&&same(shape(d),SKIN)&&C.repair(d,1e5)===null&&C.pack(d)===null&&same(d.none,['sillL']));
}
console.log('\nНовый спойлер на битую машину');
{
 const BACK={kind:'tree',r:.17,panel:-1,p:[.1,.5,2.45],dir:[0,0,-1]},hurt=kmh=>{const c=C.car(0);C.hit(c,{...BACK,speed:kmh/3.6});return c},has=(c,k)=>c.lost.includes(k)?'нет':C.parts(c).loose[k]?'болтается':'на месте';
 const speed=[30,35,40,45,50,55,60].find(v=>has(hurt(v),'spoiler')==='нет'&&has(hurt(v),'lid')!=='нет'),c=hurt(speed||50),was=state(c),form=shape(c);
 ok('спойлер отлетел, крышка осталась',!!speed,speed+' км/ч');ok('новый стоит на месте и не болтается',C.refit(c,'spoiler')===true&&has(c,'spoiler')==='на месте');
 const now=state(c);ok('остальное как было',same(shape(c),form)&&same(now.lamps,was.lamps)&&same(now.parts.cracks,was.parts.cracks)&&same(Object.keys(now.parts.loose),Object.keys(was.parts.loose))&&Object.entries(now.parts.loose).every(([k,o])=>Math.abs(o.k-was.parts.loose[k].k)<.002)&&same(now.lost,was.lost.filter(k=>k!=='spoiler')));ok('после перезапуска тоже',same(state(reopen(c)),state(c)));
 C.hit(c,{...BACK,speed:50/3.6});ok('и следующий удар его снова отрывает',has(c,'spoiler')==='нет');
 const d=hurt(90);ok('крышку багажника оторвало — ставить не на что',has(d,'lid')==='нет'&&C.refit(d,'spoiler')===false&&has(d,'spoiler')==='нет');
 const e=C.car(0);ok('целой машине это ничего не меняет',C.refit(e,'spoiler')===true&&C.pack(e)===null&&CARS.every(i=>C.refit(C.car(i),'spoiler')===true))
}
console.log('');console.log(bad?'Не прошло: '+bad:'Всё в порядке');process.exit(bad?1:0);

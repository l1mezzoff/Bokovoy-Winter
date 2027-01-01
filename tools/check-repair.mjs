// Сохранение повреждений и ремонт: node tools/check-repair.mjs, около двух минут. С ключом --calc — только расчёт, без окна, несколько секунд.
// Ожидания — из плана аварий и docs/решения-аварии.md, а не из кода.
import {createRequire} from 'node:module';import {withGame} from './game.mjs';import {SAVES} from './saves.mjs';
const need=createRequire(import.meta.url),C=need('../Bokovoy/crash.js'),{TRUCK,bodies}=need('../Bokovoy/impact.js');
let bad=0;const ok=(name,good,text='')=>{if(!good)bad++;console.log((good?'  да  ':'  НЕТ ')+name.padEnd(62)+text);return good};
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),CARS=[...Array(TRUCK).keys()];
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
 const many=i=>{const c=C.car(i);let died='';try{for(let k=0;k<150;k++)C.hit(c,blow(10,90))}catch(e){died=e.message}return{c,died,info:died||c.hits.length+' ударов'}};
 {const {c,died,info}=many(7);ok('MC20 считается так же',!died&&c.hits.length<90&&same(state(c),state(reopen(c))),info)}
 // Грузовик в сохранение не попадает, но удары забывает так же.
 {const {c,died,info}=many(8);ok('и грузовик',!died&&c.hits.length<90&&C.repair(c).price<=1500&&Object.values(state(c).zones).some(v=>v>2),info)}
}
console.log('\nЦена и время ремонта');
{
 const TREE={kind:'tree',r:.17,panel:-1,p:[0,.5,-2.2],dir:[0,0,1]},one=(i,kmh)=>{const c=C.car(i);C.hit(c,{...TREE,speed:kmh/3.6});return c},ALL=[...CARS,TRUCK];
 ok('целую машину чинить незачем',ALL.every(i=>C.repair(C.car(i),1e5)===null));
 const row=[8,20,32,50,70].map(v=>C.repair(one(0,v),1e5));ok('сильнее удар — дороже и дольше',row.every((r,k)=>!k||r.price>row[k-1].price&&r.time>row[k-1].time),row.map(r=>r.price+' ₽ за '+r.time.toFixed(1)+' с').join(', '));
 let wrong='',top=0;for(const i of ALL){const c=C.car(i);let was={price:0,time:0};for(let k=0;k<60;k++){C.hit(c,blow(5,100));const r=C.repair(c,1e5);if(r.price<was.price||r.time<was.time||r.price>3000||r.price<50||!Number.isInteger(r.price)||r.time<3||r.time>6||r.pay!==r.price)wrong||=i+': '+JSON.stringify([was,r]);was=r}top=Math.max(top,was.price);if(i<TRUCK&&was.price<3000)wrong||=i+' дёшево: '+was.price}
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
if(process.argv.includes('--calc')){console.log(bad?'\nНе прошло: '+bad:'\nВсё в порядке');process.exit(bad?1:0)}

// ---------- Настоящая игра ----------
// Сохранения прежних версий. Первое — из времён трёх машин, второе — до Supra, третье — версия 0.68, четвёртое — 0.72
// с восьмой машиной и ступенями тормозов и руля. Сохранение новее игры пропускаем.
const OLD={
 'три машины':{index:1,cars:[{color:'#123456',turbo:2,gear:4.1,grip:60,lower:5,rim:3,wing:1,kit:true},{color:'#abcdef',turbo:1,gear:3.9,grip:62,lower:4,rim:0,wing:0,kit:true},{color:'#7638ab',turbo:3,gear:3.7,grip:50,lower:8,rim:2,wing:0,kit:false}],cash:45600,best:2310,jobs:12},
 'шесть машин':{index:0,series04:1,catalog05:1,irisRoad:1,garage06:[2,0],right05:0,cars:[0,1,2,3,4,5].map(i=>({color:'#0000f'+i,studs:i===5,turbo:i<3?1:0,gear:3.9,grip:62,lower:4,rim:i%4,wing:0,kit:i<3,right:i<3,rimPaint:'',headColor:'#fff1d2',neon:'#25caff',under:false,owned:{rim3:true,turbo1:true},cans:{'color#00ff00':1}})),cash:123456,best:777,jobs:3},
 'семь машин':{index:0,series04:1,catalog05:1,irisRoad:1,lada39:1,garage06:[2,0,1,6],right05:0,studio50:{wall:'#111111',floor:'#222222',light:'#333333'},outfit13:{hat:1},cars:[0,1,2,3,4,5,6].map(i=>({color:'#00aa0'+i,studs:true,turbo:2,gear:4,grip:55,lower:6,rim:2,wing:i===0?3:0,kit:true,right:true,rimPaint:'#ffffff',headColor:'#ffffff',neon:'#00ffff',under:true,owned:{wing3:true,wing1:true,rim2:true,turbo1:true,turbo2:true},cans:{},lightsOn:true})),cash:3999999,best:5120,jobs:88},
 'восемь машин':{index:0,series04:1,catalog05:1,irisRoad:1,lada39:1,garage06:[2,0,1,7],right05:0,cars:[0,1,2,3,4,5,6,7].map(i=>({color:'#00aa0'+i,studs:true,turbo:2,gear:4,grip:55,brakes:3,steering:1,lower:6,rim:2,wing:0,kit:true,right:true,rimPaint:'#ffffff',headColor:'#ffffff',neon:'#00ffff',under:true,owned:{rim2:true,turbo1:true,turbo2:true,brakes1:true,brakes2:true,brakes3:true,steering1:true},cans:{}})),cash:777777,best:99,jobs:5}
};
// Кроме Mark II, у которой всё проверено подробно: машины, у которых есть свои детали. По ним — дерево спереди и стена сзади.
const READY=CARS.filter(i=>i&&C.PARTS[i]),NAMES=['Mark II','Chaser','Silvia S13','ВАЗ-2107','Porsche 911','McLaren 720S','Supra Mk4','Maserati MC20'],BLOWS=i=>{const {hl,off}=bodies[i];return[{kind:'tree',r:.17,p:[.3,.5,off-hl],dir:[0,0,1],panel:-1,speed:60/3.6},{kind:'wall',r:.8,p:[0,.5,off+hl],dir:[0,0,-1],panel:-1,speed:55/3.6}]};
// Деньги, рекорды и купленное: то, что игрок боится потерять.
const wealth=()=>({cash:save.cash,best:save.best,jobs:save.jobs,garage:save.garage06,index:save.index,cars:save.cars.map(({damage,...c})=>c)});
const whole=()=>save.cars.every((c,i)=>{const d=damageOf(i);return !d.hits.length&&!d.lost.length&&Object.values(d.zones).every(v=>!v)});
const TREE=kmh=>({kind:'tree',r:.17,p:[.3,.5,-2.2],dir:[0,0,1],panel:-1,speed:kmh/3.6}),SIDE=kmh=>({kind:'wall',r:.8,p:[-.89,.5,-.2],dir:[1,0,0],panel:-1,speed:kmh/3.6});
// Что помнит машина и как от этого едет.
const memory=()=>{const c=carDamage();return{hits:c.hits,lost:c.lost,spare:c.spare,zones:c.zones,loose:Object.keys(carCrash.parts(c).loose),cracks:carCrash.parts(c).cracks,power:rideCar().tune,cap:rideCar().cap}};
// Самая глубокая вмятина, которую видно, обломки и надпись.
const seen=()=>{let bent=0;auto.root.traverseVisible(m=>{const g=m.geometry?.attributes;if(g?.rest&&g.wear)for(let i=0;i<g.rest.array.length;i+=3)bent=Math.max(bent,Math.hypot(...[0,1,2].map(e=>g.position.array[i+e]-g.rest.array[i+e])))});return{bent,root:auto.root.visible,debris:debris.items.length,notice:$('notice').textContent}};
// Что видно, пока вмятины из сохранения готовятся: был ли бокс пустым, через сколько секунд подмена, сколько в этот миг было от прошлого кадра.
const swap=async()=>{const from=performance.now(),tick=()=>new Promise(requestAnimationFrame);let empty=0;while(dents.waiting(auto)&&performance.now()-from<60000){if(!auto.root.visible)empty++;await tick()}
 const sec=(performance.now()-from)/1000,veil=veil11.isConnected?+getComputedStyle(veil11).opacity:0;for(let i=0;i<240&&veil11.isConnected;i++)await tick();return{empty,sec,veil,gone:!veil11.isConnected}};
async function saves(log){
 const ok=(...a)=>log.push(a);
 const all=CARS.length,olds=Object.entries(OLD).filter(([,o])=>o.cars.length<=all);
 await withGame({w:640,h:360,life:320,storage:{bok3:JSON.stringify(olds[0][1])}},async game=>{
  // Копии рядом ещё нет: её завела версия 0.73, а эти сохранения старше.
  const load=async o=>{await game.run(s=>{localStorage.removeItem('bok3copy');localStorage.bok3=s},JSON.stringify(o));await game.reload()};
  for(const [n,[name,o]] of olds.entries()){
   if(n)await load(o);const {cash,best,jobs,cars}=await game.run(wealth);
   ok(name+': деньги, машины и тюнинг на месте',cash===o.cash&&best===o.best&&jobs===o.jobs&&o.cars.every((c,i)=>['color','turbo','gear','grip','brakes','steering','lower','rim','kit'].every(k=>!(k in c)||cars[i][k]===c[k])&&Object.keys(c.owned||{}).every(k=>cars[i].owned[k]))&&cars.length===all,cash+' ₽, машин '+o.cars.length);
   ok(name+': все машины целые, повреждений в сохранении нет',await game.run(whole)&&await game.run(()=>{persist();return !localStorage.bok3.includes('"damage"')}))
  }
  // Поля, о которых расчёт аварии не знает, не его дело: они остаются как есть.
  await game.run(()=>{for(const c of save.cars)Object.assign(c,{brakes:2,steering:1,later:{any:[1,2]}})});
  // Ломаются деталь, стекло, колесо; докатка после R.
  const before=await game.run((a,b)=>{const c=carDamage();carCrash.hit(c,a);carCrash.hit(c,b);c.lost.push('wheelFL');carCrash.fitSpares(c);c.lost.push('wheelRR');carCrash.hit(damageOf(3),a);return null},TREE(70),SIDE(50));
  await game.wait(1.2);const was=await game.run(memory),rich=await game.run(wealth);
  ok('повреждения сохраняются сами, как только машина успокоилась',await game.run(()=>JSON.parse(localStorage.bok3).cars.filter(c=>c.damage).length===2));
  await game.reload();const first=await game.run(swap,{limit:90}),look=await game.run(seen),now=await game.run(memory);ok('после перезапуска вмятины, потерянные детали и докатка те же',same(was,now)&&now.hits.length===2&&now.lost.includes('bumperF')&&same(now.spare,['wheelFL']),now.lost.join(' '));
  ok('в меню бокс не пустует, целая плавно сменяется мятой',!first.empty&&first.veil>.9&&first.sec<60&&first.gone,'подмена через '+first.sec.toFixed(1)+' с');ok('мятая, без обломков и надписей',look.bent>.15&&look.root&&!look.debris&&!look.notice,'вмятина '+Math.round(look.bent*100)+' см');
  // Игрок не стал ждать в меню: подмена в гараже, когда он остановился, и сразу, если машины в кадре нет.
  for(const [name,turn] of [['смотрит на машину',0],['машина за спиной',Math.PI]]){
   await game.reload();await game.run('window.swap11='+swap+';0');const r=await game.run(async turn=>{active=true;gameMenu.close();walking=true;third13=false;walk.x=state.x-2.2;walk.z=state.z-5.4;heading=Math.atan2(-2.2,-5.4)+turn;return swap11()},turn,{limit:90}).catch(e=>({error:e.message}));
   ok('не ждал в меню, '+name+': '+(turn?'меняется незаметно':'плавно'),!r.error&&!r.empty&&(turn?r.veil===0:r.veil>.9)&&r.gone&&r.sec<60,r.error||'через '+r.sec.toFixed(1)+' с')
  }
  const quiet=await game.run(async()=>{active=true;gameMenu.close();walking=false;for(let i=0;i<12;i++)await new Promise(requestAnimationFrame);return{debris:debris.items.length,notice:$('notice').textContent}});ok('за рулём о старых поломках тоже молчит',!quiet.debris&&!/овреж|огнут|робит/.test(quiet.notice),quiet.notice);
  ok('новый удар после перезапуска даёт крошку стекла',await game.run(()=>new Promise(ok=>{const end=performance.now()+40000,f=()=>debris.models().every(m=>m.visible)?ok(true):performance.now()>end?ok(false):requestAnimationFrame(f);f()}),{limit:60}));
  ok('у каждой машины свои',await game.run(()=>damageOf(3).hits.length===1&&damageOf(1).hits.length===0));ok('деньги и тюнинг при этом прежние',same(rich,await game.run(wealth)));
  // Остальные машины со своими деталями помнят удары так же, как Mark II.
  for(const i of READY){
   await game.run((i,a,b)=>{if(!save.garage06.includes(i))save.garage06.push(i);changeBay05(i,true);const c=carDamage();carCrash.mend(c);carCrash.hit(c,a);carCrash.hit(c,b)},i,...BLOWS(i));await game.wait(1.2);const was=await game.run(memory);await game.reload();await game.run(swap,{limit:90});const look=await game.run(seen),now=await game.run(memory);
   ok(NAMES[i]+': после перезапуска вмятины и потерянные детали те же',same(was,now)&&now.hits.length===2&&now.lost.length>2&&look.bent>.15&&!look.debris,now.lost.join(' ')+', вмятина '+Math.round(look.bent*100)+' см');
   await game.run((i,own)=>{carCrash.mend(damageOf(i));changeBay05(0,true);save.garage06=own;persist()},i,rich.garage);await game.wait(1.2)
  }
  // Испорченное поле у каждой машины своё.
  const spoiled=JSON.parse(await game.run(()=>localStorage.bok3));spoiled.cars.forEach((c,i)=>c.damage=['мусор',{v:1},{v:1,zones:[9,9],hits:[[1]],lost:3},[],{v:99},-1,{v:1,zones:Array(10).fill(0),hits:[[1,1,1,0,0,1,'NaN',1,1,1,1,'tree']],lost:[],spare:[]}][i%7]);
  await load(spoiled);ok('испорченные повреждения: игра открылась, машины целые',await game.run(whole));ok('деньги, машины и тюнинг целы',same(rich,await game.run(wealth)));
  ok('следующее сохранение уже исправно',await game.run(()=>{persist();return !localStorage.bok3.includes('"damage"')}));
  ok('ошибок на странице нет',!game.errors.length,game.errors.slice(0,2).join(' | '))
 })
}
// Сохранения других версий. Старая считает машины лишними и начинает игру заново поверх bok3, поэтому у записи есть копия bok3copy.
async function versions(log){
 const ok=(...a)=>log.push(a);
 await withGame({w:640,h:360,life:280},async game=>{
  const both=()=>game.run(()=>[localStorage.bok3,localStorage.bok3copy].map(t=>JSON.parse(t))),put=async o=>{await game.run(o=>{addEventListener('pagehide',()=>{localStorage.removeItem('bok3old');localStorage.removeItem('bok3copy');for(const k in o)localStorage.setItem(k,o[k])})},o);await game.reload()};
  const now=()=>game.run(()=>({cash:save.cash,jobs:save.jobs,own:save.garage06,turbo:save.cars[0].turbo,wing:save.cars[0].wing,n:save.cars.length,more:later73?.cars.length||0,hurt:save.cars.map((_,i)=>carCrash.pack(damageOf(i)))})),rich=q=>q.cash===1234567&&q.jobs===17&&same(q.own,[2,0,1])&&q.turbo===2&&q.wing===1;
  const crash=list=>game.run(list=>{for(const i of list)for(let n=0;n<4;n++)carCrash.hit(damageOf(i),{t:n,id:'x'+n,kind:['tree','car','wall','post'][n],p:[n*.2-.3,.5,-2.2],dir:[0,0,1],r:.3,panel:-1,speed:16+n,time:1/120});persist()},list);
  const hurt=c=>c.filter(v=>v.damage).length;let last;
  for(const [name,text] of Object.entries(SAVES)){
   await put({bok3:text});const a=await now();ok('сохранение '+name+' открылось без потерь, машины целые',rich(a)&&a.n===TRUCK&&!a.hurt.some(v=>v),'машин было '+JSON.parse(text).cars.length);
   await crash([0,3]);const was=await now(),[q,copy]=await both();ok('  повреждения лежат и в bok3, и в копии',same(q,copy)&&hurt(q.cars)===2);
   await game.reload();ok('  после перезапуска те же',same(was,await now()));last=q
  }
  const was=await now();await put({bok3:SAVES['0.61'].replace('1234567','10000'),bok3copy:JSON.stringify(last)});
  ok('старая версия начала игру заново: всё вернулось вместе с повреждениями',same(was,await now()));ok('  а её запись отложена',await game.run(()=>JSON.parse(localStorage.bok3old).cash===10000));
  // Машина из будущей версии, с повреждениями, которых эта не понимает.
  const more={...last,cars:[...last.cars,{...last.cars[0],damage:{v:7,x:[1,2,3]}}],garage06:[...last.garage06,TRUCK]},text=JSON.stringify(more);await put({bok3:text,bok3copy:text});const a=await now();
  ok('девять машин: свои восемь прежние, девятая отложена',rich(a)&&a.n===TRUCK&&a.more===1&&same(a.hurt,was.hurt));
  await game.run(()=>{carCrash.mend(damageOf(0))});await crash([1]);const [q,copy]=await both();
  ok('  девятая на месте, её повреждения не тронуты',same(q,copy)&&same(q.cars[TRUCK],more.cars[TRUCK])&&q.garage06.includes(TRUCK));ok('  ремонт одной и удар другой записаны',!q.cars[0].damage&&!!q.cars[1].damage&&!!q.cars[3].damage);
  ok('ошибок на странице нет',!game.errors.length,game.errors.slice(0,2).join(' | '))
 })
}
// Ремонт: что у игрока в руках, рядом с чем он стоит и какие клавиши жмёт. Mark II в боксе 02, Жигули в боксе 01.
async function garage(log){
 const ok=(...a)=>log.push(a);
 await withGame({w:640,h:360,life:400},async game=>{
  await game.seat(0,{});await game.run(()=>{
   const tick=()=>new Promise(requestAnimationFrame);
   // Кого где поставить: у машины, у ноутбука, вдали от всего.
   window.go11=w=>{const p={car:[state.x-2.2,state.z-2.4],far:[-2,24.6],desk:[deskX+.2,deskZ-1.2],other:[parked05.position.x+1.6,parked05.position.z+2.6]}[w],q=w==='desk'?{x:deskX,z:deskZ}:w==='other'?parked05.position:state;walk.x=p[0];walk.z=p[1];heading=Math.atan2(p[0]-q.x,p[1]-q.z);pitch=-.2};
   window.bash11=(i=0)=>{const c=damageOf(i);for(const [p,dir,v] of [[[.3,.5,-2.2],[0,0,1],62],[[-.89,.5,-.3],[1,0,0],45]])carCrash.hit(c,{kind:'tree',r:.17,p,dir,panel:-1,speed:v/3.6});if(!c.lost.includes('wheelFL'))c.lost.push('wheelFL');carCrash.fitSpares(c)};
   window.skin11=()=>{let h=0;auto.root.traverse(m=>{if(m.isMesh&&m.visible)for(const k of ['position','wear','cave'])for(const v of m.geometry.attributes[k]?.array||[])h=h*31+Math.round(v*1e4)|0});return h};
   window.now11=()=>({cash:save.cash,hits:carDamage().hits.length,lost:carDamage().lost.length,fixing:!!fix11,k:fix11?fix11.k:0,hint:$('hint').textContent,color:cfg().color});
   // Новая сцена: битая машина, игрок рядом, деньги известны. Журнал — сколько раз менялся счёт.
   window.set11=async(cash,where='car')=>{held={};if(notebook)closePC05();if(save.index!==0)changeBay05(0,true);putAway05();carry=-1;jobActive=false;hoodOpen=false;carCrash.mend(carDamage());Object.assign(cfg(),{wing:3,kit:true,rim:3,color:'#1c5fb0'});rebuild();enterGarage();active=true;gameMenu.close();bash11();await tick();rebuild();save.cash=cash;persist();go11(where);for(let i=0;i<4;i++)await tick();
    window.spent11=[];let was=save.cash;const id=window.watch11=(window.watch11||0)+1,f=()=>{if(save.cash!==was)spent11.push(was-save.cash);was=save.cash;if(watch11===id)requestAnimationFrame(f)};f();return now11()};
   window.until11=(f,sec)=>new Promise(ok=>{const end=performance.now()+sec*1000,g=()=>f()||performance.now()>end?ok(!!f()):requestAnimationFrame(g);g()})
  });
  const keeps=()=>game.run(()=>JSON.stringify(carCrash.pack(damageOf(0)))),scene=(...a)=>game.run(a=>set11(...a),a),now=()=>game.run(()=>now11()),until=(code,sec=20)=>game.run('until11(()=>'+code+','+sec+')'),E=()=>game.hold('KeyE'),off=()=>game.hold(''),mess=a=>a.cash+' ₽, ударов '+a.hits+', деталей нет '+a.lost;
  // ---- Отпустил раньше
  const a=await scene(5000),price=await game.run(()=>carCrash.repair(carDamage()).price),text=new RegExp('Удерживай E.*'+String(price).replace(/(\d)(\d{3})$/,'$1.$2')+' ₽');
  ok('цена видна до ремонта и не больше 3 000 ₽',text.test(a.hint)&&price>0&&price<=3000,a.hint);
  const skin=await game.run(()=>skin11()),mem=await game.run(()=>JSON.stringify(carCrash.pack(carDamage())));
  await E();await until('fix11?.k>.45');const mid=await game.run(()=>({...now11(),skin:skin11()}));await off();await until('!fix11');const b=await game.run(()=>({...now11(),skin:skin11(),mem:JSON.stringify(carCrash.pack(carDamage())),saved:JSON.parse(localStorage.bok3).cash}));
  ok('вмятины выправляются на глазах',mid.fixing&&mid.skin!==skin&&/Ремонт.*%/.test(mid.hint),mid.hint);ok('отпустил раньше: ничего не списано, машина такая же помятая',b.cash===5000&&b.saved===5000&&b.mem===mem&&b.skin===skin,mess(b));
  // ---- До конца
  const from=await game.run(()=>performance.now());await E();await until('!fix11&&!carDamage().hits.length');const sec=await game.run(t=>(performance.now()-t)/1000,from);await game.wait(1);const c=await game.run(()=>({...now11(),spent:spent11,saved:JSON.parse(localStorage.bok3),own:auto.wheels.every(t=>!t.hub),whole:carCrash.pack(carDamage())===null,cap:rideCar().cap??null,wing:cfg().wing,kit:cfg().kit,rim:cfg().rim}));await off();
  ok('починил: 3 секунды и больше, списано один раз и ровно цена',sec>=3&&c.cash===5000-price&&same(c.spent,[price]),sec.toFixed(1)+' с, '+c.spent.join()+' ₽');ok('машина целая и на экране, и в сохранении',c.whole&&!c.saved.cars[0].damage&&c.saved.cash===c.cash);
  const fresh=await game.run(()=>{const d=carCrash.car(0);d.none=carDamage().none;return carCrash.limp(d)}),limp=await game.run(()=>carCrash.limp(carDamage()));ok('своё колесо и тюнинг вернулись, едет как новая',c.own&&c.wing===3&&c.kit&&c.rim===3&&same(fresh,limp));
  // ---- Не хватает денег
  const d=await scene(price-1);await E();await until('!fix11&&!carDamage().hits.length');await off();const d2=await now();ok('не хватает денег: ремонт бесплатный, и это видно заранее',/не хватает.*бесплатно/.test(d.hint)&&!d2.hits&&!d2.lost&&d2.cash===price-1,d.hint);
  // ---- Чем ещё занята E
  await scene(5000);await game.run(()=>{cfg().cans['color#ff0000']=1;inHand05={key:'color',val:'#ff0000',index:0,id:'color#ff0000'};showPackage05()});await E();await until("cfg().color==='#ff0000'");await game.wait(.7);const e=await now();await off();ok('с краской в руках E красит, битая машина остаётся битой',e.color==='#ff0000'&&e.hits===2&&e.cash===5000&&!e.fixing,mess(e));
  await E();await until('fix11?.k>.1');ok('после покраски новое нажатие E чинит',(await now()).fixing);await off();await until('!fix11');
  await scene(5000);await game.run(()=>{ready[9]=false;project=false;rebuild();carry=9;refreshBay();go11('car')});await E();await until('ready[9]');await game.wait(.7);const g=await now();await off();ok('с деталью в руках E ставит деталь, а не чинит',g.hits===2&&g.cash===5000&&!g.fixing&&await game.run(()=>garageComplete()&&project),mess(g));
  await scene(5000);await game.run(()=>{ready[9]=false;project=false;rebuild();refreshBay()});await E();await game.wait(.6);const h=await now();await off();ok('недособранную машину не чинят',!h.fixing&&h.cash===5000&&h.hits===2);await game.run(()=>{ready[9]=true;carry=-1;storeBuild();project=true;rebuild();refreshBay()});
  await scene(5000,'desk');const hint=(await now()).hint;await game.press('KeyE');await game.wait(.2);ok('у ноутбука E открывает ноутбук',await game.run(()=>!!notebook&&!fix11)&&/Ноутбук/.test(hint),hint);await game.run(()=>closePC05());
  await scene(5000,'far');await E();await game.wait(.5);const far=await now();await off();ok('вдали от машины E не чинит',!far.fixing&&!/Ремонт/.test(far.hint));
  for(const [key,name,is] of [['KeyF','F — сел в машину','!walking'],['Tab','Tab — другой бокс','save.index===3'],['Escape','Esc — меню','!active'],['KeyN','N — ноутбук','!!notebook']]){
   await scene(5000);const was=await keeps();await E();await until('fix11?.k>.2');await game.press(key);await until('!fix11',5);await game.wait(.4);const r=await game.run(is=>({...now11(),is:eval(is)}),is);await off();
   ok('посреди ремонта '+name+': ремонт брошен, деньги целы',r.is&&!r.fixing&&r.cash===5000&&await keeps()===was);await game.run(()=>{if(notebook)closePC05();active=true;gameMenu.close()})
  }
  // ---- ВАЗ в соседнем боксе: удар срывает железный бампер и бьёт фары, ремонт возвращает всё
  const iron=()=>game.run(()=>{const c=carDamage(),{loose}=carCrash.parts(c);return{bar:c.lost.includes('bumperF')||!!loose.bumperF,lamps:carCrash.lamps(c),price:carCrash.repair(c)?.price||0}});
  await scene(5000);await game.run(()=>{changeBay05(3);bash11(3);go11('car')});await game.wait(.3);const z=await now(),y=await iron();await E();await until('!fix11&&!carDamage().hits.length');await off();const z2=await now();ok('Жигули чинятся так же',/Удерживай E.*Ремонт/.test(z.hint)&&!z2.hits&&!z2.lost&&z2.cash<5000,mess(z2));
  const y2=await iron();ok('  бампер и фары на месте, списана ровно цена',y.bar&&!same(y.lamps,y2.lamps)&&!y2.bar&&same(y2.lamps,await game.run(()=>carCrash.lamps(carCrash.car(3))))&&y.price>0&&y.price<=3000&&z2.cash===5000-y.price,y.price+' ₽');
  // ---- Остальные машины со своими деталями
  for(const i of READY){
   await scene(5000);await game.run((i,l)=>{if(!save.garage06.includes(i))save.garage06.push(i);changeBay05(i);for(const h of l)carCrash.hit(carDamage(),h);go11('car')},i,BLOWS(i));await game.run(()=>until11(()=>dents.ready(auto)&&!dents.waiting(auto),60),{limit:70});await game.wait(.5);
   const was=await game.run(()=>skin11()),y=await now();await E();await until('fix11?.k>.45');const half=await game.run(()=>skin11());await until('!fix11&&!carDamage().hits.length');await off();await game.wait(.5);const y2=await now(),left=await game.run(seen);
   ok(NAMES[i]+': ремонт виден и возвращает целую машину',y.hits===2&&y.lost>2&&half!==was&&!y2.hits&&!y2.lost&&y2.cash<5000&&left.bent<.001,mess(y2))
  }
  // ---- Боксы
  await scene(5000);await game.run(()=>changeBay05(3));await game.run(()=>go11('other'));await game.wait(.3);const o=await now();await E();await game.wait(.5);const o2=await now();await off();ok('битая в соседнем боксе: игра зовёт нажать Tab, E чужого бокса не трогает',/Tab.*Mark II.*ремонт/.test(o.hint)&&!o2.fixing&&await game.run(()=>damageOf(0).hits.length===2),o.hint);
  await game.press('Tab');await game.run(()=>go11('car'));await game.wait(.3);ok('после Tab её можно чинить',/Удерживай E.*Ремонт/.test((await now()).hint));
  const hurt=await keeps();await game.run(()=>{save.garage06=save.garage06.filter(i=>i!==4);save.cash=9e5;choice05=4;purchase06()});await game.wait(.3);const p=await game.run(()=>({i:save.index,whole:!carDamage().hits.length,mem:JSON.stringify(JSON.parse(localStorage.bok3).cars[0].damage),hits:damageOf(0).hits.length}));ok('купил другую машину: она целая, битая осталась битой',p.i===4&&p.whole&&p.hits===2&&p.mem===hurt);
  // ---- Тюнинг битой машины
  await scene(5000);const wing=await game.run(()=>{const c=carDamage();c.lost.push('spoiler','lid');inHand05={key:'wing',val:1,index:0,id:'wing1'};showPackage05();return now11()});await game.wait(.2);await E();await game.wait(.8);const w=await game.run(()=>({...now11(),wing:cfg().wing,held:!!inHand05}));await off();ok('нет крышки багажника — спойлер ставить не на что, он остаётся в руках',w.wing===3&&w.held&&/крышк/i.test(w.hint),w.hint);
  await scene(5000);await game.run(()=>{carDamage().lost.push('spoiler');inHand05={key:'wing',val:1,index:0,id:'wing1'};showPackage05()});await E();await until('cfg().wing===1');await off();await game.wait(.2);ok('новый спойлер на битой машине стоит, остальное как было',await game.run(()=>!carDamage().lost.includes('spoiler')&&carDamage().hits.length===2));
  await scene(5000);await game.run(()=>{const c=JSON.stringify(carCrash.pack(carDamage()));cfg().kit=false;rebuild();cfg().lower=9;rebuild();window.kept=c===JSON.stringify(carCrash.pack(carDamage()))});ok('смена комплектации повреждений не стирает',await game.run(()=>kept));
  // ---- Забытые удары
  await scene(5000);const jump=await game.run(async()=>{
   const tick=()=>new Promise(requestAnimationFrame),c=carDamage(),T=(x,z,d)=>carCrash.hit(c,{kind:'tree',r:.15,p:[x,.5,z],dir:[d,0,0],panel:-1,speed:5.2}),skins=()=>{const o=[];auto.root.traverseVisible(m=>{const g=m.geometry?.attributes;if(g?.rest&&g.wear)o.push([g.rest.array,g.position.array.slice()])});return o};
   for(let i=0;i<70;i++)T(i%2?.89:-.89,-1.9+(i*7%40)/10,i%2?-1:1);rebuild();await tick();const full=c.hits.length;let far=0,forgot=0;
   for(let i=0;i<8;i++){const a=skins(),z=-1.9+i*.5,had=new Set(c.hits.map(h=>h.seed));T(-.89,z,1);forgot+=[...had].filter(q=>!c.hits.some(h=>h.seed===q)).length;for(let n=0;n<14;n++)await tick();
    for(const [q,[R,P]] of skins().entries())for(let v=0;v<R.length;v+=3)if(R[v]>0)far=Math.max(far,Math.hypot(P[v]-a[q][1][v],P[v+1]-a[q][1][v+1],P[v+2]-a[q][1][v+2]))}
   return{far,forgot,full,left:c.hits.length}});ok('старые мелкие удары забываются, а форма на глазах не прыгает',jump.forgot>=5&&jump.left<=65&&jump.far<.01,'забыто '+jump.forgot+', другой борт сдвинулся на '+(jump.far*1000).toFixed(1)+' мм');
  // ---- Чужие машины
  await scene(5000);
  await game.run(()=>{truckMode=true;carCrash.hit(carDamage(),{kind:'tree',r:.17,p:[0,.8,-3],dir:[0,0,1],panel:-1,speed:20});persist();window.cargo=truckDamage.hits.length;truckMode=false});ok('грузовик в сохранение не попадает',await game.run(()=>cargo===1&&JSON.parse(localStorage.bok3).cars.filter(c=>c.damage).length===1));
  const night=await game.run(()=>{const mine=JSON.stringify(save.cars);walking=true;jobActive=false;project=true;carry=-1;walk.set(mcX+.78,1.6,mcZ-1.69);start44();if(!night44)return 'не началась';night44.stage=1;const {x,z}=night44.target.root.position;walk.x=x+1;walk.z=z+1;take44(night44);carCrash.hit(carDamage(),{kind:'tree',r:.17,p:[.3,.5,-2.2],dir:[0,0,1],panel:-1,speed:20});persist();
   const q=JSON.parse(localStorage.bok3),r=carDamage().hits.length===1&&q.index===0&&!q.cars[1].damage&&JSON.stringify(q.cars)===mine;finish44(night44,false);return r&&!carCrash.pack(damageOf(1))&&carDamage().hits.length===2});ok('чужой Chaser из «Тихого рейса» в сохранение не попадает',night===true,night);
  // Одни и те же удары по своей машине и по чужой. Сравниваются листы кузова: мотор проекта есть только у своей.
  const twins=await game.run(async()=>{
   const tick=async n=>{while(n--)await new Promise(requestAnimationFrame)},metal=()=>{const o=[];auto.body.traverse(m=>{if(m.userData.common&&!m.userData.part&&m.name==='paint')o.push(...m.geometry.attributes.position.array)});return o};
   const beat=async()=>{const from=performance.now();while(!dents.ready(auto)&&performance.now()-from<60000)await tick(1);const sec=(performance.now()-from)/1000;for(const [p,dir,v] of [[[.1,.5,-2.17],[0,0,1],70],[[-.89,.5,-.3],[1,0,0],45],[[.1,.5,2.49],[0,0,-1],55]])carCrash.hit(carDamage(),{kind:'tree',r:.17,p,dir,panel:-1,speed:v/3.6});await tick(60);return{sec,X:metal(),lost:[...carDamage().lost],loose:Object.keys(carCrash.parts(carDamage()).loose)}};
   const mine=JSON.stringify(save.cars[1]);save.garage06.push(1);changeBay05(1,true);Object.assign(cfg(),fresh(1));rebuild();carCrash.mend(carDamage());const own=await beat();carCrash.mend(carDamage());changeBay05(0,true);save.garage06=save.garage06.filter(k=>k!==1);save.cars[1]=JSON.parse(mine);persist();
   walking=true;jobActive=false;project=true;carry=-1;walk.set(mcX+.78,1.6,mcZ-1.69);start44();night44.stage=1;const {x,z}=night44.target.root.position;walk.x=x+1;walk.z=z+1;take44(night44);
   const other=await beat();persist();const q=JSON.parse(localStorage.bok3);finish44(night44,false);let far=0;for(let k=0;k<own.X.length;k++)far=Math.max(far,Math.abs(own.X[k]-other.X[k]));
   return{far,n:own.X.length,m:other.X.length,lost:own.lost,same:JSON.stringify([own.lost,own.loose])===JSON.stringify([other.lost,other.loose]),clean:!q.cars[1].damage&&!carCrash.pack(damageOf(1)),sec:other.sec}
  },{limit:150});ok('чужой Chaser мнётся и теряет детали так же, как свой',twins.n>9000&&twins.n===twins.m&&twins.far===0&&twins.same&&twins.lost.includes('bumperF')&&twins.lost.includes('bumperR'),'точек '+twins.n/3+', разошлись на '+(twins.far*1000).toFixed(1)+' мм; '+twins.lost.join(' '));
  ok('  и после рейса своя остаётся целой',twins.clean);
  ok('ошибок на странице нет',!game.errors.length,game.errors.slice(0,2).join(' | '))
 })
}
const part=async(title,f)=>{const log=[];try{await f(log)}catch(e){log.push([title+' — прервано',false,e.message])}return[title,log]};
for(const [title,log] of await Promise.all([part('Сохранения в настоящей игре',saves),part('Ремонт в гараже',garage)]).then(async r=>[...r,await part('Сохранения других версий',versions)])){console.log('\n'+title);for(const a of log)ok(...a)}
console.log('');console.log(bad?'Не прошло: '+bad:'Всё в порядке');process.exit(bad?1:0);

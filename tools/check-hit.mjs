// Удар в настоящей игре, в скрытом окне: node tools/check-hit.mjs. Занимает около минуты, нужны Edge и Windows.
// Сам расчёт проверяет check-crash.mjs. Здесь — что игра отдаёт ему всё твёрдое и показывает то, что он посчитал.
// «Сцена аварии» выключена: смотрим на сам удар обычной камерой. Со сценой — check-scene.mjs и check-keys.mjs.
import {withGame} from './game.mjs';
let bad=0;const ok=(name,good,text='')=>{if(!good)bad++;console.log((good?'  да  ':'  НЕТ ')+name.padEnd(58)+' '+text);return good};

// Всё твёрдое карты одной строкой на предмет.
const solids=()=>{const all=new Set([...obstacles,...village.walls,...[...hardGrid.values()].flatMap(s=>[...s])]);return[...all].map(o=>({id:o.id,kind:o.kind,top:o.top,r:o.r,hw:o.hw,x:+o.x.toFixed(2),z:+o.z.toFixed(2)}))};
// Настоящее дерево, к которому можно разогнаться с юга: вокруг и по дороге к нему ничего твёрдого, снег ровный.
const lonely=()=>{
 for(const t of new Set([...hardGrid.values()].flatMap(s=>[...s]))){
  if(t.kind!=='tree'||t.r<.12||t.r>.25)continue;let free=true;
  for(let d=-6;d<26&&free;d+=1.5)for(const s of [-2,0,2])if(Math.abs(terrain46(t.x+s,t.z+d))>.35||solidsNear(t.x+s,t.z+d,3).some(o=>o.id!==t.id))free=false;
  if(free)return{x:t.x,z:t.z,r:t.r,id:t.id}
 }
};
// Едет sec секунд и на каждом кадре записывает, что видно на экране и что решил расчёт. speed — тронуться вместе с записью.
// Время — игры: её кадр не длиннее 0,06 с, и на занятом компьютере по часам машина доезжала до дерева к концу записи.
const record=(sec,speed)=>new Promise(done=>{
 if(speed)state.v=speed;
 let t=0,was;const log=[],front=V(),rear=V();window.told??=[];told.length=0;
 const look=now=>{
  t+=Math.min(.06,(now-(was??now))/1000);was=now;
  auto.root.updateMatrixWorld();front.set(0,.1,-2).applyMatrix4(auto.root.matrixWorld);rear.set(0,.1,2).applyMatrix4(auto.root.matrixWorld);
  log.push({t,x:state.x,z:state.z,yaw:state.yaw,v:state.v,run:!!moves.run,lying:moves.lying,nose:front.y-.1,tail:rear.y-.1,at:auto.root.position.x-state.x,sway:moves.sway.p,chain,snowH,wheels:auto.wheels.map(w=>w.mount.position.y),cam:cam.quaternion.toArray(),pose:auto.root.quaternion.toArray()});
  if(t<sec)requestAnimationFrame(look);else done({log,zones:carDamage().zones})
 };
 requestAnimationFrame(look)
});

let first;
await withGame({w:960,h:540,storage:{bokScene:'0'}},async game=>{
 console.log('Твёрдое');
 const all=await game.run(solids),count={};for(const o of all)count[o.kind]=(count[o.kind]||0)+1;first=all;
 ok('у всего есть вид, высота, размер и свой номер',all.every(o=>o.id>0&&o.top>.2&&(o.r>.03||o.hw>.03)&&/^(tree|post|wall|snow|car)$/.test(o.kind))&&new Set(all.map(o=>o.id)).size===all.length,Object.entries(count).map(([k,n])=>k+' '+n).join(', '));
 const near=await game.run(()=>solidsNear(mcX,mcZ+3).map(o=>[o.id,o.kind,o.top]));
 ok('ларёк и машина торговца тоже с номерами',near.some(o=>o[0]===-1)&&near.some(o=>o[0]===-2&&o[1]==='car'),JSON.stringify(near));

 console.log('\nВ дерево на 90 км/ч');
 const tree=await game.run(lonely);ok('нашлось дерево',!!tree,JSON.stringify(tree));
 const crash=async(i,kmh,sec=3,more={})=>{await game.seat(i,{x:tree.x,z:tree.z+9,yaw:0,speed:0,...more});await game.run(()=>{chain=50;grace=9;moves.sway.p=0});return game.run(record,sec,kmh/3.6,{limit:30})};
 {
  const {log,zones}=await crash(0,90),hit=log.findIndex(q=>q.run),free=log.findIndex((q,i)=>i>hit&&!q.run),tail=Math.max(...log.map(q=>q.tail-q.snowH*0)),end=log.at(-1),base=log[0].tail;
  ok('корма поднимается и падает обратно',tail-base>.4&&tail-base<.85&&Math.abs(end.tail-base)<.2,'на '+Math.round((tail-base)*100)+' см, в конце '+Math.round((end.tail-base)*100)+' см');
  ok('руль возвращается сам',hit>0&&free>hit&&log[free].t-log[hit].t<1.6,'через '+(log[free]?.t-log[hit]?.t).toFixed(2)+' с');
  ok('машина на экране там, где в расчёте',log.every(q=>Math.abs(q.at)<.02));
  ok('повреждения записаны, серия сгорела',zones.front===4&&end.chain===0,JSON.stringify(zones));
  ok('не насквозь',Math.min(...log.map(q=>q.z))>tree.z+1.2,(Math.min(...log.map(q=>q.z))-tree.z).toFixed(2)+' м до центра машины');
  ok('колёса ходят на подвеске',Math.max(...log.map(q=>Math.max(...q.wheels)))-Math.min(...log.map(q=>Math.min(...q.wheels)))>.05);
  // Поза не дёргается там, где расчёт сменился: ни на входе, ни на выходе.
  const jump=[hit,free].map(k=>Math.abs((log[k].nose-log[k].tail)-(log[k-1].nose-log[k-1].tail)));
  ok('на выходе из удара машина не прыгает',jump[1]<.08,jump.map(d=>Math.round(d*100)+' см').join(', '))
 }
 console.log('\nВсе легковые в дерево на 60 км/ч');
 for(let i=0,all=await game.run(()=>models.length);i<all;i++){
  const {log,zones}=await crash(i,60,1.8),name=await game.run(i=>models[i],i),z=Math.min(...log.map(q=>q.z));
  ok(name,zones.front>=3&&z>tree.z+1&&log.at(-1).chain===0&&!log.at(-1).run,'ступень '+zones.front+', корма вверх на '+Math.round((Math.max(...log.map(q=>q.tail))-log[0].tail)*100)+' см')
 }

 console.log('\nВскользь, R и вид из салона');
 {
  // Длинная стена дома: вдоль неё едут под 5°.
  const from=await game.run(()=>{
   for(const b of buildings08)if(!b.store&&b.w>18)for(const s of [-1,1]){
    const z=b.z+s*(b.d/2+1.3);let free=true;
    for(let x=b.x-b.w/2;x<b.x+b.w/2+4&&free;x++)if(Math.abs(terrain46(x,z))>.35||solidsNear(x,z,1.5).some(o=>o.x!==b.x||o.z!==b.z))free=false;
    if(free)return{x:b.x-b.w/2+2,z,yaw:-Math.PI/2+s*.09}
   }
  });
  await game.seat(0,{...from,speed:60/3.6});await game.run(()=>{chain=50;grace=9});
  const {log,zones}=await game.run(record,.9,{limit:30});
  ok('вскользь: руль у игрока, серия цела',from&&zones.left+zones.right>=0&&log.every(q=>!q.run)&&log.at(-1).chain>=50&&log.at(-1).v>12,'скорость '+(log.at(-1).v*3.6).toFixed(0)+' км/ч, серия '+Math.round(log.at(-1).chain)+', '+JSON.stringify(zones))
 }
 {
  await game.seat(0,{x:tree.x,z:tree.z+6,yaw:0,speed:25});await game.wait(.35);const was=await game.run(()=>!!moves.run);await game.press('KeyR');await game.wait(.3);
  const at=await game.run(()=>({run:!!moves.run,tilt:Math.abs(auto.root.quaternion.x)+Math.abs(auto.root.quaternion.z),lying:moves.lying}));
  ok('R посреди удара ставит машину на дорогу',was&&!at.run&&!at.lying&&at.tilt<.05,'наклон '+at.tilt.toFixed(3))
 }
 {
  // На борту лежит: выйти из этого положения помогает R.
  await game.seat(0,{x:tree.x+7,z:tree.z,yaw:0,speed:0});await game.run(()=>{Object.assign(state,{v:0,side:-38})});const {log}=await game.run(record,5,{limit:30});
  const lying=log.at(-1).lying;await game.press('KeyR');await game.wait(.3);const end=await game.run(()=>({run:!!moves.run,up:Math.abs(auto.root.quaternion.z)}));
  ok('после R машина на колёсах',!end.run&&end.up<.05,lying?'до этого лежала':'до этого стояла')
 }
 {
  const seen=[];for(const i of [0,2]){
   await game.seat(i,{x:tree.x,z:tree.z+9,yaw:0,speed:0});await game.run(()=>{view=1});await game.wait(.2);
   // Едет с начала записи: иначе на занятом компьютере удар кончается раньше первого кадра.
   const {log}=await game.run(record,2,25,{limit:30}),tilt=log.map(q=>2*Math.asin(Math.min(1,Math.abs(q.cam[0]))));seen.push((Math.max(...tilt)-tilt[0])*57.3);
   await game.run(()=>{view=0})
  }
  ok('в салоне камера клюёт вместе с машиной',seen.every(a=>Math.abs(a)>5),seen.map(a=>a.toFixed(0)+'°').join(', '))
 }
 {
  await game.seat(0,{x:tree.x,z:tree.z+6,yaw:0,speed:25});await game.wait(.35);const was=await game.run(()=>!!moves.run);await game.press('KeyH');await game.wait(.4);
  const at=await game.run(()=>({run:!!moves.run,tilt:Math.abs(auto.root.quaternion.x)+Math.abs(auto.root.quaternion.z),bay:inBay()}));
  ok('в гараж посреди удара: машина стоит ровно',was&&!at.run&&at.bay&&at.tilt<.05,'наклон '+at.tilt.toFixed(3))
 }
 {
  await game.seat('truck',{x:tree.x,z:tree.z+14,yaw:0,speed:14});const hit=await game.run(()=>new Promise(done=>{const from=performance.now(),f=()=>moves.run||performance.now()-from>6000?done(!!moves.run):requestAnimationFrame(f);f()}));await game.wait(3);
  const at=await game.run(t=>({truck:truckMode,v:Math.hypot(state.v,state.side),far:Math.hypot(state.x-t.x,state.z-t.z),fine:Number.isFinite(state.x+state.z+state.yaw)}),tree);
  ok('грузовик в дерево: остановился, не насквозь',hit&&at.truck&&at.fine&&at.v<4&&at.far>3,at.far.toFixed(1)+' м до дерева, '+(at.v*3.6).toFixed(0)+' км/ч')
 }
 ok('ошибок страницы нет',!game.errors.length,game.errors.join(' | '))
});
// Другой игрок с другим сохранением: номера те же.
await withGame({w:640,h:360,built:false},async game=>{
 const all=await game.run(solids),key=l=>JSON.stringify(l.map(o=>[o.id,o.kind,o.x,o.z]).sort((a,b)=>a[0]-b[0]));
 console.log('\nДругой игрок');ok('номера предметов те же',key(all)===key(first),all.length+' предметов')
});
console.log(bad?'\nНе прошло: '+bad:'\nВсё в порядке');process.exit(bad?1:0);

// Ломкий мир в настоящей игре, в скрытом окне: node tools/check-knock.mjs. Занимает около минуты, нужны Edge и Windows.
// Сам расчёт — кто сбит, куда упал и сколько это отняло — проверяет check-fragile.mjs. Здесь — что игра его слушается:
// сбитое исчезает из твёрдого и с карты, лежит на снегу, возвращается на то же место, а у другого игрока номера те же.
import {withGame} from './game.mjs';
let bad=0;const ok=(name,good,text='')=>{if(!good)bad++;console.log((good?'  да  ':'  НЕТ ')+name.padEnd(62)+' '+text);return good};

// Все ломкие предметы: номер, вид, место и сколько у предмета кусков картинки.
const list=()=>[...fragile20.items].map(([id,o])=>[id,o.kind,+o.x.toFixed(3),+o.z.toFixed(3),o.pieces.length]).sort((a,b)=>a[0]-b[0]);
// Предмет вида kind, к которому можно разогнаться: дорога ровная и на ней нет ничего, кроме такой же мелочи. skip — сколько таких пропустить.
const open=(kind,skip=0)=>{
 for(const o of fragile20.items.values()){
  if(o.kind!==kind||fragile20.down.has(o.solid.id))continue;
  for(let k=0;k<32;k++){
   // Можно задеть и краем капота: урны стоят у самых стен.
   for(const w of [0,.65,-.65]){
   const yaw=k*Math.PI/16,s=Math.sin(yaw),c=Math.cos(yaw),X=o.x+c*w,Z=o.z-s*w;let free=true;
   for(let d=-4;d<=9&&free;d+=.7)if(solidsNear(X+s*d,Z+c*d,1.15).some(b=>!b.breaks)||isShopPoint(X+s*d,Z+c*d)||Math.abs(terrain46(X+s*d,Z+c*d)-terrain46(o.x,o.z))>.3)free=false;
   if(free&&!skip--)return{id:o.solid.id,x:X+s*6.5,z:Z+c*6.5,yaw}
   }
  }
 }
};
// Что игра знает о предмете прямо сейчас. at — вершины его кусков, low и away — нижняя точка над снегом и расстояние от своего места.
const look=id=>{
 const o=fragile20.items.get(id),at=[],v=V();let low=1e9,X=0,Z=0,n=0;
 for(const {mesh,from=0,count=mesh.geometry.attributes.position.count} of o.pieces){
  const p=mesh.geometry.attributes.position;mesh.updateWorldMatrix(true,false);
  for(let i=from;i<from+count;i++){v.fromBufferAttribute(p,i).applyMatrix4(mesh.matrixWorld);at.push(v.x,v.y,v.z);low=Math.min(low,v.y-village.surface(v.x,v.z));X+=v.x;Z+=v.z;n++}
 }
 const has=l=>l.includes(o.solid);
 return{at,low,away:Math.hypot(X/n-o.x,Z/n-o.z),firm:has(solidsNear(o.x,o.z)),map:has(obstacles)||has(village.walls),blocks:collision(o.x,o.z,.3),down:fragile20.down.get(id)||null}
};
// Держит скорость до удара, потом отпускает и записывает sec секунд.
const run=(id,sec)=>new Promise(done=>{
 const from=performance.now(),heard=state.hitAt||0,log=[];
 const step=()=>{log.push({v:Math.hypot(state.v,state.side),chain,run:!!moves.run,down:fragile20.down.has(id)});if(performance.now()-from<sec*1000)requestAnimationFrame(step);else done({log,chain,heard:(state.hitAt||0)>heard,speed:state.hitSpeed||0})};
 requestAnimationFrame(step)
});
const same=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]);

let first,record,lies;
await withGame({w:960,h:540},async game=>{
 await game.run('mskHour=()=>12');
 console.log('Предметы');
 first=await game.run(list);const n={};for(const o of first)n[o[1]]=(n[o[1]]||0)+1;
 ok('есть все виды, у каждого предмета есть картинка',['marker','cone','bin','tyre','sign'].every(k=>n[k]>0)&&first.every(o=>o[4]>0),JSON.stringify(n));
 ok('номера свои у каждого, все предметы твёрдые',await game.run(()=>[...fragile20.items].every(([id,o])=>o.solid.id===id&&id>0&&solidsNear(o.x,o.z).includes(o.solid))));

 // Прослушка: сколько скорости отнял удар по расчёту, который ведёт саму игру.
 await game.run(()=>{const o=fragile20.knock;window.took=[];fragile20.knock=(h,...a)=>{took.push([h.id,h.speed*3.6]);return o(h,...a)}});
 const knocked=[];
 for(const [kind,name,most] of [['marker','Столбик',1],['cone','Конус',1],['bin','Урна',1],['sign','Знак',5]]){
  console.log('\n'+name+' на 60 км/ч');
  const to=await game.run(open,kind);if(!ok('нашёлся подъезд',!!to))continue;
  const was=await game.run(look,to.id);
  await game.seat(0,{x:to.x,z:to.z,yaw:to.yaw,speed:60/3.6});await game.run(()=>{chain=50;grace=9});
  const r=await game.run(run,to.id,1.2),took=await game.run(id=>took.filter(t=>t[0]===id),to.id),now=await game.run(look,to.id),i=r.log.findIndex(q=>q.down);
  ok('сбит с первого касания',took.length===1&&i>0);
  ok('отнимает '+(kind==='sign'?'2–5':'не больше 1')+' км/ч',took[0]?.[1]<=most&&took[0][1]>=(kind==='sign'?2:0),took[0]?.[1].toFixed(2)+' км/ч, скорость в кадре удара '+(r.log[i-1]?.v*3.6).toFixed(0)+' → '+(r.log[i]?.v*3.6).toFixed(0));
  ok('серия заноса цела, машину не закрутило в аварию',r.chain>=50&&r.log.every(q=>!q.run),'серия '+Math.round(r.chain));
  ok('слышно, но тихо',r.heard&&r.speed<1.6,r.speed.toFixed(2)+' м/с');
  ok('пропал из твёрдого и с карты, пройти можно',was.firm&&!now.firm&&!now.map&&!now.blocks);
  await game.wait(1.5);const end=await game.run(look,to.id);
  ok('лежит на снегу в стороне',Math.abs(end.low)<.06&&end.away>2&&!same(end.at,was.at),'в '+end.away.toFixed(1)+' м, низ '+(end.low*100).toFixed(1)+' см от снега');
  knocked.push({...to,was:was.at,end})
 }
 record=knocked[0]?.end.down;lies=knocked[0]?.end.at;

 console.log('\nВозврат');
 {
  const ids=knocked.map(k=>k.id),back=()=>game.run(ids=>ids.map(id=>!fragile20.down.has(id)),ids),age=ms=>game.run((ids,ms)=>{for(const id of ids){const r=fragile20.down.get(id);if(r)r.at=performance.now()-ms}},ids,ms);
  // Машина ждёт в пустом месте далеко от всего сбитого.
  await game.run(ks=>{for(const o of trees)if(ks.every(k=>Math.hypot(k.x-o.x,k.z-o.z)>420)&&!solidsNear(o.x+6,o.z,3).length){window.lone={x:o.x+6,z:o.z};break}},knocked);const lone=await game.run(()=>window.lone);
  await game.seat(0,{...lone,yaw:0});await age(290000);await game.wait(1.5);
  ok('раньше пяти минут не встаёт',(await back()).every(b=>!b));
  const k=knocked[0];await game.seat(0,{x:k.x,z:k.z,yaw:k.yaw});await game.wait(.3);await age(301000);await game.wait(1.5);
  ok('на глазах не встаёт',!(await back())[0]);
  await game.seat(0,{...lone,yaw:0});await game.wait(1.5);
  const now=[];for(const k of knocked)now.push(await game.run(look,k.id));
  ok('без зрителей встаёт на то же место, вершина в вершину',now.every((q,i)=>!q.down&&same(q.at,knocked[i].was)));
  ok('и снова твёрдый',now.every(q=>q.firm));
  await game.seat(0,{x:k.x,z:k.z,yaw:k.yaw,speed:60/3.6});await game.run(run,k.id,1);ok('и его снова можно сбить',await game.run(id=>fragile20.down.has(id),k.id))
 }

 console.log('\nДальние тени');
 {
  const to=await game.run(open,'cone',3);await game.seat(0,{x:to.x,z:to.z,yaw:to.yaw});await game.wait(3);
  const map=()=>game.run(()=>[far.U.farShade.value?.uuid,far.U.farSpot.value.w]);
  const a=await map();await game.wait(1.5);const b=await map();
  await game.run(id=>fragile20.put({id,at:performance.now(),dir:0,way:4,v:9,bend:0}),to.id);await game.wait(3);const c=await map();
  if(a[1])ok('карта теней перерисована из-за сбитого, а просто так — нет',a[0]===b[0]&&b[0]!==c[0]);else ok('сейчас теней на снегу нет, проверить нечего',true)
 }

 {
  // Дерево рисуется своим кодом, кусков в сетках у него нет, но тень от него тоже должна смениться.
  const map=()=>game.run(()=>[far.U.farShade.value?.uuid,far.U.farSpot.value.w]),a=await map();
  await game.run(()=>{const o=[...fragile20.items.values()].find(o=>o.kind==='marker'&&!fragile20.down.has(o.solid.id));window.kept=[o,o.pieces];o.pieces=[];fragile20.put({id:o.solid.id,at:performance.now(),dir:0,way:4,v:9,bend:0})});
  await game.wait(3);const b=await map();await game.run(()=>{kept[0].pieces=kept[1]});ok('и из-за предмета, который рисует свой код',!a[1]||a[0]!==b[0])
 }

 console.log('\nПерезапуск');
 await game.reload();ok('всё снова целое',await game.run(()=>fragile20.down.size===0&&[...fragile20.items.values()].every(o=>solidsNear(o.x,o.z).includes(o.solid))));
 ok('ошибок страницы нет',!game.errors.length,game.errors.join(' | '))
});
// Другой игрок с другим сохранением.
await withGame({w:640,h:360,built:false},async game=>{
 console.log('\nДругой игрок');
 const all=await game.run(list);ok('номера и места предметов те же',JSON.stringify(all)===JSON.stringify(first),all.length+' предметов');
 await game.run(r=>{fragile20.put({...r,at:performance.now()-5000})},record);await game.wait(.3);const q=await game.run(look,record.id);
 // Высота своя: снег примят там, где ездил этот игрок.
 ok('по записи предмет лежит точно так же',q.at.every((x,i)=>Math.abs(x-lies[i])<(i%3===1?.12:.002))&&Math.abs(q.low)<.06&&!q.firm);
 ok('ошибок страницы нет',!game.errors.length,game.errors.join(' | '))
});
console.log(bad?'\nНе прошло: '+bad:'\nВсё в порядке');process.exit(bad?1:0);

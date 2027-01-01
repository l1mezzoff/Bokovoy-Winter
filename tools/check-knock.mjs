// Ломкий мир в настоящей игре, в скрытом окне: node tools/check-knock.mjs. Занимает полторы-две минуты, нужны Edge и Windows.
// Сам расчёт — кто сбит, куда упал и сколько это отняло — проверяет check-fragile.mjs. Здесь — что игра его слушается:
// сбитое исчезает из твёрдого и с карты, лежит на снегу, возвращается на то же место, а у другого игрока номера те же.
import {withGame} from './game.mjs';
let bad=0;const ok=(name,good,text='')=>{if(!good)bad++;console.log((good?'  да  ':'  НЕТ ')+name.padEnd(62)+' '+text);return good};

// Все ломкие предметы: номер, вид, место и сколько у предмета кусков картинки. Деревья рисует свой код, их проверяет check-trees.mjs.
const list=()=>[...fragile20.items].map(([id,o])=>[id,o.kind,+o.x.toFixed(3),+o.z.toFixed(3),o.pieces.length||+o.kind.startsWith('tree')]).sort((a,b)=>a[0]-b[0]);
// Предмет вида kind, к которому можно разогнаться: дорога ровная и на ней нет ничего, кроме такой же мелочи. skip — сколько таких пропустить.
const open=(kind,skip=0)=>{
 for(const o of fragile20.items.values()){
  if(o.kind!==kind||fragile20.down.has(o.solid.id))continue;
  for(let k=0;k<32;k++){
   // Можно задеть и краем капота: урны стоят у самых стен.
   for(const w of [0,.65,-.65]){
   const yaw=k*Math.PI/16,s=Math.sin(yaw),c=Math.cos(yaw),X=o.x+c*w,Z=o.z-s*w;let free=true;
   for(let d=-4;d<=9&&free;d+=.7)if(solidsNear(X+s*d,Z+c*d,1.15).some(b=>!b.breaks||b.kind==='tree')||isShopPoint(X+s*d,Z+c*d)||Math.abs(terrain46(X+s*d,Z+c*d)-terrain46(o.x,o.z))>.3)free=false;
   // Там, где машина стоит до разгона, нет и мелочи: иначе она трогается со столбиком внутри кузова.
   for(let d=4;d<=9&&free;d+=.5)if(solidsNear(X+s*d,Z+c*d,1.15).some(b=>b!==o.solid))free=false;
   if(free&&!skip--)return{id:o.solid.id,x:X+s*6.5,z:Z+c*6.5,yaw}
   }
  }
 }
};
// Что игра знает о предмете прямо сейчас. at — вершины его кусков, low и away — нижняя точка над снегом и расстояние от своего места.
// Снег — средняя высота под предметом: лежит он ровно, а бугры под ним до 10 см, и на каком он окажется, зависит от номера предмета.
const look=id=>{
 const o=fragile20.items.get(id),at=[],v=V();let low=1e9,snow=0,X=0,Z=0,n=0;
 for(const {mesh,from=0,count=mesh.geometry.attributes.position.count} of o.pieces){
  const p=mesh.geometry.attributes.position;mesh.updateWorldMatrix(true,false);
  for(let i=from;i<from+count;i++){v.fromBufferAttribute(p,i).applyMatrix4(mesh.matrixWorld);at.push(v.x,v.y,v.z);low=Math.min(low,v.y);snow+=village.surface(v.x,v.z);X+=v.x;Z+=v.z;n++}
 }
 const has=l=>l.includes(o.solid);
 return{at,low:low-snow/n,away:Math.hypot(X/n-o.x,Z/n-o.z),firm:has(solidsNear(o.x,o.z)),map:has(obstacles)||has(village.walls),blocks:collision(o.x,o.z,.3),down:fragile20.down.get(id)||null}
};
// Записывает sec секунд езды. Долгий кадр игра считает за 0,06 с, поэтому и здесь он не длиннее.
// at — откуда и с какой скоростью v машина трогается вместе с записью: на занятом компьютере она успевает сбить предмет раньше
// записи, а стоя на обочине — сползти в сторону.
const run=(id,sec,at)=>new Promise(done=>{
 if(at){Object.assign(state,at,{side:0,spin:0});calm03();settle46()}
 const heard=crashSound.heard.at(-1),log=[];let last,t=0;
 const step=now=>{t+=Math.min(.06,(now-(last??now))/1000);last=now;log.push({v:Math.hypot(state.v,state.side),chain,run:!!moves.run,stage:moves.stage,down:fragile20.down.has(id)});if(t<sec)requestAnimationFrame(step);else done({log,chain,heard:crashSound.heard.slice(crashSound.heard.indexOf(heard)+1).map(q=>[q.name,q.db])})};
 requestAnimationFrame(step)
});
// Заборы и дворы. Предмет с ровным подъездом в восемь метров и пустотой за ним. tilt — стоит наискось: щит от заносов.
const way=(kind,tilt)=>{
 let best=null;
 for(const o of fragile20.items.values()){
  if(o.kind!==kind||fragile20.down.has(o.solid.id)||!!o.solid.yaw!==!!tilt&&kind==='fence')continue;const own=q=>q===o.solid||o.solid.row&&q.row===o.solid.row;
  for(let k=0;k<16;k++){
   const yaw=k*Math.PI/8,s=Math.sin(yaw),c=Math.cos(yaw);let past=0;
   for(let d=9;d>=-14;d-=.7){const X=o.x+s*d,Z=o.z+c*d;if(solidsNear(X,Z,1.4).some(q=>!own(q))||isShopPoint(X,Z)||Math.abs(terrain46(X,Z)-terrain46(o.x,o.z))>(tilt?1.2:.2)){if(d>1.5)past=-1;break}past=-d}
   // Длинное бьём поперёк.
   if(o.solid.hw&&past>0){const n=o.solid.hw>o.solid.hl?0:Math.PI/2;past*=Math.abs(Math.cos(yaw-(o.solid.yaw||0)-n))>.9?1:.3}
   if(past>(best?.past||0))best={id:o.solid.id,x:o.x+s*8,z:o.z+c*8,yaw,past}
  }
 }
 return best
};
// Части предмета: на какой высоте над снегом нижняя точка каждой.
const parts=id=>{const v=V();return fragile20.items.get(id).bits.filter(b=>!b.gone).map(b=>{let low=1e9,snow=0,n=0;for(const {mesh,from,count} of b.pieces)for(let i=from;i<from+count;i++){v.fromBufferAttribute(mesh.geometry.attributes.position,i).applyMatrix4(mesh.matrixWorld);low=Math.min(low,v.y);snow+=village.surface(v.x,v.z);n++}return low-snow/n})};
const same=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]);

let first,record,lies;
await withGame({w:960,h:540},async game=>{
 await game.run('mskHour=()=>12');
 console.log('Предметы');
 first=await game.run(list);const n={};for(const o of first)n[o[1]]=(n[o[1]]||0)+1;
 ok('есть все виды, у каждого предмета есть картинка',['marker','cone','bin','tyre','sign','fence','board','bench','logs','snowman','rack'].every(k=>n[k]>0)&&first.every(o=>o[4]>0),JSON.stringify(n));
 ok('номера свои у каждого, все предметы твёрдые',await game.run(()=>[...fragile20.items].every(([id,o])=>o.solid.id===id&&id>0&&solidsNear(o.x,o.z).includes(o.solid))));

 // Прослушка: сколько скорости отнял удар по расчёту, который ведёт саму игру.
 await game.run(()=>{const o=fragile20.knock;window.took=[];fragile20.knock=(h,...a)=>{took.push([h.id,h.speed*3.6]);return o(h,...a)}});
 // Записи удара готовятся, когда игра включит звук.
 await game.seat(0);await game.run(async()=>{while(Object.keys(crashSound.bank).length<95)await new Promise(ok=>setTimeout(ok,50))});
 const knocked=[];
 for(const [kind,name,most] of [['marker','Столбик',1],['cone','Конус',1],['bin','Урна',1],['sign','Знак',5]]){
  console.log('\n'+name+' на 60 км/ч');
  const to=await game.run(open,kind);if(!ok('нашёлся подъезд',!!to))continue;
  const was=await game.run(look,to.id);
  await game.seat(0,{x:to.x,z:to.z,yaw:to.yaw,speed:0});await game.run(()=>{chain=50;grace=9});
  const r=await game.run(run,to.id,1.2,{x:to.x,z:to.z,yaw:to.yaw,v:60/3.6}),took=await game.run(id=>took.filter(t=>t[0]===id),to.id),now=await game.run(look,to.id),i=r.log.findIndex(q=>q.down);
  ok('сбит с первого касания',took.length===1&&i>0);
  ok('отнимает '+(kind==='sign'?'2–5':'не больше 1')+' км/ч',took[0]?.[1]<=most&&took[0][1]>=(kind==='sign'?2:0),took[0]?.[1].toFixed(2)+' км/ч, скорость в кадре удара '+(r.log[i-1]?.v*3.6).toFixed(0)+' → '+(r.log[i]?.v*3.6).toFixed(0));
  ok('серия заноса цела, машину не закрутило в аварию',r.chain>=50&&r.log.every(q=>!q.run),'серия '+Math.round(r.chain));
  ok('слышно, но тихо: ни смятой стали, ни стекла',r.heard.length>0&&r.heard.every(([n,db])=>db<-9&&!/^(crunch|smash|pop|crumb|shield|lamp\d)/.test(n)),r.heard.map(([n,db])=>n+' '+db.toFixed(0)).join(', ')+' дБ');
  ok('пропал из твёрдого и с карты, пройти можно',was.firm&&!now.firm&&!now.map&&!now.blocks);
  await game.wait(1.5);const end=await game.run(look,to.id);
  ok('лежит на снегу в стороне',Math.abs(end.low)<.06&&end.away>2&&!same(end.at,was.at),'в '+end.away.toFixed(1)+' м, низ '+(end.low*100).toFixed(1)+' см от снега');
  knocked.push({...to,was:was.at,end})
 }
 record=knocked[0]?.end.down;lies=knocked[0]?.end.at;

 // Потери — из таблицы исследования для 1300 кг, машина в этой проверке весит больше.
 const mass=await game.run(()=>carImpact.bodies[0].m/1300);
 for(const [kind,name,kmh,want,tilt] of [['fence','Забор',60,4],['fence','Щит от заносов',60,4,true],['board','Борт катка',60,5],['bench','Лавка',60,5],['snowman','Снеговик',60,7],['logs','Поленница',60,21],['rack','Сушилка или стойка для ковров',60,3]]){
  console.log('\n'+name+' на '+kmh+' км/ч');
  const to=await game.run(way,kind,tilt);if(!ok('нашёлся подъезд',!!to))continue;
  const was=await game.run(look,to.id),row=()=>game.run(id=>{const r=fragile20.items.get(id).solid.row;return [...fragile20.items.values()].filter(o=>r&&o.solid.row===r&&fragile20.down.has(o.solid.id)).length},to.id);
  await game.run(()=>{took.length=0});await game.seat(0,{x:to.x,z:to.z,yaw:to.yaw,speed:kmh/3.6});
  const r=await game.run(run,to.id,.9),now=await game.run(look,to.id),hits=await game.run(()=>took),lost=hits.reduce((s,t)=>s+t[1],0),at=await game.where(),gone=(to.x-at.x)*Math.sin(to.yaw)+(to.z-at.z)*Math.cos(to.yaw);
  ok('отнимает как в таблице',!!hits.length&&Math.abs(lost*mass-want)<want*.25,(lost*mass).toFixed(1)+' км/ч для 1300 кг, в таблице '+want+(hits.length>1?', задето '+hits.length:''));
  if(to.past>5)ok('машина проехала насквозь, аварии нет',gone>9.5&&r.log.every(q=>!['crash','lying'].includes(q.stage)),'на '+(gone-8).toFixed(1)+' м за него');
  ok('на его месте ничего твёрдого',was.firm&&!now.firm&&!now.map&&!now.blocks);
  if(kind==='fence'){const n=await row();ok('упал один-два пролёта, а не весь участок',n===1||n===2,n+'')}
  await game.wait(1.8);const end=await game.run(look,to.id);
  if(kind==='rack')ok('согнулась и под снег не ушла',end.down?.bend>.5&&end.low>-.12,(end.down?.bend*57.3).toFixed(0)+'°, низ '+(end.low*100).toFixed(1)+' см от снега');
  else{const low=await game.run(parts,to.id);ok('части лежат на снегу, угол может уйти в бугор',low.length>2&&low.every(y=>y>-.2&&y<.15),low.length+' частей, от '+(Math.min(...low)*100).toFixed(1)+' до '+(Math.max(...low)*100).toFixed(1)+' см')}
  knocked.push({...to,was:was.at,end})
 }
 console.log('\nЛавка на 25 км/ч');
 {
  const to=await game.run(way,'bench'),was=await game.run(look,to.id);await game.seat(0,{x:to.x,z:to.z,yaw:to.yaw,speed:25/3.6});await game.run(run,to.id,1.5);await game.run(()=>{state.v=state.side=state.spin=0});await game.wait(2);
  const now=await game.run(look,to.id),q=await game.run(id=>{const s=fragile20.items.get(id).spot;return s&&{far:Math.hypot(s.x-fragile20.items.get(id).x,s.z-fragile20.items.get(id).z),firm:solidsNear(s.x,s.z).includes(s),blocks:collision(s.x,s.z,.3),still:s.vx===undefined}},to.id);
  ok('сдвинулась целой, на старом месте пусто',!!q&&q.far>.5&&was.firm&&!now.firm,q?.far.toFixed(1)+' м');ok('на новом месте твёрдая для машины и пешехода',q?.firm&&q.blocks&&q.still);
  ok('картинка там же',Math.abs(now.away-q?.far)<.4&&Math.abs(now.low)<.15,(now.low*100).toFixed(1)+' см от снега');knocked.push({...to,was:was.at,end:now})
 }
 console.log('\nПокрышки у гаража на 60 км/ч');
 {
  const o=await game.run(()=>{const o=[...fragile20.items.values()].find(o=>o.kind==='tyre');for(let k=0;k<32;k++){const yaw=k*Math.PI/16,s=Math.sin(yaw),c=Math.cos(yaw);let free=true;for(let d=1.5;d<=8;d+=.7)if(solidsNear(o.x+s*d,o.z+c*d,1.3).some(b=>!b.breaks))free=false;if(free)return{x:o.x+s*6,z:o.z+c*6,yaw}}});
  await game.run(()=>{took.length=0});await game.seat(0,{...o,speed:60/3.6});await game.run(run,0,1);const t=await game.run(()=>took),lost=t.reduce((s,q)=>s+q[1],0);
  ok('вся куча отнимает до 1 км/ч, а не каждая покрышка',t.length>3&&lost<=1,t.length+' сбито, '+lost.toFixed(2)+' км/ч')
 }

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

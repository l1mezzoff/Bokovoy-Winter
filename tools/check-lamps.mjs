// Фонари и столбы линии в настоящей игре, в скрытом окне: node tools/check-lamps.mjs. Занимает около минуты, нужны Edge и Windows.
// Сколько они отнимают и как падают, проверяет расчёт: check-fragile.mjs. Здесь — что видно в игре: свет гаснет и загорается
// снова, провода едут за столбами, столбы посёлка твёрдые, а опоры ЛЭП, вышка и мост стоят всегда.
import {withGame} from './game.mjs';
let bad=0;const ok=(name,good,text='')=>{if(!good)bad++;console.log((good?'  да  ':'  НЕТ ')+name.padEnd(66)+' '+text);return good};

// Все фонари и столбы: номер, вид, место, сколько проводов держит.
const list=()=>[...fragile20.items].filter(([,o])=>o.kind==='lamp'||o.kind==='line').map(([id,o])=>[id,o.kind,+o.x.toFixed(3),+o.z.toFixed(3),o.pieces.length,(o.wires||[]).length]).sort((a,b)=>a[0]-b[0]);
const near=(kind,x,z)=>[...fragile20.items.values()].filter(o=>o.kind===kind).sort((a,b)=>Math.hypot(a.x-x,a.z-z)-Math.hypot(b.x-x,b.z-z))[0].solid.id;
// Что игра знает о предмете: вершины картинки, концы проводов и насколько они отстоят от самого предмета.
const look=id=>{
 const o=fragile20.items.get(id),at=[],v=V();let top=-9,low=99;
 for(const {mesh,from,count} of o.pieces){const p=mesh.geometry.attributes.position;for(let i=from;i<from+count;i++){v.fromBufferAttribute(p,i).applyMatrix4(mesh.matrixWorld);at.push(v.x,v.y,v.z);top=Math.max(top,v.y);low=Math.min(low,v.y)}}
 let gap=0,old=99,kink=0,air=99;
 for(const s of o.wires||[]){
  const p=s.g.attributes.position,end=s.a[0]===o?s.from:s.from+s.n*2-1;let d=99;
  v.fromBufferAttribute(p,end);for(let i=0;i<at.length;i+=3)d=Math.min(d,Math.hypot(at[i]-v.x,at[i+1]-v.y,at[i+2]-v.z));gap=Math.max(gap,d);
  for(let i=s.from;i<s.from+s.n*2;i++){v.fromBufferAttribute(p,i);old=Math.min(old,Math.hypot(v.x-o.x,v.y-(o.kind==='lamp'?7.5:8.81),v.z-o.z));air=Math.min(air,v.y-village.surface(v.x,v.z));if(i>s.from&&(i-s.from)%2===0)kink=Math.max(kink,Math.hypot(v.x-p.getX(i-1),v.y-p.getY(i-1),v.z-p.getZ(i-1)))}
 }
 return{at,top,low,gap,old,kink,air,firm:solidsNear(o.x,o.z).includes(o.solid),blocks:collision(o.x,o.z,.3),down:fragile20.down.get(id)||null,bulb:o.kind==='lamp'?bulbs12.find(b=>b.userData.lamp===o).visible:null}
};
// Яркость снега под фонарём, если смотреть на него сверху. Рисует тот же кадр, что видит игрок, только с другого места.
const bright=(x,z)=>{
 const p=cam.position.clone(),q=cam.quaternion.clone(),shown=auto.root.visible,snowing=weather.flakes.visible,c=document.createElement('canvas');c.width=c.height=32;
 auto.root.visible=weather.flakes.visible=false;cam.position.set(x+4,11,z+4);cam.lookAt(x+3,0,z+3);cam.updateMatrixWorld();post.render(scene,cam);const g=c.getContext('2d');g.drawImage(ren.domElement,0,0,32,32);
 cam.position.copy(p);cam.quaternion.copy(q);cam.updateMatrixWorld();auto.root.visible=shown;weather.flakes.visible=snowing;
 const d=g.getImageData(8,8,16,16).data;let s=0;for(let i=0;i<d.length;i+=4)s+=d[i]*.4+d[i+1]*.4+d[i+2]*.2;return s/256
};
const same=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]);

let first,records=[],lies=[];
await withGame({w:960,h:540},async game=>{
 // Полночь и ясная тихая погода: свет фонаря ни с чем не путается.
 await game.run('mskHour=()=>0;weather.clock=()=>0');
 await game.run(()=>{const o=fragile20.knock;window.took=[];fragile20.knock=(h,...a)=>{took.push([h.id,h.speed*3.6]);return o(h,...a)}});
 console.log('Предметы');
 first=await game.run(list);const n=k=>first.filter(o=>o[1]===k).length;
 ok('фонари и столбы нашлись, у каждого есть картинка',n('lamp')===52&&n('line')===81&&first.every(o=>o[4]>0),n('lamp')+' и '+n('line'));
 const town=await game.run(()=>[...fragile20.items.values()].filter(o=>o.kind==='line'&&Math.max(Math.abs(o.x),Math.abs(o.z))<100).map(o=>[collision(o.x,o.z,.3),solidsNear(o.x,o.z).includes(o.solid),roads.some(r=>Math.abs(o.x-r.x)<r.w&&Math.abs(o.z-r.z)<r.d),o.wires.length]));
 ok('столбы с проводами в посёлке твёрдые и не стоят на въездах',town.length===16&&town.every(([a,b,c,w])=>a&&b&&!c&&w===2),town.length+' столбов');
 {
  // Опоры ЛЭП, вышка и мост: врезаться на 110 и посмотреть, что они на месте.
  const all=await game.run(()=>village.walls.filter(b=>b.top>=12).concat(village.sites.filter(s=>/bridge|tower/.test(s.name)).flatMap(s=>village.walls.filter(b=>Math.hypot(b.x-s.x,b.z-s.z)<25))).map(b=>[b.id,b.x,b.z,!!b.breaks,b.top]));
  const mast=all.find(b=>b[4]===24);
  await game.seat(0,{x:mast[1],z:mast[2]+9,yaw:0,speed:110/3.6});await game.wait(1);const at=await game.where();
  ok('опоры ЛЭП, вышка и мост не ломаются',all.length>9&&all.every(b=>!b[3])&&await game.run(id=>village.walls.some(b=>b.id===id),mast[0])&&at.z>mast[2]+2,all.length+' стен')
 }

 const stand=await game.run(near,'lamp',10,-60),pole=await game.run(near,'line',-360,-600),post=await game.run(near,'line',-12,57);
 const where=id=>game.run(id=>{const o=fragile20.items.get(id);return{x:o.x,z:o.z,yaw:o.yaw||0}},id);
 const hit=async(id,kmh,turn=0,d=8)=>{const o=await where(id),yaw=o.yaw+turn;await game.seat(0,{x:o.x+Math.sin(yaw)*d,z:o.z+Math.cos(yaw)*d,yaw,speed:kmh/3.6});await game.run(()=>{chain=50;grace=9});await game.wait(1.1);return{o,at:await game.where(),lost:await game.run(id=>took.filter(t=>t[0]===id).at(-1)?.[1],id)}};

 console.log('\nФонарь');
 const o=await where(stand),was=await game.run(look,stand),lit=await game.run(bright,o.x,o.z),next=await game.run(bright,10,-30);
 {
  await hit(stand,35);const now=await game.run(look,stand);
  ok('на 35 км/ч согнулся, светит и держит машину',now.down?.bend>.1&&now.firm&&now.blocks&&now.bulb&&!same(now.at,was.at)&&await game.run(bright,o.x,o.z)>lit*.9,((now.down?.bend||0)*57.3).toFixed(0)+'°');
  const r=await hit(stand,60);await game.wait(3.5);const end=await game.run(look,stand),dark=await game.run(bright,o.x,o.z);
  ok('на 60 км/ч упал и отнял 15–20 км/ч',r.lost>=15&&r.lost<=20&&!end.down.bend,r.lost?.toFixed(1)+' км/ч');
  ok('на его месте пусто, лежит на снегу',!end.firm&&!end.blocks&&end.top<1.3,'верх на '+end.top.toFixed(2)+' м');
  ok('свет погас: лампа, снег вокруг темнее',!end.bulb&&dark<lit*.75,lit.toFixed(0)+' → '+dark.toFixed(0));
  ok('соседний фонарь светит как раньше',Math.abs(await game.run(bright,10,-30)-next)<next*.06);
  ok('провода легли за ним, на прежнем месте их нет',end.gap<.6&&end.old>4&&end.kink<1e-6&&end.air>-.05,'от плафона '+end.gap.toFixed(2)+' м, от прежнего места '+end.old.toFixed(1)+' м');
  records.push(end.down);lies.push(end.at)
 }

 console.log('\nСтолб линии');
 const stood=await game.run(look,pole),stoodPost=await game.run(look,post);
 {
  const slow=await hit(pole,35);ok('на 35 км/ч останавливает машину и стоит',slow.at.kmh<8&&same((await game.run(look,pole)).at,stood.at),slow.at.kmh.toFixed(0)+' км/ч');
  const r=await hit(pole,75);await game.wait(4.5);const end=await game.run(look,pole);
  ok('на 75 км/ч сломался и отнял 20–25 км/ч',r.lost>=20&&r.lost<=25,r.lost?.toFixed(1)+' км/ч');
  ok('верх висит на проводах, низ на снегу, на месте столба пусто',end.top>6.3&&end.top<8.6&&end.low<.6&&!end.firm&&!end.blocks,'от '+end.low.toFixed(1)+' до '+end.top.toFixed(1)+' м');
  ok('провода пришли за ним',end.gap<.2&&end.old>.8&&end.kink<1e-6,'от изолятора '+(end.gap*100).toFixed(0)+' см, от прежнего места '+end.old.toFixed(1)+' м');
  ok('пень со щепой на месте',await game.run(id=>{const o=fragile20.items.get(id),p=o.chips.map(m=>V().setFromMatrixPosition(m.matrixWorld));return o.chips.every(m=>m.parent===scene)&&Math.hypot(p[0].x-o.x,p[0].y-.9,p[0].z-o.z)<.01&&p[1].distanceTo(p[0])>1},pole));
  records.push(end.down);lies.push(end.at)
 }
 {
  const r=await hit(post,70);await game.wait(3.5);const end=await game.run(look,post);
  ok('столб посёлка тоже ломается, провода при нём',r.lost>=20&&r.lost<=25&&!end.blocks&&Math.abs(end.gap-stoodPost.gap)<.05&&end.old>4,r.lost?.toFixed(1)+' км/ч, провода в '+end.old.toFixed(1)+' м от прежнего места')
 }

 console.log('\nВозврат');
 {
  const ids=[stand,pole,post];await game.seat(0,{x:-300,z:400,yaw:0});await game.run(ids=>{for(const id of ids)fragile20.down.get(id).at-=301e3},ids);await game.wait(1.5);
  const now=[];for(const id of ids)now.push(await game.run(look,id));
  ok('встали на место, вершина в вершину, и снова твёрдые',now.every((q,i)=>!q.down&&q.firm&&same(q.at,[was,stood,stoodPost][i].at)));
  ok('щепы не осталось',await game.run(ids=>ids.every(id=>!fragile20.items.get(id).chips),ids));
  ok('провода снова наверху',now.every(q=>q.gap<.35&&q.old<2));
  await game.seat(0,{x:o.x+3,z:o.z+20,yaw:0});await game.wait(.5);const again=await game.run(bright,o.x,o.z);ok('фонарь снова горит',now[0].bulb&&Math.abs(again-lit)<lit*.12,again.toFixed(0)+' вместо '+lit.toFixed(0))
 }
 ok('ошибок страницы нет',!game.errors.length,game.errors.join(' | '))
});
// Другой игрок с другим сохранением.
await withGame({w:640,h:360,built:false},async game=>{
 console.log('\nДругой игрок');
 ok('номера и места те же',JSON.stringify(await game.run(list))===JSON.stringify(first));
 await game.run(l=>l.forEach(r=>fragile20.put({...r,at:performance.now()-9000})),records);await game.wait(.4);
 for(const [i,r] of records.entries()){const q=await game.run(look,r.id);ok((i?'столб':'фонарь')+' по записи лежит так же, провода при нём',q.at.every((x,k)=>Math.abs(x-lies[i][k])<.25)&&q.gap<.6&&!q.firm)}
 ok('ошибок страницы нет',!game.errors.length,game.errors.join(' | '))
});
console.log(bad?'\nНе прошло: '+bad:'\nВсё в порядке');process.exit(bad?1:0);

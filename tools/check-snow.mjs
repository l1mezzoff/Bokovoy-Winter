// Проверка больших куч снега в настоящей игре: node tools/check-snow.mjs. Нужны Edge и Windows, меньше минуты.
// Сам расчёт кучи проверяет check-heaps.mjs, он быстрее. Здесь — то, что видно только в игре: семь куч посёлка, картинка,
// пешеход, друг и камера. С папкой прошлой версии — node tools/check-snow.mjs папка/Bokovoy — ещё и то, что остальное
// твёрдое и случайность не сдвинулись, а езда вне куч осталась прежней шаг в шаг.
import {withGame} from './game.mjs';
const was=process.argv[2],shots=process.env.SHOTS;
let bad=0;const ok=(name,good,text='')=>{if(!good)bad++;console.log((good?'  да  ':'  НЕТ ')+name.padEnd(66)+' '+text);return good};

// Всё, что не должно сдвинуться: твёрдое с номерами, деревья и езда мимо куч. Шаги считаются подряд, без кадров между ними.
async function print(game){
 const still=await game.run(()=>{
  const list=new Set([...obstacles,...village.walls]);for(const s of hardGrid.values())for(const o of s)list.add(o);
  const line=o=>[o.id,o.kind,o.x,o.z,o.r||0,o.hw||0,o.hl||0,o.yaw||0,o.top].map(v=>typeof v==='number'?+v.toFixed(6):v).join(' ');
  return{solid:[...list].filter(o=>o.id>0).sort((a,b)=>a.id-b.id).map(line),count:firmCount,trees:trees.map(t=>[t.x,t.z,t.height,t.turn].map(v=>v.toFixed(4)).join(' ')).join('|')}
 });
 const ride=[];
 for(const [car,x,z,yaw,kmh] of [[0,-10,60,0,70],[3,60,-6,1.57,90],[5,-300,-380,0,110],['truck',4,-90,.4,50]]){
  await game.seat(car);
  ride.push(...await game.run((x,z,yaw,v)=>{
   const real=Math.random,out=[];Math.random=()=>.5;last=null;Object.assign(state,{x,z,yaw,v,side:0,spin:0,steer:0});calm03();shiftRelease=0;settle46();held={KeyW:1};
   for(let k=0;k<420;k++){if(k===150)held={KeyW:1,KeyA:1,Space:1};if(k===210)held={KeyW:1,KeyD:1};drive(1/120);if(k%60===59)out.push([state.x,state.z,state.yaw,state.v,state.side,snowH,snowRoll].map(v=>v.toFixed(9)).join(' '))}
   held={};Math.random=real;return out
  },x,z,yaw,kmh/3.6))
 }
 return{...still,ride}
}
// Общее для всех проверок ниже: кладётся на страницу один раз.
const helpers=()=>{
 window.HILL={
  // Подъезд к куче без помех: ровный снег и ни одного препятствия. skew — на сколько метров вбок от середины.
  way(id,skew=0,long=15){
   const p=heaps22.list[id],w=p.nx*.1,d=p.nz*.1,cx=p.x0+w,cz=p.z0+d;let best=null;
   for(let k=0;k<32;k++){
    const yaw=k*Math.PI/16,s=Math.sin(yaw),c=Math.cos(yaw);if(skew&&k%8)continue;const X=cx+c*skew,Z=cz-s*skew;let edge=0,free=true;
    for(let t=12;t>0;t-=.1)if(heaps22.top(X+s*t,Z+c*t)>.3){edge=t;break}if(!edge)continue;
    for(let t=edge-2;t<edge+long&&free;t+=.8){const x=X+s*t,z=Z+c*t;if(solidsNear(x,z,1.5).some(o=>o.id)||isShopPoint(x,z)||t>edge+1&&Math.abs(ground46(x,z))>.1)free=false}
    if(free&&(!best||edge<best.edge))best={x:X+s*(edge+long-3),z:Z+c*(edge+long-3),yaw,edge,X,Z}
   }
   return best
  },
  // Разгон держит скорость до снега, потом газ отпущен. Возвращает, что было.
  hit(w,kmh,sec=4){
   last=null;Object.assign(state,{x:w.x,z:w.z,yaw:w.yaw,v:kmh/3.6,side:0,spin:0,steer:0});calm03();settle46();held={};const s=Math.sin(w.yaw),c=Math.cos(w.yaw),b=carImpact.bodies[carDamage().i];let lean=0,crash=0,jerk=0,back=0,v=kmh/3.6,cloud=0;
   for(let t=0;t<sec;t+=1/120){
    if(heaps22.top(state.x-s*(b.hl-b.off+.6),state.z-c*(b.hl-b.off+.6))<.05&&!moves.run&&state.v>kmh/3.6*.98)state.v=kmh/3.6;
    drive(1/120);const V=-(Math.cos(state.yaw)*state.side-Math.sin(state.yaw)*state.v)*s-(-Math.cos(state.yaw)*state.v-Math.sin(state.yaw)*state.side)*c;
    jerk=Math.max(jerk,v-V);v=V;back=Math.max(back,-V);if(moves.run)lean=Math.max(lean,Math.acos(Math.min(1,moves.pose.up))*57.3);if(moves.stage==='crash')crash=1;cloud=Math.max(cloud,dust.filter(d=>d.ttl>.99).length)
   }
   // Глубина: от края кучи до переднего бампера.
   return{x:state.x,z:state.z,deep:w.edge-((state.x-w.X)*s+(state.z-w.Z)*c)+b.hl-b.off,v:Math.hypot(state.v,state.side),lean,crash,jerk,back,cloud,stage:moves.stage}
  },
  // Едет с нажатой клавишей, пока не отъедет на 4 метра.
  leave(key,sec=9){const {x,z}=state;held={[key]:1};let t=0;for(;t<sec&&Math.hypot(state.x-x,state.z-z)<4;t+=1/60){drive(1/120);drive(1/120)}held={};const far=Math.hypot(state.x-x,state.z-z);for(let i=0;i<240;i++)drive(1/120);return far},
  fresh(p){p.y.set(p.was[0]);p.firm.set(p.was[1]);p.dirty=[0,0,p.nx-1,p.nz-1]}
 }
};

let first;
if(was){console.log('Прошлая версия');first=await withGame({w:640,h:360,dir:was},print)}
await withGame({w:960,h:540},async game=>{
 await game.run('mskHour=()=>12');
 if(first){
  const now=await print(game),gone=first.solid.filter(l=>!now.solid.includes(l)),born=now.solid.filter(l=>!first.solid.includes(l));
  ok('номера остального твёрдого прежние, ушли только семь куч',!born.length&&gone.length===7&&gone.every(l=>/ snow /.test(l))&&now.count===first.count,first.solid.length+' → '+now.solid.length);
  ok('деревья стоят, где стояли',now.trees===first.trees);
  const off=now.ride.findIndex((l,i)=>l!==first.ride[i]);ok('вне куч машины и грузовик едут шаг в шаг, как раньше',off<0&&now.ride.length===first.ride.length,now.ride.length+' точек'+(off<0?'':', первая разница '+off+': '+first.ride[off]+' → '+now.ride[off]))
 }
 await game.run(helpers);
 console.log('\nСемь куч');
 {
  const r=await game.run(()=>{
   const ray=new T.Raycaster(),down=new T.Vector3(0,-1,0),from=new T.Vector3(),out=[];
   for(const p of heaps22.list){
    const mesh=world.children.find(m=>m.name==='hill '+p.id);let far=0,n=0;mesh.updateWorldMatrix(true,false);
    for(let x=p.x0+.33;x<p.x0+p.nx*.2;x+=.47)for(let z=p.z0+.29;z<p.z0+p.nz*.2;z+=.47){const h=heaps22.top(x,z);if(h<.1)continue;ray.set(from.set(x,9,z),down);const hit=ray.intersectObject(mesh)[0];n++;far=Math.max(far,Math.abs((hit?hit.point.y:0)-h),Math.abs(terrain46(x,z)-h))}
    const cx=p.x0+p.nx*.1,cz=p.z0+p.nz*.1;out.push({n,far,high:Math.max(...p.y),solid:solidsNear(cx,cz,2).filter(o=>o.kind==='snow').length,walk:collision(cx,cz,.3),map:village.hills.some(b=>Math.abs(b.x-cx)<4&&Math.abs(b.z-cz)<4)})
   }
   return out
  });
  ok('все семь — рельеф, твёрдого внутри нет, на карте видны',r.length===7&&r.every(q=>!q.solid&&!q.walk&&q.map),'высота '+r.map(q=>q.high.toFixed(1)).join(' ')+' м');
  ok('видимая куча — та же, по которой едут и ходят',r.every(q=>q.far<.05&&q.n>20),'расходятся не больше чем на '+(Math.max(...r.map(q=>q.far))*100).toFixed(1)+' см')
 }
 {
  await game.seat(0);const rows=[];
  for(let id=0;id<7;id++)rows.push(await game.run((id,i)=>{
   const w=HILL.way(id);if(!w)return null;const p=heaps22.list[id],q=HILL.hit(w,90),wheels=[];
   // Колёса стоят на том снегу, который видно.
   const s=Math.sin(state.yaw),c=Math.cos(state.yaw);for(const [x,z] of carCrash.WHEELS[0])for(const k of [-x,x]){const X=state.x+k*c+z*s,Z=state.z+z*c-k*s;if(heaps22.top(X,Z)>.05)wheels.push(heaps22.top(X,Z)-heaps22.firm(X,Z))}
   let v=0;for(let n=0;n<p.y.length;n++)v+=Math.max(0,p.was[0][n]-p.y[n])*.04;
   const key=['KeyS','KeyW'].find(k=>HILL.leave(k)>=4)||'';q.exit=key;if(!key){nearest();q.home=heaps22.top(state.x,state.z)<.05&&!moves.stage}
   HILL.fresh(p);delete p.stir;return{...q,wheels:Math.max(0,...wheels),gone:v}
  },id,0));
  const f=(k,d=1)=>rows.map(r=>r[k].toFixed(d)).join(' ');
  ok('к каждой можно разогнаться',rows.every(Boolean));
  ok('на 90 км/ч нос уходит в снег глубже метра, машина встаёт',rows.every(r=>r.deep>1&&r.v<.4),'глубина '+f('deep')+' м, скорость '+f('v',2));
  ok('скорость гаснет плавно, без отскока',rows.every(r=>r.jerk<1.8&&r.back<.7),'за шаг до '+(Math.max(...rows.map(r=>r.jerk))*3.6).toFixed(1)+' км/ч, назад до '+(Math.max(...rows.map(r=>r.back))*3.6).toFixed(1)+' км/ч');
  ok('поднимается облако снега',rows.every(r=>r.cloud>=2),'клубов '+rows.map(r=>r.cloud).join(' '));
  ok('остаётся вмятина, колёса стоят на видимом снегу',rows.every(r=>r.gone>.8&&r.wheels<.05),'примято '+f('gone')+' м³');
  ok('из кучи можно выехать своим ходом',rows.every(r=>r.exit),rows.map(r=>r.exit==='KeyS'?'S':r.exit==='KeyW'?'W':'R').join(' '))
 }
 console.log('\nПереворот');
 {
  // Тупик улицы, разбег вдоль неё. Колёса одной стороны идут по краю кучи.
  const r=await game.run(()=>{
   const p=heaps22.list[4],go=(kmh,x)=>{const w={x,z:104,yaw:Math.PI,edge:0,X:x,Z:133},q=HILL.hit(w,kmh,5);HILL.fresh(p);return q},fast=[],slow=[];let lying=null;
   for(const x of [-8.2,-7.8,-7.4,-7,-6.6,7,7.4,7.8]){slow.push(go(25,x).lean);const q=go(125,x);fast.push(q.lean);if(q.stage==='lying'&&!lying){go(125,x);lying={x:state.x,z:state.z,yaw:state.yaw};q.x=x;nearest();lying.free=free03(state.x,state.z,state.yaw)&&!moves.stage;lying.at=[state.x,state.z];HILL.fresh(p)}}
   return{fast,slow,lying}
  });
  ok('одной стороной на 125 км/ч может перевернуть',r.fast.some(l=>l>75),'наклон '+r.fast.map(l=>l.toFixed(0)).join(' ')+'°');
  ok('на 25 км/ч — нет',r.slow.every(l=>l<20),'наклон '+r.slow.map(l=>l.toFixed(0)).join(' ')+'°');
  ok('после переворота R ставит на свободное место',!!r.lying?.free,r.lying?r.lying.at.map(v=>v.toFixed(1)).join(', '):'никто не лёг');
 }
 {
  // Машина в куче, вокруг неё снег: R всё равно находит дорогу, и не на самой куче.
  const r=await game.run(()=>heaps22.list.map(p=>{Object.assign(state,{x:p.x0+p.nx*.1,z:p.z0+p.nz*.1,yaw:.7,v:0,side:0,spin:0});calm03();settle46();nearest();return Math.max(...[-2,-1,0,1,2].map(d=>heaps22.top(state.x-Math.sin(state.yaw)*d,state.z-Math.cos(state.yaw)*d)))}));
  ok('R с середины любой кучи ставит рядом, а не на неё',r.every(h=>h<.05))
 }
 console.log('\nПешеход');
 {
  await game.seat(0);
  const r=await game.run(()=>{
   const p=heaps22.list[0],cz=p.z0+p.nz*.1,cx=p.x0+p.nx*.1,out={};Object.assign(state,{x:0,z:0});walking=true;
   const go=(x,z,h,sec)=>{walk.set(x,1.63,z);heading=h;held={KeyW:1};let top=0,time=0,step=0,low=9;for(let t=0;t<sec;t+=1/60){const y=terrain46(walk.x,walk.z),X=walk.x,Z=walk.z;foot(1/60);const d=Math.hypot(walk.x-X,walk.z-Z);if(t<time+.02)low=Math.min(low,d*60);step=Math.max(step,Math.abs(terrain46(walk.x,walk.z)-y));top=Math.max(top,terrain46(walk.x,walk.z));if(Math.hypot(walk.x-x,walk.z-z)<9)time=t}held={};return{top,time,step,low,far:Math.hypot(walk.x-x,walk.z-z)}};
   out.over=go(cx,cz+4.5,0,12);out.flat=go(0,60,0,4);
   // В свежей вмятине тоже не застрять.
   heaps22.press(p,[{c:[0,0,0],e:[.9,.8,2.3]}],[1,0,0,0,1,0,0,0,1],[cx,.9,cz]);out.pit=go(cx,cz,0,12);HILL.fresh(p);walking=false;return out
  });
  ok('поднимается на кучу и переходит её',r.over.top>1.5&&r.over.far>8,'до '+r.over.top.toFixed(1)+' м, девять метров за '+r.over.time.toFixed(1)+' с, по ровному за '+r.flat.time.toFixed(1)+' с');
  ok('в гору идёт медленнее, рывков нет',r.over.low<2.5&&r.flat.low>3.9&&r.over.step<.08,'от '+r.over.low.toFixed(1)+' м/с, по ровному '+r.flat.low.toFixed(1)+', за кадр вверх или вниз до '+(r.over.step*100).toFixed(0)+' см');ok('из вмятины выбирается',r.pit.far>6,r.pit.far.toFixed(1)+' м')
 }
 console.log('\nМашина друга');
 {
  const w=await game.run(()=>HILL.way(4)),r=await game.run(w=>new Promise(done=>{
   const s=Math.sin(w.yaw),c=Math.cos(w.yaw),p=heaps22.list[4],from=performance.now();Object.assign(state,{x:w.X+s*14+c*9,z:w.Z+c*14-s*9,yaw:w.yaw,v:0,side:0,spin:0});calm03();settle46();play();held={};let n=0,sent=0,cloud=0;
   const f=now=>{
    // Въезжает на 12 м/с, за полметра до своей остановки тормозит, потом стоит.
    const t=(now-from)/1000,d=Math.max(w.edge+.2,w.edge+12-12*t),v=d>w.edge+.2?12:0;
    if(now-sent>50){sent=now;receive('друг',++n,0,[w.X+s*d,w.Z+c*d,w.yaw,0,1,0xffffff,0,0,0,0,0,0,-1,0xffffff,-1,0,v,0,0,1,0])}
    cloud=Math.max(cloud,dust.filter(d=>d.ttl>.9).length);if(t<2.6)return requestAnimationFrame(f);
    const g=guests.get('друг'),o=g.auto.root,q=carImpact.bodies[1],nose=[g.x-s*(q.hl-q.off-.3),g.z-c*(q.hl-q.off-.3)],k=heaps22.top(...nose),m=snowHeaps.top({...p,y:p.was[0]},...nose);
    done({k,m,y:o.position.y,pitch:o.rotation.x,cloud,far:heaps22.top(p.x0+1.5,p.z0+p.nz*.1)===snowHeaps.top({...p,y:p.was[0]},p.x0+1.5,p.z0+p.nz*.1)})
   };requestAnimationFrame(f)
  }),w);
  ok('мнёт кучу и у меня на экране, поднимает снег',r.k<r.m-.4&&r.far&&r.cloud>5,r.k.toFixed(2)+' вместо '+r.m.toFixed(2)+' м, клубов '+r.cloud);
  ok('стоит на снегу, а не под ним',r.y>=0&&r.pitch>-.05&&r.pitch<.6,'выше дороги на '+r.y.toFixed(2)+' м, нос вверх на '+(r.pitch*57.3).toFixed(0)+'°');
  await game.run(()=>{drop('друг');heaps22.list.forEach(HILL.fresh)})
 }
 console.log('\nКамера и вид');
 {
  const r=await game.run(()=>{
   const out=[];
   for(const p of heaps22.list)for(let k=0;k<8;k++)for(const v of [0,2,3]){
    // Машина у кучи со всех сторон, в том числе задом к ней.
    const q=k*Math.PI/4,cx=p.x0+p.nx*.1,cz=p.z0+p.nz*.1;Object.assign(state,{x:cx+Math.sin(q)*5.5,z:cz+Math.cos(q)*5.5,yaw:q,v:0,side:0,spin:0});calm03();settle46();view=v;active=true;walking=false;for(let i=0;i<90;i++)camera(1/30,1);out.push(cam.position.y+snowH-heaps22.top(cam.position.x,cam.position.z))
   }
   view=0;return Math.min(...out)
  });
  ok('камера не бывает внутри кучи',r>.25,'ближе всего '+r.toFixed(2)+' м над снегом')
 }
 {
  // Через пять минут, когда рядом никого, кучу сгребают заново. Идёт последней: переводит часы вперёд.
  const r=await game.run(()=>{const w=HILL.way(0);HILL.hit(w,60);const p=heaps22.list[0],low=()=>p.y.some((h,i)=>h<p.was[0][i]-.05),now=performance.now();village.frame(0,now);const dent=low();village.frame(0,now+3e5+99);const near=low();Object.assign(state,{x:-300,z:-400});cam.position.set(-300,3,-396);calm03();village.frame(0,now+3e5+99);return{dent,near,far:low(),drawn:!p.dirty}});
  ok('вмятина держится пять минут и пока рядом кто-то есть',r.dent&&r.near&&!r.far&&r.drawn)
 }
 ok('ошибок на странице нет',!game.errors.length,game.errors.join(' | ').slice(0,300))
});
console.log(bad?'\nНе прошло: '+bad:'\nВсё в порядке');process.exitCode=bad?1:0;

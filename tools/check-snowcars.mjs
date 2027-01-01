// Машины под снегом в настоящей игре, в скрытом окне: node tools/check-snowcars.mjs. Занимает около минуты, нужны Edge и Windows.
// Сам расчёт удара проверяет check-shove.mjs. Здесь — все 24 машины на своих местах, среди домов, заборов и соседей: каждую
// бьют несколько раз с разных сторон. Удары случайные, но от запуска к запуску одни и те же.
import {withGame} from './game.mjs';
const EACH=4;let bad=0;const ok=(name,good,text='')=>{if(!good)bad++;console.log((good?'  да  ':'  НЕТ ')+name.padEnd(62)+' '+text);return good};
const f=(v,d=1)=>v.toFixed(d),max=l=>Math.max(...l);

// Время своё, без кадров между шагами: иначе удары зависят от скорости компьютера.
const helpers=()=>{
 mskHour=()=>12;animate=()=>{};window.clock=performance.now();performance.now=()=>clock;
 const list=[...fragile20.items.values()].filter(o=>o.kind==='snowcar'),R=(o,b)=>{const h=b.r?carImpact.boxRound(o,b):carImpact.boxBox(o,b);return h?Math.max(...h.P.map(p=>p.p)):0};
 // Вершины предмета: кузов и снег.
 const verts=o=>[...o.pieces,...(o.bits||[]).flatMap(b=>b.pieces)].flatMap(({mesh,from=0,count})=>Array.from(mesh.geometry.attributes.position.array.slice(from*3,(from+count)*3)));
 const lump=b=>{let low=1e9;for(const {mesh,from,count} of b.pieces)for(let i=from;i<from+count;i++)low=Math.min(low,mesh.geometry.attributes.position.getY(i));return low};
 const start=list.map(verts);
 window.SNOW={list,
  // Все на места: как будто прошло пять минут и рядом никого.
  home(){spawn(false);cam.position.set(5000,2,5000);cam.updateMatrixWorld();for(const [id,r] of fragile20.down){r.at=-1e9;fragile20.items.get(id).still=true}for(let k=0;k<2;k++){clock+=600;prev=clock;fragile20.frame(clock)}return fragile20.down.size},
  intact:()=>list.every((o,k)=>verts(o).every((v,i)=>v===start[k][i])),
  // Точки в 6–9 м, откуда до машины доехать ничего не мешает.
  plan(each){
   let q=77;const r=(a,b)=>a+(b-a)*((q=q*16807%2147483647)/2147483647),out=[];
   list.forEach((o,k)=>{for(let n=0,tries=0;n<each&&tries<4000;tries++){
    const yaw=r(0,Math.PI*2),d=r(6,9),off=r(-1.9,1.9),x=o.x+Math.sin(yaw)*d+Math.cos(yaw)*off,z=o.z+Math.cos(yaw)*d-Math.sin(yaw)*off,slip=r(0,1)<.55?r(-.15,.15):r(-1.4,1.4),kmh=r(18,130),A={...carImpact.bodies[0],x,z,yaw:yaw-slip};
    if(isShopPoint(x,z)||heaps22.top(x,z)||solidsNear(x,z,3).some(b=>R(A,b)))continue;let free=true;
    for(let t=0;t<d-2.5&&free;t+=.4){const X=x-Math.sin(yaw)*t,Z=z-Math.cos(yaw)*t;if(heaps22.top(X,Z)||solidsNear(X,Z,.6).some(b=>b!==o.solid&&!b.breaks))free=false}
    if(free){out.push({k,car:(k+n)%7,x,z,yaw,slip,kmh});n++}
   }});return out
  },
  // Ровный подъезд вдоль или поперёк с пустым местом за машиной: [сколько км/ч отнял удар, авария ли]. null — такого нет.
  flat(k,kmh){
   SNOW.home();const o=list[k],clear=(x,z)=>!heaps22.top(x,z)&&!isShopPoint(x,z)&&!solidsNear(x,z,.95).some(b=>b!==o.solid&&!b.breaks);let yaw=null;
   for(let i=0;i<4&&yaw===null;i++){const a=(o.solid.yaw||0)+i*Math.PI/2,s=Math.sin(a),c=Math.cos(a);let free=true;for(let t=-6;t<9&&free;t+=.4)free=clear(o.x+s*t,o.z+c*t);if(free)yaw=a}
   if(yaw===null)return null;const c=carDamage();c.hits.length=0;for(const e in c.zones)c.zones[e]=0;held={};motor=true;cranking=0;
   Object.assign(state,{x:o.x+Math.sin(yaw)*7.5,z:o.z+Math.cos(yaw)*7.5,yaw,v:kmh/3.6,side:0,spin:0,steer:0});calm03();settle46();
   let was=0,left=12,crash=false;for(let n=0;n<240&&left;n++){clock+=1000/120;if(n%2===0)prev=clock;if(!o.spot)was=Math.hypot(state.v,state.side);drive(1/120);if(n%2)fragile20.frame(prev);if(o.spot)left--;crash||=moves.stage==='crash'}
   return left?null:[was*3.6,(was-Math.hypot(state.v,state.side))*3.6,crash]
  },
  hit({k,x,z,yaw,slip,kmh}){
   SNOW.home();const o=list[k],V=kmh/3.6,c=carDamage(),B=carImpact.bodies[save.index],out={k,kmh,deep:0,wall:0,push:0,dent:0,broke:0};c.hits.length=0;for(const e in c.zones)c.zones[e]=0;motor=true;cranking=0;manual=false;chosen=0;held={KeyW:1};
   Object.assign(state,{x,z,yaw:yaw-slip,v:V*Math.cos(slip),side:-V*Math.sin(slip),spin:0,steer:0});calm03();settle46();
   const by=solidsNear(o.x,o.z,14).filter(b=>b!==o.solid).map(b=>[b,R(o.solid,b)]);
   // moves.pose.p — центр масс: машина, которая перелетает сверху, ничего не задевает.
   for(let n=0;n<340;n++){
    clock+=1000/120;if(n%2===0)prev=clock;drive(1/120);if(n%2)fragile20.frame(prev);if(!Number.isFinite(state.x+state.z+state.yaw+state.v)){out.nan=true;break}
    const box=o.spot||(fragile20.down.has(o.solid.id)?null:o.solid);if(box&&(!moves.run||moves.pose.up>.8&&moves.pose.p[1]<1.3))out.deep=Math.max(out.deep,R({...B,x:state.x,z:state.z,yaw:state.yaw},box))
   }
   held={};out.dent=Math.max(0,...c.hits.map(h=>h.depth));out.met=!!o.spot||c.hits.some(h=>h.kind==='car');
   for(let n=0;n<240&&!o.still;n++){clock+=1000/60;prev=clock;fragile20.frame(clock)}
   const s=o.spot;if(!s)return out;
   out.push=Math.hypot(s.x-o.x,s.z-o.z);for(const [b,was] of by)if(!fragile20.down.has(b.id))out.wall=Math.max(out.wall,R(s,b)-was);
   const all=[...obstacles,...village.walls];out.one=all.includes(s)&&!all.includes(o.solid)&&all.filter(b=>b.id===s.id).length===1&&collision(s.x,s.z,.3);
   // Где нарисован кузов и куда делся снег.
   let X=0,Z=0,N=0;for(const {mesh,from,count} of o.pieces){const p=mesh.geometry.attributes.position;for(let i=from;i<from+count;i++){X+=p.getX(i);Z+=p.getZ(i);N++}}
   if(!SNOW.mid)SNOW.mid={};const was=SNOW.mid[k]??=(()=>{let a=0,b=0,i=0;const v=start[k],n=N*3;for(;i<n;i+=3){a+=v[i];b+=v[i+1+1]}return[a/N-o.x,b/N-o.z]})(),t=s.yaw-(o.solid.yaw||0),C=Math.cos(t),S=Math.sin(t);
   out.apart=Math.hypot(X/N-s.x-was[0]*C-was[1]*S,Z/N-s.z-was[1]*C+was[0]*S);
   out.snow=o.bits.every(b=>b.gone?lump(b)<-5:Math.abs(lump(b))<.7);return out
  }
 };return list.length
};
await withGame({w:640,h:360,life:300},async game=>{
 const n=await game.run(helpers),plan=await game.run(e=>SNOW.plan(e),EACH),all=[];
 for(let car=0;car<7;car++){
  await game.run(i=>{if(!hasCar06(i))save.garage06.push(i);changeBay05(i,true)},car);
  const L=plan.filter(p=>p.car===car);for(let i=0;i<L.length;i+=8)all.push(...await game.run(l=>l.map(SNOW.hit),L.slice(i,i+8)))
 }
 // Ещё раз вдоль или поперёк, ровно: на настоящем снегу должно выйти то же, что в check-shove.mjs.
 await game.run(()=>changeBay05(0,true));const flat=[];for(const kmh of [30,60,90])flat.push((await game.run(v=>SNOW.list.map((_,k)=>SNOW.flat(k,v)),kmh)).filter(Boolean));
 const met=all.filter(r=>r.met),went=all.filter(r=>r.push>.05),over=met.map(r=>r.deep-r.dent);
 console.log('Машины под снегом на своих местах');
 ok('их 24, и к каждой есть подъезд',n===24&&new Set(plan.map(p=>p.k)).size===24,all.length+' ударов, задели '+met.length);
 ok('каждая сдвигается',new Set(went.map(r=>r.k)).size===24,'от '+f(Math.min(...went.map(r=>r.push)))+' до '+f(max(went.map(r=>r.push)))+' м');
 ok('ровный удар отнимает около половины скорости',flat.every(l=>l.length>12&&l.every(([v,lost])=>Math.abs(lost/v-.5)<.13)),flat.map(l=>l.length+': '+f(Math.min(...l.map(q=>q[1])),0)+'–'+f(max(l.map(q=>q[1])),0)).join(', ')+' км/ч');
 ok('ровный удар на 30 и 60 км/ч — ещё не авария',flat.slice(0,2).flat().every(q=>!q[2]));
 ok('своя машина мнётся',went.filter(r=>r.kmh>45&&r.dent>.03).length>went.filter(r=>r.kmh>45).length*.9,'до '+f(max(met.map(r=>r.dent))*100,0)+' см');
 ok('сквозь сдвинутую машина не проезжает',max(over)<.75,'глубже вмятины на '+f(max(over)*100,0)+' см');
 ok('ни в дом, ни в забор, ни в соседнюю она не входит',max(all.map(r=>r.wall))<.15,'глубже всего '+f(max(all.map(r=>r.wall))*100,0)+' см');
 ok('на новом месте одна и твёрдая, на старом её нет',went.every(r=>r.one));
 ok('нарисована там же, где твёрдое',went.every(r=>r.apart<.12),'расходятся до '+f(max(went.map(r=>r.apart))*100)+' см');
 ok('снег с неё слетел и лежит на земле',went.every(r=>r.snow));
 ok('потом все на своих местах под прежним снегом',await game.run(()=>SNOW.home()===0&&SNOW.intact()));
 ok('ошибок на странице нет',!game.errors.length&&!all.some(r=>r.nan),game.errors[0]||'')
});
console.log(bad?'\nНе прошло: '+bad:'\nВсё в порядке');process.exit(bad?1:0);

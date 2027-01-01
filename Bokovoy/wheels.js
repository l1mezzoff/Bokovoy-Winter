// Вид потерянных колёс у любой машины: голая ступица с тормозным диском, докатка, само оторванное колесо, снег из-под ступицы
// и пар из разбитого мотора. Что оторвалось и что стоит на его месте, решает расчёт: c.lost и c.spare, см. «Колёса» в crash.js.
//   carWheels.show(auto,c,ride)  раз в кадр для каждой побитой машины; ride — {motor, v, side, yaw, dt} у той, что едет
//   carWheels.torn(auto,e)       событие расчёта о колесе: его сетки станут обломком в debris.js
//   carWheels.stand(auto,c)      стоящая машина без колеса оседает на ступицу; свою ставит pose03()
//   carWheels.frame(dt,shaders)  раз в кадр: колесо отходит от ступицы, летят снег и пар; shaders — сборка шейдеров в фоне
//   carWheels.release(auto)      машину убирают
//   carWheels.mend(auto,k)       ремонт: k — сколько сделано, 0…1; 0 — передумали. Возвращает, сколько своих колёс уже стоит
// Колесо ищется по углу машины, а не по номеру в auto.wheels: у Silvia там другой порядок.
'use strict';
const carWheels=(()=>{
const T=THREE,V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),{CORNERS}=carCrash;
const clamp=v=>v<0?0:v>1?1:v,at=t=>(t.a<0?0:2)+(t.mount.position.x>0?1:0);
// Пока металл мнётся, колесо ещё на месте. Секунд от касания до отрыва.
const HOLD=.06;

// ---------- Сетки ----------
// Одни на все машины: +X наружу, ноль — середина колеса, размеры в метрах.
let kit=null;
// Склеивает куски одного материала. list — [[геометрия, место]].
function join(list){
 let n=0,m=0;for(const [g] of list){n+=g.attributes.position.count;m+=(g.index||g.attributes.position).count}
 const P=new Float32Array(n*3),N=new Float32Array(n*3),U=new Float32Array(n*2),F=n>65535?new Uint32Array(m):new Uint16Array(m),o=new T.BufferGeometry(),p=V(),turn=new T.Matrix3();let b=0,j=0;
 for(const [g,M] of list){
  const {position:a,normal:q,uv:u}=g.attributes,ix=g.index,flip=M.determinant()<0;turn.getNormalMatrix(M);
  for(let i=0;i<a.count;i++){p.fromBufferAttribute(a,i).applyMatrix4(M).toArray(P,(b+i)*3);if(q)p.fromBufferAttribute(q,i).applyMatrix3(turn).normalize().toArray(N,(b+i)*3);if(u){U[(b+i)*2]=u.getX(i);U[(b+i)*2+1]=u.getY(i)}}
  const k=ix?ix.count:a.count;for(let i=0;i<k;i+=3)for(let e=0;e<3;e++){const s=i+(flip?2-e:e);F[j++]=b+(ix?ix.getX(s):s)}
  b+=a.count
 }
 o.setAttribute('position',new T.BufferAttribute(P,3));o.setAttribute('normal',new T.BufferAttribute(N,3));o.setAttribute('uv',new T.BufferAttribute(U,2));o.setIndex(new T.BufferAttribute(F,1));return o
}
const put=(g,x=0,y=0,z=0,rx=0,ry=0,rz=0)=>[g,new T.Matrix4().compose(V(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz)),V(1,1,1))];
// Цилиндр вдоль оси колеса и круглый брус между двумя точками.
const axle=(r,h,x,y=0,z=0,n=28)=>put(new T.CylinderGeometry(r,r,h,n),x,y,z,0,0,Math.PI/2);
const rod=(r,a,b)=>{const d=V(...b).sub(V(...a)),q=new T.Quaternion().setFromUnitVectors(V(0,1,0),d.clone().normalize());return[new T.CylinderGeometry(r,r,d.length(),12),new T.Matrix4().compose(V(...a).addScaledVector(d,.5),q,V(1,1,1))]};
const ring=(n,r,f)=>Array.from({length:n},(_,i)=>{const a=i*2*Math.PI/n;return f(Math.cos(a)*r,Math.sin(a)*r)});
function models(){
 if(kit)return kit;
 const std=(color,roughness,metalness,extra)=>new T.MeshStandardMaterial({color,roughness,metalness,envMap:ibl,envMapIntensity:.6,side:T.DoubleSide,...extra});
 const plate=tex(256,116,(c,w,h)=>{c.fillStyle='#f2c81c';c.fillRect(0,0,w,h);c.fillStyle='#111';c.textAlign='center';c.textBaseline='middle';c.font='bold 70px Arial';c.fillText('60 км/ч',w/2,h/2+4,w-14)});plate.userData.keep=true;
 const M={disc:std(0xa2a8ad,.36,.8),iron:std(0x565b61,.55,.7),dark:std(0x25272b,.8,.25),rubber:std(0x191a1e,.92,0),steel:std(0x747a81,.5,.55),tag:std(0xffffff,.7,0,{map:plate})};
 // Диск вентилируемый: две щеки и щель между ними.
 const spin=[['disc',[axle(.142,.007,.012),axle(.142,.007,-.012)]],['iron',[axle(.128,.02,0),axle(.078,.05,.02),axle(.034,.05,.052),...ring(5,.057,(y,z)=>axle(.0065,.045,.062,y,z,8))]]];
 // Суппорт позади диска, поворотный кулак, рычаг и стойка: в пустой арке их видно.
 const still=[['dark',[put(new T.BoxGeometry(.085,.14,.07),0,.045,.128,.35),axle(.05,.13,-.085),rod(.022,[-.07,-.07,0],[-.42,-.05,.05]),rod(.027,[-.1,.03,0],[-.17,.38,.02])]]];
 const lathe=(...l)=>[new T.LatheGeometry(l.map(p=>new T.Vector2(...p)),44),new T.Matrix4().makeRotationZ(-Math.PI/2)];
 // Докатка: узкая шина на штампованном диске радиусом 32 см, под колесо машины её растягивает only(). Она чуть меньше своего.
 const spare=[['rubber',[lathe([.205,-.052],[.235,-.062],[.29,-.058],[.316,-.044],[.32,-.02],[.32,.02],[.316,.044],[.29,.058],[.235,.062],[.205,.052])]],
  ['steel',[lathe([.206,-.05],[.186,-.02],[.186,.03],[.206,.054],[.198,.057],[.176,.034],[.15,.02],[.118,.036],[.075,.03],[.062,.018],[.001,.018])]],
  ['iron',ring(5,.057,(y,z)=>axle(.0105,.022,.034,y,z,6))],
  ['dark',ring(10,.137,(y,z)=>axle(.013,.004,.0305,y,z,12))],
  ['tag',[put(new T.PlaneGeometry(.11,.05),.046,.106,0,0,Math.PI/2)]]];
 const ready=l=>l.map(([k,list])=>{const g=join(list);g.userData.iris=true;return[k,g]});
 return kit={M,spin:ready(spin),still:ready(still),spare:ready(spare)}
}
function fill(parent,l,cast=true){for(const [k,g] of l){const m=new T.Mesh(g,kit.M[k]);m.name='wheel '+k;m.castShadow=cast;parent.add(m)}return parent}

// ---------- Что стоит на углах машины ----------
const sets=new WeakMap(),told=[];
const setOf=auto=>{let s=sets.get(auto);if(!s)sets.set(auto,s={key:'',list:auto.wheels.map(t=>({t,n:at(t),kind:'own',node:null,spin:null,hid:null})),stood:false});return s};
// Ставит на угол своё колесо (own), ступицу (hub) или докатку (spare). Своё колесо только прячется: после ремонта оно вернётся.
function only(q,kind){
 if(q.kind===kind)return;const {t}=q,m=t.mount,k=models();
 q.node?.removeFromParent();q.node=q.spin=null;q.kind=kind;t.hub=kind==='hub';
 if(kind==='own'){for(const [o,x] of q.hid||[]){o.visible=true;o.position.x=x}q.hid=null;return}
 if(!q.hid){q.hid=m.children.filter(o=>o.visible).map(o=>[o,o.position.x]);for(const [o] of q.hid)o.visible=false}
 const node=q.node=new T.Group(),spin=q.spin=new T.Group();node.name='corner';node.scale.set(1/m.scale.x,1/m.scale.y,1/m.scale.z);if(m.position.x<0)node.rotation.y=Math.PI;
 if(kind==='hub'){fill(spin,k.spin);const still=new T.Group();fill(still,k.still);
  // Суппорт у передних колёс сзади, у задних спереди.
  if((m.position.x<0)===(t.a<0))still.scale.z=-1;node.add(still)}
 else{fill(spin,k.spare);const r=(t.radius33||.334)*.965/.32;spin.scale.set(1,r,r)}
 node.add(spin);m.add(node)
}
function show(auto,c,ride){
 const s=setOf(auto);let key='';for(const k of CORNERS)key+=c.lost.includes(k)?c.spare.includes(k)?'s':'h':'o';
 if(key!==s.key){
  // Колесо, которое отрывается прямо сейчас, ещё на месте: его снимет frame().
  let wait=false;for(const q of s.list)if(told.some(e=>e.auto===auto&&e.n===q.n))wait=true;else only(q,{o:'own',h:'hub',s:'spare'}[key[q.n]]);
  if(!wait)s.key=key
 }
 for(const q of s.list)if(q.spin)q.spin.rotation.x=q.t.wheel.rotation.x*(q.t.mount.position.x<0?-1:1);
 if(ride)work(auto,s,c,ride)
}
// Ремонт: докатка уходит вбок, своё колесо подъезжает оттуда же и закрывает ступицу. Сначала передние, потом задние.
function mend(auto,k){
 let n=0;for(const q of sets.get(auto)?.list||[]){
  if(q.kind==='own')continue;const side=Math.sign(q.t.mount.position.x),from=.3+.25*(q.n>>1),ease=t=>t*t*(3-2*t),u=clamp((k-from)/.25),off=q.kind==='spare'?clamp((k-from+.2)/.2):0;if(u>=1)n++;
  q.node.position.x=side*.7*ease(off);q.node.visible=u<1&&off<1;for(const [o,x] of q.hid){o.visible=u>0;o.position.x=x+side*.7*(1-ease(u))}
 }
 return n
}
// Стоящая машина: кузов и ступица ниже на столько, на сколько их опустил расчёт.
function stand(auto,c){
 const q=carCrash.stance(c),s=setOf(auto);if(!q&&!s.stood)return;s.stood=!!q;
 const sit=auto.sit??={body:auto.body.position.y,wheels:auto.wheels.map(w=>w.mount.position.y),shade:auto.root.userData.shade?.position.y};
 auto.body.rotation.x=q?.pitch||0;auto.body.rotation.z=q?.roll||0;auto.body.position.y=sit.body+(q?.y||0);auto.wheels.forEach((w,i)=>w.mount.position.y=sit.wheels[i]-(q?.off[at(w)]||0))
}
function release(auto){const s=sets.get(auto);if(!s)return;for(const q of s.list)only(q,'own');sets.delete(auto);for(let i=told.length;i--;)if(told[i].auto===auto)told.splice(i,1)}

// ---------- Оторванное колесо ----------
function torn(auto,e){told.push({auto,e,n:CORNERS.indexOf(e.part),t:0})}
// То, что стояло на этом углу, уходит в обломки: по одной сетке на материал, а не полсотни спиц.
function away({auto,e,n}){
 const q=setOf(auto).list.find(q=>q.n===n);if(!q)return;auto.root.updateMatrixWorld(true);
 const from=q.spin||q.t.wheel,back=q.t.mount.matrixWorld.clone().invert(),by=new Map(),mx=new T.Matrix4();
 from.traverseVisible(m=>{if(!m.isMesh||m.isInstancedMesh||m.material.transparent)return;if(!by.has(m.material))by.set(m.material,{cast:false,list:[]});const o=by.get(m.material);o.cast||=m.castShadow;o.list.push([m.geometry,mx.multiplyMatrices(back,m.matrixWorld).clone()])});
 const meshes=[...by].map(([material,o])=>({geometry:join(o.list),material,name:'wheel',castShadow:o.cast,renderOrder:0,matrix:q.t.mount.matrixWorld}));
 if(meshes.length)debris.add({part:e.part,m:e.spare?11:17,event:e,body:auto.body.matrixWorld,meshes});for(const o of meshes)o.geometry.dispose();
 only(q,'hub');setOf(auto).key=''
}

// ---------- Снег из-под ступицы и пар ----------
// Одно облако на все машины с тем же материалом, что у снега из-под колёс: новых шейдеров оно не требует.
const N=110,puffs=Array.from({length:N},()=>({t:0}));let cloud=null,next=0,due=0,dig=0;
function mist(){
 if(cloud)return cloud;const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(new Float32Array(N*3),3));for(const k of ['life','wide','soot'])g.setAttribute(k,new T.BufferAttribute(new Float32Array(N),1));
 cloud=new T.Points(g,plume.material);cloud.name='steam';cloud.frustumCulled=false;cloud.renderOrder=6;scene.add(cloud);return cloud
}
// fade — сколько живёт, с; k — густота; wide — размер; drop — падает, как снег, или всплывает, как пар; soot — чёрный дым.
function puff(p,v,k,fade,wide,drop,soot=0){const i=next++%N;Object.assign(puffs[i],{t:1,x:p.x,y:p.y,z:p.z,vx:v.x,vy:v.y,vz:v.z,k,fade,drop,soon:soot?30:6});const {attributes:q}=mist().geometry;q.wide.array[i]=wide;q.soot.array[i]=soot;q.wide.needsUpdate=q.soot.needsUpdate=true}
const spot=V(),fly=V(),R=()=>Math.random()-.5;
function work(auto,s,c,{motor,v,side,yaw,dt}){
 if(!(dt>0))return;const e=carCrash.limp(c),S=Math.sin(yaw),C=Math.cos(yaw),vx=C*side-S*v,vz=-C*v-S*side,V1=Math.hypot(v,side);
 // Пробитый радиатор парит из щелей капота, пока работает мотор; разбитый мотор сзади чадит чёрным. На ходу облако сносит назад.
 if(e.steam&&motor){
  const [,y,z]=carCrash.SHELL[c.i].steam||carCrash.motorOf(c.i),back=carCrash.rearEngine(c.i);due+=dt*(back?24+Math.min(24,V1*1.5):24);
  while(due>1){due--;spot.set(R()*.8,y+.24+R()*.08,z+R()*.5).applyMatrix4(auto.body.matrixWorld);fly.set(vx*.35+R()*.35+.2,.8+Math.random()*.6,vz*.35+R()*.35);puff(spot,fly,.55+Math.random()*.3,back?2.1:1.7,(.65+Math.random()*.4)*(back?1.3:1),false,back?.8+Math.random()*.2:0)}
 }
 // Ступица пашет снег: комья летят назад и в стороны.
 const bare=s.list.filter(q=>q.kind==='hub'&&!q.t.air);
 if(bare.length&&V1>.6){
  dig+=dt*Math.min(70,14+V1*5);
  while(dig>1){dig--;const q=bare[next%bare.length],out=Math.sign(q.t.mount.position.x);spot.set(R()*.2,-.13,R()*.2).applyMatrix4(q.t.mount.matrixWorld);
   const k=out*(.4+Math.random()*1.1),b=Math.min(3,V1*.3);fly.set(C*k+vx*.25-vx/V1*b*Math.random()*.5,.8+Math.random()*Math.min(3.2,.6+V1*.25),-S*k+vz*.25-vz/V1*b*Math.random()*.5);puff(spot,fly,Math.min(1,.45+V1*.06),.8,.35+Math.random()*.35,true)}
 }
}
let warm=false;
function frame(dt,shaders){
 // Шейдеры собираются заранее и в фоне: первое оторванное колесо не должно остановить кадр.
 if(!warm){warm=true;for(const m of fill(new T.Group(),[...models().spin,...kit.spare]).children)shaders.start(m,false)}
 for(let i=told.length;i--;)if((told[i].t+=dt)>=HOLD)away(told.splice(i,1)[0]);
 if(!cloud)return;const P=cloud.geometry.attributes.position,L=cloud.geometry.attributes.life;let any=false;
 for(let i=0;i<N;i++){
  const o=puffs[i];if(!(o.t>0)){L.array[i]=0;continue}any=true;o.t=Math.max(0,o.t-dt/o.fade);const slow=Math.exp(-(o.drop?1.2:.7)*dt);o.vx*=slow;o.vz*=slow;o.vy=o.drop?o.vy-5.5*dt:o.vy*Math.exp(-.45*dt);
  o.x+=o.vx*dt;o.y+=o.vy*dt;o.z+=o.vz*dt;P.array[i*3]=o.x;P.array[i*3+1]=o.y;P.array[i*3+2]=o.z;L.array[i]=o.t*o.k*(o.drop?1:Math.min(1,(1-o.t)*o.soon))
 }
 cloud.visible=any;P.needsUpdate=L.needsUpdate=true
}
return{show,torn,stand,mend,frame,release,models,at}
})();

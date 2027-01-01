// Деревья в настоящей игре, в скрытом окне: node tools/check-trees.mjs. Занимает около минуты, нужны Edge и Windows.
// Сколько дерево отнимает и куда падает, проверяет расчёт: check-fragile.mjs. Здесь — что видно в игре: упавшее лежит на любом
// расстоянии и ни картинки, ни тени на прежнем месте не осталось, толстое стоит, наряженные ёлки не ломаются.
import {withGame} from './game.mjs';
let bad=0;const ok=(name,good,text='')=>{if(!good)bad++;console.log((good?'  да  ':'  НЕТ ')+name.padEnd(66)+' '+text);return good};

// Все ломкие деревья: номер, вид, место, толщина в сантиметрах.
const list=()=>[...fragile20.items].filter(([,o])=>o.kind.startsWith('tree')).map(([id,o])=>[id,o.kind,+o.x.toFixed(3),+o.z.toFixed(3),+(o.solid.r*200).toFixed(2)]).sort((a,b)=>a[0]-b[0]);
// Дерево толщиной от lo до hi см в лесу, к которому можно разогнаться; после него пусто ещё 12 метров.
const pick=(lo,hi,birch)=>{
 for(const t of trees){
  const d=t.r*200;if(!t.id||t.lay||t.dressed||!(d>=lo&&d<=hi)||t.type>5!==birch||Math.max(Math.abs(t.x),Math.abs(t.z))<170)continue;
  for(let k=0;k<24;k++){
   const yaw=k*Math.PI/12,s=Math.sin(yaw),c=Math.cos(yaw);let free=true;
   for(let q=-12;q<=11&&free;q+=.7){const X=t.x+s*q,Z=t.z+c*q;free=!solidsNear(X,Z,1.5).some(b=>b!==t)&&Math.abs(terrain46(X,Z)-terrain46(t.x,t.z))<.25}
   if(free)return{id:t.id,x:t.x,z:t.z,yaw,cm:d,h:t.height}
  }
 }
};
const look=id=>{
 const t=trees.find(t=>t.id===id),e=t.lay?.elements,r=fragile20.down.get(id)||null;
 return{down:r,firm:solidsNear(t.x,t.z).includes(t),blocks:collision(t.x,t.z,.3),lay:e?[...e]:null,
  // Высота корня и вершины над снегом у лежащего.
  ends:e?[0,15].map(k=>{const x=e[12]+e[4]*k,y=e[13]+e[5]*k,z=e[14]+e[6]*k;return y-village.surface(x,z)}):null,far:e?Math.hypot(e[12]-t.x,e[14]-t.z):0,
  scar:marks21.some(q=>q.t===t),snow:loose21.m.visible}
};
// Одно дерево посреди пустого леса глазами с расстояния dist: как есть, стоя и без него. Разница кадров — это само дерево и его
// ближняя тень. Вернёт, сколько точек оно занимает и докуда поднимается: в метрах над снегом там, где оно лежит или стоит.
const seen=(id,dist)=>{
 const t=trees.find(t=>t.id===id),o=fragile20.items.get(id),lay=t.lay,all=[...forestGrid],p=cam.position.clone(),q=cam.quaternion.clone(),shown=auto.root.visible,snowing=snowfall.visible,W=320,H=180,c=document.createElement('canvas');c.width=W;c.height=H;
 const e=lay.elements,X=t.x,Z=t.z,up=Math.max(3,dist*.2),side=Math.atan2(e[4],e[6])+Math.PI/2,g=c.getContext('2d',{willReadFrequently:true});
 forestGrid.clear();auto.root.visible=snowfall.visible=loose21.m.visible=false;
 cam.position.set(X+Math.sin(side)*dist,Math.max(0,terrain46(X,Z))+up,Z+Math.cos(side)*dist);cam.lookAt(X,2,Z);cam.updateMatrixWorld();
 const shot=()=>{treeTick=-1;drawTrees(performance.now()/1000);post.render(scene,cam);g.drawImage(ren.domElement,0,0,W,H);return g.getImageData(0,0,W,H).data};
 fallen21.delete(o);const none=shot();fallen21.add(o);const lies=shot();
 fallen21.delete(o);t.lay=null;forestGrid.set(keyAt(t.x,t.z),[t]);const stands=shot();t.lay=lay;fallen21.add(o);
 forestGrid.clear();for(const [k,v] of all)forestGrid.set(k,v);
 const line=y=>(1-V(X,y,Z).project(cam).y)/2*H,low=line(0),metre=(low-line(5))/5;
 const diff=a=>{let n=0,top=H;for(let i=0;i<a.length;i+=4)if(Math.abs(a[i]-none[i])+Math.abs(a[i+1]-none[i+1])+Math.abs(a[i+2]-none[i+2])>24){n++;top=Math.min(top,i/4/W|0)}return{n,top:n?(low-top)/metre:0}};
 cam.position.copy(p);cam.quaternion.copy(q);cam.updateMatrixWorld();auto.root.visible=shown;snowfall.visible=snowing;treeTick=-1;
 return{lies:diff(lies),stands:diff(stands),h:t.height}
};
// Дальняя карта теней вокруг дерева, когда в лесу нет других: 100 на 100 метров, точка — метр. Возвращает затенённые места.
const shade=(x,z)=>{
 const S=100,to=new T.WebGLRenderTarget(S,S),m=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({depthTest:false,uniforms:{map:{value:far.U.farShade.value},spot:{value:far.U.farSpot.value},at:{value:new T.Vector2(x,z)}},vertexShader:'varying vec2 q;void main(){q=position.xy*50.;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:'uniform sampler2D map;uniform vec4 spot;uniform vec2 at;varying vec2 q;void main(){gl_FragColor=vec4(texture2D(map,(at+q-spot.xy)*spot.z+.5).r,0.,0.,1.);}'}));
 m.frustumCulled=false;const s=new T.Scene(),was=ren.getRenderTarget(),a=new Uint8Array(S*S*4),out=[];s.add(m);ren.setRenderTarget(to);ren.render(s,cam);ren.readRenderTargetPixels(to,0,0,S,S,a);ren.setRenderTarget(was);to.dispose();m.material.dispose();
 for(let i=0;i<S*S;i++)if(a[i*4]>25)out.push([x-49.5+i%S,z-49.5+(i/S|0)]);return out
};

let first,record,lies;
await withGame({w:640,h:360},async game=>{
 // Полдень и ясная тихая погода: тени чёткие, кадры сравнимы.
 await game.run('mskHour=()=>12;weather.clock=()=>0');
 await game.run(()=>{const o=fragile20.knock;window.took=[];fragile20.knock=(h,...a)=>{took.push([h.id,h.speed*3.6]);return o(h,...a)}});
 console.log('Предметы');
 first=await game.run(list);const n=k=>first.filter(o=>o[1]===k).length;
 ok('ломкие все деревья до 20 см и ни одного толще',n('tree10')>150&&n('tree15')>300&&n('tree20')>900&&await game.run(()=>trees.every(t=>t.dressed||(t.r<=.1)===fragile20.items.has(t.id))),n('tree10')+', '+n('tree15')+' и '+n('tree20'));
 ok('молодые деревья теперь твёрдые',await game.run(()=>trees.every(t=>t.dressed||t.id&&solidsNear(t.x,t.z).includes(t)&&collision(t.x,t.z,.3))));

 // Секунды игры, а не часов: на занятом компьютере она идёт медленнее, и машина не успевает доехать.
 const ride=sec=>game.run(sec=>new Promise(done=>{let t=0,last;const f=now=>{t+=Math.min(.06,(now-(last??now))/1000);last=now;t<sec?requestAnimationFrame(f):done()};requestAnimationFrame(f)}),sec);
 const hit=async(o,kmh,sec=1.2,d=8)=>{await game.seat(0,{x:o.x+Math.sin(o.yaw)*d,z:o.z+Math.cos(o.yaw)*d,yaw:o.yaw,speed:kmh/3.6});await ride(sec);return{at:await game.where(),lost:await game.run(id=>took.filter(t=>t[0]===id).at(-1)?.[1],o.id),now:await game.run(look,o.id)}};
 const down=[],mass=await game.run(()=>carImpact.bodies[0].m/1300);
 for(const [name,lo,hi,birch,kmh,from,to] of [['Молодая ель до 10 см',4,10,false,40,.5,1.6],['Ель 10–15 см',11,15,false,60,3,5],['Берёза 15–20 см',15.5,19.9,true,62,7.4,10.6]]){
  const o=await game.run(pick,lo,hi,birch);if(!ok(name+': нашлась',!!o))continue;
  if(lo>15){const slow=await hit(o,30);ok('на 30 км/ч останавливает машину и стоит',slow.at.kmh<8&&!slow.now.down?.v&&slow.now.firm,slow.at.kmh.toFixed(0)+' км/ч');ok('с веток сыплется снег, на коре след',slow.now.snow&&slow.now.scar)}
  const r=await hit(o,kmh);ok('на '+kmh+' км/ч падает и отнимает '+(lo>15?'8–10':lo>10?'около 4':'около 1')+' км/ч',r.now.down&&r.lost*mass>=from&&r.lost*mass<=to,(r.lost*mass)?.toFixed(1)+' км/ч, ствол '+o.cm.toFixed(0)+' см');
  await game.wait(1.6);down.push({...o,end:await game.run(look,o.id)})
 }
 for(const {end} of down)ok('лежит на снегу, на его месте пусто',end.lay&&!end.firm&&!end.blocks&&end.ends.every(y=>y>-.4&&y<.9),'корень '+end.ends[0].toFixed(2)+' м, вершина '+end.ends[1].toFixed(2)+' м, отлетело на '+end.far.toFixed(1)+' м');
 record=down.map(o=>o.end.down);lies=down.map(o=>o.end.lay);
 ok('след на коре ушёл вместе с деревом',!down.at(-1).end.scar);

 console.log('\nСо стороны');
 for(const [i,o] of down.slice(1).entries())for(const dist of [20,50,90,170]){
  const v=await game.run(seen,o.id,dist);
  ok(dist+' м: видно лежащим, стоячей картинки нет',v.lies.n>=(dist<100?20:i?0:5)&&v.lies.top<Math.min(3.4,v.h*.4)&&v.stands.top>v.h*.6,'лежит до '+v.lies.top.toFixed(1)+' м, '+v.lies.n+' точек; стояло бы до '+v.stands.top.toFixed(1)+' м')
 }

 console.log('\nТень');
 {
  // Машина в стороне: ближняя карта теней до дерева не достаёт, тень рисует дальняя.
  const o=down[1],to=await game.run(o=>{for(let k=0;k<48;k++){const a=k*Math.PI/24,x=o.x+Math.sin(a)*75,z=o.z+Math.cos(a)*75;if(!solidsNear(x,z,3).length)return{x,z,yaw:a}}},o);
  await game.seat(0,to);
  const shot=async()=>{await game.run(()=>{far.redraw(null)});await game.wait(1.2);return game.run(shade,o.x,o.z)};
  await game.run(id=>{window.kept=[trees.slice(),trees.find(t=>t.id===id),[...forestGrid]];trees.splice(0,trees.length);forestGrid.clear()},o.id);const none=new Set((await shot()).map(String));
  await game.run(()=>{trees.push(kept[1])});const lying=(await shot()).filter(p=>!none.has(String(p)));
  await game.run(()=>{kept[3]=[...fallen21];fallen21.clear();kept[4]=kept[1].lay;kept[1].lay=null});const stood=(await shot()).filter(p=>!none.has(String(p)));
  await game.run(()=>{kept[1].lay=kept[4];for(const o of kept[3])fallen21.add(o);trees.splice(0,1,...kept[0]);for(const [k,v] of kept[2])forestGrid.set(k,v);far.redraw(null)});
  // Как далеко тень от ствола: у стоячего она зимой длиннее самого дерева.
  const e=lies[1],away=l=>Math.max(0,...l.map(([x,z])=>{const k=Math.max(0,Math.min(15,((x-e[12])*e[4]+(z-e[14])*e[6])/(e[4]**2+e[6]**2)));return Math.hypot(x-e[12]-e[4]*k,z-e[14]-e[6]*k)}));
  ok('тень лежит вместе с деревом, от стоячего ничего не осталось',lying.length>8&&away(lying)<7&&away(stood)>14,'до '+away(lying).toFixed(0)+' м от ствола, у стоячего была бы до '+away(stood).toFixed(0)+' м')
 }

 console.log('\nТолще 20 см');
 {
  const o=await game.run(pick,20.1,26,false),r=await hit(o,150,.7);
  ok('на 150 км/ч стоит, машина тоже',!r.now.down&&r.now.firm&&!r.now.lay&&!r.lost&&Math.hypot(r.at.x-o.x,r.at.z-o.z)<7,'ствол '+o.cm.toFixed(0)+' см');ok('с веток сыплется снег, на коре след',r.now.snow&&r.now.scar)
 }
 for(const [name,x,z] of [['у перекрёстка',-21,-19],['на площади',120,-120]]){
  const o=await game.run((x,z)=>{const t=trees.filter(t=>t.dressed&&t.id).sort((a,b)=>Math.hypot(a.x-x,a.z-z)-Math.hypot(b.x-x,b.z-z))[0];if(Math.hypot(t.x-x,t.z-z)>2)return null;
   let best=null,far=0;for(let k=0;k<48;k++){const yaw=k*Math.PI/24;let q=1.5;while(q<14&&!solidsNear(t.x+Math.sin(yaw)*q,t.z+Math.cos(yaw)*q,1.2).some(b=>Math.hypot(b.x-t.x,b.z-t.z)>1))q+=.5;if(q>far){far=q;best=yaw}}return{id:t.id,x:t.x,z:t.z,yaw:best,far}},x,z);
  if(!ok('наряженная ель '+name+' нашлась',!!o))continue;
  let whole=true;for(const kmh of [50,120]){const r=await hit(o,kmh,.8,Math.min(8,o.far-1));whole=whole&&!r.now.down&&r.now.firm&&!r.now.lay&&Math.hypot(r.at.x-o.x,r.at.z-o.z)<6}
  ok('и не ломается',whole&&await game.run(id=>!fragile20.items.has(id),o.id))
 }

 console.log('\nВозврат');
 {
  // Высокое видно за 330 метров, поэтому машина ждёт дальше.
  await game.seat(0,await game.run(l=>{for(const t of trees)if(l.every(o=>Math.hypot(o.x-t.x,o.z-t.z)>420)&&!solidsNear(t.x+6,t.z,3).length)return{x:t.x+6,z:t.z,yaw:0}},down));await game.run(ids=>{for(const id of ids)fragile20.down.get(id).at-=301e3},down.map(o=>o.id));await game.wait(1.5);
  const now=[];for(const o of down)now.push(await game.run(look,o.id));ok('через пять минут снова стоят и твёрдые',now.every(q=>!q.down&&!q.lay&&q.firm),now.map(q=>[!!q.down,!!q.lay,q.firm]).join(' '))
 }
 ok('ошибок страницы нет',!game.errors.length,game.errors.join(' | '))
});
// Другой игрок с другим сохранением.
await withGame({w:640,h:360,built:false},async game=>{
 console.log('\nДругой игрок');
 ok('номера, места и толщина те же',JSON.stringify(await game.run(list))===JSON.stringify(first),first.length+' деревьев');
 await game.run(l=>l.forEach(r=>fragile20.put({...r,at:performance.now()-9000})),record);await game.wait(.4);
 for(const [i,r] of record.entries()){const q=await game.run(look,r.id);ok('по записи лежит так же',q.lay?.every((v,k)=>Math.abs(v-lies[i][k])<.25)&&!q.firm)}
 ok('ошибок страницы нет',!game.errors.length,game.errors.join(' | '))
});
console.log(bad?'\nНе прошло: '+bad:'\nВсё в порядке');process.exit(bad?1:0);

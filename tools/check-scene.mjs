// Сцена аварии в настоящей игре, в скрытом окне: node tools/check-scene.mjs. Около минуты, нужны Edge и Windows.
// Время, пропуск и выбор ракурса подробно проверяет check-shot.mjs. Здесь — восемь случаев прототипа от начала до конца,
// закрыта ли машина на самой картинке, клавиши, меню, салон, взгляд назад, друзья и переключатель в «Настройках».
// node tools/check-scene.mjs папка — ещё и сохранить снимки восьми случаев.
import fs from 'node:fs';import path from 'node:path';import {withGame} from './game.mjs';
let bad=0;const ok=(name,good,text='')=>{if(!good)bad++;console.log((good?'  да  ':'  НЕТ ')+name.padEnd(62)+' '+text);return good};
const DIR=process.argv[2];if(DIR)fs.mkdirSync(DIR,{recursive:true});

// ---------- Код на странице ----------
// После каждого кадра игры зовёт window.after. Так видно ровно то, что нарисовано.
const tools=()=>{
 const frame=animate;animate=now=>{frame(now);window.after?.(now)};
 // Какая доля машины видна сквозь деревья, стены и снег: машину красим одним цветом и считаем её точки со всем миром и без него.
 // Смотрим на оттенок: сквозь позёмку и снегопад цвет бледнеет, но машина видна. Снежная пыль не в счёт: размер её точек задан
 // для целого экрана, и на маленькой картинке она превратилась бы в сплошную пелену.
 const W=256,H=144,rt=new THREE.WebGLRenderTarget(W,H),px=new Uint8Array(W*H*4),paint=new THREE.MeshBasicMaterial({color:0xff00ff,fog:false,toneMapped:false,side:THREE.DoubleSide});
 const count=()=>{ren.setRenderTarget(rt);ren.clear();ren.render(scene,cam);ren.readRenderTargetPixels(rt,0,0,W,H,px);ren.setRenderTarget(null);let n=0;for(let i=0;i<px.length;i+=4)if(px[i]-px[i+1]>45&&px[i+2]-px[i+1]>45)n++;return n};
 window.visible=()=>{
  const mine=[],keep=new Set();auto.root.traverse(m=>{if(!m.isMesh||m===auto.root.userData.shade||m.material.transparent||m.isPoints)return;for(let p=m;p;p=p.parent)if(!p.visible)return;mine.push([m,m.material])});
  for(const [m] of mine){m.material=paint;keep.add(m)}for(let p=auto.root;p;p=p.parent)keep.add(p);
  const dust=scene.children.filter(o=>o.isPoints&&o.visible);for(const o of dust)o.visible=false;
  const all=count(),off=[];for(const o of scene.children)if(o!==auto.root&&!o.isLight&&o.visible){o.visible=false;off.push(o)}const own=count();
  for(const o of [...off,...dust])o.visible=true;for(const [m,k] of mine)m.material=k;return own?{part:all/own,size:own/W/H}:{part:0,size:0}
 };
 // Секунды — по часам игры: кадр у неё не длиннее .06 с, поэтому на занятом компьютере всё в ней идёт медленнее.
 // Записывает каждый кадр, пока не кончится сцена и ещё more секунд, но не дольше sec. shots — на каких секундах сцены снять кадр.
 window.record=(sec,{more=.4,shots=[],look=true}={})=>new Promise(done=>{
  const log=[],pics=[];let from=0,last=0,start=0,end=0,n=0,hit=0;
  window.after=ms=>{
   const now=from+=last?Math.min(60,ms-last):1;last=ms;
   if(scene05.on&&!start)start=now;if(start&&!scene05.on&&!end)end=now;
   const q={t:start?(now-start)/1000:-1,on:scene05.on,shot:!!scene05.shot,rate:scene05.rate,stage:moves.stage,run:!!moves.run,x:state.x,z:state.z,kmh:Math.hypot(state.v,state.side)*3.6,eye:cam.position.toArray(),far:Math.hypot(cam.position.x-state.x,cam.position.z-state.z),hud:+getComputedStyle(document.querySelector('#hud')).opacity};
   if(look&&q.shot&&n++%7===0)Object.assign(q,visible());
   // Без сцены снимаем с мига удара.
   if(!hit&&(start||Object.values(carDamage().zones).some(Boolean)))hit=now;
   if(shots.length&&hit&&(now-hit)/1000>=shots[0]){shots.shift();pics.push(ren.domElement.toDataURL('image/jpeg',.9))}
   log.push(q);
   if(now>sec*1000||end&&now-end>more*1000){window.after=null;done({log,pics,zones:{...carDamage().zones},long:start?((end||now)-start)/1000:0,ended:!!end})}
  }
 });
 // Поставить машину боком: path — куда едет, slip — на сколько градусов развёрнута от пути. Обломки прошлых случаев убираем:
 // дерево у трёх случаев одно, и капот от прошлого удара закрывал бы машину.
 window.put=({x,z,yaw,kmh,slip=0,spin=0})=>{const b=slip*Math.PI/180,V=kmh/3.6;Object.assign(state,{x,z,yaw:yaw+b,v:V*Math.cos(b),side:V*Math.sin(b),spin,steer:0});held={};last=null;calm03();settle46();look=0;chain=0;debris.clear()};
};
// Тонкое дерево, за ним по прямой толстое: первое машина ломает, и оно падает уже в сцене. Берётся место, где чужих стволов
// вокруг меньше всего, а сломанное дерево крупнее: густой лес проверяет check-shot.mjs.
const pair=()=>{
 const all=[...new Set([...hardGrid.values()].flatMap(s=>[...s]))].filter(t=>t.kind==='tree'&&!t.dressed&&Math.max(Math.abs(t.x),Math.abs(t.z))<1000);let best=null,top=-1e9;
 for(const a of all)if(a.r>.055&&a.r<=.1)for(const b of all)if(b.r>.12&&b!==a){
  const dx=b.x-a.x,dz=b.z-a.z,l=Math.hypot(dx,dz);if(l<5.5||l>8.5)continue;
  const ux=dx/l,uz=dz/l,x=a.x-ux*5.5,z=a.z-uz*5.5;let free=true;
  for(let d=-2;d<l+5.5-2&&free;d++)if(terrain46(x+ux*d,z+uz*d)>.45||solidsNear(x+ux*d,z+uz*d,1.6).some(o=>o!==a&&o!==b&&Math.hypot(o.x-x-ux*d,o.z-z-uz*d)<1.5+(o.r||Math.hypot(o.hw,o.hl))))free=false;
  const n=free?a.r*20-solidsNear(b.x,b.z,7).length:-1e9;if(n>top){top=n;best={x,z,yaw:Math.atan2(-ux,-uz),kmh:85,thin:a.id,name:'сквозь тонкое в толстое'}}
 }
 return best
};
// Восемь случаев прототипа. Своих предметов прототипа в игре нет: для края и кучи они ставятся на время проверки.
const cases=()=>{
 const deg=180/Math.PI,back=(x,z,yaw,left,d)=>({x:x+Math.sin(yaw)*d-Math.cos(yaw)*left,z:z+Math.cos(yaw)*d+Math.sin(yaw)*left,yaw});
 // Та же ёлка у лесной дороги, что и в прототипе.
 let tree=null,near=9;for(const t of new Set([...hardGrid.values()].flatMap(s=>[...s]))){const d=Math.hypot(t.x+307.1,t.z+338.7);if(t.kind==='tree'&&d<near){near=d;tree=t}}
 const into=(kmh,left=0)=>({...back(tree.x,tree.z,.697,left,2.4+tree.r+.6),kmh});
 let wall=null;for(const b of buildings08)if(!b.store&&b.w>18&&!wall)for(const s of [-1,1]){const z=b.z+s*(b.d/2+1.9);let free=true;for(let x=b.x-b.w/2-3;x<b.x+b.w/2+4&&free;x++)if(Math.abs(terrain46(x,z))>.35||solidsNear(x,z,1.5).some(o=>o.x!==b.x||o.z!==b.z))free=false;if(free&&!wall)wall={x:b.x-b.w/2+3,z,yaw:-Math.PI/2+s*.27,kmh:70}}
 const road=(k,off,fwd=0)=>{const p=loop[k],f=curveFrame(loop,k,true);return{x:p.x+f.x*off-Math.sin(f.yaw)*fwd,z:p.z+f.z*off-Math.cos(f.yaw)*fwd,yaw:f.yaw}};
 // Низкий край: бордюр поперёк пути на лесной дороге.
 const k=road(1170,0);solid(k.x,k.z-7,10,.58,.33);
 // Куча 1,2 м у края дороги, как в прототипе: добавка к рельефу.
 const h=road(1088,4.75),heap=ground46;ground46=(x,z)=>{const X=x-h.x,Z=z-h.z,c=Math.cos(h.yaw),s=Math.sin(h.yaw),a=(X*c-Z*s)/1.75,b=(X*s+Z*c)/4.2,r=a*a+b*b;return heap(x,z)+(r<1?1.2*(1-r)**2*(1+r):0)};world03.clear();
 return[
  {name:'дерево в лоб 40',...into(40)},{name:'дерево в лоб 60',...into(61),scene:true},{name:'дерево в лоб 90',...into(90),scene:true},{name:'дерево углом',...into(72,.62),scene:true},
  {name:'стена вскользь',...wall},{name:'боком в вал',...road(1098,0,44.5),kmh:110,slip:1.5*deg,scene:true,roll:true},
  {name:'боком о край',x:k.x,z:k.z-3.4,yaw:0,kmh:79,slip:90,scene:true,roll:true},{name:'на кучу боком',...back(h.x,h.z,h.yaw,1.02,7),kmh:70,roll:true}
 ]
};

await withGame({w:1280,h:720},async game=>{
 await game.run(tools);await game.seat(0);await game.run('mskHour=()=>12.4');const list=await game.run(cases);
 // Сразу после запуска кузов ещё готовится мяться, см. dents.js: на снимках вмятин бы не было. Ждём и шейдеры мира и зеркал,
 // которые игра собирает в фоне, см. warmCabin(): иначе они попали бы в счёт новых.
 for(let i=0;i<60&&!await game.run('dents.ready(auto)&&!warmList.length');i++)await game.wait(.5);
 // Камера сцены сразу смотрит туда, куда игрок ещё не смотрел. Сборка шейдера на ходу — остановка на треть секунды.
 const fresh=await game.run(()=>new Promise(done=>{
  Object.assign(state,{x:-303,z:-333.6,yaw:.697,v:0,side:0,spin:0});calm03();settle46();drag=true;let n=0,from=0;
  const f=()=>{if(++n===5)from=ren.info.programs.length;if(n<150){look=n/140*2*Math.PI;requestAnimationFrame(f);return}drag=false;look=0;done(ren.info.programs.length-from)};f()
 }),{limit:60});
 ok('мир вокруг готов к любому ракурсу: новых шейдеров нет',!fresh,'новых '+fresh);
 console.log('Восемь случаев');
 for(const [i,c] of list.entries()){
  const r=await game.run((c,shots)=>{put(c);return record(6,{shots})},c,DIR?[.15,.55,1,1.6,2.4,3.4]:[],{limit:40}),on=r.log.filter(q=>q.on),shot=on.filter(q=>q.shot),seen=shot.filter(q=>q.part!==undefined);
  r.pics.forEach((p,k)=>fs.writeFileSync(path.join(DIR,(i+1)+'-'+c.name.replaceAll(' ','-')+'-'+(k+1)+'.jpg'),Buffer.from(p.split(',')[1],'base64')));
  if(!on.length){ok(c.name+': сцены нет, руль у игрока',!c.scene,JSON.stringify(r.zones)+', дальше '+r.log.at(-1).stage);continue}
  const flip=r.long>2.62,low=Math.min(...seen.map(q=>q.part)),mean=seen.reduce((a,q)=>a+q.part,0)/seen.length;
  ok(c.name+': сцена укладывается в свою длину',r.ended&&(r.long>=1.95&&r.long<=2.62||c.roll&&flip&&r.long<=4.1),r.long.toFixed(2)+' с, время ×'+Math.min(...on.map(q=>q.rate)).toFixed(2)+', дальше «'+(r.log.at(-1).stage||'едет')+'»');
  ok('  машину ничто не закрывает',mean>.8&&seen.filter(q=>q.part<.6).length<=seen.length*.08&&seen.every(q=>q.size>.012),'видно '+Math.round(mean*100)+' %, хуже всего '+Math.round(low*100)+' %, в кадре '+(seen.reduce((a,q)=>a+q.size,0)/seen.length*100).toFixed(1)+' % экрана');
  ok('  экран езды убран и вернулся',shot.some(q=>q.hud<.05)&&r.log.at(-1).hud>.9,'')
 }
 console.log('Дерево падает в сцене');
 {
  // Чиним: после восьми аварий машина без колёс тормозит сама и до толстого дерева доезжает слишком медленно.
  const c=await game.run(pair),r=await game.run((c,shots)=>{carCrash.mend(carDamage());put(c);return record(6,{shots})},c,DIR?[.15,.55,1,1.6]:[],{limit:40}),seen=r.log.filter(q=>q.part!==undefined),mean=seen.reduce((a,q)=>a+q.part,0)/seen.length;
  r.pics.forEach((p,k)=>fs.writeFileSync(path.join(DIR,'9-'+c.name.replaceAll(' ','-')+'-'+(k+1)+'.jpg'),Buffer.from(p.split(',')[1],'base64')));
  ok('тонкое сломано, о толстое — сцена',r.ended&&await game.run(id=>fragile20.down.has(id),c.thin),r.long.toFixed(2)+' с');
  ok('  упавшее машину не закрывает',mean>.8&&seen.filter(q=>q.part<.6).length<=seen.length*.08,'видно '+Math.round(mean*100)+' %, хуже всего '+Math.round(Math.min(...seen.map(q=>q.part))*100)+' %')
 }
 ok('ошибок страницы нет',!game.errors.length,game.errors.join(' | '))
});
console.log(bad?'\nНе прошло: '+bad:'\nВсё в порядке');process.exit(bad?1:0);

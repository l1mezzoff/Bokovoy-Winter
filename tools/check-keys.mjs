// Сцена аварии и всё, что вокруг неё, в настоящей игре: node tools/check-keys.mjs. Около минуты, нужны Edge и Windows.
// Пропуск, Esc и меню, R, салон, взгляд назад, окно заказа, друг рядом, переключатель «Сцена аварии».
// Клавиши настоящие. Сами ракурсы и длину восьми случаев проверяет check-scene.mjs.
import {withGame} from './game.mjs';
let bad=0;const ok=(name,good,text='')=>{if(!good)bad++;console.log((good?'  да  ':'  НЕТ ')+name.padEnd(64)+' '+text);return good};

// ---------- Код на странице ----------
const tools=()=>{
 // Ёлка у лесной дороги: в неё машина бьётся на 90 км/ч.
 let tree=null,near=9;for(const t of new Set([...hardGrid.values()].flatMap(s=>[...s]))){const d=Math.hypot(t.x+307.1,t.z+338.7);if(t.kind==='tree'&&d<near){near=d;tree=t}}
 // Поставить машину в back метрах от дерева носом к нему.
 window.stand=(back,kmh=0)=>{const yaw=.697,d=2.4+tree.r+back;Object.assign(state,{x:tree.x+Math.sin(yaw)*d,z:tree.z+Math.cos(yaw)*d,yaw,v:kmh/3.6,side:0,spin:0,steer:0});held={};last=null;calm03();settle46();look=0};
 // Секунды — по часам игры: кадр у неё не длиннее .06 с, поэтому на занятом компьютере она отстаёт от настенных.
 const clock=f=>{let t=0,last=0;const step=ms=>{t+=last?Math.min(60,ms-last)/1000:0;last=ms;if(!f(t))requestAnimationFrame(step)};requestAnimationFrame(step)};
 // Нажать клавишу в этот самый миг: команда снаружи идёт до окна сколько угодно, и сцена за это время кончается сама.
 const tap=code=>{if(code)for(const type of ['keydown','keyup'])document.body.dispatchEvent(new KeyboardEvent(type,{code,bubbles:true,cancelable:true}))};
 // Дождаться sec секунд сцены и нажать code.
 window.real05=(sec,code)=>new Promise(done=>clock(t=>{if(scene05.on&&scene05.real<sec&&t<9)return false;const was=scene05.on;tap(code);done(was);return true}));
 // Разогнать в дерево и дождаться sec секунд сцены, а без неё — sec секунд после удара. Возвращает, что в этот миг на экране, и нажимает code.
 window.crash=(sec=0,back=3,code='')=>new Promise(done=>{
  stand(back,90);
  let hit=-1;clock(t=>{if(hit<0&&moves.run)hit=t;if(hit>=0&&(scene05.on?scene05.real>=sec:t-hit>=sec)||t>5){const at=look05();tap(code);done(at);return true}})
 });
 // Что сейчас на экране. ahead — камера перед машиной (1) или сзади (−1), far — как далеко.
 window.look05=()=>{const x=cam.position.x-state.x,z=cam.position.z-state.z,far=Math.hypot(x,z);return{on:scene05.on,shot:!!scene05.shot,rate:scene05.rate,run:!!moves.run,stage:moves.stage,active,view,walking,far,ahead:-(x*Math.sin(state.yaw)+z*Math.cos(state.yaw))/far,v:state.v,side:state.side,x:state.x,z:state.z,tau:moves.run?moves.run.tau:-1,seen:mine73().root.visible,hud:+getComputedStyle(document.querySelector('#hud')).opacity,zones:JSON.stringify(carDamage().zones),job:!jobs10.hidden,up:moves.run?moves.pose.up:1}};
 // Записывает каждый кадр sec секунд.
 window.watch=sec=>new Promise(done=>{const log=[];clock(t=>{log.push({t,...look05()});if(t<sec)return false;done(log);return true})})
};
const now=game=>game.run('look05()');

await withGame({w:960,h:540},async game=>{
 await game.run(tools);await game.seat(0);
 const crash=(sec,...a)=>game.run((sec,...a)=>crash(sec,...a),sec,...a);
 await game.wait(.3);const plain=await now(game);

 console.log('Пропуск');
 {
  await crash(.5,3,'KeyC');await game.wait(.1);const a=await now(game);
  ok('в первую секунду клавиша ничего не делает',a.on&&a.shot&&a.view===0,'камера '+a.view);
  await game.run("real05(1.05,'KeyC')");await game.wait(.05);const b=await now(game);
  ok('после первой секунды любая клавиша возвращает руль',!b.on&&!b.run&&!b.stage&&b.view===0,'камера '+b.view+', до машины '+b.far.toFixed(1)+' м');
  ok('  камера обычная, сзади',Math.abs(b.far-plain.far)<.6&&b.ahead<-.8,b.far.toFixed(1)+' м');
  await game.press('KeyC');await game.wait(.05);ok('  а следующая уже переключает камеру',(await now(game)).view===1);await game.run('view=0')
 }
 {
  await crash(.4);await game.hold('KeyS');await game.run("real05(1.05,'KeyF')");await game.wait(.9);const a=await now(game);await game.hold('');
  ok('зажатая в сцене клавиша действует сразу после неё',!a.on&&!a.walking&&a.v<-.6,'назад '+(-a.v*3.6).toFixed(0)+' км/ч')
 }
 {
  await crash(1.15,3,'KeyR');await game.wait(.2);const a=await now(game);
  ok('R после первой секунды сразу ставит на дорогу',!a.on&&!a.run&&Math.abs(a.v)<.1&&a.far<9,'')
 }

 console.log('\nEsc и меню');
 {
  await crash(.5,3,'Escape');await game.wait(.1);const a=await now(game);await game.wait(.8);const b=await now(game);
  ok('Esc сразу открывает меню, авария в нём стоит',!a.active&&a.on&&b.tau===a.tau);
  await game.press('Escape');await game.wait(.15);const c=await now(game);const log=await game.run('watch(2.2)',{limit:30}),end=log.findIndex(q=>!q.on);
  ok('  после меню сцена продолжается и кончается сама',c.active&&c.on&&c.shot&&end>0&&log[end].t>.9&&log[end].t<2,'ещё '+(log[end]?.t??0).toFixed(1)+' с');
  await crash(1.2,3,'Escape');await game.wait(.1);const d=await now(game);await game.press('Escape');await game.wait(.1);const e=await now(game);
  ok('Esc после первой секунды: и меню, и конец сцены',!d.active&&!d.on&&e.active&&!e.on&&!e.shot&&Math.abs(e.far-plain.far)<.8);
  await crash(.5,3,'Escape');await game.wait(.05);await game.run('enterGarage();play()');await game.wait(.5);const f=await now(game);
  ok('из меню в гараж посреди сцены: сцены больше нет',!f.on&&!f.shot&&!f.run&&f.rate===1&&f.hud>.05,'');
  await game.seat(0)
 }

 console.log('\nКамеры');
 {
  await game.run('view=1');await game.wait(.3);const a=await now(game);const b=await crash(.9);await game.run('watch(1.6)',{limit:30});const c=await now(game);
  ok('из салона сцена видна снаружи, машина целиком',b.shot&&b.far>2.6&&b.seen,b.far.toFixed(1)+' м');
  ok('  и потом снова салон',!c.on&&c.view===1&&Math.abs(c.far-a.far)<.15&&c.seen===a.seen,c.far.toFixed(2)+' м, было '+a.far.toFixed(2));
  // Прежние камеры — у того же дерева, без аварии.
  for(const v of [2,3]){await game.run(v=>{view=v;stand(.3)},v);await game.wait(.7);const a=await now(game);await crash(1.1,3,'KeyC');await game.wait(.1);const c=await now(game);ok('камера '+(v+1)+' после сцены та же',!c.on&&c.view===v&&Math.abs(c.far-a.far)<.5&&Math.abs(c.ahead-a.ahead)<.1,c.far.toFixed(1)+' м, было '+a.far.toFixed(1))}
  await game.run('view=0');await crash(1.1,3,'KeyC');await game.hold('KeyX');await game.wait(.25);const x=await now(game);await game.hold('');await game.wait(.25);const y=await now(game);
  ok('X после сцены смотрит назад, отпустил — вперёд',x.ahead>.8&&y.ahead<-.8)
 }

 console.log('\nЗаказ, грузовик и друг');
 {
  await game.run('start10(false);spawn(false);walking=false;play()');await crash(1.1,3,'KeyC');await game.press('KeyJ');await game.wait(.1);const a=await now(game);await game.press('KeyJ');await game.wait(.1);const b=await now(game);
  ok('окно заказа по J после сцены открывается и закрывается',a.job&&!b.job&&b.active);await game.run('end10(false)')
 }
 {
  // Кабина не влезает в камеру легковой: снаружи грузовик виден с 6 м и дальше.
  await game.seat('truck');await game.wait(.3);const was=await now(game),a=await crash(.9,8);ok('у грузовика та же сцена, камера дальше',a.on&&a.run&&a.shot&&a.seen&&a.far>5,a.far.toFixed(1)+' м');
  await game.run("real05(1.05,'KeyC')");await game.wait(.1);const b=await now(game);ok('  после пропуска снова его камера, заказ на месте',!b.on&&!b.shot&&b.view===0&&Math.abs(b.far-was.far)<1&&b.ahead<-.8&&await game.run('truckMode&&jobActive'),b.far.toFixed(1)+' м, было '+was.far.toFixed(1));await game.seat(0)
 }
 {
  await game.run(()=>{let n=0;const p=[...Array(21).fill(0)];window.friend=setInterval(()=>{const d=[state.x+30,state.z+30,0,0,1,0xff0000,0,0,0,0,0,0,-1,0xffffff,-1,1,0,0,0,1,0];receive('друг',++n,0,d)},40)});
  await game.wait(.3);const n=await game.run('guests.size');await crash(0);const log=await game.run('watch(1.1)',{limit:30});await game.run("real05(1.05,'KeyC')");const after=await game.run('watch(.5)',{limit:30});
  ok('с другом камера та же, а время обычное',n===1&&log.some(q=>q.shot)&&log.every(q=>q.rate===1),'гостей '+n+', кадров сцены '+log.filter(q=>q.shot).length+' из '+log.length+', время ×'+Math.min(...log.map(q=>q.rate)).toFixed(2));
  ok('  пропуск возвращает обычную камеру',after.slice(3).every(q=>!q.on&&!q.shot));
  await game.run('clearInterval(friend);drop("друг")')
 }

 console.log('\nНастройка');
 {
  const row=()=>game.run(()=>[...document.querySelectorAll('button')].find(b=>b.offsetParent&&b.dataset.k==='scene')?.textContent);
  const flip=async()=>{await game.run("pause('cog')");await game.wait(.1);const was=await row();await game.run(()=>[...document.querySelectorAll('button')].find(b=>b.dataset.k==='scene').click());const now=await row();await game.run('play()');return[was,now]};
  // Оба раза кузов целый: битый мнётся и отскакивает уже иначе.
  const mend=()=>game.run('carCrash.mend(carDamage());0');await mend();const on=await crash(2.7),[was,then]=await flip();
  ok('«Сцена аварии» есть в «Настройках» и по умолчанию включена',was==='Сцена аварииВключена'&&then==='Сцена аварииВыключена',was+' → '+then);
  await mend();await crash(0);const log=await game.run('watch(2.7)',{limit:30}),off=log.at(-1);
  ok('без сцены камера обычная, время тоже',log.every(q=>!q.on&&!q.shot&&q.rate===1&&q.view===0&&q.ahead<-.7&&q.hud>.9),'до машины '+Math.min(...log.map(q=>q.far)).toFixed(1)+'–'+Math.max(...log.map(q=>q.far)).toFixed(1)+' м');
  ok('  а удар и повреждения те же',off.zones===on.zones&&Math.hypot(off.x-on.x,off.z-on.z)<.4,Math.hypot(off.x-on.x,off.z-on.z).toFixed(2)+' м между местами, '+(off.zones===on.zones?off.zones:on.zones+' и '+off.zones));
  await game.reload();await game.run(tools);await game.seat(0);const again=await crash(.6);
  ok('  выбор сохраняется',!again.on&&await game.run('gameMenu.scene')===false&&await game.run("localStorage.getItem('bokScene')")==='0');
  // Камеру сцена ставит не позже .6 с, но на кадр-другой дольше, если кадры длинные.
  await flip();ok('  и включается обратно со следующей аварии',(await crash(.8)).shot)
 }
 ok('ошибок страницы нет',!game.errors.length,game.errors.join(' | '))
});
console.log(bad?'\nНе прошло: '+bad:'\nВсё в порядке');process.exit(bad?1:0);

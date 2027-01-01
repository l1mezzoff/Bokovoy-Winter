// Аварии в рейсе с солью, в настоящей игре: node tools/check-salt.mjs. Около минуты, нужны Edge и Windows.
// Правила там грузовика, а едет чужой ВАЗ: он бьётся как легковая, своих повреждений игроку не оставляет, а досмотр и запись аварии
// друг другу не мешают. Заодно MC20: в неё можно врезаться на терминале, и контейнеры её держат.
import {withGame} from './game.mjs';
let bad=0;const ok=(name,good,text='')=>{if(!good)bad++;console.log((good?'  да  ':'  НЕТ ')+name.padEnd(64)+' '+text);return good};

// ---------- Код на странице ----------
const tools=()=>{
 let tree=null,near=9;for(const t of new Set([...hardGrid.values()].flatMap(s=>[...s]))){const d=Math.hypot(t.x+307.1,t.z+338.7);if(t.kind==='tree'&&d<near){near=d;tree=t}}
 // Ехать в дерево: back метров до него, off — насколько мимо середины.
 window.ram=(back,kmh,off=0)=>{const yaw=.697,d=2.4+tree.r+back,s=Math.sin(yaw),c=Math.cos(yaw);Object.assign(state,{x:tree.x+s*d+c*off,z:tree.z+c*d-s*off,yaw,v:kmh/3.6,side:0,spin:0,steer:0});held={};last=null;calm03();settle46();look=0;motor=true;if(saltRun)saltRun.trail=[{x:state.x,z:state.z,d:0}]};
 const clock=f=>{let t=0,last=0;const step=ms=>{t+=last?Math.min(60,ms-last)/1000:0;last=ms;if(!f(t))requestAnimationFrame(step)};requestAnimationFrame(step)};
 // Ждёт, пока cond() не станет правдой, не дольше sec секунд игры. Отвечает, сколько прошло, или −1.
 window.till=(cond,sec)=>new Promise(done=>clock(t=>{if(cond()){done(t);return true}if(t>sec){done(-1);return true}}));
 // Патруль в gap метрах позади.
 window.chase=gap=>{const q=saltRun;let d=0;const s=Math.sin(state.yaw),c=Math.cos(state.yaw);q.trail=[{x:state.x+s*60,z:state.z+c*60,d:0},{x:state.x,z:state.z,d:60}];Object.assign(q,{active:true,stop:false,inspect:0,hold:0,time:0,pos:60-gap,speed:8});patrol.root.visible=true};
 window.at=()=>{const c=carDamage(),o=mine73();return{salt:!!saltRun,truck:truckMode,i:c.i,zones:Object.values(c.zones).join(''),hits:c.hits.length,lost:[...c.lost],spare:[...c.spare],own:[...damages0()].join(),lorry:truckDamage.hits.length,run:!!moves.run,stage:moves.stage,lying:!!moves.lying,on:scene05.on,shot:!!scene05.shot,v:Math.hypot(state.v,state.side),x:state.x,z:state.z,motor,gap:patrol?Math.hypot(patrol.root.position.x-state.x,patrol.root.position.z-state.z):-1,tip:(e=>e&&getComputedStyle(e).display!=='none'?e.textContent:'')(document.querySelector('#ride .tip')),said:$('notice').textContent,panel:chasePanel.hidden?'':chasePanel.textContent,inspect:saltRun?.inspect||0,stop:!!saltRun?.stop,chase:!!saltRun?.active,up:o.root.quaternion.x**2+o.root.quaternion.z**2,seen:[saltCar?.root.visible,auto.root.visible,freight10.visible].map(Number).join('')}};
 // Сколько ударов у каждой своей машины.
 window.damages0=()=>save.cars.map(c=>damages.get(c)?.hits.length||0)
};

await withGame({w:960,h:540,life:400},async game=>{
 await game.run(tools);const at=()=>game.run('at()'),till=(code,sec)=>game.run(new Function('sec','return till(()=>'+code+',sec)'),sec,{limit:90});

 console.log('ВАЗ с солью бьётся как легковая');
 {
  await game.seat('salt');await game.wait(.3);const a=await at();
  ok('под игроком ВАЗ, грузовика и своей машины не видно',a.salt&&a.truck&&a.i===3&&a.seen==='100','видно '+a.seen);
  await game.run('ram(6,90)');const t=await till('moves.run',3),b=await at();ok('в дерево на 90: авария и её сцена',t>=0&&b.run&&b.on,'этап '+b.stage);
  await till('!scene05.on&&!moves.run',8);await game.wait(.2);const c=await at();
  ok('нос смят, груз и заказ на месте',/^[34]/.test(c.zones)&&c.salt&&c.hits>0,c.zones);
  ok('свои машины и грузовик целы',/^[0,]+$/.test(c.own)&&!c.lorry,c.own+' | '+c.lorry);
  const go=await game.run(()=>({power:rideCar().limp.power,cap:rideCar().cap}));ok('битый едет хуже',go.power<1,JSON.stringify(go));
  // Колесо: краем в дерево.
  await game.run('carCrash.mend(carDamage());ram(6,105,.72)');await till('moves.run',3);await till('!scene05.on&&!moves.run',9);let d=await at();
  if(!d.lost.some(k=>k.startsWith('wheel')))await game.run(()=>{const c=carDamage();c.zones.wheelFL=4;c.lost.push('wheelFL')});
  await game.wait(.3);d=await at();ok('без колеса: подсказка, на R докатка',d.lost.some(k=>k.startsWith('wheel')),d.lost.join(' '));
  await game.press('KeyR');await game.wait(.3);const e=await at();ok('  докатка стоит, ВАЗ на дороге',e.spare.length>0&&!e.run&&e.up<.01&&e.salt,e.spare.join(' '))
 }

 console.log('\nПогоня и досмотр');
 {
  // Патруль вплотную, а машина ещё летит: досмотр ждёт конца аварии.
  await game.run('carCrash.mend(carDamage());ram(5,90);chase(9)');await till('moves.run',3);
  const log=await game.run(()=>new Promise(done=>{const log=[];const step=()=>{log.push({run:!!moves.run&&!moves.lying,inspect:saltRun?.inspect||0,tau:moves.run?.tau||0,x:state.x,z:state.z});if(saltRun?.inspect>0||log.length>900||!saltRun)done(log);else requestAnimationFrame(step)};step()}),{limit:60});
  const jump=Math.max(...log.slice(1).map((q,i)=>Math.hypot(q.x-log[i].x,q.z-log[i].z)));
  ok('пока машину ведёт удар, досмотра нет, запись не рвётся',log.some(q=>q.run)&&log.every(q=>!(q.run&&q.inspect))&&jump<1.6,'кадров '+log.length+', самый длинный сдвиг '+jump.toFixed(2)+' м');
  const a=await at();ok('  остановилась — досмотр начался, мотор заглушён',a.inspect>0&&!a.motor&&a.v===0&&a.stop,'');
  await game.run('Math.random0=Math.random;Math.random=()=>.1');await till('!saltRun||!saltRun.active',6);await game.run('Math.random=Math.random0');const b=await at();
  ok('  соль не нашли: рейс дальше, повреждения те же, мотор работает',b.salt&&!b.chase&&b.motor&&b.zones===a.zones,b.zones);
  const go=await game.drive('KeyS',2);ok('  и машина едет',Math.hypot(go.v,go.side)>.5,(go.kmh||0).toFixed(0)+' км/ч')
 }
 {
  // Пропуск сцены в погоне: промотанный путь — не возврат на дорогу.
  await game.run('carCrash.mend(carDamage());ram(5,100);chase(30)');await till('scene05.on',3);await till('scene05.real>1.05||!scene05.on',6);const a=await at();await game.press('KeyC');await game.wait(.2);const b=await at();
  ok('пропуск сцены в погоне заказ не срывает',b.salt&&b.truck&&!b.on&&!b.run,'было '+a.on+', сдвиг '+Math.hypot(a.x-b.x,a.z-b.z).toFixed(1)+' м');
  await game.press('KeyR');await game.wait(.2);const c=await at();ok('  R в погоне по-прежнему не возвращает',c.salt&&Math.hypot(c.x-b.x,c.z-b.z)<2,'');
 }
 {
  // Машина на крыше, патруль рядом: ждёт, а не досматривает. R ставит на дорогу, и погоня начинается заново.
  const lay=await game.run(async()=>{for(const [v,side] of [[18,27],[22,26],[14,30],[20,-28],[26,24]]){carCrash.mend(carDamage());saltRun.active=saltRun.stop=false;Object.assign(state,{x:-300,z:-400,yaw:.9,v,side,spin:1.2});held={};last=null;calm03();settle46();saltRun.trail=[{x:state.x,z:state.z,d:0}];await till(()=>moves.lying||!moves.run&&Math.hypot(state.v,state.side)<1,14);if(moves.lying)return moves.pose.up}return null},{limit:120});
  const a=await at();ok('боком на 115 км/ч ложится и ВАЗ с солью',a.lying,'наклон '+(lay===null?'не легла':lay.toFixed(2)));
  if(a.lying){
   await game.run('chase(10)');await game.wait(5);const b=await at();ok('  ДПС стоит рядом и ждёт, досмотра нет, подсказка про R',b.chase&&!b.stop&&!b.inspect&&b.lying&&b.gap<13&&/лежит.*R/.test(b.tip),b.gap.toFixed(0)+' м, «'+b.tip+'», «'+b.panel+'»');
   await game.press('KeyR');await game.wait(.2);const c=await at();ok('  R ставит на колёса, погоня идёт, ДПС в 40 м',c.salt&&!c.run&&!c.lying&&c.up<.01&&c.chase&&!c.stop&&c.gap>34&&c.gap<46,c.gap.toFixed(0)+' м, «'+c.said+'»');
   const go=await game.drive('KeyW',3),d=await at();ok('  можно ехать дальше: за 3 секунды не догнали',d.salt&&d.chase&&!d.stop&&go.kmh>10,go.kmh.toFixed(0)+' км/ч, ДПС в '+d.gap.toFixed(0)+' м');
   const e=await game.run(async()=>{const t=await till(()=>saltRun?.inspect>0,15);saltRun.active=saltRun.stop=false;saltRun.inspect=0;return t},{limit:90});ok('  а стоять — догонят и досмотрят',e>0,'через '+e.toFixed(0)+' с')
  }
 }
 {
  // Без колеса. Ставит на прямую, патруль в gap метрах.
  const bare=gap=>game.run(gap=>{const c=carDamage();carCrash.mend(c);Object.assign(state,{x:-300,z:-400,yaw:0,v:0,side:0,spin:0,steer:0});held={};last=null;calm03();settle46();motor=true;chase(gap);c.zones.wheelFL=4;c.lost.push('wheelFL')},gap);
  await bare(10);await game.wait(4);const a=await at();ok('без колеса: ДПС ждёт рядом, подсказка про R',a.chase&&!a.stop&&/колесо.*R/.test(a.tip),'«'+a.tip+'»');
  await game.press('KeyR');await game.wait(.2);const b=await at();ok('  R ставит докатку, погоня идёт, ДПС в 40 м',b.spare.join()==='wheelFL'&&b.chase&&b.gap>34&&b.gap<46,b.gap.toFixed(0)+' м, «'+b.said+'»');
  await game.press('KeyR');await game.wait(.1);const c=await at();ok('  на колёсах второй раз R не работает',c.chase&&Math.hypot(c.x-b.x,c.z-b.z)<1&&/недоступен/.test(c.said),'«'+c.said+'»');
  // Колесо оторвало в аварии, R нажали прямо в сцене: она пропускается, машина сразу на дороге.
  await game.run('carCrash.mend(carDamage());ram(5,100);chase(30)');await till('scene05.on',3);await game.run(()=>{const c=carDamage();if(!carCrash.CORNERS.some(k=>c.lost.includes(k))){c.zones.wheelFL=4;c.lost.push('wheelFL')}});await till('scene05.real>1.05||!scene05.on',6);const h=await at();await game.press('KeyR');await game.wait(.2);const j=await at();
  ok('  R посреди сцены: сразу на дороге, погоня и заказ на месте',h.on&&j.salt&&j.chase&&!j.run&&!j.on&&j.spare.length>0&&j.gap>34&&j.gap<46,j.gap.toFixed(0)+' м');
  // Оторвался почти совсем и потерял колесо: возврат не должен увеличить отрыв.
  await bare(95);await game.run('saltRun.speed=0');await game.press('KeyR');await game.wait(.2);const d=await at();ok('  отрыв был 95 м — после R снова 40: уйти по R нельзя',d.chase&&d.gap>34&&d.gap<46,d.gap.toFixed(0)+' м');
  await bare(10);// R жмём в тот же миг, как остановили: пока команда идёт снаружи, досмотр успел бы кончиться.
  await game.hold('KeyW');const [e,g]=await game.run(async()=>{const t=await till(()=>saltRun?.stop,25);document.body.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyR',bubbles:true}));const a=at();saltRun.active=saltRun.stop=false;saltRun.inspect=0;return[t,a]},{limit:90});await game.hold('');ok('  уползти без колеса от ДПС нельзя',e>3,'остановили через '+e.toFixed(0)+' с');
  ok('  остановили — R уже не выручит',g.stop&&!g.spare.length&&/недоступен/.test(g.said),'«'+g.said+'», подсказка «'+g.tip+'»');
  // Колесо потеряно прямо у склада, ДПС рядом: сдать груз так нельзя.
  await bare(10);const still=await game.run(()=>{stage10=stops10.length-1;aim10();const [x,z]=spots[5];Object.assign(state,{x,z,v:0,side:0,spin:0});calm03();chase(10);saltRun.wreck=null;for(let k=0;k<40;k++)step10(.1);const on=!!saltRun;stage10=3;aim10();return on});ok('  и соль при ДПС не сдать',still);
  await game.run('carCrash.mend(carDamage());saltRun.active=saltRun.stop=false;saltRun.inspect=0')
 }
 {
  await game.run('carCrash.mend(carDamage());ram(5,90);chase(9)');await till('scene05.on',3);await game.press('Escape');await game.wait(.2);const a=await at();await game.wait(.6);const b=await at();
  ok('Esc посреди сцены: окно заказа, авария стоит',a.run&&b.x===a.x&&await game.run('!jobs10.hidden'),'');
  await game.press('Digit0');await game.wait(.4);const c=await at();ok('  отказ от рейса: своя машина цела, аварии нет',!c.salt&&!c.truck&&!c.run&&!c.on&&/^[0,]+$/.test(c.own),c.own);
  const kept=await game.run(()=>{persist();return localStorage.bok3});ok('  в сохранение его удары не попали',!/"hits":\[\{/.test(kept),'');
  await game.seat('salt');await game.wait(.3);const d=await at();ok('в новом рейсе ВАЗ снова целый',d.salt&&!d.hits&&/^0+$/.test(d.zones)&&!d.lost.length,d.zones);
  await game.run('Math.random0=Math.random;Math.random=()=>.9');await game.run('ram(40,30);chase(8)');await game.run('state.v=0');await till('!saltRun',9);await game.run('Math.random=Math.random0');await game.wait(.2);const e=await at();
  ok('соль нашли: рейс кончился, игрок в гараже',!e.salt&&!e.truck&&await game.run('walking'),'')
 }

 console.log('\nMaserati MC20');
 {
  await game.run('save.garage06=save.garage06.filter(i=>i!==mc20ID)');await game.seat(0,{x:-15,z:-226.5,yaw:0});
  const near=await game.run(()=>solidsNear(mc20Lot.x,mc20Lot.z,9).map(o=>[o.id,o.kind,o.top,+o.x.toFixed(1),+o.z.toFixed(1)]));
  ok('на терминале контейнеры и машина твёрдые, у каждого номер',near.filter(o=>o[1]==='wall').length>=3&&near.some(o=>o[0]===-4)&&new Set(near.map(o=>o[0])).size===near.length,near.map(o=>o[0]+' '+o[1]).join(', '));
  const before=await game.run('hasCar06(mc20ID)');await game.seat(7,{x:-300,z:-400,yaw:0,speed:0});await game.run('carCrash.mend(carDamage());ram(6,80)');await till('moves.run',3);await till('!scene05.on&&!moves.run',9);const a=await at();
  ok('сама бьётся: нос смят, мотор сзади цел',!before&&a.i===7&&a.hits>0&&/^[34]/.test(a.zones)&&await game.run('rideCar().limp.power===1'),a.zones);
  const gone=await game.run(()=>solidsNear(mc20Lot.x,mc20Lot.z,9).some(o=>o.id===-4));ok('купленной на терминале больше нет',!gone,'')
 }
 ok('ошибок страницы нет',!game.errors.length,game.errors.join(' | '))
});
console.log(bad?'\nНЕТ: '+bad:'\nВсё в порядке');process.exitCode=bad?1:0;

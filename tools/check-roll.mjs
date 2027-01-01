// Переворот и возврат по R в настоящей игре, в скрытом окне: node tools/check-roll.mjs. Меньше минуты, нужны Edge и Windows.
// Когда машина ложится и когда нет, проверяет check-crash.mjs. Здесь — настоящий рельеф, подсказка на экране и место для R.
import {withGame} from './game.mjs';
let bad=0;const ok=(name,good,text='')=>{if(!good)bad++;console.log((good?'  да  ':'  НЕТ ')+name.padEnd(58)+' '+text);return good};

// Прямые куски лесной дороги с высоким валом справа, не ближе 45 м друг к другу: сначала те, где за валом меньше деревьев.
// Столбики-отражатели не мешают: они ломаются.
const straight=()=>{
 const all=[],out=[];
 for(let k=40;k<loop.length-60;k++){
  const p=loop[k],f=curveFrame(loop,k,true),at=(s,d)=>[p.x+f.x*s-Math.sin(f.yaw)*d,p.z+f.z*s-Math.cos(f.yaw)*d],right=f.x*Math.cos(f.yaw)-f.z*Math.sin(f.yaw)>0?1:-1;
  const a=curveFrame(loop,k+20,true).yaw-f.yaw,bend=Math.abs(Math.atan2(Math.sin(a),Math.cos(a)));if(bend>.12)continue;
  let free=true;for(let d=-6;d<34&&free;d+=2)if(terrain46(...at(8.1*right,d))<.25||[0,5].some(s=>solidsNear(...at(s*right,d),1.6).some(o=>!o.breaks)))free=false;
  if(!free)continue;const trees=new Set();for(let d=4;d<34;d+=3)for(const s of [9,12,15])for(const o of solidsNear(...at(s*right,d),2))if(!o.breaks)trees.add(o);
  const [x,z]=at(1.5*right,0);all.push({x,z,yaw:f.yaw,trees:trees.size})
 }
 for(const q of all.sort((a,b)=>a.trees-b.trees))if(out.every(o=>Math.hypot(o.x-q.x,o.z-q.z)>45))out.push(q);return out
};
// Машину несёт боком под углом path к дороге. Записывает каждый кадр до sec секунд или пока не ляжет или не встанет на колёса.
// Часы у игры на это время свои, ровно 1/60 с на кадр: от того, на какой кадр пришёлся удар, зависит, сколько раз она перевернётся.
const slide=(at,kmh,path,slip,sec)=>new Promise(done=>{
 const R=Math.PI/180,V=kmh/3.6;Object.assign(state,{x:at.x,z:at.z,yaw:at.yaw-path*R+slip*R,v:V*Math.cos(slip*R),side:V*Math.sin(slip*R),spin:0});calm03();settle46();chain=50;grace=9;
 const log=[],own=Object.hasOwn(performance,'now'),real=performance.now,frame=animate;let clock=performance.now(),crashed=0;performance.now=()=>clock;animate=()=>{clock+=1000/60;frame(clock)};const from=clock,up=V3();function V3(){return new THREE.Vector3()}
 const look=()=>{
  const {root}=mine73();root.updateMatrixWorld();up.setFromMatrixColumn(root.matrixWorld,1);
  log.push({t:(performance.now()-from)/1000,stage:moves.stage,run:!!moves.run,up:up.y,x:state.x,z:state.z,y:root.position.y,chain,tip:tip(),scene:!!scene05.shot,seen:root.visible});
  if(moves.stage==='crash')crashed=1;else if(crashed&&!moves.run&&!moves.stage)crashed++;
  if(performance.now()-from<sec*1000&&crashed<20&&!(moves.stage==='lying'&&log.at(-20)?.stage==='lying'))return requestAnimationFrame(look);
  animate=frame;if(own)performance.now=real;else delete performance.now;done(log)
 };
 // Подсказка, какой её видит игрок.
 const tip=()=>{const e=document.querySelector('#ride .tip');return e&&getComputedStyle(e).display!=='none'?e.textContent:''};
 requestAnimationFrame(look)
});
const tip=()=>{const e=document.querySelector('#ride .tip');return e&&getComputedStyle(e).display!=='none'?e.textContent:''};
// Стоит ли машина на дороге и ничего ли не задевает: те же препятствия и машины друзей, что видит расчёт удара.
const parked=()=>{
 const a=state,body={...carImpact.bodies[truckMode?carImpact.TRUCK:save.index],x:a.x,z:a.z,yaw:a.yaw};
 const hits=solidsNear(a.x,a.z,6).filter(o=>o.r?carImpact.boxRound(body,o):carImpact.boxBox(body,o)).map(o=>o.kind),friends=[...guests.values()].filter(g=>carImpact.boxBox(body,g.ride)).length;
 const road=projectRoad(a.x,a.z,true).dist<3||roads.some(r=>Math.abs(a.x-r.x)<=r.w&&Math.abs(a.z-r.z)<=r.d);
 return{road,hits,friends,x:a.x,z:a.z,yaw:a.yaw,v:Math.hypot(a.v,a.side),run:!!moves.run,stage:moves.stage}
};
// Сколько от самой нижней точки видимого кузова до снега под ней. Высота начала осей этого не скажет: машина может лежать носом в снегу, а кормой на столбе.
const gap=()=>{const o=mine73(),p=V();let low=9;o.root.updateMatrixWorld(true);o.root.traverseVisible(m=>{if(!m.isMesh||m===o.root.userData.shade||m.material.blending===2)return;const P=m.geometry.attributes.position,I=m.geometry.index,r=m.geometry.drawRange;for(let k=r.start,n=Math.min(I?I.count:P.count,r.start+r.count);k<n;k++){p.fromBufferAttribute(P,I?I.getX(k):k).applyMatrix4(m.matrixWorld);low=Math.min(low,p.y-ground07(p.x,p.z))}});return low};
const good=p=>p.road&&!p.hits.length&&!p.friends&&!p.run&&!p.stage&&p.v<.5;

await withGame({w:960,h:540},async game=>{
 console.log('Боком на настоящий вал');
 const places=await game.run(straight);let at=places[0];ok('нашлись прямые с валом',places.length>2,places.length+', первая '+JSON.stringify(at));
 // На одной прямой машина ложится, на другой делает полный оборот и встаёт на колёса. Нужна та, где она ложится.
 const lay=async()=>{let log;for(const [n,q] of places.entries()){at=q;await game.run(()=>carCrash.mend(carDamage()));await game.wait(.3);log=await game.run(slide,q,115,40,80,9,{limit:40});log.tries=n+1;if(log.at(-1).stage==='lying'&&Math.min(...log.map(q=>q.up))<.25)break}return log};
 await game.seat(0,{...at,speed:0});
 {
  const log=await lay(),end=log.at(-1),side=Math.min(...log.map(q=>q.up)),stages=[...new Set(log.map(q=>q.stage))].join(' → ');
  ok('на 115 км/ч ложится',side<.25&&end.stage==='lying',stages+', до '+Math.round(Math.acos(side)*57.3)+'°, за '+end.t.toFixed(1)+' с, прямая '+log.tries);
  ok('авария сжигает серию заноса',log.find(q=>q.stage==='crash')?.chain===0);
  const low=await game.run(gap);ok('лежит на снегу, не под ним и не в воздухе',end.y>-.4&&low>-.6&&low<.05,'низ кузова '+(low*100).toFixed(0)+' см от снега, начало осей на '+end.y.toFixed(2)+' м');
  ok('подсказки нет, пока летит, и есть, когда лежит',log.every(q=>q.stage==='lying'||!q.tip)&&/лежит/i.test(await game.run(tip))&&/R/.test(await game.run(tip)),await game.run(tip));
  const [was,bare]=await game.run(()=>{const c=carDamage();return[JSON.stringify(c.zones),c.lost.filter(k=>k in c.zones&&!c.spare.includes(k)).sort()]});await game.press('KeyR');await game.wait(.3);
  const p=await game.run(parked),now=await game.run(()=>JSON.stringify(carDamage().zones)),spare=await game.run(()=>[...carDamage().spare].sort());
  ok('R ставит на дорогу на колёса, подсказки больше нет',good(p)&&await game.run(()=>Math.abs(auto.root.quaternion.x)+Math.abs(auto.root.quaternion.z))<.05&&!await game.run(tip));
  // Оторванное колесо R меняет на докатку, на какой бы ступени его ни оторвало: её зона целая, остальные прежние.
  const kept=JSON.parse(was);for(const k of bare)kept[k]=0;ok('повреждения остались',JSON.stringify(kept)===now&&''+bare===''+spare&&/[1-4]/.test(was),now+(spare.length?' докатка '+spare:''));
  const go=await game.drive('KeyW',1.5);ok('после R машина едет',go.kmh>8,go.kmh.toFixed(0)+' км/ч');
  // На той же прямой, где легла на 115.
  await game.run(()=>carCrash.mend(carDamage()));
  const slow=await game.run(slide,at,45,40,80,2.5,{limit:30});ok('на 45 км/ч там же стоит на колёсах, руль у игрока',slow.every(q=>!q.run&&q.up>.9),JSON.stringify(at));
 }

 console.log('\nЗастряла');
 {
  // Носом в стену дома: газ держат, а ехать некуда.
  const wall=await game.run(()=>{for(const b of buildings08)if(!b.store&&b.w>14)for(const s of [1,-1]){const z=b.z+s*(b.d/2+2.9);if(!solidsNear(b.x,z,2.2).some(o=>o.x!==b.x||o.z!==b.z)&&Math.abs(terrain46(b.x,z))<.3)return{x:b.x,z,yaw:s>0?0:Math.PI}}});
  await game.seat(0,{...wall,speed:0});await game.hold('KeyW');await game.wait(1.5);const early=await game.run(tip);await game.wait(2.6);const late=await game.run(tip);
  ok('газ держат, а машина стоит — подсказка',!early&&/застряла/i.test(late)&&/R/.test(late),late);
  await game.drive('KeyS',2.5);ok('отъехала сама — подсказки нет',!await game.run(tip));
  // С механикой S — это тормоз, а не задний ход: стоять на нём можно сколько угодно.
  await game.seat(0,{x:0,z:60,yaw:0,speed:0});await game.run(()=>{manual=true;chosen=1});await game.hold('KeyS');await game.wait(3.2);ok('стоит на тормозе с механикой — подсказки нет',!await game.run(tip));await game.hold('');await game.run(()=>{manual=false;chosen=0})
 }

 console.log('\nR ставит на свободное место');
 {
  // Вся карта: посёлок, лес, кольцо. Для каждой машины своя длина, у грузовика тоже.
  for(const car of [0,5,'truck']){
   await game.seat(car);
   const r=await game.run(`(()=>{const parked=${parked},good=${good};let n=0,far=0;const bad=[];for(let x=-1150;x<=1150;x+=115)for(let z=-1150;z<=1150;z+=115)for(const [X,Z] of [[x,z],[x*.17,z*.17]]){Object.assign(state,{x:X,z:Z,yaw:(x*7+z)%6,v:9,side:2,spin:1});nearest();const p=parked();n++;if(!good(p))bad.push([Math.round(X),Math.round(Z),p.hits.join(),p.road]);}return{n,bad}})()`);
   ok((car==='truck'?'грузовик':'машина '+car)+': из любого места карты на свободную дорогу',!r.bad.length,r.n+' мест'+(r.bad.length?', плохих '+r.bad.length+': '+JSON.stringify(r.bad.slice(0,4)):''))
  }
  await game.seat(0,{x:0,z:60,yaw:.1,speed:12});await game.press('KeyR');await game.wait(.1);const p=await game.run(parked);
  ok('в обычной езде R на пустой улице оставляет машину на месте',good(p)&&Math.hypot(p.x,p.z-60)<4&&Math.abs(p.yaw-.1)<.05,'сдвиг '+Math.hypot(p.x,p.z-60).toFixed(1)+' м')
 }
 {
  // Друг стоит ровно там, куда R поставил бы машину: на улице и на лесной дороге.
  for(const [name,from] of [['на улице',{x:0,z:60,yaw:0}],['на лесной дороге',{...at}]]){
   await game.seat(0,{...from,speed:0});await game.press('KeyR');await game.wait(.1);const free=await game.run(parked);
   await game.run(p=>receive('друг',(window.packet=(window.packet||0)+1),0,[p.x,p.z,p.yaw,0,1,0xffffff,0,0,0,0,0,0,-1,0xffffff,-1,0,0,0,0,1,0]),free);
   await game.run(p=>{Object.assign(state,{x:p.x+1,z:p.z+1,v:0,side:0,spin:0})},free);await game.press('KeyR');
   const p=await game.run(parked),far=Math.hypot(p.x-free.x,p.z-free.z);
   ok('друг стоит '+name+': машина рядом с ним, а не в нём',good(p)&&far>1.8&&far<25,far.toFixed(1)+' м от друга');
   await game.run(()=>drop('друг'))
  }
 }
 {
  // Машина лежит у дороги, друг въезжает в неё на 45 км/ч с той стороны, где за ней нет дерева: прижатую к стволу он не сдвинет.
  // Его пакеты идут, как по сети, двадцать раз в секунду.
  await game.seat(0,{...at,speed:0});await lay();const was=await game.run(()=>({x:state.x,z:state.z,stage:moves.stage}));
  const r=await game.run(()=>new Promise(done=>{
   const v=12.5,X=state.x,Z=state.z,to=q=>[-Math.sin(q),-Math.cos(q)],wood=q=>solidsNear(X,Z,4).filter(o=>(o.x-X)*to(q)[0]+(o.z-Z)*to(q)[1]>.2).length;
   const yaw=[1,-1,0,2].map(k=>state.yaw+k*Math.PI/2).reduce((a,b)=>wood(b)<wood(a)?b:a),f=to(yaw),from=performance.now();let sent=-1,shift=0,inside=0;
   const go=now=>{
    const t=Math.min((now-from)/1000,.95),d=-13+v*t,live=t<.95;if(now-sent>50){sent=now;receive('друг',(window.packet=(window.packet||0)+1),0,[X+f[0]*d,Z+f[1]*d,yaw,0,1,0xffffff,0,0,0,0,0,0,-1,0xffffff,-1,0,live?v:0,0,0,1,0])}
    shift=Math.hypot(state.x-X,state.z-Z);if(now-from<2600)requestAnimationFrame(go);else done({shift,stage:moves.stage,run:!!moves.run,ok:Number.isFinite(state.x+state.z+moves.pose.y)})
   };requestAnimationFrame(go)
  }));
  ok('друг въехал в лежащую: она сдвинулась, а не осталась стоять насквозь',was.stage==='lying'&&r.ok&&r.shift>.4,'на '+r.shift.toFixed(1)+' м, теперь «'+(r.stage||'едет сама')+'»');
  await game.press('KeyR');await game.wait(.1);ok('и после этого R ставит на свободное место',good(await game.run(parked)));await game.run(()=>drop('друг'))
 }

 console.log('\nГрузовик лёг');
 {
  const job=()=>game.run(()=>JSON.stringify([jobActive,truckMode,job,stage10,stops10.length,spots[5],save.cash,save.jobs])),hurt=()=>game.run(()=>JSON.stringify(carDamage())),pose=()=>game.run(()=>{const {root}=mine73();return JSON.stringify([state.x,state.z,...root.quaternion.toArray(),...root.position.toArray()].map(v=>+v.toFixed(4)))});
  const cars=()=>game.run(()=>{persist();return JSON.stringify(JSON.parse(localStorage.bok3).cars)}),stood=await cars(),mine=()=>game.run(()=>JSON.stringify(wear11(save.index).hits)),whole=await mine();await game.seat('truck',{...at,speed:0});const order=await job();
  let log;for(const q of places){log=await game.run(slide,q,75,40,70,9,{limit:40});if(log.at(-1).stage==='lying'&&Math.min(...log.map(q=>q.up))<.3)break;await game.run(()=>carCrash.mend(carDamage()))}
  const end=log.at(-1),side=Math.min(...log.map(q=>q.up));
  ok('боком на вал: ложится, и это видно на самом грузовике',side<.3&&end.stage==='lying'&&log.every(q=>q.seen)&&await game.run(()=>mine73().root===freight10&&freight10.visible),'до '+Math.round(Math.acos(Math.max(-1,side))*57.3)+'°');
  ok('сцена аварии есть, потом подсказка про R',log.some(q=>q.scene)&&log.every(q=>q.stage==='lying'||!q.tip)&&/лежит/i.test(await game.run(tip))&&/R/.test(await game.run(tip)),await game.run(tip));
  await game.wait(2);const dents=await hurt(),lies=await pose(); // ещё немного сползает
  await game.press('Escape');await game.wait(.6);const board=await game.run(()=>!jobs10.hidden);await game.press('KeyJ');await game.wait(.3);ok('окно заказа: грузовик лежит, как лежал, груз и заказ те же',board&&await pose()===lies&&await job()===order&&await hurt()===dents);
  await game.run('pause()');await game.wait(.6);await game.run('play()');await game.wait(.3);ok('выход в меню и назад — то же самое',await pose()===lies&&await job()===order&&await hurt()===dents&&await game.run(()=>truckMode&&moves.stage==='lying'));
  await game.press('KeyR');await game.wait(.4);const p=await game.run(parked);
  ok('R ставит на дорогу на колёса, груз и заказ на месте',good(p)&&await job()===order&&await game.run(()=>freight10.visible&&Math.abs(freight10.quaternion.x)+Math.abs(freight10.quaternion.z)<.06)&&!await game.run(tip));
  ok('  а повреждения остались',await hurt()===dents&&/[1-4]/.test(JSON.stringify(Object.values(JSON.parse(dents).zones))));
  const go=await game.drive('KeyW',2.5);ok('  и он едет дальше',go.kmh>8,go.kmh.toFixed(0)+' км/ч');
  ok('оценка ущерба готова: до 1 500 ₽',await game.run(()=>{const v=harm10();return v>=100&&v<=1500}),await game.run('harm10()')+' ₽');
  // Лежа у ворот склада груз не сдать.
  const gate=await game.run(async()=>{stage10=stops10.length-1;aim10();const was=moves.stage,[x,z]=spots[5];Object.assign(state,{x,z,v:0,side:0,spin:0});calm03();moves.stage='lying';for(let k=0;k<30;k++)step10(.1);const still=jobActive;moves.stage=was;return still});ok('лёжа груз не сдать',gate);
  await game.run('end10(false)');await game.seat('truck',{...at,speed:0});
  ok('новый рейс — целый грузовик, в сохранение ничего не попало',await game.run(()=>!truckDamage.hits.length&&!truckDamage.lost.length&&Object.values(truckDamage.zones).every(v=>!v)&&!harm10())&&await cars()===stood);
  // Побитый грузовик слушается хуже: те же правила, что у легковых.
  const limp=await game.run(()=>{const whole=rideCar(),a=[whole.tune,whole.cap];for(const k of ['front'])truckDamage.zones[k]=4;const q=rideCar(),b=[q.tune,q.cap*3.6];carCrash.mend(truckDamage);return{a,b}});ok('с разбитой мордой слабее и не быстрее 80 км/ч',limp.b[0]<limp.a[0]*.6&&Math.abs(limp.b[1]-80)<1&&!limp.a[1]);
  // Отказ от рейса, пока грузовик лежит: своя машина стоит ровно, и ей ничего не досталось.
  for(const q of places){log=await game.run(slide,q,75,40,70,9,{limit:40});if(log.at(-1).stage==='lying')break}
  const fell=await game.run(()=>moves.stage==='lying'&&truckDamage.hits.length>0);await game.run('end10(false)');await game.wait(.3);
  const own=await game.run(()=>({авария:!!moves.run||!!moves.stage,рейс:truckMode||freight10.visible,наклон:+(Math.abs(auto.root.quaternion.x)+Math.abs(auto.root.quaternion.z)).toFixed(3)})),same=await cars()===stood&&await mine()===whole;
  ok('отказ от рейса лёжа: своя машина цела и стоит ровно',fell&&!own.авария&&!own.рейс&&own.наклон<.05&&same,fell?JSON.stringify(own)+(same?'':', своя машина изменилась'):'грузовик не лёг: '+log.at(-1).stage)
 }

 console.log('\nR на работе');
 {
  // Машину ставят в лес рядом с дорогой, нажимают R и смотрят, что стало с машиной и с заказом.
  const lost={x:at.x+14,z:at.z+9},job=()=>game.run(()=>JSON.stringify([jobActive,truckMode,job,stage10,spots[5],night44?.stage,save.cash,save.jobs]));
  const press=async()=>{await game.run(p=>{Object.assign(state,p,{v:0,side:0,spin:0});walking=false;calm03()},lost);const was=await job();await game.press('KeyR');await game.wait(.1);return{p:await game.run(parked),same:was===await job(),was}};
  await game.seat('truck');const truck=await press();ok('грузовик: на дорогу, заказ тот же',good(truck.p)&&truck.same,truck.was);
  await game.seat(0);await game.run(()=>start10(false));const courier=await press();ok('курьер: на дорогу, заказ тот же',good(courier.p)&&courier.same,courier.was);
  await game.run(()=>end10(false));
  // «Тихий рейс»: пешком к чужой машине R нельзя, за её рулём можно.
  const cash=await game.run(()=>{walking=true;walk.set(mcX+.78,1.6,mcZ-1.9);start44();return save.cash}),from=await game.where();await game.press('KeyR');await game.wait(.1);const still=await game.where();
  ok('«Тихий рейс», пока ищешь машину: R не срабатывает',await game.run(()=>night44?.stage===0&&walking)&&still.x===from.x&&still.z===from.z);
  await game.run(()=>{const q=night44.target.root.position;walk.set(q.x+2,1.6,q.z);night44.stage=1;take44(night44)});const quiet=await press();
  ok('«Тихий рейс» за рулём: на дорогу, заказ тот же',good(quiet.p)&&quiet.same&&JSON.parse(quiet.was)[5]===2,quiet.was);
  await game.run(()=>finish44(night44,false));ok('отказ от рейса после R проходит как раньше',await game.run(cash=>!night44&&!jobActive&&walking&&save.cash===cash&&!moves.run,cash))
 }
 ok('ошибок страницы нет',!game.errors.length,game.errors.join(' | '))
});
console.log(bad?'\nНе прошло: '+bad:'\nВсё в порядке');process.exit(bad?1:0);

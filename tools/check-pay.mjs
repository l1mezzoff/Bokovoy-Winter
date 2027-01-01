// Деньги за аварию на работе, в настоящей игре: node tools/check-pay.mjs. Около минуты, нужны Edge и Windows.
// За аварию платят один раз: курьер чинит свою машину сам, а за побитый грузовик и чужой Chaser снимают из награды.
// Ожидания — из docs/решения-аварии.md, «Ремонт и деньги». Как цена растёт с ударами, проверяет check-repair.mjs --calc.
import {withGame} from './game.mjs';
let bad=0;const ok=(name,good,text='')=>{if(!good)bad++;console.log((good?'  да  ':'  НЕТ ')+name.padEnd(66)+' '+text);return good};
const rub=v=>v.toLocaleString('ru-RU').replace(/\s/g,' ');

// ---------- Код на странице ----------
const tools=()=>{
 let tree=null,near=9;for(const t of new Set([...hardGrid.values()].flatMap(s=>[...s]))){const d=Math.hypot(t.x+307.1,t.z+338.7);if(t.kind==='tree'&&d<near){near=d;tree=t}}
 // Разогнать в дерево: back метров до него, off — насколько мимо середины.
 window.ram=(back,kmh,off=0)=>{const yaw=.697,d=carImpact.bodies[carDamage().i].hl+.2+tree.r+back,s=Math.sin(yaw),c=Math.cos(yaw);Object.assign(state,{x:tree.x+s*d+c*off,z:tree.z+c*d-s*off,yaw,v:kmh/3.6,side:0,spin:0,steer:0});held={};last=null;calm03();settle46();look=0;motor=true};
 const clock=f=>{let t=0,last=0;const step=ms=>{t+=last?Math.min(60,ms-last)/1000:0;last=ms;if(!f(t))requestAnimationFrame(step)};requestAnimationFrame(step)};
 // Ждёт, пока cond() не станет правдой, не дольше sec секунд игры. Отвечает, сколько прошло, или −1.
 window.till=(cond,sec)=>new Promise(done=>clock(t=>{if(cond()){done(t);return true}if(t>sec){done(-1);return true}}));
 // Разбить машину под игроком со всех сторон, без езды.
 window.wreck=()=>{const c=carDamage(),B=carImpact.bodies[c.i],L=B.hl-.02,W=B.hw-.02;for(let k=0;k<40;k++)for(const [p,dir] of [[[(k%3-1)*.6,.6,B.off-L],[0,0,1]],[[(k%3-1)*.6,.6,B.off+L],[0,0,-1]],[[-W,.6,(k%5-2)*.7],[1,0,0]],[[W,.6,(k%5-2)*.7],[-1,0,0]],[[0,c.i===carImpact.TRUCK?2.9:1.3,c.i===carImpact.TRUCK?-2.6:.2],[0,-1,0]]])carCrash.hit(c,{p,dir,r:.3,kind:'post',speed:26,panel:-1})};
 // Поставить к метке, где сдают заказ.
 window.goal=()=>{if(!night44)stage10=stops10.length-1,aim10();const [x,z]=spots[5];Object.assign(state,{x:x+2,z:z+2,v:0,side:0,spin:0});last=null;calm03();settle46();if(saltRun)saltRun.trail=[{x:state.x,z:state.z,d:0}]};
 // «Тихий рейс» с замком, уже открытым.
 window.quiet=()=>{if(jobActive)end10(false);walking=true;walk.set(mcX+.78,1.6,mcZ-1.9);start44();const q=night44.target.root.position;walk.set(q.x+2,1.6,q.z);night44.stage=1;take44(night44)};
 // Надпись внизу экрана: что в ней и помещается ли она: одна строка, вся в окне.
 window.said=()=>{const e=$('notice'),b=e.getBoundingClientRect(),size=parseFloat(getComputedStyle(e).fontSize);return{text:e.textContent.replace(/\s+/g,' '),fits:!!e.textContent&&b.left>=0&&b.right<=innerWidth&&b.height<size*2.9}};
 window.now=()=>({cash:save.cash,jobs:save.jobs||0,job:jobActive,truck:truckMode,stage:moves.stage,run:!!moves.run,stored:JSON.parse(localStorage.bok3||'{}').cash,hits:carDamage().hits.length,tip:(e=>e&&getComputedStyle(e).display!=='none'?e.textContent:'')(document.querySelector('#ride .tip'))});
 window.whole=()=>save.cars.every(c=>!(damages.get(c)?.hits.length))
};

await withGame({w:960,h:540,life:400},async game=>{
 await game.run(tools);
 const now=()=>game.run('now()'),till=(code,sec)=>game.run(new Function('sec','return till(()=>'+code+',sec)'),sec,{limit:90});
 // Сдаёт заказ у метки и отвечает, сколько заплатили и что написали.
 const deliver=async()=>{const was=await now();await game.run('goal()');await till('!jobActive',8);const said=await game.run('said()'),is=await now();return{...said,pay:is.cash-was.cash,done:is.jobs-was.jobs,stored:is.stored===is.cash,job:is.job}};
 const crash=async(kmh,off)=>{await game.run(new Function('kmh','off','ram(5,kmh,off)'),kmh,off);await till('moves.run',3);await till('!scene05.on&&(!moves.run||moves.lying)',12);await game.wait(.2)};
 const cut=text=>+(text.match(/За побитый \S+ −([\d ]+) ₽/)?.[1].replace(/ /g,'')||0);

 console.log('Дальнобой');
 {
  await game.seat('truck');const a=await deliver();
  ok('целый грузовик — вся награда, о вычете ни слова',a.pay===5000&&a.done===1&&a.stored&&!/побитый/.test(a.text)&&a.fits,a.text);
  await game.seat('truck');await crash(70);const hit=await now(),before=await game.run('save.cash');await game.press('KeyR');await game.wait(.3);const back=await now();
  const go=await game.drive('KeyW',2);ok('после аварии и R едет дальше, заказ и деньги на месте',hit.hits>0&&back.job&&back.truck&&!back.run&&back.cash===before&&go.kmh>5,go.kmh.toFixed(0)+' км/ч');
  // Окно заказа, меню и второй R вычет не меняют.
  for(const k of ['Escape','KeyJ']){await game.press(k);await game.wait(.2)}await game.run('pause()');await game.wait(.3);await game.run('play()');await game.press('KeyR');await game.wait(.3);
  const same=await now(),b=await deliver();
  ok('побитый: сняли до 1 500 ₽, написано сколько и за что',same.cash===before&&b.pay<5000&&b.pay>=3500&&cut(b.text)===5000-b.pay&&/побитый грузовик/.test(b.text)&&b.text.includes('+'+rub(b.pay)+' ₽')&&b.stored,b.text);
  ok('  надпись помещается в одну строку',b.fits);
  const twice=await game.run('(()=>{const was=save.cash;end10(true);return save.cash-was})()');ok('  вторая сдача ничего не меняет',twice===0);
  await game.seat('truck');await game.run('wreck()');const c=await deliver();ok('разбитый со всех сторон — минус 1 500 ₽, не больше',c.pay===3500&&cut(c.text)===1500,c.text);
  ok('вычет больше, когда повреждений больше',cut(b.text)<cut(c.text),cut(b.text)+' и '+cut(c.text)+' ₽');
  await game.seat('truck');const d=await deliver();ok('новый рейс после разбитого — снова вся награда',d.pay===5000,d.text);
 }
 {
  const secure=()=>game.run(()=>{enterGarage();Object.assign(walk,{x:dispatchers63[2].x,z:dispatchers63[2].z+1});start10(true,true)});
  await secure();await game.run('wreck()');const a=await deliver();ok('ценный груз: грузовик тот же, вычет тот же',a.pay===248500&&cut(a.text)===1500&&a.fits,a.text);
  await game.seat('truck');await game.run('wreck()');const was=await now();await game.press('KeyJ');await game.wait(.2);await game.press('Digit0');await game.wait(.3);const no=await now();
  ok('отказ от заказа: ни награды, ни вычета',!no.job&&no.cash===was.cash&&no.jobs===was.jobs);
  await game.seat('truck');await game.run('wreck()');const left=await now();await game.reload();await game.run(tools);const again=await now();
  ok('закрыл игру посреди рейса: деньги те же, заказа и вычета нет',!again.job&&again.cash===left.cash&&await game.run('whole()&&!truckDamage.hits.length'),rub(again.cash)+' ₽')
 }

 console.log('\n«Тихий рейс»');
 {
  // Свой Chaser в гараже: он не должен пострадать за чужой.
  await game.seat(1);await game.seat(3);
  await game.run('quiet()');const a=await deliver();ok('целый Chaser — вся награда, о вычете ни слова',a.pay===25000&&a.done===1&&!/побитый/.test(a.text)&&a.fits,a.text);
  await game.run('quiet()');await crash(95,.5);const hit=await now(),was=hit.cash;await game.press('KeyR');await game.wait(.3);const back=await now();
  ok('после аварии и R заказ на месте',hit.hits>0&&back.job&&!back.run&&back.cash===was);
  await game.run('pause()');await game.wait(.3);await game.run('play()');const b=await deliver();
  ok('побитый: сняли до 3 000 ₽, написано сколько и за что',b.pay<25000&&b.pay>=22000&&cut(b.text)===25000-b.pay&&/побитый Chaser/.test(b.text)&&b.text.includes('+'+rub(b.pay)+' ₽')&&b.stored,b.text);
  ok('  надпись помещается в одну строку',b.fits);
  // Сохранить не вышло: награда и вычет ждут второй попытки и приходят один раз.
  await game.run('quiet()');await game.run('wreck()');const from=await now();
  await game.run('keep=persist;persist=()=>false;goal()');const fail=await till("/Не удалось сохранить/.test($('notice').textContent)",8),stuck=await now();await game.run('persist=keep');
  await till('!jobActive',8);const c={...await game.run('said()'),cash:(await now()).cash};
  ok('сохранить не вышло — деньги те же, заказ ждёт',fail>=0&&stuck.cash===from.cash&&stuck.job);
  ok('  со второй попытки — минус 3 000 ₽ один раз',c.cash-from.cash===22000&&cut(c.text)===3000,c.text);
  await game.run('quiet()');await game.run('wreck()');const r=await now();await game.press('KeyJ');await game.press('KeyJ');await game.wait(.2);const no=await now();
  ok('отказ: ни награды, ни вычета',!no.job&&no.cash===r.cash);
  // Лёжа машину не передать.
  await game.run('quiet()');const lying=await game.run(()=>{goal();moves.stage='lying';for(let k=0;k<30;k++)step10(.1);const still=jobActive;moves.stage='';return still});ok('лёжа машину не передать',lying);await game.run('finish44(night44,false)');
  ok('свои машины целы, в сохранении чужих ударов нет',await game.run('whole()')&&await game.run(()=>{persist();return!/"hits":\[\[/.test(localStorage.bok3)}))
 }
 {
  // Игрок приехал на побитом ВАЗ, а свой целый Chaser стоит в гараже: их повреждения не путаются, пока под ним чужая машина.
  await game.run('save.index===3||changeBay05(3,true)');await game.run(()=>{walking=false;wreck();return new Promise(done=>setTimeout(done,300))});await game.run('quiet()');await game.run('wreck()');await game.wait(1);
  const mixed=await game.run(()=>({own:stationary05?.root.parent===parked05,i:save.right05,lamps:stationary05?.lamps&&Object.values(stationary05.lamps).some(v=>v<1),dented:!!dents.ready(stationary05)}));
  await game.run('finish44(night44,false)');await game.wait(.3);
  ok('чужие и другие вмятины на своём Chaser в гараже не появились',mixed.own&&mixed.i===1&&!mixed.lamps&&!mixed.dented,JSON.stringify(mixed));
  await game.run('carCrash.mend(damageOf(3))')
 }

 console.log('\nКурьер и соль');
 {
  await game.seat(0);await game.run('start10(false)');await game.run('wreck()');const was=await now();
  const got=await game.run(()=>{stage10=1;aim10();const b=parcel10[1];walking=true;walk.set(b.x,1.6,b.front-b.side*5.7);const cash=save.cash;use10(true);return{pay:save.cash-cash,...said(),hits:carDamage().hits.length,price:carCrash.repair(carDamage()).price}});
  ok('курьер на разбитой машине получает все 1 500 ₽',got.pay===1500&&!/побитый/.test(got.text),got.text);
  ok('  а своя машина ждёт ремонта в гараже',got.hits===was.hits&&got.price===3000,'ремонт '+got.price+' ₽');
  await game.run('carCrash.mend(carDamage())');await game.seat('salt');await game.run('wreck()');const a=await deliver();
  await game.seat('salt');const roof=await game.run(()=>{goal();moves.stage='lying';for(let k=0;k<30;k++)step10(.1);const still=jobActive;moves.stage='';if(still)end10(false);return still});ok('лёжа соль не сдать, как и груз с грузовика',roof);
  ok('соль: за разбитый ВАЗ ничего не снимают',a.pay===750000&&!/побитый/.test(a.text),a.text)
 }
 ok('ошибок страницы нет',!game.errors.length,game.errors.join(' | '))
});
console.log(bad?'\nНЕТ: '+bad:'\nВсё в порядке');process.exitCode=bad?1:0;

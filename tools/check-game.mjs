// Проверка настоящей игры в скрытом окне: node tools/check-game.mjs. Занимает меньше минуты, нужны Edge и Windows.
// Первая часть: игра открывается, едет, играет радио, снимок и ошибки страницы собираются.
// Вторая: окно, его процессы и временный профиль исчезают, даже если проверка упала или её оборвали.
// Само окно и подсказка, как им пользоваться, — в tools/game.mjs.
import fs from 'node:fs';import path from 'node:path';import {spawn,execFileSync} from 'node:child_process';import {fileURLToPath} from 'node:url';
import {open,withGame} from './game.mjs';import {measure} from './measure-cars.mjs';
const ME=fileURLToPath(import.meta.url),nap=ms=>new Promise(r=>setTimeout(r,ms));

// Процессы, запущенные с этим профилем: само окно, его помощники и сторож.
const alive=profile=>execFileSync('powershell',['-NoProfile','-Command',"Get-CimInstance Win32_Process|?{$_.ProcessId -ne $PID -and $_.CommandLine -like '*"+path.basename(profile)+"*'}|%{$_.Name}"],{encoding:'utf8',windowsHide:true}).split(/\s+/).filter(Boolean);

// ---------- Сценарии второй части: их запускает и обрывает эта же программа ----------
const ends={
 // Ошибка в сценарии: close() никто не зовёт.
 async throw(){const g=await open({w:640,h:360});console.log('профиль '+g.profile);await g.run('1');throw new Error('нарочно')},
 // Ждёт вечно, пока её не оборвут.
 async hang(){const g=await open({w:640,h:360});console.log('профиль '+g.profile);await g.run(()=>new Promise(()=>{}),{limit:600})},
 // Забыта: окно должно закрыться само, когда выйдет его время. Время идёт с мига, когда игра открылась.
 // Срок считает она сама: главная программа бывает занята и узнаёт об окне с опозданием.
 async forget(){
  const g=await open({w:640,h:360,life:20}),born=Date.now();console.log('профиль '+g.profile);
  if(alive(g.profile).includes('msedge.exe'))console.log('окно видно');
  try{await g.run(()=>new Promise(()=>{}),{limit:600})}
  catch(e){await new Promise(done=>process.stdout.write('прожило '+((Date.now()-born)/1000).toFixed(1)+' с, '+e.message+'\n',done));throw e}
 }
};
if(process.argv[2]){await ends[process.argv[2]]();process.exit(0)}

let bad=0;const ok=(name,good,text='')=>{if(!good)bad++;console.log((good?'  да  ':'  НЕТ ')+name.padEnd(58)+' '+text);return good};
async function vanished(profile,seconds){
 const from=Date.now(),past=()=>(Date.now()-from)/1000;
 // Последний взгляд — уже после срока: один список процессов на занятом компьютере собирается несколько секунд.
 for(let last=false;;await nap(400)){
  const left=fs.existsSync(profile)?null:alive(profile);if(left&&!left.length)return{gone:true,text:'за '+past().toFixed(1)+' с'};
  if(last)return{gone:false,text:left?'процессы: '+left.join(', '):'профиль остался, процессы: '+(alive(profile).join(', ')||'нет')};
  last=past()>=seconds
 }
}

// Запускает сценарий из ends, ждёт его конца или обрывает сама и смотрит, что осталось.
async function ending(name,scenario,stop){
 const p=spawn(process.execPath,[ME,scenario],{stdio:['ignore','pipe','ignore'],windowsHide:true}),out=new Promise(end=>p.on('exit',end));let text='';
 // close приходит, когда весь вывод прочитан, exit может его обогнать.
 const read=new Promise(end=>p.on('close',end));p.stdout.setEncoding('utf8');
 const profile=await new Promise(done=>{p.stdout.on('data',d=>{const m=(text+=d).match(/профиль (.+)\n/);if(m)done(m[1].trim())});read.then(()=>done(''))});
 if(!profile)return[name,false,'окно не открылось'];
 if(scenario==='forget'){
  // Живёт весь свой срок 20 секунд, и закрывает её сторож, а не предел самой проверки. Сторожу под нагрузкой нужно время.
  const code=await out;await read;const [,lived,why]=text.match(/прожило (\S+) с, (.+)/)||[],v=await vanished(profile,10);
  return[name,text.includes('окно видно')&&lived>18&&lived<110&&why.trim()==='окно закрылось'&&code!==0&&v.gone,v.text+', окно прожило '+lived+' с']
 }
 // Сценарий с ошибкой кончается сразу, его процессы можно не застать.
 const was=scenario==='throw'||alive(profile).includes('msedge.exe');stop?.(p);
 const code=stop?1:await out,v=await vanished(profile,10);return[name,was&&code!==0&&v.gone,v.text]
}
// Живёт 20 секунд после открытия, поэтому запускается первой и ждёт рядом с остальными.
const forgotten=ending('проверка зависла и забыта','forget');

console.log('Игра в скрытом окне');
// «Звук машины» 80 %, чтобы было видно, что источники звука слушаются настройки.
const game=await open({storage:{bokMotor:'80'}}),shot=path.join(game.profile,'shot.png');
try{
 ok('открылась без ошибок',!game.errors.length,game.errors.join(' | '));
 ok('процессы окна видны проверке',alive(game.profile).includes('msedge.exe'));
 // Профиль только что создан: в нём лишь то, что положила проверка, и свежее сохранение самой игры.
 const save=await game.run(()=>({cash:save.cash,index:save.index,extra:Object.keys(localStorage).filter(k=>!/^bok(Assembly06_\d|IrisRoad1|Motor|3)$/.test(k))}));
 ok('сохранение новое, не игрока',save.cash===10000&&save.index===3&&!save.extra.length,save.cash+' ₽, лишних ключей '+save.extra.length);
 // Шейдеры мира игра готовит в меню, понемногу за кадр. Если список тянется, последние собираются уже после «Играть» и дёргают кадр.
 const warm=await game.run(()=>new Promise(ok=>{let n=-1;const f=()=>{if(n<0){if(!warmList.length&&warmKey){warmKey='';n=0}}else if(n++&&!warmList.length)return ok(n);requestAnimationFrame(f)};f()}));
 ok('подготовка шейдеров не тянется',warm<220,'второй раз по всему списку за '+warm+' кадров');

 // Дополнительный источник звука. Постоянный сигнал 1 показывает громкость, с которой он дошёл до общего выхода.
 await game.run(()=>{
  window.probe=()=>{const p={built:0};p.plug=gameSound.plug((audio,out)=>{p.built++;const one=audio.createConstantSource(),look=audio.createAnalyser(),d=new Float32Array(32);one.connect(out);one.start();out.connect(look);p.level=()=>{look.getFloatTimeDomainData(d);return d[31]}});return p};
  window.early=probe()
 });
 const silent=await game.run(()=>early.built);await game.seat(0,{x:-300,z:-400});await game.wait(.6);
 const loud=()=>game.run(()=>({early:early.level(),late:window.late?.level(),built:[early.built,window.late?.built],set:gameMenu.motorVolume})),near=(a,b)=>Math.abs(a-b)<.02;
 const first=await loud();ok('звук: источник ждёт, пока игрок включит звук',silent===0&&first.built[0]===1&&near(first.early,first.set),'громкость '+first.early.toFixed(2)+' при настройке '+first.set);
 await game.run(()=>{window.late=probe();late.plug.volume=.25;early.plug.volume=.5});await game.wait(.6);
 const two=await loud();ok('звук: у каждого источника своя громкость',two.built[1]===1&&near(two.early,.5*two.set)&&near(two.late,.25*two.set),two.early.toFixed(2)+' и '+two.late.toFixed(2));
 await game.press('Escape');await game.wait(.6);const menu=await loud();ok('звук: в меню источники молчат',menu.early<.01&&menu.late<.01,menu.early.toFixed(3)+' и '+menu.late.toFixed(3));

 // Каждая машина трогается по нажатой клавише W, как у игрока. Заодно сверяем колёса модели с расчётом аварии.
 const far=[];
 const names=await game.run(()=>models);
 for(const [i,name] of [...names.entries(),['truck','Грузовик']]){
  await game.seat(i,{x:-300,z:-400});const from=await game.where(),to=await game.drive('KeyW',1.5),way=Math.hypot(to.x-from.x,to.z-from.z);
  ok(name+' едет',way>1.2&&to.kmh>7&&to.z<from.z,way.toFixed(1)+' м за 1,5 с, '+to.kmh.toFixed(0)+' км/ч');
  const off=await game.run(()=>{const all=carCrash.WHEELS[truckMode?carImpact.TRUCK:save.index];return Math.max(...(truckMode?tires10:auto.wheels).map(w=>{const p=w.mount.position;return Math.min(...all.map(([x,z,r])=>Math.max(Math.abs(Math.abs(p.x)-x),Math.abs(p.z-z),Math.abs((w.radius33??.5)-r))))}))});
  if(!(off<.005))far.push(name+' '+off)
 }
 ok('колёса в расчёте аварии там же, где у моделей',!far.length,far.join(', '));
 // Сама проверка бывает занята по нескольку секунд, например списком процессов. Машина не должна ехать всё это время.
 await game.seat(1,{x:-300,z:-400});setTimeout(()=>Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,4000),5);
 {const at=await game.drive('KeyW',1.5),way=-400-at.z;ok('занятая проверка не удлиняет поездку',way>1.2&&way<6,way.toFixed(1)+' м за 1,5 с')}
 // Кузов в расчёте — по всем сеткам модели. У Silvia они лежат отдельно, у неё легко обмерить один капот.
 const shell=await game.run(()=>carCrash.SHELL.map(({low,top,roof,at})=>({low,top,roof,at}))),real=await measure(game);
 const off=real.map((m,i)=>{const s=shell[i],near=(a,b)=>a.reduce((d,x,k)=>Math.max(d,Math.abs(x-b[k])),0);return m.at.length===s.at.length?Math.max(near([m.low,m.top,...m.roof],[s.low,s.top,...s.roof]),...m.at.map((p,k)=>near(p,s.at[k]))):9});
 ok('кузов в расчёте аварии такой же, как у моделей',off.every(d=>d<.025),'до '+(Math.max(...off)*100).toFixed(0)+' см');
 const long=Math.max(...real[2].at.map(p=>p[2]))-Math.min(...real[2].at.map(p=>p[2]));
 ok('Silvia обмерена целиком: нос, корма, борта и крыша',real[2].points>1e5&&long>4.4&&real[2].top>1.15,real[2].points+' точек, длина '+long.toFixed(2)+' м');
 await game.seat(6,{x:-300,z:-400,speed:14});const turn=await game.drive('KeyW KeyA',1.5);
 ok('две клавиши сразу: занос влево',turn.yaw>.2,'повернула на '+(turn.yaw*57.3).toFixed(0)+'°');

 await game.shot(shot);const png=fs.readFileSync(shot);
 ok('снимок',png.readUInt32BE(16)===1280&&png.readUInt32BE(20)===720&&png.length>2e5,'1280×720, '+(png.length/1024).toFixed(0)+' КБ');

 // Магнитола: Ё открывает панель, ] включает следующий трек.
 await game.run(()=>{const play=HTMLMediaElement.prototype.play;HTMLMediaElement.prototype.play=function(){window.radio=this;return play.call(this)};view=1});
 await game.press('Backquote');await game.wait(.2);
 const panel=await game.run(()=>gameSound.panelOpen);await game.press('BracketRight');await game.wait(1.5);
 const song=await game.run(()=>({name:document.querySelector('#deck58 strong').textContent,time:window.radio?.currentTime,paused:window.radio?.paused}));
 ok('магнитола: панель по Ё, трек по ]',panel&&!song.paused&&song.time>.5,song.name+', играет '+(+song.time).toFixed(1)+' с');
 await game.press('Escape');ok('Esc закрывает панель, а не игру',await game.run(()=>!gameSound.panelOpen&&active));
 ok('за всю езду ошибок страницы нет',!game.errors.length,game.errors.join(' | '));

 await game.run(()=>{setTimeout(()=>{throw new Error('проба 1')});console.error('проба 2');Promise.reject(new Error('проба 3'));return fetch('нет-такого.js').then(()=>{})});await game.wait(.1);
 const seen=game.errors.join(' | ');ok('ошибки страницы собираются',['проба 1','проба 2','проба 3','нет файла /нет-такого.js'].every(t=>seen.includes(t)),game.errors.length+' из 4')
}finally{await game.close()}
{const v=await vanished(game.profile,10);ok('обычный конец: окна, процессов и профиля нет',v.gone,v.text)}

console.log('\nОкно закрывается само');
// taskkill ругается, если помощник успел закончиться сам.
const cut=p=>{try{execFileSync('taskkill',['/PID',String(p.pid),'/T','/F'],{stdio:'ignore',windowsHide:true})}catch{}};
for(const [name,good,text] of await Promise.all([ending('ошибка в сценарии','throw'),ending('проверку оборвали','hang',p=>p.kill()),ending('проверку оборвали вместе с её процессами','hang',cut),forgotten]))
 ok(name+': ничего не осталось',good,text);

console.log(bad?'\nНе прошло: '+bad:'\nВсё в порядке');process.exit(bad?1:0);

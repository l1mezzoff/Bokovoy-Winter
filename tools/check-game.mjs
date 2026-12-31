// Проверка настоящей игры в скрытом окне: node tools/check-game.mjs. Занимает меньше минуты, нужны Edge и Windows.
// Первая часть: игра открывается, едет, играет радио, снимок и ошибки страницы собираются.
// Вторая: окно, его процессы и временный профиль исчезают, даже если проверка упала или её оборвали.
// Само окно и подсказка, как им пользоваться, — в tools/game.mjs.
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {spawn,execFileSync} from 'node:child_process';import {fileURLToPath} from 'node:url';
import {open,withGame} from './game.mjs';
const ME=fileURLToPath(import.meta.url),nap=ms=>new Promise(r=>setTimeout(r,ms));

// ---------- Сценарии второй части: их запускает и обрывает эта же программа ----------
const ends={
 // Ошибка в сценарии: close() никто не зовёт.
 async throw(){const g=await open({w:640,h:360});console.log('профиль '+g.profile);await g.run('1');throw new Error('нарочно')},
 // Ждёт вечно, пока её не оборвут.
 async hang(){const g=await open({w:640,h:360});console.log('профиль '+g.profile);await g.run(()=>new Promise(()=>{}),{limit:600})},
 // Забыта: окно должно закрыться само, когда выйдет его время.
 async forget(){const g=await open({w:640,h:360,life:20});console.log('профиль '+g.profile);await g.run(()=>new Promise(()=>{}),{limit:600})}
};
if(process.argv[2]){await ends[process.argv[2]]();process.exit(0)}

let bad=0;const ok=(name,good,text='')=>{if(!good)bad++;console.log((good?'  да  ':'  НЕТ ')+name.padEnd(58)+text);return good};
// Процессы, запущенные с этим профилем: само окно, его помощники и сторож.
const alive=profile=>execFileSync('powershell',['-NoProfile','-Command',"Get-CimInstance Win32_Process|?{$_.ProcessId -ne $PID -and $_.CommandLine -like '*"+path.basename(profile)+"*'}|%{$_.Name}"],{encoding:'utf8',windowsHide:true}).split(/\s+/).filter(Boolean);
async function vanished(profile,seconds){
 const from=Date.now();let left=[];
 while(Date.now()-from<seconds*1000){if(!fs.existsSync(profile)&&!(left=alive(profile)).length)return{gone:true,text:'за '+((Date.now()-from)/1000).toFixed(1)+' с'};await nap(400)}
 return{gone:false,text:(fs.existsSync(profile)?'профиль остался, ':'')+'процессы: '+(left.join(', ')||'нет')}
}

// Запускает сценарий из ends, ждёт его конца или обрывает сама и смотрит, что осталось.
async function ending(name,scenario,stop){
 const p=spawn(process.execPath,[ME,scenario],{stdio:['ignore','pipe','ignore'],windowsHide:true}),out=new Promise(end=>p.on('exit',end));
 const profile=await new Promise(done=>{let text='';p.stdout.on('data',d=>{const m=(text+=d).match(/профиль (.+)/);if(m)done(m[1].trim())});out.then(()=>done(''))});
 if(!profile)return[name,false,'окно не открылось'];
 // Сценарий с ошибкой кончается сразу, его процессы можно не застать.
 const was=scenario==='throw'||alive(profile).includes('msedge.exe');stop?.(p);
 const code=stop?1:await out,v=await vanished(profile,10);return[name,was&&code!==0&&v.gone,v.text]
}
// Живёт 20 секунд, поэтому запускается первой и ждёт рядом с остальными.
const forgotten=ending('проверка зависла и забыта','forget');

console.log('Игра в скрытом окне');
const game=await open(),shot=path.join(os.tmpdir(),path.basename(game.profile)+'.png');
try{
 ok('открылась без ошибок',!game.errors.length,game.errors.join(' | '));
 ok('процессы окна видны проверке',alive(game.profile).includes('msedge.exe'));
 // Профиль только что создан: в нём лишь то, что положила проверка, и свежее сохранение самой игры.
 const save=await game.run(()=>({cash:save.cash,index:save.index,extra:Object.keys(localStorage).filter(k=>!/^bok(Assembly06_\d|IrisRoad1|3)$/.test(k))}));
 ok('сохранение новое, не игрока',save.cash===10000&&save.index===3&&!save.extra.length,save.cash+' ₽, лишних ключей '+save.extra.length);

 // Каждая машина трогается по нажатой клавише W, как у игрока.
 const names=await game.run(()=>models);
 for(const [i,name] of [...names.entries(),['truck','Грузовик']]){
  await game.seat(i,{x:-300,z:-400});const from=await game.where(),to=await game.drive('KeyW',2),way=Math.hypot(to.x-from.x,to.z-from.z);
  ok(name+' едет',way>4&&to.kmh>12&&to.z<from.z,way.toFixed(0)+' м за 2 с, '+to.kmh.toFixed(0)+' км/ч')
 }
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
}finally{await game.close();fs.rmSync(shot,{force:true})}
{const v=await vanished(game.profile,10);ok('обычный конец: окна, процессов и профиля нет',v.gone,v.text)}

console.log('\nОкно закрывается само');
// taskkill ругается, если помощник успел закончиться сам.
const cut=p=>{try{execFileSync('taskkill',['/PID',String(p.pid),'/T','/F'],{stdio:'ignore',windowsHide:true})}catch{}};
for(const [name,good,text] of await Promise.all([ending('ошибка в сценарии','throw'),ending('проверку оборвали','hang',p=>p.kill()),ending('проверку оборвали вместе с её процессами','hang',cut),forgotten]))
 ok(name+': ничего не осталось',good,text);

console.log(bad?'\nНе прошло: '+bad:'\nВсё в порядке');process.exit(bad?1:0);

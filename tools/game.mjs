// Настоящая игра из Bokovoy/ в скрытом окне Edge: для проверок, замеров и снимков. Ничего к игре не добавляет.
// Профиль каждый раз новый и временный, поэтому сохранения игрока не видны и не меняются.
//
//   import {withGame} from './game.mjs';
//   await withGame({},async game=>{
//    await game.seat(0,{x:-300,z:-400,yaw:0,speed:60/3.6});   // за руль: 0–7 — номер из models в game.js, 'truck' — грузовик, 'salt' — чужой ВАЗ с солью
//    const at=await game.drive('KeyW KeyA',3);                // держит клавиши 3 секунды; вернёт x, z, yaw, v, side, kmh
//    const n=await game.run(()=>solidsNear(state.x,state.z).length);    // код на странице: видны все переменные game.js
//    await game.run(kmh=>{state.v=kmh/3.6},90);               // значения снаружи передавать так, замыкания не работают
//    await game.shot('C:/…/снимок.png');
//    if(game.errors.length)throw new Error(game.errors.join('\n'))
//   });
// Долгий код: последним аргументом run() передать {limit: секунд}, обычно ждём 60.
//
// withGame закрывает окно сам. С open() окно закрывает game.close(). Если проверка упала, её оборвали или она
// длится дольше life секунд, окно, его процессы и профиль уберёт сторож.
// open({w,h})         размер окна, 1280×720
// open({built:false}) новый игрок в гараже; иначе все машины собраны
// open({storage})     что положить в localStorage до запуска: {ключ: строка}. Так проверяются старые сохранения
// open({dir})         другая папка Bokovoy, например из прошлой версии: сравнить «до» и «после» в одном заходе
// open({life})        сколько секунд окну можно жить с мига, когда игра открылась, 300. На занятом компьютере она открывается долго
// game.errors         ошибки страницы: исключения, console.error и файлы, которых нет
// game.press('KeyR')  нажать и отпустить; game.hold('KeyW') — держать до следующего hold(), hold('') — отпустить всё
// game.wait(2)        подождать 2 секунды по кадрам игры
// game.reload()       открыть страницу заново с тем, что игра сохранила
// Время суток и погода идут по московским часам. Полдень для снимка: await game.run('mskHour=()=>12').
// Кадры живые, до 60 в секунду. Несколько окон сразу делят одну видеокарту и мешают замерам.
// Проверка самого окна: node tools/check-game.mjs.
import http from 'node:http';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {spawn,execFile} from 'node:child_process';import {randomUUID} from 'node:crypto';import {fileURLToPath} from 'node:url';
const ME=fileURLToPath(import.meta.url),GAME=fileURLToPath(new URL('../Bokovoy/',import.meta.url));
const nap=ms=>new Promise(r=>setTimeout(r,ms));
const MIME={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.png':'image/png','.woff2':'font/woff2','.ogg':'audio/ogg'};
// Записи покупного трека в репозитории нет, игра это знает. Значок вкладки браузер просит сам.
const MAYBE=['/radio-flyday-chinatown.ogg','/favicon.ico'];
const ARGS=['--headless=new','--remote-debugging-port=0','--no-first-run','--no-default-browser-check','--mute-audio','--disable-extensions',
 // Без этого Edge сам входит в учётную запись Windows и включает синхронизацию даже во временном профиле.
 '--disable-sync','--disable-features=msImplicitSignin,msEdgeImplicitSignin,msSeamlessWebToBrowserSignIn'];

// ---------- Закрыть окно и удалить профиль ----------
// Edge перезапускает сам себя, поэтому номер процесса из spawn не годится. Окно находится по его профилю.
const portOf=profile=>{try{return +fs.readFileSync(path.join(profile,'DevToolsActivePort'),'utf8').split('\n')[0]||0}catch{return 0}};
const drop=profile=>{try{fs.rmSync(profile,{recursive:true,force:true})}catch{}return !fs.existsSync(profile)};
async function ask(port){
 const v=await(await fetch('http://127.0.0.1:'+port+'/json/version',{signal:AbortSignal.timeout(2000)})).json();
 await new Promise(ok=>{const w=new WebSocket(v.webSocketDebuggerUrl);w.onopen=()=>w.send('{"id":1,"method":"Browser.close"}');w.onclose=w.onerror=ok;setTimeout(ok,2000).unref()})
}
const kill=profile=>new Promise(ok=>execFile('powershell',['-NoProfile','-Command',"Get-CimInstance Win32_Process -Filter \"Name='msedge.exe'\"|?{$_.CommandLine -like '*"+path.basename(profile)+"*'}|%{Stop-Process -Id $_.ProcessId -Force}"],{windowsHide:true},ok));
async function shut(profile){
 for(let i=0,port;i<10&&fs.existsSync(profile);i++){if(port=portOf(profile)){await ask(port).catch(()=>{});break}await nap(200)}
 // Пока Edge жив, он держит lockfile.
 for(let i=0;i<20&&fs.existsSync(path.join(profile,'lockfile'));i++)await nap(150);
 for(let i=0;i<6;i++){if(drop(profile))return;await nap(200)}
 await kill(profile);for(let i=0;i<20;i++){if(drop(profile))return;await nap(300)}
}

// ---------- Сторож ----------
// Отдельная программа. Держит соединение с проверкой: проверка закончилась любым способом — соединение рвётся.
// Запускается через посредника, который сразу выходит: иначе taskkill /T вместе с проверкой снял бы и сторожа.
if(process.argv[2]==='--guard-start'){spawn(process.execPath,[ME,'--guard',...process.argv.slice(3)],{detached:true,stdio:'ignore',windowsHide:true}).unref();process.exit(0)}
// Срок life идёт с мига, когда игра открылась: об этом сообщает «!» в соединении. На само открытие есть своё время, OPENING секунд.
const OPENING=180;
if(process.argv[2]==='--guard'){
 const [,,,port,profile,life]=process.argv;
 await new Promise(end=>{
  let timer=setTimeout(end,OPENING*1000);
  const q=http.get('http://127.0.0.1:'+port+'/alive',r=>{r.on('data',d=>{if(String(d).includes('!')){clearTimeout(timer);timer=setTimeout(end,life*1000)}});r.on('close',end)});q.on('error',end)
 });
 if(fs.existsSync(profile))await shut(profile);
 process.exit(0)
}

function serve(dir,errors){
 const root=path.resolve(dir)+path.sep;let guard,line;const guarded=new Promise(ok=>guard=ok);
 const srv=http.createServer((q,r)=>{
  let url=decodeURIComponent(q.url.split('?')[0]);if(url==='/')url='/index.html';
  if(url==='/alive'){line=r;r.writeHead(200);r.write('.');return guard()}
  if(url==='/empty'){r.writeHead(200,{'content-type':MIME['.html']});return r.end('<!doctype html>')}
  const f=path.resolve(root+url);
  if(!f.startsWith(root)||!fs.existsSync(f)||!fs.statSync(f).isFile()){if(!MAYBE.includes(url))errors.push('нет файла '+url);r.writeHead(404);return r.end()}
  r.writeHead(200,{'content-type':MIME[path.extname(f)]||'application/octet-stream','cache-control':'no-store'});fs.createReadStream(f).pipe(r)
 });
 return new Promise(ok=>srv.listen(0,'127.0.0.1',()=>ok({port:srv.address().port,guarded,opened(){return new Promise(ok=>line.write('!',ok))},stop(){srv.close();srv.closeAllConnections()}})))
}

// Все детали всех машин стоят. Номеров больше, чем деталей: лишние игра пропускает.
const ALL=JSON.stringify([...Array(2000).keys()]),BUILT=Object.fromEntries([0,1,3,4,5,6,7].map(i=>['bokAssembly06_'+i,ALL]).concat([['bokIrisRoad1',ALL]]));
const VK={Space:32,Escape:27,Enter:13,Tab:9,ShiftLeft:16,ControlLeft:17,ArrowLeft:37,ArrowUp:38,ArrowRight:39,ArrowDown:40};
const vk=code=>VK[code]||code.replace(/^(Key|Digit)/,'').charCodeAt(0),list=keys=>(keys||'').split(' ').filter(Boolean);

export async function open({w=1280,h=720,built=true,storage={},dir=GAME,life=300}={}){
 const edge=['C:/Program Files (x86)','C:/Program Files'].map(d=>d+'/Microsoft/Edge/Application/msedge.exe').find(f=>fs.existsSync(f));if(!edge)throw new Error('не найден Microsoft Edge');
 const errors=[],srv=await serve(dir,errors),profile=path.join(os.tmpdir(),'bok-game-'+randomUUID().slice(0,8));
 let ws,dead='';const waits=new Map();
 const close=async()=>{dead||='игра закрыта';await shut(profile);try{ws?.close()}catch{}srv.stop()};
 try{
  // Сначала сторож, потом профиль и окно: без присмотра они не существуют ни секунды.
  spawn(process.execPath,[ME,'--guard-start',String(srv.port),profile,String(life)],{stdio:'ignore',windowsHide:true});
  if(await Promise.race([srv.guarded,new Promise(ok=>setTimeout(ok,15000,'late').unref())])==='late')throw new Error('сторож не запустился');
  fs.mkdirSync(profile);
  spawn(edge,[...ARGS,'--user-data-dir='+profile,'--window-size='+w+','+h,'about:blank'],{stdio:'ignore'}).unref();
  let page;for(let i=0;i<150&&!page;i++){await nap(200);const port=portOf(profile);if(port)page=await fetch('http://127.0.0.1:'+port+'/json').then(r=>r.json()).then(l=>l.find(t=>t.type==='page')).catch(()=>{})}
  if(!page)throw new Error('Edge не открылся за 30 секунд');
  ws=new WebSocket(page.webSocketDebuggerUrl);await new Promise((ok,no)=>{ws.onopen=ok;ws.onerror=()=>no(new Error('нет связи с окном'))});
  let id=0;
  const lost=why=>{dead||=why;for(const [,no] of waits.values())no(new Error(dead));waits.clear()};
  ws.onclose=()=>lost('окно закрылось');
  ws.onmessage=e=>{
   const m=JSON.parse(e.data),p=m.params;
   if(m.id){const [ok,no]=waits.get(m.id)||[];waits.delete(m.id);if(m.error)no?.(new Error(m.error.message));else ok?.(m.result)}
   else if(m.method==='Runtime.exceptionThrown')errors.push((p.exceptionDetails.exception?.description||p.exceptionDetails.text).slice(0,500));
   else if(m.method==='Runtime.consoleAPICalled'&&p.type==='error')errors.push(p.args.map(a=>a.value??a.description).join(' ').slice(0,500));
   else if(m.method==='Inspector.targetCrashed'){errors.push('страница упала');lost('страница упала')}
  };
  const send=(method,params={})=>new Promise((ok,no)=>{if(dead)return no(new Error(dead));waits.set(++id,[ok,no]);ws.send(JSON.stringify({id,method,params}))});
  // Функция или строка кода. Вернуть можно всё, что понимает JSON. limit — сколько секунд ждать ответа.
  async function run(code,...args){
   const limit=args.at(-1)?.limit&&Object.keys(args.at(-1)).length===1?args.pop().limit:60;
   const expression=typeof code==='function'?'('+code+')(...'+JSON.stringify(args)+')':code;let timer;
   const late=new Promise((_,no)=>timer=setTimeout(()=>no(new Error('страница не ответила за '+limit+' с')),limit*1000));
   // userGesture: иначе браузер не включит звук.
   const r=await Promise.race([send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true,userGesture:true}),late]).finally(()=>clearTimeout(timer));
   if(r.exceptionDetails)throw new Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value
  }
  async function go(url){
   await run('window.leaving=true');await send('Page.navigate',{url:'http://127.0.0.1:'+srv.port+url});
   // Прежняя страница может ответить ещё раз, поэтому она помечена.
   const ready=url==='/'?"typeof animate==='function'&&lastFPS>0":'true';
   for(let i=0;i<300;i++){if(await run("!window.leaving&&location.pathname==='"+url+"'&&document.readyState==='complete'&&"+ready).catch(()=>false))return;if(dead)break;await nap(100)}
   throw new Error('игра не запустилась. '+(dead||errors.join(' | ')))
  }
  await send('Runtime.enable');await send('Page.enable');await send('Inspector.enable');
  await send('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:false});
  // Сохранение кладём с пустой страницы того же адреса, чтобы файлы игры отдавать как есть.
  await go('/empty');await run(s=>{for(const k in s)localStorage.setItem(k,s[k])},{...(built?BUILT:{}),...storage});await go('/');await srv.opened();

  let held=[];
  const key=(type,code)=>send('Input.dispatchKeyEvent',{type,code,key:code.replace(/^Key/,'').toLowerCase(),windowsVirtualKeyCode:vk(code)});
  const hold=async keys=>{const next=list(keys);for(const k of held)if(!next.includes(k))await key('keyUp',k);for(const k of next)if(!held.includes(k))await key('rawKeyDown',k);held=next};
  const press=async keys=>{for(const k of list(keys)){await key('rawKeyDown',k);await key('keyUp',k)}};
  const wait=sec=>run(sec=>new Promise(ok=>{let from;const f=t=>{from??=t;t-from>=sec*1000?ok():requestAnimationFrame(f)};requestAnimationFrame(f)}),sec,{limit:sec+60});
  const where=()=>run(()=>({x:state.x,z:state.z,yaw:state.yaw,v:state.v,side:state.side,spin:state.spin,kmh:Math.hypot(state.v,state.side)*3.6}));
  // Время и место считает сама страница, с мига, когда клавиши дошли до игры. Node бывает занят по нескольку секунд,
  // и машина за это время уезжала на десятки метров, до первого дерева. Секунды — игры: её кадр не длиннее 0,06 с,
  // и на занятом компьютере машина по часам не успевала разогнаться.
  const drive=async(keys,sec)=>{
   await run((codes,sec)=>{window.driven=new Promise(ok=>{
    const left=new Set(codes),down=e=>left.delete(e.code);let gone=0,was;addEventListener('keydown',down,true);
    const f=t=>{if(!left.size){gone+=Math.min(.06,(t-(was??t))/1000);was=t}if(!(gone>=sec))return requestAnimationFrame(f);removeEventListener('keydown',down,true);for(const k of codes)delete held[k];ok({x:state.x,z:state.z,yaw:state.yaw,v:state.v,side:state.side,spin:state.spin,kmh:Math.hypot(state.v,state.side)*3.6})};requestAnimationFrame(f)
   })},list(keys).filter(k=>!held.includes(k)),sec);
   await hold(keys);const at=await run('driven',{limit:sec+60});await hold('');return at
  };
  const seat=(car=0,at={})=>run((car,{speed=0,...at})=>{
   const salt=car==='salt',truck=salt||car==='truck';
   if(jobActive)end10(false);
   if(truck){enterGarage();if(typeof dispatchers63==='object')Object.assign(walk,{x:dispatchers63[salt?3:0].x,z:dispatchers63[salt?3:0].z+1});start10(true,false,salt)}
   else{if(!hasCar06(car))save.garage06.push(car);changeBay05(car,true)}
   spawn(false);play();motor=true;cranking=0;manual=false;chosen=0;
   Object.assign(state,at,{v:speed});carPhysics.reset(state);settle46()
  },car,at);
  // Снимок ждёт свежего кадра.
  const shot=async file=>{await wait(0);fs.writeFileSync(file,Buffer.from((await send('Page.captureScreenshot',{format:'png'})).data,'base64'))};
  return{run,seat,drive,hold,press,wait,where,shot,close,errors,profile,reload:()=>go('/')}
 }catch(e){await close();throw e}
}
export async function withGame(options,scenario){const game=await open(options);try{return await scenario(game)}finally{await game.close()}}

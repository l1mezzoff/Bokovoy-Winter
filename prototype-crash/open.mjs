// ПРОТОТИП АВАРИИ, потом выбросить. Отдаёт настоящую игру из Bokovoy/ и добавляет к странице файлы прототипа.
// Профиль свой и временный: сохранения игрока не видны и не меняются.
// Запуск окном: node prototype-crash/open.mjs. Для проверок: import {open} from './open.mjs' — без окна.
import http from 'node:http';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {spawn} from 'node:child_process';import {fileURLToPath} from 'node:url';
const HERE=path.dirname(fileURLToPath(import.meta.url)),GAME=path.resolve(HERE,'../Bokovoy');
const EDGE=['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe','C:/Program Files/Microsoft/Edge/Application/msedge.exe'].find(f=>fs.existsSync(f));
// Без этого Edge сам входит в учётную запись Windows и включает синхронизацию даже во временном профиле.
const NOSIGN=['--disable-sync','--disable-features=msImplicitSignin,msEdgeImplicitSignin,msSeamlessWebToBrowserSignIn'];
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.png':'image/png','.jpg':'image/jpeg','.woff2':'font/woff2','.json':'application/json','.bin':'application/octet-stream','.ogg':'audio/ogg','.mp3':'audio/mpeg','.wav':'audio/wav'};
// Порядок важен: сначала вид, потом физика и сцена. Файла нет — страница работает без него.
const FILES=['boot.js','noise.js','look.js','crash.js'];
const seed=`<script>try{localStorage.setItem('bokAssembly06_0',JSON.stringify([...Array(160).keys()]))}catch{}</script>`;
function page(){
 const extra=FILES.filter(f=>fs.existsSync(path.join(HERE,f))).map(f=>'<script src="/proto/'+f+'"></script>').join('');
 return fs.readFileSync(path.join(GAME,'index.html'),'utf8').replace('<script src="three.min.js">',seed+'<script src="three.min.js">').replace('<script src="three.min.js">',(alive?'<script>new EventSource("/alive")</script>':'')+'<script src="three.min.js">').replace('<script src="game.js"></script>','<script src="game.js"></script>'+extra)
}
// Окно держит соединение /alive. Edge часто открывает окно вторым процессом, а первый сразу завершается, поэтому за процессом следить нельзя.
let alive=null;
function serve(){
 const srv=http.createServer((q,r)=>{
  const url=decodeURIComponent(q.url.split('?')[0]);
  if(url==='/'||url==='/index.html'){r.writeHead(200,{'content-type':mime['.html'],'cache-control':'no-store'});return r.end(page())}
  if(url==='/alive'&&alive){r.writeHead(200,{'content-type':'text/event-stream','cache-control':'no-store'});r.write('retry: 500\n\n');alive.add(r);r.on('close',()=>alive.delete(r));return}
  const proto=url.startsWith('/proto/'),root=proto?HERE:GAME,f=path.join(root,proto?url.slice(7):url);
  if(!path.resolve(f).startsWith(root+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile()){r.writeHead(404);return r.end()}
  r.writeHead(200,{'content-type':mime[path.extname(f)]||'application/octet-stream','cache-control':'no-store'});fs.createReadStream(f).pipe(r)
 });
 return new Promise(ok=>srv.listen(0,'127.0.0.1',()=>ok(srv)))
}
// Сторож. Проверка может упасть или её оборвут по времени, и тогда close() не вызовется, а невидимая игра останется работать.
// Он живёт отдельно, ждёт конца проверки и закрывает её Edge через порт отладки: номер процесса не годится, Edge перезапускает сам себя.
const GUARD=`const [pid,port,prof]=process.argv.slice(1),fs=require('fs'),nap=ms=>new Promise(r=>setTimeout(r,ms));
const lives=()=>{try{process.kill(+pid,0);return true}catch{return false}};
(async()=>{while(lives())await nap(1000);
let done=false;for(let i=0;i<20;i++){try{const v=await(await fetch('http://127.0.0.1:'+port+'/json/version',{signal:AbortSignal.timeout(3000)})).json();
await new Promise((ok,no)=>{const w=new WebSocket(v.webSocketDebuggerUrl);w.onopen=()=>w.send('{"id":1,"method":"Browser.close"}');w.onclose=ok;w.onerror=no;setTimeout(ok,3000)});done=true}catch{if(done)break}await nap(500)}
for(let i=0;i<8;i++){try{fs.rmSync(prof,{recursive:true,force:true});break}catch{await nap(500)}}process.exit(0)})()`;
// Без окна: run(код) выполняет код на странице, shot(файл) снимает экран, logs — ошибки страницы.
export async function open({w=1280,h=720,query='',wait=true}={}){
 const srv=await serve(),port=srv.address().port,prof=fs.mkdtempSync(path.join(os.tmpdir(),'bok-proto-')),dbg=20000+Math.floor(Math.random()*20000);
 const p=spawn(EDGE,['--headless=new','--remote-debugging-port='+dbg,'--user-data-dir='+prof,'--no-first-run',...NOSIGN,'--mute-audio','--disable-extensions','--window-size='+w+','+h,'about:blank'],{stdio:'ignore'});
 spawn(process.execPath,['-e',GUARD,String(process.pid),String(dbg),prof],{detached:true,stdio:'ignore',windowsHide:true}).unref();
 let list=[];for(let i=0;i<80;i++){await new Promise(r=>setTimeout(r,200));try{list=await(await fetch('http://127.0.0.1:'+dbg+'/json')).json();if(list.some(t=>t.type==='page'))break}catch{}}
 const ws=new WebSocket(list.find(t=>t.type==='page').webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);
 let id=0;const waits=new Map(),logs=[];
 ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id){waits.get(m.id)?.(m);waits.delete(m.id)}else if(m.method==='Runtime.exceptionThrown'){const d=m.params.exceptionDetails;logs.push((d.exception?.description||d.text).slice(0,500))}else if(m.method==='Runtime.consoleAPICalled'&&m.params.type==='error')logs.push(m.params.args.map(a=>a.value??a.description).join(' ').slice(0,500))};
 const send=(method,params={})=>new Promise(r=>{const k=++id;waits.set(k,r);ws.send(JSON.stringify({id:k,method,params}))});
 await send('Runtime.enable');await send('Page.enable');await send('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:false});
 await send('Page.navigate',{url:'http://127.0.0.1:'+port+'/'+query});
 const run=async(code,t=60000)=>{const m=await Promise.race([send('Runtime.evaluate',{expression:code,awaitPromise:true,returnByValue:true}),new Promise(r=>setTimeout(()=>r({late:true}),t))]);if(m.late)throw Error('страница не ответила за '+t+' мс');const x=m.result?.exceptionDetails;if(x)throw Error(x.exception?.description||x.text);return m.result?.result?.value};
 const shot=async f=>{const m=await send('Page.captureScreenshot',{format:'png'});fs.writeFileSync(f,Buffer.from(m.result.data,'base64'))};
 const close=async()=>{try{await Promise.race([send('Browser.close'),new Promise(r=>setTimeout(r,1500))])}catch{}try{ws.close()}catch{}srv.close();srv.closeAllConnections?.();if(p.exitCode===null)p.kill();for(let i=0;i<8;i++){try{fs.rmSync(prof,{recursive:true,force:true});break}catch{await new Promise(r=>setTimeout(r,250))}}};
 if(wait)for(let i=0;i<300;i++){if(await run("document.readyState==='complete'&&typeof animate==='function'&&typeof framesShown!=='undefined'&&(lastFPS>0||framesShown>2)&&(!!window.crashScene||!document.querySelector('script[src=\"/proto/crash.js\"]'))").catch(()=>false))break;await new Promise(r=>setTimeout(r,200))}
 return{run,shot,close,logs,port}
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 alive=new Set();const srv=await serve(),prof=path.join(os.tmpdir(),'bokovoy-crash-prototype');
 console.log('Прототип аварии открыт в отдельном окне. Это окно закроется вместе с ним.');
 const p=spawn(EDGE,['--app=http://127.0.0.1:'+srv.address().port+'/','--user-data-dir='+prof,'--no-first-run',...NOSIGN,'--no-default-browser-check','--disable-extensions','--start-maximized','--autoplay-policy=no-user-gesture-required'],{stdio:'ignore'});
 p.on('error',e=>{console.log('Edge не запустился: '+e.message);process.exit(1)});
 // Страницы нет 5 секунд подряд — окно закрыли. На первое открытие даём минуту.
 let seen=false,gone=0;setInterval(()=>{if(alive.size){seen=true;gone=0}else if(++gone>=(seen?5:60))process.exit(0)},1000)
}

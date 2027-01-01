// Комната друзей без экрана и без серверов: настоящие link(), receive() и networking() из game.js, вырезанные из файла,
// соединены прямо в Node. Для check-impact.mjs и check-friends.mjs.
//   const L=lobby(rnd)                   rnd — случайное число 0…1
//   const a=L.player(true,0)             хозяин комнаты на машине 0; player(false,3) — гость. Третьим — его ломкий мир:
//                                        room=>fragile.world({…,may:room.may}), дальше это a.world
//   L.join(a,b,'имя')                    связь; письма доходят все, но не по порядку, а три пакета езды из ста теряются
//   L.run([a,b],сек,(p,i,dt)=>{…})       время идёт, у каждого свои часы и 60 кадров в секунду; tick сам зовёт p.networking()
//   L.skip(сек)                          время прошло сразу, без кадров
//   L.sent                               всё отправленное: [{from,to,text,at}]
// У игрока: state, guests — как в игре, c — повреждения, cfg — настройка машины, drive({run}) — запись удара, salt({damage}) — рейс с солью на чужом ВАЗе, seat(i) — другая
// машина, live(да) — открыто ли меню, torn и heard — что у него оторвалось и прозвучало на чужих машинах, notes — что показано.
//
// Настоящие игры в скрытых окнах соединяются через этот же компьютер, код входа в комнату — сам игровой connect():
//   const wire=await relay();await wire.plug(game)   у game вместо серверов PeerJS теперь wire; в конце wire.stop()
//   await wire.meet(a,b)                             a создаёт комнату, b входит в неё
import fs from 'node:fs';import http from 'node:http';import {createRequire} from 'node:module';
const load=createRequire(import.meta.url),I=load('../Bokovoy/impact.js'),physics=load('../Bokovoy/drive.js'),C=load('../Bokovoy/crash.js'),S=load('../Bokovoy/share.js'),F=load('../Bokovoy/fragile.js'),game=fs.readFileSync(new URL('../Bokovoy/game.js',import.meta.url),'utf8');
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const source='let saltRun=null,project=true,active=true,walking=false,editing13=false,notebook=false,shop=false,chain=0,truckMode=false,night44=null,moves=carCrash.motion();\n'+game.slice(game.indexOf('let peer=null,links'),game.indexOf('const engineEnd='))+
 '\nreturn{state,guests,links,may27,link,networking,receive,NET43,leave,start(isHost,own){host=isHost;peer=own},live(on){active=on},drive(m){moves=m},salt(run){saltRun=run},truck(on){truckMode=on}}';
export function lobby(rnd){
 const queue=[],sent=[];let time=0;const later=(ms,go)=>queue.push({at:time+ms,go});
 const wire=()=>{const a={open:true,bufferSize:0},b={open:true,bufferSize:0};
  for(const [from,to] of [[a,b],[b,a]]){from.on=(e,go)=>from['on_'+e]=go;from.close=()=>{};from.send=msg=>{const text=JSON.stringify(msg);sent.push({from,to,text,at:time});if(msg.length===5&&rnd()<.03)return;later(80+rnd()*30+(rnd()<.1?70:0),()=>to.on_data(JSON.parse(text)))}}
  return[a,b]};
 function player(isHost,index=0,build=()=>F.world({})){
  const skew=rnd()*1e6,rate=1+(rnd()-.5)*1e-4,own={destroy(){}},state={x:0,z:0,yaw:0,v:0,side:0,spin:0,steer:0},save={index},cars={},torn=[],heard=[],notes=[];
  const cfg={color:'#f4f3ef',rim:0,lower:4,wing:0,kit:1,rimPaint:'',headColor:'#fff1d2',under:false,neon:'#25caff',right:0},none=['spoiler'],damageOf=i=>cars[i]??=Object.assign(C.car(i),{none:[...none]});
  const outer={saltSpec:cfg,saltCar:{headlights:false},state,save,cfg:()=>cfg,auto:{headlights:false},clamp,pi:Math.PI,carImpact:I,carPhysics:physics,carCrash:C,carShare:S,flatSix:4,mcID:5,mc20ID:7,models:physics.CARS,jobs10:{hidden:true},performance:{now:()=>skew+time*rate},damageOf,
   roll33(){},display(){},car:()=>({headlights:false,root:{position:{},userData:{}},wheels:[]}),disposeCar(){},notice:s=>notes.push(s),gameMenu:{net(){}},$:()=>null,terrain46:()=>0,lacks11:({kit,wing})=>[...wing?[]:['spoiler'],...kit?[]:['sillL','sillR']],
   torn07:(auto,e)=>torn.push(e),fragile20:null,puff25(){},crashSound:{hit:h=>heard.push(h)},cam:{position:state}};
  let p;outer.fragile20=build({may:id=>p.may27(id),now:()=>outer.performance.now()});
  p=new Function(...Object.keys(outer),source)(...Object.values(outer));p.start(isHost,own);
  Object.defineProperty(p,'c',{get:()=>damageOf(save.index)});
  return Object.assign(p,{clock:outer.performance,world:outer.fragile20,own,body:I.body(index),cfg,torn,heard,notes,seat(i){save.index=i;p.body=I.body(i)}})
 }
 const join=(host,guest,id)=>{const [a,b]=wire();a.peer=id;b.peer='bok4-room';host.link(a,host.own);guest.link(b,guest.own);a.on_open();b.on_open();return[a,b]};
 const run=(all,seconds,tick)=>{const end=time+seconds*1000,due=all.map(()=>time+rnd()*16);let n=0;
  while(time<end){time++;for(let i=queue.length;i--;)if(queue[i].at<=time){const [q]=queue.splice(i,1);q.go()}
   all.forEach((p,i)=>{if(time<due[i])return;due[i]+=1000/60;tick(p,i,1/60,n++)})}};
 // Прошло столько секунд, а у игроков ни одного кадра. Письма, которые были в пути, дошли до этого.
 const skip=seconds=>{while(queue.length)queue.splice(queue.reduce((a,q,i)=>q.at<queue[a].at?i:a,0),1)[0].go();time+=seconds*1000};
 return{player,join,run,skip,later,queue,sent,get time(){return time}}
}

// Письма между окнами: страница держит открытый поток /as?id=…, а шлёт обычными запросами. Как и в настоящем канале, порядок не обещан.
// late(мс) — письма идут столько же, сколько по интернету; без него они доходят за пару миллисекунд.
export async function relay(){
 let slow=0;const open=new Map(),head={'access-control-allow-origin':'*','access-control-allow-headers':'*','cache-control':'no-store'};
 const srv=http.createServer((q,r)=>{
  const u=new URL(q.url,'http://x'),id=u.searchParams.get('id');
  if(u.pathname==='/as'){r.writeHead(200,{...head,'content-type':'text/event-stream'});r.write('data: {"open":1}\n\n');open.set(id,r);r.on('close',()=>{if(open.get(id)===r)open.delete(id)});return}
  let text='';q.setEncoding('utf8');q.on('data',d=>text+=d);q.on('end',()=>{const to=open.get(u.searchParams.get('to')),bring=()=>to?.write('data: '+text+'\n\n');if(slow)setTimeout(bring,slow);else bring();r.writeHead(to?204:404,head);r.end()})
 });
 await new Promise(ok=>srv.listen(0,'127.0.0.1',ok));const url='http://127.0.0.1:'+srv.address().port;
 const plug=game=>game.run(url=>{
  window.Peer=class{
   constructor(id=Math.random().toString(36).slice(2)){
    this.id=id;this.go={};this.links=new Map();this.feed=new EventSource(url+'/as?id='+encodeURIComponent(id));
    this.feed.onmessage=e=>{
     const m=JSON.parse(e.data);if(m.open)return this.go.open?.(id);
     let c=this.links.get(m.from);if(m.what==='call'){c=this.line(m.from);this.go.connection?.(c);this.post(m.from,'yes');c.start()}
     else if(m.what==='yes')c?.start();else if(m.what==='bye')c?.end();else c?.go.data?.(m.data)
    }
   }
   on(e,f){this.go[e]=f}
   post(to,what,data){return fetch(url+'/to?to='+encodeURIComponent(to),{method:'POST',body:JSON.stringify({from:this.id,what,data})})}
   line(peer){
    const c={peer,go:{},open:false,bufferSize:0,sent:{n:0,size:0,most:0},on:(e,f)=>c.go[e]=f,start:()=>setTimeout(()=>{c.open=true;c.go.open?.()}),
     send:data=>{const l=JSON.stringify(data).length;if(data.length===5)c.sent.most=Math.max(c.sent.most,l);c.sent.n++;c.sent.size+=l;this.post(peer,'data',data)},end:()=>{if(!c.open)return;c.open=false;this.links.delete(peer);c.go.close?.()},close:()=>{this.post(peer,'bye');c.end()}};
    this.links.set(peer,c);return c
   }
   connect(id){const c=this.line(id);this.post(id,'call');return c}
   destroy(){for(const c of [...this.links.values()])c.close();this.feed.close()}
  }
 },url);
 const meet=async(a,b)=>{const code=await a.run(()=>new Promise(ok=>{if(!host||!room)connect('');const f=()=>connecting?setTimeout(f,20):ok(room);f()}));await b.run(code=>connect(code),code);for(const g of [a,b])await g.run(()=>new Promise((ok,no)=>{const t=performance.now(),f=()=>guests.size?ok():performance.now()-t>15000?no(new Error('игры не встретились: '+netStatus)):setTimeout(f,50);f()}))};
 return{plug,meet,late:ms=>{slow=ms},stop:()=>{srv.close();srv.closeAllConnections()}}
}

// Что друзья рассказывают друг другу кроме езды: повреждения машины, её авария и что сбито. Без three.js и без переменных игры, поэтому
// проверяется в Node.js: node tools/check-friends.mjs --calc. Сама сеть — в game.js, раздел от link() до friends22().
//
// Письма. Пакет езды уходит двадцать раз в секунду, и потерять любой не жалко. Письмо уходит, только когда что-то изменилось, и в
// нём всегда всё состояние целиком, а не разница. Поэтому порядок писем не важен, новое заменяет старое, а новичку хватает
// последних. Хозяин комнаты пересылает письма остальным.
//   const box=carShare.mail(here)            почта; here(who) — есть ли сейчас этот игрок. Сам я — пустое имя ''
//   box.post(kind,who,data,at)               своё письмо. То же самое второй раз не уйдёт
//   box.take(kind,who,n,data,at)             чужое: n — его номер у хозяина. true — новое и целое, дальше box.get(kind,who)
//   box.next(told)                           чего собеседник ещё не получал: {kind,who,n,data,at} или null. told — его Map
//   box.told(told,kind,who)                  это он знает и сам
//   box.again(told,kind,slot)                повторить ему моё письмо
//   box.forget(who), box.clear()             игрок вышел из комнаты, вышли мы
// at — когда это случилось, по своим часам, мс. Виды писем — KINDS:
//   car   {i, hurt} — номер машины и её повреждения из carCrash.pack(), hurt: null — целая
//   run   запись удара для друга, см. ниже; null — машина снова едет сама
//   fell  предмет сбит, сдвинут или снова стоит, см. «Комната друзей» в fragile.js. Гость пишет хозяину о своём ударе, хозяин всем — как есть
//   clear номера давно сбитого, которое гостю сейчас не видно: хозяин вернёт то, чего не видит никто
// Новый вид — новая строка в KINDS: clean(data) возвращает проверенную копию или undefined, most — сколько таких писем хранить.
// slot(data) — писем этого вида у игрока много, по одному на предмет, и most им не нужен: предметов в мире конечное число.
// gone(data) — рассказывать об этом стоит только тому, кто слышал прежнее. quiet — письмо только для хозяина, остальным он его
// не пересылает. load — сколько знаков письмо весит сверх своей длины: получателю с каждым таким есть работа, и новичку они идут не
// все в один кадр.
//
// Запись удара для друга. Хозяин уже знает, куда его машина прилетит: carCrash считает это вперёд. Он и посылает готовый путь, а не
// начало удара: у друга могут быть другие сугробы и снежные кучи, и та же машина легла бы у него на другой бок.
//   const film=carShare.camera();  film(run,going,now)  раз в кадр у хозяина: run — moves.run, going — идёт ли время. Возвращает
//                                   письмо, null — запись кончилась, undefined — посылать нечего
//   const reel=carShare.reel();    reel.take(письмо,at)  у друга; reel.pose(now) → {x,y,z,yaw,q,comp,vx,vz,w,up,cut} или null
'use strict';
const carShare=(()=>{
const own=typeof module==='object',crash=own?require('./crash.js'):carCrash,broken=own?require('./fragile.js'):fragile,{DT}=crash;

// ---------- Путь машины ----------
// Кадры пути: в первые две десятых секунды каждый второй шаг расчёта, дальше каждый пятый, 24 в секунду. В кадре восемь целых чисел:
// x, y, z от начала письма, мм; поворот, тысячные; ход четырёх колёс одним числом, сантиметры от COMP.
const ROW=8,QUICK=12,MOST=200,COMP=9,BASE=18,HEAD=6;
const stepOf=k=>k<QUICK?k*2:QUICK*2+(k-QUICK)*5,frameOf=s=>s<QUICK*2?s/2:QUICK+(s-QUICK*2)/5;
// BACK — сколько уже показанного пути всё равно послать: у друга он начнётся с опозданием. AHEAD — новое письмо, когда
// неотосланного осталось меньше; SLIP — часы разошлись: игра хозяина запнулась, открыл меню или пропустил сцену, с.
const BACK=.25,AHEAD=.35,SLIP=.08,PAUSE=30;
function camera(){
 let no=0,run=null,take=0,end=0,done=false,tau=0,going=true,at=0;
 return(r,go,now)=>{
  if(!r){if(!run)return;run=null;return null}
  if(r.n<2)return;const fresh=r!==run||r.take!==take;
  if(!fresh){
   const clock=tau+(going?(now-at)/1000:0),more=Math.floor(frameOf(r.n-1))>end;
   if(now-at<PAUSE||!(go!==going||Math.abs(Math.min(clock,r.n*DT)-r.tau)>SLIP||more&&(r.done&&!done||stepOf(end)*DT-r.tau<AHEAD)))return
  }else no++;
  run=r;take=r.take;tau=r.tau;going=go;at=now;done=r.done;end=Math.max(0,Math.floor(frameOf(r.n-1)));
  const from=Math.max(0,Math.min(end,Math.floor(frameOf((tau-BACK)/DT)))),out=[no,Math.round(tau*1e3),+go,from,0,0];
  for(let k=from;k<=end;k++){
   const o=crash.sample(r,(stepOf(k)+1)*DT),mm=[o.x,o.y,o.z].map(v=>Math.round(v*1e3));if(k===from){out[4]=mm[0];out[5]=mm[2]}
   out.push(mm[0]-out[4],mm[1],mm[2]-out[5],...o.q.map(v=>Math.round(v*1e3)),o.comp.reduceRight((a,c)=>a*BASE+Math.max(0,Math.min(BASE-1,Math.round(c*100)+COMP)),0))
  }
  return out
 }
}
// Путь из письма, если он похож на путь: конечные целые числа, место на карте, настоящий поворот.
const LIMIT=[3e5,8e4,3e5,1010,1010,1010,1010,BASE**4-1];
function path(d){
 if(!Array.isArray(d)||d.length<HEAD+ROW||d.length>HEAD+ROW*MOST||(d.length-HEAD)%ROW||!d.every(Number.isInteger))return;
 const [no,tau,go,from,X,Z]=d;if(no<0||no>1e9||tau<0||tau>2e4||go!==0&&go!==1||from<0||from+(d.length-HEAD)/ROW>MOST||Math.abs(X)>13e5||Math.abs(Z)>13e5)return;
 for(let k=HEAD;k<d.length;k+=ROW){for(let e=0;e<ROW;e++)if(Math.abs(d[k+e])>LIMIT[e])return;if(d[k+7]<0||Math.abs(Math.hypot(d[k+3],d[k+4],d[k+5],d[k+6])-1e3)>5)return}
 return[...d]
}
const yawOf=([x,y,z,w])=>Math.atan2(2*(x*z+w*y),1-2*(x*x+y*y)),turnTo=a=>Math.atan2(Math.sin(a),Math.cos(a));
// Показывает путь у друга. Пока письма нет, pose() — null. cut — путь только что сменился, машину надо подвести плавно.
function reel(){
 let no=-1,rows=new Map(),lo=0,hi=0,tau=0,at=0,go=0,on=false,cut=false;const o={x:0,y:0,z:0,yaw:0,q:[0,0,0,1],comp:[0,0,0,0],vx:0,vz:0,w:0,up:1,cut:false};
 return{
  take(d,when){
   cut=true;if(!(on=!!d)){rows.clear();no=-1;return}
   if(d[0]!==no){rows.clear();no=d[0];lo=d[3]}lo=Math.min(lo,d[3]);tau=d[1]/1e3;go=d[2];at=when;
   for(let k=HEAD,n=d[3];k<d.length;k+=ROW,n++){
    const l=Math.hypot(d[k+3],d[k+4],d[k+5],d[k+6]),q=[d[k+3]/l,d[k+4]/l,d[k+5]/l,d[k+6]/l];let c=d[k+7];
    rows.set(n,{x:(d[4]+d[k])/1e3,y:d[k+1]/1e3,z:(d[5]+d[k+2])/1e3,q,yaw:yawOf(q),comp:[0,0,0,0].map(()=>{const v=c%BASE;c=(c-v)/BASE;return(v-COMP)/100})});hi=n
   }
  },
  pose(now){
   if(!on)return null;
   const u=Math.max(lo,Math.min(hi,frameOf(Math.max(0,(tau+(go?(now-at)/1e3:0))/DT-1)))),k=Math.min(hi,Math.floor(u)),a=rows.get(k),b=rows.get(k+1)||a,f=b===a?0:u-k,T=b===a||!go?1e9:(stepOf(k+1)-stepOf(k))*DT,s=a.q.reduce((n,v,e)=>n+v*b.q[e],0)<0?-1:1;
   for(const e of ['x','y','z'])o[e]=a[e]+(b[e]-a[e])*f;let l=0;for(let e=0;e<4;e++){o.q[e]=a.q[e]*(1-f)+b.q[e]*f*s;l+=o.q[e]**2;o.comp[e]=a.comp[e]*(1-f)+b.comp[e]*f}
   l=1/Math.sqrt(l);for(let e=0;e<4;e++)o.q[e]*=l;const turn=turnTo(b.yaw-a.yaw);o.yaw=yawOf(o.q);o.vx=(b.x-a.x)/T;o.vz=(b.z-a.z)/T;o.w=turn/T;o.up=1-2*(o.q[0]**2+o.q[2]**2);o.cut=cut;cut=false;return o
  }
 }
}

// ---------- Письма ----------
// Больше этого письмо не бывает, знаков: канал игры не берёт сообщений длиннее 16 КБ.
const SIZE=15000;
const KINDS={
 car:{most:16,clean(d){
  if(!d||!Number.isInteger(d.i)||!crash.WHEELS[d.i])return;if(d.hurt===null)return{i:d.i,hurt:null};
  // Список длиннее, чем бывает у игры, не разбираем. Разобранное собираем заново: лишнего в нём уже нет.
  if(!(d.hurt?.hits?.length<=100))return;const c=crash.unpack(d.i,d.hurt);return c?{i:d.i,hurt:crash.pack(c)}:undefined}},
 run:{most:16,clean:d=>d===null?null:path(d)},
 fell:{quiet:true,load:400,slot:d=>d[0],gone:d=>d.length===1,clean:d=>broken.unpack(d)&&[...d]},
 clear:{most:16,quiet:true,clean:d=>Array.isArray(d)&&d.length<=broken.MOST&&d.every(id=>Number.isInteger(id)&&id>0)?[...d]:undefined}
};
function mail(here=()=>true){
 const all=new Map();let count=0,news=0;const idOf=(kind,who,slot='')=>kind+' '+who+' '+slot,slotOf=(kind,data)=>KINDS[kind].slot?.(data);
 const put=(kind,who,n,data,at)=>{
  const id=idOf(kind,who,slotOf(kind,data)),{most,load=0}=KINDS[kind];
  // Писем храним немного. Лишние — от тех, кого уже нет.
  if(most&&!all.has(id)){const same=[...all].filter(([,l])=>l.kind===kind);if(same.length>=most){const gone=same.find(([,l])=>!here(l.who));if(!gone)return false;all.delete(gone[0])}}
  const text=JSON.stringify(data);if(text.length>SIZE)return false;news++;all.set(id,{kind,who,n,data,at,text,size:text.length+load});return true
 };
 return{
  // О предмете пишут, только когда с ним что-то случилось, поэтому такое письмо уходит всегда.
  post(kind,who,data,at){return(!!KINDS[kind].slot||all.get(idOf(kind,who))?.text!==JSON.stringify(data))&&put(kind,who,++count,data,at)},
  take(kind,who,n,data,at){
   if(!Object.hasOwn(KINDS,kind)||typeof who!=='string'||!who||who.length>64||!Number.isInteger(n)||n<1||n>1e9||!Number.isFinite(at))return false;
   const good=KINDS[kind].clean(data);return good!==undefined&&!(all.get(idOf(kind,who,slotOf(kind,good)))?.n>=n)&&put(kind,who,n,good,at)
  },
  next(told){
   // Со сбитым писем бывают сотни: пока нового нет, не перебираем.
   if(told.seen===news)return null;
   for(const [id,l] of all)if(told.get(id)!==l.n){const {quiet,gone}=KINDS[l.kind],skip=quiet&&l.who||!told.has(id)&&gone?.(l.data);told.set(id,l.n);if(!skip)return l}
   told.seen=news;return null
  },
  told(told,kind,who){const id=idOf(kind,who),l=all.get(id);if(l)told.set(id,l.n)},
  again(told,kind,slot){if(told.delete(idOf(kind,'',slot)))told.seen=-1},
  get:(kind,who,slot)=>all.get(idOf(kind,who,slot)),
  forget(who){for(const kind in KINDS)all.delete(idOf(kind,who))},
  clear(){all.clear();news++}
 }
}
return{camera,reel,mail,KINDS}
})();
if(typeof module==='object')module.exports=carShare;

// Проверка звука удара: node tools/check-noise.mjs. Занимает около минуты, нужны Edge и Windows.
// Услышать звук программа не может, поэтому смотрит, какие записи сыграли, с какой громкостью и что дошло до выхода.
// Первая часть, про файл записей, идёт без окна: node tools/check-noise.mjs --files.
import fs from 'node:fs';import vm from 'node:vm';import {fileURLToPath} from 'node:url';
const path=p=>fileURLToPath(new URL('../'+p,import.meta.url));
let bad=0;const ok=(name,good,text='')=>{if(!good)bad++;console.log((good?'  да  ':'  НЕТ ')+name.padEnd(62)+' '+text);return good};
const end=()=>{console.log(bad?'\nНе прошло: '+bad:'\nВсё в порядке');process.exit(bad?1:0)};

console.log('Файл записей');
{
 const from=path('source/sounds/'),names=fs.readdirSync(from).filter(f=>f.endsWith('.ogg')).map(f=>f.slice(0,-4)),pack=vm.runInNewContext(fs.readFileSync(path('Bokovoy/noise-data.js'),'utf8')+';crashNoises');
 const same=names.filter(n=>pack[n]&&fs.readFileSync(from+n+'.ogg').equals(Buffer.from(pack[n],'base64')));
 ok('в одном файле лежат все 95 записей, байт в байт',names.length===95&&same.length===95&&Object.keys(pack).length===95,same.length+' из '+names.length);
 ok('у игры нет подпапок и отдельных записей',!fs.readdirSync(path('Bokovoy'),{withFileTypes:true}).some(f=>f.isDirectory()||f.name.endsWith('.ogg')&&!f.name.startsWith('radio-')));
 const page=fs.readFileSync(path('Bokovoy/index.html'),'utf8');ok('записи и звук подключены как остальные файлы игры',['noise-data.js','noise.js'].every(f=>page.includes('<script src="'+f+'"></script>')));
 const law=fs.readFileSync(path('Bokovoy/SOUNDS-LICENSE.txt'),'utf8'),rows=law.split('\n').map(l=>l.trim().split(/\s+/)[0]);
 ok('у каждой записи назван источник, лицензия — CC0 1.0',names.every(n=>rows.includes(n))&&/CC0 1\.0/.test(law)&&/publicdomain\/zero\/1\.0/.test(law));
 const readme=fs.readFileSync(path('README.md'),'utf8');ok('источники названы в README',/SOUNDS-LICENSE\.txt/.test(readme)&&['Sunset Editorial','Nicholas A. Judy','graphite412'].every(n=>readme.includes(n)&&law.includes(n)))
}
if(process.argv.includes('--files'))end();


// Два окна сразу, каждое печатает своё целиком. «Сцена аварии» выключена: она растягивает время, а здесь звуки ищутся по секундам.
const {withGame}=await import('./game.mjs');
const report=()=>{const out=[];return{say:t=>out.push(t),ok(name,good,text=''){if(!good)bad++;out.push((good?'  да  ':'  НЕТ ')+name.padEnd(62)+' '+text);return good},show:()=>console.log(out.join('\n'))}};
// Дерево, к которому можно подъехать с юга: вокруг и на пути ничего твёрдого. Чтобы сравнить препятствия на одном месте, ему меняют вид.
const lonely=()=>{
 for(const t of new Set([...hardGrid.values()].flatMap(s=>[...s]))){
  if(t.kind!=='tree'||t.r<.12||t.r>.25)continue;let free=true;
  for(let d=-6;d<26&&free;d+=1.5)for(const s of [-2,0,2])if(Math.abs(terrain46(t.x+s,t.z+d))>.35||solidsNear(t.x+s,t.z+d,3).some(o=>o.id!==t.id))free=false;
  if(free){window.aim=t;return{x:t.x,z:t.z,r:t.r}}
 }
};
const GLASS=/^(pop|crumb|shield|lamp)\d/,layers=l=>[...new Set(l.map(q=>q.name.replace(/\d+$/,'')))],has=(l,...names)=>names.every(n=>layers(l).includes(n)),top=l=>Math.max(-99,...l.map(q=>q.db));
// Общее для обоих окон. events — события деталей от расчёта, spoke — чем звучали обломки.
const helpers=()=>{
 mskHour=()=>12;window.nap=sec=>new Promise(ok=>setTimeout(ok,sec*1000));
 // Секунды игры: её кадр не длиннее 0,06 с, поэтому на занятом компьютере обломки падают дольше, чем по часам.
 window.live=sec=>new Promise(ok=>{let t=0,last=0;const f=ms=>{t+=last?Math.min(60,ms-last)/1000:0;last=ms;t<sec?requestAnimationFrame(f):ok()};requestAnimationFrame(f)});
 const torn=carParts.torn,part=crashSound.part;window.events=[];window.spoke=[];carParts.torn=(a,e)=>{events.push(e);return torn(a,e)};crashSound.part=(name,v,p)=>{spoke.push([name,v]);part(name,v,p)};
 // Всё, что идёт в колонки, проходит через приборы: meter — состав звука, power — энергия по времени, её считает сам звуковой поток,
 // поэтому занятый компьютер счёт не сбивает. Ставятся до того, как игра включит звук.
 const plain=AudioNode.prototype.connect;window.meter=null;window.power=[];
 AudioNode.prototype.connect=function(to,...a){if(to instanceof AudioDestinationNode&&!(this.context instanceof OfflineAudioContext)&&!meter){meter=this.context.createAnalyser();meter.fftSize=2048;meter.smoothingTimeConstant=0;plain.call(this,meter);
  const code='registerProcessor("power",class extends AudioWorkletProcessor{constructor(){super();this.e=0;this.k=0}process([i]){if(i[0])for(const v of i[0])this.e+=v*v;if(++this.k%4===0)this.port.postMessage([currentTime,this.e]);return true}})';
  this.context.audioWorklet.addModule(URL.createObjectURL(new Blob([code],{type:'text/javascript'}))).then(()=>{const n=new AudioWorkletNode(this.context,'power');n.port.onmessage=e=>{power.push(e.data);if(power.length>3000)power.shift()};plain.call(this,n)})}return plain.call(this,to,...a)};
 // Источник самой проверки: видит, насколько приглушены мотор и музыка.
 gameSound.plug((audio,out,under)=>{window.under=under;window.ear=audio});
 // Слушает sec секунд: громкость, доля выше 4 кГц к тому, что ниже 1 кГц, самые тихие мотор и музыка. tail — громкость последних 0,4 секунды.
 window.listen=sec=>new Promise(done=>{
  const from=ear.currentTime,q=new Float32Array(1024),r={motor:1,music:1},db=v=>10*Math.log10(v+1e-12);let last=-1,high=0,low=0;
  // Средняя громкость между двумя мигами.
  const mean=(a,b)=>{const at=t=>power.find(p=>p[0]>=t),[s,x]=at(a),[t,y]=at(b);return db((y-x)/(t-s)/ear.sampleRate)};
  const f=()=>{
   if(ear.currentTime-last>=.042){last=ear.currentTime;meter.getFloatFrequencyData(q);q.forEach((v,i)=>{const hz=i*ear.sampleRate/2048;if(hz>4000)high+=10**(v/10);else if(hz<1000)low+=10**(v/10)})}
   r.motor=Math.min(r.motor,under.motor.value);r.music=Math.min(r.music,under.music.value);
   if((power.at(-1)?.[0]||0)<from+sec+.02)setTimeout(f,5);else done({...r,all:mean(from,from+sec),tail:mean(from+sec-.4,from+sec),bright:db(high)-db(low)})
  };f()
 });
 window.loaded=async()=>{const from=performance.now();while((!window.ear||!power.length||Object.keys(crashSound.bank).length<95)&&performance.now()-from<60000)await nap(.05);return[Object.keys(crashSound.bank).length,(performance.now()-from)/1000,ear.state]};
 // Наезд. Вернёт, что прозвучало за sec секунд после первого звука, и события деталей. push — что сделать с машиной вместо разгона.
 // На занятом компьютере игра идёт медленнее часов, поэтому первого звука ждём дольше.
 window.ram=async(kmh,sec,push,wait=6)=>{
  if(!truckMode){carCrash.mend(carDamage());debris.clear()}await nap(.25);
  const from=ear.currentTime,wall=performance.now();events.length=spoke.length=0;if(push)push();else state.v=kmh/3.6;const last=()=>crashSound.heard.at(-1);for(const was=last();last()===was&&performance.now()-wall<wait*1000;)await nap(.01);await live(sec);
  const l=crashSound.heard.filter(q=>q.at>=from),first=Math.min(...l.map(q=>q.at)),what=(...w)=>events.filter(e=>w.includes(e.what)).map(e=>e.part);
  return{heard:l,blow:l.filter(q=>q.at<first+.13),later:l.filter(q=>q.at>first+.25),broke:what('broken','cracked'),lost:what('lost'),spoke:spoke.slice(),slow:crashSound.heard.at(-1)?.slow}
 }
};

const one=withGame({w:640,h:360,life:420,storage:{bokScene:'0'}},async game=>{
 const {say,ok,show}=report();
 await game.run(helpers);const tree=await game.run(lonely),name=await game.run(()=>models.slice());
 await game.seat(1,{x:tree.x,z:tree.z+9,yaw:0,speed:0});const loaded=await game.run(()=>loaded(),{limit:90});
 const crash=async(i,kind,kmh,sec=1)=>{await game.run(k=>{aim.kind=k},kind);await game.seat(i,{x:tree.x,z:tree.z+(i==='truck'?9:4.6),yaw:0,speed:0});return game.run((kmh,sec)=>ram(kmh,sec),kmh,sec)};

 say('\nПрепятствие и сила слышны в самих записях');
 ok('все записи готовы вскоре после «Играть»',loaded[0]===95&&loaded[1]<30&&loaded[2]==='running',loaded[0]+' за '+loaded[1].toFixed(1)+' с');
 // Обломки появляются, когда готова копия кузова, которая мнётся.
 const ready=()=>game.run(async()=>{const from=performance.now();while(!dents.ready(auto)&&performance.now()-from<60000)await nap(.1)},{limit:90});await ready();
 const OWN={tree:['wood','crack'],post:['hard'],wall:['hard','bang','stone'],car:['hard','bang']},NOT={tree:['bang','stone'],post:['wood','crack','bang','stone'],wall:['wood','crack'],car:['wood','crack','stone']};
 const NAME={tree:'дерево',post:'столб',wall:'стена',car:'машина'},all=[];
 for(const kind of Object.keys(OWN)){
  const [a,b,c]=[await crash(1,kind,13),await crash(1,kind,38),await crash(1,kind,85)];all.push(a,b,c);for(const l of [a,b,c])l.chaser=true;
  ok(NAME[kind]+': свои записи, чужих нет',has(c.blow,...OWN[kind])&&[a,b,c].every(l=>!layers(l.blow).some(n=>NOT[kind].includes(n))),layers(c.blow).join(' '));
  ok('  на 13, 38 и 85 км/ч разные',has(a.blow,'tap')&&!has(a.blow,'crunch')&&!has(a.blow,'smash')&&has(b.blow,'crunch','dent')&&!has(b.blow,'smash')&&has(c.blow,'smash')&&top(a.blow)<top(b.blow)&&top(b.blow)<top(c.blow)+2,'громче всего '+[a,b,c].map(l=>top(l.blow).toFixed(0)).join(', ')+' дБ')
 }
 ok('корма упала на колёса — слышно',has(all[8].later,'tap','snow'),layers(all[8].later).join(' '));

 say('\nСтекло — только разбитое');
 await game.seat(0,{x:tree.x,z:tree.z+9,yaw:0,speed:0});await ready();
 for(const [kind,kmh] of [['tree',20],['wall',38],['tree',70],['wall',100]])all.push(await crash(0,kind,kmh,kmh===100?2.2:1));
 // Дерево в дверь: машина скользит на него боком.
 await game.run(()=>{aim.kind='tree'});await game.seat(0,{x:tree.x+2.6,z:tree.z,yaw:0,speed:0});const door=await game.run(()=>ram(0,1,()=>{state.side=-60/3.6}));all.push(door);
 ok('боковое окно: хлопок и мелкая крошка',door.broke.some(n=>/^glass/.test(n))&&has(door.heard,'pop','crumb'),door.broke.join(' ')+' → '+layers(door.heard.filter(q=>GLASS.test(q.name))).join(' '));
 // Слышно не каждую: бампер, зажатый между машиной и стеной, сползает тихо. У Chaser на 85 км/ч так изредка сходит и решётка,
 // поэтому его удары входят в общий счёт «слышно не меньше половины», а по одному не спрашиваются.
 const torn=all.filter(l=>l.lost.length),told=torn.map(l=>new Set(l.spoke.map(q=>q[0])).size);
 ok('детали отлетают со звуком и падают на снег',torn.length>2&&told.every((n,k)=>n||torn[k].chaser)&&told.reduce((a,n)=>a+n,0)>=torn.reduce((a,l)=>a+l.lost.length,0)/2&&torn.every(l=>l.spoke.every(([n,v])=>l.lost.includes(n)&&v>1)),torn.map(l=>l.lost.join(' ')+': '+l.spoke.map(([n,v])=>n+' '+v.toFixed(1)).join(', ')).join('; '));

 for(const i of [0,2,3,4,5,6,'truck']){const l=await crash(i,'tree',62,i==='truck'?1.6:1);l.car=i;all.push(l)}
 // Лёгкие удары, от которых фары и стёкла целы у любой машины.
 for(const i of [0,3,4,6])for(const kind of ['tree','wall'])all.push(await crash(i,kind,13));
 const quiet=all.filter(l=>!l.broke.length),loud=all.filter(l=>l.broke.length),odd=loud.flatMap(l=>[['lamp',/lamp|tail/],['pop',/^glass/],['shield',/screen/]].filter(([n,part])=>{const broke=l.broke.some(p=>part.test(p)),heard=has(l.heard,n);return heard!==broke}).map(([n])=>n+' — '+l.broke.join(' ')+', звуков '+l.heard.length));
 ok('ничего не разбилось — ни одного звука стекла',quiet.length>12&&quiet.every(l=>!l.heard.some(q=>GLASS.test(q.name))),quiet.length+' ударов без разбитого');
 ok('разбились фары — слышны фары, лобовое — лобовое, окно — окно',!odd.length&&loud.length>2,odd.join('; ')||[...new Set(loud.flatMap(l=>l.broke))].join(' '));

 say('\nДругие машины в дерево на 62 км/ч');
 for(const l of all.filter(l=>l.car!==undefined))ok(l.car==='truck'?'Грузовик':name[l.car],has(l.blow,'wood','sub','crunch','smash'),layers(l.blow).join(' '));
 await game.run(()=>{aim.kind='tree'});ok('ошибок страницы нет',!game.errors.length,game.errors.join(' | '));show()
});

const two=withGame({w:640,h:360,life:420,storage:{bokScene:'0'}},async game=>{
 const {say,ok,show}=report();
 await game.run(helpers);const tree=await game.run(lonely);
 await game.seat(0,{x:-300,z:-400,yaw:0,speed:0});await game.run(()=>loaded(),{limit:90});
 // Удар без машины: одинаковый для всех сравнений. set — громкость из «Настроек».
 await game.run(()=>{window.set=v=>Object.defineProperty(gameMenu,'motorVolume',{configurable:true,get:()=>v});window.quiet=()=>{gameMenu.radio=false;motor=false;Object.defineProperty(gameMenu,'placeVolume',{configurable:true,get:()=>0})};
  // Случайность в самом ударе одна и та же: сравниваются настройки, а не варианты записей.
  window.thump=(speed,kind)=>{const real=Math.random,p=V(0,0,-3).applyMatrix4(cam.matrixWorld).toArray();Math.random=()=>.5;try{crashSound.hit({speed,kind,zone:'front',step:2},p)}finally{Math.random=real}};
  window.blow=async(speed,kind,sec)=>{thump(speed,kind);const r=await listen(sec);await nap(.6);return r}});

 say('\nМотор, магнитола и громкость');
 {
  const r=await game.run(async()=>{motor=true;gameMenu.radio=true;await nap(3.5);const before=await listen(1.2),hit=await blow(20,'wall',.4);await nap(2);const after=await listen(1.2);return{before,hit,after,end:[under.motor.value,under.music.value]}});
  ok('на сильном ударе мотор и музыка на миг тише',r.hit.motor<.5&&r.hit.music<.6,'до '+r.hit.motor.toFixed(2)+' и '+r.hit.music.toFixed(2));
  ok('потом звучат как прежде',r.end.every(v=>v>.97)&&Math.abs(r.after.all-r.before.all)<4,r.before.all.toFixed(1)+' → '+r.after.all.toFixed(1)+' дБ');
  const s=await game.run(async()=>{return[(await blow(3,'wall',.3)).motor]});ok('лёгкий стук их не трогает',s[0]>.97)
 }
 const vol=await game.run(async()=>{quiet();await nap(1);const o={};for(const v of [1,.5,0]){set(v);await nap(.4);o[v]=(await blow(6,'wall',.5)).all}set(1);active=false;await nap(.4);thump(6,'wall');o.menu=await listen(.4);active=true;await nap(.3);return o});
 ok('«Звук машины» 50 % — вдвое тише',Math.abs(vol[1]-vol[.5]-6)<2.5,vol[1].toFixed(1)+' и '+vol[.5].toFixed(1)+' дБ');
 ok('«Звук машины» 0 % и меню — тишина',vol[0]<-75&&vol.menu.all<-75,vol[0].toFixed(0)+' и '+vol.menu.all.toFixed(0)+' дБ');

 say('\nСалон и замедление');
 {
  const r=await game.run(async()=>{const out=await blow(16,'wall',.5);view=1;await nap(.4);const cab=await blow(16,'wall',.5);view=0;await nap(.4);return{out,cab}});
  ok('в салоне глуше',r.cab.bright<r.out.bright-10&&r.cab.all>r.out.all-6,'верха к низам '+r.out.bright.toFixed(0)+' → '+r.cab.bright.toFixed(0)+' дБ, громкость '+r.out.all.toFixed(1)+' → '+r.cab.all.toFixed(1));
  const s=await game.run(async()=>{const go=async k=>{thump(20,'wall');const l=listen(3);await nap(.1);crashSound.time(k);const r=await l;crashSound.time(1);await nap(1.2);return r.tail};const plain=await go(1),slow=await go(.3);return{plain,slow,mark:crashSound.heard.some(q=>q.slow<.4&&/groan/.test(q.name))}});
  ok('в замедлении звук тянется',s.slow>s.plain+8&&s.mark,'через 3 секунды после удара '+s.plain.toFixed(0)+' → '+s.slow.toFixed(0)+' дБ')
 }

 say('\nСкрежет');
 {
  // Длинная стена дома: вдоль неё едут под 5°.
  const from=await game.run(()=>{for(const b of buildings08)if(!b.store&&b.w>18)for(const s of [-1,1]){const z=b.z+s*(b.d/2+1.3);let free=true;for(let x=b.x-b.w/2;x<b.x+b.w/2+4&&free;x++)if(Math.abs(terrain46(x,z))>.35||solidsNear(x,z,1.5).some(o=>o.x!==b.x||o.z!==b.z))free=false;if(free)return{x:b.x-b.w/2+2,z,yaw:-Math.PI/2+s*.09}}});
  await game.seat(0,{...from,speed:0});const r=await game.run(()=>ram(60,.9)),loops=r.heard.filter(q=>/^loop/.test(q.name));
  ok('вдоль стены скребёт железом',loops.some(q=>q.name==='loop-wall'),loops.map(q=>q.name+' '+q.db.toFixed(0)).join(', ')+' дБ');
  await game.seat(0,{x:-300,z:-400,yaw:0,speed:0});const f=await game.run(async()=>{await nap(1.6);return ram(70,0,null,1.2)});ok('в обычной езде удара и скрежета не слышно',!f.heard.length,layers(f.heard).join(' '))
 }

 say('\nКуча снега');
 {
  // Подъезд к большой куче: ровный снег и ничего твёрдого. Машина встаёт в 5 метрах от края.
  const w=await game.run(()=>{
   for(const p of heaps22.list){const X=p.x0+p.nx*.1,Z=p.z0+p.nz*.1;for(let k=0;k<32;k++){const yaw=k*Math.PI/16,s=Math.sin(yaw),c=Math.cos(yaw);let edge=0;for(let t=12;t>0&&!edge;t-=.1)if(heaps22.top(X+s*t,Z+c*t)>.3)edge=t;
    let free=edge>0;for(let t=edge-2;t<edge+9&&free;t+=.8){const x=X+s*t,z=Z+c*t;if(solidsNear(x,z,1.5).some(o=>o.id)||isShopPoint(x,z)||t>edge+1&&Math.abs(ground46(x,z))>.1)free=false}
    if(free)return{x:X+s*(edge+5),z:Z+c*(edge+5),yaw}}}
  });
  const go=async kmh=>{await game.seat(0,{...w,speed:0});return game.run(kmh=>ram(kmh,1.8),kmh)},a=await go(25),b=await go(60),c=await go(95);
  ok('слышно, как машина вошла и роет снег',[a,b,c].every(l=>has(l.heard,'snow','loop-snow')),[a,b,c].map(l=>layers(l.heard).join(' ')).join(' | '));
  ok('мягко: ни щелчка, ни звона, быстрее — громче',[a,b,c].every(l=>!layers(l.blow).some(n=>/^(click|hard|bang|stone|wood|crack|smash|roof)$/.test(n)))&&top(b.blow)>top(a.blow)+4,[a,b,c].map(l=>top(l.blow).toFixed(0)).join(', ')+' дБ')
 }

 say('\nЛомкое');
 {
  const r=await game.run(async()=>{
   quiet();const kinds=[...new Set([...fragile20.items.values()].map(o=>o.kind))],o={};
   for(const k of kinds){const from=ear.currentTime;crashSound.hit({kind:'post',speed:.6,broke:60/3.6,zone:'front',step:0},V(0,0,-3).applyMatrix4(cam.matrixWorld).toArray(),k);o[k]=crashSound.heard.filter(q=>q.at>=from);await nap(.15)}
   return o
  });
  const own=Object.entries(r).map(([k,l])=>[k,l.filter(q=>!/sub|dent/.test(q.name)||k==='sign')]),key=l=>layers(l).join();
  ok('у каждого вида свой звук, стекла и смятой стали в нём нет',own.length>12&&own.every(([,l])=>l.length&&!l.some(q=>GLASS.test(q.name)||/smash|crunch/.test(q.name))),own.map(([k,l])=>k+' '+key(l).replace(/,/g,'+')).join(', '));
  ok('и тише настоящего удара',own.every(([,l])=>top(l)<-10),'от '+Math.min(...own.map(([,l])=>top(l))).toFixed(0)+' до '+Math.max(...own.map(([,l])=>top(l))).toFixed(0)+' дБ')
 }
 ok('ошибок страницы нет',!game.errors.length,game.errors.join(' | '));show()
});
await Promise.all([one,two]);
end();

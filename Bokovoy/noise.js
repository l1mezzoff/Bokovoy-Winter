// Звук удара: настоящие записи слоями. Сила удара меняет состав слоёв, а не только громкость: на 20 км/ч стукнуло, на 60 смялась сталь.
// Низ, щелчок касания и лесное эхо посчитаны здесь, записи лежат в noise-data.js, их авторы — в SOUNDS-LICENSE.txt.
// Подключён к общему звуку через gameSound.plug(), поэтому слушается «Звука машины» из «Настроек». Файл стоит после sound.js и, как и он,
// берёт переменные game.js: cam, projectRoad, gameMenu.
//
//   crashSound.hit(h,at,thing)  удар из hits от carCrash.move(). at — точка в мире [x,y,z], thing — вид ломкого из fragile.js, если сбито оно
//   crashSound.torn(e,at)       событие из h.events: деталь оторвалась, стекло разбилось. Стекло слышно только отсюда
//   crashSound.part(name,v,at)  деталь name ударилась обо что-то со скоростью v, м/с: ею звучат и обломки. Имена — из PARTS в crash.js
//   crashSound.rub(v,kind)      кузов скребёт: скорость, м/с, и обо что. Звать каждый шаг, пока скребёт, гаснет сам
//   crashSound.slam(v,at)       колёса шлёпнулись о землю со скоростью v, м/с
//   crashSound.dig(v)           машина роет кучу снега: сколько вытесняет, м³/с. Звать, как rub
//   crashSound.time(k)          во сколько раз замедлено время сцены: 1 — обычное, .3 — втрое медленнее
//   crashSound.heard            для проверок: последние 200 звуков {name — запись, db — громкость, at — секунда звука, slow — был ли замедлен}
//
// Чужая машина звучит так же: hit() и torn() с её точкой в мире, дальше семи метров от камеры звук слабеет.
// Новый слой или вариант — запись в source/sounds и tools/pack-sounds.mjs. Новое ломкое — строка в THINGS.
// Проверка: node tools/check-noise.mjs.
'use strict';
const crashSound=(()=>{
const TAU=2*Math.PI,rnd=(a=1,b=0)=>b+(a-b)*Math.random(),lim=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const ramp=(v,a,b)=>{const t=lim((v-a)/(b-a));return t*t*(3-2*t)},amp=db=>10**(db/20),dB=w=>w>.03?20*Math.log10(w):-99;
// Ломаная через точки [x,y].
const line=(x,P)=>{for(let i=1;i<P.length;i++)if(x<P[i][0]){const [a,u]=P[i-1],[b,v]=P[i];return u+(v-u)*lim((x-a)/(b-a))}return P.at(-1)[1]};

// ---------- Записи ----------
// Слой и номер варианта — в имени: crunch3. Сколько вариантов, видно из самого файла.
const COUNT={},LOOP=['loop-snow','loop-wall','loop-belly','loop-rattle'],bank={},used={};
for(const n in crashNoises){const m=/^([a-z]+)(\d+)$/.exec(n);if(m)COUNT[m[1]]=Math.max(COUNT[m[1]]||0,+m[2])}
// Вариант слоя: последние два не повторяются.
function take(name){
 const n=COUNT[name],was=used[name]??=[];let i,k=0;do i=1+(Math.random()*n|0);while(k++<12&&(was.includes(i)||!bank[name+i]));
 was.push(i);if(was.length>Math.min(2,n-1))was.shift();return name+i
}
const either=(name,a,b)=>name+(Math.random()<.5?a:b);
// Готовит звуки понемногу, между кадрами: посчитанные по одному, записи браузер разжимает в стороне от игры. Прочитанное из файла больше не нужно.
const breath=()=>new Promise(ok=>setTimeout(ok,20));
async function load(ctx){
 const list=Object.keys(crashNoises);
 const worker=async()=>{for(let n;n=list.shift();)try{const s=atob(crashNoises[n]),raw=new Uint8Array(s.length);for(let i=0;i<s.length;i++)raw[i]=s.charCodeAt(i);crashNoises[n]=null;bank[n]=await ctx.decodeAudioData(raw.buffer)}catch(e){console.error('noise.js: '+n+' — '+e.message)}};
 for(const k in make){made[k]=[];for(let i=0;i<4;i++){made[k].push(make[k](i));await breath()}}
 await Promise.all([1,2,3,4].map(worker))
}

// ---------- Посчитанное: чего нет в записях ----------
const RATE=48000,made={};
const buffer=(sec,f)=>{const b=new AudioBuffer({length:Math.round(sec*RATE),numberOfChannels:1,sampleRate:RATE});f(b.getChannelData(0));return b};
const peak=(d,v)=>{let m=0;for(const x of d)m=Math.max(m,Math.abs(x));for(let i=0;i<d.length;i++)d[i]*=v/m};
const low=(d,f)=>{const a=1-Math.exp(-TAU*f/RATE);let y=0;for(let i=0;i<d.length;i++)d[i]=y+=(d[i]-y)*a},high=(d,f)=>{const a=1-Math.exp(-TAU*f/RATE);let y=0;for(let i=0;i<d.length;i++){y+=(d[i]-y)*a;d[i]-=y}};
// Каждого звука по четыре варианта, i — который.
const make={
 // Масса машины: тон падает со 105–120 до 45 Гц. Немного искажения, чтобы удар был слышен и на маленьких колонках.
 sub:i=>buffer(.5,d=>{
  const [a,b,len]=[[118,48,.095],[106,44,.115],[126,52,.085],[98,46,.125]][i];let p=0;for(let i=0;i<d.length;i++){const t=i/RATE;p+=TAU*(b+(a-b)*Math.exp(-t/.034))/RATE;d[i]=Math.tanh(2.1*Math.sin(p)*Math.min(1,t/.0015)*Math.exp(-t/len))}
  low(d,420);const n=d.length*.3|0;for(let i=0;i<n;i++)d[d.length-1-i]*=i/n;peak(d,.9)}),
 // Первое касание: миллисекунды твёрдого о твёрдое.
 click:()=>buffer(.06,d=>{
  const f=[rnd(2100,1500),rnd(3900,2900),rnd(6400,4700)];
  for(let i=0;i<d.length;i++){const t=i/RATE;d[i]=rnd(1,-1)*Math.exp(-t/.0016)*1.3;f.forEach((q,k)=>{d[i]+=Math.sin(TAU*q*t+k)*Math.exp(-t/(.006-.0014*k))*.3});d[i]*=Math.min(1,i/8)}
  high(d,350);peak(d,.9)}),
 // Верх хруста в самый миг удара: старые плёнки, с которых взяты записи, выше 7 кГц молчат. Дольше 0,1 с нельзя — россыпь щелчков слышна как осколки.
 grit:()=>buffer(.16,d=>{
  for(let i=0;i<420;i++){const at=(.001+.09*Math.random()**1.8)*RATE|0,n=rnd(90,24)|0,a=(.4+.6*Math.random())*Math.exp(-at/RATE/.028);for(let k=0;k<n&&at+k<d.length;k++)d[at+k]+=a*rnd(1,-1)*(1-k/n)}
  high(d,2600);high(d,2600);peak(d,.9)})
};
// Зимний лес: ближние стволы отвечают порознь, дальние сливаются, снег съедает верх, с опушки приходит слабый отзвук.
async function forest(){
 const b=new AudioBuffer({length:2*RATE,numberOfChannels:2,sampleRate:RATE});
 for(const c of [0,1]){
  await breath();const d=b.getChannelData(c);
  const taps=Array.from({length:46},()=>{const t=.018+.42*Math.random()**1.5;return[t,(Math.random()<.5?-1:1)*.55*Math.exp(-t*5)/(1+t*5)]});
  for(let i=0;i<d.length;i++){const t=i/RATE,n=rnd(1,-1);d[i]=t<.03?0:n*.05*Math.exp(-t/.3)+(t>.5?n*.02*Math.exp(-(((t-.66-c*.03)/.07)**2)):0)}
  for(const [t,a] of taps){const o=t*RATE|0;for(let i=0;i<150&&o+i<d.length;i++)d[o+i]+=a*rnd(1,-1)*Math.exp(-i/38)}
  let y=0,z=0;for(let i=0;i<d.length;i++){const a=1-Math.exp(-TAU*(700+3600*Math.exp(-i/RATE/.25))/RATE);y+=(d[i]-y)*a;z+=(y-z)*a;d[i]=z}
  high(d,140);const n=.3*RATE|0;for(let i=0;i<n;i++)d[d.length-1-i]*=i/n;let e=0;for(const v of d)e+=v*v;for(let i=0;i<d.length;i++)d[i]/=Math.sqrt(e)
 }
 return b
}

// ---------- Из чего складывается звук ----------
const MAX=24;
// Каждая часть кузова гудит на своей высоте [Гц, дБ, скорость записи]: капот звонче борта, багажник — пустая коробка, крыша — тонкий лист.
const TONE={front:[310,3.5,1],rear:[215,5,.92],side:[175,4.5,.88],roof:[430,5,1.08],floor:[125,4,.82]};
// Скорость поперёк препятствия, км/ч → громкость, дБ.
const LOUD=[[2,-21],[8,-13],[15,-8],[25,-4.8],[40,-2.5],[60,0],[90,2],[140,3]];
// Сбитое ломкое слышно по скорости, которую оно отняло, но не тише лёгкого шлепка: столбик почти не держит, а стук есть.
const SLAP=[[8,-25],[30,-17],[60,-13],[120,-9]];
// Ломкое по видам из fragile.js: [слой, дБ, скорость записи, срез верха, Гц, через сколько секунд, от какой скорости, км/ч].
// Чего здесь нет, звучит как обычный удар о то же препятствие, но по отнятой скорости.
const THINGS={
 marker:[['plast',0,1],['tap',-8,1.2]],cone:[['plast',-1,.62,2600],['snow',-10,1.2,1800,.06]],bin:[['bang',0,1.25],['debris',-13,1.1,6000,.12,40]],
 tyre:[['wood',0,.7,900],['snow',-9,1,1600,.06]],sign:[['dent',0,1.5],['tap',-5,.85],['ring',-15,1,5000,.03,40]],
 fence:[['crack',-1,.75],['wood',-2,1.2],['crack',-7,.55,6000,.09]],board:[['plast',-1,.55],['crack',-4,.6],['wood',-4,1.1,3000]],
 // Медленно лавка едет целой, быстро ломается.
 bench:[['wood',0,1.05],['crack',-2,.6,7000,.01,40],['crack',-7,.8,7000,.1,40]],
 logs:[['wood',0,.85],['wood',-3,1.05,0,.07],['wood',-6,.95,0,.19],['crack',-7,.5,6000,.03]],
 snowman:[['snow',0,.95],['snow',-5,.75,1800,.07]],rack:[['tap',0,.7],['bang',-6,1.1]],
 // Машина под снегом: здесь только касание и снег, который с неё слетел. Сталь играет сама вмятина, а едва толкает машина молча.
 snowcar:[['tap',0,.55,0,0,9],['snow',-2,.8,2200,.06,9],['snow',-7,.65,1700,.25,9]],
 lamp:[['tap',0,.46],['hard',-2,1],['bang',-5,.7,0,.02],['groan',-14,.9,4200,.25]],
 line:[['wood',0,.8],['crack',-2,.42,7000,.01],['crack',-5,.34,6000,.16]],
 tree10:[['crack',0,.9],['snow',-7,.95,2400,.05]],tree15:[['wood',0,1.05],['crack',-3,.55,7000,.01],['snow',-8,.75,2000,.3]],
 tree20:[['wood',0,.85],['crack',-2,.45,7000,.01],['crack',-5,.36,6000,.15],['snow',-8,.7,1900,.5]]
};
// Голос детали по её имени без стороны.
const VOICE={bumper:'bumper',beam:'beam',sill:'bumper',hood:'hood',lid:'hood',wing:'wing',door:'door',screen:'shield',lamp:'lamp',tail:'lamp',glass:'glass',wheel:'wheel',plate:'plate',mirror:'mirror',carbon:'carbon'};
const voiceOf=name=>VOICE[name.replace(/(F|R)?[LRFB]$/,'')]||'small';
// Скрежет: сколько каждой из четырёх петель и где срез, Гц. На дороге снег накатан, в стороне глубокий, в куче металла не слышно.
const RUB={snow:[1,0,.16,.2,2600],ground:[.55,0,.75,.45,5200],wall:[0,.95,.5,.5,9500],heap:[1,0,0,0,1900]};

// ---------- Сборка. ctx бывает и живой, и для замеров без звука ----------
function rig(ctx,out){
 const vol=(v,o)=>{const g=ctx.createGain();g.gain.value=v;if(o)g.connect(o);return g};
 const filt=(type,f,q,o,db=0)=>{const n=ctx.createBiquadFilter();n.type=type;n.frequency.value=f;n.Q.value=q;n.gain.value=db;if(o)n.connect(o);return n};
 const wide=n=>{n.channelCount=2;n.channelCountMode='explicit';return n};
 const glide=(p,v,tau)=>{if(Math.abs(v-(p.aim??p.value))<1e-4+Math.abs(v)*.004)return;p.aim=v;p.setTargetAtTime(v,ctx.currentTime,tau)};
 // Голоса → плотность (мягкий потолок) → салон или улица → общий выход игры. Эхо идёт рядом.
 const level=wide(vol(1,out)),wall=filt('lowpass',18000,.5,level),near=filt('lowshelf',130,.7,wall),clip=ctx.createWaveShaper(),mix=wide(vol(.8)),base=filt('highpass',34,.7,vol(1/3,clip));mix.connect(base);
 clip.curve=Float32Array.from({length:4097},(_,i)=>{const x=(i/2048-1)*3,a=Math.abs(x);return Math.sign(x)*(a<.5?a:.5+.45*Math.tanh((a-.5)/.45))});clip.oversample='2x';
 clip.connect(near);
 const wet=vol(.4,level),echo=ctx.createConvolver();echo.normalize=false;echo.connect(wet);mix.connect(filt('highpass',150,.6,echo));
 const voices=new Set(),heard=[];let slow=1,last={t:-9,E:0,big:-9,thin:-9},moan=0,said={};

 const note=(name,db,at)=>{heard.push({name,db,at,slow});if(heard.length>200)heard.shift()};

 // Замедление: сначала запись идёт как есть (hold), потом тянется вниз. bend 0 — слой не тянется совсем.
 const stretch=v=>Math.max(.4,slow**(.6*v.bend));
 function aim(v){const p=v.s.playbackRate,t=ctx.currentTime;p.cancelScheduledValues(t);p.setTargetAtTime(v.base*stretch(v),Math.max(t,v.hold),slow<v.k?.06:.14);v.k=slow;
  // Растянутый хвост тише, иначе замедление превращается в сплошной гул
  if(slow<.8&&!v.thin&&!v.fade){v.thin=true;const at=Math.max(t,v.hold);v.g.gain.cancelScheduledValues(at);v.g.gain.setTargetAtTime(amp(v.db)*v.fall*.6,at,.16)}}
 function end(v,fade=.02){if(v.over)return;v.over=true;const t=ctx.currentTime;v.g.gain.cancelScheduledValues(t);v.g.gain.setTargetAtTime(0,t,fade);try{v.s.stop(t+fade*6)}catch{}}
 // what — слой, имя записи или посчитанный звук.
 function play(what,db,{at=0,rate=1,pan=0,to=mix,bend=1,hold=.16,lp=0,hp=0,fade=0,fall=1,must=false}={}){
  const own=made[what]?.[Math.random()*made[what].length|0];if(db<-45)return null;
  const name=COUNT[what]?take(what):what,b=own||bank[name];if(!b)return null;
  const live=[...voices].filter(v=>!v.over);
  // Мест 24: новый звук вытесняет самый тихий, если сам громче него, а must — любой: разбитое должно быть слышно. Вытесненные ещё миг гаснут, для них свой запас: в один шаг бьются и фары, и стекло.
  if(live.length>=MAX){const q=live.reduce((a,v)=>v.db-6*(ctx.currentTime-v.t0)<a.db-6*(ctx.currentTime-a.t0)?v:a);if(q.db>db+3&&!must)return null;end(q,.008);if(voices.size>=MAX*2)return null}
  const t=ctx.currentTime+at,s=ctx.createBufferSource(),g=vol(amp(db+=rnd(1,-1))),p=ctx.createStereoPanner(),base=rate*rnd(1.045,.957);
  s.buffer=b;p.pan.value=lim(pan,-1);s.connect(g);let tail=g;if(lp)tail=tail.connect(filt('lowpass',lp,.5));if(hp)tail=tail.connect(filt('highpass',hp,.5));tail.connect(p).connect(to);
  const v={s,g,db,t0:t,base,bend,fade,fall,hold:t+hold,k:slow};s.playbackRate.setValueAtTime(base*Math.max(.86,slow**(.12*bend)),0);if(slow<.99)s.playbackRate.setTargetAtTime(base*stretch(v),v.hold,.06);
  // fade — слой гаснет совсем, fall — после первого удара остаётся лишь его доля: сам удар громче своего продолжения
  if(fade)g.gain.setTargetAtTime(0,t+fade,fade*.45);else if(fall<1)g.gain.setTargetAtTime(g.gain.value*fall,t+.075,.075);
  to.users=(to.users||0)+1;s.onended=()=>{voices.delete(v);p.disconnect();if(to!==mix&&!--to.users)to.disconnect()};
  s.start(t);voices.add(v);note(name,db,t);return v
 }

 // Где это: сторона и расстояние от камеры
 function spot(p){
  if(!p||typeof cam==='undefined')return{pan:0,far:0};
  const m=cam.matrixWorld.elements,x=p[0]-m[12],z=p[2]-m[14],y=(p[1]||0)-m[13],d=Math.hypot(x,y,z);
  return{pan:d<.5?0:lim((x*m[0]+y*m[1]+z*m[2])/d,-1)*.55,far:20*Math.log10(1+Math.max(0,d-7)/9)}
 }

 // Удар о то, что устояло. Возвращает силу, км/ч, по ней стихают мотор и музыка.
 function hit({speed=0,kind='wall',zone='front',step=0,met,p}={}){
  const now=ctx.currentTime,z=TONE[zone]?zone:zone==='left'||zone==='right'?'side':'front',land=(kind==='ground'||kind==='snow')&&z==='floor',fall=!land&&(kind==='ground'||kind==='snow'&&(z==='roof'||step>1));
  // Падение кузова: скорость мала, но на крышу ложится вся машина, поэтому смотрим и на ступень вмятины
  const E=fall?Math.min(95,Math.max(speed*6.1,[0,14,30,45,62][step]||0)):land?speed*4.7:speed*3.6;if(!(E>2.2))return 0;
  const {pan,far}=spot(p),L=line(E,LOUD)-Math.min(10,far);
  // Одно касание часто приходит несколькими событиями: повтор даёт только призвук, а более сильный удар приглушает начатое.
  if(now-last.t<.12&&E<last.E*1.25){if(now-last.thin>.05){last.thin=now;play(E>14?'dent':'tap',L-9,{pan:pan+rnd(.2,-.2),rate:rnd(1.15,.9)})}return 0}
  if(now-last.t<.12)for(const v of voices)if(!v.over)v.g.gain.setTargetAtTime(v.g.gain.value*.45,now,.012);
  last={t:now,E,big:E>45?now:last.big,thin:now};if(E>45)moan=0;
  const [f,boost,size]=TONE[z],to=filt('peaking',f,1.1,kind==='snow'?filt('lowpass',3600,.5,mix):mix,boost),soft=kind==='snow'&&!fall,
   end=z==='front'||z==='rear',dent=ramp(E,10,17)*(1-.6*ramp(E,48,70)),crunch=ramp(E,29,45),smash=ramp(E,48,61),side=()=>pan+rnd(.3,-.3);
  to.users=0;

  // Низ — масса машины. Он не тянется при замедлении, поэтому удар остаётся ударом.
  play('sub',L-1+dB(ramp(E,7,42))-(soft?2:0)-(kind==='tree'?0:kind==='wall'?1:0),{rate:soft?.86:z==='roof'?1.12:line(E,[[15,1.2],[60,1],[110,.9]]),bend:0,pan:pan*.3});
  if(land){
   // Встала на колёса: пробой подвески, железо не мнётся
   play(either('tap',3,4),L+1,{rate:rnd(.86,.74),pan,bend:.4});play('snow',L-6,{rate:rnd(1.15,.95),lp:1900,hp:50,pan:side()});
   if(E>9)play('dent',L-7,{to,rate:.66,lp:1800,pan});if(E>16)play('debris',L-14,{at:rnd(.07,.03),lp:3000,pan:side(),fade:.4});
  }else if(soft){
   // Снег: мягко и тяжело, без щелчка и звона
   play('snow',L+1.5,{rate:line(E,[[8,1.15],[60,.8]]),lp:line(E,[[8,2600],[60,4200]]),hp:40,pan,bend:.8,hold:.12,fall:.6});
   if(E>20)play('snow',L-4,{at:rnd(.09,.04),rate:.7,lp:1500,pan:side()});
   if(E>28)play('dent',L-9,{to,rate:size*.85,lp:1400,pan});
   if(E>45){play('crunch',L-10,{to,rate:.82,lp:1700,at:.02,pan:side()});if(end)play('plast',L-13,{at:.06,rate:.55,lp:2600,pan:side()})}
   if(E>58)play('debris',L-15,{at:rnd(.4,.2),lp:2600,pan:side()});
  }else{
   if(E>17&&kind!=='snow')play('click',L-10+dB(ramp(E,15,55)),{bend:0,pan});
   // Лёгкий стук и царапина
   if(E<19){play('tap',L+(kind==='tree'?-1:1),{to,rate:kind==='tree'?.9:1.05,pan});play(either('tap',3,4),L-4,{rate:rnd(1.15,.95),pan});if(kind!=='tree'||E>9)play('graze',L-9,{at:rnd(.03),rate:rnd(1.2,.95),pan:side(),fade:.22})}
   play('dent',L+.5+dB(dent),{to,rate:size*line(E,[[15,1.08],[45,.88]]),pan,hold:.12});
   if(E>33&&crunch<.98||smash>0&&smash<.6)play('dent',L-5,{to,at:rnd(.07,.035),rate:size*.8,pan:side()});
   // Сминается сталь
   play('crunch',L-.5+dB(crunch)-3*smash,{to,at:rnd(.016,.006),rate:size*(kind==='wall'?1.05:.96),pan:side(),hold:.2,fall:.6});
   if(smash>.03){
    play('smash',L+.5+dB(smash),{to,rate:size*rnd(1,.93)*(kind==='wall'?1.06:1),pan:pan-.34,hold:.24,fall:kind==='wall'?.28:.38});
    play('smash',L-2+dB(smash),{to,at:rnd(.03,.012),rate:size*rnd(.9,.8),pan:pan+.34,hold:.24,fall:kind==='wall'?.24:.34});
    play('groan',L-16,{at:rnd(.32,.2),rate:rnd(.9,.74),pan:side(),bend:.7,lp:4200});
   }
   if(E>26)play('grit',L-3+dB(ramp(E,20,55)),{pan:side(),bend:.6,lp:kind==='snow'?6000:0});
   // Обо что
   if(kind==='tree'){
    play('wood',L+(E<45?1.5:0),{rate:line(E,[[10,1.15],[60,.8]]),pan,bend:.5});
    if(E>24)play('crack',L-7,{at:rnd(.03,.008),rate:rnd(.6,.42),pan,lp:7000});
    if(E>48)play('crack',L-9,{at:rnd(.19,.08),rate:rnd(.5,.34),pan:side(),lp:6000});
    if(E>16)play('snow',L-13,{at:rnd(.7,.42),rate:rnd(.8,.66),lp:1900,pan:side()});  // осыпается крона
   }else if(kind==='wall'||kind==='car'){
    if(E>13)play('hard',L-2.5,{to,rate:kind==='car'?.8:.92,pan,hold:.1});
    if(E>22)play('bang',L-3,{rate:kind==='car'?.95:.82,pan,bend:.5});
    if(kind==='wall'&&E>32)play('stone',L-15,{at:rnd(.12,.05),rate:.7,lp:3800,pan:side()});  // бетонная крошка
    if(kind==='car'&&E>30)play('crunch',L-5,{at:rnd(.1,.05),rate:1.12,pan:side()});
   }else if(kind==='post'){
    play(either('tap',1,2),L-3,{rate:rnd(.52,.44),pan,bend:.6});if(E>18)play('hard',L-5,{to,rate:1.1,pan});
   }else if(fall){
    // Машина падает на крышу или борт: пустой короб о мёрзлую землю
    play('roof',L+1,{to,rate:z==='roof'?1:.88,pan,hold:.2});play('bang',L-3,{rate:.72,pan,bend:.5});
    play('snow',L-(kind==='snow'?1:6),{rate:.8,lp:2600,hp:40,pan:side()});if(E>26)play('roll',L-5+dB(ramp(E,24,45)),{to,at:.02,pan:side(),fall:.5});
   }
   // Стёкла и фары здесь не звучат: разбились они или нет, решает расчёт, и слышно их через part()
   if(end&&E>27){
    play('snap',L-8,{at:rnd(.02,.004),rate:rnd(.78,.56),lp:4500,pan:side()});if(E>34)play('plast',L-9,{at:rnd(.09,.04),rate:rnd(.66,.5),pan:side()})
   }
   // Дребезг и мелочь после удара
   if(E>42)play('debris',L-10+dB(ramp(E,36,62)),{at:rnd(.2,.11),rate:rnd(1,.88),pan:side()});
   if(E>62)play('debris',L-14.5,{at:rnd(.95,.6),rate:rnd(1.05,.9),pan:side()});
   if(met?.some?.(n=>/мотор|лонжерон/i.test(n)))play('hard',L-5,{at:.045,rate:.5,pan,bend:.4})
  }
  return E
 }

 // Повторы: касания почти в один миг сливаются (вернёт −1), следующие всё тише. Пара секунд покоя — и снова в полную силу.
 function again(k,gap,step){
  const h=said[k]??={t:-9,n:0},now=ctx.currentTime,d=now-h.t;if(d<gap)return-1;
  h.n=Math.max(0,h.n-d/1.6);h.t=now;h.more=false;return Math.min(14,step*h.n++)
 }
 // Сбито ломкое. broke — скорость, на которой оно не устояло, speed — сколько отняло, м/с.
 function knock(thing,{speed,broke,kind,p}){
  const less=again('*'+thing,.05,2.5);if(less<0)return 0;
  const {pan,far}=spot(p),V=broke*3.6,E=speed*3.6,L=Math.max(line(V,SLAP),line(E,LOUD))-Math.min(16,far)-less;
  for(const [layer,db,rate,lp=0,at=0,from=0] of THINGS[thing])if(V>=from)play(layer,L+db,{rate:rate*rnd(1.06,.94),lp,at:at*rnd(1.2,.8),pan:pan+(at?rnd(.3,-.3):0),bend:.6});
  // Тяжёлое чувствует и сама машина.
  if(E>7){play('sub',L-3,{bend:0,pan:pan*.3});play('dent',L-5,{rate:.95,pan})}
  return E
 }
 // Деталь: у каждой свой голос, снег глушит верх и добавляет «пух»
 function part({name='',speed=3,p}={}){
  const E=speed*3.6,k=voiceOf(name);
  const less=again(k,...({glass:[.25,6],shield:[.6,6],lamp:[.12,5],mirror:[.16,5],plate:[.16,5],small:[.16,5]}[k]||[.06,2.5]));if(less<0&&k!=='glass')return;
  const {pan,far}=spot(p),road=onRoad(p);
  const L0=line(E,[[0,-22],[8,-15],[25,-9],[60,-5.5]]),away=Math.min(16,far)+Math.max(0,less),L=L0-away,W=Math.max(L0,-12)-away,lp=road?5200:2700,o={pan,lp,hold:.05};
  // Боковое и заднее стекло закалённое: плотный хлопок и шорох мелкой крошки, в снегу она сразу глохнет
  if(k==='glass'){
   // Несколько окон сразу — один хлопок, лишь крошки чуть больше
   if(less<0){if(!said.glass.more){said.glass.more=true;play('crumb',W-(road?10:13),{pan,at:.04,lp:road?6000:2600,fade:road?0:.07,rate:rnd(.95,.8)})}return}
   play('pop',W-3,{must:true,pan,lp:7500,rate:rnd(1.05,.88),bend:.4,hold:.1});return void play('crumb',road?W-7:W-10,{pan,at:.018,lp:road?7000:2600,fade:road?0:.07,rate:rnd(1.08,.9)})}
  // Лобовое — триплекс: глухо хрустнуло и осталось на плёнке, ничего не сыплется
  if(k==='shield'){play('shield',W-4,{must:true,pan,lp:3000,rate:rnd(1,.82),bend:.5});return void play('shield',W-11,{pan,at:rnd(.09,.05),lp:2200,rate:rnd(1.15,.95),bend:.5})}
  if(k==='lamp'){play('lamp',W-8,{must:true,pan,lp:5000,rate:rnd(.95,.76)});return void play('snap',W-16,{pan,at:.008,lp:4000,rate:.8,fade:.05})}
  if(k==='bumper'){play('plast',L,{...o,rate:rnd(.58,.46)});play('snap',L-7,{...o,rate:rnd(.6,.48)});play('graze',L-14,{...o,at:.05,rate:.8,fade:.3})}
  // Железный бампер: пустая балка гудит и скребёт, пластик не трещит
  else if(k==='beam'){play('bang',L-1,{...o,rate:rnd(1.3,1.12)});play('ring',L-10,{...o,at:.008,rate:rnd(1.3,1.1),lp:road?5200:2600,fade:road?.7:.3});play('graze',L-11,{...o,at:.05,rate:rnd(1.2,1),fade:.35})}
  // Углепластик не гнётся и не гудит: сухой треск и мелкие осколки
  else if(k==='carbon'){play('crack',L-3,{...o,rate:rnd(1.5,1.25),fade:.16});play('snap',L-4,{...o,rate:rnd(.95,.75)});play('plast',L-7,{...o,at:.02,rate:rnd(.8,.66),fade:.2})}
  else if(k==='hood'){play('dent',L,{...o,rate:rnd(.84,.72)});play('bang',L-5,{...o,rate:rnd(1.05,.9)});play('debris',L-12,{...o,at:.1,rate:.8,fade:.35})}
  else if(k==='wing'){play('dent',L-1,{...o,rate:rnd(1.3,1.14)});play('tap',L-6,{...o,at:.03,rate:.9})}
  else if(k==='door'){play('dent',L,{...o,rate:rnd(.7,.6)});play('bang',L-3,{...o,rate:.75})}
  else if(k==='wheel'){play('wood',L+1,{...o,rate:rnd(.82,.7),lp:1600});play('ring',L-9,{...o,at:.02,rate:rnd(.8,.68),lp:road?4200:2200,fade:road?1.1:.5});play('sub',L-7,{pan,rate:1.3,bend:0})}
  else if(k==='plate')play('dent',L-7,{...o,rate:rnd(1.75,1.5),lp:Math.min(lp,3800),fade:.1});  // номер — лёгкая жесть
  else play('plast',L-(k==='mirror'?4:5),{...o,rate:k==='mirror'?rnd(.78,.64):rnd(.95,.8),lp:Math.min(lp,3200),fade:.12});  // зеркало, решётка — глухой пластик
  if(!road)play('snow',L-(k==='plate'||k==='small'||k==='mirror'?12:8),{pan,lp:1500,rate:rnd(1.25,1)})
 }

 // Скрежет: четыре петли в разной смеси. Включаются и гаснут плавно, стыков нет.
 const rubF=filt('lowpass',3000,.5,mix),rub=LOOP.map(()=>({g:vol(0,rubF),s:null,idle:0}));
 function scrape(amount=0,kind='snow'){
  const a=lim(amount)||0,r=RUB[kind]||RUB.wall,now=ctx.currentTime;
  if(a>0)glide(rubF.frequency,r[4]*(.55+.45*a),.06);
  rub.forEach((q,i)=>{
   const v=a*r[i];
   if(v>.004&&!q.s&&bank[LOOP[i]]){const s=q.s=ctx.createBufferSource(),b=s.buffer=bank[LOOP[i]];s.loop=true;s.loopStart=.1;s.loopEnd=b.duration-.1;s.connect(q.g);s.start(now,rnd(b.duration-.3,.1));note(LOOP[i],dB(.42*v**1.15),now)}
   if(q.s)glide(q.s.playbackRate,(.72+.36*a)*slow**.55*(i===3?.8:1),.07);
   glide(q.g.gain,v>.004?.42*v**1.15:0,a?.035:.07);
   if(v>.004)q.idle=now;else if(q.s&&now-q.idle>1.2){q.s.stop();q.s.disconnect();q.s=null}
  })
 }

 // k — скорость времени в сцене
 function time(k=1){
  k=lim(k,.05,1);if(k>.985)k=1;if(k===slow||k<1&&Math.abs(k-slow)<.012)return;
  slow=k;for(const v of voices)if(!v.over&&v.bend)aim(v);
  // После сильного удара растянутое время заполняет стон кузова
  const now=ctx.currentTime;if(k<.6&&!moan&&now-last.big<1.4){moan=1;play('groan',-13,{at:.1,rate:.62,bend:.35,hold:0,lp:3200,pan:rnd(.3,-.3)})}
  if(k===1)moan=0
 }
 // Место слушателя: в салоне глуше и ближе, снаружи с эхом. Растянутое время тоже чуть глуше.
 function ear(cabin,indoor){
  glide(level.gain,cabin?.85:1,.05);glide(wall.frequency,cabin?2300:slow<.8?6500:18000,.09);glide(near.gain,cabin?5:0,.09);glide(wet.gain,(cabin?.1:indoor?.25:.4)*(slow<.8?1.25:1),.12)
 }
 return{hit,knock,part,scrape,time,ear,heard,set echo(b){echo.buffer=b},get slow(){return slow}}
}
// На дороге накатанный снег, в стороне глубокий.
const onRoad=p=>{try{return!!p&&projectRoad(p[0],p[2]).dist<5.6}catch{return false}};

// ---------- Подключение к игре ----------
let live=null,dim=null,deep=false,rubbing={a:0,kind:'',t:-9},wheels=-9;
const now=()=>live.now(),can=()=>live&&gameMenu.motorVolume>0;
const plug=gameSound.plug((audio,out,under)=>{
 live=rig(audio,out);live.now=()=>audio.currentTime;dim=under;
 // Игра только что включила свой звук, ей сейчас не до нас.
 setTimeout(async()=>{live.echo=await forest();load(audio)},200)
});
plug.frame=({cabin,indoor,still})=>{
 const on=!still&&can()&&now()-rubbing.t<.07;
 live.scrape(on?rubbing.a:0,rubbing.kind==='ground'?onRoad([state.x,0,state.z])?'ground':'snow':rubbing.kind);if(!on)rubbing.a=0;
 live.ear(cabin,indoor);
 if(live.slow<.8!==deep){deep=!deep;rest(now(),.25)}
};
// Мотор и музыка на миг уступают удару; пока время растянуто, держатся тише.
function rest(t,tau){dim.motor.setTargetAtTime(deep?.4:1,t,tau);dim.music.setTargetAtTime(deep?.5:1,t,tau)}
function duck(E){
 const k=ramp(E,16,62);if(k<.04)return;const t=now();
 for(const [p,a] of [[dim.motor,.75],[dim.music,.65]]){p.cancelScheduledValues(t);p.setTargetAtTime((deep?.45:1)*(1-a*k),t,.008)}
 rest(t+.1+.22*k,.32)
}
// Скребёт сразу по нескольким вещам — слышно самую громкую.
function grate(a,kind){if(!live)return;const t=now();if(a>=rubbing.a||t-rubbing.t>.03)rubbing={a,kind,t}}
return{
 hit(h,p,thing){
  if(!can())return;
  if(h.broke&&THINGS[thing])duck(live.knock(thing,{...h,p}));
  // О землю бьётся с настоящей скоростью real: speed у таких ударов пересчитана для вмятины. Куча на пути — мягко, даже если машина помялась.
  else duck(live.hit({speed:h.real??h.speed,kind:h.kind,zone:h.zone,step:h.pile?0:h.step,met:h.met,p}))
 },
 torn({what,part,speed,voice},p){
  if(!can())return;
  const name=voice||part;
  if(what==='broken'||what==='cracked')live.part({name,speed,p});else if(what==='lost')live.part({name,speed:Math.max(2,speed*.7),p})
 },
 part(name,speed,p){if(can())live.part({name,speed,p})},
 rub(v,kind){if(v>.4)grate(lim(v/15,.05,1)**.7,kind)},
 dig(v){if(v>.05)grate(lim(v/9,.04,1)**.6,'heap')},
 slam(v,p){if(v>1.4&&can()&&now()-wheels>.18){wheels=now();live.hit({speed:v,kind:'ground',zone:'floor',p})}},
 time(k){live?.time(k)},
 get heard(){return live?live.heard:[]},
 // Собрать тот же звук в другом AudioContext, без колонок.
 rig,load,forest,bank,THINGS
}
})();

// ПРОТОТИП АВАРИИ, потом выбросить. Звук удара: настоящие записи слоями, а низ, щелчок и лесное эхо посчитаны здесь.
// Договор — в README.md, откуда записи — в sounds/ИСТОЧНИКИ.md. Сила удара меняет состав слоёв, а не только громкость.
'use strict';
window.crashSound=(()=>{
const TAU=2*Math.PI,rnd=(a=1,b=0)=>b+(a-b)*Math.random(),lim=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const ramp=(v,a,b)=>{const t=lim((v-a)/(b-a));return t*t*(3-2*t)},amp=db=>10**(db/20),dB=w=>w>.03?20*Math.log10(w):-99;
const line=(x,P)=>{for(let i=1;i<P.length;i++)if(x<P[i][0]){const [a,u]=P[i-1],[b,v]=P[i];return u+(v-u)*lim((x-a)/(b-a))}return P.at(-1)[1]};

// ---------- Записи. Число — сколько вариантов у слоя. Важное грузится первым ----------
const COUNT={smash:7,crunch:9,dent:7,wood:5,hard:3,bang:3,snow:3,roof:5,tap:4,crack:4,stone:3,snap:2,plast:5,debris:7,pop:3,crumb:4,shield:3,lamp:4,graze:2,groan:2,roll:3,ring:3};
const LOOP=['loop-snow','loop-wall','loop-belly','loop-rattle'];
const bank={},used={};let ready=false;
// Вариант слоя: последние два не повторяются.
function take(name){
 const n=COUNT[name],was=used[name]??=[];let i,k=0;do i=1+(Math.random()*n|0);while(k++<12&&(was.includes(i)||!bank[name+i]));
 was.push(i);if(was.length>Math.min(2,n-1))was.shift();return bank[name+i]
}
async function load(ctx){
 const list=[...Object.entries(COUNT).flatMap(([k,n])=>Array.from({length:n},(_,i)=>k+(i+1))),...LOOP];
 const worker=async()=>{for(let n;n=list.shift();)try{const r=await fetch('/proto/sounds/'+n+'.ogg');if(r.ok)bank[n]=await ctx.decodeAudioData(await r.arrayBuffer());else console.error('noise.js: нет записи '+n)}catch(e){console.error('noise.js: '+n+' — '+e.message)}};
 await Promise.all(Array.from({length:6},worker));for(const k of ['sub','click','grit'])synth(k);ready=!!bank.smash1;if(!ready)on=false  // без записей пусть играет прежний звук
}

// ---------- Посчитанное: чего нет в записях ----------
const RATE=48000,made={};
const buffer=(sec,f,ch=1)=>{const b=new AudioBuffer({length:Math.round(sec*RATE),numberOfChannels:ch,sampleRate:RATE});for(let c=0;c<ch;c++)f(b.getChannelData(c),c);return b};
const peak=(d,v)=>{let m=0;for(const x of d)m=Math.max(m,Math.abs(x));for(let i=0;i<d.length;i++)d[i]*=v/m};
const low=(d,f)=>{const a=1-Math.exp(-TAU*f/RATE);let y=0;for(let i=0;i<d.length;i++)d[i]=y+=(d[i]-y)*a},high=(d,f)=>{const a=1-Math.exp(-TAU*f/RATE);let y=0;for(let i=0;i<d.length;i++){y+=(d[i]-y)*a;d[i]-=y}};
const make={
 // Масса машины: тон падает со 105–120 до 45 Гц. Немного искажения, чтобы удар был слышен и на маленьких колонках.
 sub:()=>[[118,48,.095],[106,44,.115],[126,52,.085],[98,46,.125]].map(([a,b,len])=>buffer(.5,d=>{
  let p=0;for(let i=0;i<d.length;i++){const t=i/RATE;p+=TAU*(b+(a-b)*Math.exp(-t/.034))/RATE;d[i]=Math.tanh(2.1*Math.sin(p)*Math.min(1,t/.0015)*Math.exp(-t/len))}
  low(d,420);const n=d.length*.3|0;for(let i=0;i<n;i++)d[d.length-1-i]*=i/n;peak(d,.9)})),
 // Первое касание: миллисекунды твёрдого о твёрдое.
 click:()=>[1,2,3,4].map(()=>buffer(.06,d=>{
  const f=[rnd(2100,1500),rnd(3900,2900),rnd(6400,4700)];
  for(let i=0;i<d.length;i++){const t=i/RATE;d[i]=rnd(1,-1)*Math.exp(-t/.0016)*1.3;f.forEach((q,k)=>{d[i]+=Math.sin(TAU*q*t+k)*Math.exp(-t/(.006-.0014*k))*.3});d[i]*=Math.min(1,i/8)}
  high(d,350);peak(d,.9)})),
 // Верх хруста в самый миг удара: старые плёнки, с которых взяты записи, выше 7 кГц молчат. Дольше 0,1 с нельзя — россыпь щелчков слышна как осколки.
 grit:()=>[1,2,3,4].map(()=>buffer(.16,d=>{
  for(let i=0;i<420;i++){const at=(.001+.09*Math.random()**1.8)*RATE|0,n=rnd(90,24)|0,a=(.4+.6*Math.random())*Math.exp(-at/RATE/.028);for(let k=0;k<n&&at+k<d.length;k++)d[at+k]+=a*rnd(1,-1)*(1-k/n)}
  high(d,2600);high(d,2600);peak(d,.9)})),
 // Зимний лес: ближние стволы отвечают порознь, дальние сливаются, снег съедает верх, с опушки приходит слабый отзвук.
 wood:()=>buffer(2,(d,c)=>{
  const taps=Array.from({length:46},()=>{const t=.018+.42*Math.random()**1.5;return[t,(Math.random()<.5?-1:1)*.55*Math.exp(-t*5)/(1+t*5)]});
  for(let i=0;i<d.length;i++){const t=i/RATE,n=rnd(1,-1);d[i]=t<.03?0:n*.05*Math.exp(-t/.3)+(t>.5?n*.02*Math.exp(-(((t-.66-c*.03)/.07)**2)):0)}
  for(const [t,a] of taps){const o=t*RATE|0;for(let i=0;i<150&&o+i<d.length;i++)d[o+i]+=a*rnd(1,-1)*Math.exp(-i/38)}
  let y=0,z=0;for(let i=0;i<d.length;i++){const a=1-Math.exp(-TAU*(700+3600*Math.exp(-i/RATE/.25))/RATE);y+=(d[i]-y)*a;z+=(y-z)*a;d[i]=z}
  high(d,140);const n=.3*RATE|0;for(let i=0;i<n;i++)d[d.length-1-i]*=i/n;let e=0;for(const v of d)e+=v*v;for(let i=0;i<d.length;i++)d[i]/=Math.sqrt(e)},2)
};
const synth=k=>made[k]??=make[k]();

// ---------- Сборка. ctx бывает и живой, и для замеров без звука ----------
const MAX=24,ZONE=['front','rear','side','side','roof','under'],EN={front:'front',rear:'rear',left:'side',right:'side',roof:'roof',floor:'under'};
const zoneOf=z=>EN[z]??(typeof z==='number'?ZONE[z]||'wheel':/крыш/.test(z)?'roof':/борт|двер|бок/.test(z)?'side':/^зад/.test(z)?'rear':/днищ/.test(z)?'under':/колес/.test(z)?'wheel':'front');
// Каждая часть кузова гудит на своей высоте [Гц, дБ, скорость записи]: капот звонче борта, багажник — пустая коробка, крыша — тонкий лист.
const TONE={front:[310,3.5,1],rear:[215,5,.92],side:[175,4.5,.88],roof:[430,5,1.08],under:[125,4,.82],wheel:[250,3,.95]};
const LOUD=[[2,-21],[8,-13],[15,-8],[25,-4.8],[40,-2.5],[60,0],[90,2],[140,3]];
function rig(ctx,out){
 const vol=(v,o)=>{const g=ctx.createGain();g.gain.value=v;if(o)g.connect(o);return g};
 const filt=(type,f,q,o,db=0)=>{const n=ctx.createBiquadFilter();n.type=type;n.frequency.value=f;n.Q.value=q;n.gain.value=db;if(o)n.connect(o);return n};
 const wide=n=>{n.channelCount=2;n.channelCountMode='explicit';return n};
 const glide=(p,v,tau)=>{if(Math.abs(v-(p.aim??p.value))<1e-4+Math.abs(v)*.004)return;p.aim=v;p.setTargetAtTime(v,ctx.currentTime,tau)};
 // Голоса → плотность (мягкий потолок) → салон или улица → общий выход игры. Эхо идёт рядом.
 const level=wide(vol(1,out)),wall=filt('lowpass',18000,.5,level),near=filt('lowshelf',130,.7,wall),clip=ctx.createWaveShaper(),mix=wide(vol(.8)),base=filt('highpass',34,.7,vol(1/3,clip));mix.connect(base);
 clip.curve=Float32Array.from({length:4097},(_,i)=>{const x=(i/2048-1)*3,a=Math.abs(x);return Math.sign(x)*(a<.5?a:.5+.45*Math.tanh((a-.5)/.45))});clip.oversample='2x';
 clip.connect(near);
 const wet=vol(.4,level),echo=ctx.createConvolver();echo.normalize=false;echo.buffer=synth('wood');echo.connect(wet);mix.connect(filt('highpass',150,.6,echo));
 const voices=new Set();let slow=1,last={t:-9,E:0,big:-9,thin:-9},moan=0,heard={};

 // Замедление: сначала запись идёт как есть (hold), потом тянется вниз. bend 0 — слой не тянется совсем.
 const stretch=v=>Math.max(.4,slow**(.6*v.bend));
 function aim(v){const p=v.s.playbackRate,t=ctx.currentTime;p.cancelScheduledValues(t);p.setTargetAtTime(v.base*stretch(v),Math.max(t,v.hold),slow<v.k?.06:.14);v.k=slow;
  // Растянутый хвост тише, иначе замедление превращается в сплошной гул
  if(slow<.8&&!v.thin&&!v.fade){v.thin=true;const at=Math.max(t,v.hold);v.g.gain.cancelScheduledValues(at);v.g.gain.setTargetAtTime(amp(v.db)*v.fall*.6,at,.16)}}
 function end(v,fade=.02){if(v.over)return;v.over=true;const t=ctx.currentTime;v.g.gain.cancelScheduledValues(t);v.g.gain.setTargetAtTime(0,t,fade);try{v.s.stop(t+fade*6)}catch{}}
 function play(what,db,{at=0,rate=1,pan=0,to=mix,bend=1,hold=.16,lp=0,hp=0,fade=0,fall=1}={}){
  if(db<-45)return null;
  const b=typeof what==='string'?take(what):what;if(!b)return null;
  const live=[...voices].filter(v=>!v.over);
  // Мест 24: новый звук вытесняет самый тихий, если сам громче него.
  if(live.length>=MAX){const q=live.reduce((a,v)=>v.db-6*(ctx.currentTime-v.t0)<a.db-6*(ctx.currentTime-a.t0)?v:a);if(q.db>db+3)return null;end(q,.008);if(voices.size>=MAX+4)return null}
  const t=ctx.currentTime+at,s=ctx.createBufferSource(),g=vol(amp(db+=rnd(1,-1))),p=ctx.createStereoPanner(),base=rate*rnd(1.045,.957);
  s.buffer=b;p.pan.value=lim(pan,-1);s.connect(g);let tail=g;if(lp)tail=tail.connect(filt('lowpass',lp,.5));if(hp)tail=tail.connect(filt('highpass',hp,.5));tail.connect(p).connect(to);
  const v={s,g,db,t0:t,base,bend,fade,fall,hold:t+hold,k:slow};s.playbackRate.setValueAtTime(base*Math.max(.86,slow**(.12*bend)),0);if(slow<.99)s.playbackRate.setTargetAtTime(base*stretch(v),v.hold,.06);
  // fade — слой гаснет совсем, fall — после первого удара остаётся лишь его доля: сам удар громче своего продолжения
  if(fade)g.gain.setTargetAtTime(0,t+fade,fade*.45);else if(fall<1)g.gain.setTargetAtTime(g.gain.value*fall,t+.075,.075);
  to.users=(to.users||0)+1;s.onended=()=>{voices.delete(v);p.disconnect();if(to!==mix&&!--to.users)to.disconnect()};
  s.start(t);voices.add(v);return v
 }
 const calc=(name,db,o)=>play(synth(name)[Math.random()*synth(name).length|0],db,o);

 // Где это: сторона и расстояние от камеры
 function spot(p){
  if(!p||typeof cam==='undefined')return{pan:0,far:0};
  const m=cam.matrixWorld.elements,x=p[0]-m[12],z=p[2]-m[14],y=(p[1]||0)-m[13],d=Math.hypot(x,y,z);
  return{pan:d<.5?0:lim((x*m[0]+y*m[1]+z*m[2])/d,-1)*.55,far:20*Math.log10(1+Math.max(0,d-7)/9)}
 }

 function hit({speed=0,kind='wall',zone='перед',step=0,met,p}={}){
  const ice=kind==='ice';if(ice)kind='ground';  // лёд — та же твёрдая земля, но без снежного «пуха»
  const now=ctx.currentTime,z=zoneOf(zone),land=(kind==='ground'||kind==='snow')&&z==='under',fall=!land&&(kind==='ground'||kind==='snow'&&(z==='roof'||step>1));
  // Падение кузова: скорость мала, но на крышу ложится вся машина, поэтому смотрим и на ступень вмятины
  const E=fall?Math.min(95,Math.max(speed*6.1,[0,14,30,45,62][step]||0)):land?speed*4.7:speed*3.6;if(!(E>2.2))return;
  const {pan,far}=spot(p),L=line(E,LOUD)-Math.min(10,far);
  // Одно касание часто приходит несколькими событиями: повтор даёт только призвук, а более сильный удар приглушает начатое.
  if(now-last.t<.12&&E<last.E*1.25){if(now-last.thin>.05){last.thin=now;play(E>14?'dent':'tap',L-9,{pan:pan+rnd(.2,-.2),rate:rnd(1.15,.9)})}return}
  if(now-last.t<.12)for(const v of voices)if(!v.over)v.g.gain.setTargetAtTime(v.g.gain.value*.45,now,.012);
  last={t:now,E,big:E>45?now:last.big,thin:now};if(E>45)moan=0;
  const [f,boost,size]=TONE[z],to=filt('peaking',f,1.1,kind==='snow'?filt('lowpass',3600,.5,mix):mix,boost),soft=kind==='snow'&&!fall,
   end=z==='front'||z==='rear',dent=ramp(E,10,17)*(1-.6*ramp(E,48,70)),crunch=ramp(E,29,45),smash=ramp(E,48,61),side=()=>pan+rnd(.3,-.3);
  to.users=0;

  // Низ — масса машины. Он не тянется при замедлении, поэтому удар остаётся ударом.
  calc('sub',L-1+dB(ramp(E,7,42))-(soft?2:0)-(kind==='tree'?0:kind==='wall'?1:0),{rate:soft?.86:z==='roof'?1.12:line(E,[[15,1.2],[60,1],[110,.9]]),bend:0,pan:pan*.3});
  if(land){
   // Встала на колёса: пробой подвески, железо не мнётся
   play(bank['tap'+(Math.random()<.5?3:4)],L+1,{rate:rnd(.86,.74),pan,bend:.4});if(!ice)play('snow',L-6,{rate:rnd(1.15,.95),lp:1900,hp:50,pan:side()});
   if(E>9)play('dent',L-7,{to,rate:.66,lp:1800,pan});if(E>16)play('debris',L-14,{at:rnd(.07,.03),lp:3000,pan:side(),fade:.4});
  }else if(soft){
   // Снег: мягко и тяжело, без щелчка и звона
   play('snow',L+1.5,{rate:line(E,[[8,1.15],[60,.8]]),lp:line(E,[[8,2600],[60,4200]]),hp:40,pan,bend:.8,hold:.12,fall:.6});
   if(E>20)play('snow',L-4,{at:rnd(.09,.04),rate:.7,lp:1500,pan:side()});
   if(E>28)play('dent',L-9,{to,rate:size*.85,lp:1400,pan});
   if(E>45){play('crunch',L-10,{to,rate:.82,lp:1700,at:.02,pan:side()});if(end)play('plast',L-13,{at:.06,rate:.55,lp:2600,pan:side()})}
   if(E>58)play('debris',L-15,{at:rnd(.4,.2),lp:2600,pan:side()});
  }else{
   if(E>17&&kind!=='snow')calc('click',L-10+dB(ramp(E,15,55)),{bend:0,pan});
   // Лёгкий стук и царапина
   if(E<19){play('tap',L+(kind==='tree'?-1:1),{to,rate:kind==='tree'?.9:1.05,pan});play(bank['tap'+(Math.random()<.5?3:4)],L-4,{rate:rnd(1.15,.95),pan});if(kind!=='tree'||E>9)play('graze',L-9,{at:rnd(.03),rate:rnd(1.2,.95),pan:side(),fade:.22})}
   play('dent',L+.5+dB(dent),{to,rate:size*line(E,[[15,1.08],[45,.88]]),pan,hold:.12});
   if(E>33&&crunch<.98||smash>0&&smash<.6)play('dent',L-5,{to,at:rnd(.07,.035),rate:size*.8,pan:side()});
   // Сминается сталь
   play('crunch',L-.5+dB(crunch)-3*smash,{to,at:rnd(.016,.006),rate:size*(kind==='wall'?1.05:.96),pan:side(),hold:.2,fall:.6});
   if(smash>.03){
    play('smash',L+.5+dB(smash),{to,rate:size*rnd(1,.93)*(kind==='wall'?1.06:1),pan:pan-.34,hold:.24,fall:kind==='wall'?.28:.38});
    play('smash',L-2+dB(smash),{to,at:rnd(.03,.012),rate:size*rnd(.9,.8),pan:pan+.34,hold:.24,fall:kind==='wall'?.24:.34});
    play('groan',L-16,{at:rnd(.32,.2),rate:rnd(.9,.74),pan:side(),bend:.7,lp:4200});
   }
   if(E>26)calc('grit',L-3+dB(ramp(E,20,55)),{pan:side(),bend:.6,lp:kind==='snow'?6000:0});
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
    play(bank['tap'+(Math.random()<.5?1:2)],L-3,{rate:rnd(.52,.44),pan,bend:.6});if(E>18)play('hard',L-5,{to,rate:1.1,pan});
   }else if(fall){
    // Машина падает на крышу или борт: пустой короб о мёрзлую землю
    play('roof',L+1,{to,rate:z==='roof'?1:.88,pan,hold:.2});play('bang',L-3,{rate:.72,pan,bend:.5});
    if(!ice)play('snow',L-(kind==='snow'?1:6),{rate:.8,lp:2600,hp:40,pan:side()});if(E>26)play('roll',L-5+dB(ramp(E,24,45)),{to,at:.02,pan:side(),fall:.5});
   }
   // Стёкла и фары здесь не звучат: разбились они или нет, знает только look.js и говорит через part()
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
  const h=heard[k]??={t:-9,n:0},now=ctx.currentTime,d=now-h.t;if(d<gap)return-1;
  h.n=Math.max(0,h.n-d/1.6);h.t=now;h.more=false;return Math.min(14,step*h.n++)
 }
 // Деталь: у каждой свой голос, снег глушит верх и добавляет «пух»
 function part({name='',speed=3,p}={}){
  const E=speed*3.6,k=/bumper|бампер|sill|порог|kit/i.test(name)?'bumper':/hood|капот|lid|trunk|багаж/i.test(name)?'hood':/wing|fender|крыло|крылья/i.test(name)?'wing':/door|двер/i.test(name)?'door':/windsh|лобов/i.test(name)?'shield':/lamp|light|фар|фонар/i.test(name)?'lamp':/glass|стекл/i.test(name)?'glass':/wheel|колес/i.test(name)?'wheel':/plate|номер/i.test(name)?'plate':/mirror|зеркал/i.test(name)?'mirror':'small';
  const less=again(k,...({glass:[.25,6],shield:[.6,6],lamp:[.12,5],mirror:[.16,5],plate:[.16,5],small:[.16,5]}[k]||[.06,2.5]));if(less<0&&k!=='glass')return;
  const {pan,far}=spot(p);let road=false;try{road=p&&projectRoad(p[0],p[2]).dist<5.6}catch{}
  const L0=line(E,[[0,-22],[8,-15],[25,-9],[60,-5.5]]),away=Math.min(16,far)+Math.max(0,less),L=L0-away,W=Math.max(L0,-12)-away,lp=road?5200:2700,o={pan,lp,hold:.05};
  // Боковое и заднее стекло закалённое: плотный хлопок и шорох мелкой крошки, в снегу она сразу глохнет
  if(k==='glass'){
   // Несколько окон сразу — один хлопок, лишь крошки чуть больше
   if(less<0){if(!heard.glass.more){heard.glass.more=true;play('crumb',W-(road?10:13),{pan,at:.04,lp:road?6000:2600,fade:road?0:.07,rate:rnd(.95,.8)})}return}
   play('pop',W-3,{pan,lp:7500,rate:rnd(1.05,.88),bend:.4,hold:.1});return void play('crumb',road?W-7:W-10,{pan,at:.018,lp:road?7000:2600,fade:road?0:.07,rate:rnd(1.08,.9)})}
  // Лобовое — триплекс: глухо хрустнуло и осталось на плёнке, ничего не сыплется
  if(k==='shield'){play('shield',W-4,{pan,lp:3000,rate:rnd(1,.82),bend:.5});return void play('shield',W-11,{pan,at:rnd(.09,.05),lp:2200,rate:rnd(1.15,.95),bend:.5})}
  if(k==='lamp'){play('lamp',W-8,{pan,lp:5000,rate:rnd(.95,.76)});return void play('snap',W-16,{pan,at:.008,lp:4000,rate:.8,fade:.05})}
  if(k==='bumper'){play('plast',L,{...o,rate:rnd(.58,.46)});play('snap',L-7,{...o,rate:rnd(.6,.48)});play('graze',L-14,{...o,at:.05,rate:.8,fade:.3})}
  else if(k==='hood'){play('dent',L,{...o,rate:rnd(.84,.72)});play('bang',L-5,{...o,rate:rnd(1.05,.9)});play('debris',L-12,{...o,at:.1,rate:.8,fade:.35})}
  else if(k==='wing'){play('dent',L-1,{...o,rate:rnd(1.3,1.14)});play('tap',L-6,{...o,at:.03,rate:.9})}
  else if(k==='door'){play('dent',L,{...o,rate:rnd(.7,.6)});play('bang',L-3,{...o,rate:.75})}
  else if(k==='wheel'){play('wood',L+1,{...o,rate:rnd(.82,.7),lp:1600});play('ring',L-9,{...o,at:.02,rate:rnd(.8,.68),lp:road?4200:2200,fade:road?1.1:.5});calc('sub',L-7,{pan,rate:1.3,bend:0})}
  else if(k==='plate')play('dent',L-7,{...o,rate:rnd(1.75,1.5),lp:Math.min(lp,3800),fade:.1});  // номер — лёгкая жесть
  else play('plast',L-(k==='mirror'?4:5),{...o,rate:k==='mirror'?rnd(.78,.64):rnd(.95,.8),lp:Math.min(lp,3200),fade:.12});  // зеркало, решётка — глухой пластик
  if(!road)play('snow',L-(k==='plate'||k==='small'||k==='mirror'?12:8),{pan,lp:1500,rate:rnd(1.25,1)})
 }

 // Скрежет: четыре петли в разной смеси. Включаются и гаснут плавно, стыков нет.
 const RUB={snow:[1,0,.16,.2,2600],ice:[.28,.1,.85,.3,8000],ground:[.55,0,.75,.45,5200],wall:[0,.95,.5,.5,9500]},rubF=filt('lowpass',3000,.5,mix),rub=LOOP.map(()=>({g:vol(0,rubF),s:null,idle:0}));
 let rubAt=0,rubV=0;
 function scrape(amount=0,kind='snow'){
  const a=lim(amount)||0,r=RUB[kind]||RUB.wall,now=ctx.currentTime;rubAt=now;rubV=a;
  if(a>0)glide(rubF.frequency,r[4]*(.55+.45*a),.06);
  rub.forEach((q,i)=>{
   const v=a*r[i];
   if(v>.004&&!q.s&&bank[LOOP[i]]){const s=q.s=ctx.createBufferSource(),b=s.buffer=bank[LOOP[i]];s.loop=true;s.loopStart=.1;s.loopEnd=b.duration-.1;s.connect(q.g);s.start(now,rnd(b.duration-.3,.1))}
   if(q.s)glide(q.s.playbackRate,(.72+.36*a)*slow**.55*(i===3?.8:1),.07);
   glide(q.g.gain,v>.004?.42*v**1.15:0,a?.035:.07);
   if(v>.004)q.idle=now;else if(q.s&&now-q.idle>1.2){q.s.stop();q.s.disconnect();q.s=null}
  })
 }

 // k — скорость времени в сцене
 function rate(k=1){
  k=lim(k,.05,1);if(k>.985)k=1;if(k===slow||k<1&&Math.abs(k-slow)<.012)return;
  slow=k;for(const v of voices)if(!v.over&&v.bend)aim(v);
  // После сильного удара растянутое время заполняет стон кузова
  const now=ctx.currentTime;if(k<.6&&!moan&&now-last.big<1.4){moan=1;play('groan',-13,{at:.1,rate:.62,bend:.35,hold:0,lp:3200,pan:rnd(.3,-.3)})}
  if(k===1)moan=0
 }
 // Место слушателя: в салоне глуше и ближе, снаружи с эхом. Растянутое время тоже чуть глуше.
 function ear(v,cabin,indoor){
  glide(level.gain,v*(cabin?.85:1),v?.05:.03);glide(wall.frequency,cabin?2300:slow<.8?6500:18000,.09);glide(near.gain,cabin?5:0,.09);glide(wet.gain,(cabin?.1:indoor?.25:.4)*(slow<.8?1.25:1),.12);
  if(rubV&&ctx.currentTime-rubAt>.2)scrape(0)
 }
 function hush(){for(const v of voices)end(v,.02);scrape(0)}
 return{hit,part,scrape,rate,ear,hush,voices,get slow(){return slow}}
}

// ---------- Подключение к игре ----------
// sound.js не показывает свои узлы, поэтому берём её текст, открываем их и запускаем заново вместо прежней.
let live=null,on=true,linked=false,lastHit=0,G=null,duckM=null,duckR=null,deep=0;
{
 const r=new XMLHttpRequest();r.open('GET','sound.js',false);r.send();const a='return{start,frame}\n})();',t=r.responseText.replace(/\r\n/g,'\n');
 if(t.split(a).length!==2){console.error('noise.js: sound.js изменился, звук удара остался прежним');on=false}
 else{
  // Прежний AudioContext ловим через его же проверку состояния и закрываем.
  const P=BaseAudioContext.prototype,D=Object.getOwnPropertyDescriptor(P,'state');let old=null;
  Object.defineProperty(P,'state',{configurable:true,get(){old=this;return'running'}});try{gameSound.start()}finally{Object.defineProperty(P,'state',D)}
  const s=new Function(t.replace(a,'return{start,frame,get audio(){return audio},get G(){return G}}\n})();')+';return gameSound')();
  const start=()=>{
   s.start();if(live||!s.audio)return;
   G=s.G;live=rig(s.audio,G.out);
   // Мотор с шинами и музыку с ветром пропускаем через свои ручки, чтобы приглушать их на время удара.
   const gate=n=>{const g=s.audio.createGain();g.channelCount=2;g.channelCountMode='explicit';n.disconnect();n.connect(g).connect(G.out);return g.gain};
   duckM=[gate(G.boom),gate(G.wallT)];duckR=[gate(G.radio),gate(G.wallP)];
   setTimeout(()=>load(s.audio),200)
  };
  const frame0=s.frame,frame=(dt,now)=>{
   const play=on&&ready&&live,h=state.hitSpeed,at=state.hitAt||0;
   if(play){
    // Удар, о котором crash.js не сказал (грузовик или crash.js ещё не подключён), озвучиваем сами.
    if(at!==lastHit&&active&&(truckMode||!linked)&&!walking)duck(live.hit({speed:h,kind:guess(),p:[state.x,.5,state.z]}));
    state.hitSpeed=0
   }
   lastHit=at;try{frame0(dt,now)}finally{if(play)state.hitSpeed=h}
   if(!live)return;
   const still=!active||editing13||notebook||shop||!jobs10.hidden;
   live.ear(play&&!still?gameMenu.motorVolume:0,!walking&&view===1&&!truckMode,indoors10());
   const d=on&&live.slow<.8?1:0;if(d!==deep){deep=d;rest(s.audio.currentTime,.25)}
  };
  if(old&&old!==s.audio)old.close();
  Object.assign(gameSound,{start,frame});start();
  addEventListener('blur',()=>live?.ear(0))
 }
}
const guess=()=>{try{const s=solidsNear(state).filter(o=>Math.hypot(o.x-state.x,o.z-state.z)<(truckMode?9:4));return!s.length?'snow':s.some(o=>o.r)?'tree':'wall'}catch{return'wall'}};
// Мотор и музыка на миг уступают удару; пока время растянуто, держатся тише.
function rest(t,tau){for(const p of duckM||[])p.setTargetAtTime(deep?.4:1,t,tau);for(const p of duckR||[])p.setTargetAtTime(deep?.5:1,t,tau)}
function duck(E=0){
 const k=ramp(E,16,62);if(!duckM||k<.04)return;const t=gameSoundTime();
 for(const [list,a] of [[duckM,.75],[duckR,.65]])for(const p of list){p.cancelScheduledValues(t);p.setTargetAtTime((deep?.45:1)*(1-a*k),t,.008)}
 rest(t+.1+.22*k,.32)
}
// На дороге накатанный снег, в стороне глубокий
let bedAt=0,bedNow='snow';
function bed(){const t=performance.now();if(t-bedAt>150){bedAt=t;try{bedNow=projectRoad(state.x,state.z).dist<5.6?'ground':'snow'}catch{}}return bedNow}
const gameSoundTime=()=>G.out.context.currentTime,can=()=>on&&ready&&live&&gameMenu.motorVolume>0&&G.out.context.state==='running';
return{
 hit(h){linked=true;if(can())duck(live.hit(h))},
 part(h){if(can())live.part(h)},
 scrape(a,kind){if(can())live.scrape(a,kind==='ground'?bed():kind)},
 rate(k){live?.rate(k)},
 get on(){return on},set on(v){on=!!v;if(!on&&live){live.hush();deep=0;rest(gameSoundTime(),.05)}},
 // Для замеров: собрать тот же звук в другом AudioContext и посмотреть, сколько голосов играет
 rig,bank,load,get voices(){return live?[...live.voices].filter(v=>!v.over).length:0},get ready(){return ready}
}
})();

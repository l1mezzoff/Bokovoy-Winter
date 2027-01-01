// Звуки улицы и машины синтезируются. Файлы есть у радио: radio-*.ogg, авторы и лицензии в MUSIC-LICENSE.txt. Удар — в noise.js.
// Файл подключён раньше game.js и пользуется его переменными, поэтому работает только после запуска игры.
// Звук из другой части игры подключается через gameSound.plug(), см. «Дополнительные источники».
'use strict';
const gameSound=(()=>{
let audio=null,G=null;
const TAU=2*Math.PI,rnd=(a=1,b=0)=>b+(a-b)*Math.random(),pick=a=>a[Math.random()*a.length|0],near=(a,b,k)=>a+(b-a)*k,lim=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));

// ---------- Моторы ----------
// Хлопки цилиндров записаны в петлю на 1800 об/мин и играют быстрее или медленнее, а резонансы выхлопа стоят на месте.
// pop — сила каждого цилиндра по порядку вспышек: у ровной шестёрки они почти равны, у оппозита две стороны звучат по-разному.
// body — резонансы [Гц, острота, дБ], cut — фильтр [холостые, прибавка от газа, прибавка от оборотов].
const KIND={
 six:{pop:[1,.93,1.03,.95,1.01,.94],skew:.006,rough:.05,sharp:.85,burst:.13,body:[[165,1,5],[430,1.3,5],[1250,1.2,2]],cut:[430,1900,2100],air:1,level:1},
 four:{pop:[1,.84,1.07,.88],skew:.012,rough:.08,sharp:.75,burst:.2,body:[[125,1.1,6],[340,1.4,6],[1050,1.3,4]],cut:[460,2100,1900],air:1.1,level:.95},
 lada:{pop:[1,.74,1.12,.8],skew:.02,rough:.14,sharp:.55,burst:.34,body:[[215,1.2,4],[640,1.6,7],[1650,1.4,5]],cut:[700,1900,1700],air:.8,level:.85},
 flat:{pop:[1,.62,.96,.66,1.03,.6],skew:.024,rough:.05,sharp:.6,burst:.16,body:[[240,1.1,4],[790,1.9,7],[2150,1.4,4]],cut:[520,2300,2900],air:1.25,level:.95},
 // Плоский V8 с двумя турбинами: восемь ровных вспышек, высокий и звонкий.
 eight:{pop:[1,.9,1.02,.86,.98,.92,1.03,.88],skew:.008,rough:.04,sharp:.6,burst:.18,body:[[190,1.1,4],[620,1.6,6],[2300,1.3,4]],cut:[520,2500,3000],air:1.3,level:.95},
 diesel:{pop:[1,.9,1.05,.92,1.02,.88],skew:.008,rough:.1,sharp:.35,burst:.95,body:[[72,1.1,6],[190,1.3,6],[1750,1.1,5]],cut:[900,900,700],air:.6,level:1.15}
};
const kindOf=i=>i===5?'eight':i===4?'flat':i===3?'lada':i===2?'four':'six';
// У дизеля стрелка та же, но сам он крутится от 600 до 2300.
const spinOf=(kind,r)=>kind==='diesel'?r<900?r*.667:Math.min(2300,600+(r-900)*.3):r;

// ---------- Заготовки ----------
const RATE=44100;
function buffer(sec,make,rate=RATE,ch=1){
 const b=audio.createBuffer(ch,Math.round(sec*rate),rate);
 for(let c=0;c<ch;c++)make(b.getChannelData(c),rate);
 return b
}
// Ставит нужную среднюю громкость или пик. У петель убирает постоянную составляющую; коротким звукам нельзя, края станут ступенькой.
function level(d,rms,peak){
 let m=0,s=0,top=0;if(!peak)for(const v of d)m+=v/d.length;
 for(let i=0;i<d.length;i++){const v=d[i]-=m;s+=v*v;top=Math.max(top,Math.abs(v))}
 const k=peak?peak/top:rms/Math.sqrt(s/d.length);for(let i=0;i<d.length;i++)d[i]*=k
}
// Плавные края, чтобы короткий звук не щёлкал.
function edges(d,rate,a=.002,b=.02){
 const n=a*rate|0,m=b*rate|0;for(let i=0;i<n;i++)d[i]*=i/n;for(let i=0;i<m;i++)d[d.length-1-i]*=i/m
}
const low=(d,rate,f)=>{const a=1-Math.exp(-TAU*f/rate);let y=0;for(let i=0;i<d.length;i++)d[i]=y+=(d[i]-y)*a};
// Крупинка: короткий затухающий призвук. Из сотен таких складывается хруст.
function grain(d,rate,at,f,len,amp){
 const n=len*7*rate|0,w=TAU*f/rate,k=Math.exp(-1/(len*rate)),a=2*k*Math.cos(w),b=-k*k,L=d.length;at=(at*rate|0)%L;
 let y=0,x=-amp*Math.sin(w)/k;
 for(let i=0;i<n;i++){d[at]+=i<9?y*i/9:y;const z=a*y+b*x;x=y;y=z;if(++at===L)at=0}
}
// Дальний звук: копии с рассеянным хвостом, как от леса и стен.
function far(d,rate,len,wet,copies=34){
 const src=d.slice(),end=Math.min(d.length,len*rate|0);
 for(let k=0;k<copies;k++){
  const t=.05+1.1*Math.random()**1.7,n=t*rate|0,a=wet*Math.exp(-t*3.4)*(Math.random()<.5?-1:1);
  for(let i=0;i<end&&i+n<d.length;i++)d[i+n]+=src[i]*a
 }
}
function pops(k){
 const cyc=2940,turns=24,n=k.pop.length;
 return buffer(cyc*turns/RATE,d=>{
  const a=k.sharp*.001*RATE,b=.0062*RATE,len=b*6|0;
  const tone=new Float32Array(len),dust=new Float32Array(len);
  for(let s=0;s<len;s++){const rise=1-Math.exp(-s/5);tone[s]=rise*(Math.exp(-s/a)-a/b*Math.exp(-s/b));dust[s]=rise*k.burst*Math.exp(-s/(.0024*RATE))}
  for(let j=0;j<turns*n;j++){
   const i=j%n,at=Math.round((j+k.skew*(i%2?n:-n)+rnd(k.rough,-k.rough)*.3)*cyc/n)+d.length,amp=k.pop[i]*(1+rnd(k.rough,-k.rough));
   for(let s=0,o=at%d.length;s<len;s++){d[o]+=amp*(tone[s]+dust[s]*rnd(1,-1));if(++o===d.length)o=0}
  }
  level(d,.22)
 })
}
function crunch(sec,parts,fa,fb,rate=RATE){
 return buffer(sec,d=>{
  for(const [from,len,count,amp] of parts)for(let i=0;i<count;i++){
   const u=(Math.random()+Math.random())/2;grain(d,rate,from+len*u,fa*(fb/fa)**Math.random(),rnd(.0022,.0007),amp*Math.random()**2.2)
  }
 },rate)
}
const make={
 white:()=>buffer(4,d=>{for(let i=0;i<d.length;i++)d[i]=rnd(1,-1)*.58}),
 // Мягкий шум для ветра. Первый проход только разгоняет фильтр, поэтому стык петли не слышен.
 soft:()=>buffer(6,d=>{
  for(let i=0;i<d.length;i++)d[i]=rnd(1,-1);
  let a=0,b=0,c=0;for(let k=0;k<2;k++)for(let i=0;i<d.length;i++){const w=d[i];a=.99*a+w*.07;b=.93*b+w*.21;c=.4*c+w*.7;if(k)d[i]=a+b+c}
  level(d,.25)
 },22050,2),
 creak:()=>{const b=crunch(2.6,Array.from({length:62},(_,i)=>[i*.042,.03,7,rnd(1,.15)]),1100,4300);level(b.getChannelData(0),.16);return b},
 spray:()=>{const b=crunch(1.7,Array.from({length:34},(_,i)=>[i*.05,.05,34,i%2?1:.5]),600,4600);level(b.getChannelData(0),.2);return b},
 snow:()=>Array.from({length:6},()=>{
  const b=crunch(.36,[[.004,.11,130,1],[.12,.16,150,rnd(.85,.5)]],900,3900),d=b.getChannelData(0);
  const puff=new Float32Array(d.length);for(let i=0;i<d.length;i++)puff[i]=rnd(1,-1)*Math.min(1,i/900)*Math.exp(-i/3100);
  low(puff,RATE,330);low(puff,RATE,330);for(let i=0;i<d.length;i++)d[i]+=puff[i]*3.4;
  edges(d,RATE);level(d,0,.5);return b}),
 floor:()=>Array.from({length:4},()=>buffer(.2,d=>{
  const f=rnd(128,96);
  for(const [at,a] of [[.002,1],[rnd(.078,.06),.38]]){grain(d,RATE,at,f,.014,a);grain(d,RATE,at,f*2.7,.007,a*.5);for(let i=0;i<9;i++)grain(d,RATE,at+rnd(.004),rnd(2600,700),.0012,a*rnd(.2))}
  edges(d,RATE);level(d,0,.4)})),
 starter:()=>buffer(.86,d=>{
  let p=0;for(let i=0;i<d.length;i++){const t=i/RATE,bite=Math.sin(TAU*9.5*t);p+=(232-24*bite)*(1-.25*Math.exp(-t/.06))/RATE;
   d[i]=((p%1)*2-1+.5*((p*3.02)%1*2-1)+rnd(.3,-.3))*(.75+.25*bite)}
  low(d,RATE,1500);low(d,RATE,2600);level(d,.16);edges(d,RATE,.02,.14)}),
 // Сброс давления: чем больше турбина, тем заметнее дробь в хвосте.
 dump:()=>[0,.45,.85].map((flap,k)=>buffer(.5+k*.13,d=>{
  let l=0,b=0;for(let i=0;i<d.length;i++){const t=i/RATE,f=2*Math.sin(Math.PI*(900+2300*Math.exp(-t/.13)-k*150)/RATE);l+=f*b;b+=f*(rnd(1,-1)-l-.55*b);
   d[i]=b*Math.exp(-t/(.12+k*.05))*(1-flap*(.5+.5*Math.sin(TAU*(27*t-9*t*t))))}
  edges(d,RATE,.008,.06);level(d,0,.6)})),
 tick:()=>buffer(.09,d=>{grain(d,RATE,.001,2900,.006,1);grain(d,RATE,.001,4700,.003,.5);edges(d,RATE,.0005);level(d,0,.3)}),
 bark:()=>buffer(1.6,(d,rate)=>{
  let p=0;const res=[[720,.9],[1450,.5]].map(([f,a])=>({c:2*Math.cos(TAU*f/rate)*.965,r:-.965*.965,a,x:0,y:0}));
  for(let i=0;i<.24*rate;i++){
   const t=i/rate;p+=(300+270*Math.sin(Math.PI*Math.min(1,t/.17))**.7)/rate;
   const s=((p%1)*2-1+rnd(.5,-.5))*Math.min(1,t/.012)*Math.exp(-((Math.max(0,t-.07)/.045)**2));
   for(const q of res){const v=s+q.c*q.x+q.r*q.y;q.y=q.x;q.x=v;d[i]+=v*q.a}
  }
  low(d,rate,1100);far(d,rate,.26,.34);edges(d,rate,.002,.2);level(d,0,.5)},16000),
 train:()=>buffer(17,(d,rate)=>{
  const T=17,swell=t=>Math.sin(Math.PI*lim(t/T))**2;
  let y=0,z=0;for(let i=0;i<d.length;i++){y+=(rnd(1,-1)-y)*.068;z+=(y-z)*.12;d[i]=z*5*swell(i/rate)}
  for(let t=1.6;t<T-1.5;t+=1.18)for(const [o,a] of [[0,1],[.12,.8],[.57,.9],[.69,.7]]){const s=swell(t+o);grain(d,rate,t+o+rnd(.012),74,.03,.5*a*s);grain(d,rate,t+o,205,.012,.24*a*s)}
  for(const [at,len] of [[3.2,2.1],[6.1,.75]])for(let i=0;i<(len+2.4)*rate;i++){
   const t=i/rate,e=Math.min(1,t/.16)*(t<len?1:Math.exp((len-t)/.5)),w=TAU*(368-9*Math.exp(-t/.09))*t;
   d[(at*rate|0)+i]+=e*.2*(Math.sin(w)+.45*Math.sin(w*1.2611+1)+.3*Math.sin(w*2.004)+.12*Math.sin(w*3.01))
  }
  low(d,rate,900);far(d,rate,T,.2,7);edges(d,rate,.3,1.4);level(d,0,.5)},8000),
};
const baked={},sound=k=>baked[k]??=make[k]();

// ---------- Схема ----------
const vol=(v,out)=>{const g=audio.createGain();g.gain.value=v;if(out)g.connect(out);return g};
const filt=(type,f,q,out,db=0)=>{const n=audio.createBiquadFilter();n.type=type;n.frequency.value=f;n.Q.value=q;n.gain.value=db;if(out)n.connect(out);return n};
// Общие входы всегда стерео: когда число каналов меняется на ходу, Chrome сбрасывает фильтры, и слышен щелчок.
const wide=n=>{n.channelCount=2;n.channelCountMode='explicit';return n};
const loop=(buf,out,rate=1)=>{const s=audio.createBufferSource();s.buffer=buf;s.loop=true;s.playbackRate.value=rate;if(out)s.connect(out);s.start(0,rnd(buf.duration));return s};
const wave=(f,harm)=>{const o=audio.createOscillator();o.setPeriodicWave(audio.createPeriodicWave(new Float32Array(harm.length+1),new Float32Array([0,...harm])));o.frequency.value=f;o.start();return o};
const curve=f=>Float32Array.from({length:2049},(_,i)=>f(i/1024-1));
// Плавно ведёт параметр к значению. Если цель почти не сменилась, ничего не делает.
const to=(p,v,tau=.05)=>{if(Math.abs(v-(p.aim??p.value))<=1e-5+Math.abs(v)*.004)return;p.aim=v;p.setTargetAtTime(v,audio.currentTime,tau)};
// Один короткий звук. Узлы освобождаются, когда он кончился.
function shot(buf,out,v,rate=1,pan=0,at=0){
 const s=audio.createBufferSource(),g=vol(v),p=audio.createStereoPanner();
 s.buffer=buf;s.playbackRate.value=rate;p.pan.value=lim(pan,-1);s.connect(g).connect(p).connect(out);
 s.onended=()=>p.disconnect();s.start(audio.currentTime+at)
}
// Петля хлопков одного мотора со своим плавным включением: при смене машины старая затихает, новая появляется.
function voice(kind,out){
 const g=vol(0,out),s=loop(sound('pops '+kind),g,.5);g.gain.setTargetAtTime(1,audio.currentTime,.03);
 return{kind,rate:s.playbackRate,end(){g.gain.setTargetAtTime(0,audio.currentTime,.03);s.onended=()=>g.disconnect();s.stop(audio.currentTime+.25)}}
}
for(const k in KIND)make['pops '+k]=()=>pops(KIND[k]);

function build(){
 const g=G={};
 // Общий выход: ограничитель, потом мягкий потолок на −1,2 дБ.
 const roof=audio.createWaveShaper();roof.curve=curve(x=>{const a=Math.abs(x),k=.55,m=.87;return Math.sign(x)*(a<k?a:k+(m-k)*Math.tanh((a-k)/(m-k)))});roof.connect(audio.destination);
 const trim=vol(.66,roof),press=audio.createDynamicsCompressor();
 press.threshold.value=-9;press.knee.value=6;press.ratio.value=14;press.attack.value=.003;press.release.value=.16;press.connect(trim);
 g.out=wide(vol(0,filt('highpass',24,.7,press)));g.out.gain.setTargetAtTime(1,audio.currentTime+.05,.12);
 const white=loop(sound('white')),soft=loop(sound('soft'));
 // Через эти две ручки дополнительный источник на время приглушает мотор с шинами и музыку с ветром. Обычно обе открыты.
 g.drive=wide(vol(1,g.out));g.around=wide(vol(1,g.out));

 // Мотор
 g.boom=filt('peaking',96,.9,g.drive,0);g.side=audio.createStereoPanner();g.side.connect(g.boom);
 g.wallM=filt('lowpass',16000,.5,g.side);g.motor=wide(vol(0,g.wallM));
 g.gate=vol(1,g.motor);g.chop=vol(0,g.gate.gain);
 const saw=audio.createOscillator();saw.type='square';saw.frequency.value=12.5;saw.start();saw.connect(filt('lowpass',70,.5,g.chop));
 g.level=vol(0,g.gate);
 const clip=audio.createWaveShaper();clip.curve=curve(x=>Math.tanh(1.9*(x+.06))-Math.tanh(.114));
 clip.connect(filt('highpass',30,.6,g.level));g.push=vol(.6,clip);
 g.body=[0,1,2].map(()=>filt('peaking',400,1,null,0));g.body[0].connect(g.body[1]).connect(g.body[2]).connect(g.push);
 g.cut=filt('lowpass',600,.6,g.body[0]);
 // Впуск: шум дышит вместе с хлопками.
 g.air=vol(0,g.gate);const breath=vol(.5,g.air);g.airF=filt('bandpass',900,.9,breath);white.connect(g.airF);g.tap=vol(1);g.tap.connect(g.cut);g.tap.connect(vol(.9,breath.gain));
 g.whistle=vol(0,g.motor);g.turbine=audio.createOscillator();g.turbine.frequency.value=3000;g.turbine.start();g.turbine.connect(g.whistle);
 g.rush=filt('bandpass',3000,9,vol(1.6,g.whistle));white.connect(g.rush);

 // Шины и снег
 g.wallT=filt('lowpass',16000,.5,g.drive);g.tyres=wide(vol(0,g.wallT));
 const layer=(src,type,f,q)=>{const v=vol(0,g.tyres),b=filt(type,f,q,v);src.connect(b);return{v:v.gain,f:b.frequency}};
 g.roll=layer(soft,'lowpass',260,.6);g.slide=layer(white,'bandpass',900,.75);
 g.creakS=loop(sound('creak'));g.creak=layer(g.creakS,'highpass',500,.6);
 g.sprayS=loop(sound('spray'));g.spray=layer(g.sprayS,'bandpass',1500,.6);

 // Место
 g.wallP=filt('lowpass',16000,.5,g.around);g.place=wide(vol(0,g.wallP));g.close=wide(vol(0,g.out));
 const wind=(type,f,q,src=soft)=>{const v=vol(0,g.place),b=filt(type,f,q,v);src.connect(b);return{v:v.gain,f:b.frequency}};
 g.gustLow=wind('bandpass',140,.5);g.gust=wind('bandpass',480,.7);g.howl=wind('bandpass',900,9);g.crowns=wind('bandpass',800,.45);g.sift=wind('bandpass',4300,.8,white);
 const mains=wave(100,[1,.55,.42,.3,.34,.16,.2,.1,.12,.06,.08]),buzz=filt('highpass',170,.6);mains.connect(buzz);
 g.lampOut=vol(0,g.place);buzz.connect(g.lampOut);g.lampIn=vol(0,g.close);buzz.connect(g.lampIn);
 g.town=vol(0,g.place);wave(50,[1,.8,.25,.35,.1,.12]).connect(filt('lowpass',190,.5,g.town));

 // Радио
 g.radio=vol(0,g.around);g.speaker=filt('lowpass',14000,.6,g.radio);
 audio.createMediaElementSource(player).connect(g.speaker);

 // Чужие машины
 g.others=vol(0,g.out);
 g.cars=[0,1].map(()=>{const p=audio.createStereoPanner(),v=vol(0,p),f=filt('lowpass',900,.6,v);p.connect(vol(1,g.others));const h=vol(0,f);white.connect(filt('bandpass',1300,.6,h));return{p:p.pan,v:v.gain,f,h:h.gain,who:null,voice:null}})
}

// ---------- Дополнительные источники ----------
// Другая часть игры добавляет свой звук, не меняя этот файл:
//   const my=gameSound.plug((audio,out,under)=>{…создать узлы и подключить их к out…});
//   my.volume=.5;my.frame=({cabin,indoor,still})=>{…};
// Функция вызывается один раз, когда игрок включит звук: раньше браузер не даёт. out — стерео, дальше общий ограничитель.
// volume — своя громкость, 1 — обычная. Она умножается на «Звук машины» из «Настроек». В меню и за ноутбуком источник молчит.
// frame, если задан, зовётся каждый кадр: cabin — игрок в салоне, indoor — в магазине, still — игра на паузе или в меню.
// under — {motor, music}: параметры громкости мотора и музыки, 1 — обычная. Кто приглушил, тот и возвращает.
const plugs=[];
function wire(p){p.out=wide(vol(0,G.out));p.build(audio,p.out,{motor:G.drive.gain,music:G.around.gain})}
function plug(build){const p={build,own:{volume:1}};plugs.push(p);if(audio)wire(p);return p.own}

// ---------- Радио: бразильский фонк и качающие биты вперемешку, без повторов, пока не сыграют все ----------
const SONGS=['phonk-time','re-adjustment','brazilian-phonk','montagem','phonk-execution','aggressive','badly','drift-rush','drift-phonk','phonk-night'];
// Yasuha — Flyday Chinatown (1981). Все права на запись принадлежат правообладателям.
const premium='flyday-chinatown',price=50000;
let available=false;
const unlocked=()=>available&&save.flydayOwned===true;
const playlist=()=>unlocked()?[...SONGS,premium]:SONGS;
const player=new Audio();player.preload='auto';
let queue=[],song='',broken=0,quiet=0,wanted=false;
// Магнитола со встроенным плейлистом.
const titles=['Phonk Time','Re Adjustment','Brazilian Phonk','Montagem','Phonk Execution','Aggressive','Badly','Drift Rush','Drift Phonk','Phonk Night'];
const deck=document.createElement('section');
deck.id='deck58';deck.hidden=true;
deck.innerHTML=`
 <button data-act="panel" class="fm58" aria-expanded="false"><span>♫ &nbsp; РАДИО</span><strong>Выкл.</strong><kbd>Ё</kbd></button>
 <div class="tuner58" hidden>
  <header><b>БОКОВОЙ &nbsp; / &nbsp; FM</b><button data-act="panel" aria-label="Закрыть">×</button></header>
  <div class="bar58"><button data-act="power"></button><button data-act="prev" aria-label="Предыдущий трек">◀</button><button data-act="next" aria-label="Следующий трек">▶</button></div>
  <div class="list58"></div>
  <small role="status"></small>
 </div>`;
document.body.appendChild(deck);
const el=s=>deck.querySelector(s),tuner=el('.tuner58'),listing=el('.list58');
let problem='',lastDisplay='';
function trackName(id){return id===premium?'Flyday Chinatown':titles[SONGS.indexOf(id)]}
function buildList(){
 listing.replaceChildren();
 const special=document.createElement('button');
 special.dataset.track=premium;special.title='Yasuha — Flyday Chinatown';
 special.style.cssText='color:#ffb564;white-space:normal;text-align:left;border-bottom:1px solid #49515c';
 if(available)listing.appendChild(special);
 for(const [i,id] of SONGS.entries()){
  const b=document.createElement('button');b.dataset.track=id;
  b.textContent=String(i+1).padStart(2,'0')+'    '+trackName(id);
  listing.appendChild(b)
 }
}
buildList();
// Предложение появляется только после успешной проверки файла в этой установке.
const probe=new Audio();
probe.preload='auto';
probe.oncanplay=()=>{
 if(!Number.isFinite(probe.duration)||probe.duration<=0)return;
 probe.oncanplay=null;available=true;lastDisplay='';buildList();
 probe.removeAttribute('src');probe.load()
};
probe.src='radio-'+premium+'.ogg';
let confirmUntil=0;
function buySong(){
 const say=msg=>{problem=msg;refreshDeck()};
 if(night44)return say('Сначала заверши Тихий рейс');
 if(!Number.isFinite(save.cash)||save.cash<price)return say('Для покупки нужно 50 000 ₽');
 if(performance.now()>=confirmUntil){
  confirmUntil=performance.now()+6000;
  return say('Нажми ещё раз для покупки за 50 000 ₽')
 }
 confirmUntil=0;
 save.cash-=price;save.flydayOwned=true;
 if(!persist()){
  save.cash+=price;delete save.flydayOwned;
  return say('Ошибка сохранения. Деньги не списаны')
 }
 queue=[];lastUI=0;return true
}
// Магнитолу можно показать: игрок за рулём, интерфейс не скрыт и ничего не открыто поверх езды.
const canShow=()=>active&&project&&!walking&&!truckMode&&!shop&&!notebook&&!editing13&&jobs10.hidden&&lighting.hidden&&!clean&&!held.KeyX;
function refreshDeck(){
 if(!canShow()||view!==1&&tuner.hidden){confirmUntil=0;if(!deck.hidden){deck.hidden=true;tuner.hidden=true;lastDisplay=''}return}
 if(deck.hidden)deck.hidden=false;
 if(confirmUntil&&performance.now()>=confirmUntil){confirmUntil=0;problem=''}
 const on=gameMenu.radio,msg=problem||(broken>=playlist().length?'Не удалось воспроизвести радио':gameMenu.placeVolume===0?'Прибавь «Звук улицы» в настройках':'[ и ] переключают треки');
 const tag=[on,song,tuner.hidden,msg,unlocked(),confirmUntil].join('|');
 if(lastDisplay===tag)return;
 lastDisplay=tag;
 if(available)listing.children[0].textContent=unlocked()?'★   Flyday Chinatown':confirmUntil?'Купить за 50 000 ₽?':'Flyday Chinatown · 50 000 ₽';
 el('.fm58').setAttribute('aria-expanded',String(!tuner.hidden));
 el('strong').textContent=on?(trackName(song)||'Выбери трек'):'Выкл.';
 el('[data-act=power]').textContent=on?'Выключить':'Включить';
 deck.classList.toggle('on58',on);
 for(const b of listing.children)b.setAttribute('aria-pressed',String(song===b.dataset.track&&on));
 el('small').textContent=msg
}
function tune(id){
 song=id;queue=queue.filter(x=>x!==id);
 player.src='radio-'+id+'.ogg';
 lastDisplay=''
}
function deckKey(cmd){
 if(!active||!project||walking||truckMode||editing13||shop||notebook||!jobs10.hidden)return;
 if(cmd===premium&&!available)return;
 if(cmd!==premium){confirmUntil=0;problem=''}
 if(cmd===premium&&!unlocked()&&!buySong())return;
 if(cmd==='panel'){
  if(!canShow())return;
  tuner.hidden=!tuner.hidden;drag=false;document.exitPointerLock?.();
  el('.fm58').setAttribute('aria-expanded',String(!tuner.hidden));
 }else{
  start();broken=0;problem='';
  if(cmd==='power'){
   gameMenu.radio=!gameMenu.radio;
   if(!gameMenu.radio)player.pause()
  }else{
   const ids=playlist(),idx=ids.indexOf(song);
   if(cmd==='prev'||cmd==='next')cmd=ids[(idx<0?(cmd==='next'?0:ids.length-1):(idx+(cmd==='next'?1:-1)+ids.length)%ids.length)];
   if(!ids.includes(cmd))return;
   gameMenu.radio=true;tune(cmd)
  }
  if(gameMenu.radio)radio(true,0)
 }
 refreshDeck()
}
deck.onclick=e=>{const b=e.target.closest('button');if(b){b.blur();deckKey(b.dataset.track||b.dataset.act)}};
function next(){
 if(!queue.length){
  queue=playlist().map(name=>[Math.random(),name]).sort((a,b)=>a[0]-b[0]).map(e=>e[1]);
  if(queue.at(-1)===song)queue.unshift(queue.pop())
 }
 tune(queue.pop())
}
player.onended=next;
player.onplaying=()=>{broken=0};
// Файл не открылся: берём следующий. Если не открылся ни один, радио молчит, пока его не включат заново. Настройку игрока не трогаем.
player.onerror=()=>{
 if(song===premium){
  available=false;queue=[];buildList();lastDisplay='';
  problem='Запись недоступна на этом компьютере'
 }
 if(++broken<playlist().length)next()
};
function radio(on,dt){
 if(on&&!wanted)broken=0;
 wanted=on;
 if(on){
  quiet=0;if(broken>=playlist().length)return;
  if(!song||player.error)next();
  if(player.paused)player.play().catch(()=>{})
 }else if(!player.paused&&(quiet+=dt)>.6)player.pause()
}

// ---------- Кадр ----------
let engine=null,revs=0,load=0,boost=0,gasTop=0,flare=0,wasOn=false,wasCrank=0,lastDump=0,calm=0,heat=0,ping=0,pace=0,lastStep=0,foot2=1;
let barkIn=rnd(24,9),trainIn=rnd(150,70),nextLook=0;
const trail=new WeakMap();
// Обороты чужой машины по скорости, как у автомата.
const guess=v=>900+v*[485,264,180,136,110][Math.min(4,v/12|0)];

function frame(dt,now){
 refreshDeck();
 if(!audio||audio.state==='suspended')return;
 const g=G,s=state,busy=editing13||notebook||shop||!jobs10.hidden,still=!active||busy;
 const shopIn=active&&indoors10(),me=walking?walk:s,bay=isShopPoint(me.x,me.z),cabin=cab05();
 const placeV=gameMenu.placeVolume,motorV=gameMenu.motorVolume,m=cam.matrixWorld.elements,ear=walking?walk:cam.position;
 const panTo=(x,z)=>{const dx=x-ear.x,dz=z-ear.z,d=Math.hypot(dx,dz);return d<.3?0:lim((dx*m[0]+dz*m[2])/d,-1)*Math.min(.85,d/6)};

 // Мотор. Пешком слышен мотор стоящей машины.
 const kind=saltRun?kindOf(3):truckMode?'diesel':kindOf(save.index),k=KIND[kind],away=walking?Math.hypot(walk.x-s.x,walk.z-s.z):0;
 if(engine?.kind!==kind){engine?.end();engine=voice(kind,g.tap);k.body.forEach(([f,q,db],i)=>{const b=g.body[i];to(b.frequency,f,.03);to(b.Q,q,.03);to(b.gain,db,.03)})}
 const gas=still||walking||!motor?0:s.gas??+(held.KeyW||held.ArrowUp||0),crank=cranking>0;
 if(crank&&!wasCrank&&!still)shot(sound('starter'),g.motor,.42);
 if(motor&&!wasOn&&wasCrank)flare=1;
 wasCrank=crank;wasOn=motor;flare*=Math.exp(-dt*2.8);
 revs=near(revs,crank?235+45*Math.sin(now*.06):motor?(walking?900:Math.max(700,rpm))*(1+.012*Math.sin(now*.0031)*Math.sin(now*.0077))+1100*flare:0,1-Math.exp(-dt*(motor?26:crank?14:4.5)));
 load=near(load,gas**.7,1-Math.exp(-dt*11));
 const n=lim((revs-900)/6900),fall=1/(1+(away/3.4)**1.7),spin=spinOf(kind,revs);
 const loud=(motor?.32+.1*n+.24*load*(.4+.6*n):crank?.2:0)*k.level;
 to(g.motor.gain,still?0:.7*motorV*fall*(shopIn?.35:1)*(cabin?.52:1),.06);
 to(g.wallM.frequency,shopIn?320:cabin?480+420*load:15500/(1+away/6),.09);to(g.boom.gain,cabin?6:0,.12);to(g.side.pan,walking?panTo(s.x,s.z):0,.06);
 to(engine.rate,Math.max(.06,spin/1800),.022);to(g.level.gain,.38*loud,motor?.05:.13);
 to(g.cut.frequency,k.cut[0]+k.cut[1]*load+k.cut[2]*n,.05);to(g.push.gain,.55+.75*load,.05);
 to(g.airF.frequency,420+revs*.2+500*load,.05);to(g.air.gain,motor?k.air*.2*(.05+load)*(.12+n)**1.2:0,.05);
 const top=typeof rideCar==='function'?rideCar().limit:7700;to(g.chop.gain,kind!=='diesel'&&!walking&&revs>top-170&&load>.4?.4:0,.012);
 // Турбина раскручивается с опозданием. Газ бросили — лишнее давление уходит со свистом.
 const size=saltRun?saltSpec.turbo:truckMode?3:cfg().turbo|0,want=size?lim(load*1.5)*lim((revs-2300)/2900):0;
 boost=near(boost,want,1-Math.exp(-dt*(want>boost?3.6-.75*size:2.4)));gasTop=Math.max(gas,gasTop-dt*3.5);
 to(g.turbine.frequency,2500+4600*boost-350*size,.06);to(g.rush.frequency,2500+4600*boost-350*size,.06);to(g.whistle.gain,size?boost**1.5*(.004+.004*size):0,.06);
 if(size&&gasTop-gas>.35&&!(held.KeyW||held.ArrowUp)&&boost>.3&&now-lastDump>450){lastDump=now;shot(sound('dump')[size-1],g.motor,(.07+.05*size)*boost,rnd(1.06,.95));boost*=.35;gasTop=gas}

 // Шины и снег. Качение, скольжение вбок и пробуксовка звучат отдельно.
 const v=Math.abs(s.v),slip=Math.abs(s.side),ride=!still&&!walking,wR=s.wR??s.v,wF=s.wF??s.v;
 // Повёрнутые передние колёса и без пробуксовки крутятся медленнее машины, поэтому у них свой порог.
 const back=Math.abs(wR-s.v),front=Math.max(Math.abs(wF)-v,v*.55-Math.abs(wF),0),wheel=back>=front?wR:wF,skid=Math.max(back,front),locked=Math.abs(wheel)<v,fresh=typeof snowFresh==='number'?lim(snowFresh):.5,snow=bay?0:1;
 to(g.tyres.gain,ride?motorV*(cabin?.75:1):0,.06);to(g.wallT.frequency,cabin?820:16000,.12);
 to(g.roll.v,.26*lim(v/26)**.9*(.6+.4*snow),.08);to(g.roll.f,170+17*v,.1);
 const side=lim((slip-.5)/9);to(g.slide.v,snow*.1*side**.8,.05);to(g.slide.f,620+210*slip-240*fresh,.05);
 const churn=skid/(skid+2.5);to(g.spray.v,snow*(skid>.4?(locked?.17:.2)*churn:0),.05);to(g.spray.f,locked?620+30*v:1100+130*Math.min(18,skid),.05);to(g.sprayS.playbackRate,locked?.55+.02*v:lim(.6+Math.abs(wheel)*.045,.6,1.7),.06);
 to(g.creak.v,snow*.1*lim(v/.9)*lim((11-v)/8)*(1-.55*fresh),.09);to(g.creakS.playbackRate,.62+.075*Math.min(v,11),.1);

 for(const p of plugs){to(p.out.gain,still?0:motorV*p.own.volume,.06);p.own.frame?.({cabin,indoor:shopIn,still})}

 // Место. Когда мотор молчит, мир проступает через пару секунд.
 const noise=still?0:lim(loud*fall*1.6+v*.03);calm=near(calm,1-noise,1-Math.exp(-dt*(1-noise>calm?.75:3)));
 const wx=weather.wind.x,wz=weather.wind.z,t=now/1000,puff=.5+.24*Math.sin(t*.37)+.16*Math.sin(t*.83+1.3)+.1*Math.sin(t*1.9+4),w=Math.hypot(wx,wz)*(.5+puff),wood=lim((-me.z-150)/60);
 to(g.place.gain,placeV*(.62+.55*calm)*(still?.6:1)*(shopIn?.24:cabin?.36:bay?.5:1),.2);to(g.wallP.frequency,shopIn?300:cabin?430:bay?950:16000,.16);to(g.close.gain,placeV,.1);
 if(now>nextLook){
  nextLook=now+90;
  const f=(w/10)**1.4;
  to(g.gustLow.v,.03+.24*f,.5);to(g.gust.v,.028+.24*f*(1-.3*wood),.45);to(g.gust.f,360+42*w+130*puff,.5);
  to(g.howl.v,.2*lim((w-3.5)/9)**1.4,.5);to(g.howl.f,560+58*w+190*Math.sin(t*.61),.6);
  to(g.crowns.v,wood*(.04+.16*f),.6);to(g.crowns.f,520+50*w+180*puff,.6);to(g.sift.v,.04*weather.drift*(.35+.65*puff)*lim(w/6),.4);
  let d=bay?0:Math.hypot(me.x+2,me.z-23);for(const b of stores10)d=Math.min(d,Math.hypot(me.x-b.x,me.z-b.front));
  to(g.lampOut.gain,shopIn||bay?0:.017/(1+(d/5)**2),.3);to(g.lampIn.gain,shopIn?.013:bay?.009:0,.3);to(g.town.gain,.011*(1-wood),.8)
 }
 if(!still){
  if((barkIn-=dt)<0){
   barkIn=rnd(75,22);const p=rnd(.8,-.8),r=rnd(1.12,.82),a=rnd(.16,.07)*(1-.75*wood)*lim(1.5-w/8,.15,1);let at=0;
   for(let i=2+Math.random()*4|0;i>0;i--){shot(sound('bark'),g.place,a*rnd(1,.7),r*rnd(1.03,.97),p,at);at+=rnd(.95,.3)}
  }
  if((trainIn-=dt)<0){trainIn=rnd(420,190);shot(sound('train'),g.place,rnd(.2,.12)*lim(1.5-w/9,.2,1),rnd(1.03,.97),rnd(.6,-.6))}
  // Остывающий выхлоп потрескивает.
  heat=near(heat,motor?1:0,1-Math.exp(-dt/(motor?25:18)));
  if(!motor&&heat>.12&&(ping-=dt)<0){ping=rnd(1.5,.25)/heat;shot(sound('tick'),g.close,.09*heat*rnd(1,.3)*(cabin?.5:1)/(1+away*.5),rnd(1.25,.7),walking?panTo(s.x,s.z):0)}
 }
 // Шаги: по снегу хрустят, в гараже и магазине стучат. В виде от третьего лица попадают в ноги.
 if(!still&&walking){
  pace+=dt*speed13*(held.ShiftLeft?13:9);const step=Math.floor((follow13?phase13:pace)/Math.PI+.5);
  if(step!==lastStep){
   lastStep=step;foot2=-foot2;const hard=shopIn||bay;
   if(speed13>.35)shot(pick(sound(hard?'floor':'snow')),g.close,(hard?.36:.2)*rnd(1,.75)*(held.ShiftLeft?1.25:1),rnd(1.09,.92),foot2*.1)
  }
 }

 // Радио
 const play=gameMenu.radio&&!still&&project&&!truckMode&&(!walking||motor);
 // В салоне музыка звучит целиком. Снаружи она тише и глуше, и чем дальше от машины, тем сильнее: с внешней камеры ещё слышна мелодия, пешком только бас.
 const off=walking?away:Math.hypot(ear.x-s.x,ear.y,ear.z-s.z);
 to(g.radio.gain,play?placeV*(cabin?.45:walking?.3/(1+(off/2.5)**2)*(shopIn?0:1):.3/(1+(off/14)**2)):0,.12);
 to(g.speaker.frequency,cabin?14000:walking?420/(1+off/12):8000/(1+off),.12);
 radio(play,dt);

 // Чужие машины: слышны две ближайшие.
 to(g.others.gain,still?0:motorV*(cabin?.45:shopIn?.3:1),.08);
 if(guests.size||g.cars.some(c=>c.who)){
  const list=[];
  for(const p of guests.values()){
   let q=trail.get(p);if(!q)trail.set(p,q={x:p.x,z:p.z,v:0});
   q.v=near(q.v,Math.min(60,Math.hypot(p.x-q.x,p.z-q.z)/Math.max(dt,.004)),1-Math.exp(-dt*5));q.x=p.x;q.z=p.z;
   const d=Math.hypot(p.x-ear.x,p.z-ear.z);if(d<95)list.push({p,d,v:q.v})
  }
  list.sort((a,b)=>a.d-b.d);list.length=Math.min(list.length,economy?1:2);
  for(const c of g.cars)if(c.who&&!list.some(e=>e.p===c.who)){c.who=null;to(c.v,0,.08);c.voice.end();c.voice=null}
  for(const e of list){
   const type=kindOf(e.p.i??parseInt(e.p.key)),c=g.cars.find(c=>c.who===e.p)||g.cars.find(c=>!c.who);if(!c)continue;
   if(c.who!==e.p||c.voice.kind!==type){c.voice?.end();c.voice=voice(type,c.f);c.who=e.p}
   const r=guess(e.v),a=1/(1+(e.d/6)**1.6);
   to(c.voice.rate,spinOf(type,r)/1800,.09);to(c.v,a*(.15+.17*lim(r/7800))*lim((95-e.d)/20),.09);to(c.f.frequency,(700+r*.3)/(1+e.d/55),.1);to(c.h,.2*lim(e.v/20),.1);to(c.p,panTo(e.p.x,e.p.z),.08)
  }
 }
}
// Вызывается только из действий игрока: без них браузер не даёт включить звук.
function start(){
 if(audio){wakeSound();return}
 audio=new AudioContext();build();plugs.forEach(wire);wakeSound();
 // Остальные заготовки делаются по одной между кадрами.
 const later=['snow','floor','starter','dump','tick','bark','train','pops four','pops flat','pops lada','pops six','pops diesel'],next=()=>{const k=later.shift();if(k){sound(k);setTimeout(next,60)}};setTimeout(next,300)
}
// Свёрнутое окно не рисует кадры, поэтому звук глушим сами.
function wakeSound(){
 if(!audio||document.hidden)return;
 if(audio.state==='suspended'||audio.state==='interrupted')audio.resume().catch(()=>{});
 if(G.out.gain.aim===0)to(G.out.gain,1,.05)
}
document.addEventListener('visibilitychange',()=>{
 if(!document.hidden){wakeSound();return}
 if(audio)to(G.out.gain,0,.05);
 player.pause()
});
addEventListener('focus',wakeSound);
addEventListener('pageshow',wakeSound);
addEventListener('pointerdown',wakeSound,true);
addEventListener('keydown',wakeSound,true);
addEventListener('blur',()=>{if(audio)for(const b of [G.motor,G.tyres,G.radio,G.others,...plugs.map(p=>p.out)])to(b.gain,0,.05);player.pause()});
// Короткая проба в меню. Основной канал мотора на паузе отключён.
let previewUntil=0;
function testMotor(button){
 if(performance.now()<previewUntil)return;
 previewUntil=performance.now()+2400;
 const level=gameMenu.motorVolume;
 button.textContent=level?'Стартер и мотор…':'Мотор на нуле';
 setTimeout(()=>button.textContent='Проверить звук',2400);
 if(!level)return;
 try{
  start();
  const bus=vol(.65*level,G.wallM),now=audio.currentTime;
  shot(sound('starter'),bus,.42);
  const src=audio.createBufferSource(),env=vol(0,bus);
  src.buffer=sound('pops '+kindOf(save.index));src.loop=true;
  src.playbackRate.setValueAtTime(.65,now+.65);src.playbackRate.linearRampToValueAtTime(1.45,now+1.6);
  env.gain.setTargetAtTime(.42,now+.65,.08);env.gain.setTargetAtTime(0,now+1.8,.08);
  src.connect(env);src.onended=()=>bus.disconnect();src.start(now+.65);src.stop(now+2.35);
  setTimeout(()=>{if(audio.state!=='running')button.textContent='Звук приостановлен'},350)
 }catch{button.textContent='Ошибка запуска звука'}
}
return{start,frame,plug,testMotor,deckKey,get panelOpen(){return !deck.hidden&&!tuner.hidden}}
})();

// Меню «Указатель»: дорожный щит на двух стойках в ночном гараже. Открывается при запуске и по Esc.
// Файл подключён раньше game.js. Он пользуется переменными игры, поэтому работает только после gameMenu.start().
'use strict';
const gameMenu=(()=>{
// Число из localStorage в границах или запасное значение.
const stored=(key,def,a,b)=>{try{const v=localStorage[key];return v===undefined||!Number.isFinite(+v)?def:Math.max(a,Math.min(b,+v))}catch{return def}};
const keep=(key,v)=>{try{localStorage[key]=v}catch{}};
// Громкость в процентах. Анимации по умолчанию следуют настройке Windows.
const own={motor:stored('bokMotor',100,0,100),ui:stored('bokUi',70,0,100),motion:!!stored('bokMotion',matchMedia('(prefers-reduced-motion: reduce)').matches?0:1,0,1)};

// ---------- Иконки: сплошная заливка, сетка 24×24, наклон задаёт CSS ----------
const cog=(()=>{let p='';for(let i=0;i<8;i++)for(const [da,r] of [[-.27,7.6],[-.17,10.6],[.17,10.6],[.27,7.6]]){const a=i*Math.PI/4+da;p+=(p?'L':'M')+(12+r*Math.cos(a)).toFixed(2)+' '+(12+r*Math.sin(a)).toFixed(2)}return p+'ZM12 8.4a3.6 3.6 0 1 0 0 7.2a3.6 3.6 0 1 0 0-7.2Z'})();
const ICON={
 go:'M2.5 4h6.2l6 8-6 8H2.5l6-8ZM11.8 4H16l6 8-6 8h-4.2l6-8Z',
 crew:'M8.5 3.2a4 4 0 1 1 0 8 4 4 0 0 1 0-8ZM1.500 20.500c0-5 2.800-7.800 7-7.800s7 2.800 7 7.800ZM16.600 4.600a3.400 3.400 0 1 1-1 6.600 6 6 0 0 0 1-6.600ZM17.600 20.500c0-3.400-1-5.900-2.800-7.600 4.600-.8 7.700 2 7.700 7.600Z',
 tune:'M8 1.500h8V5H8ZM5.500 8.400 18.500 6v2.900L5.500 11.300ZM5.500 12.700l13-2.400v2.900l-13 2.400ZM5.500 17l13-2.400v2.900L5.500 19.900ZM8 20h8v2.700H8Z',
 cog,
 exit:'M3 2.500h11.500v5h-3V5.500H6v13h5.500v-2h3v5H3ZM10 10.300h6V6.500L22.500 12 16 17.500v-3.800h-6Z',
 back:'M10.500 4v5H22v6H10.500v5L2 12Z',
 lamp:'M11 4C5 4 2 7.500 2 12s3 8 9 8c1.600-2.200 2.400-4.900 2.400-8S12.600 6.200 11 4ZM15.500 5.400 22 4v2.600l-6 1.200ZM16.400 10.800H22v2.500h-5.600ZM16 16.300l6 1.200V20l-6.500-1.300Z'
};
const ic=n=>'<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="'+ICON[n]+'"/></svg>';
const SNOW='<svg class="snow" viewBox="0 0 400 26" preserveAspectRatio="none" aria-hidden="true"><path d="M0 26C2 12 20 8 44 11 66 2 98 3 124 9c26-8 58-8 84-1 30-8 66-6 92 2 26-7 60-5 78 2 14 0 21 6 22 14-30-5-52 1-78-3-30 5-58-3-90 1-34 4-60-4-96 0-40 4-78-4-136 2Z"/></svg>';

// ---------- Пункты ----------
const carName=()=>models[save.index].replace(' • ',' ');
const place=()=>inBay()?'гараж':state.z<-176?'лесное кольцо':'Берёзовка';
const ITEMS=[
 {id:'go',name:'Продолжить',meta:place},
 {id:'crew',name:'Друзья',meta:()=>room?'комната '+room:'до 8 машин'},
 {id:'tune',name:'Регулировка',meta:carName},
 {id:'cog',name:'Настройки',meta:()=>'звук, мышь, графика'},
 {id:'exit',name:'Выход',meta:()=>''}
];
const KEYS=[['W A S D','ехать, идти'],['Shift','бег, сцепление'],['Пробел','ручник'],['E','взять, поставить, войти'],['Q','вернуть на место'],['F','сесть, выйти'],['I','завести, заглушить'],['M','автомат, механика'],['Q  E','передача ниже, выше'],['1–5  0  6','передачи, нейтраль, задняя'],['C','камера'],['X','посмотреть назад'],['Y','колёса прямо'],['Z','сиденье, педали'],['ЛКМ','осмотреться'],['L','фары'],['U','подсветка днища'],['K','свет машины'],['P','дворники'],['V','капот'],['R','вернуться на дорогу'],['B','кольцо или посёлок'],['H','в гараж, регулировка'],['Tab','другой бокс'],['N','ноутбук'],['G','журнал сборки'],['T','подсказки сборки'],['J','работа'],['O','персонаж'],['F1','скрыть интерфейс'],['F2','графика'],['F3','счётчик кадров'],['F11','полный экран']];

// ---------- Поля разделов: откуда берётся значение и что делает новое ----------
const param=(k,shape)=>({get:()=>cfg()[k],set:v=>{cfg()[k]=v;if(shape)rebuild();else persist()}});
const FIELD={
 lower:param('lower',true),grip:param('grip'),gear:param('gear'),right:param('right',true),kit:param('kit',true),
 motor:{get:()=>own.motor,set:v=>keep('bokMotor',own.motor=v)},
 ui:{get:()=>own.ui,set:v=>keep('bokUi',own.ui=v)},
 mouse:{get:()=>mouseSense,set:v=>keep('bokMouse',mouseSense=v)},
 grab:{get:()=>grab40,set:v=>{grab40=v;keep('bokGrab',v?'1':'0')}},
 eco:{get:()=>economy,set:v=>setEconomy(v)},
 motion:{get:()=>own.motion,set:v=>{own.motion=v;keep('bokMotion',v?'1':'0');still()}}
};
const still=()=>document.body.classList.toggle('still',!own.motion);
const fill=(v,a,b)=>'--p:'+100*(v-a)/(b-a)+'%';
const slider=(k,name,min,max,step,unit='')=>{const v=FIELD[k].get();return '<label class="row"><span>'+name+'</span><input data-c data-k="'+k+'" data-u="'+unit+'" type="range" min="'+min+'" max="'+max+'" step="'+step+'" value="'+v+'" style="'+fill(v,min,max)+'"><output>'+v+unit+'</output></label>'};
const choice=(k,name,no,yes,title='')=>'<button class="row pick" data-c data-k="'+k+'" data-no="'+no+'" data-yes="'+yes+'" title="'+title+'"><span>'+name+'</span><b>'+(FIELD[k].get()?yes:no)+'</b></button>';
const PANEL={
 crew:()=>peer?'<p>'+(host?'Назови этот код друзьям и не выходи из игры до конца заезда.':'Ты в комнате друга. Нажми «Продолжить» и садись за руль.')+'</p><div class="code">'+room+'</div><button class="wide" data-c data-do="leave">Выйти из комнаты</button>'
  :'<p>Один создаёт комнату и называет код. Остальные вводят его здесь.</p><button class="wide hot" data-c data-do="host">Создать комнату</button><div class="join"><input data-c id="code" type="text" maxlength="8" spellcheck="false" autocomplete="off" placeholder="Код из 8 символов" aria-label="Код комнаты"><button data-c data-do="join">Войти</button></div><p class="fine">Для связи нужен интернет: PeerJS Cloud и WebRTC. Участникам может быть виден твой IP-адрес, поэтому давай код только знакомым.</p>',
 tune:()=>slider('lower','Посадка',0,10,1,' см')+slider('grip','Зацеп',15,95,1,'%')+slider('gear','Главная пара',3.2,4.8,.1)+choice('right','Руль','Слева','Справа')+choice('kit','Обвес','Снят','Стоит')+'<div class="two"><button data-c data-do="drift">Для дрифта</button><button data-c data-do="stock">Как с завода</button></div><button class="wide" data-c data-do="light">'+ic('lamp')+'Свет машины</button>',
 cog:()=>slider('motor','Звук мотора',0,100,5,'%')+slider('ui','Звук интерфейса',0,100,5,'%')+slider('mouse','Мышь',20,200,10,'%')+choice('grab','Захват мыши','Выключен','Включён','Если выключен, осматривайся с зажатой кнопкой')+choice('eco','Графика','Красиво','Быстро')+choice('motion','Анимации','Выключены','Включены')+'<button class="wide" data-c data-do="keys">Клавиши</button>',
 keys:()=>'<dl>'+KEYS.map(([k,t])=>'<div><dt>'+k+'</dt><dd>'+t+'</dd></div>').join('')+'</dl>'
};
const TITLE={crew:'Друзья',tune:'Регулировка',cog:'Настройки',keys:'Клавиши'},PARENT={keys:'cog'};

// ---------- Отрисовка ----------
let root=null,sel=0,open='',inRoom=false;
const shown=()=>!$('menu').hidden;
const plate=()=>'<div class="plate"><div><b>'+carName()+'</b><span>'+(project?hp(save.index,cfg())+' л.с.':'собрано '+countDone()+' из '+parts.length)+'</span></div><small>'+rub05(save.cash)+' · рекорд '+save.best+' · доставок '+(save.jobs||0)+'</small></div>';
function draw(intro){
 inRoom=!!peer;
 root.innerHTML='<div class="post '+open+'"><div class="legs"></div><div class="name"><h1>БОКОВОЙ<i>.</i></h1></div><div class="shield">'+SNOW+(open
  ?'<div class="panelbox"><header><button class="back" data-do="back" aria-label="Назад">'+ic('back')+'</button><h2>'+TITLE[open]+'</h2></header><div class="body">'+PANEL[open]()+'</div>'+(open==='crew'?'<p class="said" role="status"></p>':'')+'</div>'
  :'<nav>'+ITEMS.map((it,i)=>'<button class="it '+it.id+(i===sel?' sel':'')+'" data-i="'+i+'"'+(i?'':' id="start"')+'>'+ic(it.id)+'<span>'+it.name+'</span><small>'+it.meta()+'</small></button>').join('')+'</nav>')
  +'</div><span class="stick s1" lang="ja" aria-hidden="true">ドリフト</span><span class="stick s2" lang="ja" aria-hidden="true">峠</span></div>'+plate();
 root.classList.toggle('intro',!!intro);
 if(open==='crew')say(netStatus);
 root.querySelector(open?'[data-c]':'.it.sel')?.focus({preventScroll:true})
}
function say(s){const el=root.querySelector('.said');if(el)el.textContent=s}

// ---------- Звук ----------
let ac=null;
function sound(kind){
 if(!own.ui)return;
 try{
  ac??=new AudioContext();if(ac.state==='suspended')ac.resume();
  const t=ac.currentTime,tone=(type,f0,f1,at,len,vol)=>{const o=ac.createOscillator(),g=ac.createGain();o.type=type;o.frequency.setValueAtTime(f0,t+at);o.frequency.exponentialRampToValueAtTime(f1,t+at+len);g.gain.setValueAtTime(vol*own.ui/70,t+at);g.gain.exponentialRampToValueAtTime(.0001,t+at+len);o.connect(g).connect(ac.destination);o.start(t+at);o.stop(t+at+len)};
  if(kind==='move')tone('square',1500,900,0,.035,.03);
  if(kind==='open'){tone('sawtooth',140,420,0,.13,.05);tone('square',1900,1300,.02,.04,.03)}
  if(kind==='back')tone('sawtooth',380,130,0,.12,.045);
  // Экран езды: ступень заноса, деньги пришли, занос сорван, покупка, деталь встала на место
  if(kind==='lamp'){tone('square',118,112,0,.09,.05);tone('square',2400,1800,0,.03,.02)}
  if(kind==='award'){tone('triangle',520,540,0,.12,.12);tone('triangle',780,800,.1,.24,.12)}
  if(kind==='fail')tone('sawtooth',210,70,0,.3,.06);
  if(kind==='buy'){tone('triangle',660,640,0,.07,.1);tone('square',1300,1250,.07,.05,.03)}
  if(kind==='fit'){tone('square',190,90,0,.07,.07);tone('square',1700,1100,.05,.04,.03)}
 }catch{}
}

// ---------- Действия ----------
function select(i){
 if(i===sel||open)return;sel=i;sound('move');
 root.querySelectorAll('.it').forEach((b,k)=>b.classList.toggle('sel',k===i));
 root.querySelector('.it.sel').focus({preventScroll:true})
}
function show(id){open=id;sound('open');draw()}
function back(){open=PARENT[open]||'';sound('back');draw()}
const DO={
 back,
 keys:()=>show('keys'),
 light:()=>{sound('open');toggleLights()},
 drift:()=>preset({grip:35,gear:4.4,lower:7,kit:true}),
 stock:()=>preset({grip:62,gear:3.9,lower:0,kit:false,right:fresh(save.index).right}),
 host:()=>{sound('open');connect('')},
 leave:()=>{sound('back');leave()},
 join(){
  const code=$('code').value.trim().toUpperCase();
  if(/^[A-Z2-9]{8}$/.test(code)){sound('open');connect(code)}else{sound('back');say('Проверь код: нужны 8 латинских букв и цифр.')}
 }
};
function preset(v){Object.assign(cfg(),v);rebuild();sound('open');draw()}
function enter(i){
 sel=i;const id=ITEMS[i].id;
 if(id==='go'){sound('open');play()}
 else if(id==='exit'){leave();window.chrome?.webview?.postMessage('quit')}
 else show(id)
}
function flip(b){const f=FIELD[b.dataset.k],v=!f.get();f.set(v);b.querySelector('b').textContent=v?b.dataset.yes:b.dataset.no;sound('move')}

// ---------- Мышь и клавиши ----------
// orbit — насколько игрок повернул камеру вокруг машины; пока не трогал, она слегка покачивается.
let orbit=0,dragging=false,idle=true;
function listen(){
 const menu=$('menu');
 // Браузер шлёт pointermove и тогда, когда под неподвижной мышью сменилось содержимое. Такой выбор не меняет.
 root.addEventListener('pointermove',e=>{const b=e.target.closest('.it');if(b&&(e.movementX||e.movementY))select(+b.dataset.i)});
 root.addEventListener('focusin',e=>{const b=e.target.closest('.it');if(b)select(+b.dataset.i)});
 root.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.i)enter(+b.dataset.i);else if(b.dataset.do)DO[b.dataset.do]();else if(b.dataset.k)flip(b)});
 root.addEventListener('input',e=>{const el=e.target,k=el.dataset.k;if(!k)return;FIELD[k].set(+el.value);el.style.cssText=fill(el.value,el.min,el.max);el.nextElementSibling.textContent=el.value+el.dataset.u;sound('move')});
 menu.addEventListener('pointerdown',e=>{if(e.target!==menu)return;dragging=true;idle=false;menu.setPointerCapture(e.pointerId)});
 menu.addEventListener('pointermove',e=>{if(dragging)orbit-=e.movementX*.01});
 menu.addEventListener('lostpointercapture',()=>dragging=false)
}
function key(e){
 const c=e.code,typing=e.target.matches?.('input[type=text]'),stop=()=>e.preventDefault();
 if(c==='Tab')return;
 if(open){
  if(c==='Escape'){stop();if(!e.repeat)back();return}
  if(typing&&(c==='Enter'||c==='NumpadEnter')){stop();if(!e.repeat)DO.join();return}
  const now=document.activeElement;
  if(c==='ArrowDown'||c==='ArrowUp'){
   stop();const all=[...root.querySelectorAll('[data-c]')],at=all.indexOf(now),n=all.length;if(!n)return;
   all[at<0?0:(at+(c==='ArrowDown'?1:n-1))%n].focus();sound('move')
  }else if((c==='ArrowLeft'||c==='ArrowRight')&&now.matches?.('.pick')){stop();if(!e.repeat)flip(now)}
  return
 }
 const n=ITEMS.length;
 if(['ArrowDown','ArrowRight','KeyS','KeyD'].includes(c)){stop();select((sel+1)%n)}
 else if(['ArrowUp','ArrowLeft','KeyW','KeyA'].includes(c)){stop();select((sel+n-1)%n)}
 else if(['Enter','NumpadEnter','Space'].includes(c)){stop();if(!e.repeat)enter(sel)}
 else if(c==='Escape'){stop();if(!e.repeat)enter(0)}
}

// ---------- Ночной гараж за меню ----------
let hot,cold,tubes,sign,dark=false,eye;const lamps=new Set(),panes=new Set(),boards=[];
function build(){
 eye=V();hot=new T.PointLight(0xff5a24,0,15,1.35);cold=new T.PointLight(0x25caff,0,15,1.35);scene.add(hot,cold);
 tubes=group(scene);tubes.visible=false;
 const map=tex(1024,320,(g,w)=>{g.textAlign='center';g.textBaseline='middle';g.lineJoin='round';
  const neon=(s,y,font,col,lw)=>{g.font=font;for(const [blur,a,k] of [[46,.9,1],[18,1,1],[0,1,.5]]){g.shadowColor=col;g.shadowBlur=blur;g.globalAlpha=a;g.strokeStyle=k===1?col:'#fff';g.lineWidth=lw*k;g.strokeText(s,w/2,y)}};
  neon('БОКОВОЙ',118,'italic 900 150px Arial','#ff5a24',9);neon('БЕРЁЗОВКА',252,'700 62px Arial','#25caff',6)});
 sign=new T.Mesh(new T.PlaneGeometry(4.6,1.44),new T.MeshBasicMaterial({map,transparent:true,blending:T.AdditiveBlending,depthWrite:false,fog:false}));
 sign.rotation.y=pi;tubes.add(sign);
 for(const [x,c] of [[-10.45,0x25caff],[6.45,0xff5a24]])box(tubes,lit(c),x,4.05,30.4,.05,.05,12.6);
 // Лампы под потолком, стёкла и таблички «СБОРКА», которые ночью закрывает неон.
 bayRoom.traverse(o=>{if(!o.isMesh)return;const m=o.material;
  if(m.isMeshBasicMaterial){const h=m.color.getHex();if(h===0xfff5dc)lamps.add(m);if(h===0xb4ccd6)panes.add(m)}
  if(m.map&&o.position.z>37&&o.position.y>2.6)boards.push(o)})
}
const inGarage=()=>shown()&&isShopPoint(state.x,state.z);
// Включает или выключает ночь. next12=-1 просит часы игры сразу пересчитать обычный свет.
function dusk(){
 const on=inGarage();
 // У каждого бокса вывеска висит там, где её не закрывает щит.
 if(on){const first=save.index===3;sign.position.set(first?-1.86:-8.35,first?3.42:3.9,36.55);sign.scale.setScalar(first?1:.85)}
if(on===dark)return;dark=on;next12=-1;tubes.visible=on;
 for(const m of lamps)m.color.setHex(on?0x3a3f52:0xfff5dc);for(const m of panes)m.color.setHex(on?0x121c38:0xb4ccd6);
 for(const o of boards)o.visible=!on;if(!on)hot.intensity=cold.intensity=0
}

return{
 get motorVolume(){return own.motor/100},
 get night(){return dark},
 start(){root=document.createElement('section');$('menu').appendChild(root);build();listen();still()},
 // Открыть меню; id сразу открывает раздел.
 open(id=''){$('hud').hidden=true;$('menu').hidden=false;open=id;sel=Math.max(0,ITEMS.findIndex(it=>it.id===id));orbit=0;idle=true;dragging=false;dusk();draw(true)},
 close(){$('menu').hidden=true;$('hud').hidden=clean;dusk();document.activeElement?.blur()},
 key,sound,
 // Сеть сообщила новость: обновить раздел «Друзья», если он на экране.
 net(){if(!root||!shown()||open!=='crew')return;if(inRoom!==!!peer)draw();else say(netStatus)},
 // Угол камеры вокруг машины. Границы не пускают её за стеллажи.
 angle(t,base,from=-Infinity,to=Infinity){orbit=clamp(orbit,from-base,to-base);return base+orbit+(idle?Math.sin(t*.23)*.1:0)},
 // Свет ночного гаража. Вызывается каждый кадр перед отрисовкой, после обычного света.
 light(){
  if(!dark)return;
  ambient12.intensity=.34;ambient12.color.setHex(0x6d86d8);sun.intensity=.05;scene.fog.color.setHex(0x0c1326);
  room12.intensity=9;room12.color.setHex(0xffc890);room12.position.set(state.x,4.1,state.z-.4);
  hot.position.copy(cam.localToWorld(eye.set(-3.4,.5,-4.1)));hot.intensity=17;
  cold.position.copy(cam.localToWorld(eye.set(3.9,.7,-4.6)));cold.intensity=19
 }
}
})();

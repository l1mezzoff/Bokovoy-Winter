// ПРОТОТИП, НЕ ДЛЯ ИГРЫ. Ветка prototype/ui, в main этот файл не попадает.
// Вопрос: как должны выглядеть меню и экран езды, «Форсаж в Берёзовке»?
// Три варианта поверх настоящей игры: A «Неоновая улица», B «Винил», C «Указатель».
// Переключение: F7 / F8, кнопки вверху экрана или ?variant=B в браузере.
// Ползунки и настройки здесь живут в памяти: в сохранение ничего не пишется.
'use strict';
{
const VARIANTS={A:'Неоновая улица',B:'Винил',C:'Указатель'},ids=Object.keys(VARIANTS);
const inExe=!!window.chrome?.webview;
let variant=new URLSearchParams(location.search).get('variant')?.toUpperCase();
if(!VARIANTS[variant])variant='A';

// ---------- Иконки: один набор, сплошная заливка, сетка 24×24, наклон задаёт CSS ----------
const cog=(()=>{let p='';for(let i=0;i<8;i++)for(const [da,r] of [[-.27,7.6],[-.17,10.6],[.17,10.6],[.27,7.6]]){const a=i*Math.PI/4+da;p+=(p?'L':'M')+(12+r*Math.cos(a)).toFixed(2)+' '+(12+r*Math.sin(a)).toFixed(2)}return p+'ZM12 8.4a3.6 3.6 0 1 0 0 7.2a3.6 3.6 0 1 0 0-7.2Z'})();
const ICON={
 go:'M2.5 4h6.2l6 8-6 8H2.5l6-8ZM11.8 4H16l6 8-6 8h-4.2l6-8Z',
 crew:'M8.5 3.2a4 4 0 1 1 0 8 4 4 0 0 1 0-8ZM1.5 20.5c0-5 2.8-7.8 7-7.8s7 2.8 7 7.8ZM16.6 4.6a3.4 3.4 0 1 1-1 6.6 6 6 0 0 0 1-6.6ZM17.6 20.5c0-3.4-1-5.9-2.8-7.6 4.6-.8 7.7 2 7.7 7.6Z',
 tune:'M8 1.5h8V5H8ZM5.5 8.4 18.500 6v2.900L5.500 11.300ZM5.500 12.700l13-2.400v2.900l-13 2.400ZM5.500 17l13-2.400v2.900L5.500 19.900ZM8 20h8v2.700H8Z',
 cog,
 exit:'M3 2.500h11.500v5h-3V5.500H6v13h5.500v-2h3v5H3ZM10 10.300h6V6.500L22.500 12 16 17.500v-3.800h-6Z',
 back:'M10.500 4v5H22v6H10.500v5L2 12Z',
 flag:'M4 2h2.800v20H4ZM8 3h13.500l-3.700 5 3.700 5H8Z',
 pin:'M12 1.500a7.800 7.800 0 0 1 7.800 7.800c0 5-4.800 9.200-7.800 13.200-3-4-7.800-8.200-7.800-13.200A7.800 7.800 0 0 1 12 1.500Zm0 4.700a3.100 3.100 0 1 0 0 6.200 3.100 3.100 0 0 0 0-6.200Z',
 part:'M14.500 2.200a6 6 0 0 0-5.700 8L2 17l5 5 6.800-6.800a6 6 0 0 0 7.700-7.500l-3.800 3.800-3.600-1.600-1.600-3.600 3.800-3.800a6 6 0 0 0-1.800-.3Z',
 arrow:'M12 1.500 21 12h-5.500v10.500h-7V12H3Z'
};
const ic=(n,c='')=>'<svg class="ic '+c+'" viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="'+ICON[n]+'"/></svg>';

let flames=0;const flame=()=>{const id='fl'+ ++flames;return '<svg class="flame" viewBox="0 0 400 100" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="'+id+'"><stop offset="0" style="stop-color:var(--f1)"/><stop offset="1" style="stop-color:var(--f2)"/></linearGradient></defs><path fill="url(#'+id+')" d="M400 100H120C80 100 40 92 0 70c50 10 90 8 120-4C90 64 60 52 40 30c40 20 80 24 120 14C140 36 128 22 124 4c26 24 66 32 106 22-8-8-12-16-10-26 30 20 80 22 180 8Z"/></svg>'};
const SLIPPERY='<svg viewBox="0 0 100 92" aria-hidden="true"><path d="M50 7 95 85H5Z" fill="#f7f8f4" stroke="#e2331d" stroke-width="9" stroke-linejoin="round"/><path d="M36 55l4.500-13h19L64 55v10h-6v-4H42v4h-6Z" fill="#10131a"/><path d="M43 45h14l2.500 8h-19Z" fill="#f7f8f4"/><path d="M42 67c-8 4 8 7 0 12M58 67c-8 4 8 7 0 12" stroke="#10131a" stroke-width="4" fill="none"/></svg>';

// ---------- Меню: пункты и содержимое разделов ----------
const ITEMS=[
 {id:'go',icon:'go',name:'Продолжить',jp:'続ける',tip:()=>'В гараж, '+(new Date().getHours()+'').padStart(2,'0')+':'+(new Date().getMinutes()+'').padStart(2,'0')+', −14 °C',meta:()=>'гараж'},
 {id:'crew',icon:'crew',name:'Друзья',jp:'仲間',tip:()=>'До восьми машин в одной комнате',meta:()=>'до 8 машин'},
 {id:'tune',icon:'tune',name:'Регулировка',jp:'調整',tip:()=>'Посадка, зацеп и главная пара. Бесплатно',meta:()=>carName()},
 {id:'cog',icon:'cog',name:'Настройки',jp:'設定',tip:()=>'Звук, мышь, графика и клавиши',meta:()=>'звук, мышь, графика'},
 {id:'exit',icon:'exit',name:'Выход',jp:'出口',tip:()=>'Прогресс уже сохранён',meta:()=>''}
];
const carName=()=>models[save.index].replace(' • ',' ');
const mem={lower:cfg().lower,gear:cfg().gear,grip:cfg().grip,right:cfg().right,kit:cfg().kit,engine:80,snd:70,sense:mouseSense,eco:economy,anim:true};
const KEYS=[['W A S D','ехать, идти'],['Пробел','ручник'],['I','мотор'],['E','взять, поставить, открыть'],['F','сесть, выйти'],['C','камера'],['N','ноутбук'],['G','журнал'],['J','работа'],['H','в гараж'],['L','фары'],['K','свет машины'],['M','автомат, механика'],['R','на дорогу']];
const slider=(k,name,min,max,step,unit='')=>'<label class="row"><span>'+name+'</span><input data-c data-k="'+k+'" data-u="'+unit+'" type="range" min="'+min+'" max="'+max+'" step="'+step+'" value="'+mem[k]+'" style="--p:'+100*(mem[k]-min)/(max-min)+'%"><output>'+mem[k]+unit+'</output></label>';
const choice=(k,name,no,yes)=>'<button class="row pick" data-c data-k="'+k+'" data-no="'+no+'" data-yes="'+yes+'"><span>'+name+'</span><b>'+(mem[k]?yes:no)+'</b></button>';
const PANEL={
 crew:()=>'<p>Один создаёт комнату и называет код. Остальные вводят его здесь.</p><button class="big" data-c data-say="В прототипе комнаты не создаются">Создать комнату</button><div class="join"><input data-c type="text" maxlength="8" placeholder="Код комнаты" aria-label="Код комнаты"><button data-c data-say="В прототипе подключения нет">Войти</button></div>',
 tune:()=>slider('lower','Посадка',0,10,1,' см')+slider('grip','Зацеп',15,95,1,'%')+slider('gear','Главная пара',3.2,4.8,.1)+choice('right','Руль','Слева','Справа')+choice('kit','Обвес','Снят','Стоит')+'<div class="two"><button data-c data-set="drift">Для дрифта</button><button data-c data-set="stock">Как с завода</button></div>',
 cog:()=>slider('engine','Звук мотора',0,100,5,'%')+slider('snd','Звук интерфейса',0,100,5,'%')+slider('sense','Мышь',20,200,5,'%')+choice('eco','Графика','Красиво','Быстро')+choice('anim','Анимации','Выключены','Включены')+'<button class="big" data-c data-open="keys">Клавиши</button>',
 keys:()=>'<dl>'+KEYS.map(([k,t])=>'<div><dt>'+k+'</dt><dd>'+t+'</dd></div>').join('')+'</dl>'
};
const TITLE={crew:'Друзья',tune:'Регулировка',cog:'Настройки',keys:'Клавиши'};

let sel=0,open='',said='';
const plate=()=>'<div class="plate"><b>'+carName()+'</b><span>'+(project?hp(save.index,cfg())+' л.с.':'собрано '+countDone()+' из '+parts.length)+'</span></div>';
const panel=()=>open?'<div class="panelbox"><header><button class="back" data-back aria-label="Назад">'+ic('back')+'</button><h2>'+TITLE[open]+'</h2></header><div class="body '+open+'">'+PANEL[open]()+'</div><p class="said" role="status">'+said+'</p></div>':'';
const item=(it,i,inner)=>'<button class="it '+it.id+(i===sel?' sel':'')+'" data-i="'+i+'" style="--i:'+i+'">'+inner+'</button>';
const logo='<h1 class="logo">БОКОВОЙ<i>.</i></h1>';

const MENU={
 // Вертикальные вывески висят на балке, как на токийской улице и как «ГАСТРОНОМ» в посёлке.
 A:()=>'<div class="beam"></div><div class="signs'+(open?' opened':'')+'">'+ITEMS.map((it,i)=>item(it,i,ic(it.icon)+'<span class="v">'+it.name.toUpperCase()+'</span><span class="jp" lang="ja">'+it.jp+'</span>')).join('')+panel()+'</div><div class="foot">'+logo+'<p class="tip">'+ITEMS[sel].tip()+'</p></div>'+plate(),
 // Полоса винила через весь экран, выбранный пункт догоняет пламя.
 B:()=>'<header class="top">'+logo+'</header>'+plate()+'<div class="deck'+(open?' opened':'')+'">'+panel()+'<p class="tip">'+ITEMS[sel].tip()+'</p><nav class="strip"><div class="runner" style="--s:'+sel+'">'+flame()+'</div>'+ITEMS.map((it,i)=>item(it,i,ic(it.icon)+'<span>'+it.name+'</span>')).join('')+'</nav></div>',
 // Дорожный указатель на двух стойках, разделы открываются прямо на щите.
 C:()=>'<div class="post"><div class="legs"></div><div class="name">'+logo+'</div><div class="shield"><svg class="snow" viewBox="0 0 400 26" preserveAspectRatio="none" aria-hidden="true"><path d="M0 26C2 12 20 8 44 11 66 2 98 3 124 9c26-8 58-8 84-1 30-8 66-6 92 2 26-7 60-5 78 2 14 0 21 6 22 14-30-5-52 1-78-3-30 5-58-3-90 1-34 4-60-4-96 0-40 4-78-4-136 2Z"/></svg>'+(open?panel():'<nav>'+ITEMS.map((it,i)=>item(it,i,ic(it.icon)+'<span>'+it.name+'</span><small>'+it.meta()+'</small>')).join('')+'</nav>')+'</div><span class="stick s1" lang="ja">ドリフト</span><span class="stick s2" lang="ja">峠</span></div>'+plate()
};

// ---------- Экран езды ----------
const HUD={
 A:()=>'<div class="job"><b data-h="title"></b><span data-h="sub"></span></div><div class="spd"><div class="num"><i data-h="gear"></i><b data-h="kmh"></b><small>км/ч</small></div><div class="rev"><em></em></div></div><div class="drift"><div class="abc">'+[...'ЗАНОС'].map(c=>'<i>'+c+'</i>').join('')+'</div><b data-h="score"></b><span data-h="ang"></span></div><div class="keys" data-h="keys"></div><div class="cash" data-h="cash"></div>',
 B:()=>'<div class="dash"><div class="rev"><em></em></div><div class="job"><b data-h="title"></b><span data-h="sub"></span></div><div class="keys" data-h="keys"></div><div class="spd"><i data-h="gear"></i><b data-h="kmh"></b><small>км/ч</small></div></div><div class="drift">'+flame()+flame()+'<b data-h="score"></b><span data-h="ang"></span></div><div class="cash" data-h="cash"></div>',
 C:()=>'<div class="job"><span class="dir">'+ic('arrow')+'</span><b data-h="title"></b><em data-h="dist"></em><span data-h="sub"></span></div><div class="spd"><div class="disc"><b data-h="kmh"></b><small>км/ч</small></div><i data-h="gear"></i></div><div class="drift"><div class="tri">'+SLIPPERY+'</div><b data-h="score"></b><span data-h="ang"></span></div><div class="keys" data-h="keys"></div><div class="cash" data-h="cash"></div>'
};

const sec=document.createElement('section');sec.className='pm';$('menu').appendChild(sec);
const ph=document.createElement('div');ph.id='ph';$('hud').appendChild(ph);
const bar=document.createElement('div');bar.id='protobar';document.body.appendChild(bar);

function drawBar(){bar.innerHTML='<b>ПРОТОТИП</b><button data-b="prev" title="F7" aria-label="Предыдущий вариант">‹</button><span>'+variant+' · '+VARIANTS[variant]+'</span><button data-b="next" title="F8" aria-label="Следующий вариант">›</button><button data-b="menu">Меню</button><button data-b="ride">Езда</button><button data-b="drift">Занос · F9</button>'}
function drawMenu(intro){
 sec.innerHTML=MENU[variant]();sec.classList.toggle('intro',!!intro);
 if(intro)setTimeout(()=>sec.classList.remove('intro'),700);
 if(open)sec.querySelector('.panelbox [data-c]')?.focus({preventScroll:true});else sec.querySelector('.it.sel')?.focus({preventScroll:true})
}
function drawHud(){ph.innerHTML=HUD[variant]();cache={};lit=-1}
function setVariant(v){
 variant=v;document.body.dataset.v=v;document.body.classList.toggle('still',!mem.anim);
 if(!inExe)try{const u=new URL(location.href);u.searchParams.set('variant',v);history.replaceState(null,'',u)}catch{}
 drawBar();drawHud();drawMenu(true)
}
const step=d=>setVariant(ids[(ids.indexOf(variant)+d+ids.length)%ids.length]);
const menuOn=()=>!$('menu').hidden;

// ---------- Звук интерфейса ----------
let ac=null,touched=false;
function snd(kind){
 if(muted||!mem.snd||!touched)return;
 try{
  ac??=new AudioContext();const t=ac.currentTime,v=mem.snd/100;
  const tone=(type,f0,f1,at,len,vol)=>{const o=ac.createOscillator(),g=ac.createGain();o.type=type;o.frequency.setValueAtTime(f0,t+at);o.frequency.exponentialRampToValueAtTime(f1,t+at+len);g.gain.setValueAtTime(vol*v,t+at);g.gain.exponentialRampToValueAtTime(.0001,t+at+len);o.connect(g).connect(ac.destination);o.start(t+at);o.stop(t+at+len)};
  if(kind==='move')tone('square',1500,900,0,.035,.03);
  if(kind==='open'){tone('sawtooth',140,420,0,.13,.05);tone('square',1900,1300,.02,.04,.03)}
  if(kind==='back')tone('sawtooth',380,130,0,.12,.045);
  if(kind==='lamp'){tone('square',118,112,0,.09,.05);tone('square',2400,1800,0,.03,.02)}
  if(kind==='award'){tone('triangle',520,540,0,.12,.12);tone('triangle',780,800,.1,.24,.12)}
  if(kind==='fail')tone('sawtooth',210,70,0,.3,.06)
 }catch{}
}

// ---------- Управление меню ----------
function select(i){if(i===sel||open)return;sel=i;snd('move');
 sec.querySelectorAll('.it').forEach((b,k)=>b.classList.toggle('sel',k===i));
 sec.querySelector('.runner')?.style.setProperty('--s',i);
 const tip=sec.querySelector('.tip');if(tip)tip.textContent=ITEMS[i].tip();
 sec.querySelector('.it.sel')?.focus({preventScroll:true})
}
function enter(i){
 sel=i;const id=ITEMS[i].id;snd('open');said='';
 if(id==='go'){play();return}
 if(id==='exit'){if(inExe){leave();window.chrome.webview.postMessage('quit')}return}
 open=id;drawMenu()
}
function back(){snd('back');said='';open=open==='keys'?'cog':'';drawMenu()}
sec.addEventListener('pointerover',e=>{const b=e.target.closest('.it');if(b)select(+b.dataset.i)});
sec.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;
 if(b.dataset.i!==undefined)return enter(+b.dataset.i);
 if('back' in b.dataset)return back();
 if(b.dataset.open){open=b.dataset.open;snd('open');return drawMenu()}
 if(b.dataset.say){said=b.dataset.say;sec.querySelector('.said').textContent=said;snd('move');return}
 if(b.dataset.set){Object.assign(mem,b.dataset.set==='drift'?{grip:35,gear:4.4,lower:7,kit:true}:{gear:3.9,grip:62,lower:0,kit:false});snd('open');return drawMenu()}
 if(b.dataset.k){const k=b.dataset.k;mem[k]=!mem[k];b.querySelector('b').textContent=mem[k]?b.dataset.yes:b.dataset.no;document.body.classList.toggle('still',!mem.anim);snd('move')}
});
sec.addEventListener('input',e=>{const el=e.target,k=el.dataset.k;if(!k)return;mem[k]=+el.value;el.style.setProperty('--p',100*(el.value-el.min)/(el.max-el.min)+'%');el.nextElementSibling.textContent=el.value+el.dataset.u;snd('move')});
addEventListener('pointerdown',()=>touched=true,true);
addEventListener('keydown',e=>{
 touched=true;const stop=()=>{e.preventDefault();e.stopPropagation()};
 if(e.code==='F7'||e.code==='F8'){stop();if(!e.repeat)step(e.code==='F7'?-1:1);return}
 if(e.code==='F9'){stop();if(!e.repeat)demo();return}
 if(!menuOn()||e.code==='F11')return;
 const typing=e.target.matches?.('input[type=text]');
 if(e.code==='KeyG'&&!typing)return;
 e.stopPropagation();
 if(open){
  if(e.code==='Escape'){stop();return back()}
  const all=[...sec.querySelectorAll('[data-c]')],at=all.indexOf(document.activeElement);
  if(e.code==='ArrowDown'||e.code==='ArrowUp'){stop();all[(at+(e.code==='ArrowDown'?1:-1)+all.length)%all.length]?.focus()}
  else if((e.code==='ArrowLeft'||e.code==='ArrowRight')&&document.activeElement.matches('.pick')){stop();document.activeElement.click()}
  return
 }
 if(['ArrowDown','ArrowRight','KeyS','KeyD'].includes(e.code)){stop();select((sel+1)%ITEMS.length)}
 else if(['ArrowUp','ArrowLeft','KeyW','KeyA'].includes(e.code)){stop();select((sel+ITEMS.length-1)%ITEMS.length)}
 else if(e.code==='Enter'||e.code==='Space'){stop();if(!e.repeat)enter(sel)}
 else if(e.code==='Escape'){stop();if(!e.repeat)enter(0)}
},true);
bar.addEventListener('click',e=>{const b=e.target.closest('button')?.dataset.b;if(!b)return;e.target.blur();
 if(b==='prev')step(-1);if(b==='next')step(1);if(b==='drift')demo();
 if(b==='menu'&&!menuOn()){if(truckMode)end10(false);board10(false);pause()}
 if(b==='ride')ride()
});
// Показать езду: собранная машина выезжает на дорогу, иначе берём рабочий грузовик.
function ride(){
 if(notebook||shop||editing13)return;
 if(!active)play();if(truckMode)return;view=0;
 if(project){spawn(true);walking=false;motor=true;manual=false}
 else{if(!inBay())enterGarage();start10(true)}
}
// Показ счёта заноса без самого заноса: очки не начисляются.
let show=null;
function demo(){if(menuOn())ride();show={t:performance.now()}}

const oldPause=pause;pause=function(){const tune=section===1;oldPause();section=0;open=tune?'tune':'';sel=tune?2:0;drawMenu(true)};

// ---------- Данные для экрана езды ----------
let cache={},lit=-1,cash=save.cash,best=save.best,cashTill=0,gain=0,prevChain=0,result=null,wasBump=false;
const put=(k,v,html)=>{if(cache[k]===v)return false;cache[k]=v;const el=ph.querySelector('[data-h="'+k+'"]');if(el)html?el.innerHTML=v:el.textContent=v;return true};
function hints(){
 if(!jobs10.hidden)return [];
 if(inHand05)return [['E','Применить'],['Q','На склад']];
 if(truckMode)return [['R','На дорогу'],['C','Камера'],['J','Заказ']];
 if(walking)return carry>=0?[['E','Поставить'],['Q','Вернуть']]:inBay()?[['N','Ноутбук'],['G','Журнал'],['J','Работа'],['Esc','Меню']]:[['F','Сесть'],['H','В гараж'],['Esc','Меню']];
 if(!motor)return [['I','Завести'],['F','Выйти']];
 if(Math.abs(state.v)<1.5)return [['W','Газ'],['C','Камера'],['H','В гараж'],['F','Выйти']];
 return [['Пробел','Ручник'],['C','Камера']]
}
function tick(now){
 const a=state,garage=walking&&inBay(),km=Math.round(Math.hypot(a.v,a.side)*3.6);
 let title,sub='',dist='',turn=0;
 if(jobActive){
  const [x,z,name]=spots[5],p=walking?walk:a,q=walking?heading:a.yaw,dx=x-p.x,dz=z-p.z;
  turn=Math.atan2(dx*Math.cos(q)-dz*Math.sin(q),-dx*Math.sin(q)-dz*Math.cos(q));
  dist=Math.round(Math.hypot(dx,dz))+' м';title=name;
  sub=truckMode?(stage10===stops10.length-1?'Остановись на 2 секунды':'Метка '+(stage10+1)+' из '+stops10.length):stage10?'Передай посылку у кассы':'Забери посылку у кассы'
 }else if(garage){title=carry>=0?parts[carry].name:carName();sub='Собрано '+countDone()+' из '+parts.length}
 else{title=a.z<-176?'Лесное кольцо':'Берёзовка';sub=walking?'Пешком':carName()}
 if(room)sub+=' · комната '+room;
 if(showFPS)sub+=' · '+fps+' FPS';
 put('dist',dist);put('title',variant==='C'||!dist?title:title+', '+dist);put('sub',sub);
 put('kmh',String(km));put('gear',gearName());
 put('keys',hints().map(([k,t])=>'<span><kbd>'+k+'</kbd>'+t+'</span>').join(''),true);
 ph.classList.toggle('walk',walking);ph.classList.toggle('cab',view===1&&!walking);ph.classList.toggle('has',jobActive);
 ph.style.setProperty('--rpm',clamp(rpm/8000,0,1).toFixed(3));ph.classList.toggle('hot',rpm>6700);
 ph.style.setProperty('--turn',turn.toFixed(2)+'rad');
 // Деньги видны в гараже и несколько секунд после изменения.
 if(save.cash!==cash){gain=save.cash-cash;cash=save.cash;cashTill=now+3600}
 const showCash=garage||now<cashTill;ph.classList.toggle('money',showCash);
 put('cash',(now<cashTill&&gain?'<em>'+(gain>0?'+':'−')+rub05(Math.abs(gain))+'</em>':'')+'<b>'+rub05(cash)+'</b>',true);
 // Занос: счёт, угол, итог.
 let n=Math.floor(chain),deg=Math.round(angle),on=chain>5;
 if(show){const t=(now-show.t)/1000;if(t<4){on=true;n=Math.floor(38*t*t+130*t);deg=Math.round(31+14*Math.sin(t*2.1))}else{result={n:1128,ok:true,till:now+1700,demo:true};show=null;on=false;snd('award')}}
 else if(prevChain>5&&chain===0){const ok=gain>=Math.floor(prevChain)&&cashTill-now>3400;result={n:Math.floor(prevChain),ok,till:now+1700,rec:ok&&save.best>best};best=save.best;snd(ok?'award':'fail')}
 prevChain=chain;
 if(on)result=null;if(result&&now>result.till)result=null;
 ph.classList.toggle('sliding',on);ph.classList.toggle('won',!!result?.ok);ph.classList.toggle('lost',!!result&&!result.ok);
 if(on||result){
  put('score',on?String(n):result.ok?'+'+result.n+' ₽':'Сорвалось');
  put('ang',on?'угол '+deg+'°':result.ok?(result.demo?'так выглядит засчитанный занос':result.rec?'новый рекорд':'засчитано'):'касание');
  const v=on?n:result.n,l=v>900?5:v>600?4:v>350?3:v>150?2:1;
  ph.style.setProperty('--heat',clamp(v/1000,0,1).toFixed(3));ph.style.setProperty('--deg',(on?(deg-30)*.5:0)+'deg');
  if(l!==lit){if(l>lit&&on)snd('lamp');lit=l;ph.dataset.lit=l}
 }else lit=0;
 const say=$('notice').textContent;if(/^(Занос|Касание)/.test(say.trim()))$('notice').textContent=''
}

// ---------- Ночной гараж за меню ----------
const neonHot=new T.PointLight(0xff5a24,0,15,1.35),neonCold=new T.PointLight(0x25caff,0,15,1.35);scene.add(neonHot,neonCold);
const tubes=group(scene);
{const t=tex(1024,320,(g,w,h)=>{g.textAlign='center';g.textBaseline='middle';g.lineJoin='round';
  const tube=(s,y,font,col,lw)=>{g.font=font;for(const [b,a,k] of [[46,.9,1],[18,1,1],[0,1,.5]]){g.shadowColor=col;g.shadowBlur=b;g.globalAlpha=a;g.strokeStyle=k===1?col:'#fff';g.lineWidth=lw*k;g.strokeText(s,w/2,y)}};
  tube('БОКОВОЙ',118,'italic 900 150px Arial','#ff5a24',9);tube('БЕРЁЗОВКА',252,'700 62px Arial','#25caff',6)});
 const m=new T.Mesh(new T.PlaneGeometry(4.6,1.44),new T.MeshBasicMaterial({map:t,transparent:true,blending:T.AdditiveBlending,depthWrite:false,fog:false}));m.position.set(-1.86,3.42,36.55);m.rotation.y=Math.PI;tubes.add(m);
 for(const [x,c] of [[-10.45,0x25caff],[6.45,0xff5a24]])box(tubes,lit3(c),x,4.05,30.4,.05,.05,12.6)}
function lit3(c){return new T.MeshBasicMaterial({color:c})}
const lampMats=new Set(),paneMats=new Set();
bayRoom.traverse(o=>{for(const m of [o.material].flat())if(m?.isMeshBasicMaterial){const h=m.color.getHex();if(h===0xfff5dc)lampMats.add(m);if(h===0xb4ccd6)paneMats.add(m)}});
const oldSigns=[];bayRoom.traverse(o=>{if(o.isMesh&&o.material.map&&o.position.z>37&&o.position.y>2.6)oldSigns.push(o)});
const at=new T.Vector3(),draw=ren.render.bind(ren);let was=null;
ren.render=function(s,c){
 if(s!==scene||c!==cam)return draw(s,c);
 const now=performance.now(),m=menuOn();
 if(m!==was){was=m;if(m)drawMenu(true)}
 if(!m)tick(now);
 const night=m&&isShopPoint(state.x,state.z);tubes.visible=night;neonHot.intensity=neonCold.intensity=0;
 if(m){
  if(night){
   // Обычная камера меню треть времени стоит за правым стеллажом, поэтому здесь свой ракурс.
   const q=state.yaw+(save.index===3?2.84:2.5)+orbit+(autoOrbit?Math.sin(now*.00023)*.1:0),D=5.6*Math.max(1,1.72/cam.aspect);
   cam.position.set(state.x+Math.sin(q)*D,1.5,state.z+Math.cos(q)*D);cam.lookAt(state.x,.8,state.z);
   if(variant==='A')cam.rotateY(open?.34:.25);
   if(variant==='B')cam.rotateX(open?-.23:-.1);
   if(variant==='C')cam.rotateY(.25)
  }
  cam.updateMatrixWorld()
 }
 if(!night)return draw(s,c);
 const keep=[ambient12.intensity,ambient12.color.getHex(),room12.intensity,room12.color.getHex(),sun.intensity,day12.value,scene.fog.color.getHex()];
 ambient12.intensity=.34;ambient12.color.setHex(0x6d86d8);sun.intensity=.05;day12.value=0;scene.fog.color.setHex(0x0c1326);
 room12.intensity=9;room12.color.setHex(0xffc890);room12.position.set(state.x,4.1,state.z-.4);
 neonHot.position.copy(cam.localToWorld(at.set(-3.4,.5,-4.1)));neonHot.intensity=17;
 neonCold.position.copy(cam.localToWorld(at.set(3.9,.7,-4.6)));neonCold.intensity=19;
 for(const x of lampMats)x.color.setHex(0x3a3f52);for(const x of paneMats)x.color.setHex(0x121c38);
 const seen=oldSigns.filter(o=>o.visible);for(const o of seen)o.visible=false;
 draw(s,c);
 for(const o of seen)o.visible=true;
 for(const x of lampMats)x.color.setHex(0xfff5dc);for(const x of paneMats)x.color.setHex(0xb4ccd6);
 ambient12.intensity=keep[0];ambient12.color.setHex(keep[1]);room12.intensity=keep[2];room12.color.setHex(keep[3]);sun.intensity=keep[4];day12.value=keep[5];scene.fog.color.setHex(keep[6])
};
setVariant(variant);pause();
}

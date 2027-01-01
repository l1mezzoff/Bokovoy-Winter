// Экран езды «Указатель»: щит с целью, спидометр-знак, счёт заноса, подсказки клавиш и деньги.
// Файл подключён раньше game.js. Он пользуется переменными игры, поэтому работает только после gameHud.start().
'use strict';
const gameHud=(()=>{
const ARROW='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.500 21 12h-5.500v10.500h-7V12H3Z"/></svg>';
const SLIPPERY='<svg viewBox="0 0 100 92" aria-hidden="true"><path d="M50 7 95 85H5Z" fill="#f7f8f4" stroke="#e2331d" stroke-width="9" stroke-linejoin="round"/><path d="M36 55l4.500-13h19L64 55v10h-6v-4H42v4h-6Z" fill="#10131a"/><path d="M43 45h14l2.500 8h-19Z" fill="#f7f8f4"/><path d="M42 67c-8 4 8 7 0 12M58 67c-8 4 8 7 0 12" stroke="#10131a" stroke-width="4" fill="none"/></svg>';
const HEAT=[150,350,600,900],SHOW=1700,CASH=3600;

// Страница меняется только там, где изменилось значение: каждая лишняя перерисовка отнимает кадры у игры.
let root=null,was={};const el={};
const put=(k,v,html)=>{if(was[k]===v)return;was[k]=v;if(html)el[k].innerHTML=v;else el[k].textContent=v};
const flag=(name,on)=>{on=!!on;if(was['.'+name]===on)return;was['.'+name]=on;root.classList.toggle(name,on)};
const turn=(k,deg)=>{if(was['@'+k]===deg)return;was['@'+k]=deg;el[k].style.rotate=deg+'deg'};
const rub=v=>v.toLocaleString('ru-RU')+' <i>₽</i>';

// ---------- Щит вверху ----------
function sign(){
 const p=walking?walk:state,car=models[save.index].replace(' • ',' ');
 if(jobActive){
  const [x,z,name]=spots[5],q=walking?heading:state.yaw,dx=x-p.x,dz=z-p.z,last=stage10===stops10.length-1;
  turn('dir',Math.round(Math.atan2(dx*Math.cos(q)-dz*Math.sin(q),-dx*Math.sin(q)-dz*Math.cos(q))*36/pi)*5);
  put('dist',Math.round(Math.hypot(dx,dz))+' м');
  if(night44)return [name,night44.stage===2?'Передай машину · 25 000 ₽':night44.stage===1?'Открой замок отмычкой':'Подойди к машине'];
  return [name,truckMode?!last&&!spots[5][3]?'Метка '+(stage10+1)+' из '+stops10.length:wait10>0?'Стой на месте · '+Math.floor(wait10*50)+'%':'Остановись на 2 секунды':stage10?'Передай посылку у кассы':'Забери посылку у кассы']
 }
 if(walking&&inBay()){
  if(inHand05)return [label05(inHand05.key,inHand05.val),'Заказ для '+car];
  return [carry>=0?parts[carry].name:car,garageComplete()?fix11?'Ремонт':carCrash.repair(carDamage())?'Нужен ремонт':'Сборка завершена':'Собрано '+countDone()+' из '+parts.length+(guided061()?' · '+parts[liveID].chapter.name:'')]
 }
 return [p.z<-176?'Лесное кольцо':'Берёзовка',(walking?'Пешком':car)+' · '+hourText12]
}
// ---------- Машине не выбраться самой: лежит, застряла или осталась без колеса. Во время погони R не работает, поэтому подсказки нет ----------
const jam=()=>big73()?'Застрял':'Застряла',help=()=>walking||!jobs10.hidden||saltRun?.active?'':moves.stage==='lying'?moves.pose.up<.5?big73()?'Грузовик лежит':'Машина лежит':jam():moves.run?'':carDamage().lost.some(k=>carCrash.CORNERS.includes(k)&&!carDamage().spare.includes(k))?'Оторвало колесо':stuck03?jam():'';
// ---------- Две–четыре клавиши, которые нужны прямо сейчас. Полный список в «Настройках» ----------
function hints(){
 if(!jobs10.hidden)return [];
 if(night44)return night44.stage===2?[['W','Газ'],['C','Камера'],['J','×2 Отмена']]:night44.stage===1?[['A D','Отмычка'],['E','Фиксация'],['Esc','Назад']]:[['E','Замок'],['J','×2 Отмена']];
 if(truckMode)return [saltRun?.active?['X','Назад']:['R','На дорогу'],['C','Камера'],['J','Заказ']];
 if(help())return [['C','Камера'],['F','Выйти'],['Esc','Меню']];
 if(walking&&inBay()){
  if(inHand05)return [['E','Применить'],['Q','На склад']];
  if(carry>=0)return [['E','Поставить'],['Q','Вернуть'],['T',guided061()?'Без подсказок':'Подсказки']];
  const other=jobActive?['J','Заказ']:save.right05===null?['E','Заказы в посёлке']:['Tab','Другой бокс'];
  if(broken11()&&!atDesk11())return [['E','Ремонт'],['F','Сесть'],other,['Esc','Меню']];
  return garageComplete()?[['N','Ноутбук'],['H','Регулировка'],other,['Esc','Меню']]:[['T',guided061()?'Без подсказок':'Подсказки'],['G','Журнал'],['N','Ноутбук'],other]
 }
 const home=jobActive?['J','Заказ']:['H','В гараж'];
 if(walking)return [['Shift','Бег'],home,['Esc','Меню']];
 if(!motor)return [...cranking?[]:[['I',save.index===mcID?'Ключ':'Завести']],['F','Выйти'],['Esc','Меню']];
 if(manual&&chosen===0)return [['1','Первая'],['M','Автомат'],['F','Выйти']];
 if(Math.abs(state.v)<1.5)return [['W','Газ'],['C','Камера'],home,['F','Выйти']];
 return view===1?[['Пробел','Ручник'],['C','Камера'],['X','Назад']]:[['Пробел','Ручник'],['C','Камера']]
}

// ---------- Деньги: видны в гараже и несколько секунд после изменения ----------
let cash=0,gain=0,cashTill=0;
function money(now){
 if(save.cash!==cash){
  const d=save.cash-cash;cash=save.cash;
  // Мелочь за случайное скольжение копится молча.
  if(d<0||d>5){gain=d;cashTill=now+CASH;gameMenu.sound(d>0?'award':'buy')}
 }
 const fresh=now<cashTill;
 put('cash',(fresh?'<em>'+(gain>0?'+':'−')+rub(Math.abs(gain))+'</em>':'')+'<b>'+rub(cash)+'</b>',true);
 flag('money',fresh||walking&&inBay())
}

// ---------- Занос ----------
let result=null,time=0;
function heat(n){
 const level=HEAT.filter(s=>n>s).length;if(was.heat===level)return;
 if(level>(was.heat||0))gameMenu.sound('lamp');was.heat=level;root.dataset.heat=level
}
function finish(ok,score,note){
 result={ok,till:time+SHOW};put('score',score,true);put('ang',note);turn('tri',0);
 flag('sliding',false);flag('won',ok);flag('lost',!ok)
}

return{
 start(){
  root=$('ride');
  root.innerHTML='<div class="place"><span class="dir" data-h="dir">'+ARROW+'</span><b data-h="title"></b><em data-h="dist"></em><span class="sub" data-h="sub"></span></div>'
   +'<div class="spd"><div class="disc" data-h="disc"><b data-h="kmh"></b><small>км/ч</small></div><i data-h="gear"></i></div>'
   +'<div class="drift"><div class="tri" data-h="tri">'+SLIPPERY+'</div><b data-h="score"></b><span data-h="ang"></span></div>'
   +'<div class="tip"><b data-h="tip"></b><span><kbd>R</kbd>Вернуться на дорогу</span></div>'
   +'<div class="keys" data-h="keys"></div><div class="cash" data-h="cash"></div><div class="fps" data-h="fps"></div>';
  for(const e of root.querySelectorAll('[data-h]'))el[e.dataset.h]=e;
  cash=save.cash
 },
 // Надписи. Вызывается 12 раз в секунду.
 draw(now){
  time=now;
  const [title,sub]=sign();put('title',title);put('sub',sub+(room?' · в комнате: '+(guests.size+1):''));
  put('keys',hints().map(([k,t])=>'<span><kbd>'+k+'</kbd>'+t+'</span>').join(''),true);
  put('fps',showFPS?fps+' FPS'+(economy?' · ЭКО':'')+' · '+aim40.info():'');
  const why=help();if(why)put('tip',why);flag('help',why);
  flag('job',jobActive);flag('walk',walking);flag('cab',view===1&&!walking&&!truckMode);
  money(now);
  if(result&&now>result.till){result=null;flag('won',false);flag('lost',false)}
 },
 // Спидометр и счёт заноса. Вызывается каждый кадр, обновляется 30 раз в секунду.
 dial(now){
  if(walking||now-(was.dial||0)<33)return;was.dial=now;
  put('kmh',String(Math.round(Math.hypot(state.v,state.side)*3.6)));put('gear',gearName());
  const r=Math.round(clamp(rpm/8000,0,1)*72)*5;if(was.rpm!==r){was.rpm=r;el.disc.style.setProperty('--rpm',r+'deg')}
  const on=chain>5;
  if(on){result=null;flag('won',false);flag('lost',false);const deg=Math.round(angle);put('score',String(Math.floor(chain)),true);put('ang','угол '+deg+'°');turn('tri',Math.round((deg-30)*.5));heat(chain)}
  else if(!result&&was.heat)heat(0);
  flag('sliding',on)
 },
 // Занос засчитан или сорван касанием.
 scored:(n,record)=>finish(true,'+'+rub(n),record?'новый рекорд':'засчитано'),
 lost:()=>{finish(false,'Сорвалось','касание');gameMenu.sound('fail')}
}
})();

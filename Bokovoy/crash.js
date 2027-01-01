// Расчёт аварии: как удар двигает машину и что он с ней сделал. Без three.js и без переменных игры, поэтому его можно проверять
// в Node.js: node tools/check-crash.mjs. В игре это общий объект carCrash, index.html подключает его после impact.js.
//
//   const c=carCrash.car(i)       целая машина. i — номер из models в game.js, последним грузовик, carImpact.TRUCK
//   const m=carCrash.motion()     её движение: удар, который играет сейчас, качка кузова. Не сохраняется
//   const W=carCrash.world({height,solids,rivals,edge,rest,bump,piles})  мир вокруг, один на все машины
//   const r=carCrash.move(c,m,a,dt,W)   шаг езды с ударами вместо carImpact.move(): {hard,snow,lost,hits,rub,slam,dug}
//   carCrash.trail(i,a,W,was)           машина друга проехала из was в a по куче: {y,pitch,roll,dug}, вдали от куч null
//   carCrash.sway(c,m,a,dt,W,soft)      качка кузова в обычной езде, только для показа
//   carCrash.stuck(m,a,dt,gas)          застряла ли: газ держат, а машина не сдвигается
//   const h=carCrash.hit(c,удар,ride)  портит только машину c и возвращает {zone,step,wheel,depth,met,events}
//   carCrash.parts(c), .lamps(c)  что болтается и треснуло, как светят фары. Отлетевшее и разбитое — c.lost
//   carCrash.repair(c,деньги)     цена и время ремонта: {price, pay, time} или null, если машина целая. carCrash.mend(c) — чинит
//   carCrash.refit(c,'spoiler')   на битую машину поставили новую купленную деталь
//   carCrash.pack(c)              повреждения простыми данными для сохранения и друзей, null у целой. Не больше 6 КБ
//   carCrash.unpack(i,данные)     машина из них, null — данные испорчены. Событий при этом нет
//   carCrash.renew(c,данные,ride) машина друга стала такой: {hits,events} — что с ней случилось с прошлого раза
//   Что именно оторвалось и разбилось в этот миг — h.events, см. tear()
//
// Пока m.run не пуст, машину ведёт запись: поза в m.pose, силы шин и мотора не считать. m.stage — что происходит:
//   ''       едет сама или короткий удар
//   'loose'  подбросило или накренило, сцены нет
//   'crash'  авария: сильнейший удар в этой записи или машина ложится на бок
//   'lying'  лежит или стоит так, что колёсам не за что зацепиться, и ждёт R. m.lying — то же самое
// Запись делает один расчёт: begin() ставит машину, extend() считает дальше, sample() даёт позу в любой миг. Кувырок,
// сцена и повтор берут их же, второго расчёта не нужно. Наперёд известно: run.flip — на какой секунде машина ляжет
// на бок, −1 — не ляжет; run.done — досчитано до конца; run.still — когда замрёт; run.tau — какая секунда идёт сейчас.
// run.keep — до какой секунды не отдавать руль, даже если машина уже встала на колёса: так ждёт сцена аварии, scene.js.
// Если в машину въезжает друг, запись начинается заново с этой позы, и flip, still и tau тоже; run.take — в который раз.
//
// удар = { p, dir, speed, kind, r, panel }, оси кузова: +X вправо, +Y вверх, −Z вперёд, метры, дорога на нуле
//   p      [x,y,z], точка удара
//   dir    [x,y,z], куда вдавливает металл, единичный вектор. Удар в лоб — [0,0,1]
//   speed  скорость поперёк препятствия, м/с
//   kind   tree | post | wall | ground | snow | car
//   r      радиус или полуширина препятствия, м
//   panel  номер панели кузова из sedans-data.js, −1 — неизвестна
// zone — часть кузова: front rear left right roof floor. step — ступень этого удара, 0–4.
// wheel — задетое колесо: wheelFL wheelFR wheelRL wheelRR (F перёд, R зад, потом L левое, R правое) или ''.
// depth — глубина вмятины, м: одна и для физики, и для вида. met — жёсткие места, в которые удар упёрся, см. HARD.
// Ломкое (столбик, знак) не останавливает: в hits есть broke — скорость, на которой оно не устояло, а speed — только
// потерянная, м/с. У такого твёрдого есть breaks(скорость, масса) → {lost, turn} или null, если устояло, см. fragile.js.
// Убирать сбитое из мира — дело того, кто зовёт move(), и сразу: на следующем шаге расчёт увидит его снова.
// row — имя ряда (пролёты одного забора, покрышки одной кучи): за один удар он отнимает скорость один раз.
// vx, vz — твёрдое сейчас едет: оно не стена, машина только толкает его, и важна скорость относительно него.
// mass — тяжёлое: удар его сдвигает, но твёрдым оно остаётся и на ходу. Его breaks() получает четвёртым, куда бьют, и отдаёт
// запись о сдвиге r. Удар приносит её в push, а расчёт сам везёт предмет дальше, см. раздел «Тяжёлое едет». Что из тяжёлого
// едет сейчас, move() отдаёт в tow: [{id, sec}], sec — сколько секунд прошло после последнего толчка.
// Большая куча снега не твёрдое, а рельеф с вязким снегом, см. heaps.js. Кузов вязнет в ней плавно, колёса стоят на плотном
// слое, вмятина остаётся. Удар о кучу — kind snow, pile: true и без id, один на въезд. dug — сколько снега вытеснено за этот шаг, м³, и
// откуда: {v,x,y,z} или null. Это для облака.
// c.zones — ступени, которые накопились в десяти зонах: шесть частей кузова и четыре колеса.
//
// Кто дополняет:
// — Всё, что помнит машина, лежит в её c, и только простыми данными: c целиком уходит в сохранение и друзьям.
//   Общих переменных «текущая машина» здесь нет, поэтому своя машина и машина друга считаются одинаково.
// — Мир (высота снега, твёрдое рядом) приходит аргументом, как solids в carImpact.move().
// — Math.random и часов здесь нет: одни и те же удары всегда дают одни и те же повреждения.
// — Разница между машинами — только в данных, по строке на машину в порядке models.
'use strict';
const carCrash=(()=>{
const node=typeof module==='object',impact=node?require('./impact.js'):carImpact,physics=node?require('./drive.js'):carPhysics,heaps=node?require('./heaps.js'):snowHeaps;
const clamp=(x,a,b)=>x<a?a:x>b?b:x,hyp=Math.hypot,dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
// Ступени 1–4 начинаются с этих скоростей поперёк препятствия, км/ч. Ниже первой только царапина, ступень 0.
const STEPS=[15,25,40,60];
// Колёса правой стороны: [x, z, радиус], м. Измерены на моделях, tools/check-game.mjs сверяет.
const WHEELS=[
 [[.767,-1.366,.321],[.767,1.366,.321]],
 [[.768,-1.364,.313],[.768,1.364,.313]],
 [[.789,-1.238,.323],[.789,1.238,.323]],
 [[.686,-1.202,.31],[.686,1.202,.31]],
 [[.763,-1.222,.328],[.75,1.222,.328]],
 [[.837,-1.214,.334],[.815,1.456,.346]],
 [[.765,-1.275,.332],[.765,1.275,.332]],
 [[.835,-1.32,.346],[.818,1.38,.349]],
 // У грузовика сзади две оси, для повреждений это одно колесо с каждой стороны.
 [[1.066,-2.49,.5],[1.066,1.72,.5],[1.066,2.84,.5]]
];
// Кузов: low и top — днище и крыша, roof — крыша вдоль машины, rail — высота, на которой удар держат лонжероны, м.
// at — крайние точки правой половины и середины, левая такая же. Обмер всех сеток модели: tools/measure-cars.mjs.
// У машины другого сложения ещё: tall — во сколько раз выше её подоконник и крыша, чем у легковой, 1; axles — колёса на мостах, их не отрывает; size — во сколько раз дальше от неё камера сцены, 1; h — высота центра масс с грузом,
// если она не та, что в drive.js; waist и wide — где кончается нижняя коробка, м, и какую долю ширины занимает верхняя; posts — верх стоек;
// steam — откуда идёт пар, если не из-под капота над мотором.
const SHELL=[
 {low:.16,top:1.37,roof:[-.27,1.22],rail:.309,at:[[0,.56,-2.22],[0,.99,2.4],[.77,.27,-2.11],[.74,.73,-1.95],[.84,.25,-1.95],[.8,.56,-2],[.77,.8,-1.74],[.55,1.3,-.12],[.79,.31,2.29],[.76,.63,2.4],[.67,.97,2.29],[.55,1.31,.99],[.73,.32,2.4]]},
 {low:.13,top:1.37,roof:[-.28,1.26],rail:.311,at:[[0,.46,-2.17],[0,.98,2.4],[.69,.16,-2.03],[.74,.49,-1.98],[.7,.69,-1.91],[.72,.77,-1.73],[.76,.15,-1.92],[.55,1.32,-.08],[.81,.2,2.19],[.79,.82,2.22],[.69,.94,2.36],[.55,1.33,.96],[.72,.23,2.34]]},
 {low:.12,top:1.22,roof:[-.28,1.09],rail:.285,at:[[0,.46,-2.23],[0,.48,2.31],[.75,.12,-2],[.74,.45,-2.02],[.68,.59,-2],[.74,.67,-1.81],[.81,.44,-1.89],[.84,.76,-1.44],[.54,1.19,-.04],[.81,.23,2.15],[.82,.52,2.16],[.78,.82,2.02],[.54,1.18,.85]]},
 {low:.22,top:1.41,roof:[-.43,1.14],rail:.369,at:[[0,.79,-1.81],[0,.88,2.2],[.74,.4,-1.77],[.75,.73,-1.74],[.76,.31,-1.57],[.62,1.31,-.33],[.72,.36,2.2],[.74,.78,2.18],[.54,1.34,.94]]},
 {low:.13,top:1.26,roof:[-.33,1],rail:.255,at:[[0,.43,-2.2],[0,.65,2.14],[.71,.15,-1.95],[.71,.44,-1.98],[.72,.76,-1.63],[.8,.13,-1.76],[.85,.45,-1.75],[.82,.75,-1.45],[.56,1.19,-.02],[.81,.19,1.61],[.87,.58,1.61],[.82,.74,1.59],[.5,1.18,.61],[.66,.27,1.98],[.67,.55,1.97],[.68,.74,1.86]]},
 {low:.12,top:1.2,roof:[-.56,.73],rail:.225,at:[[0,.49,-2.28],[0,.85,2.27],[.91,.12,-1.74],[.72,.65,-2],[.81,.69,-1.89],[.94,.56,-1.67],[.88,.72,-1.72],[.57,1.1,-.45],[.96,.15,1.87],[.95,.75,1.98],[.92,.88,1.88],[.84,.91,2.05]]},
 {low:.14,top:1.27,roof:[0,1.12],rail:.275,at:[[0,.5,-2.18],[0,.71,2.27],[.6,.19,-2.04],[.6,.5,-2.04],[.77,.72,-1.63],[.85,.16,-1.72],[.87,.54,-1.66],[.87,.73,-1.42],[.54,1.2,.02],[.79,.27,1.91],[.84,.53,1.9],[.82,.84,1.67],[.51,1.1,1.41],[.65,.72,2.16],[.54,.91,2.09]]},
 {low:.12,top:1.22,roof:[-.57,.96],rail:.223,at:[[0,.5,-2.42],[0,.87,2.21],[.76,.17,-2.22],[.72,.46,-2.22],[.88,.73,-1.73],[.87,.13,-2.01],[.98,.62,-1.72],[.63,1.1,-.35],[.97,.15,1.79],[.96,.78,1.85],[.87,.89,1.73],[.85,.2,2.02],[.86,.79,2.03],[.75,.85,2.1]]},
 // Грузовик: рама с бампером, над ней кабина, за ней фургон. Гружёный фургон высокий, поэтому центр масс выше, чем для езды в drive.js, но не настолько, чтобы класть его на ровном снегу.
 {low:.43,top:3.43,roof:[-3.5,3.6],rail:1.25,tall:2.4,size:1.45,axles:true,h:1.55,waist:1.6,wide:.97,steam:[0,.95,-3.9],posts:[[1.1,2.86,-3.6],[1.1,2.86,-1.62],[1.2,3.4,3.7]],
  at:[[0,.57,-3.77],[0,2.9,-3.67],[0,.55,3.92],[1.21,.44,-3.75],[1.21,.72,-3.75],[1.2,1.8,-3.69],[1.15,2.86,-3.62],[1.24,3.43,-1.43],[1.24,3.43,1.19],[1.24,3.43,3.85],[1.26,2.1,1.19],[1.24,.82,-1.43],[1.24,.82,3.85],[1.22,.47,3.9]]}
];
// Жёсткие места: [имя, центр, половины размеров, какую долю удара пропускает дальше, есть ли такое же слева].
// 0 — камень, 1 — пусто. Бампер, капот, середина крыльев и дверей мягкие, поэтому здесь их нет.
const MARK=[
 ['мотор',[0,.57,-1.41],[.27,.25,.34],.1],['передние лонжероны',[.5,.45,-1.47],[.045,.07,.52],.6,1],
 ['чашки передней подвески',[.58,.68,-1.34],[.12,.13,.15],.12,1],['передние колёса',[.77,.32,-1.37],[.1,.29,.29],.35,1],
 ['моторный щит',[0,.62,-.84],[.7,.34,.05],.12],['передние стойки',[.7,.6,-.78],[.06,.38,.06],.3,1],
 ['пороги',[.72,.27,.02],[.07,.075,.92],.55,1],['средние стойки',[.72,.72,.27],[.05,.44,.05],.62,1],
 ['пол и сиденья',[0,.32,.1],[.6,.14,.85],.15],['дуга крыши',[0,1.33,.25],[.52,.03,.05],.85],['рама лобового',[0,1.3,-.42],[.5,.03,.05],.82],
 ['задние колёса',[.77,.32,1.37],[.1,.29,.29],.35,1],['задние чашки',[.58,.72,1.38],[.12,.15,.16],.15,1],
 ['задние лонжероны',[.52,.44,1.95],[.045,.07,.38],.6,1],['бак и спинка дивана',[0,.5,1.32],[.55,.25,.12],.15]
];
// Пока у остальных машин та же карта, растянутая по осям, свесам, ширине и высоте. Своя карта — своя строка вместо fit().
function fit(i,motor){
 const {hw,hl,off}=impact.bodies[i],[[,f],[,r]]=WHEELS[i],X=hw/.89,Y=SHELL[i].top/1.37;
 const at=z=>z<-1.366?f+(z+1.366)/.884*(f-off+hl):z>1.366?r+(z-1.366)/1.144*(off+hl-r):z*(z<0?f/-1.366:r/1.366);
 return MARK.filter(o=>!motor||o[0]!=='мотор').map(([n,c,h,...o])=>{const a=at(c[2]-h[2]),b=at(c[2]+h[2]);return[n,[c[0]*X,c[1]*Y,(a+b)/2],[h[0]*X,h[1]*Y,(b-a)/2],...o]}).concat(motor?[['мотор',...motor,.1]]:[])
}
// У грузовика бескапотная кабина: за тонкой передней стенкой сразу мотор и рама, кабина на раме мягкая, фургон из тонкого листа.
const LORRY=[
 ['мотор',[0,1.05,-2.5],[.42,.42,.62],.1],['рама',[.43,.68,.15],[.05,.12,3.5],.5,1],['передние колёса',[1.07,.5,-2.49],[.14,.48,.48],.3,1],['задние колёса',[1.07,.5,2.28],[.14,.48,1.05],.3,1],
 ['пол кабины',[0,.95,-2.4],[1.1,.06,.7],.5],['передние стойки',[1.12,2.1,-3.55],[.06,.75,.07],.55,1],['задняя стенка кабины',[0,1.9,-1.6],[1.1,.95,.05],.35],['дуга крыши',[0,2.85,-2.6],[1.05,.04,.05],.85],
 ['передняя стенка фургона',[0,2.1,-1.4],[1.2,1.28,.04],.3],['борта фургона',[1.2,2.1,1.19],[.04,1.28,2.6],.45,1],['крыша фургона',[0,3.39,1.19],[1.2,.04,2.6],.6],['груз',[0,1.7,1.3],[1,.85,2.3],.1]
];
const HARD=[MARK,fit(1),fit(2),fit(3),fit(4,[[0,.5,1.64],[.3,.22,.28]]),fit(5,[[0,.5,.95],[.3,.25,.4]]),fit(6),fit(7,[[0,.55,1.11],[.3,.27,.33]]),LORRY];

const tallOf=i=>SHELL[i]?.tall||1;
const car=i=>({i,zones:{front:0,rear:0,left:0,right:0,roof:0,floor:0,wheelFL:0,wheelFR:0,wheelRL:0,wheelRR:0},hits:[],lost:[],none:[],spare:[],past:null});

function zoneOf([x,y,z]){
 if(Math.abs(y)>.6)return y<0?'roof':'floor';
 return Math.abs(z)>Math.abs(x)?z>0?'front':'rear':x>0?'left':'right'
}
// Колесо задето, если удар ближе полуметра от его центра и не выше арки.
function wheelOf(i,[x,y,z]){
 const w=WHEELS[i].find(([X,Z,R])=>Math.hypot(Math.abs(x)-X,z-Z)<.5&&y<R*2.5);
 return w?'wheel'+(w[1]<0?'F':'R')+(x<0?'L':'R'):''
}
// Повтор той же ступени поднимает зону на одну. Царапины не копятся, слабый удар после сильного ничего не меняет.
function raise(zones,k,step){if(step)zones[k]=Math.max(zones[k],step===zones[k]?Math.min(4,step+1):step)}

// ---------- Глубина ----------
// [скорость поперёк, м/с; глубина, м], между строками плавно. Крыша мягче: на неё ложится вся машина.
const DEEP=[[4.17,0],[5.5,.045],[7,.075],[11,.16],[16.7,.31],[22,.41],[30,.5]],ROOF=[[3,0],[4.5,.07],[6.5,.14],[10,.25],[16.7,.42],[25,.52]];
const SOFT={tree:1.45,post:1.3,wall:.8,car:.85,ground:.9,snow:.3};
function table(t,v){
 if(v<=t[0][0])return t[0][1];
 for(let i=1;i<t.length;i++)if(v<t[i][0]){const [a,b]=t[i-1],[c,d]=t[i];return b+(d-b)*(v-a)/(c-a)}
 return t[t.length-1][1]
}
// Высота, на которой записан удар о стену: .6 её высоты, но не выше этого. У легковой дальше уже стекло.
const midOf=i=>.5*tallOf(i);
const thin=h=>h.kind==='tree'||h.kind==='post',soil=h=>h.kind==='ground'||h.kind==='snow',onRoof=h=>soil(h)&&h.dir[1]<-.6&&h.p[1]>.8;
// Глубина по мягкому, без жёстких мест на пути.
const plain=h=>Math.min(thin(h)?.52:.46,table(onRoof(h)?ROOF:DEEP,h.speed)*(h.kind==='snow'&&h.p[1]>.6?onRoof(h)?.85:.55:SOFT[h.kind]||1)*(thin(h)&&Math.abs(h.dir[0])>.6?1.2:1));
// Дальше этого места металл не сминается, сколько ни бей, м от целого кузова: перёд и корма, борт, крыша, днище.
const limit=({dir:d,p})=>Math.abs(d[1])>.6?d[1]<0&&p[1]>.8?.55:.25:Math.abs(d[0])>Math.abs(d[2])?.62:.9;
// Оси поперёк удара: a — вдоль препятствия, b — вверх. У дерева и стены вертикаль свободна.
function across(d){const l=hyp(d[0],d[2]),a=l>.3?[-d[2]/l,0,d[0]/l]:unit([1-d[0]*d[0],-d[0]*d[1],-d[0]*d[2]]);return[a,[d[1]*a[2],d[2]*a[0]-d[0]*a[2],-d[1]*a[0]]]}
// Жёсткие места в осях удара: s — как глубоко начинаются, back — где кончаются, a и b — середина, A и B — половины размеров.
function bones(i,h,from){
 const [a,b]=across(h.dir),p=h.p,out=[];
 for(const [name,c,half,give,both] of HARD[i])for(const k of both?[1,-1]:[1]){
  const q=[c[0]*k-p[0],c[1]-p[1],c[2]-p[2]],on=e=>[dot(q,e),Math.abs(e[0])*half[0]+Math.abs(e[1])*half[1]+Math.abs(e[2])*half[2]],[s,S]=on(h.dir),[x,A]=on(a),[y,B]=on(b);
  out.push({name,both:!!both,give,s:s-S-from,back:s+S-from,a:x,A,b:y,B})
 }
 return out
}
// Насколько вдавит кузов и до каких жёстких мест достанет: [{name,s}], s — как глубоко это место.
// from — на сколько металл в этом месте уже вдавлен раньше: глубина и жёсткие места считаются от него.
function probe(i,h,from=0){
 const roof=onRoof(h),flat=soil(h),door=thin(h)&&Math.abs(h.dir[2])<=.6,r=h.r||(thin(h)?.2:.8),met=[],place=[];
 // Смятый металл уже сложен плотно: чем ближе к пределу, тем меньше он уступает.
 const full=from>.01?Math.min(plain(h),Math.max(0,limit(h)-from)*.6):plain(h);
 for(const o of bones(i,h,from)){
  if(o.s<0&&o.back<.1)continue;
  const over=Math.min(1,Math.max(0,Math.min(r,o.a+o.A)-Math.max(-r,o.a-o.A))/Math.min(2*r,2*o.A)),high=door?(.25+o.B-Math.abs(o.b))/.2:flat||h.kind==='car'?(.38+o.B-Math.abs(o.b))/.2:1,share=over*clamp(high,0,1);
  if(share>0)place.push({name:o.name,s:Math.max(0,o.s),share,give:r>.6&&o.both?Math.sqrt(o.give):o.give})
 }
 // До жёсткого места металл мнётся легко, дальше — только на ту долю, что оно пропускает.
 let D=full;for(const o of place.sort((x,y)=>x.s-y.s))if(D>o.s){D=o.s+(D-o.s)*(1-(1-(roof?Math.sqrt(Math.max(.6,o.give)):o.give))*o.share);if(o.share>.3&&!met.some(m=>m.name===o.name))met.push(o)}
 return{depth:Math.max(D,full*.5),met}
}
const crush=(i,h)=>{const r=probe(i,h);return{depth:r.depth,met:r.met.map(m=>m.name)}};

// ---------- Форма вмятины ----------
// Поле удара говорит, куда уходит каждая точка кузова. По нему же мнётся картинка в dents.js, поэтому форма у расчёта и вида одна.
const hash=n=>{const s=Math.sin(n*127.1+11.7)*43758.5453;return s-Math.floor(s)};
// Плавный шум −1…1 в пространстве, k — какой из шумов.
const cell=(x,y,z,k)=>{let h=Math.imul(x*374761393+y*668265263+z*1440662683+k*974634777,1274126177);h^=h>>>13;h=Math.imul(h,1103515245);return((h^h>>>16)>>>0)/2147483648-1};
function noise(x,y,z,k=0){
 const i=Math.floor(x),j=Math.floor(y),l=Math.floor(z);let a=x-i,b=y-j,c=z-l;a=a*a*(3-2*a);b=b*b*(3-2*b);c=c*c*(3-2*c);
 const q=(u,v,w)=>cell(i+u,j+v,l+w,k),m=(p,r,t)=>p+(r-p)*t;
 return m(m(m(q(0,0,0),q(1,0,0),a),m(q(0,1,0),q(1,1,0),a),b),m(m(q(0,0,1),q(1,0,1),a),m(q(0,1,1),q(1,1,1),a),b),c)
}
const mm=v=>Math.round(v*1e3)/1e3,smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t)};
// Верх стоек, [x, y, z] правой стороны: между ними складывается крыша. Пока у остальных машин стойки Mark II, растянутые как в fit().
const POSTS=SHELL.map((o,i)=>o.posts||[[.56,1.27,-.42],[.57,1.31,.27],[.5,1.27,.98]].map(([x,y,z])=>{const [a,b]=o.roof,[A,B]=SHELL[0].roof;return[x*impact.bodies[i].hw/.89,y*o.top/1.37,i?a+(z-A)/(B-A)*(b-a):z]}));
// h — запись об ударе из списка машины. s0 — где металл перед ударом, D — на сколько его вдавит дальше.
// at(x,y,z,o) даёт долю глубины 0…1 в точке кузова (−1 — далеко) и её место в осях удара: s вглубь, a поперёк, b вверх.
// lines и deck — заломы: прямые гребни на листе и на капоте с крышкой. pleat() — их высота в точке, snap() — сдвиг точки на гребень.
function field(i,h,s0=h.from,D=h.depth){
 // tall — высокая машина, cap — верх препятствия, которое ниже её стекла: над ним кабина цела. Высота записана в самом ударе, см. midOf().
 const tall=tallOf(i),cap=tall>1&&!thin(h)&&!soil(h)&&h.p[1]<midOf(i)?h.p[1]/.6:1e9;
 const d=h.dir,p=h.p,narrow=thin(h),r=h.r||(narrow?.2:.8),flat=soil(h),roof=onRoof(h),front=Math.abs(d[2])>.6,door=narrow&&!front&&!flat,[ax,up]=across(d),D0=plain(h);
 const w=narrow?(front?.22+.8*D0:.18+.95*D0):roof?.5+.8*D0:.3+.7*D0,L=(front?.28+2.35*D0:.2+1.9*D0)*(narrow?1:1.05),core=narrow?r*(door?.62:.45):r,seed=h.seed*7.3,M=.13;
 // Нужны только те жёсткие места, до которых доходит поле.
 const hard=bones(i,h,s0).filter(o=>Math.abs(o.a)-o.A<core+w*1.1+.1&&o.s<D+L&&o.back>-.3);
 // Линии излома: начало, конец, ширина склона с одной и с другой стороны, высота. Лист между ними остаётся плоским.
 const lines=[],deck=[],H=(i,j)=>hash(seed+i*7.7+j*3.1),line=(a0,b0,a1,b1,w0,w1,h,to=lines)=>to.push({a0,b0,u:a1-a0,v:b1-b0,l:(a1-a0)**2+(b1-b0)**2,w0,w1,h});
 if(door){const top=.92*tall-p[1],low=.24*tall-p[1],edge=core+w,mid=.57*tall-p[1]+.12*(H(0,9)-.5);
  // Четыре главных — от середины ложбины к углам двери, помельче — между ними и поперёк ложбины у верха и порога.
  for(const [i,k,e] of [[0,-1,top],[1,-1,low],[2,1,top],[3,1,low]]){const s0=H(i,1);line(k*(core+w*.05),mid+(e-mid)*(.05+.3*s0),k*edge*(.85+.35*H(i,2)),e+(mid-e)*.25*H(i,3),.05+.03*H(i,4),.13+.09*H(i,5),Math.min(.05,.13*D)*(.65+.5*H(i,6)))}
  for(let i=4;i<9;i++){const k=i%2?1:-1,b0=low+(top-low)*H(i,1),a0=k*(core+w*(.05+.45*H(i,2)));line(a0,b0,a0+k*w*(.35+.4*H(i,3)),b0+(H(i,4)-.5)*.42,.03+.02*H(i,5),.06+.05*H(i,6),(H(i,7)<.4?-1:1)*Math.min(.018,.055*D)*(.6+.6*H(i,8)))}}
 // Плоский удар в борт: перелом вдоль машины на высоте бампера и косые к углам пятна.
 else if(!front&&!flat&&Math.abs(d[0])>.6){const y0=.5-p[1]+.1*(H(0,1)-.5),e=core*.8;line(-e*(.8+.3*H(0,2)),y0-.05,e*(.8+.3*H(0,3)),y0+.05*H(0,4),.06,.17,-Math.min(.045,.3*D));
  for(let i=1;i<7;i++){const k=i%2?1:-1,t=i<3?1:i<5?-1:0,a0=k*core*(.15+.45*H(i,1));line(a0,y0+t*.06,k*(core+w*(.2+.5*H(i,2))),t?y0+t*(.2+.18*H(i,3)):y0+.3*(H(i,3)-.5),.04+.03*H(i,4),.1+.08*H(i,5),(H(i,6)<.35?-1:1)*Math.min(.03,.2*D)*(.6+.6*H(i,7)))}}
 // Крыша складывается прямыми гранями: от места удара к верху стоек и между соседними стойками.
 else if(roof){const at=q=>[ax,up].map(e=>(q[0]-p[0])*e[0]+(q[1]-p[1])*e[1]+(q[2]-p[2])*e[2]),far=core+w*1.5,h0=Math.min(.045,.2*D);
  const near=(POSTS[i]||[]).flatMap(q=>[at(q),at([-q[0],q[1],q[2]])]).map(q=>[hyp(...q),...q]).filter(q=>q[0]>.3).sort((x,y)=>x[0]-y[0]);
  // К трём ближним стойкам и к одной через крышу — по одному длинному залому.
  [near[0],near[1],near[2],near[4]].forEach((q,i)=>{if(!q)return;const [m,a,b]=q,k=Math.min(1,far/m),c=.08+.1*H(i,1),t=.25*(H(i,2)-.5);line(c*(a/m-t*b/m),c*(b/m+t*a/m),a*k*.94,b*k*.94,.05+.03*H(i,3),.2+.12*H(i,4),(i===2?-1:1)*h0*(.8+.4*H(i,5)))});
  // Перемычка между ближними стойками: край провала.
  if(near[2]){const [,a,b]=near[0],[,x,y]=near[2],o=.45+.2*H(5,1);line((a*.9+x*.1)*o,(b*.9+y*.1)*o,(a*.1+x*.9)*o,(b*.1+y*.9)*o,.05,.16,h0*.8)}}
 // Капот и крышка ломаются веером от выемки к углам: те же линии, но в плоскости листа, поперёк и вглубь.
 else if(front&&!flat){const far=Math.min(1.15,.45+2*D),c0=narrow?.1:core*.55;
  for(const [i,k] of [[0,-1],[1,1]]){line(k*c0*(.7+.5*H(i,21)),D*.9+.05,k*(.42+.22*H(i,22)),far*(.8+.25*H(i,23)),.06+.03*H(i,24),.2+.1*H(i,25),Math.min(.05,.12*D)*(.75+.5*H(i,26)),deck);line(k*(c0+w*.35),D*.5+.06,k*(.5+.2*H(i,27)),D+.2+.25*H(i,28),.04+.02*H(i,29),.12+.06*H(i,30),(H(i,31)<.5?-1:1)*Math.min(.03,.08*D),deck)}
  line(-.35-.2*H(2,21),D+.12+.15*H(2,22),.35+.2*H(2,23),D+.12+.15*H(2,24),.05,.16,-Math.min(.035,.09*D),deck)}
 // У земли край пятна — неровный шестиугольник, у остального — полоса по высоте.
 const turn=Array.from({length:6},(_,i)=>{const t=(i+.7*H(i,11))*1.047+seed;return[Math.cos(t),Math.sin(t),.9+.25*H(i,12)]});
 const poly=(a,b)=>{let m=0;for(const [c,s,k] of turn)m=Math.max(m,(a*c+b*s)*k);return m};
 const nose=s0+D;
 return{d,p,ax,up,w,L,r,tall,narrow,lines,deck,door,flat,roof,D,s0,front,core,
  // Как глубоко должен уйти металл в стороне a, b от удара, чтобы не остаться внутри препятствия. −9 — препятствия там нет.
  // Ствол круглый, а сразу за ним лист идёт откосом: вплотную к боку дерева железо не ложится.
  need(a,b,y){
   const m=a<0?-a:a;if(m>(narrow?r*3.5:r)||flat&&(b>r||b<-r)||roof&&y<1.04*tall||y>cap+.1)return -9;
   return narrow?nose-r+(m<r*.72?Math.sqrt(r*r-m*m):r*.694-(m-r*.72)*1.05):nose
  },
  pleat(a,b,set=lines){let o=0;for(const q of set){const x=a-q.a0,y=b-q.b0,t=(x*q.u+y*q.v)/q.l;if(t<-.04||t>1.04)continue;const e=(x*q.v-y*q.u)/Math.sqrt(q.l),k=Math.abs(e)/(e>0?q.w0:q.w1);if(k<1)o+=q.h*(1-k)*Math.min(1,(t+.04)*6,(1.04-t)*2.2)}return o},
  snap(a,b,lim,o,set=lines){o.a=o.b=0;for(const q of set){const x=a-q.a0,y=b-q.b0,t=(x*q.u+y*q.v)/q.l;if(t<.02||t>.98)continue;const m=Math.sqrt(q.l),e=(x*q.v-y*q.u)/m;if(Math.abs(e)<lim){lim=Math.abs(e);o.a=-e*q.v/m;o.b=e*q.u/m}}},
  at(x,y,z,o){
   const X=x-p[0],Y=y-p[1],Z=z-p[2],s=X*d[0]+Y*d[1]+Z*d[2]-s0,a=X*ax[0]+Y*ax[1]+Z*ax[2],b=X*up[0]+Y*up[1]+Z*up[2];o.s=s;o.a=a;o.b=b;
   let q=Math.max(0,(flat?poly(a,b):Math.abs(a))-core)/w,g=Math.max(0,s)/L;if(q>1.75||g>1.75||q+g>2.2){o.g=g;o.q=q;return o.u=-1}
   const wob=1+.22*noise(x*2.3+seed,y*2.3,z*2.3);q*=wob;g*=wob;
   o.g=g;o.q=q;let u=1-Math.pow(Math.pow(q,1.25)+Math.pow(g,1.25),.8);if(u>0){if(door)u*=.62+.38*u;else if(narrow)u*=.7+.3*u}
   // Крыша уже дверей и держится на стойках: при ударе в бок ей достаётся меньше.
   const e=y/tall;if(u>0&&e>.92&&Math.abs(d[0])>.6)u*=1-.62*smooth(.92,1.3,e);
   // Удар по крыше складывает стойки, а двери ниже подоконника не трогает.
   if(u>0&&roof)u*=smooth(.95,1.2,e);if(u>0&&y>cap)u*=1-smooth(cap,cap+.4,y);
   // Металл доходит до жёсткого места, упирается и дальше едет только вместе с ним. Рядом с ним — плавно обтекает.
   o.k=0;if(u>0){let m=D*u;for(let i=0;i<hard.length;i++){const c=hard[i],qa=Math.abs(a-c.a)-c.A;if(qa>M)continue;const qb=Math.abs(b-c.b)-c.B;if(qb>M)continue;const gap=c.s>s?c.s-s:s>c.back?Math.min(m,(s-c.back)*.25):0;if(m<=gap)continue;
     const e=Math.max(0,qa)/M,f=Math.max(0,qb)/M,l=1-Math.min(1,e*e+f*f);if(l<=0)continue;const n=gap+(m-gap)*c.give;m+=(n-m)*l;if(l>o.k)o.k=l}u=m/D}
   return o.u=u
  },
  // Сдвигает точки Y с номерами ids, отмечает их в hot и возвращает, сдвинулось ли что-нибудь. even — поле без неровностей: так едет то, что под листами.
  // Формула та же, что в at(), только без шума и записей о месте: точек у мотора и салона десятки тысяч, и всё это в кадре удара.
  // Корни вместо pow(…,1.25) расходятся с ним в шестнадцатом знаке, а место точки хранит семь.
  carry(Y,ids,even,hot){
   let any=false;
   if(!even){for(let n=0;n<ids.length;n++){const i=ids[n]*3,u=this.at(Y[i],Y[i+1],Y[i+2],place);if(u<=0)continue;any=true;hot[ids[n]]=1;const m=D*u;Y[i]+=d[0]*m;Y[i+1]+=d[1]*m;Y[i+2]+=d[2]*m}return any}
   const [dx,dy,dz]=d,[px,py,pz]=p,[ux,uy,uz]=ax,[vx,vy,vz]=up,side=Math.abs(dx)>.6,N=hard.length,B=new Float64Array(N*7);hard.forEach((c,i)=>B.set([c.a,c.A,c.b,c.B,c.s,c.back,c.give],i*7));
   for(let n=0;n<ids.length;n++){
    const i=ids[n]*3,y=Y[i+1],X=Y[i]-px,V=y-py,Z=Y[i+2]-pz,s=X*dx+V*dy+Z*dz-s0;if(s>=L)continue;
    const a=X*ux+V*uy+Z*uz,b=X*vx+V*vy+Z*vz,q=Math.max(0,(flat?poly(a,b):Math.abs(a))-core)/w;if(q>=1)continue;
    const g=Math.max(0,s)/L,t=q*Math.sqrt(Math.sqrt(q))+g*Math.sqrt(Math.sqrt(g));if(t>=1)continue;
    let u=1-Math.pow(t,.8);if(door)u*=.62+.38*u;else if(narrow)u*=.7+.3*u;
    const v=y/tall;if(side&&v>.92)u*=1-.62*smooth(.92,1.3,v);if(roof)u*=smooth(.95,1.2,v);if(y>cap)u*=1-smooth(cap,cap+.4,y);if(u<=0)continue;
    let m=D*u;for(let k=0;k<B.length;k+=7){
     const e=Math.abs(a-B[k])-B[k+1];if(e>M)continue;const f=Math.abs(b-B[k+2])-B[k+3];if(f>M)continue;
     const c=B[k+4],r=B[k+5],gap=c>s?c-s:s>r?Math.min(m,(s-r)*.25):0;if(m<=gap)continue;
     const h=Math.max(0,e)/M,j=Math.max(0,f)/M,l=1-Math.min(1,h*h+j*j);if(l<=0)continue;m+=(gap+(m-gap)*B[k+6]-m)*l}
    any=true;hot[ids[n]]=1;m=D*(m/D);Y[i]+=dx*m;Y[i+1]+=dy*m;Y[i+2]+=dz*m}
   return any
  }}
}
// Где сейчас точка p целого кузова: каждый удар списка сдвигает её дальше.
const fields=new WeakMap(),place={s:0,a:0,b:0,g:0,q:0,u:0,k:0};
const fieldOf=(i,h)=>{let f=fields.get(h);if(!f)fields.set(h,f=field(i,h));return f};
function carry(i,h,q,y){ // y — высота точки на целом кузове
 const f=fieldOf(i,h),u=f.at(q[0],q[1],q[2],place),m=u>0?f.D*u:0,s=place.s+f.s0+m,k=m+Math.max(0,s>-.6?f.need(place.a,place.b,y)-s:0);
 if(k>0)for(let e=0;e<3;e++)q[e]+=f.d[e]*k;return q
}
function dented(c,p){const q=[...p];for(const h of c.hits)if(h.depth)carry(c.i,h,q,p[1]);return q}
// Крышу сминает не ровно вниз, а чуть к середине.
const lean=({p:[x,,z],dir:d})=>unit([d[0]-(Math.abs(x)<.1?hash(mm(x)*7.1+mm(z)*3.3)-.5:Math.sign(x))*.3,d[1],d[2]]).map(mm);
// На сколько металл в месте удара h уже ушёл вглубь. Препятствие шириной r встретит сперва то, что осталось ближе.
function gone(c,h){
 if(!c.hits.some(q=>q.depth))return 0;
 if(onRoof(h))h={...h,dir:lean(h)};
 const {hw,hl,off}=impact.bodies[c.i],[a,b]=across(h.dir),w=Math.min(h.r||.2,.9);let low=9;
 const e=soil(h)?.9:1;
 for(const [j,k] of soil(h)?[[0,0],[1,0],[-1,0],[0,1],[0,-1]]:[[0,0],[1,0],[-1,0],[.5,0],[-.5,0]]){
  const p=[clamp(h.p[0]+(a[0]*j+b[0]*k)*w*e,-hw,hw),h.p[1]+(a[1]*j+b[1]*k)*w*e,clamp(h.p[2]+(a[2]*j+b[2]*k)*w*e,off-hl,off+hl)],q=dented(c,p),o=soil(h)?h.p:p;
  // Ствол круглый: по бокам он дальше от металла, чем серединой.
  low=Math.min(low,dot([q[0]-o[0],q[1]-o[1],q[2]-o[2]],h.dir)+(thin(h)?w*(1-Math.sqrt(1-j*j)):0))
 }
 return Math.max(0,low)
}

// Сдвигает точку вдоль удара d на грань целой коробки: ствол мог уже войти внутрь, а глубина считается от целого кузова.
function onSkin(i,p,d){
 if(Math.abs(d[1])>.6)return p;const {hw,hl,off}=impact.bodies[i];let a=-9,b=9;
 for(const [x,v,l] of [[p[0],d[0],hw],[p[2]-off,d[2],hl]]){if(Math.abs(v)<1e-3){if(Math.abs(x)>l+.05)return p;continue}const s=(-l-x)/v,e=(l-x)/v;a=Math.max(a,Math.min(s,e));b=Math.min(b,Math.max(s,e))}
 return a>b||Math.abs(a)>.8?p:[p[0]+d[0]*a,p[1]+d[1]*a,p[2]+d[2]*a]
}

// ---------- Список ударов ----------
// Запись об ударе: {p, dir, speed, kind, r, seed, depth, from}. Всё — простые числа, форма кузова выводится только из них.
//   depth  на сколько удар вдавил металл, м; 0 — царапина, форму она не меняет
//   from   на сколько металл в этом месте уже был вдавлен до него
//   seed   зерно случайности: рисунок складок. Записано в самом ударе, поэтому номер в списке ни на что не влияет
const near=(a,b)=>hyp(a.p[0]-b.p[0],a.p[1]-b.p[1],a.p[2]-b.p[2])<.35&&dot(a.dir,b.dir)>.6;
const SCRATCHES=24;
function note(c,h,depth,from){
 const n=c.hits.length,m={p:h.p.map(mm),dir:h.dir.map(mm),speed:Math.round(h.speed*100)/100,kind:h.kind,r:mm(h.r||(thin(h)?.2:.8)),seed:0,depth,from:mm(from)};
 if(depth<(from>.01?.01:.003)){
  // Поцарапанное место второй раз запоминать незачем, целиком исцарапанную машину тоже.
  m.depth=m.from=0;if(c.hits.some(q=>near(q,m)&&soil(q)===soil(m)&&q.speed>m.speed*.7)||c.hits.filter(q=>!q.depth).length>=SCRATCHES)return null
 }
 m.seed=mm(1+n+60*hash(m.p[0]*3.17+m.p[1]*5.71+m.p[2]*7.93+m.dir[0]*11.3+m.dir[2]*13.7+m.speed*.619));
 if(m.depth&&onRoof(m))m.dir=lean(m);
 // Зерно у каждого удара своё: по нему картинка узнаёт удар в списке.
 while(c.hits.some(q=>q.seed===m.seed))m.seed=mm(m.seed+.37);
 c.hits.push(m);return m
}
function strike(c,h){
 h={...h,p:onSkin(c.i,h.p,h.dir)};
 const kmh=h.speed*3.6,step=STEPS.filter(v=>kmh>=v).length,zone=zoneOf(h.dir),wheel=wheelOf(c.i,h.p),from=h.from??gone(c,h),r=probe(c.i,h,from),depth=step?mm(h.depth??r.depth):0;
 raise(c.zones,zone,step);if(wheel)raise(c.zones,wheel,step);
 return{zone,step,wheel,depth,met:r.met.filter(m=>m.s<depth).map(m=>m.name),mark:note(c,h,depth,from)}
}
// ride — как машина двигалась в этот миг, см. thrown(). Можно не передавать.
function hit(c,h,ride){
 const s=strain(c),was={load:{...s.load},cracks:webs(s)},r=strike(c,h);r.events=r.mark&&r.mark.depth?tear(c,r,ride,was):[];
 // Запись уже решила, какое колесо оторвало: у неё оно больше не держит машину. Плоский удар решает здесь.
 const k=h.rip??rip(c,h,r.step,r.depth);if(k&&!bare(c,k))r.events.push(wheelLoss(c,k,h,r.mark,ride));if(c.hits.length>KEEP)forget(c);return r
}

// Список не растёт без конца: вмятин в нём не больше KEEP. Забывается та из самых слабых, без которой кузов меняется меньше всего,
// а её глубину берут на себя соседние удары. С деталями и стёклами от этого ничего не случается, см. freeze(). Помятый габарит и
// картинка помнят форму, которая была, поэтому на глазах у игрока ничего не сдвигается: чуть другой она станет после перезапуска.
const KEEP=60,WEAK=8;
// Где сейчас точка каждого удара из списка, с учётом и забытых: {n — сколько ударов учтено, at: зерно → {q, y}}.
const spots=new WeakMap();
function track({i,hits:l}){
 let t=spots.get(l);if(!t)spots.set(l,t={n:0,at:new Map()});
 for(;t.n<l.length;t.n++){const h=l[t.n];if(!h.depth)continue;for(const o of t.at.values())carry(i,h,o.q,o.y);t.at.set(h.seed,{q:dented({i,hits:l.slice(0,t.n+1)},h.p),y:h.p[1]})}
 return t
}
function forget(c){
 const {i,hits:l}=c,deep=l.filter(h=>h.depth);if(deep.length<=KEEP)return;
 const t=track(c),far=(a,b)=>hyp(a.p[0]-b.p[0],a.p[1]-b.p[1],a.p[2]-b.p[2]),shift=(a,b)=>hyp(a[0]-b[0],a[1]-b[1],a[2]-b[2]);let least=9,out,weak;
 // Последний удар ещё на глазах у игрока, его не трогаем.
 for(const h of deep.slice(0,-1).sort((a,b)=>a.depth-b.depth).slice(0,WEAK)){
  const left=l.filter(q=>q!==h),[a,b]=across(h.dir),w=Math.min(.5,h.r)+.05;let d=0;
  for(const p of [[0,0],[w,0],[-w,0],[0,.2],[0,-.2]].map(([x,y])=>h.p.map((v,e)=>v+a[e]*x+b[e]*y)).concat(left.filter(q=>q.depth&&far(q,h)<.9).map(q=>q.p)))d=Math.max(d,shift(dented(c,p),dented({i,hits:left},p)));
  if(d<least){least=d;out=left;weak=h}
 }
 out.forEach((h,k)=>{
  if(!h.depth||h===l.at(-1)||far(h,weak)>1.3)return;const o=t.at.get(h.seed).q,q=dented({i,hits:out},h.p),e=dot([o[0]-q[0],o[1]-q[1],o[2]-q[2]],h.dir);
  if(Math.abs(e)>.006)out[k]={...h,depth:mm(clamp(h.depth+e*.8,.01,.7))}
 });
 const old=strain(c),skin=(outline(c),shapes.get(l)),n=out.length,last=out[n-1];c.hits=out;
 t.at.delete(weak.seed);spots.set(out,{n,at:t.at});strains.set(out,{...old,n,last});shapes.set(out,{...skin,n,last});freeze(c)
}

// ---------- Детали, стёкла и фары ----------
// Что болтается, отлетело и разбилось. Мера одна на всё: на сколько метров удар сдвинул металл в точках at, и это тот же
// сдвиг, что виден на кузове. Сдвиги копятся по списку ударов: набралось give — деталь сорвало с одного крепления и она
// болтается, набралось в last раз больше — отлетела. jolt — скорость удара, м/с, при которой её отрывает одним рывком.
//   ties  крепления; деталь повисает на том, что дальше от удара. tear — слабее этой ступени не отлетит
//   out — на сколько она торчит вбок из кузова, м: машина, которая упала на этот бок, сомнёт её землёй на столько
//   with  что уходит вместе с ней, m — масса, кг, fly — как отбрасывает: [навстречу удару, в сторону, вверх, доля скорости машины]
// glass — стёкла и фары: разбиваются, когда металл вокруг них сдвинуло на give. screen — лобовое: трескается, но держится.
// Имена с L — левая сторона, правая строится такой же. Левая сторона — минус по x.
// Машины без своей строки пока ничего не теряют. Новая машина — новая строка здесь и её куски в parts.js.
const sides=o=>Object.fromEntries(Object.entries(o).flatMap(([k,q])=>{if(!k.endsWith('L'))return[[k,q]];
 const flip=l=>l&&l.map(([x,...o])=>[-x,...o]),r={...q,at:flip(q.at)};if(q.ties)r.ties=flip(q.ties);if(q.with)r.with=q.with.map(n=>n.replace(/L$/,'R'));return[[k,q],[k.slice(0,-1)+'R',r]]}));
const PARTS=[{
 parts:sides({
  bumperF:{at:[[0,.45,-2.2],[-.7,.45,-2.05],[.7,.45,-2.05]],ties:[[-.72,.5,-1.78],[.72,.5,-1.78]],give:.09,last:3,jolt:16,with:['plateF'],m:6.5,fly:[.16,.07,.03,.4]},
  bumperR:{at:[[0,.45,2.47],[-.7,.45,2.25],[.7,.45,2.25]],ties:[[-.72,.5,1.78],[.72,.5,1.78]],give:.09,last:3,jolt:16,with:['plateR'],m:6.5,fly:[.16,.07,.03,.4]},
  hood:{at:[[0,.76,-2.1],[-.5,.76,-1.95],[.5,.76,-1.95],[0,.9,-1.4]],ties:[[0,.965,-.985]],give:.17,last:3.1,jolt:27,m:17,fly:[.03,.05,.22,.45]},
  lid:{at:[[0,.95,2.42],[-.5,.9,2.36],[.5,.9,2.36]],ties:[[0,1.02,1.87]],give:.17,last:3.3,jolt:25,with:['spoiler'],m:13,fly:[.03,.05,.22,.55]},
  spoiler:{at:[[0,1.04,2.38],[-.5,1.04,2.34],[.5,1.04,2.34]],ties:[[-.5,1.02,2.3],[.5,1.02,2.3]],give:.12,last:2.2,jolt:16,m:3,fly:[.05,.09,.12,.55]},
  grille:{at:[[0,.67,-2.14],[-.35,.67,-2.12],[.35,.67,-2.12]],ties:[[-.38,.7,-2.1],[.38,.7,-2.1]],give:.1,last:1.8,jolt:16,m:.8,fly:[.1,.09,.12,.3]},
  plateF:{at:[[0,.455,-2.22]],ties:[[-.2,.48,-2.22],[.2,.48,-2.22]],give:.05,last:1.7,jolt:14,m:.2,fly:[.1,.09,.12,.3]},
  plateR:{at:[[0,.47,2.49]],ties:[[-.2,.5,2.49],[.2,.5,2.49]],give:.05,last:1.7,jolt:14,m:.2,fly:[.1,.09,.12,.3]},
  mirrorL:{at:[[-.8,.98,-.55]],ties:[[-.76,.98,-.55]],give:.03,last:3,jolt:12,m:1,fly:[.05,.09,.09,.75]},
  sillL:{at:[[-.84,.25,-.6],[-.84,.25,0],[-.84,.25,.65]],ties:[[-.84,.25,-.85],[-.84,.25,.9]],give:.045,last:2.6,jolt:14,m:2.5,fly:[.02,.12,.03,.55]},
  wingL:{at:[[-.8,.6,-1.75],[-.85,.7,-1.35],[-.82,.6,-.92]],ties:[[-.8,.85,-.95],[-.82,.35,-.92],[-.7,.8,-1.7]],give:.08,last:2.2,jolt:18,tear:4,m:4.5,fly:[.03,.12,.03,.5]},
  // Дверь держат петли: одним ударом её срывает только на огромной скорости, обычно её лишь мнёт и клинит.
  doorFL:{at:[[-.85,.6,-.3],[-.85,.6,-.7],[-.85,.6,.1]],ties:[[-.82,.6,-.76]],give:.25,last:2.7,jolt:22,tear:4,with:['mirrorL','glassFL'],m:27,fly:[.02,.12,.03,.55]},
  doorRL:{at:[[-.85,.6,.7],[-.85,.6,.4],[-.85,.6,1]],ties:[[-.82,.6,.28]],give:.25,last:2.7,jolt:22,tear:4,with:['glassRL'],m:27,fly:[.02,.12,.03,.55]}
 }),
 glass:sides({
  glassFL:{at:[[-.78,.94,-.55],[-.78,.94,-.2],[-.78,.94,.2],[-.6,1.28,-.1]],give:.07},glassRL:{at:[[-.78,.94,.35],[-.78,.94,.7],[-.74,1,1.1],[-.6,1.28,.65]],give:.07},
  glassB:{at:[[0,1.03,1.85],[-.6,1.03,1.75],[.6,1.03,1.75],[0,1.3,1.08],[-.5,1.28,1.1],[.5,1.28,1.1]],give:.05},
  lampL:{at:[[-.42,.69,-2.1],[-.62,.69,-2.02],[-.78,.69,-1.85]],give:.035},tailL:{at:[[-.3,.79,2.43],[-.6,.79,2.36],[-.77,.79,2.2]],give:.035}
 }),
 screen:{at:[[0,.96,-.93],[-.4,.965,-.87],[.4,.965,-.87],[-.73,.98,-.7],[.73,.98,-.7],[-.62,1.17,-.45],[.62,1.17,-.45],[-.5,1.29,-.25],[.5,1.29,-.25],[0,1.3,-.22]],give:.02}
}];
// Грузовик. Его повреждения живут до конца рейса, поэтому ремонта у него нет, а repair() — готовая оценка для вычета из награды.
PARTS[impact.TRUCK]={
 parts:sides({
  bumperF:{at:[[0,.57,-3.75],[-.85,.57,-3.74],[.85,.57,-3.74]],ties:[[-.9,.6,-3.52],[.9,.6,-3.52]],give:.13,last:2.9,jolt:17,m:38,fly:[.1,.05,.03,.45]},
  bumperR:{at:[[0,.55,3.9],[-.95,.55,3.88],[.95,.55,3.88]],ties:[[-.9,.6,3.7],[.9,.6,3.7]],give:.13,last:2.9,jolt:17,m:26,fly:[.1,.05,.03,.45]},
  grille:{at:[[0,1.27,-3.74],[-.6,1.27,-3.74],[.6,1.27,-3.74]],ties:[[-.7,1.5,-3.7],[.7,1.5,-3.7]],give:.13,last:2.2,jolt:17,m:5,fly:[.1,.08,.1,.35]},
  mirrorL:{at:[[-1.5,2.21,-3.39],[-1.3,2.44,-3.38]],ties:[[-1.2,2.44,-3.38]],give:.05,last:3,jolt:12,out:.25,m:4,fly:[.05,.09,.07,.7]}
 }),
 glass:sides({
  glassL:{at:[[-1.22,2.2,-2.5],[-1.22,1.85,-1.95],[-1.22,1.85,-3.1],[-1.22,2.55,-2.5]],give:.1},
  lampL:{at:[[-.98,1.19,-3.73],[-.84,1.19,-3.73],[-1.13,1.19,-3.73]],give:.045},tailL:{at:[[-.92,.78,3.87],[-.7,.78,3.87],[-1.14,.78,3.87]],give:.045}
 }),
 screen:{at:[[0,1.76,-3.72],[-.6,1.76,-3.72],[.6,1.76,-3.72],[-1.1,1.78,-3.7],[1.1,1.78,-3.7],[-1.1,2.64,-3.7],[1.1,2.64,-3.7],[0,2.66,-3.72]],give:.06},most:1500
};
const BARE={parts:{},glass:{},screen:null},dataOf=i=>PARTS[i]||BARE;
// Сколько накопилось у каждой детали по списку ударов. Считается один раз на удар, сама машина помнит только c.past, см. forget().
const strains=new WeakMap();
function strain(c){
 const l=c.hits,D=dataOf(c.i),past=c.past;let s=strains.get(l);
 if(!s||s.n>l.length||s.n&&l[s.n-1]!==s.last){
  s={n:0,last:null,load:{},hold:{},at:{},cracks:[]};for(const [k,o] of Object.entries({...D.parts,...D.glass,screen:D.screen}))if(o)s.at[k]=o.at.map(p=>[...p]);strains.set(l,s)
 }
 while(s.n<l.length){
  const h=s.last=l[s.n++],known=past&&s.n<=past.n;let n=0;
  if(h.depth)for(const k in s.at){
   const o=D.parts[k]||D.glass[k]||D.screen;let pull=0,from=null;n++;
   s.at[k].forEach((q,j)=>{const [x,y,z]=q;carry(c.i,h,q,o.at[j][1]);const d=hyp(q[0]-x,q[1]-y,q[2]-z);if(d>pull){pull=d;from=o.at[j]}});if(known)continue;
   if(o.out&&soil(h)&&h.dir[0]*o.at[0][0]<-.7&&h.p[1]>o.at[0][1]){pull=Math.max(pull,o.out);from=o.at[0]}
   const was=s.load[k]||0;if(!(pull>.002||o.jolt&&was>=1))continue;
   s.load[k]=was+(pull/o.give+(o.jolt?(h.speed/o.jolt)**2:0))*(.93+.14*hash(h.seed*1.7+n));
   if(k==='screen'&&s.load[k]>=1&&pull>o.give/2)crack(s.cracks,o,from,pull,h.seed);
   // Повисает на дальнем от удара креплении, дальше оно уже не меняется.
   if(o.ties&&was<1&&from)s.hold[k]=o.ties.reduce((a,b)=>hyp(b[0]-from[0],b[1]-from[1],b[2]-from[2])+(hash(h.seed+n)-.5)*.02>hyp(a[0]-from[0],a[1]-from[1],a[2]-from[2])?b:a)
  }
  if(known&&s.n===past.n)Object.assign(s,settled(past))
 }
 return s
}
const settled=({load,hold,cracks})=>({load:{...load},hold:{...hold},cracks:cracks.map(q=>({...q}))});
// Запоминает состояние деталей на этот миг в c.past: {n — сколько ударов списка в нём учтено, load, hold, cracks}. Дальше оно
// от первых n ударов не зависит, их можно менять.
function freeze(c){
 const s=strain(c),o=settled(s);for(const k in o.load)o.load[k]=Math.floor(o.load[k]*1e3)/1e3;
 c.past={n:c.hits.length,...o};Object.assign(s,settled(o));return c.past
}
// Паутина на лобовом начинается от того края, который повело. Рядом со старой новая не нужна: растёт старая.
function crack(list,o,from,pull,seed){
 const mid=[0,1,2].map(e=>o.at.reduce((a,p)=>a+p[e],0)/o.at.length),k=.1+.25*hash(seed*2.3),p=from.map((v,e)=>mm(v+(mid[e]-v)*k)),r=mm(clamp(.45+pull*2,0,.95)),haze=mm(clamp(pull*2.5,.12,.6));
 const near=list.map(q=>[hyp(q.p[0]-p[0],q.p[1]-p[1],q.p[2]-p[2]),q]).sort((a,b)=>a[0]-b[0])[0];
 if(near&&(near[0]<.3||list.length>2)){near[1].r=Math.max(near[1].r,r);near[1].haze=Math.max(near[1].haze,haze)}else list.push({p,r,haze})
}
// Что с деталями сейчас: loose — болтаются, {имя: {k — насколько сорвана, 0…1, hold — точка, на которой держится}};
// cracks — паутины на лобовом, до трёх: {p — середина, r — радиус, м, haze — белёсость, 0…1}.
// Отлетевшее и разбитое — в c.lost. Чего у машины нет (спойлер и обвес не куплены), игра перечисляет в c.none.
function parts(c){
 const s=strain(c),loose={};for(const [k,o] of Object.entries(dataOf(c.i).parts))if(s.load[k]>=1&&!c.lost.includes(k)&&!c.none.includes(k))loose[k]={k:Math.min(1,(s.load[k]-1)/(o.last-1)),hold:s.hold[k]};
 return{loose,cracks:s.cracks}
}
// Сила света каждой фары и фонаря, 0…1. Последняя фара, даже разбитая, немного светит: ночью надо доехать до гаража.
const DIM=.3;
function lamps({lost}){
 const at=k=>lost.indexOf('lamp'+k),l=at('L'),r=at('R'),on=(a,b)=>a<0?1:b>=0&&a>b?DIM:0;
 return{L:on(l,r),R:on(r,l),tailL:+!lost.includes('tailL'),tailR:+!lost.includes('tailR')}
}
// События удара, который только что попал в список: что случилось, с какой деталью, где и с какой скоростью. Единственное место,
// где детали теряются: обломки, звук и друзья берут отсюда, а не считают сами. Имена потерянного и разбитого уходят в c.lost.
//   {what, part, p, v, w, speed, with}   what — loose сорвало с крепления и болтается, lost отлетела, broken разбилось, cracked трещина на лобовом
//   p — где, м; v — скорость относительно земли, м/с; w — вращение, рад/с; всё в осях кузова. speed — сила удара, м/с
//   with — что улетело вместе с ней. Колесо (#10) теряется здесь же: имя как в c.zones, wheelFL
function tear(c,{step,mark:h},ride,was){
 const D=dataOf(c.i),s=strain(c),out=[],have=k=>!c.lost.includes(k)&&!c.none.includes(k),tell=(...e)=>out.push(story(s,h,ride,...e));
 for(const [k,o] of Object.entries(D.parts)){if(!have(k))continue;
  if(s.load[k]>=o.last&&step>=(o.tear||0)){const w=(o.with||[]).filter(have);c.lost.push(k,...w);tell('lost',k,o,{with:w});for(const g of w)if(D.glass[g])tell('broken',g,D.glass[g])}
  else if(s.load[k]>=1&&!(was.load[k]>=1))tell('loose',k,o)
 }
 // Сильнее задетое бьётся первым: из двух фар светить останется дальняя от удара.
 for(const [k,o] of Object.entries(D.glass).filter(([k])=>have(k)&&s.load[k]>=1).sort((a,b)=>s.load[b[0]]-s.load[a[0]])){c.lost.push(k);tell('broken',k,o)}
 if(webs(s)>was.cracks+.07)out.push(cracked(s,h));
 return out
}
const webs=s=>s.cracks.reduce((a,q)=>a+q.r,0),cracked=(s,h)=>({what:'cracked',part:'screen',p:[...s.cracks.at(-1).p],v:[0,0,0],w:[0,0,0],speed:h.speed});
const story=(s,h,ride,what,part,o,more)=>({what,part,...thrown(s.at[part],h,ride,o.fly||[what==='broken'&&part[0]==='g'?-.12:.2,.05,.05,.5],part),speed:h.speed,...more});
// Откуда и как летит деталь. ride — движение машины перед ударом в осях кузова, {v, w — вращение}; без него считаем, что она ехала в препятствие.
// Всё случайное берётся из зерна удара: на любом компьютере тот же удар бросает деталь одинаково.
function thrown(at,h,ride,[back,out,up,keep],name){
 const p=[0,1,2].map(e=>at.reduce((a,q)=>a+q[e],0)/at.length),d=h.dir,S=Math.min(h.speed,16);let n=0;for(const l of name)n=n*7+l.charCodeAt(0)%31;const R=k=>hash(h.seed*3.7+n*.13+k*1.9);
 const {v,w}=ride||{v:soil(h)||h.kind==='car'?[0,0,0]:d.map(x=>-x*h.speed),w:[0,0,0]},r=[p[0],p[1]-.5,p[2]],u=cross(w,r),side=Math.abs(p[0])>.2?Math.sign(p[0]):R(1)<.5?-1:1,k=keep*(.75+.5*R(2));
 const kick=[side*S*out*(.7+.6*R(3)),S*up*(.7+.6*R(4)),0].map((x,e)=>x-d[e]*S*back*(.7+.6*R(5)));
 return{p:p.map(mm),v:v.map((x,e)=>mm((x+u[e])*k+kick[e])),w:[R(6)-.5,R(7)-.5,R(8)-.5].map((x,e)=>mm(x*S*.55+w[e]))}
}
// ---------- Колёса ----------
// Колесо хранится по углу машины: wheelFL wheelFR wheelRL wheelRR. Своё колесо оторвано — имя в c.lost, стоит на его месте
// докатка — оно же в c.spare. В lost есть, в spare нет — голая ступица. Ремонт возвращает своё колесо: mend().
const CORNERS=['wheelFL','wheelFR','wheelRL','wheelRR'],AT=[[-1,0],[1,0],[-1,1],[1,1]];
const bare=(c,k)=>c.lost.includes(k)&&!c.spare.includes(k);
// Какое колесо оторвёт этот удар: имя или ''. Только авария: препятствие, которое устояло, на ступени 4 и против самого колеса
// (чем дальше до ступицы остался смятый металл, тем сильнее нужен удар) или жёсткая посадка на колесо в перевороте, h.over.
// Больше двух своих колёс машина не теряет: иначе ей не на чем стоять.
function rip(c,h,step,depth){
 if(!body(c.i)||SHELL[c.i].axles||h.kind==='car'||h.broke!==undefined)return'';
 let name='';
 if(soil(h)){if(h.over&&h.speed>=6.5&&(Math.abs(h.dir[0])>.5||h.dir[1]>.5))name=wheelOf(c.i,h.p)}
 else if(step>3&&Math.abs(h.dir[1])<.6){
  let best=.65;AT.forEach(([s,k],n)=>{const [x,z]=WHEELS[c.i][k],X=s*x-h.p[0],Z=z-h.p[2],[a,,b]=h.dir,left=X*a+Z*b-depth,off=Math.abs(X*b-Z*a);if(off<.25+Math.min(.4,h.r||.2)&&left<best&&h.speed*3.6>=62+20*Math.max(0,left)){best=left;name=CORNERS[n]}})
 }
 return name&&!bare(c,name)&&(c.lost.includes(name)||c.lost.filter(k=>CORNERS.includes(k)).length<2)?name:''
}
// Колеса на этом месте больше нет, своего или докатки. Событие то же, что у деталей в tear(); spare — отлетела докатка.
function drops(c,k){const i=c.spare.indexOf(k);if(i<0)c.lost.push(k);else c.spare.splice(i,1);return i>=0}
function wheelLoss(c,k,h,mark,ride,spare=drops(c,k)){
 const n=CORNERS.indexOf(k),[s,a]=AT[n],[x,z,R]=WHEELS[c.i][a],e=thrown([[s*x,R,z]],{...h,seed:mark?.seed??mm(h.speed)},ride,[.12,.16,.1,.62],k);
 e.w[0]=mm(e.w[0]*.3+e.v[2]/R);return{what:'lost',part:k,...e,speed:h.speed,with:[],spare}
}
// Без колеса угол стоит на ступице: HUB — от её середины до низа тормозного диска, м. sunken — на сколько этот угол ниже.
const HUB=.15,sunken=c=>CORNERS.map((k,n)=>bare(c,k)?WHEELS[c.i][AT[n][1]][2]-HUB:0);
// Как кузов стоит без колеса относительно целой машины: {y, pitch, roll, off — на сколько ниже каждый угол, м} или null. Четыре пружины одинаковы, поэтому ответ точный.
function stance(c){
 const B=body(c.i);if(!B||!c.lost.length)return null;const off=sunken(c);if(!off.some(v=>v))return null;
 let y=0,p=0,r=0,X=0,Z=0;B.wheels.forEach(({r:[x,,z]},i)=>{y-=off[i]/4;p+=off[i]*z;r-=off[i]*x;X+=x*x;Z+=z*z});return{y,pitch:p/Z,roll:r/X,off}
}
// После возврата на дорогу на месте потерянных колёс стоят докатки. Что было с тем углом раньше, больше не важно: колесо другое.
function fitSpares(c){const l=CORNERS.filter(k=>bare(c,k));for(const k of l){c.spare.push(k);c.zones[k]=0}return l}
// Машина снова целая: ремонт. Чего на ней нет, того и не появится.
function mend(c){return Object.assign(c,car(c.i),{none:c.none})}

// На место детали k поставили новую, купленную. false — держаться ей не на чем: то, на чём она стоит, само отлетело.
function refit(c,k){
 const P=dataOf(c.i).parts;if(c.lost.some(q=>P[q]?.with?.includes(k)))return false;
 if(c.hits.length){freeze(c);for(const o of [c.past,strain(c)])o.load[k]=0}c.lost=c.lost.filter(q=>q!==k);return true
}
// Сколько стоит ремонт и сколько держать E: {price, pay, time} — цена, ₽; сколько возьмут, если на счету cash; секунды. null — чинить нечего.
// most в данных машины — её предел, если он не общий. Складывается из ступеней зон, потерянных и болтающихся деталей, стёкол и колёс. Не хватает денег — ремонт бесплатный.
const PRICE={body:[0,100,200,350,550],wheel:[0,50,100,200,200],gone:300,loose:30,part:40,kg:8,glass:80,screen:150,least:100,most:3000},TIME=[3,6];
function repair(c,cash){
 const {parts:P,glass,most=PRICE.most}=dataOf(c.i),{loose,cracks}=parts(c);if(!c.hits.length&&!c.lost.length&&!Object.values(c.zones).some(v=>v))return null;
 let sum=Object.keys(loose).length*PRICE.loose+(cracks.length?PRICE.screen:0);
 for(const k in c.zones)sum+=CORNERS.includes(k)?c.lost.includes(k)?PRICE.gone:PRICE.wheel[c.zones[k]]:PRICE.body[c.zones[k]];
 for(const k of c.lost)sum+=P[k]?PRICE.part+PRICE.kg*P[k].m:glass[k]?PRICE.glass:0;
 const price=clamp(Math.round(sum/50)*50,PRICE.least,most);
 return{price,pay:cash>=price?price:0,time:TIME[0]+(TIME[1]-TIME[0])*price/most}
}

// ---------- Сохранение ----------
// pack(c) — повреждения машины простыми данными, null у целой. Одно и то же идёт в сохранение и другу.
//   {v:1, zones — ступени по порядку ZONES, hits — по строке на удар, в ней числа по порядку NUMBERS и kind, lost, spare, past}
// unpack(i,данные) — снова повреждения машины i или null, если данные испорчены: тогда берут целую машину, car(i). Форма, детали,
// фары и езда выводятся из списка те же самые, а событий нет: всё это уже случилось.
const ZONES=Object.keys(car(0).zones),KINDS=['tree','post','wall','ground','snow','car'];
// Что в строке удара: [имя, меньше не бывает, больше не бывает]. Три числа точки и три направления, дальше по одному.
const NUMBERS=[['p',-3,3],['p',-3,3],['p',-3,3],['dir',-1.01,1.01],['dir',-1.01,1.01],['dir',-1.01,1.01],['speed',0,150],['r',0,10],['seed',0,1e4],['depth',0,1],['from',0,2]];
function pack(c){
 const zones=ZONES.map(k=>c.zones[k]);if(!c.hits.length&&!c.lost.length&&!zones.some(v=>v))return null;
 return{v:1,zones,hits:c.hits.map(h=>[...h.p,...h.dir,h.speed,h.r,h.seed,h.depth,h.from,h.kind]),lost:[...c.lost],spare:[...c.spare],...c.past&&{past:c.past}}
}
const check=(v,low,top)=>{if(typeof v!=='number'||!(v>=low&&v<=top))throw new Error('испорчено');return v};
function unpack(i,o){
 try{
  const c=car(i);if(o.v!==1||![o.hits,o.lost,o.spare].every(Array.isArray)||o.hits.length>200)return null;
  ZONES.forEach((k,n)=>{c.zones[k]=Math.round(check(o.zones[n],0,4))});
  c.hits=o.hits.map(q=>{
   const [x,y,z,a,b,d,speed,r,seed,depth,from]=NUMBERS.map(([,low,top],n)=>check(q[n],low,top)),kind=q[NUMBERS.length];check(hyp(a,b,d),.98,1.02);
   if(!KINDS.includes(kind))throw new Error('испорчено');return{p:[x,y,z],dir:[a,b,d],speed,kind,r,seed,depth,from}
  });
  // Незнакомые имена пропускаем: набор деталей у машины может смениться в другой версии игры.
  const {parts,glass}=dataOf(i),names=[...Object.keys(parts),...Object.keys(glass)],known=[...names,...CORNERS];let wheels=0;
  if(o.past){
   const {n,load,hold,cracks}=o.past,point=p=>[0,1,2].map(e=>check(p[e],-3,3)),some=(from,keys,f)=>Object.fromEntries(keys.filter(k=>Object.hasOwn(from,k)).map(k=>[k,f(from[k])]));
   c.past={n:Math.round(check(n,0,c.hits.length)),load:some(load,[...names,'screen'],v=>check(v,0,1e6)),hold:some(hold,Object.keys(parts),point),cracks:cracks.slice(0,3).map(({p,r,haze})=>({p:point(p),r:check(r,0,2),haze:check(haze,0,1)}))};
   for(const k in parts)if(c.past.load[k]>=1&&!c.past.hold[k])c.past.hold[k]=[...parts[k].ties[0]]
  }
  // Порядок потерь важен: последняя разбитая фара ещё светит.
  c.lost=[...new Set(o.lost)].filter(k=>known.includes(k)&&!(CORNERS.includes(k)&&++wheels>2));c.spare=CORNERS.filter(k=>o.spare.includes(k)&&c.lost.includes(k));return c
 }catch{return null}
}

// Друг прислал новые повреждения своей машины, o — из его pack(): c становится такой же. Возвращает, что случилось с прошлого раза:
// {hits — новые удары, с зоной и ступенью, events — то же, что у hit()}, или null: данные испорчены, c прежняя. ride — как машина двигалась перед этим.
function renew(c,o,ride){
 const d=o===null?car(c.i):unpack(c.i,o);if(!d)return null;
 const old=c.hits,lost=new Set(c.lost),spare=c.spare,{loose}=parts(c),cracks=webs(strain(c)),known=new Map(old.map(h=>[h.seed,h]));
 // Прежний удар остаётся той же записью, а список по возможности — тем же списком: всё посчитанное по ним пересчитывать не надо.
 const hits=d.hits.map(h=>{const q=known.get(h.seed);return q&&q.depth===h.depth&&q.from===h.from?q:h}),fresh=hits.filter(h=>!known.has(h.seed)),events=[];
 if(old.every((h,k)=>h===hits[k])&&JSON.stringify(c.past)===JSON.stringify(d.past))old.push(...hits.slice(old.length));else c.hits=hits;
 Object.assign(c,{zones:d.zones,lost:d.lost,spare:d.spare,past:d.past});if(!fresh.length)return{hits:[],events};
 const D=dataOf(c.i),s=strain(c),now=parts(c).loose,gone=k=>c.lost.includes(k)&&!lost.has(k),told=new Set();
 // Виноват ближний к детали удар.
 const cause=p=>fresh.reduce((a,h)=>{const d=hyp(h.p[0]-p[0],h.p[1]-p[1],h.p[2]-p[2])+(h.depth?0:9);return d<a[0]?[d,h]:a},[99,fresh[0]])[1],tell=(what,k,q,more)=>{told.add(k);events.push(story(s,cause(q.at[0]),ride,what,k,q,more))};
 for(const [k,q] of Object.entries(D.parts))if(gone(k)&&!told.has(k)){const w=(q.with||[]).filter(gone);tell('lost',k,q,{with:w});for(const g of w)if(D.glass[g])tell('broken',g,D.glass[g]);else told.add(g)}else if(now[k]&&!loose[k])tell('loose',k,q);
 for(const [k,q] of Object.entries(D.glass))if(gone(k)&&!told.has(k))tell('broken',k,q);
 if(webs(s)>cracks+.07)events.push(cracked(s,fresh.at(-1)));
 CORNERS.forEach((k,n)=>{const was=spare.includes(k);if(gone(k)||was&&!c.spare.includes(k)){const [x,z]=WHEELS[c.i][AT[n][1]],h=cause([AT[n][0]*x,.3,z]);events.push(wheelLoss(c,k,h,h,ride,was))}});
 return{hits:fresh.map(h=>({...h,zone:zoneOf(h.dir),step:STEPS.filter(v=>h.speed*3.6>=v).length})),events}
}

// ---------- Езда после удара ----------
// Как повреждения меняют езду, таблица плана аварий. Решают накопленные ступени c.zones.
//   power — доля мощности; bent — перекос передних колёс, рад, > 0 тянет влево; cap — предел скорости, м/с, 0 — без предела
//   mu — доля сцепления переда и зада; drag — прибавка торможения переда и зада, м/с²; steam — пробит радиатор, идёт пар;
//   plow — ступица пашет снег, прибавка торможения её оси на малом ходу, м/с²
// У колёс ступени 0–4: увод в градусах в сторону удара и сцепление. RUB — крыло трёт колесо, смятая корма скребёт снег.
const PULL={F:[0,.4,.8,1.5,1.5],R:[0,0,.4,.8,.8]},GRIP={F:[1,1,.96,.92,.92],R:[1,1,.96,.9,.9]},RUB=.15,RAD=Math.PI/180;
// Докатка: предел, км/ч, и увод, градусы. Голая ступица пашет снег: предел, км/ч, и торможение своей оси,
// м/с², которое растёт со скоростью: до R машина почти не едет, а на ходу быстро останавливается.
const SPARE=[60,.5],PLOW=[7,2.2];
// Где мотор, известно из карты жёстких мест: у Porsche и McLaren он сзади, и слабеет он от удара сзади.
const motorOf=i=>HARD[i].find(o=>o[0]==='мотор')?.[1]||[0,.6,-1.4];
function limp(c){
 const z=c.zones,back=motorOf(c.i)[2]>0,e={power:1,bent:0,cap:0,mu:[1,1],drag:[0,0],plow:[0,0],steam:false},slow=v=>{e.cap=e.cap?Math.min(e.cap,v/3.6):v/3.6},rub=(...axles)=>{for(const a of axles)e.drag[a]=Math.min(2*RUB,e.drag[a]+RUB)};
 const hot=back?z.rear:z.front;if(hot>1)e.power=hot>2?.55:.85;if(e.steam=hot>2)slow(80);
 if((back?z.front:z.rear)>2)rub(back?0:1);if(z.left>2||z.right>2)rub(0,1);if(z.floor>2)rub(0,1);
 for(const k of CORNERS){
  const n=z[k],axle=k[5]==='F'?0:1;e.bent+=(k[6]==='L'?1:-1)*PULL[k[5]][n];e.mu[axle]=Math.min(e.mu[axle],GRIP[k[5]][n]);if(n>2)slow(80);
  if(c.spare.includes(k)){e.bent+=(k[6]==='L'?1:-1)*SPARE[1];slow(SPARE[0])}else if(c.lost.includes(k)){e.plow[axle]+=PLOW[1];slow(PLOW[0])}
 }
 // Потолок на всё вместе: с ним занос держится в обе стороны. Мощность и сцепление ниже своих чисел не падают и так.
 e.bent=clamp(e.bent,-1.5,1.5)*RAD;return e
}
// Те же числа для drive.js: машина из carPhysics.car() и снег под осями, V — скорость, м/с. У целой машины не меняется ничего.
const weaken=(p,e)=>e.power===1&&!e.bent&&!e.cap?p:{...p,tune:p.tune*e.power,bent:e.bent,cap:e.cap};
const drag=(g,{mu,drag:[f,r],plow:[a,b]},V)=>{
 if(mu[0]===1&&mu[1]===1&&!f&&!r&&!a&&!b)return g;
 const k=1+Math.min(V,20)/6;return{...g,f:{mu:g.f.mu*mu[0],drag:g.f.drag+f+a*k},r:{mu:g.r.mu*mu[1],drag:g.r.drag+r+b*k}}
};

// ---------- Помятый габарит ----------
// Целую машину расчёт держит коробкой. Здесь — на сколько металл отошёл от каждой её боковой грани и где теперь точки кузова.
// Грани: 0 перёд, 1 корма, 2 левый борт, 3 правый. Считается по списку ударов, сама машина этого не помнит.
const shapes=new WeakMap(),FACES=[[0,1],[0,-1],[1,0],[-1,0]],GRID=.1;
function outline(c){
 const l=c.hits,n=l.length,old=shapes.get(l),B=body(c.i);if(old&&old.n===n&&old.last===l[n-1])return old.hurt?old:null;
 const {hw,hl,off}=impact.bodies[c.i],next=old&&old.n<n&&(!old.n||l[old.n-1]===old.last),o={n,last:l[n-1],hurt:!!B&&l.some(h=>h.depth),P:null,edge:null,points:null};shapes.set(l,o);
 if(!o.hurt)return null; // у грузовика помятого габарита нет
 const lines=FACES.map(([x])=>{const [a,b]=x?[off-hl,off+hl]:[-hw,hw];return{a,k:(b-a)/Math.round((b-a)/GRID),n:Math.round((b-a)/GRID)+1}});
 const whole=lines.flatMap(({a,k,n},f)=>Array.from({length:n},(_,j)=>FACES[f][0]?[-FACES[f][0]*hw,.5,a+k*j]:[a+k*j,.5,off-FACES[f][1]*hl])).concat(B.points.map(q=>[q.r[0],q.r[1]+B.h,q.r[2]]));
 o.P=next&&old.P?old.P.map(q=>[...q]):whole.map(q=>[...q]);for(const h of next&&old.P?l.slice(old.n):l)if(h.depth)o.P.forEach((q,j)=>carry(c.i,h,q,whole[j][1]));
 let at=0;o.edge=lines.map(({a,k,n},f)=>{const [x,z]=FACES[f],d=Float32Array.from({length:n},(_,j)=>{const p=whole[at+j],q=o.P[at+j];return Math.max(0,(q[0]-p[0])*x+(q[2]-p[2])*z)});at+=n;return{a,k,d}});
 o.points=B.points.map((q,j)=>q.w<0?[o.P[at+j][0],o.P[at+j][1]-B.h,o.P[at+j][2]]:q.r);return o
}
const sagAt=({a,k,d},t)=>{const u=clamp((t-a)/k,0,d.length-1),i=Math.min(d.length-2,Math.floor(u));return d[i]+(d[i+1]-d[i])*(u-i)};
// Сколько ствол радиуса r пройдёт за целую грань f, пока не упрётся в металл.
function hollow(o,f,t,r){
 const e=o.edge[f];let m=sagAt(e,t);
 for(let j=Math.max(0,Math.ceil((t-r-e.a)/e.k));j<e.d.length&&e.a+e.k*j<t+r;j++){const x=e.a+e.k*j-t;m=Math.min(m,e.d[j]+r-Math.sqrt(r*r-x*x))}return m
}
// На сколько препятствие o заходит в помятое место кузова A, прежде чем коснётся металла: {n — куда из него выезжать, k — м}.
const RING=Array.from({length:12},(_,i)=>[Math.cos(i*Math.PI/6),Math.sin(i*Math.PI/6)]);
function ease(c,A,o){
 const q=outline(c);if(!q||!touch(A,o))return null;
 const s=Math.sin(A.yaw),k=Math.cos(A.yaw),C=Math.cos(o.yaw||0),S=Math.sin(o.yaw||0),own=(X,Z)=>[X*k-Z*s,X*s+Z*k];
 let P=(o.r?RING.map(([x,z])=>[x*o.r,z*o.r]):[[-1,-1],[1,-1],[1,1],[-1,1]].map(([x,z])=>[x*o.hw*C+z*o.hl*S,z*o.hl*C-x*o.hw*S])).map(([x,z])=>own(o.x+x-A.x,o.z+z-A.z));
 // Та часть препятствия, что внутри целой коробки.
 const into=FACES.map(([x,z])=>p=>x?x*p[0]+A.hw:z*(p[1]-A.off)+A.hl);
 for(const f of into)P=P.flatMap((p,i)=>{const e=P[(i+1)%P.length],a=f(p),b=f(e),t=a/(a-b);return(a>=0?[p]:[]).concat(a*b<0?[[p[0]+(e[0]-p[0])*t,p[1]+(e[1]-p[1])*t]]:[])});
 if(P.length<2)return null;
 let low=9,best=null;
 for(let f=0;f<4;f++){
  // Вдоль грани: как глубоко препятствие и сколько там уже вмято.
  const e=q.edge[f],L=P.map(p=>[p[FACES[f][0]?1:0],into[f](p)]);let deep=0,left=-9;
  const look=t=>{let y=-9;for(let i=0;i<L.length;i++){const [a,u]=L[i],[b,v]=L[(i+1)%L.length];if((t-a)*(t-b)<=0)y=Math.max(y,Math.abs(b-a)<1e-9?Math.max(u,v):u+(v-u)*(t-a)/(b-a))}if(y>-9){deep=Math.max(deep,y);left=Math.max(left,y-sagAt(e,t))}};
  for(const [t] of L)look(t);const a=Math.min(...L.map(p=>p[0])),b=Math.max(...L.map(p=>p[0]));for(let j=Math.max(0,Math.ceil((a-e.a)/e.k));j<e.d.length&&e.a+e.k*j<b;j++)look(e.a+e.k*j);
  if(left<low){low=left;best=[f,deep-left]}
 }
 const [f,m]=best,[x,z]=FACES[f];return m>.002?{n:[x*k+z*s,z*k-x*s],k:m}:null
}
// ---------- Мир ----------
// Всё, что расчёт знает о мире. Одного мира хватает любому числу машин.
//   height(x,z)   высота снега и дороги без больших куч, м
//   solids(x,z,r) твёрдое ближе r метров: {x,z,r} или {x,z,hw,hl,yaw}, у каждого kind, top — высота, id — постоянный номер,
//                 у ломкого ещё breaks(), row и vx, vz
//   rivals(a)     чужие машины из carImpact.track(), edge(x,z) — край карты, см. carImpact.rim()
//   piles         большие кучи, snowHeaps.world() из heaps.js. В расчёте мнётся копия, настоящая — когда машина до неё доедет
//   rest(a,done)  {y,pitch,roll}, как плоская машина стоит на снегу; done — удар кончился, встать сразу
//   bump(x,z,s,c) ход колеса по неровностям, м; null — ровный пол
const TILE=32,CELL=.25;
function world({height=()=>0,solids=()=>[],rivals=()=>[],edge=null,rest=null,bump=()=>0,piles=null}={}){
 // Дорогу искать на каждую точку дорого, поэтому высоты лежат плитками 8×8 м и считаются один раз.
 const tiles=new Map();let last=null,lk=NaN;
 const tile=(i,j)=>{const k=(i>>5)*65536+(j>>5);if(k!==lk){lk=k;last=tiles.get(k);if(!last){if(tiles.size>300)tiles.clear();tiles.set(k,last=new Float32Array(TILE*TILE).fill(NaN))}}return last};
 const node=(i,j)=>{const t=tile(i,j),n=(j&31)*TILE+(i&31),h=t[n];return h===h?h:t[n]=height(i*CELL,j*CELL)};
 const at=(x,z)=>{
  const u=x/CELL,v=z/CELL,i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j,I=i&31,J=j&31;
  // Почти всегда четыре угла клетки лежат в одной плитке и уже посчитаны.
  if(I<31&&J<31){const t=tile(i,j),n=J*TILE+I,h=(t[n]*(1-a)+t[n+1]*a)*(1-b)+(t[n+TILE]*(1-a)+t[n+TILE+1]*a)*b;if(h===h)return h}
  return(node(i,j)*(1-a)+node(i+1,j)*a)*(1-b)+(node(i,j+1)*(1-a)+node(i+1,j+1)*a)*b
 };
 const w={
  // Колесо стоит в валу так же глубоко, как в snowForces() из game.js. Кузов приминает снег, но не до земли.
  wheelH:(x,z)=>{const h=at(x,z);return(h>0?h*.72:h)+.014},bodyH:(x,z)=>{const h=at(x,z);return(h>0?h*.86:h)+.05},
  deep:(x,z)=>{const h=at(x,z);if(Math.abs(h)<.012)return 0;const u=clamp((h-.01)/.09,0,1);return h>0?Math.min(.3,h*.3+.1*u*u*(3-2*u)):.1},
  solids:(x,z,r)=>solids(x,z,r).map(firm),rivals,edge,bump,rest,piles,
  // Забыть высоты: рельеф изменился.
  clear(){tiles.clear();lk=NaN}
 };
 // Большая куча лежит поверх: на её плотном слое стоят колёса, а кузов держит wade(). bare — высота без куч.
 w.bare=w.wheelH;if(piles)w.wheelH=(x,z)=>over(w.bare(x,z),piles.firm(x,z));
 return w
}
const over=(h,p)=>p>0?Math.max(h,p+.014):h;
// Недостающее у препятствия: у дерева и столба хватает радиуса, у коробки — половин размеров.
const firm=o=>{if(o.c===undefined){o.yaw=o.yaw||0;o.c=Math.cos(o.yaw);o.s=Math.sin(o.yaw);o.top??=3;o.kind??=o.r?'post':'wall'}return o};
const same=(a,b)=>a===b||a.id!==undefined&&a.id===b.id;
// Ряд уже заплатил за этот удар: paid — когда какой ряд сбивали, t — сейчас, с. Соседи сбитого в этот миг уже не держат.
const again=(paid,o,t)=>t-paid[o.row]<.3;
// Закрыта ли точка другим препятствием: стык двух домов — не угол, цепляться за него нельзя.
const covered=(list,o)=>(x,z)=>list.some(b=>{if(b.r||same(b,o))return false;const X=x-b.x,Z=z-b.z;return Math.abs(X*b.c-Z*b.s)<b.hw&&Math.abs(X*b.s+Z*b.c)<b.hl});

// ---------- Объёмный расчёт ----------
// Поза: p — центр масс, q — поворот, v и w — мировые скорости. Одна машина — один объект s, общего между ними нет.
// g и g2 — во сколько весов машины держит борт рыхлый и уплотнённый снег, sink — на сколько борт в него уходит, м;
// mu и md — трение колеса боком на снегу и прибавка в глубоком, ms — прибавка трения на метр осадки борта.
const K={sink:.09,g:9,g2:40,mu:.44,md:.58,ms:2};
const G=9.81,DT=1/120,DROOP=.09,BUMP=.075; // шаг, с; ход подвески вниз и вверх от стоячего положения, м
const SCRAPE=.4; // медленнее этого, м/с, скрежета не слышно
const mat=(q,M=[])=>{const [x,y,z,w]=q;M[0]=1-2*(y*y+z*z);M[1]=2*(x*y-w*z);M[2]=2*(x*z+w*y);M[3]=2*(x*y+w*z);M[4]=1-2*(x*x+z*z);M[5]=2*(y*z-w*x);M[6]=2*(x*z-w*y);M[7]=2*(y*z+w*x);M[8]=1-2*(x*x+y*y);return M};
const mul=(M,a)=>[M[0]*a[0]+M[1]*a[1]+M[2]*a[2],M[3]*a[0]+M[4]*a[1]+M[5]*a[2],M[6]*a[0]+M[7]*a[1]+M[8]*a[2]];
const tmul=(M,a)=>[M[0]*a[0]+M[3]*a[1]+M[6]*a[2],M[1]*a[0]+M[4]*a[1]+M[7]*a[2],M[2]*a[0]+M[5]*a[1]+M[8]*a[2]];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>{const l=1/(hyp(a[0],a[1],a[2])||1);return[a[0]*l,a[1]*l,a[2]*l]};
// Во сколько раз момент a крутит кузов: I⁻¹·a в осях мира.
const spinBy=(M,B,a)=>{const b=tmul(M,a);return mul(M,[b[0]/B.I[0],b[1]/B.I[1],b[2]/B.I[2]])};
const quat=(yaw,pitch,roll)=>{ // порядок YXZ, как у машины в игре
 const cy=Math.cos(yaw/2),sy=Math.sin(yaw/2),cx=Math.cos(pitch/2),sx=Math.sin(pitch/2),cz=Math.cos(roll/2),sz=Math.sin(roll/2);
 return[sx*cy*cz+cx*sy*sz,cx*sy*cz-sx*cy*sz,cx*cy*sz-sx*sy*cz,cx*cy*cz+sx*sy*sz]};
function rotate(q,a){
 const l=hyp(a[0],a[1],a[2]),s=l>1e-9?Math.sin(l/2)/l:.5,x=a[0]*s,y=a[1]*s,z=a[2]*s,w=Math.cos(l/2),[X,Y,Z,W]=q;
 const n=[w*X+x*W+y*Z-z*Y,w*Y-x*Z+y*W+z*X,w*Z+x*Y-y*X+z*W,w*W-x*X-y*Y-z*Z],k=1/hyp(n[0],n[1],n[2],n[3]);return[n[0]*k,n[1]*k,n[2]*k,n[3]*k]}

// Кузов для расчёта: масса, инерция, подвеска, точки и две коробки — низ и кабина. Точки — от центра масс.
const made=[];
function body(i){
 if(made[i]!==undefined)return made[i];
 const o=SHELL[i],c=i===impact.TRUCK?physics.TRUCK:physics.CARS[i],{hw,hl,off}=impact.bodies[i];if(!o||!c)return made[i]=null;
 const h=o.h??c.h,m=c.m,W=2*hw,L=2*hl,H=o.top-o.low,points=[],put=(x,y,z,mu,w,wall)=>points.push({r:[x,y-h,z],mu,w,wall});
 for(const [x,y,z] of o.at){put(x,y,z,.35,-1);if(x)put(-x,y,z,.35,-1)}
 // Углы коробки, которой машина касается стен в обычной езде: иначе начало удара и касание разойдутся.
 for(const x of [-hw,hw])for(const z of [off-hl,off+hl])put(x,o.rail,z,.35,-1,true);
 // Две задние оси грузовика здесь одна, посередине между ними.
 const [f,...b]=WHEELS[i],r=f.map((_,e)=>b.reduce((a,q)=>a+q[e],0)/b.length),wheels=[[-1,f],[1,f],[-1,r],[1,r]].map(([s,[x,z,R]],w)=>{
  // Упор в конце хода подвески, он же бок колеса, когда машина лежит на боку.
  put(s*(x+.1),.085,z,.6,w);put(s*(x+.1),R*1.5,z,.5,w);return{r:[s*x,-h,z],R}});
 // Крен и тангаж — однородный брусок со скидкой, рыскание из drive.js. Частота подвески 1,4 Гц.
 const I=[m*(H*H+L*L)/12*.9,c.k*m*c.L*(1-c.front)*c.L*c.front,m*(H*H+W*W)/12*.95],k=m/4*(2*Math.PI*1.4)**2,[z0,z1]=o.roof;
 return made[i]={i,m,h,hw,hl,tall:tallOf(i),size:o.size||1,e:H/2,off,I,points,wheels,rail:o.rail,k,pre:m*G/4/k,bar:k*.35,damp:.6*Math.sqrt(k*m/4),reach:hyp(L/2,W/2)+.2,
  ...shell(h,hw,hl,off,o.low,o.waist??.95,o.top,z0,z1,o.wide)}
}
// Две коробки кузова и его обшивка кусками: r — середина, n — наружу, h — половины размеров, A — площадь. Обшивку держит снег кучи.
function shell(h,hw,hl,off,low,waist,top,z0,z1,wide=.72){
 const boxes=[{c:[0,(low+waist)/2-h,off],e:[hw,(waist-low)/2,hl]},{c:[0,(waist+top)/2-h,(z0+z1)/2],e:[hw*wide,(top-waist)/2,(z1-z0)/2+.25]}],skin=[];
 // Сколько кусков по осям x, y, z.
 [[4,3,5],[2,1,2]].forEach((N,b)=>{const {c,e}=boxes[b];for(let k=0;k<3;k++)for(const s of [-1,1]){
  if(b&&k===1&&s<0)continue;const [u,v]=[(k+1)%3,(k+2)%3],nu=N[u],nv=N[v];
  for(let i=0;i<nu;i++)for(let j=0;j<nv;j++){
   const r=[...c],h=[0,0,0],n=[0,0,0];r[k]+=s*e[k];r[u]+=e[u]*((2*i+1)/nu-1);r[v]+=e[v]*((2*j+1)/nv-1);h[u]=e[u]/nu;h[v]=e[v]/nv;n[k]=s;
   // Низ бампера скошен: снег поднимает машину, а не только толкает назад.
   if(!b&&k===2&&r[1]<c[1]-e[1]*.5){n[1]=-.7;n[2]=s*.714}
   skin.push({r,h,n,A:4*h[u]*h[v]})
  }
 }});
 return{boxes,skin}
}
// В куче грузовик вязнет только рамой и кабиной, а колеи от него шесть.
let lorry=null;
function hull(i){
 if(i!==impact.TRUCK)return body(i);const {hw,hl,off}=impact.bodies[i],c=physics.TRUCK;
 return lorry??={i,m:c.m,h:c.h,wheels:WHEELS[i].flatMap(([x,z,R])=>[{r:[-x,-c.h,z],R},{r:[x,-c.h,z],R}]),...shell(c.h,hw,hl,off,.5,1.6,3,-hl,-hl*.3)}
}
// ---------- Большая куча ----------
// Снег давит на каждый кусок обшивки, который в него входит: лежачий снег держит, а на скорости его ещё нужно разогнать.
// hold — сопротивление лежачего снега у поверхности, Па, на метре глубины вдвое больше; rho — плотность с учётом формы, кг/м³;
// rub — трение снега о кузов; wheel — сколько весов машины держит под колесом плотный слой, дальше он проминается.
const SNOW={hold:24000,rho:420,rub:.25,wheel:2.4,ahead:.3};
// Тело: M и p — поворот и центр масс, v и w — скорости. kick(r,J) прикладывает толчок в точке r от центра, back(r,d) — сколько
// килограммов там приходится на направление d. Возвращает, где и как сильно упёрлось: sum — толчок, x, y, z — середина, V — скорость.
function wade(B,pile,M,p,v,w,dt,back,kick){
 const out={sum:0,r:[0,0,0],n:[0,0,0],V:0};
 for(const q of B.skin){
  const n=mul(M,q.n),r=mul(M,q.r),X=v[0]+w[1]*r[2]-w[2]*r[1],Y=v[1]+w[2]*r[0]-w[0]*r[2],Z=v[2]+w[0]*r[1]-w[1]*r[0],V=X*n[0]+Y*n[1]+Z*n[2];if(V<.01)continue;
  // Снег прямо у кузова уже примят, поэтому смотрим чуть впереди.
  const y=p[1]+r[1],top=heaps.top(pile,p[0]+r[0]+n[0]*SNOW.ahead,p[2]+r[2]+n[2]*SNOW.ahead);if(!(top>0))continue;
  const half=Math.abs(M[3])*q.h[0]+Math.abs(M[4])*q.h[1]+Math.abs(M[5])*q.h[2],cover=clamp((top+.03-y+half)/(2*half+.03),0,1);if(!cover)continue;
  const J=Math.min((SNOW.hold*Math.min(1,V/.25)*(1+Math.max(0,top-y))+SNOW.rho*V*V)*q.A*cover*dt,back(r,n)*V*.7);
  const x=X-n[0]*V,yy=Y-n[1]*V,z=Z-n[2]*V,S=hyp(x,yy,z),f=S>.05?SNOW.rub*J/S:0,j=[-n[0]*J-x*f,-n[1]*J-yy*f,-n[2]*J-z*f];
  kick(r,j);out.sum+=J;out.V=Math.max(out.V,V);for(let k=0;k<3;k++){out.r[k]+=r[k]*J;out.n[k]+=n[k]*J}
 }
 return out
}
// Машина в позе (M, центр масс p) мнёт кучу: кузов вытесняет снег, колёса оставляют колею. comp — ход подвески.
function mark(B,pile,press,M,p,comp){
 const dug=press(pile,B.boxes,M,p);
 B.wheels.forEach((o,i)=>{const r=mul(M,o.r);heaps.tread(pile,p[0]+r[0],p[1]+r[1]+(comp?comp[i]:0),p[2]+r[2])});
 return dug
}

// Одно касание. Все поля заводятся сразу и всегда одинаково: иначе браузер раз за разом пересобирает код расчёта.
// r — плечо, n — откуда давит, gap — зазор, w — номер колеса, o — предмет, x и z — середина ствола; sag — на сколько металл здесь уже
// отошёл вдоль n; остальное заполняет шаг.
const spot=(r,n,gap,mu,id,o,w,sink,x,z,sag=0)=>({r,n,gap,mu,id,o,w,sink,x,z,sag,raw:gap,dent:null,spring:false,wait:false,q:null,q1:null,q2:null,N:0,F1:0,F2:0,l1:0,l2:0,mn:0,max:0,V:0,goal:0,on:0,t1:0,t2:0});
// Касания. Земля — точки кузова, твёрдое — точки кузова против коробок и две коробки кузова против стволов и углов.
function contacts(s,B,W,M,out){
 out.length=0;let id=0;const [px,py,pz]=s.p,skin=s.skin,near=.03+(hyp(s.v[0],s.v[1],s.v[2])+hyp(s.w[0],s.w[1],s.w[2])*B.reach+1)*DT;
 for(const p of B.points){
  // Вместо колеса ступица: до земли достаёт позже, а бока у неё нет.
  const off=p.w<0?0:s.off[p.w];if(off&&p.r[1]+B.h>.1){id++;continue}
  // Помятая точка касается земли и стен там, где она теперь. bent — на сколько она ушла, sag — то же вдоль нормали.
  const now=off?[p.r[0],p.r[1]+off,p.r[2]]:skin?skin.points[id]:p.r,r=mul(M,now),x=px+r[0],y=py+r[1],z=pz+r[2],bent=now!==p.r&&!off&&mul(M,[now[0]-p.r[0],now[1]-p.r[1],now[2]-p.r[2]]);id++;
  if(py<4&&!p.wall){const f=p.w>=0?W.bare:W.bodyH,h=f(x,z),k=p.w<0?s.sink[id]||0:0;if(y-h<near||k&&y-h<.5){const n=slope(f,x,z);out.push(spot(r,n,(y-h)*n[1]+k,p.mu+k*K.ms,id,null,p.w,k))}}
  for(const o of s.near){
   if(o.r||y>o.top+.12)continue;
   const dx=x-o.x,dz=z-o.z,lx=dx*o.c-dz*o.s,lz=dx*o.s+dz*o.c,ax=Math.abs(lx)-o.hw,az=Math.abs(lz)-o.hl,d=dentOf(s,o,p.r,M,true)||behind(s,o,p.r);
   if(d){ // смятое место давит на ту же грань, с которой начало, даже если тонкая стена уже пройдена
    const n=d.face,side=Math.abs(n[0]*o.c-n[2]*o.s)>.7,g=n[0]*dx+n[2]*dz-(side?o.hw:o.hl);
    if(g>-1.6&&g<.4&&(side?az:ax)<.05)out.push(spot(r,n,g,.4,1e3+id,o,p.w,0,undefined,undefined,bent?dot(bent,n):0));continue
   }
   if(ax>.4||az>.4||ax>.02&&az>.02)continue;
   // Сверху на препятствие опираемся, только если пришли сверху.
   // Изнутри выталкиваем туда, где центр машины. Ближняя грань тонкой стойки может оказаться дальней: нос прошёл за середину.
   const cx=px-o.x,cz=pz-o.z,Lx=cx*o.c-cz*o.s,Lz=cx*o.s+cz*o.c,ex=ax<0&&Math.abs(Lx)>o.hw?Math.sign(Lx):Math.sign(lx),ez=az<0&&Math.abs(Lz)>o.hl?Math.sign(Lz):Math.sign(lz),bx=lx*ex-o.hw,bz=lz*ez-o.hl;
   // Крыша машины почти вровень со снегом на соседней: опора это, только если машина и правда на ней.
   const ay=y-o.top,g=ay>-.1&&ax<0&&az<0&&(!o.mass||py>o.top)?ay:Math.max(bx,bz);if(g>.4)continue;
   const e=g===ay?0:g===bx?ex:ez,n=!e?[0,1,0]:g===bx?[e*o.c,0,-e*o.s]:[e*o.s,0,e*o.c];
   if(e&&covered(s.near,o)(x+n[0]*(.05-g),z+n[2]*(.05-g)))continue;
   out.push(spot(r,n,g,.4,1e3+id,o,p.w,0,undefined,undefined,bent?dot(bent,n):0))
  }
 }
 for(const o of s.near){
  if((o.x-px)**2+(o.z-pz)**2>(B.reach+.6+(o.r||hyp(o.hw,o.hl)))**2||o.r&&clear(B,M,o.x-px,o.z-pz)>o.r+.4)continue;
  const up=(x,z,r,y,id)=>{for(;y<=Math.min(o.top,py+1.7);y+=.3,id++)if(y>py-1.7)ball(s,M,B,x,y,z,r,out,id,o)};
  if(o.r)up(o.x,o.z,o.r,.2+Math.max(0,W.wheelH(o.x,o.z)),2e3);
  else{
   // Угол, который продолжает соседний дом, — не угол.
   const at=(a,b)=>[o.x+a*o.c+b*o.s,o.z-a*o.s+b*o.c],hid=covered(s.near,o);
   for(const i of [-1,1])for(const j of [-1,1]){const a=i*o.hw,b=j*o.hl,e=.05;if(!hid(...at(a+i*e,b-j*e))&&!hid(...at(a-i*e,b+j*e)))up(...at(a,b),.02,.1,3e3)}
  }
 }
 // Смятый металл уже пропустил препятствие внутрь на свою глубину. Прежняя вмятина в gap уже учтена.
 for(const c of out)if(c.o){const d=dentOf(s,c.o,tmul(M,c.r),M);if(d){c.raw=c.gap;c.gap+=Math.max(0,(d.from+(d.done?d.a:d.back?d.x:0))*Math.max(0,dot(tmul(M,c.n),d.n))-Math.max(0,c.sag));c.dent=d}}
 if(M[4]>.7)unclamp(s,B,M,out);
 return out
}
// Узкое препятствие (лавка, стеллаж) зашло в угол кузова: одни касания толкают машину вперёд, другие назад, и она застревает.
// Остаются только те, что ведут к ближайшему выходу.
function unclamp(s,B,M,out){
 let done=null;
 for(let i=out.length;i--;){
  const a=out[i],o=a.o;if(!o||o.r||a.gap>-.01||o===done)continue;
  if(!out.some(b=>b.o===o&&b.gap<-.01&&a.n[0]*b.n[0]+a.n[2]*b.n[2]<-.25))continue;
  done=o;const h=impact.boxBox({x:s.p[0]-M[1]*B.h,z:s.p[2]-M[7]*B.h,yaw:Math.atan2(M[2],M[8]),hw:B.hw,hl:B.hl,off:B.off},o,covered(s.near,o));
  if(h)for(let k=out.length;k--;){const c=out[k];if(c.o===o&&Math.abs(c.n[1])<.7&&c.n[0]*h.x+c.n[2]*h.z<.2){out.splice(k,1);if(k<i)i--}}
 }
}
// Сколько метров от кузова до ствола, который стоит в стороне (x,z) от центра масс: не меньше этого. Дальние не проверяются подробно.
function clear(B,M,x,z){
 const l=hyp(x,z)||1,a=(x*M[0]+z*M[6])/l,b=(x*M[1]+z*M[7])/l,c=(x*M[2]+z*M[8])/l;let far=-9;
 for(const {c:o,e} of B.boxes)far=Math.max(far,a*o[0]+b*o[1]+c*o[2]+Math.abs(a)*e[0]+Math.abs(b)*e[1]+Math.abs(c)*e[2]);
 return l-far
}
function slope(f,x,z,max){const e=.2;let a=(f(x-e,z)-f(x+e,z))/(2*e),b=(f(x,z-e)-f(x,z+e))/(2*e);if(max){const k=Math.min(1,max/(hyp(a,b)||1));a*=k;b*=k}const l=1/Math.sqrt(1+a*a+b*b);return[a*l,l,b*l]}
// Далеко ли точка l (оси кузова) от смятого места d. Ствол стоит прямо и у лежащей на боку машины идёт вдоль всего кузова:
// это одно место, поэтому до ствола меряем поперёк него. M — поворот кузова.
function away(d,l,M){
 const x=l[0]-d.here[0],y=l[1]-d.here[1],z=l[2]-d.here[2],e=hyp(x,z);if(!d.pin)return e;
 const a=x*M[3]+y*M[4]+z*M[5];return Math.min(e,Math.sqrt(Math.max(0,x*x+y*y+z*z-a*a)))
}
// Смятое место у точки l от препятствия o. face — только то, что начато с грани коробки.
function dentOf(s,o,l,M,face){
 let best=null,low=1e9;
 for(const d of s.dent)if(!d.gone&&(!face||d.face)){const e=away(d,l,M);if(e<low&&e<(d.face?1.2:.95)+d.half&&d.os.some(b=>same(b,o))){low=e;best=d}}
 return best
}
// Тонкую стенку смятая машина проходит насквозь и достаёт до того, что стоит за ней. Это та же вмятина, и давит она в ту же сторону.
function behind(s,o,l){
 const plane=(b,n)=>n[0]*b.x+n[2]*b.z+(Math.abs(n[0]*b.c-n[2]*b.s)>.7?b.hw:b.hl);
 if(o.mass)return null;
 for(const d of s.dent){
  if(d.gone||!d.face||d.os[0].mass||hyp(l[0]-d.here[0],l[2]-d.here[2])>1.2+d.half)continue;
  const n=d.face,k=plane(d.os[0],n)-plane(o,n);if(k<-.05||k>1.2||Math.max(Math.abs(n[0]*o.c-n[2]*o.s),Math.abs(n[0]*o.s+n[2]*o.c))<.95)continue;
  d.os.push(o);return d
 }
 return null
}
function ball(s,M,B,x,y,z,r,out,id,o){
 // Высокое и то, над чем машина не поднялась, выходит из кузова только вбок.
 const l=tmul(M,[x-s.p[0],y-s.p[1],z-s.p[2]]),tall=o.top>2.2||M[4]>.7&&o.top>s.p[1]+.3,skin=s.skin;let bn=null,bg=.4,ba,bs=0;
 // Сколько до металла от грани коробки b в месте l, если входить вдоль n: в помятом месте ствол проходит глубже.
 const sag=(b,l,[x,,z])=>{
  if(!skin)return 0;const {hw,hl,off}=B,far=z>0?b.c[2]-b.e[2]-off+hl:off+hl-b.c[2]-b.e[2];
  return Math.abs(x)*(Math.abs(x)>.02?Math.max(0,hollow(skin,x>0?2:3,l[2],r)-hw+b.e[0]):0)+Math.abs(z)*(Math.abs(z)>.02?Math.max(0,hollow(skin,z>0?0:1,l[0],r)-far):0)
 };
 for(const b of B.boxes){
  // Почти все стволы вокруг далеко: на них хватает расстояния.
  const e=b.e,X=l[0]-b.c[0],Y=l[1]-b.c[1],Z=l[2]-b.c[2],far=hyp(X-clamp(X,-e[0],e[0]),Y-clamp(Y,-e[1],e[1]),Z-clamp(Z,-e[2],e[2]));if(far>1e-6&&!(far-r<bg))continue;
  const g=[X,Y,Z],q=g.map((v,k)=>clamp(v,-e[k],e[k])),D=hyp(q[0]-g[0],q[1]-g[1],q[2]-g[2]);
  if(D>1e-6){
   const k=[(q[0]-g[0])/D,(q[1]-g[1])/D,(q[2]-g[2])/D],n=mul(M,k);if(tall&&Math.abs(n[1])>.5)continue;
   if(D-r<bg){const at=q.map((v,k)=>v+b.c[k]),e=sag(b,at,k);if(D-r+e<bg){bg=D-r+e;bs=e;bn=n;ba=at}}
  }else{
   // Препятствие внутри кузова. Высокий ствол выходит только вбок, через ближайшую грань. Смятое место помнит, откуда он вошёл.
   const d=dentOf(s,o,l,M),dn=d&&mul(M,d.n);let low=9,best=null;
   // Между салоном и низом кузова грани нет: у машины на боку ствол выходит из салона только через крышу, а из-под него — наверх
   // сквозь салон. Иначе одна коробка толкает машину от ствола, другая на него, и она повисает, как на крючке.
   const lid=B.boxes[1],cabin=b===lid,under=!cabin&&Math.abs(l[0]-lid.c[0])<lid.e[0]&&Math.abs(l[2]-lid.c[2])<lid.e[2];
   for(let k=0;k<3;k++){
    const S=k===1&&tall&&cabin?-1:g[k]<0?1:-1,N=[M[k]*S,M[k+3]*S,M[k+6]*S],H=tall?hyp(N[0],N[2]):1;if(H<.7)continue;
    const n=tall?[N[0]/H,0,N[2]/H]:N,e1=k===1?0:sag(b,l,k?[0,0,S]:[S,0,0]),pen=(e[k]+S*g[k]+(k===1&&S<0&&tall&&under?lid.e[1]*2:0))/H-e1,cost=pen*(pen>0&&dn&&dot(n,dn)>.7?.15:1);
    if(cost<low){low=cost;best=[-pen-r,n,e1]}
   }
   if(best&&best[0]<bg){bg=best[0];bn=best[1];bs=best[2];ba=[...l]}
  }
 }
 if(bn)out.push(spot(mul(M,ba),bn,bg,.35,id,o,-1,0,x,z,bs))
}

// Каким местом кузов ляжет на грань n коробки b, когда войдёт в неё на 40 см: середина пятна, его вес и края вдоль грани.
function press(s,B,M,b,n,max=.8){
 const ax=n[0]*b.c-n[2]*b.s,az=n[0]*b.s+n[2]*b.c;if(Math.max(Math.abs(ax),Math.abs(az))<.95)return null;
 const [H,T]=Math.abs(ax)>.7?[b.hw,b.hl]:[b.hl,b.hw],k=tmul(M,n),side=Math.abs(k[0])>Math.abs(k[2]),y=B.rail-B.h;
 const [p,q]=[-1,1].map(e=>{const r=mul(M,side?[-Math.sign(k[0])*B.hw,y,B.off+e*B.hl]:[e*B.hw,y,B.off-Math.sign(k[2])*B.hl]),x=s.p[0]+r[0],z=s.p[2]+r[2],X=x-b.x,Z=z-b.z;return{x,z,u:X*n[2]-Z*n[0],e:.4+H-X*n[0]-Z*n[2]}});
 if(p.e>max||q.e>max)return null; // другая грань: кузов уже за ней
 let f=0,g=1;const cut=(a,b)=>{ // оставить часть отрезка, где a + (b−a)·t > 0
  if(a<=0&&b<=0)g=-1;else if(a<0)f=Math.max(f,a/(a-b));else if(b<0)g=Math.min(g,a/(a-b))};
 cut(p.e,q.e);cut(T-p.u,T-q.u);cut(T+p.u,T+q.u);if(g<=f)return null;
 const E=t=>p.e+(q.e-p.e)*t,a=E(f),c=E(g),t=f+(g-f)*(a+2*c)/(3*(a+c)||1),U=t=>{const x=p.x+(q.x-p.x)*t,z=p.z+(q.z-p.z)*t;return x*n[2]-z*n[0]};
 return{x:p.x+(q.x-p.x)*t,z:p.z+(q.z-p.z)*t,w:(a+c)*(g-f),lo:Math.min(U(f),U(g)),hi:Math.max(U(f),U(g))}
}
// Середина пятна на стенах list и его полуширина. y — высота в осях кузова от центра масс.
function patch(s,B,M,list,n,y,max){
 let k=0,x=0,z=0,lo=9e9,hi=-9e9;const os=[];
 for(const b of list){const q=!b.r&&press(s,B,M,b,n,max);if(q){os.push(b);k+=q.w;x+=q.x*q.w;z+=q.z*q.w;lo=Math.min(lo,q.lo);hi=Math.max(hi,q.hi)}}
 return k?{r:tmul(M,[x/k-s.p[0],y,z/k-s.p[2]]),half:(hi-lo)/2,os}:null
}
// Новое смятое место. Спереди и сзади сила давит на высоте лонжеронов, ниже центра масс: нос клюёт, корма встаёт.
// Борт держат порог, стойки и крыша сразу, поэтому там она выше и машину валит слабее.
function dent(s,B,M,c){
 const o=c.o,n=[c.n[0],0,c.n[2]],wall=!o.r&&(o.mass?broad(c,o):c.id<3e3)&&Math.abs(c.n[1])<.5,d={os:[o],t:s.t,N:[...c.n],n:tmul(M,c.n),face:null,pin:c.x===undefined?null:[c.x,c.z],r:tmul(M,c.r),half:0,x:Math.max(0,-(c.raw??c.gap)),lead:Math.max(0,c.raw??c.gap),a:0,from:0,done:false};
 if(wall){
  // Стена давит серединой пятна, которое сомнётся. Соседние дома в одну линию — одна стена.
  const q=patch(s,B,M,o.mass?[o]:s.near.filter(b=>!b.mass),n,c.r[1],.8+Math.max(0,c.sag));d.face=d.N;
  // Угол, который долетел до стены отдельно от остального борта, мнётся сам.
  if(q){d.os.push(...q.os.filter(b=>!same(b,o)));if(hyp(q.r[0]-d.r[0],q.r[2]-d.r[2])<1.2+q.half){d.r=q.r;d.half=q.half}}
 }
 // Перёд, корму и борт ствол мнёт по всей высоте, поэтому неважно, какая точка коснулась первой. Крышу и днище — там, где задел.
 const side=Math.abs(d.n[1])<.5,y=side?o.r?.5:Math.min(.52*tallOf(B.i),o.top*.6):tmul(M,c.r)[1]+B.h;
 if(o.top>.6&&Math.abs(c.n[1])<.5&&(side||d.r[1]<.4)){
  d.r[1]=(B.rail-B.h)*(1-.5*Math.abs(d.n[0]));
  // Машина на колёсах: середина силы держит высоту над дорогой, даже если нос уже опущен торможением.
  if(side&&M[4]>.7)d.lever=d.r[1]
 }
 d.at=d.here=[...d.r];if(o.mass)for(const q of s.tow)if(q.o===o)q.wait=0;
 // way — на сколько препятствие вошло в металл, по шагу расчёта. lead — сколько ему оставалось до касания.
 d.hit={t:s.t,id:o.id,kind:o.kind,p:onSkin(B.i,[d.r[0],y,d.r[2]],d.n),dir:d.n,r:o.r||clamp(d.half,.1,.9),panel:-1,speed:0,depth:0,time:0,from:0,way:[]};d.hit.from=d.from=gone(s.own,d.hit);
 s.dent.push(d);s.hits.push(d.hit);return d
}
// Как растёт сила, пока сминается металл: сначала бампер и фары, потом лонжероны, в конце мотор упирается в щит. Среднее — 1.
const force=u=>u<.15?.4+4*u:u<1?1.053:1.053+(u-1)*5;
const buf=[],buf2=[];
// Решатель: за десять проходов находит толчки, при которых касания не расходятся со скоростями v и w. Самое частое место расчёта.
const along=({d,x},v,w)=>v[0]*d[0]+v[1]*d[1]+v[2]*d[2]+w[0]*x[0]+w[1]*x[1]+w[2]*x[2];
function kick({d,a},j,v,w,im){const q=j*im;v[0]+=d[0]*q;v[1]+=d[1]*q;v[2]+=d[2]*q;w[0]+=a[0]*j;w[1]+=a[1]*j;w[2]+=a[2]*j}
function balance(cs,v,w,im,late){
 for(let i=0;i<10;i++)for(const c of cs){
  if(c.spring){
   let l=c.l1*c.N,f=clamp(c.F1-c.q1.k*(along(c.q1,v,w)-c.t1),-l,l);kick(c.q1,f-c.F1,v,w,im);c.F1=f;
   l=c.l2*c.N;f=clamp(c.F2-c.q2.k*(along(c.q2,v,w)-c.t2),-l,l);kick(c.q2,f-c.F2,v,w,im);c.F2=f;continue
  }
  const N=clamp(c.N-c.q.k*(along(c.q,v,w)-c.goal),0,c.max),j=N-c.N;c.N=N;if(j)kick(c.q,j,v,w,im);
  if(!N&&!c.F1&&!c.F2)continue;
  let f1=c.F1-c.q1.k*(along(c.q1,v,w)-c.t1),f2=c.F2-c.q2.k*(along(c.q2,v,w)-c.t2);const f=hyp(f1,f2),lim=(c.mu+(c.o?0:.25*late))*N;if(f>lim){f1*=lim/f;f2*=lim/f}
  kick(c.q1,f1-c.F1,v,w,im);kick(c.q2,f2-c.F2,v,w,im);c.F1=f1;c.F2=f2
 }
}
// ---------- Тяжёлое едет ----------
// Запись считает вперёд, а мир про сдвинутое узнаёт, только когда удар показали. Да и между кадрами игры проходит несколько
// шагов. Поэтому тяжёлое расчёт везёт сама: s.tow — [{id, o, list, wait}], o — его твёрдое, своё у каждой записи, list — толчки
// [{t, r}]: секунда и запись о сдвиге из fragile.js. wait — до этой секунды предмет, который сорвало с места, ждёт смятия: до
// металла ему ещё пара сантиметров. s — запись, а в плоской езде m.load, часы там m.t.
const cargo=()=>({tow:[],near:[],dent:[],broke:new Set(),t:0,now:0});
function tow(s,o,r,t){
 let q=s.tow.find(q=>q.id===o.id);if(!q){q={id:o.id,o:{...o},list:[],wait:0};s.tow.push(q)}
 q.list.push({t,r});haul(s,q,t);
 // Прежнее твёрдое с этим номером в расчёте теперь — это.
 s.near=s.near.map(b=>b.id===o.id?q.o:b);for(const d of s.dent)d.os=d.os.map(b=>b.id===o.id?q.o:b);return q
}
// Ставит едущее туда, где оно на секунде t. Смятое об него место едет и поворачивается вместе с ним.
function haul(s,q,t){
 const {o}=q,L=q.list.at(-1),g=impact.glide(L.r,t-L.t),a=g.yaw-(o.yaw||0),S=Math.sin(a),C=Math.cos(a),turn=(x,z)=>[x*C+z*S,z*C-x*S];
 for(const d of s.dent)if(d.os[0]===o&&!d.gone){
  if(d.pin){const [x,z]=turn(d.pin[0]-o.x,d.pin[1]-o.z);d.pin=[g.x+x,g.z+z]}
  if(d.face){const [x,z]=turn(d.N[0],d.N[2]);d.N[0]=x;d.N[2]=z}
 }
 Object.assign(o,{x:g.x,z:g.z,yaw:g.yaw,s:Math.sin(g.yaw),c:Math.cos(g.yaw),vx:g.done?undefined:g.vx,vz:g.done?undefined:g.vz,spin:g.done?0:g.spin,ride:null})
}
// Что из толчков уже случилось к секунде t, с часами, сдвинутыми на by. Копии твёрдого новые.
const hauled=(list,t,by)=>list.map(q=>({id:q.id,o:{...q.o},list:q.list.filter(e=>e.t+DT<=t+1e-6).map(e=>({t:e.t+by,r:e.r})),wait:0})).filter(q=>q.list.length);
// Твёрдое вокруг точки: из мира, а сдвинутое — своё. То, что в мире уже едет, запись с этой секунды тоже везёт сама.
function beside(s,W,x,z,r){
 const list=W.solids(x,z,r).filter(o=>!s.broke.has(o.id));
 for(const o of list)if(o.mass&&o.ride&&!s.tow.some(q=>q.id===o.id)){tow(s,o,o.ride.r,s.now-o.ride.t);haul(s,s.tow.at(-1),s.t)}
 return s.tow.length?list.filter(o=>!s.tow.some(q=>q.id===o.id)).concat(s.tow.map(q=>q.o).filter(o=>hyp(o.x-x,o.z-z)<r+hyp(o.hw,o.hl))):list
}
// Скорость тяжёлого o в точке x, z вдоль d. Стоящее — 0.
const pace=(o,x,z,d)=>o&&o.mass&&o.vx!==undefined?(o.vx+(o.spin||0)*(z-o.z))*d[0]+(o.vz-(o.spin||0)*(x-o.x))*d[2]:0;
// Кузов достал тяжёлое касанием c со скоростью V. От слабого удара машина просто теряет свою долю, а от сильного предмет
// срывается с места, и дальше его мнёт обычное смятие, см. dent(): так удар длится, а не случается за один шаг.
const HEFT=2.8;
// Скорость для повреждений. V здесь — та, с которой машина мнётся об уже сорванный предмет, а бьют его углом и бампером по
// колёсам и порогу: вмятина глубже, чем от ровной стены на такой же скорости.
const hurt=d=>d.os[0].mass?1.5:1;
// Касание идёт всей гранью, даже если первым нашёлся угол предмета: грань к грани, а не углом в борт.
const broad=(c,o)=>c.id<3e3||Math.max(Math.abs(c.n[0]*o.c-c.n[2]*o.s),Math.abs(c.n[0]*o.s+c.n[2]*o.c))>.99;
function heave(s,B,W,M,{c,V,at},cs){
 const o=c.o,im=1/B.m,n=unit([c.n[0],0,c.n[2]]),vel=r=>(s.v[0]+s.w[1]*r[2]-s.w[2]*r[1])*n[0]+(s.v[2]+s.w[0]*r[1]-s.w[1]*r[0])*n[2];
 let r=c.r,half=0;const y=M[4]>.7?(B.rail-B.h)*.75:r[1];
 if(!at&&broad(c,o)){const q=patch(s,B,M,[o],n,y,.8+Math.max(0,c.sag)),v=q&&pace(o,s.p[0]+q.r[0],s.p[2]+q.r[2],n)-vel(mul(M,q.r));if(v>V*.3){r=mul(M,q.r);half=q.half;V=v}}
 r=[r[0],y,r[2]];
 const x=cross(r,n),turn=spinBy(M,B,x),q=o.breaks(V,B.m,false,{x:s.p[0]+r[0],z:s.p[2]+r[2],nx:n[0],nz:n[2],k:im+dot(turn,x),from:o,near:(x,z,R)=>beside(s,W,x,z,R)});if(!q)return;
 const hard=q.lost>HEFT&&!at,l=tmul(M,r),T=tow(s,o,q.r,s.t-DT),g=T.o;if(hard)T.wait=s.t+.1;
 s.hits.push({t:s.t,id:o.id,kind:o.kind,p:[l[0],l[1]+B.h,l[2]],dir:tmul(M,n),r:clamp(half,.1,.9),panel:-1,speed:hard?0:q.lost,broke:V,push:q.r,time:DT});
 for(let k=cs.length;k--;)if(cs[k].o?.id===o.id){if(hard)cs[k].o=g;else cs.splice(k,1)}
 if(!hard)for(let e=0;e<3;e++){s.v[e]+=n[e]*q.lost;s.w[e]+=turn[e]*q.lost*B.m}
}
// Один шаг 1/120 с. Удары копятся в s.hits.
// Удар в копию машины на время записи: дальше металл там помят, а оторванное колесо не держит.
function own(s,h){const r=strike(s.own,h);if(h.rip=rip(s.own,h,r.step,r.depth)){drops(s.own,h.rip);s.off=sunken(s.own)}s.skin=outline(s.own)}
function step(s,B,W){
 const dt=DT,late=clamp((s.t-2.2)/1.4,0,1);s.t+=dt;s.rub=null;s.slam=0;if(s.sleep)return;
 if(hyp(s.p[0]-s.nx,s.p[2]-s.nz)>1.2){s.nx=s.p[0];s.nz=s.p[2];s.near=beside(s,W,s.nx,s.nz,Math.max(5.2,B.reach+2.2));
  // Кучу запись мнёт в своей копии: настоящая промнётся, когда до этого места дойдёт время.
  const pile=W.piles&&W.piles.near(s.nx,s.nz,5);if(!pile){s.heap=null;s.floor=W.bare}else if(s.heap?.of!==pile){const q=s.heap=heaps.copy(pile);s.floor=(x,z)=>over(W.bare(x,z),heaps.firm(q,x,z));s.hx=1e9}
 }
 let M=mat(s.q);
 // Свободный полёт: момент импульса сохраняется, скорость вращения берётся по средней позе шага.
 const Lb=tmul(M,s.w),L=mul(M,[Lb[0]*B.I[0],Lb[1]*B.I[1],Lb[2]*B.I[2]]),mid=spinBy(mat(rotate(s.q,[s.w[0]*dt/2,s.w[1]*dt/2,s.w[2]*dt/2])),B,L);
 s.v[1]-=G*dt;s.w=spinBy(M,B,L);
 const cs=contacts(s,B,W,M,buf),im=1/B.m,v=s.v,w=s.w;
 const vel=c=>{const r=c.r;return[v[0]+w[1]*r[2]-w[2]*r[1],v[1]+w[2]*r[0]-w[0]*r[2],v[2]+w[0]*r[1]-w[1]*r[0]]};
 const push=(c,d,j)=>{v[0]+=d[0]*j*im;v[1]+=d[1]*j*im;v[2]+=d[2]*j*im;const a=spinBy(M,B,cross(c.r,[d[0]*j,d[1]*j,d[2]*j]));w[0]+=a[0];w[1]+=a[1];w[2]+=a[2]};
 const inv=(c,d)=>1/(im+dot(cross(spinBy(M,B,cross(c.r,d)),c.r),d));
 // Одно направление касания для решателя: x — плечо, a — как от толчка меняется вращение, k — толчок на 1 м/с.
 const line=(c,d)=>{const x=cross(c.r,d),a=spinBy(M,B,x);return{d,x,a,k:1/(im+dot(a,x))}};
 // Ломкое отлетает: машине достаётся толчок, дальше предмета для неё нет.
 const weak=s.broke.size;let ram=null;
 for(const c of cs){
  const o=c.o;if(!o?.breaks||s.broke.has(o.id))continue;
  if(o.mass){const near=c=>pace(o,s.p[0]+c.r[0],s.p[2]+c.r[2],n)-dot(vel(c),n),{n}=c,V=near(c);if(V>(ram?ram.V:0)&&Math.abs(c.n[1])<.5&&c.gap<V*dt+.005&&!s.tow.some(q=>q.o===o&&q.wait>s.t)){
   // Пока металл мнётся в одном месте, предмет может развернуться и ударить другим концом.
   const at=s.dent.find(d=>d.os[0]===o&&!d.gone&&!d.back&&!d.done);if(!at||V-near({r:mul(M,at.r)})>(c.dent===at?4:2.5))ram={c,V,at:!!at}
  }continue}
  const V=-dot(vel(c),c.n)+(o.vx||0)*c.n[0]+(o.vz||0)*c.n[2],rest=again(s.paid,o,s.t),q=V>0&&c.gap<V*dt+.005&&o.breaks(V,B.m,rest);if(!q)continue;
  if(rest)q.lost=0;else if(o.row)s.paid[o.row]=s.t;
  const l=tmul(M,c.r),a=spinBy(M,B,cross(c.r,c.n.map(e=>e*q.lost*B.m)));for(let e=0;e<3;e++){v[e]+=c.n[e]*q.lost;w[e]+=a[e]*q.turn}
  s.broke.add(o.id);s.hits.push({t:s.t,id:o.id,kind:o.kind,p:[l[0],l[1]+B.h,l[2]],dir:tmul(M,c.n),r:o.r||.3,panel:-1,speed:q.lost,broke:V,time:dt})
 }
 if(s.broke.size>weak)s.near=s.near.filter(o=>!s.broke.has(o.id));
 for(let k=cs.length;k--;){const o=cs[k].o;if(o&&(s.broke.has(o.id)||o.vx!==undefined&&!o.mass))cs.splice(k,1)}
 if(ram)heave(s,B,W,M,ram,cs);
 let bog=0;
 if(s.heap){
  const q=wade(B,s.heap,M,s.p,v,w,dt,(r,n)=>1/(im+dot(cross(spinBy(M,B,cross(r,n)),r),n)),(r,j)=>{const a=spinBy(M,B,cross(r,j));for(let e=0;e<3;e++){v[e]+=j[e]*im;w[e]+=a[e]}});bog=q.sum*im/dt;
  // Влетела в снег: бамперу достаётся, но куда меньше, чем от стены. Одна куча — один удар.
  if(bog>30&&q.V>4){
   if(s.t-s.bogged>.5){const l=tmul(M,q.r.map(e=>e/q.sum)),h={t:s.t,kind:'snow',p:[l[0],clamp(l[1]+B.h,.1,1.45*B.tall),l[2]],dir:tmul(M,unit(q.n.map(e=>-e))),r:.8,panel:-1,speed:q.V*.35,real:q.V*.7,pile:true,time:dt};h.from=gone(s.own,h);h.depth=probe(B.i,h,h.from).depth;s.hits.push(h);strike(s.own,h);s.skin=outline(s.own)}
   s.bogged=s.t
  }
 }
 const up=[M[1],M[4],M[7]],fwd=[M[2],M[5],M[8]],aside=[M[0],M[3],M[6]];let down=0;
 // Колёса на пружинах. Вдоль колесо катится, поперёк держит.
 for(let i=0;i<4;i++){
  const o=B.wheels[i],off=s.off[i],r=mul(M,off?[o.r[0],o.r[1]+off,o.r[2]]:o.r),x=s.p[0]+r[0],y=s.p[1]+r[1],z=s.p[2]+r[2],snow=W.deep(x,z);
  // Колесо сгребает рыхлый снег боком: чем быстрее несёт, тем сильнее держит (плотность 350, сопротивление 1,7).
  if(snow>=.03){
   const d=clamp(W.bare(x,z)+snow-y,0,.4),c=spot([r[0],r[1]+d*.4,r[2]],aside,0,0,0,null,-1,0),V=dot(vel(c),aside);
   if(d>0&&Math.abs(V)>.5)push(c,aside,-Math.sign(V)*Math.min(300*.62*d*V*V*dt,inv(c,aside)*Math.abs(V)*.5))
  }
  const H=s.floor(x,z),soft=s.heap&&H>W.bare(x,z)+.02,n=slope(s.floor,x,z,soft?.6:0),g=(y-H)*n[1],a=dot(up,n),u=a>.35?-g/a:-1;
  // Колесо в воздухе помнит, как быстро падает: с этой скоростью оно и шлёпнется. В куче — мягко.
  if(u<-DROOP){s.comp[i]=Math.max(-DROOP,s.comp[i]-dt*1.6);s.air[i]=Math.min(s.air[i],v[1]+w[2]*r[0]-w[0]*r[2]);continue}
  if(soft&&u>BUMP)heaps.tread(s.heap,x,y+BUMP,z);
  if(!soft)s.slam=Math.max(s.slam,-s.air[i]);s.air[i]=0;down++;const X=s.comp[i]=Math.min(u,BUMP),c=spot(r,n,0,0,0,null,-1,0),deep=clamp(snow/.2,0,1);
  c.spring=true;c.N=dt*clamp(B.k*(X+B.pre)*(X>BUMP*.6?1+3*(X/BUMP-.6):1)+B.bar*(X-s.comp[i^1])-B.damp*dot(vel(c),n),0,B.m*G*(soft?SNOW.wheel:3));push(c,n,c.N);
  const t=unit([fwd[0]-n[0]*dot(fwd,n),fwd[1]-n[1]*dot(fwd,n),fwd[2]-n[2]*dot(fwd,n)]);c.q1=line(c,t);c.q2=line(c,cross(n,t));
  // Снег держит слабее асфальта. После сильного удара в лоб передние колёса зажаты смятым железом.
  c.l1=.05+.12*deep+.25*late+(i<2?s.jam*.3:0)+(off?.5:0);c.l2=K.mu+K.md*deep+.2*late;c.F1=c.F2=0;cs.push(c)
 }
 const high=c=>!c.o&&c.w<0&&tmul(M,c.r)[1]+B.h>1.2*B.tall;
 let land=null,lid=null;const fresh=[];
 for(const c of cs){
  if(c.spring)continue;
  const n=c.n,t=unit(cross(n,Math.abs(n[1])<.9?[0,1,0]:[1,0,0]));
  c.q=line(c,n);c.q1=line(c,t);c.q2=line(c,cross(n,t));c.N=c.F1=c.F2=0;c.max=1e9;
  if(c.o&&c.o.mass){const x=s.p[0]+c.r[0],z=s.p[2]+c.r[2];c.on=pace(c.o,x,z,n);c.t1=pace(c.o,x,z,c.q1.d);c.t2=pace(c.o,x,z,c.q2.d)}
  c.V=c.on-along(c.q,v,w);
  // Тяжёлое дважды бьёт в одно место, когда упёрлось в стену, а машина ещё летит. Стена второй раз так не ударит.
  if(c.o&&c.o.mass&&c.dent&&c.dent.done&&c.V>2.5&&c.gap<c.V*dt+.005){c.dent.gone=true;c.dent=null}
  // Рядом с готовой вмятиной металл уже смят, а дальше метра от неё бьётся целое место.
  const d=c.dent,l=d&&d.back&&c.V>4&&tmul(M,c.r);
  if(c.o&&(d?l&&away(d,l,M)>1&&c.raw<c.V*dt+.005:c.V>2&&c.gap<c.V*dt+.005))fresh.push(c)
 }
 // Новые касания твёрдого, начиная с самого близкого. Пока стена мнёт одно место, до другого она должна ещё достать.
 for(const c of fresh.sort((a,b)=>a.gap-b.gap)){
  const old=c.dent;c.dent=dentOf(s,c.o,tmul(M,c.r),M);if(c.dent&&c.dent!==old)continue;
  if(c.gap>.02&&s.dent.some(d=>!d.done&&!d.back&&d.os.some(o=>same(o,c.o))&&dot(d.N,c.n)>.9))c.wait=true;else c.dent=dent(s,B,M,c)
 }
 for(const c of cs){
  if(c.spring)continue;const V=c.V;
  if(c.wait||c.dent&&!c.dent.back){c.max=0;continue}
  // Отскок только у настоящего касания, сильнее удар — меньше отскок. Снег почти не пружинит.
  c.goal=c.on+(c.gap>.01?-c.gap/dt:V>1.2?V*(c.o?clamp(.3-.02*V,.08,.28):.04):0);
  // Крыша и борта проминаются, снег под ними уминается: касание длится сотые секунды, а не один шаг.
  if(!c.o){c.max=B.m*G*dt*(c.w>=0?16:K.g+K.g2*(c.sink/K.sink)**2);if(V>1&&c.gap<V*dt){if(V>1.5&&(!land||V>land.V))land=c;if(high(c)&&(!lid||V>lid.V))lid=c}}
 }
 for(const d of s.dent){
  if(d.done)continue;
  // Ствол или угол дома не стоит на месте: пока машину крутит, он едет вдоль неё. Металл держит поперёк той грани, в которую он вошёл.
  if(!d.face&&d.v0){
   const o=d.os[0];
   if(d.pin){const l=tmul(M,[d.pin[0]-s.p[0],0,d.pin[1]-s.p[2]]),e=(l[2]-d.at[2])*d.n[0]-(l[0]-d.at[0])*d.n[2];d.r[0]=d.at[0]-d.n[2]*e;d.r[2]=d.at[2]+d.n[0]*e}
   if(o.top>2.2){const N=mul(M,d.n);N[1]=0;d.N=unit(N)}
  }
  // Стена: машину разворачивает о неё, и давит уже то место, которое ушло глубже.
  if(d.face&&d.v0){const q=patch(s,B,M,d.os,d.N,0,2);if(q){d.r[0]=q.r[0];d.r[2]=q.r[2]}}
  const n=d.N,c=d.c=spot(mul(M,d.r),n,0,0,0,null,-1,0);c.spring=true;if(d.lever!==undefined)c.r[1]=d.lever;c.mn=inv(c,n);const X=s.p[0]+c.r[0],Z=s.p[2]+c.r[2];c.on=pace(d.os[0],X,Z,n);const V=c.on-dot(vel(c),n);let j;
  // Машину развернуло, и пришло место, которое летело быстрее первого: удар сильнее, чем казалось.
  if(d.v0&&!d.back&&V>d.v0*1.05){
   d.v0=V;d.hit.speed=V*hurt(d);d.S=probe(B.i,d.hit,d.from).depth;d.D=Math.max(d.D,d.S/.88,Math.min(V*.03+.02,.9));d.F=Math.max(d.F,V*V/2/Math.max(d.D-d.x,.15))
  }
  if(!d.v0){
   // x — на сколько препятствие уже вошло, D — ход, на котором сила F (на килограмм) гасит всю скорость. Ход растёт вместе
   // со скоростью, поэтому удар длится около 60 мс и на 30, и на 90 км/ч, но до середины салона он не доходит.
   const v=d.v0=Math.max(V,.5),half=Math.abs(d.n[0])*B.hw+Math.abs(d.n[1])*B.e+Math.abs(d.n[2])*B.hl;
   d.hit.speed=v*hurt(d);d.S=probe(B.i,d.hit,d.from).depth;d.D=Math.max(d.S/.88,Math.min(v*.03+.02,.9,.68*half,Math.max(.25,limit(d.hit)+.15-d.from)));d.x=Math.min(d.x,d.D/2);d.F=v*v/2/(d.D-d.x)
  }
  if(!d.back&&V>.3&&s.t-d.t<.2)j=c.mn*Math.min(d.F*force(d.x/d.D)*dt,V);
  else{
   if(!d.back){
    // Дальше металл немного распрямляется и отдаёт машине 4–6 км/ч. end — вмятина, которая останется.
    const e=.03+.7/Math.max(4,d.v0);d.back=s.t;d.X=Math.max(d.x,.01);d.end=Math.min(d.X*.88,d.S);d.U=e*e*c.mn*d.v0*d.v0/(d.X-d.end);
    d.hit.time=s.t-d.t;d.hit.depth=d.end;if(d.v0>14&&d.n[2]>.7&&d.r[1]<.1)s.jam=1
   }
   // Распрямился, или машину снова понесло на препятствие: дальше это обычное касание.
   if(d.x<=d.end||s.t-d.back>.6||V>.5){d.done=true;d.a=d.depth=d.end;own(s,d.hit);continue}
   j=d.U*(d.x-d.end)/(d.X-d.end)*dt
  }
  const a=Math.abs(n[1])<.9?[0,1,0]:[1,0,0];
  const t=unit(cross(n,a));c.N=j;c.q1=line(c,t);c.q2=line(c,cross(n,t));c.t1=pace(d.os[0],X,Z,c.q1.d);c.t2=pace(d.os[0],X,Z,c.q2.d);c.l1=d.os[0].r?1.1:.45;c.l2=.08;c.F1=c.F2=0;push(c,n,j);cs.push(c)
 }
 balance(cs,v,w,im,late);
 // Кузов едет по препятствию или по насту: вращение гаснет быстрее.
 let touching=down>0,scrape=0;
 for(const c of cs)if(c.N>0){touching=true;if(c.spring||!c.o&&c.w>=0)continue;const V=vel(c),x=s.p[0]+c.r[0],z=s.p[2]+c.r[2];V[0]-=pace(c.o,x,z,[1,0,0]);V[2]-=pace(c.o,x,z,[0,0,1]);const a=dot(V,c.n),q=c.o?hyp(V[0]-c.n[0]*a,V[1]-c.n[1]*a,V[2]-c.n[2]*a):hyp(V[0],V[2])*.6;if(q>scrape){scrape=q;s.rub={v:q,kind:c.o?c.o.kind:'ground'}}}
 if(scrape<SCRAPE)s.rub=null;
 // Удар кузовом о землю или снег: одно место — один удар. Крыло и крыша часто ложатся разом, и сильнее бьёт крыло.
 // Крыша мягкая, и на неё оседает вся машина, поэтому её удар не пропадает, даже если он слабее.
 for(const c of land&&(!lid||high(land))?[land]:land?[land,lid]:lid?[lid]:[]){
  // Крыша и стойки мягче переда, и на них ложится вся машина, а скольжение по насту дерёт металл: real — настоящая скорость удара.
  const l=tmul(M,c.r),V=vel(c),slip=hyp(V[0],V[2]),real=c.V,speed=real*(l[1]+B.h>.95*B.tall?2:c.w>=0?1:1.5)+Math.min(3,slip*.2),m=s.marks.find(m=>s.t-m.t<.45&&hyp(l[0]-m.at[0],l[1]-m.at[1],l[2]-m.at[2])<.9);
  if(c!==land&&speed*3.6<STEPS[0])continue; // мягкое касание следа не оставит
  if(!m||c.V>m.v*1.6){
   if(m)Object.assign(m,{t:s.t,v:c.V,at:l});else s.marks.push({t:s.t,v:c.V,at:l});
   const h={t:s.t,kind:W.deep(s.p[0]+c.r[0],s.p[2]+c.r[2])<.08?'ground':'snow',p:[l[0],clamp(l[1]+B.h,.1,1.45*B.tall),l[2]],dir:tmul(M,c.n),r:.45,panel:-1,speed,real,time:dt,over:s.over};h.from=gone(s.own,h);h.depth=probe(B.i,h,h.from).depth;s.hits.push(h);own(s,h)
  }else m.t=s.t
 }
 // Воздух почти не держит, рыхлый снег под кузовом гасит вращение, под конец всё сильнее.
 const flat=down>2&&M[4]>.9,k=Math.exp(-dt*(touching?(scrape>.3?1:.2)+1.6*late:.02));w[0]*=k;w[1]*=k;w[2]*=k;if(touching){const e=Math.exp(-dt*(.08+.8*late));v[0]*=e;v[2]*=e}
 const wq=touching?w:mid;for(let e=0;e<3;e++)s.p[e]+=v[e]*dt;s.q=rotate(s.q,[wq[0]*dt,wq[1]*dt,wq[2]*dt]);M=mat(s.q);
 if(!touching)s.w=spinBy(M,B,L).map(x=>x*k);
 for(const d of s.dent)if(!d.done){d.x-=(dot(vel(d.c),d.N)-d.c.on)*dt;d.hit.way.push(d.x-d.lead)}
 for(const q of s.tow)haul(s,q,s.t);
 if(s.dent.length){
  // Препятствие едет вдоль борта: смятое место тянется за ним и постепенно выталкивает машину.
  contacts(s,B,W,M,buf2);
  for(const d of s.dent){
   // Машина вышла из препятствия и отъехала: дальше оно снова обычное, с любой стороны.
   if(buf2.some(c=>c.dent===d&&c.raw<=0)||!d.done)d.near=s.t;else if(s.t-d.near>.1)d.gone=true;
   const on=buf2.find(c=>c.dent===d&&c.gap<.04);
   if(on&&!d.face){d.here=tmul(M,on.r);d.on=s.t;if(d.done&&hyp(d.here[0]-d.at[0],d.here[2]-d.at[2])>.3)d.a=Math.max(0,d.a-1.6*dt)}
   else if(!on&&s.t-(d.on||0)>.15){d.here=d.at;d.a=d.done?d.depth:0}
  }
 }
 // Борт оседает в снег, а при скольжении поднимается. Выталкивание отдельно от скоростей, поэтому не разгоняет машину.
 const V=hyp(v[0],v[1],v[2]);
 if(s.heap&&hyp(s.p[0]-s.hx,s.p[1]-s.hy,s.p[2]-s.hz)>.08){[s.hx,s.hy,s.hz]=s.p;heaps.press(s.heap,B.boxes,M,s.p)}
 for(const e in s.sink)s.sink[e]*=1-dt*.5;
 contacts(s,B,W,M,buf2);
 for(const c of buf2)if(!c.o&&c.w<0){
  const was=c.sink;if(c.gap<-.004)s.sink[c.id]=Math.min(K.sink,was-c.gap);else if(was)s.sink[c.id]=was*(1-dt*(c.gap>.02?8:Math.min(6,V*.6)));else continue;
  c.gap+=s.sink[c.id]-was
 }
 for(let i=0;i<4;i++){
  if(i)contacts(s,B,W,M,buf2);let any=false;
  for(const c of buf2){
   if(c.gap>-.012||c.dent&&!c.dent.back)continue;
   any=true;const j=clamp(-c.gap-.01,0,c.o?.012:.06)*.5*inv(c,c.n);for(let e=0;e<3;e++)s.p[e]+=c.n[e]*j*im;
   s.q=rotate(s.q,spinBy(M,B,cross(c.r,[c.n[0]*j,c.n[1]*j,c.n[2]*j])));M=mat(s.q)
  }
  if(!any)break
 }
 s.down=down;s.up=M[4];if(s.up<SIDE)s.over=true;
 const O=hyp(s.w[0],s.w[1],s.w[2]);s.calm=touching&&V<.22&&O<.22?s.calm+dt:0;
 s.stand=flat&&!(bog>5&&V>2)&&hyp(s.w[0],s.w[2])<.45&&Math.abs(v[1])<.8?s.stand+dt:0;
 if(s.calm>.3){s.sleep=true;s.v=[0,0,0];s.w=[0,0,0]}
}
// Энергия машины, Дж: движение, вращение и высота. После удара она только убывает.
const energy=(i,s)=>{const B=body(i),w=tmul(mat(s.q),s.w);return .5*B.m*dot(s.v,s.v)+.5*(B.I[0]*w[0]**2+B.I[1]*w[1]**2+B.I[2]*w[2]**2)+B.m*G*s.p[1]};

// ---------- Запись удара ----------
// Расчёт идёт вперёд, а игра проигрывает готовое: удар с первого мига знает свой итог, а #4 и сцена аварии смогут
// заглянуть дальше — extend(run,шагов), потом sample(run,время). begin() начинает запись с любой позы, не только от удара.
const ROW=20,LONG=7;
// a — плоская машина, rest — как она стоит на снегу, sway — качка кузова в этот миг. c — её повреждения: помятое место касается позже,
// broke — номера ломкого, сбитого на этом же шаге.
// s.own — их копия на время записи: запись забегает вперёд, а в c удар попадает, когда его показали.
const twin=(c,i=c.i)=>c?{...car(i),hits:[...c.hits],lost:[...c.lost],spare:[...c.spare]}:car(i);
function begin(i,m,a,W,broke,c){
 const B=body(i),e=stood(c,rest(B,a,W)),k=m.sway,q=quat(a.yaw,e.pitch+k.p,e.roll+k.r),M=mat(q),o=mul(M,[0,B.h,0]),S=Math.sin(a.yaw),C=Math.cos(a.yaw),w=mul(M,[k.vp,0,k.vr]);w[1]+=a.spin;
 const s={p:[a.x+o[0],e.y+k.y+o[1],a.z+o[2]],q,v:[C*a.side-S*a.v,k.vy,-C*a.v-S*a.side],w,t:0,comp:[0,0,0,0],dent:[],marks:[],hits:[],sink:{},broke:new Set(broke),paid:Object.fromEntries(Object.entries(m.paid).map(([k,t])=>[k,t-m.t])),near:[],tow:hauled(m.load.tow,1e9,-m.load.t),now:0,nx:1e9,nz:1e9,heap:null,floor:W.wheelH,hx:1e9,hy:0,hz:0,bogged:-9,jam:0,calm:0,stand:0,sleep:false,air:[0,0,0,0],rub:null,slam:0,down:4,up:M[4],over:false,off:[0,0,0,0],own:twin(c,i),skin:null};
 if(c){s.off=sunken(c);s.skin=outline(c);shapes.set(s.own.hits,shapes.get(c.hits))}
 // Помятое место, в котором препятствие ещё стоит.
 for(const {o,n:[x,z],k} of m.nest){const N=[x,0,z],A=box(i,a),P=touch(A,o)?.P||[],at=P.length?tmul(M,[(P[0].x+P.at(-1).x)/2-s.p[0],0,(P[0].z+P.at(-1).z)/2-s.p[2]]):[0,0,0];s.dent.push({os:[o],t:-1,N,n:tmul(M,N),face:null,r:at,at,here:at,half:P.length>1?hyp(P[0].x-P[1].x,P[0].z-P[1].z)/2:0,a:k,depth:k,from:0,done:true})}
 return{B,W,s,f:new Float32Array(ROW*120*LONG),rub:[],slam:[],n:0,take:0,hits:s.hits,said:0,tau:0,hold:.25,keep:0,flip:-1,still:0,done:false}
}
function extend(r,steps){
 const s=r.s,f=r.f;s.now=r.tau;
 for(let i=0;i<steps&&!r.done;i++){
  step(s,r.B,r.W);r.rub[r.n]=s.rub;r.slam[r.n]=s.slam;const o=r.n++*ROW;
  for(let k=0;k<3;k++){f[o+k]=s.p[k];f[o+7+k]=s.v[k];f[o+10+k]=s.w[k]}for(let k=0;k<4;k++){f[o+3+k]=s.q[k];f[o+13+k]=s.comp[k]}f[o+17]=s.down;f[o+18]=s.up;f[o+19]=s.stand>.12;
  if(r.flip<0&&s.up<SIDE)r.flip=s.t;if(hyp(s.v[0],s.v[1],s.v[2])>.7||hyp(s.w[0],s.w[1],s.w[2])>.6)r.still=s.t;
  if(s.sleep||r.n>=120*LONG)r.done=true
 }
}
// Чем кончится досчитанная запись: true — машина стоит на колёсах.
const stands=r=>{const o=(r.n-1)*ROW;return r.f[o+18]>.85&&r.f[o+17]>2};
const posed=()=>({p:[0,0,0],q:[0,0,0,1],v:[0,0,0],w:[0,0,0],comp:[0,0,0,0],down:4,up:1,stand:false,x:0,y:0,z:0});
// Поза в любой миг записи. x, y, z — начало осей кузова: точка дороги под центром, как у машины в игре.
function sample(r,t,o=posed()){
 const u=clamp(t/DT-1,0,r.n-1),i=Math.floor(u),j=Math.min(r.n-1,i+1),k=u-i,a=i*ROW,b=j*ROW,f=r.f,s=f[a+3]*f[b+3]+f[a+4]*f[b+4]+f[a+5]*f[b+5]+f[a+6]*f[b+6]<0?-1:1;let l=0;
 for(let e=0;e<3;e++){o.p[e]=f[a+e]+(f[b+e]-f[a+e])*k;o.v[e]=f[a+7+e]+(f[b+7+e]-f[a+7+e])*k;o.w[e]=f[a+10+e]+(f[b+10+e]-f[a+10+e])*k}
 for(let e=0;e<4;e++){o.q[e]=f[a+3+e]*(1-k)+f[b+3+e]*k*s;l+=o.q[e]**2;o.comp[e]=f[a+13+e]*(1-k)+f[b+13+e]*k}
 l=1/Math.sqrt(l);for(let e=0;e<4;e++)o.q[e]*=l;o.down=f[a+17];o.up=f[a+18];o.stand=f[a+19]>0;
 const c=mul(mat(o.q),[0,r.B.h,0]);o.x=o.p[0]-c[0];o.y=o.p[1]-c[1];o.z=o.p[2]-c[2];return o
}

// ---------- Обычная езда и удар ----------
// Движение машины между шагами, в сохранение не идёт. run — запись удара, пока она играет, pose — поза из неё;
// lying — запись кончилась, а машина не на колёсах; load — тяжёлое, которое машина толкнула и которое ещё едет; sway — качка кузова; nest — препятствия, которые остались
// в смятом месте: {o, n — куда из него выезжать, k — глубина}; talk — недавние касания, чтобы не считать их дважды.
const motion=()=>({run:null,pose:posed(),stage:'',lying:false,test:null,wait:0,seen:{k:0,side:0,till:0},stay:{x:1e9,z:0,t:0},sway:{y:0,p:0,r:0,vy:0,vp:0,vr:0,z:[0,0,0,0],u:[0,0,0,0],x:1e9,zz:0},nest:[],talk:[],paid:{},t:0,x:0,z:0,hull:{},load:cargo()});
// Как машина стоит на снегу: по высоте под колёсами.
function rest(B,a,W,done){
 return W.rest?W.rest(a,done):stand(B,a,W)
}
function stand(B,a,W,height=W.wheelH){
 const s=Math.sin(a.yaw),c=Math.cos(a.yaw);let y=0,p=0,r=0,X=0,Z=0;
 for(const {r:[x,,z]} of B.wheels){const h=height(a.x+x*c+z*s,a.z+z*c-x*s);y+=h/B.wheels.length;p-=h*z;r+=h*x;X+=x*x;Z+=z*z}
 return{y,pitch:p/Z,roll:r/X}
}
// Та же стойка с учётом потерянных колёс.
const stood=(c,e)=>{const q=c&&stance(c);return q?{y:e.y+q.y,pitch:e.pitch+q.pitch,roll:e.roll+q.roll}:e};
const box=(i,a,x=a.x,z=a.z,yaw=a.yaw)=>{const {hw,hl,off}=impact.bodies[i];return{x,z,yaw,hw,hl,off}};
const shifted=(o,n,k)=>({...o,x:o.x-n[0]*k,z:o.z-n[1]*k,real:o.real||o}),touch=(A,o,free)=>o.r?impact.boxRound(A,o):impact.boxBox(A,o,free);
// На сколько препятствие сидит в кузове A, если вынимать его вдоль n. Не больше max.
function sunk(A,o,n,max){
 if(!touch(A,o))return 0;if(touch(A,shifted(o,n,max)))return max;
 let a=0,b=max;for(let i=0;i<9;i++){const k=(a+b)/2;if(touch(A,shifted(o,n,k)))a=k;else b=k}return b
}
// Что машина заденет на этом шаге сильнее всего: точка, нормаль и скорость поперёк препятствия. В see() b — то, что едет само,
// car — это машина друга, а не тяжёлое: у неё нет ни вида, ни высоты.
function ahead(i,a,dt,list,rivals){
 const s=Math.sin(a.yaw),c=Math.cos(a.yaw),vx=c*a.side-s*a.v,vz=-c*a.v-s*a.side,A=box(i,a,a.x+vx*dt,a.z+vz*dt,a.yaw+a.spin*dt);let best=null;
 const see=(o,h,b,car=false)=>{
  if(!h)return;let v=0,x=0,z=0,w=0;const [q,e]=h.P;
  for(const p of h.P){v=Math.max(v,-((vx+a.spin*(p.z-a.z)-(b?b.vx+b.w*(p.z-b.z):0))*h.x+(vz-a.spin*(p.x-a.x)-(b?b.vz-b.w*(p.x-b.x):0))*h.z));const k=p.p+.002;x+=p.x*k;z+=p.z*k;w+=k}
  if(!best||v>best.speed)best={o,car,speed:v,x:x/w,z:z/w,nx:h.x,nz:h.z,half:e?hyp(q.x-e.x,q.z-e.z)/2:0}
 };
 for(const o of list)see(o,touch(A,o,o.r?null:covered(list,o)),o.mass&&o.vx!==undefined&&{x:o.x,z:o.z,vx:o.vx,vz:o.vz,w:o.spin||0});
 // Чужая машина за этот шаг тоже сдвинется. Без этого удар в стоящую машину её хозяин бы не заметил.
 for(const b of rivals)if(b.apart){const B={...b,x:b.x+b.vx*dt,z:b.z+b.vz*dt,yaw:b.yaw+b.w*dt};see(b,impact.boxBox(A,B),B,true)}
 return best
}
// Плоский удар: одно касание длится много шагов, а в повреждения идёт один раз или когда стало заметно сильнее.
function tell(c,m,a,t){
 const s=Math.sin(a.yaw),k=Math.cos(a.yaw),X=t.x-a.x,Z=t.z-a.z,x=X*k-Z*s,z=X*s+Z*k,o=t.o;
 m.talk=m.talk.filter(q=>m.t-q.at<.3);
 const q=m.talk.find(q=>(q.o===o||same(q.o,o))&&hyp(q.x-x,q.z-z)<1);
 if(q){q.at=m.t;q.x=x;q.z=z;if(t.speed<q.v*1.5+1)return[];q.v=t.speed}else m.talk.push({o,x,z,v:t.speed,at:m.t});
 const h={t:m.t,id:o.id,kind:t.car?'car':o.kind,p:[x,t.car||o.r?.5:Math.min(.52*tallOf(c.i),o.top*.6),z],dir:[t.nx*k-t.nz*s,0,t.nx*s+t.nz*k],r:t.car?clamp(t.half,.1,.9):o.r||clamp(t.half,.1,.9),panel:-1,speed:t.car?t.speed*felt(m.hull.o,o):t.speed,time:DT};
 return[{...h,...hit(c,h,motionOf(a))}]
}
// Какая доля удара машины о машину достаётся этой, A. Легковые почти равны, и удар каждой достаётся целиком, а грузовик легковую
// почти не чувствует. im — единица, делённая на массу.
const felt=(A,b)=>A.im*2<b.im?2*A.im/(A.im+b.im):1;
// Скользит ли машина вдоль того, чего касается: {v, kind} или null.
function rubs(a,{o,x,z,nx,nz,car}){
 const s=Math.sin(a.yaw),k=Math.cos(a.yaw),X=k*a.side-s*a.v+a.spin*(z-a.z)-(o.vx||0),Z=-k*a.v-s*a.side-a.spin*(x-a.x)-(o.vz||0),n=X*nx+Z*nz,v=hyp(X-nx*n,Z-nz*n);
 return v<SCRAPE?null:{v,kind:car?'car':o.kind}
}
// Движение плоской машины в осях кузова.
const motionOf=a=>({v:[a.side,0,-a.v],w:[0,a.spin,0]});
// Что удар h сделал с машиной. Лёгкий толчок тяжёлого следа не оставляет, а крутой мнёт её отдельным ударом, см. heave().
const bruise=(c,h,ride)=>h.push!==undefined&&h.speed<.8?{zone:zoneOf(h.dir),step:0,wheel:'',depth:0,met:[],mark:null,events:[]}:hit(c,h,ride);
// Ломкое, которое на этой скорости не устоит, — толчок, а не стена. Возвращает удары по нему.
function smash(c,m,a,dt,list){
 const {im,ii}=m.hull.o,hits=[],queue=[...list];let held=[];
 for(const o of queue){
  if(!o.breaks)continue;
  const s=Math.sin(a.yaw),k=Math.cos(a.yaw),vx=k*a.side-s*a.v,vz=-k*a.v-s*a.side,free=o.r?null:covered(list,o),at=f=>touch(box(c.i,a,a.x+vx*dt*f,a.z+vz*dt*f,a.yaw+a.spin*dt*f),o,free);let h=at(1);if(!h)continue;
  // За шаг быстрая машина накрывает тонкий столбик целиком: ищем миг, когда она его коснулась, иначе удар в лоб покажется боковым.
  for(let i=0,lo=0,hi=1;i<6;i++){const f=(lo+hi)/2,q=at(f);if(q){h=q;hi=f}else lo=f}
  // Длинное задето целым краем машины: толчок приходится на середину этого края, а не на его угол.
  let X=0,Z=0,w=0;for(const p of h.P){const e=p.p+.002;X+=p.x*e;Z+=p.z*e;w+=e}X=X/w-a.x;Z=Z/w-a.z;
  const n=[h.x,0,h.z],v=o.mass?pace(o,a.x+X,a.z+Z,n)-(vx+a.spin*Z)*h.x-(vz-a.spin*X)*h.z:-(vx-(o.vx||0)+a.spin*Z)*h.x-(vz-(o.vz||0)-a.spin*X)*h.z,rest=!o.mass&&again(m.paid,o,m.t),k1=im+ii*(Z*h.x-X*h.z)**2;
  let q=(v>0||rest)&&o.breaks(Math.max(0,v),1/im,rest,o.mass&&{x:a.x+X,z:a.z+Z,nx:h.x,nz:h.z,k:k1,from:o.real||o});
  // Тяжёлое ещё едет, но дальше ему некуда: машина теряет всю скорость поперёк него.
  if(!q&&v>0&&o.mass&&o.vx!==undefined)q={lost:v*im/k1,turn:1,r:null};
  if(!q){held.push(o);continue}
  const ride=motionOf(a);if(rest)q.lost=0;else if(o.row){m.paid[o.row]=m.t;queue.push(...held.filter(b=>b.row===o.row));held=held.filter(b=>b.row!==o.row)}
  const x=vx+h.x*q.lost,z=vz+h.z*q.lost;a.v=-s*x-k*z;a.side=k*x-s*z;a.spin+=(Z*h.x-X*h.z)*q.lost*ii/im*q.turn;
  const e={t:m.t,id:o.id,kind:o.kind,p:[X*k-Z*s,Math.min(midOf(c.i),o.top*.6),X*s+Z*k],dir:[h.x*k-h.z*s,0,h.x*s+h.z*k],r:o.r||.3,panel:-1,speed:q.lost,broke:v,time:dt};
  if(q.r)tow(m.load,o.real||o,q.r,m.load.t);
  if(o.mass){const [p,t=p]=h.P;e.r=clamp(hyp(p.x-t.x,p.z-t.z)/2,.1,.9);e.push=q.r}
  hits.push({...e,...bruise(c,e,ride)})
 }
 return hits
}
// Выталкивает машину из тяжёлого, которое едет: скорость уже поделил удар, а место у них не может быть одно.
function part(c,m,a,o){
 const A=m.hull.o,e=ease(c,box(c.i,a),o),h=touch(box(c.i,a),e?shifted(o,e.n,e.k):o);if(!h)return;
 A.x=a.x;A.z=a.z;A.yaw=a.yaw;impact.part(A,STILL,h,.1);a.x=A.x;a.z=A.z;a.yaw=A.yaw
}
const STILL={x:0,z:0,im:0,ii:0};
// Один шаг машины a: {x,z,yaw,v,side,spin}. c — её повреждения из car(), m — её движение из motion(), W — мир из world().
// Скользящие и слабые удары считает carImpact, руль у игрока. Удар поперёк идёт через объёмный расчёт: пока он играет,
// m.run не пуст, a ведёт запись, а силы шин и мотора считать не нужно.
// Возвращает {hard,snow,lost,hits}: hard и snow — как в carImpact.move(); lost — сколько скорости поперёк препятствия
// отняло твёрдое, м/с: по ней судят о заносе, звуке и аварии; hits — удары этого шага: описание из hit(), итог и id предмета. time — сколько длится удар, с.
// Для звука: rub — кузов скребёт по чему-то: {v — скорость вдоль, м/с, kind — tree|post|wall|car|ground} или null;
// slam — с какой скоростью в этот шаг шлёпнулись о землю колёса, м/с, 0 — не шлёпались.
function move(c,m,a,dt,W){
 const i=c.i,B=body(i);m.load.t=m.load.now=m.t;m.t+=dt;
 // Машину переставили или сменили: R, гараж, другое место.
 if(m.run&&m.run.B!==B||(m.run||m.test||m.nest.length)&&hyp(a.x-m.x,a.z-m.z)>.05){m.run=m.test=null;m.stage='';m.lying=false;m.nest=[]}
 if(m.run)return play(c,m,a,dt,W);
 let list=beside(m.load,W,a.x,a.z,4.7);const rivals=W.rivals(a);
 if(m.nest.length){const A=box(i,a);for(const q of m.nest)q.k=sunk(A,q.o,q.n,q.k);m.nest=m.nest.filter(q=>q.k>.002)}
 // Препятствие, которое стоит в смятом месте или входит в старую вмятину, касается машины позже: на столько оно и отодвинуто.
 if(m.nest.length||outline(c)){
  const s=Math.sin(a.yaw),k=Math.cos(a.yaw),A=box(i,a,a.x+(k*a.side-s*a.v)*dt,a.z-(k*a.v+s*a.side)*dt,a.yaw+a.spin*dt);
  list=list.map(o=>{const q=m.nest.find(q=>same(q.o,o)),e=ease(c,A,o),b=e&&(!q||e.k>q.k)?e:q;return b?shifted(o,b.n,b.k):o})
 }
 if(m.hull.i!==i||m.hull.m!==a.mass)m.hull={i,m:a.mass,o:impact.body(i,a.mass,a.inertia)};
 // Крутой удар в тяжёлое длится и мнёт машину, поэтому его считает запись. Слабый и грузовика — толчок здесь же.
 const rams=B?list.filter(o=>o.mass):[],big=rams.length&&ahead(i,a,dt,rams,[]);
 if(big&&big.speed>4.5){const q=begin(i,m,a,W,[],c);extend(q,4);if(q.hits.some(h=>!h.broke||h.push&&!h.speed))return start(c,m,q,a,dt,W)}
 const v=a.v,side=a.side,weak=smash(c,m,a,dt,list),soft=Math.max(0,...weak.map(h=>h.speed)),broke=weak.map(h=>h.id),light=weak.filter(h=>h.push===undefined).map(h=>h.id);
 list=list.filter(o=>!broke.includes(o.id)&&o.vx===undefined&&!(o.breaks&&again(m.paid,o,m.t)));
 const t=ahead(i,a,dt,list,rivals);let r=null;
 if(B&&t&&!t.car&&t.o.top>.6&&t.speed>2.8&&(t.speed>hyp(a.v,a.side)*.55||t.speed*3.6>=STEPS[3])){
  const q=begin(i,m,a,W,light,c);extend(q,4);if(q.hits.some(h=>!h.broke))r=q
 }
 // Низкий край бьёт в колёса и порог, ниже центра масс: удержится машина или ляжет, решает объёмный расчёт.
 else if(B&&t&&!t.car&&t.o.top<=.6&&t.speed>3)r=begin(i,m,a,W,light,c);
 const pile=W.piles&&W.piles.near(a.x,a.z,4.5),bog=pile&&!r?stick(i,a,dt,W,pile):null;
 // Быстро и всем передом в снег — считает объёмный расчёт. Медленно или краем бампера — машина вязнет, но руль у игрока.
 if(bog)if(B&&bog.cut>9&&hyp(a.v,a.side)>4)r=begin(i,m,a,W,light,c);else bog.go();
 // Проба не знает, что тяжёлое толкнули: её начнут заново.
 if(weak.some(h=>h.push!==undefined))m.test=null;else if(B&&!r)r=trial(c,m,a,W,light);
 if(r){const q=start(c,m,r,a,dt,W);q.hits.unshift(...weak);q.lost=Math.max(q.lost,soft);return q}
 const rub=t&&rubs(a,t),hits=t&&t.speed>.8?tell(c,m,a,t):[],{hard,snow}=impact.move(a,dt,m.hull.o,list,W.edge,rivals);
 // Кузов клюёт или кренится от удара, и от тяжёлого ломкого тоже: от поленницы, снеговика, забора.
 if(hard>.6||soft>.6){m.sway.vp+=clamp((a.v-v)*.06,-1.2,1.2);m.sway.vr+=clamp((a.side-side)*.07,-1.2,1.2)}
 // Тяжёлое проехало этот шаг вместе с машиной.
 const {load}=m,tow=load.tow.map(q=>{haul(load,q,m.t);part(c,m,a,q.o);return{id:q.id,sec:m.t-q.list.at(-1).t}});load.tow=load.tow.filter(q=>q.o.vx!==undefined);
 m.x=a.x;m.z=a.z;return{hard,snow:bog&&bog.cut>2?Math.max(snow,bog.V*1.2):snow,lost:Math.max(hard,soft),hits:[...weak,...hits],rub,slam:0,dug:pile?furrow(i,a,W,pile):null,tow}
}
// Машина в куче, пока её ведёт обычная езда. cut — на сколько снег тормозит, м/с², V — скорость у снега, go() — применить.
function stick(i,a,dt,W,pile){
 const B=hull(i);if(!B)return null;
 const {M,p}=level(B,a,W),s=Math.sin(a.yaw),c=Math.cos(a.yaw),v=[c*a.side-s*a.v,0,-c*a.v-s*a.side],w=[0,a.spin,0],im=1/B.m,ii=1/(a.inertia||impact.bodies[i].I),was=[v[0],v[2]];
 const arm=(r,d)=>r[2]*d[0]-r[0]*d[2],q=wade(B,pile,M,p,v,w,dt,(r,n)=>1/(im+ii*arm(r,n)**2),(r,j)=>{v[0]+=j[0]*im;v[2]+=j[2]*im;w[1]+=arm(r,j)*ii});
 // На склоне кучи машину тянет вниз.
 let P=0,R=0,X=0,Z=0;for(const {r:[x,,z]} of B.wheels){const h=heaps.firm(pile,a.x+x*c+z*s,a.z+z*c-x*s);P-=h*z;R+=h*x;X+=x*x;Z+=z*z}
 return{cut:hyp(v[0]-was[0],v[2]-was[1])/dt,V:q.V,go(){a.v=-s*v[0]-c*v[2]-G*dt*Math.sin(Math.atan(P/Z));a.side=c*v[0]-s*v[2]-G*dt*Math.sin(Math.atan(R/X));a.spin=w[1]}}
}
// Поза машины, которая стоит на снегу: поворот и центр масс.
function level(B,a,W,e=rest(B,a,W)){const M=mat(quat(a.yaw,e.pitch,e.roll)),o=mul(M,[0,B.h,0]);return{M,p:[a.x+o[0],e.y+o[1],a.z+o[2]]}}
function furrow(i,a,W,pile){const B=hull(i);if(!B)return null;const {M,p}=level(B,a,W);return mark(B,pile,W.piles.press,M,p)}
const flown=(B,a,{y,q})=>{const M=mat(q),o=mul(M,[0,B.h,0]);return{M,p:[a.x+o[0],y+o[1],a.z+o[2]]}};
// Машина, которую ведёт другой компьютер, проехала из was в a. Возвращает, насколько куча её подняла и наклонила, и dug.
// pose — {y,q}, если её ведёт запись удара: тогда куча мнётся кузовом в этой позе.
function trail(i,a,W,was,pose){
 const B=hull(i),pile=W.piles&&W.piles.near(a.x,a.z,4.5);if(!B||!pile)return null;
 // Быстрая проходит за кадр полметра и больше, вмятина должна остаться сплошной. Издалека она не проехала, а появилась.
 const far=hyp(a.x-was.x,a.z-was.z),n=far>6?1:Math.max(1,Math.ceil(far/.25));let dug=null;
 for(let k=n;k--;){const q={x:a.x+(was.x-a.x)*k/n,z:a.z+(was.z-a.z)*k/n,yaw:a.yaw},{M,p}=pose?flown(B,q,pose):level(B,q,W,stand(B,q,W)),d=mark(B,pile,W.piles.press,M,p);if(d)dug={...d,v:d.v+(dug?dug.v:0)}}
 return{...stand(B,a,W,(x,z)=>W.wheelH(x,z)-W.bare(x,z)),dug}
}
// ---------- Подбросило, авария, лежит ----------
// m.stage: '' — едет сама; 'loose' — машину ведёт запись, но сцены нет; 'crash' — авария: сильнейший удар или машина
// ложится на бок; 'lying' — лежит или застряла и ждёт R. Из 'loose' можно попасть в 'crash', назад в '' — встав на колёса.
// Переворот решает только проба: тот же объёмный расчёт с той же скоростью, посчитанный на секунду вперёд.
const SIDE=.25,LEAN=Math.cos(.26),AIR=.3,FAR=1.2; // крыша почти на боку; наклон к снегу 15°; в воздухе, с; сколько считать пробу, с
// Оторвались ли колёса: кузов наклонён к снегу под ними. Просто ехать по склону можно и без записи.
function lifted(s,B,W){
 const M=mat(s.q),[a,b,c,d]=B.wheels.map(w=>{const r=mul(M,w.r),x=s.p[0]+r[0],z=s.p[2]+r[2];return[x,s.floor(x,z),z]}),to=(p,q)=>[q[0]-p[0],q[1]-p[1],q[2]-p[2]];
 return Math.abs(dot(unit(cross(to(b,c),to(a,d))),[M[1],M[4],M[7]]))<LEAN
}
// Стоит ли пробовать: 1 — несёт боком на подъём или край, 2 — колесо лезет на кучу или срывается в яму, 0 — незачем.
// h — насколько снег под колёсами выше или ниже нынешнего через мгновение. Рельеф любой: вал, куча, канава, насыпь.
function risk(B,a,W){
 if(hyp(a.v,a.side)<4)return 0;
 const s=Math.sin(a.yaw),c=Math.cos(a.yaw),vx=c*a.side-s*a.v,vz=-c*a.v-s*a.side,slide=Math.abs(a.side)>5.5;
 const at=({r:[x,,z]},t)=>{const q=a.yaw+a.spin*t,S=Math.sin(q),C=Math.cos(q);return W.wheelH(a.x+vx*t+x*C+z*S,a.z+vz*t+z*C-x*S)};
 let mean=0,out=0;for(const w of B.wheels)mean+=at(w,0)/4;
 for(const t of [0,.07,.14])for(const w of B.wheels){const h=at(w,t)-mean;if(h>.3||h<-.6)return 2;if(slide&&(h>.05||h<-.15))out=1}
 return out
}
// Проба считается по кусочку за шаг, а машина пока едет сама. Возвращает запись, когда ясно, что машину положит или подбросит.
// broke — ломкое, которое машина сбила на этом шаге сама: в записи его больше нет.
function trial(c,m,a,W,broke){
 const i=c.i,B=body(i);let q=m.test;
 if(q)for(const id of broke){q.r.s.broke.add(id);q.gone.add(id)}
 if(!q){
  if(m.t<m.wait)return null;
  m.wait=m.t+.04;const k=risk(B,a,W),side=Math.abs(a.side);
  // Проба уже проехала этот вал целиком. Плоский расчёт теряет на нём меньше скорости, поэтому пробовать заново с середины
  // нечестно: ответ тот же, пока машина не съехала, не понесло сильнее и впереди нет чего-то круче.
  if(!k)return null;
  if(k<=m.seen.k&&side<m.seen.side&&m.t<m.seen.till){m.seen.till=m.t+.4;return null}
  q=m.test={r:begin(i,m,a,W,broke,c),from:m.t,k,side,air:0,gone:new Set()}
 }
 for(let k=0;k<16;k++){
  const r=q.r,s=r.s;r.tau=m.t-q.from;extend(r,1);q.air=s.down?0:q.air+DT;
  if(q.air>AIR||s.up<LEAN&&lifted(s,B,W)){m.test=null;r.tau=m.t-q.from;r.hold=s.t;for(let e=s.hits.length;e--;)if(q.gone.has(s.hits[e].id))s.hits.splice(e,1);return r}
  // До препятствия машина доедет сама, и удар начнёт свою запись.
  if(r.done||s.t>FAR||r.hits.some(h=>h.id!==undefined&&(!h.broke||h.push))){m.test=null;m.seen={k:q.k,side:q.side*1.1+.5,till:m.t+.4};return null}
 }
 return null
}
function start(c,m,r,a,dt,W){m.run=r;m.test=null;m.nest=[];m.stage='loose';return play(c,m,a,dt,W)}
function play(c,m,a,dt,W){
 const r=m.run,out={hard:0,snow:0,lost:0,hits:[],rub:null,slam:0,dug:null,tow:[]},p=m.pose,from=r.tau;r.tau+=dt;
 // Итог аварии нужен заранее, поэтому она досчитывается до конца по кусочку. Остальное — на полсекунды вперёд.
 // Удар отдаётся наружу сразу, с итогом, поэтому начатое смятие тоже досчитывается: это до 0,1 с.
 const far=m.stage==='loose'?r.tau+.5:LONG;
 for(let k=0;!r.done&&(r.n*DT<r.tau+DT*2||r.s.dent.some(d=>!d.back&&d.t<=r.tau+DT)||k<8&&r.n*DT<far);k++)extend(r,1);
 r.tau=Math.min(r.tau,r.n*DT);
 for(let k=Math.floor(from/DT+1e-6);k<Math.floor(r.tau/DT+1e-6);k++){out.rub=r.rub[k];out.slam=Math.max(out.slam,r.slam[k])}
 while(r.said<r.hits.length&&r.hits[r.said].t<=r.tau+1e-6){
  const h=r.hits[r.said++],solid=h.id!==undefined||h.kind!=='snow'&&h.kind!=='ground',g=sample(r,h.t),N=mat(g.q),q=bruise(c,h,{v:tmul(N,g.v),w:tmul(N,g.w)});h.mark=q.mark;out.hits.push({...h,...q});
  if(h.broke)out.lost=Math.max(out.lost,h.speed);else if(solid)out.lost=Math.max(out.lost,out.hard=Math.max(out.hard,h.speed));else{out.snow=Math.max(out.snow,h.real*1.6);if(h.pile)out.lost=Math.max(out.lost,h.real)}
  if(solid&&!h.broke&&m.stage==='loose'&&h.speed*3.6>=STEPS[3])m.stage='crash'
 }
 if(m.stage==='loose'&&r.flip>=0)m.stage='crash';
 // Где сейчас тяжёлое: последний толчок, который уже показан.
 if(r.tau<r.n*DT)for(const q of r.s.tow){const e=q.list.findLast(e=>e.t+DT<=r.tau+1e-6);if(e)out.tow.push({id:q.id,sec:r.tau-e.t})}
 sample(r,r.tau,p);const M=mat(p.q),pile=W.piles&&W.piles.near(p.p[0],p.p[2],4.5),yaw=Math.atan2(M[2],M[8]),S=Math.sin(yaw),C=Math.cos(yaw);
 a.x=m.x=p.x;a.z=m.z=p.z;a.yaw+=Math.atan2(Math.sin(yaw-a.yaw),Math.cos(yaw-a.yaw));a.v=-S*p.v[0]-C*p.v[2];a.side=C*p.v[0]-S*p.v[2];a.spin=p.w[1];
 if(pile)out.dug=mark(r.B,pile,W.piles.press,M,p.p,p.comp);
 // Руль возвращается, когда машина стоит на колёсах, а качка затихает. hold — раньше этого события рано.
 // keep — раньше этой секунды рано даже для той, что уже встала: так сцена аварии держит её до своего конца.
 const end=r.done&&r.tau>=r.n*DT;
 if(r.tau>=r.keep&&(p.stand&&r.tau>r.hold&&r.flip<=r.tau||end&&stands(r)))drop(c,m,a,W,M);
 else if(r.done&&r.tau>=r.still&&!stands(r)){m.lying=true;m.stage='lying';if(end)a.v=a.side=a.spin=0}
 if(m.run)shove(c,m,a,dt,W);
 return out
}
// Первый удар не должен ждать, пока браузер разгонит расчёт: в свободное время машина i бьётся на черновике, в пустом мире с одним деревом.
// Сначала по одному шагу записи: неразогнанный удар целиком задержал бы кадр. Звать next(), пока не кончится, см. drill() в dents.js.
function* drill(i){
 const W=world({solids:()=>[{id:1,x:0,z:0,r:.2,c:1,s:0,top:5}]}),at=()=>({x:.2,z:4.5,yaw:0,v:20,side:0,spin:0});
 {const c=car(i),m=motion(),r=begin(i,m,at(),W,[],c);yield;for(let k=0;k<240;k++){extend(r,1);sample(r,r.n*DT,m.pose);yield}for(const h of r.hits){bruise(c,h,{v:[0,0,-9],w:[0,0,0]});yield}}
 for(let n=0;n<3;n++){const c=car(i),m=motion(),a=at();a.v+=n*3;for(let k=0;k<75;k++){move(c,m,a,1/60,W);yield}}
}
// Какая доля вмятины mark вдавлена прямо сейчас: металл идёт вместе с препятствием, больше 1 — ещё пружинит.
// undefined — удар обошёлся без записи, и сколько он длился, неизвестно.
function pressed(m,mark){
 const h=m.run&&m.run.hits.find(h=>h.mark===mark);if(!h)return;const w=h.way,u=(m.run.tau-h.t)/DT;
 if(!w||u>=w.length-1)return 1;const i=Math.max(0,Math.floor(u)),a=w[i];return Math.max(0,a+(w[i+1]-a)*clamp(u-i,0,1))/h.depth
}
// Чужая машина бьёт ту, которую ведёт запись: летящую, скользящую или уже лежащую. Толчок считает carImpact, как и на ходу,
// а запись пишется заново с этой позы: прежнее её продолжение уже неверно.
function shove(c,m,a,dt,W){
 const {run:r,pose:p}=m,B=r.B,o=SHELL[B.i];let M;
 for(const b of W.rivals(a)){
  b.x+=b.vx*dt;b.z+=b.vz*dt;b.yaw+=b.w*dt;M??=mat(p.q);
  // Прямоугольник вокруг кузова: на боку машина уже и выше.
  const s=Math.sin(a.yaw),k=Math.cos(a.yaw),size=(x,y,z)=>Math.abs(M[0]*x+M[3]*y+M[6]*z)*B.hw+Math.abs(M[1]*x+M[4]*y+M[7]*z)*B.e+Math.abs(M[2]*x+M[5]*y+M[8]*z)*B.hl;
  const mid=mul(M,[0,(o.low+o.top)/2-B.h,B.off]),A=Object.assign(impact.body(B.i,a.mass,a.inertia),{x:p.p[0],z:p.p[2],yaw:a.yaw,vx:p.v[0],vz:p.v[2],w:p.w[1],hw:size(k,0,-s),hl:size(s,0,k),off:mid[0]*s+mid[2]*k});
  const h=impact.boxBox(A,b),low=p.p[1]+mid[1]-size(0,1,0)-W.wheelH(b.x,b.z);
  if(!h||low>1.2){b.apart=true;continue}
  if(Math.max(...h.P.map(q=>q.p))>.9)b.apart=false;if(!b.apart)continue;
  const {vx,vz}=A,speed=impact.solve(A,b,h,.3);if(speed<.15)continue;
  redo(c,r,p);
  const [e,f=e]=h.P,x=(e.x+f.x)/2-p.p[0],z=(e.z+f.z)/2-p.p[2],y=W.wheelH(b.x,b.z)+Math.max(.5,low+.1)-p.p[1],d=[A.vx-vx,0,A.vz-vz],w=spinBy(M,B,cross([x,y,z],[d[0]*B.m,0,d[2]*B.m]));
  for(let q=0;q<3;q++){r.s.v[q]+=d[q];r.s.w[q]+=w[q]}
  // Одно касание длится много шагов, а в повреждения идёт один раз.
  m.talk=m.talk.filter(q=>m.t-q.at<.3);const was=m.talk.find(q=>q.o===b);if(was){was.at=m.t;if(speed<was.v*1.5+1)continue;was.v=speed}else m.talk.push({o:b,x,z,v:speed,at:m.t});
  const l=tmul(M,[x,y,z]);if(speed>.8){const g={t:0,kind:'car',p:[l[0],clamp(l[1]+B.h,.1,1.45*B.tall),l[2]],dir:tmul(M,[h.x,0,h.z]),r:clamp(hyp(e.x-f.x,e.z-f.z)/2,.1,.9),panel:-1,speed:speed*felt(A,b),time:DT};g.from=gone(r.s.own,g);g.depth=probe(B.i,g,g.from).depth;r.hits.push(g);strike(r.s.own,g);r.s.skin=outline(r.s.own)}
 }
}
function redo(c,r,p){
 const s=r.s,t=r.tau;
 Object.assign(s,{p:[...p.p],q:[...p.q],v:[...p.v],w:[...p.w],comp:[...p.comp],t:0,nx:1e9,nz:1e9,heap:null,bogged:s.bogged-t,calm:0,stand:0,sleep:false,air:[0,0,0,0],marks:[],dent:s.dent.filter(d=>d.t<=t)});
 for(const d of s.dent){d.t-=t;d.near-=t;d.on-=t;d.back=d.back-t||-1;if(!d.done){d.done=true;d.a=d.depth=d.x}}
 for(const h of s.hits.splice(r.said))if(h.broke)s.broke.delete(h.id);
 // Толчки, которых ещё не показали, тоже не случились.
 s.tow=hauled(s.tow,t,-t);for(const q of s.tow){for(const d of s.dent)d.os=d.os.map(b=>b.id===q.id?q.o:b);haul(s,q,0)}
 // Показанные удары остаются в прошлом, а вмятины прежнего продолжения не случились: металл снова такой, как в c.
 for(const h of s.hits)h.t-=t;
 s.own=twin(c);s.off=sunken(c);s.over=p.up<SIDE;s.skin=outline(c);shapes.set(s.own.hits,shapes.get(c.hits));
 Object.assign(r,{n:0,take:r.take+1,tau:0,hold:.25,flip:p.up<SIDE?0:-1,still:0,done:false})
}
// Застряла: газ держат, а машина за две с половиной секунды не сдвинулась. Раскачка на месте тоже считается. gas — тянет ли мотор.
function stuck(m,a,dt,gas){
 const q=m.stay;if(!(hyp(a.x-q.x,a.z-q.z)<1.2)){q.x=a.x;q.z=a.z;q.t=0}else if(gas)q.t+=dt;
 return q.t>2.5
}
// Обратно в плоскую езду: остаток наклона уходит в качку, вмятое место помнит своё препятствие.
function drop(c,m,a,W,M){
 const {B,s}=m.run,p=m.pose,A=box(B.i,a),l=tmul(M,p.w);
 m.nest=[];
 for(const d of s.dent)if(d.done&&d.a>0){const q=mul(M,d.n),k=hyp(q[0],q[2]);if(k>.5)for(let o of d.os){
  // Тяжёлое запись везла сама, а дальше важно настоящее. Едущее из вмятины выйдет само.
  if(o.mass){o=W.solids(a.x,a.z,4.7).find(b=>b.id===o.id);if(!o||o.vx!==undefined)continue}
  const n=[q[0]/k,q[2]/k],e=sunk(A,o,n,d.from+d.depth+.15);if(e>.002)m.nest.push({o,n:[n[0],n[1]],k:e})}}
 m.load.tow=hauled(s.tow,m.run.tau,m.t-m.run.tau);
 m.run=null;m.stage='';m.lying=false;m.wait=m.t+.3;physics.reset(a);
 const e=stood(c,rest(B,a,W,true));
 Object.assign(m.sway,{y:clamp(p.y-e.y,-.08,.08),p:clamp(Math.asin(-M[5])-e.pitch,-.12,.12),r:clamp(Math.atan2(M[3],M[4])-e.roll,-.12,.12),vy:p.v[1],vp:l[0],vr:l[2],z:[...p.comp],x:1e9})
}
// Качка кузова в обычной езде: груз на четырёх пружинах. Только показ: занос, сцепление и руль от неё не зависят.
// y — ход кузова, p — клевок, r — крен; z — ход колёс FL, FR, RL, RR по неровностям. Частоты настоящего седана: ход и клевок
// 1,4 Гц, крен 1,8 Гц, затухание 0,3 — после толчка два-три видимых качка. soft — мягкость из carPhysics.car().
const HEAVE=8.8,DAMP=.32,ROLL=.37,PITCH=1.79;
// Длинные волны укатанной дороги, м: на виде их нет, но кузов их чувствует.
const wave=(x,z)=>.013*Math.sin(.52*x+.33*z)+.01*Math.sin(.41*z-.36*x+1.3)+.008*Math.sin(.95*z+.6*x);
function sway(c,m,a,dt,W,soft=1){
 const B=body(c.i),w=m.sway;if(!B||m.run||!(dt>1e-4))return w;
 const s=Math.sin(a.yaw),k=Math.cos(a.yaw),u=B.wheels.map(({r:[x,,z]})=>{const X=a.x+x*k+z*s,Z=a.z+z*k-x*s,d=W.bump(X,Z,s,k);return d===null?[0,0]:[d,d+wave(X,Z)]});
 // Машину переставили: новое место без толчка.
 if(hyp(a.x-w.x,a.z-w.zz)>4){w.u=u.map(o=>o[1]);if(w.x<1e8)w.z=u.map(o=>o[0])}w.x=a.x;w.zz=a.z;
 const n=Math.max(1,Math.ceil(dt*180)),h=dt/n,F=HEAVE*HEAVE/4,D=2*DAMP*HEAVE/4,[X,,Z]=B.wheels[3].r,wr=F*4*X*X/ROLL*1.25,wp=F*4*Z*Z/PITCH,q=a.ride||{ax:0,ay:0},du=u.map((o,i)=>(o[1]-w.u[i])/dt);
 for(let e=0;e<n;e++){
  let fy=0,fr=0,fp=0;for(let i=0;i<4;i++){const [x,,z]=B.wheels[i].r,f=F*((w.u[i]+=du[i]*h)-(w.y+w.r*x-w.p*z))+D*(du[i]-(w.vy+w.vr*x-w.vp*z));fy+=f;fr+=f*x;fp-=f*z}
  w.vy+=fy*h;w.vr+=(fr/ROLL-.2*wr*w.r+wr*clamp(q.ay,-9,9)*.0118*soft)*h;w.vp+=(fp/PITCH+wp*clamp(q.ax,-9,9)*.0072*soft)*h;
  w.y+=w.vy*h;w.r+=w.vr*h;w.p+=w.vp*h
 }
 // Упоры подвески.
 for(const [e,l] of [['y',.085],['p',.13],['r',.13]])if(Math.abs(w[e])>l){w[e]=Math.sign(w[e])*l;w['v'+e]*=-.15}
 const near=1-Math.exp(-26*dt);for(let i=0;i<4;i++)w.z[i]+=(u[i][0]-w.z[i])*near;return w
}
return{WHEELS,CORNERS,SHELL,HARD,PARTS,DT,car,parts,lamps,mend,refit,repair,pack,unpack,renew,fitSpares,bare,stance,motorOf,limp,weaken,drag,sway,crush,hit,motion,world,move,trail,stuck,begin,extend,sample,energy,field,fieldOf,noise,hash,dented,carry,pressed,drill}
})();
if(typeof module==='object')module.exports=carCrash;

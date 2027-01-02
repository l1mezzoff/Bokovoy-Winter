// Вид деталей, стёкол и фар: что болтается, чего уже нет, что под этим видно. Что именно случилось, решает расчёт:
// carCrash.parts(c), carCrash.lamps(c) и c.lost. Здесь это только показано, поэтому тот же список ударов выглядит так же.
//   carParts.torn(auto,e)   событие из h.events: сетка отлетевшей детали станет обломком в debris.js, стекло осыплется крошкой
//   carParts.cabin(auto,c)  трещины лобового из салона, каждый кадр, пока смотрим из-за руля
//   carParts.behind(auto,on)  то же для машины с настоящим салоном (Silvia): on — смотрим из-за руля, каждый кадр
// Остальное зовёт dents.js: на каждую машину экрана у него своя Rig, она режет его сетки на детали и двигает их. Ремонт — Rig.mend().
'use strict';
const carParts=(()=>{
const T=THREE,clamp=(v,a,b)=>v<a?a:v>b?b:v,V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);

// ---------- Данные машин ----------
// Другая машина — своя запись с тем же номером, что в carCrash.PARTS. Без записи машина только мнётся.
// piece — какой детали принадлежит треугольник: p — номер панели из sedans-data.js, k — отделка или имя из sedanCar(),
//   x, y, z — его место на целом кузове. Кроме имён из расчёта есть bowl и lens: чаша и линза фары, они остаются в машине.
// hang — как висит деталь: to — куда уходит свободный край [от машины вбок, вверх, назад], turn — угол от едва сорванной до почти оторванной, рад.
// guts — нутро под сорванными панелями: [материал, центр, размер, наклон], both — такое же справа, bar — балка бампера, z = at + bow·x²;
//   motor — простой мотор для машины, под капотом которой нет собранного.
const CARS={0:{
 piece(p,k,x,y,z){
  const S=x<0?'L':'R',a=Math.abs(x);
  if(k==='kitF')return'bumperF';if(k==='kitR'||k==='fins')return'bumperR';if(k==='wing')return'spoiler';if(k.startsWith('plate')||k.startsWith('sill'))return k;
  switch(p){
   case 15:return y<.585?'bumperF':k==='clear'||k==='amber'?'lamp'+S:k==='lens'?'lens'+S:a<.32&&(k==='black'||k==='chrome'||k==='silver')?'grille':k==='chrome'||k==='silver'?'bowl'+S:'';
   case 14:return k==='lamp'?'tail'+S:y<.62&&!(k==='silver'&&y<.42)?'bumperR':'';
   case 13:return'lid';case 16:return'hood';
   case 1:case 2:return z<-1.735?(k==='paint'&&y<.69?'bumperF':a<.5&&z<-1.95?'grille':''):p===1?'wingL':'wingR';
   case 5:case 6:return(z<.262?'doorF':'doorR')+(p===5?'L':'R');
   case 9:case 10:return k==='glass'?(z<.28?'glassF':'glassR')+(p===9?'L':'R'):'';
   case 8:return k==='glass'?'glassB':'';case 11:return'mirrorL';case 12:return'mirrorR'}
  return''
 },
 hang:{
  bumperF:{to:[0,-1,-.35],turn:[.05,.15]},bumperR:{to:[0,-1,.35],turn:[.05,.15]},hood:{to:[0,1,0],turn:[.045,.16]},lid:{to:[0,1,0],turn:[.12,.6]},
  spoiler:{to:[0,1,.4],turn:[.06,.16]},grille:{to:[0,-.7,-1],turn:[.1,.3]},plateF:{to:[0,-1,0],turn:[.35,1.1]},plateR:{to:[0,-1,0],turn:[.35,1.1]},
  mirror:{to:[.15,-1,0],turn:[.35,1]},sill:{to:[.3,-1,0],turn:[.035,.075]},wing:{to:[1,.1,0],turn:[.08,.26]},door:{to:[1,-.12,0],turn:[.05,.13]}},
 guts:{
  box:[['steel',[0,.725,-1.9],[1.1,.045,.055]],['steel',[0,.36,-1.88],[1.2,.05,.07]],['rad',[0,.55,-2.03],[.7,.42,.018]],['black',[0,.545,-1.8],[.74,.37,.05]],
   ['steel',[0,.56,2.27],[1.36,.5,.02]],['raw',[0,.47,2.37],[1.24,.09,.045]],['black',[0,.4,1.85],[1.2,.02,.85]],['steel',[0,.62,1.52],[1.2,.5,.02]]],
  both:[['steel',[.5,.45,-1.96],[.085,.1,.2]],['steel',[.5,.43,-1.45],[.08,.12,.95]],['steel',[.4,.55,-1.88],[.05,.36,.04]],['steel',[.575,.63,-1.38],[.018,.3,.92]],
   ['black',[.58,.68,-1.83],[.3,.11,.08]],['steel',[.63,.755,-1.3],[.05,.03,.8],-.12],['black',[.7,.5,-1.79],[.16,.34,.02]],
   ['steel',[.52,.44,2.3],[.08,.09,.16]],['steel',[.66,.6,1.95],[.016,.36,.66]],['black',[.6,.79,2.3],[.34,.1,.03]]],
  motor:[['steel',[0,.52,-1.38],[.46,.4,.7]],['black',[.03,.745,-1.38],[.3,.07,.64]],['raw',[-.27,.6,-1.38],[.1,.16,.5]],['black',[-.42,.62,-1.02],[.3,.2,.2]],['black',[.45,.68,-1.02],[.2,.19,.24]]],
  bar:{y:.475,at:-2.085,bow:.16,half:.65},
  wire:[['black',.022,[[-.3,.7,-1.82],[-.32,.78,-1.7],[-.2,.8,-1.55],[-.1,.76,-1.45]]]],
  wires:[['black',.008,[[.46,.7,-1.86],[.52,.6,-1.95],[.6,.55,-1.93],[.66,.62,-1.86]]],['red',.0045,[[.48,.69,-1.87],[.56,.58,-1.98],[.63,.6,-1.9]]],['yellow',.0045,[[.45,.68,-1.88],[.5,.54,-1.99],[.58,.5,-1.96]]]]}
},1:{
 // Chaser. Противотуманки едут с бампером. Края лобового и заднего стекла в модели лежат среди боковых, по месту они не боковые.
 piece(p,k,x,y,z){
  const S=x<0?'L':'R',a=Math.abs(x);
  if(k==='kitF')return'bumperF';if(k==='kitR'||k==='fins')return'bumperR';if(k==='wing')return'spoiler';if(k.startsWith('plate')||k.startsWith('sill'))return k;
  switch(p){
   case 15:return y<.45&&(k==='clear'||k==='lens')?'fog'+S:k==='paint'||k==='gap'||y<.45?'bumperF':a<.31&&(k==='black'||k==='chrome')?'grille':k==='clear'||k==='amber'?'lamp'+S:k==='lens'?'lens'+S:k==='plastic'?'bowl'+S:'';
   case 14:return k==='lamp'||k==='smoke'||k==='white'?'tail'+S:k==='paint'||k==='gap'?'bumperR':'';
   case 13:return'lid';case 16:return'hood';
   case 1:case 2:return p===1?'wingL':'wingR';
   case 5:case 6:return k==='paint'&&y<.235?'':(z<.275?'doorF':'doorR')+(p===5?'L':'R');
   case 9:case 10:return k==='paint'?(p===9?'doorFL':'doorFR'):k!=='glass'||z<-.2&&y>.88+(z+.81)*.63?'':z>1.1&&y>1.2?'glassB':(z<.345?'glassF':'glassR')+(p===9?'L':'R');
   case 8:return k==='glass'?'glassB':'';case 11:return'mirrorL';case 12:return'mirrorR'}
  return''
 },
 hang:{
  bumperF:{to:[0,-1,-.35],turn:[.05,.15]},bumperR:{to:[0,-1,.35],turn:[.05,.14]},hood:{to:[0,1,0],turn:[.05,.18]},lid:{to:[0,1,0],turn:[.12,.55]},
  spoiler:{to:[0,1,.4],turn:[.06,.16]},grille:{to:[0,-.7,-1],turn:[.1,.3]},plateF:{to:[0,-1,0],turn:[.35,1.1]},plateR:{to:[0,-1,0],turn:[.3,.9]},
  mirror:{to:[.15,-1,0],turn:[.35,1]},sill:{to:[.3,-1,0],turn:[.035,.075]},wing:{to:[1,.1,0],turn:[.08,.26]},door:{to:[1,-.12,0],turn:[.05,.13]}},
 guts:{
  box:[['steel',[0,.655,-1.9],[1.1,.045,.055]],['steel',[0,.31,-1.86],[1.14,.05,.07]],['rad',[0,.49,-1.97],[.68,.38,.018]],['black',[0,.49,-1.76],[.72,.34,.05]],
   ['steel',[0,.52,2.27],[1.3,.46,.02]],['raw',[0,.44,2.36],[1.18,.09,.045]],['black',[0,.37,1.85],[1.2,.02,.85]],['steel',[0,.6,1.52],[1.2,.5,.02]]],
  both:[['steel',[.5,.43,-1.9],[.085,.1,.2]],['steel',[.5,.41,-1.45],[.08,.12,.95]],['steel',[.4,.49,-1.84],[.05,.34,.04]],['steel',[.575,.6,-1.34],[.018,.3,.88]],
   ['black',[.55,.6,-1.76],[.34,.13,.06]],['steel',[.63,.7,-1.28],[.05,.03,.8],-.12],['black',[.7,.45,-1.74],[.14,.34,.02]],
   ['steel',[.52,.42,2.28],[.08,.09,.16]],['steel',[.66,.58,1.95],[.016,.36,.66]],['black',[.6,.76,2.22],[.32,.16,.03]]],
  motor:[['steel',[0,.5,-1.37],[.46,.38,.7]],['black',[.03,.715,-1.37],[.3,.07,.64]],['raw',[-.27,.58,-1.37],[.1,.16,.5]],['black',[-.42,.6,-1.02],[.3,.2,.2]],['black',[.45,.65,-1.02],[.2,.19,.24]]],
  bar:{y:.43,at:-2.03,bow:.2,half:.64},
  wire:[['black',.022,[[-.3,.64,-1.8],[-.32,.73,-1.68],[-.2,.76,-1.54],[-.1,.73,-1.44]]]],
  wires:[['black',.008,[[.42,.63,-1.84],[.48,.55,-1.93],[.56,.5,-1.91],[.62,.56,-1.82]]],['red',.0045,[[.44,.62,-1.84],[.52,.52,-1.95],[.6,.54,-1.86]]],['yellow',.0045,[[.41,.61,-1.85],[.46,.48,-1.95],[.54,.44,-1.92]]]]}
},6:{
 // Supra. Интеркулер держится за кузов, а не за бампер. Задняя дверь — крышка вместе с рамкой стекла и дворником. Из-под сорванной
 // задней накладки видны стальная панель, усилитель, ниша запаски и глушитель, фонари остаются на месте.
 piece(p,k,x,y,z){
  const S=x<0?'L':'R',a=Math.abs(x);
  if(k==='kitF')return'bumperF';if(k==='kitR'||k==='fins')return'bumperR';if(k==='wing')return'spoiler';if(k.startsWith('plate')||k.startsWith('sill'))return k;
  switch(p){
   case 15:return k==='paint'||k==='gap'||k==='chrome'||y<.5&&a>.45?'bumperF':y<.5?'':k==='clear'?'lamp'+S:k==='lens'?'lens'+S:k==='grey'||k==='plastic'?'bowl'+S:'';
   case 14:return y>.745?(k==='lamp'||k==='clear'||k==='white'||k==='amber'?'tail'+S:''):k==='silver'||k==='black'&&a<.6?'':'bumperR';
   case 13:return k==='gap'&&a>.66&&y<.85?'':'lid';case 16:return y<.3?'':'hood';
   case 1:case 2:return p===1?'wingL':'wingR';
   case 5:case 6:return p===5?'doorFL':'doorFR';
   case 9:case 10:return k==='glass'?(z<.68?'glassF':'glassR')+(p===9?'L':'R'):'';
   case 8:return k==='glass'?'glassB':'lid';case 11:return'mirrorL';case 12:return'mirrorR'}
  return''
 },
 hang:{
  bumperF:{to:[0,-1,-.35],turn:[.05,.15]},bumperR:{to:[0,-1,.35],turn:[.05,.14]},hood:{to:[0,1,0],turn:[.05,.2]},lid:{to:[0,1,0],turn:[.05,.24]},
  spoiler:{to:[0,1,.4],turn:[.06,.18]},plateF:{to:[0,-1,0],turn:[.35,1.1]},plateR:{to:[0,-1,0],turn:[.35,1.1]},
  mirror:{to:[.15,-1,0],turn:[.35,1]},sill:{to:[.3,-1,0],turn:[.035,.075]},wing:{to:[1,.1,0],turn:[.07,.22]},door:{to:[1,-.12,0],turn:[.045,.11]}},
 guts:{
  box:[['steel',[0,.6,-1.92],[1,.045,.055]],['steel',[0,.25,-1.9],[.84,.06,.08]],['rad',[0,.46,-1.86],[.66,.38,.018]],['black',[0,.46,-1.76],[.62,.34,.05]],
   ['steel',[0,.52,2.03],[1.22,.44,.02]],['steel',[0,.74,1.99],[1.16,.05,.06]],['raw',[0,.48,2.11],[1.12,.1,.05]],['black',[0,.31,1.72],[.64,.2,.62]],['black',[0,.43,1.66],[1.28,.02,.72]],['black',[0,.64,1.27],[1.1,.44,.02]]],
  both:[['steel',[.435,.42,-1.92],[.09,.12,.24]],['steel',[.42,.4,-1.4],[.09,.13,.9]],['steel',[.52,.58,-1.25],[.018,.32,.9]],['steel',[.55,.69,-1.33],[.2,.16,.26]],
   ['black',[.5,.6,-1.74],[.34,.12,.05]],['steel',[.64,.67,-1.15],[.05,.03,.75],-.12],['black',[.72,.42,-1.62],[.14,.3,.02]],
   ['steel',[.43,.45,2.1],[.09,.1,.1]],['steel',[.7,.5,1.82],[.016,.42,.5]]],
  motor:[['steel',[0,.47,-1.22],[.4,.38,.78]],['black',[0,.69,-1.22],[.25,.07,.74]],['raw',[-.25,.55,-1.2],[.1,.16,.56]],['raw',[.3,.5,-1.14],[.18,.2,.26]],['black',[-.42,.58,-.95],[.2,.18,.2]]],
  bar:{y:.52,at:-2.03,bow:.32,half:.6},
  wire:[['black',.022,[[-.28,.58,-1.84],[-.3,.68,-1.72],[-.18,.72,-1.56],[-.09,.7,-1.46]]]],
  wires:[['black',.008,[[.38,.6,-1.8],[.46,.52,-1.9],[.54,.5,-1.88],[.6,.56,-1.78]]],['red',.0045,[[.4,.6,-1.8],[.5,.48,-1.92],[.58,.5,-1.84]]],['yellow',.0045,[[.37,.58,-1.82],[.44,.44,-1.92],[.52,.42,-1.9]]]]}
},3:{
 // ВАЗ-2107. Бампер — железная балка, см. beam в dents.js: уходит целиком, панели под ним остаются на кузове.
 piece(p,k,x,y,z){
  const S=x<0?'L':'R',a=Math.abs(x);
  if(k==='kitF')return'bumperF';if(k==='kitR'||k==='fins')return'bumperR';if(k==='wing')return'spoiler';if(k.startsWith('plate')||k.startsWith('sill'))return k;
  if(dents.cars[3].beam(p,k,x,y,z))return p===15?'bumperF':'bumperR';
  switch(p){
   case 15:return k==='clear'||k==='trim'||k==='amber'&&a>.55?'lamp'+S:k==='lens'?'lens'+S:a<.335&&z<-1.745&&y>.56&&y<.8&&k!=='paint'&&k!=='grey'?'grille':a>.34&&a<.62&&y>.58&&y<.76&&(k==='silver'||k==='chrome'||k==='amber'||k==='plastic'&&z>-1.758)?'bowl'+S:'';
   case 14:return k==='lamp'||k==='amber'||k==='white'?'tail'+S:'';
   case 13:return'lid';case 16:return'hood';
   // У крыла только наружный лист с поворотником: стенки моторного отсека и фартук под бампером — кузов.
   case 1:case 2:return k==='paint'&&(a>.72||z>-1.635||y>.5)||k==='amber'||k==='plastic'&&a>.755&&y>.6?p===1?'wingL':'wingR':'';
   case 5:case 6:return(z<.238?'doorF':'doorR')+(p===5?'L':'R');
   case 9:case 10:return k==='glass'?(z<.24?'glassF':'glassR')+(p===9?'L':'R'):'';
   case 8:return k==='glass'?'glassB':'';case 11:return'mirrorL';case 12:return'mirrorR'}
  return''
 },
 hang:{
  // Балка держится на одном кронштейне: дальний конец почти чертит по снегу.
  bumperF:{to:[0,-1,-.3],turn:[.06,.21]},bumperR:{to:[0,-1,.3],turn:[.06,.21]},hood:{to:[0,1,0],turn:[.05,.18]},lid:{to:[0,1,0],turn:[.14,.65]},
  spoiler:{to:[0,1,.4],turn:[.06,.16]},grille:{to:[0,-.7,-1],turn:[.1,.3]},plateF:{to:[0,-1,0],turn:[.35,1.1]},plateR:{to:[0,-1,.15],turn:[.12,.34]}, // ниже заднего номера сразу бампер
  mirror:{to:[.15,-1,0],turn:[.35,1]},sill:{to:[.3,-1,0],turn:[.035,.075]},wing:{to:[1,.1,0],turn:[.09,.28]},door:{to:[1,-.14,0],turn:[.05,.15]}},
 guts:{
  box:[['steel',[0,.765,-1.68],[1.3,.04,.05]],['steel',[0,.42,-1.66],[1.26,.07,.05]],['rad',[0,.6,-1.585],[.62,.34,.018]],['black',[0,.6,-1.555],[.64,.35,.03]],
   ['black',[0,.37,1.72],[1.1,.02,.72]],['black',[0,.66,1.42],[1.15,.5,.02]],['black',[0,.3,-1.2],[.98,.02,.84]]], // снизу — защита картера
  both:[['steel',[.43,.43,-1.72],[.06,.07,.15]],['steel',[.43,.4,-1.32],[.08,.11,.72]],['steel',[.44,.42,1.78],[.08,.09,.66]],['black',[.69,.42,-1.66],[.14,.3,.02]]],
  motor:[['steel',[0,.5,-1.24],[.32,.34,.58]],['black',[0,.7,-1.24],[.17,.08,.54]],['raw',[.22,.58,-1.24],[.1,.1,.44]],['black',[-.06,.79,-1.2],[.34,.08,.3]],['black',[.46,.6,-1.02],[.2,.2,.24]],['raw',[-.47,.62,-.98],[.15,.18,.2]]],
  wire:[['black',.02,[[-.24,.72,-1.56],[-.26,.77,-1.46],[-.16,.77,-1.38],[-.06,.72,-1.36]]]],
  // Провода фар лежат за решёткой: бампер и фартук ВАЗ закрывают всё, что ниже.
  wires:[['black',.008,[[.35,.71,-1.69],[.29,.67,-1.725],[.2,.61,-1.73],[.27,.575,-1.69]]],['red',.0045,[[.35,.69,-1.69],[.26,.69,-1.73],[.15,.62,-1.725],[.22,.58,-1.69]]],['yellow',.0045,[[.35,.67,-1.69],[.3,.6,-1.73],[.23,.6,-1.735],[.17,.575,-1.69]]]]}
},
// Рабочий грузовик: отделка в lorry.js названа по своей части, панель не важна.
8:{
 piece(p,k,x,y,z){const S=x<0?'L':'R';return{mirror:'mirror'+S,bumper:z<0?'bumperF':'bumperR',grille:'grille',strip:'grille',clear:'lamp'+S,bowl:'bowl'+S,lens:'lens'+S,lamp:'tail'+S}[k]||(k==='glass'&&p!==7?'glass'+S:'')},
 hang:{bumperF:{to:[0,-1,-.35],turn:[.04,.12]},bumperR:{to:[0,-1,.35],turn:[.04,.12]},grille:{to:[0,-.7,-1],turn:[.08,.26]},mirror:{to:[.15,-1,0],turn:[.35,1]}},
 // За решёткой радиатор, под бамперами — балки и кронштейны на раме.
 guts:{
  box:[['rad',[0,1.27,-3.62],[1.3,.44,.02]],['steel',[0,1.53,-3.6],[1.42,.05,.06]],['steel',[0,1,-3.6],[1.42,.05,.06]],['raw',[0,.6,-3.66],[1.9,.09,.05]],['raw',[0,.56,3.68],[2,.08,.05]]],
  both:[['steel',[.72,1.27,-3.6],[.05,.5,.06]],['steel',[.62,.6,-3.66],[.12,.16,.09]],['steel',[.62,.56,3.69],[.1,.13,.1]]],
  wires:[['black',.008,[[.86,1.28,-3.69],[.95,1.2,-3.72],[1.05,1.13,-3.71]]]]}
}};
// Porsche: бамперы снимаются целыми панелями, фары остаются в крыльях. Спереди под ними балка, два радиатора и багажник, сзади — мотор.
CARS[4]={
 piece(p,k,x,y,z){
  const S=x<0?'L':'R';
  if(k==='kitF')return'bumperF';if(k==='fins')return'bumperR';if(k==='wing')return'spoiler';if(k.startsWith('plate')||k.startsWith('sill'))return k;
  switch(p){
   case 15:return y>.53&&z>-1.87&&k!=='paint'&&k!=='badge'?(k==='clear'?'lamp':k==='lens'?'lens':'bowl')+S:k==='clear'||k==='lens'?'fog'+S:'bumperF';
   case 14:return k==='lamp'&&y>.6?'tail'+S:(k==='silver'||k==='black')&&y<.32?'':'bumperR';
   case 13:return'lid';case 16:return'hood';case 1:return'wingL';case 2:return'wingR';case 5:return'doorFL';case 6:return'doorFR';
   case 9:case 10:return k==='glass'?(z<.315+.17*y?'glassF':'glassR')+(p===9?'L':'R'):'';
   case 8:return k==='glass'?'glassB':'';case 11:return'mirrorL';case 12:return'mirrorR'}
  return''
 },
 hang:{
  bumperF:{to:[0,-1,-.35],turn:[.05,.15]},bumperR:{to:[0,-1,.35],turn:[.05,.15]},hood:{to:[0,1,0],turn:[.045,.16]},lid:{to:[0,1,0],turn:[.12,.5]},
  spoiler:{to:[0,1,.4],turn:[.06,.16]},plateF:{to:[0,-1,0],turn:[.35,1.1]},plateR:{to:[0,-1,0],turn:[.35,1.1]},
  mirror:{to:[.15,-1,0],turn:[.35,1]},sill:{to:[.3,-1,0],turn:[.035,.075]},wing:{to:[1,.1,0],turn:[.08,.26]},door:{to:[1,-.12,0],turn:[.05,.13]}},
 guts:{
  box:[['steel',[0,.57,-1.85],[.88,.045,.06]],['steel',[0,.27,-1.86],[1.02,.08,.07]],['black',[0,.42,-1.83],[.84,.3,.02]],
   ['steel',[0,.5,2.02],[.96,.24,.02]],['raw',[0,.47,2.03],[.84,.09,.045]],['black',[0,.24,1.96],[.9,.02,.28]]],
  both:[['steel',[.463,.33,-1.62],[.08,.12,.5]],['rad',[.62,.35,-1.84],[.3,.24,.03],0,-.5],['black',[.68,.59,-1.56],[.2,.16,.16]],['steel',[.52,.54,-1.2],[.016,.34,.76]],['steel',[.6,.72,-1.22],[.18,.04,.26]],
   ['steel',[.463,.33,1.84],[.08,.1,.34]],['black',[.58,.63,1.82],[.3,.09,.08],0,.6],['steel',[.62,.5,1.72],[.016,.34,.5]]],
  motor:[['steel',[0,.42,1.62],[.56,.26,.52]],['raw',[.32,.42,1.62],[.1,.2,.46]],['raw',[-.32,.42,1.62],[.1,.2,.46]],['black',[0,.6,1.6],[.5,.08,.42]],['black',[0,.67,1.92],[.42,.09,.15]],['steel',[.5,.3,1.8],[.14,.14,.28]],['steel',[-.5,.3,1.8],[.14,.14,.28]]],
  bar:{y:.42,at:-2.06,bow:.34,half:.56},
  wire:[['black',.012,[[-.5,.32,-1.8],[-.3,.3,-1.9],[.1,.29,-1.92],[.5,.32,-1.8]]]],
  wires:[['black',.008,[[.5,.58,-1.72],[.56,.5,-1.84],[.64,.47,-1.88],[.7,.55,-1.78]]],['red',.0045,[[.52,.57,-1.73],[.6,.47,-1.9],[.68,.52,-1.84]]],['yellow',.0045,[[.5,.56,-1.74],[.55,.44,-1.94],[.63,.43,-1.94]]]]}
};
// Silvia: борт — одна деталь, дверь и крылья остаются на ней. Только углы бамперов ниже черты уходят с бамперами. Отделка названа в silvia.js.
// eye — салон у неё настоящий, и трещины лобового видны из-за руля на самом стекле: середину обзора они обходят, см. behind().
CARS[2]={
 eye:true,
 piece(p,k,x,y,z){
  const S=x<0?'L':'R';
  if(k==='kitF')return'bumperF';if(k==='kitR'||k==='fins')return'bumperR';if(k==='wing')return'spoiler';if(k.startsWith('plate'))return k.slice(0,6);if(k.startsWith('view'))return'mirror'+S;
  switch(p){
   case 15:return'bumperF';case 14:return'bumperR';
   case 3:case 4:return z<-1.5&&y<.5+(k==='paint'?0:.003)?'bumperF':z>1.6&&y<.544+(k==='paint'?0:.003)?'bumperR':'';
   case 1:return k==='paint'?'':Math.abs(x)<.226&&z<-2.05?'grille':k==='lens'?'lens'+S:k==='bowl'||k==='Hyper silver'||k==='turnback'?'bowl'+S:'lamp'+S;
   case 2:return k==='lamp'||k==='Cherry lens'||k==='Brake prism'||k==='Vented iron'?'tail'+S:'';
   case 13:return'lid';case 16:return'hood';
   case 9:case 10:return k==='glass'?(z<.58?'glassF':'glassR')+(p===9?'L':'R'):'';
   case 8:return k==='glass'?'glassB':'';case 11:return'mirrorL';case 12:return'mirrorR'}
  return''
 },
 hang:{
  bumperF:{to:[0,-1,-.35],turn:[.05,.13]},bumperR:{to:[0,-1,.35],turn:[.05,.14]},hood:{to:[0,1,0],turn:[.045,.16]},lid:{to:[0,1,0],turn:[.12,.55]},
  spoiler:{to:[0,1,.4],turn:[.06,.16]},grille:{to:[0,-.7,-1],turn:[.1,.3]},plateF:{to:[0,-1,0],turn:[.35,1.1]},plateR:{to:[0,-1,0],turn:[.35,1.1]},mirror:{to:[.15,-1,0],turn:[.35,1]}},
 guts:{
  box:[['steel',[0,.56,-1.92],[1.05,.04,.05]],['steel',[0,.25,-1.93],[1.1,.05,.07]],['rad',[0,.4,-2],[.66,.29,.018]],['black',[0,.4,-1.87],[.7,.3,.05]],
   ['steel',[0,.42,2.02],[1.3,.32,.02]],['raw',[0,.42,2.12],[1.2,.09,.045]],['black',[0,.345,1.74],[1.2,.02,.6]],['black',[0,.17,-1.22],[.96,.02,.76]],['steel',[0,.57,1.44],[1.15,.5,.02]]],
  both:[['steel',[.48,.4,-1.97],[.08,.1,.18]],['steel',[.48,.38,-1.45],[.08,.12,.9]],['steel',[.4,.42,-1.93],[.05,.3,.04]],['steel',[.56,.55,-1.34],[.018,.24,.86]],
   ['black',[.5,.55,-1.9],[.3,.1,.08]],['steel',[.6,.64,-1.3],[.05,.03,.76],-.1],['black',[.68,.35,-1.67],[.32,.34,.02]],
   ['steel',[.5,.4,2.06],[.08,.09,.14]],['steel',[.66,.52,1.8],[.016,.36,.5]],['black',[.56,.64,2.02],[.4,.18,.03]]],
  motor:[['steel',[0,.42,-1.34],[.44,.34,.66]],['black',[.03,.62,-1.34],[.28,.06,.6]],['raw',[-.26,.5,-1.34],[.1,.14,.48]],['black',[-.42,.52,-1],[.28,.18,.2]],['black',[.44,.55,-1],[.2,.17,.22]]],
  bar:{y:.41,at:-2.1,bow:.2,half:.6},
  wire:[['black',.022,[[-.3,.55,-1.82],[-.32,.62,-1.7],[-.2,.65,-1.55],[-.1,.62,-1.45]]]],
  wires:[['black',.008,[[.46,.57,-1.86],[.5,.5,-1.95],[.58,.46,-1.93],[.64,.52,-1.86]]],['red',.0045,[[.48,.56,-1.87],[.54,.48,-1.97],[.61,.5,-1.9]]],['yellow',.0045,[[.45,.55,-1.88],[.48,.45,-1.98],[.56,.42,-1.95]]]]}
};
// McLaren 720S. Номера панелей — в dents.js. Крылья сходятся на середине носа, деталь — только их бока. Под панелями — балки и радиаторы у капсулы,
// сзади мотор с выхлопом. Дверь держится за стойку у лобового и откидывается вверх.
CARS[5]={
 piece(p,k,x,y,z){
  const S=x<0?'L':'R';if(k.startsWith('plate')||k.startsWith('sill'))return k;
  switch(p){
   case 15:return'bumperF';case 14:return'bumperR';case 16:return'hood';case 13:return k==='glass'?'glassB':'lid';case 30:return'spoiler';case 34:return'plateF';
   case 32:return k==='paint'?'':(k==='lens'?'lens':k==='optic'||k==='chrome'?'lamp':'bowl')+S;case 33:return k==='trim'?'':'tail'+S;
   case 1:case 2:return Math.abs(x)>.62?'wing'+S:'';case 5:case 6:return'doorF'+S;case 35:case 36:return'sill'+S;
   case 9:case 10:return(z<.43?'glassF':'glassR')+S;case 11:case 12:return'mirror'+S}
  return''
 },
 hang:{
  bumperF:{to:[0,-1,-.35],turn:[.05,.15]},bumperR:{to:[0,-1,.35],turn:[.05,.13]},hood:{to:[0,1,0],turn:[.045,.17]},lid:{to:[0,1,0],turn:[.08,.4]},
  spoiler:{to:[0,1,.4],turn:[.06,.2]},plateF:{to:[0,-1,0],turn:[.35,1.1]},
  mirror:{to:[.15,-1,0],turn:[.35,1]},sill:{to:[.3,-1,0],turn:[.035,.075]},wing:{to:[1,.1,0],turn:[.08,.26]},door:{to:[1,.45,0],turn:[.06,.2]}},
 guts:{
  box:[['black',[0,.48,-1.1],[1.16,.5,.03]],['steel',[0,.45,-1.99],[.9,.04,.05]],['black',[0,.34,-1.9],[.7,.24,.02]],
   ['raw',[0,.36,2.06],[1.1,.1,.05]],['black',[0,.52,1.99],[1,.46,.02]],['black',[0,.2,1.8],[1,.02,.5]]],
  both:[['raw',[.36,.33,-1.55],[.08,.1,.84]],['rad',[.62,.35,-1.74],[.34,.24,.04],0,-.55],['black',[.68,.5,-1.72],[.22,.12,.2],0,-.5],['black',[.56,.5,-1.2],[.016,.36,.72]],['steel',[.5,.6,-1.24],[.34,.035,.05]],['steel',[.46,.56,-1.5],[.05,.04,.6]],
   ['raw',[.42,.4,1.74],[.08,.11,.6]],['rad',[.74,.5,.98],[.05,.34,.36]],['black',[.58,.55,1.45],[.016,.42,.74]],['black',[.61,.745,2.01],[.48,.15,.16],0,.37],['steel',[.52,.6,1.5],[.3,.035,.05]]],
  motor:[['steel',[0,.5,.84],[.5,.36,.56]],['raw',[.2,.72,.82],[.17,.13,.52]],['raw',[-.2,.72,.82],[.17,.13,.52]],['raw',[0,.42,1.42],[.34,.34,.56]],['steel',[.36,.56,1.2],[.17,.17,.17]],['steel',[-.36,.56,1.2],[.17,.17,.17]],['raw',[0,.72,1.84],[.86,.17,.24]]],
  bar:{y:.33,at:-2.05,bow:.3,half:.6},
  wire:[['steel',.032,[[-.36,.6,1.24],[-.42,.72,1.5],[-.36,.72,1.75],[-.3,.72,2.18]]],['steel',.032,[[.36,.6,1.24],[.42,.72,1.5],[.36,.72,1.75],[.3,.72,2.18]]],['black',.014,[[-.55,.3,-1.7],[-.3,.24,-1.82],[.3,.24,-1.82],[.55,.3,-1.7]]]],
  wires:[['black',.008,[[.5,.62,-1.6],[.56,.5,-1.8],[.64,.46,-1.84],[.7,.55,-1.74]]],['red',.0045,[[.52,.61,-1.62],[.6,.46,-1.86],[.68,.52,-1.8]]],['yellow',.0045,[[.5,.6,-1.63],[.55,.42,-1.9],[.63,.42,-1.9]]]]}
};
// На каком месте удара это видно: 0 — касание, 1 — металл дошёл до конца.
const WHEN={lamp:.12,crack:.35,glass:.4,loose:.6,lost:.97};

// ---------- Материалы ----------
// Одни на все машины, живут всегда: так их шейдеры собираются один раз.
let stuff=null;
function materials(){
 if(stuff)return stuff;const std=(color,roughness,metalness,extra)=>new T.MeshStandardMaterial({color,roughness,metalness,envMap:ibl,envMapIntensity:.5,side:T.DoubleSide,...extra});
 const fin=tex(256,256,(c,w,h)=>{c.fillStyle='#25282c';c.fillRect(0,0,w,h);for(let y=0;y<h;y+=16){c.fillStyle='#0c0d0f';c.fillRect(0,y,w,6);c.strokeStyle='#50565c';c.lineWidth=1.4;c.beginPath();for(let x=0;x<=w;x+=4)c.lineTo(x,y+(x/4%2?7:15));c.stroke()}});fin.wrapS=fin.wrapT=T.RepeatWrapping;fin.anisotropy=4;fin.userData.keep=true;
 const {behind}=dents.kit,guts={steel:std(0x33373c,.62,.55),raw:std(0x767c82,.5,.6),black:std(0x0b0c0e,.85,0),foam:std(0x24272b,.95,0),rad:std(0xffffff,.7,.35,{map:fin}),red:std(0x8c1f1a,.7,0),yellow:std(0xa8891c,.7,0)};
 for(const k in guts)guts[k]=behind(guts[k],.045);
 // bowl — чаша без стекла, dead — погасшая линза, tail — остатки красного пластика.
 return stuff={guts,bowl:std(0x2b2e33,.5,.45),dead:std(0x1b1e21,.35,.2),tail:std(0x4a0a0e,.35,.05,{envMapIntensity:.7})}
}
// Паутина. at.xy — середина, z — радиус, w — белёсость. Лучи неровные, кольца из прямых отрезков.
const WEB=`
uniform vec4 crackAt[3];
float kH(float n){return fract(sin(n*91.345)*47453.5453);}
vec2 web(vec2 p,vec4 at){
 if(at.z<=0.)return vec2(0.);vec2 d=p-at.xy;float r=length(d),th=atan(d.y,d.x)/6.28318+.5;
 float N=17.,id=floor(th*N),f=th*N-id,seed=at.x*3.7+at.y*9.1;
 float a0=(kH(id+seed)-.5)*.75,a1=(kH(mod(id+1.,N)+seed)-.5)*.75;f=(f-a0*.5)/(1.+.5*(a1-a0));float wob=(cN(vec3(p*9.,seed))-.5)*.35*smoothstep(.02,.4,r);f+=wob;
 float edge=min(abs(f),abs(1.-f))*6.28318*r/N,reach=at.z*(.45+.9*kH(id*3.1+seed)),px=max(.0022,fwidth(r)*1.1);
 float line=(1.-smoothstep(px*.27,px,edge))*step(r,reach);
 float bend=cos((f-.5)*6.28318/N*.95),q=r*bend*(1.+.12*(kH(id+seed*2.)-.5)),ring=0.;
 for(int i=1;i<9;i++){float R=at.z*.075*float(i)*(1.+.09*float(i))*(.8+.4*kH(float(i)*5.3+id*.7+seed));ring=max(ring,(1.-smoothstep(px*.23,px*.9,abs(q-R)))*step(kH(float(i)*2.7+id*9.1+seed),1.1-float(i)*.085));}
 ring*=step(r,at.z*.95);
 float haze=at.w*(exp(-r*r/(at.z*at.z*.03))+.38*exp(-r*r/(at.z*at.z*.16)))*(.55+.75*cN(vec3(p*150.,1.)));
 float fine=step(.78,cN(vec3(p*vec2(230.),3.)))*exp(-r*r/(at.z*at.z*.05))*at.w;
 return vec2(max(line,ring),clamp(haze+fine*.5,0.,1.));
}
vec2 webs(vec2 p){vec2 w=vec2(0.);for(int i=0;i<3;i++)w=max(w,web(p,crackAt[i]));return w;}
`;
// Плоскость лобового: x — вдоль, y — вверх по стеклу от нижнего края, метры. Место стекла берётся из данных расчёта.
const pane=i=>{const at=carCrash.PARTS[i].screen.at,lo=at.reduce((a,b)=>b[1]<a[1]?b:a),hi=at.reduce((a,b)=>b[1]>a[1]?b:a),dy=hi[1]-lo[1];return{y:lo[1],k:Math.hypot(dy,hi[2]-lo[2])/dy,h:Math.hypot(dy,hi[2]-lo[2])}};
const fill=(list,i,cracks)=>{const q=pane(i);list.forEach((v,n)=>{const c=cracks[n];if(c)v.set(c.p[0],(c.p[1]-q.y)*q.k,c.r,c.haze);else v.set(0,0,0,0)})};
// eye — {value: [x, сила]}: место водителя, перед которым стекло чистое, только у машины с настоящим салоном.
function screenGlass(src,i,at,eye){
 const m=src.clone(),q=pane(i),{GLSL}=dents.kit;m.onBeforeCompile=s=>{s.uniforms.crackAt={value:at};if(eye)s.uniforms.eyeAt=eye;
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec3 rest;varying vec3 vRest;').replace('#include <begin_vertex>','#include <begin_vertex>\nvRest=rest;');
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vRest;float gC,gH;'+(eye?'uniform vec2 eyeAt;':'')+GLSL+WEB)
  .replace('#include <color_fragment>',`#include <color_fragment>
   {vec2 w=webs(vec2(vRest.x,(vRest.y-${q.y.toFixed(3)})*${q.k.toFixed(3)}));${eye?`w*=1.-eyeAt.y*(1.-smoothstep(.82,1.45,length((vec2(vRest.x,(vRest.y-${q.y.toFixed(3)})*${q.k.toFixed(3)})-vec2(eyeAt.x*.9,${(q.h*.55).toFixed(3)}))/vec2(.40,.33))));`:''}gC=w.x;gH=w.y;float t=max(gC*.85,gH*.75);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.78,.86,.87),t);diffuseColor.a=mix(diffuseColor.a,.93,t);}`)
  .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.6,max(gC,gH));')};
 m.customProgramCacheKey=()=>'parts-screen'+q.y+q.k+(eye?'eye':'');return m
}
// Та же паутина из-за руля. У водителя середина обзора чистая: за стеклом видно дорогу, а трещины остаются по краям.
let inner=null;const innerAt=[new T.Vector4(),new T.Vector4(),new T.Vector4()];
function inside(){
 if(inner)return inner;const g=new T.BufferGeometry(),P=[],U=[],F=[],n=10;
 for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){const v=j/n,u=i/n*2-1;P.push(u*(.80-.13*v),-.24+.545*v,-1.13+.47*v);U.push(u*(.76-.13*v),v);if(i<n&&j<n){const a=j*(n+1)+i;F.push(a,a+1,a+n+1,a+1,a+n+2,a+n+1)}}
 g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('uv',new T.Float32BufferAttribute(U,2));g.setIndex(F);
 inner=new T.Mesh(g,new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{crackAt:{value:innerAt},eyeX:{value:.4},high:{value:.78},light:{value:1}},
  vertexShader:'uniform float high;varying vec2 p;void main(){p=vec2(uv.x,uv.y*high);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'uniform float eyeX,light,high;varying vec2 p;'+dents.kit.GLSL+WEB+`void main(){vec2 w=webs(p);
   float free=smoothstep(.82,1.45,length((p-vec2(eyeX*.9,high*.5))/vec2(.40,.33)));float a=max(w.x*.7,w.y*.6)*free;if(a<.01)discard;gl_FragColor=vec4(vec3(.8,.86,.88)*light,a);}`}));
 inner.renderOrder=9;inner.frustumCulled=false;inner.visible=false;inner.userData.cabin=true;return inner
}
function cabin(auto,c){
 const list=carCrash.PARTS[c.i]?.screen?carCrash.parts(c).cracks:[];if(!list.length){if(inner)inner.visible=false;return}
 const m=inside(),u=m.material.uniforms;if(!m.parent)interior.add(m);m.visible=true;fill(innerAt,c.i,list);u.eyeX.value=auto.driver.position.x;u.high.value=pane(c.i).h;u.light.value=.16+.84*day12.value
}

// ---------- Нутро ----------
// Простые тёмные детали там, где под панелями пусто. Возвращает {материал: {P, F}}.
function insides({box=[],both=[],bar,wire=[],wires=[]}){
 const sets={},put=(k,g)=>{const o=sets[k]??={P:[],F:[]},b=o.P.length/3;for(const v of g.attributes.position.array)o.P.push(v);for(const v of g.index.array)o.F.push(v+b);g.dispose()};
 const cube=(k,[x,y,z],[w,h,d],rx=0,ry=0)=>{const g=new T.BoxGeometry(w,h,d,Math.ceil(w/.14),h>.3?3:1,Math.ceil(d/.16));g.rotateX(rx);g.rotateY(ry);g.translate(x,y,z);put(k,g)},tube=(k,r,l,s=1)=>put(k,new T.TubeGeometry(new T.CatmullRomCurve3(l.map(p=>V(p[0]*s,p[1],p[2]))),14,r,5,false));
 for(const q of box)cube(...q);for(const l of wire)tube(...l);
 for(const s of [-1,1]){for(const [k,[x,y,z],size,rx,ry=0] of both)cube(k,[x*s,y,z],size,rx,ry*s);for(const l of wires)tube(...l,s)}
 if(bar)for(let i=-3;i<=3;i++){const x=i*bar.half/3.5,z=bar.at+bar.bow*x*x,t=-Math.atan(2*bar.bow*x),w=bar.half/3.4;cube('raw',[x,bar.y,z],[w,.1,.045],0,t);cube('foam',[x,bar.y,z-.04],[w,.075,.04],0,t)}
 return sets
}

// ---------- Детали одной машины ----------
const BALL=new T.Sphere(V(0,.7,0),3.4),bufferOf=(l,n)=>new T.BufferAttribute(n>65535?Uint32Array.from(l):Uint16Array.from(l),1),quat=new T.Quaternion(),axis=V();
const rigs=new WeakMap();
class Rig{
 // L — Look из dents.js: его сетки, кузов и повреждения.
 constructor(L){
  Object.assign(this,{L,view:CARS[L.c.i],data:carCrash.PARTS[L.c.i],cut:new Map(),nest:{},gone:new Set(),cuts:new Map(),spare:[],todo:[],told:[],key:'',crackAt:[new T.Vector4(),new T.Vector4(),new T.Vector4()],ball:L.ball.radius>BALL.radius?L.ball:BALL});rigs.set(L.auto,this)
 }
 // Готовит всё до удара: что какой детали принадлежит, нутро, лобовое, материалы битых фар.
 // tail — добавить в копию машины кусок с привязкой к металлу, bondOf — привязка из запаса модели.
 *dress(M,tail,bondOf){
  const {L,view}=this;if(!view||!this.data)return;const store=M.pieces??=new Map(),mats=materials(),own=m=>{L.own.push(m);return m};
  this.guts=new T.Group();this.guts.visible=false;L.root.add(this.guts);const from=L.meshes.length;
  M.guts??=insides(view.guts);const sets=Object.entries(M.guts).map(([k,o])=>['guts'+k,k,o]);if(!L.kit)for(const [k,o] of Object.entries(M.motor??=insides({box:view.guts.motor})))sets.push(['motor'+k,k,o]);
  for(const [key,k,o] of sets){tail(key,yield* bondOf(key,()=>({...o,mode:'field',cut:.12,uvOf:k==='rad'?(x,y)=>[x*5,y*5]:null})),mats.guts[k],-1,'guts');yield}
  for(const m of L.meshes.slice(from))this.guts.add(m);
  // Место на целом кузове: у листов оно в самой сетке, у остального — в привязке.
  const bonds=new Map(L.tails.map(a=>[a.position,a.t.b]));
  for(const m of L.meshes.slice(0,from)){
   const {geometry:g,userData:u}=m,b=bonds.get(g.attributes.position),R=b?b.R:g.attributes.rest.array,ix=g.index?.array,key=u.key;let sets=store.get(key);
   if(!sets){
    sets=new Map();const n=ix?ix.length:R.length/3;for(let q=0;q<n;q+=3){const a=(ix?ix[q]:q)*3,b=(ix?ix[q+1]:q+1)*3,c=(ix?ix[q+2]:q+2)*3,id=view.piece(u.panel,m.name,(R[a]+R[b]+R[c])/3,(R[a+1]+R[b+1]+R[c+1])/3,(R[a+2]+R[b+2]+R[c+2])/3);let l=sets.get(id);if(!l)sets.set(id,l=[]);l.push(a/3,b/3,c/3)}
    for(const [id,l] of sets)sets.set(id,bufferOf(l,R.length/3));store.set(key,sets)
   }
   u.sets=sets;u.off=new Set();u.index=g.index;for(const id of sets.keys())if(id){if(!this.cut.has(id))this.cut.set(id,[]);this.cut.get(id).push(m)}
   if(u.panel===7&&m.name==='glass'&&this.data.screen){m.material=own(screenGlass(m.material,L.c.i,this.crackAt,view.eye?this.eye={value:new T.Vector2()}:null));g.setAttribute('rest',b.common.rest??=new T.BufferAttribute(b.R,3));u.common.push('rest')}
   yield
  }
  for(const [id,l] of this.cut)if(this.data.parts[id])yield* debris.seed(l.map(m=>({index:m.userData.sets.get(id),P:bonds.get(m.geometry.attributes.position)?.R||m.geometry.attributes.rest.array})));
  // Гнёзда для висящих деталей: ось в креплении, внутри — оси кузова. Порядок всегда один.
  for(const [id,o] of Object.entries(this.data.parts)){const g=new T.Group(),inner=new T.Group();g.add(inner);this.nest[id]={id,o,g,inner,home:L.home(this.cut.get(id)?.[0].userData.panel),on:false,a:0,w:0,goal:0,axis:V(0,0,1)};this.nest[id].home.add(g)}
  this.dim=own(new T.MeshBasicMaterial({color:0xffffff}));
  // Этих материалов на машине ещё нет, а в миг удара собирать шейдеры некогда.
  const dot=new T.BufferGeometry();dot.setAttribute('position',new T.BufferAttribute(new Float32Array(9),3));dot.setAttribute('normal',new T.BufferAttribute(new Float32Array(9),3));
  this.spare=[mats.bowl,mats.dead,mats.tail,this.dim].map(m=>new T.Mesh(dot,m));this.spare.push(...debris.models());if(this.data.screen)this.spare.push(inside())
 }
 // Один кадр до удара: всё, что появится потом, уже побывало в видеокарте.
 // step() — сразу: в первый раз он раскладывает свои дела и прячет нутро.
 warm(on){if(!this.guts)return;if(on)this.step(0,1,true);this.guts.visible=on||this.bare();const l=this.spare.slice(0,4);for(const m of l)if(on)this.L.root.add(m);else m.removeFromParent()}
 // Нужно ли нутро.
 bare(){return this.gone.size>0||Object.values(this.nest).some(n=>n.on)}
 // Убирает треугольники деталей с сетки кузова.
 trim(m){
  const {sets,off,index}=m.userData,g=m.geometry;if(!off.size){g.setIndex(index);m.visible=true;return}
  const left=[...sets].filter(([id])=>!off.has(id)).map(e=>e[1].array),n=left.reduce((a,l)=>a+l.length,0);m.visible=n>0;if(!n)return;
  const all=new left[0].constructor(n);let at=0;for(const l of left){all.set(l,at);at+=l.length}g.setIndex(new T.BufferAttribute(all,1))
 }
 // Вырезает деталь из кузова и отдаёт её сетки.
 take(id){
  if(this.cuts.has(id))return this.cuts.get(id);const out=[];this.cuts.set(id,out);for(const m of this.cut.get(id)||[]){if(m.userData.off.has(id))continue;m.userData.off.add(id);this.trim(m);out.push(this.copy(m,id))}
  return out
 }
 // Часть сетки m, которая принадлежит детали. Точки у них общие, поэтому деталь мнётся и выправляется вместе с кузовом.
 copy(m,id){
  const g=new T.BufferGeometry();for(const [k,a] of Object.entries(m.geometry.attributes))g.setAttribute(k,a);g.setIndex(m.userData.sets.get(id));g.boundingSphere=this.ball;
  const q=new T.Mesh(g,m.material);q.name=m.name;q.castShadow=m.castShadow;q.renderOrder=m.renderOrder;q.userData={panel:m.userData.panel,common:[],part:id};return q
 }
 // Деталь повисла: переезжает в своё гнездо вместе с тем, что на ней держится.
 seat(id,home){
  const n=this.nest[id];if(!n){for(const m of this.take(id))home.add(m);return}
  if(!n.on){n.on=true;for(const m of this.take(id))n.inner.add(m)}
  if(n.g.parent!==home)home.add(n.g);for(const w of n.o.with||[])if(!this.gone.has(w))this.seat(w,n.inner)
 }
 hang(id,{k,hold},still){
  const n=this.nest[id],q=this.view.hang[id]||this.view.hang[id.replace(/[FR]?[LR]$/,'')]||{to:[0,-1,0],turn:[.05,.2]};if(this.gone.has(id)||!this.cut.has(id))return;
  this.seat(id,n.g.parent);n.goal=q.turn[0]+(q.turn[1]-q.turn[0])*k;n.swing=true;
  const c=n.o.at.reduce((a,p)=>a.map((v,e)=>v+p[e]/n.o.at.length),[0,0,0]),side=Math.sign(c[0])||0;
  // Свободный край уходит в сторону to: ось поперёк него.
  axis.set(c[0]-hold[0],c[1]-hold[1],c[2]-hold[2]);n.axis.copy(axis.cross(V((Math.abs(c[0])>.2?side:0)*q.to[0],q.to[1],q.to[2]))).normalize();n.hold=hold;
  if(still){n.a=n.goal;n.w=0}this.pin(n)
 }
 // Оторвана деталь или висит.
 off(id){return this.gone.has(id)||!!this.nest[id]?.on}
 // Гнездо стоит в креплении, а оно уехало вместе с металлом.
 pin(n){const p=n.hold?carCrash.dented({i:this.L.c.i,hits:this.L.metal.done},n.hold):[0,0,0];n.g.position.set(...p);n.inner.position.set(-p[0],-p[1],-p[2]);n.g.quaternion.setFromAxisAngle(n.axis,n.a)}
 // Детали больше нет. told — событие расчёта: по нему сетка улетает обломком. Без него деталь потеряна давно.
 drop(id,told){
  if(this.gone.has(id))return;const n=this.nest[id],all=[id,...(n?.o.with||[]).filter(w=>!this.gone.has(w)&&!this.data.glass[w])],body=this.L.auto.body,out=[];
  // Стекло снятой двери держалось в ней.
  for(const w of n?.o.with||[])if(this.data.glass[w])this.smash(w,null);
  for(const [turn,w] of all.entries())for(const m of this.take(w)){if(m.parent)m.updateWorldMatrix(true,false);out.push([m,m.parent?m.matrixWorld.clone():null,turn])}
  for(const w of all){this.gone.add(w);const q=this.nest[w];if(q){q.on=q.swing=false;q.hold=null}}
  if(told&&out.length){body.updateWorldMatrix(true,false);debris.add({part:id,m:n?.o.m||1,event:told,body:body.matrixWorld,meshes:out.map(([m,M,turn])=>({turn,geometry:m.geometry,material:m.material,name:m.name,castShadow:m.castShadow,renderOrder:m.renderOrder,matrix:M||body.matrixWorld}))})}
  for(const w of all)this.free(w)
 }
 // Вырезанные сетки больше не нужны. Общие точки остаются кузову.
 free(id){this.erase(this.cuts.get(id)||[]);this.cuts.set(id,[])}
 erase(list){for(const m of list){m.removeFromParent();const g=m.geometry;g.index=null;for(const k in g.attributes)g.deleteAttribute(k);g.dispose()}}
 // Стекло высыпалось, фара разбилась.
 smash(id,told){
  if(this.gone.has(id))return;this.gone.add(id);const front=/^(lamp|fog)/.test(id),S=id.slice(-1),{bowl,tail}=materials(),body=this.L.auto.body;
  if(told){body.updateWorldMatrix(true,false);debris.shatter(front?'clear':id[0]==='g'?'glass':'red',told,body.matrixWorld)}
  if(/^tail/.test(id)){for(const m of this.take(id)){this.L.root.add(m);m.material=tail;
   // Часть пластика выпала: какая — зависит только от места.
   const at=m.geometry.attributes.position,ix=m.geometry.index.array,P=this.L.tails.find(a=>a.position===at).t.b.R,left=[];
   for(let q=0;q<ix.length;q+=3){const a=ix[q]*3;if(carCrash.noise(P[a]*11,P[a+1]*11,P[a+2]*11,5)>-.02)left.push(ix[q],ix[q+1],ix[q+2])}m.geometry.setIndex(bufferOf(left,P.length/3))}return}
  this.take(id);this.free(id);if(id.startsWith('lamp'))for(const m of this.take('bowl'+S)){this.L.root.add(m);m.material=bowl}
 }
 // Линзы разбитых фар: погасла или ещё тлеет.
 lens({L:l,R:r}){for(const [S,k] of [['L',l],['R',r]])if(k!==1)for(const m of this.take('lens'+S)){if(!m.parent)this.L.root.add(m);m.material=k>0?this.dim:materials().dead}}
 // Чего не хватает на экране против списка расчёта.
 plan(){
  const {c}=this.L,now=carCrash.parts(c),lamps=carCrash.lamps(c),out=[],lost=new Set(c.lost);for(const id of c.lost)for(const w of this.data.parts[id]?.with||[])lost.add(w);
  const add=(at,run)=>out.push({at,run}),told=(id,what)=>this.told.find(e=>e.part===id&&e.what===what);
  if([...lost].some(id=>/^lamp/.test(id)))add(WHEN.lamp,()=>this.lens(lamps));
  for(const id of lost){if(this.gone.has(id))continue;if(this.data.glass[id])add(id[0]==='g'?WHEN.glass:WHEN.lamp,()=>this.smash(id,told(id,'broken')));else if(this.data.parts[id])add(WHEN.lost,()=>this.drop(id,told(id,'lost')))}
  add(WHEN.crack,()=>fill(this.crackAt,c.i,now.cracks));
  // Порядок как в данных: тогда и копия после перекраски собирается так же.
  for(const id of Object.keys(this.data.parts))if(now.loose[id])add(WHEN.loose,()=>this.hang(id,now.loose[id],this.still));
  this.todo=out.sort((a,b)=>a.at-b.at);this.age=0;for(const n of Object.values(this.nest))if(n.on)this.pin(n)
 }
 // k — насколько металл дошёл до новой формы, quiet — показать всё сразу и без обломков.
 step(dt,k,quiet){
  if(!this.guts)return;const {c}=this.L,key=c.hits.length+'|'+c.lost.length+'|'+(c.hits.at(-1)?.seed??0);if(key!==this.key){this.key=key;if(quiet)this.told=[];this.plan()}
  if(this.todo.length){
   this.still=quiet;this.age+=dt;const from=performance.now();while(this.todo.length&&(quiet||k>=this.todo[0].at||this.age>.3)){this.todo.shift().run();if(!quiet&&performance.now()-from>2)break}
   this.guts.visible=this.bare();if(!this.todo.length)this.told=[]
  }
  this.dim.color.copy(this.L.auto.lens.color).multiplyScalar(.45);
  // Висящее качается: на ходу его треплет ветром и кочками, на месте оно успокаивается.
  const v=Math.min(30,Math.hypot(state.v,state.side))*(this.L.auto===mine73()?1:0);
  for(const n of Object.values(this.nest)){if(!n.on||!n.swing)continue;const h=Math.min(dt,.05)/2;for(let i=0;i<2;i++){n.w+=((n.goal-n.a)*90-n.w*5+(Math.random()-.5)*v*2.2/Math.sqrt(1+n.o.m))*h;n.a+=n.w*h}n.a=clamp(n.a,-.02,n.goal*1.9+.02);n.g.quaternion.setFromAxisAngle(n.axis,n.a*(1-(n.up||0)))}
 }
 // Капот для сцены салона: висит так же, как на кузове; без капота видно нутро. holder — группа с осью в петлях.
 cabin(group){
  const gone=this.gone.has('hood'),n=this.nest.hood,{L}=this,key=gone?'без капота'+this.gone.has('wingL')+this.gone.has('wingR'):'капот';group.quaternion.copy(n?.on?n.g.quaternion:quat.identity());
  if(group.userData.key===key)return;group.userData.key=key;for(const q of [...group.children])q.removeFromParent();
  for(const m of L.meshes)if(gone?m.visible&&(m.userData.panel===-1||m.userData.panel===1||m.userData.panel===2):m.userData.panel===16){const q=new T.Mesh(m.geometry,m.material);q.frustumCulled=false;q.position.copy(L.hood.position);group.add(q)}
 }
 // Ремонт: k — сколько сделано, 0…1; ready(z) — когда металл в этом месте уже ровный. Отлетевшее подлетает и встаёт на место, висящее
 // поднимается, стёкла возвращаются, трещины сходятся. Возвращает, сколько деталей уже встало. 0 — всё снова как было.
 mend(k,ready){
  if(!this.guts)return 0;const ease=t=>t*t*(3-2*t);
  if(!this.back){if(!k)return 0;this.back=this.returns(ready)}
  let n=0;
  for(const o of this.back){
   const u=clamp((k-o.from)/.2,0,1),e=ease(u);if(u>=1)n++;o.g.visible=u>0;for(const m of o.old)m.visible=u<1;
   o.g.position.set(...o.at).addScaledVector(o.way,1-e);o.g.scale.setScalar(Math.min(1,.05+u*5))
  }
  for(const q of Object.values(this.nest))if(q.on)q.up=ease(clamp((k-Math.min(.75,ready(q.hold?.[2]??0)-.1))/.2,0,1));
  const w=ease(clamp((k-Math.min(.7,ready(-.6)))/.25,0,1)),{cracks}=carCrash.parts(this.L.c);fill(this.crackAt,this.L.c.i,cracks.map(q=>({...q,r:q.r*(1-w),haze:q.haze*(1-w)})).filter(q=>q.r>.01));
  if(!k)this.stay();return n
 }
 // Что вернётся: [{g — деталь вокруг своей середины at, way — откуда подлетает, from — когда начинает, old — что стояло вместо неё}].
 returns(ready){
  const {parts,glass}=this.data,out=[];
  for(const id of this.gone){
   const o=parts[id]||glass[id];if(!o||!this.cut.has(id))continue;
   const at=[0,1,2].map(e=>o.at.reduce((a,p)=>a+p[e],0)/o.at.length),S=id.slice(-1),lamp=/^(lamp|tail|fog)/.test(id),[back,side,up]=o.fly||[at[2]>1.5?1:0,at[2]>1.5?0:1,0],way=lamp?V():V((Math.abs(at[0])>.2?Math.sign(at[0]):0)*side,up,Math.sign(at[2])*back).setLength(parts[id]?.55:.3);
   // Вместе с фарой возвращаются её чаша и линза.
   const ids=id.startsWith('lamp')?[id,'bowl'+S,'lens'+S]:[id],g=new T.Group(),inner=new T.Group(),meshes=ids.flatMap(w=>(this.cut.get(w)||[]).map(m=>this.copy(m,w)));
   inner.position.set(-at[0],-at[1],-at[2]);for(const m of meshes)inner.add(m);g.add(inner);this.L.home(meshes[0].userData.panel).add(g);
   out.push({id,g,at,way,meshes,from:clamp(ready(at[2])-.12,.12,.78),old:lamp?ids.flatMap(w=>this.cuts.get(w)||[]):[]})
  }
  return out
 }
 // Ремонт кончился или его бросили: возвращавшееся убрать, висящее отпустить.
 stay(){for(const o of this.back||[]){this.erase(o.meshes);o.g.removeFromParent();for(const m of o.old)m.visible=true}this.back=null;for(const n of Object.values(this.nest))n.up=0}
 // Машину отремонтировали: всё на месте.
 reset(){
  if(!this.guts)return;this.stay();const {L}=this;for(const id of this.cuts.keys())this.free(id);this.cuts.clear();
  for(const m of L.meshes)if(m.userData.off?.size){m.userData.off.clear();this.trim(m)}
  for(const n of Object.values(this.nest)){n.on=n.swing=false;n.hold=null;n.a=n.w=0;n.g.quaternion.identity();if(n.g.parent!==n.home)n.home.add(n.g)}
  this.gone.clear();this.todo=[];this.told=[];this.key='';this.guts.visible=false;for(const v of this.crackAt)v.set(0,0,0,0)
 }
 release(){this.reset();for(const m of this.spare)if(m!==inner&&!debris.models().includes(m))m.removeFromParent();rigs.delete(this.L.auto)}
}
// Машина с настоящим салоном: on — сейчас на неё смотрят из-за руля.
function behind(auto,on){const e=rigs.get(auto)?.eye;if(e)e.value.set(auto.seat.x,on?1:0)}
// Детали успеют показать себя, только если копия машины уже на экране.
function torn(auto,e){const r=rigs.get(auto);if(r?.guts)r.told.push(e)}
return{Rig,torn,cabin,behind,cars:CARS}
})();

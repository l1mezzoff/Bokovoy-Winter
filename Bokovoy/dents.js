// Вид повреждений: кузов мнётся по списку ударов из carCrash.car().hits. Расчёт решает, где и насколько вдавлено,
// здесь тот же удар показан на металле: складки, гармошка капота, ободранная краска. Сам файл ничего не решает и не помнит:
// один и тот же список всегда даёт одну и ту же форму. Оси кузова как в carCrash: +X вправо, +Y вверх, −Z вперёд, метры.
//   dents.show(auto,c,m,kit,far)  каждый кадр для машины на экране: auto — из car(), c — её повреждения, m — движение из motion(),
//                             kit — мотор и балки под кузовом, far — у машины друга: сколько до неё метров. Металл сам догоняет c.hits
//   dents.frame(dt,now,calm,gpu)  раз в кадр: движение металла и подготовка в фоне, по нескольку миллисекунд
//   dents.release(auto)       машину убирают
//   dents.waiting(auto)       вмятины из сохранения: 1 — готовятся, это несколько секунд после запуска, пока видна целая машина;
//                             2 — готовы, игра сама выбирает миг и зовёт dents.reveal(auto); 0 — всё на экране
//   dents.mend(auto,k)        ремонт: k — сколько сделано, 0…1; 0 — передумали, всё как было. Возвращает, сколько деталей уже встало.
// Кузов готовится заранее: сетка режется ровно, и к ней привязывается всё, что держится на листах. До первого удара
// видна обычная машина. Верхняя половина файла обходится без three.js, поэтому проверяется в Node: tools/check-dents.mjs.
'use strict';
const dents=(()=>{
const {field,noise,hash,dented,pressed,car,hit,SHELL}=typeof require==='function'?require('./crash.js'):carCrash;
const clamp=(v,a,b)=>v<a?a:v>b?b:v,smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t)},hyp=Math.hypot;

// ---------- Данные машин ----------
// Всё, чем машины отличаются здесь. Код ниже общий: для другой машины нужна своя запись и её данные в crash.js.
// sheets — листы кузова: hold — держится за каркас, tent — встаёт домиком, wave — идёт гармошкой, facet — размер плоских
// граней после удара, fine — шаг мелкой сетки. Имя листа — номер панели из sedans-data.js.
// cut — где панель делится: нос отдельно от крыльев, передняя дверь отдельно от задней. −9 и 9 — не делится.
// Не у каждой машины: model — откуда её сетка, если она не из sedans-data.js; near — что на панели гнётся вместе с листами, а не
// едет целым куском: {панель: листы}; under — листы, под которыми прячется чёрная подкладка панели 0; lips — края панелей
// подвёрнуты внутрь: [градусы, метры] — что завёрнуто круче, чем лист вокруг, в лист не входит, а держится на нём. Иначе ровная сетка рвёт кромку.
// Ещё: beam(p,k,x,y,z) — железный бампер, который не часть листа: какие треугольники отделки k панели p ему принадлежат. Он гнётся
//   одной балкой по общей форме удара, и препятствие касается его первым. trim — отделка, которая держится не как у всех: 'панель+отделка' → привязка
//   для bond(), parts — то же для номеров и обвеса, см. PARTS ниже. slack — если металл в месте удара ушёл дальше, чем знает расчёт, на столько, м,
//   то препятствие прошло мимо него и глубина считается по расчёту. score — ровные черты на листе, по которым от него отделяется чужая деталь:
//   {лист: [[высота, от z, до z]]}. sew — листы, нарисованные лоскутами: {лист: какие щели сшить, м}, см. sew(). head — с какой высоты крыша теснит водителя, если не с 1,2 м. ball — шар, куда машина влезает вся: [середина, радиус].
// UNDER — подкладка, которая гнётся вместе со своим листом, LOOSE — то, что мнётся само, по общей форме удара.
const UNDER={mode:'bind',cut:.08},LOOSE={mode:'field',cut:.1};
const CARS={0:{
 sheets:{
  0:{hold:.1,tent:.04,wave:.12,facet:.18,fine:.045},nose:{hold:.03,tent:.1,wave:.6,facet:.09},16:{hold:.006,tent:.8,wave:.25,facet:.165},13:{hold:.008,tent:.62,wave:.3,facet:.16},
  1:{tent:.16,wave:1,facet:.125},2:{tent:.16,wave:1,facet:.125},3:{tent:.14,wave:.9,facet:.13},4:{tent:.14,wave:.9,facet:.13},
  '5a':{facet:.15},'5b':{facet:.15},'6a':{facet:.15},'6b':{facet:.15},14:{hold:.02,facet:.12},15:{hold:.02,facet:.115}},
 cut:{nose:-1.735,doors:.262}
},1:{
 // Chaser: капот длиннее и уходит вниз по носу, поэтому ломается чаще и мельче, а крылья до середины носа не доходят.
 sheets:{
  0:{hold:.05,tent:.14,wave:.4,facet:.13,fine:.045},16:{hold:.012,tent:.35,wave:1,facet:.125},13:{hold:.01,tent:.35,wave:.9,facet:.13},
  1:{tent:.2,wave:.8,facet:.11},2:{tent:.2,wave:.8,facet:.11},3:{tent:.12,wave:1,facet:.14},4:{tent:.12,wave:1,facet:.14},
  '5a':{hold:.015,tent:.16,wave:.7,facet:.11},'5b':{hold:.015,tent:.16,wave:.7,facet:.11},'6a':{hold:.015,tent:.16,wave:.7,facet:.11},'6b':{hold:.015,tent:.16,wave:.7,facet:.11},14:{hold:.02,facet:.14},15:{hold:.03,facet:.1}},
 cut:{nose:-9,doors:.275},
 // Задний номер у него на крышке багажника.
 parts:{plateR:{panel:13,near:['13'],cut:.05}}
},6:{
 // Supra: алюминиевый капот складывается крупными гранями, крылья и двери из прочной стали почти не идут гармошкой.
 sheets:{
  0:{hold:.13,tent:.03,wave:.08,facet:.2,fine:.045},16:{hold:.004,tent:1,wave:.12,facet:.21},13:{hold:.012,tent:.45,wave:.2,facet:.17},
  1:{hold:.04,tent:.1,wave:.55,facet:.15},2:{hold:.04,tent:.1,wave:.55,facet:.15},3:{hold:.04,tent:.1,wave:.6,facet:.16},4:{hold:.04,tent:.1,wave:.6,facet:.16},
  '5a':{hold:.04,facet:.19},'6a':{hold:.04,facet:.19},14:{hold:.02,facet:.15},15:{hold:.02,facet:.14}},
 // Дверь с каждой стороны одна.
 cut:{nose:-9,doors:9}
},3:{
 // ВАЗ-2107: передние крылья кончаются у фар, носа отдельно нет. Железо тонкое: капот сильнее встаёт домиком, крылья глубже идут гармошкой.
 sheets:{
  0:{hold:.1,tent:.04,wave:.12,facet:.17,fine:.045},16:{hold:.006,tent:.95,wave:.3,facet:.15},13:{hold:.008,tent:.75,wave:.35,facet:.15},
  1:{tent:.2,wave:1.15,facet:.115},2:{tent:.2,wave:1.15,facet:.115},3:{tent:.18,wave:1.05,facet:.12},4:{tent:.18,wave:1.05,facet:.12},
  '5a':{facet:.14},'5b':{facet:.14},'6a':{facet:.14},'6b':{facet:.14},14:{hold:.02,facet:.11},15:{hold:.02,facet:.1}},
 cut:{nose:-9,doors:.238},slack:.5,
 beam:(p,k,x,y,z)=>p===15?(k==='silver'||k==='plastic')&&y<.51&&(z<-1.7||Math.abs(x)>.6):p===14&&k!=='paint'&&k!=='chrome'&&y<.53&&(z>2.11||Math.abs(x)>.62),
 near:{13:['13'],16:['16']},trim:{'14black':UNDER,'14chrome':LOOSE,'14grey':LOOSE,'3black':{mode:'bind',cut:.07},'4black':{mode:'bind',cut:.07},
  '1black':LOOSE,'1plastic':LOOSE,'1grey':LOOSE,'1trim':LOOSE,'2black':LOOSE,'2plastic':LOOSE,'2grey':LOOSE,'2trim':LOOSE,'3plastic':LOOSE,'4plastic':LOOSE,
  '5black':LOOSE,'5seat':LOOSE,'5plastic':LOOSE,'5grey':LOOSE,'6black':LOOSE,'6seat':LOOSE,'6plastic':LOOSE,'6grey':LOOSE},
 parts:{plateF:{mode:'field',cut:.08},kitF:{mode:'field',cut:.08},kitR:{mode:'field',cut:.08},fins:{mode:'field',cut:.08}}
},
// Рабочий грузовик: кабина — один лист, остальное мнётся по общей форме удара.
8:{
 sheets:{0:{hold:.04,tent:.1,wave:.45,facet:.2,fine:.055}},cut:{},ball:[0,1.7,0,5],model:()=>(typeof require==='function'?require('./lorry.js'):lorryShape).pack(),
 trim:{'0pillar':{mode:'bind',cut:.12},'15lens':{near:['0']},'7glass':{cut:.17},'9glass':{cut:.17},'10glass':{cut:.17},'15grille':{cut:.17},'15strip':{cut:.17},'0cargo':{cut:.22},'0blue':{cut:.3},'0yellow':{cut:.3},'0door':{cut:.25},'0orange':{cut:.25},'0rod':{cut:.3},'0frame':{cut:.3},'0inside':{cut:.3}}
}};
// Porsche: панели крыльев кончаются у фар, носа отдельно нет, дверь одна. Полоса под лобовым (краска панели 7) идёт за капотом.
CARS[4]={
 model:()=>({rows:flatRows,bytes:flatBytes}),
 sheets:{
  0:{hold:.1,tent:.04,wave:.12,facet:.18,fine:.045},16:{hold:.006,tent:.8,wave:.25,facet:.165},13:{hold:.012,tent:.5,wave:.35,facet:.13},
  1:{tent:.16,wave:1,facet:.125},2:{tent:.16,wave:1,facet:.125},3:{tent:.14,wave:.9,facet:.13},4:{tent:.14,wave:.9,facet:.13},
  '5a':{facet:.15},'6a':{facet:.15},14:{hold:.02,facet:.12},15:{hold:.02,facet:.115}},
 lips:[20,.03],cut:{nose:-9,doors:9},near:{5:['5a'],6:['6a'],7:['16','1','2','0'],13:['13'],14:['14','13','3','4'],16:['16']},under:['0','3','4','1','2','5a','6a','16','13','14','15']
};
// Silvia: борт — один лист, панели и отделка названы в silvia.js. Всё нарисованное на листах гнётся вместе с ними, зеркала — по общей форме.
CARS[2]={
 model:()=>(typeof require==='function'?require('./silvia.js'):silviaShape).pack(irisPack),
 sheets:{
  0:{hold:.3,tent:.04,wave:.12,facet:.17,fine:.045},1:{hold:.03,tent:.1,wave:.6,facet:.1},2:{hold:.02,tent:.1,wave:.4,facet:.12},16:{hold:.006,tent:.85,wave:.28,facet:.16},13:{hold:.008,tent:.6,wave:.3,facet:.15},
  3:{tent:.15,wave:.95,facet:.13},4:{tent:.15,wave:.95,facet:.13},14:{hold:.02,facet:.12},15:{hold:.02,facet:.11}},
 cut:{nose:-9,doors:9},near:{1:['1','16','3','4'],2:['2','13','3','4'],3:['3'],4:['4'],7:['0','16'],8:['0','13'],9:['0','3'],10:['0','4'],13:['13'],14:['14'],15:['15'],16:['16']},under:['0','3','4','1','2','14','15'],head:1.1,
 sew:{3:.0012,4:.0012,15:.0012},score:{3:[[.5,-9,-1.5],[.544,1.6,9]],4:[[.5,-9,-1.5],[.544,1.6,9]]},
 parts:{wing:{mode:'field',cut:.15},cabin:{room:true,cut:.1,under:['0','3','4']},viewL:{panel:11,mode:'field',cut:.1,pane:true},viewR:{panel:12,mode:'field',cut:.1,pane:true}},
 trim:{'0black':{cut:.13},'0coat':{mode:'bind',near:['0','3','4'],cut:.07},...Object.fromEntries(['','bracket','type'].flatMap(k=>[['15plateF'+k,{mode:'rigid',one:[[0,.316,-2.19],.16]}],['14plateR'+k,{mode:'rigid',one:[[0,.41,2.27],.16]}]])),...Object.fromEntries([11,12].flatMap(p=>['coat','Mirror','Obsidian trim','Soft leather'].map(k=>[p+k,LOOSE])))}
};
// Машина с признаком carbon в carCrash.SHELL не мнётся, а ломается: листы заранее поделены на осколки, см. «Углепластик». Ей ещё нужны:
//   panel(имя без стороны, отделка, x, y, z) — номер панели для треугольника, если сетка модели записана по именам деталей, как у McLaren и MC20;
//     номера от 30 — свои, одной этой машины; way(панель, отделка) — как держится отделка, привязка для bond(); tent у листа — насколько
//     осколки встают горбом; seams — где лист делится на детали: {панель: [ось, место, м]}, осколок не бывает в двух сразу.
// McLaren 720S. 30 — антикрыло, 31 — капсула и салон, 32 — фары, 33 — фонари, 34 — номер, 35 и 36 — пороги, 37 — выхлоп.
CARS[5]={
 model:()=>packed(mclarenPack,CARS[5].panel),
 panel(name,k,x,y,z){
  const R=x>0?1:0;
  switch(name){
   case'Капот':return 16;case'Крышка двигателя':return 13;case'Активное антикрыло':return 30;case'Фара':return 32;case'Фонарь':return 33;case'Рамка номера':return 34;case'Патрубок выпуска':return 37;
   case'Переднее крыло':case'Боковой воздуховод':return 1+R;case'Заднее крыло':return 3+R;case'Горловина бака':return 4;case'Зеркало':return 11+R;case'Дверь':case'Карта двери':return 5+R;
   case'Задний бампер':case'Диффузор':return 14;case'Решётка кормы':return z<2?0:14;case'Передний бампер':case'Впускной канал':return 15;
   case'Передний сплиттер':return k==='lens'?32:k==='dark'?y>.6?1+R:0:15;case'Лобовое стекло':return 7;
   case'Порог':return y>.6?31:35+R;case'Механизм двери':return k==='carbon'?5+R:k==='dark'?0:31;
   case'Боковое стекло':return k==='glass'?9+R:k==='chrome'?3+R:k==='paint'&&Math.abs(x)>.86?11+R:31;
   case'Панель моторного отсека':case'Эмблема':case'Уплотнитель капота':case'Подкрылок передний':case'Подкрылок задний':case'Решётка турбины':case'Пленум V8':case'Защита днища':return 0}
  return 31
 },
 seams:{1:[0,-.62],2:[0,.62]},
 way:(p,k)=>p===31||p===7||p===9||p===10?{mode:'still'}:[15,14,35,36].includes(p)&&k!=='dark'||p===30?{mode:'shard',cut:.07}:{mode:'field',cut:.1},
 sheets:{16:{tent:.55,facet:.16},0:{facet:.18},1:{facet:.145},2:{facet:.145},3:{facet:.17},4:{facet:.17},'5a':{facet:.18},'6a':{facet:.18},14:{facet:.13},15:{facet:.125},30:{facet:.15}},
 cut:{nose:-9,doors:9},parts:{trunk:{under:null},cabin:{mode:'still',under:null},hinges:{panel:-1,mode:'still'}}
};
// Сетка модели: {rows, bytes, unit}, unit — сколько метров в единице записи, .0001. Строка — [панель, отделка, точек, номеров, откуда в bytes, есть ли место на картинке].
const sourceOf=i=>CARS[i]?.model?.()||sedanPacks[i]&&{rows:sedanPacks[i].rows,bytes:sedanBytes[i]};
// Одна строка: v — места в десятых миллиметра, uv — места на картинке или null, n — нормали, ix — номера точек.
// Сетка, записанная по именам деталей: [имя, отделка, точек, base64]. Раскладывается по номерам панелей, строки такие же, как у остальных.
// Металл дисков нужен только дискам, у кузова он всегда одного цвета: так же, как в mcAdd().
const packs=new Map();
function packed(pack,panel){
 if(packs.has(pack))return packs.get(pack);const rows=[],parts=[];let size=0;
 for(const [name,kind,n,code] of pack){
  if(/ [FB]$/.test(name))continue;const raw=atob(code),b=new Uint8Array(raw.length);for(let i=0;i<b.length;i++)b[i]=raw.charCodeAt(i);const ni=(b.length-9*n-(n&1))/2,{v,n:N,ix}=rowOf(b.buffer,[0,'',n,ni,0]),sets=new Map(),base=name.replace(/ [LRЛП](?= |$)/,'');
  for(let q=0;q<ni;q+=3){const a=ix[q]*3,b=ix[q+1]*3,c=ix[q+2]*3,p=panel(base,kind,(v[a]+v[b]+v[c])/3e4,(v[a+1]+v[b+1]+v[c+1])/3e4,(v[a+2]+v[b+2]+v[c+2])/3e4);let l=sets.get(p);if(!l)sets.set(p,l=[]);l.push(ix[q],ix[q+1],ix[q+2])}
  for(const [p,l] of sets){
   const at=new Int32Array(n).fill(-1),ids=[];for(const u of l)if(at[u]<0){at[u]=ids.length;ids.push(u)}const m=ids.length,o=new Uint8Array(9*m+(m&1)+2*l.length),w=rowOf(o.buffer,[0,'',m,l.length,0]);
   ids.forEach((u,i)=>{for(let e=0;e<3;e++){w.v[i*3+e]=v[u*3+e];w.n[i*3+e]=N[u*3+e]}});l.forEach((u,i)=>w.ix[i]=at[u]);rows.push([p,kind==='rim'?'satin':kind,m,l.length,size,false]);parts.push(o);size+=o.length}}
 const all=new Uint8Array(size);let at=0;for(const o of parts){all.set(o,at);at+=o.length}const r={rows,bytes:all.buffer};packs.set(pack,r);return r
}
function rowOf(bytes,[,,nv,ni,off,mapped]){const at=off+nv*(mapped?10:6);return{v:new Int16Array(bytes,off,nv*3),uv:mapped?new Int16Array(bytes,off+nv*6,nv*2):null,n:new Int8Array(bytes,at,nv*3),ix:new Uint16Array(bytes,at+nv*3+(nv&1),ni)}}
// Номера панелей: 17…19 — колёса и салон, 21 — краска колёс, от 30 — свои у машины, записанной по именам деталей.
const inner=p=>p>=17&&p<30&&p!==20;
const sheetOf=(p,z,cut)=>p===5||p===6?p+(z<cut.doors?'a':'b'):(p===1||p===2)&&z<cut.nose?'nose':''+p;
const DOOR=/^[56]/,FLAT=new Set([0,1,2,3,4,5,6,13,14,15,16,30]);

// ---------- Ровная сетка из панелей кузова ----------
// Подготовка долгая, поэтому всё тяжёлое — генераторы: каждый yield — место, где можно прерваться до следующего кадра.
const EK=4194304,ek=(a,b)=>a<b?a*EK+b:b*EK+a,push=(m,k,v)=>{const l=m.get(k);if(l)l.push(v);else m.set(k,[v])};
function face(P,F,t){const a=F[t*3]*3,b=F[t*3+1]*3,c=F[t*3+2]*3,x=P[b]-P[a],y=P[b+1]-P[a+1],z=P[b+2]-P[a+2],u=P[c]-P[a],v=P[c+1]-P[a+1],w=P[c+2]-P[a+2];return[y*w-z*v,z*u-x*w,x*v-y*u]}
const middle=(P,F,t)=>[0,1,2].map(e=>(P[F[t*3]*3+e]+P[F[t*3+1]*3+e]+P[F[t*3+2]*3+e])/3),dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
// Точки склеиваются по месту, треугольники поворачиваются наружу.
function* weld(tris){
 const P=[],F=[],at=new Map();let k=0;
 for(const t of tris){const q=[];for(let i=0;i<9;i+=3){const k=Math.round(t[i]*5e3)+','+Math.round(t[i+1]*5e3)+','+Math.round(t[i+2]*5e3);let v=at.get(k);if(v===undefined){v=P.length/3;at.set(k,v);P.push(t[i],t[i+1],t[i+2])}q.push(v)}
  if(q[0]!==q[1]&&q[1]!==q[2]&&q[2]!==q[0])F.push(...q);if(!(++k&511))yield}
 const m=F.length/3,E=new Map(),seen=new Uint8Array(m);
 for(let t=0;t<m;t++)for(let e=0;e<3;e++)push(E,ek(F[t*3+e],F[t*3+(e+1)%3]),t);
 yield;
 for(let s=0;s<m;s++){if(seen[s])continue;const set=[s];seen[s]=1;
  for(let h=0;h<set.length;h++){const t=set[h];for(let e=0;e<3;e++){const a=F[t*3+e],b=F[t*3+(e+1)%3],near=E.get(ek(a,b));if(near.length!==2)continue;
   for(const u of near){if(seen[u])continue;seen[u]=1;set.push(u);for(let f=0;f<3;f++)if(F[u*3+f]===a&&F[u*3+(f+1)%3]===b){const c=F[u*3+1];F[u*3+1]=F[u*3+2];F[u*3+2]=c;break}}}}
  let out=0;for(const t of set){const n=face(P,F,t),x=middle(P,F,t);out+=n[0]*x[0]+n[1]*(x[1]-.6)*1.4+n[2]*(x[2]-clamp(x[2],-1.2,1.4))*2}
  if(out<0)for(const t of set){const c=F[t*3+1];F[t*3+1]=F[t*3+2];F[t*3+2]=c}}
 yield;return{P,F}
}
// Лист, нарисованный лоскутами: края соседних идут по одной линии, но точки на ней у каждого свои, и в ударе такой шов разошёлся бы.
// Близкие точки чужих краёв сходятся в одну, а ребро, на котором стоят чужие точки, делится в них. gap — что считать близким, м.
function* sew({P,F},gap){
 const C=.02,E=new Map(),up=Int32Array.from({length:F.length/3},(_,t)=>t),find=t=>{while(up[t]!==t)t=up[t]=up[up[t]];return t};
 // Лоскут — треугольники, связанные рёбрами. Край — ребро с одним треугольником, у остальных −1.
 for(let q=0;q<F.length;q++){const k=ek(F[q],F[q-q%3+(q%3+1)%3]),t=q/3|0,u=E.get(k);if(u===undefined)E.set(k,t);else{if(u>=0)up[find(t)]=find(u);E.set(k,-1)}if(!(q&2047))yield}
 const rim=new Map(),cells=new Map(),key=(x,y,z)=>((x+512)*1024+y+512)*1024+z+512,at=v=>Math.floor(v/C);for(const [k,t] of E)if(t>=0)for(const v of [Math.floor(k/EK),k%EK])rim.set(v,find(t));
 yield;for(const v of rim.keys())push(cells,key(at(P[v*3]),at(P[v*3+1]),at(P[v*3+2])),v);yield;
 // Чужие точки у отрезка a—b: [доля пути, точка].
 const close=(a,b,own)=>{const A=a*3,B=b*3,d=[0,1,2].map(e=>P[B+e]-P[A+e]),l=dot(d,d),lo=[0,1,2].map(e=>at(Math.min(P[A+e],P[B+e])-gap)),hi=[0,1,2].map(e=>at(Math.max(P[A+e],P[B+e])+gap)),out=[];
  for(let x=lo[0];x<=hi[0];x++)for(let y=lo[1];y<=hi[1];y++)for(let z=lo[2];z<=hi[2];z++)for(const v of cells.get(key(x,y,z))||[]){if(v===a||v===b||rim.get(v)===own)continue;const r=[0,1,2].map(e=>P[v*3+e]-P[A+e]),t=l?clamp(dot(r,d)/l,0,1):0;if(hyp(r[0]-d[0]*t,r[1]-d[1]*t,r[2]-d[2]*t)<gap)out.push([t,v])}
  return out};
 const same=new Map(),to=v=>{while(same.has(v))v=same.get(v);return v};let turn=0;
 for(const [v,own] of rim){if(!(++turn&127))yield;if(!same.has(v))for(const [,u] of close(v,v,own))if(to(u)!==v)same.set(to(u),v)}
 const out=[],cut=(a,b,c,from)=>{
  for(let e=from;e<3;e++){const [p,q,o]=[[a,b,c],[b,c,a],[c,a,b]][e],t=E.get(ek(p,q));if(!(t>=0))continue;
   const way=[p,...new Set(close(p,q,find(t)).sort((a,b)=>a[0]-b[0]).map(w=>to(w[1])).filter(v=>v!==to(p)&&v!==to(q))),q];if(way.length<3)continue;
   for(let i=0;i+1<way.length;i++)cut(...[[way[i],way[i+1],o],[o,way[i],way[i+1]],[way[i+1],o,way[i]]][e],e+1);return}
  const t=[to(a),to(b),to(c)];if(t[0]!==t[1]&&t[1]!==t[2]&&t[2]!==t[0])out.push(...t)};
 for(let q=0;q<F.length;q+=3){if(!(q%192))yield;cut(F[q],F[q+1],F[q+2],0)}
 // Где сошлись три лоскута, остаётся дырка в один треугольник: она закрывается им же.
 yield;const open=new Map(),next=new Map();for(let q=0;q<out.length;q++){const a=out[q],b=out[q-q%3+(q%3+1)%3],k=ek(a,b);if(!open.delete(k))open.set(k,[b,a])}
 for(const [a,b] of open.values())next.set(a,b);for(const a of next.keys()){const b=next.get(a),c=next.get(b);if(c!==undefined&&c!==a&&next.get(c)===a&&a<b&&a<c)out.push(a,b,c)}
 return compact(P,out)
}
// Подвёрнутые края: 1 — треугольник завёрнут от листа вокруг него круче limit градусов и тянется от самой кромки.
function* lipsOf(P,F,[limit,C]){
 const m=F.length/3,N=[],mid=[],cells=new Map(),key=q=>q.map(v=>Math.floor(v/C)),E=new Map(),out=new Uint8Array(m);
 for(let t=0;t<m;t++){const n=face(P,F,t),x=middle(P,F,t),k=key(x).join(),c=cells.get(k);N.push(n);mid.push(x);if(c)for(let e=0;e<3;e++)c[e]+=n[e];else cells.set(k,[...n]);for(let e=0;e<3;e++)push(E,ek(F[t*3+e],F[t*3+(e+1)%3]),t);if(!(t&511))yield}
 const turned=new Uint8Array(m),cos=Math.cos(limit*Math.PI/180);for(let t=0;t<m;t++){if(!(t&255))yield;const [x,y,z]=key(mid[t]),s=[0,0,0];for(let a=-1;a<2;a++)for(let b=-1;b<2;b++)for(let c=-1;c<2;c++){const q=cells.get([x+a,y+b,z+c].join());if(q)for(let e=0;e<3;e++)s[e]+=q[e]}turned[t]=dot(s,N[t])<cos*hyp(...s)*hyp(...N[t])?1:0}
 const todo=[];for(const l of E.values())if(l.length===1&&turned[l[0]]&&!out[l[0]]){out[l[0]]=1;todo.push(l[0])}
 while(todo.length){const t=todo.pop();for(let e=0;e<3;e++)for(const u of E.get(ek(F[t*3+e],F[t*3+(e+1)%3])))if(turned[u]&&!out[u]){out[u]=1;todo.push(u)}}
 return out
}
// Нормали углов: соседние грани сглаживаются, если сгиб меньше предела.
function* corners(P,F,limit){
 const m=F.length/3,U=[],by=new Map(),c=Math.cos(limit*Math.PI/180),N=new Array(m*9);
 for(let t=0;t<m;t++){U.push(face(P,F,t));for(let e=0;e<3;e++)push(by,F[t*3+e],t);if(!(t&1023))yield}
 const L=U.map(n=>hyp(...n)||1e-12);
 for(let t=0;t<m;t++){for(let e=0;e<3;e++){let x=0,y=0,z=0;for(const u of by.get(F[t*3+e]))if(dot(U[t],U[u])>=c*L[t]*L[u]){x+=U[u][0];y+=U[u][1];z+=U[u][2]}const l=1/(hyp(x,y,z)||1);N[t*9+e*3]=x*l;N[t*9+e*3+1]=y*l;N[t*9+e*3+2]=z*l}if(!(t&511))yield}
 return N
}
// Делит рёбра длиннее lim. Середина ставится на дугу по нормалям, поэтому крупные грани модели становятся гладкими. U — что ещё известно о точках, по w чисел: место на картинке или цвет.
function* refine(P,F,lim,curved,U,w=2){
 let N=curved&&(yield* corners(P,F,34)),Q=F;const mid=new Map(),len=(a,b)=>hyp(P[a*3]-P[b*3],P[a*3+1]-P[b*3+1],P[a*3+2]-P[b*3+2]);
 for(let any=true,z=0;any&&z<16;z++){any=false;const R=[],M=[];
  for(let k=0,t=0;k<Q.length;k+=3,t+=9){const l=[len(Q[k],Q[k+1]),len(Q[k+1],Q[k+2]),len(Q[k+2],Q[k])],m=Math.max(...l),nn=N&&[N.slice(t,t+3),N.slice(t+3,t+6),N.slice(t+6,t+9)];
   if(!(k%768))yield;
   if(m<=lim){R.push(Q[k],Q[k+1],Q[k+2]);if(N)M.push(...nn[0],...nn[1],...nn[2]);continue}any=true;
   const e=l.indexOf(m),a=Q[k+e],b=Q[k+(e+1)%3],c=Q[k+(e+2)%3];let o=mid.get(ek(a,b)),n=null;
   if(N){const p=nn[e],q=nn[(e+1)%3],d=[0,1,2].map(i=>P[b*3+i]-P[a*3+i]),v=2*(d[0]*(p[0]+q[0])+d[1]*(p[1]+q[1])+d[2]*(p[2]+q[2]))/(m*m);n=[0,1,2].map(i=>p[i]+q[i]-v*d[i]);const s=1/(hyp(...n)||1);n=n.map(x=>x*s);
    if(o===undefined){const w=dot(d,p)*.7,u=-dot(d,q)*.7;o=P.length/3;mid.set(ek(a,b),o);for(let i=0;i<3;i++)P.push((P[a*3+i]+P[b*3+i])/2-(w*p[i]+u*q[i])/8)}
    M.push(...p,...n,...nn[(e+2)%3],...n,...q,...nn[(e+2)%3])
   }else if(o===undefined){o=P.length/3;mid.set(ek(a,b),o);for(let i=0;i<3;i++)P.push((P[a*3+i]+P[b*3+i])/2);if(U)for(let i=0;i<w;i++)U.push((U[a*w+i]+U[b*w+i])/2)}
   R.push(a,o,c,o,b,c)}
  Q=R;N=N&&M}
 return Q
}
// Треугольники одного размера L, рёбра формы остаются на месте. exact — точки не сдвигать, а только убирать лишние там, где лист ровный и блики на нём не изменятся.
function* remesh(P,F,L,bend=.86,tiny=.004,exact=false){
 F=yield* refine(P,F,L*1.4,!exact);const firm=exact?.998:.6;
 for(let pass=0;pass<4;pass++){
  if(pass)F=yield* refine(P,F,L*1.4,false);
  // Вид точки: 0 внутри, 1 на крае или на ребре формы, 2 угол.
  const m=F.length/3,E=new Map(),n=P.length/3,U=[];for(let t=0;t<m;t++){const q=face(P,F,t),l=1/(hyp(...q)||1e-12);U.push(q.map(v=>v*l));for(let e=0;e<3;e++)push(E,ek(F[t*3+e],F[t*3+(e+1)%3]),t);if(!(t&511))yield}
  const hard=new Set(),ends=new Map(),kind=new Uint8Array(n);
  for(const [k,s] of E)if(s.length!==2||dot(U[s[0]],U[s[1]])<bend){hard.add(k);const a=Math.floor(k/EK),b=k%EK;push(ends,a,b);push(ends,b,a)}
  yield;
  for(const [i,q] of ends){kind[i]=2;if(q.length===2){const d=q.map(j=>[0,1,2].map(e=>P[j*3+e]-P[i*3+e]));if(dot(d[0],d[1])/((hyp(...d[0])*hyp(...d[1]))||1)<-.8)kind[i]=1}}
  yield;
  // Короткие рёбра.
  const at=Array.from({length:n},()=>[]),dead=new Uint8Array(m);for(let t=0;t<m;t++)for(let e=0;e<3;e++)at[F[t*3+e]].push(t);
  const len=(a,b)=>hyp(P[a*3]-P[b*3],P[a*3+1]-P[b*3+1],P[a*3+2]-P[b*3+2]),ring=v=>{const s=new Set();for(const t of at[v])if(!dead[t])for(let e=0;e<3;e++)s.add(F[t*3+e]);s.delete(v);return s};
  yield;
  const list=[];for(const k of E.keys()){const a=Math.floor(k/EK),b=k%EK,l=len(a,b);if(l<L*.68)list.push([a,b,l])}list.sort((a,b)=>a[2]-b[2]);
  const gone=new Uint8Array(n),S=exact&&normals(P,F,new Float64Array(n*3));let turn=0;yield;
  for(let [a,b] of list){if(!(++turn&127))yield;if(gone[a]||gone[b]||len(a,b)>=L*.68)continue;if(kind[a]<kind[b])[a,b]=[b,a];
   // Убираем b, остаётся a.
   if(S&&S[a*3]*S[b*3]+S[a*3+1]*S[b*3+1]+S[a*3+2]*S[b*3+2]<.999)continue;if(kind[b]===2&&len(a,b)>tiny)continue;if(kind[b]===1&&!hard.has(ek(a,b)))continue;
   const share=at[b].filter(t=>!dead[t]&&(F[t*3]===a||F[t*3+1]===a||F[t*3+2]===a));if(!share.length)continue;const ra=ring(a),rb=ring(b);let same=0,ok=true;for(const v of rb)if(ra.has(v))same++;if(same!==share.length)continue;
   for(const v of rb)if(v!==a&&len(a,v)>L*1.5)ok=false;
   if(ok)for(const t of at[b])if(!dead[t]&&!share.includes(t)){const o=face(P,F,t),q=[F[t*3],F[t*3+1],F[t*3+2]].map(v=>v===b?a:v),w=face(P,q,0),l=hyp(...o)*hyp(...w);if(l<1e-14||dot(o,w)<firm*l){ok=false;break}}
   if(!ok)continue;
   for(const t of share)dead[t]=1;for(const t of at[b])if(!dead[t]){for(let e=0;e<3;e++)if(F[t*3+e]===b)F[t*3+e]=a;at[a].push(t)}gone[b]=1}
  F=F.filter((_,i)=>!dead[i/3|0]);yield;
  // Диагонали: из двух треугольников получаются менее вытянутые.
  if(!exact)for(let z=0;z<3;z++){const G=new Map(),m2=F.length/3;for(let t=0;t<m2;t++){for(let e=0;e<3;e++)push(G,ek(F[t*3+e],F[t*3+(e+1)%3]),t*3+e);if(!(t&1023))yield}const busy=new Uint8Array(m2);
   for(const [k,s] of G){if(!(++turn&255))yield;if(s.length!==2||hard.has(k))continue;const [x,y]=s,t=x/3|0,u=y/3|0;if(busy[t]||busy[u])continue;const a=F[x],b=F[t*3+(x%3+1)%3],c=F[t*3+(x%3+2)%3],d=F[u*3+(y%3+2)%3];if(F[y]!==b||c===d||G.has(ek(c,d)))continue;
    const ang=(o,p,q)=>{const e=[0,1,2].map(i=>P[p*3+i]-P[o*3+i]),f=[0,1,2].map(i=>P[q*3+i]-P[o*3+i]);return Math.acos(clamp(dot(e,f)/((hyp(...e)*hyp(...f))||1),-1,1))};
    if(ang(c,a,b)+ang(d,a,b)<Math.PI+.08)continue;const n0=face(P,[a,b,c],0),n1=face(P,[a,d,c],0),n2=face(P,[d,b,c],0);if(dot(n0,n1)<=0||dot(n0,n2)<=0)continue;
    F[t*3]=a;F[t*3+1]=d;F[t*3+2]=c;F[u*3]=d;F[u*3+1]=b;F[u*3+2]=c;busy[t]=busy[u]=1;G.set(ek(c,d),[0,0,0])}}
  // Выравнивание вдоль поверхности.
  const near=new Map(),nor=new Float64Array(n*3);for(let t=0;t<F.length/3;t++){const q=face(P,F,t);for(let e=0;e<3;e++){const v=F[t*3+e];for(let i=0;i<3;i++)nor[v*3+i]+=q[i];if(!near.has(v))near.set(v,new Set());near.get(v).add(F[t*3+(e+1)%3]).add(F[t*3+(e+2)%3])}if(!(t&511))yield}
  if(!exact)for(let z=0;z<2;z++)for(const [v,s] of near){if(!(++turn&511))yield;if(kind[v]===2)continue;let q=[0,0,0],w=0,dir=null;
   if(kind[v]===1){const e=[...s].filter(j=>kind[j]&&hard.has(ek(v,j)));if(e.length!==2)continue;dir=[0,1,2].map(i=>P[e[1]*3+i]-P[e[0]*3+i]);const l=hyp(...dir)||1;dir=dir.map(x=>x/l);for(const j of e){for(let i=0;i<3;i++)q[i]+=P[j*3+i];w++}}
   else for(const j of s){for(let i=0;i<3;i++)q[i]+=P[j*3+i];w++}
   q=q.map((x,i)=>x/w-P[v*3+i]);if(dir){const d=dot(q,dir);q=dir.map(x=>x*d)}else{const x=nor[v*3],y=nor[v*3+1],zz=nor[v*3+2],l=x*x+y*y+zz*zz||1,d=(q[0]*x+q[1]*y+q[2]*zz)/l;q=[q[0]-d*x,q[1]-d*y,q[2]-d*zz]}
   for(let i=0;i<3;i++)P[v*3+i]+=q[i]*.6}
 }
 // Без лишних точек.
 const map=new Map(),R=[];F=F.map(v=>{let q=map.get(v);if(q===undefined){q=R.length/3;map.set(v,q);R.push(P[v*3],P[v*3+1],P[v*3+2])}return q});yield;
 return{P:R,F}
}
// Ровная черта на листе на высоте y между z0 и z1: по ней лист потом делится между деталями, и край у них без зубцов.
// Точки у самой черты съезжают на неё по ребру, остальные рёбра она рассекает. Форма листа не меняется.
function score({P,F},[y,z0,z1]){
 const cut=(a,b)=>{const p=P[a*3+1]-y,q=P[b*3+1]-y;if(p*q>=0)return -1;const t=p/(p-q),z=P[a*3+2]+(P[b*3+2]-P[a*3+2])*t;return z>z0&&z<z1?t:-1},put=(a,b,t,v)=>{for(let e=0;e<3;e++)P[v*3+e]=e===1?y:P[a*3+e]+(P[b*3+e]-P[a*3+e])*t};
 const best=new Map();for(let q=0;q<F.length;q++){const a=F[q],b=F[q-q%3+(q%3+1)%3];for(const [v,u] of [[a,b],[b,a]]){const t=cut(v,u);if(t>0&&t<.3&&t<(best.get(v)?.[1]??1))best.set(v,[u,t])}}
 for(const [v,[u]] of best){const t=cut(v,u);if(t>0&&t<.3)put(v,u,t,v)}
 const mid=new Map(),out=[],at=(a,b)=>{const k=ek(a,b);let v=mid.get(k);if(v===undefined){const t=cut(a,b);v=t<0?-1:P.length/3;if(v>=0)put(a,b,t,v);mid.set(k,v)}return v};
 for(let q=0;q<F.length;q+=3){const t=[F[q],F[q+1],F[q+2]],m=t.map((a,e)=>at(a,t[(e+1)%3])),n=m.filter(v=>v>=0).length;
  if(!n){out.push(...t);continue}
  // Одна сторона рассечена — черта идёт из угла напротив, две — угол между ними отделяется.
  const e=n===1?m.findIndex(v=>v>=0):[0,1,2].find(e=>m[e]>=0&&m[(e+2)%3]>=0),a=t[e],b=t[(e+1)%3],c=t[(e+2)%3],o=m[e];
  if(n===1)out.push(a,o,c,o,b,c);else{const w=m[(e+2)%3];out.push(a,o,w,o,b,c,o,c,w)}}
 return out
}
const mixUp=l=>{for(let q=l.length-1;q>0;q--){const j=Math.floor(hash(q)*(q+1));[l[q],l[j]]=[l[j],l[q]]}return l};
const pack=(l,w,from)=>{const id=new Int32Array(l.length*w),len=new Float32Array(l.length);l.forEach((e,i)=>{id[i*w]=e[0];id[i*w+1]=e[1];if(w>2){id[i*w+2]=e[3];id[i*w+3]=e[4]}len[i]=e[2]});return{n:l.length,id,len,from}};
function normals(X,tri,N){N.fill(0);for(let q=0;q<tri.length;q+=3){const a=tri[q]*3,b=tri[q+1]*3,c=tri[q+2]*3,x=X[b]-X[a],y=X[b+1]-X[a+1],z=X[b+2]-X[a+2],u=X[c]-X[a],v=X[c+1]-X[a+1],w=X[c+2]-X[a+2],nx=y*w-z*v,ny=z*u-x*w,nz=x*v-y*u;for(let i=a,e=0;e<3;e++,i=e===1?b:c){N[i]+=nx;N[i+1]+=ny;N[i+2]+=nz}}
 for(let i=0;i<N.length;i+=3){const l=1/(Math.sqrt(N[i]*N[i]+N[i+1]*N[i+1]+N[i+2]*N[i+2])||1);N[i]*=l;N[i+1]*=l;N[i+2]*=l}return N}
// То же самое, когда сдвинулась только часть точек: hot — их отметки. Меняются нормали этих точек и соседних, остальные уже верны.
// Итог тот же до последнего знака, поэтому грани складываются в прежнем порядке. Возвращает отметки тех, чьи нормали пересчитаны.
function renew(X,tri,N,hot){
 const near=new Uint8Array(hot.length);let m=0;for(let q=0;q<tri.length;q+=3){const a=tri[q],b=tri[q+1],c=tri[q+2];if(hot[a]|hot[b]|hot[c]){near[a]=near[b]=near[c]=1;m++}}
 if(m*3>tri.length*.6){normals(X,tri,N);return near.fill(1)}
 for(let v=0;v<near.length;v++)if(near[v]){const i=v*3;N[i]=N[i+1]=N[i+2]=0}
 for(let q=0;q<tri.length;q+=3){const p=tri[q],r=tri[q+1],s=tri[q+2],n=near[p],k=near[r],m=near[s];if(!(n|k|m))continue;const a=p*3,b=r*3,c=s*3,x=X[b]-X[a],y=X[b+1]-X[a+1],z=X[b+2]-X[a+2],u=X[c]-X[a],v=X[c+1]-X[a+1],w=X[c+2]-X[a+2],nx=y*w-z*v,ny=z*u-x*w,nz=x*v-y*u;
  if(n){N[a]+=nx;N[a+1]+=ny;N[a+2]+=nz}if(k){N[b]+=nx;N[b+1]+=ny;N[b+2]+=nz}if(m){N[c]+=nx;N[c+1]+=ny;N[c+2]+=nz}}
 for(let v=0;v<near.length;v++)if(near[v]){const i=v*3,l=1/(Math.sqrt(N[i]*N[i]+N[i+1]*N[i+1]+N[i+2]*N[i+2])||1);N[i]*=l;N[i+1]*=l;N[i+2]*=l}
 return near
}
// Какие точки стоят не там, где стояли в прошлый раз.
function shifted(X,old){const hot=new Uint8Array(X.length/3);for(let v=0,i=0;v<hot.length;v++,i+=3)if(X[i]!==old[i]||X[i+1]!==old[i+1]||X[i+2]!==old[i+2])hot[v]=1;return hot}
// Сетка со связями: рёбра E, пары через ребро для жёсткости на сгиб B, стыки соседних панелей K.
function* level(list,reach){
 const X=[],tri=[],parts=[];
 for(const s of list){const base=X.length/3,from=tri.length/3;for(const v of s.P)X.push(v);for(const v of s.F)tri.push(v+base);parts.push({name:s.name,panel:s.panel,base,n:s.P.length/3,from,m:s.F.length/3})}
 const n=X.length/3,m=tri.length/3,part=new Uint8Array(n);parts.forEach((p,q)=>part.fill(q,p.base,p.base+p.n));yield;
 const E=new Map();for(let t=0;t<m;t++){for(let e=0;e<3;e++)push(E,ek(tri[t*3+e],tri[t*3+(e+1)%3]),tri[t*3+(e+2)%3]);if(!(t&1023))yield}
 const R=Float32Array.from(X),dist=(a,b)=>hyp(R[a*3]-R[b*3],R[a*3+1]-R[b*3+1],R[a*3+2]-R[b*3+2]),edge=[],bend=[],rim=new Set(),side=Array.from({length:n},()=>[]);let turn=0;
 for(const [k,o] of E){const a=Math.floor(k/EK),b=k%EK;edge.push([a,b,dist(a,b)]);if(o.length===2&&o[0]!==o[1])bend.push([o[0],o[1],dist(o[0],o[1]),a,b]);else if(o.length===1){rim.add(a);rim.add(b);side[a].push(b);side[b].push(a)}if(!(++turn&2047))yield}
 // Стыки соседних панелей держатся, пока не разойдутся.
 const link=[],box=new Map(),key=(v,d=[0,0,0])=>[0,1,2].map(c=>Math.floor(R[v*3+c]/.09)+d[c]).join();for(const v of rim)push(box,key(v),v);yield;
 for(const v of rim){let best=reach,at=-1;for(let a=-1;a<2;a++)for(let b=-1;b<2;b++)for(let c=-1;c<2;c++)for(const u of box.get(key(v,[a,b,c]))||[])if(part[u]!==part[v]){const d=dist(u,v);if(d<best){best=d;at=u}}if(at>=0)link.push([v,at,best]);if(!(++turn&63))yield}
 // Порядок перемешан, чтобы складки не тянулись вдоль сетки.
 mixUp(edge);yield;mixUp(bend);yield;
 // Листы друг друга не касаются, поэтому связи каждого лежат отдельно: удар перебирает только те листы, которых достиг.
 const sorted=l=>{const by=parts.map(()=>[]);for(const e of l)by[part[e[0]]].push(e);const from=[0];for(const q of by)from.push(from.at(-1)+q.length);return[by.flat(),from]},[edges,eFrom]=sorted(edge),[bends,bFrom]=sorted(bend);yield;
 const deg=new Int32Array(n+1);for(const v of tri)deg[v+1]++;for(let v=0;v<n;v++)deg[v+1]+=deg[v];const fill=deg.slice(),at=new Int32Array(tri.length);tri.forEach((v,q)=>{at[fill[v]++]=q});
 const T3=Uint32Array.from(tri),e2=pack(edges,2,eFrom);yield;const b4=pack(bends,4,bFrom);yield;
 // side — соседи по кромке панели.
 return{n,m,side,R,N:normals(R,T3,new Float32Array(n*3)),part,parts,rim:Uint8Array.from({length:n},(_,v)=>rim.has(v)),tri:T3,E:e2,B:b4,K:pack(link,2,[0,link.length]),deg,face:at.map(v=>v/3|0),turn:at.map(v=>v%3)}
}
// Ближайшая точка треугольника: веса вершин.
function near3(P,a,b,c,x,y,z,o){
 const ax=P[a],ay=P[a+1],az=P[a+2],e0=P[b]-ax,e1=P[b+1]-ay,e2=P[b+2]-az,f0=P[c]-ax,f1=P[c+1]-ay,f2=P[c+2]-az,x0=x-ax,y0=y-ay,z0=z-az;
 const d1=e0*x0+e1*y0+e2*z0,d2=f0*x0+f1*y0+f2*z0,ee=e0*e0+e1*e1+e2*e2,ef=e0*f0+e1*f1+e2*f2,ff=f0*f0+f1*f1+f2*f2,D=ee*ff-ef*ef||1e-12;let v=(ff*d1-ef*d2)/D,w=(ee*d2-ef*d1)/D;
 if(v<0||w<0||v+w>1){let best=9e9;const seg=(p,q,s,t,l)=>{const k=clamp(l,0,1),V=p+(s-p)*k,W=q+(t-q)*k,X=e0*V+f0*W-x0,Y=e1*V+f1*W-y0,Z=e2*V+f2*W-z0,g=X*X+Y*Y+Z*Z;if(g<best){best=g;v=V;w=W}};
  seg(0,0,1,0,d1/ee);seg(0,0,0,1,d2/ff);const h=ee-2*ef+ff||1e-12;seg(1,0,0,1,(d2-d1+ee-ef)/h)}
 const X=e0*v+f0*w-x0,Y=e1*v+f1*w-y0,Z=e2*v+f2*w-z0;o.v=v;o.w=w;return o.d=X*X+Y*Y+Z*Z
}
// Точки мелкой сетки рядом с будущим заломом съезжают на него: иначе сгиб идёт зубьями поперёк треугольников.
function* align({P,F},c,lim){
 const n=P.length/3,o={},at=Array.from({length:n},()=>[]),lock=new Uint8Array(n),E=new Map(),m=F.length/3;for(let t=0;t<m;t++){for(let e=0;e<3;e++){at[F[t*3+e]].push(t);push(E,ek(F[t*3+e],F[t*3+(e+1)%3]),t)}if(!(t&1023))yield}
 for(const [k,s] of E){let hard=s.length!==2;if(!hard){const a=face(P,F,s[0]),b=face(P,F,s[1]);hard=dot(a,b)<.9*hyp(...a)*hyp(...b)}if(hard){lock[Math.floor(k/EK)]=1;lock[k%EK]=1}}
 yield;
 const C=c.P,list=[],on=new Array(n).fill(null);
 for(let v=0;v<n;v++){if(!(v&15))yield;if(lock[v])continue;const x=P[v*3],y=P[v*3+1],z=P[v*3+2];let best=9e9,T0=null,b=null;for(let t=0;t<c.F.length;t+=3){const i=c.F[t]*3,j=c.F[t+1]*3,k=c.F[t+2]*3,d=near3(C,i,j,k,x,y,z,o);if(d<best){best=d;T0=[i,j,k];b=[1-o.v-o.w,o.v,o.w]}}
  const pt=w=>[0,1,2].map(e=>w[0]*C[T0[0]+e]+w[1]*C[T0[1]+e]+w[2]*C[T0[2]+e]),foot=pt(b),off=[x-foot[0],y-foot[1],z-foot[2]];if(hyp(...off)>.02)continue;
  let gain=null;for(let e=0;e<3;e++){const w=[0,0,0];w[e]=1;const q=pt(w),d=hyp(q[0]-foot[0],q[1]-foot[1],q[2]-foot[2]);if(d<lim*.9&&(!gain||d<gain.d))gain={d:d*.5,q,key:'v'+T0[e]}}
  if(!gain)for(let e=0;e<3;e++){const i=T0[e],j=T0[(e+1)%3],D=[C[j]-C[i],C[j+1]-C[i+1],C[j+2]-C[i+2]],l=dot(D,D),s=clamp(((foot[0]-C[i])*D[0]+(foot[1]-C[i+1])*D[1]+(foot[2]-C[i+2])*D[2])/l,0,1),q=[C[i]+D[0]*s,C[i+1]+D[1]*s,C[i+2]+D[2]*s],d=hyp(q[0]-foot[0],q[1]-foot[1],q[2]-foot[2]);if(d<lim&&(!gain||d<gain.d))gain={d,q,key:'e'+Math.min(i,j)+'_'+Math.max(i,j)}}
  if(gain)list.push([gain.d,v,gain.q.map((a,e)=>a+off[e]),gain.key])}
 list.sort((a,b)=>a[0]-b[0]);let turn=0;
 for(const [,v,q,key] of list){if(!(++turn&255))yield;const old=[P[v*3],P[v*3+1],P[v*3+2]],n0=at[v].map(t=>face(P,F,t));for(let e=0;e<3;e++)P[v*3+e]=q[e];
  if(at[v].some((t,i)=>dot(n0[i],face(P,F,t))<.16*dot(n0[i],n0[i])))for(let e=0;e<3;e++)P[v*3+e]=old[e];else on[v]=key}
 // Диагональ, которая перечёркивает залом, поворачивается вдоль него.
 for(const [k,s] of E){if(!(++turn&511))yield;if(s.length!==2)continue;const a=Math.floor(k/EK),b=k%EK,[t,u]=s,c0=[0,1,2].map(e=>F[t*3+e]),d0=[0,1,2].map(e=>F[u*3+e]),i=c0.indexOf(a),fwd=c0[(i+1)%3]===b,x=c0.find(v=>v!==a&&v!==b),y=d0.find(v=>v!==a&&v!==b);if(!c0.includes(b)||!d0.includes(a)||!d0.includes(b)||x===undefined||y===undefined||x===y)continue;
  if(!on[x]||on[x]!==on[y]||on[x][0]!=='e'||on[a]===on[x]||on[b]===on[x]||E.has(ek(x,y)))continue;const n0=face(P,c0,0),A=[x,a,y],B=[y,b,x],dir=fwd?1:-1,g=dot(face(P,A,0),n0)*dir,h=dot(face(P,B,0),n0)*dir,l=.1*dot(n0,n0);
  if(g<=l||h<=l)continue;for(let e=0;e<3;e++){F[t*3+e]=A[fwd?e:2-e];F[u*3+e]=B[fwd?e:2-e]}E.set(ek(x,y),[])}
}

// ---------- Заготовка модели ----------
// Всё, что не зависит от раскраски и ударов. Считается один раз на модель, около двух секунд.
// source — {rows, bytes, unit}, см. sourceOf().
function* build(i,{rows,bytes,unit=1e-4}){
 const {sheets,cut,lips,near:soft={},under:below=['0','3','4','1','2'],beam,trim,way,seams={},score:score1,sew:sewn={}}=CARS[i],carbon=SHELL[i].carbon,sets=new Map(),small=[],fine=[],big=[];
 for(const r of rows){const [p,k,,ni]=r;if(k!=='paint'||p>16&&p<30)continue;const {v,ix}=rowOf(bytes,r);
  for(let q=0;q<ni;q+=3){const t=[];for(let e=0;e<3;e++)t.push(v[ix[q+e]*3]*unit,v[ix[q+e]*3+1]*unit,v[ix[q+e]*3+2]*unit);
   const name=FLAT.has(p)?sheetOf(p,(t[2]+t[5]+t[8])/3,cut):'m'+p;if(!sets.has(name))sets.set(name,{name,panel:p,tris:[]});sets.get(name).tris.push(t)}yield}
 for(const s of sets.values()){
  const raw=yield* weld(s.tris),{P,F}=sewn[s.name]?yield* sew(raw,sewn[s.name]):raw;
  // Ручки дверей и прочая мелочь — отдельные островки, они едут за листом.
  const n=P.length/3,up=Int32Array.from({length:n},(_,v)=>v),find=v=>{while(up[v]!==v)v=up[v]=up[up[v]];return v};for(let q=0;q<F.length;q+=3){up[find(F[q])]=find(F[q+1]);up[find(F[q+1])]=find(F[q+2])}
  const area=new Map(),lo=new Map(),hi=new Map();for(let t=0;t<F.length/3;t++){const r=find(F[t*3]);area.set(r,(area.get(r)||0)+hyp(...face(P,F,t))/2)}
  // Молдинг двери — тоже отдельная полоса: узкая по высоте.
  for(const v of F){const r=find(v),y=P[v*3+1];lo.set(r,Math.min(lo.get(r)??9,y));hi.set(r,Math.max(hi.get(r)??-9,y))}
  const sheet=r=>area.get(r)>.03&&s.name[0]!=='m'&&!(DOOR.test(s.name)&&hi.get(r)-lo.get(r)<.05),keep=[],rest=[],lip=lips&&s.name[0]!=='m'?yield* lipsOf(P,F,lips):null;
  for(let t=0;t<F.length/3;t++)(sheet(find(F[t*3]))&&!lip?.[t]?keep:rest).push(F[t*3],F[t*3+1],F[t*3+2]);
  if(rest.length)small.push({name:s.name,panel:s.panel,...compact(P,rest)});
  if(!keep.length)continue;yield;
  const L=sheets[s.name]?.facet??.115,f=sheets[s.name]?.fine??.034;
  // Осколки не гнутся: сетка у них реже на ровных местах, зато пологие рёбра кузова остаются как были.
  fine.push({name:s.name,panel:s.panel,...carbon?yield* remesh(P.slice(),keep.slice(),.08,.97,.004,true):yield* remesh(P.slice(),keep.slice(),f)});big.push({name:s.name,panel:s.panel,...yield* remesh(P.slice(),keep.slice(),L,.45,L*.45)});
  if(carbon)fine.push(yield* shatter(fine.pop(),big.at(-1),seams[s.panel]));else yield* align(fine.at(-1),big.at(-1),f*.56);for(const l of score1?.[s.name]||[])fine.at(-1).F=score(fine.at(-1),l)
 }
 const f=yield* level(fine,.026),c=yield* level(big,.08);
 // Каждая точка мелкой сетки лежит на своей крупной грани.
 const to=new Int32Array(f.n*3),k=new Float32Array(f.n*3),h=new Float32Array(f.n),e=new Float32Array(f.n*3),o={};
 if(!carbon)for(const [q,p] of f.parts.entries()){const g=c.parts[q];for(let v=p.base;v<p.base+p.n;v++){if(!(v&31))yield;const i=v*3,x=f.R[i],y=f.R[i+1],z=f.R[i+2];let best=9e9;
  for(let t=g.from;t<g.from+g.m;t++){const a=c.tri[t*3],b=c.tri[t*3+1],d=c.tri[t*3+2],l=near3(c.R,a*3,b*3,d*3,x,y,z,o);if(l<best-1e-9){best=l;to[i]=a;to[i+1]=b;to[i+2]=d;k[i]=1-o.v-o.w;k[i+1]=o.v;k[i+2]=o.w}}
  const s=[0,1,2].map(w=>k[i]*c.N[to[i]*3+w]+k[i+1]*c.N[to[i+1]*3+w]+k[i+2]*c.N[to[i+2]*3+w]),r=[0,1,2].map(w=>f.R[i+w]-k[i]*c.R[to[i]*3+w]-k[i+1]*c.R[to[i+1]*3+w]-k[i+2]*c.R[to[i+2]*3+w]);
  h[v]=dot(r,s)/(dot(s,s)||1);for(let w=0;w<3;w++)e[i+w]=r[w]-h[v]*s[w]}}
 const M={i,f,c,bind:{to,k,h,e},bonds:new Map(),drilled:false};if(carbon)M.shards=chunks(f.R,f.parts.flatMap((p,q)=>fine[q].from.map(v=>v+p.base)),f.tri,f.parts.flatMap((p,q)=>fine[q].from.map(()=>sheets[p.name]?.tent??.08)));
 // Габарит листа и точки его углов: в сетке для показа у каждого треугольника свои три угла.
 M.parts=f.parts.map(p=>{const lo=[9,9,9],hi=[-9,-9,-9],rest=new Float32Array(p.m*9);for(let q=0;q<p.m*3;q++)for(let w=0;w<3;w++){const x=rest[q*3+w]=f.R[f.tri[p.from*3+q]*3+w];lo[w]=Math.min(lo[w],x);hi[w]=Math.max(hi[w],x)}return{...p,lo,hi,rest}});
 if(carbon)M.parts.forEach((p,q)=>p.edge=edges(fine[q]));
 // Ячейки 12 см: по ним мелочь ищет свой лист.
 M.grid=new Map();for(let t=0;t<f.m;t++)push(M.grid,cellOf(...f.R.subarray(f.tri[t*3]*3,f.tri[t*3]*3+3)),t);yield;
 M.hollow0=hollow(M,c.R,new Float32Array(c.n));
 const S=new Sheets(M),K=new Skin(S);for(let q=0;q<M.parts.length;q++){K.part(q,null);yield}
 M.flat0=K.cave.map(a=>a);M.fix=yield* factory(M,K,rows,bytes,unit);
 M.base=new Skin(S);for(let q=0;q<M.parts.length;q++){M.base.part(q,null);yield}
 // Отделка панелей: чёрное, хром, стёкла, фонари. Что гнётся вместе с листом, что едет целым куском, что мнётся само.
 M.small=[];for(const q of small){const own=q.name[0]!=='m',near=own?[q.name]:soft[q.panel];M.small.push({panel:q.panel,key:'small'+q.name,...yield* bond(M,{...q,mode:near?'bind':'rigid',cut:.07,near:near||['0',q.panel===11||q.panel===9?'5a':'6a'],...!own&&way?.(q.panel,'paint')})})}
 M.trim=[];const seen=new Set();
 for(const [p,k] of rows){if(k==='paint'||inner(p)||seen.has(p+k))continue;seen.add(p+k);
  let mode='rigid',near=sheetsOf(p),cut=.12;const under=p===0&&k==='black'?below:null;
  if(k==='gap'){mode='bind';cut=.05}else if(p===0){mode='field';cut=.14}else if([7,8,9,10].includes(p)){mode='bind';near=p===7?['0','16']:p===8?['0','13']:p===9?['0','5a','5b','3']:['0','6a','6b','4'];cut=.09}
  else if(p===11||p===12)near=['0',p===11?'5a':'6a'];else if(p===14&&k!=='black'){mode='bind';near=['14','13','3','4'];cut=.07}
  else if(p===15){near=['nose','15','16'];if(k!=='lens'){mode='bind';cut=.07}}else if(p===20){mode='bind';near=['0'];cut=.14}
  if(soft[p]){mode='bind';near=soft[p];cut=.07}
  const all=rowMesh(rows,bytes,p,k,unit),[bar,q]=beam?halves(all,beam.bind(null,p,k)):[null,all];
  if(!bar||q.F.length)M.trim.push({panel:p,finish:k,key:p+k,...yield* bond(M,{...q,mode,near,cut,under,...way?way(p,k):trim?.[p+k]})});
  if(bar?.F.length)M.trim.push({panel:p,finish:k,key:p+k+'beam',beam:true,...yield* bond(M,{...bar,mode:'field',cut:.06})})}
 // Точки бампера отдельно: по ним видно, чего препятствие коснётся первым.
 const bars=M.trim.filter(b=>b.beam);if(bars.length){const R=Float32Array.from(bars.flatMap(({own,R})=>[...own].flatMap(v=>[R[v*3],R[v*3+1],R[v*3+2]]))),n=R.length/3;M.beam={R,ids:Int32Array.from({length:n},(_,v)=>v),hot:new Uint8Array(n)}}
 return M
}
const sheetsOf=p=>({5:['5a','5b'],6:['6a','6b'],1:['1','nose'],2:['2','nose']})[p]||[''+p];
const cell=v=>Math.floor(v/.12),cellAt=(a,b,c)=>(a+64)*65536+(b+64)*256+c+64,cellOf=(x,y,z)=>cellAt(cell(x),cell(y),cell(z));
// Только те точки, что нужны треугольникам F.
function compact(P,F){const map=new Map(),q=[];return{F:F.map(v=>{let u=map.get(v);if(u===undefined){u=q.length/3;map.set(v,u);q.push(P[v*3],P[v*3+1],P[v*3+2])}return u}),P:q}}
// Делит кусок надвое: треугольники, середина которых подошла, и остальные.
function halves({P,F},test){const l=[[],[]];for(let q=0;q<F.length;q+=3)l[test(...middle(P,F,q/3))?0:1].push(F[q],F[q+1],F[q+2]);return l.map(F=>compact(P,F))}
function rowMesh(rows,b,p,k,unit){
 const P=[],F=[],U=[];for(const r of rows){if(r[0]!==p||r[1]!==k)continue;const base=P.length/3,{v,uv,ix}=rowOf(b,r);for(const x of v)P.push(x*unit);if(uv)for(const x of uv)U.push(x/8192);for(const x of ix)F.push(x+base)}
 return{P,F,U:U.length?U:null}
}
// Поправка к нормалям: пока лист цел, краска отражает ровно так же, как у обычной машины, хотя сетка своя.
function* factory(M,K,rows,bytes,unit){
 const P=[],N=[],F=[],grid=new Map(),C=v=>Math.floor(v/.08),key=(x,y,z)=>(x+64)*65536+(y+64)*256+z+64,o={},out=[];
 for(const r of rows){if(r[1]!=='paint')continue;const {v,n,ix}=rowOf(bytes,r),base=P.length/3;for(const x of v)P.push(x*unit);for(const x of n)N.push(x/127);for(const x of ix)F.push(x+base)}
 for(let t=0;t<F.length;t+=3){const l=[0,1,2].map(e=>{const q=[P[F[t]*3+e],P[F[t+1]*3+e],P[F[t+2]*3+e]];return[C(Math.min(...q)-.006),C(Math.max(...q)+.006)]});for(let x=l[0][0];x<=l[0][1];x++)for(let y=l[1][0];y<=l[1][1];y++)for(let z=l[2][0];z<=l[2][1];z++)push(grid,key(x,y,z),t);if(!(t%384))yield}
 for(const [q,p] of M.parts.entries()){const A=new Float32Array(p.m*9),memo=new Map(),X=K.P[q],Y=K.N[q];
  for(let c=0;c<p.m*3;c++){if(!(c&127))yield;const r=c*3,n=[Y[r],Y[r+1],Y[r+2]];let x=X[r],y=X[r+1],z=X[r+2];
   // У осколка треугольник родной: точка берётся чуть внутри него, тогда и нормаль его, а не соседа за ребром.
   if(M.shards){const t=c-c%3;x+=((X[t*3]+X[t*3+3]+X[t*3+6])/3-x)*.03;y+=((X[t*3+1]+X[t*3+4]+X[t*3+7])/3-y)*.03;z+=((X[t*3+2]+X[t*3+5]+X[t*3+8])/3-z)*.03;memo.clear()}
   const id=M.f.tri[p.from*3+c]+'|'+n.map(v=>Math.round(v*6));let m=memo.get(id);
   if(m===undefined){m=null;let best=4e-4;for(const t of grid.get(key(C(x),C(y),C(z)))||[]){const A=F[t]*3,B=F[t+1]*3,D=F[t+2]*3,l=near3(P,A,B,D,x,y,z,o);if(l>=best)continue;const q=[0,1,2].map(e=>N[A+e]*(1-o.v-o.w)+N[B+e]*o.v+N[D+e]*o.w),h=hyp(...q)||1;if(dot(q,n)/h>.8){best=l;m=q.map(v=>v/h)}}memo.set(id,m)}
   if(m)for(let e=0;e<3;e++)A[r+e]=m[e]-n[e]}out.push(A)}
 return out
}

// ---------- Углепластик ----------
// Он не сминается: лист трескается и расходится на осколки, осколок сдвигается и поворачивается целиком, а лишние крошатся.
// Осколок — всё, что ближе к его середине, чем к соседним. Середины — грани крупной сетки c, но не все: осколки разной величины. Кромки
// прямые и режут треугольники модели, поэтому целый лист от настоящего не отличить. seam — где лист делится на детали: [ось, место, м].
function* shatter({name,panel,P,F},c,seam){
 const S=[],o=[],by=new Map(),Q=[],at=new Map(),tri=[];for(let t=0;t<c.F.length/3;t++)if(!t||hash(t*1.7+3)>.5)S.push(middle(c.P,c.F,t));
 const near=q=>{let best=9e9,k=0;for(let i=0;i<S.length;i++){const s=S[i],x=q[0]-s[0],y=q[1]-s[1],z=q[2]-s[2],d=x*x+y*y+z*z;if(d<best){best=d;k=i}}o[0]=best;return k};
 const point=q=>{const r=q.map(v=>Math.round(v*1e5)),k=r.join();let v=at.get(k);if(v===undefined){v=Q.length/3;at.set(k,v);Q.push(r[0]/1e5,r[1]/1e5,r[2]/1e5)}return v};
 // Часть многоугольника, где n·q не больше m.
 const clip=(l,n,m)=>{const out=[],d=l.map(q=>dot(q,n)-m);for(let i=0;i<l.length;i++){const j=(i+1)%l.length,a=l[i],b=l[j];if(d[i]<=0)out.push(a);if(d[i]<=0!==d[j]<=0){const k=d[i]/(d[i]-d[j]);out.push(a.map((v,e)=>v+(b[e]-v)*k))}}return out};
 const put=(l,k)=>{for(let i=2;i<l.length;i++){const t=[point(l[0]),point(l[i-1]),point(l[i])];if(hyp(...face(Q,t,0))<4e-7)continue;push(by,k,tri.length/3);tri.push(...t)}};
 const cut=(l,side)=>{
  const k=l.map(near);if(k.every(v=>v===k[0]))return put(l,k[0]*2+side);
  const m=[0,1,2].map(e=>l.reduce((s,q)=>s+q[e],0)/l.length),r=Math.max(...l.map(q=>hyp(q[0]-m[0],q[1]-m[1],q[2]-m[2])));near(m);const far=Math.sqrt(o[0])+2*r,list=S.flatMap((s,i)=>hyp(s[0]-m[0],s[1]-m[1],s[2]-m[2])<=far?[i]:[]);
  for(const i of list){let q=l;for(const j of list){if(j===i||q.length<3)continue;const a=S[i],b=S[j];q=clip(q,[b[0]-a[0],b[1]-a[1],b[2]-a[2]],(dot(b,b)-dot(a,a))/2)}if(q.length>2)put(q,i*2+side)}
 };
 for(let t=0;t<F.length/3;t++){if(!(t&31))yield;const l=[0,1,2].map(e=>[0,1,2].map(i=>P[F[t*3+e]*3+i]));if(!seam){cut(l,0);continue}
  const n=[0,0,0];n[seam[0]]=1;const a=clip(l,n,seam[1]),b=clip(l,n.map(v=>-v),-seam[1]);if(a.length>2)cut(a,0);if(b.length>2)cut(b,1)}
 return{name,panel,...split(Q,tri,by.values())}
}
// Сетка, у которой каждый набор треугольников из sets — отдельный кусок. Если набор сам распался на части, куски тоже порознь.
function split(P,F,sets){
 const q=[],f=[],from=[];
 for(const l of sets){
  const up=new Map(),find=v=>{let u=v;while(up.get(u)!==u)u=up.get(u);up.set(v,u);return u},bits=new Map();for(const t of l)for(let e=0;e<3;e++){const v=F[t*3+e];if(!up.has(v))up.set(v,v);up.set(find(v),find(F[t*3]))}
  for(const t of l)push(bits,find(F[t*3]),t);
  for(const b of bits.values()){const at=new Map();from.push(q.length/3);for(const t of b)for(let e=0;e<3;e++){const v=F[t*3+e];let u=at.get(v);if(u===undefined){u=q.length/3;at.set(v,u);q.push(P[v*3],P[v*3+1],P[v*3+2])}f.push(u)}}
 }
 return{P:q,F:f,from}
}
// Отделка из углепластика колется так же, но по неровным ячейкам около wide метров.
function cells(P,F,wide=.17){
 const by=new Map();for(let t=0;t<F.length/3;t++){
  const q=middle(P,F,t),c=q.map(v=>Math.floor(v/wide));let best=9e9,at=0;
  for(let a=-1;a<2;a++)for(let b=-1;b<2;b++)for(let e=-1;e<2;e++){const k=cellAt(c[0]+a,c[1]+b,c[2]+e),d=[a,b,e].reduce((s,v,i)=>s+(q[i]-(c[i]+v+.15+.7*hash(k%9973+i*3.3))*wide)**2,0);if(d<best){best=d;at=k}}
  push(by,at,t)}
 return split(P,F,by.values())
}
// Что известно о кусках: C — середина, N — куда смотрит, own — чья это точка, tent — насколько встаёт горбом.
function chunks(R,from,tri,tent){
 const n=from.length,N=new Float32Array(n*3),C=new Float32Array(n*3),own=new Int32Array(R.length/3),to=[...from.slice(1),own.length];
 for(let c=0;c<n;c++){for(let v=from[c];v<to[c];v++){own[v]=c;for(let e=0;e<3;e++)C[c*3+e]+=R[v*3+e]/(to[c]-from[c])}}
 for(let t=0;t<tri.length/3;t++){const q=face(R,tri,t),c=own[tri[t*3]];for(let e=0;e<3;e++)N[c*3+e]+=q[e]}
 for(let c=0;c<n;c++){const l=hyp(N[c*3],N[c*3+1],N[c*3+2]);if(l<1e-9)N[c*3+1]=1;else for(let e=0;e<3;e++)N[c*3+e]/=l}
 return{n,from:Int32Array.from(from),to:Int32Array.from(to),C,N,own,tent:Float32Array.from(tent)}
}
// Сколько метров от каждого угла до кромки своего осколка: по кромке идёт трещина, там же осколок рваный.
function edges({P,F}){
 const E=new Map(),by=new Map(),out=new Float32Array(F.length),up=Int32Array.from({length:P.length/3},(_,v)=>v),find=v=>{while(up[v]!==v)v=up[v]=up[up[v]];return v},far=new Map();
 for(let q=0;q<F.length;q++){const a=F[q],b=F[q%3<2?q+1:q-2];up[find(a)]=find(b);const k=ek(a,b);E.set(k,(E.get(k)||0)+1)}
 for(const [k,n] of E)if(n===1){const a=Math.floor(k/EK);push(by,find(a),[a,k%EK])}
 for(let q=0;q<F.length;q++){const v=F[q];if(!far.has(v)){let m=.05;for(const [a,b] of by.get(find(v))||[]){let l=0,t=0;for(let e=0;e<3;e++){const d=P[b*3+e]-P[a*3+e];l+=d*d;t+=(P[v*3+e]-P[a*3+e])*d}t=clamp(t/(l||1),0,1);m=Math.min(m,hyp(...[0,1,2].map(e=>P[a*3+e]+(P[b*3+e]-P[a*3+e])*t-P[v*3+e])))}far.set(v,m)}out[q]=far.get(v)}
 // У осколка в один треугольник все углы на кромке: середина у него всё-таки есть.
 for(let t=0;t<out.length;t+=3)if(out[t]+out[t+1]+out[t+2]<.003)out.fill(.01,t,t+3);return out
}
// Куски одной машины. at — где сейчас середина куска, q — его поворот, load — сколько он уже вынес, gone — раскрошился.
class Pieces{
 constructor(set,R){this.set=set;this.R=R;this.reset()}
 reset(){const {n,C}=this.set;this.at=C.slice();this.q=new Float32Array(n*4);for(let c=0;c<n;c++)this.q[c*4+3]=1;this.load=new Float32Array(n);this.gone=new Uint8Array(n)}
 // Удар с полем f. X — точки кусков, hot — какие из них сдвинулись или треснули, wear — трещины, lost — номера тех, что раскрошились.
 *strike(f,seed,X,hot,wear,lost){
  const {set:{n,from,to,C,N,tent},R,at,q,load,gone}=this,{d,p,D,ax,up,L}=f,press=D/L,E=.04,w=[0,0,0],a1=[0,0,0],a2=[0,0,0];
  // Куда удар ведёт точку листа с нормалью n.
  const way=(x,y,z,n,high,o)=>{
   const u=Math.max(0,f.at(x,y,z,O)),m=D*u;let out=0;if(u>0&&high){const a=1-Math.min(1,O.q),t=a>0?Math.min(1,O.g/a):1,l=L*a,side=1-Math.min(1,Math.abs(n[0]*d[0]+n[1]*d[1]+n[2]*d[2])*1.15);out=high*.5*Math.sqrt(Math.max(0,l*l-(l-D*a)**2))*(t<.46?t/.46:(1-t)/.54)*side*smooth(0,.25,u)}
   for(let e=0;e<3;e++)o[e]=d[e]*m+n[e]*out;return u
  };
  for(let c=0;c<n;c++){
   if(!(c&63))yield;const i=c*3,x=at[i],y=at[i+1],z=at[i+2],ease=f.roof?smooth(.88,1.04,C[i+1]):1,u=f.at(x,y,z,O);if(u<-.35||ease<=0)continue;
   const h1=hash(c*1.7+seed),h2=hash(c*2.3+seed+5),h3=hash(c*3.1+seed+9),near=1-Math.min(1,O.g),k=smooth(-.35,.4,u)*(.3+.7*h1)*Math.min(1,D*7)*ease;
   if(wear)for(let v=from[c];v<to[c];v++)if(wear[v]<k){wear[v]=k;hot[v]=1}
   if(u<=0)continue;
   const s=c*4,nn=turn([q[s],q[s+1],q[s+2],q[s+3]],[N[i],N[i+1],N[i+2]]),t1=unit(Math.abs(nn[1])<.8?[nn[2],0,-nn[0]]:[0,-nn[2],nn[1]]),t2=cross(nn,t1),full=smooth(.02,.3,u)*ease;
   way(x,y,z,nn,tent[c],w);way(x+t1[0]*E,y+t1[1]*E,z+t1[2]*E,nn,tent[c],a1);way(x+t2[0]*E,y+t2[1]*E,z+t2[2]*E,nn,tent[c],a2);
   if(!gone[c]){
    // Осколок наклоняется вслед за местом, где стоит, и ещё немного как придётся.
    const n1=unit(cross(t1.map((v,e)=>v*E+a1[e]-w[e]),t2.map((v,e)=>v*E+a2[e]-w[e]))),lean=cross(nn,n1),l=hyp(...lean),angle=Math.min(.75,Math.asin(Math.min(1,l))),h4=h2*6.283,toss=(h3-.5)*2*(.06+.9*press)*full;
    let r=l>1e-6?spun(lean.map(v=>v/l),angle*ease):[0,0,0,1];r=mix(spun([0,1,2].map(e=>t1[e]*Math.cos(h4)+t2[e]*Math.sin(h4)),toss),r);r=mix(spun(nn,(h2-.5)*.8*press*full),r);r=mix(r,[q[s],q[s+1],q[s+2],q[s+3]]);const g=1/hyp(...r);for(let e=0;e<4;e++)q[s+e]=r[e]*g
   }
   const rise=(h1-.5)*.045*full*Math.min(1,press*4);for(let e=0;e<3;e++)at[i+e]+=w[e]*ease+nn[e]*rise;
   // Чем теснее стало, тем меньше осколков уцелело. У каждого своя прочность.
   load[c]+=press*smooth(.05,.5,u)*(.55+.7*near)*ease;if(!gone[c]&&load[c]>.17+.95*hash(c*5.7+2)){gone[c]=1;lost?.push(c)}
   const Q=[q[s],q[s+1],q[s+2],q[s+3]];let m=0;
   for(let v=from[c];v<to[c];v++){
    const j=v*3,b=gone[c]?[0,0,0]:turn(Q,[R[j]-C[i],R[j+1]-C[i+1],R[j+2]-C[i+2]]);hot[v]=1;for(let e=0;e<3;e++)X[j+e]=at[i+e]+b[e];
    const A=X[j]-p[0],B=X[j+1]-p[1],G=X[j+2]-p[2];m=Math.max(m,f.need(A*ax[0]+B*ax[1]+G*ax[2],A*up[0]+B*up[1]+G*up[2],R[j+1])-A*d[0]-B*d[1]-G*d[2])}
   // В препятствие осколок не заходит.
   if(m>0){m=Math.min(m,.3);for(let e=0;e<3;e++)at[i+e]+=d[e]*m;for(let j=from[c]*3;j<to[c]*3;j+=3)for(let e=0;e<3;e++)X[j+e]+=d[e]*m}
  }
 }
}
const unit=a=>{const l=1/(hyp(...a)||1);return a.map(v=>v*l)},cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
// Повороты: вокруг оси на угол и два подряд, сперва b.
const spun=(a,t)=>{const s=Math.sin(t/2);return[a[0]*s,a[1]*s,a[2]*s,Math.cos(t/2)]},mix=([x,y,z,w],[a,b,c,d])=>[w*a+x*d+y*c-z*b,w*b+y*d+z*a-x*c,w*c+z*d+x*b-y*a,w*d-x*a-y*b-z*c];

// ---------- Что держится на листах ----------
// Привязка куска, который не лист. mode: 'bind' — гнётся вместе с ближайшим листом, 'rigid' — островки целиком,
// 'field' — по общей форме удара, 'still' — стоит на месте, 'shard' — углепластик, колется на куски. near — листы, за которые он держится, cut — до какого размера его дробить,
// under — листы, под краской которых он прячется, uvOf — место на картинке по точке, U — оно же готовым списком.
// room — салон, который видно и снаружи, и из-за руля: пока краска до него не дошла, он на своём месте. one — [середина, радиус]: весь кусок едет
// целиком, и куски с одинаковым one едут вместе: рамка номера, пластина и буквы на ней.
function* bond(M,{P,F,mode,near=null,cut=.12,uvOf=null,U=null,C=null,under=null,room=false,one=null}){
 const f=M.f,o={},b={mode};F=mode==='rigid'||mode==='still'?F:yield* refine(P,Array.from(F),cut,false,U||C,U?2:3);if(mode==='shard'){const q=cells(P,F);P=q.P;F=q.F;b.set=chunks(P,q.from,F,q.from.map(()=>0))}if(U)b.uv=U;if(C)b.color=C;if(uvOf){b.uv=[];for(let i=0;i<P.length;i+=3)b.uv.push(...uvOf(P[i],P[i+1],P[i+2]))}
 const n=b.n=P.length/3,R=b.R=Float32Array.from(P),mine=near?f.parts.filter(p=>near.includes(p.name)):f.parts;b.F=Uint32Array.from(F);
 if(mode==='bind'){
  const to=b.to=new Int32Array(n*3),k=b.k=new Float32Array(n*3),h=b.h=new Float32Array(n),e=b.e=new Float32Array(n*3),loose=[],lost=b.lost=new Uint8Array(n);b.src=new Set();
  const all=new Uint8Array(f.parts.length).fill(1),own=Uint8Array.from(f.parts,p=>mine.includes(p));
  const seek=(own,v,best)=>{const i=v*3,x=P[i],y=P[i+1],z=P[i+2];for(let e=-1;e<2;e++)for(let g=-1;g<2;g++)for(let r=-1;r<2;r++)for(const t of M.grid.get(cellAt(cell(x)+e,cell(y)+g,cell(z)+r))||[]){
    const a=f.tri[t*3]*3;if(!own[f.part[a/3]]||Math.abs(f.R[a]-x)>.12||Math.abs(f.R[a+1]-y)>.12||Math.abs(f.R[a+2]-z)>.12)continue;const b=f.tri[t*3+1]*3,c=f.tri[t*3+2]*3,l=near3(f.R,a,b,c,x,y,z,o);if(l<best-1e-9){best=l;to[i]=a;to[i+1]=b;to[i+2]=c;k[i]=1-o.v-o.w;k[i+1]=o.v;k[i+2]=o.w}}return best};
  for(let v=0;v<n;v++){if(!(v&31))yield;let d=seek(own,v,9e9);if(d>.0025&&near)d=seek(all,v,d);if(d>8){loose.push(v);lost[v]=1}else b.src.add(f.part[to[v*3]/3])}
  // Точки вдали от листов (середина стекла) берут сдвиг у ближайших привязанных.
  b.loose=[];for(const v of loose){yield;const i=v*3,l=[];for(let u=0;u<n;u++)if(!lost[u])l.push([hyp(P[u*3]-P[i],P[u*3+1]-P[i+1],P[u*3+2]-P[i+2]),u]);l.sort((a,b)=>a[0]-b[0]);const s=l.slice(0,14).map(([d,u])=>[u,1/(d*d+1e-4)]),w=s.reduce((a,b)=>a+b[1],0);b.loose.push([v,s.map(([u,a])=>[u,a/w])])}
  for(let v=0;v<n;v++){if(lost[v])continue;const i=v*3,s=[0,1,2].map(w=>k[i]*f.N[to[i]+w]+k[i+1]*f.N[to[i+1]+w]+k[i+2]*f.N[to[i+2]+w]),r=[0,1,2].map(w=>P[i+w]-k[i]*f.R[to[i]+w]-k[i+1]*f.R[to[i+1]+w]-k[i+2]*f.R[to[i+2]+w]);h[v]=dot(r,s)/(dot(s,s)||1);for(let w=0;w<3;w++)e[i+w]=r[w]-h[v]*s[w]}
 }else if(mode==='rigid'){
  // Островки: точки, склеенные по месту.
  const at=new Map(),up=Int32Array.from({length:n},(_,v)=>v),find=v=>{while(up[v]!==v)v=up[v]=up[up[v]];return v},sets=new Map();
  for(let v=0;v<n;v++){const k=[0,1,2].map(c=>Math.round(P[v*3+c]*400)).join();if(at.has(k))up[find(v)]=find(at.get(k));else at.set(k,v)}for(let q=0;q<F.length;q+=3){up[find(F[q])]=find(F[q+1]);up[find(F[q+1])]=find(F[q+2])}
  for(let v=0;v<n;v++)push(sets,one?0:find(v),v);b.bits=[];
  for(const l of sets.values()){yield;const a=[9,9,9],z=[-9,-9,-9];for(const v of l)for(let c=0;c<3;c++){a[c]=Math.min(a[c],P[v*3+c]);z[c]=Math.max(z[c],P[v*3+c])}
   const [c,r]=one||[a.map((v,i)=>(v+z[i])/2),hyp(...a.map((v,i)=>z[i]-v))/2],q=[];
   for(const p of mine)for(let v=p.base;v<p.base+p.n;v++){const d=hyp(f.R[v*3]-c[0],f.R[v*3+1]-c[1],f.R[v*3+2]-c[2]);if(d<r+.07)q.push([d,v])}q.sort((a,b)=>a[0]-b[0]);
   // Листов рядом нет: четыре точки вокруг, их двигает общее поле.
   const ids=q.length>5?q.slice(0,60).filter((_,i)=>i%2===0||q.length<30).map(e=>e[1]):null,Q=Float32Array.from(ids?ids.flatMap(v=>[f.R[v*3],f.R[v*3+1],f.R[v*3+2]]):[c[0]+.12,c[1],c[2],c[0]-.12,c[1],c[2],c[0],c[1]+.12,c[2],c[0],c[1],c[2]+.12,c[0],c[1],c[2]-.12]),m=Q.length/3,cq=[0,0,0];
   for(let i=0;i<m;i++)for(let e=0;e<3;e++)cq[e]+=Q[i*3+e]/m;b.bits.push({l,ids,Q,m,cq})}
 }else if(mode==='field'){const at=new Map();b.twin=Int32Array.from({length:n},(_,v)=>{const k=R[v*3]+','+R[v*3+1]+','+R[v*3+2],u=at.get(k);if(u===undefined)at.set(k,v);return u??v});b.own=Int32Array.from(at.values())}
 // Подкладка держится под краской: у каждой точки свой ближайший узел листа.
 if(under){b.under=[];b.room=room;const set=M.parts.filter(p=>under.includes(p.name)),own=M.parts.map(p=>under.includes(p.name));
  // Салон ищет краску дальше и по ячейкам, от ближних к дальним: точек в нём в десять раз больше.
  const shell=(x,y,z,r)=>{const out=[],X=cell(x),Y=cell(y),Z=cell(z);for(let a=-r;a<=r;a++)for(let b=-r;b<=r;b++)for(let c=-r;c<=r;c+=Math.max(Math.abs(a),Math.abs(b))===r?1:2*r){const l=M.grid.get(cellAt(X+a,Y+b,Z+c));if(l)out.push(...l)}return out};
  for(let v=0;v<n;v++){if(!(v&7))yield;let best=room?.12:.03,at=-1;const x=R[v*3],y=R[v*3+1],z=R[v*3+2],far=.17;
  if(room){for(let r=0;r<4&&best>(r*.12-.12)**2;r++)for(const t of shell(x,y,z,r))if(own[f.part[f.tri[t*3]]]){const u=f.tri[t*3]*3,a=f.R[u]-x,b=f.R[u+1]-y,c=f.R[u+2]-z,d=a*a+b*b+c*c;if(d<best){best=d;at=u}}}
  else for(const p of set){if(x<p.lo[0]-far||x>p.hi[0]+far||y<p.lo[1]-far||y>p.hi[1]+far||z<p.lo[2]-far||z>p.hi[2]+far)continue;for(let u=p.base*3;u<(p.base+p.n)*3;u+=3){const a=f.R[u]-x,b=f.R[u+1]-y,c=f.R[u+2]-z,d=a*a+b*b+c*c;if(d<best){best=d;at=u}}}
  const s=(x-f.R[at])*f.N[at]+(y-f.R[at+1])*f.N[at+1]+(z-f.R[at+2])*f.N[at+2];if(at>=0)b.under.push([v,at,room?Math.max(s,-.03):Math.min(s,-.015)])}}
 return b
}

// ---------- Удар ----------
const O={s:0,a:0,b:0,g:0,q:0,u:0,k:0};
// Связи, у которых подвижен хоть один конец: e — номер связи, i и j — её концы (место в X), len — длина, wa и wb — веса концов, sum — их сумма.
// Они лежат подряд, и короткие функции ниже проходят их десятки раз: в кадре удара это самая долгая работа. Порядок связей и действий
// менять нельзя: от них зависят последние знаки, а с ними и складки.
function active({id,from},w,W,length,on){
 let m=0,n=0;for(let p=1;p<from.length;p++)if(!on||on[p-1])n+=from[p]-from[p-1];
 const e=new Int32Array(n);for(let p=1;p<from.length;p++)if(!on||on[p-1])for(let q=from[p-1];q<from[p];q++)if(W[id[q*w]]+W[id[q*w+1]]>0)e[m++]=q;
 const i=new Int32Array(m),j=new Int32Array(m),len=new Float32Array(m),wa=new Float32Array(m),wb=new Float32Array(m),sum=new Float64Array(m);
 for(let q=0;q<m;q++){const k=e[q],a=id[k*w],b=id[k*w+1];i[q]=a*3;j[q]=b*3;len[q]=length[k];wa[q]=W[a];wb[q]=W[b];sum[q]=wa[q]+wb[q]}
 return{m,e,i,j,len,wa,wb,sum}
}
// Рёбра: лист почти не тянется.
function tighten(X,{m,i:I,j:J,len,wa,wb,sum}){
 for(let q=0;q<m;q++){const i=I[q],j=J[q],x=X[j]-X[i],y=X[j+1]-X[i+1],z=X[j+2]-X[i+2],l=Math.sqrt(x*x+y*y+z*z)+1e-9,d=len[q],k=(l-d)/l*(l>d?1:.85)/sum[q],s=k*wa[q],t=k*wb[q];
  X[i]+=x*s;X[i+1]+=y*s;X[i+2]+=z*s;X[j]-=x*t;X[j+1]-=y*t;X[j+2]-=z*t}
}
// Сгибы. Почти все они прямые, поэтому сперва грубая проверка без корня, чуть строже настоящей: .9983 и 1.04 против .999² и 1.02².
function flatten(X,{m,i:I,j:J,len,wa,wb,sum},flat,fold){
 for(let q=0;q<m;q++){const i=I[q],j=J[q],x=X[j]-X[i],y=X[j+1]-X[i+1],z=X[j+2]-X[i+2],r=x*x+y*y+z*z,d=len[q],g=d*d;if(r>g*.9983&&r<g*1.04)continue;
  const l=Math.sqrt(r)+1e-9,k=l/d;if(k>.999&&k<1.02)continue;
  const c=k<.5?.5:k<fold?.015:flat,n=(l-d*(k<.5?.5:1))/l*c/(sum[q]||1),s=n*wa[q],t=n*wb[q];
  X[i]+=x*s;X[i+1]+=y*s;X[i+2]+=z*s;X[j]-=x*t;X[j+1]-=y*t;X[j+2]-=z*t}
}
// Стыки панелей: top — с какой длины стык рвётся.
function stitch(X,{m,e,i:I,j:J,len,wa,wb,top},torn,tear){
 for(let q=0;q<m;q++){if(torn[e[q]])continue;const i=I[q],j=J[q],x=X[j]-X[i],y=X[j+1]-X[i+1],z=X[j+2]-X[i+2],l=Math.sqrt(x*x+y*y+z*z)+1e-9;if(tear&&l>top[q]){torn[e[q]]=1;continue}
  const n=(l-len[q])/l*.12,s=n*wa[q],t=n*wb[q];X[i]+=x*s;X[i+1]+=y*s;X[i+2]+=z*s;X[j]-=x*t;X[j+1]-=y*t;X[j+2]-=z*t}
}
// Каждая точка тянется туда, куда её ведёт удар.
function lead(X,free,H,act){for(let q=0;q<act.length;q++){const v=act[q],i=v*3,k=H[v];X[i]+=(free[i]-X[i])*k;X[i+1]+=(free[i+1]-X[i+1])*k;X[i+2]+=(free[i+2]-X[i+2])*k}}
// Металл не заходит в препятствие.
function clear(X,R,act,f){
 const {d,ax:A,up:U,p}=f;for(let q=0;q<act.length;q++){const i=act[q]*3,x=X[i]-p[0],y=X[i+1]-p[1],z=X[i+2]-p[2],m=f.need(x*A[0]+y*A[1]+z*A[2],x*U[0]+y*U[1]+z*U[2],R[i+1])-x*d[0]-y*d[1]-z*d[2];if(m>0){X[i]+=d[0]*m;X[i+1]+=d[1]*m;X[i+2]+=d[2]*m}}
}
// Лист не тянется и держит плоскость, пока не переломится. После излома сопротивления почти нет, поэтому сгиб остаётся острым.
function* solve(g,S,f,act,{iters,flat,fold}){
 const {E,B,K}=g,{X,W,H,free,torn,bl}=S,on=new Uint8Array(g.parts.length);for(let q=0;q<act.length;q++)on[g.part[act[q]]]=1;
 const ee=active(E,2,W,E.len,on),bb=active(B,4,W,bl,on),kk=active(K,2,W,K.len);
 const top=kk.top=new Float64Array(kk.m);for(let q=0;q<kk.m;q++)top[q]=kk.len[q]+.012+.03*hash(kk.i[q]/3);
 for(let it=0;it<iters;it++){
  tighten(X,ee);flatten(X,bb,flat,fold);stitch(X,kk,torn,it>4);if(H)lead(X,free,H,act);if(it%3===2||it===iters-1)clear(X,g.R,act,f);
  yield
 }
 // Металл запоминает новую форму.
 for(let q=0;q<bb.m;q++){const e=bb.e[q],a=bb.i[q],b=bb.j[q],x=X[b]-X[a],y=X[b+1]-X[a+1],z=X[b+2]-X[a+2];bl[e]=Math.min(B.len[e],Math.max(Math.sqrt(x*x+y*y+z*z),B.len[e]*.5))}
 return bb
}
// Мелкая сетка лежит на гранях крупной: on — положить точки fa в F вместе с их собственным сдвигом own, иначе записать в own, на сколько F от неё ушла.
function lay(F,fa,{to,k,h,e},X,N,own,on){
 for(let q=0;q<fa.length;q++){const v=fa[q],i=v*3,A=to[i]*3,B=to[i+1]*3,C=to[i+2]*3,a=k[i],b=k[i+1],c=k[i+2],l=h[v];
  const x=a*(X[A]+l*N[A])+b*(X[B]+l*N[B])+c*(X[C]+l*N[C])+e[i],y=a*(X[A+1]+l*N[A+1])+b*(X[B+1]+l*N[B+1])+c*(X[C+1]+l*N[C+1])+e[i+1],z=a*(X[A+2]+l*N[A+2])+b*(X[B+2]+l*N[B+2])+c*(X[C+2]+l*N[C+2])+e[i+2];
  if(on){F[i]=x+own[i];F[i+1]=y+own[i+1];F[i+2]=z+own[i+2]}else{own[i]=F[i]-x;own[i+1]=F[i+1]-y;own[i+2]=F[i+2]-z}}
}
// Крупные впадины: насколько узел крупной сетки ниже соседей.
function hollow({c:{n,N,tri,deg,face,turn}},X,C,now=N){
 for(let v=0;v<n;v++){let x=0,y=0,z=0,w=0;for(let q=deg[v];q<deg[v+1];q++){const k=turn[q],i=face[q]*3,a=tri[i+(k+1)%3]*3,d=tri[i+(k+2)%3]*3;x+=X[a]+X[d];y+=X[a+1]+X[d+1];z+=X[a+2]+X[d+2];w+=2}const i=v*3;C[v]=w?((x/w-X[i])*now[i]+(y/w-X[i+1])*now[i+1]+(z/w-X[i+2])*now[i+2])*8:0}
 return C
}
// Листы одной машины. X — где точки мелкой сетки сейчас, wear — где лист сложился, pit — насколько глубоко ушёл.
class Sheets{
 constructor(M){
  this.M=M;const mk=g=>({X:g.R.slice(),W:new Float32Array(g.n),H:null,free:null,torn:new Uint8Array(g.K.n),bl:g.B.len.slice()}),n=M.f.n;this.c=mk(M.c);this.f=mk(M.f);this.c.H=new Float32Array(M.c.n);this.c.free=M.c.R.slice();
  this.X=this.f.X;this.cn=M.c.N.slice();this.own=new Float32Array(n*3);this.wear=new Float32Array(n);this.pit=new Float32Array(n);this.wide=new Float32Array(n);this.fn=M.f.N.slice();
  // old — где точки стояли в прошлый раз, fresh — у каких из них с тех пор поменялось хоть что-нибудь: остальные показывать заново незачем.
  this.old=this.X.slice();this.fresh=new Uint8Array(n);this.beam=M.beam?.R.slice();
  // turn — сколько раз металл сдвигали, when — в который раз менялись точка или её нормаль: по ним отделка узнаёт, что ей догонять.
  this.turn=0;this.when=new Uint16Array(n)
 }
 // Чего препятствие коснётся первым: оттуда и считается глубина, поэтому повторный удар мнёт дальше. Бока круглого ствола отстоят назад.
 first(h){
  const {M:{i:id},f:G}=this,d=h.dir,p=h.p,lim=Math.min(h.r,.9),{ax,up,flat,narrow}=field(id,h,0);let s0=9;for(const F of this.beam?[G.X,this.beam]:[G.X])for(let q=0;q<F.length;q+=3){const x=F[q]-p[0],y=F[q+1]-p[1],z=F[q+2]-p[2],a=x*ax[0]+y*ax[1]+z*ax[2];if(a>=lim||a<=-lim)continue;const s=x*d[0]+y*d[1]+z*d[2]+(narrow?lim-Math.sqrt(lim*lim-a*a):0);if(s<s0&&s>-.6&&(!flat||Math.abs(x*up[0]+y*up[1]+z*up[2])<lim))s0=s}
  return s0>Math.min(1.2,h.from+(CARS[id].slack??9))?h.from:s0
 }
 // h — запись об ударе. Возвращает поле удара: им же сдвигается всё остальное. dirty — номера листов, которые изменились.
 *hit(h){
  const {i:id,c,f:g,bind}=this.M,S=this.c,G=this.f,d=h.dir,p=h.p,{X,W,H,free}=S,F=G.X;
  const f=field(id,h,this.first(h)),{ax,up,flat}=f,D=f.D,act=[],seed=h.seed*3.1,strain=Math.min(1,D/f.L*3),{sheets}=CARS[id],P=c.parts,hold=P.map(q=>sheets[q.name]?.hold??.03),tent=P.map(q=>sheets[q.name]?.tent??.08),wave=P.map(q=>sheets[q.name]?.wave??.35);if(this.beam)f.carry(this.beam,this.M.beam.ids,true,this.M.beam.hot);yield;
  for(let v=0;v<c.n;v++){W[v]=0;const q=v*3,k=c.part[v],x=X[q],y=X[q+1],z=X[q+2],u=f.at(x,y,z,O),ease=f.roof?smooth(.88,1.04,y/f.tall):1;if(u<-.35||ease<=0)continue;act.push(v);W[v]=ease; // под крышей двери стоят
   const t0=u>0?u:0,m=D*t0,nx=c.N[q],ny=c.N[q+1],nz=c.N[q+2],nd=nx*d[0]+ny*d[1]+nz*d[2],side=1-Math.min(1,Math.abs(nd)*1.15);let dx=d[0]*m,dy=d[1]*m,dz=d[2]*m;
   if(t0>0){
    // Горб: лишняя длина листа уходит наружу. Гармошка: то же короткими волнами у места удара.
    const a=1-Math.min(1,O.q),t=a>0?Math.min(1,O.g/a):1,ridge=t<.46?t/.46:(1-t)/.54,l=f.L*a,e=D*a,H0=.5*Math.sqrt(Math.max(0,l*l-(l-e)*(l-e))),w=((O.s/.24+.4*noise(x*3,y*3,z*3,3)+seed)%1+1)%1,saw=w<.5?w*4-1:3-w*4;
    const out=(tent[k]*H0*ridge+wave[k]*.035*strain*saw*smooth(0,.3,t0))*side+(hash(v+seed)-.42)*(f.door||flat?.01:.03)*strain*smooth(0,.4,t0),face=1-side;
    // Лист, который ударили плашмя, ломается косыми складками от места удара к краям.
    if(f.door&&face>.05){
     // Верхний край без опоры выгибается наружу по бокам ложбины.
     const m2=-.2*D*(O.q<1?smooth(.78,.92,y/f.tall)*(y<f.tall?1:0)*Math.min(1,O.q*3.2)*(1-O.q):0)*face;dx+=d[0]*m2;dy+=d[1]*m2;dz+=d[2]*m2;
     // Дверь стягивает к ложбине, щели у стоек расходятся. Край у замка срывает со стойки: внизу щель шире,
     // угол задирается вверх и наружу. Петли держат.
     if(DOOR.test(P[k].name)){const lock=O.a*ax[2]>0,low=1-smooth(.3,.95,y),far=Math.min(1,Math.abs(O.a)/.3),pull=-Math.sign(O.a)*far*(lock?Math.min(.17,.62*D)*(.4+.6*low):Math.min(.015,.05*D));dx+=ax[0]*pull;dz+=ax[2]*pull;if(lock){const lip=far*far*low*Math.min(.09,.32*D);dy+=lip;dx-=d[0]*lip*.7;dz-=d[2]*lip*.7}}
    }else if(face>.05){const j=((O.b/.5+Math.abs(O.a)*.9*(O.a<0?1:-1)+seed*.37)%1+1)%1,zig=j<.5?j*4-1:3-j*4,m2=(flat?.1:.32)*D*zig*4*t0*(1-t0)*face;dx+=d[0]*m2;dy+=d[1]*m2;dz+=d[2]*m2}
    dx+=(nx-d[0]*nd*side)*out;dy+=(ny-d[1]*nd*side)*out;dz+=(nz-d[2]*nd*side)*out
   }
   X[q]=free[q]=x+dx;X[q+1]=free[q+1]=y+dy;X[q+2]=free[q+2]=z+dz;H[v]=hold[k]+(1-hold[k])*(1-smooth(-.32,.1,u))*.5+.1*(u>0?O.k:0)
  }
  yield;yield* solve(c,S,f,act,{iters:56,flat:.85,fold:.92});
  // Мелкая сетка ложится на крупные грани, потом разглаживается между заломами и огибает препятствие.
  const N=normals(X,c.tri,this.cn),{to,k}=bind,{own,wear,fresh}=this,fa=[],w=G.W;
  for(let v=0;v<g.n;v++){const i=v*3,a=to[i],b=to[i+1],z=to[i+2];w[v]=0;if(!(W[a]||W[b]||W[z]))continue;w[v]=f.roof?Math.max(.02,smooth(.88,1.04,g.R[i+1]/f.tall)):1;fa.push(v);}
  for(let q=0;q<fa.length;q++)fresh[fa[q]]=1;lay(F,fa,bind,X,N,own,1);
  yield;const bb=yield* solve(g,G,f,fa,{iters:3,flat:.2,fold:.99}),R=g.R,sh={a:0,b:0};yield;
  // В глубокой ложбине меньше неба: чем ниже, тем темнее.
  if(f.lines.length){const top=Math.max(...f.lines.map(q=>Math.abs(q.h)));for(const v of fa){
   const i=v*3,o=((F[i]-R[i])*d[0]+(F[i+1]-R[i+1])*d[1]+(F[i+2]-R[i+2])*d[2])*1.5;if(o>this.pit[v])this.pit[v]=o;
   const nd=g.N[i]*d[0]+g.N[i+1]*d[1]+g.N[i+2]*d[2];if(nd>-.5||flat&&R[i+1]<1.1*f.tall)continue;const x=R[i]-p[0],y=R[i+1]-p[1],z=R[i+2]-p[2],a=x*ax[0]+y*ax[1]+z*ax[2],b=x*up[0]+y*up[1]+z*up[2];f.snap(a,b,flat?.023:.017,sh);const m=f.pleat(a+sh.a,b+sh.b);
   for(let q=0;q<3;q++)F[i+q]+=ax[q]*sh.a+up[q]*sh.b-d[q]*m;if((sh.a||sh.b)&&Math.abs(m)>top*.45)wear[v]=Math.max(wear[v],.55*Math.min(1,D*4))}}
  // Кромка крыши — жёсткий жёлоб: гнётся плавной дугой, без зубчиков.
  if(f.roof){const rim=fa.filter(v=>g.rim[v]&&g.side[v].length===2&&R[v*3+1]>.98*f.tall),was=new Float32Array(g.n*3);for(let it=0;it<14;it++){for(const v of rim){const i=v*3,a=g.side[v][0]*3,b=g.side[v][1]*3;for(let q=0;q<3;q++)was[i+q]=(F[a+q]-R[a+q]+F[b+q]-R[b+q])*.25+(F[i+q]-R[i+q])*.5}for(const v of rim){const i=v*3;for(let q=0;q<3;q++)F[i+q]=R[i+q]+was[i+q]}}}
  lay(F,fa,bind,X,N,own,0);
  yield;
  if(f.deck.length){const top=Math.max(...f.deck.map(q=>Math.abs(q.h)));for(const v of fa){const panel=g.parts[g.part[v]].panel;if(panel!==16&&panel!==13)continue;const i=v*3;if(g.N[i+1]<.6)continue;const x=R[i]-p[0],y=R[i+1]-p[1],z=R[i+2]-p[2],a=x*ax[0]+z*ax[2],b=x*d[0]+y*d[1]+z*d[2]-f.s0;f.snap(a,b,.017,sh,f.deck);const o=f.pleat(a+sh.a,b+sh.b,f.deck);
   const A=to[i]*3,B=to[i+1]*3,C=to[i+2]*3,ka=k[i],kb=k[i+1],kc=k[i+2],jy=ka*N[A+1]+kb*N[B+1]+kc*N[C+1],m=o*Math.max(0,1-Math.max(0,.35-jy)*4);F[i]+=ax[0]*sh.a+d[0]*sh.b+(ka*N[A]+kb*N[B]+kc*N[C])*m;F[i+2]+=ax[2]*sh.a+d[2]*sh.b+(ka*N[A+2]+kb*N[B+2]+kc*N[C+2])*m;F[i+1]+=jy*m;if((sh.a||sh.b)&&Math.abs(o)>top*.6)wear[v]=Math.max(wear[v],.45*Math.min(1,D*4))}}
  // Изломы: где лист сложился, там и краска трескается.
  const bi=g.B.id;for(let q=0;q<bb.m;q++){const e=bb.e[q],l=1-G.bl[e]/g.B.len[e];if(l>.02){const m=smooth(.02,.22,l),a=bi[e*4+2],b=bi[e*4+3];if(wear[a]<m){wear[a]=m;fresh[a]=1}if(wear[b]<m){wear[b]=m;fresh[b]=1}}}
  f.h=h;f.dirty=new Set(fa.map(v=>g.part[v]));return f
 }
 // Впадины и нормали после всех ударов кадра: общие для краски и для всего, что на ней держится.
 settle(){
  const {M,wide}=this,{c,f,bind,hollow0}=M,C=hollow(M,this.c.X,this.dip??=new Float32Array(c.n),this.cn);for(let v=0;v<c.n;v++)C[v]-=hollow0[v];
  const {k,to}=bind,{X,fresh}=this;for(let v=0;v<f.n;v++){const i=v*3,was=wide[v];wide[v]=k[i]*C[to[i]]+k[i+1]*C[to[i+1]]+k[i+2]*C[to[i+2]];if(wide[v]!==was)fresh[v]=1}
  const near=renew(X,f.tri,this.fn,shifted(X,this.old));this.old.set(X);this.turn++;for(let v=0;v<f.n;v++)if(near[v]){fresh[v]=1;this.when[v]=this.turn}
 }
}
// Листы из углепластика: те же места и нормали, но вместо складок — осколки.
class Shards extends Sheets{
 constructor(M){super(M);this.bits=new Pieces(M.shards,M.f.R)}
 *hit(h){
  const {i,f:{n,part}}=this.M,f=field(i,h,this.first(h)),hot=new Uint8Array(n),dirty=f.dirty=new Set();f.h=h;f.lost=[];yield;
  yield* this.bits.strike(f,h.seed*3.1,this.X,hot,this.wear,f.lost);for(let v=0;v<n;v++)if(hot[v]){this.fresh[v]=1;dirty.add(part[v])}return f
 }
 // Нормали точек поворачиваются вместе с осколком, раскрошенному они не нужны.
 settle(){
  const {when,fresh,fn,bits:{q,gone,set:{own}},M:{f:{n,N}}}=this;this.turn++;
  for(let v=0;v<n;v++){if(!fresh[v])continue;const c=own[v],i=v*3;when[v]=this.turn;if(gone[c])fn[i]=fn[i+1]=fn[i+2]=0;else rolled(q,c*4,N,i,fn,i)}
 }
}
const sheetsOn=M=>M.shards?new Shards(M):new Sheets(M);

// ---------- Сетка для показа ----------
// Углы без общих точек: сгиб круче 20° остаётся резким, плоские грани между сгибами — гладкими.
let FN=new Float32Array(0),FL=FN;
class Skin{
 // P, N, wear, cave — место, нормаль, износ краски и впадина каждого угла, по листам.
 constructor(S){this.S=S;const B=S.M.base,mk=(k,w)=>S.M.parts.map((p,q)=>B?B[k][q].slice():new Float32Array(p.m*3*w));this.P=mk('P',3);this.N=mk('N',3);this.wear=mk('wear',1);this.cave=mk('cave',1)}
 // Осколок не гнётся: нормали целого кузова поворачиваются вместе с ним.
 rigid(q){
  const {M:{f:{tri},parts,base,shards:{own}},X,wear,fresh,bits}=this.S,p=parts[q],P=this.P[q],N=this.N[q],W=this.wear[q],B=base.N[q];
  for(let c=0;c<p.m*3;c++){const v=tri[p.from*3+c];if(!fresh[v])continue;const k=c*3,r=v*3;P[k]=X[r];P[k+1]=X[r+1];P[k+2]=X[r+2];rolled(bits.q,own[v]*4,B,k,N,k);W[c]=wear[v]}
  fresh.fill(0,p.base,p.base+p.n)
 }
 // hurt — null, пока машина цела: тогда считаются все углы, иначе только те, у которых что-то поменялось.
 part(q,hurt){
  if(hurt&&this.S.bits)return this.rigid(q);
  const {M,X,wear,pit,wide,fresh}=this.S,{f:{tri,deg,face,turn,n,m}}=M,p=M.parts[q],{fix,flat0}=M,oP=this.P[q],oN=this.N[q],oW=this.wear[q],oC=this.cave[q],K=fix?.[q],flat=flat0?.[q],f0=p.from*3,cv=this.cv??=new Float32Array(n);if(FL.length<m){FN=new Float32Array(m*3);FL=new Float32Array(m)}
  for(let t=p.from;t<p.from+p.m;t++){const i=t*3;if(hurt&&!(fresh[tri[i]]|fresh[tri[i+1]]|fresh[tri[i+2]]))continue;const a=tri[i]*3,c=tri[i+1]*3,d=tri[i+2]*3,x=X[c]-X[a],y=X[c+1]-X[a+1],z=X[c+2]-X[a+2],u=X[d]-X[a],v=X[d+1]-X[a+1],w=X[d+2]-X[a+2],nx=y*w-z*v,ny=z*u-x*w,nz=x*v-y*u;FN[i]=nx;FN[i+1]=ny;FN[i+2]=nz;FL[t]=Math.sqrt(nx*nx+ny*ny+nz*nz)}
  // Впадины: где соседи выше точки, там темнее.
  for(let v=p.base;v<p.base+p.n;v++){if(hurt&&!fresh[v])continue;let x=0,y=0,z=0,nx=0,ny=0,nz=0,w=0;for(let q=deg[v];q<deg[v+1];q++){const c=turn[q],i=face[q]*3,a=tri[i+(c+1)%3]*3,d=tri[i+(c+2)%3]*3;x+=X[a]+X[d];y+=X[a+1]+X[d+1];z+=X[a+2]+X[d+2];w+=2;nx+=FN[i];ny+=FN[i+1];nz+=FN[i+2]}
   const i=v*3,l=1/(Math.sqrt(nx*nx+ny*ny+nz*nz)||1);cv[v]=(w?((x/w-X[i])*nx+(y/w-X[i+1])*ny+(z/w-X[i+2])*nz)*l*55:0)+(hurt?wide[v]+pit[v]:0)}
  for(let c=0;c<p.m*3;c++){const q=f0+c,v=tri[q];if(hurt&&!fresh[v])continue;const t=q/3|0,i=t*3,fx=FN[i],fy=FN[i+1],fz=FN[i+2],fl=FL[t]*.94;let x=0,y=0,z=0;
   for(let e=deg[v];e<deg[v+1];e++){const u=face[e],j=u*3;if(fx*FN[j]+fy*FN[j+1]+fz*FN[j+2]>=fl*FL[u]){x+=FN[j];y+=FN[j+1];z+=FN[j+2]}}
   const l=1/(Math.sqrt(x*x+y*y+z*z)||1),k=c*3,r=v*3;oN[k]=x*l;oN[k+1]=y*l;oN[k+2]=z*l;if(K&&wear[v]<.33){const m=1-wear[v]*3;oN[k]+=K[k]*m;oN[k+1]+=K[k+1]*m;oN[k+2]+=K[k+2]*m}
   oP[k]=X[r];oP[k+1]=X[r+1];oP[k+2]=X[r+2];oW[c]=wear[v];oC[c]=cv[v]-(flat?flat[c]:0)}
  if(hurt)fresh.fill(0,p.base,p.base+p.n)
 }
}

// Поворот облака точек: из Q (целое) в P (сейчас). q — кватернион, уточняется несколькими шагами.
function spin(Q,P,n,cq,cp){
 const m=[0,0,0,0,0,0,0,0,0],q=[0,0,0,1];for(let i=0;i<n;i++)for(let r=0;r<3;r++)for(let c=0;c<3;c++)m[c*3+r]+=(P[i*3+r]-cp[r])*(Q[i*3+c]-cq[c]);
 for(let k=0;k<16;k++){const w=[0,0,0];let s=1e-9;for(let c=0;c<3;c++){const e=[0,0,0];e[c]=1;const [a,b,g]=turn(q,e),x=m[c*3],y=m[c*3+1],z=m[c*3+2];w[0]+=b*z-g*y;w[1]+=g*x-a*z;w[2]+=a*y-b*x;s+=a*x+b*y+g*z}
  const l=hyp(...w)/Math.abs(s);if(l<1e-5)break;const h=Math.sin(l/2)/(l*Math.abs(s)),[x,y,z]=w.map(v=>v*h),W=Math.cos(l/2),[a,b,c,d]=q;
  q[0]=W*a+x*d+y*c-z*b;q[1]=W*b+y*d+z*a-x*c;q[2]=W*c+z*d+x*b-y*a;q[3]=W*d-x*a-y*b-z*c;const e=1/Math.sqrt(q[0]**2+q[1]**2+q[2]**2+q[3]**2);for(let i=0;i<4;i++)q[i]*=e}
 return q
}
// Поворот точки прямо в массивах: от A с места i в O с места o, поворот — в Q с места s. Без новых списков: точек десятки тысяч.
function rolled(Q,s,A,i,O,o){const x=Q[s],y=Q[s+1],z=Q[s+2],w=Q[s+3],a=A[i],b=A[i+1],c=A[i+2],u=2*(y*c-z*b),v=2*(z*a-x*c),t=2*(x*b-y*a);O[o]=a+w*u+y*t-z*v;O[o+1]=b+w*v+z*u-x*t;O[o+2]=c+w*t+x*v-y*u}
const turn=([x,y,z,w],[a,b,c])=>{const u=2*(y*c-z*b),v=2*(z*a-x*c),t=2*(x*b-y*a);return[a+w*u+y*t-z*v,b+w*v+z*u-x*t,c+w*t+x*v-y*u]};
// Ставит точки привязанного куска на листы: F и N — точки листов и нормали. when и seen — только те, чей лист менялся после раза seen.
function hang({n,to,k,h,e,lost,loose,R},X,F,N,when=null,seen=0){
 for(let v=0;v<n;v++){if(lost[v])continue;const i=v*3,a=to[i],b=to[i+1],c=to[i+2];if(when&&when[a/3]<=seen&&when[b/3]<=seen&&when[c/3]<=seen)continue;
  const p=k[i],q=k[i+1],r=k[i+2],l=h[v];X[i]=p*(F[a]+l*N[a])+q*(F[b]+l*N[b])+r*(F[c]+l*N[c])+e[i];X[i+1]=p*(F[a+1]+l*N[a+1])+q*(F[b+1]+l*N[b+1])+r*(F[c+1]+l*N[c+1])+e[i+1];X[i+2]=p*(F[a+2]+l*N[a+2])+q*(F[b+2]+l*N[b+2])+r*(F[c+2]+l*N[c+2])+e[i+2]}
 for(const [v,s] of loose){let x=0,y=0,z=0;for(const [u,w] of s){x+=(X[u*3]-R[u*3])*w;y+=(X[u*3+1]-R[u*3+1])*w;z+=(X[u*3+2]-R[u*3+2])*w}X[v*3]=R[v*3]+x;X[v*3+1]=R[v*3+1]+y;X[v*3+2]=R[v*3+2]+z}
}
// Кусок отделки одной машины. X — где его точки, N — нормали.
class Tail{
 constructor(S,b){this.S=S;this.b=b;this.X=b.R.slice();this.free=b.mode==='field'&&b.under?b.R.slice():this.X;this.N=normals(b.R,b.F,new Float32Array(b.n*3));this.at=this.seen=0;
  // laid — привязанный кусок на целых листах: от своего настоящего места он отличается последним знаком.
  if(b.mode==='bind'&&!b.laid){const {R,N}=S.M.f,X=b.R.slice();hang(b,X,R,N);b.laid={X,N:normals(X,b.F,new Float32Array(b.n*3))}}
  if(b.bits)this.P=b.bits.map(q=>q.Q.slice());if(b.set)this.bits=new Pieces(b.set,b.R)}
 // fields — поля всех ударов списка, кусок помнит, сколько из них уже учёл. Возвращает, сдвинулся ли он.
 update(fields){
  const {S,b,X}=this,F=S.X,from=this.at,news=fields.slice(from);this.at=fields.length;if(!news.length||b.mode==='still')return false;let any=false,hot=null,old=b.mode==='field'&&(!b.under||b.room)||b.set?null:X.slice();
  if(b.mode==='field'){
   const Y=this.free,{twin,own}=b;hot=new Uint8Array(b.n);for(const f of news)any=f.carry(Y,own,!b.under,hot)||any;if(any)for(let v=0;v<b.n;v++){const j=twin[v];if(v!==j&&hot[j]){hot[v]=1;for(let e=0;e<3;e++)Y[v*3+e]=Y[j*3+e]}}
   if(!any&&!b.under)return false;
   // Салон большой: пересчитываются только точки, которые задел удар или над которыми сдвинулась краска.
   if(b.room){const since=this.seen,near=b.under.filter(([v,j])=>hot[v]||S.when[j/3]>since);this.seen=S.turn;if(!any&&!near.length)return false;for(const [v] of near)hot[v]=1;for(let v=0,i=0;v<b.n;v++,i+=3)if(hot[v]){X[i]=Y[i];X[i+1]=Y[i+1];X[i+2]=Y[i+2]}this.duck(near)}
   else if(b.under){X.set(Y);this.duck(b.under)}
  }else if(b.set){
   hot=new Uint8Array(b.n);for(const f of news)finish(this.bits.strike(f,f.h.seed*3.1+1,X,hot));if(!hot.includes(1))return false
  }else if(b.mode==='bind'){
   if(!news.some(f=>[...b.src].some(p=>f.dirty.has(p))))return false;
   if(!this.seen){X.set(b.laid.X);this.N.set(b.laid.N)}old=X.slice();hang(b,X,F,S.fn,S.when,this.seen);this.seen=S.turn
  }else{
   for(const [n,{l,ids,Q,m,cq}] of b.bits.entries()){const P=this.P[n];let moved=false;
    for(let i=0;i<m;i++){const q=i*3;if(ids){const v=ids[i]*3;if(Math.abs(P[q]-F[v])+Math.abs(P[q+1]-F[v+1])+Math.abs(P[q+2]-F[v+2])>1e-4)moved=true;P[q]=F[v];P[q+1]=F[v+1];P[q+2]=F[v+2]}else for(const f of news){const u=f.at(P[q],P[q+1],P[q+2],O);if(u>0){moved=true;const m=f.D*u;P[q]+=f.d[0]*m;P[q+1]+=f.d[1]*m;P[q+2]+=f.d[2]*m}}}
    if(!moved)continue;any=true;const cp=[0,0,0];for(let i=0;i<m;i++)for(let e=0;e<3;e++)cp[e]+=P[i*3+e]/m;const q=spin(Q,P,m,cq,cp);for(const u of l){const v=turn(q,[b.R[u*3]-cq[0],b.R[u*3+1]-cq[1],b.R[u*3+2]-cq[2]]);for(let e=0;e<3;e++)X[u*3+e]=v[e]+cp[e]}}
   if(!any)return false
  }
  renew(X,b.F,this.N,old?shifted(X,old):hot);return true
 }
 // На остром заломе лист вывернут, и его нормаль смотрит внутрь: там берётся нормаль целого кузова.
 duck(under){const F=this.S.X,N1=this.S.fn,N0=this.S.M.f.N,X=this.X;for(const [v,j,m] of under){const i=v*3,N=N1[j]*N0[j]+N1[j+1]*N0[j+1]+N1[j+2]*N0[j+2]<.3?N0:N1,d=(X[i]-F[j])*N[j]+(X[i+1]-F[j+1])*N[j+1]+(X[i+2]-F[j+2])*N[j+2]-m;if(d>.004&&d<.6){X[i]-=N[j]*d;X[i+1]-=N[j+1]*d;X[i+2]-=N[j+2]*d}}}
 reset(){const {b,P}=this;this.at=this.seen=0;this.X.set(b.R);this.free.set(b.R);this.bits?.reset();normals(this.X,b.F,this.N);if(P)b.bits.forEach((q,i)=>P[i].set(q.Q))}
}

// ---------- Металл одной машины ----------
// Всё, что получилось из её списка ударов: листы, краска, отделка. Ничего не рисует.
class Metal{
 constructor(M){this.M=M;this.S=sheetsOn(M);this.K=new Skin(this.S);this.scar=M.parts.map(p=>new Float32Array(p.m*9));this.tails=new Map();this.fields=[];this.done=[]}
 // Удары hits один за другим. Возвращает номера листов, которые изменились, и листы, где появились следы: {dirty, marked}.
 *hit(hits){
  const dirty=new Set(),marked=new Set();
  for(const h of hits){const f=h.depth?yield* this.S.hit(h):null;if(f){this.fields.push(f);for(const p of f.dirty)dirty.add(p)}yield;this.scars(h,f,marked);this.done.push(h);yield}
  if(dirty.size){this.S.settle();yield;for(const p of dirty){this.K.part(p,true);yield}}
  return{dirty,marked}
 }
 // Следы на краске вокруг места удара: x — касание, y — снег, z — грязь и кора.
 scars(h,f,marked){
  const {p,dir:d,kind,depth}=h,snowy=kind==='snow'||kind==='ground',narrow=kind==='tree'||kind==='post',l=hyp(d[0],d[2]),ax=l>.3?[-d[2]/l,0,d[0]/l]:null,r=narrow?h.r*1.15:snowy?Math.abs(d[1])<.6?Math.max(1.3,h.r):Math.max(.5,h.r):Math.min(h.r,1.1),far=r*1.5+.5;
  const low=.16+depth*.5,mark=(R,A)=>{let any=false;for(let i=0;i<R.length;i+=3){const x=R[i]-p[0],y=R[i+1]-p[1],z=R[i+2]-p[2],s=x*d[0]+y*d[1]+z*d[2];if(s>.5||s<-.5||s>=low)continue;const l=snowy?Math.sqrt(x*x+y*y+z*z)-Math.max(0,s):ax?Math.abs(x*ax[0]+z*ax[2]):Math.abs(x);if(l>r*1.5)continue;
   const c=(1-smooth(r*.75,r*1.5,l))*(1-smooth(.05,low,s));if(c<.02)continue;any=true;A[i]=Math.min(1,A[i]+c*(narrow?.95:.7)*(depth?1:.75));A[i+1]=Math.min(1,A[i+1]+c*(snowy?.95:.28));if(kind==='tree')A[i+2]=Math.min(1,A[i+2]+c*.75)}return any};
  // Дальше листов, которые помялись, препятствие краски не касалось.
  this.M.parts.forEach((q,k)=>{if(f&&!snowy&&!f.dirty.has(k)||q.lo.some((v,e)=>p[e]<v-far&&(e!==1||snowy))||q.hi.some((v,e)=>p[e]>v+far&&(e!==1||snowy)))return;if(mark(q.rest,this.scar[k]))marked.add(k)});
  for(const [k,t] of this.tails)if(t.scar&&mark(t.b.R,t.scar))marked.add(k)
 }
 // Кусок отделки. painted — на нём тоже видны следы.
 tail(key,b,painted){
  let t=this.tails.get(key);if(!t){this.tails.set(key,t=new Tail(this.S,b));if(painted)t.scar=new Float32Array(b.n*3)}return t
 }
 // Кузов снова цел.
 reset(){
  this.S=sheetsOn(this.M);this.K=new Skin(this.S);this.fields=[];this.done=[];for(const a of this.scar)a.fill(0);for(const t of this.tails.values()){t.S=this.S;t.reset();t.scar?.fill(0)}
 }
}
const finish=g=>{let r;do r=g.next();while(!r.done);return r.value};
// ---------- Краска: заломы, сколы, царапины, снег ----------
const T=globalThis.THREE,GLSL=`
float cH(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float cN(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(cH(i),cH(i+vec3(1,0,0)),f.x),mix(cH(i+vec3(0,1,0)),cH(i+vec3(1,1,0)),f.x),f.y),mix(mix(cH(i+vec3(0,0,1)),cH(i+vec3(1,0,1)),f.x),mix(cH(i+vec3(0,1,1)),cH(i+vec3(1,1,1)),f.x),f.y),f.z);}
`;
// wear — смят и содран, cave — впадина, rest и restN — место и нормаль на целом кузове, scar: x касание, y снег, z грязь.
function worn(src){
 const m=src.clone();m.side=T.DoubleSide;
 m.onBeforeCompile=q=>{
  q.vertexShader=q.vertexShader.replace('#include <common>','#include <common>\nattribute float wear,cave;attribute vec3 rest,scar,restN;varying float vWear,vCave;varying vec3 vRest,vScar,vRN;').replace('#include <begin_vertex>','#include <begin_vertex>\nvWear=wear;vCave=cave;vRest=rest;vScar=scar;vRN=normalMatrix*restN;');
  q.fragmentShader='uniform mat3 normalMatrix;\n'+q.fragmentShader.replace('#include <common>','#include <common>\nvarying float vWear,vCave;varying vec3 vRest,vScar,vRN;float cBare,cPrim,cSnow,cAO,cBent;'+GLSL)
  .replace('#include <color_fragment>',`#include <color_fragment>
   {
    vec3 rn=normalize(cross(dFdx(vRest),dFdy(vRest))+1e-9);vec3 an=abs(rn);
    float n1=cN(vRest*vec3(31.)),n2=cN(vRest*vec3(83.)+7.),n3=cN(vRest*vec3(260.)),n=n1*.5+n2*.33+n3*.17;
    // Выступы ободраны сильнее, глубина почти цела.
    float hit=clamp(vScar.x,0.,1.),top=clamp(.55-vCave*1.6,0.,1.),low=cN(vRest*vec3(7.)+2.)*.6+cN(vRest*vec3(19.)+5.)*.4,m=hit*smoothstep(.22,.55,low*.75+top*.3)*(.55+.75*top);
    // Царапины идут вдоль движения и гуляют: у каждой своя ширина, длина и сила.
    vec3 wp=vRest+.012*(vec3(cN(vRest*5.),cN(vRest*5.+9.),cN(vRest*5.+17.))-.5)+.003*(n1-.5);
    vec3 dA=an.z>.6?vec3(.05,1.,.3):vec3(1.,1.,.022);
    float s1=cN(wp*dA*95.),s2=cN(wp*dA*vec3(260.,260.,330.)+3.),s3=cN(wp*dA*vec3(620.,620.,500.)+11.),run=cN(wp*(an.z>.6?vec3(9.,70.,20.):vec3(70.,70.,9.))+21.);
    float gouge=smoothstep(.81,.90,s1+.12*(m-.5)+.06*(run-.5))*smoothstep(.42,.75,m*(.4+.9*low)+.5*(run-.5)),hair=max(smoothstep(.70,.86,s2)*smoothstep(.25,.7,m*.8+run*.35),smoothstep(.66,.9,s3)*.7*smoothstep(.2,.6,m));
    // Сколы: рваные пятна на изломах и на ободранных выступах.
    float e=clamp(vWear*(.38+.5*low)+m*.34,0.,1.)+n*.62,chip=smoothstep(.86,.895,e),core=smoothstep(.895,.925,e);
    cPrim=max(chip,max(gouge,hair*.55*(.4+.6*n1)));cBare=max(core,gouge*smoothstep(.5,.75,run)*.85);
    vec3 prim=vec3(.30,.305,.315),steel=mix(vec3(.42,.42,.43),vec3(.74,.74,.76),smoothstep(.3,.7,n2));
    diffuseColor.rgb=mix(diffuseColor.rgb,prim,cPrim);diffuseColor.rgb=mix(diffuseColor.rgb,steel,cBare);
    // Кора и грязь: втёртые пятна, а не полосы.
    vec3 bp=wp*(an.z>.6?vec3(9.,30.,14.):vec3(30.,30.,9.));float grime=cN(bp+9.)*.5+cN(bp*3.1+4.)*.3+n3*.2,dirt=smoothstep(.0,.30,vScar.z*(.35+.65*low)*(.55+.6*top)-.56+grime*.62)*(.35+.65*n2);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.085,.065,.05),dirt*.85);
    cSnow=smoothstep(.62,.72,vScar.y*(.42+.5*low)+n1*.22+n2*.2-.02);
    cAO=1./(1.+max(vCave,0.)*2.1);cAO*=1.-.25*clamp(vWear,0.,1.);
    if(!gl_FrontFacing){cAO*=.42;cPrim=max(cPrim,.35);}
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.9,.96),cSnow);
   }`)
  .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.55,cPrim);roughnessFactor=mix(roughnessFactor,.27,cBare);roughnessFactor=mix(roughnessFactor,.95,cSnow);')
  .replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nmetalnessFactor=mix(metalnessFactor,.05,cPrim);metalnessFactor=mix(metalnessFactor,.72,cBare);metalnessFactor*=1.-cSnow;')
  // Мелкая рябь металла там, где он смят: отражение дробится, а сетка не растёт.
  .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
   cBent=0.;if(dot(vRN,vRN)>.01){vec3 rN=normalize(vRN)*faceDirection,dN=normal-rN;cBent=smoothstep(.06,.3,length(dN));normal=normalize(normal+dN*.85*smoothstep(1.3,.2,length(dN)));}
   {float w=clamp(vWear*.7+vScar.x*.5,0.,1.);if(w>.02){vec3 p=vRest*46.;float e=.35;float c=cN(p);vec3 g=vec3(cN(p+vec3(e,0,0))-c,cN(p+vec3(0,e,0))-c,cN(p+vec3(0,0,e))-c);vec3 p2=vRest*70.;float c2=cN(p2);g+=.5*vec3(cN(p2+vec3(e,0,0))-c2,cN(p2+vec3(0,e,0))-c2,cN(p2+vec3(0,0,e))-c2);
    vec3 gv=normalMatrix*g;normal=normalize(normal-(gv-dot(gv,normal)*normal)*w*.22);}}`)
  .replace('#include <aomap_fragment>','#include <aomap_fragment>\nreflectedLight.indirectDiffuse*=cAO;reflectedLight.indirectSpecular*=mix(cAO*cAO,1.25,cBare);reflectedLight.directDiffuse*=mix(1.,cAO,.6);reflectedLight.directSpecular*=cAO*(1.-.75*cBent*(1.-cBare));{vec3 dd=reflectedLight.directDiffuse;float dl=dot(dd,vec3(.3,.59,.11));reflectedLight.directDiffuse=mix(dd,mix(dd,vec3(dl),.5)*.84,cBent*(1.-cSnow));}\n#ifdef USE_CLEARCOAT\nclearcoatSpecularIndirect*=cAO*(1.+.9*cBent)*(1.-max(cPrim,cSnow));clearcoatSpecularDirect*=1.-max(cPrim,cSnow);\n#endif')
 };
 m.customProgramCacheKey=()=>'dents-worn';return m
}
// Краска на углепластике. Складок нет: осколок плоский, по кромке и внутри идут трещины, лак отлетает чешуйками, под ним и с изнанки — плетение.
// edge — сколько метров до кромки осколка. Следы касания, снег и грязь те же, что на металле.
function cracked(src){
 const m=src.clone();m.side=T.DoubleSide;
 m.onBeforeCompile=q=>{
  q.vertexShader=q.vertexShader.replace('#include <common>','#include <common>\nattribute float wear,edge;attribute vec3 rest,scar;varying float vWear,vEdge;varying vec3 vRest,vScar;').replace('#include <begin_vertex>','#include <begin_vertex>\nvWear=wear;vEdge=edge;vRest=rest;vScar=scar;');
  q.fragmentShader=q.fragmentShader.replace('#include <common>','#include <common>\nvarying float vWear,vEdge;varying vec3 vRest,vScar;float cBare,cSnow,cWeave;'+GLSL+`
// Сеть трещин: сколько метров до ближайшей. k — ячеек на метр.
float cV(vec3 x,float k){x*=k;vec3 i=floor(x),f=fract(x);float a=9.,b=9.;
 for(int z=-1;z<2;z++)for(int y=-1;y<2;y++)for(int w=-1;w<2;w++){vec3 g=vec3(w,y,z),c=i+g;float d=length(g+vec3(cH(c),cH(c+31.),cH(c+57.))-f);if(d<a){b=a;a=d;}else b=min(b,d);}
 return (b-a)*.5/k;}`)
  .replace('#include <color_fragment>',`#include <color_fragment>
   {
    vec3 rn=normalize(cross(dFdx(vRest),dFdy(vRest))+1e-9),an=abs(rn);
    float n1=cN(vRest*31.),n2=cN(vRest*83.+7.),n3=cN(vRest*260.),n=n1*.5+n2*.33+n3*.17,w=clamp(vWear,0.,1.),px=length(fwidth(vRest));
    float low=cN(vRest*7.+2.)*.6+cN(vRest*19.+5.)*.4,hit=clamp(vScar.x,0.,1.)*smoothstep(.25,.6,low);
    // Кромка осколка рваная: торчат пряди волокна.
    float bite=smoothstep(.35,.8,w)*(.001+.013*smoothstep(.35,.8,n1*.55+n2*.45)),rim=vEdge-bite;if(w>.02&&rim<0.)discard;
    float line=9.;if(w>.03){line=rim+.05*(1.-smoothstep(.04,.2,w));float deep=w*1.25-low*.8;if(deep>.05)line=min(line,cV(vRest+.006*n1,17.)+.03*(1.-smoothstep(.05,.3,deep)));}
    // Лак держится крепко, поэтому отлетает вдоль трещин и там, где ободрано.
    float flake=smoothstep(.57,.6,n*.62+.34*w*(1.-smoothstep(0.,.022,line))+hit*.3+.1*w);
    vec3 dA=an.z>.6?vec3(.05,1.,.3):vec3(1.,1.,.022);float s1=cN(vRest*dA*95.),s2=cN(vRest*dA*300.+3.),run=cN(vRest*(an.z>.6?vec3(9.,70.,20.):vec3(70.,70.,9.))+21.);
    float gouge=smoothstep(.72,.84,s1+.3*(hit-.5)+.1*(run-.5))*hit,hair=smoothstep(.62,.82,s2)*smoothstep(.15,.7,hit*.8+run*.25*hit);
    // Плетение: нити через две, вдоль и поперёк. Издали оно сливается в ровный тёмный цвет.
    vec2 uv=(an.z>.6?vRest.xy:an.x>.6?vRest.zy:vRest.xz)*170.,cell=fract(uv)-.5;float warp=step(1.5,mod(floor(uv.x)+floor(uv.y),4.)),fine=1.-smoothstep(.35,1.1,max(length(dFdx(uv)),length(dFdy(uv))));
    float tone=mix(.05,mix(.026,.1,warp)*(1.15-1.1*pow(abs(warp>.5?cell.x:cell.y)*2.,2.)*.6),fine);vec3 weave=vec3(tone*.94,tone,tone*1.1);
    cWeave=max(flake,gouge);if(!gl_FrontFacing){cWeave=1.;weave*=.55;}
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.36,.37,.38),hair*.5);diffuseColor.rgb=mix(diffuseColor.rgb,weave,cWeave);
    // Свежий излом светлее: смола и обломанные волокна.
    float fresh=smoothstep(.45,.75,w)*(1.-smoothstep(.0015,.0045+px,rim))*step(.35,n3);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.21,.215,.22),fresh);cWeave=max(cWeave,fresh);
    float crack=w>.03?1.-smoothstep(.0007,.0007+max(.0008,px),line):0.;diffuseColor.rgb*=1.-.94*crack;cWeave=max(cWeave,crack);
    vec3 bp=vRest*(an.z>.6?vec3(9.,30.,14.):vec3(30.,30.,9.));float grime=cN(bp+9.)*.5+cN(bp*3.1+4.)*.3+n3*.2,dirt=smoothstep(.0,.30,vScar.z*(.35+.65*low)*.95-.56+grime*.62)*(.35+.65*n2);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.085,.065,.05),dirt*.85);
    cSnow=smoothstep(.62,.72,vScar.y*(.42+.5*low)+n1*.22+n2*.2-.02);cBare=max(cWeave,dirt);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.9,.96),cSnow);
   }`)
  .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.46,cBare);roughnessFactor=mix(roughnessFactor,.95,cSnow);')
  .replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nmetalnessFactor=mix(metalnessFactor,.08,cBare);metalnessFactor*=1.-cSnow;')
  .replace('#include <aomap_fragment>','#include <aomap_fragment>\n{float q=gl_FrontFacing?1.:.4;reflectedLight.indirectDiffuse*=q;reflectedLight.indirectSpecular*=q;}\n#ifdef USE_CLEARCOAT\nclearcoatSpecularIndirect*=1.-max(cBare,cSnow);clearcoatSpecularDirect*=1.-max(cBare,cSnow);\n#endif')
 };
 m.customProgramCacheKey=()=>'dents-carbon';return m
}
// Подкладка и нутро рисуются на d метров дальше, чем лежат: тогда они не вылезают сквозь мятую краску.
// dirt — в масле и дорожной грязи: так выглядит то, что открылось под капотом.
function behind(src,d,dirt){
 const m=src.clone(),old=src.onBeforeCompile;if(dirt&&m.color){const c={};m.color.getHSL(c);m.color.setHSL(c.h,c.s*.55,c.l*.32).lerp(new T.Color(0x14161a),.3);if('roughness' in m)m.roughness=Math.max(.72,m.roughness);if('envMapIntensity' in m)m.envMapIntensity*=.5}
 m.onBeforeCompile=(q,r)=>{old?.call(src,q,r);q.vertexShader=q.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\n{vec4 far1=mvPosition;far1.xyz*=1.+'+d.toFixed(3)+'/max(.3,length(mvPosition.xyz));vec4 c1=projectionMatrix*far1;gl_Position.z=c1.z/c1.w*gl_Position.w;}');
  if(dirt){q.vertexShader='varying vec3 vDirt;\n'+q.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvDirt=position;');q.fragmentShader='varying vec3 vDirt;\n'+GLSL+q.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n{float g=cN(vDirt*7.)*.5+cN(vDirt*23.)*.3+cN(vDirt*90.)*.2;diffuseColor.rgb=mix(diffuseColor.rgb*(.55+.9*g),vec3(.035,.032,.03),smoothstep(.45,.75,g)*.6);}')}};
 m.customProgramCacheKey=()=>'dents-behind'+d+(dirt?'d':'')+(src.customProgramCacheKey?.()||'');return m
}

// ---------- Машина на экране ----------
// models — заготовки моделей, metals — металл каждой побитой машины: он переживает перекраску и новый обвес.
const models={},metals=new WeakMap(),looks=new Map();
function* model(i){const m=models[i]??={job:build(i,sourceOf(i))};while(!m.M){const r=m.job.next();if(r.done)m.M=r.value;else yield}return m.M}
// За что держатся части, которые игра собирает сама: бейки, спойлер, номера, салон, надписи на фургоне. Имя — userData.detail в sedanCar().
const PARTS={plateF:{panel:15,near:['15'],cut:.05},plateR:{panel:14,near:['14'],cut:.05},kitF:{panel:15,near:['15']},kitR:{panel:14,near:['14']},fins:{panel:14,near:['14'],mode:'rigid'},wing:{panel:13,near:['13'],mode:'rigid'},
 sillL:{panel:5,near:['5a','5b','0']},sillR:{panel:6,near:['6a','6b','0']},cabin:{panel:19,mode:'field',cut:.2,under:['0','3','4','5a','5b','6a','6b']},
 // Багажник под передней крышкой и стенки вокруг мотора: у машин с мотором сзади.
 trunk:{panel:-1,mode:'field',cut:.12,under:['16','15','1','2']},bay:{panel:-1,mode:'field',cut:.15,under:['13','14','3','4']},
 sign:{panel:0,mode:'field',cut:.14}};
const partOf=(m,top)=>{for(;m&&m!==top;m=m.parent)if(m.userData.detail)return m.userData.detail};
const keyOf=(name,P)=>{let h=P.length;for(const v of P)h=Math.imul(h,31)+Math.round(v*2e3)|0;return name+h};
const BALL=T&&new T.Sphere(new T.Vector3(0,.7,0),3.2),still=(a,w)=>new T.BufferAttribute(a,w),live=(a,w)=>{const b=still(a,w);b.setUsage(T.DynamicDrawUsage);return b};
// Удары для прогона: четыре стороны и крыша. Места — по габариту машины, иначе удар её не достанет.
const drills=i=>{const {hw,hl,off}=carImpact.bodies[i],{top}=carCrash.SHELL[i];return[[[.25,.5,off-hl],[0,0,1],18.3,'tree',.2,.45],[[-hw,.5,-.25],[1,0,0],13.1,'tree',.2,.3],[[.2,.5,off+hl],[0,0,-1],20.2,'wall',.9,.25],[[-.5,top-.04,-.1],[.287,-.958,0],9.1,'snow',.45,.2]].map(([p,dir,speed,kind,r,depth])=>({p,dir,speed,kind,r,depth,from:0,seed:7}))};
// flows — откуда и куда идёт каждый массив видеокарты, PRESS — сколько мнётся металл, когда удар обошёлся без записи, с.
const flows=new WeakMap(),PRESS=.08,keep=[],drilled=[];
const flowOf=a=>{let b=flows.get(a);if(!b)flows.set(a,b={from:new Float32Array(a.array.length),to:null,copy:null,up:false});return b};
// То, что сейчас на экране, становится началом пути. Массивы меняются местами, а не переписываются; новый в том же кадре заполнит flowing().
function lift(a){const b=flowOf(a);if(b.up)return;const A=a.array;a.array=b.from;b.from=A;b.up=true}
function blend(A,from,to,k){for(let i=0;i<A.length;i++)A[i]=from[i]+(to[i]-from[i])*k}
// Первый удар не должен ждать, пока браузер разгонит расчёт: в свободное время прогоняем его на черновике.
function* drill({metal:{M,tails}}){
 yield* carCrash.drill(M.i);const draft=new Metal(M),c=car(M.i),DRILL=drills(M.i);for(const h of DRILL){hit(c,{...h,panel:-1});yield}for(const [k,{b,scar}] of tails)draft.tail(k,b,scar);
 for(let n=0;n<2;n++){for(const h of DRILL){yield* draft.hit([h]);for(const t of draft.tails.values()){t.update(draft.fields);yield}}draft.reset();yield}
 const A=new Float32Array(6e3);for(let n=0;n<60;n++){blend(A,A,A,.5);if(!(n&7))yield}
}
let DOT=null;
class Look{
 // ready — копия собрана; linked — можно показывать; primed — все её шейдеры готовы, и салона, и крошки; busy — металл посчитан наполовину; quiet — удары из прошлого, показать сразу.
 // past — сколько ударов пришло из сохранения; veiled — они посчитаны, но на экране ещё целая машина, её подменит reveal().
 // rig — детали, стёкла и нутро, см. parts.js.
 constructor(auto,c,kit){Object.assign(this,{auto,c,kit,m:null,metal:null,ready:false,linked:false,primed:false,shown:false,busy:false,quiet:true,veiled:false,far:0,past:metals.has(c)?0:c.hits.length,warm:0,old:[],meshes:[],skin:[],tails:[],own:[],spill:[],flow:{on:false,list:new Set()}});const ball=CARS[c.i].ball;this.ball=ball?new T.Sphere(new T.Vector3(...ball),ball[3]):BALL;this.rig=new carParts.Rig(this);this.job=this.prepare()}
 *prepare(){
  this.own.push(this.paint=(SHELL[this.c.i].carbon?cracked:worn)(this.auto.paint));const M=yield* model(this.c.i);if(!metals.has(this.c))metals.set(this.c,new Metal(M));this.metal=metals.get(this.c);
  yield* this.dress(M);this.ready=true;if(this.metal.done.length){this.linked=true;this.show(true);if(this.metal.done.length===this.c.hits.length)this.rig.step(0,1,true)}
 }
 // Шейдеры собираются в фоне до двух секунд. Показать копию раньше — кадр встанет и будет их ждать.
 // Дольше всех собирается краска, форма кузова ей не нужна, поэтому она начинает первой.
 link(gpu,end){
  if(!this.ready){if(this.paint&&!this.begun){this.begun=true;gpu.start(new T.Mesh(DOT??=new T.BufferGeometry(),this.paint),true)}return}
  // Капот и то, что под ним, видно и из салона.
  const all=[...this.meshes,...this.rig.spare],cabin=m=>m.userData.panel===16||m.userData.panel===-1||m.userData.cabin;
  if(!this.queue){const seen=new Set();this.queue=all.filter(m=>{const id=m.material.id+(cabin(m)?'к':'');return !seen.has(id)&&seen.add(id)})}
  while(this.queue.length&&performance.now()<end){const m=this.queue.shift();gpu.start(m,cabin(m))}
  if(this.queue.length||!all.every(m=>gpu.ready(m.material)))return;this.primed=this.linked=true;if(this.rig.guts)for(const m of debris.models())m.visible=true
 }
 // Собирает копию машины из мятых сеток. Обычные части пока видны, копия ждёт первого удара.
 *dress(M){
  const {auto,metal,kit}=this,{body}=auto,root=this.root=new T.Group(),hood=this.hood=new T.Group(),skip=new Set(),ms={...auto.mats},extra=[],at=new T.Matrix4(),v=new T.Vector3();
  // Крышка мотора тоже открывается, если у машины есть своя ось для неё.
  const lid=this.lid=auto.lid?new T.Group():null;if(lid){lid.visible=false;lid.position.copy(auto.lid.position).negate()}
  // Подвижное антикрыло: копия ездит вместе с ним. Место оси берётся у опущенного.
  const wing=this.wing=auto.wing?.userData.rest?new T.Group():null;if(wing){wing.visible=false;wing.position.copy(auto.wing.userData.rest).negate()}
  // Место детали считается от кузова, а не через мир: там последние знаки зависят от того, где стоит машина, а от них — какое ребро
  // делить первым. Так сетка всегда одна и та же.
  // Крышка мотора может быть сейчас открыта, место её спойлера считается от закрытой.
  const within=(m,top)=>{at.identity();for(let o=m;o!==top;o=o.parent)at.premultiply(o===auto.lid?shut.makeTranslation(o.position.x,o.position.y,o.position.z):o.matrix)},shut=new T.Matrix4();
  root.visible=hood.visible=false;hood.position.copy(auto.hood.position).negate();
  for(const o of [auto.driver,auto.bay,kit,...auto.jacks||[],...auto.alive||[]])o?.traverse(m=>skip.add(m));
  body.updateWorldMatrix(true,true);
  body.traverse(m=>{if(!m.isMesh||skip.has(m))return;this.old.push(m);const part=partOf(m,body);if(part)extra.push([m,part]);else ms[m.name]??=m.material});
  const own=m=>{this.own.push(m);return m},{paint}=this,{K}=metal;
  for(const [q,p] of M.parts.entries()){
   const common=p.common??={rest:still(p.rest,3),...p.edge?{edge:still(p.edge,1)}:{restN:still(M.base.N[q],3)}},a=this.skin[q]={position:live(K.P[q].slice(),3),normal:live(K.N[q].slice(),3),wear:live(K.wear[q].slice(),1),cave:live(K.cave[q].slice(),1),scar:live(metal.scar[q],3)};
   this.mesh(a,common,null,paint,this.home(p.panel),p.panel,'paint',p.name);yield
  }
  const tail=(key,b,mat,panel,name)=>{
   const painted=mat===auto.paint,t=metal.tail(key,b,painted);t.update(metal.fields);const c=b.common??={index:still(b.F,1),uv:b.uv&&new T.Float32BufferAttribute(b.uv,2),color:b.color&&new T.Float32BufferAttribute(b.color,3)},a={position:live(t.X.slice(),3),normal:live(t.N.slice(),3)},common={};
   if(b.uv)common.uv=c.uv;if(b.color)common.color=c.color;if(painted){a.scar=live(t.scar,3);common.wear=common.cave=c.none??=still(new Float32Array(b.n),1);common.rest=c.rest??=still(b.R,3);if(M.shards)common.edge=c.none;else common.restN=c.restN??=still(normals(b.R,b.F,new Float32Array(b.n*3)),3)}
   this.tails.push({t,key,...a});this.mesh(a,common,c.index,painted?paint:mat,this.home(panel),panel,name,key)
  };
  for(const b of M.small){tail(b.key,b,auto.paint,b.panel,'paint');yield}
  for(const b of M.trim){tail(b.key,b,b.under?own(behind(ms[b.finish],.05)):ms[b.finish],b.panel,b.finish);yield}
  const points=(m,M4)=>{const a=m.geometry.attributes.position,P=[];for(let q=0;q<a.count;q++){v.fromBufferAttribute(a,q).applyMatrix4(M4);P.push(v.x,v.y,v.z)}return P},order=(m,P)=>m.geometry.index?Array.from(m.geometry.index.array):[...Array(P.length/3).keys()];
  function* bondOf(key,make){let b=M.bonds.get(key);if(!b)M.bonds.set(key,b=yield* bond(M,make()));return b}
  for(const [m,part] of extra){
   const o={...PARTS[part],...CARS[M.i].parts?.[part]};if(!o.mode&&!o.near)continue;within(m,body);
   // Картинка номера лежит на пластине 1×1, место на ней видно из её собственных осей.
   // Мелочи салона и багажника слиты в одну сетку, у каждой точки свой цвет.
   const P=points(m,at),dye=m.material.vertexColors&&m.geometry.attributes.color,flat=m.material.map&&!o.pane&&at.clone().invert(),b=yield* bondOf(keyOf(part+m.name,P),()=>({mode:'bind',cut:.08,...o,P,F:order(m,P),U:o.pane?Array.from(m.geometry.attributes.uv.array):null,C:dye&&Array.from(dye.array),uvOf:flat&&((x,y,z)=>{v.set(x,y,z).applyMatrix4(flat);return[v.x+.5,v.y+.5]})}));
   tail(keyOf(part+m.name,P),b,/^(cabin|trunk|bay)$/.test(part)&&!o.room&&!m.material.transparent?own(behind(m.material,.04)):m.material,o.panel,part);yield
  }
  // Мотор, радиатор и балки. То, что ближе к краям, гнётся по общей форме, середина стоит на месте.
  if(kit){
   // У McLaren начинка висит на самом кузове, у остальных стоит рядом с ним.
   const soft=new Map(),top=kit.parent===body?body:auto.root,low=top===body?0:auto.sit?.body??body.position.y,kits=[],tail1=carCrash.rearEngine(this.c.i)?1:1.8;kit.updateWorldMatrix(true,true);kit.traverse(m=>{if(m.isMesh)kits.push(m)});
   for(const m of kits){
    within(m,top);at.elements[13]-=low;const P=points(m,at),ix=order(m,P),sets=[[],[],[]];yield;
    for(let q=0;q<ix.length;q+=3){const a=P[ix[q]*3+2],b=P[ix[q+1]*3+2],c=P[ix[q+2]*3+2];sets[Math.min(a,b,c)<-1?0:Math.max(a,b,c)>tail1?1:2].push(ix[q],ix[q+1],ix[q+2])}
    if(!sets[0].length&&!sets[1].length)continue;this.old.push(m);if(!soft.has(m.material))soft.set(m.material,m.material.transparent?m.material:own(behind(m.material,.045,true)));
    for(const [j,F] of sets.entries()){if(!F.length)continue;const q=compact(P,F),key=keyOf('inner'+j,q.P);yield;tail(key,yield* bondOf(key,()=>({...q,mode:j>1?'still':'field',cut:.15})),soft.get(m.material),-1,'inner');yield}
   }
  }
  const shift=()=>({from:[0,0,0],to:[0,0,0],now:[0,0,0]});this.wheels=auto.wheels.map(({mount:o})=>({o,x:o.position.x,z:o.position.z,a:o.rotation.z,...shift()}));this.halos=auto.halos.map(o=>({o,p:o.position.clone(),...shift()}));
  // То, что живёт само: место считается от кузова, а сдвиг — в осях группы, где оно лежит. У салона с рулём слева она зеркальна.
  for(const o of auto.alive||[]){within(o.parent,body);this.halos.push({o,p:o.position.clone(),at:o.position.clone().applyMatrix4(at),flip:at.determinant()<0?-1:1,...shift()})}
  this.lean();this.ease(1);squeeze(this);yield* this.rig.dress(M,tail,bondOf);body.add(root);auto.hood.add(hood);if(lid)auto.lid.add(lid);if(wing)auto.wing.add(wing);keep[M.shards?1:0]??=this.own
 }
 // Где висят сетки панели: капот и крышка мотора открываются, антикрыло поднимается, остальное стоит на кузове.
 home(panel){return panel===16?this.hood:panel===13&&this.lid||panel===30&&this.wing||this.root}
 // a — свои массивы, common — общие для всех машин этой модели, key — имя куска в заготовке модели.
 mesh(a,common,index,mat,parent,panel,name,key){
  const g=new T.BufferGeometry();for(const [k,v] of [...Object.entries(a),...Object.entries(common)])g.setAttribute(k,v);if(index)g.setIndex(index);g.boundingSphere=this.ball;
  const m=new T.Mesh(g,mat);m.name=name;m.castShadow=!mat.transparent&&name!=='gap';if(mat.transparent)m.renderOrder=1;Object.assign(m.userData,{panel,key,common:Object.keys(common)});parent.add(m);this.meshes.push(m)
 }
 // До первого удара видна обычная машина.
 show(on){this.veiled=false;if(this.shown===on)return;this.shown=on;this.root.visible=this.hood.visible=on;if(this.lid)this.lid.visible=on;if(this.wing)this.wing.visible=on;for(const m of this.old)m.visible=!on}
 // Колесо у места сильного удара уходит вместе с кузовом и заваливается, свет фар едет за фарой.
 lean(){
  const {metal:{fields},c}=this;
  for(const w of this.wheels){
   const s=[0,0,0];for(const f of fields){const {p,dir,speed,depth}=f.h,lvl=speed*3.6>=60?4:speed*3.6>=40?3:0;if(!lvl)continue;const u=f.at(w.x,.45,w.z,O);if(u<=.05&&hyp(p[0]-w.x,p[2]-w.z)>.8)continue;const m=Math.min(.08,depth*Math.max(.12,u)*.5);s[0]+=dir[0]*m;s[1]+=dir[2]*m;s[2]+=(w.x<0?1:-1)*.05*(lvl-2)}
   w.from=[...w.now];w.to=s.map((v,i)=>i<2?clamp(v,-.14,.14):clamp(v,-.17,.17))
  }
  for(const q of this.halos){const p=(q.at||q.p).toArray();q.from=[...q.now];q.to=dented({i:c.i,hits:fields.map(f=>f.h)},p).map((v,i)=>v-p[i]);if(q.flip<0)q.to[0]*=-1}
 }
 ease(k){
  for(const w of [...this.wheels,...this.halos])for(let i=0;i<3;i++)w.now[i]=w.from[i]+(w.to[i]-w.from[i])*k;
  for(const {o,x,z,a,now} of this.wheels){o.position.x=x+now[0];o.position.z=z+now[1];o.rotation.z=a+now[2]}for(const {o,p,now} of this.halos)o.position.set(p.x+now[0],p.y+now[1],p.z+now[2])
 }
 // Новые удары из списка: сперва листы и краска, потом всё, что на них держится.
 *react(hits){
  this.busy=true;const {metal,flow}=this,n=metal.fields.length,{dirty,marked}=yield* metal.hit(hits),deep=metal.fields.length>n&&metal.fields.at(-1);
  // Новая форма известна сразу, а на экране точки идут к ней вместе с препятствием.
  if(deep&&!this.quiet){for(const a of flow.list)lift(a);Object.assign(flow,{on:true,t:0,k:0,was:-1,led:false,f:deep})}
  // Вмятина из прошлого появляется сразу целиком: пока не сошлось всё, видна прежняя машина.
  if(!this.quiet)this.show(true);for(const q of dirty)this.sheet(q);for(const a of this.skin.filter((_,q)=>marked.has(q)).concat(this.tails.filter(a=>marked.has(a.key))))a.scar.needsUpdate=true;
  if(deep){this.lean();if(!flow.on)this.ease(1);squeeze(this);yield;for(const a of this.tails){if(a.t.update(metal.fields)){this.pour(a.position,a.t.X,true);this.pour(a.normal,a.t.N,true)}yield}}
  // Новый удар ждать не даёт: он покажет машину сразу.
  this.veiled=!this.far&&this.quiet&&!this.shown&&this.past>0&&this.c.hits.length<=this.past;if(!this.veiled)this.show(true);
  if(this.quiet)this.rig.step(0,1,true);else if(deep?.lost?.length)this.spill.push(this.chips(deep));this.busy=this.quiet=false
 }
 // Раскрошенный углепластик: чёрные чешуйки, а несколько осколков покрупнее ложатся на снег вместе с краской. В кадре удара и без
 // того много работы, поэтому крошка вылетает двумя кадрами позже, а осколки — по одному за кадр.
 *chips({h:{dir,p,speed},lost}){
  const {M:{shards,f,parts,base},S,scar}=this.metal,{body}=this.auto,v=speed*.45,at=c=>[0,1,2].map(e=>S.bits.at[c*3+e]);yield;yield;body.updateWorldMatrix(true,false);
  const fly=c=>{const a=at(c),k=hash(c+p[2]);return{p:a,v:[-dir[0]*v+(a[0]-p[0])*2+(k-.5)*2,-dir[1]*v+1+k*1.5,-dir[2]*v],w:[k*9-4,hash(c+1)*9-4,hash(c+2)*9-4],voice:'carbon'}};
  for(const c of lost.slice(0,16))debris.shatter('carbon',fly(c),body.matrixWorld);
  const own=new Map(lost.map(c=>[c,[]]));for(let t=0;t<f.m;t++)own.get(shards.own[f.tri[t*3]])?.push(t);
  for(const [c,l] of [...own].sort((a,b)=>b[1].length-a[1].length).slice(0,3)){
   if(l.length<6)continue;yield;body.updateWorldMatrix(true,false);const n=l.length*3,A={position:3,normal:3,wear:1,scar:3,rest:3,edge:1},q=f.part[f.tri[l[0]*3]],P=parts[q],g=new T.BufferGeometry();for(const k in A)A[k]=new T.BufferAttribute(new Float32Array(n*A[k]),A[k]);
   const Q=[...S.bits.q.subarray(c*4,c*4+4)],C=at(c);l.forEach((t,i)=>{for(let w=0;w<3;w++){const r=((t-P.from)*3+w)*3,j=i*3+w,x=[0,1,2].map(e=>P.rest[r+e]);
    A.position.array.set(turn(Q,x.map((v,e)=>v-shards.C[c*3+e])).map((v,e)=>v+C[e]),j*3);A.normal.array.set(turn(Q,[0,1,2].map(e=>base.N[q][r+e])),j*3);A.rest.array.set(x,j*3);A.wear.array[j]=.85;A.edge.array[j]=P.edge[r/3];for(let e=0;e<3;e++)A.scar.array[j*3+e]=scar[q][r+e]}});
   for(const k in A)g.setAttribute(k,A[k]);g.setIndex([...Array(n).keys()]);debris.add({part:'shard',m:.3,event:fly(c),body:body.matrixWorld,meshes:[{geometry:g,material:this.paint,name:'paint',castShadow:true,renderOrder:0,matrix:body.matrixWorld.clone()}]});g.dispose()
  }
 }
 sheet(q){const {K}=this.metal,a=this.skin[q];this.pour(a.position,K.P[q]);this.pour(a.normal,K.N[q]);this.pour(a.wear,K.wear[q]);this.pour(a.cave,K.cave[q])}
 // mine — массив to больше никто не тронет до следующего удара, копия не нужна. Листы считаются по нескольку кадров, их копия нужна.
 pour(a,to,mine){
  const w=this.flow;if(!w.on){const b=flows.get(a);if(b)b.up=false;a.array.set(to);a.needsUpdate=true;return}
  lift(a);const b=flows.get(a);if(mine)b.to=to;else(b.to=b.copy??=new Float32Array(to.length)).set(to);w.list.add(a);w.was=-1
 }
 step(dt){
  this.paint?.color.copy(this.auto.paint.color);this.flowing(dt);if(this.spill.length&&this.spill[0].next().done)this.spill.shift();
  // Деталь отрывается, когда металл под ней уже дошёл до своего места.
  if(this.shown&&!this.busy&&!this.job&&this.metal.done.length===this.c.hits.length)this.rig.step(dt,this.flow.on?this.flow.k:1);
  // Сломанное антикрыло на своих стойках больше не стоит.
  if(this.wing)for(const m of this.auto.jacks||[])m.visible=!this.shown||!this.rig.off('spoiler')
 }
 flowing(dt){
  const w=this.flow;if(!w.on)return;w.t+=dt;const {h,s0,D}=w.f,p=this.m?pressed(this.m,h):undefined;let over=0;
  if(p===undefined){const x=Math.min(1,w.t/PRESS);w.k=w.led?1:Math.max(w.k,x*(2-x))}
  else{
   // Металл трогается, когда препятствие дошло до него, прогибается глубже вмятины и немного отыгрывает назад.
   const u=(p*h.depth-s0+h.from)/D;w.led=true;w.k=Math.min(1,Math.max(w.k,u,(w.t-.12)/.06));over=w.k<1?0:clamp(u-1,0,.6)
  }
  const end=w.k>=1&&!over&&!this.busy,k=w.k+over;if(!end&&Math.abs(k-w.was)<.004)return;w.was=k;
  for(const a of w.list){const b=flows.get(a);b.up=false;if(end)a.array.set(b.to);else blend(a.array,b.from,b.to,k);a.needsUpdate=true}
  this.ease(w.k);if(end){w.on=false;w.list.clear()}
 }
 // Сверяет металл со списком: что нового. Забытые расчётом удары с металла не уходят: форма на глазах не меняется. Если список
 // другой или опустел, начинает с целого кузова.
 follow(){
  if(!this.linked||this.job)return;const l=this.c.hits,{metal,flow}=this,d=metal.done;let n=0;if(l.length===d.length&&l.at(-1)===d.at(-1))n=l.length;else for(const h of d)if(n<l.length&&h.seed===l[n].seed)n++;
  if(n)metal.done=l.slice(0,n);
  else if(d.length){
   this.fix=null;this.veiled=false;metal.reset();this.rig.reset();flow.on=false;flow.list.clear();this.quiet=true;this.skin.forEach((a,q)=>{this.sheet(q);a.scar.needsUpdate=true});for(const a of this.tails){this.pour(a.position,a.t.X);this.pour(a.normal,a.t.N);if(a.scar)a.scar.needsUpdate=true}
   squeeze(this);this.lean();this.ease(1);if(!l.length)this.show(false)
  }
  if(l.length>n)this.job=this.react(l.slice(n));else this.quiet=false
 }
 // Ремонт. Металл выправляется волной от носа к корме, и только там, где он помят. При k = 0 всё возвращается как было.
 mend(k){
  if(!this.shown||this.job||this.flow.on||!k&&!this.fix)return 0;const f=this.fix??=this.whole(),W=.4,lo=Math.min(k,f.k)*(1+W)-W,hi=Math.max(k,f.k)*(1+W);f.k=k;
  for(const {ids,at,arrays} of f.sets){
   let moved=false;
   for(let n=0;n<ids.length;n++){
    // До этой точки волна ещё не дошла или уже прошла её.
    if(at[n]<=lo||at[n]>=hi)continue;moved=true;
    const v=ids[n],t=clamp((k*(1+W)-at[n])/W,0,1),e=t*t*(3-2*t);
    for(let q=0;q<arrays.length;q++){const {a:{array:A},from,to,w}=arrays[q];for(let i=v*w,j=i+w;i<j;i++)A[i]=from[i]+(to[i]-from[i])*e}
   }
   if(moved)for(const q of arrays)q.a.needsUpdate=true
  }
  const m=smooth(0,1,k);for(const {o,x,z,a,now} of this.wheels){o.position.x=x+now[0]*(1-m);o.position.z=z+now[1]*(1-m);o.rotation.z=a+now[2]*(1-m)}
  for(const {o,p,now} of this.halos)o.position.set(p.x+now[0]*(1-m),p.y+now[1]*(1-m),p.z+now[2]*(1-m));
  const done=this.rig.mend(k,z=>(clamp((z-f.lo)/(f.hi-f.lo),0,1)+W)/(1+W));if(!k)this.fix=null;return done
 }
 // Откуда и куда идёт каждая точка ремонта: {sets, lo, hi} — сетки с помятыми точками и то, от какого места до какого вдоль кузова мято.
 whole(){
  const {metal:{M:{base}}}=this,sets=[];let lo=9,hi=-9;
  const add=(R,l)=>{
   const arrays=l.map(([a,to,w])=>({a,from:a.array.slice(),to:to||new Float32Array(a.array.length),w})),ids=[];
   for(let v=0;v<R.length/3;v++)if(arrays.some(({from,to,w})=>{for(let i=v*w;i<v*w+w;i++)if(Math.abs(from[i]-to[i])>2e-4)return true}))ids.push(v);
   if(!ids.length)return;const p=arrays[0];for(const v of ids)if(Math.abs(p.from[v*3]-p.to[v*3])+Math.abs(p.from[v*3+2]-p.to[v*3+2])>.01){lo=Math.min(lo,R[v*3+2]);hi=Math.max(hi,R[v*3+2])}
   sets.push({R,ids,arrays})
  };
  this.skin.forEach((a,q)=>add(this.metal.M.parts[q].rest,[[a.position,base.P[q],3],[a.normal,base.N[q],3],[a.wear,base.wear[q],1],[a.cave,base.cave[q],1],[a.scar,null,3]]));
  for(const a of this.tails){const {b}=a.t;add(b.R,[[a.position,b.R,3],[a.normal,normals(b.R,b.F,new Float32Array(b.n*3)),3],...a.scar?[[a.scar,null,3]]:[]])}
  if(hi<lo+1){const m=hi<lo?0:(lo+hi)/2;lo=m-.5;hi=m+.5}
  for(const o of sets)o.at=Float32Array.from(o.ids,v=>clamp((o.R[v*3+2]-lo)/(hi-lo),0,1));return{sets,lo,hi,k:0}
 }
 release(){
  // У начатого удара металл уже не тот, что в списке: в следующий раз его считают заново.
  if(this.busy)metals.delete(this.c);this.job=null;looks.delete(this.auto);if(!keep.includes(this.own))for(const m of this.own)m.dispose();if(!this.root)return;
  this.show(false);this.rig.release();for(const m of this.auto.jacks||[])m.visible=true;if(this.wheels){for(const w of [...this.wheels,...this.halos])w.from=w.to=[0,0,0];this.ease(1)}this.cabin?.removeFromParent();
  // Общие массивы остаются в видеокарте. Первый набор материалов тоже: пока он жив, шейдеры не собираются заново.
  for(const {geometry:g,userData:{common}} of this.meshes){g.index=null;for(const k of common)g.deleteAttribute(k);g.dispose()}
  this.root.removeFromParent();this.hood.removeFromParent();this.lid?.removeFromParent();this.wing?.removeFromParent()
 }
}

// Сколько миллисекунд кадра отдаётся работе: в пути и пока машина стоит. Когда на экране ждут новую вмятину, работа идёт,
// пока кадру не исполнится HURRY: в кадре удара время нужно и расчёту. Что не успело, доделает следующий кадр.
// WAIT — сразу после запуска, пока побитой машины в меню ещё не видно.
// Машины друзей ждут своей очереди: сначала свои, потом побитые друзья от ближней к дальней, потом целые. Спешить стоит, только
// когда друг ударился в двух шагах, ближе CLOSE метров: остальным хватает запаса, и восемь машин кадра не тормозят.
const SPARE=4,IDLE=8,HURRY=30,WAIT=24,CLOSE=30,turnOf=L=>L.far&&L.far+(L.c.hits.length?0:1e4);
function show(auto,c,m=null,kit=null,far=0){
 if(!CARS[c.i]||!auto.tail&&!auto.lamp||!sourceOf(c.i))return;let L=looks.get(auto);
 if(L&&(L.c!==c||L.kit!==kit)){L.release();L=null}
 if(!L){looks.set(auto,L=new Look(auto,c,kit));
  // Мятую машину перекрасили или сменили обвес: металл готов, новая копия нужна сразу. Друг подождёт.
  if(metals.has(c)&&!far)while(!L.ready)L.job.next()}
 L.m=m;L.far=far;L.follow()
}
// now — начало кадра, calm — машина стоит: можно готовиться быстрее, gpu — сборка шейдеров игры (shaders03).
function frame(dt,now,calm,gpu){
 const all=[...looks.values()].sort((a,b)=>turnOf(a)-turnOf(b)),due=all.filter(L=>L.job&&L.c.hits.length&&(!L.far||L.far<CLOSE&&L.linked&&!L.quiet)),from=performance.now(),end=due.length?Math.max(now+HURRY,from+(calm&&due.some(L=>L.quiet)?WAIT:IDLE)):from+(calm?IDLE:SPARE);
 for(const L of due.length?due:all)while(L.job&&performance.now()<end)if(L.job.next().done)L.job=null;
 for(const L of all)if(!L.primed)L.link(gpu,end);
 const kind=L=>L.metal.M.shards?1:0,able=!due.length&&all.find(L=>L.ready&&drilled[kind(L)]!==true);if(able){const k=kind(able);drilled[k]??=drill(able);while(drilled[k]!==true&&performance.now()<end)if(drilled[k].next().done)drilled[k]=true}
 for(const L of all)L.step(dt)
}
const waiting=auto=>{const L=looks.get(auto);return !L||L.shown||!L.past||!L.c.hits.length?0:L.veiled?2:1},reveal=auto=>{const L=looks.get(auto);if(L?.veiled)L.show(true)};
const mend=(auto,k)=>looks.get(auto)?.mend(k)||0;
// Машину убирают с экрана. Её металл остаётся: повреждения принадлежат самой машине.
const release=auto=>looks.get(auto)?.release();
// Готова ли копия машины к удару. shown — видна ли она вместо целой.
const ready=auto=>!!looks.get(auto)?.linked,shown=auto=>!!looks.get(auto)?.shown;
// Готовая копия рисуется два кадра вместо обычной машины: так её сетки уходят в видеокарту до удара, во втором кадре — с нутром под
// капотом. Разницы не видно, пока машина цела. Если есть непоказанные удары, копию не трогаем: она мятая наполовину.
function warm(auto){
 const L=looks.get(auto);if(!L?.linked||L.job||L.veiled||L.warm>2||L.c.hits.length!==L.metal.done.length)return;
 if(!L.warm&&L.shown){L.warm=3;return}const whole=!L.metal.done.length;L.warm++;
 if(L.warm===1)L.show(true);
 // Заодно готово место, откуда металл пойдёт к первой вмятине.
 else if(L.warm===2&&whole)for(const a of [...L.skin.flatMap(a=>[a.position,a.normal,a.wear,a.cave]),...L.tails.flatMap(a=>[a.position,a.normal])])flowOf(a).from.set(a.array);
 // Ударилась раньше, чем закончили, — копия остаётся на экране.
 else{L.warm=3;if(whole)L.show(false)}
 L.rig.warm(L.warm===2);for(const m of L.meshes)m.frustumCulled=L.warm>2
}
// Мятый капот перед лобовым стеклом. holder — место капота в сцене салона, его ось — петли. Возвращает, нужен ли он там.
function bonnet(auto,holder){
 const L=looks.get(auto);if(!L?.ready)return false;
 L.cabin??=new T.Group();L.rig.cabin(L.cabin);if(L.cabin.parent!==holder)holder.add(L.cabin);return L.cabin.visible=L.shown&&(L.c.zones.front>0||L.rig.gone.has('hood'))
}
// Продавленная крыша или дверь теснит водителя: k — его борт, side — насколько сдвинуть внутрь, sit — насколько сползает, a — наклон.
// Простая фигура, что сидит в чужих машинах, пригибается здесь же, фигуру игрока двигает actor13().
function duck(auto){const L=looks.get(auto);return L?.shown?L.squeezed:null}
function squeeze(L){
 // Капсула из углепластика держит форму, и водителю внутри не тесно.
 if(SHELL[L.c.i].carbon){L.squeezed=null;return}
 const {auto}=L,man=auto.driver.children[0];
 const p=auto.seat||auto.driver.position,{X,M:{f:{R}}}=L.metal.S,k=Math.sign(p.x)||1,top=CARS[L.c.i].head??1.2;let low=0,side=0;
 for(let i=0;i<R.length;i+=3){if(Math.abs(R[i+2]-p.z)>.24)continue;if(R[i+1]>top){if(Math.abs(R[i]-p.x)<.24)low=Math.max(low,R[i+1]-X[i+1])}else if(R[i]*k>.6&&R[i+1]>.6&&R[i+1]<1)side=Math.max(side,(R[i]-X[i])*k)}
 low=clamp(low-.02,0,.4);const sit=Math.min(low,.1);side=clamp(side-.1,0,.16);const g=L.squeezed=low||side?{k,side,sit,low,a:Math.acos(1-Math.min(.25,low-sit)/.8)}:null;
 if(!man)return;if(!g){man.position.set(0,0,0);man.rotation.set(0,0,0);return}
 man.rotation.set(-g.a*.55,0,g.a*.8*k);const hip=new T.Vector3(0,.72,0);man.position.copy(hip).sub(hip.clone().applyEuler(man.rotation)).add(hip.set(-k*side,-sit,0))
}
return{cars:CARS,packed,show,frame,release,ready,shown,waiting,reveal,mend,warm,bonnet,duck,
 // Для parts.js: шум для шейдеров и материал, который рисуется чуть дальше, чем лежит.
 kit:{GLSL,behind},
 // Для debris.js и проверок: сетка модели и чтение её строк.
 sourceOf,rowOf,
 // Без экрана, для проверок: заготовка модели и металл одной машины.
 build:(i,source)=>finish(build(i,source)),metal:M=>new Metal(M),finish}
})();
if(typeof module==='object')module.exports=dents;

// Ломкий мир: что ломается от удара, кто сбит, когда и куда упал. Без three.js и без переменных игры, поэтому его можно
// проверять в Node.js: node tools/check-fragile.mjs. В игре это fragile20 из game.js, index.html подключает файл после crash.js.
//
//   const w=fragile.world({number,stand,park,take,near,height,mound,seen,moved})   один мир, все связи с игрой — эти функции, см. ниже
//   w.add(вид,{x,z,yaw,r,top},()=>{…})   при сборке мира: предмет и всё, что его рисует. more(item,()=>{…}) — дорисовать позже
//   w.piece(()=>{…},gone)                внутри add(): нарисовать отдельную часть, от удара она полетит сама
//   w.start(список сеток)                мир собран: раздать номера и найти куски предметов в готовых сетках
//   w.knock(h,a,now,body)                машина a сбила предмет: h — удар с broke из carCrash.move()
//   w.lean(h,a,now)                      то же, если предмет устоял: фонарь от такого удара гнётся
//   w.sync(id,sec,now)                   тяжёлое, которое везёт расчёт удара: sec секунд с последнего толчка, из tow от move()
//   w.frame(now)                         каждый кадр: падение и возврат
//   w.items, w.down                      номер → предмет, номер → запись о сбитом
//   w.news, w.idle, w.letter(), w.heed(), w.strike(), w.enter()   комната друзей, см. раздел «Комната друзей»
//
// Запись о сбитом — только числа, её хватает, чтобы у всех игроков предмет лежал одинаково:
//   {id, k, at, dir, way, v, bend}   номер предмета; который это удар подряд; когда сбит, мс; куда летит, рад: x — cos, z — sin;
//   сколько метров; с какой скоростью, м/с; bend — угол, на который согнулся, 0 — отлетел. pose() считает по ней место и поворот
//   в любой миг.
//   У рассыпавшегося ещё e и wide — где прошла машина и на сколько она торчит в стороны: полёт каждой части считает scatter().
//   У сдвинутого целым — turn, на сколько он повернулся, и x, z, yaw — откуда поехал. Они же есть у рассыпавшегося, если до
//   этого его сдвинули. У тяжёлого ещё snow — сколько секунд назад, куда и с какой скоростью с него слетел снег.
// У высокого — фонаря и столба линии — way всегда 0, а v и bend значат другое, см. раздел «Высокое».
// У дерева way тоже 0. bend больше 0 — держится за корень и лежит, 0 — сломалось и падает стержнем. Твёрдым оно не остаётся ни там,
// ни там, см. раздел «Деревья».
// Номер предмета — номер его твёрдого (firm в game.js), одинаковый на всех компьютерах. Он не зависит от настроек и сохранения.
//
// Как это устроено. Мелочь слита в большие сетки, и целой она там и остаётся: ни лишних предметов, ни лишней прорисовки.
// При сборке каждый предмет запоминает свои куски — от какой вершины и сколько. Сбитый предмет двигает эти вершины прямо
// в большой сетке, а при возврате получает прежние. Случайные числа сборки при этом не трогаются: add() только помечает.
//
// Как добавить новый вид предмета:
// 1. Строка в KINDS: сколько скорости отнимает, ниже какой стоит, гнётся или отлетает. Числа — из docs/исследование-что-ломается.md.
// 2. Там, где предмет строится, обернуть его: fragile20.add(вид,твёрдое,()=>{ box(…);block(…) }). Порядок вызовов rand() и rnd()
//    внутри не менять. Куски сами находятся во всём, что идёт через shape(), bake(), emit(), sheet() и plate().
// 3. Твёрдое:
//    — уже есть (фонарь, дерево, забор): передать ту самую запись, которую вернул firm(). Номер останется прежним;
//    — раньше не было: передать {x,z,r,top}. Номер он получит в start(), после всего прежнего, поэтому чужие номера не съедут.
//      Прежнюю сборку это тоже не заденет: до start() такого твёрдого ни в одном списке нет.
//    — одно на несколько предметов (участок забора из пролётов): каждому дать своё {x,z,hw,hl,yaw,top,kind} и в нём whole — прежнее
//      твёрдое. Оно служит, пока мир строится, а в start() снимается. Порядок пролётов у всех один.
//    row — имя ряда: соседи по ряду (пролёты забора, куча покрышек) отнимают скорость один раз на всех, и рядом со сбитым
//    пролётом следующий уже не держит.
// 4. Предмет рисуется не сеткой, а своим кодом (деревья, свет фонаря, провода) — дать ему item.show=(поза,запись)=>{…}. Зовётся,
//    пока предмет падает, когда под лежащим сменилась высота снега, и с null, когда он встал на место.
//    Провод или другая деталь, которая держится за предмет: fragile.place(поза,item.shape.c,точка) — где эта точка теперь.
// 5. Рассыпается — bits:true в KINDS и части через piece(). Большой предмет, который пропадает и открывает спрятанные в нём
//    куски, — piece(…,true).
// 6. Едет целым и остаётся твёрдым — slide, kick и grip в KINDS, твёрдое с hw и hl. Без частей быстрее slide ему делать нечего,
//    поэтому тогда slide:1e9. Пока он едет, item.spot — его твёрдое на новом месте, vx и vz в нём — скорость.
// 7. Высокое падает стержнем, а не кувырком: в KINDS у него есть top и tip, в разделе «Высокое» — item.cut и item.hang.
// 8. Тяжёлое, которое удар сдвигает, но не отбрасывает, — mass, from и grip в KINDS, твёрдое с hw и hl, снег на нём — части.
//    Сквозь едущее машина не проходит: удар считается по массам, см. «Тяжёлое» здесь и «Тяжёлое едет» в crash.js. Такое
//    проверяют tools/check-shove.mjs и, в самой игре, tools/check-snowcars.mjs.
// 9. Деревья: вид по радиусу ствола даёт fragile.tree(r), толще 20 см — null, такое дерево не добавлять. limp в KINDS — ниже какой
//    скорости ствол не ломается, а ложится под машину.
// 10. Строка в THINGS из tools/check-fragile.mjs. Там же проверяется, что номера одинаковые, а упавшее не висит и не в стене.
'use strict';
const fragile=(()=>{
const {boxBox,boxRound,glide}=typeof module==='object'?require('./impact.js'):carImpact;
const clamp=(x,a,b)=>x<a?a:x>b?b:x,hyp=Math.hypot,G=9.81;
// Сбитое лежит столько, мс, и встаёт на место, когда туда никто не смотрит. Перезапуск игры чинит всё: записи не сохраняются.
const LIFE=300000;
// Как часто смотрим, видно ли его, мс, и о скольких предметах сразу говорим друзьям.
const PEEK=150,MOST=400;
// Дольше этого, мс, не падает ничто.
const FALL=9000,LATE=3;
// Быстрее этого, м/с, лавку, прижатую к стене, ломает.
const CRUSH=3.5;
// loss — [удар, км/ч; потеря, км/ч] для машины 1300 кг, между строками плавно, тяжёлая теряет меньше. turn — какая доля разворота
// от удара сбоку достаётся машине: лёгкое её почти не крутит. from — медленнее этого, км/ч, предмет стоит как стена.
// bend — медленнее этого, км/ч, гнётся и остаётся на месте, быстрее срезается. far — как далеко отлетает, hop — как высоко
// подскакивает, lie — на какой угол от стоячего ложится, рад; без него — на бок.
// Потери знака чуть сдвинуты к середине: 2–5 км/ч должно выйти у каждой легковой, от 1060 до 1585 кг.
const KINDS={
 marker:{loss:[[30,.5],[60,.7],[90,.8]],turn:.3,far:1},
 cone:{loss:[[30,.3],[60,.4],[90,.5]],turn:.3,far:1.1,lie:1.99},
 bin:{loss:[[30,.5],[60,.7],[90,.8]],turn:.3,far:.8},
 tyre:{loss:[[30,.5],[60,.7],[90,.8]],turn:.3,far:.9,lie:0},
 sign:{loss:[[30,2.5],[60,3.2],[90,4]],turn:.4,far:1,hop:.2,from:8,bend:45}
};
// Заборы и дворы. bits — рассыпается на части, см. bit(). from здесь побольше: на парковке забор держит машину.
// slide — медленнее этого, км/ч, предмет целым едет по снегу и остаётся твёрдым на новом месте: kick — во сколько раз быстрее
// уже замедлившейся машины он едет, больше 1, grip — трение. Едущий уже не стена, любой толчок гонит его дальше.
// broad — длинный: гнётся поперёк себя, куда бы ни ехала машина.
Object.assign(KINDS,{
 fence:{loss:[[30,3],[60,4],[90,5]],turn:.4,from:10,far:.5,hop:.35,bits:true},
 board:{loss:[[30,3],[60,5],[90,7]],turn:.4,from:10,far:.55,hop:.35,bits:true},
 bench:{loss:[[30,3],[60,5],[90,7]],turn:.4,from:5,far:.6,hop:.5,bits:true,slide:40,kick:1.15,grip:.6},
 logs:{loss:[[30,10],[60,21],[90,32]],turn:.4,from:12,far:.42,hop:.45,bits:true},
 snowman:{loss:[[30,4],[60,7],[90,11]],turn:.3,far:.4,hop:.5,bits:true},
 rack:{loss:[[30,2],[60,3],[90,4]],turn:.3,from:8,bend:1e9,broad:true}
});
function table(t,x){
 if(x<=t[0][0])return t[0][1];
 for(let i=1;i<t.length;i++)if(x<t[i][0]){const [a,b]=t[i-1],[c,d]=t[i];return b+(d-b)*(x-a)/(c-a)}
 return t.at(-1)[1]
}
// Удар по предмету со скоростью v поперёк него, машина m кг: {lost, turn} — потеря, м/с, — или null, если предмет устоял.
// loose — уже расшатан и не держит: соседний пролёт забора лежит.
function yields(kind,v,m,loose){
 const k=KINDS[kind];if(!loose&&v*3.6<(k.from||0))return null;
 const [slow,least]=k.loss[0],lost=k.slide?Math.min(table(k.loss,v*3.6),v*3.6*least/slow):table(k.loss,v*3.6);
 return{lost:Math.min(lost/3.6*(1300/m)**(k.by||1),v/2),turn:k.turn}
}

// ---------- Куда упадёт ----------
// Предмет летит чуть быстрее машины и в ту сторону, которой она его задела, иначе она проехала бы сквозь него.
// a — машина {x,z,yaw,v,side,spin}, h — удар: точка p в осях кузова, body — размеры {hw,hl,off} из carImpact.bodies.
// spot — где предмет стоит сейчас, если его уже сдвинули.
function launch(o,h,a,now,body,spot){
 const k=KINDS[o.kind],s=Math.sin(a.yaw),c=Math.cos(a.yaw),X=h.p[0]*c+h.p[2]*s,Z=h.p[2]*c-h.p[0]*s;
 let vx=c*a.side-s*a.v+a.spin*Z,vz=-c*a.v-s*a.side-a.spin*X,V=hyp(vx,vz);
 if(V<.5){V=.5;vx=-(h.dir[0]*c+h.dir[2]*s)*V;vz=-(h.dir[2]*c-h.dir[0]*s)*V}
 if(k.top!==undefined&&!k.limp)return felled(o,h.broke,-h.dir[0]*c-h.dir[2]*s,h.dir[0]*s-h.dir[2]*c,vx,vz,X,Z,now,body);
 const id=o.solid.id,round=x=>Math.round(x*1e3)/1e3,n=[-vz/V,vx/V],wide=body.hw*Math.abs(c*n[0]-s*n[1])+body.hl*Math.abs(s*n[0]+c*n[1])+Math.abs(body.off||0);
 if(k.limp)return timber(o,h.broke,vx,vz,X*n[0]+Z*n[1],wide,now);
 const {x:ox,z:oz,yaw=0}=spot||o.solid,from=spot&&{x:round(ox),z:round(oz),yaw:round(yaw)};
 if(h.broke*3.6<k.slide){
  // Поехал: и по ходу машины, и прочь от задетого места. Удар в край его разворачивает.
  let x=vx/V-h.dir[0]*c-h.dir[2]*s,z=vz/V+h.dir[0]*s-h.dir[2]*c;const l=hyp(x,z)||1,u=V*k.kick+.4,way=u*u/(2*k.grip*G);x/=l;z/=l;
  const arm=(a.z+Z-oz)*x-(a.x+X-ox)*z,{hw=.3,hl=.3}=o.solid;
  return{id,at:now,dir:round(Math.atan2(z,x)),way:round(way),v:round(u),bend:0,turn:round(clamp(arm*way/(hw*hw+hl*hl)*.6,-1.3,1.3)),x:round(ox),z:round(oz),yaw:round(yaw)}
 }
 // Рассыпался. e — на сколько вбок от его середины прошла середина машины, wide — на сколько она торчит в стороны: части разлетаются от неё.
 if(k.bits)return{id,at:now,dir:round(Math.atan2(vz,vx)),way:round((.3+.8*V)*k.far),v:round(V),bend:0,e:round((a.x-ox)*n[0]+(a.z-oz)*n[1]),wide:round(wide),...from};
 if(k.broad){const nx=Math.sin(yaw),nz=Math.cos(yaw),f=vx*nx+vz*nz;return{id,at:now,dir:round(Math.atan2(f<0?-nz:nz,f<0?-nx:nx)),way:0,v:round(Math.max(1,V)),bend:round(Math.min(1.45,.75+h.broke*.09))}}
 if(k.bend&&h.broke*3.6<k.bend)return{id,at:now,dir:round(Math.atan2(vz,vx)),way:0,v:round(Math.max(1,V)),bend:round(Math.min(1.45,.75+h.broke*.09))};
 // n — вбок от пути машины, e — где там удар, E — на сколько она торчит в стороны, b — прочь от задетого места кузова.
 const [nx,nz]=n,e=X*nx+Z*nz,E=wide,bx=-h.dir[0]*c-h.dir[2]*s,bz=h.dir[0]*s-h.dir[2]*c;
 // Уходит в ближнюю сторону, но не внутрь борта.
 let side=e<0?-1:1;if((bx*nx+bz*nz)*side<-.25)side=-side;
 // meet — где машина догонит уже замедлившийся предмет: к этому месту он должен уйти вбок дальше её борта.
 const u=1.25*V+1,way=(.3+.8*V)*k.far,meet=V*(u-V)*4*way/(u*u),out=side*u*Math.min(2,Math.max(0,E+(o.solid.r||.3)+.35-e*side)/meet);
 let x=vx/V*u+nx*out,z=vz/V*u+nz*out;const into=Math.max(0,.5-(x-vx)*bx-(z-vz)*bz);x+=bx*into;z+=bz*into;
 const l=hyp(x,z);return{id,at:now,dir:round(Math.atan2(z,x)),way:round(way*l/u),v:round(l),bend:0}
}
// Сколько метров до первой стены или ствола по пути. Мелкое ломкое и свой ряд не мешают: стопка покрышек разлетается вся.
const solidFor=o=>b=>!(b.breaks&&(b.r||b.row&&b.row===o.solid.row));
function path(o,r,near){
 const dx=Math.cos(r.dir),dz=Math.sin(r.dir),half=r.way/2,list=near(o.x+dx*half,o.z+dz*half,half+1).filter(solidFor(o));
 const hit=(x,z)=>list.some(b=>{const X=x-b.x,Z=z-b.z;if(b.r)return hyp(X,Z)<b.r+.4;const s=Math.sin(b.yaw||0),c=Math.cos(b.yaw||0);return Math.abs(X*c-Z*s)<b.hw+.4&&Math.abs(X*s+Z*c)<b.hl+.4});
 for(let d=.2;d<r.way;d+=.2)if(hit(o.x+dx*d,o.z+dz*d))return Math.max(0,d-.4);
 return r.way
}
// То же для того, что едет целым: каким углом заденет стену, важно, поэтому проверяется вся коробка и вместе с поворотом.
// Во что она упиралась с самого начала, не мешает отъехать.
function room(o,r,near){
 const {hw,hl}=o.solid,dx=Math.cos(r.dir),dz=Math.sin(r.dir),half=r.way/2,list=near(r.x+dx*half,r.z+dz*half,half+hyp(hw,hl)+.5).filter(b=>b.id!==r.id&&!(b.breaks&&b.r));
 const hit=(b,e)=>{const A={x:r.x+dx*r.way*e,z:r.z+dz*r.way*e,yaw:r.yaw+r.turn*e,hw,hl};return!!(b.r?boxRound(A,b):boxBox(A,b))},there=list.filter(b=>!hit(b,0)),n=Math.ceil(r.way/.1);
 for(let i=1;i<=n;i++)if(there.some(b=>hit(b,i/n)))return(i-1)/n;
 return 1
}
// Поза предмета целиком, если его середина переехала в {x,z,yaw}. Стоит на снегу нижней точкой: серединой или обоими концами,
// смотря что выше. soon — доля от прежней высоты.
function stood(o,at,ground,soon=1){
 const q=around(0,1,0,at.yaw-(o.solid.yaw||0)),m=grid(q),[cx,cy,cz]=o.shape.c,X=cx-o.x,Z=cz-o.z,{hw=0,hl=0}=o.solid,far=.8*Math.max(hw,hl),a=at.yaw+(hw<hl?Math.PI/2:0),ex=Math.cos(a)*far,ez=-Math.sin(a)*far;
 const y=Math.max(ground(at.x,at.z),(ground(at.x+ex,at.z+ez)+ground(at.x-ex,at.z-ez))/2)+lift(o.shape.pts,q);
 return{p:[at.x+m[0]*X+m[2]*Z,cy+(y-cy)*soon,at.z+m[6]*X+m[8]*Z],q}
}
// На какой угол можно согнуть, чтобы верх не ушёл под снег.
function reach(o,r){
 for(let a=r.bend;a>.1;a-=.03){const m=grid(around(Math.sin(r.dir),0,-Math.cos(r.dir),a));if(o.shape.pts.every(([x,y,z])=>{const h=y+o.shape.c[1];return h<.5||m[3]*(x+o.shape.c[0]-o.x)+m[4]*h+m[5]*(z+o.shape.c[2]-o.z)>.04}))return Math.round(a*1e3)/1e3}
 return .1
}

// ---------- Падение ----------
// Поворот — кватернион [x,y,z,w].
const around=(x,y,z,a)=>{const s=Math.sin(a/2);return[x*s,y*s,z*s,Math.cos(a/2)]};
const times=([x,y,z,w],[a,b,c,d])=>[w*a+x*d+y*c-z*b,w*b-x*c+y*d+z*a,w*c+x*b-y*a+z*d,w*d-x*a-y*b-z*c];
const grid=([x,y,z,w])=>[1-2*(y*y+z*z),2*(x*y-w*z),2*(x*z+w*y),2*(x*y+w*z),1-2*(x*x+z*z),2*(y*z-w*x),2*(x*z-w*y),2*(y*z+w*x),1-2*(x*x+y*y)];
// На какой высоте над землёй середина предмета, если он касается её нижней точкой.
const lift=(pts,q)=>{const m=grid(q);let y=0;for(const p of pts)y=Math.max(y,-(m[3]*p[0]+m[4]*p[1]+m[5]*p[2]));return y};
// Высота снега под лежащим: посередине или средняя под краями, смотря что выше. Иначе длинное, чья середина попала в ямку, уйдёт под снег.
const bed=(pts,q,x,z,ground)=>{const m=grid(q);let y=0;for(const p of pts)y+=ground(x+m[0]*p[0]+m[1]*p[1]+m[2]*p[2],z+m[6]*p[0]+m[7]*p[1]+m[8]*p[2]);return Math.max(ground(x,z),y/pts.length)};
// Где предмет через t секунд после удара: p — середина, q — поворот от того, как он стоял, done — лёг.
// shape={c:[x,y,z],pts} — середина и крайние точки от неё, ground(x,z) — высота снега.
function pose(o,r,t,shape,ground){
 const {x,z}=o,[cx,cy,cz]=shape.c,dx=Math.cos(r.dir),dz=Math.sin(r.dir);t=Math.max(0,t);
 if(o.track&&r.bend<=0)return tower(o,r,t,shape,ground);
 if(r.bend&&KINDS[o.kind].limp)return laid(o,r,t,shape,ground);
 if(r.bend){
  // Согнутый держится за землю, бампер кладёт его под себя.
  const a=holds(o,r)?r.bend*(1-Math.exp(-6*t)*Math.cos(11*t)):Math.min(r.bend,Math.atan(r.v*t/.45)),q=around(dz,0,-dx,a),m=grid(q),X=cx-x,Z=cz-z;
  return{p:[x+m[0]*X+m[1]*cy+m[2]*Z,m[3]*X+m[4]*cy+m[5]*Z,z+m[6]*X+m[7]*cy+m[8]*Z],q,done:holds(o,r)?t>1.2:a>=r.bend}
 }
 // Кувыркается вокруг своей ширины, чтобы щит знака лёг плашмя, и заодно крутится на снегу.
 const s=Math.sin(o.yaw||0),c=Math.cos(o.yaw||0),f=dx*s+dz*c<0?-1:1,{lie=Math.PI/2,hop=1}={...KINDS[o.kind],...o.lie!==undefined&&{lie:o.lie}};
 // Быстрый успевает перевернуться через голову.
 const fall=f*(r.v>21?2*Math.PI+lie:r.v>10?2*Math.PI-lie:lie),spin=((r.id*.618)%1-.5)*(1+r.v*.07),spun=(k,e)=>times(around(0,1,0,spin*e),around(c,0,-s,fall*k));
 const X=cx+dx*r.way,Z=cz+dz*r.way,flat=spun(1,1),low=bed(shape.pts,flat,X,Z,ground)+lift(shape.pts,flat),up=hop*clamp(.4+.13*r.v,.5,3.4);
 // Полёт, потом один отскок. Скользит до самого конца.
 const t1=(up+Math.sqrt(up*up+2*G*Math.max(0,cy-low)))/G,vb=.3*(G*t1-up),t2=t1+2*vb/G,T=Math.max(2*r.way/r.v,t2+.1);
 if(t>=T)return{p:[X,low,Z],q:flat,done:true};
 const e=1-(1-t/T)**2,k=t<t2?1-(1-t/t2)**1.5:1,q=spun(k,e),px=cx+dx*r.way*e,pz=cz+dz*r.way*e,h=t<t1?cy+up*t-G/2*t*t:t<t2?low+vb*(t-t1)-G/2*(t-t1)**2:low;
 return{p:[px,Math.max(h,ground(px,pz)+lift(shape.pts,q)),pz],q,done:false}
}

// ---------- Высокое: фонари и столбы линии ----------
// Падают не кувырком, как мелочь, а настоящим стержнем: машина выбивает низ, верх отстаёт, и всё это валится или повисает
// на проводах. Поэтому падение считается по шагам: topple() отдаёт кадр за кадром, pose() складывает их в item.track.
// Числа по записи одни и те же, значит, у всех игроков столб лежит одинаково. В самой записи v — скорость, с которой
// выбит низ, bend: 0 — упал, больше 0 — фонарь согнулся, но стоит и остаётся твёрдым, −1 — толкнул грузовик: он выше, под столб
// не проедет, поэтому гонит его перед собой.
// Что ещё можно дать предмету: item.cut — на какой высоте он ломается, м, ниже остаётся пень; item.hang — провода, которые
// его держат: [[x,y,z,длина],…], где другой конец и сколько провода между ними. Без них он падает на землю.
// by — степень, с которой потеря зависит от массы: с 1, как у мелочи, лёгкая и тяжёлая легковые не уложились бы в 15–20 и
// 20–25 км/ч. top — какую долю скорости низа получает верх, tip — сколько от оси до края наверху, м: у фонаря там плафон.
Object.assign(KINDS,{
 lamp:{loss:[[50,16.6],[90,18]],by:.5,turn:.3,from:50,lean:.4,top:-.3,tip:.35},
 line:{loss:[[50,22.1],[90,23]],by:.5,turn:.3,from:50,top:0,tip:.1}
});
const HZ=60,SUB=4;
const len3=v=>Math.sqrt(v[0]*v[0]+v[1]*v[1]+v[2]*v[2]),between=(a,b,f)=>a.map((v,i)=>v+(b[i]-v)*f);
// Самый короткий поворот от направления a к b, оба длиной 1.
function arc([a,b,c],[x,y,z]){const q=[b*z-c*y,c*x-a*z,a*y-b*x,1+a*x+b*y+c*z],l=Math.hypot(...q)||1;return q.map(v=>v/l)}
// Не пускает точку p дальше size от места x,y,z.
function tie(p,x,y,z,size){const a=p[0]-x,b=p[1]-y,c=p[2]-z,l=Math.sqrt(a*a+b*b+c*c);if(l>size){const k=1-size/l;p[0]-=a*k;p[1]-=b*k;p[2]-=c*k}}
// Низ и верх стержня — две точки, расстояние между ними не меняется. Крепкие стены и крыши он не протыкает.
// Отдаёт кадры падения по одному, 60 в секунду: считать всё сразу дорого для кадра, в котором машина ударилась.
function* topple(o,r,near){
 const k=KINDS[o.kind],low=o.cut||0,high=o.hang?o.hang[0][1]:o.solid.top,L=high-low,dx=Math.cos(r.dir),dz=Math.sin(r.dir),truck=r.bend<0,dt=1/HZ/SUB,brake=k.limp?digs(r.v):9;
 const kick=truck&&o.hang?1.5:1,top=truck&&!o.hang?1.1:k.top,P=[[o.x,low,o.z],[o.x,high,o.z]],v=[[dx*r.v*kick,k.hop??.5+.05*r.v,dz*r.v*kick],[dx*r.v*top,0,dz*r.v*top]],floor=[.1,k.tip];
 const all=near(o.x,o.z,L+r.v),walls=all.filter(b=>b.hw&&!b.breaks&&b.id>0).map(b=>({...b,s:Math.sin(b.yaw||0),c:Math.cos(b.yaw||0),far:hyp(b.hw,b.hl)+.2}));
 // Проводов к соседу несколько, считать хватит одного. С двух сторон верх они держат крепко и на повороте линии.
 // Падающее дерево огибает крепкие стволы.
 const trunks=k.limp?all.filter(b=>b.r&&!b.breaks):[];
 const ropes=[];for(const h of o.hang||[])if(ropes.every(e=>hyp(e[0]-h[0],e[2]-h[2])>5))ropes.push(h);
 const grip=ropes.length>1&&(ropes[0][0]-o.x)*(ropes[1][0]-o.x)+(ropes[0][2]-o.z)*(ropes[1][2]-o.z)<0?2.3:0;
 let q=[0,0,0,1],was=[0,1,0],calm=0;
 for(let n=0;n<(o.hang?5:7)*HZ*SUB&&calm<15;n++){
  if(n%SUB===0){const [A,B]=P,u=A.map((a,i)=>(B[i]-a)/L),l=len3(u);for(let i=0;i<3;i++)u[i]/=l;q=times(arc(was,u),q);was=u;yield{A:[...A],B:[...B],q}}
  const t=n*dt,old=P.map(p=>[...p]),up=(P[1][1]-P[0][1])/L;
  // Встал на попа — перевесит туда, куда уже клонится.
  if(!o.hang&&t>.5&&Math.abs(up)>.75){const e=up>0?1:0,x=P[e][0]-P[1-e][0],z=P[e][2]-P[1-e][2],l=hyp(x,z);v[e][0]+=(l>.05?x/l:dx)*4*dt;v[e][2]+=(l>.05?z/l:dz)*4*dt}
  P.forEach((p,e)=>{v[e][1]-=G*dt;for(let i=0;i<3;i++)p[i]+=v[e][i]*dt});
  const X=(P[0][0]+P[1][0])/2,Z=(P[0][2]+P[1][2])/2,beside=walls.filter(b=>hyp(X-b.x,Z-b.z)<L/2+b.far);
  for(let it=0;it<6;it++){
   const [A,B]=P,d=A.map((a,i)=>B[i]-a),l=len3(d),m=(l-L)/l/2;for(let i=0;i<3;i++){A[i]+=d[i]*m;B[i]-=d[i]*m}
   // Провод не тянется, но и не толкает.
   if(o.hang)B[1]=Math.min(B[1],high+.3);
   for(const [x,y,z,rope] of ropes)tie(B,x,y,z,rope);if(grip)tie(B,o.x,high,o.z,grip);
   for(const b of beside)for(let s=0;s<=1;s+=k.limp?.1:.2){
    const p=between(A,B,s);if(p[1]>b.top)continue;
    const X=p[0]-b.x,Z=p[2]-b.z,x=X*b.c-Z*b.s,z=X*b.s+Z*b.c,ex=b.hw+.1-Math.abs(x),ez=b.hl+.1-Math.abs(z),ey=b.top-p[1];if(ex<0||ez<0)continue;
    const g=x<0?-1:1,h=z<0?-1:1,to=ey<ex&&ey<ez?[0,ey,0]:ex<ez?[ex*g*b.c,0,-ex*g*b.s]:[ez*h*b.s,0,ez*h*b.c],w=(1-s)**2+s**2;
    for(let i=0;i<3;i++){A[i]+=to[i]*(1-s)/w;B[i]+=to[i]*s/w}
   }
   for(const b of trunks){
    const x=B[0]-A[0],z=B[2]-A[2],s=clamp(((b.x-A[0])*x+(b.z-A[2])*z)/(x*x+z*z+.01),0,1),X=A[0]+x*s-b.x,Z=A[2]+z*s-b.z,l=hyp(X,Z),e=b.r+o.solid.r-l;if(e<=0||A[1]+(B[1]-A[1])*s>b.top)continue;
    const [i,j]=l>1e-3?[X/l,Z/l]:[-dz,dx],w=(1-s)**2+s**2;for(const [p,q] of [[A,(1-s)*e/w],[B,s*e/w]]){p[0]+=i*q;p[2]+=j*q}
   }
   P.forEach((p,e)=>p[1]=Math.max(p[1],floor[e]*Math.min(1,t*4)))
  }
  let fast=0,slam=1;
  P.forEach((p,e)=>{for(let i=0;i<3;i++)v[e][i]=(p[i]-old[e][i])/dt;if(p[1]<floor[e]+.01&&old[e][1]-p[1]>2*dt)slam=o.hang?.35:.6});
  P.forEach((p,e)=>{
   // В снегу он скользит недалеко, удар о него гасит полёт. Провода не дают закинуть низ выше верха.
   const down=p[1]<floor[e]+.01,flat=hyp(v[e][0],v[e][2]),drag=down?Math.max(0,1-brake*dt/Math.max(flat,1e-6)):1;
   const air=slam*(1-dt*((o.hang?!e&&v[0][1]>0?.3+14*clamp(1.6-up*2.6,0,1):.5:t>.25?.1+(truck?.15:.05)*len3(v[e]):.1)+(o.hang||Math.abs(up)<.2?Math.max(0,t-3)*4:0)));
   v[e][0]*=drag*air;v[e][2]*=drag*air;v[e][1]*=air;fast=Math.max(fast,len3(v[e]))
  });
  // Замер стоймя — это ещё не лёг, сейчас упадёт.
  calm=fast<.08&&t>1&&(o.hang||Math.abs(up)<.3)?calm+1:0
 }
}
// Поза высокого: стержень на своём месте в воздухе, а касается настоящего снега, у каждого конца своего.
function tower(o,r,t,shape,ground){
 const {steps,list:T}=o.track;while(o.track.steps&&T.length<t*HZ+2){const s=steps.next();if(s.done)o.track.steps=null;else T.push(s.value)}
 const at=Math.min(t*HZ,T.length-1),i=Math.floor(at),a=T[i],b=T[Math.min(i+1,T.length-1)],f=at-i,k=KINDS[o.kind];
 const A=between(a.A,b.A,f),B=between(a.B,b.B,f),soon=Math.min(1,t*3);let q=between(a.q,b.q,f);
 const line=()=>{const d=A.map((v,i)=>B[i]-v),l=len3(d);return d.map(v=>v/l)},u=line();
 for(const [p,e] of [[A,.1],[B,k.tip]])p[1]+=ground(p[0],p[2])*soon*clamp(1.2-(p[1]-e),0,1);
 const n=Math.hypot(...q),w=line();q=times(arc(u,w),q.map(v=>v/n));
 // Лёжа плафон ложится на бок, а перекладина — вдоль снега, а не втыкается в него.
 const lies=clamp((Math.sqrt(Math.max(0,1-w[1]*w[1]))-.75)*5,0,1);
 if(lies&&!k.limp){
  const m=grid(q),s=Math.sin(o.yaw||0),c=Math.cos(o.yaw||0),turn=([x,z])=>{const a=[m[0]*x+m[2]*z,m[3]*x+m[5]*z,m[6]*x+m[8]*z],by=w[2]*a[0]-w[0]*a[2];let f=Math.atan2(-a[1],by);if(f>Math.PI/2)f-=Math.PI;if(f<-Math.PI/2)f+=Math.PI;return f};
  let f=turn([c,-s]);if(o.kind==='lamp'){const g=turn([s,c]);if(Math.abs(g)<Math.abs(f))f=g}
  q=times(around(...w,f*lies),q)
 }
 const m=grid(q),[X,Y,Z]=[shape.c[0]-o.x,shape.c[1]-(o.cut||0),shape.c[2]-o.z];
 return{p:[0,1,2].map(i=>A[i]+m[i*3]*X+m[i*3+1]*Y+m[i*3+2]*Z),q,done:!o.track.steps&&t*HZ>=T.length-1}
}
// Куда летит высокое: низ уходит прочь от бампера чуть быстрее, чем машина ехала до удара, а вбок — вместе с ней.
// Грузовик высокий и под столбом не проедет: фонарь он отбрасывает вбок, в ту сторону, которой задел.
// V — скорость удара, n — прочь от бампера, v — скорость задетого места, X и Z — где оно от середины машины.
function felled(o,V,nx,nz,vx,vz,X,Z,now,body){
 const e=V*1.15-vx*nx-vz*nz,b=body.hl>3&&!o.hang?(Z*nx-X*nz<0?-1:1)*V*.55:0,x=vx+nx*e-nz*b,z=vz+nz*e+nx*b,round=v=>Math.round(v*1e3)/1e3;
 return{id:o.solid.id,at:now,dir:round(Math.atan2(z,x)),way:0,v:round(hyp(x,z)),bend:body.hl>3?-1:0}
}
const holds=(o,r)=>r.bend>0&&!!KINDS[o.kind].lean;
// Где точка предмета, если он стоит в позе P: за неё держится провод. c — середина предмета, item.shape.c.
const place=(P,c,p)=>{const m=grid(P.q),d=p.map((v,i)=>v-c[i]);return[0,1,2].map(i=>P.p[i]+m[i*3]*d[0]+m[i*3+1]*d[1]+m[i*3+2]*d[2])};
// Провод длиной size от a до b из n отрезков: концы отрезков подряд, x,y,z. Лишняя длина провисает и ложится на снег.
function cable(a,b,size,n,ground){
 const l=len3(a.map((v,i)=>b[i]-v)),sag=Math.sqrt(Math.max(0,3*l*(size-l)/8)),out=[];
 for(let i=0;i<n;i++)for(const u of [i/n,(i+1)/n]){const p=between(a,b,u);p[1]-=4*u*(1-u)*sag;if(u&&u<1)p[1]=Math.max(p[1],ground(p[0],p[2])+.04);out.push(...p)}
 return out
}

// ---------- Деревья ----------
// Вид — по толщине ствола: до 10, 10–15 и 15–20 см. Толще 20 см дерево не ломается ничем, поэтому вида у него нет: tree() вернёт null.
// Медленнее limp, км/ч, ствол держится за корень и ложится под машину, по ходу удара: bend больше 0, но дерево уже не твёрдое.
// Быстрее — ломается над снегом, на высоте cut: низ летит перед машиной и уходит вбок от неё, а вершина падает вперёд.
// hop — с какой скоростью сломанный низ подскакивает, м/с.
Object.assign(KINDS,{
 tree10:{loss:[[30,1],[90,1]],by:.5,turn:.3,from:5,limp:1e9},
 tree15:{loss:[[30,4],[90,4]],by:.5,turn:.3,from:10,limp:35,top:.9,tip:.2,hop:.5,cut:.25},
 tree20:{loss:[[50,8.5],[90,9.4]],by:.3,turn:.3,from:50,limp:1,top:.9,tip:.25,hop:.5,cut:.35}
});
// Как сильно сломанный низ тормозит о снег, м/с²: он зарывается, поэтому и с большой скорости едет метров десять.
const digs=v=>Math.max(60,v*v/16);
const tree=r=>r<=.05?'tree10':r<=.075?'tree15':r<=.1?'tree20':null;
// Удар по дереву: V — скорость поперёк ствола, vx и vz — скорость задетого места машины, e — на сколько оно вбок от её середины,
// wide — на сколько машина торчит в стороны.
function timber(o,V,vx,vz,e,wide,now){
 const k=KINDS[o.kind],S=hyp(vx,vz),round=x=>Math.round(x*1e3)/1e3,id=o.solid.id;
 if(V*3.6<k.limp)return{id,at:now,dir:round(Math.atan2(vz,vx)),way:0,v:round(Math.max(1,S)),bend:1.54};
 // Пока сломанный низ не затормозил и машина его не догнала, он должен уйти вбок дальше её борта.
 const side=e<0?-1:1,u=1.25*S+1,out=side*Math.min(.8*u,(wide+o.solid.r+.35-e*side)*digs(u)/(2*(u-S))),x=vx/S*u-vz/S*out,z=vz/S*u+vx/S*out;
 return{id,at:now,dir:round(Math.atan2(z,x)),way:0,v:round(hyp(x,z)),bend:0}
}
// Лечь стволом сквозь крепкое дерево или в дом нельзя: ложится чуть в сторону, а если некуда — прислоняется вершиной.
function aside(o,r,near){
 const {x,z,solid:{r:R,top:L}}=o,list=near(x,z,L).filter(b=>!b.breaks),free=a=>{
  const dx=Math.cos(a),dz=Math.sin(a);
  for(let d=.3;d<L;d+=.2)if(list.some(b=>{const X=x+dx*d-b.x,Z=z+dz*d-b.z;if(b.r)return hyp(X,Z)<b.r+R+.02;const s=Math.sin(b.yaw||0),c=Math.cos(b.yaw||0);return Math.abs(X*c-Z*s)<b.hw+R&&Math.abs(X*s+Z*c)<b.hl+R}))return d-.2;
  return L
 };
 let best=free(r.dir),dir=r.dir;for(const e of [.1,-.1,.2,-.2,.3,-.3,.45,-.45,.6,-.6]){if(best===L)break;const d=free(r.dir+e);if(d>best){best=d;dir=r.dir+e}}
 return{...r,dir:Math.round(dir*1e3)/1e3,bend:Math.round(Math.min(r.bend,Math.asin(best/L))*1e3)/1e3}
}
// Держится за корень: бампер кладёт ствол под себя, верх ложится на снег там, где он сейчас.
function laid(o,r,t,shape,ground){
 const {x,z,solid:{top:L}}=o,dx=Math.cos(r.dir),dz=Math.sin(r.dir),y=ground(x,z),up=Math.max(...[.5,1].map(k=>(ground(x+dx*L*k,z+dz*L*k)+.12-y)/(L*k)));
 const end=Math.min(r.bend,Math.PI/2-Math.atan(up)),a=Math.min(end,Math.atan((r.v*t+2*t*t)/.45)),q=around(dz,0,-dx,a),m=grid(q),[X,Y,Z]=[shape.c[0]-x,shape.c[1]-y,shape.c[2]-z];
 return{p:[x+m[0]*X+m[1]*Y+m[2]*Z,y+m[3]*X+m[4]*Y+m[5]*Z,z+m[6]*X+m[7]*Y+m[8]*Z],q,done:a>=end}
}

// Рассыпался: у каждой части своё падение. Всё берётся из общей записи и номера части, поэтому у всех игроков одинаково.
// Задетое машиной летит впереди неё и расходится в стороны, остальное валится рядом.
function scatter(o,r,near,ground){
 // Сначала его могли сдвинуть целым: base — где он стоял перед этим ударом.
 const at=r.x===undefined?o.solid:r,yaw=at.yaw||0,base=at===r?stood(o,r,ground):null,m=base&&grid(base.q);
 const dx=Math.cos(r.dir),dz=Math.sin(r.dir),nx=-dz,nz=dx,list=near(at.x+dx*r.way/2,at.z+dz*r.way/2,r.way*.8+3).filter(solidFor(o));
 const spin=m&&(([x,y,z])=>[m[0]*x+m[1]*y+m[2]*z,m[3]*x+m[4]*y+m[5]*z,m[6]*x+m[7]*y+m[8]*z]);
 o.bits.forEach((b,i)=>{
  if(b.gone)return;
  b.shape??=shapeOf({solid:o.solid,pieces:b.pieces});
  const S=base?{c:spin(b.shape.c.map((v,k)=>v-o.shape.c[k])).map((v,k)=>v+base.p[k]),pts:b.shape.pts.map(spin)}:b.shape,dice=j=>{const x=Math.sin(r.id*12.9898+i*78.233+j*37.719)*43758.5453;return x-Math.floor(x)};
  const [x,,z]=S.c,l=(x-at.x)*nx+(z-at.z)*nz-r.e,side=Math.abs(l)<.15?dice(1)<.5?-1:1:Math.sign(l),push=Math.max(.35,1-Math.max(0,Math.abs(l)-r.wide)*.5);
  const u=(r.v*(1.05+.3*dice(2))+1)*push,way=r.way*(.7+.6*dice(3))*push,meet=Math.max(.4,r.v*(u-r.v)*4*way/(u*u)),out=side*u*Math.max(.05+.25*dice(4),Math.min(1.3,(r.wide+.35-Math.abs(l))/meet)),v=hyp(u,out);
  // Ложится самой широкой стороной: доска плашмя, полено на бок.
  const sy=Math.sin(yaw),cy=Math.cos(yaw),size=f=>{let a=1e9,b=-1e9;for(const p of S.pts){const q=f(p);a=Math.min(a,q);b=Math.max(b,q)}return b-a},ex=size(p=>p[0]*cy-p[2]*sy),ey=size(p=>p[1]),ez=size(p=>p[0]*sy+p[2]*cy);
  const flat=ey<=1.2*Math.min(ex,ez),q={x,z,kind:o.kind,solid:o.solid,yaw:yaw+(ez<=ex?0:Math.PI/2),lie:flat?0:Math.PI/2},R={id:r.id+i*7.31,at:r.at,dir:Math.atan2(dz*u+nz*out,dx*u+nx*out),way:way*v/u,v,bend:0};
  R.way=path(q,R,()=>list);
  // Частей много, а высота снега стоит дорого: берём её в начале и в конце пути. Длинная доска лежит на бугре концами.
  // Лечь поперёк крутого бока большой кучи она не может: останавливается раньше.
  const a=ground(x,z),long=Math.max(ex,ez,ey)>.8,full=R.way;let c,best=1e9;
  for(let k=0;k<8&&best>.3;k++){
   const way=R.way;R.way=full*(1-k/8);const X=x+Math.cos(R.dir)*R.way,Z=z+Math.sin(R.dir)*R.way;let h=ground(X,Z),tilt=0;
   if(long){
    const g=grid(pose(q,R,1e9,S,()=>0).q),P=S.pts.map(p=>[g[0]*p[0]+g[1]*p[1]+g[2]*p[2],g[6]*p[0]+g[7]*p[1]+g[8]*p[2]]);let far=0,u=0,w=0,s=0;
    for(const [U,W] of P){const l=hyp(U,W);if(l>far){far=l;u=U;w=W}}for(const [U,W] of P)s=Math.max(s,Math.abs(U*w-W*u)/far/far);
    const A=ground(X+u*.8,Z+w*.8),B=ground(X-u*.8,Z-w*.8);h=Math.max(h,(A+B)/2);tilt=Math.abs(A-B);if(s>.3)tilt=Math.max(tilt,Math.abs(ground(X-w*s,Z+u*s)-ground(X+w*s,Z-u*s)))
   }
   if(tilt<best){best=tilt;c=h}else R.way=way
  }
  b.fly={o:q,r:R,shape:S,turn:base?.q,ground:(X,Z)=>a+(c-a)*(R.way?Math.min(1,hyp(X-x,Z-z)/R.way):1)}
 })
}

// ---------- Тяжёлое: машины под снегом ----------
// Лёгкое отлетает, и машина про него забывает. Тяжёлое весит почти как она: удар делится между двумя телами, предмет едет по
// снегу целым и всё это время остаётся для машины твёрдым. Поэтому здесь удар считается по массам, без таблицы loss, и сразу
// вместе с путём предмета: запись аварии в crash.js везёт его у себя по той же записи, что и картинка.
//   mass — сколько весит, кг, from — медленнее этого, км/ч, стоит как стена, grip — трение о снег.
// Снег на нём — части через piece(): большие, с gone, от удара пропадают, спрятанные комья слетают.
KINDS.snowcar={mass:1300,from:9,grip:.8};
// Удар по тяжёлому со скоростью v поперёк него. at — кто и куда бьёт: точка x, z, нормаль nx, nz от предмета к машине,
// k — на сколько м/с машину в этом месте меняет толчок 1 кг·м/с, from — предмет сейчас: {x,z,yaw} и, если едет, vx, vz, spin.
// {lost, turn, r} — потеря середины машины, м/с, и запись о сдвиге без at. null — стоит как стена: удар слабый или ехать некуда.
function shunt(o,v,at,near,mound){
 const {mass,from,grip}=KINDS[o.kind],{hw,hl}=o.solid,b=at.from,{nx,nz}=at;if(b.vx===undefined&&v*3.6<from)return null;
 const arm=(at.z-b.z)*nx-(at.x-b.x)*nz,ii=3/(mass*(hw*hw+hl*hl));
 // После удара расходятся: металл пружинит. Меньше .4 м/с нельзя, иначе толчок не кончится никогда.
 const J=(v+clamp(v*.25,.4,.7+.02*v))/(at.k+1/mass+arm*arm*ii),vx=(b.vx||0)-nx*J/mass,vz=(b.vz||0)-nz*J/mass,spin=(b.spin||0)-arm*J*ii;
 const round=x=>Math.round(x*1e3)/1e3,V=Math.max(.3,hyp(vx,vz)),T=Math.max(V,1.4*Math.abs(spin))/(grip*G);
 const r={id:o.solid.id,dir:round(Math.atan2(vz,vx)),way:round(V*T/2),v:round(V),bend:0,turn:round(spin*T/2),x:round(b.x),z:round(b.z),yaw:round(b.yaw||0)},e=berth(o,r,at.near||near,mound);
 if(e<1&&r.way*e<.25)return null;
 r.way=round(r.way*e);r.turn=round(r.turn*e);return{lost:J/at.m,turn:1,r}
}
// Какую долю пути тяжёлое проедет до стены. Лёгкое, которое не устоит перед ним, не мешает: его собьёт sweep(). Во что оно
// упиралось с самого начала, отпускает, но глубже не пускает. В большую кучу утыкается носом: снег там выше BUMPER.
const BUMPER=.35;
function berth(o,r,near,mound){
 const {hw,hl}=o.solid,R=hyp(hw,hl),dx=Math.cos(r.dir)*r.way,dz=Math.sin(r.dir)*r.way,A={x:0,z:0,yaw:0,hw,hl},n=Math.ceil(Math.max(r.way,Math.abs(r.turn)*R)/.1);
 const deep=(b,e)=>{A.x=r.x+dx*e;A.z=r.z+dz*e;if(hyp(A.x-b.x,A.z-b.z)>R+(b.r||hyp(b.hw,b.hl)))return 0;A.yaw=r.yaw+r.turn*e;const h=b.r?boxRound(A,b):boxBox(A,b);return h?Math.max(...h.P.map(p=>p.p)):0};
 const list=near(r.x+dx/2,r.z+dz/2,r.way/2+R+.5).filter(b=>b.id!==r.id).map(b=>[b,Math.max(.02,deep(b,0)+.002)]);
 const nose=e=>{const a=r.yaw+r.turn*e,c=Math.cos(a),s=Math.sin(a),X=Math.cos(r.dir),Z=Math.sin(r.dir),k=Math.min(hw/(Math.abs(X*c-Z*s)||1e-9),hl/(Math.abs(X*s+Z*c)||1e-9));return mound(r.x+dx*e+X*k,r.z+dz*e+Z*k)},high=mound?Math.max(BUMPER,nose(0)+.02):0;
 // Что и на каком шаге заденет. Чем короче путь, тем медленнее оно подойдёт к лёгкому, поэтому лёгкое сверяем с конца.
 const met=[];let last=n;
 for(let i=1;i<=last;i++){
  if(mound&&nose(i/n)>high)last=i-1;
  for(let k=list.length;k--;){const [b,was]=list[k];if(deep(b,i/n)<=was)continue;if(b.mass||!b.breaks)last=i-1;else{met.push([i,b]);list.splice(k,1)}}
 }
 for(let k=0;k<met.length;k++){const [i,b]=met[k];if(i<=last&&!b.breaks(r.v*Math.sqrt(1-i/last)*.8,KINDS[o.kind].mass)){last=i-1;k=-1}}
 return last/n
}
// Снег слетает от первого толчка: машину из-под него выдернуло, и он сыплется за ней и в стороны.
function shed(o,r,near,ground){
 const {x,z}=o.solid,[,dir,v]=r.snow,list=near(x,z,6).filter(b=>b.id!==r.id&&!b.breaks);
 (o.bits||[]).forEach((b,i)=>{
  if(b.gone)return;b.shape??=shapeOf({solid:o.solid,pieces:b.pieces});
  const [X,,Z]=b.shape.c,dice=j=>{const q=Math.sin(r.id*12.9898+i*78.233+j*37.719)*43758.5453;return q-Math.floor(q)},l=hyp(X-x,Z-z)||1,out=.5+1.8*dice(1),go=v*(.15+.5*dice(2));
  const vx=Math.cos(dir)*go+(X-x)/l*out,vz=Math.sin(dir)*go+(Z-z)/l*out,u=Math.max(.5,hyp(vx,vz)),q={x:X,z:Z,kind:o.kind,solid:o.solid,yaw:dice(3)*6,lie:(dice(4)-.5)*2},R={id:r.id+i*7.31,at:r.at,dir:Math.atan2(vz,vx),way:.15+u*.45,v:u,bend:0};
  R.way=path(q,R,()=>list);const a=ground(X,Z),c=ground(X+Math.cos(R.dir)*R.way,Z+Math.sin(R.dir)*R.way);
  b.fly={o:q,r:R,shape:b.shape,ground:(p,s)=>a+(c-a)*(R.way?Math.min(1,hyp(p-X,s-Z)/R.way):1)}
 })
}

// ---------- Комната друзей ----------
// Одна и та же запись у всех: по ней каждый компьютер сам кладёт предмет на то же место. Спор решает хозяин комнаты.
//   Гость сбивает предмет у себя сразу, не дожидаясь ответа, и пишет хозяину. Хозяин ставит запись себе, если она старше его
//   собственной, см. rank(), и рассылает всем. Чью запись прислал хозяин, та и верна: остальные берут её вместо своей.
//   Возвращает тоже только хозяин: когда пять минут прошли и ни у кого из друзей этого места не видно. Каждый гость сам говорит
//   ему, чего он не видит, — это idle: где его камера и куда она смотрит, больше никто не знает.
// Что для этого есть у мира:
//   w.news                номера предметов, о которых пора сообщить: сбитое здесь и, у хозяина, принятое и возвращённое. Чистит игра
//   w.letter(id)          {data, at} — письмо о предмете, как он сейчас. data — из pack(). w.reads(data) — годится ли чужое
//   w.strike(data,at,now)   у хозяина: удар гостя
//   w.heed(data,at,now)     у гостя: слово хозяина. Обе возвращают {item, rec, was}, если что-то изменилось, иначе null
//   w.enter()             гость вошёл: теперь у него мир хозяина. Сбитое в одиночку встаёт на место, кроме того, где сейчас стоит он сам
//   w.idle                что давно лежит и отсюда не видно
//
// Письмо — целые числа: метры, м/с, радианы и секунды тысячными. Когда это было, знает почта, см. share.js.
//   [id]                            стоит на месте
//   [id, k, dir, way, v, bend, …]   дальше, смотря что с ним стало, — поля из MORE, а у тяжёлого ещё три числа snow
const MAIN=['dir','way','v','bend'],MORE={6:[],8:['e','wide'],11:['e','wide','x','z','yaw'],10:['turn','x','z','yaw']};
const LIMIT={dir:7,way:2e3,v:150,bend:1.6,e:25,wide:12,turn:1e3,x:1300,z:1300,yaw:1e5};
const pack=r=>[r.id,r.k,...[...MAIN,...MORE[r.turn!==undefined?10:r.e===undefined?6:r.x===undefined?8:11]].map(f=>Math.round(r[f]*1e3)),...(r.snow||[]).map(v=>Math.round(v*1e3))];
// Запись из письма или {id}, если предмет стоит. Не похоже на письмо — undefined.
function unpack(d){
 if(!Array.isArray(d)||d.length>13||!d.every(Number.isInteger)||!(d[0]>0))return;
 if(d.length===1)return{id:d[0]};
 const heavy=d.length===13,more=MORE[heavy?10:d.length],[id,k]=d,r={id,k};if(!more||k<1||k>1e6)return;
 const names=[...MAIN,...more];for(let i=0;i<names.length;i++){const v=d[i+2]/1e3;if(Math.abs(v)>LIMIT[names[i]])return;r[names[i]]=v}
 if(r.way<0||r.v<.25||r.wide<0||r.bend<0&&r.bend!==-1)return;
 if(heavy){const [t,a,v]=r.snow=d.slice(10).map(v=>v/1e3);if(t<0||t>1e6||Math.abs(a)>7||v<0||v>150)return}
 return r
}
// Бывает ли такое с предметом этого вида: дерево не едет целым, а забор не гнётся.
function fits(o,r){
 const k=KINDS[o.kind];
 if(r.turn!==undefined)return k.mass?!!r.snow:!!k.slide&&!r.snow;
 if(k.mass)return false;
 if(k.bits)return r.e!==undefined&&r.bend===0&&(r.x===undefined||!!k.slide);
 if(r.e!==undefined||r.way&&(r.bend||k.top!==undefined||k.limp))return false;
 return r.bend>0?!!(k.bend||k.lean||k.limp):r.bend<0?k.top!==undefined&&!k.limp:!k.broad&&(!k.limp||k.top!==undefined)
}
// Что с предметом: 0 — стоит, 1 — согнут, у сдвинутого — сколько раз его толкали, сбитое насовсем — больше всего. Верна та запись,
// у которой это больше, а из равных — та, что раньше попала к хозяину. Часов здесь нет: они у всех разные.
const rank=(o,r)=>!r?0:r.turn!==undefined?r.k:holds(o,r)?1:Infinity;

// ---------- Картинка ----------
// Куски предмета в готовых сетках: {mesh,from,count} — вершины в большой сетке, {mesh} — своя отдельная сетка (рисунок на щите).
// Сетка — это mesh из three.js, но нужны от неё только массивы вершин и матрица.
function shapeOf(o){
 const all=[],{x,z,r=.3,top=1}=o.solid;
 for(const {mesh,from=0,count=mesh.geometry.attributes.position.count} of o.pieces){
  const P=mesh.geometry.attributes.position.array,m=mesh.matrixWorld.elements;
  for(let i=from*3;i<(from+count)*3;i+=3)all.push([0,1,2].map(k=>m[k]*P[i]+m[k+4]*P[i+1]+m[k+8]*P[i+2]+m[k+12]))
 }
 if(!all.length)for(const i of [-r,r])for(const j of [-r,r])all.push([x+i,0,z+j],[x+i,top,z+j]);
 const c=[0,1,2].map(k=>{let a=1e9,b=-1e9;for(const p of all){a=Math.min(a,p[k]);b=Math.max(b,p[k])}return(a+b)/2});
 return{c,pts:all.map(p=>p.map((v,k)=>v-c[k]))}
}
// Соседние куски одной сетки — один кусок.
const join=list=>list.reduce((out,q)=>{const p=out.at(-1);if(p&&p.mesh===q.mesh&&q.from!==undefined&&p.from+p.count===q.from)p.count+=q.count;else out.push(q);return out},[]);
// Ставит кусок в позу P (от pose) или на прежнее место, если P нет. Прежние вершины лежат рядом, пока предмет сбит.
// spans — что изменилось: у рассыпавшегося частей больше сотни, и соседние отдаются видеокарте одним куском, см. send().
const send=spans=>{for(const [t,list] of spans){for(const [a,b] of list)t.addUpdateRange(a,b-a);t.needsUpdate=true}};
function move(q,P,c,spans){
 const g=q.mesh.geometry,m=P&&grid(P.q);
 if(q.from===undefined){
  // Игра каждый кадр считает место сетки заново по её matrix, поэтому меняем и её.
  const {matrix,matrixWorld:M,parent}=q.mesh,e=M.elements;q.old??=[matrix.clone(),M.clone()];
  if(!P){matrix.copy(q.old[0]);M.copy(q.old[1]);q.old=null;return}
  const w=q.old[1].elements;
  for(let j=0;j<4;j++){const v=[0,1,2].map(k=>w[j*4+k]-(j>2?c[k]:0));for(let k=0;k<3;k++)e[j*4+k]=m[k*3]*v[0]+m[k*3+1]*v[1]+m[k*3+2]*v[2]+(j>2?P.p[k]:0)}
  matrix.copy(parent.matrixWorld).invert().multiply(M);return
 }
 const a=q.from*3,b=a+q.count*3,A=[g.attributes.position,g.attributes.normal];q.old??=A.map(t=>t.array.slice(a,b));
 A.forEach((t,n)=>{
  const from=q.old[n],to=t.array,C=n?[0,0,0]:c,D=n||!P?[0,0,0]:P.p;
  if(!P)to.set(from,a);
  else for(let i=0;i<from.length;i+=3){const x=from[i]-C[0],y=from[i+1]-C[1],z=from[i+2]-C[2];for(let k=0;k<3;k++)to[a+i+k]=m[k*3]*x+m[k*3+1]*y+m[k*3+2]*z+D[k]}
  if(!spans.has(t))spans.set(t,[]);
  const list=spans.get(t),s=list.find(s=>a<s[1]+6e3&&b>s[0]-6e3);if(s){s[0]=Math.min(s[0],a);s[1]=Math.max(s[1],b)}else list.push([a,b])
 });
 if(!P)q.old=null;
 // Улетевший кусок не должен пропасть вместе со своей сеткой, когда её середина за кадром.
 else if(g.boundingSphere){const s=g.boundingSphere,o=s.center;s.radius=Math.max(s.radius,hyp(P.p[0]-o.x,P.p[1]-o.y,P.p[2]-o.z)+2)}
}

// ---------- Мир ----------
// Что даёт игра:
//   number(o)      дать твёрдому вид и постоянный номер, stand(o) — поставить его в мир
//   take(o)        убрать твёрдое отовсюду: из езды, из ходьбы и с карты; возвращает функцию, которая ставит его обратно
//   near(x,z,r)    твёрдое рядом, height(x,z) — высота снега, на который ложится сбитое
//   seen(x,z,top)  есть ли кто-нибудь рядом с этим местом и видно ли там предмет высотой top
//   moved(item)    картинка сменилась надолго: предмет лёг или вернулся
//   busy(o)        стоит ли сейчас на месте твёрдого o сам игрок или его машина
//   may(id)        можно ли вернуть предмет, которого отсюда не видно: 0 — нет, иначе сколько взглядов подряд он должен быть не виден
//   park(o)        поставить твёрдое {x,z,hw,hl,yaw} там, куда предмет сдвинули; убирает его тоже take(). Пока он едет, x, z и yaw
//                  меняются на ходу, а vx и vz — его скорость
// mound(x,z) — высота большой кучи снега, м: она не твёрдое, но тяжёлое в ней встаёт.
function world({number,stand,take,near,height,mound,seen,moved,park,busy=()=>false,may=()=>1}){
 const items=new Map(),down=new Map(),rows=new Map(),made=[],news=new Set();let part=null,look=0,peek=0;
 const note=(store,from,count,item=part)=>{if(item)(store.pieces??=[]).push({item,from,count})};
 const show=(o,P)=>{const spans=new Map();for(const q of o.pieces)move(q,P,o.shape.c,spans);send(spans);o.show?.(P,P&&down.get(o.solid.id))};
 // Части рассыпавшегося через t секунд после удара. Возвращает true, когда все лежат.
 const crumble=(o,t)=>{
  const spans=new Map();let done=true;
  for(const b of o.bits){
   if(b.gone){b.shape??=shapeOf({solid:o.solid,pieces:b.pieces});for(const q of b.pieces)move(q,{p:[b.shape.c[0],-9,b.shape.c[2]],q:[0,0,0,1]},b.shape.c,spans);continue}
   const {o:i,r,ground,shape,turn}=b.fly,P=pose(i,r,t,shape,ground);done&&=P.done;if(turn)P.q=times(P.q,turn);for(const q of b.pieces)move(q,P,b.shape.c,spans)
  }
  send(spans);return done
 };
 // Сдвинутое целым: твёрдое на новом месте едет вместе с картинкой.
 // c и s — косинус и синус поворота. Их пишем сразу: запись аварии держит это же твёрдое у себя и сама его не пересчитает.
 const drive=(o,r,t)=>{
  const g=slip(o,r,t);
  const P=stood(o,g,height,r.x===o.x&&r.z===o.z?Math.min(1,t*5):1);show(o,P);o.y=P.p[1];return g.done
 };
 // ride — запись, по которой оно едет, и сколько секунд прошло: расчёт аварии продолжит этот путь сам.
 const slip=(o,r,t)=>{const g=glide(r,t);Object.assign(o.spot,{x:g.x,z:g.z,yaw:g.yaw,vx:g.done?undefined:g.vx,vz:g.done?undefined:g.vz,spin:g.done?undefined:g.spin,c:Math.cos(g.yaw),s:Math.sin(g.yaw),ride:g.done?null:{r,t}});return g};
 // Тяжёлое, которое толкнули отсюда, сбивает лёгкое на своём пути, как машина.
 const sweep=(o,now)=>{
  const s=o.spot,{vx,vz}=s,V=hyp(vx,vz);
  for(const b of near(s.x,s.z,s.reach+.3)){
   if(b===s||b.mass||!b.breaks?.(V,s.mass))continue;const h=b.r?boxRound(s,b):boxBox(s,b);if(!h)continue;
   const X=h.P.reduce((a,p)=>a+p.x,0)/h.P.length-s.x,Z=h.P.reduce((a,p)=>a+p.z,0)/h.P.length-s.z,turn=(x,z)=>[x*s.c-z*s.s,.5,x*s.s+z*s.c],d=turn(h.x,h.z);d[1]=0;
   w.knock({id:b.id,kind:b.kind,broke:V,speed:0,p:turn(X,Z),dir:d},{x:s.x,z:s.z,yaw:s.yaw,v:-s.s*vx-s.c*vz,side:s.c*vx-s.s*vz,spin:s.spin},now,{hw:s.hw,hl:s.hl})
  }
 };
 // Соседний пролёт того же ряда уже лежит.
 const loose=o=>!!o.solid.row&&rows.get(o.solid.row).some(q=>q!==o&&down.has(q.solid.id)&&hyp(q.x-o.x,q.z-o.z)<hyp(o.solid.hw||0,o.solid.hl||0)+hyp(q.solid.hw||0,q.solid.hl||0)+.3);
 // Кладёт предмет по записи r, was — прежняя. t — сколько секунд назад его сбили.
 const lay=(o,r,was,t=0)=>{
  o.shape??=shapeOf(o);if(!was||holds(o,was))o.back=holds(o,r)?()=>{}:take(o.solid);
  // Когда, куда и с какой скоростью слетел снег: секунды до этого толчка, направление, м/с.
  if(o.solid.mass){r.snow??=was?.snow?[was.snow[0]+(r.at-was.at)/1e3,was.snow[1],was.snow[2]]:[0,r.dir,r.v];if(!o.bare){o.bare=true;shed(o,r,near,height)}}
  if(r.turn!==undefined){if(!o.spot)park(o.spot={...o.solid,reach:hyp(o.solid.hw,o.solid.hl)});down.set(r.id,r);drive(o,r,t)}
  else if(o.spot){take(o.spot);o.spot=null}
  if(r.turn===undefined&&KINDS[o.kind].bits&&o.bits)scatter(o,r,near,height);
  if(KINDS[o.kind].top!==undefined&&r.bend<=0)o.track={steps:topple(o,r,near),list:[]};
  o.still=false;o.calm=0;o.end=null;down.set(r.id,r);return r
 };
 // Возвращает предмет на место.
 const stands=id=>{
  const o=items.get(id);o.track=null;if(o.spot){take(o.spot);o.spot=null;o.jam=false}
  if(o.bare){const spans=new Map();for(const b of o.bits||[])for(const q of b.pieces)move(q,null,null,spans);send(spans);o.bare=false}
  show(o,null);down.delete(id);o.back();moved(o)
 };
 // Сбито этим игроком. mine — последний толчок его, open — хозяин комнаты об этом ещё не ответил.
 const mine=r=>{if(r){const o=items.get(r.id);o.mine=o.open=true;news.add(r.id)}return r};
 const read=d=>{const r=unpack(d),o=r&&items.get(r.id);return o&&(r.dir===undefined||fits(o,r))?r:null};
 // Видно ли отсюда место предмета или то, где он лежит.
 const watched=(o,r)=>seen(o.x,o.z,o.solid.top)||seen(o.x+Math.cos(r.dir)*r.way,o.z+Math.sin(r.dir)*r.way)||o.end&&seen(o.end[0],o.end[2],o.solid.top)||o.spot&&seen(o.spot.x,o.spot.z);
 const w={items,down,note,news,idle:[],
  // Предмет, который строится сейчас: shape() в game.js помечает им свои сетки.
  get part(){return part},
  add(kind,solid,draw){const o={kind,x:solid.x,z:solid.z,yaw:solid.yaw||0,solid,pieces:[]};made.push(o);w.more(o,draw);return o},
  more(o,draw){const was=part;part=o;try{draw?.()}finally{part=was}},
  // Новая часть предмета, который строится сейчас: рисовать её через more(часть,()=>{…}), от удара она полетит сама. То, что
  // нарисовано без частей, остаётся стоять. gone — от удара пропадает: снежный ком, внутри которого спрятаны комья поменьше.
  bit(gone=false){const o=part?.of||part;if(!o)return null;const b={of:o,pieces:[],gone};(o.bits??=[]).push(b);return b},
  // То же одной строкой: нарисовать отдельную часть. Возвращает её, чтобы потом положить на неё снег.
  piece(draw,gone){const b=w.bit(gone);w.more(b,draw);return b},
  // Сетка mesh вливается в большую с вершины from: её куски переезжают. store — где большая сетка копит свои.
  merge(store,from,mesh){const {part,pieces}=mesh.userData;if(part)note(store,from,mesh.geometry.attributes.position.count,part);else for(const q of pieces||[])note(store,from+q.from,q.count,q.item)},
  start(roots=[]){
   const all=made.splice(0);
   // Прежнее твёрдое, которое теперь стоит по частям: участок забора из пролётов.
   for(const old of new Set(all.map(o=>o.solid.whole)))if(old)take(old);
   for(const o of all){
    const {solid}=o;o.cut??=KINDS[o.kind].cut;if(!solid.id){number(solid);stand(solid)}solid.mass=KINDS[o.kind].mass;solid.breaks=(v,m,rest,at)=>solid.mass?at?shunt(o,v,{...at,m},near,mound):null:o.jam&&!(o.bits&&v>CRUSH)?null:yields(o.kind,v,m,rest||o.spot?.vx!==undefined||loose(o));items.set(solid.id,o);
    if(solid.row){if(!rows.has(solid.row))rows.set(solid.row,[]);rows.get(solid.row).push(o)}
   }
   for(const root of roots)root.traverse(mesh=>{const {part,pieces}=mesh.userData;if(part)part.pieces.push({mesh});else for(const {item,from,count} of pieces||[])item.pieces.push({mesh,from,count})});
   for(const o of all){o.pieces=join(o.pieces);for(const b of o.bits||[]){b.pieces=join(b.pieces);if(!o.solid.mass)o.pieces.push(...b.pieces)}}
  },
  knock(h,a,now,body){
   const o=items.get(h.id);if(!o||down.has(h.id)&&!o.spot&&!holds(o,down.get(h.id)))return null;
   // Куда поехало тяжёлое, уже посчитал сам удар.
   if(h.push!==undefined)return h.push?mine(w.put({...h.push,at:now})):null;
   let r=launch(o,h,a,now,body,o.spot);o.shape??=shapeOf(o);
   if(r.turn!==undefined){
    const k=room(o,r,near),round=x=>Math.round(x*1e3)/1e3;
    // Ехать некуда: быстрый удар раздавит лавку о стену, а от медленного или без частей предмет сам теперь как стена.
    o.jam=r.way*k<.25;if(o.jam&&o.bits&&r.v>CRUSH){o.jam=false;return mine(w.put(launch(o,{...h,broke:99},a,now,body,o.spot)))}
    r.way=round(r.way*k);r.turn=round(r.turn*k)
   }
   else if(r.bend&&KINDS[o.kind].limp)r=aside(o,r,near);
   else if(r.bend)r.bend=KINDS[o.kind].broad?reach(o,r):r.bend;
   else if(r.way&&!KINDS[o.kind].bits)r.way=path(o,r,near);
   return mine(w.put(r))
  },
  // Удар, который предмет выдержал: фонарь от него гнётся, но стоит.
  lean(h,a,now){
   const o=items.get(h.id),k=o&&KINDS[o.kind];if(!k?.lean||h.speed<3||down.has(h.id))return null;
   const s=Math.sin(a.yaw),c=Math.cos(a.yaw),round=x=>Math.round(x*1e3)/1e3;
   return mine(w.put({id:h.id,at:now,dir:round(Math.atan2(h.dir[0]*s-h.dir[2]*c,-h.dir[0]*c-h.dir[2]*s)),way:0,v:round(h.speed),bend:round(k.lean*Math.min(1,h.speed/14))}))
  },
  // Пока машину ведёт запись удара, время толкнутого — это время записи: sec секунд с последнего толчка, now — время кадра.
  // Иначе пауза или замедление разведут картинку с расчётом.
  sync(id,sec,now){const o=items.get(id),r=down.get(id);if(o?.spot&&o.mine&&r&&!o.still){r.at=now-sec*1e3;slip(o,r,sec)}},
  // Запись о сбитом, своя или чужая. Кто сбил первым, тот и прав. Сдвинутое целым сбивают ещё раз: новая запись вместо старой.
  put(r){
   const o=items.get(r.id),was=o&&down.get(r.id);if(!o)return null;
   r.k??=(was?.k||0)+1;return rank(o,r)>rank(o,was)?lay(o,r,was):null
  },
  // Похоже ли письмо на правду: такой предмет есть, и такое с ним бывает.
  reads:d=>!!read(d),
  letter(id){const r=down.get(id);return{data:r?pack(r):[id],at:r?.at}},
  strike(d,at,now){
   const r=read(d),o=r&&items.get(r.id),was=o&&down.get(r.id);if(!r||r.dir===undefined||rank(o,r)<=rank(o,was)||r.k>(was?.k||0)+1000)return null;
   r.at=at;o.mine=false;lay(o,r,was,(now-at)/1e3);news.add(r.id);return{item:o,rec:r,was}
  },
  heed(d,at,now){
   const r=read(d);if(!r)return null;const o=items.get(r.id),was=down.get(r.id),next=r.dir===undefined?null:r;
   // Хозяин ещё не видел моего удара, а он старше.
   if(o.open&&rank(o,was)>rank(o,next))return null;
   o.open=false;if(next?was&&String(pack(was))===String(d):!was)return null;
   // Вернулось туда, где стою я, или на глазах: пока шло письмо, камера повернулась. У меня это сбито по-прежнему, пусть хозяин подождёт.
   if(!next&&(watched(o,was)||!holds(o,was)&&busy(o.solid))){o.open=true;news.add(r.id);return null}
   if(was&&!(next&&(o.spot||holds(o,was)&&!holds(o,next))))stands(r.id);
   o.mine=false;if(next){next.at=at;lay(o,next,down.get(r.id),(now-at)/1e3)}
   return{item:o,rec:next,was}
  },
  enter(){
   news.clear();
   for(const [id,r] of [...down]){const o=items.get(id);if(!holds(o,r)&&busy(o.solid)){o.open=true;news.add(id)}else stands(id)}
  },
  frame(now){
   const from=performance.now();
   for(const [id,r] of down){
    const o=items.get(id);if(o.still)continue;
    // Зашедшему сбитое достаётся пачкой и давно лежит, а посчитать падение одного дерева стоит до семи миллисекунд. Твёрдого уже нет,
    // поэтому ложится оно понемногу, по LATE миллисекунд за кадр.
    if(now-r.at>FALL&&performance.now()-from>LATE)continue;
    if(o.spot){
     const t=(now-r.at)/1000,there=drive(o,r,t);if(o.mine&&o.solid.mass&&!there)sweep(o,now);
     if((!o.bare||!o.bits||crumble(o,t+r.snow[0]))&&there){o.still=true;moved(o)}continue
    }
    if(KINDS[o.kind].bits){if(!o.bits||crumble(o,(now-r.at)/1000)){o.still=true;moved(o)}continue}
    const P=pose(o,r,(now-r.at)/1000,o.shape,height);show(o,P);if(P.done){o.still=true;o.y=P.p[1];o.end=P.p;moved(o)}
   }
   if(now>=look){
    look=now+500;
    // Снег под лежащим примяли колёсами или он виден теперь вблизи, где его высота точнее.
    for(const [id,r] of down){
     const o=items.get(id);if(!o.still||!o.spot&&KINDS[o.kind].bits)continue;
     const P=o.spot?stood(o,o.spot,height):pose(o,r,1e9,o.shape,height);o.end=P.p;if(Math.abs(P.p[1]-o.y)>.01){o.y=P.p[1];show(o,P)}
    }
   }
   if(now<peek)return;peek=now+PEEK;const idle=[];
   for(const [id,r] of down){
    const o=items.get(id);if(now-r.at<LIFE)continue;if(!o.still||watched(o,r)){o.calm=0;continue}
    if(idle.length<MOST)idle.push(id);
    const looks=may(id);o.calm=looks?o.calm+1:0;if(looks&&o.calm>=looks){stands(id);news.add(id)}
   }
   w.idle=idle
  }
 };
 return w
}
return{KINDS,LIFE,PEEK,MOST,tree,yields,launch,path,pose,place,cable,pack,unpack,world}
})();
if(typeof module==='object')module.exports=fragile;

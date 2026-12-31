// Ломкий мир: что ломается от удара, кто сбит, когда и куда упал. Без three.js и без переменных игры, поэтому его можно
// проверять в Node.js: node tools/check-fragile.mjs. В игре это fragile20 из game.js, index.html подключает файл после crash.js.
//
//   const w=fragile.world({number,stand,take,near,height,seen,moved})   один мир, все связи с игрой — эти функции, см. ниже
//   w.add(вид,{x,z,yaw,r,top},()=>{…})   при сборке мира: предмет и всё, что его рисует. more(item,()=>{…}) — дорисовать позже
//   w.start(список сеток)                мир собран: раздать номера и найти куски предметов в готовых сетках
//   w.knock(h,a,now,body)                машина a сбила предмет: h — удар с broke из carCrash.move()
//   w.frame(now)                         каждый кадр: падение и возврат
//   w.items, w.down                      номер → предмет, номер → запись о сбитом
//
// Запись о сбитом — только числа, её хватает, чтобы у всех игроков предмет лежал одинаково:
//   {id, at, dir, way, v, bend}   номер предмета; когда сбит, мс; куда летит, рад: x — cos, z — sin; сколько метров; с какой
//   скоростью, м/с; bend — угол, на который согнулся, 0 — отлетел. pose() считает по ней место и поворот в любой миг.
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
//    Один большой предмет вместо нескольких (забор из пролётов) — в start() убрать старое твёрдое через take() и дать каждому
//    пролёту своё; порядок пролётов у всех один.
// 4. Предмет рисуется не сеткой, а своим кодом (деревья, свет фонаря, провода) — дать ему item.show=(поза,запись)=>{…}. Зовётся,
//    пока предмет падает, когда под лежащим сменилась высота снега, и с null, когда он встал на место.
// 5. Строка в THINGS из tools/check-fragile.mjs. Там же проверяется, что номера одинаковые, а упавшее не висит и не в стене.
'use strict';
const fragile=(()=>{
const clamp=(x,a,b)=>x<a?a:x>b?b:x,hyp=Math.hypot,G=9.81;
// Сбитое лежит столько, мс, и встаёт на место, когда туда никто не смотрит. Перезапуск игры чинит всё: записи не сохраняются.
const LIFE=300000;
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
Object.assign(KINDS,{
 fence:{loss:[[30,3],[60,4],[90,5]],turn:.4,from:10,far:.5,hop:.35,bits:true}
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
 return{lost:Math.min(table(k.loss,v*3.6)/3.6*1300/m,v/2),turn:k.turn}
}

// ---------- Куда упадёт ----------
// Предмет летит чуть быстрее машины и в ту сторону, которой она его задела, иначе она проехала бы сквозь него.
// a — машина {x,z,yaw,v,side,spin}, h — удар: точка p в осях кузова, body — размеры {hw,hl,off} из carImpact.bodies.
function launch(o,h,a,now,body){
 const k=KINDS[o.kind],s=Math.sin(a.yaw),c=Math.cos(a.yaw),X=h.p[0]*c+h.p[2]*s,Z=h.p[2]*c-h.p[0]*s;
 let vx=c*a.side-s*a.v+a.spin*Z,vz=-c*a.v-s*a.side-a.spin*X,V=hyp(vx,vz);
 if(V<.5){V=.5;vx=-(h.dir[0]*c+h.dir[2]*s)*V;vz=-(h.dir[2]*c-h.dir[0]*s)*V}
 const id=o.solid.id,round=x=>Math.round(x*1e3)/1e3,n=[-vz/V,vx/V],wide=body.hw*Math.abs(c*n[0]-s*n[1])+body.hl*Math.abs(s*n[0]+c*n[1])+Math.abs(body.off||0);
 // Рассыпался. e — на сколько вбок от его середины прошла середина машины, wide — на сколько она торчит в стороны: части разлетаются от неё.
 if(k.bits)return{id,at:now,dir:round(Math.atan2(vz,vx)),way:round((.3+.8*V)*k.far),v:round(V),bend:0,e:round((a.x-o.x)*n[0]+(a.z-o.z)*n[1]),wide:round(wide)};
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

// ---------- Падение ----------
// Поворот — кватернион [x,y,z,w].
const around=(x,y,z,a)=>{const s=Math.sin(a/2);return[x*s,y*s,z*s,Math.cos(a/2)]};
const times=([x,y,z,w],[a,b,c,d])=>[w*a+x*d+y*c-z*b,w*b-x*c+y*d+z*a,w*c+x*b-y*a+z*d,w*d-x*a-y*b-z*c];
const grid=([x,y,z,w])=>[1-2*(y*y+z*z),2*(x*y-w*z),2*(x*z+w*y),2*(x*y+w*z),1-2*(x*x+z*z),2*(y*z-w*x),2*(x*z-w*y),2*(y*z+w*x),1-2*(x*x+y*y)];
// На какой высоте над землёй середина предмета, если он касается её нижней точкой.
const lift=(pts,q)=>{const m=grid(q);let y=0;for(const p of pts)y=Math.max(y,-(m[3]*p[0]+m[4]*p[1]+m[5]*p[2]));return y};
// Где предмет через t секунд после удара: p — середина, q — поворот от того, как он стоял, done — лёг.
// shape={c:[x,y,z],pts} — середина и крайние точки от неё, ground(x,z) — высота снега.
function pose(o,r,t,shape,ground){
 const {x,z}=o,[cx,cy,cz]=shape.c,dx=Math.cos(r.dir),dz=Math.sin(r.dir);t=Math.max(0,t);
 if(r.bend){
  // Согнутый держится за землю, бампер кладёт его под себя.
  const a=Math.min(r.bend,Math.atan(r.v*t/.45)),q=around(dz,0,-dx,a),m=grid(q),X=cx-x,Z=cz-z;
  return{p:[x+m[0]*X+m[1]*cy+m[2]*Z,m[3]*X+m[4]*cy+m[5]*Z,z+m[6]*X+m[7]*cy+m[8]*Z],q,done:a>=r.bend}
 }
 // Кувыркается вокруг своей ширины, чтобы щит знака лёг плашмя, и заодно крутится на снегу.
 const s=Math.sin(o.yaw||0),c=Math.cos(o.yaw||0),f=dx*s+dz*c<0?-1:1,{lie=Math.PI/2,hop=1}={...KINDS[o.kind],...o.lie!==undefined&&{lie:o.lie}};
 // Быстрый успевает перевернуться через голову.
 const fall=f*(r.v>21?2*Math.PI+lie:r.v>10?2*Math.PI-lie:lie),spin=((r.id*.618)%1-.5)*(1+r.v*.07),spun=(k,e)=>times(around(0,1,0,spin*e),around(c,0,-s,fall*k));
 const X=cx+dx*r.way,Z=cz+dz*r.way,low=ground(X,Z)+lift(shape.pts,spun(1,1)),up=hop*clamp(.4+.13*r.v,.5,3.4);
 // Полёт, потом один отскок. Скользит до самого конца.
 const t1=(up+Math.sqrt(up*up+2*G*Math.max(0,cy-low)))/G,vb=.3*(G*t1-up),t2=t1+2*vb/G,T=Math.max(2*r.way/r.v,t2+.1);
 if(t>=T)return{p:[X,low,Z],q:spun(1,1),done:true};
 const e=1-(1-t/T)**2,k=t<t2?1-(1-t/t2)**1.5:1,q=spun(k,e),px=cx+dx*r.way*e,pz=cz+dz*r.way*e,h=t<t1?cy+up*t-G/2*t*t:t<t2?low+vb*(t-t1)-G/2*(t-t1)**2:low;
 return{p:[px,Math.max(h,ground(px,pz)+lift(shape.pts,q)),pz],q,done:false}
}

// Рассыпался: у каждой части своё падение. Всё берётся из общей записи и номера части, поэтому у всех игроков одинаково.
// Задетое машиной летит впереди неё и расходится в стороны, остальное валится рядом.
function scatter(o,r,near,ground){
 const dx=Math.cos(r.dir),dz=Math.sin(r.dir),nx=-dz,nz=dx,list=near(o.x+dx*r.way/2,o.z+dz*r.way/2,r.way*.8+3).filter(solidFor(o));
 o.bits.forEach((b,i)=>{
  if(b.gone)return;
  const S=b.shape??=shapeOf({solid:o.solid,pieces:b.pieces}),dice=j=>{const x=Math.sin(r.id*12.9898+i*78.233+j*37.719)*43758.5453;return x-Math.floor(x)};
  const [x,,z]=S.c,l=(x-o.x)*nx+(z-o.z)*nz-r.e,side=Math.abs(l)<.15?dice(1)<.5?-1:1:Math.sign(l),push=Math.max(.35,1-Math.max(0,Math.abs(l)-r.wide)*.5);
  const u=(r.v*(1.05+.3*dice(2))+1)*push,way=r.way*(.7+.6*dice(3))*push,meet=Math.max(.4,r.v*(u-r.v)*4*way/(u*u)),out=side*u*Math.max(.05+.25*dice(4),Math.min(1.3,(r.wide+.35-Math.abs(l))/meet)),v=hyp(u,out);
  // Ложится самой широкой стороной: доска плашмя, полено на бок.
  const sy=Math.sin(o.yaw),cy=Math.cos(o.yaw),size=f=>{let a=1e9,b=-1e9;for(const p of S.pts){const q=f(p);a=Math.min(a,q);b=Math.max(b,q)}return b-a},ex=size(p=>p[0]*cy-p[2]*sy),ey=size(p=>p[1]),ez=size(p=>p[0]*sy+p[2]*cy);
  const flat=ey<=1.2*Math.min(ex,ez),q={x,z,kind:o.kind,solid:o.solid,yaw:o.yaw+(ez<=ex?0:Math.PI/2),lie:flat?0:Math.PI/2},R={id:r.id+i*7.31,at:r.at,dir:Math.atan2(dz*u+nz*out,dx*u+nx*out),way:way*v/u,v,bend:0};
  R.way=path(q,R,()=>list);
  // Частей много, а высота снега стоит дорого: берём её в начале и в конце пути.
  const a=ground(x,z),c=ground(x+Math.cos(R.dir)*R.way,z+Math.sin(R.dir)*R.way);b.fly={o:q,r:R,ground:(X,Z)=>a+(c-a)*(R.way?Math.min(1,hyp(X-x,Z-z)/R.way):1)}
 })
}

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
// spans — собрать изменившееся и отдать видеокарте одним куском: у рассыпавшегося частей больше сотни.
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
  if(spans){const s=spans.get(t);if(s){s[0]=Math.min(s[0],a);s[1]=Math.max(s[1],b)}else spans.set(t,[a,b])}
  else{t.addUpdateRange(a,b-a);t.needsUpdate=true}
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
//   seen(x,z)      есть ли кто-нибудь рядом с этим местом и видно ли его
//   moved(item)    картинка сменилась надолго: предмет лёг или вернулся
function world({number,stand,take,near,height,seen,moved}){
 const items=new Map(),down=new Map(),rows=new Map(),made=[];let part=null,look=0;
 const note=(store,from,count,item=part)=>{if(item)(store.pieces??=[]).push({item,from,count})};
 const show=(o,P)=>{for(const q of o.pieces)move(q,P,o.shape.c);o.show?.(P,P&&down.get(o.solid.id))};
 // Части рассыпавшегося через t секунд после удара. Возвращает true, когда все лежат.
 const crumble=(o,t)=>{
  const spans=new Map();let done=true;
  for(const b of o.bits){
   if(b.gone){b.shape??=shapeOf({solid:o.solid,pieces:b.pieces});for(const q of b.pieces)move(q,{p:[b.shape.c[0],-9,b.shape.c[2]],q:[0,0,0,1]},b.shape.c,spans);continue}
   const {o:i,r,ground}=b.fly,P=pose(i,r,t,b.shape,ground);done&&=P.done;for(const q of b.pieces)move(q,P,b.shape.c,spans)
  }
  for(const [t,[a,b]] of spans){t.addUpdateRange(a,b-a);t.needsUpdate=true}
  return done
 };
 // Соседний пролёт того же ряда уже лежит.
 const loose=o=>!!o.solid.row&&rows.get(o.solid.row).some(q=>q!==o&&down.has(q.solid.id)&&hyp(q.x-o.x,q.z-o.z)<hyp(o.solid.hw||0,o.solid.hl||0)+hyp(q.solid.hw||0,q.solid.hl||0)+.3);
 const w={items,down,note,
  // Предмет, который строится сейчас: shape() в game.js помечает им свои сетки.
  get part(){return part},
  add(kind,solid,draw){const o={kind,x:solid.x,z:solid.z,yaw:solid.yaw||0,solid,pieces:[]};made.push(o);w.more(o,draw);return o},
  more(o,draw){const was=part;part=o;try{draw?.()}finally{part=was}},
  // Новая часть предмета, который строится сейчас: рисовать её через more(часть,()=>{…}), от удара она полетит сама. То, что
  // нарисовано без частей, остаётся стоять. gone — от удара пропадает: снежный ком, внутри которого спрятаны комья поменьше.
  bit(gone=false){const o=part?.of||part;if(!o)return null;const b={of:o,pieces:[],gone};(o.bits??=[]).push(b);return b},
  // Сетка mesh вливается в большую с вершины from: её куски переезжают. store — где большая сетка копит свои.
  merge(store,from,mesh){const {part,pieces}=mesh.userData;if(part)note(store,from,mesh.geometry.attributes.position.count,part);else for(const q of pieces||[])note(store,from+q.from,q.count,q.item)},
  start(roots=[]){
   const all=made.splice(0);
   // Прежнее твёрдое, которое теперь стоит по частям: участок забора из пролётов.
   for(const old of new Set(all.map(o=>o.solid.whole)))if(old)take(old);
   for(const o of all){
    const {solid}=o;if(!solid.id){number(solid);stand(solid)}solid.breaks=(v,m,rest)=>yields(o.kind,v,m,rest||loose(o));items.set(solid.id,o);
    if(solid.row){if(!rows.has(solid.row))rows.set(solid.row,[]);rows.get(solid.row).push(o)}
   }
   for(const root of roots)root.traverse(mesh=>{const {part,pieces}=mesh.userData;if(part)part.pieces.push({mesh});else for(const {item,from,count} of pieces||[])item.pieces.push({mesh,from,count})});
   for(const o of all){o.pieces=join(o.pieces);for(const b of o.bits||[]){b.pieces=join(b.pieces);o.pieces.push(...b.pieces)}}
  },
  knock(h,a,now,body){
   const o=items.get(h.id);if(!o||down.has(h.id))return null;
   const r=launch(o,h,a,now,body);if(!KINDS[o.kind].bits)r.way=path(o,r,near);return w.put(r)
  },
  // Запись о сбитом, своя или чужая. Кто сбил первым, тот и прав.
  put(r){
   const o=items.get(r.id);if(!o||down.has(r.id))return null;
   o.back=take(o.solid);o.shape??=shapeOf(o);if(KINDS[o.kind].bits&&o.bits)scatter(o,r,near,height);o.still=false;down.set(r.id,r);return r
  },
  frame(now){
   for(const [id,r] of down){
    const o=items.get(id);if(o.still)continue;
    if(KINDS[o.kind].bits){if(!o.bits||crumble(o,(now-r.at)/1000)){o.still=true;moved(o)}continue}
    const P=pose(o,r,(now-r.at)/1000,o.shape,height);show(o,P);if(P.done){o.still=true;o.y=P.p[1];moved(o)}
   }
   if(now<look)return;look=now+500;
   for(const [id,r] of down){
    const o=items.get(id);
    // Снег под лежащим примяли колёсами или он виден теперь вблизи, где его высота точнее.
    if(o.still&&!KINDS[o.kind].bits){const P=pose(o,r,1e9,o.shape,height);if(Math.abs(P.p[1]-o.y)>.01){o.y=P.p[1];show(o,P)}}
    if(now-r.at<LIFE||seen(o.x,o.z)||seen(o.x+Math.cos(r.dir)*r.way,o.z+Math.sin(r.dir)*r.way))continue;
    show(o,null);down.delete(id);o.back();moved(o)
   }
  }
 };
 return w
}
return{KINDS,LIFE,yields,launch,path,pose,world}
})();
if(typeof module==='object')module.exports=fragile;

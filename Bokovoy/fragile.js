// Ломкий мир: что ломается от удара, кто сбит, когда и куда упал. Без three.js и без переменных игры, поэтому его можно
// проверять в Node.js: node tools/check-fragile.mjs. В игре это fragile20 из game.js, index.html подключает файл после crash.js.
//
//   const w=fragile.world({number,stand,take,near,height,seen,moved})   один мир, все связи с игрой — эти функции, см. ниже
//   w.add(вид,{x,z,yaw,r,top},()=>{…})   при сборке мира: предмет и всё, что его рисует. more(item,()=>{…}) — дорисовать позже
//   w.start(список сеток)                мир собран: раздать номера и найти куски предметов в готовых сетках
//   w.knock(h,a,now,body)                машина a сбила предмет: h — удар с broke из carCrash.move()
//   w.lean(h,a,now)                      то же, если предмет устоял: фонарь от такого удара гнётся
//   w.frame(now)                         каждый кадр: падение и возврат
//   w.items, w.down                      номер → предмет, номер → запись о сбитом
//
// Запись о сбитом — только числа, её хватает, чтобы у всех игроков предмет лежал одинаково:
//   {id, at, dir, way, v, bend}   номер предмета; когда сбит, мс; куда летит, рад: x — cos, z — sin; сколько метров; с какой
//   скоростью, м/с; bend — угол, на который согнулся, 0 — отлетел. pose() считает по ней место и поворот в любой миг.
// У высокого — фонаря и столба линии — way всегда 0, а v и bend значат другое, см. раздел «Высокое».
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
//    Провод или другая деталь, которая держится за предмет: fragile.place(поза,item.shape.c,точка) — где эта точка теперь.
// 5. Высокое падает стержнем, а не кувырком: в KINDS у него есть top и tip, в разделе «Высокое» — item.cut и item.hang.
// 6. Строка в THINGS из tools/check-fragile.mjs. Там же проверяется, что номера одинаковые, а упавшее не висит и не в стене.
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
function table(t,x){
 if(x<=t[0][0])return t[0][1];
 for(let i=1;i<t.length;i++)if(x<t[i][0]){const [a,b]=t[i-1],[c,d]=t[i];return b+(d-b)*(x-a)/(c-a)}
 return t.at(-1)[1]
}
// Удар по предмету со скоростью v поперёк него, машина m кг: {lost, turn} — потеря, м/с, — или null, если предмет устоял.
function yields(kind,v,m){
 const k=KINDS[kind];if(v*3.6<(k.from||0))return null;
 return{lost:Math.min(table(k.loss,v*3.6)/3.6*(1300/m)**(k.by||1),v/2),turn:k.turn}
}

// ---------- Куда упадёт ----------
// Предмет летит чуть быстрее машины и в ту сторону, которой она его задела, иначе она проехала бы сквозь него.
// a — машина {x,z,yaw,v,side,spin}, h — удар: точка p в осях кузова, body — размеры {hw,hl,off} из carImpact.bodies.
function launch(o,h,a,now,body){
 const k=KINDS[o.kind],s=Math.sin(a.yaw),c=Math.cos(a.yaw),X=h.p[0]*c+h.p[2]*s,Z=h.p[2]*c-h.p[0]*s;
 let vx=c*a.side-s*a.v+a.spin*Z,vz=-c*a.v-s*a.side-a.spin*X,V=hyp(vx,vz);
 if(V<.5){V=.5;vx=-(h.dir[0]*c+h.dir[2]*s)*V;vz=-(h.dir[2]*c-h.dir[0]*s)*V}
 if(k.top!==undefined)return felled(o,h.broke,-h.dir[0]*c-h.dir[2]*s,h.dir[0]*s-h.dir[2]*c,vx,vz,X,Z,now,body);
 const id=o.solid.id,round=x=>Math.round(x*1e3)/1e3;
 if(k.bend&&h.broke*3.6<k.bend)return{id,at:now,dir:round(Math.atan2(vz,vx)),way:0,v:round(Math.max(1,V)),bend:round(Math.min(1.45,.75+h.broke*.09))};
 // n — вбок от пути машины, e — где там удар, E — на сколько она торчит в стороны, b — прочь от задетого места кузова.
 const nx=-vz/V,nz=vx/V,e=X*nx+Z*nz,E=body.hw*Math.abs(c*nx-s*nz)+body.hl*Math.abs(s*nx+c*nz)+Math.abs(body.off||0),bx=-h.dir[0]*c-h.dir[2]*s,bz=h.dir[0]*s-h.dir[2]*c;
 // Уходит в ближнюю сторону, но не внутрь борта.
 let side=e<0?-1:1;if((bx*nx+bz*nz)*side<-.25)side=-side;
 // meet — где машина догонит уже замедлившийся предмет: к этому месту он должен уйти вбок дальше её борта.
 const u=1.25*V+1,way=(.3+.8*V)*k.far,meet=V*(u-V)*4*way/(u*u),out=side*u*Math.min(2,Math.max(0,E+(o.solid.r||.3)+.35-e*side)/meet);
 let x=vx/V*u+nx*out,z=vz/V*u+nz*out;const into=Math.max(0,.5-(x-vx)*bx-(z-vz)*bz);x+=bx*into;z+=bz*into;
 const l=hyp(x,z);return{id,at:now,dir:round(Math.atan2(z,x)),way:round(way*l/u),v:round(l),bend:0}
}
// Сколько метров до первой стены или ствола по пути. Ломкое не мешает: стопка покрышек разлетается вся.
function path(o,r,near){
 const dx=Math.cos(r.dir),dz=Math.sin(r.dir),half=r.way/2,list=near(o.x+dx*half,o.z+dz*half,half+1).filter(b=>!b.breaks);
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
 if(o.track&&r.bend<=0)return tower(o,r,t,shape,ground);
 if(r.bend){
  // Согнутый держится за землю, бампер кладёт его под себя.
  const a=holds(o,r)?r.bend*(1-Math.exp(-6*t)*Math.cos(11*t)):Math.min(r.bend,Math.atan(r.v*t/.45)),q=around(dz,0,-dx,a),m=grid(q),X=cx-x,Z=cz-z;
  return{p:[x+m[0]*X+m[1]*cy+m[2]*Z,m[3]*X+m[4]*cy+m[5]*Z,z+m[6]*X+m[7]*cy+m[8]*Z],q,done:holds(o,r)?t>1.2:a>=r.bend}
 }
 // Кувыркается вокруг своей ширины, чтобы щит знака лёг плашмя, и заодно крутится на снегу.
 const s=Math.sin(o.yaw||0),c=Math.cos(o.yaw||0),f=dx*s+dz*c<0?-1:1,{lie=Math.PI/2,hop=1}=KINDS[o.kind];
 // Быстрый успевает перевернуться через голову.
 const fall=f*(r.v>21?2*Math.PI+lie:r.v>10?2*Math.PI-lie:lie),spin=((r.id*.618)%1-.5)*(1+r.v*.07),spun=(k,e)=>times(around(0,1,0,spin*e),around(c,0,-s,fall*k));
 const X=cx+dx*r.way,Z=cz+dz*r.way,low=ground(X,Z)+lift(shape.pts,spun(1,1)),up=hop*clamp(.4+.13*r.v,.5,3.4);
 // Полёт, потом один отскок. Скользит до самого конца.
 const t1=(up+Math.sqrt(up*up+2*G*Math.max(0,cy-low)))/G,vb=.3*(G*t1-up),t2=t1+2*vb/G,T=Math.max(2*r.way/r.v,t2+.1);
 if(t>=T)return{p:[X,low,Z],q:spun(1,1),done:true};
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
 const k=KINDS[o.kind],low=o.cut||0,high=o.hang?o.hang[0][1]:o.solid.top,L=high-low,dx=Math.cos(r.dir),dz=Math.sin(r.dir),truck=r.bend<0,dt=1/HZ/SUB;
 const kick=truck&&o.hang?1.5:1,top=truck&&!o.hang?1.1:k.top,P=[[o.x,low,o.z],[o.x,high,o.z]],v=[[dx*r.v*kick,.5+.05*r.v,dz*r.v*kick],[dx*r.v*top,0,dz*r.v*top]],floor=[.1,k.tip];
 const walls=near(o.x,o.z,L+r.v).filter(b=>b.hw&&!b.breaks&&b.id>0).map(b=>({...b,s:Math.sin(b.yaw||0),c:Math.cos(b.yaw||0),far:hyp(b.hw,b.hl)+.2}));
 // Проводов к соседу несколько, считать хватит одного. С двух сторон верх они держат крепко и на повороте линии.
 const ropes=[];for(const h of o.hang||[])if(ropes.every(e=>hyp(e[0]-h[0],e[2]-h[2])>5))ropes.push(h);
 const grip=ropes.length>1&&(ropes[0][0]-o.x)*(ropes[1][0]-o.x)+(ropes[0][2]-o.z)*(ropes[1][2]-o.z)<0?2.3:0;
 let q=[0,0,0,1],was=[0,1,0],calm=0;
 for(let n=0;n<(o.hang?5:7)*HZ*SUB&&calm<15;n++){
  if(n%SUB===0){const [A,B]=P,u=A.map((a,i)=>(B[i]-a)/L),l=len3(u);for(let i=0;i<3;i++)u[i]/=l;q=times(arc(was,u),q);was=u;yield{A:[...A],B:[...B],q}}
  const t=n*dt,old=P.map(p=>[...p]),up=(P[1][1]-P[0][1])/L;
  // Встал на попа — перевесит в ту сторону, куда летел.
  const tip=!o.hang&&t>.5&&Math.abs(up)>.75?up>0?1:0:-1;if(tip>=0){v[tip][0]+=dx*4*dt;v[tip][2]+=dz*4*dt}
  P.forEach((p,e)=>{v[e][1]-=G*dt;for(let i=0;i<3;i++)p[i]+=v[e][i]*dt});
  const X=(P[0][0]+P[1][0])/2,Z=(P[0][2]+P[1][2])/2,beside=walls.filter(b=>hyp(X-b.x,Z-b.z)<L/2+b.far);
  for(let it=0;it<6;it++){
   const [A,B]=P,d=A.map((a,i)=>B[i]-a),l=len3(d),m=(l-L)/l/2;for(let i=0;i<3;i++){A[i]+=d[i]*m;B[i]-=d[i]*m}
   // Провод не тянется, но и не толкает.
   if(o.hang)B[1]=Math.min(B[1],high+.3);
   for(const [x,y,z,rope] of ropes)tie(B,x,y,z,rope);if(grip)tie(B,o.x,high,o.z,grip);
   for(const b of beside)for(let s=0;s<=1;s+=.2){
    const p=between(A,B,s);if(p[1]>b.top)continue;
    const X=p[0]-b.x,Z=p[2]-b.z,x=X*b.c-Z*b.s,z=X*b.s+Z*b.c,ex=b.hw+.1-Math.abs(x),ez=b.hl+.1-Math.abs(z),ey=b.top-p[1];if(ex<0||ez<0)continue;
    const g=x<0?-1:1,h=z<0?-1:1,to=ey<ex&&ey<ez?[0,ey,0]:ex<ez?[ex*g*b.c,0,-ex*g*b.s]:[ez*h*b.s,0,ez*h*b.c],w=(1-s)**2+s**2;
    for(let i=0;i<3;i++){A[i]+=to[i]*(1-s)/w;B[i]+=to[i]*s/w}
   }
   P.forEach((p,e)=>p[1]=Math.max(p[1],floor[e]*Math.min(1,t*4)))
  }
  let fast=0,slam=1;
  P.forEach((p,e)=>{for(let i=0;i<3;i++)v[e][i]=(p[i]-old[e][i])/dt;if(p[1]<floor[e]+.01&&old[e][1]-p[1]>2*dt)slam=o.hang?.35:.6});
  P.forEach((p,e)=>{
   // В снегу он скользит недалеко, удар о него гасит полёт. Провода не дают закинуть низ выше верха.
   const down=p[1]<floor[e]+.01,flat=hyp(v[e][0],v[e][2]),drag=down?Math.max(0,1-9*dt/Math.max(flat,1e-6)):1;
   const air=slam*(1-dt*((o.hang?!e&&v[0][1]>0?.3+14*clamp(1.6-up*2.6,0,1):.5:t>.25?.1+(truck?.15:.05)*len3(v[e]):.1)+(o.hang||Math.abs(up)<.2?Math.max(0,t-3)*4:0)));
   v[e][0]*=drag*air;v[e][2]*=drag*air;v[e][1]*=air;fast=Math.max(fast,len3(v[e]))
  });
  calm=fast<.08&&t>1?calm+1:0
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
 if(lies){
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
// Ставит кусок в позу P (от pose) или на прежнее место, если P нет. Прежние вершины лежат рядом, пока предмет сбит.
function move(q,P,c){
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
  t.addUpdateRange(a,b-a);t.needsUpdate=true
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
function world({number,stand,take,near,height,seen,moved}){
 const items=new Map(),down=new Map(),made=[];let part=null,look=0;
 const note=(store,from,count,item=part)=>{if(item)(store.pieces??=[]).push({item,from,count})};
 const show=(o,P)=>{for(const q of o.pieces)move(q,P,o.shape.c);o.show?.(P,P&&down.get(o.solid.id))};
 const w={items,down,note,
  // Предмет, который строится сейчас: shape() в game.js помечает им свои сетки.
  get part(){return part},
  add(kind,solid,draw){const o={kind,x:solid.x,z:solid.z,yaw:solid.yaw||0,solid,pieces:[]};made.push(o);w.more(o,draw);return o},
  more(o,draw){const was=part;part=o;try{draw?.()}finally{part=was}},
  // Сетка mesh вливается в большую с вершины from: её куски переезжают. store — где большая сетка копит свои.
  merge(store,from,mesh){const {part,pieces}=mesh.userData;if(part)note(store,from,mesh.geometry.attributes.position.count,part);else for(const q of pieces||[])note(store,from+q.from,q.count,q.item)},
  start(roots=[]){
   for(const o of made.splice(0)){if(!o.solid.id){number(o.solid);stand(o.solid)}o.solid.breaks=(v,m)=>yields(o.kind,v,m);items.set(o.solid.id,o)}
   for(const root of roots)root.traverse(mesh=>{const {part,pieces}=mesh.userData;if(part)part.pieces.push({mesh});else for(const {item,from,count} of pieces||[])item.pieces.push({mesh,from,count})})
  },
  knock(h,a,now,body){
   const o=items.get(h.id);if(!o||down.has(h.id)&&!holds(o,down.get(h.id)))return null;
   const r=launch(o,h,a,now,body);if(r.way)r.way=path(o,r,near);return w.put(r)
  },
  // Удар, который предмет выдержал: фонарь от него гнётся, но стоит.
  lean(h,a,now){
   const o=items.get(h.id),k=o&&KINDS[o.kind];if(!k?.lean||h.speed<3||down.has(h.id))return null;
   const s=Math.sin(a.yaw),c=Math.cos(a.yaw),round=x=>Math.round(x*1e3)/1e3;
   return w.put({id:h.id,at:now,dir:round(Math.atan2(h.dir[0]*s-h.dir[2]*c,-h.dir[0]*c-h.dir[2]*s)),way:0,v:round(h.speed),bend:round(k.lean*Math.min(1,h.speed/14))})
  },
  // Запись о сбитом, своя или чужая. Кто сбил первым, тот и прав.
  put(r){
   const o=items.get(r.id),was=o&&down.get(r.id);if(!o||was&&!(holds(o,was)&&!holds(o,r)))return null;
   o.back=holds(o,r)?()=>{}:take(o.solid);if(KINDS[o.kind].top!==undefined&&r.bend<=0)o.track={steps:topple(o,r,near),list:[]};o.shape??=shapeOf(o);o.still=false;down.set(r.id,r);return r
  },
  frame(now){
   for(const [id,r] of down){
    const o=items.get(id);if(o.still)continue;
    const P=pose(o,r,(now-r.at)/1000,o.shape,height);show(o,P);if(P.done){o.still=true;o.y=P.p[1];moved(o)}
   }
   if(now<look)return;look=now+500;
   for(const [id,r] of down){
    const o=items.get(id);
    // Снег под лежащим примяли колёсами или он виден теперь вблизи, где его высота точнее.
    if(o.still){const P=pose(o,r,1e9,o.shape,height);if(Math.abs(P.p[1]-o.y)>.01){o.y=P.p[1];show(o,P)}}
    if(now-r.at<LIFE||seen(o.x,o.z,o.solid.top))continue;
    const p=pose(o,r,1e9,o.shape,height).p;if(seen(p[0],p[2],o.solid.top))continue;
    show(o,null);down.delete(id);o.back();moved(o)
   }
  }
 };
 return w
}
return{KINDS,LIFE,yields,launch,path,pose,place,cable,world}
})();
if(typeof module==='object')module.exports=fragile;

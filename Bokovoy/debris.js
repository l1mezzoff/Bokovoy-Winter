// Обломки и осколки: что отлетело от машин, как оно летит, обо что ударяется и где лежит. Что, где и с какой скоростью отлетело,
// решает carCrash.hit(), сюда деталь приходит уже готовой сеткой из parts.js. Первая половина файла — движение: без three.js и без
// переменных игры, поэтому проверяется в Node.js: node tools/check-debris.mjs. Вторая показывает его на экране.
//
// На экране:
//   debris.add({part,m,event,body,meshes})   деталь оторвалась: event — событие расчёта, body — где кузов, meshes — её сетки
//   debris.shatter(kind,event,body)          стекло или фара осыпались крошкой
//   debris.link(env)                         мир игры, один раз; env — см. ниже
//   debris.follow(auto,c,i)                  каждый кадр, до frame(): машина, о которую бьются обломки; c — её повреждения, i — номер модели
//   debris.frame(dt)                         раз в кадр; dt — сколько прожила авария, в замедлении меньше
//   debris.seed(list)                        заранее, по частям: выбрать точки детали, пока кузов цел, чтобы отрыв ничего не стоил
//   debris.items                             обломки: {part, m — масса, кг, p, q, v, w — место, поворот, скорость и вращение в мире,
//                                            box — половины размеров, still — сколько лежит, с, больше .5 — уснул, bang — с какой
//                                            скоростью ударился в этом кадре, м/с, g — группа на экране}
//   debris.stir(x,z,r)                       твёрдое здесь убрали, поставили или сдвинули: лежащее рядом проверит, на чём лежит
// Движение:
//   const W=debris.world(env)                один мир; W.add(…), W.chip(…), W.step(dt), W.items, W.crumbs
//   W.follow(key,{form,c,M,i})               где сейчас машина: M — 16 чисел матрицы кузова, c — её повреждения, form — форма
//   debris.finish(debris.mould(list))        форма целого кузова из его треугольников: [{part, tri}], part — имя детали или ''
//
// env — всё, что движение знает о мире:
//   height(x,z)    верх снега, каким он нарисован, м; soft(x,z) — сколько из этого рыхлого: деталь в нём тонет
//   solids(x,z,r)  твёрдое ближе r метров, то же, что у машины: carCrash.world().solids
//   moving()       твёрдое, которое едет прямо сейчас: сдвинутая лавка, машина под снегом
//   seen(x,z)      видно ли это место игроку: лишнее и старое пропадает только там, где не видно
//
// Как это устроено. Деталь — жёсткое тело. На ней две сетки точек: редкая встречает землю и машины, частая, через 4 см, — стволы,
// столбы и углы домов, поэтому тонкий столб не пройдёт между точками. Шаг такой, чтобы за него ничего не сдвинулось дальше 3,5 см.
// Порядок важен: сначала землю, потом машину, последним твёрдое. Ствол не уступает никогда, а зажатая между ним и машиной деталь
// уходит в мятый металл: ствол виден весь, а внутри смятого носа её не разглядеть.
// Машина для обломков — пять карт глубины: слева, справа, спереди, сзади и сверху. Они сняты с настоящего кузова, а вмятины на них
// те же, что у расчёта и вида: carCrash.carry(). Деталь рождается на своём месте, то есть внутри кузова, и каждой её точке разрешена
// глубина, на которой она родилась: глубже не зайдёт, а наружу выходит плавно.
'use strict';
const debris=(()=>{
const clamp=(v,a,b)=>v<a?a:v>b?b:v,hyp=Math.hypot,T=globalThis.THREE,crash=typeof module==='object'?require('./crash.js'):carCrash;
// Столько обломков лежит, дальше пропадают самые старые. Если все на виду, их временно бывает больше, но не больше CROWD.
// LIFE — сколько лежит обломок, с. Как и сбитое в fragile.js.
const MOST=40,CROWD=64,LIFE=300;

// ---------- Данные ----------
// e — отскок, sink — насколько продавливает рыхлый снег, 0…1, air — доля габарита, которую ловит воздух.
// up — насколько выше лежит, м. Снег на экране на 5 см выше ground07(): толстой детали это незаметно, а плоский осколок пропал бы в нём.
const KINDS={
 strip:{e:.3,sink:0,air:.35,up:.055}, // узкая планка: имя берётся из поля kind в записи детали
 bumper:{e:.24,sink:.55,air:.55},hood:{e:.16,sink:.4,air:.85},lid:{e:.16,sink:.45,air:.8},wing:{e:.18,sink:.5,air:.7},door:{e:.14,sink:.7,air:.7},mirror:{e:.3,sink:.6,air:.7},
 grille:{e:.3,sink:.35,air:.35},plate:{e:.2,sink:.2,air:.9},spoiler:{e:.25,sink:.5,air:.6},sill:{e:.25,sink:.5,air:.6},wheel:{e:.42,sink:.7,air:.8},shard:{e:.22,sink:0,air:.9,up:.055}
};
const kindOf=part=>KINDS[part.replace(/(FL|FR|RL|RR|F|R|L)$/,'')]||KINDS.spoiler;
// FAT — зазор вокруг частых точек: между ними лист тоже не заходит в ствол. STEP — путь за один шаг. OUT — как быстро рождённая
// внутри кузова деталь выходит наружу, м/с.
const FAT=.025,STEP=.035,OUT=1;

// ---------- Форма детали ----------
// Точки на поверхности не реже cell метров. tri — по девять чисел на треугольник. В from — откуда точка: треугольник и место в нём.
function grains(tri,cell,from=null){
 const lo=[9,9,9],hi=[-9,-9,-9];for(let i=0;i<tri.length;i++){const e=i%3,v=tri[i];if(v<lo[e])lo[e]=v;if(v>hi[e])hi[e]=v}
 const nx=Math.floor((hi[0]-lo[0])/cell)+2,ny=Math.floor((hi[1]-lo[1])/cell)+2,nz=Math.floor((hi[2]-lo[2])/cell)+2,used=new Uint8Array(nx*ny*nz),out=[];
 const put=(x,y,z,t,u,v)=>{const k=(Math.round((x-lo[0])/cell)*ny+Math.round((y-lo[1])/cell))*nz+Math.round((z-lo[2])/cell);if(!used[k]){used[k]=1;out.push(x,y,z);if(from)from.push(t/9,u,v)}};
 for(let t=0;t<tri.length;t+=9){
  const a=tri[t],b=tri[t+1],c=tri[t+2],ux=tri[t+3]-a,uy=tri[t+4]-b,uz=tri[t+5]-c,vx=tri[t+6]-a,vy=tri[t+7]-b,vz=tri[t+8]-c;
  const n=Math.ceil(Math.sqrt(Math.max(ux*ux+uy*uy+uz*uz,vx*vx+vy*vy+vz*vz,(ux-vx)**2+(uy-vy)**2+(uz-vz)**2))/cell)||1;
  for(let i=0;i<=n;i++)for(let j=0;j<=n-i;j++)put(a+(ux*i+vx*j)/n,b+(uy*i+vy*j)/n,c+(uz*i+vz*j)/n,t,i/n,j/n)
 }
 return Float32Array.from(out)
}
// Из них — самые далёкие друг от друга, пока до любой точки детали не останется gap метров или не наберётся most. Возвращает
// номера точек. Чем раньше точка, тем она важнее: в начале списка уже есть вся деталь, только реже. wide — сколько первых
// хватает, чтобы между ними было не больше WIDE.
const FINE=.045,WIDE=.08,LEAST=300;
// Шаг точек на детали. Мелкую, вроде решётки, удар растягивает втрое, поэтому точек на ней не меньше LEAST.
function weave(tri){
 let area=0;for(let i=0;i<tri.length;i+=9){const ux=tri[i+3]-tri[i],uy=tri[i+4]-tri[i+1],uz=tri[i+5]-tri[i+2],vx=tri[i+6]-tri[i],vy=tri[i+7]-tri[i+1],vz=tri[i+8]-tri[i+2];area+=hyp(uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx)/2}
 return clamp(Math.sqrt(area/LEAST),.012,.035)
}
function spread(P,gap=FINE,most=700){
 const n=P.length/3,d=new Float32Array(n).fill(1e9),out=[];out.wide=0;let k=0,far=-1;for(let i=0;i<n;i++){const l=P[i*3]**2+P[i*3+1]**2+P[i*3+2]**2;if(l>far){far=l;k=i}}
 while(out.length<most){
  const x=P[k*3],y=P[k*3+1],z=P[k*3+2];out.push(k);far=0;
  for(let i=0;i<n;i++){const l=(P[i*3]-x)**2+(P[i*3+1]-y)**2+(P[i*3+2]-z)**2;if(l<d[i])d[i]=l;if(d[i]>far){far=d[i];k=i}}if(!out.wide&&far<WIDE*WIDE)out.wide=out.length;if(far<gap*gap&&out.length>=LEAST||!far)break
 }
 out.wide||=out.length;return out
}
const MANY=130,pickOf=(P,l,n=l.length)=>{const o=new Float32Array(n*3);for(let i=0;i<n;i++)for(let e=0;e<3;e++)o[i*3+e]=P[l[i]*3+e];return o};
// Поверхность коробки: когда сетки нет.
function crate([a,b,c]){
 const out=[];for(const [n,u,v] of [[0,1,2],[1,2,0],[2,0,1]])for(const s of [-1,1]){const h=[a,b,c],q=(i,j)=>{const p=[0,0,0];p[n]=s*h[n];p[u]=i*h[u];p[v]=j*h[v];return p};out.push(...q(-1,-1),...q(1,-1),...q(1,1),...q(-1,-1),...q(1,1),...q(-1,1))}
 return Float32Array.from(out)
}

// ---------- Форма кузова ----------
// Пять карт: на сколько метров от осей кузова торчит металл. Слева и справа — по высоте и длине, спереди и сзади — по высоте и
// ширине, сверху — по ширине и длине. У каждой клетки — чья это деталь и что под ней: сорвёт бампер — останется балка.
const AXIS=[[1,2,0,-1],[1,2,0,1],[1,0,2,-1],[1,0,2,1],[0,2,1,1]]; // оси клетки, ось глубины и куда она смотрит
// Считается по частям: в игре — в свободное время, сразу целиком — finish().
function* mould(list){
 let X=0,Y=0,Z0=0,Z1=0,low=9;for(const {tri} of list){for(let i=0;i<tri.length;i+=3){X=Math.max(X,Math.abs(tri[i]));Y=Math.max(Y,tri[i+1]);low=Math.min(low,tri[i+1]);Z0=Math.min(Z0,tri[i+2]);Z1=Math.max(Z1,tri[i+2])}yield}
 low=Math.max(low,.16);const from=[-X-.1,low-.06,Z0-.1],d=[Math.max(.1,X/11),Math.max(.06,(Y-low)/22),Math.max(.1,(Z1-Z0)/50)],n=[2*X+.2,Y-low+.12,Z1-Z0+.2].map((l,e)=>Math.ceil(l/d[e])+1),names=[''];
 const S=AXIS.map(([a,b])=>{const N=n[a]*n[b];return{best:new Float32Array(N).fill(-9),next:new Float32Array(N).fill(-9),who:new Int16Array(N),whose:new Int16Array(N)}});
 const put=(p,id)=>{for(let s=0;s<5;s++){
  const X=AXIS[s],a=X[0],b=X[1],c=X[2],k=X[3];if(s<2&&p[0]*k<0)continue;const o=S[s],q=Math.round((p[a]-from[a])/d[a])*n[b]+Math.round((p[b]-from[b])/d[b]),v=p[c]*k;
  if(v>o.best[q]){if(o.who[q]!==id){o.next[q]=o.best[q];o.whose[q]=o.who[q]}o.best[q]=v;o.who[q]=id}else if(v>o.next[q]&&o.who[q]!==id){o.next[q]=v;o.whose[q]=id}
 }};
 const p=[0,0,0],all=[];for(const {part,tri} of list){let id=names.indexOf(part||'');if(id<0)id=names.push(part)-1;for(let at=0;at<tri.length;at+=1800){const G=grains(tri.slice(at,at+1800),.04);all.push([id,G]);for(let i=0;i<G.length;i+=3){p[0]=G[i];p[1]=G[i+1];p[2]=G[i+2];if(p[1]>=low)put(p,id)}yield}}
 // Крайняя точка клетки на наклонном листе лежит выше её середины, поэтому вместо неё берётся среднее по верхнему слою клетки.
 const sums=S.map(o=>[o.best,o.next].map(B=>({B,top:B.slice(),sum:new Float32Array(B.length),n:new Uint16Array(B.length)})));
 for(const [id,G] of all){for(let i=0;i<G.length;i+=3){if(G[i+1]<low)continue;for(let s=0;s<5;s++){const X=AXIS[s],a=X[0],b=X[1],c=X[2],k=X[3];if(s<2&&G[i]*k<0)continue;const q=Math.round((G[i+a]-from[a])/d[a])*n[b]+Math.round((G[i+b]-from[b])/d[b]),v=G[i+c]*k,m=sums[s][S[s].who[q]===id?0:1];if(v>m.top[q]-.06&&v<=m.top[q]){m.sum[q]+=v;m.n[q]++}}}yield}
 for(const l of sums)for(const m of l)for(let q=0;q<m.B.length;q++)if(m.n[q])m.B[q]=m.sum[q]/m.n[q];
 // Просветы — колёсные арки, щели и край силуэта — берут значение у соседей.
 yield;for(const [s,o] of S.entries()){const [a,b]=AXIS[s],A=n[a],B=n[b];
  if(s<2)for(let i=0;i<A;i++){let last=-1;for(let j=0;j<B;j++)if(o.best[i*B+j]>-9){if(last>=0)for(let q=last+1;q<j;q++){const u=(q-last)/(j-last);o.best[i*B+q]=o.best[i*B+last]*(1-u)+o.best[i*B+j]*u}last=j}}
  for(let pass=0;pass<2;pass++){const old=o.best.slice();for(let i=0;i<A;i++)for(let j=0;j<B;j++)if(old[i*B+j]===-9){let m=-9;for(const [x,y] of [[1,0],[-1,0],[0,1],[0,-1]])if(i+x>=0&&i+x<A&&j+y>=0&&j+y<B)m=Math.max(m,old[(i+x)*B+j+y]);o.best[i*B+j]=m}}
  yield
 }
 return{X:X+.02,low,top:Y+.03,z0:Z0-.03,z1:Z1+.03,from,d,n,S,names,mid:[0,(low+Y)/2,(Z0+Z1)/2],reach:hyp(X,(Y-low)/2,(Z1-Z0)/2)}
}
const finish=job=>{for(;;){const {done,value}=job.next();if(done)return value}};
// Тот же кузов после ударов списка c.hits и без деталей из c.lost. Новый удар считается один раз, по WORK точек за кадр: в кадр
// удара и без того много дел. Пока не досчитан, в силе прежняя форма. Возвращает, изменилась ли она.
const COVER=.006,WORK=900;
function beaten(H,c){
 const hits=c?.hits||[],lost=c?.lost||[];
 if(!H.job){if(H.n===hits.length&&H.last===hits.at(-1)&&H.lost===lost.length)return false;if(H.n>hits.length||H.n&&hits[H.n-1]!==H.last){H.P=null;H.n=0}H.job=beat(H,hits,lost);if(H.A){H.wait=2;return false}}
 if(H.wait-->0)return false;
 if(!H.job.next().done)return false;H.job=null;return true
}
function* beat(H,hits,lost){
 const f=H.form,q=[0,0,0];let left=WORK;
 // P — где сейчас каждая клетка карты, high — её высота на целом кузове, gone — на сколько она ушла вглубь.
 if(!H.P){H.P=['best','next'].map(layer=>f.S.map((o,s)=>{const [a,b,c,k]=AXIS[s],B=f.n[b],P=new Float32Array(o.best.length*3).fill(99);o[layer].forEach((v,q)=>{if(v<-8)return;P[q*3+a]=f.from[a]+f.d[a]*Math.floor(q/B);P[q*3+b]=f.from[b]+f.d[b]*(q%B);P[q*3+c]=v*k});return P}));H.high=H.P.map(l=>l.map(P=>P.slice()));H.gone=H.P.map(l=>l.map(P=>new Float32Array(P.length/3)))}
 for(;H.n<hits.length;H.n++){
  const h=H.last=hits[H.n];if(!h.depth)continue;const far=1+h.depth*2+(h.r||0),[x,,z]=h.p;
  for(let j=0;j<2;j++)for(let s=0;s<5;s++){const [,,c,k]=AXIS[s],P=H.P[j][s],D=H.gone[j][s],Y=H.high[j][s];for(let i=0;i<P.length;i+=3){
   if(P[i]>90||Math.abs(P[i]-x)>far||Math.abs(P[i+2]-z)>far)continue;if(--left<0){yield;left=WORK}
   q[0]=P[i];q[1]=P[i+1];q[2]=P[i+2];crash.carry(H.i,h,q,Y[i+1]);D[i/3]+=(q[c]-P[i+c])*k;P[i]=q[0];P[i+1]=q[1];P[i+2]=q[2]}}
 }
 H.lost=lost.length;H.A??=f.S.map(o=>new Float32Array(o.best.length));const off=f.names.map(k=>k!==''&&lost.includes(k));
 f.S.forEach((o,s)=>{const A=H.A[s],a0=H.gone[0][s],b0=H.gone[1][s],deep=s===4?.22:.12;for(let i=0;i<A.length;i++){let v=o.best[i];if(v<-8){A[i]=-9;continue}
  // Под сорванной деталью — то, что было под ней, а если там далеко пусто, то каркас чуть глубже.
  if(off[o.who[i]])v=o.next[i]>v-.3&&!off[o.whose[i]]?o.next[i]+b0[i]:v-deep+a0[i];else v+=a0[i];A[i]=v+COVER}})
}
const at=(A,n,m,a,b)=>{a=a<0?0:a>n-1.001?n-1.001:a;b=b<0?0:b>m-1.001?m-1.001:b;const i=a|0,j=b|0,p=a-i,q=b-j,o=i*m+j;return(A[o]*(1-q)+A[o+1]*q)*(1-p)+(A[o+m]*(1-q)+A[o+m+1]*q)*p};
// Глубина точки под металлом и куда из него ближе, в осях кузова. Расстояния до карт складываются, как до наклонной плоскости,
// поэтому на кромках нормаль не скачет. lift — с какой глубины ещё можно выйти вверх.
const N=[0,0,0];
function inside(H,x,y,z,lift){
 const f=H.form;if(y<f.low||y>f.top||z<f.z0||z>f.z1||x<-f.X||x>f.X)return 0;
 const [nx,ny,nz]=f.n,i=(x-f.from[0])/f.d[0],j=(y-f.from[1])/f.d[1],k=(z-f.from[2])/f.d[2],A=H.A;
 const a=at(A[x<0?0:1],ny,nz,j,k)-Math.abs(x);if(a<=0)return 0;const t=at(A[4],nx,nz,i,k)-y;if(t<=0)return 0;const e=z+at(A[2],ny,nx,j,i);if(e<=0)return 0;const r=at(A[3],ny,nx,j,i)-z;if(r<=0)return 0;
 const b=y-f.low,u=t<lift?1/(t+1e-4):0,g=b<.08?1/(b+1e-4):0,l=e<r?e:r;
 N[0]=(x<0?-1:1)/(a+1e-4);N[1]=u>g?u:-g;N[2]=(e<r?-1:1)/(l+1e-4);const m=Math.sqrt(N[0]*N[0]+N[1]*N[1]+N[2]*N[2]);N[0]/=m;N[1]/=m;N[2]/=m;return 1/m
}

// ---------- Твёрдое ----------
// Глубина точки в твёрдом o с зазором fat, нормаль — в N. Из тонкой стены точка выходит туда, где середина детали (hx,hz), а не насквозь.
function within(o,x,y,z,fat,hx,hz){
 const X=x-o.x,Z=z-o.z,up=o.top+fat-y;if(up<=0)return 0;
 if(o.r){const m=Math.sqrt(X*X+Z*Z),d=o.r+fat-m;if(d<=0)return 0;if(up<d){N[0]=N[2]=0;N[1]=1;return up}N[0]=X/(m||1);N[1]=0;N[2]=Z/(m||1);return d}
 const a=X*o.c-Z*o.s,b=X*o.s+Z*o.c,hw=o.hw+fat,hl=o.hl+fat;if(a>=hw||a<=-hw||b>=hl||b<=-hl)return 0;
 const x0=hx-o.x,z0=hz-o.z,a0=x0*o.c-z0*o.s,b0=x0*o.s+z0*o.c,A=Math.abs(a0)>=o.hw,C=Math.abs(b0)>=o.hl,ka=(A?a0:a)<0?-1:1,kc=(C?b0:b)<0?-1:1;let p=hw-a*ka,q=hl-b*kc;if(A&&!C)q=9;else if(C&&!A)p=9;
 if(up<p&&up<q){N[0]=N[2]=0;N[1]=1;return up}
 if(p<q){N[0]=o.c*ka;N[1]=0;N[2]=-o.s*ka;return p}N[0]=o.s*kc;N[1]=0;N[2]=o.c*kc;return q
}
const gapTo=(o,x,z)=>{const X=x-o.x,Z=z-o.z;if(o.r)return hyp(X,Z)-o.r;return hyp(Math.max(0,Math.abs(X*o.c-Z*o.s)-o.hw),Math.max(0,Math.abs(X*o.s+Z*o.c)-o.hl))};

// ---------- Тело ----------
// Поворот строками. Всё считается на килограмм детали: толчок j по направлению n в точке r от середины.
function pose(o){
 const {q:[x,y,z,w],R,J,inv:K,pts,r}=o;
 R[0]=1-2*(y*y+z*z);R[1]=2*(x*y-w*z);R[2]=2*(x*z+w*y);R[3]=2*(x*y+w*z);R[4]=1-2*(x*x+z*z);R[5]=2*(y*z-w*x);R[6]=2*(x*z-w*y);R[7]=2*(y*z+w*x);R[8]=1-2*(x*x+y*y);
 for(let i=0;i<9;i+=3){const a=R[i],b=R[i+1],c=R[i+2],d=a*K[0]+b*K[3]+c*K[6],e=a*K[1]+b*K[4]+c*K[7],g=a*K[2]+b*K[5]+c*K[8];J[i]=d*R[0]+e*R[1]+g*R[2];J[i+1]=d*R[3]+e*R[4]+g*R[5];J[i+2]=d*R[6]+e*R[7]+g*R[8]}
 for(let i=0;i<r.length;i+=3){const X=pts[i],Y=pts[i+1],Z=pts[i+2];r[i]=R[0]*X+R[1]*Y+R[2]*Z;r[i+1]=R[3]*X+R[4]*Y+R[5]*Z;r[i+2]=R[6]*X+R[7]*Y+R[8]*Z}
}
// Матрица, обратная к симметричной I.
function invert([a,b,c,,d,e,,,f]){const A=d*f-e*e,B=c*e-b*f,C=b*e-c*d,k=1/(a*A+b*B+c*C);return[A*k,B*k,C*k,B*k,(a*f-c*c)*k,(b*c-a*e)*k,C*k,(b*c-a*e)*k,(a*d-b*b)*k]}
const times=(M,x,y,z,o)=>{o[0]=M[0]*x+M[1]*y+M[2]*z;o[1]=M[3]*x+M[4]*y+M[5]*z;o[2]=M[6]*x+M[7]*y+M[8]*z;return o},flip=(M,x,y,z,o)=>{o[0]=M[0]*x+M[3]*y+M[6]*z;o[1]=M[1]*x+M[4]*y+M[7]*z;o[2]=M[2]*x+M[5]*y+M[8]*z;return o};
// Поворот за время h. Сохраняется момент, а не угловая скорость: поэтому лист в полёте кувыркается, а не крутится волчком.
const Q=[0,0,0];function tumble(o,h){
 const {R,w}=o;flip(R,...w,Q);times(o.I,...Q,Q);const L=times(R,...Q,[0,0,0]),e=w[0]*L[0]+w[1]*L[1]+w[2]*L[2];swing(o.q,w[0]*h,w[1]*h,w[2]*h);pose(o);times(o.J,...L,w);const g=w[0]*L[0]+w[1]*L[1]+w[2]*L[2];if(g>e){const k=Math.sqrt(e/g);w[0]*=k;w[1]*=k;w[2]*=k}
}
function swing(q,x,y,z){ // повернуть на вектор x, y, z
 const l=Math.sqrt(x*x+y*y+z*z);if(l<1e-9)return;const s=Math.sin(l/2)/l,w=Math.cos(l/2),[X,Y,Z,W]=q;x*=s;y*=s;z*=s;
 const a=w*X+x*W+y*Z-z*Y,b=w*Y-x*Z+y*W+z*X,c=w*Z+x*Y-y*X+z*W,d=w*W-x*X-y*Y-z*Z,k=1/Math.sqrt(a*a+b*b+c*c+d*d);q[0]=a*k;q[1]=b*k;q[2]=c*k;q[3]=d*k
}
// Сколько «килограммов на килограмм» приходится на направление n в точке r.
function give(J,rx,ry,rz,nx,ny,nz){const x=ry*nz-rz*ny,y=rz*nx-rx*nz,z=rx*ny-ry*nx;return 1+x*(J[0]*x+J[1]*y+J[2]*z)+y*(J[3]*x+J[4]*y+J[5]*z)+z*(J[6]*x+J[7]*y+J[8]*z)}
// Сдвиг с поворотом: точка r выходит вдоль n ровно на d.
function nudge(o,rx,ry,rz,nx,ny,nz,d){
 const {J,p}=o,j=d/give(J,rx,ry,rz,nx,ny,nz),x=(ry*nz-rz*ny)*j,y=(rz*nx-rx*nz)*j,z=(rx*ny-ry*nx)*j;p[0]+=nx*j;p[1]+=ny*j;p[2]+=nz*j;
 let a=J[0]*x+J[1]*y+J[2]*z,b=J[3]*x+J[4]*y+J[5]*z,c=J[6]*x+J[7]*y+J[8]*z;const l=Math.sqrt(a*a+b*b+c*c),k=l>.2?.2/l:1;swing(o.q,a*k,b*k,c*k);pose(o)
}

// ---------- Касания одного шага ----------
// Сначала собираются все точки, которые во что-то вошли, потом из них остаются самая глубокая и самые далёкие от неё.
const B=new Float64Array(7*4096),ON=Array.from({length:48},()=>({rx:0,ry:0,rz:0,nx:0,ny:0,nz:0,ux:0,uy:0,uz:0,ax:0,ay:0,az:0,bx:0,by:0,bz:0,kn:0,ka:0,kb:0,goal:0,mu:0,N:0,A:0,B:0}));let bn=0,cn=0;
const put=(rx,ry,rz,d)=>{const i=bn*7;if(i+7>B.length)return;B[i]=rx;B[i+1]=ry;B[i+2]=rz;B[i+3]=N[0];B[i+4]=N[1];B[i+5]=N[2];B[i+6]=d;bn++};
const U=[0,0,0],still=()=>{U[0]=U[1]=U[2]=0};
function meet(o,most,e,mu,speed){
 for(let k=0;k<most&&k<bn;k++){
  let best=-1,far=-1;for(let i=0;i<bn;i++){const a=i*7;if(B[a+6]<-1)continue;let m=B[a+6];if(k){m=9;for(let j=cn-k;j<cn;j++){const c=ON[j];m=Math.min(m,(B[a]-c.rx)**2+(B[a+1]-c.ry)**2+(B[a+2]-c.rz)**2)}}if(m>far){far=m;best=a}}
  if(best<0||k&&far<.0009||cn>=ON.length)break;
  const c=ON[cn++],{v,w,J}=o,rx=c.rx=B[best],ry=c.ry=B[best+1],rz=c.rz=B[best+2],nx=c.nx=B[best+3],ny=c.ny=B[best+4],nz=c.nz=B[best+5];B[best+6]=-2;speed(rx,ry,rz);c.ux=U[0];c.uy=U[1];c.uz=U[2];
  let x=v[0]+w[1]*rz-w[2]*ry-U[0],y=v[1]+w[2]*rx-w[0]*rz-U[1],z=v[2]+w[0]*ry-w[1]*rx-U[2];const V=x*nx+y*ny+z*nz;x-=V*nx;y-=V*ny;z-=V*nz;const s=Math.sqrt(x*x+y*y+z*z);
  if(s>1e-4){c.ax=x/s;c.ay=y/s;c.az=z/s}else{const k=Math.abs(ny)<.9,a=k?-nz:0,b=k?0:nz,g=k?nx:-ny,l=Math.sqrt(a*a+b*b+g*g);c.ax=a/l;c.ay=b/l;c.az=g/l}
  c.bx=ny*c.az-nz*c.ay;c.by=nz*c.ax-nx*c.az;c.bz=nx*c.ay-ny*c.ax;c.kn=1/give(J,rx,ry,rz,nx,ny,nz);c.ka=1/give(J,rx,ry,rz,c.ax,c.ay,c.az);c.kb=1/give(J,rx,ry,rz,c.bx,c.by,c.bz);
  c.goal=V<-.7?-V*e:0;c.mu=mu;c.N=c.A=c.B=0;if(-V>o.bang)o.bang=-V
 }
 bn=0
}
function push({v,w,J},c,nx,ny,nz,j){const {rx,ry,rz}=c,x=(ry*nz-rz*ny)*j,y=(rz*nx-rx*nz)*j,z=(rx*ny-ry*nx)*j;v[0]+=nx*j;v[1]+=ny*j;v[2]+=nz*j;w[0]+=J[0]*x+J[1]*y+J[2]*z;w[1]+=J[3]*x+J[4]*y+J[5]*z;w[2]+=J[6]*x+J[7]*y+J[8]*z}
function settle(o){
 const {v,w}=o;for(let it=0;it<6;it++)for(let i=0;i<cn;i++){
  const c=ON[i],{rx,ry,rz}=c,rel=(x,y,z)=>(v[0]+w[1]*rz-w[2]*ry-c.ux)*x+(v[1]+w[2]*rx-w[0]*rz-c.uy)*y+(v[2]+w[0]*ry-w[1]*rx-c.uz)*z;
  const n=Math.max(0,c.N+(c.goal-rel(c.nx,c.ny,c.nz))*c.kn),j=n-c.N;c.N=n;if(j)push(o,c,c.nx,c.ny,c.nz,j);if(!n&&!c.A&&!c.B)continue;
  let a=c.A-rel(c.ax,c.ay,c.az)*c.ka,b=c.B-rel(c.bx,c.by,c.bz)*c.kb;const f=Math.sqrt(a*a+b*b),l=c.mu*n;if(f>l){a*=l/f;b*=l/f}push(o,c,c.ax,c.ay,c.az,a-c.A);push(o,c,c.bx,c.by,c.bz,b-c.B);c.A=a;c.B=b
 }
}

// ---------- Мир обломков ----------
const DRY={height:()=>0,soft:()=>0,solids:()=>[],moving:()=>[],seen:()=>false};
function world(env={}){
 env={...DRY,...env};const items=[],crumbs=[],cars=new Map();let time=0;
 // Деталь: p и q — оси, в которых заданы её треугольники tri; без них деталь — коробка box. Вместо треугольников можно дать
 // готовые точки: fine — частые, pts — редкие. car — машина, с которой она слетела.
 function add({part,kind,m=1,p,q=[0,0,0,1],v=[0,0,0],w=[0,0,0],tri,box,pts,fine,car=null}){
  if(!fine){const t=tri||crate(box),G=grains(t,weave(t)),l=spread(G);fine=pickOf(G,l);pts=pickOf(G,l,Math.min(MANY,l.wide))}
  const G=fine,n=G.length/3,c=[0,0,0],C=new Float64Array(9),half=[0,0,0];for(let i=0;i<G.length;i++)c[i%3]+=G[i]/n;
  let reach=0;for(let i=0;i<G.length;i+=3){let l=0;for(let e=0;e<3;e++){const d=G[i+e]-=c[e];half[e]=Math.max(half[e],Math.abs(d));l+=d*d}for(let e=0;e<9;e++)C[e]+=G[i+(e/3|0)]*G[i+e%3]/n;reach=Math.max(reach,l)}
  const t=C[0]+C[4]+C[8],I=C.map((v,e)=>(e%4?0:t+.0015)-v);
  for(let i=0;i<pts.length;i++)pts[i]-=c[i%3];const few=pts,base=Math.min(few.length/3,part.startsWith('wheel')?80:46),K=KINDS[kind]||kindOf(part),a=half.map((_,e)=>.75*K.air*4*half[(e+1)%3]*half[(e+2)%3]/m);
  const o={part,m,p:[...p],q:[...q],v:[...v],w:[...w],box:half.map(x=>Math.max(.015,x)),mid:c,still:0,age:0,bang:0,
   I,inv:invert(I),reach:Math.sqrt(reach),K,drag:a,pts:few,few:base*3,fine,r:new Float32Array(few.length),R:new Float64Array(9),J:new Float64Array(9),
   al:new Float32Array(few.length/3).fill(car?9:0),car,on:null,near:null,nx:0,nz:0,nt:-9,land:null,home:null,mark:[...p,...q],long:[...p,...q],since:time,loose:0,grip:0};
  // Колесо касается земли ободом, а не точками, иначе подпрыгивало бы на них. Ось — та, вдоль которой оно тоньше всего.
  if(part.startsWith('wheel')){let a=[1,.1,.1];for(let k=0;k<50;k++){times(I,...a,a);const l=hyp(...a);a=a.map(v=>v/l)}let wide=0,R=0;for(let i=0;i<G.length;i+=3){const d=G[i]*a[0]+G[i+1]*a[1]+G[i+2]*a[2];wide=Math.max(wide,Math.abs(d));R=Math.max(R,Math.sqrt(Math.max(0,G[i]**2+G[i+1]**2+G[i+2]**2-d*d)))}o.axle=a;o.wide=wide;o.rim=R}
  pose(o);const {R}=o;for(let e=0;e<3;e++)o.p[e]+=R[e*3]*c[0]+R[e*3+1]*c[1]+R[e*3+2]*c[2];o.mark=[...o.p,...o.q];
  items.push(o);return o
 }
 // ---------- Машины ----------
 function follow(key,{form,c=null,M,i=0}){
  let H=cars.get(key);if(!H||H.form!==form)cars.set(key,H={key,form,i,n:0,last:undefined,lost:-1,P:null,A:null,job:null,M:null,fresh:true,v:[0,0,0],w:[0,0,0],at:[0,0,0],moved:true});
  H.c=c;H.next=M;H.live=true;return H
 }
 // Один кадр движения машины: скорость и вращение из двух поз. Прыжок дальше, чем можно проехать, — её переставили.
 function steer(H,dt){
  const M=H.next,O=H.M,f=H.form;if(beaten(H,H.c))H.fresh=true;while(!H.A)beaten(H,H.c);
  const mid=m=>[0,1,2].map(e=>m[e]*f.mid[0]+m[4+e]*f.mid[1]+m[8+e]*f.mid[2]+m[12+e]),b=mid(M);H.moved=false;H.jump=false;H.v.fill(0);H.w.fill(0);
  if(O){const a=mid(O),d=b.map((v,e)=>v-a[e]),l=hyp(...d);let x=0,y=0,z=0;for(let e=0;e<3;e++){const k=e*4;x+=O[k+1]*M[k+2]-O[k+2]*M[k+1];y+=O[k+2]*M[k]-O[k]*M[k+2];z+=O[k]*M[k+1]-O[k+1]*M[k]}
   const turned=hyp(x,y,z)/2;if(l>1+75*dt||turned>.9)H.jump=true;else if(l>1e-5||turned>1e-5){for(let e=0;e<3;e++)H.v[e]=d[e]/dt;H.w[0]=x/2/dt;H.w[1]=y/2/dt;H.w[2]=z/2/dt}
   }else H.jump=true;
  // Мотор качает кузов на месте, лежащее на нём от этого не просыпается: счёт идёт от позы, в которой будили в прошлый раз.
  const far=H.ref?Math.max(...[0,1,2].map(e=>Math.abs(b[e]-H.at0[e])+2*Math.abs(M[e]-H.ref[e])+2*Math.abs(M[8+e]-H.ref[8+e]))):9;if(far>.012){H.moved=true;H.ref=[...M];H.at0=b}
  H.at=b;(H.M??=new Float64Array(16)).set(M);H.live=false
 }
 // Скорость машины в точке мира.
 const ride=(H,x,y,z)=>{const {v,w,at}=H;x-=at[0];y-=at[1];z-=at[2];U[0]=v[0]+w[1]*z-w[2]*y;U[1]=v[1]+w[2]*x-w[0]*z;U[2]=v[2]+w[0]*y-w[1]*x};
 // Глубина точки мира в машине; left — сколько секунд кадра ещё впереди: машина в этот миг не доехала до своей позы.
 function hull(H,x,y,z,left,lift){
  if(left>0){ride(H,x,y,z);x+=U[0]*left;y+=U[1]*left;z+=U[2]*left}
  const M=H.M,X=x-M[12],Y=y-M[13],Z=z-M[14],d=inside(H,X*M[0]+Y*M[1]+Z*M[2],X*M[4]+Y*M[5]+Z*M[6],X*M[8]+Y*M[9]+Z*M[10],lift);
  if(d>0){const a=N[0],b=N[1],c=N[2];N[0]=M[0]*a+M[4]*b+M[8]*c;N[1]=M[1]*a+M[5]*b+M[9]*c;N[2]=M[2]*a+M[6]*b+M[10]*c}return d
 }
 const LIFT=.22;
 // ---------- Земля ----------
 // Под деталью держится клочок высот 6×6: спрашивать мир о каждой точке дорого.
 const LAND=6;
 function ground(o){
  const g=o.land,{p}=o;if(g&&Math.abs(p[0]-g.x)<g.slack&&Math.abs(p[2]-g.z)<g.slack&&time-g.t<.5)return g;
  const L=g||{h:new Float32Array(LAND*LAND),s:new Float32Array(LAND*LAND),x:0,z:0,t:0,slack:clamp(o.reach*.4,.1,.3),k:0,top:0},half=o.reach+L.slack+.02;L.x=p[0];L.z=p[2];L.t=time;L.k=2*half/(LAND-1);L.half=half;L.top=-99;
  for(let i=0;i<LAND;i++)for(let j=0;j<LAND;j++){const x=p[0]-half+i*L.k,z=p[2]-half+j*L.k,h=env.height(x,z);L.h[i*LAND+j]=h;L.s[i*LAND+j]=env.soft(x,z);if(h>L.top)L.top=h}
  return o.land=L
 }
 // Точки, которыми деталь касается земли. У стоящего колеса это две нижние точки обода: на ходу он стоит на всей ширине,
 // а без хода — на узкой середине, и колесо заваливается набок.
 const A=[0,0,0],rims=new Float32Array(6),ROLL=1.6;
 function soles(o){
  o.up=false;if(!o.axle)return o.r;times(o.R,...o.axle,A);if(Math.abs(A[1])>.9)return o.r;o.up=true;const l=1/Math.sqrt(1-A[1]*A[1]),x=A[0]*A[1]*l*o.rim,y=(A[1]*A[1]-1)*l*o.rim,z=A[2]*A[1]*l*o.rim,half=o.wide*clamp(Math.max((hyp(o.v[0],0,o.v[2])/ROLL)**2,Math.abs(A[1])*1.4),.02,1);
  for(let k=0;k<2;k++){const s=k?half:-half;rims[k*3]=x+A[0]*s;rims[k*3+1]=y+A[1]*s;rims[k*3+2]=z+A[2]*s}return rims
 }
 const S={h:0,s:0,gx:0,gz:0};
 function floor(L,x,z){
  let a=(x-L.x+L.half)/L.k,b=(z-L.z+L.half)/L.k;a=a<0?0:a>LAND-1.001?LAND-1.001:a;b=b<0?0:b>LAND-1.001?LAND-1.001:b;const i=a|0,j=b|0,u=a-i,w=b-j,k=i*LAND+j,h=L.h,p=h[k],q=h[k+1],r=h[k+LAND],t=h[k+LAND+1],s=L.s;
  S.h=(p*(1-w)+q*w)*(1-u)+(r*(1-w)+t*w)*u;S.gx=((r-p)*(1-w)+(t-q)*w)/L.k;S.gz=((q-p)*(1-u)+(t-r)*u)/L.k;S.s=(s[k]*(1-w)+s[k+1]*w)*(1-u)+(s[k+LAND]*(1-w)+s[k+LAND+1]*w)*u
 }
 // ---------- Твёрдое ----------
 function around(o){
  const {p}=o;if(!o.near||time-o.nt>.2||Math.abs(p[0]-o.nx)>.5||Math.abs(p[2]-o.nz)>.5){o.near=env.solids(p[0],p[2],o.reach+.9);o.nx=p[0];o.nz=p[2];o.nt=time}
  return o.near
 }
 // Самая глубокая частая точка в твёрдом b. Возвращает глубину, нормаль — в N, точка — в D.
 const D=[0,0,0];
 function worst(o,b,fat){
  const {R,p,fine:F}=o;let top=0,nx=0,ny=0,nz=0;const low=b.top+fat-p[1],wide=b.r?b.r+fat:hyp(b.hw,b.hl)+fat,X=p[0]-b.x,Z=p[2]-b.z;
  for(let i=0;i<F.length;i+=3){const a=F[i],c=F[i+1],d=F[i+2],x=R[0]*a+R[1]*c+R[2]*d,z=R[6]*a+R[7]*c+R[8]*d;if((X+x)*(X+x)+(Z+z)*(Z+z)>wide*wide)continue;const y=R[3]*a+R[4]*c+R[5]*d;if(y>low)continue;
   const e=within(b,p[0]+x,p[1]+y,p[2]+z,fat,p[0],p[2]);if(e>top){top=e;nx=N[0];ny=N[1];nz=N[2];D[0]=x;D[1]=y;D[2]=z}}
  N[0]=nx;N[1]=ny;N[2]=nz;return top
 }
 // Касания частых точек с b для скоростей.
 function brush(o,b,fat){
  const {R,p,fine:F}=o,low=b.top+fat-p[1];for(let i=0;i<F.length;i+=3){const a=F[i],c=F[i+1],d=F[i+2],x=R[0]*a+R[1]*c+R[2]*d,y=R[3]*a+R[4]*c+R[5]*d,z=R[6]*a+R[7]*c+R[8]*d;if(y>low)continue;const e=within(b,p[0]+x,p[1]+y,p[2]+z,fat,p[0],p[2]);if(e>0)put(x,y,z,e)}
 }
 // Выводит деталь из всего твёрдого. Если по точкам не выходит — зажало, — сдвигает её целиком в сторону home.
 function clear(o,L){
  for(let it=0;it<20;it++){
   let b=null,top=.0015,nx=0,ny=0,nz=0,rx=0,ry=0,rz=0;for(const s of L){if(gapTo(s,o.p[0],o.p[2])>o.reach+FAT)continue;const d=worst(o,s,FAT);if(d>top){top=d;b=s;nx=N[0];ny=N[1];nz=N[2];rx=D[0];ry=D[1];rz=D[2]}}
   if(!b)return;
   if(it<8){nudge(o,rx,ry,rz,nx,ny,nz,Math.min(top,.12));continue}
   // Целиком: туда, где середина детали или её машина.
   if(b.r&&ny<.5){let hx=(o.home?o.home[0]:o.p[0])-b.x,hz=(o.home?o.home[2]:o.p[2])-b.z;const l=hyp(hx,hz);if(l>.02){hx/=l;hz/=l;const X=o.p[0]+rx-b.x,Z=o.p[2]+rz-b.z,t=X*hx+Z*hz,R=b.r+FAT+.002;top=-t+Math.sqrt(Math.max(0,R*R-(X*X+Z*Z)+t*t));nx=hx;nz=hz;ny=0}}
   o.p[0]+=nx*top;o.p[1]+=ny*top;o.p[2]+=nz*top
  }
 }
 // Первый миг. На большой скорости ствол глубже вмятины, и деталь рождается с ним внутри. Толкать её за точки нельзя: она
 // прыгнула бы вбок или прошла сквозь ствол. Здесь она целиком отходит по прямой туда, где путь короче: по вмятине назад,
 // к своей машине. Каждой точке в направлении u закрыт отрезок пути, пока она внутри ствола; passed — скольким точкам
 // пришлось бы пройти сквозь него.
 const spots=[];
 function leave(o,L){
  const {R,p,fine:F}=o;for(const b of L){
   const rad=b.r+FAT+.002;if(!b.r||gapTo(b,p[0],p[2])>o.reach+FAT)continue;const X=p[0]-b.x,Z=p[2]-b.z;let n=0,held=false;
   for(let i=0;i<F.length;i+=3){if(p[1]+R[3]*F[i]+R[4]*F[i+1]+R[5]*F[i+2]>b.top+FAT)continue;const x=X+R[0]*F[i]+R[1]*F[i+1]+R[2]*F[i+2],z=Z+R[6]*F[i]+R[7]*F[i+1]+R[8]*F[i+2];spots[n++]=x;spots[n++]=z;if(x*x+z*z<rad*rad)held=true}
   if(!held)continue;
   const to=o.home||p,way=Math.atan2(to[2]-b.z,to[0]-b.x);let best=1e9,dx=0,dz=0;
   for(let k=0;k<24;k++){
    const a=way+k*Math.PI/12,ux=Math.cos(a),uz=Math.sin(a);let go=0,more=true,passed=0;
    while(more){more=false;let far=go;for(let i=0;i<n;i+=2){const c=spots[i]*uz-spots[i+1]*ux;if(c>=rad||c<=-rad)continue;const w=Math.sqrt(rad*rad-c*c),t=-spots[i]*ux-spots[i+1]*uz;if(t-w<=go&&t+w>far)far=t+w}if(far>go+1e-5){go=far;more=true}}
    for(let i=0;i<n;i+=2){const c=spots[i]*uz-spots[i+1]*ux;if(c<rad&&c>-rad){const t=-spots[i]*ux-spots[i+1]*uz-Math.sqrt(rad*rad-c*c);if(t>0&&t<go)passed++}}
    const cost=go*(1.3-.3*Math.cos(k*Math.PI/12))+4*passed/n;if(cost<best){best=cost;dx=ux*go;dz=uz*go}
   }
   p[0]+=dx;p[2]+=dz
  }
 }
 // ---------- Один кадр детали ----------
 const nip=[0,0,0];
 function live(o,dt){
  const {p,q,v,w,K,pts,al}=o,near=[];for(const H of cars.values()){const d=hyp(p[0]-H.at[0],p[1]-H.at[1],p[2]-H.at[2]),r=H.form.reach+o.reach+.3;if(d<r+(hyp(...v)+hyp(...H.v))*dt)near.push(H)}
  const fast=hyp(...v)+hyp(...w)*o.reach;let L=around(o);const close=fast*dt+o.reach+.1;let hard=L.some(b=>gapTo(b,p[0],p[2])<close+(b.vx!==undefined?.3:0));
  const g=ground(o),low=p[1]-o.reach-Math.abs(Math.min(0,v[1]))*dt-.1<g.top+.1;let pace=fast;for(const H of near)pace=Math.max(pace,fast+hyp(...H.v)+hyp(...H.w)*2);
  const n=clamp(Math.ceil(Math.max(dt/.0085,pace*dt/(hard||near.length?STEP:low?.09:9))),1,48),h=dt/n;let touched=0;
  const mine=o.car!==null&&cars.get(o.car);o.home=mine&&o.age<1?mine.at:null;if(!o.age&&L.length)leave(o,L);
  // Родилась внутри кузова — каждой точке разрешена та глубина, где она есть.
  if(near.length){for(const H of near)if(H.jump||o.car===H.key&&al[0]===9){o.car=H.key;for(let i=0;i<al.length;i++)al[i]=Math.max(0,hull(H,p[0]+o.r[i*3],p[1]+o.r[i*3+1],p[2]+o.r[i*3+2],0,LIFT))}}
  if(o.car!==null&&!near.some(H=>H.key===o.car)){o.car=null;al.fill(0)}
  for(let s=0;s<n;s++){
   const left=dt-(s+1)*h;o.age+=h;
   // Вес и воздух: лист тормозит плашмя и режет воздух ребром.
   // Зажатую между машиной и твёрдым держит трение: она не сползает.
   if(o.grip-->0&&hyp(...v)<1){const k=Math.exp(-18*h);for(let e=0;e<3;e++){v[e]*=k;w[e]*=k}}else v[1]-=9.81*h;{const {R,drag}=o;for(let e=0;e<3;e++){const u=v[0]*R[e]+v[1]*R[3+e]+v[2]*R[6+e],f=-u*Math.min(.5,drag[e]*Math.abs(u)*h);v[0]+=f*R[e];v[1]+=f*R[3+e];v[2]+=f*R[6+e]}}
   const spin=Math.exp(-.35*h);w[0]*=spin;w[1]*=spin;w[2]*=spin;
   // Что трогает деталь сейчас.
   cn=bn=0;nip.fill(0);const {r}=o;let wet=0,base=0;L=around(o);const G=ground(o);
   if(p[1]-o.reach<G.top+.02){const r=soles(o),n=Math.min(o.few,r.length);for(let i=0;i<n;i+=3){floor(G,p[0]+r[i],p[2]+r[i+2]);const y=p[1]+r[i+1],d=S.h-S.s*K.sink+(K.up||0)-y;if(y<S.h)wet++;if(d>-.004){const l=1/Math.sqrt(1+S.gx*S.gx+S.gz*S.gz);N[0]=-S.gx*l;N[1]=l;N[2]=-S.gz*l;put(r[i],r[i+1],r[i+2],d*l+.004)}}
    if(bn){still();meet(o,5,K.e*.6,.42,still);base=cn}}
   for(const H of near){for(let i=0;i<r.length;i+=3){const d=hull(H,p[0]+r[i],p[1]+r[i+1],p[2]+r[i+2],left+h,LIFT)-(o.car===H.key?al[i/3]:0);if(d>0)put(r[i],r[i+1],r[i+2],d)}
    if(bn){for(let e=0;e<3;e++)nip[e]=B[3+e];meet(o,4,K.e,.35,(x,y,z)=>ride(H,p[0]+x,p[1]+y,p[2]+z));o.on=H.key;touched|=2}}
   for(const b of L){if(gapTo(b,p[0],p[2])>o.reach+FAT+.01)continue;brush(o,b,FAT+.006);if(bn){if(nip[0]*B[3]+nip[1]*B[4]+nip[2]*B[5]<-.4)o.grip=8;meet(o,4,K.e*.8,.45,()=>{U[0]=b.vx||0;U[1]=0;U[2]=b.vz||0});touched|=4}}
   if(cn)settle(o);if(base)touched|=1;
   // Рыхлый снег тормозит всё, что в нём, плотный не даёт долго катиться.
   if(wet){const roll=o.up,k=roll?.5:wet/(o.few/3),a=Math.exp(-(roll?.35:1.6)*Math.min(1,k*2)*h),b=Math.exp(-(roll?.5:3.5)*Math.min(1,k*2+.25)*h);v[0]*=a;v[2]*=a;w[0]*=b;w[1]*=b;w[2]*=b}
   // Колесу снег мешает катиться одинаково на любом ходу, а на малом оно теряет равновесие.
   if(base&&o.up){const go=hyp(v[0],0,v[2]),c=Math.max(0,1-.9*h/(go+1e-6)),e=(1-c)*(w[0]*A[0]+w[1]*A[1]+w[2]*A[2]);v[0]*=c;v[2]*=c;for(let i=0;i<3;i++)w[i]-=A[i]*e;if(go<ROLL){const l=(A[1]<0?-1:1)*2.5*h/(hyp(A[0],0,A[2])+1e-6);w[0]-=A[2]*l;w[2]+=A[0]*l}}
   let l=hyp(...v);if(l>45)for(let e=0;e<3;e++)v[e]*=45/l;l=hyp(...w);if(l>30)for(let e=0;e<3;e++)w[e]*=30/l;
   p[0]+=v[0]*h;p[1]+=v[1]*h;p[2]+=v[2]*h;tumble(o,h);
   // Теперь место: земля, машина, последним — твёрдое.
   if(p[1]-o.reach<G.top+.02)for(let it=0;it<3;it++){const r=soles(o),n=Math.min(o.few,r.length);let top=.003,k=-1,nx=0,ny=1,nz=0;for(let i=0;i<n;i+=3){floor(G,p[0]+r[i],p[2]+r[i+2]);const l=1/Math.sqrt(1+S.gx*S.gx+S.gz*S.gz),d=(S.h-S.s*K.sink+(K.up||0)-p[1]-r[i+1])*l;if(d>top){top=d;k=i;nx=-S.gx*l;ny=l;nz=-S.gz*l}}if(k<0)break;nudge(o,r[k],r[k+1],r[k+2],nx,ny,nz,(top-.002)*.7)}
   for(const H of near){if(o.car===H.key)for(let i=0;i<al.length;i++)if(al[i]>0)al[i]=Math.max(0,al[i]-OUT*h);
    let room=.05;for(let it=0;it<3&&room>0;it++){let top=.004,k=-1,nx=0,ny=0,nz=0;for(let i=0;i<r.length;i+=3){const d=hull(H,p[0]+r[i],p[1]+r[i+1],p[2]+r[i+2],left,LIFT)-(o.car===H.key?al[i/3]:0);if(d>top){top=d;k=i;nx=N[0];ny=N[1];nz=N[2]}}if(k<0)break;const d=Math.min(room,top-.002);room-=d;nudge(o,r[k],r[k+1],r[k+2],nx,ny,nz,d)}}
   if(L.length)clear(o,L)
  }
  rest(o,dt,touched)
 }
 // Засыпает то, что полсекунды лежит на чём-то и почти не сдвинулось. Зажатое может ползти по миллиметру: ему хватает полутора
 // секунд, за которые оно ушло меньше чем на 10 см.
 const away=(o,m)=>{const {p,q}=o;return hyp(p[0]-m[0],p[1]-m[1],p[2]-m[2])+2*Math.sqrt(Math.max(0,1-(q[0]*m[3]+q[1]*m[4]+q[2]*m[5]+q[3]*m[6])**2))*o.reach};
 function rest(o,dt,touched){
  o.loose=touched?0:o.loose+dt;const creep=touched&&time-o.since>1.5,here=()=>[...o.p,...o.q];if(!(touched&2))o.on=null;
  if(creep){if(away(o,o.long)<.1)o.still=.5;o.long=here();o.since=time}else if(o.loose>.15){o.long=here();o.since=time}
  if(!(o.still>=.5)&&(!touched||away(o,o.mark)>.02)){o.still=0;o.mark=here();return}
  o.still+=dt;if(o.still>.5){o.v.fill(0);o.w.fill(0);o.bang=0}
 }
 const wake=o=>{if(o.still>0){o.still=0;o.near=o.land=null;o.mark[0]=o.long[0]=1e9;o.since=time}};
 function stir(x,z,r=1){for(const o of items)if(o.still>.5&&hyp(o.p[0]-x,o.p[2]-z)<r+o.reach)wake(o);cells.clear()}
 // ---------- Крошка ----------
 // Осколок — точка: {p, v, on — ещё движется, lie — на какой машине лежит}. Твёрдое рядом спрашивается раз на клетку 3×3 м.
 const cells=new Map();let cleared=0;
 const posts=(x,z)=>{const k=Math.floor(x/3)*65536+Math.floor(z/3);let l=cells.get(k);if(!l)cells.set(k,l=env.solids((Math.floor(x/3)+.5)*3,(Math.floor(z/3)+.5)*3,2.7));return l};
 function chip(o){o.on=true;o.lie=null;o.age=0;o.al=-1;crumbs[o.id??=crumbs.length]=o;return o}
 function fly(o,dt){
  const {p,v}=o;o.age+=dt;const air=Math.exp(-1.7*dt),near=[];v[0]*=air;v[1]=v[1]*air-9.81*dt;v[2]*=air;
  const way=hyp(...v)*dt,L=posts(p[0],p[2]),hard=L.some(b=>gapTo(b,p[0],p[2])<way+.05);for(const H of cars.values())if(hyp(p[0]-H.at[0],p[1]-H.at[1],p[2]-H.at[2])<H.form.reach+way+.3)near.push(H);
  // Родился внутри кузова — выходит наружу постепенно, как и деталь.
  if(o.al<0){o.al=0;for(const H of near)o.al=Math.max(o.al,hull(H,p[0],p[1],p[2],dt,LIFT))}
  const n=hard||near.length?clamp(Math.ceil(way/.05),1,16):1,h=dt/n;let held=null;
  for(let s=0;s<n;s++){
   p[0]+=v[0]*h;p[1]+=v[1]*h;p[2]+=v[2]*h;
   for(const H of near){const d=hull(H,p[0],p[1],p[2],dt-(s+1)*h,LIFT)-o.al;if(d<=0)continue;held=H;ride(H,p[0],p[1],p[2]);const c=Math.min(d,.03);for(let e=0;e<3;e++)p[e]+=N[e]*c;
    let x=v[0]-U[0],y=v[1]-U[1],z=v[2]-U[2];const V=x*N[0]+y*N[1]+z*N[2],b=V<0?V<-1.5?1.25:1:0,g=Math.exp(-5*h);x-=N[0]*V*b;y-=N[1]*V*b;z-=N[2]*V*b;v[0]=U[0]+x*g;v[1]=U[1]+y*g;v[2]=U[2]+z*g}
   if(hard)for(const b of L){const d=within(b,p[0],p[1],p[2],.008,p[0]-v[0],p[2]-v[2]);if(d<=0)continue;for(let e=0;e<3;e++)p[e]+=N[e]*d;const V=v[0]*N[0]+v[1]*N[1]+v[2]*N[2];if(V<0)for(let e=0;e<3;e++)v[e]=(v[e]-N[e]*V*1.25)*.7;if(N[1]===1&&hyp(...v)<.4){o.on=false;return}}
   o.al=Math.max(0,o.al-2*h)
  }
  const y=env.height(p[0],p[2])+(o.up||.004);if(p[1]<y){p[1]=y;if(v[1]<-1.4&&o.id%2){v[1]*=-.22;v[0]*=.5;v[2]*=.5}else o.on=false;return}
  // Улёгся на машину: дальше едет с ней и считается, только когда она сдвинется.
  if(held&&o.age>.4&&hyp(v[0]-U[0],v[1]-U[1],v[2]-U[2])<.15&&!held.moved){o.on=false;o.lie=held.key}else if(o.age>20){o.on=false;o.lie=held&&held.key}
 }
 function dust(dt){
  if(time-cleared>.3){cells.clear();cleared=time}
  for(const o of crumbs){if(!o)continue;if(o.lie!==null){const H=cars.get(o.lie);if(H&&!H.moved&&!H.fresh)continue;o.lie=null;o.on=true;o.age=0;o.al=0}if(o.on)fly(o,dt)}
 }
 // ---------- Порядок ----------
 // Лишнее и старое пропадает там, где его никто не видит. Если на виду лежит больше CROWD обломков, уходит самый старый.
 let tidy=0;const drop=i=>{const o=items[i];items.splice(i,1);o.gone=true;env.gone?.(o)};
 function sweep(){
  tidy=time;let spare=items.length-MOST;for(let i=0;i<items.length;i++){const o=items[i];if((spare>0||o.age>LIFE)&&(o.still>.5||o.age>5)&&!env.seen(o.p[0],o.p[2])){drop(i--);spare--}}
  while(items.length>CROWD)drop(0)
 }
 function empty(){while(items.length)drop(items.length-1);crumbs.length=0}
 function step(dt){
  if(!(dt>0))return;dt=Math.min(dt,.1);time+=dt;if(time-tidy>.25||items.length>CROWD)sweep();
  for(const [k,H] of cars){if(!H.live){cars.delete(k);for(const o of items)if(o.on===k||o.car===k){o.on=o.car=null;wake(o)}continue}steer(H,dt)}
  const go=env.moving();
  for(const o of items){
   o.bang=0;if(o.still>.5){
    for(const H of cars.values()){if(!H.moved&&!H.fresh)continue;if(hyp(o.p[0]-H.at[0],o.p[1]-H.at[1],o.p[2]-H.at[2])>H.form.reach+o.reach+.2)continue;let hit=o.on===H.key;for(let i=0;i<o.r.length&&!hit;i+=3)hit=hull(H,o.p[0]+o.r[i],o.p[1]+o.r[i+1],o.p[2]+o.r[i+2],0,LIFT)>0;if(hit){wake(o);break}}
    if(o.still>.5)for(const b of go)if(gapTo(b,o.p[0],o.p[2])<o.reach+.1){wake(o);break}
    if(o.still>.5){o.age+=dt;o.still+=dt;continue}}
   live(o,dt)}
  dust(dt);for(const H of cars.values())H.fresh=false
 }
 return{add,chip,follow,step,stir,empty,items,crumbs,env}
}
if(!T)return{world,mould,finish};

// ---------- Обломки на экране ----------
const mx=new T.Matrix4(),inv=new T.Matrix4(),v3=new T.Vector3(),q4=new T.Quaternion(),q5=new T.Quaternion(),one=new T.Vector3(1,1,1),CHIPS=900;
const W=world({gone(o){o.g.removeFromParent();for(const m of o.g.children)m.geometry.dispose()}}),{items,crumbs}=W;
// Свои копии только нужных точек: кузов мнётся дальше, а обломок остаётся каким был.
function slim(g){
 const ix=g.index.array,ids=[],map=new Int32Array(g.attributes.position.count).fill(-1),F=new Uint32Array(ix.length),o=new T.BufferGeometry();
 for(let q=0;q<ix.length;q++){const v=ix[q];if(map[v]<0){map[v]=ids.length;ids.push(v)}F[q]=map[v]}
 for(const [k,a] of Object.entries(g.attributes)){const w=a.itemSize,A=new Float32Array(ids.length*w);for(let i=0;i<ids.length;i++)for(let e=0;e<w;e++)A[i*w+e]=a.array[ids[i]*w+e];o.setAttribute(k,new T.BufferAttribute(A,w))}
 o.setIndex(new T.BufferAttribute(ids.length>65535?F:new Uint16Array(F),1));return o
}
const flat=(a,m)=>v3.set(...a).applyQuaternion(q4.setFromRotationMatrix(m)).toArray();
// Треугольники сетки подряд, по девять чисел, в осях матрицы m.
function facets(g,m,from=0,to=1/0){
 const P=g.attributes.position,ix=g.index?.array,n=Math.min(to,ix?ix.length:P.count),out=new Float32Array(Math.max(0,n-from)*3);
 for(let q=from,k=0;q<n;q++){v3.fromBufferAttribute(P,ix?ix[q]:q).applyMatrix4(m);out[k++]=v3.x;out[k++]=v3.y;out[k++]=v3.z}return out
}
// Точки деталей выбираются заранее, на целом кузове: в миг отрыва остаётся узнать, где они теперь. Записаны они при списке
// треугольников сетки: номер треугольника, место в нём и очередь. list — сетки одной детали: [{index, P — точки целого кузова}].
const seeds=new WeakMap();
function* seed(list){
 if(list.every(o=>seeds.has(o.index)))return;const all=new Float32Array(list.reduce((a,o)=>a+o.index.count,0)*3),from=[];let at=0;
 for(const o of list){o.first=at/9;for(const v of o.index.array)for(let e=0;e<3;e++)all[at++]=o.P[v*3+e]}yield;
 const G=grains(all,weave(all),from);yield;const l=spread(G);for(const o of list)seeds.set(o.index,o.out=[]);
 l.forEach((k,rank)=>{const t=from[k*3];let o=list[0];for(const q of list)if(t>=q.first)o=q;o.out.push({t:t-o.first,u:from[k*3+1],v:from[k*3+2],rank,few:rank<Math.min(MANY,l.wide)})})
}
// Где эти точки на сетке g сейчас, в осях матрицы m. turn — какая по счёту часть детали: номер держится на бампере.
function sown(g,index,m,turn,out){
 const P=g.attributes.position,ix=g.index.array;for(const {t,u,v,rank,few} of seeds.get(index)){const p=[0,0,0];[1-u-v,u,v].forEach((k,e)=>{const a=ix[t*3+e];p[0]+=P.getX(a)*k;p[1]+=P.getY(a)*k;p[2]+=P.getZ(a)*k});v3.set(...p).applyMatrix4(m);out.push({x:v3.x,y:v3.y,z:v3.z,rank:rank+turn*1e4,few})}
}
function add({part,m,event:e,body,meshes}){
 // Сетки переводятся в оси кузова: в них расчёт берёт форму, середину и вес.
 const list=meshes.map(o=>({...o,index:o.geometry.index,geometry:slim(o.geometry)})),shape={};inv.copy(body).invert();for(const o of list)o.local=new T.Matrix4().multiplyMatrices(inv,o.matrix);
 if(list.every(o=>seeds.has(o.index))){const l=[];for(const o of list)sown(o.geometry,o.index,o.local,o.turn||0,l);l.sort((a,b)=>a.rank-b.rank);const row=l=>Float32Array.from(l.flatMap(o=>[o.x,o.y,o.z]));shape.fine=row(l);shape.pts=row(l.filter(o=>o.few))}
 else{const tris=list.map(o=>facets(o.geometry,o.local)),tri=shape.tri=new Float32Array(tris.reduce((a,t)=>a+t.length,0));let at=0;for(const t of tris){tri.set(t,at);at+=t.length}}
 const g=new T.Group(),car=[...follows].find(a=>a.body.matrixWorld===body)||null;
 const o=W.add({part,kind:e.kind,m,...shape,p:v3.setFromMatrixPosition(body).toArray(),q:q5.setFromRotationMatrix(body).toArray(),v:flat(e.v,body),w:flat(e.w,body),car});o.g=g;o.voice=e.voice;o.said=o.heard=0;
 for(const q of list){const s=new T.Mesh(q.geometry,q.material);s.name=q.name;s.castShadow=q.castShadow;s.renderOrder=q.renderOrder;s.matrixAutoUpdate=false;s.matrix.copy(q.local).premultiply(mx.makeTranslation(-o.mid[0],-o.mid[1],-o.mid[2]));q.geometry.computeBoundingSphere();g.add(s)}
 g.name='debris';g.position.set(...o.p);g.quaternion.set(...o.q);scene.add(g);return o
}

// ---------- Машины ----------
// Форма кузова снимается один раз на модель и по частям, пока машина стоит или едет без аварий: к первому удару она готова.
let drilled=false;const forms=new Map(),follows=new Set(),OWN=/^(plateF|plateR|kitF|kitR|sillL|sillR|fins|wing|cabin|trunk|bay)$/;
function* metal(auto,i){
 const list=[],piece=carParts.cars[i]?.piece,pack=dents.sourceOf(i);yield;
 if(pack){
  // У моделей с известными панелями карта знает, где чья деталь. Обвес, номера и салон ей не нужны.
  for(const r of pack.rows){const [p,k,,ni]=r;if(p>18&&p<30&&p!==20)continue;const {v,ix}=dents.rowOf(pack.bytes,r),u=pack.unit||1e-4;
   for(let from=0;from<ni;from+=1500){const sets=new Map();for(let q=from;q<Math.min(ni,from+1500);q+=3){const t=[];for(let e=0;e<3;e++){const a=ix[q+e]*3;t.push(v[a]*u,v[a+1]*u,v[a+2]*u)}const id=piece?piece(p,k,(t[0]+t[3]+t[6])/3,(t[1]+t[4]+t[7])/3,(t[2]+t[5]+t[8])/3):'';let l=sets.get(id);if(!l)sets.set(id,l=[]);l.push(...t)}for(const [part,tri] of sets)list.push({part,tri});yield}}
 }else{
  auto.body.updateWorldMatrix(true,true);const skip=new Set([auto.driver,...auto.halos||[]]),all=[];(function walk(g){if(skip.has(g)||OWN.test(g.userData.detail)||!g.visible)return;if(g.isMesh&&!g.isInstancedMesh&&g.geometry.attributes.position)all.push(g);g.children.forEach(walk)})(auto.body);
  const back=auto.body.matrixWorld.clone().invert(),own=all.map(g=>[g.geometry,new T.Matrix4().multiplyMatrices(back,g.matrixWorld)]);
  for(const [g,m] of own){const n=g.index?g.index.count:g.attributes.position.count;for(let from=0;from<n;from+=6000){list.push({part:'',tri:facets(g,m,from,from+6000)});yield}}
 }
 return list.length?yield* mould(list):null
}
// Первый отрыв не должен ждать, пока браузер разгонит расчёт: в свободное время он прогоняется в отдельном мире. Начинает
// с мелочи: неразогнанный расчёт в десятки раз медленнее, и большая деталь задержала бы кадр.
function* drill(form){
 const c=crash.car(0),solid=[{x:0,z:0,r:.2,c:1,s:0,top:5},{x:3,z:0,hw:1,hl:.5,c:.8,s:.6,top:3}],D=world({solids:()=>solid}),M=new T.Matrix4();yield;
 // Копия точек: у бампера их десятки тысяч.
 const g=new T.BufferGeometry(),n=900;for(const [k,w] of [['position',3],['normal',3],['uv',2],['wear',1]])g.setAttribute(k,new T.BufferAttribute(new Float32Array(n*w),w));g.setIndex(new T.BufferAttribute(Uint32Array.from({length:n*2},(_,k)=>k*7%n),1));for(let k=0;k<30;k++){slim(g);yield}
 for(const [size,speed] of [[.1,12],[.1,13],[.25,14],[.5,15]]){
  crash.hit(c,{p:[.2,.5,-2.2],dir:[0,0,1],kind:'tree',r:.2,speed,panel:-1});yield;
  for(let t=0;t<80;t++){
   if(t%20===0){D.add({part:'hood',m:9,box:[size,size*.1,size*.6],p:[t*.03-.4,.6,.8+size],v:[0,1,-9],w:[1,2,3],car:1});for(let i=0;i<3;i++)D.chip({p:[i*.5,.6,1],v:[0,1,-9]});yield}
   D.follow(1,{form,c,M:M.makeTranslation(0,0,3-Math.min(t,20)*.04).elements});D.step(1/60);yield}
  D.empty()
 }
}
// Машина auto с повреждениями c и номером модели i стоит здесь. Звать каждый кадр до frame(): о том, кого не назвали, обломки забудут.
function follow(auto,c,i){
 follows.add(auto);if(!forms.has(i))forms.set(i,{job:metal(auto,i),form:null});const {form}=forms.get(i);auto.body.updateWorldMatrix(true,false);if(form)W.follow(auto,{form,c,i,M:auto.body.matrixWorld.elements})
}

// ---------- Крошка ----------
// Одна сетка на всё стекло и пластик. Место в ней занимают по кругу, упавшее лежит, пока его не сменит новое.
// Она скрыта, пока dents.js не дождётся её шейдера: иначе кадр, где она появилась, стоит полсекунды.
const TINT={glass:[0xcfe6df,0xb9d6d0,0xe6f3f0],clear:[0xf2f7f8,0xdfeaee,0xf2f7f8,0xf07a14],red:[0xa5141c,0x7d0b10],carbon:[0x17191c,0x22262a,0x0e1012]},SIZE={glass:[150,.42],clear:[60,.2],red:[60,.2],carbon:[9,.12]};
const tone=new T.Color();let grain=null,slot=0;
function models(){
 if(!grain){grain=new T.InstancedMesh(new T.TetrahedronGeometry(.0105),new T.MeshStandardMaterial({color:0xffffff,roughness:.22,metalness:.05,envMap:ibl,envMapIntensity:1.1}),CHIPS);grain.name='chips';grain.frustumCulled=grain.visible=false;grain.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mx.makeScale(0,0,0);for(let i=0;i<CHIPS;i++){grain.setMatrixAt(i,mx);grain.setColorAt(i,tone.set(0xffffff))}scene.add(grain)}
 return[grain]
}
function shatter(kind,e,body){
 const m=models()[0],[n,wide]=SIZE[kind],set=TINT[kind],R=Math.random,v=flat(e.v,body),side=Math.abs(e.p[0])>.6&&kind==='glass';
 for(let i=0;i<n;i++){
  const id=slot++%CHIPS,s=.6+R()*(kind==='glass'?.8:1.5),a=R()*6.283,u=R()*1.5;v3.set(e.p[0]+(R()-.5)*wide*(side?.3:kind==='glass'?2.4:1.6),e.p[1]+(R()-.5)*wide*(side?.8:.5),e.p[2]+(R()-.5)*wide*(side?2:.8)).applyMatrix4(body);
  W.chip({id,up:kind==='carbon'&&KINDS.shard.up,p:v3.toArray(),v:[v[0]*(.6+R()*.7)+Math.cos(a)*u,v[1]+(.1+R())*1.3,v[2]*(.6+R()*.7)+Math.sin(a)*u],q:[R(),R(),R(),1],w:[R()-.5,R()-.5,R()-.5].map(x=>x*30),s:kind==='carbon'?[s*(1+R()*2.2),s*.14,s*(.6+R())]:[s,s*(kind==='glass'?1:.35),s]});m.setColorAt(id,tone.set(set[i%set.length]))
 }
 m.instanceColor.needsUpdate=true
}
function frame(dt){
 const from=performance.now();for(const f of forms.values())while(f.job&&performance.now()<from+1){const {done,value}=f.job.next();if(done){if(value)f.form=value;f.job=!drilled&&value?drill(value):null;drilled||=!!value}}
 W.step(dt);follows.clear();
 for(const o of items){if(o.still>.5&&o.shown)continue;o.shown=o.still>.5;
  // Слышно первые касания, потом деталь уже только катится. Звуки — в noise.js.
  if(o.bang>1.1&&o.age-o.said>.14){if(o.heard++<(o.m>2?4:2))crashSound.part(o.voice||o.part,o.bang,o.p);o.said=o.age}
  o.g.position.set(...o.p);o.g.quaternion.set(...o.q)}
 if(!grain)return;let any=false;
 for(const o of crumbs){if(!o||!o.on&&o.shown)continue;any=true;o.shown=!o.on;if(o.lie===null&&dt)swing(o.q,o.w[0]*dt,o.w[1]*dt,o.w[2]*dt);grain.setMatrixAt(o.id,mx.compose(v3.set(...o.p),q5.set(...o.q),one.set(...o.s)))}
 one.set(1,1,1);if(any)grain.instanceMatrix.needsUpdate=true
}
// env — как в world(): мир игры. Связать один раз, до первого кадра. ready — готовы ли обломки к аварии машины i.
return{world,mould,finish,add,shatter,follow,frame,models,items,seed,stir:W.stir,ready:i=>{const f=forms.get(i);return!!f?.form&&!f.job},link:env=>{Object.assign(W.env,env)},
 clear(){W.empty();if(grain){mx.makeScale(0,0,0);for(let i=0;i<CHIPS;i++)grain.setMatrixAt(i,mx);grain.instanceMatrix.needsUpdate=true}}}
})();
if(typeof module==='object')module.exports=debris;

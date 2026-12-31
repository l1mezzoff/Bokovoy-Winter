// Большие кучи снега: высота, по которой едут колёса, и вмятины. Без three.js и без переменных игры, поэтому их можно
// проверять в Node.js: node tools/check-heaps.mjs. Как куча держит машину, решает расчёт в crash.js.
//
//   const H=snowHeaps.world()       все кучи мира
//   H.add([{pts,tri}])              куча по готовой форме: точки [x,y,z,яркость] и тройки номеров. Видимая куча и та, по которой
//                                   едут, — одни и те же числа: сетка точек через CELL метров
//   H.top(x,z), H.firm(x,z)         верх снега и плотный слой, на котором стоят колёса, м; вне куч — 0
//   H.near(x,z,r)                   куча не дальше r метров или null
//   H.press(куча,boxes,M,c)         кузов вошёл в снег: остаётся вмятина. Возвращает {v,x,y,z}, сколько снега, м³, и откуда
//   H.frame(now,seen)               раз в кадр. Пустую и невидимую кучу через пять минут снова сгребает трактор
//
// Куча: x0,z0 — первая точка, nx,nz — сколько точек, y — верх, firm — плотный слой, k — яркость, was — какой её сгребли,
// dirty — какие точки изменились с прошлой перерисовки: [i0,j0,i1,j1] или null, картинка обнуляет его сама.
'use strict';
const snowHeaps=(()=>{
const CELL=.2;
// Колесо продавливает целую кучу до этой доли высоты, как и вал у дороги.
const PACK=.72;
// Круче стенка вмятины осыпается: метров вверх на метр.
const STEEP=3.5;
// Вмятина держится столько, мс. Как и сбитое в fragile.js.
const LIFE=300000;

// Переносит форму из треугольников на сетку точек. Где куч несколько, видна верхняя.
function shape(parts){
 let a=1e9,b=-1e9,c=1e9,d=-1e9;for(const {pts} of parts)for(const [x,,z] of pts){a=Math.min(a,x);b=Math.max(b,x);c=Math.min(c,z);d=Math.max(d,z)}
 const i0=Math.floor(a/CELL)-1,j0=Math.floor(c/CELL)-1,nx=Math.ceil(b/CELL)+2-i0,nz=Math.ceil(d/CELL)+2-j0,x0=i0*CELL,z0=j0*CELL,y=new Float32Array(nx*nz).fill(-.08),k=new Float32Array(nx*nz).fill(1);
 for(const {pts,tri} of parts)for(let t=0;t<tri.length;t+=3){
  const [A,B,C]=[pts[tri[t]],pts[tri[t+1]],pts[tri[t+2]]],D=(B[2]-C[2])*(A[0]-C[0])+(C[0]-B[0])*(A[2]-C[2]);if(Math.abs(D)<1e-9)continue;
  const from=(q,o)=>Math.max(0,Math.ceil((Math.min(A[q],B[q],C[q])-o)/CELL-1e-6)),to=(q,o)=>Math.floor((Math.max(A[q],B[q],C[q])-o)/CELL+1e-6);
  for(let j=from(2,z0);j<=to(2,z0);j++)for(let i=from(0,x0);i<=to(0,x0);i++){
   const x=x0+i*CELL-C[0],z=z0+j*CELL-C[2],u=((B[2]-C[2])*x+(C[0]-B[0])*z)/D,v=((C[2]-A[2])*x+(A[0]-C[0])*z)/D,w=1-u-v;if(Math.min(u,v,w)<-1e-6)continue;
   const h=A[1]*u+B[1]*v+C[1]*w,n=j*nx+i;if(h>y[n]){y[n]=h;k[n]=(A[3]??1)*u+(B[3]??1)*v+(C[3]??1)*w}
  }
 }
 return{x0,z0,nx,nz,y,k,firm:y.map(h=>Math.max(0,h)*PACK)}
}
// Высота из сетки A в любой точке. Клетка разрезана на те же два треугольника, что и на картинке, см. drawHill() в village.js.
function level(p,A,x,z){
 const u=(x-p.x0)/CELL,v=(z-p.z0)/CELL,i=Math.floor(u),j=Math.floor(v);if(i<0||j<0||i>=p.nx-1||j>=p.nz-1)return 0;
 const a=u-i,b=v-j,n=j*p.nx+i,B=A[n+1],C=A[n+p.nx],q=a+b<1?A[n]*(1-a-b)+B*a+C*b:A[n+p.nx+1]*(a+b-1)+C*(1-a)+B*(1-b);return q>0?q:0
}
const top=(p,x,z)=>level(p,p.y,x,z),firm=(p,x,z)=>level(p,p.firm,x,z);
const copy=p=>({...p,of:p,y:p.y.slice(),firm:p.firm.slice(),dirty:null});
function touch(p,i,j,I,J){p.fresh=true;const d=p.dirty;p.dirty=d?[Math.min(d[0],i),Math.min(d[1],j),Math.max(d[2],I),Math.max(d[3],J)]:[i,j,I,J]}

// Кузов вытесняет снег: в каждой точке кучи под ним остаётся не выше его нижней стороны. Снег над машиной осыпается.
// boxes — коробки {c,e} в осях кузова, середина и половины размеров; M — поворот кузова строками, c — где начало этих осей.
function press(p,boxes,M,c){
 let I0=1e9,J0=1e9,I1=-1,J1=-1,v=0,X=0,Y=0,Z=0;const {nx,nz,x0,z0,y}=p,d=[M[3],M[4],M[5]];
 for(const {c:o,e} of boxes){
  const r=k=>Math.abs(M[k])*e[0]+Math.abs(M[k+1])*e[1]+Math.abs(M[k+2])*e[2],mid=k=>M[k]*o[0]+M[k+1]*o[1]+M[k+2]*o[2],cx=c[0]+mid(0)-x0,cz=c[2]+mid(6)-z0,rx=r(0),rz=r(6);
  const i0=Math.max(1,Math.ceil((cx-rx)/CELL)),i1=Math.min(nx-2,Math.floor((cx+rx)/CELL)),j0=Math.max(1,Math.ceil((cz-rz)/CELL)),j1=Math.min(nz-2,Math.floor((cz+rz)/CELL));
  for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
   const n=j*nx+i;if(!(y[n]>0))continue;
   // Отвесная линия через точку против коробки: на какой высоте она в неё входит.
   const wx=x0+i*CELL-c[0],wz=z0+j*CELL-c[2];let lo=-9,hi=99;
   for(let k=0;k<3;k++){
    const q=M[k]*wx-d[k]*c[1]+M[k+6]*wz-o[k];
    if(Math.abs(d[k])<1e-6){if(Math.abs(q)>e[k])hi=-99}else{const a=(-e[k]-q)/d[k],b=(e[k]-q)/d[k];lo=Math.max(lo,Math.min(a,b));hi=Math.min(hi,Math.max(a,b))}
   }
   if(lo>hi||lo>=y[n])continue;
   const h=Math.max(.02,lo),gone=y[n]-h;if(!(gone>.001))continue;
   v+=gone;X+=gone*i;Y+=gone*(y[n]+h)/2;Z+=gone*j;y[n]=h;p.firm[n]=Math.min(p.firm[n],h);
   if(i<I0)I0=i;if(i>I1)I1=i;if(j<J0)J0=j;if(j>J1)J1=j
  }
 }
 if(!v)return null;
 slump(p,I0,J0,I1,J1);return{v:v*CELL*CELL,x:x0+X/v*CELL,y:Y/v,z:z0+Z/v*CELL}
}
// Слишком крутые стенки вокруг осыпаются. Два прохода, туда и обратно, как в карте расстояний.
function slump(p,I0,J0,I1,J1){
 const {nx,nz,y}=p,i0=Math.max(1,I0-4),j0=Math.max(1,J0-4),i1=Math.min(nx-2,I1+4),j1=Math.min(nz-2,J1+4),s=STEEP*CELL;
 const fall=(n,a,b)=>{const h=Math.min(Math.max(y[a],0),Math.max(y[b],0))+s;if(y[n]>h){y[n]=h;if(p.firm[n]>h)p.firm[n]=h}};
 for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const n=j*nx+i;fall(n,n-1,n-nx)}
 for(let j=j1;j>=j0;j--)for(let i=i1;i>=i0;i--){const n=j*nx+i;fall(n,n+1,n+nx)}
 touch(p,i0,j0,i1,j1)
}
// Колесо в точке (x,z) опустилось до высоты h: под ним остаётся колея.
function tread(p,x,h,z){
 const u=(x-p.x0)/CELL,v=(z-p.z0)/CELL,R=.19/CELL;
 for(let j=Math.max(1,Math.ceil(v-R));j<=Math.min(p.nz-2,v+R);j++)for(let i=Math.max(1,Math.ceil(u-R));i<=Math.min(p.nx-2,u+R);i++){
  const n=j*p.nx+i;if((i-u)**2+(j-v)**2>R*R||!(p.firm[n]>h+.002))continue;
  p.firm[n]=Math.max(.02,h);if(p.y[n]>p.firm[n])p.y[n]=p.firm[n];touch(p,i,j,i,j)
 }
}

function world(){
 const list=[];
 const near=(x,z,r=0)=>{for(const p of list)if(x>p.x0-r&&z>p.z0-r&&x<p.x0+(p.nx-1)*CELL+r&&z<p.z0+(p.nz-1)*CELL+r)return p;return null};
 return{
  list,near,copy,
  add(parts){const p=shape(parts);Object.assign(p,{id:list.length,was:[p.y.slice(),p.firm.slice()],at:0,fresh:false,dirty:null});list.push(p);return p},
  top(x,z){const p=near(x,z);return p?top(p,x,z):0},
  firm(x,z){const p=near(x,z);return p?firm(p,x,z):0},
  press,
  // seen(x,z) — видит ли кто-нибудь это место. Тогда куча ждёт.
  frame(now,seen){
   for(const p of list){
    // Срок идёт с последней вмятины.
    if(p.fresh){p.at=now;p.fresh=false}
    if(p.at&&now-p.at>LIFE&&!seen(p.x0+p.nx*CELL/2,p.z0+p.nz*CELL/2)){p.y.set(p.was[0]);p.firm.set(p.was[1]);touch(p,0,0,p.nx-1,p.nz-1);p.at=0;p.fresh=false}
   }
  }
 }
}
return{CELL,LIFE,PACK,world,top,firm,press,tread,copy}
})();
if(typeof module==='object')module.exports=snowHeaps;

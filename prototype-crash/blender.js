// Вид вмятин из Blender: crashDents.blender. Листы кузова смяты заранее (blender/crush.py), здесь по удару выбираются,
// сдвигаются и смешиваются подходящие формы, а лист заново укладывается без растяжения. Поэтому двух одинаковых вмятин не бывает.
(()=>{
const T=THREE,V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),cars={};
const clamp=(x,a,b)=>x<a?a:x>b?b:x,step=(a,b,x)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x)},hash=x=>{x=Math.sin(x*127.1+11.7)*43758.5453;return x-Math.floor(x)};
window.crashDents=window.crashDents||{};

// ---------- сетка точек в ячейках: ближайшие листы для всего, что к ним крепится ----------
class Grid{
 constructor(P,n,cell=.08){
  this.P=P;this.cell=cell;const lo=this.lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];for(let i=0;i<n*3;i++){const e=i%3;if(P[i]<lo[e])lo[e]=P[i];if(P[i]>hi[e])hi[e]=P[i]}
  const d=this.d=lo.map((v,e)=>Math.floor((hi[e]-v)/cell)+1),c=new Int32Array(d[0]*d[1]*d[2]+1),at=v=>{const i=v*3;return(Math.floor((P[i]-lo[0])/cell)*d[1]+Math.floor((P[i+1]-lo[1])/cell))*d[2]+Math.floor((P[i+2]-lo[2])/cell)};
  for(let v=0;v<n;v++)c[at(v)+1]++;for(let i=1;i<c.length;i++)c[i]+=c[i-1];const w=c.slice(),o=this.o=new Int32Array(n);for(let v=0;v<n;v++)o[w[at(v)]++]=v;this.c=c;this.id=[];this.q=[]
 }
 // k ближайших точек, для которых ok[part]; ответ в id и q (квадрат расстояния)
 near(x,y,z,k,part,ok,max=3){
  const {P,cell,lo,d,c,o,id,q}=this,X=Math.floor((x-lo[0])/cell),Y=Math.floor((y-lo[1])/cell),Z=Math.floor((z-lo[2])/cell);let n=0;
  for(let r=0;(r-1)*cell<max;r++){
   for(let a=Math.max(0,X-r);a<=Math.min(d[0]-1,X+r);a++)for(let b=Math.max(0,Y-r);b<=Math.min(d[1]-1,Y+r);b++){const face=Math.abs(a-X)===r||Math.abs(b-Y)===r;
    for(let e=Z-r;e<=Z+r;e+=face||!r?1:2*r){if(e<0||e>=d[2])continue;const h=(a*d[1]+b)*d[2]+e;
     for(let j=c[h];j<c[h+1];j++){const v=o[j];if(ok&&!ok[part[v]])continue;const i=v*3,s=(P[i]-x)**2+(P[i+1]-y)**2+(P[i+2]-z)**2;if(n===k&&s>=q[k-1])continue;let m=n<k?n++:k-1;while(m&&q[m-1]>s){q[m]=q[m-1];id[m]=id[m-1];m--}q[m]=s;id[m]=v}}}
   if(n===k&&q[k-1]<=(r*cell)**2)break}
  return n
 }
}

// ---------- данные машины: сетка листов и смятые формы ----------
async function unpack(i){
 const q=crashBlend[i],raw=new Uint8Array(await new Response(new Blob([Uint8Array.from(atob(q.data),c=>c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());q.data=null;
 const get=k=>{const [t,o,n]=q.head.arrays[k];if(t==='u1')return raw.slice(o,o+n);if(t==='i1')return new Int8Array(raw.slice(o,o+n).buffer);const a=new(t==='i2'?Int16Array:Uint16Array)(n);for(let j=0;j<n;j++)a[j]=raw[o+j]|raw[o+n+j]<<8;return a};
 cars[i]=new Car(q.head,get)
}
class Car{
 constructor(h,get){
  this.h=h;const P=this.P=Float32Array.from(get('P'),v=>v*1e-4),n=this.n=P.length/3,part=this.part=get('part'),pv=get('V'),nn=get('N'),F=get('F'),m=this.m=F.length/3,tri=this.tri=new Uint16Array(F.length),N=this.N=new Float32Array(F.length*3);
  for(let c=0;c<F.length;c++){tri[c]=pv[F[c]];let x=nn[F[c]*3],y=nn[F[c]*3+1],z=nn[F[c]*3+2];const l=1/(Math.hypot(x,y,z)||1);N[c*3]=x*l;N[c*3+1]=y*l;N[c*3+2]=z*l}
  // Соседи: у точки — её углы, у треугольника — треугольник напротив каждой вершины, рёбра — с двумя сторонами.
  const deg=this.deg=new Int32Array(n+1);for(const v of tri)deg[v+1]++;for(let v=0;v<n;v++)deg[v+1]+=deg[v];const w=deg.slice(),at=this.at=new Int32Array(tri.length);for(let c=0;c<tri.length;c++)at[w[tri[c]]++]=c;
  const nb=this.nb=new Int32Array(tri.length).fill(-1),seen=new Map(),E=[],ET=[];
  for(let t=0;t<m;t++)for(let k=0;k<3;k++){const a=tri[t*3+(k+1)%3],b=tri[t*3+(k+2)%3],key=a<b?a*65536+b:b*65536+a,c=seen.get(key);if(c===undefined){seen.set(key,[t*3+k,E.length/2]);E.push(a,b);ET.push(t,-1)}else{nb[t*3+k]=c[0]/3|0;nb[c[0]]=t;ET[c[1]*2+1]=t}}
  // lead — сосед с меньшим номером: его треугольник уже найден, от него ближе идти.
  const lead=this.lead=new Int32Array(n).fill(-1);for(let e=0;e<E.length;e+=2){const a=Math.min(E[e],E[e+1]),b=Math.max(E[e],E[e+1]);if(lead[b]<0)lead[b]=a}
  this.E=Uint16Array.from(E);this.ET=Int32Array.from(ET);this.L=new Float32Array(E.length/2);for(let e=0;e<this.L.length;e++){const a=E[e*2]*3,b=E[e*2+1]*3;this.L[e]=Math.hypot(P[a]-P[b],P[a+1]-P[b+1],P[a+2]-P[b+2])}
  // Листы и их зеркальные пары
  this.parts=h.parts.map(([panel,kind,from,m])=>{let x=0,y=0,z=0;for(let c=from*3;c<(from+m)*3;c++){const i=tri[c]*3;x+=P[i];y+=P[i+1];z+=P[i+2]}const k=1/(m*3);return{panel,kind:h.kinds[kind],from,m,c:[x*k,y*k,z*k],name:panel===5||panel===6?panel+(z*k<.26?'a':'b'):''+panel}});
  const twin=this.twin=this.parts.map(a=>{let b=0,q=1e9;this.parts.forEach((o,j)=>{const s=(o.kind===a.kind?0:9)+Math.hypot(o.c[0]+a.c[0],o.c[1]-a.c[1],o.c[2]-a.c[2]);if(s<q){q=s;b=j}});return b});
  const g=this.grid=new Grid(P,n),mir=this.mir=new Int32Array(n),only=this.parts.map((_,j)=>this.parts.map((_,i)=>i===j));
  for(let v=0;v<n;v++){const i=v*3;g.near(-P[i],P[i+1],P[i+2],1,part,only[twin[part[v]]]);mir[v]=this.walk(at[deg[g.id[0]]]/3|0,-P[i],P[i+1],P[i+2])}
  // Формы: номера точек и сдвиг на каждой глубине
  this.panel0=this.parts.map(p=>p.panel===0);
  this.shapes={};for(const [k,q] of Object.entries(h.shapes)){const d=get('i_'+k),D=get('d_'+k),row=new Int16Array(n).fill(-1),n1=q.n,K=q.depths.length,U=new Float32Array(K*n1*3);let v=0;for(let j=0;j<n1;j++){v=v+d[j]&65535;row[v]=j}
   for(let a=0;a<K;a++)for(let e=0;e<3;e++)for(let j=0;j<n1;j++)U[(a*n1+j)*3+e]=D[(a*3+e)*n1+j]/4000+(a?U[((a-1)*n1+j)*3+e]:0);// Где на каждом листе форма вообще что-то сдвигает: остальное при ударе пропускаем.
   const box=this.parts.map(()=>[9,-9,9,-9,9,-9]);for(let j=0,v=0;j<n1;j++){v=v+d[j]&65535;const i=((K-1)*n1+j)*3;if(Math.abs(U[i])+Math.abs(U[i+1])+Math.abs(U[i+2])<.003)continue;const o=box[part[v]];for(let e=0;e<3;e++){const p=P[v*3+e];if(p<o[e*2])o[e*2]=p;if(p>o[e*2+1])o[e*2+1]=p}}
   this.shapes[k]={...q,row,U,m:n1,box}}
  this.small=h.small.map(([panel,kind,from,m])=>({panel,kind:h.kinds[kind],from,m}));this.s={P:Float32Array.from(get('sP'),v=>v*1e-4),V:get('sV'),N:get('sN'),F:get('sF')};
  this.FN=new Float32Array(m*3);this.F0=new Float32Array(m*3);this.CN=new Float32Array(m*9);this.faces(P,this.F0,0,m);this.FN.set(this.F0);for(let c=0;c<m*3;c++)this.corner(this.F0,c,this.CN,c*3);
  // Как лист повёрнут: вдоль бока форму по ширине не двигают, вдоль торца — по длине.
  const vn=this.VN=new Float32Array(n*2);for(let v=0;v<n;v++){let x=0,y=0,z=0;for(let e=deg[v];e<deg[v+1];e++){const i=(at[e]/3|0)*3;x+=this.F0[i];y+=this.F0[i+1];z+=this.F0[i+2]}const l=1/(Math.hypot(x,y,z)||1);vn[v*2]=1-step(.45,.9,Math.abs(x*l));vn[v*2+1]=1-step(.45,.9,Math.abs(z*l))}
 }
 // Идём по треугольникам листа к точке; на краю листа останавливаемся. Веса вершин — в b.
 b=[0,0,0];
 walk(t,x,y,z){
  const {P,tri,nb,b}=this;let was=-1;
  for(let s=0;;s++){const i=t*3,a=tri[i]*3,c=tri[i+1]*3,d=tri[i+2]*3,ax=P[a],ay=P[a+1],az=P[a+2],ux=P[c]-ax,uy=P[c+1]-ay,uz=P[c+2]-az,vx=P[d]-ax,vy=P[d+1]-ay,vz=P[d+2]-az,wx=x-ax,wy=y-ay,wz=z-az,uu=ux*ux+uy*uy+uz*uz,uv=ux*vx+uy*vy+uz*vz,vv=vx*vx+vy*vy+vz*vz,uw=ux*wx+uy*wy+uz*wz,vw=vx*wx+vy*wy+vz*wz,k=1/(uu*vv-uv*uv+1e-18);
   let q=(vv*uw-uv*vw)*k,r=(uu*vw-uv*uw)*k,p=1-q-r;
   if(s<70){let e=-1,m=-1e-3;if(p<m&&nb[i]>=0&&nb[i]!==was){m=p;e=0}if(q<m&&nb[i+1]>=0&&nb[i+1]!==was){m=q;e=1}if(r<m&&nb[i+2]>=0&&nb[i+2]!==was){m=r;e=2}if(e>=0){was=t;t=nb[i+e];continue}}
   p=p<0?0:p;q=q<0?0:q;r=r<0?0:r;const l=1/(p+q+r);b[0]=p*l;b[1]=q*l;b[2]=r*l;return t}
 }
 faces(X,O,a,b){const {tri}=this;for(let t=a;t<b;t++){const i=t*3,p=tri[i]*3,q=tri[i+1]*3,r=tri[i+2]*3,ux=X[q]-X[p],uy=X[q+1]-X[p+1],uz=X[q+2]-X[p+2],vx=X[r]-X[p],vy=X[r+1]-X[p+1],vz=X[r+2]-X[p+2];O[i]=uy*vz-uz*vy;O[i+1]=uz*vx-ux*vz;O[i+2]=ux*vy-uy*vx}}
 // Нормаль угла: по соседним граням, которые отогнуты меньше чем на 13°. Круче — резкий залом.
 corner(O,c,out,o){const {tri,deg,at}=this,i=(c/3|0)*3,x=O[i],y=O[i+1],z=O[i+2],l=x*x+y*y+z*z;let a=0,b=0,d=0;for(let e=deg[tri[c]],n=deg[tri[c]+1];e<n;e++){const j=(at[e]/3|0)*3,p=O[j],q=O[j+1],r=O[j+2],s=x*p+y*q+z*r;if(s>0&&s*s>=.95*l*(p*p+q*q+r*r)){a+=p;b+=q;d+=r}}const k=1/(Math.sqrt(a*a+b*b+d*d)||1);out[o]=a*k;out[o+1]=b*k;out[o+2]=d*k}
}

// ---------- удар ----------
// Глубина вмятины, м: те же числа, что у физики в crash.js. Ствол узкий и входит глубже, прямо в лонжерон — мельче.
const thin=h=>h.kind==='tree'||h.kind==='post';
function deep(h,end){const x=Math.abs(h.p[0]);return h.speed<4?0:Math.min(thin(h)?end&&x<.3?.58:end&&x>.5?.41:.48:.42,.4*(h.speed/19)**1.6*(thin(h)?1.6:h.kind==='snow'?.4:1))}
// Во что упёрлось: жёсткие места, до которых дошло смятие. Список машины — из look.js, без него — твёрдое из blender/cars.py.
function met(C,o,h){
 const {d,p}=o,lat=[-d[2],0,d[0]],ll=Math.hypot(...lat)||1,r=o.narrow?h.r||.2:Math.max(h.r||0,h.kind==='car'?.8:1.1),hard=window.crashCars?.[C.h.index]?.hard||C.h.blocks,out=new Set();
 for(const q of hard)for(const k of q.both?[1,-1]:[1]){const c=[q.at[0]*k-p[0],q.at[1]-p[1],q.at[2]-p[2]],on=e=>[c[0]*e[0]+c[1]*e[1]+c[2]*e[2],Math.abs(e[0])*q.half[0]+Math.abs(e[1])*q.half[1]+Math.abs(e[2])*q.half[2]],[s,hs]=on(d);
  // Перед жёстким местом копится сложенный металл, поэтому удар доходит раньше.
  if(s+hs<.1||o.depth<s-hs-.08)continue;const [a,ha]=on(lat.map(v=>v/ll));if(o.zone==='roof'||Math.abs(a)<r+ha)out.add(q.name)}
 return[...out]
}
// Какие формы ближе всего к удару: две соседние по месту, их доля и сдвиг до настоящей точки.
function plan(C,h){
 const l=Math.hypot(...h.dir)||1,d=h.dir.map(v=>v/l),p=h.p,seed=h.seed??Math.random()*99,S=C.shapes,narrow=thin(h)||h.kind!=='car'&&h.r>0&&h.r<.35,o={d,p,seed,narrow,D:deep(h,Math.abs(d[2])>=Math.abs(d[0])*.9),win:null,shear:0,ax:0,list:[]};
 const pick=(names,a)=>{names=names.filter(k=>S[k]).sort((x,y)=>S[x].at-S[y].at);if(!names.length)return;let j=names.findIndex(k=>S[k].at>a);if(j<0)j=names.length;let lo=names[Math.max(0,j-1)],hi=names[Math.min(names.length-1,j)],t=lo===hi?0:(a-S[lo].at)/(S[hi].at-S[lo].at);
  // Спереди и сзади случай иногда берёт форму подальше: складки ложатся иначе даже при ударе в то же место.
  if(!o.ax){const q=hash(seed+1.3),i=names.indexOf(lo),k=names.indexOf(hi);if(lo===hi)lo=names[Math.max(0,i-1)];else if(q<.35&&i>0&&a-S[names[i-1]].at<.55)lo=names[i-1];else if(q>.65&&k<names.length-1&&S[names[k+1]].at-a<.55)hi=names[k+1]}
  if(lo!==hi)t=clamp(t+(hash(seed+2.1)-.5)*(o.ax?.4:.8),.12,.88);o.list=[{s:S[lo],w:1-t,shift:a-S[lo].at}];if(lo!==hi)o.list.push({s:S[hi],w:t,shift:a-S[hi].at});o.list=o.list.filter(q=>q.w>.04)};
 const pair=(a,b,t)=>{o.list=[{s:S[a],w:1-t,shift:0},{s:S[b],w:t,shift:0}].filter(q=>q.s&&q.w>.04)};
 if(Math.abs(d[1])>.6){if(d[1]>0)return null;const a=Math.atan2(Math.abs(d[0]),-d[1]);o.zone='roof';o.mir=Math.abs(d[0])>.08?d[0]<0:p[0]>0;pair('roof','roofl',clamp((a-.16)/.59,0,1));o.n=[0,-1,0];o.jit=[.10,.12];o.D*=.57}
 else if(Math.abs(d[2])>=Math.abs(d[0])*.9){
  const front=d[2]>0,yaw=Math.atan2(d[0],Math.abs(d[2]));o.zone=front?'front':'rear';o.n=[0,0,front?1:-1];
  if(narrow){o.mir=Math.abs(p[0])<.07?hash(seed)<.5:p[0]>0;pick(Object.keys(S).filter(k=>S[k].side===o.zone&&S[k].at!==undefined),o.mir?-p[0]:p[0]);o.shear=clamp(yaw,-.6,.6)}
  else{
   // Стена наискось: сначала отходит угол, а глубина вдоль перед убывает.
   // При почти прямом ударе форма одна, поэтому случай решает, каким боком она легла, куда сдвинулись складки и сколько в ней от углового удара.
   o.mir=Math.abs(yaw)>.12?yaw<0:Math.abs(p[0])>.25?p[0]>0:hash(seed)<.5;const k=Math.max(.42*hash(seed+4),clamp((Math.abs(yaw)-.1)/.5,0,1),h.kind==='car'||Math.abs(p[0])>.4?clamp((Math.abs(p[0])-.25)/.45,0,1)*.9:0);pair(front?'wall':'rwall',front?'corner':'rcorner',k);for(const q of o.list)q.shift=(hash(seed+5)-.5)*.34;
   const s=o.mir?1:-1,slope=Math.min(.24,Math.tan(Math.min(Math.abs(yaw),.5))*.6+hash(seed+3)*.05);o.win=(x)=>-Math.max(0,.8-x*s)*slope;if(h.kind==='car'){const w0=o.win;o.win=x=>w0(x)-o.D*.8*step(.55,1.25,Math.abs(x-p[0]))}}
  o.jit=narrow?[.10,.06]:[.15,.08]
 }else{
  o.zone=d[0]>0?'left':'right';o.mir=d[0]<0;o.ax=2;o.n=[d[0]>0?1:-1,0,0];o.shear=clamp(Math.atan2(d[2],Math.abs(d[0])),-.7,.7);
  if(narrow){pick(Object.keys(S).filter(k=>S[k].side==='left'&&S[k].at!==undefined),p[2]);o.fade=[1.0,1.6]}
  else if(S.side){o.list=[{s:S.side,w:1,shift:(hash(seed+5)-.5)*.5}];o.D*=.85;const w=h.kind==='car'?.85:1.5;o.win=(x,z)=>-o.D*step(w*.75,w*1.5,Math.abs(z-p[2]))}
  o.jit=[.08,.05]
 }
 // Бордюр и низкий край бьют в порог и колесо: металла там мало, как и в физике.
 if(!narrow&&o.zone!=='roof'&&p[1]<.36)o.D*=.4;
 // Смешать две формы — размазать заломы обеих. Поэтому спереди, сзади и на крыше каждый лист целиком берёт одну из двух, а случай её растягивает и перекашивает: ровный кусок остаётся ровным, залом прямым.
 if(!o.ax&&o.list.length){const t=o.list[1]?.w||0,z=i=>hash(seed*1.7+i*5.3)*2-1;o.own=C.parts.map(p=>hash(seed+(p.kind==='glass'?0:p.panel)*3.7)<t?1:0);o.aff=[.10*z(1),.14*z(2),.12*z(3),.05*z(4),.05*z(5),.12*z(6)]}
 return o.list.length&&o.D>.005?o:null
}
class Dents{
 constructor(C){this.C=C;const n=C.n;this.E=new Float32Array(n*3);this.X=C.P.slice();this.U=new Float32Array(n*3);this.wear=new Float32Array(n);this.cave=new Float32Array(n);this.act=new Uint8Array(n);this.ae=new Int32Array(C.L.length);this.av=new Int32Array(n);this.G=new Float32Array(n*3);this.rim=new Uint8Array(n);for(let e=0;e<C.L.length;e++)if(C.ET[e*2+1]<0)this.rim[C.E[e*2]]=this.rim[C.E[e*2+1]]=1;this.spot=[new Int32Array(n),new Int32Array(n)];this.La=new Float32Array(n*3);this.Ld=new Uint8Array(n);this.vn=new Float32Array(n*3);const cn=C.at.length,{tri,at,E,ET,F0}=C;this.af=new Int32Array(cn);this.r1=new Int32Array(cn);this.r2=new Int32Array(cn);for(let e=0;e<cn;e++){const i=(at[e]/3|0)*3,k=at[e]-i;this.af[e]=i;this.r1[e]=tri[i+(k+1)%3]*3;this.r2[e]=tri[i+(k+2)%3]*3}this.sm=new Uint8Array(n);this.now=new Uint8Array(n);this.lift=(v,X)=>{const i=v*3+1,y=C.P[i];if(y>1.22&&X[i]>y)X[i]=y+.014*(1-Math.exp((y-X[i])/.014))};
  // Полоска крыла между аркой и бампером: держится за бампер и отрывается вместе с ним, иначе висит лоскутом над колесом.
  const {axle}=C.h.wheels,line=z=>.655+.012*Math.sin(z*31);this.ct=new Int32Array(n).fill(-1);this.cw=new Float32Array(n);this.low=(v,P=C.P)=>P[v*3+1]<line(P[v*3+2]);this.strip=[1,2].map(q=>{const t=[];C.parts.forEach(p=>{if(p.panel===q)for(let i=p.from;i<p.from+p.m;i++){let z=0,low=[];for(let e=0;e<3;e++){const v=tri[i*3+e]*3;z+=C.P[v+2]/3;if(C.P[v+1]-line(C.P[v+2])<0)low.push(i*3+e)}if(!low.length||z>-axle)continue;t.push(i);for(const c of low)for(let e=0;e<3;e++){const v=tri[c],u=tri[i*3+e],a=C.P[v*3+1]-line(C.P[v*3+2]),b=C.P[u*3+1]-line(C.P[u*3+2]);if(b<0)continue;const o=this.ct[v],dz=u=>Math.abs(C.P[u*3+2]-C.P[v*3+2]);if(o<0||dz(u)<dz(o)){this.ct[v]=u;this.cw[v]=a/(a-b)}}}});return{t,off:false}});this.cut=new Uint8Array(C.m);
  this.b0=new Float32Array(C.L.length);for(let e=0;e<C.L.length;e++){const t=ET[e*2]*3,q=ET[e*2+1]*3;if(q>=0)this.b0[e]=Math.sqrt(Math.max(0,2-2*(F0[t]*F0[q]+F0[t+1]*F0[q+1]+F0[t+2]*F0[q+2])/Math.sqrt((F0[t]**2+F0[t+1]**2+F0[t+2]**2)*(F0[q]**2+F0[q+1]**2+F0[q+2]**2)+1e-20)))}
  this.normals(true);this.around(C.P);const o=new Float32Array(n);for(let v=0;v<n;v++)for(let e=0;e<3;e++)o[v]+=(this.La[v*3+e]-C.P[v*3+e])*this.vn[v*3+e];this.out0=o;this.flat=this.bulge(new Float32Array(n),0,n)}
 // Середина соседей каждой точки; на краю листа — только соседи по краю.
 around(X){const {C,rim,La,Ld,ae,av}=this,{E,L,ET}=C,all=!this.out0,m=all?L.length:this.ne,kn=all?C.n:this.nv;La.fill(0);Ld.fill(0);
  for(let j0=0;j0<m;j0++){const e=all?j0:ae[j0],a=E[e*2],b=E[e*2+1],bd=ET[e*2+1]<0,i=a*3,j=b*3;if(!rim[a]||bd){La[i]+=X[j];La[i+1]+=X[j+1];La[i+2]+=X[j+2];Ld[a]++}if(!rim[b]||bd){La[j]+=X[i];La[j+1]+=X[i+1];La[j+2]+=X[i+2];Ld[b]++}}
  for(let j=0;j<kn;j++){const v=all?j:av[j],i=v*3,k=Ld[v]?1/Ld[v]:0;if(k){La[i]*=k;La[i+1]*=k;La[i+2]*=k}else{La[i]=X[i];La[i+1]=X[i+1];La[i+2]=X[i+2]}}}
 normals(all){const {C,act,vn,af}=this,{deg,FN}=C;for(let v=0;v<C.n;v++){if(!all&&!act[v])continue;let x=0,y=0,z=0;for(let e=deg[v];e<deg[v+1];e++){const i=af[e];x+=FN[i];y+=FN[i+1];z+=FN[i+2]}const l=1/(Math.sqrt(x*x+y*y+z*z)||1);vn[v*3]=x*l;vn[v*3+1]=y*l;vn[v*3+2]=z*l}}
 reset(){this.act.fill(0);this.side=false;this.E.fill(0);this.X.set(this.C.P);this.wear.fill(0);this.cave.fill(0);this.C.FN.set(this.C.F0);for(const q of this.strip)q.off=false;this.cut.fill(0)}
 bulge(out,a,b){const {C,X,af,r1,r2}=this,{deg}=C,O=C.FN;for(let v=a;v<b;v++){let x=0,y=0,z=0,p=0,q=0,r=0,n=0;for(let e=deg[v];e<deg[v+1];e++){const i=af[e],s=r1[e],t=r2[e];x+=X[s]+X[t];y+=X[s+1]+X[t+1];z+=X[s+2]+X[t+2];n+=2;p+=O[i];q+=O[i+1];r+=O[i+2]}const i=v*3;out[v]=n?((x/n-X[i])*p+(y/n-X[i+1])*q+(z/n-X[i+2])*r)/(Math.sqrt(p*p+q*q+r*r)||1)*75:0}return out}
 hit(h,gone){
  const C=this.C,o=plan(C,h);if(!o)return null;const {P,part,n,tri}=C,{E,X,U,act}=this,now=this.now.fill(0),{d,p,seed,ax}=o,nm=o.n;
  // Что уже вдавлено рядом с точкой удара: новая глубина прибавляется к старой.
  let a=0,w=0;for(let v=0;v<n;v++){const i=v*3,q=(P[i+ax]-p[ax])/.22,y=(P[i+1]-p[1])/.4,s=nm[0]?(P[i]-p[0])*nm[0]:nm[2]?(P[i+2]-p[2])*nm[2]:p[1]-P[i+1];if(o.zone==='roof'?s>.3:s>.35||s<-.3||q*q+y*y>1)continue;a+=E[i]*nm[0]+E[i+1]*nm[1]+E[i+2]*nm[2];w++}
  const lim=Math.max(...o.list.map(q=>q.s.depths.at(-1))),was=Math.max(0,w?a/w:0),D=o.depth=Math.min(lim,was+o.D*(1-.75*was/lim)),s1=seed*6.1,s2=seed*3.7+2,s3=seed*9.3+4;
  const fs=o.list.map(q=>({...q,row:q.s.row,U:q.s.U,m:q.s.m,dep:q.s.depths})),two=fs.length>1,af=o.aff,z1=o.zone==='rear'?C.h.body.rear:-C.h.body.front,t2=two?fs[1].w/(fs[0].w+fs[1].w):0,sx=o.mir?-1:1,at=ax?p[2]:p[0]*sx,off=C.parts.map(q=>gone?.has(q.name)||false),z0=o.fade?[p[2]-o.fade[1],p[2]+o.fade[1]]:[-9,9],
   zone=C.parts.map((_,j)=>{const b=[9,-9,9,-9,9,-9];for(const f of o.list){const q=f.s.box[o.mir?C.twin[j]:j];for(let e=0;e<3;e++){const m=e===(ax?2:0)?Math.abs(f.shift)+.16:.12;b[e*2]=Math.min(b[e*2],q[e*2]-m);b[e*2+1]=Math.max(b[e*2+1],q[e*2+1]+m)}}return b}),out=[0,0,0];
  U.fill(0);const S0=this.spot[0].fill(-1),S1=this.spot[1].fill(-1),L0=C.lead;
  for(let v=0;v<n;v++){
   const i=v*3,x=P[i],y=P[i+1],z=P[i+2];if(z<z0[0]||z>z0[1])continue;const bx=zone[part[v]],qx=x*sx;if(qx<bx[0]||qx>bx[1]||y<bx[2]||y>bx[3]||z<bx[4]||z>bx[5]||off[part[v]])continue;
   const t0=o.mir?C.mir[v]:C.at[C.deg[v]]/3|0,c=ax?z:qx,far=1-step(.45,ax?1.7:1.25,Math.abs(c-at)),along=o.zone==='roof'?z-.2:z-z1,j1=af?af[0]*(c-at)+af[1]*along+af[2]*(y-.8):(Math.sin(y*6.3+z*4.1+s1)+Math.sin(qx*5.2-z*3.3+s2))*.5*o.jit[0],j2=af?af[3]*(c-at)+af[4]*along:(Math.sin(c*5.7+s3)+Math.sin(y*4.4+c*3.1+s1))*.5*o.jit[1],j3=af?af[5]*along:0;
   let m=0;if(o.own)m=o.own[part[v]];else if(two){const e=Math.sin(x*7.7+s2)*Math.sin(y*8.3+s3)+Math.sin(z*6.1+s1)*.6;m=step(.12,.88,t2+e*1.5*t2*(1-t2))}
   let Dv=D;if(o.win)Dv=Math.max(0,D+o.win(x,z)*Math.min(1,D/(o.D||1)));let ux=0,uy=0,uz=0;
   for(let k=0;k<fs.length;k++){const f=fs[k],wt=two?(k?m:1-m):1;if(wt<.002)continue;const pil=(C.panel0[part[v]]?step(1.2,1.32,y):1)*C.VN[v*2+(ax?1:0)],mv=(af?f.shift+j1:f.shift*far+j1*(.35+.65*far))*pil,S=k?S1:S0,T0=S[v]=C.walk(L0[v]>=0&&S[L0[v]]>=0?S[L0[v]]:t0,ax?qx:qx-mv,y-j2*pil,ax?z-mv:z-j3*pil),b=C.b;let g=0;while(g<f.dep.length-1&&f.dep[g]<Dv)g++;const d0=g?f.dep[g-1]:0,r=clamp((Dv-d0)/(f.dep[g]-d0),0,1);
    for(let e=0;e<3;e++){const j=f.row[tri[T0*3+e]];if(j<0)continue;const q=(g*f.m+j)*3,B=b[e]*wt,hi=B*r;ux+=f.U[q]*hi;uy+=f.U[q+1]*hi;uz+=f.U[q+2]*hi;if(g){const l=B*(1-r),q0=q-f.m*3;ux+=f.U[q0]*l;uy+=f.U[q0+1]*l;uz+=f.U[q0+2]*l}}}
   if(o.fade){const k=1-step(o.fade[0],o.fade[1],Math.abs(z-p[2]));ux*=k;uy*=k;uz*=k}
   ux*=sx;const push=ux*nm[0]+uz*nm[2];if(o.shear&&push>0){if(ax)uz+=push*Math.tan(o.shear)*.6;else ux+=push*Math.tan(o.shear)*.6}
   const u2=ux*ux+uy*uy+uz*uz;if(u2<1e-7)continue;now[v]=act[v]=1;
   // Смешиваем с прежним: вдоль удара остаётся более глубокое, поперёк — складки той вмятины, что сильнее.
   const ex=E[i],ey=E[i+1],ez=E[i+2],e2=ex*ex+ey*ey+ez*ez;if(e2>1e-7){const A=ex*nm[0]+ey*nm[1]+ez*nm[2],B=ux*nm[0]+uy*nm[1]+uz*nm[2],k=u2*u2/(u2*u2+e2*e2),q=Math.max(0,.03-Math.abs(A-B)),M=(A>B?A:B)+q*q/.12;const px=ex-A*nm[0],py=ey-A*nm[1],pz=ez-A*nm[2],rx=ux-B*nm[0],ry=uy-B*nm[1],rz=uz-B*nm[2];ux=M*nm[0]+px+(rx-px)*k;uy=M*nm[1]+py+(ry-py)*k;uz=M*nm[2]+pz+(rz-pz)*k}
   U[i]=ux;U[i+1]=uy;U[i+2]=uz
  }
  for(let v=0;v<n;v++)if(now[v]){const i=v*3;X[i]=P[i]+U[i];X[i+1]=P[i+1]+U[i+1];X[i+2]=P[i+2]+U[i+2];this.lift(v,X);E[i]=X[i]-P[i];E[i+1]=X[i+1]-P[i+1];E[i+2]=X[i+2]-P[i+2]}
  this.side||=!!ax;return o
 }
 // Второй кадр: заломы острее, длина рёбер прежняя. act — всё, что задето с прошлой доводки.
 refine(){
  const C=this.C,{P,n,tri}=C,{E,X,act,G}=this;let k1=0,m1=0;for(let v=0;v<n;v++)if(act[v])this.av[k1++]=v;for(let e=0;e<C.L.length;e++)if(act[C.E[e*2]]||act[C.E[e*2+1]])this.ae[m1++]=e;this.nv=k1;this.ne=m1;
  if(this.side)this.crisp(6,5,.7);else this.crisp(3,4,.5);this.side=false;
  for(let j=0;j<k1;j++){const i=this.av[j]*3;G[i]=X[i];G[i+1]=X[i+1];G[i+2]=X[i+2]}
  this.settle(5,k1);
  for(let j=0;j<k1;j++){const v=this.av[j],i=v*3;this.lift(v,X);E[i]=X[i]-P[i];E[i+1]=X[i+1]-P[i+1];E[i+2]=X[i+2]-P[i+2]}
  // Крыша вверх почти не растёт (lift): лишний лист уходит в складки. Бампер оторван или уголок сильно смят — полоски больше нет.
  for(const q of this.strip)if(!q.off&&q.t.length){let m=0;for(const t of q.t)for(let e=0;e<3;e++){const i=tri[t*3+e]*3;m=Math.max(m,E[i]*E[i]+E[i+1]*E[i+1]+E[i+2]*E[i+2])}if(m>.0144){q.off=true;for(const t of q.t){this.cut[t]=1;for(let e=0;e<3;e++)act[tri[t*3+e]]=1}}}
 }
 // Сдвиг и смешивание размазывают залом на две-три грани. Нормали граней тянутся к похожим соседям, а непохожих не слушают, потом точки ложатся под эти нормали: участки ровные, залом — по одному ребру.
 crisp(kn,kv,tau){
  const {C,X,av,af,r1,r2,nv}=this,{tri,nb,deg,m,FN}=C,N=this.fn??=new Float32Array(m*3),M=this.fm??=new Float32Array(m*3),A=this.fa??=new Float32Array(m),fl=this.fl??=new Int32Array(m),on=this.fo??=new Uint8Array(m);let k=0;on.fill(0);
  // задетые грани и одно кольцо вокруг них
  for(let j=0;j<nv;j++){const v=av[j];for(let e=deg[v];e<deg[v+1];e++){const t=af[e]/3;if(!on[t]){on[t]=1;fl[k++]=t}}}const k0=k;for(let j=0;j<k0;j++)for(let e=0;e<3;e++){const u=nb[fl[j]*3+e];if(u>=0&&!on[u]){on[u]=1;fl[k++]=u}}
  for(let j=0;j<k;j++){const t=fl[j],i=t*3,p=tri[i]*3,q=tri[i+1]*3,r=tri[i+2]*3,ux=X[q]-X[p],uy=X[q+1]-X[p+1],uz=X[q+2]-X[p+2],vx=X[r]-X[p],vy=X[r+1]-X[p+1],vz=X[r+2]-X[p+2],x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx,l=Math.sqrt(x*x+y*y+z*z)||1;N[i]=M[i]=x/l;N[i+1]=M[i+1]=y/l;N[i+2]=M[i+2]=z/l;A[t]=l}
  let a=N,b=M;const T2=1/(tau*tau);
  for(let q=0;q<kn;q++){for(let j=0;j<k0;j++){const t=fl[j],i=t*3,x=a[i],y=a[i+1],z=a[i+2],w0=A[t];let p=x*w0,s=y*w0,r=z*w0;for(let e=0;e<3;e++){const u=nb[i+e];if(u<0)continue;const g=u*3,X1=a[g],Y1=a[g+1],Z1=a[g+2],d=1-(2-2*(X1*x+Y1*y+Z1*z))*T2;if(d<=0)continue;const w=d*d*A[u];p+=X1*w;s+=Y1*w;r+=Z1*w}const l=1/(Math.sqrt(p*p+s*s+r*r)||1);b[i]=p*l;b[i+1]=s*l;b[i+2]=r*l}const c=a;a=b;b=c}
  for(let q=0;q<kv;q++)for(let j=0;j<nv;j++){const v=av[j],i=v*3,x=X[i]*2,y=X[i+1]*2,z=X[i+2]*2,e1=deg[v+1];let p=0,s=0,r=0;for(let e=deg[v];e<e1;e++){const f=af[e],g=r1[e],h=r2[e],nx=a[f],ny=a[f+1],nz=a[f+2],d=nx*(X[g]+X[h]-x)+ny*(X[g+1]+X[h+1]-y)+nz*(X[g+2]+X[h+2]-z);p+=nx*d;s+=ny*d;r+=nz*d}const n=1/(3*(e1-deg[v])||1);X[i]+=p*n;X[i+1]+=s*n;X[i+2]+=r*n}
 }
 // Сталь почти не тянется: рёбра, которые после смешения вышли длиннее или схлопнулись, возвращаются к своей длине.
 settle(iters,k1){
  const {C,X,act,ae,G}=this,{E,L}=C,m=this.ne;
  for(let it=0;it<iters;it++){
   for(let j=0;j<m;j++){const e=ae[j],va=E[e*2],vb=E[e*2+1],a=va*3,b=vb*3,x=X[b]-X[a],y=X[b+1]-X[a+1],z=X[b+2]-X[a+2],l=Math.sqrt(x*x+y*y+z*z)+1e-9,l0=L[e],hi=l0*1.12,lo=l0*.5;if(l<=hi&&l>=lo)continue;const wa=act[va],wb=act[vb],k=(l-(l>hi?hi:lo))/l/(wa+wb)*.9,ka=k*wa,kb=k*wb;X[a]+=x*ka;X[a+1]+=y*ka;X[a+2]+=z*ka;X[b]-=x*kb;X[b+1]-=y*kb;X[b+2]-=z*kb}
   if(it<iters-1)for(let j=0;j<k1;j++){const i=this.av[j]*3;X[i]+=(G[i]-X[i])*.08;X[i+1]+=(G[i+1]-X[i+1])*.08;X[i+2]+=(G[i+2]-X[i+2])*.08}}
 }
 // Кадр удара: металл уже на новом месте, нормали догонят.
 place(parts){const {C,X,now}=this,{tri}=C,hot=new Set();parts.forEach((p,k)=>{const a=p.g.attributes.position,A=a.array;let any=false;for(let c=p.from*3,q=0,e=c+p.m*3;c<e;c++,q+=3){const v=tri[c];if(!now[v]||this.cut[c/3|0])continue;any=true;const i=v*3;A[q]=X[i];A[q+1]=X[i+1];A[q+2]=X[i+2]}if(any){a.needsUpdate=true;hot.add(k)}});return hot}
 // Нормали, стёртая краска на заломах и тень во впадинах; пишет сразу в сетки показа.
 draw(parts,all){
  const {C,X,act,wear,cave,flat,af,sm}=this,vn=this.vn,{tri,E,ET,FN,N,CN}=C,near=this.near??=new Uint8Array(C.n),nr=[0,0,0];near.fill(0);
  for(let j=0;j<C.L.length;j++){const a=E[j*2],b=E[j*2+1];if(act[a]||act[b])near[a]=near[b]=1}
  const touched=parts.map(p=>{if(all)return true;for(let c=p.from*3;c<(p.from+p.m)*3;c++)if(near[tri[c]])return true;return false});
  parts.forEach((p,k)=>{if(touched[k])C.faces(X,FN,p.from,p.from+p.m)});
  if(!all){
   for(let j=0;j<this.ne;j++){const e=this.ae[j],a=E[e*2],b=E[e*2+1],t=ET[e*2]*3,q=ET[e*2+1]*3;if(q<0)continue;const d=FN[t]*FN[q]+FN[t+1]*FN[q+1]+FN[t+2]*FN[q+2],w=(FN[t]*FN[t]+FN[t+1]*FN[t+1]+FN[t+2]*FN[t+2])*(FN[q]*FN[q]+FN[q+1]*FN[q+1]+FN[q+2]*FN[q+2]);if(d>0&&d*d>.766*w)continue;const l=Math.sqrt(Math.max(0,2-2*d/Math.sqrt(w+1e-20)))-this.b0[e];if(l>.5){const m=step(.5,1.25,l);if(wear[a]<m)wear[a]=m;if(wear[b]<m)wear[b]=m}}
   for(let v=0;v<C.n;v++)if(near[v]){this.bulge(cave,v,v+1);cave[v]-=flat[v];let x=0,y=0,z=0;for(let e=C.deg[v];e<C.deg[v+1];e++){const i=af[e];x+=FN[i];y+=FN[i+1];z+=FN[i+2]}const l=1/(Math.sqrt(x*x+y*y+z*z)||1);x*=l;y*=l;z*=l;vn[v*3]=x;vn[v*3+1]=y;vn[v*3+2]=z;
    // Все грани вокруг в пределах 6,5° от середины — значит, друг от друга не дальше 13°, и нормаль у всех углов одна.
    let k=1;for(let e=C.deg[v];e<C.deg[v+1];e++){const i=af[e],p=FN[i],q=FN[i+1],r=FN[i+2],s=x*p+y*q+z*r;if(s<=0||s*s<.9873*(p*p+q*q+r*r)){k=0;break}}sm[v]=k}}
  parts.forEach((p,k)=>{if(!touched[k])return;const g=p.g.attributes,A=g.position.array,B=g.normal.array,W=g.wear.array,K=g.cave.array;
   for(let c=p.from*3,o=0;o<p.m*3;c++,o++){const v=tri[c],q=o*3;if(!all&&!near[v])continue;const i=v*3,j=c*3;A[q]=X[i];A[q+1]=X[i+1];A[q+2]=X[i+2];if(this.cut[c/3|0]){const b=c-c%3,u=this.ct[v]*3,w=this.cw[v],f=this.low;if(f(tri[b])&&f(tri[b+1])&&f(tri[b+2])){const i=tri[b]*3;A[q]=X[i];A[q+1]=X[i+1];A[q+2]=X[i+2]}else if(u>=0&&f(v)){A[q]+=(X[u]-X[i])*w;A[q+1]+=(X[u+1]-X[i+1])*w;A[q+2]+=(X[u+2]-X[i+2])*w}}W[o]=wear[v];K[o]=cave[v];
    if(all){B[q]=N[j];B[q+1]=N[j+1];B[q+2]=N[j+2]}else{if(sm[v]){nr[0]=vn[i];nr[1]=vn[i+1];nr[2]=vn[i+2]}else C.corner(FN,c,nr,0);const x=N[j]+nr[0]-CN[j],y=N[j+1]+nr[1]-CN[j+1],z=N[j+2]+nr[2]-CN[j+2],l=1/(Math.sqrt(x*x+y*y+z*z)||1);B[q]=x*l;B[q+1]=y*l;B[q+2]=z*l}}
   for(const n of ['position','normal','wear','cave'])g[n].needsUpdate=true});
  return touched
 }
}

// ---------- всё, что едет за листами: фары, решётка, стёкла дверей, пороги, номера, салон, мотор ----------
const BALL=new T.Sphere(V(0,.7,0),3.4);
// Наклон облака точек P относительно Q
function turn(Q,P,n,cq,cp,q){
 const m=new Float64Array(9);for(let i=0;i<n;i++)for(let r=0;r<3;r++)for(let c=0;c<3;c++)m[c*3+r]+=(P[i*3+r]-cp[r])*(Q[i*3+c]-cq[c]);
 const R=new T.Matrix4(),w=V(),d=new T.Quaternion();for(let k=0;k<14;k++){const e=R.makeRotationFromQuaternion(q).elements;w.set(0,0,0);let s=1e-9;for(let c=0;c<3;c++){const a=e[c*4],b=e[c*4+1],g=e[c*4+2],x=m[c*3],y=m[c*3+1],z=m[c*3+2];w.x+=b*z-g*y;w.y+=g*x-a*z;w.z+=a*y-b*x;s+=a*x+b*y+g*z}w.multiplyScalar(1/Math.abs(s));const l=w.length();if(l<1e-4)break;q.premultiply(d.setFromAxisAngle(w.multiplyScalar(1/l),l)).normalize()}return q
}
const BY={0:null,7:[0,16],8:[0,13],9:[0,5,3],10:[0,6,4],11:[5],12:[6],20:[0],15:[15,16,1,2],14:[14,13,3,4]};
// mode: soft — гнётся по ближайшим листам, hard — целые куски, core — нутро: отходит вместе с силовой основой.
class Tail{
 constructor(C,q){
  const {P,F,N,mat,parent,panel,name,mode}=q,n=P.length/3,g=this.g=new T.BufferGeometry();this.C=C;this.n=n;this.P0=Float32Array.from(P);this.X=this.P0.slice();this.F=F;this.mode=mode;g.setAttribute('position',new T.BufferAttribute(this.P0.slice(),3).setUsage(T.DynamicDrawUsage));g.setIndex(new T.BufferAttribute(n>65535?Uint32Array.from(F):Uint16Array.from(F),1));
  if(N)g.setAttribute('normal',new T.BufferAttribute(Float32Array.from(N),3));else g.computeVertexNormals();if(q.uv)g.setAttribute('uv',new T.BufferAttribute(q.uv,2));this.N0=g.attributes.normal.array.slice();g.boundingSphere=BALL;g.setAttribute('rest',new T.BufferAttribute(this.P0.slice(),3));
  const m=this.mesh=new T.Mesh(g,mat);m.name=name;m.userData.panel=panel;m.castShadow=true;parent.add(m);
  const side=q.liner||name==='guts';if(name==='cabin'||q.under||side){
   // Нутро не протыкает лист: у каждой точки свой ближайший лист и запас до него.
   const ok=C.parts.map(p=>p.kind==='paint'),wing=C.parts.map(p=>p.kind==='paint'&&p.panel>0&&p.panel<7);this.side=side;this.sk=new Uint16Array(n*3);this.sg=new Float32Array(n);const G=C.grid;for(let v=0;v<n;v++){const x=P[v*3],y=P[v*3+1],z=P[v*3+2];if(side&&(Math.abs(x)<.6||y<.3||y<.66&&z<-C.h.wheels.axle)||G.near(x,y,z,3,C.part,side?wing:ok,.3)<3)continue;for(let k=0;k<3;k++)this.sk[v*3+k]=G.id[k];this.sg[v]=G.q[0]<.09?clamp(Math.sqrt(G.q[0]),.012,.05):0}
  }
  if(mode==='core')return;
  // Куски: связанные треугольники.
  const by=BY[panel]===undefined?[panel]:BY[panel],ok=C.parts.map(p=>p.kind==='paint'&&(!by||by.includes(p.panel))),G=C.grid;
  if(mode==='soft'){const K=4,eps=q.eps||3e-4;this.a=new Uint16Array(n*K);this.w=new Float32Array(n*K);const two=by&&panel>=7&&panel<=10,sets=two?[C.parts.map(p=>p.panel===0&&p.kind==='paint'),C.parts.map((p,i)=>ok[i]&&p.panel!==0)]:[ok],k1=K/sets.length;
   // Рамка окна держится и за крышу, и за дверь: по два соседа от каждой. Низ лобового — только за капот.
   for(let v=0;v<n;v++){let s=0,j=v*K;const low=two&&panel<9&&P[v*3+1]<1.0;for(const o of low?[sets[1]]:sets){const m=G.near(P[v*3],P[v*3+1],P[v*3+2],low?K:k1,C.part,o);for(let k=0;k<m;k++,j++){this.a[j]=G.id[k];s+=this.w[j]=1/(G.q[k]+eps)}}for(let k=v*K;k<j;k++)this.w[k]/=s}}
  else{
   // Куски: связанные треугольники, потом те, что касаются друг друга.
   const up=new Int32Array(n).map((_,i)=>i),find=i=>{while(up[i]!==i)i=up[i]=up[up[i]];return i},key=new Map();for(let v=0;v<n;v++){const k=Math.round(P[v*3]*2e3)+'_'+Math.round(P[v*3+1]*2e3)+'_'+Math.round(P[v*3+2]*2e3),o=key.get(k);if(o===undefined)key.set(k,v);else up[find(v)]=find(o)}for(let i=0;i<F.length;i+=3){up[find(F[i+1])]=find(F[i]);up[find(F[i+2])]=find(F[i])}
   const sets=new Map();for(let v=0;v<n;v++){const r=q.one?0:find(v);if(!sets.has(r))sets.set(r,[]);sets.get(r).push(v)}
   this.sets=[...sets.values()].map(l=>{const c=[0,1,2].map(e=>{let a=1e9,b=-1e9;for(const v of l){a=Math.min(a,P[v*3+e]);b=Math.max(b,P[v*3+e])}return[(a+b)/2,(b-a)/2]}),near=new Set();
    // Фара и зеркало держатся за всё, что вокруг них.
    for(let i=0;i<14;i++){const v=l[i*l.length/14|0];G.near(P[v*3],P[v*3+1],P[v*3+2],6,C.part,ok);for(const k of G.id.slice(0,6))near.add(k)}const r=Math.hypot(...c.map(a=>a[1]));if(q.long&&r>.16&&!q.one){const at=[],w=[];for(const v of l){G.near(P[v*3],P[v*3+1],P[v*3+2],4,C.part,ok);let s=0;const u=[];for(let k=0;k<4;k++)s+=u[k]=1/(G.q[k]+3e-4);for(let k=0;k<4;k++){at.push(G.id[k]);w.push(u[k]/s)}}return{l,near:[...near],at,w}}return{l,near:[...near]}})}
 }
 // Удары копятся, пока до детали не дойдёт очередь.
 catchUp(S){const l=this.pend;this.pend=[];if(this.mode==='core')for(const o of l)this.update(S,o);else if(l.length){this.update(S,l.at(-1));
  // Мелочь с полоски крыла перед колесом уходит вместе с ней.
  if(this.sets&&S.strip[this.mesh.userData.panel-1]?.off){const Q=this.g.attributes.position,P=this.P0;for(const q of this.sets)if(q.l.every(v=>S.low(v,P)&&P[v*3+2]<-S.C.h.wheels.axle)){const i=q.l[0];for(const v of q.l)Q.setXYZ(v,Q.getX(i),Q.getY(i),Q.getZ(i));Q.needsUpdate=true}}}}
 pend=[];
 update(S,o){
  const {C,X,P0,n,mode}=this,{E,act}=S,A=this.g.attributes,Q=A.position.array,B=A.normal.array,hot=this.hot??=new Uint8Array(n);let any=false,soft=false;hot.fill(0);
  if(mode==='soft'){const {a,w}=this;for(let v=0;v<n;v++){const j=v*4;if(!(act[a[j]]||act[a[j+1]]||act[a[j+2]]||act[a[j+3]]))continue;any=true;hot[v]=1;let x=0,y=0,z=0;for(let k=j;k<j+4;k++){const i=a[k]*3,q=w[k];x+=E[i]*q;y+=E[i+1]*q;z+=E[i+2]*q}const i=v*3;Q[i]=P0[i]+x;Q[i+1]=P0[i+1]+y;Q[i+2]=P0[i+2]+z}}
  else if(mode==='core'){
   // Та же силовая основа, что в blender/crush.py, упрощённо.
   const {body:b,crush,side,beam}=C.h,D=o.depth,nm=o.n,at=o.ax?o.p[2]:o.p[0];const [L,pw]=o.ax||o.zone==='roof'?[side.deep,side.power]:crush[o.zone];
   if(o.zone!=='roof')for(let v=0;v<n;v++){const i=v*3,x=P0[i],y=P0[i+1],z=P0[i+2],e=o.ax?b.half+x*nm[0]:(o.zone==='front'?b.front:b.rear)+z*nm[2]-b.round*Math.min(1,Math.abs(x)/.8)**4;if(e>=L+.12)continue;const g=clamp(1-Math.max(0,e-.12)/L,0,1)**pw,c=Math.max(0,Math.abs((o.ax?z:x)-at)-.08)/(o.ax?side.pole:beam.pole),k=o.narrow?.1+.9/(1+c*c):o.ax?1-step(.9,1.9,Math.abs(z-at)):1,u=D*g*k*(o.ax?1-.6*step(.95,1.25,y):1),s=(Q[i]-x)*nm[0]+(Q[i+2]-z)*nm[2];if(u<=s+1e-4)continue;any=true;hot[v]=1;Q[i]+=nm[0]*(u-s);Q[i+2]+=nm[2]*(u-s)}}
  else{const q=new T.Quaternion(),m=new T.Matrix4(),p=[],r=[];for(const s of this.sets){let hit=false;for(const v of s.near)if(act[v]){hit=true;break}if(!hit)continue;any=true;if(s.at){s.l.forEach((v,j)=>{for(let e=0;e<3;e++){let u=0;for(let k=j*4;k<j*4+4;k++)u+=E[s.at[k]*3+e]*s.w[k];Q[v*3+e]=P0[v*3+e]+u}});soft=true;for(const v of s.l)hot[v]=1;continue}const k=s.near.length,cp=[0,0,0],cq=[0,0,0];s.near.forEach((v,j)=>{for(let e=0;e<3;e++){cq[e]+=(p[j*3+e]=C.P[v*3+e])/k;cp[e]+=(r[j*3+e]=S.X[v*3+e])/k}});turn(p,r,k,cq,cp,q.identity());const e=m.makeRotationFromQuaternion(q).elements;
    for(const v of s.l){const i=v*3,x=P0[i]-cq[0],y=P0[i+1]-cq[1],z=P0[i+2]-cq[2],a=this.N0[i],b=this.N0[i+1],c=this.N0[i+2];for(let k=0;k<3;k++){Q[i+k]=cp[k]+e[k]*x+e[k+4]*y+e[k+8]*z;B[i+k]=e[k]*a+e[k+4]*b+e[k+8]*c}}}
   if(any)A.position.needsUpdate=A.normal.needsUpdate=true;if(soft)this.shade(hot);return}
  if(this.sk){const {sk,sg}=this,vn=S.vn;for(let v=0;v<n;v++){if(!sg[v])continue;const j=v*3;if(!(act[sk[j]]||act[sk[j+1]]||act[sk[j+2]]))continue;for(let k=0;k<3;k++){const i=sk[j+k]*3,q=(Q[j]-S.X[i])*vn[i]+(Q[j+1]-S.X[i+1])*vn[i+1]+(Q[j+2]-S.X[i+2])*vn[i+2]+sg[v];if(q>0&&!(this.side&&q>.07)){any=true;hot[v]=1;Q[j]-=vn[i]*q;Q[j+1]-=vn[i+1]*q;Q[j+2]-=vn[i+2]*q}}}}
  // Подкрылки не лезут в колесо.
  if(mode==='core'&&this.mesh.name==='black'){const {axle,track,tyre,half}=C.h.wheels;for(let v=0;v<n;v++){if(!hot[v])continue;const i=v*3;if(Math.abs(Math.abs(Q[i])-track)>half+.06)continue;const c=Q[i+2]<0?-axle:axle,y=Q[i+1]-C.h.wheels.radius,z=Q[i+2]-c,l=Math.hypot(y,z);if(l<tyre+.02&&l>.01){const k=(tyre+.02)/l;Q[i+1]=C.h.wheels.radius+y*k;Q[i+2]=c+z*k}}}
  if(!any)return;A.position.needsUpdate=true;this.shade(hot)
 }
 // Нормаль целой детали плюс то, на сколько повернулись её грани.
 shade(hot){const {F,P0,n,N0}=this,near=this.nr??=new Uint8Array(n);near.fill(0);for(let i=0;i<F.length;i+=3)if(hot[F[i]]||hot[F[i+1]]||hot[F[i+2]])near[F[i]]=near[F[i+1]]=near[F[i+2]]=1;
  const A=this.g.attributes,Q=A.position.array,B=A.normal.array,sum=(X,O,w)=>{O.fill(0);for(let i=0;i<F.length;i+=3){if(w&&!(w[F[i]]||w[F[i+1]]||w[F[i+2]]))continue;const a=F[i]*3,b=F[i+1]*3,c=F[i+2]*3,ux=X[b]-X[a],uy=X[b+1]-X[a+1],uz=X[b+2]-X[a+2],vx=X[c]-X[a],vy=X[c+1]-X[a+1],vz=X[c+2]-X[a+2],x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx;O[a]+=x;O[a+1]+=y;O[a+2]+=z;O[b]+=x;O[b+1]+=y;O[b+2]+=z;O[c]+=x;O[c+1]+=y;O[c+2]+=z}for(let i=0;i<n*3;i+=3){if(w&&!w[i/3])continue;const l=1/(Math.sqrt(O[i]**2+O[i+1]**2+O[i+2]**2)||1);O[i]*=l;O[i+1]*=l;O[i+2]*=l}return O};
  const R=this.R??=sum(P0,new Float32Array(n*3)),K=sum(Q,this.K??=new Float32Array(n*3),near);for(let i=0;i<n*3;i+=3){if(!near[i/3])continue;const x=N0[i]+K[i]-R[i],y=N0[i+1]+K[i+1]-R[i+1],z=N0[i+2]+K[i+2]-R[i+2],l=1/(Math.sqrt(x*x+y*y+z*z)||1);B[i]=x*l;B[i+1]=y*l;B[i+2]=z*l}A.normal.needsUpdate=true}
 reset(){const A=this.g.attributes;A.position.array.set(this.P0);A.normal.array.set(this.N0);A.position.needsUpdate=A.normal.needsUpdate=true}
}
// Крупные треугольники делятся, чтобы гнуться вместе с листом.
function fine({P,F,uv},max){
 for(let pass=0;pass<8;pass++){const mid=new Map(),O=[];let any=false;const half=(a,b)=>{const k=a<b?a*1e6+b:b*1e6+a;let m=mid.get(k);if(m===undefined){m=P.length/3;mid.set(k,m);for(let e=0;e<3;e++)P.push((P[a*3+e]+P[b*3+e])/2);if(uv)uv.push((uv[a*2]+uv[b*2])/2,(uv[a*2+1]+uv[b*2+1])/2)}return m},len=(a,b)=>Math.hypot(P[a*3]-P[b*3],P[a*3+1]-P[b*3+1],P[a*3+2]-P[b*3+2]);
  for(let i=0;i<F.length;i+=3){let a=F[i],b=F[i+1],c=F[i+2];const x=len(a,b)>max,y=len(b,c)>max,z=len(c,a)>max,n=x+y+z;if(!n){O.push(a,b,c);continue}any=true;if(n===3){const p=half(a,b),q=half(b,c),r=half(c,a);O.push(a,p,r,p,b,q,r,q,c,p,q,r);continue}
   while(!(len(a,b)>max&&(n===1||len(b,c)>max)))[a,b,c]=[b,c,a];const p=half(a,b);if(n===1)O.push(a,p,c,p,b,c);else{const q=half(b,c);O.push(p,b,q,a,p,c,p,q,c)}}
  F=O;if(!any)break}
 return{P,F,uv:uv&&Float32Array.from(uv)}
}
// Нутро рисуется чуть дальше, чем есть, чтобы не протыкать смятый лист.
function behind(src,d){const m=src.clone(),old=src.onBeforeCompile;m.onBeforeCompile=(q,r)=>{old?.call(src,q,r);q.vertexShader=q.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\n{vec4 far2=mvPosition;far2.xyz*=1.+'+d.toFixed(3)+'/max(.3,length(mvPosition.xyz));vec4 c2=projectionMatrix*far2;gl_Position.z=c2.z/c2.w*gl_Position.w;}')};m.customProgramCacheKey=()=>'crash-blend'+d+(src.customProgramCacheKey?.()||'');return m}

window.crashDents.blender={
 on:false,ok:false,ms:0,
 prepare(auto){
  this.on=false;const i=save.index,C=cars[i];this.ok=!!C&&!auto.iris;if(!this.ok)return;this.auto=auto;
  const S=this.S=new Dents(C),root=this.root=new T.Group(),hood=this.hood=new T.Group();root.visible=hood.visible=false;hood.position.set(0,...sedanFit[i].hood).negate();auto.body.add(root);auto.hood.add(hood);
  const ms={};auto.body.traverse(m=>{if(m.isMesh&&m.name&&!ms[m.name])ms[m.name]=m.material});ms.paint=auto.paint;this.list=[];this.tails=[];
  this.parts=C.parts.map(p=>{const g=new T.BufferGeometry(),n=p.m*3,at=(k,w)=>{const a=new T.BufferAttribute(new Float32Array(n*w),w);g.setAttribute(k,a);return a};for(const k of ['position','normal'])at(k,3).setUsage(T.DynamicDrawUsage);for(const k of ['wear','cave'])at(k,1).setUsage(T.DynamicDrawUsage);const r=at('rest',3).array,q=at('restN',3).array;at('scar',3);for(let c=0;c<n;c++)for(let e=0;e<3;e++){r[c*3+e]=C.P[C.tri[p.from*3+c]*3+e];q[c*3+e]=C.N[(p.from*3+c)*3+e]}g.boundingSphere=BALL;
   const m=new T.Mesh(g,ms[p.kind]);m.name=p.kind;m.castShadow=p.kind==='paint';m.userData.panel=p.panel;m.userData.part=p.name;(p.panel===16?hood:root).add(m);this.list.push(m);return{...p,g}});
  S.draw(this.parts,true);
  const add=q=>{const t=new Tail(C,q);this.tails.push(t);this.list.push(t.mesh);return t};
  // Мелочь каждой панели
  for(const q of C.small){const {V:vv,N,F,P}=C.s,map=new Map(),pp=[],nn=[],ff=[];for(let c=q.from*3;c<(q.from+q.m)*3;c++){const u=F[c];let w=map.get(u);if(w===undefined){w=pp.length/3;map.set(u,w);const i=vv[u]*3;pp.push(P[i],P[i+1],P[i+2]);nn.push(N[u*3]/127,N[u*3+1]/127,N[u*3+2]/127)}ff.push(w)}
   if(q.panel===5||q.panel===6)for(let k=ff.length-3;k>=0;k-=3){const z=[0,1,2].map(e=>pp[ff[k+e]*3+2]);if(Math.min(...z)<.2625&&Math.max(...z)>.2625)ff.splice(k,3)}
   const liner=q.panel===0&&q.kind==='black',lamp=(q.panel===15||q.panel===14)&&['clear','lens','amber','lamp'].includes(q.kind),mirror=q.panel===11||q.panel===12,hard=lamp||mirror||q.kind==='paint'&&q.panel!==0,mat=ms[q.kind]||ms.black;
   add({P:pp,N:nn,F:ff,mat:liner||q.panel===20?behind(mat,.05):mat,parent:q.panel===16?hood:root,panel:q.panel,name:q.kind,mode:liner?'core':hard?'hard':'soft',one:mirror,eps:q.panel===9||q.panel===10?.012:0,under:q.panel===20,liner,long:q.kind==='paint'})}
  // Обвес, спойлер, номера и салон: в игре это отдельные сетки кузова.
  const old=this.old=[],inv=new T.Matrix4(),box=new T.Box3(),v=V(),drv=new Set();auto.driver?.traverse(m=>drv.add(m));auto.body.updateMatrixWorld(true);inv.copy(auto.body.matrixWorld).invert();
  const lift=(m,M)=>{const g=m.geometry,a=g.attributes.position,P=[];for(let k=0;k<a.count;k++){v.fromBufferAttribute(a,k).applyMatrix4(M);P.push(v.x,v.y,v.z)}const F=g.index?Array.from(g.index.array):[...Array(a.count).keys()];if(M.determinant()<0)for(let k=0;k<F.length;k+=3)[F[k],F[k+1]]=[F[k+1],F[k]];return{P,F}},take=[];
  auto.body.traverse(m=>{if(!m.isMesh||drv.has(m)||!m.material)return;for(let q=m;q;q=q.parent)if(q===root||q===hood||q===auto.bay||q.userData?.crash||window.crashDents.code?.root===q||window.crashDents.code?.hood===q)return;old.push(m);if(m.name&&!['seat','trim'].includes(m.name)||m.name==='seat'&&m.parent===auto.body)return;take.push(m)});
  for(const m of take){const M=inv.clone().multiply(m.matrixWorld);box.setFromBufferAttribute(m.geometry.attributes.position).applyMatrix4(M);const c=box.getCenter(V()),s=box.getSize(V()),cabin=!!m.name,plate=!cabin&&s.x<.6&&s.x>.4,fin=!cabin&&s.x<.05,p=cabin?19:c.z<-1.7?15:c.z>1.7?(c.y>.85?13:14):c.x<0?5:6;
   const uv=m.geometry.attributes.uv;add({...fine({...lift(m,M),uv:uv&&Array.from(uv.array.slice(0,uv.count*2))},cabin?.1:plate?9:.08),mat:cabin&&!m.material.transparent?behind(m.material,.05):plate?behind(m.material,m.geometry.attributes.uv&&m.material.map?-.074:-.068):m.material,parent:root,panel:p,name:cabin?'cabin':plate?'plate':p===13?'wing':'kit',mode:cabin?'core':fin||plate||p===13?'hard':'soft',one:plate})}
  // Рамка радиатора, провода и усилители бамперов уже собраны видом 'code' в look.js: берём их же.
  const co=window.crashDents.code;if(co?.ok&&co.auto===auto)for(const m of co.meshes())if(m.name==='guts'){const g=m.geometry,P=Array.from((g.attributes.rest||g.attributes.position).array),uv=g.attributes.uv;add({...fine({P,F:g.index?Array.from(g.index.array):[...Array(P.length/3).keys()],uv:uv&&Array.from(uv.array.slice(0,P.length/3*2))},.12),mat:m.material,parent:root,panel:-1,name:'guts',mode:'core'})}
  // Задняя стенка за фонарями: без неё их изнутри видно в щель у задней стойки.
  {const P=[],F=[],b=C.h.body;for(let a=0;a<13;a++)for(let e=0;e<5;e++){P.push(-.72+a*.12,.68+e*.07,b.rear-.2);if(a&&e){const k=a*5+e;F.push(k-6,k-1,k,k-6,k,k-5)}}const mat=ms.black.clone();mat.side=T.DoubleSide;add({P,F,mat,parent:root,panel:14,name:'wall',mode:'core'})}
  // Мотор, радиатор и балки
  this.kits=[];const kit=typeof projectKit!=='undefined'&&projectKit;if(kit){kit.updateMatrixWorld(true);const rinv=auto.root.matrixWorld.clone().invert(),own=new Map();kit.traverse(m=>{if(!m.isMesh||m.userData.crash)return;const M=rinv.clone().multiply(m.matrixWorld);M.elements[13]-=auto.body.position.y;this.kits.push(m);if(!own.has(m.material))own.set(m.material,m.material.transparent?m.material:behind(m.material,.05));{const uv=m.geometry.attributes.uv;const t=add({...fine({...lift(m,M),uv:uv&&Array.from(uv.array.slice(0,uv.count*2))},.2),mat:own.get(m.material),parent:root,panel:-1,name:'inner',mode:'core'}),c=t.mesh.material.color,full=c?.clone();if(c&&!m.material.transparent)t.mesh.onBeforeRender=()=>c.copy(full).multiplyScalar(.1+.9*Math.max(this.open,step(.03,.3,auto.hood.rotation.x)))}})}
  // Прогрев: первый настоящий удар не должен дёрнуть кадр.
  for(const h of [{p:[-.3,.5,-2.2],dir:[0,0,1]},{p:[-.86,.6,-.3],dir:[1,0,0]},{p:[.3,.5,2.4],dir:[0,0,-1]}])for(const kind of ['tree','wall']){const q=S.hit({...h,kind,speed:17,seed:1});if(q){S.place(this.parts);S.refine();S.draw(this.parts);for(const t of this.tails)t.update(S,q)}}
  this.clear();
 },
 // До первого удара видна обычная машина.
 show(on){if(!this.ok||this.on===on)return;this.on=on;this.root.visible=this.hood.visible=on;for(const m of [...this.old,...this.kits])m.visible=!on},
 // Кадр удара: металл смещается. Дальше по шагу на кадр: складки, нормали с краской, потом фары, стёкла и нутро.
 hit(h){
  if(!this.ok)return null;const t=performance.now(),S=this.S,o=S.hit(h,this.gone);if(!o)return null;this.show(true);this.look();const dirty=S.place(this.parts);for(const q of this.tails)q.pend.push(o);
  this.todo=[()=>{S.refine();this.duck()},()=>S.draw(this.parts),()=>{const t=performance.now();for(const q of this.tails)if(q.pend.length){if(performance.now()-t>4)return true;q.catchUp(S)}S.act.fill(0)}];
  this.took=[performance.now()-t];return{D:o.depth,depth:o.depth,met:met(S.C,o,h),zone:o.zone,dirty}
 },
 todo:[],
 // Один шаг; возвращает true, если он был.
 next(){if(!this.todo.length)return false;const t=performance.now();if(this.todo[0]()!==true)this.todo.shift();this.took.push(performance.now()-t);return true},
 finish(){while(this.next());},
 // Насколько мотор на свету: капот поднялся или его нет, крыла нет, перед раскрыт. Иначе красная крышка светится в щели капота.
 look(){const S=this.S,C=S.C;let m=0;C.parts.forEach(p=>{if(p.panel===16)for(let c=p.from*3;c<(p.from+p.m)*3;c+=9){const i=C.tri[c]*3;m=Math.max(m,Math.abs(S.E[i+1]),Math.abs(S.E[i+2]))}});this.open=['1','2','16'].some(q=>this.gone?.has(q))?1:step(.06,.16,m)},
 open:0,
 // Продавленная крыша теснит водителя: он сползает в кресле, а не протыкает её головой.
 duck(){const o=this.auto.driver?.position,{E}=this.S,P=this.S.C.P;let m=0;if(o)for(let i=0;i<P.length;i+=3)if(E[i+1]<0&&P[i+1]>1.2&&Math.abs(P[i]-o.x)<.22&&Math.abs(P[i+2]-o.z)<.22)m=Math.max(m,-E[i+1]);this.sink=clamp(m-.02,0,.3)},
 sink:0,
 clear(){this.open=this.sink=0;this.todo=[];for(const t of this.tails)t.pend=[];this.S.reset();this.S.draw(this.parts,true);for(const t of this.tails)t.reset()},
 reset(){if(!this.ok)return;this.clear();this.show(false)},
 meshes(){return this.list||[]}
};
// crashLook.frame каждый кадр зовёт code.redraw() и, если тот что-то сделал, откладывает свою очередь. Встаём туда же: шаги идут по одному, а отрыв деталей ждёт готового металла.
{const code=window.crashDents.code,B=window.crashDents.blender,old=code?.redraw;if(old)code.redraw=function(){return B.next()||old.call(this)};else B.next=()=>false}
{const B=window.crashDents.blender,up=V(),old=actor13;actor13=dt=>{old(dt);if(B.on&&B.sink&&!walking&&man13.visible&&man13.parent===scene)man13.position.addScaledVector(up.set(0,1,0).transformDirection(auto.body.matrixWorld),-B.sink)}}
if(window.crashBlend)for(const i of Object.keys(crashBlend))unpack(i).catch(e=>console.error('blender.js',e))
})();

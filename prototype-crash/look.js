// ПРОТОТИП АВАРИИ, потом выбросить. Вид повреждений: вмятины кодом, царапины, стёкла, фары, отрыв деталей, обломки, нутро, докатка.
// Договор с другими файлами — в README.md. Оси кузова: +X вправо, +Y вверх, −Z вперёд, метры.
(()=>{
'use strict';
const T=THREE,cl=(v,a,b)=>v<a?a:v>b?b:v,step=(a,b,v)=>{const t=cl((v-a)/(b-a),0,1);return t*t*(3-2*t)};
const hash=n=>{const s=Math.sin(n*127.1+11.7)*43758.5453;return s-Math.floor(s)};
// Плавный шум −1…1 в пространстве, s — размер пятна.
const cell=(x,y,z,k)=>{let h=Math.imul(x*374761393+y*668265263+z*1440662683+k*974634777,1274126177);h^=h>>>13;h=Math.imul(h,1103515245);return((h^h>>>16)>>>0)/2147483648-1};
function noise(x,y,z,k=0){
 const i=Math.floor(x),j=Math.floor(y),l=Math.floor(z);let a=x-i,b=y-j,c=z-l;a=a*a*(3-2*a);b=b*b*(3-2*b);c=c*c*(3-2*c);
 const q=(u,v,w)=>cell(i+u,j+v,l+w,k),m=(p,r,t)=>p+(r-p)*t;
 return m(m(m(q(0,0,0),q(1,0,0),a),m(q(0,1,0),q(1,1,0),a),b),m(m(q(0,0,1),q(1,0,1),a),m(q(0,1,1),q(1,1,1),a),b),c)
}

// ---------- ровная сетка из панелей кузова ----------
const EK=4194304,ek=(a,b)=>a<b?a*EK+b:b*EK+a;
// Точки склеиваются по месту, треугольники поворачиваются наружу.
function weld(tris){
 const P=[],F=[],at=new Map();
 for(const t of tris){const q=[];for(let i=0;i<9;i+=3){const k=Math.round(t[i]*5e3)+','+Math.round(t[i+1]*5e3)+','+Math.round(t[i+2]*5e3);let v=at.get(k);if(v===undefined){v=P.length/3;at.set(k,v);P.push(t[i],t[i+1],t[i+2])}q.push(v)}
  if(q[0]!==q[1]&&q[1]!==q[2]&&q[2]!==q[0])F.push(...q)}
 const m=F.length/3,E=new Map(),seen=new Uint8Array(m);
 for(let t=0;t<m;t++)for(let e=0;e<3;e++){const k=ek(F[t*3+e],F[t*3+(e+1)%3]);if(!E.has(k))E.set(k,[]);E.get(k).push(t)}
 for(let s=0;s<m;s++){if(seen[s])continue;const set=[s];seen[s]=1;
  for(let h=0;h<set.length;h++){const t=set[h];for(let e=0;e<3;e++){const a=F[t*3+e],b=F[t*3+(e+1)%3],near=E.get(ek(a,b));if(near.length!==2)continue;
   for(const u of near){if(seen[u])continue;seen[u]=1;set.push(u);for(let f=0;f<3;f++)if(F[u*3+f]===a&&F[u*3+(f+1)%3]===b){const c=F[u*3+1];F[u*3+1]=F[u*3+2];F[u*3+2]=c;break}}}}
  let out=0;for(const t of set){const n=face(P,F,t),x=cen(P,F,t);out+=n[0]*x[0]+n[1]*(x[1]-.6)*1.4+n[2]*(x[2]-cl(x[2],-1.2,1.4))*2}
  if(out<0)for(const t of set){const c=F[t*3+1];F[t*3+1]=F[t*3+2];F[t*3+2]=c}}
 return{P,F}
}
function face(P,F,t){const a=F[t*3]*3,b=F[t*3+1]*3,c=F[t*3+2]*3,x=P[b]-P[a],y=P[b+1]-P[a+1],z=P[b+2]-P[a+2],u=P[c]-P[a],v=P[c+1]-P[a+1],w=P[c+2]-P[a+2];return[y*w-z*v,z*u-x*w,x*v-y*u]}
const cen=(P,F,t)=>[0,1,2].map(e=>(P[F[t*3]*3+e]+P[F[t*3+1]*3+e]+P[F[t*3+2]*3+e])/3);
// Нормали углов: соседние грани сглаживаются, если сгиб меньше предела.
function corners(P,F,limit){
 const m=F.length/3,U=[],by=new Map(),c=Math.cos(limit*Math.PI/180),N=new Float64Array(m*9);
 for(let t=0;t<m;t++){U.push(face(P,F,t));for(let e=0;e<3;e++){const v=F[t*3+e];if(!by.has(v))by.set(v,[]);by.get(v).push(t)}}
 const L=U.map(n=>Math.hypot(...n)||1e-12);
 for(let t=0;t<m;t++)for(let e=0;e<3;e++){let x=0,y=0,z=0;for(const u of by.get(F[t*3+e]))if((U[t][0]*U[u][0]+U[t][1]*U[u][1]+U[t][2]*U[u][2])>=c*L[t]*L[u]){x+=U[u][0];y+=U[u][1];z+=U[u][2]}const l=1/(Math.hypot(x,y,z)||1);N[t*9+e*3]=x*l;N[t*9+e*3+1]=y*l;N[t*9+e*3+2]=z*l}
 return N
}
// Делит рёбра длиннее lim. Середина ставится на дугу по нормалям, поэтому крупные грани модели становятся гладкими.
function refine(P,F,lim,curved){
 let N=curved&&Array.from(corners(P,F,34)),Q=F;const mid=new Map(),len=(a,b)=>Math.hypot(P[a*3]-P[b*3],P[a*3+1]-P[b*3+1],P[a*3+2]-P[b*3+2]);
 for(let any=true,z=0;any&&z<16;z++){any=false;const R=[],M=[];
  for(let k=0,t=0;k<Q.length;k+=3,t+=9){const l=[len(Q[k],Q[k+1]),len(Q[k+1],Q[k+2]),len(Q[k+2],Q[k])],m=Math.max(...l),nn=N&&[N.slice(t,t+3),N.slice(t+3,t+6),N.slice(t+6,t+9)];
   if(m<=lim){R.push(Q[k],Q[k+1],Q[k+2]);if(N)M.push(...nn[0],...nn[1],...nn[2]);continue}any=true;
   const e=l.indexOf(m),a=Q[k+e],b=Q[k+(e+1)%3],c=Q[k+(e+2)%3];let o=mid.get(ek(a,b)),n=null;
   if(N){const p=nn[e],q=nn[(e+1)%3],d=[0,1,2].map(i=>P[b*3+i]-P[a*3+i]),v=2*(d[0]*(p[0]+q[0])+d[1]*(p[1]+q[1])+d[2]*(p[2]+q[2]))/(m*m);n=[0,1,2].map(i=>p[i]+q[i]-v*d[i]);const s=1/(Math.hypot(...n)||1);n=n.map(x=>x*s);
    if(o===undefined){const w=(d[0]*p[0]+d[1]*p[1]+d[2]*p[2])*.7,u=-(d[0]*q[0]+d[1]*q[1]+d[2]*q[2])*.7;o=P.length/3;mid.set(ek(a,b),o);for(let i=0;i<3;i++)P.push((P[a*3+i]+P[b*3+i])/2-(w*p[i]+u*q[i])/8)}
    M.push(...p,...n,...nn[(e+2)%3],...n,...q,...nn[(e+2)%3])
   }else if(o===undefined){o=P.length/3;mid.set(ek(a,b),o);for(let i=0;i<3;i++)P.push((P[a*3+i]+P[b*3+i])/2)}
   R.push(a,o,c,o,b,c)}
  Q=R;N=N&&M}
 return Q
}
function remesh(P,F,L,bend=.86,tiny=.004){
 F=refine(P,F,L*1.4,true);
 for(let pass=0;pass<4;pass++){
  if(pass)F=refine(P,F,L*1.4,false);
  // Вид точки: 0 внутри, 1 на крае или на ребре формы, 2 угол.
  const m=F.length/3,E=new Map(),n=P.length/3,U=[];for(let t=0;t<m;t++){const q=face(P,F,t),l=1/(Math.hypot(...q)||1e-12);U.push(q.map(v=>v*l));for(let e=0;e<3;e++){const k=ek(F[t*3+e],F[t*3+(e+1)%3]);if(!E.has(k))E.set(k,[]);E.get(k).push(t)}}
  const hard=new Set(),ends=new Map(),kind=new Uint8Array(n);
  for(const [k,s] of E)if(s.length!==2||U[s[0]][0]*U[s[1]][0]+U[s[0]][1]*U[s[1]][1]+U[s[0]][2]*U[s[1]][2]<bend){hard.add(k);const a=Math.floor(k/EK),b=k%EK;for(const [i,j] of [[a,b],[b,a]]){if(!ends.has(i))ends.set(i,[]);ends.get(i).push(j)}}
  for(const [i,q] of ends){kind[i]=2;if(q.length===2){const d=q.map(j=>[0,1,2].map(e=>P[j*3+e]-P[i*3+e]));if((d[0][0]*d[1][0]+d[0][1]*d[1][1]+d[0][2]*d[1][2])/((Math.hypot(...d[0])*Math.hypot(...d[1]))||1)<-.8)kind[i]=1}}
  // Короткие рёбра
  const at=Array.from({length:n},()=>[]),dead=new Uint8Array(m);for(let t=0;t<m;t++)for(let e=0;e<3;e++)at[F[t*3+e]].push(t);
  const len=(a,b)=>Math.hypot(P[a*3]-P[b*3],P[a*3+1]-P[b*3+1],P[a*3+2]-P[b*3+2]),ring=v=>{const s=new Set();for(const t of at[v])if(!dead[t])for(let e=0;e<3;e++)s.add(F[t*3+e]);s.delete(v);return s};
  const list=[...E.keys()].map(k=>[Math.floor(k/EK),k%EK]).map(q=>[...q,len(...q)]).filter(q=>q[2]<L*.68).sort((a,b)=>a[2]-b[2]),gone=new Uint8Array(n);
  for(let [a,b] of list){if(gone[a]||gone[b]||len(a,b)>=L*.68)continue;if(kind[a]<kind[b])[a,b]=[b,a];
   // Убираем b, остаётся a.
   if(kind[b]===2&&len(a,b)>tiny)continue;if(kind[b]===1&&!hard.has(ek(a,b)))continue;
   const share=at[b].filter(t=>!dead[t]&&(F[t*3]===a||F[t*3+1]===a||F[t*3+2]===a));if(!share.length)continue;const ra=ring(a),rb=ring(b);let same=0,ok=true;for(const v of rb)if(ra.has(v))same++;if(same!==share.length)continue;
   for(const v of rb)if(v!==a&&len(a,v)>L*1.5)ok=false;
   if(ok)for(const t of at[b])if(!dead[t]&&!share.includes(t)){const o=face(P,F,t),q=[F[t*3],F[t*3+1],F[t*3+2]].map(v=>v===b?a:v),w=face(P,q,0),l=Math.hypot(...o)*Math.hypot(...w);if(l<1e-14||o[0]*w[0]+o[1]*w[1]+o[2]*w[2]<.6*l){ok=false;break}}
   if(!ok)continue;
   for(const t of share)dead[t]=1;for(const t of at[b])if(!dead[t]){for(let e=0;e<3;e++)if(F[t*3+e]===b)F[t*3+e]=a;at[a].push(t)}gone[b]=1}
  F=F.filter((_,i)=>!dead[i/3|0]);
  // Диагонали: из двух треугольников получаются менее вытянутые
  for(let z=0;z<3;z++){const G=new Map(),m2=F.length/3;for(let t=0;t<m2;t++)for(let e=0;e<3;e++){const k=ek(F[t*3+e],F[t*3+(e+1)%3]);if(!G.has(k))G.set(k,[]);G.get(k).push(t*3+e)}const busy=new Uint8Array(m2);
   for(const [k,s] of G){if(s.length!==2||hard.has(k))continue;const [x,y]=s,t=x/3|0,u=y/3|0;if(busy[t]||busy[u])continue;const a=F[x],b=F[t*3+(x%3+1)%3],c=F[t*3+(x%3+2)%3],d=F[u*3+(y%3+2)%3];if(F[y]!==b||c===d||G.has(ek(c,d)))continue;
    const ang=(o,p,q)=>{const e=[0,1,2].map(i=>P[p*3+i]-P[o*3+i]),f=[0,1,2].map(i=>P[q*3+i]-P[o*3+i]);return Math.acos(cl((e[0]*f[0]+e[1]*f[1]+e[2]*f[2])/((Math.hypot(...e)*Math.hypot(...f))||1),-1,1))};
    if(ang(c,a,b)+ang(d,a,b)<Math.PI+.08)continue;const n0=face(P,[a,b,c],0),n1=face(P,[a,d,c],0),n2=face(P,[d,b,c],0),dot=(p,q)=>p[0]*q[0]+p[1]*q[1]+p[2]*q[2];if(dot(n0,n1)<=0||dot(n0,n2)<=0)continue;
    F[t*3]=a;F[t*3+1]=d;F[t*3+2]=c;F[u*3]=d;F[u*3+1]=b;F[u*3+2]=c;busy[t]=busy[u]=1;G.set(ek(c,d),[0,0,0])}}
  // Выравнивание вдоль поверхности
  const near=new Map(),nor=new Float64Array(n*3);for(let t=0;t<F.length/3;t++){const q=face(P,F,t);for(let e=0;e<3;e++){const v=F[t*3+e];for(let i=0;i<3;i++)nor[v*3+i]+=q[i];if(!near.has(v))near.set(v,new Set());near.get(v).add(F[t*3+(e+1)%3]).add(F[t*3+(e+2)%3])}}
  for(let z=0;z<2;z++)for(const [v,s] of near){if(kind[v]===2)continue;let q=[0,0,0],w=0,dir=null;
   if(kind[v]===1){const e=[...s].filter(j=>kind[j]&&hard.has(ek(v,j)));if(e.length!==2)continue;dir=[0,1,2].map(i=>P[e[1]*3+i]-P[e[0]*3+i]);const l=Math.hypot(...dir)||1;dir=dir.map(x=>x/l);for(const j of e){for(let i=0;i<3;i++)q[i]+=P[j*3+i];w++}}
   else for(const j of s){for(let i=0;i<3;i++)q[i]+=P[j*3+i];w++}
   q=q.map((x,i)=>x/w-P[v*3+i]);if(dir){const d=q[0]*dir[0]+q[1]*dir[1]+q[2]*dir[2];q=dir.map(x=>x*d)}else{const x=nor[v*3],y=nor[v*3+1],zz=nor[v*3+2],l=x*x+y*y+zz*zz||1,d=(q[0]*x+q[1]*y+q[2]*zz)/l;q=[q[0]-d*x,q[1]-d*y,q[2]-d*zz]}
   for(let i=0;i<3;i++)P[v*3+i]+=q[i]*.6}
 }
 // Без лишних точек
 const map=new Map(),R=[];F=F.map(v=>{let q=map.get(v);if(q===undefined){q=R.length/3;map.set(v,q);R.push(P[v*3],P[v*3+1],P[v*3+2])}return q});
 return{P:R,F}
}

// ---------- данные машин ----------
// Всё, чем машины отличаются при ударе. Код ниже общий: для другой машины нужна только своя запись. Метры, оси кузова.
const CARS=window.crashCars=window.crashCars||{};
CARS[0]={
 name:'Mark II',
 soft:1, // во сколько раз кузов мнётся глубже обычного
 // Жёсткие места. at — центр, half — половины размеров, give — какая доля удара проходит дальше (0 — камень, 1 — пусто), both — такое же справа.
 // Бампер, решётка, капот, середина крыльев и дверей мягкие, поэтому здесь их нет.
 hard:[
  {name:'мотор',at:[0,.57,-1.41],half:[.27,.25,.34],give:.1},
  {name:'передние лонжероны',at:[.5,.45,-1.47],half:[.045,.07,.52],give:.6,both:1},
  {name:'чашки передней подвески',at:[.58,.68,-1.34],half:[.12,.13,.15],give:.12,both:1},
  {name:'передние колёса',at:[.77,.32,-1.37],half:[.1,.29,.29],give:.35,both:1},
  {name:'моторный щит',at:[0,.62,-.84],half:[.7,.34,.05],give:.12},
  {name:'передние стойки',at:[.7,.6,-.78],half:[.06,.38,.06],give:.3,both:1},
  {name:'пороги',at:[.72,.27,.02],half:[.07,.075,.92],give:.55,both:1},
  {name:'средние стойки',at:[.72,.72,.27],half:[.05,.44,.05],give:.62,both:1},
  {name:'пол и сиденья',at:[0,.32,.1],half:[.6,.14,.85],give:.15},
  {name:'дуга крыши',at:[0,1.33,.25],half:[.52,.03,.05],give:.85},
  {name:'рама лобового',at:[0,1.3,-.42],half:[.5,.03,.05],give:.82},
  {name:'задние колёса',at:[.77,.32,1.37],half:[.1,.29,.29],give:.35,both:1},
  {name:'задние чашки',at:[.58,.72,1.38],half:[.12,.15,.16],give:.15,both:1},
  {name:'задние лонжероны',at:[.52,.44,1.95],half:[.045,.07,.38],give:.6,both:1},
  {name:'бак и спинка дивана',at:[0,.5,1.32],half:[.55,.25,.12],give:.15},
 ],
 // Листы: hold — держится за каркас, tent — встаёт домиком, wave — идёт гармошкой, facet — размер плоских граней.
 sheets:{
  0:{hold:.1,tent:.04,wave:.12,facet:.18,fine:.045},nose:{hold:.03,tent:.1,wave:.6,facet:.09},16:{hold:.006,tent:.8,wave:.25,facet:.165},13:{hold:.008,tent:.62,wave:.3,facet:.16},
  1:{tent:.16,wave:1,facet:.125},2:{tent:.16,wave:1,facet:.125},3:{tent:.14,wave:.9,facet:.13},4:{tent:.14,wave:.9,facet:.13},
  '5a':{facet:.15},'5b':{facet:.15},'6a':{facet:.15},'6b':{facet:.15},14:{hold:.02,facet:.12},15:{hold:.02,facet:.115}},
 // Где кончается одна отлетающая деталь и начинается другая.
 cut:{nose:-1.735,doors:.262,glass:.28,bumperF:.585,bumperR:.62,grille:.42,frame:.5,lip:.69},
 // Верх стоек: между ними ломается крыша.
 posts:[[.56,1.27,-.42],[.57,1.31,.27],[.5,1.27,.98]],
 // Чем деталь держится за кузов: точки креплений.
 ties:{bumperF:[[-.7,.52,-1.8],[.7,.52,-1.8]],bumperR:[[-.7,.52,1.85],[.7,.52,1.85]],hood:[[-.55,.95,-.98],[.55,.95,-.98]],lid:[[-.5,1.02,1.4],[.5,1.02,1.4]],wingL:[[-.8,.85,-.95],[-.82,.35,-.92],[-.7,.8,-1.7]],wingR:[[.8,.85,-.95],[.82,.35,-.92],[.7,.8,-1.7]],
  doorFL:[[-.82,.85,-.76],[-.82,.4,-.76]],doorFR:[[.82,.85,-.76],[.82,.4,-.76]],doorRL:[[-.82,.85,.28],[-.82,.4,.28]],doorRR:[[.82,.85,.28],[.82,.4,.28]],mirrorL:[[-.8,.96,-.56]],mirrorR:[[.8,.96,-.56]],spoiler:[[-.55,1.05,2.1],[.55,1.05,2.1]],sillL:[[-.84,.25,-.85],[-.84,.25,.9]],sillR:[[.84,.25,-.85],[.84,.25,.9]]},
 // Точка и направление, на чём деталь повисает.
 pin:{bumperF:[.72,.5,-1.78],bumperR:[.72,.5,1.78],hood:[0,.965,-.985],lid:[0,1.02,1.87],mirror:[.76,.98,-.55]},
 steam:[0,.76,-1.6],
 // Нутро под сорванными деталями: [материал, центр, размер, наклон, поворот]; у пар есть both.
 guts:{
  box:[['steel',[0,.725,-1.9],[1.1,.045,.055]],['steel',[0,.36,-1.88],[1.2,.05,.07]],['rad',[0,.55,-2.03],[.7,.42,.018]],['black',[0,.545,-1.8],[.74,.37,.05]],
   ['steel',[0,.56,2.27],[1.36,.5,.02]],['raw',[0,.47,2.37],[1.24,.09,.045]],['black',[0,.4,1.85],[1.2,.02,.85]]],
  both:[['steel',[.5,.45,-1.96],[.085,.1,.2]],['steel',[.5,.43,-1.45],[.08,.12,.95]],['steel',[.4,.55,-1.88],[.05,.36,.04]],['steel',[.575,.63,-1.38],[.018,.3,.92]],
   ['black',[.58,.68,-1.83],[.3,.11,.08]],['steel',[.63,.755,-1.3],[.05,.03,.8],-.12],['black',[.7,.5,-1.79],[.16,.34,.02]],
   ['steel',[.52,.44,2.3],[.08,.09,.16]],['steel',[.66,.6,1.95],[.016,.36,.66]],['black',[.6,.79,2.3],[.34,.1,.03]]],
  // Балка бампера повторяет его дугу: z = at + bow·x²
  beam:{y:.475,at:-2.085,bow:.16,half:.65},
  wire:[['black',.022,[[-.3,.7,-1.82],[-.32,.78,-1.7],[-.2,.8,-1.55],[-.1,.76,-1.45]]]],
  wires:[['black',.008,[[.46,.7,-1.86],[.52,.6,-1.95],[.6,.55,-1.93],[.66,.62,-1.86]]],['red',.0045,[[.48,.69,-1.87],[.56,.58,-1.98],[.63,.6,-1.9]]],['yellow',.0045,[[.45,.68,-1.88],[.5,.54,-1.99],[.58,.5,-1.96]]]]},
};
const spec=()=>CARS[save.index]||CARS[0];

// ---------- кузов из листов ----------
// Куски: панели из sedans-data.js, но двери поделены по стойке (линия разреза уже есть), а нос отделён от передних крыльев.
const PART=(p,z,c)=>p===5||p===6?p+(z<c.doors?'a':'b'):(p===1||p===2)&&z<c.nose?'nose':''+p;
const DOOR=/^[56]/,SHEET=new Set([0,1,2,3,4,5,6,13,14,15,16]);
const store={};
function rowTris(i,test){
 const b=sedanBytes[i],out=[];
 for(const [p,k,nv,ni,off] of sedanPacks[i].rows){if(!test(p,k))continue;const v=new Int16Array(b,off,nv*3),ix=new Uint16Array(b,off+nv*9+(nv&1),ni);
  for(let q=0;q<ni;q+=3){const t=[];for(let e=0;e<3;e++)t.push(v[ix[q+e]*3]*1e-4,v[ix[q+e]*3+1]*1e-4,v[ix[q+e]*3+2]*1e-4);t.p=p;t.k=k;out.push(t)}}
 return out
}
const mixUp=l=>{for(let q=l.length-1;q>0;q--){const j=Math.floor(hash(q)*(q+1));[l[q],l[j]]=[l[j],l[q]]}return l};
const pack=(l,w)=>({n:l.length,id:Int32Array.from(l.flatMap(e=>w>2?[e[0],e[1],e[3],e[4]]:[e[0],e[1]])),len:Float32Array.from(l,e=>e[2])});
function normals(X,tri,N){N.fill(0);for(let q=0;q<tri.length;q+=3){const a=tri[q]*3,b=tri[q+1]*3,c=tri[q+2]*3,x=X[b]-X[a],y=X[b+1]-X[a+1],z=X[b+2]-X[a+2],u=X[c]-X[a],v=X[c+1]-X[a+1],w=X[c+2]-X[a+2],nx=y*w-z*v,ny=z*u-x*w,nz=x*v-y*u;for(const i of [a,b,c]){N[i]+=nx;N[i+1]+=ny;N[i+2]+=nz}}
 for(let i=0;i<N.length;i+=3){const l=1/(Math.sqrt(N[i]*N[i]+N[i+1]*N[i+1]+N[i+2]*N[i+2])||1);N[i]*=l;N[i+1]*=l;N[i+2]*=l}return N}
// Сетка со связями: рёбра, пары через ребро для жёсткости на сгиб, стыки соседних панелей.
function level(list,reach){
 const X=[],tri=[],parts=[];
 for(const s of list){const base=X.length/3,from=tri.length/3;for(const v of s.P)X.push(v);for(const v of s.F)tri.push(v+base);parts.push({name:s.name,panel:s.panel,base,n:s.P.length/3,from,m:s.F.length/3})}
 const n=X.length/3,m=tri.length/3,part=new Uint8Array(n);parts.forEach((p,q)=>part.fill(q,p.base,p.base+p.n));
 const E=new Map();for(let t=0;t<m;t++)for(let e=0;e<3;e++){const k=ek(tri[t*3+e],tri[t*3+(e+1)%3]);if(!E.has(k))E.set(k,[]);E.get(k).push(tri[t*3+(e+2)%3])}
 const R=Float32Array.from(X),dist=(a,b)=>Math.hypot(R[a*3]-R[b*3],R[a*3+1]-R[b*3+1],R[a*3+2]-R[b*3+2]),edge=[],bend=[],rim=new Set();
 for(const [k,o] of E){const a=Math.floor(k/EK),b=k%EK;edge.push([a,b,dist(a,b)]);if(o.length===2&&o[0]!==o[1])bend.push([o[0],o[1],dist(o[0],o[1]),a,b]);else if(o.length===1){rim.add(a);rim.add(b)}}
 // Стыки соседних панелей держатся, пока не разойдутся.
 const link=[],box=new Map(),key=(v,d=[0,0,0])=>[0,1,2].map(c=>Math.floor(R[v*3+c]/.09)+d[c]).join();for(const v of rim){const k=key(v);if(!box.has(k))box.set(k,[]);box.get(k).push(v)}
 for(const v of rim){let best=reach,at=-1;for(let a=-1;a<2;a++)for(let b=-1;b<2;b++)for(let c=-1;c<2;c++)for(const u of box.get(key(v,[a,b,c]))||[])if(part[u]!==part[v]){const d=dist(u,v);if(d<best){best=d;at=u}}if(at>=0)link.push([v,at,best])}
 // Порядок перемешан, чтобы складки не тянулись вдоль сетки.
 mixUp(edge);mixUp(bend);
 const deg=new Int32Array(n+1);for(const v of tri)deg[v+1]++;for(let v=0;v<n;v++)deg[v+1]+=deg[v];const fill=deg.slice(),at=new Int32Array(tri.length);tri.forEach((v,q)=>{at[fill[v]++]=q});
 const T3=Int32Array.from(tri);
 // Соседи по кромке панели.
 const side=Array.from({length:n},()=>[]);for(const [k,o] of E)if(o.length===1){const a=Math.floor(k/EK),b=k%EK;side[a].push(b);side[b].push(a)}
 return{n,m,side,R,N:normals(R,T3,new Float32Array(n*3)),part,parts,rim:Uint8Array.from({length:n},(_,v)=>rim.has(v)),tri:T3,E:pack(edge,2),B:pack(bend,4),K:pack(link,2),deg,at}
}
// Ближайшая точка треугольника: веса вершин.
function near3(P,a,b,c,x,y,z,o){
 const ax=P[a],ay=P[a+1],az=P[a+2],e0=P[b]-ax,e1=P[b+1]-ay,e2=P[b+2]-az,f0=P[c]-ax,f1=P[c+1]-ay,f2=P[c+2]-az,x0=x-ax,y0=y-ay,z0=z-az;
 const d1=e0*x0+e1*y0+e2*z0,d2=f0*x0+f1*y0+f2*z0,ee=e0*e0+e1*e1+e2*e2,ef=e0*f0+e1*f1+e2*f2,ff=f0*f0+f1*f1+f2*f2,D=ee*ff-ef*ef||1e-12;let v=(ff*d1-ef*d2)/D,w=(ee*d2-ef*d1)/D;
 if(v<0||w<0||v+w>1){let best=9e9;const seg=(p,q,s,t,l)=>{const k=cl(l,0,1),V=p+(s-p)*k,W=q+(t-q)*k,X=e0*V+f0*W-x0,Y=e1*V+f1*W-y0,Z=e2*V+f2*W-z0,g=X*X+Y*Y+Z*Z;if(g<best){best=g;v=V;w=W}};
  seg(0,0,1,0,d1/ee);seg(0,0,0,1,d2/ff);const h=ee-2*ef+ff||1e-12;seg(1,0,0,1,(d2-d1+ee-ef)/h)}
 const X=e0*v+f0*w-x0,Y=e1*v+f1*w-y0,Z=e2*v+f2*w-z0;o.v=v;o.w=w;return o.d=X*X+Y*Y+Z*Z
}
function align({P,F},c,lim){
 const n=P.length/3,o={},at=Array.from({length:n},()=>[]),lock=new Uint8Array(n),E=new Map(),m=F.length/3;for(let t=0;t<m;t++)for(let e=0;e<3;e++){at[F[t*3+e]].push(t);const k=ek(F[t*3+e],F[t*3+(e+1)%3]);if(!E.has(k))E.set(k,[]);E.get(k).push(t)}
 for(const [k,s] of E){let hard=s.length!==2;if(!hard){const a=face(P,F,s[0]),b=face(P,F,s[1]);hard=a[0]*b[0]+a[1]*b[1]+a[2]*b[2]<.9*Math.hypot(...a)*Math.hypot(...b)}if(hard){lock[Math.floor(k/EK)]=1;lock[k%EK]=1}}
 const C=c.P,list=[],on=new Array(n).fill(null);
 for(let v=0;v<n;v++){if(lock[v])continue;const x=P[v*3],y=P[v*3+1],z=P[v*3+2];let best=9e9,T0=null,b=null;for(let t=0;t<c.F.length;t+=3){const i=c.F[t]*3,j=c.F[t+1]*3,k=c.F[t+2]*3,d=near3(C,i,j,k,x,y,z,o);if(d<best){best=d;T0=[i,j,k];b=[1-o.v-o.w,o.v,o.w]}}
  const pt=w=>[0,1,2].map(e=>w[0]*C[T0[0]+e]+w[1]*C[T0[1]+e]+w[2]*C[T0[2]+e]),foot=pt(b),off=[x-foot[0],y-foot[1],z-foot[2]];if(Math.hypot(...off)>.02)continue;
  let gain=null;for(let e=0;e<3;e++){const w=[0,0,0];w[e]=1;const q=pt(w),d=Math.hypot(q[0]-foot[0],q[1]-foot[1],q[2]-foot[2]);if(d<lim*.9&&(!gain||d<gain.d))gain={d:d*.5,q,key:'v'+T0[e]}}
  if(!gain)for(let e=0;e<3;e++){const i=T0[e],j=T0[(e+1)%3],D=[C[j]-C[i],C[j+1]-C[i+1],C[j+2]-C[i+2]],l=D[0]*D[0]+D[1]*D[1]+D[2]*D[2],s=cl(((foot[0]-C[i])*D[0]+(foot[1]-C[i+1])*D[1]+(foot[2]-C[i+2])*D[2])/l,0,1),q=[C[i]+D[0]*s,C[i+1]+D[1]*s,C[i+2]+D[2]*s],d=Math.hypot(q[0]-foot[0],q[1]-foot[1],q[2]-foot[2]);if(d<lim&&(!gain||d<gain.d))gain={d,q,key:'e'+Math.min(i,j)+'_'+Math.max(i,j)}}
  if(gain)list.push([gain.d,v,gain.q.map((a,e)=>a+off[e]),gain.key])}
 list.sort((a,b)=>a[0]-b[0]);
 for(const [,v,q,key] of list){const old=[P[v*3],P[v*3+1],P[v*3+2]],n0=at[v].map(t=>face(P,F,t));for(let e=0;e<3;e++)P[v*3+e]=q[e];
  if(at[v].some((t,i)=>{const a=n0[i],b=face(P,F,t),l=a[0]*a[0]+a[1]*a[1]+a[2]*a[2];return a[0]*b[0]+a[1]*b[1]+a[2]*b[2]<.16*l}))for(let e=0;e<3;e++)P[v*3+e]=old[e];else on[v]=key}
 // Диагональ, которая перечёркивает залом, поворачивается вдоль него.
 for(const [k,s] of E){if(s.length!==2)continue;const a=Math.floor(k/EK),b=k%EK,[t,u]=s,c0=[0,1,2].map(e=>F[t*3+e]),d0=[0,1,2].map(e=>F[u*3+e]),i=c0.indexOf(a),fwd=c0[(i+1)%3]===b,x=c0.find(v=>v!==a&&v!==b),y=d0.find(v=>v!==a&&v!==b);if(!c0.includes(b)||!d0.includes(a)||!d0.includes(b)||x===undefined||y===undefined||x===y)continue;
  if(!on[x]||on[x]!==on[y]||on[x][0]!=='e'||on[a]===on[x]||on[b]===on[x]||E.has(ek(x,y)))continue;const n0=face(P,c0,0),A=[x,a,y],B=[y,b,x],f1=face(P,A,0),f2=face(P,B,0),sg=(p,q)=>p[0]*q[0]+p[1]*q[1]+p[2]*q[2],dir=fwd?1:-1,g=sg(f1,n0),h=sg(f2,n0),l=.1*sg(n0,n0);
  if(g>l&&h>l){for(let e=0;e<3;e++){F[t*3+e]=A[e];F[u*3+e]=B[e]}}else if(g<-l&&h<-l){for(let e=0;e<3;e++){F[t*3+e]=A[2-e];F[u*3+e]=B[2-e]}}else continue;
  E.set(ek(x,y),[])}
}
// Всё, что не зависит от раскраски и ударов. Считается один раз на модель, около секунды.
function build(i){
 if(store[i])return store[i];const {sheets,cut}=CARS[i];
 const sets=new Map(),small=[],fine=[],big=[];
 for(const t of rowTris(i,(p,k)=>k==='paint'&&p<17)){const z=(t[2]+t[5]+t[8])/3,name=SHEET.has(t.p)?PART(t.p,z,cut):'m'+t.p;if(!sets.has(name))sets.set(name,{name,panel:t.p,tris:[]});sets.get(name).tris.push(t)}
 for(const s of sets.values()){
  const {P,F}=weld(s.tris);
  // Ручки дверей и прочая мелочь — отдельные островки, они едут за листом.
  const n=P.length/3,up=Int32Array.from({length:n},(_,v)=>v),find=v=>{while(up[v]!==v)v=up[v]=up[up[v]];return v};for(let q=0;q<F.length;q+=3){up[find(F[q])]=find(F[q+1]);up[find(F[q+1])]=find(F[q+2])}
  const area=new Map();for(let t=0;t<F.length/3;t++){const r=find(F[t*3]);area.set(r,(area.get(r)||0)+Math.hypot(...face(P,F,t))/2)}
  // Молдинг двери — тоже отдельная полоса: узкая по высоте.
  const lo=new Map(),hi=new Map();for(const v of F){const r=find(v),y=P[v*3+1];lo.set(r,Math.min(lo.get(r)??9,y));hi.set(r,Math.max(hi.get(r)??-9,y))}
  const strip=r=>DOOR.test(s.name)&&hi.get(r)-lo.get(r)<.05;
  const keep=[],rest=[];for(let t=0;t<F.length/3;t++)(area.get(find(F[t*3]))>.03&&s.name[0]!=='m'&&!strip(find(F[t*3]))?keep:rest).push(F[t*3],F[t*3+1],F[t*3+2]);
  if(rest.length){const map=new Map(),q=[];small.push({name:s.name,panel:s.panel,F:rest.map(v=>{let u=map.get(v);if(u===undefined){u=q.length/3;map.set(v,u);q.push(P[v*3],P[v*3+1],P[v*3+2])}return u}),P:q})}
  if(!keep.length)continue;
  const L=sheets[s.name]?.facet??.115;
  fine.push({name:s.name,panel:s.panel,...remesh(P.slice(),keep.slice(),sheets[s.name]?.fine??.034)});
  big.push({name:s.name,panel:s.panel,...remesh(P.slice(),keep.slice(),L,.45,L*.45)})
 }
 // Точки мелкой сетки рядом с будущим заломом съезжают на него: иначе сгиб идёт зубьями поперёк треугольников.
 fine.forEach((p,q)=>align(p,big[q],(sheets[p.name]?.fine??.034)*.56));
 const f=level(fine,.026),c=level(big,.08);
 // Каждая точка мелкой сетки лежит на своей крупной грани.
 const to=new Int32Array(f.n*3),k=new Float32Array(f.n*3),h=new Float32Array(f.n),e=new Float32Array(f.n*3),o={};
 f.parts.forEach((p,q)=>{const g=c.parts[q];for(let v=p.base;v<p.base+p.n;v++){const i=v*3,x=f.R[i],y=f.R[i+1],z=f.R[i+2];let best=9e9;
  for(let t=g.from;t<g.from+g.m;t++){const a=c.tri[t*3],b=c.tri[t*3+1],d=c.tri[t*3+2],l=near3(c.R,a*3,b*3,d*3,x,y,z,o);if(l<best-1e-9){best=l;to[i]=a;to[i+1]=b;to[i+2]=d;k[i]=1-o.v-o.w;k[i+1]=o.v;k[i+2]=o.w}}
  const s=[0,1,2].map(w=>k[i]*c.N[to[i]*3+w]+k[i+1]*c.N[to[i+1]*3+w]+k[i+2]*c.N[to[i+2]*3+w]),r=[0,1,2].map(w=>f.R[i+w]-k[i]*c.R[to[i]*3+w]-k[i+1]*c.R[to[i+1]*3+w]-k[i+2]*c.R[to[i+2]*3+w]);
  h[v]=(r[0]*s[0]+r[1]*s[1]+r[2]*s[2])/((s[0]*s[0]+s[1]*s[1]+s[2]*s[2])||1);for(let w=0;w<3;w++)e[i+w]=r[w]-h[v]*s[w]}});
 return store[i]={f,c,small,bind:{to,k,h,e}}
}

// ---------- удар ----------
// Глубина вмятины, м: таблица ступеней из docs/исследование-повреждения.md, между ступенями плавно.
// Крыша слабее всего, а ложится на неё вся машина: даже тихий переворот на снег её проминает.
const ROOF=[[3,0],[4.5,.07],[6.5,.14],[10,.25],[16.7,.42],[25,.52]],onRoof=h=>(h.kind==='ground'||h.kind==='snow')&&h.dir[1]<-.6&&h.p[1]>.8;
const DEEP=[[4,0],[5.5,.045],[7,.075],[11,.16],[16.7,.31],[22,.41],[30,.5]];
function depth(h){
 const k=h.speed,T0=onRoof(h)?ROOF:DEEP;let d=T0.at(-1)[1];for(let i=1;i<T0.length;i++)if(k<T0[i][0]){const [a,b]=[T0[i-1],T0[i]];d=k<a[0]?0:b[1]+(a[1]-b[1])*(b[0]-k)/(b[0]-a[0]);break}
 const m={tree:1.45,post:1.3,wall:.8,car:.85,ground:.9,snow:onRoof(h)?.85:h.p[1]>.6?.55:.3}[h.kind]||1,door=(h.kind==='tree'||h.kind==='post')&&Math.abs(h.dir[0])>.6?1.2:1;d*=door;return Math.min(d*m*spec().soft,h.kind==='tree'||h.kind==='post'?.52:.46)
}
// Поле смятия: пирамида от места удара. u — доля глубины 1…0 от удара к краю зоны.
// Жёсткие места на пути удара в осях удара: s вглубь, a поперёк, b вверх.
const bones=(car,d,ax,up,p,s0)=>car.hard.flatMap(o=>(o.both?[1,-1]:[1]).map(k=>{const c=[o.at[0]*k-p[0],o.at[1]-p[1],o.at[2]-p[2]],on=e=>[c[0]*e[0]+c[1]*e[1]+c[2]*e[2],Math.abs(e[0])*o.half[0]+Math.abs(e[1])*o.half[1]+Math.abs(e[2])*o.half[2]],[s,hs]=on(d),[a,ha]=on(ax),[b,hb]=on(up);
 return{name:o.name,n:o.both?2:1,s:s-hs-s0,back:s+hs-s0,a,ha,b,hb,give:o.give}}));
function field(h,D,s0,car){
 const d=h.dir,p=h.p,narrow=h.kind==='tree'||h.kind==='post',r=h.r||(narrow?.2:.8),flat=h.kind==='ground'||h.kind==='snow',front=Math.abs(d[2])>.6,door=narrow&&!front&&!flat;
 // Боковые оси: у дерева и стены вертикаль свободна, у земли зона круглая.
 let ax=[-d[2],0,d[0]],l=Math.hypot(...ax);ax=l>.3?ax.map(v=>v/l):[1,0,0];
 const up=[d[1]*ax[2]-d[2]*ax[1],d[2]*ax[0]-d[0]*ax[2],d[0]*ax[1]-d[1]*ax[0]];
 const w=narrow?(front?.22+.8*D:.18+.95*D):onRoof(h)?.5+.8*D:.3+.7*D,L=(front?.28+2.35*D:.2+1.9*D)*(narrow?1:1.05),core=narrow?r*(door?.62:.45):r;
 const seed=(h.seed||1)*7.3,all=bones(car,d,ax,up,p,s0),met=[],D0=D;
 // Само препятствие тоже упирается: до жёсткого места идёт легко, дальше — только та доля, что оно пропускает.
 for(const o of [...all].sort((x,y)=>x.s-y.s)){if(o.s<0&&o.back<.1)continue;const over=Math.min(1,Math.max(0,Math.min(r,o.a+o.ha)-Math.max(-r,o.a-o.ha))/Math.min(2*r,2*o.ha)),high=door?Math.max(0,Math.min(1,(.25+o.hb-Math.abs(o.b))/.2)):flat||h.kind==='car'?Math.max(0,Math.min(1,(.38+o.hb-Math.abs(o.b))/.2)):1,k=over*high,g=Math.max(0,o.s);if(D>g&&k>0){const give=1-(1-(onRoof(h)?Math.sqrt(Math.max(.6,o.give)):o.give))*k; // крыша падает вместе с верхом стоек
   D=g+(D-g)*(r>.6&&o.n>1?Math.sqrt(give):give);if(k>.3&&!met.includes(o.name))met.push(o.name)}}
 D=Math.max(D,D0*.5);
 // Дальше нужны только те места, до которых доходит поле.
 const hard=all.filter(o=>Math.abs(o.a)-o.ha<core+w*1.1+.1&&o.s<D+L&&o.back>-.3),M=.13;
 // Линии излома: начало, конец, ширина склона с одной и с другой стороны, высота. Лист между ними остаётся плоским.
 const lines=[],H=(i,j)=>hash(seed+i*7.7+j*3.1),line=(a0,b0,a1,b1,w0,w1,h)=>lines.push({a0,b0,u:a1-a0,v:b1-b0,l:(a1-a0)**2+(b1-b0)**2,w0,w1,h});
 if(door){const top=.92-p[1],low=.24-p[1],edge=core+w,mid=.57-p[1]+.12*(H(0,9)-.5);
  // Четыре главных — от середины ложбины к углам двери, помельче — между ними и поперёк ложбины у верха и порога.
  for(const [i,k,e] of [[0,-1,top],[1,-1,low],[2,1,top],[3,1,low]]){const s0=H(i,1);line(k*(core+w*.05),mid+(e-mid)*(.05+.3*s0),k*edge*(.85+.35*H(i,2)),e+(mid-e)*.25*H(i,3),.05+.03*H(i,4),.13+.09*H(i,5),Math.min(.05,.13*D)*(.65+.5*H(i,6)))}
  for(let i=4;i<9;i++){const k=i%2?1:-1,b0=low+(top-low)*H(i,1),a0=k*(core+w*(.05+.45*H(i,2)));line(a0,b0,a0+k*w*(.35+.4*H(i,3)),b0+(H(i,4)-.5)*.42,.03+.02*H(i,5),.06+.05*H(i,6),(H(i,7)<.4?-1:1)*Math.min(.018,.055*D)*(.6+.6*H(i,8)))}}
 // Плоский удар в борт: перелом вдоль машины на высоте бампера и косые к углам пятна.
 else if(!front&&!flat&&Math.abs(d[0])>.6){const y0=.5-p[1]+.1*(H(0,1)-.5),e=core*.8;line(-e*(.8+.3*H(0,2)),y0-.05,e*(.8+.3*H(0,3)),y0+.05*H(0,4),.06,.17,-Math.min(.045,.3*D));
  for(let i=1;i<7;i++){const k=i%2?1:-1,t=i<3?1:i<5?-1:0,a0=k*core*(.15+.45*H(i,1));line(a0,y0+t*.06,k*(core+w*(.2+.5*H(i,2))),t?y0+t*(.2+.18*H(i,3)):y0+.3*(H(i,3)-.5),.04+.03*H(i,4),.1+.08*H(i,5),(H(i,6)<.35?-1:1)*Math.min(.03,.2*D)*(.6+.6*H(i,7)))}}
 // Крыша складывается прямыми гранями: от места удара к верху стоек и между соседними стойками.
 else if(flat&&p[1]>.8&&d[1]<-.6){const at=q=>[0,1].map(e=>{const A=e?up:ax;return(q[0]-p[0])*A[0]+(q[1]-p[1])*A[1]+(q[2]-p[2])*A[2]}),P=car.posts.flatMap(q=>[at(q),at([-q[0],q[1],q[2]])]),far=core+w*1.5,h0=Math.min(.045,.2*D);
  // К трём ближним стойкам и к одной через крышу — по одному длинному залому.
  const near=P.map(q=>[Math.hypot(...q),...q]).filter(q=>q[0]>.3).sort((x,y)=>x[0]-y[0]);
  [near[0],near[1],near[2],near[4]].forEach(([m,a,b],i)=>{const k=Math.min(1,far/m),c=.08+.1*H(i,1),t=.25*(H(i,2)-.5);line(c*(a/m-t*b/m),c*(b/m+t*a/m),a*k*.94,b*k*.94,.05+.03*H(i,3),.2+.12*H(i,4),(i===2?-1:1)*h0*(.8+.4*H(i,5)))});
  // Перемычка между ближними стойками: край провала.
  {const [,a,b]=near[0],[,x,y]=near[2],o=.45+.2*H(5,1);line((a*.9+x*.1)*o,(b*.9+y*.1)*o,(a*.1+x*.9)*o,(b*.1+y*.9)*o,.05,.16,h0*.8)}}
 // Капот и крышка ломаются веером от выемки к углам: те же линии, но в плоскости листа (поперёк и вглубь).
 const deck=[];if(!flat&&!door&&Math.abs(d[2])>.6){const to=deck,keep=lines.length,far=Math.min(1.15,.45+2*D),c0=narrow?.1:core*.55;for(const [i,k] of [[0,-1],[1,1]]){line(k*c0*(.7+.5*H(i,21)),D*.9+.05,k*(.42+.22*H(i,22)),far*(.8+.25*H(i,23)),.06+.03*H(i,24),.2+.1*H(i,25),Math.min(.05,.12*D)*(.75+.5*H(i,26)));line(k*(c0+w*.35),D*.5+.06,k*(.5+.2*H(i,27)),D+.2+.25*H(i,28),.04+.02*H(i,29),.12+.06*H(i,30),(H(i,31)<.5?-1:1)*Math.min(.03,.08*D))}
  line(-.35-.2*H(2,21),D+.12+.15*H(2,22),.35+.2*H(2,23),D+.12+.15*H(2,24),.05,.16,-Math.min(.035,.09*D));to.push(...lines.splice(keep))}
 const poly=(a,b)=>{let m=0;for(let i=0;i<6;i++){const t=(i+.7*H(i,11))*1.047+seed;m=Math.max(m,(a*Math.cos(t)+b*Math.sin(t))*(.9+.25*H(i,12)))}return m};
 return{d,ax,up,w,L,r,narrow,lines,deck,door,flat,D,s0,front,core,met,hard,
  // Высота складки в точке: острый гребень, у концов сходит на нет.
  pleat(a,b,set=lines){let o=0;for(const q of set){const x=a-q.a0,y=b-q.b0,t=(x*q.u+y*q.v)/q.l;if(t<-.04||t>1.04)continue;const e=(x*q.v-y*q.u)/Math.sqrt(q.l),k=Math.abs(e)/(e>0?q.w0:q.w1);if(k<1)o+=q.h*(1-k)*Math.min(1,(t+.04)*6,(1.04-t)*2.2)}return o},
  // Точка рядом с гребнем съезжает на него, чтобы излом был прямым.
  snap(a,b,lim,o,set=lines){o.a=o.b=0;for(const q of set){const x=a-q.a0,y=b-q.b0,t=(x*q.u+y*q.v)/q.l;if(t<.02||t>.98)continue;const m=Math.sqrt(q.l),e=(x*q.v-y*q.u)/m;if(Math.abs(e)<lim){lim=Math.abs(e);o.a=-e*q.v/m;o.b=e*q.u/m}}},
  // Возвращает долю u и координаты точки: s вглубь, a поперёк.
  at(x,y,z,o,plain){const X=x-p[0],Y=y-p[1],Z=z-p[2],s=X*d[0]+Y*d[1]+Z*d[2]-s0,a=X*ax[0]+Y*ax[1]+Z*ax[2],b=X*up[0]+Y*up[1]+Z*up[2];o.s=s;o.a=a;o.b=b;
   let q=Math.max(0,(flat?poly(a,b):Math.abs(a))-core)/w,g=Math.max(0,s)/L;if(q>1.75||g>1.75||q+g>2.2){o.g=g;o.q=q;return o.u=-1}
   if(!plain){const wob=1+.22*noise(x*2.3+seed,y*2.3,z*2.3);q*=wob;g*=wob}o.g=g;o.q=q;let u=1-Math.pow(Math.pow(q,1.25)+Math.pow(g,1.25),.8);if(u>0){if(door)u*=.62+.38*u;else if(narrow)u*=.7+.3*u}
   // Крыша уже дверей и держится на стойках: при ударе в бок ей достаётся меньше.
   if(u>0&&y>.92&&Math.abs(d[0])>.6)u*=1-.62*step(.92,1.3,y);
   // Удар по крыше складывает стойки, а двери ниже подоконника не трогает.
   if(u>0&&flat&&d[1]<-.6&&p[1]>.8)u*=step(.95,1.2,y);
   // Металл доходит до жёсткого места, упирается и дальше едет только вместе с ним. Рядом с ним — плавно обтекает.
   o.k=0;if(u>0){let m=D*u;for(let i=0;i<hard.length;i++){const c=hard[i],qa=Math.abs(a-c.a)-c.ha;if(qa>M)continue;const qb=Math.abs(b-c.b)-c.hb;if(qb>M)continue;const gap=c.s>s?c.s-s:s>c.back?Math.min(m,(s-c.back)*.25):0;if(m<=gap)continue;
     const e=Math.max(0,qa)/M,f=Math.max(0,qb)/M,l=1-Math.min(1,e*e+f*f);if(l<=0)continue;const n=gap+(m-gap)*c.give;m+=(n-m)*l;if(l>o.k)o.k=l}u=m/D}
   return o.u=u}}
}
const O={s:0,a:0,b:0,g:0,q:0,u:0,k:0};
const act0=(S,w,W)=>{const o=[];for(let e=0;e<S.n;e++)if(W[S.id[e*w]]+W[S.id[e*w+1]]>0)o.push(e);return Int32Array.from(o)};
// Лист не тянется и держит плоскость, пока не переломится. После излома сопротивления почти нет, поэтому сгиб остаётся острым.
function solve(g,S,f,act,{iters,flat,yield:Y,h}){
 const {E,B,K}=g,{X,W,H,free,touch,torn,bl}=S,ee=act0(E,2,W),bb=act0(B,4,W),kk=act0(K,2,W),ei=E.id,el=E.len,bi=B.id,ki=K.id,kl=K.len,{d,ax:A,up:U,r,narrow}=f,p=h.p,nose=f.s0+f.D,top=onRoof(h);
 for(let it=0;it<iters;it++){
  for(let q=0;q<ee.length;q++){const e=ee[q],a=ei[e*2],b=ei[e*2+1],wa=W[a],wb=W[b],i=a*3,j=b*3,x=X[j]-X[i],y=X[j+1]-X[i+1],z=X[j+2]-X[i+2],l=Math.sqrt(x*x+y*y+z*z)+1e-9,k=(l-el[e])/l*(l>el[e]?1:.85)/(wa+wb),s=k*wa,t=k*wb;
   X[i]+=x*s;X[i+1]+=y*s;X[i+2]+=z*s;X[j]-=x*t;X[j+1]-=y*t;X[j+2]-=z*t}
  for(let q=0;q<bb.length;q++){const e=bb[q],a=bi[e*4],b=bi[e*4+1],wa=W[a],wb=W[b],i=a*3,j=b*3,x=X[j]-X[i],y=X[j+1]-X[i+1],z=X[j+2]-X[i+2],l=Math.sqrt(x*x+y*y+z*z)+1e-9,k=l/bl[e];if(k>.999&&k<1.02)continue;
   const c=k<.5?.5:k<Y?.015:flat,m=(l-bl[e]*(k<.5?.5:1))/l*c/(wa+wb||1),s=m*wa,t=m*wb;
   X[i]+=x*s;X[i+1]+=y*s;X[i+2]+=z*s;X[j]-=x*t;X[j+1]-=y*t;X[j+2]-=z*t}
  for(let q=0;q<kk.length;q++){const e=kk[q];if(torn[e])continue;const a=ki[e*2],b=ki[e*2+1],i=a*3,j=b*3,x=X[j]-X[i],y=X[j+1]-X[i+1],z=X[j+2]-X[i+2],l=Math.sqrt(x*x+y*y+z*z)+1e-9;if(it>4&&l>kl[e]+.012+.03*hash(a)){torn[e]=1;continue}
   const m=(l-kl[e])/l*.12,s=m*W[a],t=m*W[b];X[i]+=x*s;X[i+1]+=y*s;X[i+2]+=z*s;X[j]-=x*t;X[j+1]-=y*t;X[j+2]-=z*t}
  if(H)for(let q=0;q<act.length;q++){const v=act[q],i=v*3,k=H[v];X[i]+=(free[i]-X[i])*k;X[i+1]+=(free[i+1]-X[i+1])*k;X[i+2]+=(free[i+2]-X[i+2])*k}
  // Металл не заходит в препятствие.
  if(it%3===2||it===iters-1)for(let q=0;q<act.length;q++){const v=act[q],i=v*3,x=X[i]-p[0],y=X[i+1]-p[1],z=X[i+2]-p[2],a=x*A[0]+y*A[1]+z*A[2],m0=a<0?-a:a;if(m0>(narrow?r*3.5:r))continue;if(f.flat){const b=x*U[0]+y*U[1]+z*U[2];if(b>r||b<-r||top&&g.R[i+1]<1.04)continue}
   // Ствол круглый, а сразу за ним лист идёт откосом: вплотную к боку дерева железо не ложится.
   const s=x*d[0]+y*d[1]+z*d[2],need=narrow?nose-r+(m0<r*.72?Math.sqrt(r*r-m0*m0):r*.694-(m0-r*.72)*1.05):nose;if(s<need){const m=need-s;X[i]+=d[0]*m;X[i+1]+=d[1]*m;X[i+2]+=d[2]*m;touch[v]=1}}
 }
 // Металл запоминает новую форму.
 for(let q=0;q<bb.length;q++){const e=bb[q],a=bi[e*4]*3,b=bi[e*4+1]*3,l=Math.hypot(X[b]-X[a],X[b+1]-X[a+1],X[b+2]-X[a+2]);bl[e]=Math.min(B.len[e],Math.max(l,B.len[e]*.5))}
 return bb
}
class Sheets{
 constructor(i){this.id=i;const b=this.b=build(i),mk=g=>({X:g.R.slice(),W:new Float32Array(g.n),H:new Float32Array(g.n),free:g.R.slice(),touch:new Uint8Array(g.n),torn:new Uint8Array(g.K.n),bl:g.B.len.slice()});this.c=mk(b.c);this.f=mk(b.f);this.f.H=null;this.X=this.f.X;this.cn=b.c.N.slice();this.own=new Float32Array(b.f.n*3);this.wear=new Float32Array(b.f.n);this.cave=new Float32Array(b.f.n);this.pit=new Float32Array(b.f.n);this.hits=0;this.wide()}
 // Нормали мелкой сетки, общие для всех привязок одного удара.
 fineN(){if(this.fresh!==this.hits){this.fresh=this.hits;normals(this.X,this.b.f.tri,this.fn??=new Float32Array(this.b.f.n*3))}return this.fn}
 reset(){this.fresh=-1;const {c,f}=this.b;for(const [s,g] of [[this.c,c],[this.f,f]]){s.X.set(g.R);s.torn.fill(0);s.bl.set(g.B.len)}this.own.fill(0);this.wear.fill(0);this.cave.fill(0);this.pit.fill(0);this.hits=0}
 // Крупные впадины: насколько узел ниже соседей на крупной сетке.
 wide(){
  const {c,f,bind}=this.b,X=this.c.X,N=normals(X,c.tri,this.cn),C=this.wc??=new Float32Array(c.n),n0=this.w0,out=this.wf??=new Float32Array(f.n),{deg,at,tri}=c;
  for(let v=0;v<c.n;v++){let x=0,y=0,z=0,w=0;for(let q=deg[v];q<deg[v+1];q++){const k=at[q],i=(k/3|0)*3,a=tri[i+(k+1)%3]*3,d=tri[i+(k+2)%3]*3;x+=X[a]+X[d];y+=X[a+1]+X[d+1];z+=X[a+2]+X[d+2];w+=2}const i=v*3;C[v]=w?((x/w-X[i])*N[i]+(y/w-X[i+1])*N[i+1]+(z/w-X[i+2])*N[i+2])*8:0;if(n0)C[v]-=n0[v]}
  if(!n0)return this.w0=C.slice();
  for(let v=0;v<f.n;v++){const i=v*3;out[v]=bind.k[i]*C[bind.to[i]]+bind.k[i+1]*C[bind.to[i+1]]+bind.k[i+2]*C[bind.to[i+2]]}return out
 }
 // Возвращает поле удара, чтобы им же сдвинуть всё остальное.
 hit(h,{gone=new Set(),iters=56,soft=3,flat=.2,yF=.99,yC=.92,fC=.85}={}){
  const {c,f:g,bind}=this.b,S=this.c,G=this.f;let D=depth(h);if(D<.004)return null;
  h.seed??=++this.hits;if(onRoof(h)&&!h.lean){h.lean=true;const q=[h.dir[0]-(Math.abs(h.p[0])<.1?hash(h.seed)-.5:Math.sign(h.p[0]))*.3,h.dir[1],h.dir[2]],l=Math.hypot(...q);h.dir=q.map(v=>v/l)}
  const d=h.dir,p=h.p,r=h.r||.2,lim=Math.min(r,.9),{X,W,H,free,touch}=S,F=G.X;
  // Самая передняя точка металла на пути — от неё и считается глубина, поэтому повторный удар мнёт дальше.
  const car=CARS[this.id],probe=field(h,D,0,car);let s0=9;for(let v=0;v<g.n;v++){const q=v*3,x=F[q]-p[0],y=F[q+1]-p[1],z=F[q+2]-p[2],a=x*probe.ax[0]+y*probe.ax[1]+z*probe.ax[2],s=x*d[0]+y*d[1]+z*d[2];if(Math.abs(a)<lim&&(!probe.flat||Math.abs(x*probe.up[0]+y*probe.up[1]+z*probe.up[2])<lim)&&s<s0&&s>-.6)s0=s}
  if(s0>1)s0=0;s0=Math.min(s0,.55);
  const f=field(h,D,s0,car),act=[],seed=h.seed*3.1,strain=Math.min(1,f.D/f.L*3);D=f.D;
  const P=c.parts,q0=CARS[this.id].sheets,hold=P.map(q=>q0[q.name]?.hold??.03),tent=P.map(q=>q0[q.name]?.tent??.08),wave=P.map(q=>q0[q.name]?.wave??.35),off=P.map(q=>gone.has(q.name));
  for(let v=0;v<c.n;v++){W[v]=0;const q=v*3,k=c.part[v];if(off[k])continue;const x=X[q],y=X[q+1],z=X[q+2],u=f.at(x,y,z,O),ease=onRoof(h)?step(.88,1.04,y):1;if(u<-.35||ease<=0)continue;act.push(v);W[v]=ease; // под крышей двери стоят
   const t0=u>0?u:0,rest=O.k,m=D*t0,nx=c.N[q],ny=c.N[q+1],nz=c.N[q+2],nd=nx*d[0]+ny*d[1]+nz*d[2],side=1-Math.min(1,Math.abs(nd)*1.15);
   let dx=d[0]*m,dy=d[1]*m,dz=d[2]*m;
   if(t0>0){
    // Горб: лишняя длина листа уходит наружу. Гармошка: то же короткими волнами у места удара.
    const a=1-Math.min(1,O.q),t=a>0?Math.min(1,O.g/a):1,ridge=t<.46?t/.46:(1-t)/.54,l=f.L*a,e=D*a,H0=.5*Math.sqrt(Math.max(0,l*l-(l-e)*(l-e)));
    const w=((O.s/.24+.4*noise(x*3,y*3,z*3,3)+seed)%1+1)%1,saw=w<.5?w*4-1:3-w*4;
    const out=(tent[k]*H0*ridge+wave[k]*.035*strain*saw*step(0,.3,t0))*side+(hash(v+seed)-.42)*(f.door||f.flat?.01:.03)*strain*step(0,.4,t0);
    // Лист, который ударили плашмя, ломается косыми складками от места удара к краям.
    const face=1-side;
    if(f.door&&face>.05){
     // Верхний край без опоры выгибается наружу по бокам ложбины.
     const m2=-.2*D*(O.q<1?step(.78,.92,y)*(y<1?1:0)*Math.min(1,O.q*3.2)*(1-O.q):0)*face;dx+=d[0]*m2;dy+=d[1]*m2;dz+=d[2]*m2;
     // Дверь стягивает к ложбине, щели у стоек расходятся.
     // Край у замка срывает со стойки: внизу щель шире, угол задирается вверх и наружу. Петли держат.
     if(DOOR.test(P[k].name)){const lock=O.a*f.ax[2]>0,low=1-step(.3,.95,y),far=Math.min(1,Math.abs(O.a)/.3),pull=-Math.sign(O.a)*far*(lock?Math.min(.17,.62*D)*(.4+.6*low):Math.min(.015,.05*D));dx+=f.ax[0]*pull;dz+=f.ax[2]*pull;if(lock){const lip=far*far*low*Math.min(.09,.32*D);dy+=lip;dx-=d[0]*lip*.7;dz-=d[2]*lip*.7}}
    }else if(face>.05){const j=((O.b/.5+Math.abs(O.a)*.9*(O.a<0?1:-1)+seed*.37)%1+1)%1,zig=j<.5?j*4-1:3-j*4,m2=(f.flat?.1:.32)*D*zig*4*t0*(1-t0)*face;dx+=d[0]*m2;dy+=d[1]*m2;dz+=d[2]*m2}
    dx+=(nx-d[0]*nd*side)*out;dy+=(ny-d[1]*nd*side)*out;dz+=(nz-d[2]*nd*side)*out
   }
   X[q]=free[q]=x+dx;X[q+1]=free[q+1]=y+dy;X[q+2]=free[q+2]=z+dz;
   H[v]=hold[k]+(1-hold[k])*(1-step(-.32,.1,u))*.5+.1*rest
  }
  solve(c,S,f,act,{iters,flat:fC,yield:yC,h});
  // Мелкая сетка ложится на крупные грани, потом разглаживается между заломами и огибает препятствие.
  const N=normals(X,c.tri,this.cn),{to,k,h:lift,e}=bind,own=this.own,fa=[],w=G.W;
  for(let v=0;v<g.n;v++){const i=v*3,a=to[i],b=to[i+1],z=to[i+2];w[v]=0;if(!(W[a]||W[b]||W[z]))continue;w[v]=onRoof(h)?Math.max(.02,step(.88,1.04,g.R[v*3+1])):1;fa.push(v);const A=a*3,B=b*3,C=z*3,ka=k[i],kb=k[i+1],kc=k[i+2],l=lift[v];
   for(let q=0;q<3;q++)F[i+q]=ka*(X[A+q]+l*N[A+q])+kb*(X[B+q]+l*N[B+q])+kc*(X[C+q]+l*N[C+q])+e[i+q]+own[i+q]}
  const bb=solve(g,G,f,fa,{iters:soft,flat,yield:yF,h});
  // В глубокой ложбине меньше неба: чем ниже, тем темнее.
  if(f.door||f.lines.length)for(const v of fa){const i=v*3,R=g.R,o=((F[i]-R[i])*d[0]+(F[i+1]-R[i+1])*d[1]+(F[i+2]-R[i+2])*d[2])*1.5;if(o>this.pit[v])this.pit[v]=o}
  if(f.lines.length){const A=f.ax,U=f.up,R=g.R,sh={a:0,b:0},top=Math.max(...f.lines.map(q=>Math.abs(q.h)));for(const v of fa){const i=v*3,nd=g.N[i]*d[0]+g.N[i+1]*d[1]+g.N[i+2]*d[2];if(nd>-.5||f.flat&&R[i+1]<1.1)continue;const x=R[i]-p[0],y=R[i+1]-p[1],z=R[i+2]-p[2];let a=x*A[0]+y*A[1]+z*A[2],b=x*U[0]+y*U[1]+z*U[2];f.snap(a,b,f.flat?.023:.017,sh);const o=f.pleat(a+sh.a,b+sh.b);
   for(let q=0;q<3;q++)F[i+q]+=A[q]*sh.a+U[q]*sh.b-d[q]*o;if((sh.a||sh.b)&&Math.abs(o)>top*.45)this.wear[v]=Math.max(this.wear[v],.55*Math.min(1,D*4))}}
  // Кромка крыши — жёсткий жёлоб: гнётся плавной дугой, без зубчиков.
  if(onRoof(h)){const R=g.R,rim=fa.filter(v=>g.rim[v]&&g.side[v].length===2&&R[v*3+1]>.98),was=this.rimD??=new Float32Array(g.n*3);for(let it=0;it<14;it++){for(const v of rim){const i=v*3,a=g.side[v][0]*3,b=g.side[v][1]*3;for(let q=0;q<3;q++)was[i+q]=(F[a+q]-R[a+q]+F[b+q]-R[b+q])*.25+(F[i+q]-R[i+q])*.5}for(const v of rim){const i=v*3;for(let q=0;q<3;q++)F[i+q]=R[i+q]+was[i+q]}}}
  for(const v of fa){const i=v*3,a=to[i]*3,b=to[i+1]*3,z=to[i+2]*3,l=lift[v];for(let q=0;q<3;q++)own[i+q]=F[i+q]-(k[i]*(X[a+q]+l*N[a+q])+k[i+1]*(X[b+q]+l*N[b+q])+k[i+2]*(X[z+q]+l*N[z+q])+e[i+q])}
  if(f.deck.length){const A=f.ax,R=g.R,sh={a:0,b:0},top=Math.max(...f.deck.map(q=>Math.abs(q.h)));for(const v of fa){const nm=g.parts[g.part[v]].name;if(nm!=='16'&&nm!=='13')continue;const i=v*3;if(g.N[i+1]<.6)continue;const x=R[i]-p[0],y=R[i+1]-p[1],z=R[i+2]-p[2],a=x*A[0]+z*A[2],b=x*d[0]+y*d[1]+z*d[2]-f.s0;f.snap(a,b,.017,sh,f.deck);const o=f.pleat(a+sh.a,b+sh.b,f.deck);
   const j=[0,1,2].map(q=>k[i]*N[to[i]*3+q]+k[i+1]*N[to[i+1]*3+q]+k[i+2]*N[to[i+2]*3+q]),m=o*Math.max(0,1-Math.max(0,.35-j[1])*4);F[i]+=A[0]*sh.a+d[0]*sh.b+j[0]*m;F[i+2]+=A[2]*sh.a+d[2]*sh.b+j[2]*m;F[i+1]+=j[1]*m;if((sh.a||sh.b)&&Math.abs(o)>top*.6)this.wear[v]=Math.max(this.wear[v],.45*Math.min(1,D*4))}}
  // Изломы: где лист сложился, там и краска трескается.
  const bi=g.B.id,wear=this.wear;for(let q=0;q<bb.length;q++){const e=bb[q],l=1-G.bl[e]/g.B.len[e];if(l>.02){const m=step(.02,.22,l);for(const v of [bi[e*4+2],bi[e*4+3]])if(wear[v]<m)wear[v]=m}}
  this.fresh=-1;f.act=fa;f.zone=fa.length;f.dirty=new Set(fa.map(v=>g.part[v]));return f
 }
}

// ---------- время смятия ----------
// Новая форма считается сразу, а на экране точки идут к ней, пока машину тормозит препятствие: T — 60–120 мс.
const vMat=new T.Matrix4(),flow={on:false,over:0,v:0,T:.08,see:null,t:1,k:1,list:new Map(),plan:[],from:new WeakMap()};
function pour(a,to){
 if(!flow.on){a.array.set(to);a.needsUpdate=true;flow.list.delete(a);return}
 if(!flow.list.has(a)){let f=flow.from.get(a);if(!f)flow.from.set(a,f=new Float32Array(to.length));f.set(a.array);flow.list.set(a,{f,to})}
}
function crush(T,h){flow.see=h&&seek(h);flow.on=true;for(const [a,q] of flow.list)q.f.set(a.array);flow.T=T;flow.t=0;flow.k=0;flow.was=-1;flow.over=0;if(code.S)(car.X0&&car.X0.length===code.S.X.length?car.X0:car.X0=new Float32Array(code.S.X.length)).set(code.S.X);for(const w of D.wheels)w.a=[w.t.mount.position.x,w.t.mount.position.z,w.t.mount.rotation.z]}
// Что именно мнёт кузов: по нему видно, насколько оно уже вошло.
function seek(h){
 if(h.kind==='ground'||h.kind==='snow'||h.kind==='car')return null;auto.body.updateWorldMatrix(true,false);const M=auto.body.matrixWorld,p=V(...h.p),d=V(...h.dir),w=p.clone().applyMatrix4(M),u=d.clone().transformDirection(M);let best=null,far=1.1;
 for(const o of solidsBy(w.x,w.z,1.2)){let q;if(o.r)q=V(o.x+u.x*o.r,w.y,o.z+u.z*o.r);else{const X=w.x-o.x,Z=w.z-o.z,a=X*o.c-Z*o.s,c=X*o.s+Z*o.c,x=u.x*o.c-u.z*o.s,z=u.x*o.s+u.z*o.c;let A=a,C=c;if(Math.abs(x)*o.hl>Math.abs(z)*o.hw||Math.abs(x)>.75)A=Math.sign(x)*o.hw;else C=Math.sign(z)*o.hl;q=V(o.x+A*o.c+C*o.s,w.y,o.z-A*o.s+C*o.c)}
  const l=Math.hypot(q.x-w.x,q.z-w.z);if(l<far){far=l;best=q}}
 return best&&{q:best,p,d,s0:0,D:Math.max(.03,depth(h))}
}
// Дело, которое ждёт своей доли смятия: фара лопается сразу, крепление рвётся ближе к концу.
const later=(k,f)=>{if(flow.k>=k)f();else flow.plan.push([k,f])};
function press(dt){
 if(flow.on){flow.t+=dt;const e=flow.see,x=Math.min(1,flow.t/flow.T);let u=0;
  if(e){auto.body.updateWorldMatrix(true,false);u=(vA.copy(e.q).applyMatrix4(vMat.copy(auto.body.matrixWorld).invert()).sub(e.p).dot(e.d)-e.s0)/e.D}
  flow.k=e?Math.min(1,Math.max(flow.k,u,(flow.t-flow.T)/.06)):x*(2-x);if(x>=1&&!e)flow.k=1;
  // Препятствие вошло глубже, чем останется вмятина: металл прогибается вместе с ним и отыгрывает назад.
  const over=flow.k<1?0:cl(u-1,0,.6)*cl(1-(flow.t-flow.T-1.2)/.4,0,1),k=flow.k+over;if(Math.abs(over-flow.over)>.05||!over&&flow.over){flow.over=over;car.hull.ok=false}if(flow.k>=1&&!over&&(!e||flow.t>flow.T+.04))flow.on=false;
  // Кадр без движения металла ничего не стоит.
  if(!flow.on||Math.abs(k-flow.was)>.004)for(const [a,{f,to}] of flow.list){flow.was=k;const A=a.array;if(!flow.on)A.set(to);else for(let i=0;i<A.length;i++)A[i]=f[i]+(to[i]-f[i])*k;a.needsUpdate=true}if(!flow.on)flow.list.clear();
  for(const w of D.wheels)if(w.a){const p=w.t.mount.position,k=flow.k;p.x=w.a[0]+(w.b[0]-w.a[0])*k;p.z=w.a[1]+(w.b[1]-w.a[1])*k;w.t.mount.rotation.z=w.a[2]+(w.b[2]-w.a[2])*k}}
 if(flow.plan.length){const go=flow.plan.filter(q=>q[0]<=flow.k);if(go.length){flow.plan=flow.plan.filter(q=>q[0]>flow.k);for(const q of go)q[1]()}}
}
// ---------- сетки листов для показа ----------
// Углы без общих точек: сгиб круче 26° остаётся резким, плоские грани между сгибами — гладкими.
const BALL=new T.Sphere(V(0,.7,0),3.2),FN=new Float32Array(3*60000),FL=new Float32Array(60000);
class Skin{
 constructor(sheets){
  const b=this.b=sheets.b.f;this.s=sheets;
  this.parts=b.parts.map(p=>{const g=new T.BufferGeometry(),c=p.m*3,A=(k,w)=>{const a=new T.BufferAttribute(new Float32Array(c*w),w);a.setUsage(T.DynamicDrawUsage);g.setAttribute(k,a);return k==='rest'?a.array:new Float32Array(c*w)};
   const o={...p,g,P:A('position',3),N:A('normal',3),W:A('wear',1),C:A('cave',1),rest:A('rest',3)};for(let q=0;q<c;q++)for(let e=0;e<3;e++)o.rest[q*3+e]=b.R[b.tri[p.from*3+q]*3+e];return o});
  this.update();this.factory(sheets.id);this.update()
 }
 // Поправка к нормалям модели: пока лист цел, краска отражает ровно так же, как в игре, хотя сетка своя.
 factory(i){
  const b=this.b,o={};if(!b.fix){
   const P=[],N=[],F=[],grid=new Map(),C=v=>Math.floor(v/.08),key=(x,y,z)=>(x+64)*65536+(y+64)*256+z+64,bytes=sedanBytes[i];
   for(const [,k,nv,ni,off] of sedanPacks[i].rows){if(k!=='paint')continue;const v=new Int16Array(bytes,off,nv*3),n=new Int8Array(bytes,off+nv*6,nv*3),ix=new Uint16Array(bytes,off+nv*9+(nv&1),ni),base=P.length/3;for(const x of v)P.push(x*1e-4);for(const x of n)N.push(x/127);for(const x of ix)F.push(x+base)}
   for(let t=0;t<F.length;t+=3){const l=[0,1,2].map(e=>{const q=[P[F[t]*3+e],P[F[t+1]*3+e],P[F[t+2]*3+e]];return[C(Math.min(...q)-.006),C(Math.max(...q)+.006)]});for(let x=l[0][0];x<=l[0][1];x++)for(let y=l[1][0];y<=l[1][1];y++)for(let z=l[2][0];z<=l[2][1];z++){const q=key(x,y,z);if(!grid.has(q))grid.set(q,[]);grid.get(q).push(t)}}
   b.fix=this.parts.map(p=>{const K=new Float32Array(p.m*9),memo=new Map();
    for(let c=0;c<p.m*3;c++){const r=c*3,n=[p.N[r],p.N[r+1],p.N[r+2]],x=p.P[r],y=p.P[r+1],z=p.P[r+2],id=b.tri[p.from*3+c]+'|'+n.map(v=>Math.round(v*6));let m=memo.get(id);
     if(m===undefined){m=null;let best=4e-4;for(const t of grid.get(key(C(x),C(y),C(z)))||[]){const A=F[t]*3,B=F[t+1]*3,D=F[t+2]*3,l=near3(P,A,B,D,x,y,z,o);if(l>=best)continue;const q=[0,1,2].map(e=>N[A+e]*(1-o.v-o.w)+N[B+e]*o.v+N[D+e]*o.w),h=Math.hypot(...q)||1;if((q[0]*n[0]+q[1]*n[1]+q[2]*n[2])/h>.8){best=l;m=q.map(v=>v/h)}}memo.set(id,m)}
     if(m)for(let e=0;e<3;e++)K[r+e]=m[e]-n[e]}return K})}
  this.parts.forEach((p,k)=>p.K=b.fix[k])
 }
 // act — номера листов, которые изменились.
 update(act){
  const {b,s}=this,{tri,deg,at,part}=b,{X,wear,cave}=s,dirty=act;
  const flat0=this.flat0??=new Float32Array(b.n),first=!act&&!this.ready;this.ready=true;const wide=act?s.wide():null;
  // Впадины: где соседи выше точки, там темнее.
  this.parts.forEach((p,k)=>{if(act&&!dirty.has(k))return;
   for(let t=p.from;t<p.from+p.m;t++){const i=t*3,a=tri[i]*3,c=tri[i+1]*3,d=tri[i+2]*3,x=X[c]-X[a],y=X[c+1]-X[a+1],z=X[c+2]-X[a+2],u=X[d]-X[a],v=X[d+1]-X[a+1],w=X[d+2]-X[a+2],nx=y*w-z*v,ny=z*u-x*w,nz=x*v-y*u;FN[i]=nx;FN[i+1]=ny;FN[i+2]=nz;FL[t]=Math.sqrt(nx*nx+ny*ny+nz*nz)}
   for(let v=p.base;v<p.base+p.n;v++){let x=0,y=0,z=0,nx=0,ny=0,nz=0,w=0;for(let q=deg[v];q<deg[v+1];q++){const c=at[q],t=c/3|0,i=t*3,a=tri[i+(c+1)%3]*3,d=tri[i+(c+2)%3]*3;x+=X[a]+X[d];y+=X[a+1]+X[d+1];z+=X[a+2]+X[d+2];w+=2;nx+=FN[i];ny+=FN[i+1];nz+=FN[i+2]}
    const i=v*3,l=1/(Math.sqrt(nx*nx+ny*ny+nz*nz)||1);const c=w?((x/w-X[i])*nx+(y/w-X[i+1])*ny+(z/w-X[i+2])*nz)*l*55:0;if(first)flat0[v]=c;cave[v]=c-flat0[v]+(wide?wide[v]:0)+s.pit[v]}
   const lim=.94,o=p,f0=p.from*3,K=p.K;
   for(let c=0;c<p.m*3;c++){const q=f0+c,t=q/3|0,v=tri[q],i=t*3,fx=FN[i],fy=FN[i+1],fz=FN[i+2],fl=FL[t]*lim;let x=0,y=0,z=0;
    for(let e=deg[v];e<deg[v+1];e++){const u=at[e]/3|0,j=u*3;if(fx*FN[j]+fy*FN[j+1]+fz*FN[j+2]>=fl*FL[u]){x+=FN[j];y+=FN[j+1];z+=FN[j+2]}}
    const l=1/(Math.sqrt(x*x+y*y+z*z)||1),k=c*3,r=v*3;o.N[k]=x*l;o.N[k+1]=y*l;o.N[k+2]=z*l;if(K&&wear[v]<.33){const m=1-wear[v]*3;o.N[k]+=K[k]*m;o.N[k+1]+=K[k+1]*m;o.N[k+2]+=K[k+2]*m}o.P[k]=X[r];o.P[k+1]=X[r+1];o.P[k+2]=X[r+2];o.W[c]=wear[v];o.C[c]=cave[v]}
   const G=p.g.attributes;pour(G.position,o.P);pour(G.normal,o.N);pour(G.wear,o.W);pour(G.cave,o.C);p.g.boundingSphere=BALL})
 }
}

// ---------- всё, что едет за листами ----------
// Поворот облака точек: из Q (целое) в P (сейчас), кватернион уточняется несколькими шагами.
function spin(Q,P,n,cq,cp,q){
 const m=[0,0,0,0,0,0,0,0,0];for(let i=0;i<n;i++)for(let r=0;r<3;r++)for(let c=0;c<3;c++)m[c*3+r]+=(P[i*3+r]-cp[r])*(Q[i*3+c]-cq[c]);
 const R=new T.Matrix4(),w=V(),d=new T.Quaternion();for(let k=0;k<12;k++){R.makeRotationFromQuaternion(q);const e=R.elements;w.set(0,0,0);let s=1e-9;for(let c=0;c<3;c++){const a=e[c*4],b=e[c*4+1],g=e[c*4+2],x=m[c*3],y=m[c*3+1],z=m[c*3+2];w.x+=b*z-g*y;w.y+=g*x-a*z;w.z+=a*y-b*x;s+=a*x+b*y+g*z}
  w.multiplyScalar(1/Math.abs(s));const l=w.length();if(l<1e-5)break;d.setFromAxisAngle(w.multiplyScalar(1/l),l);q.premultiply(d).normalize()}
 return q
}
// Кусок с материалом, который не лист. mode: 'bind' — гнётся вместе с ближайшим листом, 'rigid' — островки целиком, 'field' — по общей форме удара.
class Tail{
 constructor(S,{P,F,uv,mat,parent,panel,name,mode,M,near=null,cut=.12,lift=0,uvOf=null}){
  this.S=S;this.panel=panel;this.mode=mode;this.M=M||null;this.Mi=M?M.clone().invert():null;this.name=name;
  if(M){const v=V();for(let i=0;i<P.length;i+=3){v.set(P[i],P[i+1],P[i+2]).applyMatrix4(M);P[i]=v.x;P[i+1]=v.y;P[i+2]=v.z}}
  if(mode!=='rigid'&&mode!=='still'){F=refine(P,Array.from(F),cut,false);if(uv){const w=V(),o=[];for(let i=0;i<P.length;i+=3){w.set(P[i],P[i+1],P[i+2]).applyMatrix4(this.Mi);o.push(w.x+.5,w.y+.5)}uv=o}if(uvOf){uv=[];for(let i=0;i<P.length;i+=3)uv.push(...uvOf(P[i],P[i+1],P[i+2]))}}
  const n=this.n=P.length/3,g=this.g=new T.BufferGeometry();this.R=Float32Array.from(P);this.X=this.R.slice();this.F=n>65535?Uint32Array.from(F):Uint16Array.from(F);
  this.out=new T.BufferAttribute(new Float32Array(n*3),3);this.nor=new T.BufferAttribute(new Float32Array(n*3),3);this.out.setUsage(T.DynamicDrawUsage);this.nor.setUsage(T.DynamicDrawUsage);
  g.setAttribute('position',this.out);g.setAttribute('normal',this.nor);if(uv)g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(new T.BufferAttribute(this.F,1));
  const m=this.mesh=new T.Mesh(g,mat);m.name=name;m.userData.panel=panel;m.userData.tail=this;m.castShadow=!mat.transparent&&name!=='gap';if(mat.transparent)m.renderOrder=1;parent.add(m);
  const f=S.b.f,o={};
  if(mode==='bind'){
   const to=this.to=new Int32Array(n*3),k=this.k=new Float32Array(n*3),h=this.h=new Float32Array(n),e=this.e=new Float32Array(n*3);
   // Треугольники разложены по ячейкам 12 см, иначе поиск ближайшего занимает секунды.
   const box=(a,b,c)=>(a+64)*65536+(b+64)*256+c+64,C=v=>Math.floor(v/.12);
   if(!f.grid){f.grid=new Map();for(let t=0;t<f.tri.length/3;t++){const a=f.tri[t*3]*3,q=box(C(f.R[a]),C(f.R[a+1]),C(f.R[a+2]));if(!f.grid.has(q))f.grid.set(q,[]);f.grid.get(q).push(t)}}
   const seek=(set,v,best)=>{const i=v*3,x=P[i],y=P[i+1],z=P[i+2],own=new Set(set.map(p=>f.parts.indexOf(p))),l=[];for(let e=-1;e<2;e++)for(let g=-1;g<2;g++)for(let r=-1;r<2;r++){const c=f.grid.get(box(C(x)+e,C(y)+g,C(z)+r));if(c)l.push(...c)}
    for(const t of l){const a=f.tri[t*3]*3;if(!own.has(f.part[a/3]))continue;if(Math.abs(f.R[a]-x)>.12||Math.abs(f.R[a+1]-y)>.12||Math.abs(f.R[a+2]-z)>.12)continue;const b=f.tri[t*3+1]*3,c=f.tri[t*3+2]*3,l=near3(f.R,a,b,c,x,y,z,o);if(l<best-1e-9){best=l;to[i]=a;to[i+1]=b;to[i+2]=c;k[i]=1-o.v-o.w;k[i+1]=o.v;k[i+2]=o.w}}return best};
   const first=near?f.parts.filter(p=>near.includes(p.name)):f.parts,loose=[];this.src=new Set();
   for(let v=0;v<n;v++){let b=seek(first,v,9e9);if(b>.0025&&near)b=seek(f.parts,v,b);if(b>8)loose.push(v);else this.src.add(f.part[to[v*3]/3])}
   // Точки вдали от листов (середина стекла) берут сдвиг у ближайших привязанных.
   this.loose=loose.map(v=>{const i=v*3,l=[];for(let u=0;u<n;u++){if(loose.includes(u))continue;l.push([Math.hypot(P[u*3]-P[i],P[u*3+1]-P[i+1],P[u*3+2]-P[i+2]),u])}l.sort((a,b)=>a[0]-b[0]);const s=l.slice(0,14).map(([d,u])=>[u,1/(d*d+1e-4)]),w=s.reduce((a,b)=>a+b[1],0);return[v,s.map(([u,a])=>[u,a/w])]});const lost=new Set(loose);
   for(let v=0;v<n;v++){if(lost.has(v))continue;const i=v*3,s=[0,1,2].map(w=>k[i]*f.N[to[i]+w]+k[i+1]*f.N[to[i+1]+w]+k[i+2]*f.N[to[i+2]+w]),r=[0,1,2].map(w=>P[i+w]-k[i]*f.R[to[i]+w]-k[i+1]*f.R[to[i+1]+w]-k[i+2]*f.R[to[i+2]+w]);h[v]=(r[0]*s[0]+r[1]*s[1]+r[2]*s[2])/((s[0]*s[0]+s[1]*s[1]+s[2]*s[2])||1);for(let w=0;w<3;w++)e[i+w]=r[w]-h[v]*s[w];h[v]+=lift}
   this.lost=lost
  }
  if(mode==='rigid'){
   // Островки: точки, склеенные по месту.
   const at=new Map(),up=Int32Array.from({length:n},(_,v)=>v),find=v=>{while(up[v]!==v)v=up[v]=up[up[v]];return v};
   for(let v=0;v<n;v++){const k=[0,1,2].map(c=>Math.round(P[v*3+c]*400)).join();if(at.has(k))up[find(v)]=find(at.get(k));else at.set(k,v)}for(let q=0;q<F.length;q+=3){up[find(F[q])]=find(F[q+1]);up[find(F[q+1])]=find(F[q+2])}
   const sets=new Map();for(let v=0;v<n;v++){const r=find(v);if(!sets.has(r))sets.set(r,[]);sets.get(r).push(v)}
   this.bits=[...sets.values()].map(l=>{const a=[9,9,9],b=[-9,-9,-9];for(const v of l)for(let c=0;c<3;c++){a[c]=Math.min(a[c],P[v*3+c]);b[c]=Math.max(b[c],P[v*3+c])}
    const c=a.map((v,i)=>(v+b[i])/2),r=Math.hypot(...a.map((v,i)=>b[i]-v))/2,set=near?f.parts.filter(p=>near.includes(p.name)):f.parts,q=[];
    for(const p of set)for(let v=p.base;v<p.base+p.n;v++){const d=Math.hypot(f.R[v*3]-c[0],f.R[v*3+1]-c[1],f.R[v*3+2]-c[2]);if(d<r+.07)q.push([d,v])}q.sort((a,b)=>a[0]-b[0]);
    const ids=q.length>5?q.slice(0,60).filter((_,i)=>i%2===0||q.length<30).map(e=>e[1]):null;
    // Листов рядом нет: четыре точки вокруг, их двигает общее поле.
    const own=ids?null:Float32Array.from([c[0]+.12,c[1],c[2],c[0]-.12,c[1],c[2],c[0],c[1]+.12,c[2],c[0],c[1],c[2]+.12,c[0],c[1],c[2]-.12]),Q=ids?Float32Array.from(ids.flatMap(v=>[f.R[v*3],f.R[v*3+1],f.R[v*3+2]])):own.slice(),m=Q.length/3,cq=[0,0,0];for(let i=0;i<m;i++)for(let e=0;e<3;e++)cq[e]+=Q[i*3+e]/m;
    return{l,c,r,ids,Q,P:Q.slice(),m,cq,q:new T.Quaternion()}})
  }
  if(mode==='field'){const at=new Map(),R=this.R;this.twin=Int32Array.from({length:n},(_,v)=>{const k=R[v*3]+','+R[v*3+1]+','+R[v*3+2],u=at.get(k);if(u===undefined)at.set(k,v);return u??v})}
  g.setAttribute('rest',new T.BufferAttribute(this.R,3));this.write()
 }
 // Подкладка держится под краской: у каждой точки свой ближайший узел листа.
 hide(names){
  const f=this.S.b.f,R=this.R,l=[],set=f.parts.filter(p=>names.includes(p.name)).map(p=>{const a=[9,9,9],b=[-9,-9,-9];for(let u=p.base*3;u<(p.base+p.n)*3;u++){a[u%3]=Math.min(a[u%3],f.R[u]-.17);b[u%3]=Math.max(b[u%3],f.R[u]+.17)}return{base:p.base,n:p.n,a,b}});
  for(let v=0;v<this.n;v++){let best=.03,at=-1;for(const p of set){if([0,1,2].some(e=>R[v*3+e]<p.a[e]||R[v*3+e]>p.b[e]))continue;for(let u=p.base;u<p.base+p.n;u++){const x=f.R[u*3]-R[v*3],y=f.R[u*3+1]-R[v*3+1],z=f.R[u*3+2]-R[v*3+2],d=x*x+y*y+z*z;if(d<best){best=d;at=u}}}
   if(at>=0){const d=[0,1,2].reduce((a,e)=>a+(R[v*3+e]-f.R[at*3+e])*f.N[at*3+e],0);l.push([v,at,Math.min(d,-.015)])}}this.under=l}
 // На остром заломе лист вывернут, и его нормаль смотрит внутрь: там берётся нормаль целого кузова.
 duck(){const F=this.S.X,N1=this.S.fineN(),N0=this.S.b.f.N,X=this.X;for(const [v,u,m] of this.under){const i=v*3,j=u*3,N=N1[j]*N0[j]+N1[j+1]*N0[j+1]+N1[j+2]*N0[j+2]<.3?N0:N1,d=(X[i]-F[j])*N[j]+(X[i+1]-F[j+1])*N[j+1]+(X[i+2]-F[j+2])*N[j+2]-m;if(d>.004&&d<.6){X[i]-=N[j]*d;X[i+1]-=N[j+1]*d;X[i+2]-=N[j+2]*d}}}
 // f — поле удара; без него деталь встаёт по текущей форме листов.
 // Догнать кузов: удары, накопившиеся с прошлого кадра.
 catchUp(){
  const l=this.pend;this.pend=null;if(!l)return;if(this.mode==='bind')return this.update({dirty:l.length>1?new Set(l.flatMap(f=>[...f.dirty])):l[0].dirty});l.forEach((f,i)=>this.update(f,i<l.length-1))
 }
 update(f,mute){
  const {X,n,S,mode}=this,F=S.X;if(mode==='still')return;
  if(mode==='field'){if(!f)return;let any=false;const twin=this.twin,plain=!this.under;for(let v=0;v<n;v++){const i=v*3;if(twin[v]!==v){const j=twin[v]*3;X[i]=X[j];X[i+1]=X[j+1];X[i+2]=X[j+2];continue}const u=f.at(X[i],X[i+1],X[i+2],O,plain);if(u<=0)continue;any=true;const m=f.D*u*(this.stiff??1);X[i]+=f.d[0]*m;X[i+1]+=f.d[1]*m;X[i+2]+=f.d[2]*m}if(!any)return;if(this.under)this.duck()}
  else if(mode==='bind'){
   if(f){let hit=false;for(const p of this.src)if(f.dirty.has(p))hit=true;if(!hit)return}
   const N=S.fineN(),{to,k,h,e,lost}=this;for(let v=0;v<n;v++){if(lost.has(v))continue;const i=v*3,a=to[i],b=to[i+1],c=to[i+2],p=k[i],q=k[i+1],r=k[i+2],l=h[v];for(let w=0;w<3;w++)X[i+w]=p*(F[a+w]+l*N[a+w])+q*(F[b+w]+l*N[b+w])+r*(F[c+w]+l*N[c+w])+e[i+w]}
   for(const [v,s] of this.loose){let x=0,y=0,z=0;for(const [u,w] of s){x+=(X[u*3]-this.R[u*3])*w;y+=(X[u*3+1]-this.R[u*3+1])*w;z+=(X[u*3+2]-this.R[u*3+2])*w}X[v*3]=this.R[v*3]+x;X[v*3+1]=this.R[v*3+1]+y;X[v*3+2]=this.R[v*3+2]+z}
  }else{
   let any=!f;for(const b of this.bits){const P=b.P;let moved=false;
    for(let i=0;i<b.m;i++){const q=i*3;if(b.ids){const v=b.ids[i]*3;if(Math.abs(P[q]-F[v])+Math.abs(P[q+1]-F[v+1])+Math.abs(P[q+2]-F[v+2])>1e-4)moved=true;P[q]=F[v];P[q+1]=F[v+1];P[q+2]=F[v+2]}else if(f){const u=f.at(P[q],P[q+1],P[q+2],O);if(u>0){moved=true;const m=f.D*u*(this.stiff??1);P[q]+=f.d[0]*m;P[q+1]+=f.d[1]*m;P[q+2]+=f.d[2]*m}}}
    if(!moved)continue;any=true;const cp=[0,0,0];for(let i=0;i<b.m;i++)for(let e=0;e<3;e++)cp[e]+=P[i*3+e]/b.m;spin(b.Q,P,b.m,b.cq,cp,b.q);const v=V();for(const u of b.l){v.set(this.R[u*3]-b.cq[0],this.R[u*3+1]-b.cq[1],this.R[u*3+2]-b.cq[2]).applyQuaternion(b.q);X[u*3]=v.x+cp[0];X[u*3+1]=v.y+cp[1];X[u*3+2]=v.z+cp[2]}}
   if(!any)return
  }
  if(!mute)this.write()
 }
 write(){
  const {X,out,nor,n,Mi}=this,A=this.A??=new Float32Array(n*3);if(Mi){const e=Mi.elements;for(let i=0;i<n*3;i+=3){const x=X[i],y=X[i+1],z=X[i+2];A[i]=e[0]*x+e[4]*y+e[8]*z+e[12];A[i+1]=e[1]*x+e[5]*y+e[9]*z+e[13];A[i+2]=e[2]*x+e[6]*y+e[10]*z+e[14]}}else A.set(X);
  normals(A,this.F,this.B??=new Float32Array(n*3));pour(out,A);pour(nor,this.B);this.g.boundingSphere=BALL
 }
 reset(){this.X.set(this.R);if(this.bits)for(const b of this.bits){b.P.set(b.Q);b.q.identity()}this.write()}
}

// ---------- краска: заломы, сколы, царапины, снег ----------
const GLSL=`
float cH(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float cN(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(cH(i),cH(i+vec3(1,0,0)),f.x),mix(cH(i+vec3(0,1,0)),cH(i+vec3(1,1,0)),f.x),f.y),mix(mix(cH(i+vec3(0,0,1)),cH(i+vec3(1,0,1)),f.x),mix(cH(i+vec3(0,1,1)),cH(i+vec3(1,1,1)),f.x),f.y),f.z);}
`;
// wear — смят и содран, rest — место на целом кузове, cave — впадина, scar: x касание, y снег, z грязь.
function worn(src,opt={}){
 const m=src.clone();m.side=T.DoubleSide;m.userData.modelM={value:new T.Matrix4()};
 m.onBeforeCompile=q=>{
  q.vertexShader=q.vertexShader.replace('#include <common>','#include <common>\nattribute float wear,cave;attribute vec3 rest,scar,restN;varying float vWear,vCave;varying vec3 vRest,vScar,vRN;').replace('#include <begin_vertex>','#include <begin_vertex>\nvWear=wear;vCave=cave;vRest=rest;vScar=scar;vRN=normalMatrix*restN;');
  q.fragmentShader=q.fragmentShader.replace('#include <common>','#include <common>\nvarying float vWear,vCave;varying vec3 vRest,vScar,vRN;float cBare,cPrim,cSnow,cAO,cBent;'+GLSL)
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
    vec3 gv=(viewMatrix*vec4(mat3(modelM)*g,0.)).xyz;normal=normalize(normal-(gv-dot(gv,normal)*normal)*w*.22);}}`)
  .replace('#include <aomap_fragment>','#include <aomap_fragment>\nreflectedLight.indirectDiffuse*=cAO;reflectedLight.indirectSpecular*=mix(cAO*cAO,1.25,cBare);reflectedLight.directDiffuse*=mix(1.,cAO,.6);reflectedLight.directSpecular*=cAO*(1.-.75*cBent*(1.-cBare));{vec3 dd=reflectedLight.directDiffuse;float dl=dot(dd,vec3(.3,.59,.11));reflectedLight.directDiffuse=mix(dd,mix(dd,vec3(dl),.5)*.84,cBent*(1.-cSnow));}\n#ifdef USE_CLEARCOAT\nclearcoatSpecularIndirect*=cAO*(1.+.9*cBent)*(1.-max(cPrim,cSnow));clearcoatSpecularDirect*=1.-max(cPrim,cSnow);\n#endif');
  q.uniforms.modelM=m.userData.modelM;q.fragmentShader='uniform mat4 modelM;\n'+q.fragmentShader;
 };
 m.customProgramCacheKey=()=>'crash-worn';return m
}

// ---------- вид «кодом» ----------
const names=p=>({5:['5a','5b'],6:['6a','6b'],1:['1','nose'],2:['2','nose']})[p]||[''+p];
const zero=(g,n)=>{for(const [k,w] of [['wear',1],['cave',1],['rest',3],['scar',3],['restN',3]])if(!g.attributes[k])g.setAttribute(k,new T.BufferAttribute(new Float32Array(n*w),w))};
const keepN=g=>{if(g.attributes.normal){g.attributes.restN.array.set(g.attributes.normal.array.subarray(0,g.attributes.restN.array.length));g.attributes.restN.needsUpdate=true}};
function rowMesh(i,p,k){
 const b=sedanBytes[i],P=[],F=[];for(const [q,f,nv,ni,off] of sedanPacks[i].rows){if(q!==p||f!==k)continue;const base=P.length/3,v=new Int16Array(b,off,nv*3),ix=new Uint16Array(b,off+nv*9+(nv&1),ni);for(const x of v)P.push(x*1e-4);for(const x of ix)F.push(x+base)}
 return{P,F}
}
window.crashDents=window.crashDents||{};
const code=crashDents.code={
 on:false,ok:false,
 prepare(auto){
  this.on=false;const i=this.id=save.index;this.ok=!!CARS[i]&&!!sedanPacks[i]&&!!auto.lamp&&!auto.iris;this.auto=auto;if(!this.ok)return;
  const S=this.S=new Sheets(i),K=this.K=new Skin(S),root=this.root=new T.Group(),hood=this.hood=new T.Group(),kit=this.kit=new T.Group();
  root.visible=hood.visible=kit.visible=false;hood.position.set(0,...sedanFit[i].hood).negate();auto.body.add(root);auto.hood.add(hood);if(projectKit)projectKit.parent.add(kit);
  const ms={};auto.body.traverse(m=>{if(m.isMesh&&m.name&&!ms[m.name])ms[m.name]=m.material});
  this.paint=worn(auto.paint);this.list=[];this.tails=[];
  for(const p of K.parts){zero(p.g,p.m*3);const m=new T.Mesh(p.g,this.paint);m.name='paint';m.castShadow=true;m.userData.panel=p.panel;m.userData.part=p.name;(p.panel===16?hood:root).add(m);this.list.push(m);p.mesh=m}
  const add=o=>{const t=new Tail(S,o);this.tails.push(t);this.list.push(t.mesh);return t};
  for(const q of S.b.small){const t=add({P:q.P.slice(),F:q.F,mat:this.paint,parent:q.panel===16?hood:root,panel:q.panel,name:'paint',mode:q.name[0]==='m'?'rigid':'bind',cut:.07,near:q.name[0]==='m'?['0',q.panel===11?'5a':'6a']:[q.name]});zero(t.g,t.n)}
  // Остальные отделки каждой панели
  const seen=new Set();for(const [p,k] of sedanPacks[i].rows){if(k==='paint'||p===17||p===18||p===19||p>20||seen.has(p+k))continue;seen.add(p+k);
   let mode='rigid',near=names(p),cut=.12;
   if(k==='gap'){mode='bind';cut=.05}else if(p===0){mode='field';cut=.14}else if([7,8,9,10].includes(p)){mode='bind';near=p===7?['0','16']:p===8?['0','13']:p===9?['0','5a','5b','3']:['0','6a','6b','4'];cut=.09}else if(p===11||p===12)near=['0',p===11?'5a':'6a'];
   else if(p===14&&k!=='black'){mode='bind';near=['14','13','3','4'];cut=.07}else if(p===15){near=['nose','15','16'];if(k!=='lens'){mode='bind';cut=.07}}else if(p===20){mode='bind';near=['0'];cut=.14}
   const liner=p===0&&k==='black',t=add({...rowMesh(i,p,k),mat:liner?behind(ms[k],.05):ms[k],parent:p===16?hood:root,panel:p,name:k,mode,near,cut});if(liner)t.hide(['0','3','4','1','2'])}
  // Обвес, спойлер и номера: в игре это безымянные сетки кузова.
  const old=this.old=[],inv=new T.Matrix4(),box=new T.Box3();auto.body.updateMatrixWorld(true);inv.copy(auto.body.matrixWorld).invert();
  const drv=new Set();auto.driver.traverse(m=>drv.add(m));
  auto.body.traverse(m=>{if(!m.isMesh||drv.has(m)||m.material===undefined)return;for(let q=m;q;q=q.parent)if(q===root||q===hood||q===auto.bay)return;
   const M=inv.clone().multiply(m.matrixWorld),g=m.geometry;old.push(m);
   if(m.name&&!['seat','trim'].includes(m.name))return;if(m.name==='seat'&&m.parent===auto.body)return;
   box.setFromBufferAttribute(g.attributes.position).applyMatrix4(M);const c=box.getCenter(V()),sz=box.getSize(V()),cabin=!!m.name,plate=!cabin&&sz.x<.6&&sz.x>.4,fin=!cabin&&sz.x<.05,P=Array.from(g.attributes.position.array.slice(0,g.attributes.position.count*3)),ix=g.index?Array.from(g.index.array):[...Array(P.length/3).keys()];
   const p=cabin?19:c.z<-1.7?15:c.z>1.7?(c.y>.85?13:14):c.x<0?5:6,tag=cabin?'cabin':plate?'plate':p===13?'wing':'kit';
   const t=add({P,F:ix,uv:plate&&g.attributes.uv?g.attributes.uv.array:null,mat:cabin&&!m.material.transparent?behind(m.material,.04):m.material,parent:root,panel:p,name:tag,mode:cabin?'field':fin||p===13?'rigid':'bind',M:M.clone(),near:cabin?null:p===5?['5a','5b','0']:p===6?['6a','6b','0']:names(p),cut:cabin?.2:plate?.05:.08});t.Mi=null;t.M=null;if(cabin)t.hide(['0','3','4','5a','5b','6a','6b'])
  });
  for(const m of this.list)if(m.material===this.paint)keepN(m.geometry);
  guts(S,add,root);
  // Мотор, радиатор, балки: детали из сборки. Мелкие смещаются целиком, длинные гнутся.
  if(projectKit){projectKit.updateMatrix();const base=projectKit.matrix.clone();base.elements[13]-=auto.body.position.y;this.kits=[];const own=new Map(),soft=m=>{if(!own.has(m))own.set(m,m.transparent?m:behind(m,.045,true));return own.get(m)};projectKit.updateMatrixWorld(true);const rootInv=auto.root.matrixWorld.clone().invert();
   projectKit.traverse(m=>{if(!m.isMesh)return;const M=rootInv.clone().multiply(m.matrixWorld);M.elements[13]-=auto.body.position.y;const g=m.geometry;box.setFromBufferAttribute(g.attributes.position).applyMatrix4(M);const sz=box.getSize(V());if(box.min.z>-.6&&box.max.z<1.4)return;
    const v=V(),A=[];for(let q=0;q<g.attributes.position.count;q++){v.fromBufferAttribute(g.attributes.position,q).applyMatrix4(M);A.push(v.x,v.y,v.z)}const ix=g.index?g.index.array:[...Array(A.length/3).keys()],sets=[[],[],[]];for(let q=0;q<ix.length;q+=3){const z0=A[ix[q]*3+2],z1=A[ix[q+1]*3+2],z2=A[ix[q+2]*3+2];sets[Math.min(z0,z1,z2)<-1?0:Math.max(z0,z1,z2)>1.8?1:2].push(ix[q],ix[q+1],ix[q+2])}
    this.kits.push(m);sets.forEach((F0,j)=>{if(!F0.length)return;const map=new Map(),P=[],F=F0.map(u=>{let w=map.get(u);if(w===undefined){w=P.length/3;map.set(u,w);P.push(A[u*3],A[u*3+1],A[u*3+2])}return w});add({P,F,mat:soft(m.material),parent:root,panel:-1,name:'inner',mode:j>1?'still':'field',cut:.15})})})}
 },
 // До первого удара видна обычная машина.
 show(on){if(this.on===on)return;this.on=on;this.root.visible=this.hood.visible=this.kit.visible=on;for(const m of [...this.old,...this.kits||[]])m.visible=!on},
 hit(h){
  // На кадре удара мнётся только металл. Всё, что за ним едет, догоняет по очереди за следующие кадры.
  if(!this.ok)return null;const f=this.S.hit(h,{gone:this.gone});if(!f)return null;this.show(true);for(const p of f.dirty)this.fresh.add(p);
  for(const t of this.tails){if(t.mode==='still')continue;if(!t.pend){t.pend=[];(t.panel===-1||t.name==='cabin'?late:soon).push(()=>t.catchUp())}t.pend.push(f)}return f
 },
 fresh:new Set(),
 // Краска обновляется раз в кадр, сколько бы ударов в нём ни было.
 redraw(){if(!this.fresh.size)return false;this.K.update(this.fresh);this.fresh.clear();return true},
 reset(){if(!this.ok)return;this.fresh.clear();this.S.reset();this.K.update();for(const t of this.tails){t.pend=null;t.reset()}this.show(false)},
 meshes(){return this.list||[]}
};
// ---------- обломки и осколки ----------
const ground=(x,z)=>{try{return window.crashWorld?.height?window.crashWorld.height(x,z):0}catch{return 0}};
// Оторванные детали. m — кг, e — отскок, sink — насколько продавливает рыхлый снег (0…1), air — доля габарита, которую ловит воздух.
// F — сила, с которой держит одно крепление, Н; hold — сколько оно тянется, м; life — через сколько секунд рвётся в любом случае.
const LOOSE={
 bumper:{m:6.5,e:.24,sink:.55,air:.55,F:900,hold:.16,life:[.16,.42]},hood:{m:17,e:.16,sink:.4,air:.85,F:3800,hold:.09,life:[.18,.4]},lid:{m:13,e:.16,sink:.45,air:.8,F:3200,hold:.09,life:[.18,.4]},
 wing:{m:4.5,e:.18,sink:.5,air:.7,F:1100,hold:.14,life:[.14,.36]},door:{m:27,e:.14,sink:.7,air:.7,F:5200,hold:.09,life:[.2,.45]},mirror:{m:1,e:.3,sink:.6,air:.7,F:160,hold:.12,life:[.1,.22]},
 grille:{m:.8,e:.3,sink:.35,air:.35,F:90,hold:.05,life:[.05,.12]},plate:{m:.2,e:.2,sink:.2,air:.9,F:40,hold:.03,life:[.03,.1]},spoiler:{m:3,e:.25,sink:.5,air:.6,F:600,hold:.06,life:[.1,.25]},
 sill:{m:2.5,e:.25,sink:.5,air:.6,F:350,hold:.12,life:[.2,.5]},wheel:{m:19,e:.42,sink:.8,air:.8}};
const kindOf=id=>id.replace(/(FL|FR|RL|RR|F|R|L)$/,'');
const junk=[];
const qA=new T.Quaternion(),vA=V(),vB=V(),vC=V(),vD=V(),vN=V(),vT=V(),vP=V(),vU=V(),vF=V();
// Опорные точки детали: самые далёкие друг от друга, чтобы ни конец, ни середина не прошли сквозь ствол.
function shape(b){
 const P=[],v=V();b.g.updateMatrixWorld(true);const inv=b.g.matrixWorld.clone().invert();
 b.g.traverse(m=>{if(!m.isMesh)return;const M=inv.clone().multiply(m.matrixWorld),a=m.geometry.attributes.position,ix=m.geometry.index,n=ix?ix.count:a.count,st=Math.max(1,Math.floor(n/700));for(let i=0;i<n;i+=st)P.push(v.fromBufferAttribute(a,ix?ix.getX(i):i).applyMatrix4(M).clone())});
 return P
}
function pick(P,n){const o=[],d=P.map(()=>9e9);let k=0,best=-1;P.forEach((p,i)=>{const l=p.lengthSq();if(l>best){best=l;k=i}});
 while(o.length<Math.min(n,P.length)){const p=P[k];o.push(p);best=0;P.forEach((q,i)=>{const l=q.distanceToSquared(p);if(l<d[i])d[i]=l;if(d[i]>best){best=d[i];k=i}});if(best<2e-4)break}return o}
// obj — группа в мировых координатах, name — вид детали.
function drop(obj,name,vel,spinV,wheel){
 const b={g:new T.Group(),name,...LOOSE[name],v:vel.clone(),w:spinV.clone(),still:0,t:0,ties:null,near:[],nx:1e9,nz:1e9,top:Math.max(vel.length(),flow.v),said:0,heard:0,print:0,born:framesShown,wheel,at:V(),bang:0,gy:0,snow:0,low:0};
 obj.updateWorldMatrix(true,true);obj.getWorldQuaternion(b.g.quaternion);obj.getWorldPosition(b.g.position);scene.add(b.g);b.g.add(obj);obj.position.set(0,0,0);obj.quaternion.identity();
 let P=shape(b);if(!P.length){b.g.removeFromParent();return null}
 const c=V(...[0,1,2].map(e=>{let a=9e9,z=-9e9;for(const p of P){const q=p.getComponent(e);a=Math.min(a,q);z=Math.max(z,q)}return(a+z)/2}));obj.position.copy(c).negate();b.g.position.add(c.clone().applyQuaternion(b.g.quaternion));for(const p of P)p.sub(c);
 obj.traverse(m=>{if(m.isMesh){m.castShadow=true;m.frustumCulled=false}});
 if(wheel){const {R,half}=wheel;b.pts=[];for(let i=0;i<12;i++)for(const s of [-1,1])b.pts.push(V(s*half,Math.cos(i*.5236)*R*.965,Math.sin(i*.5236)*R*.965));for(let i=0;i<6;i++)for(const s of [-1,1])b.pts.push(V(s*half,Math.cos(i*1.047)*R*.5,Math.sin(i*1.047)*R*.5));b.pts.push(V(half,0,0),V(-half,0,0));b.I=[.72*R*R,.42*R*R,.42*R*R];b.box=[half,R,R]}
 else{b.box=[0,1,2].map(e=>Math.max(.03,...P.map(p=>Math.abs(p.getComponent(e)))));const [x,y,z]=b.box;b.pts=pick(P,b.m>2?Math.min(110,Math.max(48,Math.round(4*(x*y+y*z+z*x)/.013))):28);b.I=b.box.map((_,e)=>{const a=b.box[(e+1)%3],z=b.box[(e+2)%3];return(a*a+z*z)*.33})}
 b.r=b.pts.map(()=>V());b.size=Math.hypot(...b.box);b.big=b.m>2;b.wind=b.box.map((_,e)=>.7*4*b.box[(e+1)%3]*b.box[(e+2)%3]*b.air/b.m);
 lay(b);junk.push(b);while(junk.length>40)junk.shift().g.removeFromParent();settle1(b);return b
}
// Родилась внутри ствола или стены — сперва выйти наружу.
function settle1(b){const p=b.g.position;b.gy=ground(p.x,p.z);b.nx=p.x;b.nz=p.z;b.near=solidsBy(p.x,p.z,b.size+1.6);b.snow=drift(p.x,p.z);solve3(b,0,14)}
// Всё считается на килограмм детали: толчок j по направлению n в точке r от центра.
const spinIt=(b,v,k)=>{vD.copy(v).applyQuaternion(qA.copy(b.g.quaternion).invert());vD.set(vD.x*b.I[0]**k,vD.y*b.I[1]**k,vD.z*b.I[2]**k).applyQuaternion(b.g.quaternion);return vD};
const heavy=(b,r,n)=>{vC.copy(r).cross(n);return 1+vC.dot(spinIt(b,vC,-1))};
const kick=(b,r,n,j)=>{b.v.addScaledVector(n,j);vC.copy(r).cross(n).multiplyScalar(j);b.w.add(spinIt(b,vC,-1))};
// Точка упёрлась в поверхность с нормалью n, которая сама движется со скоростью u.
function touch(b,r,n,u,e,mu,h){
 vB.copy(b.w).cross(r).add(b.v);if(u)vB.sub(u);const vn=vB.dot(n);let jn=0;if(vn<0){jn=-vn*(vn<-.7?1+e:1)/heavy(b,r,n)*.7;kick(b,r,n,jn);if(-vn>b.bang){b.bang=-vn;b.at.copy(b.g.position).add(r)}}
 vT.copy(vB).addScaledVector(n,-vn);const s=vT.length();if(s>.01){vT.divideScalar(s);kick(b,r,vT,-Math.min(s/heavy(b,r,vT)*.6,mu*(jn+9.8*h*.5)))}
}
// ---------- машины для обломков: где были, куда едут и какой формы кузов ----------
// У каждой машины своя запись. Пока машина одна.
const HX=20,HY=22,HZ=50,HX0=-.95,HXS=.095,HY0=.12,HYS=.06,HZ0=-2.5,HZS=.1;
const newCar=()=>({pose:0,nose:V(),mid:V(),was:new T.Matrix4(),now:new T.Matrix4(),inv:new T.Matrix4(),v:V(),at:V(),ok:false,dt:.016,dip:{front:0,rear:0,x:0,r:.3},hull:{L:new Float32Array(HY*HZ),R:new Float32Array(HY*HZ),F:new Float32Array(HY*HX),B:new Float32Array(HY*HX),U:new Float32Array(HX*HZ),ok:false}});
const car=newCar(),cars=[car];
function follow(dt){
 auto.body.updateWorldMatrix(true,false);car.was.copy(car.now);car.now.copy(auto.body.matrixWorld);vA.setFromMatrixPosition(car.now);const jump=car.at.distanceTo(vA);
 if(!car.ok||jump>3||dt<=0){if(dt>0||jump>3||!car.ok){car.was.copy(car.now);car.v.set(0,0,0)}}else car.v.copy(vA).sub(car.at).divideScalar(dt);
 // Номер позы: растёт, когда кузов сдвинулся на сантиметр. По нему просыпаются лежащие рядом детали.
 const nose=vB.set(0,.5,-2).applyMatrix4(car.now);if(nose.distanceTo(car.nose)>.01||vA.distanceTo(car.mid)>.01){car.pose++;car.nose.copy(nose);car.mid.copy(vA)}
 car.at.copy(vA);car.ok=true;car.dt=dt||.016;car.inv.copy(car.now).invert()
}
// Точка кузова между прошлым и нынешним кадром и её скорость.
const spot=(p,k,o)=>o.copy(p).applyMatrix4(car.was).lerp(vP.copy(p).applyMatrix4(car.now),k);
const speedAt=(p,o)=>o.copy(p).applyMatrix4(car.now).sub(vP.copy(p).applyMatrix4(car.was)).divideScalar(car.dt);
// Форма кузова для обломков — настоящая, уже помятая: пять карт глубины — слева, справа, спереди, сзади и сверху. Яма от ствола видна на карте спереди.
function mould(c){
 const {L,R,F,B,U}=c.hull,o=flow.over,X0=c.X0,d={x:c.dip.x,r:c.dip.r,front:c.dip.front*(1+o),rear:c.dip.rear*(1+o)},X=code.S?.X,f=code.S?.b.f;L.fill(0);R.fill(0);F.fill(9);B.fill(-9);U.fill(-1);c.hull.ok=true;
 const nose=x=>-1.93+d.front*(d.r>.5?1:Math.exp(-(((x-d.x)/(.18+d.r))**2))),tail=x=>2.2-d.rear*(d.r>.5?1:Math.exp(-(((x-d.x)/(.18+d.r))**2)));
 if(X){const off=f.parts.map(p=>code.gone?.has(p.name));for(let v=0;v<f.n;v++){if(off[f.part[v]])continue;let x=X[v*3],y=X[v*3+1],z=X[v*3+2];if(o){x+=(x-X0[v*3])*o;y+=(y-X0[v*3+1])*o;z+=(z-X0[v*3+2])*o}const i=Math.round((x-HX0)/HXS),j=Math.round((y-HY0)/HYS),k=Math.round((z-HZ0)/HZS);if(i<0||j<0||k<0||i>=HX||j>=HY||k>=HZ)continue;
  const A=x<0?L:R,q=j*HZ+k,e=j*HX+i,u=i*HZ+k;if(Math.abs(x)>A[q])A[q]=Math.abs(x);if(z<F[e])F[e]=z;if(z>B[e])B[e]=z;if(y>U[u])U[u]=y}}
 // Дыры: между стойками, в арках и там, где панель сорвало.
 for(let j=0;j<HY;j++)for(const A of [L,R]){let last=-1;for(let k=0;k<HZ;k++)if(A[j*HZ+k]>.3){if(last>=0)for(let q=last+1;q<k;q++){const m=(q-last)/(k-last),w=A[j*HZ+last]*(1-m)+A[j*HZ+k]*m;if(w>A[j*HZ+q])A[j*HZ+q]=w}last=k}
  for(let k=0;k<HZ;k++){const z=HZ0+k*HZS;if(HY0+j*HYS<.72&&z>-1.95+d.front*.5&&z<2.2-d.rear*.5)A[j*HZ+k]=Math.max(A[j*HZ+k],z<-1||z>1.8?.6:.72)}}
 for(let j=0;j<HY;j++)for(let i=0;i<HX;i++){const x=HX0+i*HXS,e=j*HX+i,low=HY0+j*HYS<.72;if(F[e]>-.9&&low)F[e]=nose(x);if(B[e]<1.2&&low)B[e]=tail(x)}
 for(let k=0;k<HZ;k++)for(let i=0;i<HX;i++)if(U[i*HZ+k]<.7)U[i*HZ+k]=.7;
 // Зазор 3 см: между опорными точками детали кузов тоже не должен торчать.
 for(const A of [L,R])for(let i=0;i<A.length;i++)if(A[i]>.1)A[i]+=.03;for(let i=0;i<F.length;i++){F[i]-=.03;B[i]+=.03}for(let i=0;i<U.length;i++)U[i]+=.03
}
const flat2=(A,n,m,a,b)=>{a=a<0?0:a>n-1.001?n-1.001:a;b=b<0?0:b>m-1.001?m-1.001:b;const i=a|0,j=b|0,p=a-i,q=b-j,o=i*m+j;return(A[o]*(1-q)+A[o+1]*q)*(1-p)+(A[o+m]*(1-q)+A[o+m+1]*q)*p};
// Глубина точки под поверхностью кузова и нормаль наружу: расстояния до пяти карт складываются как до наклонной плоскости.
function inside(c,p,n,lift=.3){
 if(p.y<.17||p.y>1.45||p.z<-2.45||p.z>2.4)return 0;const h=c.hull,i=(p.x-HX0)/HXS,j=(p.y-HY0)/HYS,k=(p.z-HZ0)/HZS;
 const a=flat2(p.x<0?h.L:h.R,HY,HZ,j,k)-Math.abs(p.x);if(a<=0)return 0;let u=flat2(h.U,HX,HZ,i,k)-p.y;if(u<=0)return 0;const f=p.z-flat2(h.F,HY,HX,j,i);if(f<=0)return 0;const r=flat2(h.B,HY,HX,j,i)-p.z;if(r<=0)return 0;
 if(u>lift)u=9;
 const l=Math.min(f,r);n.set((Math.sign(p.x)||1)/(a+1e-4),1/(u+1e-4),(f<r?-1:1)/(l+1e-4));const m=n.length();n.divideScalar(m);return 1/m
}
// Стволы, столбы, стены рядом. Пока физика их не отдаёт — из списков игры.
const TRUNK=[.148,.148,.148,.148,.148,.175,.127,.127];
function solidsBy(x,z,R){
 let l=[];try{if(window.crashWorld?.solids)l=window.crashWorld.solids(x,z,R);else{l=solidsNear({x,z,yaw:0}).filter(o=>!o.r);const seen=new Set();for(const a of [-R,R])for(const b of [-R,R])for(const t of hardGrid.get(keyAt(x+a,z+b))||[])if(!seen.has(t)){seen.add(t);if((t.x-x)**2+(t.z-z)**2<(R+1)**2)l.push({x:t.x,z:t.z,r:t.post?.13:TRUNK[t.cut0??t.type]*t.size*t.height/15*.97})}}}catch{}
 return l.map(o=>o.r?o:{...o,c:Math.cos(o.yaw||0),s:Math.sin(o.yaw||0)})
}
const drift=(x,z)=>{try{return Math.max(0,driftDepth(x,z)*(1-Math.min(1,Math.max(0,snowSample(x,z))*1.6)))}catch{return .08}};
const FAT=.04; // зазор вокруг опорных точек: между ними лист тоже не заходит в ствол
const lay=b=>{const Q=b.g.quaternion;for(let i=0;i<b.pts.length;i++)b.r[i].copy(b.pts[i]).applyQuaternion(Q)};
// Сдвиг с поворотом: точка r выходит вдоль n ровно на d.
function nudge(b,r,n,d){const j=d/heavy(b,r,n);b.g.position.addScaledVector(n,j);vC.copy(r).cross(n).multiplyScalar(j);const w=spinIt(b,vC,-1),l=w.length();if(l>1e-6){qA.setFromAxisAngle(vC.copy(w).divideScalar(l),Math.min(l,.2));b.g.quaternion.premultiply(qA).normalize()}lay(b)}
// Глубина точки в препятствии с учётом зазора; нормаль — в n. Из тонкой стены точка выходит туда, где середина детали c0, а не насквозь.
function within(o,x,y,z,gy,n,c0){
 const X=x-o.x,Z=z-o.z,up=(o.top??8)+gy-y;if(up<=0)return 0;
 if(o.r){const m=Math.hypot(X,Z),d=o.r+FAT-m;if(d<=0)return 0;if(up<d){n.set(0,1,0);return up}n.set(X/(m||1),0,Z/(m||1));return d}
 const a=X*o.c-Z*o.s,c=X*o.s+Z*o.c;if(Math.abs(a)>=o.hw+FAT||Math.abs(c)>=o.hl+FAT)return 0;
 const x0=c0.x-o.x,z0=c0.z-o.z,a0=x0*o.c-z0*o.s,b0=x0*o.s+z0*o.c,A=Math.abs(a0)>=o.hw,C=Math.abs(b0)>=o.hl,ka=Math.sign(A?a0:a)||1,kc=Math.sign(C?b0:c)||1;let p=o.hw+FAT-a*ka,q=o.hl+FAT-c*kc;if(A&&!C)q=9;else if(C&&!A)p=9;const d=Math.min(p,q,up);
 if(d===up)n.set(0,1,0);else if(d===p)n.set(o.c*ka,0,-o.s*ka);else n.set(o.s*kc,0,o.c*kc);return d
}
// Все препятствия: скорость гасится во всех точках касания, а самая глубокая выталкивается наружу. h=0 — только вытолкнуть.
function solve3(b,h,passes=3){
 const pos=b.g.position,home=b.t<.4?car.at:pos;for(let it=0;it<passes;it++){let far=.002,best=null,who=null; // только что сорванную деталь стена отдаёт в сторону машины
  for(const o of b.near)for(const r of b.r){const d=within(o,pos.x+r.x,pos.y+r.y,pos.z+r.z,b.gy,vU,home);if(!d)continue;if(!it&&h)touch(b,r,vU,null,b.e,.3,h);if(d>far){far=d;best=r;vF.copy(vU);who=o}}if(!best)return it>0;
  // Ствол зажало в складке листа: точки тянут в разные стороны, поэтому деталь съезжает с него целиком.
  if(it>2&&who.r&&vF.y<.5){vF.set(home.x-who.x,0,home.z-who.z);const l=vF.length()||1;pos.addScaledVector(vF,far/l)}else nudge(b,best.clone(),vF,far)}
 return true
}
// Кузов. Машина тяжелее любой детали, поэтому толкает её, а не наоборот. k — доля кадра.
// Деталь рождается на своём месте, то есть внутри кузова: каждой точке разрешена её глубина, и глубже она уже не зайдёт. Сорванная деталь выходит плавно, 1 м/с, а зажатая между машиной и стволом остаётся в смятом металле.
function byBody(b,h,k){
 const pos=b.g.position,first=!b.al;if(first)b.al=new Float32Array(b.r.length);
 for(const c of cars)for(let it=0;it<2;it++){let far=.002,best=null;
  // Вверх выходит то, что лежит на кузове. Бампер, который ниже капота, наверх не выталкивается.
  const lift=vB.copy(pos).applyMatrix4(c.inv).y>.68?.3:.1;
  for(let i=0;i<b.r.length;i++){const r=b.r[i];vB.copy(r).add(pos).addScaledVector(c.v,(1-k)*c.dt).applyMatrix4(c.inv);const d=inside(c,vB,vU,lift);
   if(first&&!it){b.al[i]=d;continue}if(!d){if(!it)b.al[i]=0;continue}if(!it)b.al[i]=Math.max(0,Math.min(b.al[i],d)-(b.ties||b.jam?0:h));const over=d-b.al[i];if(over<=0)continue;
   if(!it&&h){const u=speedAt(vB.clone(),vN);vU.transformDirection(c.now);touch(b,r,vU,u,b.e*.5,.25,h)}else vU.transformDirection(c.now);if(over>far){far=over;best=r;vF.copy(vU)}}
  if(!best)break;nudge(b,best.clone(),vF,Math.min(far,.05))}
}
// Крупные детали друг о друга: точки с радиусом 8 см.
function pair(a,b,h){
 const rest=b.still>.4,A=a.g.position,B=b.g.position;if(A.distanceTo(B)>a.size+b.size+.1)return;let far=0,ra=null,rb=null;
 for(const p of a.r)for(const q of b.r){const x=A.x+p.x-B.x-q.x,y=A.y+p.y-B.y-q.y,z=A.z+p.z-B.z-q.z,l=x*x+y*y+z*z;if(l<.0196){const d=.14-Math.sqrt(l);if(d>far){far=d;ra=p;rb=q;vF.set(x,y,z)}}}
 if(!ra)return;const n=vF.lengthSq()>1e-6?vF.clone().normalize():V(0,1,0),m=b.m/(a.m+b.m);vB.copy(a.w).cross(ra).add(a.v);vT.copy(b.w).cross(rb).add(b.v);const vn=vB.sub(vT).dot(n);
 if(vn<0){const j=-vn*1.1/(heavy(a,ra,n)/a.m+heavy(b,rb,n)/b.m);kick(a,ra,n,j/a.m);if(!rest||vn<-.5){kick(b,rb,n,-j/b.m);if(rest)b.still=0}}
 const d=Math.min(far,.03);nudge(a,ra.clone(),n,d*(rest?1:m)*.6);if(!rest)nudge(b,rb.clone(),n.negate(),d*(1-m)*.6)
}
function moveAll(dt){
 if(!junk.length||!(dt>0))return;const live=[],goes=car.v.lengthSq()>.1;
 for(const b of junk){if(b.still>.4){if(b.g.position.distanceToSquared(car.at)<(3+b.size)**2&&(b.pose!==car.pose||goes))b.still=0;else continue}b.pose=car.pose;b.t+=dt;b.bang=0;b.low=0;b.busy=b.g.position.distanceToSquared(car.at)<(2.9+b.size+car.v.length()*dt)**2;live.push(b)}
 if(!live.length)return;for(const c of cars)if(!c.hull.ok)mould(c);
 // Шаг такой, чтобы ни одна точка не прошла за него больше 4 см: тонкий ствол не перескочить.
 let fast=car.v.length()*.6;for(const b of live)fast=Math.max(fast,b.v.length()+b.w.length()*b.size*.6);const n=Math.min(34,Math.max(Math.ceil(dt/.006),Math.ceil(fast*dt/.04))),h=dt/n,big=live.filter(b=>b.big),rest=junk.filter(b=>b.big&&b.still>.4&&!live.includes(b));
 for(let k=0;k<n;k++){for(const b of live)stepJunk(b,h,(k+1)/n);for(let i=0;i<big.length;i++){if(big[i].ties)continue;for(let j=i+1;j<big.length;j++)if(!big[j].ties)pair(big[i],big[j],h);for(const q of rest)pair(big[i],q,h)}for(const b of live)if(b.near.length)solve3(b,0,16)}
 for(const b of live)tell(b,dt)
}
function stepJunk(b,h,k){
 const pos=b.g.position,Q=b.g.quaternion,R=b.r,l0=b.v.length(),vy=b.v.y;if(b.still>.4)return;
 if(Math.hypot(pos.x-b.nx,pos.z-b.nz)>1){b.nx=pos.x;b.nz=pos.z;b.near=solidsBy(pos.x,pos.z,b.size+1.6);b.snow=drift(pos.x,pos.z)}
 // Воздух тормозит лист плашмя и почти не держит ребром.
 b.v.y-=9.8*h;vA.copy(b.v).applyQuaternion(qA.copy(Q).invert());for(let e=0;e<3;e++){const c=vA.getComponent(e);vA.setComponent(e,c*Math.max(.5,1-b.wind[e]*Math.abs(c)*h))}b.v.copy(vA.applyQuaternion(Q));pos.addScaledVector(b.v,h);
 // Момент сохраняется, поэтому колесо держится на ребре, а лист кувыркается.
 let l=b.w.length();if(l>40){b.w.multiplyScalar(40/l);l=40}if(l>1e-4){const L=spinIt(b,b.w,1).clone();qA.setFromAxisAngle(vA.copy(b.w).divideScalar(l),l*h);Q.premultiply(qA).normalize();b.w.copy(spinIt(b,L,-1))}lay(b);
 const g=b.gy=ground(pos.x,pos.z),sx=(ground(pos.x+.4,pos.z)-g)/.4,sz=(ground(pos.x,pos.z+.4)-g)/.4,soft=b.snow,top=g-.05+soft,hard=g-.05+soft*(1-b.sink),e0=b.e*(1-Math.min(.8,soft*5));let deep=.001,best=null,wet=0,hit=0;const N=V(-sx,1,-sz).normalize();
 const floor=r=>{const y=pos.y+r.y-sx*r.x-sz*r.z;if(y<top)wet++;if(y>=hard)return;hit++;touch(b,r,N,null,e0,.34,h);if(hard-y>deep){deep=hard-y;best=r}};
 if(b.wheel){vU.set(1,0,0).applyQuaternion(Q);const d=V(0,-1,0).addScaledVector(vU,vU.y),m=d.length();if(m>.12){d.multiplyScalar(b.wheel.R/m);const r1=d.clone().addScaledVector(vU,b.wheel.half),r2=d.addScaledVector(vU,-b.wheel.half);floor(r1);floor(r2)}}
 for(const r of R)floor(r);
 if(best)nudge(b,best.clone(),N,deep*.6);
 // Рыхлый снег хватает всё, что в нём едет.
 if(wet){const f=Math.min(1,wet/(b.wheel?5:R.length*.45)),c=Math.exp(-(b.wheel?1.1:2.2+16*soft*b.sink)*f*h);b.v.x*=c;b.v.z*=c;b.v.y*=Math.exp(-3*f*h);b.w.multiplyScalar(Math.exp(-(b.wheel?.5:4.5)*f*h))}else b.w.multiplyScalar(1-.35*h);
 b.low=Math.max(b.low,hit?2:wet?1:0);
 if(b.ties)hold(b,k,h);if(b.busy)byBody(b,h,k);
 b.jam=solve3(b,h);
 // Машина может разогнать деталь только до своей скорости: поза кузова при ударе скачет, и без предела крепление выстрелило бы деталью вверх.
 {b.top*=Math.exp(-5*h);const top=Math.max(b.top+1.5,Math.hypot(state.v,state.side)+1.5,l0+.1),l=b.v.length();if(l>top)b.v.multiplyScalar(top/l);b.v.y=Math.min(b.v.y,Math.max(vy,1.2+top*.12))}
 if(hit>1&&b.v.lengthSq()+b.w.lengthSq()*.08<.05&&!b.ties)b.still+=h;else if(b.still<=.4)b.still=0
}
// Снег из-под детали, борозда и звук.
function tell(b,dt){
 // Застряла, например зажата между стволом и машиной: не сдвинулась за 0,6 с — спит.
 if(!b.ties&&b.t-(b.since??0)>.6){if(b.was&&b.was.distanceTo(b.g.position)<.02&&b.turn.angleTo(b.g.quaternion)<.05)b.still=1;(b.was??=V()).copy(b.g.position);(b.turn??=new T.Quaternion()).copy(b.g.quaternion);b.since=b.t}
 if(framesShown===b.born)return; // прогрев: кадры не идут, снег не трогаем
 const s=Math.hypot(b.v.x,b.v.z),p=b.at,pos=b.g.position;
 if(b.bang>1.1&&b.t-b.said>.14){const a=b.bang*Math.min(1.6,.35+b.m/12);if(b.low)powder(p.x,ground(p.x,p.z)+.04,p.z,a,b.v);if(b.heard++<(b.big?4:2))say(b.name,b.bang,p);b.said=b.t}
 else if(b.wheel&&b.low&&s>2&&b.t-b.said>.45){say('wheel',s*.35,pos);b.said=b.t}
 if(b.low&&s>.4){b.print+=s*dt;if(b.print>.07){b.print=0;if(s>2.2&&Math.random()<.6)powder(pos.x,b.gy+.02,pos.z,s*.16,b.v);furrow(b)}}
}
// Крепления тянут деталь за машиной, поддаются и рвутся по одному.
function hold(b,k,h){
 for(const t of b.ties){t.life-=h;spot(t.car,k,vU);const r=V().copy(t.pt).applyQuaternion(b.g.quaternion);vT.copy(vU).sub(b.g.position).sub(r);const gap=vT.length();vT.multiplyScalar(Math.min(1/.03,3/(gap||1)));
  vB.copy(b.w).cross(r).add(b.v).sub(speedAt(t.car,vN));const rel=vB.length();vT.sub(vB);const s=vT.length();if(s<.02)continue;vT.divideScalar(s);const need=s/heavy(b,r,vT),most=t.F/b.m*h;kick(b,r,vT,Math.min(need*.8,most));if(need>most)t.hold-=rel*h;if(gap>.3)t.life=0}
 b.ties=b.ties.filter(t=>t.life>0&&t.hold>0);if(!b.ties.length){if(flow.k<1)b.ties=[{car:V(),pt:V(),F:0,hold:9,life:.005}];else{b.ties=null;const f=b.free;b.free=null;f?.()}}
}
// Борозда: след в той же карте снега, что и от колёс.
function furrow(b){
 try{const now=performance.now();let k=0;for(const p of b.pts){vA.copy(p).applyQuaternion(b.g.quaternion).add(b.g.position);if(vA.y>b.gy+.03)continue;const x=vA.x-origin.x,z=vA.z-origin.y;if(x<1||z<1||x>39||z>39)continue;if(k++%3===0)packSnow(vA.x,vA.z,.3,now);if(k>12)break}if(k)relief.needsUpdate=true}catch{}
}
// Звук ждёт следующего кадра: на прогреве кадры не идут, и он молчит.
const noises=[],lastSay={};
const GLASS=new Set(['glass','lamp','windshield']); // каждое окно и каждая фара — отдельное событие
const say=(name,speed,p)=>{const o=!GLASS.has(name)&&noises.find(q=>q.name===name&&q.f===framesShown);if(o){o.speed=Math.max(o.speed,speed);return}noises.push({name,speed,p:[p.x,p.y,p.z],f:framesShown})};
function speak(){for(let i=noises.length-1;i>=0;i--){const q=noises[i];if(q.f===framesShown)continue;noises.splice(i,1);const t=performance.now();if(!GLASS.has(q.name)&&t-(lastSay[q.name]??-1e9)<90)continue;lastSay[q.name]=t;try{if(typeof crashSound!=='undefined')crashSound?.part?.({name:q.name,speed:+q.speed.toFixed(2),p:q.p})}catch(e){console.error('Звук детали: '+e.message)}}}
// Мелочь: осколки стекла, фар, пластика и краски. Одна сетка на всё.
const CH=900,chips={at:0,live:[]};
function chipMesh(){
 if(chips.m)return chips.m;const g=new T.TetrahedronGeometry(.0105),m=new T.InstancedMesh(g,new T.MeshStandardMaterial({color:0xffffff,roughness:.22,metalness:.05,envMap:ibl,envMapIntensity:1.1}),CH);
 m.frustumCulled=false;m.instanceMatrix.setUsage(T.DynamicDrawUsage);const z=new T.Matrix4().makeScale(0,0,0);for(let i=0;i<CH;i++){m.setMatrixAt(i,z);m.setColorAt(i,new T.Color(1,1,1))}scene.add(m);return chips.m=m
}
const TINT={glass:[0xcfe6df,0xb9d6d0,0xe6f3f0],clear:[0xf2f7f8,0xdfeaee],amber:[0xf07a14,0xd96508],red:[0xa5141c,0x7d0b10],black:[0x15171a,0x22262b],paint:[0xf0efe9,0x3a3d40],snow:[0xe9f1fb,0xdfe9f6]};
// p — место в осях кузова, vel — скорость в мире.
// Осколки и разгон обломков ждут следующего кадра, чтобы кадр удара не дёргался.
// Очередь работы после удара: сперва мелочь на кузове и отрыв деталей, потом нутро и салон. За кадр — сколько влезет в отведённые миллисекунды.
const soon=[],late=[],runSoon=(ms=5)=>{const t=performance.now();while((soon.length||late.length)&&performance.now()-t<ms)(soon.length?soon:late).shift()()};
const burst=(...a)=>soon.push(()=>burstNow(...a));
function burstNow(kind,p,n,vel,spread=.25,power=1.6,flat=[1,1,1]){auto.root.updateMatrixWorld(true);burstAt(kind,p,n,vel,spread,power,flat,auto.body.matrixWorld)}
function burstAt(kind,p,n,vel,spread,power,flat=[1,1,1],M=null){
 const m=chipMesh(),set=TINT[kind],col=new T.Color();if(p.isVector3)p=[p.x,p.y,p.z];
 for(let i=0;i<n;i++){const id=chips.at++%CH,q=V(p[0]+(Math.random()-.5)*spread*2*flat[0],p[1]+(Math.random()-.5)*spread*2*flat[1],p[2]+(Math.random()-.5)*spread*2*flat[2]),a=Math.random()*6.283,u=Math.random();
  if(M)q.applyMatrix4(M);const s=kind==='snow'?.8+Math.random()**2*3:kind==='glass'?.5+Math.random()*.7:kind==='black'||kind==='paint'?.6+Math.random()*2.4:.6+Math.random()*1.6;
  const thin=kind==='glass'||kind==='snow'?1:.35;m.setColorAt(id,col.setHex(set[i%set.length]));
  const o={id,p:q,v:V(Math.cos(a)*u*power,(Math.random()*.9+.1)*power,Math.sin(a)*u*power).addScaledVector(vel,.55+Math.random()*.6),q:new T.Quaternion().setFromEuler(new T.Euler(a,u*6,a*2)),w:V(Math.random()-.5,Math.random()-.5,Math.random()-.5).multiplyScalar(30),s:V(s,s*thin,s)};
  chips.live.push(o)}
 if(chips.live.length>CH)chips.live.splice(0,chips.live.length-CH);
 m.instanceColor.needsUpdate=true
}
const mA=new T.Matrix4();
function moveChips(dt){
 if(!chips.live.length)return;const m=chips.m,left=[];
 const air=Math.exp(-1.7*dt);for(const o of chips.live){o.v.multiplyScalar(air);o.v.y-=9.8*dt;o.p.addScaledVector(o.v,dt);const l=o.w.length();if(l>.1){qA.setFromAxisAngle(vA.copy(o.w).divideScalar(l),l*dt);o.q.premultiply(qA)}
  const y=ground(o.p.x,o.p.z)+.004;let rest=false;if(o.p.y<y){o.p.y=y;if(o.v.y<-1.4&&Math.random()<.5){o.v.y*=-.22;o.v.x*=.5;o.v.z*=.5;o.w.multiplyScalar(.4)}else rest=true}
  m.setMatrixAt(o.id,mA.compose(o.p,o.q,o.s));if(!rest)left.push(o)}
 chips.live=left;m.instanceMatrix.needsUpdate=true
}
// Пар из радиатора
const STEAM=46,steam={k:0,p:[]};
function steamMesh(){
 if(steam.m)return steam.m;const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(new Float32Array(STEAM*3),3));g.setAttribute('age',new T.BufferAttribute(new Float32Array(STEAM).fill(2),1));
 const m=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{map:{value:glowTex},tone:{value:new T.Color(1,1,1)}},vertexShader:'attribute float age;varying float a;void main(){a=age;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=(age<1.?1.:0.)*(.16+age*.95)*projectionMatrix[1][1]*620./-p.z;}',
  fragmentShader:'uniform sampler2D map;uniform vec3 tone;varying float a;void main(){vec4 t=texture2D(map,gl_PointCoord);float k=t.a*t.r*smoothstep(0.,.12,a)*(1.-a)*(1.-a)*.34;if(k<.004)discard;gl_FragColor=vec4(tone,k);}'});
 steam.m=new T.Points(g,m);steam.m.frustumCulled=false;steam.m.renderOrder=95;scene.add(steam.m);for(let i=0;i<STEAM;i++)steam.p.push({t:9,x:0,y:-50,z:0,vx:0,vy:0,vz:0});return steam.m
}
function moveSteam(dt){
 if(!steam.k&&!steam.m)return;const at=spec().steam;const m=steamMesh(),A=m.geometry.attributes.position.array,G=m.geometry.attributes.age.array;let any=false;steam.next=(steam.next||0)-dt;
 for(let i=0;i<STEAM;i++){const o=steam.p[i];o.t+=dt/2.3;
  if(o.t>=1&&steam.k>0&&steam.next<=0){steam.next+=.055/steam.k;if(steam.next<-.2)steam.next=0;o.t=0;const q=V(at[0]+(Math.random()-.5)*.8,at[1]+(Math.random()-.5)*.1,at[2]+(Math.random()-.5)*.3).applyMatrix4(auto.body.matrixWorld);o.x=q.x;o.y=q.y;o.z=q.z;const c=Math.sin(state.yaw),d=Math.cos(state.yaw);o.vx=-c*state.v*.35+(Math.random()-.5)*.3+.25;o.vz=-d*state.v*.35+(Math.random()-.5)*.3;o.vy=.75+Math.random()*.5}
  if(o.t<1){any=true;o.x+=o.vx*dt;o.y+=o.vy*dt;o.z+=o.vz*dt;o.vx*=1-.5*dt;o.vz*=1-.5*dt;o.vy*=1-.25*dt}
  A[i*3]=o.x;A[i*3+1]=o.y;A[i*3+2]=o.z;G[i]=o.t}
 const day=typeof day12==='undefined'?1:day12.value;m.material.uniforms.tone.value.setRGB(.32+.6*day,.35+.58*day,.42+.53*day);m.visible=any;m.geometry.attributes.position.needsUpdate=m.geometry.attributes.age.needsUpdate=true
}
// Снежная пыль и комья из-под упавшей детали. a — сила, м/с.
const POWDER=130,dust={at:0,p:[]};
function dustMesh(){
 if(dust.m)return dust.m;const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(new Float32Array(POWDER*3),3));g.setAttribute('age',new T.BufferAttribute(new Float32Array(POWDER).fill(2),1));g.setAttribute('big',new T.BufferAttribute(new Float32Array(POWDER),1));
 const m=steamMesh().material.clone();m.uniforms.map.value=glowTex;m.uniforms.tone=steam.m.material.uniforms.tone;m.vertexShader=m.vertexShader.replace('attribute float age;','attribute float age,big;').replace('(.16+age*.95)','big*(.35+age*.9)');m.fragmentShader=m.fragmentShader.replace('*.34;','*.5;');
 dust.m=new T.Points(g,m);dust.m.frustumCulled=false;dust.m.renderOrder=94;scene.add(dust.m);for(let i=0;i<POWDER;i++)dust.p.push({t:9,x:0,y:-50,z:0,vx:0,vy:0,vz:0,b:0});return dust.m
}
function powder(x,y,z,a,v){
 dustMesh();const n=Math.min(12,1+Math.round(a*2.2));for(let i=0;i<n;i++){const o=dust.p[dust.at=(dust.at+1)%POWDER],q=Math.random()*6.283,r=Math.random()*Math.min(2.2,.3+a*.35);Object.assign(o,{t:0,x:x+(Math.random()-.5)*.4,y:y+.04,z:z+(Math.random()-.5)*.4,vx:Math.cos(q)*r+v.x*.3,vz:Math.sin(q)*r+v.z*.3,vy:(.3+Math.random()*.7)*Math.min(2.2,.3+a*.4),b:.22+Math.min(.5,a*.07)*(.5+Math.random())})}
 if(a>1)burstAt('snow',V(x,y+.03,z),Math.min(16,Math.round(a*3)),V(v.x*.35,0,v.z*.35),.16,Math.min(2.6,.6+a*.4))
}
function moveDust(dt){
 if(!dust.m)return;const g=dust.m.geometry.attributes,A=g.position.array;let any=false;for(let i=0;i<POWDER;i++){const o=dust.p[i];if(o.t<1){any=true;o.t+=dt/.9;o.vy-=3.2*dt;const k=Math.exp(-2.4*dt);o.vx*=k;o.vz*=k;o.vy*=k;o.x+=o.vx*dt;o.z+=o.vz*dt;o.y=Math.max(o.y+o.vy*dt,ground(o.x,o.z))}A[i*3]=o.x;A[i*3+1]=o.y;A[i*3+2]=o.z;g.age.array[i]=o.t;g.big.array[i]=o.b}
 dust.m.visible=any;g.position.needsUpdate=g.age.needsUpdate=g.big.needsUpdate=true
}
function clearJunk(){soon.length=late.length=noises.length=0;for(const o of dust.p)o.t=9;moveDust(0);for(const t of code.tails||[])t.pend=null;for(const o of junk)o.g.removeFromParent();junk.length=0;if(chips.m){const z=new T.Matrix4().makeScale(0,0,0);for(let i=0;i<CH;i++)chips.m.setMatrixAt(i,z);chips.m.instanceMatrix.needsUpdate=true}chips.live=[];steam.k=0;for(const o of steam.p)o.t=9;moveSteam(0)}

// ---------- лобовое стекло: паутина ----------
const crackU={a:{value:[new T.Vector4(),new T.Vector4(),new T.Vector4()]}};
const CRACK=`
uniform vec4 crackAt[3];
float kH(float n){return fract(sin(n*91.345)*47453.5453);}
// at.xy — место удара, z — радиус паутины, w — белёсость у центра. Лучи неровные, кольца из прямых отрезков.
vec2 web(vec2 p,vec4 at){
 if(at.z<=0.)return vec2(0.);vec2 d=p-at.xy;float r=length(d),th=atan(d.y,d.x)/6.28318+.5;
 float N=17.,id=floor(th*N),f=th*N-id,seed=at.x*3.7+at.y*9.1;
 float a0=(kH(id+seed)-.5)*.75,a1=(kH(mod(id+1.,N)+seed)-.5)*.75;f=(f-a0*.5)/(1.+.5*(a1-a0));float wob=(cN(vec3(p*9.,seed))-.5)*.35*smoothstep(.02,.4,r);f+=wob;
 float edge=min(abs(f),abs(1.-f))*6.28318*r/N,reach=at.z*(.45+.9*kH(id*3.1+seed));
 float line=(1.-smoothstep(.0006,.0022,edge))*step(r,reach);
 float bend=cos((f-.5)*6.28318/N*.95),q=r*bend*(1.+.12*(kH(id+seed*2.)-.5)),ring=0.;
 for(int i=1;i<9;i++){float R=at.z*.075*float(i)*(1.+.09*float(i))*(.8+.4*kH(float(i)*5.3+id*.7+seed));ring=max(ring,(1.-smoothstep(.0005,.002,abs(q-R)))*step(kH(float(i)*2.7+id*9.1+seed),1.1-float(i)*.085));}
 ring*=step(r,at.z*.95);
 float haze=at.w*(exp(-r*r/(at.z*at.z*.03))+.38*exp(-r*r/(at.z*at.z*.16)))*(.55+.75*cN(vec3(p*150.,1.)));
 float fine=step(.78,cN(vec3(p*vec2(230.),3.)))*exp(-r*r/(at.z*at.z*.05))*at.w;
 return vec2(max(line,ring),clamp(haze+fine*.5,0.,1.));
}
`;
function screenGlass(src){
 const m=src.clone();m.transparent=true;m.onBeforeCompile=q=>{q.uniforms.crackAt=crackU.a;
  q.vertexShader=q.vertexShader.replace('#include <common>','#include <common>\nattribute vec3 rest;varying vec3 vRest;').replace('#include <begin_vertex>','#include <begin_vertex>\nvRest=rest;');
  q.fragmentShader=q.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vRest;float gC,gH;'+GLSL+CRACK)
  .replace('#include <color_fragment>',`#include <color_fragment>
   {vec2 p=vec2(vRest.x,(vRest.y-.96)*1.85);vec2 w=vec2(0.);for(int i=0;i<3;i++){vec2 k=web(p,crackAt[i]);w=max(w,k);}gC=w.x;gH=w.y;float t=max(gC*.85,gH*.75);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.78,.86,.87),t);diffuseColor.a=mix(diffuseColor.a,.93,t);}`)
  .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.6,max(gC,gH));')};
 m.customProgramCacheKey=()=>'crash-screen';return m
}
// Та же паутина изнутри: у водителя середина обзора чистая.
let inGlass=null;
function insideGlass(){
 if(inGlass)return inGlass;const g=new T.BufferGeometry(),P=[],U=[],I=[],n=10;for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){const u=i/n*2-1,v=j/n,w=.77+(.62-.77)*v;P.push(u*w,-.235+.55*v,-1.0+.47*v);U.push(u*.75,v*.64);if(i<n&&j<n){const a=j*(n+1)+i;I.push(a,a+1,a+n+1,a+1,a+n+2,a+n+1)}}
 g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('uv',new T.Float32BufferAttribute(U,2));g.setIndex(I);
 inGlass=new T.Mesh(g,new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{crackAt:crackU.a,eyeX:{value:.4},light:{value:1}},vertexShader:'varying vec2 p;void main(){p=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'uniform float eyeX,light;varying vec2 p;'+GLSL+CRACK+`void main(){vec2 w=vec2(0.);for(int i=0;i<3;i++)w=max(w,web(p,crackAt[i]));
   float free=smoothstep(.55,1.25,length((p-vec2(eyeX*.86,.34))/vec2(.36,.27)));float a=max(w.x*.7,w.y*.6)*free;if(a<.01)discard;gl_FragColor=vec4(vec3(.8,.86,.88)*light,a);}`}));
 inGlass.renderOrder=9;inGlass.frustumCulled=false;interior.add(inGlass);return inGlass
}

// Подкладка и нутро рисуются чуть дальше, чем лежат: тогда они не вылезают сквозь мятую краску.
function behind(src,d,dirt){
 const m=src.clone(),old=src.onBeforeCompile;if(dirt&&m.color){const c={};m.color.getHSL(c);m.color.setHSL(c.h,c.s*.55,c.l*.32).lerp(new T.Color(0x14161a),.3);if('roughness' in m)m.roughness=Math.max(.72,m.roughness);if('envMapIntensity' in m)m.envMapIntensity*=.5}m.onBeforeCompile=(q,r)=>{old?.call(src,q,r);q.vertexShader=q.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\n{vec4 far1=mvPosition;far1.xyz*=1.+'+d.toFixed(3)+'/max(.3,length(mvPosition.xyz));vec4 c1=projectionMatrix*far1;gl_Position.z=c1.z/c1.w*gl_Position.w;}');
  // Масло и дорожная грязь пятнами.
  if(dirt){q.vertexShader='varying vec3 vDirt;\n'+q.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvDirt=position;');q.fragmentShader='varying vec3 vDirt;\n'+GLSL+q.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n{float g=cN(vDirt*7.)*.5+cN(vDirt*23.)*.3+cN(vDirt*90.)*.2;diffuseColor.rgb=mix(diffuseColor.rgb*(.55+.9*g),vec3(.035,.032,.03),smoothstep(.45,.75,g)*.6);}')}};
 m.customProgramCacheKey=()=>'crash-behind'+d+(dirt?'d':'')+(src.customProgramCacheKey?.()||'');return m
}
// ---------- нутро ----------
// Простые тёмные детали там, где под панелями пусто: балки, лонжероны, радиатор, чаши фар, провода.
function guts(S,add,parent){
 const std=(color,roughness,metalness,extra)=>new T.MeshStandardMaterial({color,roughness,metalness,envMap:ibl,envMapIntensity:.5,side:T.DoubleSide,...extra});
 const fin=tex(256,256,(c,w,h)=>{c.fillStyle='#25282c';c.fillRect(0,0,w,h);for(let y=0;y<h;y+=16){c.fillStyle='#0c0d0f';c.fillRect(0,y,w,6);c.strokeStyle='#50565c';c.lineWidth=1.4;c.beginPath();for(let x=0;x<=w;x+=4)c.lineTo(x,y+(x/4%2?7:15));c.stroke()}});fin.wrapS=fin.wrapT=T.RepeatWrapping;fin.anisotropy=4;
 const mats={steel:std(0x33373c,.62,.55),raw:std(0x767c82,.5,.6),black:std(0x0b0c0e,.85,0),foam:std(0x24272b,.95,0),rad:std(0xffffff,.7,.35,{map:fin}),red:std(0x8c1f1a,.7,0),yellow:std(0xa8891c,.7,0)},sets={};
 const put=(k,g)=>{const o=sets[k]??={P:[],F:[]},b=o.P.length/3,p=g.attributes.position.array,ix=g.index.array;for(const v of p)o.P.push(v);for(const v of ix)o.F.push(v+b)};
 const box=(k,[x,y,z],[w,h,d],rx=0,ry=0)=>{const g=new T.BoxGeometry(w,h,d,Math.ceil(w/.14),h>.3?3:1,Math.ceil(d/.16));g.rotateX(rx);g.rotateY(ry);g.translate(x,y,z);put(k,g)},tube=(k,r,l,s=1)=>put(k,new T.TubeGeometry(new T.CatmullRomCurve3(l.map(p=>V(p[0]*s,p[1],p[2]))),14,r,5,false));
 const {box:one=[],both=[],beam,wire=[],wires=[]}=CARS[S.id].guts;for(const q of one)box(...q);for(const l of wire)tube(...l);
 for(const s of [-1,1]){for(const [k,[x,y,z],...q] of both)box(k,[x*s,y,z],...q);for(const l of wires)tube(...l,s)}
 if(beam)for(let i=-3;i<=3;i++){const x=i*beam.half/3.5,z=beam.at+beam.bow*x*x,t=-Math.atan(2*beam.bow*x),w=beam.half/3.4;box('raw',[x,beam.y,z],[w,.1,.045],0,t);box('foam',[x,beam.y,z-.04],[w,.075,.04],0,t)}
 for(const [k,o] of Object.entries(sets))add({P:o.P,F:o.F,mat:behind(mats[k],.045),parent,panel:-1,name:'guts',mode:'field',cut:.12,uvOf:k==='rad'?(x,y)=>[x*5,y*5]:null})
}

// ---------- какие треугольники отлетают вместе ----------
function pieceOf(p,k,x,y,z){
 const L=x<0?'L':'R',c=spec().cut;
 switch(p){
  case 15:return k==='plate'?'plateF':y<c.bumperF||k==='kit'?'bumperF':k==='clear'||k==='amber'?'cap'+L:k==='lens'?'lens'+L:Math.abs(x)<c.grille&&(k==='black'||k==='chrome'||k==='silver')?'grille':k==='chrome'||k==='silver'?'bowl'+L:null;
  case 14:return k==='plate'?'plateR':k==='lamp'?'tail'+L:k==='kit'||y<c.bumperR&&!(k==='silver'&&y<c.bumperR-.2)?'bumperR':null;
  case 13:return k==='wing'?'spoiler':'lid';case 16:return'hood';
  case 1:case 2:return z<c.nose?(k==='paint'&&y<c.lip?'bumperF':Math.abs(x)<c.frame&&z<-1.95?'grille':null):p===1?'wingL':'wingR';
  case 5:case 6:{const s=p===5?'L':'R';return k==='kit'?'sill'+s:z<c.doors?'doorF'+s:'doorR'+s}
  case 9:case 10:{const s=p===9?'L':'R';return k==='glass'?(z<c.glass?'gF':'gR')+s:null}
  case 8:return k==='glass'?'gB':null;case 11:return'mirrorL';case 12:return'mirrorR'}
 return null
}
const RU={bumperF:'передний бампер',bumperR:'задний бампер',hood:'капот',lid:'крышка багажника',mirrorL:'левое зеркало',mirrorR:'правое зеркало',spoiler:'спойлер',wingL:'левое переднее крыло',wingR:'правое переднее крыло',doorFL:'левая передняя дверь',doorFR:'правая передняя дверь',doorRL:'левая задняя дверь',doorRR:'правая задняя дверь',sillL:'левый порог обвеса',sillR:'правый порог обвеса',grille:'решётка',plateF:'передний номер',plateR:'задний номер'};
const SHEETS={bumperF:['15'],bumperR:['14'],hood:['16'],lid:['13'],wingL:['1'],wingR:['2'],doorFL:['5a'],doorRL:['5b'],doorFR:['6a'],doorRR:['6b']};
const ZONE={front:'перед',rear:'зад',left:'левый борт',right:'правый борт',roof:'крыша',floor:'днище'};
const STEP=[4,7,11,16.6];

// Сетки режутся на детали заранее. Точки у кусков общие, поэтому вмятины видны на каждом.
function divide(list,extra){
 const out=[];
 for(const m of list){
  const g=m.geometry,R=(g.attributes.rest||g.attributes.position).array,ix=g.index,n=ix?ix.count:g.attributes.position.count,p=m.userData.panel,k=m.name,sets=new Map();
  for(let q=0;q<n;q+=3){const a=ix?ix.getX(q):q,b=ix?ix.getX(q+1):q+1,c=ix?ix.getX(q+2):q+2,o=pieceOf(p,k,(R[a*3]+R[b*3]+R[c*3])/3,(R[a*3+1]+R[b*3+1]+R[c*3+1])/3,(R[a*3+2]+R[b*3+2]+R[c*3+2])/3)||'';if(!sets.has(o))sets.set(o,[]);sets.get(o).push(a,b,c)}
  if(sets.size<2){m.userData.piece=[...sets.keys()][0]||'';out.push(m);continue}
  let first=true;for(const [id,F] of sets){const h=new T.BufferGeometry();for(const [name,a] of Object.entries(g.attributes))h.setAttribute(name,a);h.setIndex(F);h.boundingSphere=new T.Sphere(V(0,.6,0),4);
   if(first){first=false;m.geometry=h;m.userData.piece=id;out.push(m);continue}
   const q=new T.Mesh(h,m.material);q.name=k;q.userData={panel:p,piece:id,src:m,cut:true};q.castShadow=m.castShadow;q.renderOrder=m.renderOrder;q.position.copy(m.position);q.visible=m.visible;m.parent.add(q);extra.push(q);out.push(q)}
 }
 return out
}
const carve=(D,id)=>D.by.get(id)||[];
// Куски видны тогда же, когда и сетка, из которой они вырезаны.
const sync=()=>{for(const q of D.extra)q.visible=q.userData.src.visible};

// ---------- повреждения машины ----------
const D={auto:null,variant:'code',hits:[],meshes:[],extra:[],moved:new Map(),hung:{},lost:new Set(),broken:new Set(),zones:{},lamp:{L:1,R:1},cracks:0,wheels:[]};
const dents=()=>window.crashDents[D.variant]||code;
// Положение сетки в осях кузова: вид может держать её где угодно, хоть в группе капота.
const bodyM=m=>{m.updateWorldMatrix(true,false);auto.body.updateWorldMatrix(true,false);return auto.body.matrixWorld.clone().invert().multiply(m.matrixWorld)};
const setM=(m,M)=>M.decompose(m.position,m.quaternion,m.scale);
const take=m=>{if(!D.moved.has(m))D.moved.set(m,{p:m.parent,M:m.matrix.clone().compose(m.position,m.quaternion,m.scale)})};
function ensure(){
 if(D.auto===auto&&D.ready?.has(D.variant)){Object.assign(D,D.sets.get(D.variant));return dents().ok!==false}
 if(D.auto!==auto){D.auto=auto;D.ready=new Set();D.sets=new Map();D.meshes=[];D.extra=[];D.moved.clear();D.hung={};clean(true);D.hits=[]}
 const d=dents();if(!D.ready.has(D.variant)){d.gone=new Set();d.prepare(auto);D.ready.add(D.variant);
  for(const m of d.meshes()){const g=m.geometry;if(!g.attributes.rest){const p=g.attributes.position,a=new Float32Array(p.count*3),M=bodyM(m);for(let i=0;i<p.count*3;i+=3){vA.fromBufferAttribute(p,i/3).applyMatrix4(M);a[i]=vA.x;a[i+1]=vA.y;a[i+2]=vA.z}g.setAttribute('rest',new T.BufferAttribute(a,3))}
   if(m.material===auto.paint){m.material=code.paint||(D.paint??=worn(auto.paint));zero(g,g.attributes.position.count);keepN(g)}
   if(m.name==='glass'&&m.userData.panel===7)m.material=screenGlass(m.material)}
  const extra=[],meshes=divide(d.meshes(),extra),by=new Map();for(const m of meshes){const k=m.userData.piece;if(k){if(!by.has(k))by.set(k,[]);by.get(k).push(m)}}(D.sets??=new Map()).set(D.variant,{extra,meshes,by})
 }
 Object.assign(D,D.sets.get(D.variant));
 return d.ok!==false
}
function clean(full){
 flow.k=1;flow.on=false;flow.over=0;flow.list.clear();flow.plan.length=0;D.duck=null;car.dip.front=car.dip.rear=0;car.hull.ok=false;
 for(const [m,o] of D.moved){o.p.add(m);setM(m,o.M)}D.moved.clear();for(const h of Object.values(D.hung))h.g.removeFromParent();D.hung={};
 for(const m of D.meshes){if(m.userData.full){m.geometry=m.userData.full;m.userData.full=undefined}if(m.userData.mat){m.material=m.userData.mat;m.userData.mat=undefined}const a=m.geometry.attributes.scar;if(a&&!m.userData.cut){a.array.fill(0);a.needsUpdate=true}}
 D.lost=new Set();D.broken=new Set();D.zones={};D.lamp={L:1,R:1};D.cracks=0;for(const v of crackU.a.value)v.set(0,0,0,0);
 for(const w of D.wheels){w.t.mount.position.copy(w.p);w.t.mount.rotation.z=w.z}D.wheels=[];
 if(full){if(auto.halos)for(const h of auto.halos)h.scale.setScalar(.6);if(D.head)auto.effects?.head.copy(D.head);D.head=null}steam.k=0;if(inGlass)inGlass.visible=false
}
// Деталь повисла: крутится вокруг точки, на которой ещё держится.
function hang(id,at,base,swing){
 if(D.lost.has(id))return null;let h=D.hung[id];if(h){if(base)h.base=base;return h}
 const list=carve(D,id);if(!list.length)return null;
 const g=new T.Group(),inner=new T.Group();g.position.set(...at);inner.position.set(-at[0],-at[1],-at[2]);g.add(inner);dents().root?.add(g);if(!g.parent)auto.body.add(g);
 for(const m of list){const M=bodyM(m);take(m);inner.add(m);setM(m,M)}
 return D.hung[id]={g,inner,base:base||[0,0,0],swing:swing||[0,0,0],a:0,w:0,t:0,now:[0,0,0]}
}
// Своя копия только нужных точек.
function slim(g){const o=new T.BufferGeometry(),ix=g.index;if(!ix){for(const [n,a] of Object.entries(g.attributes))o.setAttribute(n,a.clone());return o}
 const map=new Map(),ids=[],F=new Array(ix.count);for(let q=0;q<ix.count;q++){const v=ix.array[q];let u=map.get(v);if(u===undefined){u=ids.length;map.set(v,u);ids.push(v)}F[q]=u}
 for(const [n,a] of Object.entries(g.attributes)){const w=a.itemSize,A=new Float32Array(ids.length*w);for(let i=0;i<ids.length;i++)for(let e=0;e<w;e++)A[i*w+e]=a.array[ids[i]*w+e];o.setAttribute(n,new T.BufferAttribute(A,w))}o.setIndex(F);return o}
// Деталь отлетела. Сначала она отгибается и тянется за креплениями, потом они рвутся.
function lose(id,h,quiet){
 if(D.lost.has(id))return false;const o=hang(id,[0,.6,0]);if(!o)return false;D.lost.add(id);delete D.hung[id];for(const s of SHEETS[id]||[])dents().gone?.add(s);
 if(quiet){o.g.removeFromParent();return true}
 const name=kindOf(id),q=LOOSE[name],ends=(spec().ties[id]||[]).map(p=>V(...p)),hp=h?V(...h.p):null,rnd=Math.random,least=Math.min;
 // Скорость машины до удара: оторванное летит дальше по ходу. В проверке машина стоит, тогда её скорость — из удара.
 const u=car.v.clone(),dir=h?V(...h.dir).transformDirection(auto.body.matrixWorld):null;if(h&&h.kind!=='car'&&h.kind!=='ground'&&h.kind!=='snow'&&u.length()<h.speed*.5)u.copy(dir).multiplyScalar(-h.speed);
 const carry={mirror:.75,plate:.3,grille:.3,bumper:.4,wing:.5,hood:.45}[name]??.55;
 later(h?.97:0,()=>soon.push(()=>{
  auto.root.updateMatrixWorld(true);const v=car.v.clone().lerp(u,h?carry*(.75+.5*rnd()):.95),b=drop(o.g,name,v,V());if(!b)return;
  const M=auto.body.matrixWorld,right=V(1,0,0).transformDirection(M),c=b.g.position.clone().applyMatrix4(car.inv.copy(M).invert()),side=Math.abs(c.x)>.25?Math.sign(c.x):hp&&Math.abs(hp.x)>.12?-Math.sign(hp.x):rnd()<.5?-1:1;
  b.ties=ends.map((p,i)=>({car:p,far:hp?p.distanceTo(hp):1+i,pt:p.clone().applyMatrix4(M).sub(b.g.position).applyQuaternion(b.g.quaternion.clone().invert()),F:q.F*(.8+.5*rnd()),hold:q.hold*(.7+.7*rnd()),life:q.life[0]+(q.life[1]-q.life[0])*rnd()})).sort((a,z)=>a.far-z.far);
  // Ближнее к удару крепление уже почти сорвано, дальнее держит.
  if(h&&b.ties.length>1){b.ties[0].life*=.3;b.ties[0].hold*=.3}if(!h)for(const t of b.ties)t.life*=2.2;
  // Металл выгнуло наружу у ближнего крепления: отсюда и толчок.
  const S=h?h.speed:3,at=b.ties[0]?.pt.clone().applyQuaternion(b.g.quaternion)||V((rnd()-.5)*.2,.05,(rnd()-.5)*.2),out=V();
  if(name==='bumper')out.copy(dir||right).multiplyScalar(dir?-least(S*.16,3):0).addScaledVector(right,side*least(.6+S*.07,2)).add(V(0,-.3+.8*rnd(),0));
  else if(name==='hood'||name==='lid'){out.set(0,least(1+S*.1,3.4),0);at.copy(V(0,0,name==='hood'?-.5:.4).transformDirection(M).multiplyScalar(.5))}
  else if(name==='wing'||name==='door'||name==='sill')out.copy(right).multiplyScalar(side*least(1+S*.12,3.2)).add(V(0,.3*rnd(),0));
  else{out.copy(right).multiplyScalar(side*least(.5+S*.09,2.2)*(.4+.8*rnd())).add(V(0,.4+rnd()*least(S*.07,1.2),0));b.w.set(rnd()-.5,rnd()-.5,rnd()-.5).multiplyScalar(least(S,14)*.9)}
  const j=out.length();if(j>.01){out.divideScalar(j);kick(b,at,out,j/heavy(b,at,out))}
  // Оторвалась совсем: своя копия точек, а сетка кузова возвращается хозяину.
  b.free=()=>{for(const m of [...o.inner.children]){if(!m.isMesh)continue;const n=new T.Mesh(slim(m.geometry),m.material);n.position.copy(m.position);n.quaternion.copy(m.quaternion);n.scale.copy(m.scale);n.castShadow=true;n.frustumCulled=false;o.inner.add(n);m.removeFromParent()}say(name,Math.max(2,S*.7/(1+3*b.t)),b.g.position)};
  if(!b.ties.length){b.ties=null;const f=b.free;b.free=null;later(1,f)}
 }));return true
}
const middle=list=>{const c=[0,0,0];let n=0;for(const m of list){const P=m.geometry.attributes.position.array,ix=m.geometry.index,N=ix?ix.count:P.length/3;for(let q=0;q<N;q+=7){const i=(ix?ix.getX(q):q)*3;c[0]+=P[i];c[1]+=P[i+1];c[2]+=P[i+2];n++}}return c.map(v=>v/(n||1))};
// Стекло рассыпалось: сетка пропадает, крошка летит.
function smash(id,h,quiet){
 if(D.broken.has(id))return;const list=carve(D,id);if(!list.length)return;D.broken.add(id);later(id[0]==='g'?.45:.12,()=>smashNow(id,h,quiet,list))}
function smashNow(id,h,quiet,list){const c=middle(list);for(const m of list){take(m);m.removeFromParent()}if(quiet)return;
 const v=V(...h.dir).transformDirection(auto.body.matrixWorld).multiplyScalar(id[0]==='g'?h.speed*.12:-h.speed*.25);say(id[0]==='g'?'glass':'lamp',h.speed,V(...c).applyMatrix4(auto.body.matrixWorld));
 if(id==='gB')burst('glass',c,150,v,.5,1.5,[1.1,.25,.45]);else if(id[0]==='g')burst('glass',c,110,v,.32,1.4,[.15,.45,1.3]);else burst(id.startsWith('cap')?'clear':'red',c,60,v,.16,2.4,[1.2,.5,.5]);if(id.startsWith('cap'))burst('amber',c,14,v,.16,2.2)
}
let bowlMat=null;
function breakLamp(s,front,h,quiet){
 if(front){smash('cap'+s,h,quiet);for(const m of carve(D,'bowl'+s)){m.userData.mat??=m.material;m.material=bowlMat??=new T.MeshStandardMaterial({color:0x2b2e33,roughness:.5,metalness:.45,envMap:ibl,envMapIntensity:.45,side:T.DoubleSide})}
  // Одна фара всегда хоть немного светит: последняя целая только тускнеет.
  const other=s==='L'?'R':'L';D.lamp[s]=D.lamp[other]<=.3?.3:0;if(D.lamp[s])D.lamp[other]=Math.min(D.lamp[other],0);for(const m of carve(D,'lens'+s)){m.userData.mat??=m.material;m.material=new T.MeshBasicMaterial({color:0x24272a})}
 }else{const id='tail'+s;if(D.broken.has(id))return;D.broken.add(id);const list=carve(D,id);
  for(const m of list){m.userData.mat??=m.material;m.material=new T.MeshStandardMaterial({color:0x4a0a0e,roughness:.35,metalness:.05,envMap:ibl,envMapIntensity:.7,side:T.DoubleSide});const g=m.geometry,ix=g.index,R=g.attributes.rest.array,left=[];for(let q=0;q<ix.count;q+=3){const a=ix.getX(q)*3;if(noise(R[a]*11,R[a+1]*11,R[a+2]*11,5)>-.02)left.push(ix.getX(q),ix.getX(q+1),ix.getX(q+2))}const o=new T.BufferGeometry();for(const [n,a] of Object.entries(g.attributes))o.setAttribute(n,a);o.setIndex(left);o.boundingSphere=g.boundingSphere;m.userData.full??=g;m.geometry=o}
  if(!quiet&&list.length)burst('red',middle(list),70,V(...h.dir).transformDirection(auto.body.matrixWorld).multiplyScalar(-h.speed*.2),.2,2.2,[1.2,.4,.4])}
}
// Из салона видно тот же мятый капот, а без капота — мотор и чашки. Сетки общие с кузовом, рисуются в сцене салона.
let bonnet=null;
function cabinHood(){
 const on=(D.zones.front||0)>0,h=D.hung.hood,gone=D.lost.has('hood');if(!on&&!bonnet)return;
 if(bonnet&&(!on||bonnet.gone!==gone||bonnet.owner!==D.sets.get(D.variant))){bonnet.g.removeFromParent();for(const n of [nose05,nose911])for(const m of n.children)m.visible=true;bonnet=null}
 if(!on)return;
 if(!bonnet){const g=new T.Group(),f=spec().pin.hood.slice(1);cockpitBonnet.add(g);bonnet={g,gone,owner:D.sets.get(D.variant)};
  const add=m=>{const q=new T.Mesh(m.geometry,m.material);q.frustumCulled=false;q.position.set(0,-f[0],-f[1]);g.add(q);return q};
  if(gone)for(const m of D.meshes){const p=m.userData.panel;if(p===-1&&m.userData.tail?.mode==='field'||(p===1||p===2)&&!D.lost.has(m.userData.piece))add(m)}else for(const m of carve(D,'hood'))add(m)}
 for(const n of [nose05,nose911])for(const m of n.children)m.visible=false;if(h&&!gone)bonnet.g.rotation.copy(h.g.rotation)
}
// Паутина на лобовом. x, y — в осях стекла (см. шейдер).
function crack(x,y,r,haze){later(.4,()=>crackNow(x,y,r,haze))}
function crackNow(x,y,r,haze){
 // Там уже такая же паутина: ни вид, ни звук не меняются.
 if(crackU.a.value.some(v=>v.z>r-.08&&v.w>haze-.1&&Math.hypot(v.x-x,v.y-y)<.25))return;
 say('windshield',flow.v,V(x,1.15,-.75).applyMatrix4(auto.body.matrixWorld));const v=crackU.a.value[D.cracks%3];v.set(x,y,r,haze);D.cracks++;insideGlass().visible=true}
// Касание, снег и грязь на краске вокруг места удара.
function scars(h,D0,lvl,f){
 const p=h.p,d=h.dir,narrow=h.kind==='tree'||h.kind==='post',r=narrow?(h.r||.2)*1.15:h.kind==='snow'||h.kind==='ground'?Math.abs(d[1])<.6?Math.max(1.3,h.r):Math.max(.5,h.r):Math.min(h.r||.8,1.1),ax=Math.hypot(d[0],d[2])>.3?[-d[2],0,d[0]]:[1,0,0],flat=h.kind==='ground'||h.kind==='snow';
 const hurt=f?.dirty&&D.variant==='code'&&h.kind!=='snow'&&h.kind!=='ground'?new Set([...f.dirty].map(k=>code.S.b.f.parts[k].name)):null;
 for(const m of D.meshes){const a=m.geometry.attributes.scar;if(!a||m.userData.cut||hurt&&m.userData.part&&!hurt.has(m.userData.part))continue;const R=m.geometry.attributes.rest.array,A=a.array;let any=false;
  for(let i=0;i<R.length;i+=3){const x=R[i]-p[0],y=R[i+1]-p[1],z=R[i+2]-p[2],s=x*d[0]+y*d[1]+z*d[2];if(s>.5||s<-.5)continue;const l=flat?Math.hypot(x,y,z)-Math.max(0,s):Math.abs(x*ax[0]+z*ax[2]);if(l>r*1.5)continue;
   const e=1-step(r*.75,r*1.5,l),deep=1-step(.05,.16+D0*.5,s);const c=e*deep;if(c<.02)continue;any=true;
   A[i]=Math.min(1,A[i]+c*(narrow?.95:.7)*(lvl?1:.75));if(h.kind==='snow'||h.kind==='ground')A[i+1]=Math.min(1,A[i+1]+c*.95);else A[i+1]=Math.min(1,A[i+1]+c*.28);if(h.kind==='tree')A[i+2]=Math.min(1,A[i+2]+c*.75)}
  if(any)a.needsUpdate=true}
}
// Продавленная крыша или дверь теснит водителя: он сползает ниже и пригибается внутрь салона.
function squeeze(){
 const o=auto.driver;if(!o||!code.S||D.variant!=='code')return;const p=o.position,X=code.S.X,R=code.S.b.f.R,k=Math.sign(p.x)||1;let low=0,side=0;
 for(let i=0;i<R.length;i+=3){if(Math.abs(R[i+2]-p.z)>.24)continue;if(R[i+1]>1.2){if(Math.abs(R[i]-p.x)<.24)low=Math.max(low,R[i+1]-X[i+1])}else if(R[i]*k>.6&&R[i+1]>.6&&R[i+1]<1)side=Math.max(side,(R[i]-X[i])*k)}
 low=cl(low-.02,0,.4);const sit=Math.min(low,.1);D.duck={k,side:cl(side-.1,0,.16),sit,a:Math.acos(1-Math.min(.25,low-sit)/.8)}
}
let bent=false;
{const old=actor13,o=new T.Vector3(),q=new T.Quaternion();actor13=dt=>{old(dt);const g=D.auto===auto&&D.duck;if(!g||walking||!man13.visible||man13.parent!==scene){if(bent){body13.rotation.z=0;bent=false}return}
 // Поворот вокруг таза, а не вокруг ступней.
 const e=body13.rotation,b=body13.position,l=man13.scale.x;o.set(-b.x,.72-b.y,-b.z).applyQuaternion(q.setFromEuler(e).invert());e.set(e.x-g.a*.55,0,g.a*.8*g.k);bent=true;o.applyEuler(e).add(b);auto.body.getWorldQuaternion(q);man13.position.add(o.set(-o.x*l-g.k*g.side,(.72-o.y)*l-g.sit,-o.z*l).applyQuaternion(q))}}
function apply(h,quiet){
 const v=h.speed*(onRoof(h)?1.2:1),step0=STEP.filter(q=>v>=q).length,d=h.dir,p=h.p,side=p[0]<0?'L':'R',lost=[];
 const zone=Math.abs(d[1])>.6?(p[1]>.8||d[1]<0?'roof':'floor'):Math.abs(d[2])>Math.abs(d[0])?(d[2]>0?'front':'rear'):d[0]>0?'left':'right';
 let was=D.zones[zone]||0,lvl=was;if(step0>was)lvl=step0;else if(step0===was&&step0>0&&(step0>1||was<2))lvl=Math.min(4,was+1);
 const gone=id=>{if(lose(id,h,quiet)&&RU[id])lost.push(RU[id])},rnd=hash(h.seed*5.7+1),d0=dents();D.zones[zone]=lvl;d0.show?.(true);
 if(step0>0&&!quiet)flow.v=h.speed;if(step0>0&&!quiet)crush(h.time||cl(2.3*depth(h)/Math.max(3,v)+.03,.06,.12),h);
 const f=step0>0?d0.hit(h):null;if(f&&flow.see&&!quiet){flow.see.D=Math.max(.05,f.D);flow.see.s0=f.s0||0}
 const deep=step0>0?f?.D??depth(h):0;sync();scars(h,deep,step0,f);if(step0>1)squeeze();
 if(!step0)return{zone,step:0,lost,depth:0};
 if(zone==='front'||zone==='rear'){car.dip[zone]=Math.min(.6,Math.max(car.dip[zone],f?.D??deep));car.dip.x=h.p[0];car.dip.r=h.r||.3}later(1,()=>{car.hull.ok=false});
 const pin=spec().pin,side1=(a,k)=>[a[0]*k,a[1],a[2]],mid=Math.abs(p[0])<.32,free=mid?(rnd<.5?-1:1):Math.sign(p[0]),near=s=>mid&&lvl>2||side===s;
 const chipsAt=(k,n)=>{if(!quiet)burst(k,p,n,V(...d).transformDirection(auto.body.matrixWorld).multiplyScalar(-v*.3),.3,2.6)};
 if(zone==='front'){
  chipsAt('paint',10*lvl);if(lvl>1)chipsAt('black',14*lvl);
  if(lvl>1){for(const s of ['L','R'])if(near(s)||lvl>3)breakLamp(s,true,h,quiet);gone('plateF');if(lvl===2)hang('bumperF',side1(pin.bumperF,-free),[0,.06*free,-.155*free],[0,0,.02])}
  hang('hood',pin.hood,[[0,.012,.05,.085,.12][lvl],0,0],[.03,0,0]);
  if(lvl>2){gone('bumperF');gone('grille');steam.k=lvl>3?1:.55;
   // Слабее — трещины от нижнего края, в аварии — паутина со стороны пассажира, чтобы водителю было видно дорогу.
   if(lvl>3)crack(p[0]*.35-(Math.sign(auto.driver?.position.x)||1)*.32,.2,.8,.5);else crack(p[0]*.5,.02,.72,.12)}
  if(was>3||lvl>3&&v>27)gone('hood');if(lvl>3&&Math.abs(p[0])>.45)gone(side==='L'?'wingL':'wingR');
  if(lvl>3&&!mid)smash('gF'+side,h,quiet)
 }else if(zone==='rear'){
  chipsAt('paint',9*lvl);if(lvl>1)chipsAt('black',10*lvl);
  if(lvl>1){for(const s of ['L','R'])if(near(s)||lvl>2)breakLamp(s,false,h,quiet);gone('plateR');if(lvl===2)hang('bumperR',side1(pin.bumperR,-free),[0,-.06*free,-.14*free],[0,0,.02])}
  hang('lid',pin.lid,[[0,-.01,-.07,-.42,-.75][lvl],0,0],[.04,0,0]);
  if(lvl>2){gone('bumperR');gone('spoiler');smash('gB',h,quiet)}if(was>3||lvl>3&&v>27)gone('lid')
 }else if(zone==='left'||zone==='right'){
  const s=zone==='left'?'L':'R',z=p[2],at=z<spec().cut.doors?'F':'R';chipsAt('paint',8*lvl);
  if(lvl===1&&z<-.1)hang('mirror'+s,side1(pin.mirror,s==='L'?-1:1),[0,s==='L'?.7:-.7,0]);if(lvl>1){if(z<.4)gone('mirror'+s);if(z>-1&&z<1.3)smash('g'+at+s,h,quiet)}
  if(lvl>2){smash('gF'+s,h,quiet);smash('gR'+s,h,quiet);gone('sill'+s);if(z<-1.5)breakLamp(s,true,h,quiet);if(z>1.9)breakLamp(s,false,h,quiet)}
  if(lvl>3){crack((s==='L'?-.6:.6),.3,.5,.35);if(z<-.95)gone('wing'+s);else if(z<1.2&&(was>3||rnd<.12))gone('door'+at+s)}
 }else if(zone==='roof'){
  if(!quiet)chipsAt('paint',10);const s=p[0]<0?'L':'R';gone('mirror'+s);
  if(lvl>1){crack(p[0]*.8,.42,.55,.5);smash('gF'+s,h,quiet);smash('gR'+s,h,quiet)}if(lvl>2){gone('spoiler');gone('mirror'+(s==='L'?'R':'L'));smash('gB',h,quiet);smash(s==='L'?'gFR':'gFL',h,quiet)}
  // Кувырок срывает то, что уже болталось.
  for(const id of ['bumperF','bumperR','hood','lid'])if(D.hung[id]&&lvl>2&&(D.zones[id==='bumperF'||id==='hood'?'front':'rear']||0)>1)gone(id)
 }
 // Колесо у места удара уходит вместе с кузовом и заваливается.
 if(lvl>2&&f&&auto.wheels)for(const t of auto.wheels){const q=t.mount.position,c=[q.x,.45,q.z],u=f.at?f.at(...c,O):0;if(u<=.05&&Math.hypot(p[0]-c[0],p[2]-c[2])>.8)continue;if(!D.wheels.some(w=>w.t===t))D.wheels.push({t,p:t.mount.position.clone(),z:t.mount.rotation.z});const m=Math.min(.08,deep*Math.max(.12,u)*.5),w=D.wheels.find(w=>w.t===t),r=t.mount.rotation;w.b??=[w.p.x,w.p.z,w.z];w.b=[w.b[0]+d[0]*m,w.b[1]+d[2]*m,w.b[2]+(c[0]<0?1:-1)*.05*(lvl-2)];if(quiet)[q.x,q.z,r.z]=w.b;else w.a??=[q.x,q.z,r.z]}
 return{zone,step:step0,lost,depth:f?.D??deep,met:f?.met||[]}
}
const look=window.crashLook={
 get variant(){return D.variant},
 hit(h){
  h={dir:[0,0,1],kind:'wall',speed:8,...h};const l=Math.hypot(...h.dir)||1;h.dir=[...h.dir].map(v=>v/l);h.p=[...h.p];h.r??=h.kind==='tree'||h.kind==='post'?.2:.8;// Рисунок складок зависит от точки, угла, силы и номера удара: тот же удар повторится, другой — нет.
  h.seed=1+D.hits.length+60*hash(h.p[0]*3.17+h.p[1]*5.71+h.p[2]*7.93+h.dir[0]*11.3+h.dir[2]*13.7+h.speed*.619);
  if(!ensure())return{zone:'front',step:0,lost:[]};D.hits.push(h);const r=apply(h,false);D.last=r;return r
 },
 setVariant(name){
  if(!window.crashDents[name])return false;const old=dents(),list=D.hits;clean(true);clearJunk();old.reset?.();if(old.gone)old.gone.clear();D.variant=name;if(!ensure())return false;dents().gone?.clear();for(const h of list)apply(h,true);return true
 },
 reset(){for(let i=0;i<4;i++)if(D.off?.[i])look.spare(i,false);clean(true);clearJunk();D.hits=[];for(const n of D.ready||[]){const d=window.crashDents[n];d?.gone?.clear();d?.reset()}sync()},
 // Колесо отлетает, на ступице остаётся тормозной диск.
 wheelOff(i,vel){
  const t=auto.wheels[i];if(!t||D.off?.[i]==='off')return;D.off??={};look.spare(i,false);D.off[i]='off';auto.root.updateMatrixWorld(true);
  const w=new T.Group();t.wheel.updateMatrixWorld(true);t.wheel.matrixWorld.decompose(w.position,w.quaternion,w.scale);scene.add(w);for(const c of t.wheel.children)w.add(c.clone());
  const v=vel?V(vel.x??vel[0]??0,vel.y??vel[1]??0,vel.z??vel[2]??0):V(-Math.sin(state.yaw)*6,2,-Math.cos(state.yaw)*6);const R=t.radius33||.32,ax=V(1,0,0).applyQuaternion(w.quaternion),run=V(v.x,0,v.z),roll=run.clone().cross(V(0,-1,0)).divideScalar(R),b=drop(w,'wheel',v,ax.multiplyScalar(roll.dot(ax)).add(V((Math.random()-.5)*1.2,(Math.random()-.5)*1.6,(Math.random()-.5)*1.2)),{R,half:.095});t.wheel.visible=false;hub(t);say('wheel',Math.max(3,v.length()),w.getWorldPosition(V()))
 },
 spare(i,on=true){
  const t=auto.wheels[i];if(!t)return;D.off??={};if(t.hub){t.hub.removeFromParent();t.hub=null}if(t.spare){t.spare.removeFromParent();t.spare=null}t.mount.traverse(c=>{if(c.name==='disc')c.visible=true});for(const c of t.wheel.children)c.visible=true;t.wheel.visible=true;
  if(!on){D.off[i]=null;return}D.off[i]='spare';for(const c of t.wheel.children)c.visible=false;t.mount.traverse(c=>{if(c.name==='disc')c.visible=false});t.wheel.add(t.spare=donut(t))
 },
 frame(dt){
  dt=Math.min(dt,.05);if(!(dt>0))dt=0;if(!code.redraw())runSoon();
  press(dt);follow(dt);moveAll(dt);moveChips(dt);moveDust(dt);moveSteam(dt);speak();if(D.auto!==auto)return;
  const s=Math.abs(state.v||0);
  for(const [id,h] of Object.entries(D.hung)){h.t+=dt;
   // Маятник: машина трясётся — деталь болтается.
   h.w+=(-h.a*90-h.w*5+(Math.random()-.5)*s*26)*dt;h.a+=h.w*dt;h.a=cl(h.a,-2,2);for(let e=0;e<3;e++)h.now[e]+=(h.base[e]-h.now[e])*(1-Math.exp(-dt*14));h.g.rotation.set(h.now[0]+h.a*h.swing[0],h.now[1]+h.a*h.swing[1],h.now[2]+h.a*h.swing[2]);
   if(s>9&&(id==='bumperF'||id==='bumperR'||id==='hood'&&(D.zones.front||0)>3||id==='lid'&&(D.zones.rear||0)>3)){h.gone=(h.gone??10+hash(D.hits.length+id.length)*10)-dt;if(h.gone<0&&lose(id,null,false))D.fell=RU[id]}}
  // Фары: разбитая не светит, последняя светит тускло.
  if(D.hits.length&&auto.halos){const A=auto.halos;for(const [k,e] of [['L',0],['R',1]]){if(A[e])A[e].scale.setScalar(D.lamp[k]===1?.6:D.lamp[k]?.42:.0001);if(D.lamp[k]>0&&D.lamp[k]<1)for(const m of D.meshes)if(m.userData.piece==='lens'+k&&m.userData.mat)m.material.color.copy(auto.lens.color).multiplyScalar(.7)}
   const p=(D.lamp.L+D.lamp.R)/2;if(p<1&&auto.effects){D.head??=auto.effects.head.clone();auto.effects.head.copy(D.head).multiplyScalar(Math.max(.2,p))}}
  if(code.paint&&code.auto===auto)code.paint.color.copy(auto.paint.color);
  if(inGlass&&inGlass.visible){inGlass.material.uniforms.eyeX.value=auto.driver?Math.sign(auto.driver.position.x)*.4:.4;inGlass.material.uniforms.light.value=.25+.75*(typeof day12==='undefined'?1:day12.value)}
  cabinHood();
  if(code.root){code.paint.userData.modelM.value.copy(auto.body.matrixWorld)}
 },
 // Удар снизу или вручную: деталь можно сорвать и из панели.
 lose(id){return ensure()&&(dents().show?.(true),sync(),lose(id,{dir:[0,0,1],speed:9}))},
 // Для проверок: живые обломки и профиль кузова.
 parts:()=>junk,inside:(p,n)=>(car.hull.ok||mould(car),inside(car,p,n)),
 state(){const z=Object.entries(D.zones).map(([k,v])=>ZONE[k]+' '+v);return{variant:D.variant,hits:D.hits.length,zones:{...D.zones},hung:Object.keys(D.hung).filter(k=>Math.abs(D.hung[k].base[0])+Math.abs(D.hung[k].base[1])+Math.abs(D.hung[k].base[2])>.04).map(k=>RU[k]||k),lost:[...D.lost].map(k=>RU[k]||k),lamps:{...D.lamp},junk:junk.length,text:(z.join(', ')||'цела')+(D.lost.size?' · нет: '+[...D.lost].map(k=>RU[k]||k).join(', '):'')}}
};
// Ступица, шпильки и суппорт. Сам диск у Mark II в модели есть.
function hub(t){
 const g=t.hub=new T.Group(),s=Math.sign(t.mount.position.x)||1,std=(c,r,m)=>new T.MeshStandardMaterial({color:c,roughness:r,metalness:m,envMap:ibl,envMapIntensity:.8}),iron=std(0x5b5f64,.55,.75),disc=std(0x9aa0a5,.34,.85),dark=std(0x2a2422,.8,.3);
 const cyl=(m,r,h,x,y=0,z=0,n=28)=>{const q=new T.Mesh(new T.CylinderGeometry(r,r,h,n),m);q.rotation.z=Math.PI/2;q.position.set(x*s,y,z);q.castShadow=true;g.add(q)};
 cyl(disc,.142,.022,.0);cyl(iron,.078,.045,.022);cyl(iron,.034,.05,.05);for(let i=0;i<5;i++){const a=i*1.2566;cyl(iron,.006,.04,.06,Math.cos(a)*.057,Math.sin(a)*.057,8)}
 const c=new T.Mesh(new T.BoxGeometry(.075,.13,.07),dark);c.position.set(.004*s,.05,.125*-t.a);c.rotation.x=.38*t.a;g.add(c);cyl(dark,.045,.12,-.09);t.mount.add(g)
}
// Докатка: узкая шина на чёрном штампованном диске.
function donut(t){
 const g=new T.Group(),s=Math.sign(t.mount.position.x)||1,std=(c,r,m)=>new T.MeshStandardMaterial({color:c,roughness:r,metalness:m,envMap:ibl,envMapIntensity:.6,side:T.DoubleSide}),R=(t.radius33||.32)*.965,k=1/(t.mount.scale.y||1);
 const lathe=(m,pts)=>{const q=new T.Mesh(new T.LatheGeometry(pts.map(p=>new T.Vector2(p[0],p[1]*s)),40),m);q.rotation.z=-Math.PI/2;q.castShadow=true;g.add(q)};
 lathe(std(0x15161a,.9,0),[[.205,-.052],[.235,-.062],[R-.03,-.058],[R-.004,-.042],[R,0],[R-.004,.042],[R-.03,.058],[.235,.062],[.205,.052]]);
 const rim=std(0x0f1012,.5,.35);lathe(rim,[[.2,-.05],[.186,-.02],[.186,.03],[.206,.054],[.198,.056],[.176,.034],[.15,.02],[.118,.036],[.075,.03],[.062,.018],[.001,.018]]);
 for(let i=0;i<12;i++){const a=i*Math.PI/6,q=new T.Mesh(new T.CircleGeometry(.0125,12),new T.MeshBasicMaterial({color:0x030304,side:T.DoubleSide}));q.position.set((.0335)*s,Math.cos(a)*.135,Math.sin(a)*.135);q.rotation.y=Math.PI/2;g.add(q)}
 for(let i=0;i<5;i++){const a=i*1.2566,q=new T.Mesh(new T.CylinderGeometry(.0105,.0105,.022,6),std(0x9da3a8,.35,.8));q.rotation.z=Math.PI/2;q.position.set(.03*s,Math.cos(a)*.057,Math.sin(a)*.057);g.add(q)}
 const tag=new T.Mesh(new T.PlaneGeometry(.075,.034),new T.MeshBasicMaterial({map:tex(256,116,(c,w,h)=>{c.fillStyle='#f2c81c';c.fillRect(0,0,w,h);c.fillStyle='#111';c.textAlign='center';c.textBaseline='middle';c.font='bold 74px Arial';c.fillText('60 км/ч',w/2,h/2+4,w-14)})}));tag.position.set(.0385*s,.098,0);tag.rotation.y=s*Math.PI/2;g.add(tag);
 g.scale.setScalar(k);return g
}
// Готовим всё заранее: сетки, шейдеры и отправку на видеокарту.
function warm(){
 if(D.hits.length||!ensure()||dents()!==code)return;
 // Полный прогон: четыре настоящих удара со всеми отрывами и осколками, и каждый нарисован той же цепочкой, что и игра.
 // Так первый удар игрока не ждёт ни сборки шейдеров, ни разгона расчёта, ни отправки сеток в видеокарту.
 const seen=auto.root.visible,p=cam.position.clone(),q=cam.quaternion.clone(),at=sky.position.clone(),fov=cam.fov,o=V();auto.root.visible=true;auto.root.updateMatrixWorld(true);
 const draw=(x,y,z)=>{cam.position.set(x,y,z).applyMatrix4(auto.root.matrixWorld);cam.lookAt(o.set(0,.6,z*.3).applyMatrix4(auto.root.matrixWorld));cam.fov=50;cam.updateProjectionMatrix();cam.updateMatrixWorld();post.render(scene,cam)};
 const T4=[[{p:[.25,.5,-2.2],dir:[.03,.01,1],speed:18.3,kind:'tree',r:.2},-3,2.4,-5],[{p:[-.87,.6,-.25],dir:[1,.02,.05],speed:13.1,kind:'tree',r:.2},-5,1.6,.2],[{p:[.2,.5,2.48],dir:[.02,.01,-1],speed:20.2,kind:'wall',r:.9},3,2.2,6],[{p:[-.5,1.3,-.1],dir:[.02,-1,.01],speed:9.1,kind:'snow',r:.45},4,2.6,-2]];
 try{for(let i=0;i<4;i++){for(const [h,x,y,z] of T4){look.hit(h);if(!i)draw(x,y,z);for(let e=0;e<9;e++){code.redraw();runSoon(1e4);look.frame(1/60)}if(!i)draw(x,y,z)}look.reset()}}catch(e){console.error('Прогрев аварии: '+e.message);look.reset()}
 auto.root.visible=seen;cam.position.copy(p);cam.quaternion.copy(q);cam.fov=fov;cam.updateProjectionMatrix();cam.updateMatrixWorld();sky.position.copy(at);if(framesShown)post.render(scene,cam)
}
// Меню пересобирает машину часто, поэтому готовимся чуть позже. Удар раньше срока подготовит всё сам.
{const old=rebuild;let wait=0;rebuild=(...a)=>{if(D.auto===auto){clean(true);clearJunk();D.off=null;D.hits=[]}const r=old(...a);clearTimeout(wait);wait=setTimeout(warm,250);return r}}
warm();
})();

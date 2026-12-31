// ПРОТОТИП АВАРИИ, потом выбросить. Физика удара и кувырка, сцена, R и докатка, панель.
// Верхняя половина (crashBody) не знает ни игры, ни three.js: её можно гонять в Node.js. Нижняя подключает её к игре.
// Оси как в игре: +X вправо, +Y вверх, −Z вперёд. Поза: p — центр масс, q — поворот, v и w — мировые скорости.
'use strict';
const crashBody=(()=>{
// Новый вес. yF — высота лонжеронов, м; sink — на сколько борт уходит в снег, м; g и g2 — во сколько весов машины снег держит борт: рыхлый и уплотнённый;
// mu и md — трение колеса боком на снегу и прибавка в глубоком; ms — прибавка трения на метр осадки борта; w1 — гашение вращения в скольжении.
const K={yF:.32,sink:.09,g:9,g2:40,mu:.44,md:.58,ms:2,w1:1};
const G=9.81,DT=1/120,clamp=(x,a,b)=>x<a?a:x>b?b:x,hyp=Math.hypot;
// Подвеска: ход вниз и вверх от стоячего положения, м. Жёсткость из веса: на полном отбое пружина не давит.
const DROOP=.075,BUMP=.075;
const mat=(q,M=[])=>{const [x,y,z,w]=q;M[0]=1-2*(y*y+z*z);M[1]=2*(x*y-w*z);M[2]=2*(x*z+w*y);M[3]=2*(x*y+w*z);M[4]=1-2*(x*x+z*z);M[5]=2*(y*z-w*x);M[6]=2*(x*z-w*y);M[7]=2*(y*z+w*x);M[8]=1-2*(x*x+y*y);return M};
const mul=(M,a)=>[M[0]*a[0]+M[1]*a[1]+M[2]*a[2],M[3]*a[0]+M[4]*a[1]+M[5]*a[2],M[6]*a[0]+M[7]*a[1]+M[8]*a[2]];
const tmul=(M,a)=>[M[0]*a[0]+M[3]*a[1]+M[6]*a[2],M[1]*a[0]+M[4]*a[1]+M[7]*a[2],M[2]*a[0]+M[5]*a[1]+M[8]*a[2]];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const unit=a=>{const l=1/(hyp(a[0],a[1],a[2])||1);return[a[0]*l,a[1]*l,a[2]*l]};
const iw=(M,B,a)=>{const b=tmul(M,a);return mul(M,[b[0]/B.I[0],b[1]/B.I[1],b[2]/B.I[2]])};
const quat=(yaw,pitch=0,roll=0)=>{ // порядок YXZ
 const a=yaw/2,b=pitch/2,c=roll/2,cy=Math.cos(a),sy=Math.sin(a),cx=Math.cos(b),sx=Math.sin(b),cz=Math.cos(c),sz=Math.sin(c);
 return[sx*cy*cz+cx*sy*sz,cx*sy*cz-sx*cy*sz,cx*cy*sz-sx*sy*cz,cx*cy*cz+sx*sy*sz]};
function turn(q,a){ // q ← exp(a)·q
 const l=hyp(a[0],a[1],a[2]),s=l>1e-9?Math.sin(l/2)/l:.5,x=a[0]*s,y=a[1]*s,z=a[2]*s,w=Math.cos(l/2),[X,Y,Z,W]=q;
 const n=[w*X+x*W+y*Z-z*Y,w*Y-x*Z+y*W+z*X,w*Z+x*Y-y*X+z*W,w*W-x*X-y*Y-z*Z],k=1/hyp(n[0],n[1],n[2],n[3]);return[n[0]*k,n[1]*k,n[2]*k,n[3]*k]}

// Кузов из вершин модели. V — [[x,y,z]…] в осях кузова, c — строка carPhysics.CARS, w — {track,axle,R}.
// heavy — «вес новый»: мягче подвеска, смятие и касания занимают время. Прежний счёт оставлен для сравнения.
function body(V,c,w,heavy){
 const dirs=[];for(const x of [-1,1])for(const z of [-1,-.35,.35,1])for(const y of [-.8,.15,.9,2.2])dirs.push([x,y,z]);dirs.push([0,.3,-1],[0,.3,1]);
 const lo=[9,9,9],hi=[-9,-9,-9],pick=[];for(const p of V)for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],p[k]);hi[k]=Math.max(hi[k],p[k])}
 for(const d of dirs){let b=-9e9,q;for(const p of V){const s=dot(p,d);if(s>b){b=s;q=p}}if(!pick.some(o=>hyp(o[0]-q[0],o[1]-q[1],o[2]-q[2])<.12))pick.push(q)}
 const h=c.h,m=c.m,W=hi[0]-lo[0],H=hi[1]-lo[1],L=hi[2]-lo[2],wheels=[],points=pick.map(p=>({r:[p[0],p[1]-h,p[2]],mu:.35,w:-1}));
 for(const o of w.at){const [x,z]=o,s=Math.sign(x);wheels.push({r:[x,-h,z],R:w.R});
  // Упор в конце хода подвески, он же бок колеса, когда машина лежит на боку или бьётся о бордюр.
  points.push({r:[x+s*.1,.085-h,z],mu:.6,w:wheels.length-1});points.push({r:[x+s*.1,w.R*1.5-h,z],mu:.5,w:wheels.length-1})}
 const roof=V.filter(p=>p[1]>hi[1]-.12),rz=[Math.min(...roof.map(p=>p[2]))-.25,Math.max(...roof.map(p=>p[2]))+.25];
 // Крен и тангаж — однородный брусок со скидкой, рыскание из drive.js.
 const I=[m*(H*H+L*L)/12*.9,c.k*m*c.L*(1-c.front)*c.L*c.front,m*(H*H+W*W)/12*.95],k=heavy?m/4*(2*Math.PI*1.4)**2:m*G/4/DROOP;
 return{m,h,I,points,wheels,k,heavy,pre:m*G/4/k,droop:heavy?.09:DROOP,bar:heavy?k*.35:0,c:(heavy?.6:.8)*Math.sqrt(k*m/4),reach:hyp(L/2,W/2)+.2,lo,hi,
  boxes:[{c:[0,(lo[1]+.95)/2-h,(lo[2]+hi[2])/2],e:[W/2*.97,(.95-lo[1])/2,L/2]},{c:[0,(.95+hi[1])/2-h,(rz[0]+rz[1])/2],e:[W*.36,(hi[1]-.95)/2,(rz[1]-rz[0])/2]}]}
}
// Глубина смятия от скорости поперёк препятствия, м. Ствол и столб входят глубже стены.
const depth=(v,kind,deep=.48)=>Math.min(kind==='tree'||kind==='post'?deep:.42,.4*(v/19)**1.6*(kind==='tree'||kind==='post'?1.6:1));

// Новая поза. a — {p,q,v,w}; lost — номера оторванных колёс.
// Бордюр и низкий край бьют в колесо и порог, металла там мало.
// Между лонжеронами ствол входит глубже, в лонжерон — мельче: так же, как мнётся металл в look.js.
const give=(v,c,x=.3)=>depth(v,c.o.kind,Math.abs(x)<.3?.58:Math.abs(x)>.5?.41:.48)*(c.o.top<.6||c.w>=0?.35:1);
const pose=a=>({p:[...a.p],q:[...a.q],v:[...a.v],w:[...a.w],t:0,comp:[0,0,0,0],lost:[...(a.lost||[0,0,0,0])],dent:[],marks:[],ev:[],rub:[],calm:0,stand:0,sleep:false,sink:{},jam:0,scr:0,on:''});

// Касания. Земля — точки кузова и пружины колёс, твёрдое — точки кузова против коробок и две коробки кузова против стволов и углов.
function contacts(s,B,W,M,out,soft){
 out.length=0;let id=0;const px=s.p[0],py=s.p[1],pz=s.p[2];
 const near=W.solids,low=py<4;
 for(const p of B.points){
  id++;if(p.w>=0&&s.lost[p.w])continue;
  const r=mul(M,p.r),x=px+r[0],y=py+r[1],z=pz+r[2];
  if(low){const f=p.w>=0?W.wheelH:W.bodyH,h=f(x,z);if(y-h<.5){const n=slope(f,x,z),k=B.heavy&&p.w<0?s.sink[id]||0:0;out.push({r,n,gap:(y-h)*n[1]+k,mu:p.mu+k*K.ms,id,o:null,w:p.w,sink:k})}}
  for(const o of near){
   if(o.r||y>o.top+.12)continue;
   const c=o.c,S=o.s,dx=x-o.x,dz=z-o.z,lx=dx*c-dz*S,lz=dx*S+dz*c,l=s.dent.length?dentOf(s,o,p.r):null;
   if(l){ // смятое место давит на ту же грань, с которой начало, даже если тонкая стена уже пройдена
    const n=l.face,g=n[0]*(dx)+n[2]*(dz)-(Math.abs(n[0]*c-n[2]*S)>.7?o.hw:o.hl);
    if(g>-.9&&g<.4&&ax0(lx,o.hw)&&ax0(lz,o.hl))out.push({r,n,gap:g,mu:.4,id:1e3+id,o,w:p.w});continue
   }
   const ax=Math.abs(lx)-o.hw,az=Math.abs(lz)-o.hl;
   if(ax>.4||az>.4||ax>.02&&az>.02)continue;
   // Сверху на препятствие опираемся, только если пришли сверху.
   const ay=y-o.top,g=ay>-.1&&ax<0&&az<0?ay:Math.max(ax,az);
   if(g>.4)continue;
   const n=g===ay?[0,1,0]:g===ax?[Math.sign(lx)*c,0,-Math.sign(lx)*S]:[Math.sign(lz)*S,0,Math.sign(lz)*c];
   out.push({r,n,gap:g,mu:.4,id:1e3+id,o,w:p.w})
  }
 }
 for(const o of near){
  if((o.x-px)**2+(o.z-pz)**2>(B.reach+.6+(o.r||hyp(o.hw,o.hl)))**2)continue;
  if(o.r){for(let k=0,y=.2+Math.max(0,W.wheelH(o.x,o.z));y<=Math.min(o.top,py+1.7);y+=.3,k++)if(y>py-1.7)ball(s,M,B,o.x,y,o.z,o.r,out,2e3+k,o)}
  else for(const [a,b] of [[-1,-1],[-1,1],[1,-1],[1,1]]){const x=o.x+a*o.hw*o.c+b*o.hl*o.s,z=o.z-a*o.hw*o.s+b*o.hl*o.c;for(let k=0,y=.1;y<=Math.min(o.top,py+1.7);y+=.3,k++)if(y>py-1.7)ball(s,M,B,x,y,z,.02,out,3e3+k,o)}
 }
 // Смятый металл уже пропустил препятствие внутрь на свою глубину.
 for(const c of out)if(c.o){const d=dentAt(s,M,c);if(d){c.gap+=d.a*Math.max(0,dot(tmul(M,c.n),d.n));c.dent=d}}
 return out
}
function slope(f,x,z){const e=.2,a=(f(x-e,z)-f(x+e,z))/(2*e),b=(f(x,z-e)-f(x,z+e))/(2*e),l=1/Math.sqrt(1+a*a+b*b);return[a*l,l,b*l]}
const ax0=(v,h)=>Math.abs(v)<h+.6,dentOf=(s,o,l)=>{for(const d of s.dent)if(d.o===o&&d.face&&hyp(l[0]-d.here[0],l[2]-d.here[2])<.95)return d;return null};
function dentAt(s,M,c){const l=tmul(M,c.r);for(const d of s.dent)if(d.o===c.o&&hyp(l[0]-d.here[0],l[2]-d.here[2])<.95)return d;return null}
function ball(s,M,B,x,y,z,r,out,id,o){
 const l=tmul(M,[x-s.p[0],y-s.p[1],z-s.p[2]]),tall=o.top>2.2;let bn=null,bg=.4,ba;
 for(const b of B.boxes){
  const e=b.e,g=[l[0]-b.c[0],l[1]-b.c[1],l[2]-b.c[2]],q=g.map((v,k)=>clamp(v,-e[k],e[k])),D=hyp(q[0]-g[0],q[1]-g[1],q[2]-g[2]);
  if(D>1e-6){
   const n=mul(M,[(q[0]-g[0])/D,(q[1]-g[1])/D,(q[2]-g[2])/D]);if(tall&&Math.abs(n[1])>.5)continue;
   if(D-r<bg){bg=D-r;bn=n;ba=q.map((v,k)=>v+b.c[k])}
  }else{
   // Препятствие внутри кузова. Высокий ствол выходит только вбок, через ближайшую грань. Смятое место помнит, откуда он вошёл.
   const d=s.dent.find(d=>d.o===o&&hyp(l[0]-d.here[0],l[2]-d.here[2])<.95),dn=d&&mul(M,d.n);let low=9,best=null;
   for(let k=0;k<3;k++){
    const S=g[k]<0?1:-1,N=[M[k]*S,M[k+3]*S,M[k+6]*S],H=tall?hyp(N[0],N[2]):1;if(H<.25)continue;
    const n=tall?[N[0]/H,0,N[2]/H]:N,pen=(e[k]-Math.abs(g[k]))/H,cost=pen*(dn&&dot(n,dn)>.7?.15:1);
    if(cost<low){low=cost;best=[-pen-r,n]}
   }
   if(best&&best[0]<bg){bg=best[0];bn=best[1];ba=[...l]}
  }
 }
 if(bn)out.push({r:mul(M,ba),n:bn,gap:bg,mu:.35,id,o,w:-1})
}
// Как растёт сила, пока сминается металл: сначала бампер и фары, потом лонжероны, в конце мотор упирается в щит. Среднее — 1.
const crush=u=>u<.15?.4+4*u:u<1?1.053:1.053+(u-1)*5;
const buf=[],buf2=[];
// Один шаг 1/120 с. События копятся в s.ev, следы скольжения — в s.rub.
function step(s,B,W){
 const dt=DT,H=B.heavy,late=clamp((s.t-(H?2.2:1.5))/1.4,0,1),DR=B.droop;s.t+=dt;s.rub.length=0;s.scr=0;s.on='';
 if(s.sleep)return;
 let M=mat(s.q);
 // Свободный полёт: момент импульса сохраняется, скорость вращения берётся по средней позе шага.
 const Lb=tmul(M,s.w),L=mul(M,[Lb[0]*B.I[0],Lb[1]*B.I[1],Lb[2]*B.I[2]]),mid=turn(s.q,[s.w[0]*dt/2,s.w[1]*dt/2,s.w[2]*dt/2]),wm=iw(mat(mid),B,L);
 s.v[1]-=G*dt;s.w=iw(M,B,L);
 const cs=contacts(s,B,W,M,buf),im=1/B.m,v=s.v,w=s.w;
 const vel=c=>{const r=c.r;return[v[0]+w[1]*r[2]-w[2]*r[1],v[1]+w[2]*r[0]-w[0]*r[2],v[2]+w[0]*r[1]-w[1]*r[0]]};
 const push=(c,d,j)=>{v[0]+=d[0]*j*im;v[1]+=d[1]*j*im;v[2]+=d[2]*j*im;const a=iw(M,B,cross(c.r,[d[0]*j,d[1]*j,d[2]*j]));w[0]+=a[0];w[1]+=a[1];w[2]+=a[2]};
 const inv=(c,d)=>1/(im+dot(cross(iw(M,B,cross(c.r,d)),c.r),d));
 const up=[M[1],M[4],M[7]],fwd=[M[2],M[5],M[8]],aside=[M[0],M[3],M[6]];let down=0;
 // Колесо сгребает рыхлый снег боком: чем быстрее несёт, тем сильнее держит (плотность 350, сопротивление 1,7).
 const plough=i=>{
  if(s.lost[i])return;
  const r=mul(M,B.wheels[i].r),x=s.p[0]+r[0],y=s.p[1]+r[1],z=s.p[2]+r[2],snow=W.deep(x,z);if(snow<.03)return;
  const d=clamp(W.wheelH(x,z)+snow-y,0,.4);if(d<=0)return;r[1]+=d*.4;
  const c={r},V=dot(vel(c),aside);if(Math.abs(V)<.5)return;
  push(c,aside,-Math.sign(V)*Math.min(300*.62*d*V*V*dt,inv(c,aside)*Math.abs(V)*.5));s.rub.push(x,y+d,z,vel(c)[0],vel(c)[2],Math.abs(V))
 };
 // Колёса на пружинах. Вдоль колесо катится, поперёк держит.
 for(let i=0;i<4;i++){
  plough(i);
  const o=B.wheels[i],off=s.lost[i],q=[o.r[0],o.r[1]+(off?o.R-.155:0),o.r[2]],r=mul(M,q),x=s.p[0]+r[0],y=s.p[1]+r[1],z=s.p[2]+r[2],n=slope(W.wheelH,x,z),g=(y-W.wheelH(x,z))*n[1],a=dot(up,n);
  const u=a>.35?-g/a:-1,was=s.comp[i];
  if(u<-DR||a<=.35){s.comp[i]=Math.max(-DR,was-dt*1.6);continue}
  down++;const X=Math.min(u,BUMP),c={r,n,gap:0,id:5e3+i,o:null,w:i,spring:true};s.comp[i]=X;
  const V=vel(c),F=clamp(B.k*(X+B.pre)*(X>BUMP*.6?1+3*(X/BUMP-.6):1)+B.bar*(X-s.comp[i^2])-B.c*dot(V,n),0,B.m*G*3),deep=clamp(W.deep(x,z)/.2,0,1);
  c.N=F*dt;push(c,n,c.N);
  const f=unit([fwd[0]-n[0]*dot(fwd,n),fwd[1]-n[1]*dot(fwd,n),fwd[2]-n[2]*dot(fwd,n)]);c.t1=f;c.t2=cross(n,f);
  c.l1=off?.7:.07+.12*deep+.4*late;c.l2=(off?.8:.5)+.6*deep+.3*late;
  // Снег держит слабее асфальта. После лобовой аварии передние колёса зажаты смятым железом.
  if(H){c.l1=off?.6:.05+.12*deep+.25*late+(o.r[2]<0?s.jam*.3:0);c.l2=(off?.6:K.mu)+K.md*deep+.2*late}c.m1=inv(c,c.t1);c.m2=inv(c,c.t2);c.F1=c.F2=0;cs.push(c)
 }
 let hit=null;
 for(const c of cs){
  if(c.spring)continue;
  const n=c.n,t=Math.abs(n[1])<.9?[0,1,0]:[1,0,0];c.t1=unit(cross(n,t));c.t2=cross(n,c.t1);
  c.mn=inv(c,n);c.m1=inv(c,c.t1);c.m2=inv(c,c.t2);c.N=c.F1=c.F2=0;c.max=1e9;
  const u=vel(c),vn=dot(u,n),V=-vn;c.V=V;c.slip=hyp(u[0]-n[0]*vn,u[1]-n[1]*vn,u[2]-n[2]*vn);
  if(c.o&&V>(H?2:3.5)&&!c.dent&&c.gap<V*dt+.005){
   // Твёрдое препятствие: металл сминается с постоянной силой, пока не съест скорость. Одно место на кузове — один след.
   let d=dentAt(s,M,c);
   if(!d){d={o:c.o,at:tmul(M,c.r),here:tmul(M,c.r),n:tmul(M,n),v0:V,d:0,a:0,D:give(V,c,tmul(M,c.r)[0]),m:0,k:0,t:s.t,w:c.w,face:c.o.r||c.o.top<.6||n[1]>.5?null:[...n]};s.dent.push(d);
    // Сила давит на высоте лонжеронов, ниже центра масс: нос клюёт, корма встаёт.
    if(H){d.N=[...n];d.r=tmul(M,c.r);if(c.o.top>.6&&Math.abs(n[1])<.5&&dot(c.r,up)<.4)d.r[1]=K.yF-B.h;d.x=d.X=0}s.ev.push({touch:true,t:s.t,speed:V,o:c.o,x:s.p[0]+c.r[0],y:s.p[1]+c.r[1],z:s.p[2]+c.r[2],n:[...n],d})}
   c.dent=d
  }
  if(H&&c.dent&&!c.dent.done){c.max=0;continue}
  if(c.dent&&!c.dent.done){const d=c.dent;if(V>d.v0*1.02&&d.d<.02){d.v0=V;d.D=give(V,c,tmul(M,c.r)[0]);d.at=d.here=tmul(M,c.r);d.n=tmul(M,n)}if(dot(c.r,up)<=.12)d.k++;d.m=Math.max(d.m,c.mn)}
  // Отскок только у настоящего касания, сильнее удар — меньше отскок. Снег почти не пружинит.
  c.goal=c.gap>.01?-c.gap/dt:V>1.2?V*(c.o?clamp(.3-.02*V,.08,.28):.1):0;
  // Крыша и борта проминаются, снег под ними уминается: касание длится сотые секунды, а не один шаг.
  if(H&&!c.o){c.goal=c.gap>.01?-c.gap/dt:V>1.2?V*.04:0;c.max=B.m*G*dt*(c.w>=0?16:K.g+K.g2*(c.sink/K.sink)**2)}
  if(!c.o&&V>1.5&&c.gap<V*dt&&(!hit||V>hit.V))hit=c
 }
 if(H)for(const d of s.dent){
  if(d.done)continue;
  // Смятие: x — на сколько препятствие уже вошло. Сила почти постоянная, поэтому скорость уходит за 60–100 мс.
  const n=d.N,c={r:mul(M,d.r),n,spring:true,o:null,w:-1};c.mn=inv(c,n);const V=-dot(vel(c),n),low=d.o.top<.6||d.w>=0;
  if(!d.F){d.v0=Math.max(d.v0,V);d.S=give(d.v0,{o:d.o,w:d.w},d.r[0]);d.D=d.S+(low?.2:Math.abs(d.r[0])>.5?.23:d.o.r?.17:.2)+Math.max(0,d.v0-20)*.03;d.F=c.mn*d.v0*d.v0/2/d.D}
  let j;if(!d.back&&V>.3){j=Math.min(d.F*crush(d.x/d.D)*dt,c.mn*V)}
  else{ // металл немного распрямляется и отдаёт машине 4–6 км/ч
   if(!d.back){d.back=true;d.X=Math.max(d.x,.01);d.xs=Math.max(d.X*.3,Math.min(d.X*.88,d.S));const e=.03+.7/Math.max(4,d.v0);d.U=e*e*c.mn*d.v0*d.v0/(d.X-d.xs);d.d=d.xs;s.ev.push({t:s.t,t0:d.t,speed:d.v0,o:d.o,at:d.at,n:d.n,x:0,y:0,z:0,depth:d.d,wheel:d.w});if(d.v0>14&&d.n[2]>.7&&!low)s.jam=1}
   if(d.x<=d.xs||s.t-d.t>.6){d.done=true;d.a=d.d=d.xs;continue}
   j=d.U*(d.x-d.xs)/(d.X-d.xs)*dt}
  c.N=j;const a=Math.abs(n[1])<.9?[0,1,0]:[1,0,0];c.t1=unit(cross(n,a));c.t2=cross(n,c.t1);c.l1=d.o.r?1.1:.45;c.l2=.08;c.m1=inv(c,c.t1);c.m2=inv(c,c.t2);c.F1=c.F2=0;push(c,n,j);cs.push(c);d.c=c
 }else for(const d of s.dent)if(!d.done&&d.m){d.J=d.m*d.v0*d.v0/(2*(d.D+.8*d.v0*dt))*dt/Math.max(1,d.k);d.k=0}
 if(!H)for(const c of cs)if(c.dent&&!c.dent.done){
  // Прочные части кузова внизу, выше капота металл почти не держит: корму подбрасывает.
  c.max=dot(c.r,up)>.12?c.dent.J*.12:c.dent.J;c.goal=c.gap>.01?-c.gap/dt:Math.min(2,.1*c.dent.v0)}
 for(let i=0;i<10;i++)for(const c of cs){
  if(c.spring){
   let V=vel(c),l=c.l1*c.N,f=clamp(c.F1-c.m1*dot(V,c.t1),-l,l);push(c,c.t1,f-c.F1);c.F1=f;
   V=vel(c);l=c.l2*c.N;f=clamp(c.F2-c.m2*dot(V,c.t2),-l,l);push(c,c.t2,f-c.F2);c.F2=f;continue
  }
  let V=vel(c),N=clamp(c.N-c.mn*(dot(V,c.n)-c.goal),0,c.max),j=N-c.N;c.N=N;if(j)push(c,c.n,j);
  if(!N&&!c.F1&&!c.F2)continue;V=vel(c);
  let f1=c.F1-c.m1*dot(V,c.t1),f2=c.F2-c.m2*dot(V,c.t2);const f=hyp(f1,f2),lim=(c.mu+(c.o?0:(H?.25:.5)*late))*N;if(f>lim){f1*=lim/f;f2*=lim/f}
  push(c,c.t1,f1-c.F1);push(c,c.t2,f2-c.F2);c.F1=f1;c.F2=f2
 }
 let touching=down>0;
 for(const c of cs)if(c.N>0&&!c.spring){touching=true;if(!c.o){const V=vel(c),sl=hyp(V[0],V[2]);if(sl>1.2||c.V>1.5)s.rub.push(s.p[0]+c.r[0],s.p[1]+c.r[1],s.p[2]+c.r[2],V[0],V[2],Math.max(sl,c.V*2))}}
 // Скрежет: борт едет по препятствию или по насту.
 for(const c of cs)if(c.o&&c.N>0){const V=vel(c),a=dot(V,c.n),v=hyp(V[0]-c.n[0]*a,V[1]-c.n[1]*a,V[2]-c.n[2]*a);if(v>s.scr){s.scr=v;s.on=c.o.kind}}else if(!c.o&&!c.spring&&c.N>0&&c.w<0){const V=vel(c),v=hyp(V[0],V[2])*.6;if(v>s.scr){s.scr=v;s.on='ground'}}
 // Удар кузовом о землю или снег: одно место — одно событие.
 if(hit){
  const at=tmul(M,hit.r);let m=s.marks.find(m=>s.t-m.t<.45&&hyp(at[0]-m.at[0],at[1]-m.at[1],at[2]-m.at[2])<.9);
  if(!m||hit.V>m.v*1.6){if(m){m.t=s.t;m.v=hit.V;m.at=at}else s.marks.push({t:s.t,v:hit.V,at});
   s.ev.push({t:s.t,speed:hit.V,slip:hit.slip,ground:true,wheel:hit.w,at,n:tmul(M,hit.n),x:s.p[0]+hit.r[0],y:s.p[1]+hit.r[1],z:s.p[2]+hit.r[2],hard:W.deep(s.p[0]+hit.r[0],s.p[2]+hit.r[2])<.08})}
  else m.t=s.t
 }
 // Воздух почти не держит, рыхлый снег под кузовом гасит вращение, под конец всё сильнее.
 const flat=down>2&&M[4]>.9,k=Math.exp(-dt*(H?touching?(s.scr>.3?K.w1:.2)+1.6*late:.02:touching?.8+2.2*late:.05));w[0]*=k;w[1]*=k;w[2]*=k;if(touching){const e=Math.exp(-dt*(H?.08+.8*late:.2+.8*late));v[0]*=e;v[2]*=e}
 const wq=touching?w:wm;s.p[0]+=v[0]*dt;s.p[1]+=v[1]*dt;s.p[2]+=v[2]*dt;s.q=turn(s.q,[wq[0]*dt,wq[1]*dt,wq[2]*dt]);
 if(!touching){const a=iw(mat(s.q),B,L);w[0]=a[0]*k;w[1]=a[1]*k;w[2]=a[2]*k}
 // Смятие растёт, пока препятствие входит в кузов.
 if(H)for(const d of s.dent)if(!d.done&&d.c)d.x-=dot(vel(d.c),d.N)*dt;
 M=mat(s.q);
 if(s.dent.length){
  contacts(s,B,W,M,buf2);
  for(const d of s.dent){
   // Препятствие едет вдоль борта: смятое место тянется за ним и постепенно выталкивает машину.
   const on=buf2.find(c=>c.dent===d&&c.gap<.04);
   if(on){d.here=tmul(M,on.r);d.on=s.t;if(d.done&&hyp(d.here[0]-d.at[0],d.here[2]-d.at[2])>.3)d.a=Math.max(0,d.a-1.6*dt)}else if(s.t-(d.on||0)>.15){d.here=d.at;d.a=d.d}
   if(H||d.done)continue;
   let pen=0,vn=9;for(const c of buf2)if(c.dent===d&&c.gap<.03){pen=Math.max(pen,-c.gap);vn=Math.min(vn,dot(vel(c),c.n))}
   d.a=d.d=Math.min(d.D*1.1,d.d+pen);
   if(vn>-.12*d.v0||d.d>=d.D*1.1||s.t-d.t>.2){d.done=true;s.ev.push({t:s.t,speed:d.v0,o:d.o,at:d.at,n:d.n,x:0,y:0,z:0,depth:d.d,wheel:d.w})}
  }
 }
 // Выталкивание отдельно от скоростей, поэтому не разгоняет машину.
 s.deep=0;
 if(H){for(const k in s.sink)s.sink[k]*=1-dt*.5;contacts(s,B,W,M,buf2);const V=hyp(v[0],v[2]);for(const c of buf2)if(!c.o&&c.w<0){if(c.gap<-.004)s.sink[c.id]=Math.min(K.sink,c.sink-c.gap);else if(c.gap>.02)s.sink[c.id]=c.sink*(1-dt*8);else if(c.sink)s.sink[c.id]=c.sink*(1-dt*Math.min(6,V*.6))}}
 for(let i=0;i<4;i++){contacts(s,B,W,M,buf2);let any=false;
  for(const c of buf2){if(c.o&&c.dent&&!c.dent.done)continue;if(i===0&&c.gap<0)s.deep=Math.max(s.deep,-c.gap);if(c.gap>-.012)continue;any=true;const j=clamp(-c.gap-.01,0,.06)*.5*inv(c,c.n);s.p[0]+=c.n[0]*j*im;s.p[1]+=c.n[1]*j*im;s.p[2]+=c.n[2]*j*im;s.q=turn(s.q,iw(M,B,cross(c.r,[c.n[0]*j,c.n[1]*j,c.n[2]*j])));M=mat(s.q)}
  if(!any)break}
 s.down=down;s.up=M[4];
 const V=hyp(v[0],v[1],v[2]),O=hyp(w[0],w[1],w[2]),slow=V<.22&&O<.22&&touching;s.calm=slow?s.calm+dt:0;
 s.stand=flat&&hyp(w[0],w[2])<.45&&Math.abs(v[1])<.8?s.stand+dt:0;
 if(s.calm>.3){s.sleep=true;v[0]=v[1]=v[2]=w[0]=w[1]=w[2]=0}
}
const energy=(s,B)=>{const w=tmul(mat(s.q),s.w);return .5*B.m*dot(s.v,s.v)+.5*(B.I[0]*w[0]**2+B.I[1]*w[1]**2+B.I[2]*w[2]**2)+B.m*G*s.p[1]};
// Из плоской модели в объёмную и обратно. y — высота корня машины, она же snowH.
function lift(a,B,y,pitch=0,roll=0,vy=0){const s=Math.sin(a.yaw),c=Math.cos(a.yaw),q=quat(a.yaw,pitch,roll),o=mul(mat(q),[0,B.h,0]);return pose({p:[a.x+o[0],y+o[1],a.z+o[2]],q,v:[c*a.side-s*a.v,vy,-c*a.v-s*a.side],w:[0,a.spin,0],lost:a.lost})}
function land(p,q,v,w,B){const M=mat(q),yaw=Math.atan2(M[2],M[8]),S=Math.sin(yaw),C=Math.cos(yaw),o=mul(M,[0,B.h,0]);return{x:p[0]-o[0],y:p[1]-o[1],z:p[2]-o[2],yaw,v:-S*v[0]-C*v[2],side:C*v[0]-S*v[2],spin:w[1],up:M[4]}}
return{DT,DROOP,body,pose,step,lift,land,mat,mul,tmul,quat,turn,energy,depth,unit,dot,cross,clamp}
})();
if(typeof module==='object')module.exports=crashBody;
else (()=>{
const {DT,mat,mul,tmul,dot,unit,clamp:lim}=crashBody,q3=new T.Quaternion(),q4=new T.Quaternion(),v3=new T.Vector3(),v4=new T.Vector3(),UP3=new T.Vector3(0,1,0);
const smooth=(x,a,b)=>{x=lim((x-a)/(b-a),0,1);return x*x*(3-2*x)},ease3=(k,dt)=>1-Math.exp(-dt*k),wrapA=a=>Math.atan2(Math.sin(a),Math.cos(a)),KMH=3.6;
const CRASH=60/KMH;            // авария: удар в то, что устояло, м/с
// Нет look.js — машина хотя бы теряет колесо и ставит его назад.
const stub={variant:'code',setVariant(n){this.variant=n},reset(){auto.wheels.forEach(w=>w.wheel.visible=true)},hit:h=>({zone:'',step:h.speed<4?0:h.speed<7?1:h.speed<11?2:h.speed<CRASH?3:4,lost:[]}),
 wheelOff(i){auto.wheels[i].wheel.visible=false},spare(i){auto.wheels[i].wheel.visible=true},frame(){},state:()=>'вида нет'};
const look=()=>typeof crashLook==='object'&&crashLook?crashLook:stub;

// ---------- Мир: высота снега, кучи, свои препятствия ----------
const piles=[],own=[];
const pileAt=(p,x,z)=>{const a=((x-p.x)*p.c-(z-p.z)*p.s)/p.w,b=((x-p.x)*p.s+(z-p.z)*p.c)/p.l,u=1-a*a-b*b;return u>0?p.h*u*u*(3-2*u)*(1+.05*Math.sin(x*2.3+z)*u):0};
const land0=terrain46;
terrain46=(x,z)=>{let h=land0(x,z);for(const p of piles)if(Math.abs(x-p.x)<p.l+1&&Math.abs(z-p.z)<p.l+1)h=Math.max(h,pileAt(p,x,z));return h};
// Высоты берутся из сетки с шагом 25 см, которая заполняется по мере надобности: дорогу искать на каждую точку дорого.
const CELL=.25,SIDE=400,grid=new Float32Array(SIDE*SIDE);let gx=1e9,gz=1e9;
function center(x,z){if(Math.abs(x-gx-SIDE*CELL/2)<18&&Math.abs(z-gz-SIDE*CELL/2)<18)return;gx=Math.floor(x/CELL)*CELL-SIDE*CELL/2;gz=Math.floor(z/CELL)*CELL-SIDE*CELL/2;grid.fill(NaN)}
function node(i,j){const k=j*SIDE+i,h=grid[k];return h===h?h:grid[k]=terrain46(gx+i*CELL,gz+j*CELL)}
function height(x,z){
 const u=(x-gx)/CELL,v=(z-gz)/CELL,i=Math.floor(u),j=Math.floor(v);if(!(i>=0&&j>=0&&i<SIDE-1&&j<SIDE-1))return terrain46(x,z);
 const a=u-i,b=v-j;return(node(i,j)*(1-a)+node(i+1,j)*a)*(1-b)+(node(i,j+1)*(1-a)+node(i+1,j+1)*a)*b
}
// Колесо стоит в валу так же глубоко, как в snowForces(). Кузов приминает снег, но не до земли.
const wheelH=(x,z)=>{const h=height(x,z);return(h>0?h*.72:h)+.014};
const bodyH=(x,z)=>{const h=height(x,z);return(h>0?h*.86:h)+.05};
const deep=(x,z)=>{const h=height(x,z);return Math.abs(h)<.012?0:lim(h>0?h*.3+.1*smooth(h,.01,.1):.1,0,.3)};
window.crashWorld={height:(x,z)=>bodyH(x,z)+.03,rate:1};

const kept=new WeakMap();
const keep=(o,make)=>{let s=kept.get(o);if(!s){s={yaw:0,...make(o)};s.c=Math.cos(s.yaw);s.s=Math.sin(s.yaw);kept.set(o,s)}return s};
const TRUNK=[.148,.148,.148,.148,.148,.175,.127,.127];
const treeSolid=t=>t.post?{x:t.x,z:t.z,r:.13,top:8,kind:'post'}:{x:t.x,z:t.z,r:TRUNK[kind0(t)]*t.size*t.height/15*.97,top:8,kind:'tree',tree:t};
// Высоты — оценка: в игре у стен их нет. Тонкое и длинное — забор или перила, лавка по пояс, остальное дома.
const boxTop=(hw,hl)=>Math.min(hw,hl)<.32?Math.max(hw,hl)>1.4?1.45:7:Math.max(hw,hl)<1.3&&Math.min(hw,hl)<.35?.8:3.2;
const boxSolid=o=>{const hw=o.hw??o.w,hl=o.hl??o.d;return{x:o.x,z:o.z,hw,hl,yaw:o.yaw||0,top:o.top??boxTop(hw,hl),kind:o.kind||(Math.max(hw,hl)<.3?'post':'wall')}};
function solids(x,z,R){
 const out=[],near=(o,s)=>Math.abs(x-o.x)<R+(s.r||Math.hypot(s.hw,s.hl))&&Math.abs(z-o.z)<R+(s.r||Math.hypot(s.hw,s.hl))&&out.push(s);
 for(const o of own)near(o,o);
 for(const o of village.walls)near(o,keep(o,boxSolid));
 if(Math.max(Math.abs(x),Math.abs(z))<200)for(const o of obstacles)near(o,keep(o,boxSolid));
 if(Math.abs(x-mcX)<20&&Math.abs(z-mcZ)<20)near(kiosk,kiosk);
 const seen=new Set();for(const a of [-R,R])for(const b of [-R,R]){const c=hardGrid.get(keyAt(x+a,z+b));if(c)for(const t of c)if(!seen.has(t)){seen.add(t);if((t.x-x)**2+(t.z-z)**2<R*R)out.push(keep(t,treeSolid))}}
 return out
}
const kiosk={x:mcX,z:mcZ,hw:1.76,hl:1.12,yaw:0,c:1,s:0,top:2.6,kind:'wall'};
const field={wheelH,bodyH,deep,solids:[],x:1e9,z:1e9,at(x,z){if(Math.hypot(x-this.x,z-this.z)>1.2){this.x=x;this.z=z;this.solids=solids(x,z,5.2)}}};

// Твёрдое для обломков: те же препятствия, о которые бьётся кузов. Список клетки 2×2 м ищется один раз.
// Ответ — один и тот же массив: следующий вызов его перепишет, хранить его нельзя.
const cells=new Map(),nearby=[];
crashWorld.solids=(x,z,r=.5)=>{
 const i=Math.floor(x/2),j=Math.floor(z/2),big=r>1.5?Math.ceil(r):1.5,key=(i*4096+j)*64+big*2;let c=cells.get(key);
 if(!c){if(cells.size>600)cells.clear();cells.set(key,c=solids(i*2+1,j*2+1,big+1.45))}
 nearby.length=0;
 for(let k=0;k<c.length;k++){const o=c[k],dx=x-o.x,dz=z-o.z;
  if(o.r){if(dx*dx+dz*dz<(r+o.r)*(r+o.r))nearby.push(o);continue}
  const a=Math.max(0,Math.abs(dx*o.c-dz*o.s)-o.hw),b=Math.max(0,Math.abs(dx*o.s+dz*o.c)-o.hl);if(a*a+b*b<r*r)nearby.push(o)}
 return nearby
};
// Кузов для обломков. p — начало осей кузова (дорога под центром), q — поворот, v — скорость точки p, w — вращение вокруг осей мира.
// Скорость любой точки X: v + w×(X−p). Коробки низа и кабины — в осях кузова. Объект один и тот же.
const CAR={p:[0,0,0],q:[0,0,0,1],v:[0,0,0],w:[0,0,0],boxes:[]};
crashWorld.car=()=>{
 const o=auto.root.position,q=auto.root.quaternion,{p,v,w}=CAR;p[0]=o.x;p[1]=o.y;p[2]=o.z;CAR.q[0]=q.x;CAR.q[1]=q.y;CAR.q[2]=q.z;CAR.q[3]=q.w;
 if(C.mode){const x=p[0]-at.p[0],y=p[1]-at.p[1],z=p[2]-at.p[2],a=at.w;w[0]=a[0];w[1]=a[1];w[2]=a[2];v[0]=at.v[0]+a[1]*z-a[2]*y;v[1]=at.v[1]+a[2]*x-a[0]*z;v[2]=at.v[2]+a[0]*y-a[1]*x}
 else{const s=Math.sin(state.yaw),c=Math.cos(state.yaw);w[0]=w[2]=0;w[1]=state.spin;v[0]=c*state.side-s*state.v;v[1]=0;v[2]=-c*state.v-s*state.side}
 return CAR
};

// ---------- Машина ----------
let B=null,base=[],shade=null,shadeHome=null;
let weight=true,skin=null,bodyY=0;
function measure(){
 const V=[],m=new T.Matrix4();auto.root.updateWorldMatrix(true,true);const inv=auto.root.matrixWorld.clone().invert();
 for(const g of [auto.body,auto.hood])for(const o of g.children){if(!o.isMesh||!o.geometry.attributes.position)continue;m.multiplyMatrices(inv,o.matrixWorld);const p=o.geometry.attributes.position;for(let i=0;i<p.count;i++){v3.fromBufferAttribute(p,i).applyMatrix4(m);if(Math.abs(v3.x)<.93&&v3.y>.12)V.push([v3.x,v3.y,v3.z])}}
 base=auto.wheels.map(w=>w.mount.position.clone());
 skin=V;bodyY=auto.body.position.y;shape();
 shade=auto.root.children.find(m=>m.isMesh&&m.material.map===glowTex&&m.scale.y>6)||null;shadeHome=shade&&{p:shade.position.clone(),q:shade.quaternion.clone(),s:shade.scale.clone(),o:shade.material.opacity}
}
function shape(){
 const size=carImpact.bodies[save.index];B=crashBody.body(skin,carPhysics.CARS[save.index],{R:auto.wheels[0].radius33||.32,at:base.map(p=>[p.x,p.z])},weight);
 // Коробка кузова та же, что у плоских ударов, иначе при переходе машина дёрнется.
 const b=B.boxes[0];b.e[0]=size.hw;b.e[2]=size.hl;b.c[2]=size.off;
 CAR.boxes=B.boxes.map(b=>({c:[b.c[0],b.c[1]+B.h,b.c[2]],e:[...b.e]}));
}

// ---------- Запись: физика считается вперёд, кадр только проигрывает ----------
// Поэтому камера заранее знает, куда машина прилетит. 24 числа на шаг: p q v w comp на колёса, вниз, вверх.
const ROW=19;
function record(s){return{s,f:new Float32Array(ROW*121*7),n:0,ev:[],rub:[],scr:[],stand:-1,flip:-1,done:false}}
function extend(r,steps){
 const s=r.s;
 for(let i=0;i<steps&&!r.done;i++){
  field.at(s.p[0],s.p[2]);const from=s.ev.length;crashBody.step(s,B,field);
  const o=r.n*ROW,f=r.f;for(let k=0;k<3;k++){f[o+k]=s.p[k];f[o+7+k]=s.v[k];f[o+10+k]=s.w[k]}for(let k=0;k<4;k++){f[o+3+k]=s.q[k];f[o+13+k]=s.comp[k]}f[o+17]=s.down;f[o+18]=s.up;
  r.rub[r.n]=s.rub.length?s.rub.slice(0,30):null;r.scr[r.n]=s.scr>.4?[s.scr,s.on]:null;r.n++;
  if(r.flip<0&&s.up<.25)r.flip=s.t;
  if(s.stand>.12){if(r.stand<0)r.stand=s.t}else r.stand=-1;
  for(let k=from;k<s.ev.length;k++){const e=s.ev[k];r.ev.push(e);wheels(r,s,e)}
  if(s.sleep||r.n>=120*6.9)r.done=true
 }
}
// Колесо отрывается только в аварии: смятый металл дошёл до ступицы или машина с размаху села на колесо боком.
function wheels(r,s,e){
 if(s.lost.filter(Boolean).length>1)return;
 let w=-1;
 if(!e.touch&&!e.ground&&e.speed>=CRASH*.98&&e.o.top>.6)B.wheels.forEach((o,i)=>{if(!s.lost[i]&&Math.hypot(e.at[0]+e.n[0]*e.depth-o.r[0],e.at[2]+e.n[2]*e.depth-o.r[2])<.56)w=i});
 else if(e.wheel>=0&&!s.lost[e.wheel]&&(e.ground?e.speed>9.5&&Math.abs(e.n[0])>.55:!e.touch&&e.speed>13))w=e.wheel;
 if(w>=0){s.lost[w]=1;r.ev.push({t:e.t,off:w,v:[s.v[0]*.8,Math.max(1.5,s.v[1]+2),s.v[2]*.8]})}
}
const at={p:[0,0,0],q:[0,0,0,1],v:[0,0,0],w:[0,0,0],comp:[0,0,0,0],down:4,up:1};
function sample(r,t,o=at){
 const u=lim(t/DT-1,0,r.n-1),i=Math.floor(u),j=Math.min(r.n-1,i+1),k=u-i,a=i*ROW,b=j*ROW,f=r.f,s=f[a+3]*f[b+3]+f[a+4]*f[b+4]+f[a+5]*f[b+5]+f[a+6]*f[b+6]<0?-1:1;let l=0;
 for(let e=0;e<3;e++){o.p[e]=f[a+e]+(f[b+e]-f[a+e])*k;o.v[e]=f[a+7+e]+(f[b+7+e]-f[a+7+e])*k;o.w[e]=f[a+10+e]}
 for(let e=0;e<4;e++){o.q[e]=f[a+3+e]*(1-k)+f[b+3+e]*k*s;l+=o.q[e]**2;o.comp[e]=f[a+13+e]*(1-k)+f[b+13+e]*k}
 l=1/Math.sqrt(l);for(let e=0;e<4;e++)o.q[e]*=l;o.down=f[a+17];o.up=f[a+18];return o
}

// ---------- Повреждения и езда. Числа из docs/исследование-повреждения.md, раздел Б ----------
const ZONES=['перед','зад','левый борт','правый борт','крыша','днище','колесо ПЛ','колесо ЗЛ','колесо ПП','колесо ЗП'];
let dmg=Array(10).fill(0),lost=[0,0,0,0],spare=[0,0,0,0],drv={power:1,bent:0,cap:0,fm:1,rm:1,fd:0,rd:0},warned='',lastHit=null;
function raise(z,step){
 if(!step)return;const was=dmg[z];
 dmg[z]=Math.max(was,step===was&&(step>1||was<2)?Math.min(4,was+1):step)
}
function feel(){
 const d={power:1,bent:0,cap:0,fm:1,rm:1,fd:0,rd:0},cap=k=>d.cap=d.cap?Math.min(d.cap,k/KMH):k/KMH;
 if(dmg[0]===2)d.power=.85;if(dmg[0]>2){d.power=.55;d.fd+=.15;cap(80)}
 if(dmg[1]>2)d.rd+=.15;if(Math.max(dmg[2],dmg[3])>2){d.fd+=.15;d.rd+=.15}if(dmg[5]>1){d.fd+=.15;d.rd+=.15}
 for(const [i,s] of [[6,1],[8,-1]]){const k=dmg[i];if(k){d.bent+=s*[0,.4,.8,1.5,1.5][k];if(k>1){d.fm=Math.min(d.fm,k>2?.92:.96);d.fd+=k>2?.3:.15}if(k>2)cap(80)}}
 for(const [i,s] of [[7,1],[9,-1]]){const k=dmg[i];if(k>1){d.bent+=s*(k>2?.8:.4);d.rm=Math.min(d.rm,k>2?.9:.96);d.rd+=k>2?.3:.15;if(k>2)cap(80)}}
 for(let i=0;i<4;i++)if(spare[i]){cap(60);d.bent+=(base[i].x<0?1:-1)*.5}
 d.bent=lim(d.bent,-1.5,1.5);d.fd=Math.min(d.fd,.3);d.rd=Math.min(d.rd,.3);
 // Без колеса, до R: ступица пашет снег. Без ведущего заднего машина почти не едет.
 for(let i=0;i<4;i++)if(lost[i]){const s=base[i].x<0?1:-1;if(base[i].z<0){d.fm*=.6;d.fd+=1.5;d.bent+=s*4;cap(35)}else{d.rm*=.5;d.rd+=2.4;d.power*=.12;d.bent+=s*2;cap(12)}}
 d.bent*=pi/180;drv=d
}
// Двух полей bent и cap в drive.js пока нет: берём её текст, вписываем их и подменяем только шаг.
{const r=new XMLHttpRequest();r.open('GET','drive.js',false);r.send();let t=r.responseText;
 for(const [a,b] of [['cos=Math.cos(q.d),sin=Math.sin(q.d);','cos=Math.cos(q.d+(p.bent||0)),sin=Math.sin(q.d+(p.bent||0));'],['if(p.top)gas*=clamp(p.top-V,0,1);','if(p.top)gas*=clamp(p.top-V,0,1);if(p.cap)gas*=clamp(p.cap-V,0,1);']]){if(t.split(a).length!==2)console.error('crash.js: drive.js изменился, не нашёл '+a);t=t.replace(a,b)}
 carPhysics.step=new Function(t+';return carPhysics')().step}
const ride0=rideCar;let rideKey=null,rideMade;
rideCar=()=>{const p=ride0();if(truckMode||drv.power===1&&!drv.bent&&!drv.cap)return p;if(rideKey?.p===p&&rideKey.d===drv)return rideMade;rideKey={p,d:drv};return rideMade={...p,tune:p.tune*drv.power,bent:drv.bent,cap:drv.cap,key:p.key+'!'}};
const snow0=snowForces;
snowForces=(a,dt,street)=>{const g=snow0(a,dt,street);if(!truckMode){g.f.mu*=drv.fm;g.r.mu*=drv.rm;g.f.drag+=drv.fd;g.r.drag+=drv.rd}return g};

// Одно касание — одно событие. h: {p,dir,speed,kind,r,panel}
function strike(h,quiet,real=h.speed){
 const res=look().hit(h)||{},v=h.speed,step=v<4?0:v<7?1:v<11?2:v<CRASH?3:4,[x,y,z]=h.p,d=h.dir;
 let zone=d[1]<-.6?4:d[1]>.6?5:Math.abs(d[2])>Math.abs(d[0])?d[2]>0?0:1:d[0]>0?2:3,w=-1;
 base.forEach((o,i)=>{if(Math.hypot(x-o.x,z-o.z)<.5&&y<.8)w=i});
 raise(zone,step);if(w>=0&&!lost[w])raise(6+(base[w].x>0?2:0)+(base[w].z>0?1:0),step);
 lastHit={v,kind:h.kind,zone:ZONES[zone],step:res.step??step,lost:res.lost||[]};feel();
 // Смятый перед дошёл до мотора — глохнет. Заведётся сам, когда сцена кончится.
 if(C.mode&&motor&&v>CRASH*.98&&res.met?.some(n=>/мотор/i.test(n)))motor=false;
 if(quiet)return;
 loud()?.hit?.({speed:real,kind:h.kind,zone:res.zone??'',step:res.step??step,met:res.met||[],p:auto.root.localToWorld(v3.set(x,y,z)).toArray()});
 const say=drv.bent&&Math.abs(drv.bent)>.005&&C.mode!=='crash'?'Погнута подвеска  ·  тянет '+(drv.bent>0?'влево':'вправо'):drv.power<.6?'Пробит радиатор  ·  мотор слабый':'';
 if(say&&say!==warned&&C.mode!=='crash'){warned=say;notice(say)}
}
const HIT={tree:'дерево',post:'столб',wall:'стена',ground:'земля',snow:'снег',car:'машина'};
// Новый звук живёт в noise.js. Если он выключен или файла нет, играет прежний звук игры.
const noise=()=>typeof crashSound==='object'&&crashSound?crashSound:null,loud=()=>{const s=noise();return s&&s.on!==false?s:null};
function thud(speed){if(loud())return;const now=performance.now();state.hitAt=now;state.hitSpeed=speed}

// ---------- Плоская езда: обычные удары и поводы для аварии ----------
let shake={a:0,t:9,s:1},touches=[],tryAt=0;
function jolt(a){const left=shake.a*Math.exp(-shake.t*8);if(a>left){shake.a=Math.min(a,1.6);shake.t=0;shake.s=-shake.s}}
// Что машина заденет на этом шаге: точка, нормаль от препятствия и скорость поперёк него.
const A={};
function feelAhead(a,dt,list){
 const b=carImpact.bodies[save.index],s=Math.sin(a.yaw),c=Math.cos(a.yaw),vx=c*a.side-s*a.v,vz=-c*a.v-s*a.side;
 Object.assign(A,{x:a.x+vx*dt,z:a.z+vz*dt,yaw:a.yaw+a.spin*dt,hw:b.hw,hl:b.hl,off:b.off});let best=null;
 for(const o of list){
  const h=o.r?carImpact.boxRound(A,o):carImpact.boxBox(A,o);if(!h)continue;
  let v=0,x=0,z=0,w=0;for(const p of h.P){const u=-((vx+a.spin*(p.z-a.z))*h.x+(vz-a.spin*(p.x-a.x))*h.z);v=Math.max(v,u);const k=p.p+.002;x+=p.x*k;z+=p.z*k;w+=k}
  if(!best||v>best.speed)best={o,speed:v,x:x/w,z:z/w,nx:h.x,nz:h.z,half:h.P.length>1?Math.hypot(h.P[0].x-h.P[1].x,h.P[0].z-h.P[1].z)/2:.12}
 }
 return best
}
// Новый вес: кувырок и удар начинаются ровно с той позы и качки, в которой кузов был на подвеске.
const flatPose=()=>weight?{pitch:snowPitch+sway.p,roll:snowRoll+sway.r,y:snowH+sway.y,vy:sway.vy}:{pitch:snowPitch,roll:snowRoll,y:snowH,vy:0};
function begin3(a){
 const f=flatPose();center(a.x,a.z);field.x=1e9;const s=crashBody.lift({...a,lost},B,f.y,f.pitch,f.roll,f.vy);
 if(weight){const w=mul(mat(s.q),[sway.vp,0,sway.vr]);for(let k=0;k<3;k++)s.w[k]+=w[k]}return record(s)
}
// Пробный прогон на 2 с вперёд: ляжет ли машина и сильно ли её подбросит.
function trial(a){
 const r=begin3(a);let lean=0,air=0,run=0;
 for(let i=0;i<20&&r.flip<0&&!r.done;i++){extend(r,12);for(let k=r.n-12;k<r.n;k++){const o=k*ROW;lean=Math.max(lean,Math.acos(lim(r.f[o+18],-1,1)));run=r.f[o+17]?0:run+DT;air=Math.max(air,run)}if(r.stand>0&&r.s.t-r.stand>.25&&r.s.t>.6)break}
 r.lean=lean;r.air=air;return r
}
// Поводы: несёт боком на вал или низкий край, одна сторона лезет на кучу.
function trip(a,ahead){
 const V=Math.hypot(a.v,a.side);if(V<4)return null;
 const s=Math.sin(a.yaw),c=Math.cos(a.yaw),h=(x,z)=>terrain46(a.x+x*c+z*s,a.z+z*c-x*s);let why=0;
 if(Math.abs(a.side)>5.5){const S=Math.sign(a.side)*.9;if(Math.max(h(S,-1.3),h(S,1.3))>.07||ahead&&ahead.o.top<.9)why=1}
 if(!why)for(const p of piles)if(Math.hypot(a.x-p.x,a.z-p.z)<p.l+3){const z=a.v>0?-1.6:1.6,l=h(-.77,z),r=h(.77,z);if(Math.max(l,r)>.07)why=2}
 if(ahead&&ahead.o.top<.6&&ahead.speed>3)why=3;
 if(!why)return null;const now=performance.now();if(why<3&&now-tryAt<70)return null;tryAt=now;
 const r=trial(a);return r.flip>0||r.lean>.2||r.air>.15||why===3?r:null
}
const move0=moveCar;
moveCar=(dt,a,d)=>{
 if(truckMode||!B)return move0(dt,a,d);
 const list=solids(a.x,a.z,4.8),c=feelAhead(a,dt,list),now=performance.now();
 if(c&&c.speed>=CRASH&&c.o.top>.6){start('crash',begin3(a));return true}
 // Новый вес: удар в лоб слабее аварии тоже идёт через объёмную физику, машина не останавливается за один шаг. Скользящие удары — как были, руль остаётся.
 if(weight&&c&&c.speed>2.8&&c.o.top>.6&&c.speed>Math.hypot(a.v,a.side)*.55){if(c.speed>3.5){if(chain>5)gameHud.lost();chain=0}start('loose',begin3(a));return true}
 const r=trip(a,c);if(r){start(r.flip>0?'crash':'loose',r);return true}
 if(own.length&&own.some(o=>Math.hypot(o.x-a.x,o.z-a.z)<16)||c){
  // Своя копия moveCar(): к препятствиям игры добавлены свои, а удар получает точку и направление.
  const i=save.index;if(hull.i!==i||hull.m!==a.mass)hull={i,m:a.mass,o:carImpact.body(i,a.mass,a.inertia)};
  const all=Math.max(Math.abs(a.x),Math.abs(a.z))>180?list:solidsNear(a).concat(own.filter(o=>Math.hypot(o.x-a.x,o.z-a.z)<20));
  if(c&&c.speed>.8)flatHit(a,c,now);
  if(c){const s=Math.sin(a.yaw),k=Math.cos(a.yaw),x=k*a.side-s*a.v+a.spin*(c.z-a.z),z=-k*a.v-s*a.side-a.spin*(c.x-a.x),n=x*c.nx+z*c.nz;rubbing={v:Math.hypot(x-c.nx*n,z-c.nz*n),on:c.o.kind,t:now}}
  const was=[a.hitAt,a.v,a.side];
  const {hard,snow}=carImpact.move(a,dt,hull.o,all,edge43,rivals43(a)),speed=Math.max(hard,snow*.5);
  if(speed>.6){if(now-touchAt>150||speed>a.hitSpeed*1.2){a.hitAt=now;a.hitSpeed=speed}touchAt=now}
  if(c&&loud())a.hitAt=was[0];else if(a.hitAt!==was[0])ownSound(a,was[0],hard>.6);
  if(weight)sway.vp+=lim((a.v-was[1])*.06,-1.2,1.2),sway.vr+=lim((a.side-was[2])*.07,-1.2,1.2);
  if(hard>3.5){if(chain>5)gameHud.lost();chain=0}
  return hard>.6
 }
 const h0=a.hitAt,v0=a.v,s0=a.side,res=move0(dt,a,d);if(a.hitAt!==h0)ownSound(a,h0,res);
 if(weight&&res)sway.vp+=lim((a.v-v0)*.06,-1.2,1.2),sway.vr+=lim((a.side-s0)*.07,-1.2,1.2);
 return res
};
let rubbing={v:0,on:'',t:-1e9};
// Удары, которые считает сама игра: снежный вал и чужие машины. При новом звуке прежний на них не звучит.
function ownSound(a,was,hard){const s=loud();if(!s)return;a.hitAt=was;s.hit?.({speed:a.hitSpeed,kind:hard?'car':'snow',zone:'',step:0,met:[],p:[a.x,.5,a.z]})}
function flatHit(a,c,now){
 const s=Math.sin(a.yaw),k=Math.cos(a.yaw),X=c.x-a.x,Z=c.z-a.z,x=X*k-Z*s,z=X*s+Z*k;
 touches=touches.filter(t=>now-t.at<300);
 const t=touches.find(t=>t.o===c.o&&Math.hypot(t.x-x,t.z-z)<1);
 if(t){t.at=now;t.x=x;t.z=z;if(c.speed<t.v*1.5+1)return;t.v=c.speed}else touches.push({o:c.o,x,z,v:c.speed,at:now});
 const dir=[c.nx*k-c.nz*s,0,c.nx*s+c.nz*k];
 strike({p:[x,c.o.kind==='wall'?Math.min(.52,c.o.top*.6):.52,z],dir,speed:c.speed,kind:c.o.kind,r:c.o.r||Math.min(.9,c.half+.1)});
 pilot=null;
 if(c.speed>1.5){if(!weight)jolt(c.speed*.075);puff(c.x,.5+snowH,c.z,c.speed*.9,c.nx*c.speed*.25,c.nz*c.speed*.25);if(c.o.tree&&c.speed>4)crown(c.o,c.speed)}
 // Кузов клюёт носом или кренится от удара.
 if(!weight)a.ride.pitchV-=dir[2]*c.speed*.035,a.ride.rollV-=dir[0]*c.speed*.03
}

// ---------- Режимы: loose — подбросило, но сцены нет; crash — авария; lying — лежит и ждёт R ----------
const C={mode:null,rec:null,tau:0,real:0,cut:false,shot:null,ev:0,join:null,L:3.5,view:0,tilt:null};
function start(mode,rec,off){
 pilot=null;Object.assign(C,{mode,rec,tau:0,real:0,cut:false,shot:null,ev:0,join:null,slow:null,frame:-1,hinted:false,aim:null});
 if(weight){C.roll=off?off.roll:0;C.pitch=off?off.pitch:0;C.up=off?off.y:0}else{C.roll=clamp(state.ride.roll,-.055,.055);C.pitch=clamp(state.ride.pitch,-.045,.045);C.up=0}
 C.air=[0,0,0,0];
 if(rec.n<16)extend(rec,16-rec.n);
 if(mode==='crash')scene0();
}
function scene0(){C.mode='crash';C.real=0;C.from=C.tau;C.cut=false;document.body.classList.add('crash-scene');if(chain>5)gameHud.lost();chain=0;state.gas=0;tip('')}
// Замедление: окно по времени физики. С друзьями его нет: время у всех общее. У дерева — сразу за смятием, у кувырка — вокруг самого сильного касания.
// Новый вес: замедляется подъём кормы или полёт, а сам удар о землю идёт в полную скорость, иначе он выглядит лёгким.
const SLOW=.26,SLOW2=.32;
function rate(t){const w=C.slow;if(!w||links.size)return 1;return 1-(1-(weight?SLOW2:SLOW))*smooth(t,w[0]-.03,w[0]+.02)*(1-smooth(t,w[1],w[1]+(weight?.09:.16)))}
const span=(a,b)=>{let r=0;for(let t=a;t<b;t+=DT)r+=DT/rate(t);return r};
// Когда машина на глаз уже стоит: дальше она только оседает.
function still(r){for(let i=r.n-1;i>0;i--){const o=i*ROW,f=r.f;if(Math.hypot(f[o+7],f[o+8],f[o+9])>.7||Math.hypot(f[o+10],f[o+11],f[o+12])>.6)return i*DT}return 0}
function plan(){
 // Всё уже посчитано: известно, когда машина встанет. Замедление подбирается так, чтобы уложиться в длину сцены.
 const r=C.rec,flip=r.flip>0,end=still(r),big=r.ev.filter(e=>e.speed&&e.t>=C.from-.05&&(e.ground||e.touch)).reduce((a,e)=>!a||e.speed*(e.t<C.from+1.6?1:.6)>a.speed*(a.t<C.from+1.6?1:.6)?e:a,null);
 C.key=big;C.flip=flip;
 const tail=flip?.45:.5,rest=Math.max(.2,end-C.tau);
 const [lo,hi]=flip?[2.6,4]:[2,2.5];
 if(weight){plan2(r,flip,end,big,lo,hi);return}
 const w0=C.slow?C.slow[0]:big&&big.t>C.tau+.06?Math.max(C.tau,big.t-.14):Math.max(C.tau,C.from+.085);let w1=w0+(flip?.34:.3);C.slow=[w0,w1];
 while(C.real+span(C.tau,end)+tail>hi&&w1>w0+.04){w1-=.02;C.slow=[w0,w1]}
 C.L=lim(C.real+span(C.tau,end)+tail,lo,hi)
}
function plan2(r,flip,end,big,lo,hi){
 let w0,w1;const tail=.35,up=t=>r.f[Math.min(r.n-1,Math.round(t/DT))*ROW+18];
 if(flip){ // Главное в кувырке — когда машина первый раз ложится на борт или крышу. Конец — когда скольжение почти затихло.
  big=C.key=r.ev.find(e=>e.ground&&!(e.wheel>=0)&&e.speed>2.2&&e.t>C.tau+.2&&up(e.t)<.55)||big;
  let i=r.n-1;while(i>0&&Math.hypot(r.f[i*ROW+7],r.f[i*ROW+9])<2)i--;end=Math.min(end,i*DT+.1)
 }
 if(flip&&big&&big.t>C.tau+.2){w1=big.t-.05;w0=Math.max(C.tau,w1-.34)}
 else{let top=0,at=C.from+.3;for(let i=Math.round(C.from/DT);i<Math.min(r.n,Math.round((C.from+.7)/DT));i++){const f=i*ROW,p=Math.abs(2*(r.f[f+6]*r.f[f+3]-r.f[f+4]*r.f[f+5]));if(p>top){top=p;at=i*DT}}w0=C.slow?C.slow[0]:Math.max(C.tau,C.from+.1);w1=Math.max(w0+.12,Math.min(w0+.34,at+.03))}
 C.slow=[w0,w1];const L=()=>C.real+span(C.tau,end)+tail;
 if(flip)while(L()>hi+.15&&w0<w1-.16){w0+=.02;C.slow=[w0,w1]}else while(L()>hi&&w1>w0+.12){w1-=.02;C.slow=[w0,w1]}
 C.L=lim(L(),lo,hi)
}
function tick(dt){
 const r=C.rec;
 if(C.frame!==framesShown){C.frame=framesShown;if(C.mode!=='loose'||r.n*DT<C.tau+.5)for(const t=performance.now();!r.done&&performance.now()-t<4;)extend(r,8);ready()}
 C.real+=dt;const k=C.mode==='crash'?rate(C.tau):1;crashWorld.rate=k;C.tau+=dt*k;
 while(!r.done&&r.n*DT<C.tau+DT*2)extend(r,8);
 C.tau=Math.min(C.tau,r.n*DT);
 while(C.ev<r.ev.length&&(r.ev[C.ev].t0===undefined?r.ev[C.ev].t:mix(r.ev[C.ev].t0,r.ev[C.ev].t,.35))<=C.tau){const e=r.ev[C.ev],dent=!e.touch&&e.off===undefined;if(dent&&C.dented===framesShown)break;if(dent)C.dented=framesShown;C.ev++;play3(e)}
 const s=sample(r,C.tau),l=crashBody.land(s.p,s.q,s.v,s.w,B);
 state.x=l.x;state.z=l.z;state.yaw+=wrapA(l.yaw-state.yaw);state.v=l.v;state.side=l.side;state.spin=l.spin;snowH=l.y;
 rpm+=((motor?800:0)-rpm)*ease3(3,dt);state.ride.rpm=rpm;state.gas=0;
 if(C.mode==='loose'){
  // Отдать руль, когда машина встала и качка затихает.
  if(s.up<.35)scene0();
  else if(r.stand>0&&C.tau>=r.stand&&(!weight||C.tau>.45&&!r.s.dent.some(d=>!d.done))||r.done&&C.tau>=r.n*DT)s.up>.85&&s.down>2?flat():C.mode='lying'
 }else if(C.mode==='crash'){
  // Ствол сминает перед без замедления, первые доли секунды видно, обо что ударились.
  if(!C.slow&&C.real>(weight?.1:.085)&&r.ev.some(e=>e.touch&&e.speed>CRASH*.9&&e.t<C.from+.12))C.slow=[C.tau,C.tau+(weight?.22:.3)];
  if(C.cut&&C.real>=C.L)finish()
 }else if(r.done&&C.tau>=r.n*DT&&!C.hinted){if(upright())return flat();hint()}
}
// Пока идёт первая треть секунды, досчитать полёт и выбрать ракурс: понемногу каждый кадр, чтобы картинка не споткнулась.
function ready(now){
 const r=C.rec;if(C.mode!=='crash'||C.cut||!r.done&&C.real<.45&&!now)return;
 if(!C.aim){extend(r,now?2000:0);breakBranches(r);plan();C.aim=aim()}
 const late=now||C.real>.6,t=performance.now();let end;do end=C.aim.next().done;while(!end&&(late||performance.now()-t<4));
 if(end&&(C.real>=.3||now)){C.cut=true;clearView(C.shot,C.shot.pts);C.shot.t0=C.real;C.view=view;if(view===1)view=0}
}
function finish(){
 const r=C.rec;extend(r,2000);
 const s=sample(r,C.tau);document.body.classList.remove('crash-scene');crashWorld.rate=1;C.slow=null;
 if(C.view===1)view=1;
 if(upright()&&s.up>.9&&s.down>2)flat();else{C.mode='lying';C.hinted=false;if(!upright())hint()}
}
// Чем кончится, известно заранее, поэтому подсказка появляется вместе с концом сцены.
function hint(){C.hinted=true;motor=false;tip(sample(C.rec,C.rec.n*DT,{p:[],q:[],v:[],w:[],comp:[]}).up<.5?'Машина лежит':'Застряла','вернуться на дорогу')}
// Чем кончится запись: на колёсах или нет.
function upright(){const e=sample(C.rec,C.rec.n*DT,{p:[],q:[],v:[],w:[],comp:[]});return e.up>.9&&e.down>2}
function skip(){const r=C.rec;extend(r,2000);ready(true);C.tau=r.n*DT;while(C.ev<r.ev.length)play3(r.ev[C.ev++],true);C.slow=null;finish()}
// Обратно в плоскую модель. Разница поз гаснет за треть секунды.
function flat(){
 while(C.ev<C.rec.ev.length&&C.rec.ev[C.ev].t<=C.tau+.02)play3(C.rec.ev[C.ev++],true);
 const s=sample(C.rec,C.tau),l=crashBody.land(s.p,s.q,s.v,s.w,B);lost=[...C.rec.s.lost];
 Object.assign(state,{x:l.x,z:l.z,v:l.v,side:l.side,spin:l.spin});state.yaw+=wrapA(l.yaw-state.yaw);
 viewBack();C.mode=null;C.old=C.rec;C.rec=null;crashWorld.rate=1;last=null;chain=0;
 carPhysics.reset(state);snowRoll=snowPitch=snowH=0;snow0(state,9,projectRoad(state.x,state.z).dist<5.64);feel();
 if(!motor){C.crank=.9;notice('Мотор заглох  ·  стартер…')}
 C.join={p:auto.root.position.clone(),q:auto.root.quaternion.clone(),t:0,d:null};
 C.moved={x:state.x,z:state.z,t:0};if(lost.some(Boolean))tip('Колесо оторвано','докатка и на дорогу')
}
// Убрать аварию совсем: R, гараж, другая машина.
function clear3(){
 viewBack();C.mode=null;C.rec=null;C.shot=C.join=null;crashWorld.rate=1;document.body.classList.remove('crash-scene');tip('');homeShade();touches=[];
 auto.wheels.forEach((w,i)=>w.mount.position.copy(base[i]));auto.body.rotation.set(0,0,0);auto.root.rotation.set(0,state.yaw,0,'YXZ')
}
// Скорость для вмятины о землю. Крыша и стойки мягче переда, на них ложится вся машина; скольжение по насту дерёт металл.
const rough=e=>e.speed*(e.at[1]+B.h>.95?2:e.wheel>=0?1:1.5)+Math.min(3,(e.slip||0)*.2);
// Событие записи: вмятина, пыль, тряска, звук.
function play3(e,quiet){
 const l=look();
 if(e.off!==undefined){lost[e.off]=1;l.wheelOff(e.off,e.v);feel();return}
 if(e.touch){if(!quiet){if(!weight)jolt(e.speed*.07);thud(e.speed);if(weight&&e.speed>4){splash(e);if(e.o.tree&&e.speed>5)rock(e.o.tree,e.n,e.speed)}if(e.speed>3){puff(e.x,e.y,e.z,e.speed*1.5,e.n[0]*e.speed*.3,e.n[2]*e.speed*.3);if(e.speed>8)for(let k=0;k<5;k++)puff(e.x+rr(-1.1,1.1),Math.max(0,height(e.x,e.z))+.15,e.z+rr(-1.1,1.1),e.speed*.8,-e.n[0]*2+rr(-2,2),-e.n[2]*2+rr(-2,2),14);if(e.o.tree)crown(e.o,e.speed)}}return}
 const p=[e.at[0],lim(e.at[1]+B.h,.1,1.45),e.at[2]];
 if(!e.ground&&!e.o.r){p[1]=Math.min(p[1],e.o.top)}if(e.o?.r)p[1]=lim(p[1],.45,.75);
 strike({p,dir:e.n,speed:e.ground?rough(e):e.speed,kind:e.ground?e.hard?'ground':'snow':e.o.kind,r:e.ground?.45:e.o.r||.5},quiet,e.speed);
 if(e.ground&&!quiet){if(!weight)jolt(e.speed*.07);thud(e.speed*.8);puff(e.x,e.y,e.z,e.speed*2.2,0,0)}
}
// Стартер слышно и видно на приборах, пока крутится.
const iris0=irisTick;irisTick=dt=>{iris0(dt);if(C.crank>0)cranking=C.crank};
const drive0=drive;
drive=dt=>{
 if(C.mode)return tick(dt);
 if(C.crank>0&&(C.crank-=dt)<=0)motor=true;
 if(pilot)pilot.step(dt);else drive0(dt);
 // Застряла: газ держат, а машина стоит.
 if(C.moved){const m=C.moved,gas=held.KeyW||held.KeyS||held.ArrowUp||held.ArrowDown;if(Math.hypot(state.x-m.x,state.z-m.z)>1.2)C.moved={x:state.x,z:state.z,t:0};else if(gas&&(m.t+=dt)>1.8&&!tipOn)tip('Застряла','вернуться на дорогу')}
};

// ---------- Показ ----------
const print3=()=>{
 const r=C.rec,x=state.x,z=state.z;if(Math.abs(x-origin.x-20)>10||Math.abs(z-origin.y-20)>10)shiftSnow(x,z);
 const to=Math.floor(C.tau/DT),now=performance.now();let any=false;if(C.printed===undefined||C.printed>to)C.printed=Math.max(0,to-1);
 for(let i=Math.max(C.printed,to-14);i<to;i++){
  const f=i*ROW,M=mat([r.f[f+3],r.f[f+4],r.f[f+5],r.f[f+6]]);
  for(let k=0;k<4;k++)if(r.f[f+13+k]>-crashBody.DROOP+.004){const o=mul(M,B.wheels[k].r);packSnow(r.f[f]+o[0],r.f[f+2]+o[2],.3,now);any=true;if(weight)skid(r,i,f,M,o,k,now)}else if(weight){const o=mul(M,B.wheels[k].r);C.air[k]=Math.min(C.air[k],r.f[f+8]+r.f[f+12]*o[0]-r.f[f+10]*o[2])}
  const s=r.rub[i];if(s)for(let k=0;k<s.length;k+=6){const [X,Y,Z,vx,vz,v]=s.slice(k,k+6);packSnow(X,Z,.3,now);if(weight&&v>1){const l=.2/(Math.hypot(vx,vz)||1);packSnow(X+vz*l,Z-vx*l,.3,now);packSnow(X-vz*l,Z+vx*l,.3,now)}any=true;if(Math.random()<v*(weight?.09:.05))flake(X+rr(-.25,.25),Math.max(.1,height(X,Z)+rr(.05,.25)),Z+rr(-.25,.25),vx*rr(.15,.55)+rr(-1,1),rr(.4,1.7),vz*rr(.15,.55)+rr(-1,1),lim(v/16,.2,.75),rr(.5,.95),5.5);if(Math.random()<v*.006)clod(X,Math.max(.1,height(X,Z)+.1),Z,vx*rr(.3,.8),rr(1,3.4),vz*rr(.3,.8),rr(.015,.05))}
 }
 C.printed=to;if(any)relief.needsUpdate=true
};
// Колесо, которое тащит боком, режет широкую борозду и гонит перед собой снег. Колесо, которое шлёпнулось сверху, выбивает облако.
function skid(r,i,f,M,o,k,now){
 const F=r.f,vx=F[f+7]+F[f+11]*o[2]-F[f+12]*o[1],vz=F[f+9]+F[f+10]*o[1]-F[f+11]*o[0],sx=M[0],sz=M[6],s=vx*sx+vz*sz,X=F[f]+o[0],Z=F[f+2]+o[2],y=Math.max(.06,height(X,Z)+.06);
 if(Math.abs(s)>1){const u=.15*Math.sign(s);packSnow(X-sx*u,Z-sz*u,.3,now);if(Math.random()<Math.abs(s)*.07)flake(X+rr(-.2,.2),y,Z+rr(-.2,.2),vx*rr(.4,.9),rr(.6,2.2),vz*rr(.4,.9),lim(Math.abs(s)/10,.25,.8),rr(.5,1),6);if(Math.random()<Math.abs(s)*.018)clod(X,y,Z,vx*rr(.5,1.1),rr(1,3),vz*rr(.5,1.1),rr(.02,.055))}
 if(C.air[k]<-.8){const v=-C.air[k];puff(X,y,Z,v*3.2,0,0);const n=loud();if(v>1.4&&n&&!(now-C.slam<180)){C.slam=now;n.hit?.({speed:v,kind:'ground',zone:'floor',step:0,met:[],p:[X,y,Z]})}}C.air[k]=0
}
// Своя снежная пыль игры летит из-под задних колёс, в кувырке ей неоткуда взяться.
const fx0=winterFX;winterFX=(t,dt)=>{const v=state.v;if(C.mode)state.v=0;fx0(t,dt);state.v=v;if(C.mode)snowU.loc.value.set(at.p[0],at.p[2],Math.sin(state.yaw),Math.cos(state.yaw))};
const press0=pressSnow;pressSnow=t=>{if(C.mode){last=null;C.printTick=true;print3();return}press0(t)};
function homeShade(){if(shade&&shade.parent!==auto.root){auto.root.add(shade);shade.position.copy(shadeHome.p);shade.quaternion.copy(shadeHome.q);shade.scale.copy(shadeHome.s);shade.material.opacity=shadeHome.o}auto.effects.mesh.visible=auto.effects.enabled||auto.lift>.02}
function pose3(dt){
 const root=auto.root;
 if(C.mode){
  const s=sample(C.rec,C.tau);root.quaternion.set(...s.q);v3.set(0,B.h,0).applyQuaternion(root.quaternion);root.position.set(s.p[0]-v3.x,s.p[1]-v3.y,s.p[2]-v3.z);
  const k=Math.exp(-C.tau*9);auto.body.rotation.set(C.pitch*k,0,C.roll*k);auto.body.position.y=bodyY+C.up*k;
  const L=C.rec.s.lost;auto.wheels.forEach((w,i)=>{const y=base[i].y+(L[i]&&lost[i]?-.04:s.comp[i]);w.mount.position.y+=(y-w.mount.position.y)*ease3(30,dt)});
  const fwd=mul(mat(s.q),[0,0,-1]),v=dot(fwd,s.v);C.wheel=(s.down>1?v:(C.wheel??v)*Math.exp(-dt*.6));for(const w of auto.wheels)w.wheel.rotation.x=(w.wheel.rotation.x-C.wheel*dt*crashWorld.rate/.32)%(2*pi);
  if(shade){
   const g=height(s.p[0],s.p[2]),h=Math.max(0,s.p[1]-B.h-g);if(shade.parent!==scene)scene.add(shade);
   const up=Math.abs(s.up);shade.quaternion.setFromAxisAngle(UP3,state.yaw).multiply(q3.setFromAxisAngle(v4.set(1,0,0),-pi/2));shade.position.set(s.p[0],Math.max(g,0)*.8+.05,s.p[2]);shade.scale.set(shadeHome.s.x*(.75+.25*up),shadeHome.s.y,1);shade.material.opacity=shadeHome.o*Math.exp(-h*1.3)*(.55+.45*up)
  }
  auto.effects.mesh.visible=auto.effects.mesh.visible&&s.up>.9&&s.p[1]<B.h+.4;return
 }
 homeShade();root.rotation.z=0;
 // Без колеса угол висит на пружинах: теряет три четверти высоты ступицы над снегом.
 let dy=0,roll=0,pitch=0;lost.forEach((l,i)=>{if(!l)return;const d=.165,x=base[i].x,z=base[i].z;dy-=d/4;roll+=d/4/x;pitch-=d/4/z});
 if(roll||pitch){root.quaternion.multiply(q3.setFromEuler(new T.Euler(pitch,0,-roll,'YXZ')));root.position.y+=dy}
 const j=C.join;
 if(weight){body3(dt,j);return}
 if(j){
  if(!j.d){j.d=root.quaternion.clone().invert().multiply(j.q);j.o=j.p.sub(root.position)}
  j.t+=dt;const k=1-smooth(j.t,0,.35);if(k<=0){C.join=null;auto.wheels.forEach((w,i)=>w.mount.position.copy(base[i]))}
  else{root.quaternion.multiply(q3.identity().slerp(j.d,k));root.position.addScaledVector(j.o,k);auto.wheels.forEach((w,i)=>w.mount.position.y+=(base[i].y-w.mount.position.y)*ease3(9,dt))}
 }
}
// ---------- Новый вес в обычной езде: кузов на пружинах ----------
// Только показ: drive.js, занос и сцепление не меняются. y — ход кузова, p — клевок, r — крен; z — ход колёс по неровностям.
// Частоты настоящего седана: ход 1,4 Гц, клевок 1,4 Гц, крен 1,8 Гц, затухание 0,3: после толчка два-три видимых качка.
const sway={y:0,p:0,r:0,vy:0,vp:0,vr:0,z:[0,0,0,0],u:[0,0,0,0],x:1e9,zz:0};
function calm(){Object.assign(sway,{y:0,p:0,r:0,vy:0,vp:0,vr:0,z:[0,0,0,0],u:[0,0,0,0],x:1e9});auto.body.position.y=bodyY;rubbing.t=-1e9;Object.assign(push3,{x:0,y:0,z:0,vx:0,vy:0,vz:0,n:0,vn:0,l:0,vl:0,on:false});auto.wheels.forEach((w,i)=>base[i]&&w.mount.position.copy(base[i]))}
// Длинные волны укатанной дороги, метры: на виде их нет, но кузов их чувствует.
const wave=(x,z)=>.013*Math.sin(.52*x+.33*z)+.010*Math.sin(.41*z-.36*x+1.3)+.008*Math.sin(.95*z+.6*x);
const HEAVE=8.8,SOFT=.32,DYN={x:.73,z:1.37,ir:.37,ip:1.79};
function swayStep(dt){
 if(!(dt>1e-4))return;
 const a=state,q=a.ride,s=Math.sin(a.yaw),c=Math.cos(a.yaw),v=Math.hypot(a.v,a.side),shop=isShopPoint(a.x,a.z),soft=rideCar().soft,w=sway;
 // Прыжок (возврат, телепорт) — без толчка.
 const jump=Math.hypot(a.x-w.x,a.z-w.zz)>4;w.x=a.x;w.zz=a.z;
 const u=auto.wheels.map((o,i)=>{const X=a.x+base[i].x*c+base[i].z*s,Z=a.z+base[i].z*c-base[i].x*s;if(shop)return[0,0];const d=.24*(driftDepth(X,Z)-.115)*(1-.5*Math.max(0,snowSample(X-s*.22,Z-c*.22)));return[d,d+wave(X,Z)]});
 const n=Math.max(1,Math.ceil(dt*180)),h=dt/n,K=HEAVE*HEAVE/4,D=2*SOFT*HEAVE/4,near=ease3(26,dt);
 const gr=.0118*soft,gp=.0072*soft,wr=K*4*DYN.x*DYN.x/DYN.ir*1.25,wp=K*4*DYN.z*DYN.z/DYN.ip;
 if(jump){w.u=u.map(o=>o[1]);w.z=u.map(o=>o[0])}
 const du=u.map((o,i)=>(o[1]-w.u[i])/dt);
 for(let k=0;k<n;k++){
  let fy=0,fr=0,fp=0;for(let i=0;i<4;i++){const X=base[i].x,Z=base[i].z,U=w.u[i]+=du[i]*h,F=K*(U-(w.y+w.r*X-w.p*Z))+D*(du[i]-(w.vy+w.vr*X-w.vp*Z));fy+=F;fr+=F*X;fp-=F*Z}
  w.vy+=fy*h;w.vr+=(fr/DYN.ir-.25*wr/1.25*w.r+wr*lim(q.ay,-9,9)*gr)*h;w.vp+=(fp/DYN.ip+wp*lim(q.ax,-9,9)*gp)*h;
  w.y+=w.vy*h;w.r+=w.vr*h;w.p+=w.vp*h
 }
 // Упоры подвески.
 for(const [k,m] of [['y',.085],['p',.13],['r',.13]])if(Math.abs(w[k])>m){w[k]=Math.sign(w[k])*m;w['v'+k]*=-.15}
 for(let i=0;i<4;i++)w.z[i]+=(u[i][0]-w.z[i])*near
}
function body3(dt,j){
 const root=auto.root,w=sway,tilt=view===1?.4:1;
 if(!active||walking&&!j&&Math.abs(state.v)<.1&&Math.abs(w.vy)+Math.abs(w.vp)+Math.abs(w.vr)<.002||truckMode){if(!active)auto.body.position.y=bodyY;if(truckMode||!active)return}
 if(j&&!j.d){ // из сцены в обычную езду: кузов сохраняет наклон и продолжает качаться
  j.d=1;const e=new T.Euler().setFromQuaternion(q3.copy(root.quaternion).invert().multiply(j.q),'YXZ'),M=mat(at.q),l=tmul(M,at.w);
  j.o=j.p.clone().sub(root.position);Object.assign(w,{p:lim(e.x,-.12,.12),r:lim(e.z-snowRoll,-.12,.12),y:lim(j.p.y-root.position.y,-.08,.08),vp:l[0],vr:l[2],vy:at.v[1],x:1e9});w.from=auto.wheels.map((o,i)=>o.mount.position.y-base[i].y)
 }
 swayStep(Math.min(dt,.05));let k=0;if(j){j.t+=dt;k=1-smooth(j.t,0,.35);if(k<=0)C.join=null;else{root.position.x+=j.o.x*k;root.position.z+=j.o.z*k}}
 auto.body.rotation.z=w.r*tilt+snowRoll;auto.body.rotation.x=w.p*tilt;auto.body.position.y=bodyY+w.y*tilt;
 auto.wheels.forEach((o,i)=>{if(!lost[i])o.mount.position.y=base[i].y+mix(w.z[i],w.from?.[i]??0,k)})
}
// ---------- Тяжёлая камера: один толчок вместо дрожи ----------
// Камера — груз на пружине 0,9 Гц. Машина встала, а камера по инерции подаётся вперёд, кланяется и медленно возвращается.
const push3={x:0,y:0,z:0,vx:0,vy:0,vz:0,n:0,vn:0,l:0,vl:0,on:false,px:0,pz:0,ox:0,oy:0,oz:0};
function rig(dt,gain){
 const r=push3,a=state,s=Math.sin(a.yaw),c=Math.cos(a.yaw),V=C.mode?at.v:[c*a.side-s*a.v,sway.vy*.5,-c*a.v-s*a.side],x=C.mode?at.p[0]:a.x,z=C.mode?at.p[2]:a.z;dt=Math.min(dt,.05);
 if(!r.on||Math.hypot(x-r.px,z-r.pz)>4)r.on=true;else{
  const dx=V[0]-r.ox,dy=V[1]-r.oy,dz=V[2]-r.oz,b=Math.hypot(dx,dy,dz)>1.1?1:0; // толчок, а не газ или тормоз
  if(b){r.vx-=dx*.28;r.vz-=dz*.28;r.vy-=lim(dy*.16,-1.4,1.4);r.vn+=(-dx*s-dz*c)*-.024+lim(dy,-6,6)*-.02;r.vl+=(dx*c-dz*s)*-.018}
 }
 r.px=x;r.pz=z;[r.ox,r.oy,r.oz]=V;
 // Газ и тормоз: камера отстаёт и нагоняет.
 const ax=C.mode?0:lim(a.ride.ax,-8,8)*.045,ay=C.mode?0:lim(a.ride.ay,-8,8)*.018,tx=ax*s-ay*c,tz=ax*c+ay*s,W=5.8,Q=2*.72*W;
 for(let k=0,n=Math.ceil(dt*120),h=dt/n;k<n;k++){
  r.vx+=(W*W*(tx-r.x)-Q*r.vx)*h;r.vz+=(W*W*(tz-r.z)-Q*r.vz)*h;r.vy+=(W*W*(sway.y*.25-r.y)*1.6-Q*1.1*r.vy)*h;r.x+=r.vx*h;r.y+=r.vy*h;r.z+=r.vz*h;
  r.vn+=(-60*r.n-9.5*r.vn)*h;r.vl+=(-60*r.l-9.5*r.vl)*h;r.n+=r.vn*h;r.l+=r.vl*h
 }
 const l=Math.hypot(r.x,r.z),m=l>1.1?1.1/l:1;
 cam.position.x+=r.x*m*gain;cam.position.z+=r.z*m*gain;cam.position.y+=lim(r.y,-.25,.25)*gain;cam.rotateX(lim(r.n,-.06,.06)*(.4+.6*gain));cam.rotateZ(lim(r.l,-.05,.05)*(.4+.6*gain))
}
// Скрежет и замедление для нового звука.
function sound3(){
 const s=noise();if(!s)return;s.rate?.(crashWorld.rate);let v=0,on='';
 if(C.mode){const o=C.rec.scr[Math.max(0,Math.min(C.rec.n-1,Math.round(C.tau/DT)-1))];if(o&&C.tau<C.rec.n*DT)[v,on]=o}else if(performance.now()-rubbing.t<70)({v,on}=rubbing);
 s.scrape?.(v>.4&&s.on!==false?lim(v/15,.05,1)**.7:0,on)
}
const actor0=actor13;
actor13=dt=>{actor0(dt);if((C.mode||C.join||lost.some(Boolean))&&man13.parent===scene&&!walking&&man13.visible){auto.body.updateWorldMatrix(true,false);auto.body.getWorldQuaternion(man13.quaternion)}};
{const f=air.lights;air.lights=()=>{const l=auto.lift;if(C.mode)auto.lift*=smooth(at.up,.5,.9);f();auto.lift=l}}

// ---------- Сломанные ветки ----------
// Машина влетает под ель и ломает нижние ветки: у ствола, в который ударилась, — кругом, у остальных — по своему следу.
// Иначе и удар, и машина после аварии спрятаны в хвое. Дерево рисуется отдельно, из общей рощи уходит под видом восьмой породы без сеток.
const cutTrees=[],NAKED=treeGroups.length;
treeGroups.push([]);midTrees.push([]);distant.push({count:0,setMatrixAt(){},instanceMatrix:{}});
const kind0=t=>t.cut0??t.type,FOLIAGE=[[.35,3],[1,3.6],[.4,4.3],[.4,4.6],[.5,3.7],[4.6,3.9],[3.4,5.8],[3.3,6.3]];
const m5=new T.Matrix4(),TRIM=2.7;
// all — ничего не обрезать, только рисовать отдельно: такое дерево можно качнуть.
function prune(t,path,all){
 const ty=t.type,k=t.height/15;if(ty>(all?7:4)||cutTrees.some(c=>c.t===t))return;
 m5.makeRotationY(t.turn).scale(v3.set(t.size*k,k,t.size*k)).setPosition(t.x,-.14,t.z);const e=m5.elements,meshes=[];
 for(const src of treeGroups[ty]){
  if(!src)continue;if(all){const m=new T.InstancedMesh(src.geometry,src.material,1);m.setMatrixAt(0,m5);m.castShadow=true;m.frustumCulled=false;m.renderOrder=src.renderOrder;scene.add(m);meshes.push(m);continue}
  const G=src.geometry,P=G.attributes.position.array,I=G.index?.array,n=I?I.length:P.length/3,keepI=[];
  for(let i=0;i<n;i+=3){
   const a=I?I[i]:i,b=I?I[i+1]:i+1,c=I?I[i+2]:i+2,y=Math.min(P[a*3+1],P[b*3+1],P[c*3+1])*k-.14;let gone=false;
   if(y<TRIM){const x=(P[a*3]+P[b*3]+P[c*3])/3,z=(P[a*3+2]+P[b*3+2]+P[c*3+2])/3;
    if(Math.max(Math.hypot(P[a*3],P[a*3+2]),Math.hypot(P[b*3],P[b*3+2]),Math.hypot(P[c*3],P[c*3+2]))*t.size*k>.45){if(!path)gone=true;else{const X=e[0]*x+e[8]*z+e[12],Z=e[2]*x+e[10]*z+e[14];gone=path.some(p=>(p.p[0]-X)**2+(p.p[2]-Z)**2<4)}}}
   if(!gone)keepI.push(a,b,c)
  }
  const geo=new T.BufferGeometry();for(const [n,a] of Object.entries(G.attributes))geo.setAttribute(n,a);geo.setIndex(keepI);
  const m=new T.InstancedMesh(geo,src.material,1);m.setMatrixAt(0,m5);m.castShadow=true;m.frustumCulled=false;m.renderOrder=src.renderOrder;scene.add(m);meshes.push(m)
 }
 t.cut0=ty;t.type=NAKED;cutTrees.push({t,meshes,all:!path&&!all,own:!all,m:m5.clone()});if(cutTrees.length>20)grow(cutTrees.shift());treeTick=-100
}
// Точки у обрезанной ели общие с рощей: перед удалением их надо отцепить, иначе роща заново грузится на видеокарту.
function grow(c){c.t.type=c.t.cut0;delete c.t.cut0;for(const m of c.meshes){m.removeFromParent();if(c.own){for(const n in m.geometry.attributes)m.geometry.deleteAttribute(n);m.geometry.dispose()}m.dispose()}treeTick=-100}
// Ствол от удара вздрагивает, крона качается и осыпается.
const rocking=[];
function rock(t,n,v){prune(t,null,true);const c=cutTrees.find(c=>c.t===t);if(!c)return;const l=Math.hypot(n[0],n[2])||1;rocking.push({c,x:-n[0]/l,z:-n[2]/l,a:lim(v*.0013,.004,.034),t:0})}
function rock3(dt){
 for(let i=rocking.length-1;i>=0;i--){const r=rocking[i];r.t+=dt;const a=r.a*Math.exp(-r.t*1.5)*Math.sin(r.t*8.2)*(1+.35*Math.sin(r.t*21)*Math.exp(-r.t*4));m6.makeRotationAxis(v4.set(r.z,0,-r.x),a);m6.elements[12]=r.c.t.x-(m6.elements[0]*r.c.t.x+m6.elements[8]*r.c.t.z);m6.elements[13]=-(m6.elements[1]*r.c.t.x+m6.elements[9]*r.c.t.z);m6.elements[14]=r.c.t.z-(m6.elements[2]*r.c.t.x+m6.elements[10]*r.c.t.z);m6.multiply(r.c.m);for(const m of r.c.meshes){m.setMatrixAt(0,m6);m.instanceMatrix.needsUpdate=true}if(r.t>4||!cutTrees.includes(r.c))rocking.splice(i,1)}
}
const m6=new T.Matrix4();
// Все ели, через ветки которых пройдёт машина.
function breakBranches(r){
 const hit=new Set(r.ev.filter(e=>e.o?.tree&&e.speed>6).map(e=>e.o.tree)),path=[];for(let i=0;i<r.n;i+=6)path.push({p:[r.f[i*ROW],0,r.f[i*ROW+2]]});
 const a=path[0].p,b=path[path.length-1].p,R=Math.hypot(a[0]-b[0],a[2]-b[2])/2+8,near=new Set();
 for(let u=-1;u<=1;u++)for(let v=-1;v<=1;v++)for(const t of forestGrid.get(keyAt((a[0]+b[0])/2+u*R,(a[2]+b[2])/2+v*R))||[])near.add(t);
 for(const t of near)if(hit.has(t))prune(t);else if(t.type<5){const R=FOLIAGE[t.type][1]*t.size*t.height/15*.9+1;if(path.some(p=>(p.p[0]-t.x)**2+(p.p[2]-t.z)**2<R*R))prune(t,path)}
}

// ---------- Камера ----------
let occ=[],small=[],away=[];
// Как в кино: деревья между объективом и машиной на время сцены убираются, потом возвращаются. Те, в которые ударилась, остаются.
function clearView(c,pts){
 const P=[0,0,0],hit=new Set(C.rec.ev.map(e=>e.o?.tree)),trunks=occ.filter(o=>o.tree&&!hit.has(o.tree)).map(o=>o.tree);for(const t of [...small,...trunks]){const cut=cutTrees.find(c=>c.t===t),slim=t.height<7,R=slim?(kind0(t)>5?1.5:2.6)*t.size*t.height/15+.9:.3;
  if(pts.some(p=>{shotAt(c,p.t,p.real,P);const dx=p.p[0]-P[0],dz=p.p[2]-P[2],l=dx*dx+dz*dz,u=lim(((t.x-P[0])*dx+(t.z-P[2])*dz)/l,0,1.1);return u<1.02&&Math.hypot(P[0]+dx*u-t.x,P[2]+dz*u-t.z)<R+u*(slim?1.6:2)})){if(cut)for(const m of cut.meshes)m.visible=false;else{t.cut0=t.type;t.type=NAKED}away.push(t)}}
 if(away.length)treeTick=-100
}
function viewBack(){for(const t of away){const cut=cutTrees.find(c=>c.t===t);if(cut)for(const m of cut.meshes)m.visible=true;else if(t.cut0!==undefined){t.type=t.cut0;delete t.cut0}}if(away.length)treeTick=-100;away=[]}
// Всё, что может загородить кадр: стволы, кроны, стены. Крона — конус, у сосны и берёзы низ голый.
function gather(x,z,R){
 occ=[];small=[];const seen=new Set();
 for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){const c=forestGrid.get(keyAt(x+a*R,z+b*R));if(!c||seen.has(c))continue;seen.add(c);
  for(const t of c)if((t.x-x)**2+(t.z-z)**2<R*R){if(!hardGrid.get(keyAt(t.x,t.z))?.has(t)){small.push(t);continue}const k=t.height/15,ty=kind0(t),[low,R]=FOLIAGE[ty];occ.push({tree:t,x:t.x,z:t.z,r:TRUNK[ty]*t.size*k,h:t.height,lo:cutTrees.some(c=>c.all&&c.t===t)?TRIM:low*k,R:R*t.size*k,thin:ty>5})}}
 for(const o of solids(x,z,R))if(!o.r)occ.push(o)
}
// Насколько отрезок a→b закрыт, 0…1.
function hidden(ax,ay,az,bx,by,bz){
 let h=0;const dx=bx-ax,dz=bz-az,l=dx*dx+dz*dz||1;
 for(const o of occ){
  if(o.hw){ // стена: закрывает, если отрезок проходит её насквозь
   let u0=0,u1=1;const X=ax-o.x,Z=az-o.z;for(const [s,d,h] of [[X*o.c-Z*o.s,dx*o.c-dz*o.s,o.hw],[X*o.s+Z*o.c,dx*o.s+dz*o.c,o.hl]]){if(Math.abs(d)<1e-6){if(Math.abs(s)>h)u1=-1;continue}const a=(-h-s)/d,b=(h-s)/d;u0=Math.max(u0,Math.min(a,b));u1=Math.min(u1,Math.max(a,b))}
   if(u0<u1&&u1<.995&&Math.min(ay+(by-ay)*u0,ay+(by-ay)*u1)<o.top+.1)return 1;continue
  }
  const u=lim(((o.x-ax)*dx+(o.z-az)*dz)/l,0,1);
  const d=Math.hypot(ax+dx*u-o.x,az+dz*u-o.z),y=ay+(by-ay)*u;
  if(u<.97&&d<o.r+.13&&y<o.h)h=Math.max(h,.95);
  if(d<o.R){let L=0;const step=Math.sqrt(l)/14;for(let i=0;i<14;i++){const w=(i+.5)/14,Y=ay+(by-ay)*w;if(Y<o.lo||Y>o.h)continue;if(Math.hypot(ax+dx*w-o.x,az+dz*w-o.z)<o.R*(1-(Y-o.lo)/(o.h-o.lo))*.92)L+=step}if(L)h=Math.max(h,Math.min(.95,L*(o.thin?.08:.55)))}
 }
 for(let k=1;k<8;k++){const u=k/8;if(ay+(by-ay)*u<height(ax+dx*u,az+dz*u)+.1)return 1}
 return h
}
const path3=[];
// Точка, за которой следит камера: машина с опозданием, запись даёт её заранее.
function follow(){
 const r=C.rec,k=[];let x,y,z;path3.length=0;
 for(let t=C.tau;;t+=DT*4){const s=sample(r,Math.min(t,r.n*DT),{p:[],q:[],v:[],w:[],comp:[]});if(x===undefined)[x,y,z]=s.p;const e=ease3(4.5,DT*4);x+=(s.p[0]-x)*e;y+=(s.p[1]-y)*e;z+=(s.p[2]-z)*e;path3.push({t,x,y,z,p:s.p,q:s.q,v:s.v});if(t>=r.n*DT)break}
}
const track3=t=>{const i=lim((t-path3[0].t)/(DT*4),0,path3.length-1),a=path3[Math.floor(i)],b=path3[Math.min(path3.length-1,Math.floor(i)+1)],k=i-Math.floor(i);return[mix(a.x,b.x,k),mix(a.y,b.y,k),mix(a.z,b.z,k)]};
// Облёт: сначала быстрее, потом замирает. Лучший угол приходится на середину сцены.
const sweep=r=>r+2.2*(1-Math.exp(-r*1.1));
function shotAt(c,t,real,out){
 const f=track3(t),e=path3[path3.length-1],k=c.keep,q=c.q+c.turn*(sweep(real)-sweep(C.L)*.5),D=c.d-Math.min(c.push*real,c.d*.22),x=mix(e.x,f[0],k)+Math.sin(q)*D,z=mix(e.z,f[2],k)+Math.cos(q)*D;
 out[0]=x;out[2]=z;out[1]=Math.max(height(x,z),0)+c.h;return out
}
// Что смято, куда это место смотрит и насколько оно важно. Угол кузова видно и с торца, и сбоку.
function wounds(r){
 const list=[],add=(p,n,w,t)=>{n=unit(n);const o=list.find(o=>Math.hypot(o.p[0]-p[0],o.p[2]-p[2])<.7&&dot(o.n,n)>.6);if(o)o.w=Math.max(o.w,w);else list.push({p,n,w,t})};
 for(const e of r.ev){
  if(e.off!==undefined){const o=B.wheels[e.off].r,k=Math.sign(o[0]);add([o[0]+k*.12,o[1],o[2]],[k,0,Math.sign(o[2])*.35],.7,e.t);continue}
  if(e.touch||!e.speed||!e.at||e.n[1]>.6)continue;const v=(e.ground?rough(e):e.speed)*(e.ground&&e.wheel>=0?.5:1);if(v<5)continue; // днище вмятин не показывает, колёса — почти
  const D=e.depth||0,[x,y,z]=[0,1,2].map(k=>e.at[k]+e.n[k]*D),n=[-e.n[0],-e.n[1],-e.n[2]],X=Math.abs(e.at[0])/B.hi[0],Z=(Math.abs(e.at[2]))/B.hi[2];
  if(Math.abs(n[1])<.7){n[0]=Math.sign(x)*Math.max(Math.abs(n[0]),.8*smooth(X,.35,.75));n[2]=Math.sign(z)*Math.max(Math.abs(n[2]),.75*smooth(Z,.6,.9))}
  add([x,y,z],n,Math.min(1.3,(v/CRASH)**1.5),e.t)
 }
 return list.sort((a,b)=>b.w-a.w).slice(0,4)
}
// Доля важности мест удара, которую видно из P: место повёрнуто к камере и ничем не закрыто.
function seen(P,p,M,list,t){
 let a=0,b=0;for(const o of list){if(t<o.t-.05)continue;b+=o.w;const n=mul(M,o.n),c=mul(M,o.p),x=p[0]+c[0]-n[0]*.2,y=Math.max(p[1]+c[1]-n[1]*.2,.25),z=p[2]+c[2]-n[2]*.2,X=P[0]-x,Y=P[1]-y,Z=P[2]-z,f=smooth((n[0]*X+n[1]*Y+n[2]*Z)/(Math.hypot(X,Y,Z)||1),-.05,.55);if(f>0)a+=o.w*f*(1-hidden(P[0],P[1],P[2],x,y,z))}
 return b?a/b:1
}
// Куда полетит оторванное колесо: примерно, без отскоков.
function wheelPath(r){
 const e=r.ev.find(e=>e.off!==undefined);if(!e)return null;const s=sample(r,e.t,{p:[],q:[],v:[],w:[],comp:[]}),o=mul(mat(s.q),B.wheels[e.off].r),out=[];
 for(let t=.1;t<1.3;t+=.15){const k=(1-Math.exp(-t*.5))/.5;out.push({t:e.t+t,x:s.p[0]+o[0]+e.v[0]*k,y:Math.max(.35,s.p[1]+o[1]+e.v[1]*t-4.9*t*t),z:s.p[2]+o[2]+e.v[2]*k})}return out
}
function*aim(){
 follow();const r=C.rec,first=path3[0],end=path3[path3.length-1],mid=path3[path3.length>>1],far=Math.hypot(end.x-first.x,end.z-first.z);
 gather((first.x+end.x)/2,(first.z+end.z)/2,far/2+15);
 // Сторона удара: у дерева нормаль, у кувырка — куда катится.
 const big=C.key,M0=mat(first.q);let nx=0,nz=0,spot=null;
 const main=r.ev.filter(e=>!e.touch&&!e.ground&&e.speed&&e.t<C.from+.6).sort((a,b)=>b.speed-a.speed)[0];
 if(main){const n=mul(M0,[main.at[0]/B.hi[0]*1.3,0,main.at[2]/B.hi[2]]);nx=n[0];nz=n[2];spot=[main.at[0]*.82,main.at[1]+.1,main.at[2]*.82]}
 if(C.flip||!main){const dx=end.x-first.x,dz=end.z-first.z,l=Math.hypot(dx,dz)||1;if(!main||far>5){nx=dx/l;nz=dz/l}}
 const face=Math.atan2(nx,nz),chase=Math.atan2(cam.position.x-first.x,cam.position.z-first.z),light=Math.atan2(air.dir.x,air.dir.z);
 // Шесть мигов сцены по часам зрителя: замедление учтено.
 const pts=[];{let t=C.tau,real=C.real,k=0;const at=[.3,.2*C.L,.4*C.L,.6*C.L,.8*C.L,C.L].map(v=>Math.max(v,C.real));for(;k<6;real+=DT){while(k<6&&real>=at[k]-1e-6){pts.push({...path3[Math.min(path3.length-1,Math.round((t-C.tau)/(DT*4)))],real:at[k]-Math.max(.3,C.real)});k++}t+=DT*rate(t)}}
 const list=wounds(r),fly=wheelPath(r),went=unit([first.v[0],0,first.v[2]]),ahead=Math.atan2(went[0],went[2]);
 let best=null;const P=[0,0,0];
 for(const wideTry of [0,1,0]){
  for(let a=0;a<30;a++){yield;for(const d of wideTry?[4.2,6,9.5]:C.flip?[7.2,8.8,10.5]:[5.4,6.6,8])for(const h of wideTry?[2.6,4.2]:[.75,1.35,2.2]){
   const q=a*pi/15,off=Math.abs(wrapA(q-face)),c={q,d,h,turn:0,push:0,keep:far>7?.8:.35};
   if(off>2.3)continue;
   let see=0,sum=0,bad=0,quarter=0,hurt=0,near=0,belly=0;
   pts.forEach((p,i)=>{
    if(bad)return;shotAt(c,p.t,p.real,P);
    for(const o of occ)if(!o.hw){const D=Math.hypot(P[0]-o.x,P[2]-o.z);if(D<.8||P[1]>o.lo-.25&&D<o.R*(1-Math.max(0,P[1]-o.lo)/(o.h-o.lo))*.95+.4)bad=1}else{const x=P[0]-o.x,z=P[2]-o.z;if(Math.abs(x*o.c-z*o.s)<o.hw+.6&&Math.abs(x*o.s+z*o.c)<o.hl+.6&&P[1]<o.top+.5)bad=1}
    if(bad)return;
    const M=mat(p.q),W=i<2?1.6:1,b=Math.atan2(M[2],M[8]),flat3=Math.hypot(M[2],M[8]);if(i)quarter+=flat3*Math.abs(Math.sin(2*(Math.atan2(P[0]-p.p[0],P[2]-p.p[2])-b)))/5;hurt+=seen(P,p.p,M,list,p.t)/6;{const X=P[0]-p.p[0],Y=P[1]-p.p[1],Z=P[2]-p.p[2];belly+=Math.max(0,-(M[1]*X+M[4]*Y+M[7]*Z)/Math.hypot(X,Y,Z))/6}for(const [l,w] of [[[0,.15,0],1],[[0,.1,-1],.5],[[0,.1,1],.5],[[0,0,-1.9],.7],[[0,0,1.9],.6],[spot||[0,.6,0],spot?1.8:.6]]){const o=mul(M,l);see+=W*w*(1-hidden(P[0],P[1],P[2],p.p[0]+o[0],Math.max(p.p[1]+o[1],.35),p.p[2]+o[2]));sum+=W*w}
   });
   if(bad)continue;
   for(const p of path3)if(Math.hypot(P[0]-p.p[0],P[2]-p.p[2])<(weight&&C.flip?4.8:3.1)){bad=1;break}
   if(bad)continue;
   see/=sum;const g=Math.exp(-(((off-.95)/.42)**2)),sunny=Math.cos(q-light),front=Math.abs(wrapA(q-ahead));
   // Колесо: в кадре рядом с машиной — хорошо, в объектив — плохо.
   if(fly){let k=0,hit=0;for(const w of fly){const p=path3[lim(Math.round((w.t-C.tau)/(DT*4)),0,path3.length-1)];shotAt(c,p.t,.8,P);const a=Math.atan2(w.x-P[0],w.z-P[2]),b=Math.atan2(p.p[0]-P[0],p.p[2]-P[2]);if(Math.hypot(w.x-P[0],w.z-P[2])<1.7)hit=1;else if(Math.abs(wrapA(a-b))<.42)k++}near=k/fly.length*.7-hit*2.5}
   // Главное — видно место удара. Прямо по ходу в камеру летят обломки, там не стоять.
   const s=see*see*3.2+hurt*(C.flip?2.4:3.4)-(C.flip?0:Math.max(0,.6-hurt)*5+Math.max(0,.6-front)*2.5)+near-belly*2.6+g*(C.flip?1.15:.3)+quarter*.9+sunny*.3+Math.cos(q-chase)*.22+(h<1?.12:h<1.5?.2:0)+(d>6&&d<9?.12:0)-Math.max(0,.85-see)*4;
   if(!best||s>best.s)best={...c,s,see,off,hurt,near,belly}
  }}
  if(best&&best.see>.72)break;
  // В густом ельнике ракурса нет: как в кино, убрать нижние ветки вокруг места и поискать ещё раз.
  if(wideTry){const m=pts[2].p;for(const t of occ.filter(o=>o.tree&&o.lo<TRIM&&o.tree.type<5).map(o=>[Math.min(Math.hypot(o.x-m[0],o.z-m[2]),Math.hypot(o.x-end.x,o.z-end.z)),o.tree]).sort((a,b)=>a[0]-b[0]).slice(0,9)){if(t[0]>13)break;prune(t[1]);yield}gather((first.x+end.x)/2,(first.z+end.z)/2,far/2+15);best=null}
 }
 best||={q:chase,d:7,h:2.2,keep:.8,see:0,off:0,hurt:0,near:0};
 // Медленный облёт в сторону смятого места и лёгкий наезд. Если там что-то мешает — в другую сторону.
 const sg=Math.sign(wrapA(face-best.q))||1;let top=-1;best.turn=0;
 for(const k of [sg,-sg,sg*.5,-sg*.5]){let ok=true;const c={...best,turn:k*.13,push:.3};for(const [t,real] of [[pts[1].t,0],[pts[3].t,C.L*.5],[end.t,C.L],[end.t,C.L+2]]){shotAt(c,t,real,P);if(hidden(P[0],P[1],P[2],end.x,Math.max(end.y,.6),end.z)>.3||occ.some(o=>!o.hw&&Math.hypot(P[0]-o.x,P[2]-o.z)<.7))ok=false}if(!ok)continue;shotAt(c,end.t,C.L,P);const M=mat(end.q),v=Math.abs(Math.sin(2*(Math.atan2(P[0]-end.p[0],P[2]-end.p[2])-Math.atan2(M[2],M[8]))))+(k===sg?.15:0)+Math.abs(k)*.5+seen(P,end.p,M,list,end.t)*3;if(v>top){top=v;best.turn=k*.13;best.push=.3}}
 best.pts=pts;best.t0=C.real;best.look=null;best.list=list;best.lean=!C.flip&&list[0]?[list[0].p[0]*.22,0,list[0].p[2]*.22]:null;C.shot=best
}
const eye3=[0,0,0];
function sceneCam(dt,t){
 const c=C.shot,s=at,real=Math.min(C.real-c.t0,C.L+6);shotAt(c,Math.min(C.tau,path3[path3.length-1].t),C.mode==='lying'?(c.idle=(c.idle||0)+dt,Math.min(C.L-c.t0+c.idle*.6,C.L+7)):real,eye3);
 // Взгляд отстаёт от машины, поэтому она ходит по кадру.
 const g=[s.p[0],Math.max(.45,s.p[1]-.05),s.p[2]];if(c.lean){const o=mul(mat(s.q),c.lean);g[0]+=o[0];g[2]+=o[2]}if(!c.look)c.look=[...g];const e=ease3(C.flip?6:5,dt*(.4+.6*crashWorld.rate));for(let k=0;k<3;k++)c.look[k]+=(g[k]-c.look[k])*e;
 const D=Math.hypot(eye3[0]-c.look[0],eye3[2]-c.look[2]),gone=Math.hypot(g[0]-c.look[0],g[1]-c.look[1],g[2]-c.look[2]),most=D*.12;if(gone>most)for(let k=0;k<3;k++)c.look[k]=g[k]+(c.look[k]-g[k])*most/gone;
 const want=lim(2*Math.atan((C.flip?2.8:2.4)/D)*180/pi*(1.7778/Math.max(1.2,cam.aspect)),24,62);
 c.fov=c.fov?c.fov+(want-c.fov)*ease3(2.5,dt):want+4;
 cam.position.set(eye3[0]+.02*Math.sin(t*1.9),eye3[1]+.018*Math.sin(t*2.7+1),eye3[2]+.02*Math.cos(t*1.6));cam.up.set(0,1,0);cam.lookAt(c.look[0],c.look[1]+.12,c.look[2]);cam.rotateZ(.012*Math.sin(t*1.1));cam.fov=c.fov
}
// Один раз нарисовать всё вокруг, что за кадром: иначе первая смена ракурса спотыкается на загрузке сеток.
let warm=0;
// Генеральная репетиция при загрузке: по машине невидимо бьют, срывают колесо, рисуют обломки, пар и осколки, потом всё чинят.
// Так программы видеокарты и сетки готовы до первой аварии.
function rehearse(){
 const l=look();if(l===stub)return;const m=motor;
 try{
  for(const [p,dir,speed,kind,r] of [[[0,.6,-2.25],[0,0,1],26,'tree',.17],[[.62,.6,-2.25],[0,0,1],20,'tree',.17],[[.8,.5,.3],[-1,0,0],24,'wall',.8],[[-.8,.5,1.9],[1,0,0],18,'post',.15],[[0,.6,2.3],[0,0,-1],22,'wall',.8],[[-.4,1.35,.1],[0,-1,0],20,'ground',.45]]){l.hit({p,dir,speed,kind,r});l.frame(.016)}
  // Ветки перед колесом: three.js собирает тень для колеса отдельно, если перед ним рисовалась ёлка.
  const fir=[...forestGrid.values()].flat().find(t=>t.type<5);if(fir)prune(fir);
  l.wheelOff(0,[0,2,0]);l.wheelOff(3,[0,2,0]);for(let i=0;i<4;i++)l.frame(.03);
  puff(auto.root.position.x,1,auto.root.position.z,9,0,0);fx3(.016);
 }catch(e){console.error('crash.js: репетиция',e)}
 warmUp();for(let i=0;i<3;i++)l.frame(.03);warmUp();l.reset();while(cutTrees.length)grow(cutTrees.pop());motor=m
}
function warmUp(){const off=[];scene.traverse(o=>{if(o.frustumCulled&&o.geometry){o.frustumCulled=false;off.push(o)}});ren.shadowMap.needsUpdate=true;post.render(scene,cam);for(const o of off)o.frustumCulled=true}
const cam0=camera;
camera=(dt,t)=>{
 if(active&&++warm===4){const t=performance.now();rehearse();window.crashScene.warmed=Math.round(performance.now()-t)}
 pose3(dt);fx3(dt*crashWorld.rate);rock3(dt*crashWorld.rate);look().frame(dt*crashWorld.rate);sound3();
 const scene3=C.shot&&(C.mode==='crash'&&C.cut||C.mode==='lying')&&active&&!walking;
 if(scene3){
  sceneCam(dt,t);weight?rig(dt,.35):jar(dt);cam.position.y-=snowH;
  cam.updateProjectionMatrix();sky.position.copy(cam.position);world.visible=Math.abs(cam.position.x)<392&&cam.position.z>-395;drawTrees(t);pressSnow(t*1000);updatePatches(t*1000);winterFX(t,dt);return
 }
 cam0(dt,t);
 if(!active||walking)return;if(weight){rig(dt,view===1?.3:1);cam.updateProjectionMatrix()}else if(jar(dt))cam.updateProjectionMatrix()
};
function jar(dt){
 shake.t+=dt;const a=shake.a*Math.exp(-shake.t*7.5);if(a<.004)return false;const w=shake.t*62;
 cam.translateX(.075*a*shake.s*Math.sin(w));cam.translateY(.06*a*Math.sin(w*1.31+1));cam.rotateZ(.016*a*shake.s*Math.sin(w*.83));cam.rotateX(.009*a*Math.sin(w*1.13));return true
}

// ---------- Снег из-под машины и с дерева ----------
const SN=420,sPos=new Float32Array(SN*3),sLife=new Float32Array(SN),sn=Array.from({length:SN},()=>({t:0}));let sAt=0;
const snowGeo=new T.BufferGeometry();snowGeo.setAttribute('position',new T.BufferAttribute(sPos,3));snowGeo.setAttribute('life',new T.BufferAttribute(sLife,1));{const m=new T.Points(snowGeo,plume.material);m.frustumCulled=false;m.renderOrder=6;scene.add(m)}
const CN=170,clods=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),new T.MeshLambertMaterial({color:0xe9f1fb,flatShading:true}),CN),cl=Array.from({length:CN},()=>({t:0}));let cAt=0;
clods.frustumCulled=false;clods.castShadow=true;clods.instanceMatrix.setUsage(T.DynamicDrawUsage);{const m=new T.Matrix4().makeScale(0,0,0);for(let i=0;i<CN;i++)clods.setMatrixAt(i,m)}scene.add(clods);
const rr=(a,b)=>a+(b-a)*Math.random();
function flake(x,y,z,vx,vy,vz,k,life=1,g=4.4){const f=sn[sAt=(sAt+1)%SN];f.x=x;f.y=y;f.z=z;f.vx=vx;f.vy=vy;f.vz=vz;f.k=k;f.t=1;f.d=1.15/life;f.g=g}
function clod(x,y,z,vx,vy,vz,r){const f=cl[cAt=(cAt+1)%CN];f.x=x;f.y=y;f.z=z;f.vx=vx;f.vy=vy;f.vz=vz;f.r=r;f.t=rr(2.5,4.5);f.a=rr(0,6);f.w=rr(-9,9)}
// Удар по снегу: облако и комья. power — м/с.
function puff(x,y,z,power,vx=0,vz=0,n=lim(Math.round(power*1.1),2,30)){
 const s=Math.min(5.5,1+power*.18);for(let i=0;i<n;i++){const a=rr(0,6.283),r=rr(.2,1)*s;flake(x+Math.cos(a)*.35,y+rr(-.1,.3),z+Math.sin(a)*.35,Math.cos(a)*r+vx,rr(.6,1)*s*.75,Math.sin(a)*r+vz,rr(.45,1)*lim(power/9,.35,1),rr(.8,1.7),3.4)}
 if(n>3)for(let i=0;i<Math.min(16,power*.8);i++){const a=rr(0,6.283),r=rr(.5,1)*s;clod(x,y+.1,z,Math.cos(a)*r*1.1+vx,rr(1,2.6)*Math.min(2,s*.5),Math.sin(a)*r*1.1+vz,rr(.015,.05))}
}
// Машина встала, а снег из-под неё летит дальше: веер вперёд по ходу и в стороны.
function splash(e){
 const s=at,M=mat(s.q),V=Math.hypot(s.v[0],s.v[2])||1,n=Math.min(56,Math.round(e.speed*3)),k=lim(e.speed/18,.4,1);
 for(let i=0;i<n;i++){const o=mul(M,[rr(-.95,.95),-B.h+.12,rr(-2.1,.4)]),u=rr(.2,.75),a=rr(-.8,.8);flake(s.p[0]+o[0],Math.max(.08,height(s.p[0]+o[0],s.p[2]+o[2])+.1),s.p[2]+o[2],s.v[0]*u+s.v[2]*a*.5,rr(.5,3.2)*k,s.v[2]*u-s.v[0]*a*.5,rr(.4,.95)*k,rr(.8,1.6),5);if(i%2)clod(s.p[0]+o[0],.12+Math.max(0,height(s.p[0]+o[0],s.p[2]+o[2])),s.p[2]+o[2],s.v[0]*u*.9+s.v[2]*a*.4,rr(1,3.8)*k,s.v[2]*u*.9-s.v[0]*a*.4,rr(.02,.065))}
}
// С кроны осыпается снег: сначала комья, следом пыль.
const falls=[];
function crown(o,v){const t=o.tree;if(t)falls.push({x:t.x,z:t.z,h:t.height,lo:(kind0(t)===5?6.4:kind0(t)>5?4:1.9)*t.height/15,R:(kind0(t)>5?1.3:2.4)*t.size*t.height/15,left:lim(v*4.5,20,110),t:0})}
const m4=new T.Matrix4(),q5=new T.Quaternion(),ax=new T.Vector3();
function fx3(dt){
 if(!dt)return;
 for(let i=falls.length-1;i>=0;i--){const f=falls[i];f.t+=dt;if(f.t<.1)continue;let n=Math.min(f.left,Math.ceil(dt*85*Math.exp(-f.t*.9)));f.left-=n;while(n-->0){const a=rr(0,6.283),r=Math.sqrt(Math.random())*f.R,y=f.lo+rr(0,Math.min(5,f.h*.4));if(Math.random()<.35)clod(f.x+Math.cos(a)*r,y,f.z+Math.sin(a)*r,rr(-.4,.4),-1,rr(-.4,.4),rr(.015,.055));else flake(f.x+Math.cos(a)*r,y,f.z+Math.sin(a)*r,rr(-.5,.5),-rr(.6,2),rr(-.5,.5),rr(.4,.85),2.6,2.2)}if(f.left<=0||f.t>3)falls.splice(i,1)}
 for(let i=0;i<SN;i++){const f=sn[i];if(f.t<=0){sLife[i]=0;continue}f.t=Math.max(0,f.t-dt*f.d);f.vy-=dt*f.g;const k=Math.exp(-dt*1.3);f.vx*=k;f.vz*=k;f.vy*=Math.exp(-dt*.8);f.x+=f.vx*dt;f.z+=f.vz*dt;f.y=Math.max(height(f.x,f.z)+.08,f.y+f.vy*dt);sPos[i*3]=f.x;sPos[i*3+1]=f.y;sPos[i*3+2]=f.z;sLife[i]=f.t*f.k}
 snowGeo.attributes.position.needsUpdate=snowGeo.attributes.life.needsUpdate=true;
 let any=false;for(let i=0;i<CN;i++){const f=cl[i];if(f.t<=0)continue;any=true;f.t-=dt;f.vy-=9.8*dt;f.x+=f.vx*dt;f.z+=f.vz*dt;f.y+=f.vy*dt;const g=height(f.x,f.z)+.04;if(f.y<g){f.y=g;f.vy=f.vy<-1.5?-f.vy*.15:0;f.vx*=.4;f.vz*=.4;f.w*=.4}f.a+=f.w*dt;const far=Math.hypot(f.x-cam.position.x,f.y-cam.position.y,f.z-cam.position.z),s=f.r*Math.min(1,f.t*2)*smooth(far,1.8,4);m4.compose(ax.set(f.x,f.y,f.z),q5.setFromAxisAngle(v4.set(Math.sin(i),.3,Math.cos(i)).normalize(),f.a),v3.set(s*(1+.4*Math.sin(i*3)),s*.7,s*(1+.4*Math.cos(i*5))));clods.setMatrixAt(i,m4)}
 if(any)clods.instanceMatrix.needsUpdate=true
}

// ---------- R и докатка ----------
let tipOn='';
const tipBox=document.createElement('div');tipBox.id='crash-tip';tipBox.className='ui';tipBox.hidden=true;document.body.append(tipBox);
function tip(why,what){const s=why?why+'|'+what:'';if(s===tipOn)return;tipOn=s;tipBox.hidden=!s;if(s)tipBox.innerHTML='<b>'+why+'</b><span><kbd>R</kbd>'+what+'</span>'}
const nearest0=nearest;
nearest=()=>{
 const had=lost.some(Boolean);clear3();calm();C.moved=null;
 lost.forEach((l,i)=>{if(l){lost[i]=0;spare[i]=1;look().spare(i)}});feel();
 nearest0();settle46();motor=true;
 if(had)setTimeout(()=>notice('Докатка  ·  до 60 км/ч'),0)
};
const garage0=enterGarage;enterGarage=(...a)=>{clear3();C.moved=null;return garage0(...a)};
const rebuild0=rebuild;rebuild=()=>{if(C.mode)clear3();homeShade();rebuild0();measure();whole()};
// «Всё целое»
function whole(){dmg.fill(0);lost=[0,0,0,0];spare=[0,0,0,0];lastHit=null;warned='';look().reset();while(cutTrees.length)grow(cutTrees.pop());feel()}

// ---------- Свои препятствия у кольца ----------
const at3=(i,off,fwd=0)=>{const p=loop[i],f=curveFrame(loop,i,true);return{x:p.x+f.x*off-Math.sin(f.yaw)*fwd,z:p.z+f.z*off-Math.cos(f.yaw)*fwd,yaw:f.yaw}};
// Куча: снег, который сгрёб грейдер. Тот же материал, что у сугробов посёлка.
function pile(i,off,h,w=1.75,l=4.2){
 const {x,z,yaw}=at3(i,off),p={x,z,yaw,h,w,l,c:Math.cos(yaw),s:Math.sin(yaw)};piles.push(p);
 const pos=[],uv=[],idx=[],nx=30,nz=56;
 for(let v=0;v<=nz;v++)for(let u=0;u<=nx;u++){const a=(2*u/nx-1)*w,b=(2*v/nz-1)*l,X=x+a*p.c+b*p.s,Z=z-a*p.s+b*p.c;pos.push(X,pileAt(p,X,Z)-.03,Z);uv.push(9,Z);if(u&&v){const k=v*(nx+1)+u;idx.push(k-nx-2,k-1,k-nx-1,k-1,k,k-nx-1)}}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();const m=new T.Mesh(g,roadMat);m.renderOrder=12;scene.add(m);return p
}
function prop(m,x,y,z,yaw){m.position.set(x,y,z);m.rotation.y=yaw;m.traverse(o=>{if(o.isMesh)o.castShadow=o.receiveShadow=true});scene.add(m)}
const lam=c=>new T.MeshLambertMaterial({color:c}),box3=(w,h,d,c)=>new T.Mesh(new T.BoxGeometry(w,h,d),c);
// Низкий край: снятый бордюр, занесённый снегом. Стена: ряд бетонных плит забора.
function kerb(x,z,yaw,hl){
 const g=new T.Group(),stone=lam(0x8d949c),white=lam(0xe6eef8);
 for(let k=-hl;k<hl-.1;k+=1.5){const b=box3(.56,.42,1.46,stone);b.position.set(0,.09,k+.75);g.add(b);const c=box3(.58,.05,1.36+Math.sin(k*7)*.08,white);c.position.set(.01,.32,k+.75);g.add(c)}
 prop(g,x,0,z,yaw);own.push({x,z,hw:.29,hl,yaw,c:Math.cos(yaw),s:Math.sin(yaw),top:.33,kind:'wall'})
}
function fence(x,z,yaw,hl){
 const g=new T.Group(),slab=lam(0xa3a9ae),edge=lam(0x8a9197),white=lam(0xe9f1fb);
 for(let k=-hl;k<hl-.1;k+=3){const b=box3(.16,2.1,2.86,slab);b.position.set(0,1.02,k+1.5);g.add(b);for(const y of [.55,1.5]){const r=box3(.2,.09,2.6,edge);r.position.set(0,y,k+1.5);g.add(r)}const p=box3(.26,2.24,.24,edge);p.position.set(0,1.05,k);g.add(p);const c=box3(.24,.07,2.9,white);c.position.set(0,2.1,k+1.5);g.add(c)}
 {const p=box3(.26,2.24,.24,edge);p.position.set(0,1.05,hl);g.add(p)}
 prop(g,x,0,z,yaw);own.push({x,z,hw:.13,hl:hl+.12,yaw,c:Math.cos(yaw),s:Math.sin(yaw),top:2.1,kind:'wall'})
}

// ---------- Готовые случаи: машина честно едет сама и приходит в точку с нужной скоростью ----------
let pilot=null,ride3=null;
{const step=carPhysics.step;carPhysics.step=(s,p,u,g,dt)=>step(s,p,pilot?{...u,...pilot.u,manual:false,clutch:false,shift:false,straight:false}:u,g,dt)}
// Скорость, с которой надо идти за left метров до цели. На снегу Mark II набирает около 2,6 м/с².
const pace=(v,left)=>Math.sqrt(Math.max(9,v*v-5.2*Math.max(0,left)));
function go(c){
 clear3();whole();calm();const dx=-Math.sin(c.yaw),dz=-Math.cos(c.yaw),v=c.v/KMH;c.run=Math.min(c.run,(v*v-Math.max(3,v-6)**2)/5.2);
 if(walking){walking=false;document.exitPointerLock?.()}
 Object.assign(state,{x:c.x-dx*c.run,z:c.z-dz*c.run,yaw:c.yaw,v:pace(v,c.run),side:0,spin:0,steer:0});
 last=null;chain=0;motor=true;manual=false;hoodOpen=false;C.moved=null;carPhysics.reset(state);state.ride.gear=0;settle46();homeShade();
 pilot={c,dx,dz,v,u:{gas:1,brake:0,hand:0,steer:0},psi:0,step(dt){
  const p=pilot,left=(c.x-state.x)*dx+(c.z-state.z)*dz,off=(state.x-c.x)*-dz+(state.z-c.z)*dx,want=pace(v,left);
  if(left<-(c.past||3)||c.turn&&left<-14){pilot=null;return}
  const turn=c.turn?c.turn*smooth(1-(left-c.turnTo)/(c.turnFrom-c.turnTo),0,1):0,spin=c.turn?(turn-p.psi)/dt:0;
  // У самой цели поза ставится точно, без остатков от частоты кадров: один и тот же случай кончается одинаково.
  if(c.at!==undefined&&left-want*dt<=c.at)return meet(c,dx,dz,v);
  p.u.gas=c.turn&&left<c.turnFrom?0:want>state.v-.3?1:.25;p.u.hand=+(!!c.turn&&left<c.turnFrom);p.u.steer=c.turn&&left<c.turnFrom?Math.sign(c.turn):lim(wrapA(c.yaw-state.yaw)*4+off*.12,-1,1);
  drive0(dt);if(!pilot||C.mode)return;
  // Поправка: скорость и направление держатся заданными, чтобы случай повторялся одинаково.
  const V=c.turn&&left<0?Math.hypot(state.v,state.side):want,yaw=c.yaw+turn;p.psi=turn;
  state.yaw+=wrapA(yaw-state.yaw)*(c.turn?1:ease3(6,dt));state.v=V*Math.cos(yaw-c.yaw);state.side=V*Math.sin(yaw-c.yaw);state.spin=spin;
  const k=off*ease3(3,dt);state.x+=dz*k;state.z-=dx*k
 }}
}
function meet(c,dx,dz,v){
 const yaw=c.yaw+(c.turn||0),r=yaw-c.yaw;Object.assign(state,{x:c.x-dx*c.at,z:c.z-dz*c.at,v:v*Math.cos(r),side:v*Math.sin(r),spin:c.spin||0});state.yaw+=wrapA(yaw-state.yaw);
 gx=1e9;center(state.x,state.z);field.x=1e9;const S=Math.sin(yaw),K=Math.cos(yaw);let y=0;for(const b of base)y+=wheelH(state.x+b.x*K+b.z*S,state.z+b.z*K-b.x*S)/4;
 const s=record(crashBody.lift({x:state.x,z:state.z,yaw,v:state.v,side:state.side,spin:state.spin,lost},B,y));start(c.mild?'loose':'crash',s,{pitch:snowPitch+sway.p,roll:snowRoll+sway.r,y:snowH+sway.y-y})
}
const along=(x,z,yaw,left,back)=>({x:x+Math.sin(yaw)*back-Math.cos(yaw)*left,z:z+Math.cos(yaw)*back+Math.sin(yaw)*left,yaw});
const pine=()=>{let b=null,l=9;for(const c of [hardGrid.get(keyAt(-307.1,-338.7))||[]])for(const t of c){const d=Math.hypot(t.x+307.1,t.z+338.7);if(d<l){l=d;b=t}}return b};
const intoTree=(v,left=0)=>{const t=pine(),yaw=.697;return{...along(t.x,t.z,yaw,left,2.33+treeSolid(t).r),v,run:39,mild:v<60,at:v<60&&!weight?undefined:.03}};
const CASES=[
 ['Дерево в лоб 40',()=>intoTree(40)],['60',()=>intoTree(61)],['90',()=>intoTree(90)],['Дерево углом',()=>intoTree(72,.62)],
 ['Стена вскользь',()=>{const w=own.find(o=>o.top===2.1),yaw=w.yaw+.27;return{...along(w.x,w.z,w.yaw,-1.62,3.5),yaw,v:70,run:25,past:12}}],
 ['Боком в вал',()=>{const p=at3(1098,0,47);return{...p,v:weight?110:92,run:44,turn:1.5,turnFrom:17,turnTo:3,at:2.5}}],
 ['Боком о край',()=>{const k=own.find(o=>o.top===.33);return{x:k.x,z:k.z,yaw:k.yaw-pi/2,v:weight?79:63,run:40,turn:pi/2,turnFrom:15,turnTo:2.6,at:1.2}}],
 ['На кучу боком',()=>{const p=piles[0];return{...along(p.x,p.z,p.yaw,1.02,4),yaw:p.yaw,v:weight?70:67,run:38,at:3}}]
];
let lastCase=null;
function play4(n){lastCase=n;go(CASES[n][1]());draw()}

// ---------- Панель прототипа ----------
document.head.insertAdjacentHTML('beforeend',`<style>
#crash-panel{position:fixed;z-index:5;left:47.5%;bottom:calc(var(--u)*1.2);translate:-50% 0;width:max-content;display:grid;gap:.45em;justify-items:center;padding:.6em .8em;border-radius:.6em;background:#0a2460e6;box-shadow:inset 0 0 0 2px var(--line);font-size:max(12px,calc(var(--u)*.8));transition:opacity .2s;pointer-events:auto;cursor:default;user-select:none;max-width:calc(var(--u)*65)}
#crash-panel[hidden]{display:none}
#crash-panel>div{display:flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:.35em .4em}
#crash-panel button{padding:.36em .55em;font:600 1em/1.2 "Segoe UI",sans-serif;white-space:nowrap}
#crash-panel button+button.join{margin-left:-.2em}
#crash-panel em{font-style:normal;color:#c9d9fb;margin:0 .1em 0 .7em}#crash-panel em:first-child{margin-left:0}
#crash-panel output{color:#eef4ff;font:600 1em/1.3 "Segoe UI",sans-serif;text-align:center}
#crash-panel kbd{font-size:.85em}
#crash-tip{position:fixed;z-index:4;left:50%;top:calc(var(--u)*10);translate:-50% 0;display:grid;justify-items:center;gap:.5em;padding:.8em 1.5em;border-radius:.5em;background:var(--bone);color:var(--ink);box-shadow:inset 0 0 0 2px var(--bone),inset 0 0 0 4px var(--ink);pointer-events:none}
#crash-tip b{font:400 calc(var(--u)*1.7)/1.1 Russo,sans-serif}#crash-tip span{display:flex;gap:.6em;align-items:center;font-size:1.1em;font-weight:600}
#crash-tip kbd{background:var(--ink);color:#fff}
body.crash-scene :is(#hud,#crash-panel,#crash-tip){opacity:0!important;pointer-events:none!important}#hud{transition:opacity .2s}
body.crash-panel #ride .keys{display:none}body.crash-panel :is(#hint,#notice){bottom:calc(var(--crash-panel) + var(--u)*2.4)}
</style>`);
const panel=document.createElement('div');panel.id='crash-panel';panel.className='ui';
panel.innerHTML=`<div>${CASES.map((c,i)=>`<button class="pickable${i===1||i===2?' join':''}" data-case="${i}">${c[0]}</button>`).join('')}<button class="pickable" data-whole>Всё целое</button></div>
<div><em>Вес</em><button class="pickable" data-weight="">прежний</button><button class="pickable" data-weight="1">новый</button><em data-noise>Звук</em><button class="pickable" data-sound="">прежний</button><button class="pickable" data-sound="1">новый</button><em></em><button class="pickable" data-day="1">День</button><button class="pickable" data-day="0">Ночь</button><em><kbd>7</kbd> повторить</em><em><kbd>8</kbd> вес</em><em><kbd>9</kbd> скрыть</em></div>
<div><output></output></div>`;
document.body.append(panel);new ResizeObserver(()=>document.body.style.setProperty('--crash-panel',panel.offsetHeight+'px')).observe(panel);
let shown=true,dayNow=true;
function showPanel(on){shown=on;panel.hidden=!on;document.body.classList.toggle('crash-panel',on)}
function setDay(on){
 dayNow=on;const hour=on?12.4:22.5;mskHour=()=>hour;next12=-1;auto.headlights=cfg().lightsOn=!on;
 // Погода с настоящего расписания, но выбрана ясная: иначе сцену закроет метель.
 const now=Date.now();let t=now;for(let h=0;h<200;h++){const d=now+h*6e5;if([0,3e5,6e5].every(k=>weather.at(d+k).frost>.6||on===false&&weather.at(d+k).snow<.3)){t=d;break}}
 weather.clock=()=>t
}
// «Вес»: прежний счёт и показ оставлены целиком, чтобы сравнить одним нажатием.
function setWeight(on){if(C.mode)nearest();weight=on;shape();calm()}
function draw(){
 const l=look(),set=(q,f)=>panel.querySelectorAll(q).forEach(b=>b.setAttribute('aria-pressed',f(b)));
 set('[data-case]',b=>+b.dataset.case===lastCase);set('[data-weight]',b=>!!b.dataset.weight===weight);set('[data-sound]',b=>!!b.dataset.sound===!!loud());panel.querySelectorAll('[data-sound]').forEach(b=>b.disabled=!noise());set('[data-day]',b=>!!+b.dataset.day===dayNow);
 const s=[],st=l.state?.();if(st)s.push(st.text??st);
 if(lastHit)s.push('удар '+Math.round(lastHit.v*KMH)+' км/ч, '+HIT[lastHit.kind]);
 lost.forEach((x,i)=>x&&s.push(ZONES[6+i]+' оторвано'));spare.forEach((x,i)=>x&&s.push('докатка '+ZONES[6+i].slice(-2)));
 if(drv.power<1&&!lost.some(Boolean))s.push('мотор '+Math.round(drv.power*100)+' %');if(Math.abs(drv.bent)>.003)s.push('тянет '+(drv.bent>0?'влево':'вправо'));if(drv.cap)s.push('до '+Math.round(drv.cap*KMH)+' км/ч');
 const text=s.join('  ·  ')||'машина целая',o=panel.querySelector('output');if(o.textContent!==text)o.textContent=text
}
setInterval(()=>{if(shown&&!document.hidden)draw()},300);
// Кнопки не забирают фокус: иначе ручник (пробел) нажмёт их ещё раз.
panel.addEventListener('mousedown',e=>{e.preventDefault();e.stopPropagation()});
panel.addEventListener('click',e=>{
 const d=e.target.closest('button')?.dataset;if(!d||C.mode==='crash')return;
 if(d.case)play4(+d.case);else if('whole' in d){if(C.mode)nearest();whole();lastCase=null}
 else if('weight' in d)setWeight(!!d.weight);else if('sound' in d){const s=noise();if(s)s.on=!!d.sound}else if(d.day)setDay(!!+d.day);draw()
});
addEventListener('keydown',e=>{
 if(!active||shop||notebook)return;
 const k=e.code;
 if(C.mode==='crash'&&!/^F\d+$|Escape/.test(k)){
  // Первую секунду сцену не пропустить. Потом любая новая клавиша, а зажатая раньше не считается.
  const drive=/^Key[WASD]$|^Arrow|Space/.test(k);e.preventDefault();if(!drive||e.repeat)e.stopImmediatePropagation();
  if(!e.repeat&&C.real>1){if(!drive)e.stopImmediatePropagation();skip();if(k==='KeyR')nearest()}
  return
 }
 if(C.mode==='lying'&&!/^Key[RCFJ]$|^F\d+$|Escape|^Digit/.test(k)){e.preventDefault();e.stopImmediatePropagation();return}
 if(e.repeat||walking&&k!=='Digit7')return;
 if(k==='Digit7'){e.stopImmediatePropagation();play4(lastCase??2)}
 else if(k==='Digit8'){e.stopImmediatePropagation();setWeight(!weight);draw();notice('Вес  ·  '+(weight?'новый':'прежний'))}
 else if(k==='Digit9'){e.stopImmediatePropagation();showPanel(!shown)}
},true);

// ---------- Старт ----------
pile(1088,4.75,1.2);pile(1134,-6.4,.95,1.9,3.6);pile(1238,-5.2,1.05);
// Напротив въезда на кольцо: проскочил перекрёсток боком и нашёл бордюр. Место для кувырка расчищено.
{const p=at3(1170,0),cut=t=>Math.abs(t.x-p.x)<11&&t.z<p.z-5&&t.z>p.z-25;for(const [k,a] of forestGrid)forestGrid.set(k,a.filter(t=>!cut(t)));for(const s of hardGrid.values())for(const t of s)if(!t.post&&cut(t))s.delete(t);kerb(p.x,p.z-7,pi/2,5)}
{const p=at3(1078,-6.5);fence(p.x,p.z,p.yaw,7.5)}
measure();feel();setDay(true);showPanel(true);draw();
window.crashScene={C,crashH:(x,z)=>height(x,z),now(){const s=sample(C.rec||C.old,C.rec?C.tau:99);return{p:[...s.p],M:mat(s.q)}},seen,wounds,whole,feel,setWheel(i,k){lost[i]=+(k==='lost');spare[i]=+(k==='spare');if(k==='lost')look().wheelOff(i,[1,2,0]);else look().spare(i)},extend,clear3,still,meetTest:c=>{clear3();whole();meet(c,-Math.sin(c.yaw),-Math.cos(c.yaw),c.v/KMH)},CASES,setWeight,sway,push3,get weight(){return weight},rehearse,play:play4,go,skip,own,piles,start,trial,begin3,solids,terrain:(x,z)=>terrain46(x,z),get rec(){return C.rec},get lost(){return lost},get drv(){return drv},get dmg(){return dmg},get B(){return B},setDay,showPanel}
})();

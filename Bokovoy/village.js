// Жизнь в посёлке и у дороги: дым, снежные шапки, следы, заметённые машины, приметные места на кольце.
// Файл подключён раньше game.js. build() вызывается один раз, до того как неподвижные предметы замораживаются.
'use strict';
const village=(()=>{
const G=THREE,WHITE=0xdee8fb,PI2=Math.PI*2;
// Своя случайность: общая rand() сажает лес и снег, её порядок сдвигать нельзя.
let dice=41;
const rnd=()=>(dice=dice*16807%2147483647)/2147483647,range=(a,b)=>a+(b-a)*rnd(),pick=a=>a[Math.floor(rnd()*a.length)];
const wave=(x,z)=>.5*Math.sin(1.31*x+.72*z)+.3*Math.sin(2.93*z-1.74*x+1.3)+.2*Math.sin(5.3*x+4.1*z+.6);
const ease=(x,a,b)=>{const f=Math.max(0,Math.min(1,(x-a)/(b-a)));return f*f*(3-2*f)};

// ── Сборка неподвижного. Всё в куске 60×60 м складывается в одну сетку с цветом в вершинах и рисуется за один вызов.
const bins=new Map(),M=new G.Matrix4(),L=new G.Matrix4(),nm=new G.Matrix3(),v=new G.Vector3(),v2=new G.Vector3(),q=new G.Quaternion(),e=new G.Euler(),s3=new G.Vector3(),col=new G.Color();
let bin='',ox=0,oz=0;
// Встать в точку: дальше координаты предметов отсчитываются от неё.
function go(x,z,ry=0,y=0){M.makeRotationY(ry);M.setPosition(x,y,z);ox=x;oz=z}
const world3=(x,y,z)=>v2.set(x,y,z).applyMatrix4(M).clone();
function bucket(){
 const id=bin||Math.floor((ox+30)/60)+':'+Math.floor((oz+30)/60);
 let b=bins.get(id);if(!b)bins.set(id,b={p:[],n:[],c:[],i:[]});return b
}
function emit(g,c,shade=1){
 const b=bucket(),P=g.attributes.position.array,N=g.attributes.normal.array,base=b.p.length/3;
 L.premultiply(M);nm.getNormalMatrix(L);col.set(c);
 for(let i=0;i<P.length;i+=3){
  v.set(P[i],P[i+1],P[i+2]).applyMatrix4(L);b.p.push(v.x,v.y,v.z);
  v.set(N[i],N[i+1],N[i+2]).applyMatrix3(nm).normalize();b.n.push(v.x,v.y,v.z);
  b.c.push(col.r*shade,col.g*shade,col.b*shade)
 }
 for(const k of g.index.array)b.i.push(k+base);
 fragile20.note(b,base,P.length/3)
}
function put(g,c,x,y,z,w=1,h=1,d=1,rx=0,ry=0,rz=0,shade=1){
 L.compose(v.set(x,y,z),q.setFromEuler(e.set(rx,ry,rz)),s3.set(w,h,d));emit(g,c,shade)
}
const cube=new G.BoxGeometry(),tubes=new Map(),ballGeo=new G.SphereGeometry(1,12,8),knob=new G.SphereGeometry(1,8,5),clod=new G.SphereGeometry(1,6,4),log=new G.CylinderGeometry(1,1,1,6,1,true),disc=new G.CircleGeometry(1,6),spike=new G.ConeGeometry(1,1,5);
const block=(c,...a)=>put(cube,c,...a);
function pole(c,x,y,z,r,h,n=8,top=1,rx=0,ry=0,rz=0){
 const key=n+':'+top;if(!tubes.has(key))tubes.set(key,new G.CylinderGeometry(top,1,1,n));
 put(tubes.get(key),c,x,y,z,r,h,r,rx,ry,rz)
}
function bar(c,a,b,w,h=w){
 v.set(...a);v2.set(...b);const d=v2.sub(v),len=d.length();
 q.setFromUnitVectors(new G.Vector3(0,0,1),d.clone().normalize());
 L.compose(v.addScaledVector(d,.5),q,s3.set(w,h,len));emit(cube,c)
}
// Гладкая поверхность по сетке точек [x,y,z,яркость]. from — точка внутри предмета, от неё считается лицевая сторона.
function sheet(nu,nv,fn,c,{wrap=false,from=null}={}){
 const pts=[],b=bucket(),row=nu+1,base=b.p.length/3,N=new Float32Array(row*(nv+1)*3),tri=[];
 for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++)pts.push(fn(i,j));
 for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const a=j*row+i;tri.push(a,a+row,a+1,a+1,a+row,a+row+1)}
 let side=0;
 for(let k=0;k<tri.length;k+=3){
  const [A,B,C]=[pts[tri[k]],pts[tri[k+1]],pts[tri[k+2]]],ux=B[0]-A[0],uy=B[1]-A[1],uz=B[2]-A[2],wx=C[0]-A[0],wy=C[1]-A[1],wz=C[2]-A[2];
  const x=uy*wz-uz*wy,y=uz*wx-ux*wz,z=ux*wy-uy*wx;
  side+=from?x*(A[0]-from[0])+y*(A[1]-from[1])+z*(A[2]-from[2]):y;
  for(let t=0;t<3;t++){const o=tri[k+t]*3;N[o]+=x;N[o+1]+=y;N[o+2]+=z}
 }
 if(wrap)for(let j=0;j<=nv;j++)for(let t=0;t<3;t++){const a=j*row*3+t,z=a+nu*3;N[a]=N[z]=N[a]+N[z]}
 const f=side<0?-1:1;nm.getNormalMatrix(M);col.set(c);
 pts.forEach((p,i)=>{
  v.set(p[0],p[1],p[2]).applyMatrix4(M);b.p.push(v.x,v.y,v.z);
  v.set(N[i*3]*f,N[i*3+1]*f,N[i*3+2]*f).applyMatrix3(nm).normalize();b.n.push(v.x,v.y,v.z);
  const k=p[3]??1;b.c.push(col.r*k,col.g*k,col.b*k)
 });
 for(let k=0;k<tri.length;k+=3)f>0?b.i.push(tri[k]+base,tri[k+1]+base,tri[k+2]+base):b.i.push(tri[k]+base,tri[k+2]+base,tri[k+1]+base);
 fragile20.note(b,base,pts.length)
}

// ── Снег на предметах
// Шапка: пухлая, со свесом и неровным краем. base(x,z) — высота того, на чём она лежит.
// cut — части ломкого предмета вдоль длинной стороны: снег режется по ним и падает вместе с ними.
function cap(w,d,h,y=0,{base=()=>y,hang=.14,sag=.1,x=0,z=0,step=2.3,cut=null}={}){
 const W=w/2+hang,D=d/2+hang,R=Math.min(.46,W,D);
 const line=H=>{
  const a=[0,.1*R,.42*R,R],n=Math.max(H-R<.05?0:2,Math.round((H-R)*2/step)),out=a.map(t=>t-H);
  for(let i=1;i<n;i++)out.push(-H+R+(2*H-2*R)*i/n);
  for(const t of a.reverse())if(H-t>out[out.length-1]+.001)out.push(H-t);return out
 };
 const X=line(W),Z=line(D),spot=(i,j)=>{
  const a=X[i],b=Z[j],r=Math.min(W-Math.abs(a),D-Math.abs(b))/R,n=wave((a+ox+x)*.9,(b+oz+z)*.9),roll=Math.sqrt(Math.max(0,Math.min(1,r*(2-r)))),wob=r<.5?n*.45*hang:0;
  const px=a+Math.sign(a)*wob*(Math.abs(a)>W-R?1:0),pz=b+Math.sign(b)*wob*(Math.abs(b)>D-R?1:0);
  const crown=1-Math.exp(-r*R/1.7);
  return [x+px,base(px,pz)+h*(.72+.42*crown+(.12+.2*crown)*n)*roll-(r<=.001?sag*(1+.8*n):0),z+pz,.84+.16*roll]
 };
 if(!cut)return sheet(X.length-1,Z.length-1,spot,WHITE);
 const long=w>d?X:Z,H=long.at(-1),end=k=>{let i=0;long.forEach((t,j)=>{if(Math.abs(t+H-2*H*k/cut.length)<Math.abs(long[i]+H-2*H*k/cut.length))i=j});return i};
 cut.forEach((b,k)=>{const a=end(k),n=end(k+1)-a;if(n)fragile20.more(b,()=>w>d?sheet(n,Z.length-1,(i,j)=>spot(a+i,j),WHITE):sheet(X.length-1,n,(i,j)=>spot(i,a+j),WHITE))})
}
// Сугроб или куча. flat делает верх плоским и бока крутыми.
// big — список: форма уходит в него, а не в картинку, см. hill().
function heap(x,z,w,d,h,{c=WHITE,flat=2,y=-.03,rough=.2,n=15,m=5,dirt=0,big=null}={}){
 const f=range(0,90),spot=(i,j)=>{
  const a=i/n*PI2,r=j/m,k=1+rough*wave(2.1*Math.cos(a)+f,2.1*Math.sin(a)),X=Math.cos(a)*r*w*k,Z=Math.sin(a)*r*d*k;
  const lump=1+rough*1.4*wave(X*1.5+f,Z*1.5);
  return [x+X,y+h*(1-r**flat)*(r>.99?1:lump)-(r>.99?.05:0),z+Z,1-dirt*(.55+.45*wave(X*2.3,Z*2.3+f))*(1-.4*r)]
 };
 if(!big)return sheet(n,m,spot,c,{wrap:true});
 const pts=[],tri=[],row=n+1;
 for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){const [X,Y,Z,k]=spot(i,j);v.set(X,Y,Z).applyMatrix4(M);pts.push([v.x,v.y,v.z,k])}
 for(let j=0;j<m;j++)for(let i=0;i<n;i++){const a=j*row+i;tri.push(a,a+row,a+1,a+1,a+row,a+row+1)}
 big.push({pts,tri})
}
// ── Большие кучи. Машина в них вязнет, а не бьётся, поэтому это рельеф из heaps.js, а не твёрдое. Место в списке твёрдого
// за кучей остаётся, пока строится посёлок: номера у остального прежние, и дорожки обходят её, как раньше.
const hills=[],hillMesh=[];
// big — из чего сложена куча. Зовётся сразу после её solid().
function hill(big){heaps22.add(big);hills.push(obstacles.at(-1))}
function drawHill(p,[i0,j0,i1,j1]){
 const {nx,nz,y}=p,{position:P,normal:N,color:K}=hillMesh[p.id].geometry.attributes,at=(i,j)=>y[Math.max(0,Math.min(nz-1,j))*nx+Math.max(0,Math.min(nx-1,i))];col.set(WHITE);
 for(let j=Math.max(0,j0-1);j<=Math.min(nz-1,j1+1);j++)for(let i=Math.max(0,i0-1);i<=Math.min(nx-1,i1+1);i++){
  // Примятое чуть темнее.
  const n=j*nx+i,k=p.k[n]*(1-.09*Math.min(1,Math.max(0,p.was[0][n]-y[n])/.35));
  P.setY(n,y[n]);v.set(at(i-1,j)-at(i+1,j),2*snowHeaps.CELL,at(i,j-1)-at(i,j+1)).normalize();N.setXYZ(n,v.x,v.y,v.z);K.setXYZ(n,col.r*k,col.g*k,col.b*k)
 }
 P.needsUpdate=N.needsUpdate=K.needsUpdate=true
}
function buildHills(){
 for(const p of heaps22.list){
  const {nx,nz,y}=p,n=nx*nz,g=new G.BufferGeometry(),idx=[];for(const k of ['position','normal','color'])g.setAttribute(k,new G.BufferAttribute(new Float32Array(n*3),3));
  for(let i=0;i<n;i++){g.attributes.position.setXYZ(i,p.x0+i%nx*snowHeaps.CELL,y[i],p.z0+Math.floor(i/nx)*snowHeaps.CELL)}
  for(let j=0;j<nz-1;j++)for(let i=0;i<nx-1;i++){const a=j*nx+i;if(Math.max(y[a],y[a+1],y[a+nx],y[a+nx+1])>-.079)idx.push(a,a+nx,a+1,a+1,a+nx,a+nx+1)}
  g.setIndex(idx);const m=hillMesh[p.id]=new G.Mesh(g,paint36);m.name='hill '+p.id;m.castShadow=m.receiveShadow=true;drawHill(p,[0,0,nx-1,nz-1]);g.computeBoundingSphere();
  world.add(m);const c=g.boundingSphere.center;sites.push({mesh:m,x:c.x,z:c.z,reach:0})
 }
 for(const o of hills)unfirm(o)
}
function frameHills(now){
 heaps22.frame(now,seen20);
 for(const p of heaps22.list)
  if(p.dirty){drawHill(p,p.dirty);p.dirty=null;p.stir=now}
  // Тень на снегу перерисовывается, когда снег улёгся.
  else if(p.stir&&now-p.stir>400){p.stir=0;far.redraw([hillMesh[p.id].geometry])}
}
// Вал снега вдоль ломаной: отвал у дороги или край дорожки.
function bank(pts,w,h,{y=-.02,dirt=.06,cut=22,rough=.35}={}){
 const X=[-1,-.68,-.25,.2,.62,1],Y=[0,.62,1,.94,.5,0],n=pts.length-1;if(n<2)return;
 for(let s=0;s<n;s+=cut){
  const t=Math.min(n,s+cut),k=(s+t)>>1;go(pts[k][0],pts[k][1]);
  sheet(5,t-s,(i,j)=>{
   const o=s+j,p=pts[o],a=pts[Math.max(0,o-1)],b=pts[Math.min(n,o+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,nx=-(b[1]-a[1])/l,nz=(b[0]-a[0])/l;
   const u=wave(p[0]*.9,p[1]*.9),f=X[i]*w*.5*(1+.22*u),end=Math.min(1,(Math.min(o,n-o)+.15)*.55),bump=wave(p[0]*1.7+i*2,p[1]*1.7-i);
   return [p[0]+nx*f-ox,y+Y[i]*h*end*(1+rough*u+rough*.5*bump),p[1]+nz*f-oz,1-dirt*(1+bump)*(i===0||i===5?1.4:1)]
  },WHITE)
 }
}
function icicles(x0,x1,y,z,n,big=.5){
 for(let i=0;i<n;i++){const h=big*(.25+.75*rnd()**2),r=.018+h*.035;put(spike,0xa9c8e4,x0+(x1-x0)*(i+rnd()*.8)/n,y-h/2,z,r,h,r,Math.PI,rnd()*3)}
}

// ── Рисунки: вывески, окна, ковёр, мозаика. Один холст и одна сетка на всё.
const plates={p:[],n:[],uv:[],i:[]},slots={
 kiosk:[0,0,384,176],pies:[384,0,512,96],stop:[896,0,128,192],boiler:[0,176,256,176],boilerName:[384,96,512,96],
 hut:[256,176,128,128],river:[384,192,320,112],town:[704,192,320,112],mosaic:[0,352,512,224],carpet:[512,304,176,256],
 route:[688,304,336,176],timber:[688,480,336,88],times:[896,568,128,176],door:[0,576,128,192],porthole:[128,576,96,96]
};
function plate(name,x,y,z,w,h,ry=0){
 const [X,Y,W,H]=slots[name],b=plates,base=b.p.length/3;
 L.compose(v.set(x,y,z),q.setFromEuler(e.set(0,ry,0)),s3.set(w,h,1)).premultiply(M);nm.getNormalMatrix(L);
 for(const [a,c] of [[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5]]){
  v.set(a,c,0).applyMatrix4(L);b.p.push(v.x,v.y,v.z);v.set(0,0,1).applyMatrix3(nm).normalize();b.n.push(v.x,v.y,v.z);
  b.uv.push((X+2+(a+.5)*(W-4))/1024,1-(Y+2+(.5-c)*(H-4))/1024)
 }
 b.i.push(base,base+1,base+2,base,base+2,base+3);fragile20.note(b,base,4)
}
// glow=true рисует только то, что светится само: этот холст идёт в свечение материала.
function paintPlates(g,glow){
 const on=(name,draw)=>{const [x,y,w,h]=slots[name];g.save();g.beginPath();g.rect(x,y,w,h);g.clip();g.translate(x,y);draw(w,h);g.restore()};
 const fill=(c,x,y,w,h)=>{g.fillStyle=c;g.fillRect(x,y,w,h)};
 g.globalAlpha=1;g.clearRect(0,0,1024,1024);if(glow)fill('#000',0,0,1024,1024);
 const warm=(w,h,a='#fff0c4',b='#e08a3a')=>{const l=g.createLinearGradient(0,0,0,h);l.addColorStop(0,a);l.addColorStop(1,b);g.fillStyle=l;g.fillRect(0,0,w,h)};
 on('kiosk',(w,h)=>{
  warm(w,h,'#fff3cf','#d98c45');
  for(let r=0;r<3;r++){fill('#7a4a2c',0,44+r*44,w,5);for(let i=0;i<19;i++){const H=16+(i*7+r*5)%15;fill(['#c4452f','#e9c46a','#3f7d6b','#f4ead2','#8a4b2a','#5b82a6'][(i*5+r*2)%6],6+i*20,44+r*44-H,15,H);fill('#ffffff55',8+i*20,44+r*44-H+3,3,H-6)}}
  // продавщица за стеклом
  g.fillStyle='#3b2a2c';g.beginPath();g.arc(196,92,19,0,7);g.fill();g.fillStyle='#f0d3b4';g.beginPath();g.arc(196,97,14,0,7);g.fill();fill('#f3f1ea',172,116,48,60);fill('#b8372e',182,122,28,54);
  for(const x of [0,126,254,378])fill('#e8ecec',x,0,7,h);fill('#e8ecec',0,0,w,6);fill('#e8ecec',0,h-12,w,12);
  g.fillStyle='#ffffff2e';g.beginPath();g.moveTo(40,0);g.lineTo(96,0);g.lineTo(20,h);g.lineTo(-30,h);g.fill()
 });
 on('boiler',(w,h)=>{warm(w,h,'#ffdf9c','#c9692a');for(let i=0;i<=8;i++)fill('#4a4744',i*32-3,0,6,h);for(let j=0;j<=4;j++)fill('#4a4744',0,j*44-3,w,6);for(const [i,j,c] of [[1,0,'#3d4c5a'],[5,2,'#57656f'],[6,0,'#7d5a3a'],[3,3,'#3d4c5a']])fill(c,i*32+3,j*44+3,26,38)});
 on('hut',(w,h)=>{warm(w,h,'#fff2c6','#e88f3c');g.fillStyle='#b5452f';g.beginPath();g.moveTo(0,0);g.quadraticCurveTo(46,40,14,h);g.lineTo(0,h);g.moveTo(w,0);g.quadraticCurveTo(w-46,40,w-14,h);g.lineTo(w,h);g.fill();fill('#5b4030',0,0,w,7);fill('#5b4030',0,h-8,w,8);fill('#5b4030',60,0,8,h);fill('#5b4030',0,42,w,6);fill('#5b4030',0,0,7,h);fill('#5b4030',w-7,0,7,h)});
 on('porthole',(w,h)=>warm(w,h,'#fff3cf','#e8a050'));
 if(glow)g.globalAlpha=.16;
 const board=(name,str,white)=>on(name,(w,h)=>{plaque(g,str,3,3,w-6,h-6,white)});
 board('river','р. Берёзовка');board('town','БЕРЁЗОВКА',true);board('timber','УЧАСТОК № 7',true);
 on('route',(w,h)=>{plaque(g,'',3,3,w-6,h-6);g.fillStyle='#fff';g.textAlign='left';g.font='44px Russo,"Arial Black",sans-serif';g.fillText('Берёзовка',88,76);g.fillText('Кольцо',88,144);
  g.lineWidth=11;g.strokeStyle='#fff';g.lineCap='round';g.beginPath();g.moveTo(66,60);g.lineTo(28,60);g.moveTo(42,46);g.lineTo(28,60);g.lineTo(42,74);g.moveTo(46,150);g.lineTo(46,108);g.moveTo(32,122);g.lineTo(46,108);g.lineTo(60,122);g.stroke()});
 on('pies',(w,h)=>{fill('#b2342a',0,0,w,h);fill('#fff3dc',0,6,w,4);fill('#fff3dc',0,h-10,w,4);g.fillStyle='#fff3dc';g.textAlign='center';g.font='56px Russo,"Arial Black",sans-serif';g.fillText('ПИРОЖКИ • ЧАЙ',w/2,68,w-30)});
 on('boilerName',(w,h)=>{fill('#e8e4d6',0,0,w,h);g.strokeStyle='#28405c';g.lineWidth=5;g.strokeRect(7,7,w-14,h-14);g.fillStyle='#28405c';g.textAlign='center';g.font='58px Russo,"Arial Black",sans-serif';g.fillText('КОТЕЛЬНАЯ',w/2,69)});
 on('stop',(w,h)=>{fill('#f2c230',0,0,w,h);fill('#16181c',8,8,w-16,h-16);fill('#f2c230',14,14,w-28,h-28);g.fillStyle='#16181c';g.textAlign='center';g.font='92px Russo,"Arial Black",sans-serif';g.fillText('А',w/2,100);g.font='25px Russo,"Arial Black",sans-serif';g.fillText('Гаражи',w/2,140);g.font='20px Arial';g.fillText('№ 7',w/2,168)});
 on('times',(w,h)=>{fill('#eef0ea',0,0,w,h);fill('#1f4f86',0,0,w,26);for(let i=0;i<13;i++)for(let k=0;k<4;k++)fill('#55606c',12+k*28,38+i*10,18,3)});
 // выцветшая мозаика: солнце над елями, часть плитки отвалилась
 on('mosaic',(w,h)=>{
  for(let y=0;y<h;y+=14)for(let x=0;x<w;x+=14){
   const cx=x-250,cy=y-190,r=Math.hypot(cx,cy),a=Math.atan2(cy,cx),tree=[70,150,370,450].some((X,i)=>y>74+i%2*26&&Math.abs(x-X)<(y-60-i%2*26)*.24);
   const base=r<62?[196,120,62]:tree?[74,108,98]:(Math.floor(a*5.1)&1)?[196,178,138]:[128,158,170],n=Math.abs(Math.sin(x*12.9+y*78.2)*43758.5)%1;
   fill(n>.92?'#8d8a83':'rgb('+base.map(c=>Math.round(c*(.82+.26*n)))+')',x+1,y+1,12,12)}
  fill('#6e6a63',0,0,w,6)});
 on('carpet',(w,h)=>{fill('#7b1f26',0,0,w,h);const f=(c,d)=>{g.strokeStyle=c;g.lineWidth=6;g.strokeRect(d,d,w-2*d,h-2*d)};f('#d8b878',9);f('#22324f',19);f('#d8b878',30);
  for(let i=0;i<3;i++){const y=66+i*62;g.fillStyle='#22324f';g.beginPath();g.moveTo(88,y-34);g.lineTo(132,y);g.lineTo(88,y+34);g.lineTo(44,y);g.fill();g.fillStyle='#d8b878';g.beginPath();g.moveTo(88,y-18);g.lineTo(110,y);g.lineTo(88,y+18);g.lineTo(66,y);g.fill();g.fillStyle='#7b1f26';g.beginPath();g.arc(88,y,7,0,7);g.fill()}});
 on('door',(w,h)=>{fill('#5a3e2b',0,0,w,h);for(let i=0;i<5;i++)fill(i%2?'#6b4a33':'#634430',i*26,0,24,h);fill('#3a281c',0,30,w,12);fill('#3a281c',0,150,w,12);fill('#c9a76a',102,92,10,16)});
 g.globalAlpha=1
}

// ── Следы и дорожки: лента по земле с повторяющимся рисунком
const marks={p:[],n:[],uv:[],i:[]},gaps=[];
function shoe(g,x,y,w,h){
 g.save();g.translate(x,y);
 g.fillStyle='rgba(244,249,255,.42)';g.beginPath();g.ellipse(0,-h*.14,w*.72,h*.44,0,0,7);g.ellipse(0,h*.32,w*.56,h*.27,0,0,7);g.fill();
 g.fillStyle='rgba(62,82,122,.62)';g.beginPath();g.ellipse(0,-h*.14,w*.5,h*.34,0,0,7);g.fill();g.beginPath();g.ellipse(0,h*.32,w*.38,h*.17,0,0,7);g.fill();
 g.fillStyle='rgba(34,50,86,.4)';for(let i=0;i<5;i++)g.fillRect(-w*.36,-h*.4+i*h*.115,w*.72,h*.042);g.restore()
}
const inRoad=(x,z)=>roads.some(r=>Math.abs(x-r.x)<r.w&&Math.abs(z-r.z)<r.d);
function smooth(pts,step){
 if(pts.length<3){const [a,b]=pts,n=Math.max(2,Math.round(Math.hypot(b[0]-a[0],b[1]-a[1])/step));return Array.from({length:n+1},(_,i)=>[a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n])}
 const c=new G.CatmullRomCurve3(pts.map(p=>new G.Vector3(p[0],0,p[1])),false,'centripetal');return c.getSpacedPoints(Math.max(3,Math.round(c.getLength()/step))).map(p=>[p.x,p.z])
}
// Соседние точки ленты и единичная нормаль к ней.
function across(P,i){const a=P[Math.max(0,i-1)],c=P[Math.min(P.length-1,i+1)],l=Math.hypot(c[0]-a[0],c[1]-a[1])||1;return [-(c[1]-a[1])/l,(c[0]-a[0])/l]}
// kind 0 — цепочка следов, 1 — утоптанная дорожка. Точки мировые.
function mark(pts,w,kind,y){
 const b=marks,base=b.p.length/3,P=smooth(pts,.8);let s=rnd()*3;
 P.forEach((p,i)=>{
  const [nx,nz]=across(P,i);if(i)s+=Math.hypot(p[0]-P[i-1][0],p[1]-P[i-1][1]);
  const Y=y??(inRoad(p[0],p[1])?.142:.012+rnd()*.004);
  for(const k of [-1,1]){b.p.push(p[0]+nx*k*w/2,Y,p[1]+nz*k*w/2);b.n.push(0,1,0);b.uv.push(kind*.5+(k<0?.012:.488),s/3)}
  if(i){const o=base+i*2;b.i.push(o-2,o-1,o,o,o-1,o+1)}
 })
}
const trail=(...pts)=>mark(pts,.62,0);
function path(pts,w=1.25,h=.27){
 mark(pts,w+.35,1);mark(pts,.62,0);
 const P=smooth(pts,.8);
 for(const k of [-1,1])bank(P.map((p,i)=>{const [nx,nz]=across(P,i),o=k*(w/2+.36);return [p[0]+nx*o,p[1]+nz*o]}),.78,h,{dirt:.03,rough:.5});
 for(const p of [P[0],P[P.length-1]])gaps.push([p[0],p[1],w/2+1.3])
}

// ── Огоньки и дым: по одной сетке на всё, движение считает видеокарта
const lights=[],puffs=[];
// mode: 0 лампа, 1 гирлянда, 2 аварийка, 3 красный огонь трубы, 4 огни посёлка издали, 5 пятно света на снегу
function light(x,y,z,size,c,mode=0,phase=0){const p=world3(x,y,z);lights.push([p.x,p.y,p.z,size,c,mode,phase])}
function smoke(x,y,z,big=1,n=13){const p=world3(x,y,z);for(let i=0;i<n;i++)puffs.push([p.x,p.y,p.z,big,i/n+rnd()*.03,rnd()])}
const bulbs=['#ff4a3a','#ffc24a','#49d06a','#4aa8ff','#ff6ad0'];
function garland(a,b,n,sag=.35,size=.42){for(let i=0;i<=n;i++){const u=i/n;light(a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u-4*u*(1-u)*sag,a[2]+(b[2]-a[2])*u,size,bulbs[i%5],1,i*.37)}}
const fx={t:{value:0},day:{value:1},gold:{value:0},haze:{value:new G.Color()},thick:{value:.008},wind:{value:new G.Vector2(1.2,.4)}};
const lamps={value:.5};
function quads(rows,names){
 const g=new G.InstancedBufferGeometry();g.setAttribute('position',new G.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));g.setIndex([0,1,2,0,2,3]);
 for(const [k,n,f] of names)g.setAttribute(k,new G.InstancedBufferAttribute(new Float32Array(rows.flatMap(f)),n));g.instanceCount=rows.length;return g
}
const fogCode='uniform vec3 haze;uniform float thick;\nfloat veil(float d,float k){d*=thick*k;return exp(-d*d);}\n';
let smokeMesh,lightMesh;
function buildFX(){
 const puff=tex(128,128,g=>{
  for(let i=0;i<26;i++){const a=rnd()*7,r=rnd()**.7*30,x=64+Math.cos(a)*r,y=64+Math.sin(a)*r,R=12+rnd()*20,l=g.createRadialGradient(x,y,0,x,y,R);l.addColorStop(0,'rgba(255,255,255,.24)');l.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=l;g.fillRect(0,0,128,128)}});
 // Клубы перемешаны, чтобы в режиме «Быстро» можно было рисовать только первую половину.
 puffs.sort((a,b)=>a[5]-b[5]);
 smokeMesh=new G.Mesh(quads(puffs,[['at',4,p=>p.slice(0,4)],['roll',2,p=>p.slice(4)]]),new G.ShaderMaterial({uniforms:{...fx,puff:{value:puff}},transparent:true,depthWrite:false,vertexShader:`
 attribute vec4 at;attribute vec2 roll;uniform float t;uniform vec2 wind;varying vec2 st;varying float age,far;varying vec2 sunward;varying vec2 face;
 void main(){
  float big=at.w,life=12.+4.*big,blow=length(wind);age=fract(t/life+roll.x);
  vec3 p=at.xyz;
  p.y+=big*15.*(1.-pow(1.-age,1.7))/(1.+.13*pow(blow,1.5));
  p.xz+=wind*life*pow(age,1.35)*min(1.,.3+.07*blow);
  float w=t*.31+roll.y*40.+age*5.;
  p.xz+=vec2(sin(w),cos(w*1.3))*age*big*.85;
  float size=big*(.3+2.5*pow(age,.75))*(.8+.45*roll.y),turn=roll.y*6.28+t*.09*(roll.y-.5);
  vec4 mv=viewMatrix*vec4(p,1.);face=position.xy;mv.xy+=face*size;
  st=mat2(cos(turn),sin(turn),-sin(turn),cos(turn))*face*.5+.5;
  sunward=normalize((viewMatrix*vec4(.48,.32,-1.,0.)).xy+vec2(0.,.35));
  far=-mv.z;gl_Position=projectionMatrix*mv;
 }`,fragmentShader:`
 uniform sampler2D puff;uniform float day,gold;varying vec2 st;varying float age,far;varying vec2 sunward,face;${fogCode}
 void main(){
  float a=texture2D(puff,st).a*(1.-smoothstep(.7,1.,length(face)));
  a*=mix(.62,.95,day)*smoothstep(0.,.05,age)*pow(1.-age,1.05)*smoothstep(1.5,7.,far);
  if(a<.004)discard;
  float lit=.5+.5*dot(face,sunward);
  vec3 c=mix(vec3(.03,.041,.075),mix(vec3(.3,.345,.43),vec3(.95,.95,.94),lit),day)+gold*vec3(.62,.2,.05)*lit*lit+(1.-day)*vec3(.05,.028,.012)*(1.-age);
  gl_FragColor=vec4(mix(haze,c,veil(far,.45)),a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }`}));
 lightMesh=new G.Mesh(quads(lights,[['at',4,p=>p.slice(0,4)],['tint',3,p=>new G.Color(p[4]).toArray()],['kind',2,p=>p.slice(5)]]),new G.ShaderMaterial({uniforms:fx,transparent:true,depthWrite:false,blending:G.AdditiveBlending,vertexShader:`
 attribute vec4 at;attribute vec3 tint;attribute vec2 kind;uniform float t,day;varying vec2 face;varying vec3 c;varying float core;${fogCode}
 void main(){
  float m=kind.x,p=kind.y,k=1.-.86*day,see=.5;core=1.;
  if(m>4.5){k=(1.-day)*.55;core=0.;see=1.;}
  else if(m>3.5){float d=distance(at.xz,cameraPosition.xz);k=(1.-day)*smoothstep(85.,125.,d);see=.42;}
  else if(m>2.5){k=(1.-.45*day)*(.55+.45*sin(t*2.1+p));see=.42;}
  else if(m>1.5)k=step(.46,fract(t*1.35));
  else if(m>.5)k=(1.-.6*day)*(.45+.55*smoothstep(-.3,.6,sin(t*1.7+p*2.6)));
  face=position.xy;vec4 mv;
  if(m>4.5)mv=viewMatrix*vec4(at.xyz+vec3(face.x,0.,-face.y)*at.w,1.);
  else{mv=viewMatrix*vec4(at.xyz,1.);mv.xyz*=1.-min(.25,.12*at.w)/max(1.,-mv.z);mv.xy+=face*at.w*(m>3.5?max(1.,-mv.z*.009):1.);}
  c=tint*k*veil(-mv.z,see);gl_Position=k<.01?vec4(2.,2.,2.,1.):projectionMatrix*mv;
 }`,fragmentShader:`
 varying vec2 face;varying vec3 c;varying float core;
 void main(){
  float r=length(face);if(r>1.)discard;
  float a=pow(1.-r,2.4)*.5;
  gl_FragColor=vec4(c*a+mix(c,vec3(dot(c,vec3(.5))),.55)*core*smoothstep(.2,.06,r),1.);
  #include <colorspace_fragment>
 }`}));
 smokeMesh.renderOrder=7;lightMesh.renderOrder=9;
 for(const m of [smokeMesh,lightMesh]){m.frustumCulled=false;scene.add(m)}
}

// ── Предметы
function wheel(x,y,z,r,w,rim=0x8d949a){pole(0x15171d,x,y,z,r,w,14,1,0,0,Math.PI/2);pole(rim,x,y,z,r*.56,w*1.04,10,1,0,0,Math.PI/2);pole(0x2a2d32,x,y,z,r*.4,w*1.06,10,1,0,0,Math.PI/2);pole(rim,x,y,z,r*.17,w*1.14,8,1,0,0,Math.PI/2)}
// Легковая машина под снегом. Перед смотрит на −z. deep — насколько занесло (0…1), swept — лобовое и капот очищены.
function snowCar(x,z,ry,paint,deep=.5,swept=false){
 go(x,z,ry);
 const Z=[-2.12,-2.08,-1.75,-1.2,-.7,0,.7,1.3,1.8,2.07,2.12],body=a=>a<-1.9?.8:a<-.75?.93:a>1.2?.97:.95;
 const half=a=>.84-.13*Math.max(0,(Math.abs(a)-1.3)/.82)**2;
 const S=[[-.9,.24],[-1,.42],[-1,.66],[-.95,.9],[-.8,1],[0,1.02],[.8,1],[.95,.9],[1,.66],[1,.42],[.9,.24]];
 sheet(10,10,(i,j)=>{const a=Z[j],end=j===0||j===10,k=end?.9:1;return [S[i][0]*half(a)*k,end?.3+(S[i][1]*body(a)-.3)*.86:S[i][1]*body(a),a]},paint,{from:[0,.5,0]});
 for(const s of [-1,1])block(paint,0,.52,s*2.1,1.36,.44,.06);
 // стекло и стойки
 const cab=[[-.95,.93,.76],[-.28,1.4,.62],[.62,1.42,.62],[1.32,.97,.74]],C=[[-1.08,0],[-1,1],[1,1],[1.08,0]];
 sheet(3,3,(i,j)=>{const [a,h,w]=cab[j];return [C[i][0]*w*(C[i][1]?1:1.05),C[i][1]?h:.9,a]},0x1a2431,{from:[0,1,.2]});
 for(const s of [-1,1]){
  for(const [a,b] of [[-.95,-.28],[1.32,.62]])bar(paint,[s*.78,.92,a],[s*.62,1.4,b],.06,.07);
  bar(paint,[s*.79,.92,.2],[s*.625,1.4,.2],.05,.08);block(paint,s*.6,1.41,.17,.08,.05,.92);
  block(0x20242b,s*.95,.97,-.62,.17,.12,.07);
  block(0x20242b,s*.853,.62,-.1,.02,.05,3.2);
  block(0xcfd6d8,s*.58,.66,-2.13,.3,.15,.05);block(0x8e2420,s*.6,.72,2.13,.28,.15,.05);
  for(const a of [-1.32,1.3])wheel(s*.76,.3,a,.31,.2)
 }
 block(0xb9bec2,0,.42,-2.16,1.5,.1,.08);block(0xb9bec2,0,.42,2.16,1.5,.1,.08);
 block(paint,0,1.42,.17,1.2,.03,.88);block(paint,0,.8,2.08,1.24,.17,.05);for(const s of [-1,1])block(0x20242b,0,.31,s*2.08,1.42,.16,.06);
 // Снег. Пока машина стоит, видно одеяло и сугробы. От удара они пропадают, а спрятанные под ними комья слетают.
 // Сверху: капот, стекло, крыша и багажник одним одеялом.
 const top=a=>a<-.95?.95:a<-.28?.95+(a+.95)*.68:a<.62?1.43:a<1.32?1.43-(a-.62)*.63:.98,thick=.15+.2*deep;
 const from=swept?-.34:-2.13,n=swept?10:15,V=[-1,-.94,-.62,0,.62,.94,1],H=[-.25,.5,1,1.08,1,.5,-.25];
 const wide=a=>mix(.83*half(a)/.84,.66,ease(a,-1.05,-.35)*(1-ease(a,.7,1.4)))+.04;
 fragile20.piece(()=>sheet(6,n,(i,j)=>{
  const a=from+(2.15-from)*j/n,w=wide(a),end=Math.min(1,.2+Math.min(j,n-j)*.6),u=wave(a*1.6+x,V[i]*2+z);
  return [V[i]*w*(1+.03*u),top(a)+thick*H[i]*end*(1+.3*u)-(j===0||j===n?.12:0),a,.86+.14*Math.max(0,H[i])]
 },WHITE),true);
 // нанесло с боков
 const W=1.42+.3*deep,D=2.75+.35*deep;
 fragile20.piece(()=>{heap(0,0,W,D,.3+.5*deep,{flat:3.2,rough:.16,n:18,m:6});heap(range(-.6,.6),2.3,1.5,.9,.45+.4*deep)},true);
 for(let k=0;k<18;k++){
  const a=-1.7+.64*(k/3|0),s=k%3-1;if(a<from+.2)continue;
  fragile20.piece(()=>put(clod,WHITE,s*.52*wide(a),top(a)+thick*.08,a+s*.08,.24,thick*.36,.25,0,k*.9))
 }
 for(let k=0;k<8;k++)fragile20.piece(()=>put(clod,WHITE,(k%2?1:-1)*(.96+.05*(k%3)),.09,-1+.27*k,.17,.12,.2,0,k));
 // Машина уехала — на её месте остаётся вал, который намело вокруг, а под ней снега нет.
 fragile20.more(null,()=>sheet(20,5,(i,j)=>{const t=i/20*PI2,r=[.36,.5,.64,.76,.88,1][j],h=[-.03,.07,.18,.21,.13,-.08][j]*(.7+.5*deep);return [Math.cos(t)*r*W,h*(1+.35*wave(3*Math.cos(t)+x,3*Math.sin(t)+z)),Math.sin(t)*r*D]},WHITE,{wrap:true}))
}
// Та же машина, но её можно сдвинуть: твёрдое для неё — последнее, что поставил solid().
function buried(...at){fragile20.add('snowcar',obstacles.at(-1),()=>snowCar(...at))}
const paints=[0x7c2b2b,0x2f4f3d,0xa8a48f,0x35507a,0xb9b3a2,0x5a6068,0x86592c];
// Гараж-ракушка: складной жестяной короб. Ворота смотрят на +z.
function shell(x,z,ry,paint){
 go(x,z,ry);
 const P=[[-2.5,0],[-2.46,1.2],[-1.95,1.86],[.5,2.06],[1.75,1.74],[2.35,1.02],[2.52,0]],w=1.3;
 for(let k=0;k<6;k++)sheet(1,1,(i,j)=>[(i?1:-1)*w,P[k+j][1],P[k+j][0]],paint,{from:[0,.6,0]});
 for(const s of [-1,1]){
  sheet(6,1,(i,j)=>[s*w,j?P[i][1]:0,P[i][0]],paint,{from:[0,.6,0]});
  for(let k=1;k<6;k++)bar(0x59616a,[s*(w+.02),P[k][1],P[k][0]],[s*(w+.02),0,P[k][0]*.96],.035,.05);
 }
 for(const t of [.35,.7])bar(0x59616a,[-w,1.02+.72*t,2.37-.6*t],[w,1.02+.72*t,2.37-.6*t],.05,.04);
 block(0x30363c,0,.62,2.47,.5,.06,.06);
 const top=a=>{for(let k=1;k<6;k++)if(a<=P[k][0])return P[k-1][1]+(P[k][1]-P[k-1][1])*(a-P[k-1][0])/(P[k][0]-P[k-1][0]);return 1.4};
 cap(2.6,3.7,.36,0,{base:(a,b)=>top(b-.18),z:-.18,hang:.06,sag:.03,step:1.2})
}
function fence(pts,c,h=1.02){
 for(let k=0;k<pts.length-1;k++){
  const [a,b]=[pts[k],pts[k+1]],l=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.round(l/.27),ry=Math.atan2(-(b[1]-a[1]),b[0]-a[0]);
  go((a[0]+b[0])/2,(a[1]+b[1])/2,ry);
  const flat=Math.abs(Math.cos(ry))>.5;solid(ox,oz,flat?l:.2,flat?.2:l,h+.08);
  // Каждый пролёт от столба до столба падает отдельно и разлетается на доски: то по одной, то по две-три вместе.
  const m=Math.max(1,Math.round(l/3.2)),S=l/m,bits=[],span=spans(m,S,flat?S/2:.1,flat?.1:S/2,h+.08),of=t=>Math.max(0,Math.min(m-1,Math.floor((t+l/2)/S)));
  for(const y of [.36,.8])for(let i=0;i<m*2;i++)fragile20.more(span[i>>1],()=>fragile20.piece(()=>block(c,-l/2+(i+.5)*S/2,y,-.05,S/2,.07,.04,0,0,0,.8)));
  for(let i=0;i<n;i++){const t=-l/2+(i+.5)*l/n,H=h*(.95+.1*rnd());if(rnd()<.035)continue;const s=of(t),k=s+':'+'aaabccdeeefg'[i%12]+Math.floor(i/12);fragile20.more(span[s],()=>bits[k]??=fragile20.bit());fragile20.more(bits[k],()=>block(c,t,H/2,0,.125,H,.028,0,0,(rnd()-.5)*.05,.88+.2*rnd()))}
  for(let i=0;i<=m;i++){const t=-l/2+i*S;fragile20.more(span[Math.min(i,m-1)],()=>fragile20.piece(()=>{block(0x5d5348,t,.6,-.09,.11,1.24,.11);put(knob,WHITE,t,1.25,-.08,.12,.1,.12)}))}
  // снег по верху досок, местами осыпался; лежащий на двух пролётах режется по столбу
  for(let t=-l/2;t<l/2-.6;){const w=range(.7,2.2),W=Math.min(w,l/2-t);if(rnd()<.72){
   const y=h*.98,m=Math.max(2,Math.round(W/.45)),a=of(t),b=of(t+W-.01);
   for(let s=a;s<=b;s++){
    const u=s===a?0:(s*S-l/2-t)/W*m,v=s===b?m:((s+1)*S-l/2-t)/W*m,at=[u];for(let i=Math.floor(u)+1;i<v-.01;i++)if(i>u+.01)at.push(i);at.push(v);
    fragile20.more(span[s],()=>fragile20.piece(()=>sheet(at.length-1,2,(k,j)=>{const i=at[k];return [t+W*i/m,y+(j===1?.11*Math.min(1,Math.min(i,m-i)+.3)*(1+.4*wave(t+i,3)):-.03),(j-1)*.075]},WHITE)))
   }}t+=w}
 }
}
// Пролёты вместо последнего твёрдого, прямо поставленного solid() или под углом — wall(): n штук длиной S вдоль x текущего кадра.
// Прежнее твёрдое служит, пока мир строится, — по нему прокладывают валы и дорожки, — и снимается, когда мир готов.
function spans(n,S,hw,hl,top,whole=obstacles.at(-1)){
 return Array.from({length:n},(_,i)=>{const p=world3((i+.5-n/2)*S,0,0);return fragile20.add('fence',{x:p.x,z:p.z,yaw:whole.yaw||0,hw,hl,top,kind:'wall',whole,row:'забор '+whole.id})})
}
// o — её твёрдое. Поленья рассыпаются по одному.
function woodpile(o,x,z,ry,w=2.4,h=1.15){fragile20.add('logs',o,()=>logs(x,z,ry,w,h))}
function logs(x,z,ry,w,h){
 const bit=fragile20.piece;go(x,z,ry);const n=Math.floor(w/.155),m=Math.floor(h/.14);
 for(let j=0;j<m;j++)for(let i=0;i<n-(j%2);i++){
  const X=-w/2+.08+(i+(j%2)*.5)*.155,r=.066+rnd()*.012,c=pick([0x7a5a3f,0x8b6a4a,0xa8a092,0x6b4c36]);
  const out=.265+rnd()*.05;bit(()=>{put(log,c,X,.12+j*.135,out-.27,r,.54,r,Math.PI/2);put(disc,0xd6ab72,X,.12+j*.135,out-.004,r,r,1)})
 }
 for(const s of [-1,1]){bit(()=>block(0x5d4a38,s*w/4,h/2+.06,-.2,w/2,h,.05));bit(()=>block(0x5d4a38,s*(w/2+.06),.72,0,.09,1.44,.4))}
 bit(()=>{block(0x596069,0,h+.16,0,w+.5,.04,.86,.08);cap(w+.5,.86,.26,h+.17,{hang:.05,sag:.05})})
}
function laundry(x,z,ry){fragile20.add('rack',{x,z,yaw:ry,hw:3.45,hl:.1,top:2.1},()=>washing(x,z,ry))}
function washing(x,z,ry){
 go(x,z,ry);
 for(const s of [-1,1]){pole(0x4f7078,s*3.4,1.1,0,.045,2.2,6);block(0x4f7078,s*3.4,2.1,0,.06,.06,1.5);fragile20.more(null,()=>heap(s*3.4,0,.5,.45,.2))}
 for(const k of [-.62,0,.62])for(let i=0;i<8;i++){const y=t=>2.1-.2*(1-(t/4-1)**2);bar(0x2a2d33,[-3.4+i*.85,y(i),k],[-3.4+(i+1)*.85,y(i+1),k],.012)}
 // бельё на морозе стоит колом
 for(const [X,k,w,h,c] of [[-2.2,0,1.5,1.35,0xe9eef2],[-.55,0,1.35,1.3,0xbfd3e6],[1.05,0,.62,.95,0xc65a4c],[2.1,0,.95,1.05,0xe7dfc8],[-1.5,.62,.5,.8,0x4d6a8e],[-.7,.62,.5,.78,0x4d6a8e],[1.4,.62,1.6,1.2,0xe4d3dc]])
  for(const f of [1,-1])sheet(5,3,(i,j)=>[X+w*(i/5-.5),1.93-h*j/3,k+f*.007+.05*Math.sin(i*1.7+X)*(j/3)+.05*j/3,.98-.05*(i%2)],c,{from:[X,1.4,k-f*9]})
}
function carpetRack(x,z,ry){fragile20.add('rack',{x,z,yaw:ry,hw:1.3,hl:.08,top:1.9},()=>carpets(x,z,ry))}
function carpets(x,z,ry){
 go(x,z,ry);
 for(const s of [-1,1])pole(0x4f7078,s*1.25,.95,0,.05,1.9,6);pole(0x4f7078,0,1.88,0,.045,2.6,6,1,0,0,Math.PI/2);
 plate('carpet',.1,1.22,.07,1.5,1.4);plate('carpet',.1,1.4,-.07,1.5,1.05,Math.PI);block(0x7b1f26,.1,1.93,0,1.5,.03,.13);
 fragile20.more(null,()=>heap(0,.2,1.7,.8,.13))
}
// От удара большие шары пропадают, а спрятанные в них комья разлетаются.
function snowman(x,z,ry){
 go(x,z,ry);heap(0,0,1.2,1.1,.22);
 fragile20.add('snowman',{x,z,r:.5,top:1.8,kind:'snow'},()=>{
  const bit=fragile20.piece;
  bit(()=>{put(ballGeo,WHITE,0,.48,0,.52,.48,.52);put(ballGeo,WHITE,0,1.12,0,.37,.35,.37);for(const y of [1.02,1.2])put(ballGeo,0x15171c,0,y,.36,.03,.03,.03)},true);
  for(let k=0;k<20;k++){const low=k<13,a=k*2.4,r=(low?.15:.11)+k%3*.025,d=low?.22:.14,y=low?.3+k%4*.12:1+k%3*.11;bit(()=>put(knob,WHITE,Math.sin(a)*d,y,Math.cos(a)*d,r,r*.85,r*.95,a,a*2))}
  bit(()=>{put(ballGeo,WHITE,0,1.6,0,.25,.24,.25);for(const s of [-1,1])put(ballGeo,0x15171c,s*.09,1.68,.215,.028,.028,.028)});
  bit(()=>put(spike,0xe0762c,0,1.6,.36,.035,.3,.035,Math.PI/2));
  for(const s of [-1,1])bit(()=>bar(0x4a382a,[s*.3,1.2,0],[s*.85,1.55,.1],.03));
  bit(()=>pole(0x4c6f9a,.02,1.88,-.02,.23,.28,12,.8,.12))
 })
}
// Колёсный трактор с отвалом. Перед смотрит на −z.
function tractor(x,z,ry,paint){
 go(x,z,ry);
 for(const s of [-1,1]){
  wheel(s*.85,.8,.72,.8,.42,0xc9b04a);wheel(s*.76,.45,-1.42,.45,.28,0xc9b04a);
  sheet(1,6,(i,j)=>{const a=-.55+j*.42;return [s*(.62+i*.46),.8+Math.cos(a)*.93,.72+Math.sin(a)*.93]},paint,{from:[s*.85,.8,.72]});
  block(0x24282d,s*.5,.62,-2.2,.09,.12,1.3);
  block(0xf0ead2,s*.3,1.28,-2.13,.19,.15,.05)
 }
 block(0x2a2e33,0,.72,-.75,.5,.4,2.7);
 const S=[[-1,0],[-1,.7],[-.8,.96],[0,1.04],[.8,.96],[1,.7],[1,0]],Z=[[-2.12,.9],[-2.06,1],[-1.2,1.04],[-.05,1.12]];
 sheet(6,3,(i,j)=>[S[i][0]*.37*(j?1:.92),.84+S[i][1]*.68*Z[j][1],Z[j][0]],paint,{from:[0,1,-1]});
 block(0x1c2025,0,1.14,-2.1,.6,.5,.05);
 for(let i=0;i<4;i++)block(0x50565c,0,.98+i*.11,-2.13,.56,.025,.03);
 block(paint,0,1.15,.62,1.24,.62,1.3);block(0x1b2530,0,1.88,.6,1.16,.84,1.22);
 for(const a of [-1,1])for(const b of [-.02,1.24])block(paint,a*.59,1.88,b,.08,.9,.08);
 block(paint,0,2.36,.61,1.42,.12,1.5);cap(1.36,1.44,.2,2.42,{hang:.04,sag:.02,step:1});
 pole(0x23272c,.24,1.98,-1.1,.045,.85,8);
 for(const f of [1,-1])sheet(6,4,(i,j)=>{const a=j/4;return [(i/6-.5)*2.4,.06+.78*a,-2.84+f*.02+.22*Math.sin(a*2.6)]},0xc99524,{from:[0,.45,-2.7-f*9]});
 heap(0,-3.3,1.5,.75,.55,{rough:.35,dirt:.1})
}
function treeOff(test){
 for(const [k,a] of forestGrid)forestGrid.set(k,a.filter(t=>!test(t.x,t.z)));
 trees=trees.filter(t=>!test(t.x,t.z));
 // В лес можно заехать: вырубленное дерево не должно оставаться твёрдым.
 for(const set of hardGrid.values())for(const t of set)if(!t.post&&test(t.x,t.z))set.delete(t)
}
// Стена w×d высотой top в точке (x,z) текущего кадра. О неё ударяются машина и пешеход.
const walls=[];
function wall(x,z,w,d,top,turn=0,kind='wall'){const p=world3(x,0,z),hw=w/2,hl=d/2;walls.push(firm({x:p.x,z:p.z,hw,hl,yaw:Math.atan2(M.elements[8],M.elements[0])+turn,reach:Math.hypot(hw,hl)},kind,top))}
function blocks(x,z,r){
 for(const b of walls){const X=x-b.x,Z=z-b.z,R=b.reach+r;if(Math.abs(X)>R||Math.abs(Z)>R)continue;const c=Math.cos(b.yaw),s=Math.sin(b.yaw);if(Math.abs(X*c-Z*s)<b.hw+r&&Math.abs(X*s+Z*c)<b.hl+r)return true}
 return false
}
// Гирлянда по ёлке спиралью
function dressTree(x,z,h,turns=5,n=46){for(const t of trees)if(Math.hypot(t.x-x,t.z-z)<1)t.dressed=true;go(x,z);for(let i=0;i<n;i++){const u=i/n,a=u*turns*PI2,r=(1-u)*h*.2+.15;light(Math.sin(a)*r,1.1+u*(h-1.6),Math.cos(a)*r,.4,bulbs[i%5],1,i*.61)}light(0,h-.1,0,1.1,'#ffd27a',1,0)}

// ── Посёлок
const isCabin=b=>!b.store&&b.n<3&&b.w<23;
function roofs(){
 for(const b of buildings08){
  go(b.x,b.z);const h=b.h;
  if(isCabin(b)){
   const k=3.2/b.d;
   cap(b.w+.84,b.d+1,.42,0,{base:(x,z)=>h+1.13+(b.d*.25-Math.abs(z))*k,hang:.2,sag:.2,step:1.5});
   go(b.x+b.w*.29,b.z-.55);cap(.86,.94,.2,h+2.82,{hang:.03,sag:.03});
   go(b.x,b.z);if(rnd()<.6)icicles(-b.w*.4,b.w*.4,h+.2,pick([-1,1])*(b.d/2+.66),Math.round(b.w*1.6),.6)
  }else if(!b.store){
   cap(b.w+.53,b.d+.53,.42,h+.3,{hang:.12,sag:.16,step:3.2});
   go(b.x+b.w*.29,b.z-.55);cap(.86,.94,.24,h+1.26,{hang:.03,sag:.03})
  }else{
   cap(b.w+.5,b.d+.5,.38,h+.24,{hang:.14,sag:.14});
   const f=stores10.find(s=>s.x===b.x&&s.z===b.z).side*(b.d/2+.64);
   cap(b.w+.41,1.56,.16,3,{z:f,hang:.09,sag:.16});icicles(-b.w*.46,b.w*.46,2.9,f+Math.sign(f)*.8,16,.42);continue
  }
  // козырьки и балконы
  go(b.x,b.z);
  for(const s of [-1,1]){
   const F=s*b.d/2;
   cap(3.04,1.48,.24,2.95,{z:F+s*.61,hang:.06,sag:.08});if(rnd()<.35)icicles(-1.4,1.4,2.78,F+s*1.36,9,.4);
   if(b.n>2){const cols=Math.max(3,2*Math.floor(b.w/6)+1);for(const k of [-1,1])for(let f=1;f<b.n;f++){const X=k*Math.max(1,Math.floor(cols/3))*b.w/cols,Y=f*3.3+.35;
    sheet(5,2,(i,j)=>[X-1.42+2.84*i/5,Y+1.03+(j===1?.2+.06*wave(i+X+b.x,f*3):-.04),F+s*1.12+(j-1)*.17],WHITE)}}
  }
 }
 // гараж и пристройки
 go(-2,30.4);cap(18.8,14.9,.4,5.2,{hang:.1,sag:.14,step:2.6});icicles(-9,9,5.05,-7.45,30,.62);
 for(const x of [-14,10]){go(x,28);cap(6,9.3,.32,4.36,{hang:.08,sag:.1})}
 for(const b of bulbs12){go(b.position.x,b.position.z);fragile20.more(b.userData.lamp,()=>cap(.74,.74,.2,7.67,{hang:.03,sag:.03,step:1}));heap(0,0,.75,.7,.3)}
 // борта катков
 for(const {x,z,w,d,bits} of rinks23){go(x,z);cap(w>d?w+.1:.18,w>d?.17:d,w>d?.14:.13,w>d?1.16:1.15,{hang:.03,sag:.03,step:1.27,cut:bits})}
}
// Двор частного дома: калитка напротив двери, дорожка, забор. dir — с какой стороны улица.
function garden(x,front,dir,w,depth,{c,wood=0,car=0,gate=0}={}){
 const end=front+dir*depth,X=x+gate;
 path([[x,front+dir*1.55],[x+gate*.35,front+dir*depth*.4],[X,end-dir*2],[X,end+dir*1.6]]);
 if(c){
  const a=x-w/2,b=x+w/2;
  fence([[a,front+dir*.4],[a,end],[X-1,end]],c);fence([[X+1,end],[b,end],[b,front+dir*.4]],c);
  for(const [p,s] of [[a,1],[b,-1]]){const pts=[];for(let t=1;t<depth-.5;t+=1.2)pts.push([p+s*.55,front+dir*t]);bank(pts,1.5,.5,{dirt:0})}
 }
 if(wood){
  const X=x+wood*(w/2-1.7),Z=front+dir*2.6;solid(X,Z,2.8,.8,1.4);woodpile(obstacles.at(-1),X,Z,dir>0?0:Math.PI);
  // колода с топором
  go(x+wood*(w/2-3.4),front+dir*3.9);pole(0x8a6a4a,0,.2,0,.24,.4,9);bar(0x6f5236,[.02,.4,0],[.4,.78,.16],.035);block(0x8b9298,.03,.43,0,.05,.12,.2);trail([x,front+dir*2.4],[X-wood*.4,front+dir*3.7])
 }
 if(car){const X=x+car*(w/2-1.9),Z=end-dir*3.4;solid(X,Z,1.9,4.4,1.5,'car');buried(X,Z,dir>0?Math.PI:0,pick(paints),range(.45,1))}
 go(x-(wood||car||1)*(w/2-1.9),front+dir*range(3,5));heap(0,0,range(1.1,1.6),range(1.3,2.2),.55)
}
function kiosk(x,z){
 go(x,z);solid(x,z,3.4,2.5,2.5);
 block(0x596069,0,.12,0,3.4,.26,2.4);block(0x2d6d70,0,1.32,0,3.2,2.2,2.2);
 for(const a of [-1,1])for(const b of [-1,1])block(0xe6ebe6,a*1.6,1.32,b*1.1,.1,2.24,.1);
 block(0xe6ebe6,0,.52,1.12,3.2,.07,.05);for(let i=-6;i<=6;i++)block(0x255a5e,i*.24,.34,1.105,.03,.3,.03);
 plate('kiosk',0,1.46,1.14,2.7,1.24);block(0xe6ebe6,0,.8,1.22,2.8,.05,.32);
 plate('porthole',1.612,1.6,.3,.6,.7,Math.PI/2);plate('door',-1.612,1.2,-.2,.85,1.9,-Math.PI/2);
 // полосатый навес
 for(let i=0;i<9;i++){
  const c=i%2?0xf1ece0:0xb2342a;
  sheet(1,4,(a,j)=>[-1.62+(i+a)*.36,2.52-.12*j/4-.34*(j/4)**2,1.1+.92*j/4],c,{from:[0,0,0]});
  sheet(1,1,(a,j)=>[-1.62+(i+a)*.36,2.06-.17*j,2.02],c,{from:[0,2,0]})
 }
 block(0x2d6d70,0,2.5,0,3.4,.14,2.4);cap(3.3,2.3,.4,2.56,{hang:.1,sag:.1,step:1});
 plate('pies',0,2.95,1.27,2.9,.5);block(0x3a2420,0,2.95,1.22,2.96,.56,.06);cap(2.96,.1,.12,3.22,{z:1.22,hang:.04,sag:.02});
 pole(0x6a7077,-1.1,3.1,-.6,.07,1.1,8);pole(0x6a7077,-1.1,3.72,-.6,.14,.1,8,.3);smoke(-1.1,3.7,-.6,.3,8);
 garland([-1.75,2.42,1.95],[1.75,2.42,1.95],13,.14,.34);garland([-1.75,2.42,1.95],[-1.75,2.5,-1.2],8,.12,.34);
 light(0,1.45,1.35,2.5,'#ffb45e');light(0,.2,2.6,3.4,'#ff9a45',5);
 heap(-2.1,-1.1,1.3,1.4,.75);heap(1.9,-1.3,1.2,1.1,.6);heap(0,-1.7,2.2,.8,.7);
 // столик и урна
 go(x+2.7,z+1.5);fragile20.add('bin',{x:ox,z:oz,r:.2,top:1.15},()=>{pole(0x7b828a,0,.55,0,.035,1.1,6);pole(0xd9d4c6,0,1.1,0,.36,.04,14);pole(0xf1ece0,.1,1.17,.05,.04,.1,8,1.2);pole(0xf1ece0,-.12,1.17,-.06,.04,.1,8,1.2)});
 go(x-2.2,z+1.35);fragile20.add('bin',{x:ox,z:oz,r:.22,top:.7},()=>{pole(0x46525c,0,.36,0,.21,.66,10,1.15);cap(.34,.34,.14,.66,{hang:.02,sag:.01})})
}
function busStop(x,z){
 go(x,z);solid(x,z-.35,4.8,1.3,2.5);
 const paint=0x3f6f94;
 for(const a of [-1,1])for(const b of [-.85,.6])block(0xd8dcdc,a*2.2,1.2,b,.09,2.4,.09);
 block(paint,0,.72,-.86,4.4,1.05,.05);for(let i=-10;i<=10;i++)block(paint,i*.21,.72,-.82,.09,1.05,.05,0,0,0,.86);
 block(0x8fb0c4,0,1.75,-.87,4.3,.88,.03);block(0xd8dcdc,0,1.28,-.85,4.4,.07,.08);block(0xd8dcdc,0,1.75,-.85,.07,.95,.07);
 for(const a of [-1,1]){block(paint,a*2.21,.72,-.2,.05,1.05,1.2);block(0x8fb0c4,a*2.21,1.75,-.2,.03,.88,1.2);block(0xd8dcdc,a*2.21,1.28,-.2,.08,.07,1.3)}
 block(0x46525c,0,2.44,-.02,4.9,.1,2.1,.05);cap(4.9,2.1,.42,2.5,{hang:.1,sag:.1,step:1.2});icicles(-2.3,2.3,2.38,1.1,13,.35);
 for(const b of [-.6,-.42,-.24])block(0x96683f,-.4,.5,b,2.7,.05,.14);for(const a of [-1.5,.7])block(0x39424a,a,.25,-.42,.07,.5,.42);
 cap(1.1,.42,.12,.53,{x:-1.2,z:-.42,hang:.02,sag:.02});plate('times',1.5,1.62,-.8,.62,.85);
 light(0,2.28,-.1,1.7,'#ffd08a');light(0,.2,.7,3.2,'#ffa95c',5);
 fragile20.add('sign',{x:x+3.1,z:z+.75,r:.05,top:2.9},()=>{pole(0xc9ced2,3.1,1.45,.75,.045,2.9,8);plate('stop',3.1,2.5,.81,.58,.87);plate('stop',3.1,2.5,.69,.58,.87,Math.PI);cap(.58,.06,.1,2.95,{x:3.1,z:.75,hang:.03,sag:.02})});
 heap(-1.2,-1.7,2.4,.9,.85);heap(1.7,-1.6,1.9,.8,.65);
 go(x-2.9,z+.5);fragile20.add('bin',{x:ox,z:oz,r:.2,top:.65},()=>pole(0x46525c,0,.34,0,.19,.6,10,1.15))
}
// Главный перекрёсток у гаража
function crossroads(){
 kiosk(-17.4,-12.4);busStop(17.2,-12.2);
 pine(-21.4,-18.6,9.5,2);dressTree(-21.4,-18.6,9.5);go(-21.4,-18.6);heap(0,0,2.4,2.3,.55);
 trail([-17,-10.2],[-13,-10.6],[-9.4,-12.4],[-8.4,-16]);trail([-17.6,-10.1],[-22,-10.8],[-26,-11.6],[-31,-10.6]);
 trail([14.4,-10.6],[11,-11],[9.3,-14],[8.9,-19]);trail([19.5,-10.8],[23.6,-11.3],[28,-10.4],[31,-10.9]);trail([-21,-15],[-18.9,-15.4],[-15.2,-14.8],[-14.6,-11.3]);
 // куча после трактора и сам трактор
 const big=[];go(20.4,-19.2);heap(0,0,4.6,2.9,2.1,{flat:1.7,rough:.3,dirt:.09,n:20,m:7,big});heap(-3,1.1,2.1,1.6,1,{rough:.3,dirt:.08,big});heap(3.4,.6,1.7,2,1.2,{rough:.3,big});solid(20.4,-19.2,7.6,4.4,2.1,'snow');hill(big);
 tractor(13.4,-18.3,-1.32,0x2f62a6);solid(13.4,-18.3,3.6,2.4,2.4);
 // уголок у гаража: ракушки, машина на вечной стоянке, покрышки
 for(const [z,c] of [[26.6,0x55705f],[29.7,0x7d4a38],[32.8,0x5a6c80]])shell(23,z,-Math.PI/2,c);solid(23,29.7,5.1,8.9,2.1);
 go(20.3,28.15);heap(0,0,1.1,.7,.6);go(20.4,31.25);heap(0,0,1,.7,.5);go(21.4,34.9);heap(0,0,2.2,.9,.9);
 path([[20.2,29.7],[17.6,29.3],[15.6,26.4],[14.4,21.4]],2.2,.26);
 solid(-24.4,27.6,2.1,4.6,1.5,'car');buried(-24.4,27.6,.06,0x8f3326,.75);
 // Покрышка в стопке — отдельный предмет, шапка снега улетает с верхней.
 go(-18.2,25.4);const tops={};for(const [x,z,n] of [[0,0,4],[.75,.1,3],[.3,.72,2]])for(let k=0;k<n;k++)tops[x]=fragile20.add('tyre',{x:ox+x,z:oz+z,r:.33,top:n*.21,row:'покрышки'},()=>pole(0x15171d,x+rnd()*.06,.13+k*.21,z+rnd()*.06,.33,.2,14));
 heap(.3,1.4,1.3,.7,.5);fragile20.more(tops[0],()=>cap(.6,.6,.16,.86,{hang:.02,sag:.02,step:.5}));fragile20.more(tops[.75],()=>cap(.6,.6,.14,.65,{x:.75,z:.1,hang:.02,sag:.02,step:.5}));
 go(-24.7,31.6);heap(0,0,1.3,1.9,.9);
 // машину у обочины откапывали и ушли греться
 solid(22.3,14.2,4.6,2.1,1.5,'car');buried(22.3,14.2,1.45,0x35507a,.4,true);go(20.2,16.2);heap(0,0,1.5,.9,.6,{rough:.35});bar(0x9a7348,[.2,.3,0],[.75,1.55,.2],.035);block(0x8b9298,.1,.3,-.03,.3,.42,.04,.2,0,-.35);
 trail([20.6,15.6],[24,16.4],[28,15],[31,14.2]);
 // отвалы по краям площадки
 for(const [x,z] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
  const a=[];for(let t=9.6;t<=22;t+=1.4)a.push([x*24.7,z*t]);bank(a,2.1,z<0?.85:.6,{rough:.4});
  if(z<0){const b=[];for(let t=9.8;t<=24;t+=1.4)b.push([x*t,z*22.6]);bank(b,2.2,.85,{rough:.4})}
 }
}
// Площадь: ёлка в огнях, горка, снег по краям. Середина пустая, там ездят.
function square(){
 // у высокой ели голый ствол, поэтому внутрь поставлены ещё две пониже
 for(const [h,size] of [[11.5,1.15],[7.4,1.75]]){pine(120,-120,h,2,false);trees.at(-1).size=size}dressTree(120,-120,17,8,90);go(120,-120);heap(0,0,3.1,2.9,.8,{n:18});light(0,.2,0,11,'#ffb869',5);
 const wood=0x94704c,rail=0x2f6a9a;go(141,-149);solid(141,-149.2,2.8,12.6,3.2);
 // горка: ледяной скат к ёлке, сзади лестница
 for(const x of [-1,1])for(const z of [-2.1,-.1]){block(0x5f4a37,x*.95,1.6,z,.14,3.2,.14);cap(.14,.14,.09,3.2,{x:x*.95,z,hang:.03,sag:.02,step:.2})}
 block(wood,0,2.1,-1.1,1.9,.1,2.1);sheet(4,10,(i,j)=>{const u=j/10,x=i/2-1;return [x*.78,2.17-2.05*Math.sin(Math.min(1,u*1.12)*Math.PI/2)**1.25+.1*x*x,-.1+u*8.6]},0xb4d3ee);
 for(const s of [-1,1]){
  for(let j=0;j<8;j++){const y=u=>2.42-2.05*Math.sin(Math.min(1,u*1.12)*Math.PI/2)**1.25;bar(j%2?0xd9dcd6:rail,[s*.86,y(j/8),-.1+j*.9],[s*.86,y((j+1)/8),-.1+(j+1)*.9],.07,.42)}
  block(rail,s*.95,2.85,-1.1,.06,.5,2);bar(wood,[s*.7,.1,-4.6],[s*.7,2.1,-2.1],.09,.2);bar(rail,[s*.8,1,-4.6],[s*.8,3,-2.1],.07);
  block(0x5f4a37,s*.8,.55,-4.6,.09,1.1,.09)
 }
 for(let k=0;k<7;k++)block(wood,0,.3+k*.28,-4.35+k*.35,1.4,.06,.28);block(0xc24a35,0,3.3,-2.1,2.1,.34,.06);cap(2.1,.08,.12,3.47,{z:-2.1,hang:.03,sag:.02});
 garland([-.95,3.1,-.1],[.95,3.1,-.1],6,.1,.34);for(const s of [-1,1])heap(s*1.5,3.4,.9,4.6,.65,{flat:1.7});
 // снег, который сгребли с площади
 const big=[];go(152,-152);heap(0,0,4.6,4.4,2.5,{flat:1.7,rough:.3,dirt:.09,n:20,m:7,big});heap(-4.6,1.4,2.4,2,1.2,{rough:.3,dirt:.08,big});heap(1.2,5,2,2.8,1.3,{rough:.3,big});solid(152,-152,7,7,2.5,'snow');hill(big);
 const edge=(a,b)=>{let run=[];const l=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.round(l/1.5),end=()=>{if(run.length>3)bank(run,2.3,.85,{rough:.4,dirt:.08});run=[]};
  for(let k=0;k<=n;k++){const x=mix(a[0],b[0],k/n),z=mix(a[1],b[1],k/n);if(roads.some(r=>(r.x!==120||r.z!==-120)&&Math.abs(x-r.x)<r.w+1&&Math.abs(z-r.z)<r.d+1)||obstacles.some(o=>Math.abs(x-o.x)<o.w+1.4&&Math.abs(z-o.z)<o.d+1.4))end();else run.push([x,z])}end()};
 edge([156,-144],[156,-90]);edge([133,-157.4],[146,-157.4]);edge([134,-83.4],[156,-83.4]);edge([84,-109],[84,-84]);edge([84,-131],[84,-142]);
 trail([120.6,-160.6],[121.4,-152],[118.6,-140],[121.8,-127]);trail([139.6,-140.6],[136,-138.4],[137.4,-150],[139.9,-154]);trail([123,-126.4],[131,-134],[138.6,-139.6]);trail([116.4,-125],[106,-134],[98,-141.6])
}
function yards(){
 yards08.forEach(({x,z},id)=>{
  [[1,1],[-1,1],[1,-1],[-1,-1]].forEach(([a,b],i)=>{
   if((i+id)%4===3)return;const X=x+a*9.7,Z=z+b*22.75;solid(X,Z,4.5,1.75,1.5,'car');buried(X,Z,a*Math.PI/2+(rnd()<.4?Math.PI:0),paints[(id*3+i*2)%7],range(.35,1));
   if((i+id)%4===0)trail([X-a*2,Z-b*1.1],[x+a*4,z+b*21.7],[x+a*1.2,z+b*22.6])
  });
  const a=id%2?1:-1;
  if(id===1||id===2){
   [0x55705f,0x5a6c80,0x7d4a38].forEach((c,i)=>shell(x+a*27.05,z-3.1+i*3.05,-a*Math.PI/2,c));solid(x+a*27.05,z-.05,5.1,9,2.1);
   go(x+a*25,z-5.6);heap(0,0,1.5,.9,.8);go(x+a*25,z+5.2);heap(0,0,1.6,1,1);
   laundry(x-a*27.2,z,Math.PI/2);trail([x-a*22,z-12],[x-a*26,z-6],[x-a*26.4,z+3])
  }else{
   carpetRack(x+a*27,z+3,a*-Math.PI/2);trail([x+a*24.6,z-9],[x+a*25.8,z-3],[x+a*25.9,z+2.4]);trail([x+a*25.8,z+3.6],[x+a*25,z+7],[x+a*24,z+11]);
   const big=[];go(x-a*27.1,z);heap(0,0,1.9,4.4,1.7,{flat:1.7,rough:.32,dirt:.07,n:20,m:6,big});solid(x-a*27.1,z,3,7,1.7,'snow');hill(big)
  }
  if(id===0||id===3){snowman(x-a*13,z+a*3.4,a*.9);trail([x-a*12.4,z+a*4.6],[x-a*9.6,z+a*7.4],[x-a*3,z+a*12.6])}
  // тропинки от подъездов через двор
  trail([x+.6,z+13.4],[x+2.2,z+9.6],[x+10.4,z+7],[x+11.6,z+1.4]);trail([x-.8,z-13.5],[x-3,z-10.2],[x-10.6,z-7.2],[x-11.4,z-1]);
  trail([x-1,z+13.6],[x-5.6,z+10.6],[x-13.4,z+13.2]);trail([x+1,z-13.4],[x+4,z-9.7],[x+7,z-8.9])
 })
}
function homesteads(){
 const F=[0x4f7d86,0x6d7f58,0x8a5a3c,0x54719a];
 // дома у четырёх сторон главного перекрёстка
 garden(31,-24.5,1,11,13.2,{c:F[0],wood:1,gate:1.1});garden(-31,-24.5,1,11,13.2,{c:F[2],car:-1,gate:-.6});
 garden(31,24.5,-1,11,13.2,{c:F[3],wood:-1,gate:-.8});garden(-31,24.5,-1,11,13.2,{c:F[1],wood:1,car:-1,gate:.8});
 // остальные угловые
 for(const [x,z,o] of [[31,91,{c:F[1],car:-1,gate:1.2}],[-31,91,{wood:-1}],[31,-91,{c:F[2],wood:1}],[-31,-91,{c:F[3],car:-1,gate:.9}]])garden(x,z+Math.sign(z)*4.5,Math.sign(z),11,13.2,o);
 for(const [x,z,o] of [[91,29,{c:F[2],wood:-1}],[91,-29,{car:1,gate:1.2}],[-91,29,{c:F[0],car:1}],[-91,-29,{wood:1,gate:1}]])garden(x,z-Math.sign(z)*4.5,-Math.sign(z),11,13.2,o);
 // крайние улицы
 for(let i=-90;i<=90;i+=30){
  if(i)garden(i,-144,1,20,13,{c:i%60?0:F[(i/30+3)%4],wood:i%60?1:0,car:i%60?0:-1,gate:i===30||i===-60?1.6:0});
  if(Math.abs(i)<90)garden(i,144,-1,20,13,{c:i%60?F[(i/30+4)%4]:0,wood:i%60?0:-1,car:i%60?1:0})
 }
 // топят не все; у перекрёстка дымят три дома из четырёх
 for(const b of buildings08)if(isCabin(b)&&(Math.max(Math.abs(b.x),Math.abs(b.z))<32?b.x>0||b.z<0:rnd()<.5)){go(b.x+b.w*.29,b.z-.55);smoke(0,b.h+3,0,range(.8,1.1),12)}
}
function streets(){
 for(const c of [-120,0,120])for(const along of [false,true])for(const s of [-1,1]){
  let run=[];const flush=()=>{if(run.length>3)bank(run,1.9,.5,{dirt:.09});run=[]};
  for(let t=-129;t<=129;t+=1.5){
   const o=c+s*9.05,x=along?t:o,z=along?o:t;
   if(roads.some(r=>Math.abs(x-r.x)<r.w+1&&Math.abs(z-r.z)<r.d+1)||gaps.some(g=>Math.hypot(x-g[0],z-g[1])<g[2])||obstacles.some(b=>b.w>.3&&Math.abs(x-b.x)<b.w+1.2&&Math.abs(z-b.z)<b.d+1.2)
    ||stores10.some(b=>Math.abs(x-b.x)<b.w/2+1.5&&Math.abs(z-b.front)<4))flush();else run.push([x,z])
  }
  flush()
 }
 // тупики улиц: сюда трактор сдвигает снег
 for(const [x,z] of [[0,133.4],[133.4,0],[-133.4,0]]){const a=x===0,big=[];go(x,z);heap(0,0,a?7.6:2.9,a?2.9:7.6,2.3,{flat:1.8,rough:.3,dirt:.09,n:24,m:7,big});solid(x,z,a?12.5:4,a?4:12.5,2.3,'snow');go(x+(a?5.5:-1),z+(a?-1:5.5));heap(0,0,2.6,2.6,1.3,{rough:.35,dirt:.08,big});hill(big)}
 // провода между фонарями
 const top=([x,z])=>[bulbs12.find(b=>b.position.x===x&&b.position.z===z).userData.lamp,x,7.5,z],run=(a,b)=>spans24.push({a:top(a),b:top(b),n:8,sag:Math.hypot(b[0]-a[0],b[1]-a[1])*.018});
 for(const j of [-120,0,120])for(const d of [[-90,-60],[-60,-30],[30,60],[60,90]]){run([j+10,d[0]],[j+10,d[1]]);const f=i=>Math.abs(i)===60?i+4:i;run([f(d[0]),j-10],[f(d[1]),j-10])}
 hang24(world,spans24.splice(0));
 // магазины: гирлянда, тропинки, сугробы под витриной
 for(const [i,b] of stores10.entries()){
  go(b.x,b.front);const s=b.side;
  if([3,5,8].includes(i)||Math.abs(b.z)<20&&b.x<0)garland([-b.w/2-.1,3.02,s*1.46],[b.w/2+.1,3.02,s*1.46],Math.round(b.w*1.2),.1,.36);
  heap(-b.w/2+.9,s*1,1.2,.8,.5);heap(b.w/2-1,s*1.1,1.4,.7,.42);
  trail([b.x,b.front+s*.8],[b.x+1.6,b.front+s*2.6],[b.x+6.4,b.front+s*3.4]);trail([b.x-.3,b.front+s*.8],[b.x-2.4,b.front+s*2.4],[b.x-8,b.front+s*3.1])
 }
}
// Котельная с полосатой трубой и теплотрасса аркой над выездом
function boiler(){
 go(47,-167.6);solid(47,-167.6,15.2,9.2,6);
 block(0x8a5a48,0,2.9,0,15,5.8,9);block(0x6d757b,0,.35,0,15.2,.7,9.2);block(0x55606a,0,5.85,0,15.4,.25,9.4);
 for(let i=-3;i<=3;i++)block(0x7a4e3e,i*2.45,2.9,4.55,.36,5.6,.14);
 for(let i=0;i<5;i++)plate('boiler',-3.7+i*2.45,3.5,4.56,1.9,2.6);for(const s of [-1,1])for(const z of [-2,1.6])plate('boiler',s*7.53,3.5,z,2.2,2.6,s*Math.PI/2);
 block(0x3f5260,-6.1,1.4,4.6,1.9,2.8,.12);plate('boilerName',-3.7,5.32,4.6,4.4,.82);
 cap(15.4,9.4,.45,5.95,{hang:.12,sag:.2,step:2.6});icicles(-7,7,5.8,4.85,26,.8);
 block(0x596872,4,6.8,-1.5,2.2,1.6,2.2);cap(2.2,2.2,.25,7.6,{x:4,z:-1.5,hang:.04,sag:.04});for(const x of [-3,-.8]){pole(0x7d858b,x,7.2,-1,.3,2.4,10);pole(0x7d858b,x,8.5,-1,.42,.25,10,.3)}
 light(-6.1,3.2,4.9,2,'#ffc27a');light(-6.1,.12,6.6,4,'#ff9c48',5);
 // уголь
 go(63.5,-168.5);heap(0,0,4.6,3.4,2.1,{c:0x22252b,flat:1.5,rough:.3});for(const [x,z] of [[-1.4,-1.2],[1.6,-.7],[.2,.9]])heap(x,z,1.7,1.2,.5,{y:.95});solid(63.5,-168.5,8,6,2.1);
 // труба
 bin='boiler';go(33.6,-169.2);solid(33.6,-169.2,4.2,4.2,37);
 block(0x6d757b,0,1.4,0,4.2,2.8,4.2);cap(4.2,4.2,.3,2.8,{hang:.05,sag:.08});
 const N=12,H=37,R=y=>1.62-.62*y/H,ring=(r,y,c,r2=0)=>sheet(20,1,(k,j)=>{const t=k/20*PI2,o=j?r2:r;return [Math.cos(t)*o,y,Math.sin(t)*o]},c,{wrap:true});
 for(let i=0;i<N;i++){const a=2.6+(H-2.6)*i/N,b=2.6+(H-2.6)*(i+1)/N;sheet(20,1,(k,j)=>{const t=k/20*PI2,y=j?b:a;return [Math.cos(t)*R(y),y,Math.sin(t)*R(y)]},i<3?0x9a8f86:i%2?0xb23227:0xe9e6df,{wrap:true,from:[0,(a+b)/2,0]})}
 ring(1.02,H+.02,0x3a3634);
 for(const y of [15,26,35.4]){
  const r=R(y)+.55;ring(r,y,0xc9d4e2,R(y)-.1);
  for(let k=0;k<10;k++){const t=k/10*PI2,u=(k+1)/10*PI2,c=Math.cos(t)*r,s=Math.sin(t)*r;bar(0x343a42,[c,y+.9,s],[Math.cos(u)*r,y+.9,Math.sin(u)*r],.06);bar(0x343a42,[c,y,s],[c,y+.9,s],.05)}
  if(y>16)for(let k=0;k<3;k++){const t=k/3*PI2+.5;light(Math.cos(t)*(r+.1),y+1,Math.sin(t)*(r+.1),y>30?2.6:1.6,'#ff2a1c',3,0)}
 }
 for(const s of [-.25,.25])bar(0x343a42,[s,2.8,R(3)+.2],[s,H,R(H)+.2],.05);
 smoke(0,H+.3,0,2.7,34);bin='';
 // трубы в обмотке
 const silver=0xa3acb4,line=(x0,x1,y)=>{
  go((x0+x1)/2,-161.4);const l=x1-x0;
  for(const k of [-.42,.42]){pole(silver,0,y,k,.26,l,10,1,0,0,Math.PI/2);for(let t=-l/2+1;t<l/2;t+=2.6)pole(0x7d868e,t,y,k,.275,.09,10,1,0,0,Math.PI/2);cap(l,.3,.2,y+.2,{z:k,hang:.03,sag:.04,step:1.6})}};
 line(10.4,43,.95);line(-44,-10.4,.95);line(-10.4,10.4,5.9);
 solid(26.7,-161.4,32.6,1.3,1.2);solid(-27.2,-161.4,33.6,1.3,1.2);
 for(const s of [-1,1]){
  go(s*10.4,-161.4);for(const k of [-.42,.42]){pole(silver,0,3.45,k,.26,5.2,10);for(const y of [.95,5.9])put(ballGeo,silver,0,y,k,.31,.31,.31)}
  for(const k of [-.95,.95])block(0x4b545d,-s*.55,3,k,.18,6,.18);block(0x4b545d,-s*.55,5.5,0,.2,.2,2.1);for(let y=.4;y<5;y+=1.5)bar(0x4b545d,[-s*.55,y,-.95],[-s*.55,y+1.5,.95],.07);solid(s*10.1,-161.4,1.4,2.2,6);heap(0,0,1.7,1.6,.6);
  for(let x=14;x<43;x+=5){go(s*x,-161.4);block(0x6d757b,0,.35,0,.4,.72,1.5);heap(0,0,1,1.1,.3)}
 }
 go(43.2,-162.3);for(const k of [-.42,.42])pole(silver,k,.95,-.2,.26,2.2,10,1,Math.PI/2);
 go(-44.4,-161.4);block(0x8a8378,0,.75,0,1.4,1.5,2);cap(1.4,2,.3,1.5);solid(-44.4,-161.4,1.4,2,1.5)
}

// ── Лесное кольцо. За вал можно заехать и зайти, поэтому крупные предметы твёрдые: wall().
// Кадр у дороги: +z смотрит на дорогу, x вдоль неё. off > 0 — справа по ходу круга.
function beside(i,off,turn=0,y=-.1){const p=loop[i],n=curveFrame(loop,i,true),k=-Math.sign(off);go(p.x+n.x*off,p.z+n.z*off,Math.atan2(n.x*k,n.z*k)+turn,y)}
// Встать в точку текущего кадра, выполнить и вернуться.
function inside(x,z,turn,fn){const m=M.clone(),X=ox,Z=oz,p=world3(x,0,z);go(p.x,p.z,Math.atan2(m.elements[8],m.elements[0])+turn,p.y);fn();M.copy(m);ox=X;oz=Z}
// Понизить снежный вал у обочины: у самой дороги остаётся низкий валик, дальше ровная площадка на высоте y.
// Ту же высоту через lower() получают колёса и ноги.
const ramps=[];
function openBank(i,side,half,near=.42,y=.02){
 const n=curveFrame(loop,i,true);ramps.push({x:loop[i].x,z:loop[i].z,nx:n.x,nz:n.z,side,half,near,y});
 for(const p of snowPatches){const P=p.g.attributes.position,U=p.g.attributes.uv;
  for(let k=0;k<P.count;k++){
   const X=P.getX(k),Z=P.getZ(k);if(Math.hypot(X-loop[i].x,Z-loop[i].z)>half+30)continue;
   P.setY(k,lower(X,Z,Math.abs(U.getX(k)),P.getY(k),[ramps.at(-1)]))}}
}
// Высота h снега в точке (x,z) на расстоянии a от середины дороги с учётом проездов.
function lower(x,z,a,h,list=ramps){
 if(a>5.7&&a<20)for(const g of list){
  const dx=x-g.x,dz=z-g.z;if(Math.abs(dx)>45||Math.abs(dz)>45||(dx*g.nx+dz*g.nz)*g.side<0)continue;
  const d=Math.abs(dx*g.nz-dz*g.nx);if(d<g.half+7)h=mix(h,a<7.6?h*g.near:Math.min(h,g.y),1-ease(d,g.half,g.half+7))
 }
 return h
}
const clearing=(i,off,r)=>{const p=loop[i],n=curveFrame(loop,i,true),X=p.x+n.x*off,Z=p.z+n.z*off;treeOff((x,z)=>Math.hypot(x-X,z-Z)<r*(1+.2*wave(x*.3,z*.3)))};
// Убрать деревья между дорогой в точке from и местом (i,off), чтобы его было видно заранее.
function glade(from,i,off,r){const a=loop[from],p=loop[i],n=curveFrame(loop,i,true),dx=p.x+n.x*off-a.x,dz=p.z+n.z*off-a.z,l=dx*dx+dz*dz;treeOff((x,z)=>{const t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/l));return Math.hypot(x-a.x-dx*t,z-a.z-dz*t)<r})}
const local=(...pts)=>pts.map(([x,z])=>{const p=world3(x,0,z);return [p.x,p.z]});
const sites=[];
function site(name,i,fn,reach=230){bin=name;const p=loop[i];sites.push({name,x:p.x,z:p.z,reach});fn(i);bin=''}
function forestStops(){
 // 1. Заброшенная остановка
 site('stop',50,i=>{
  openBank(i,-1,6);clearing(i,-14,8);beside(i,-11.6);const c=0xa8a49b;
  block(0x8f8c86,0,.14,0,6.2,.4,3);
  block(c,0,1.5,-1.3,5.8,2.6,.22);plate('mosaic',0,1.56,-1.17,5.2,2.3);
  for(const s of [-1,1]){for(const f of [1,-1])sheet(1,1,(a,j)=>[s*(2.8+f*.1),j?2.75:.3,a?-1.3:.55+j*.5],f>0?c:0x8d8a83,{from:[s*(2.8-f*9),1,0]});bar(c,[s*2.8,.3,.56],[s*2.8,2.78,1.06],.2,.1)}
  block(0x9a968d,0,2.92,.15,7,.26,3.9,-.07);cap(7,3.9,.62,3.02,{z:.15,base:(x,z)=>3.03+z*.07,hang:.14,sag:.2,step:1.3});icicles(-3.3,3.3,2.92,2.1,22,.7);
  // лавка: одна доска цела, вторая упала; снег намело внутрь
  for(const x of [-1.5,1.1])block(0x77736c,x,.55,-.8,.22,.44,.5);block(0x7a5f44,-.2,.8,-.8,3.1,.07,.24);block(0x6f553d,.7,.5,-.3,2.6,.06,.22,.5,.3,.12);
  wall(0,-1.3,6,.5,2.9);for(const s of [-1,1])wall(s*2.8,-.4,.3,2,2.9);
  heap(-1.9,-.3,1.5,1.3,.62,{y:.2});heap(2.2,.7,1.3,1.4,.5,{y:.2});heap(0,2.1,3.7,1,.35);heap(-4.3,-.4,1.8,2,1);heap(4.4,-.6,1.6,1.8,.85);
  pole(0x7c6a5c,4.6,1.35,1.9,.05,2.8,7,1,0,0,.14);block(0x8a4b30,4.38,2.6,1.92,.6,.5,.03,0,0,.14);block(0xb8a878,4.38,2.6,1.945,.5,.4,.01,0,0,.14);
  mark(local([-7,3.2],[-3,2.6],[-.6,.9]),.62,0,.1)
 });
 // 2. Охотничий домик со светом
 site('hut',158,i=>{
  openBank(i,-1,3.2);clearing(i,-26,14);clearing(i-12,-17,7);clearing(i-5,-19,8);beside(i,-27,-.42);
  const W=5.6,D=4.4,r=.145;
  for(let k=0;k<9;k++){const y=.32+k*.27,c=[0x6f5138,0x7b5b3f,0x664a33][k%3];for(const s of [-1,1]){pole(c,0,y,s*D/2,r,W+.6,7,1,0,0,Math.PI/2);pole(c,s*W/2,y+.13,0,r,D+.6,7,1,Math.PI/2)}}
  block(0x3b2c20,0,1.4,0,W-.1,2.5,D-.1);
  // крыша двускатная, конёк вдоль x
  for(const s of [-1,1]){block(0x4a3a2c,0,3.28,s*1.4,W+1.4,.12,3.35,s*.5);sheet(1,1,(a,j)=>[s*(W/2+.02),j?3.95:2.7,j?0:a?-D/2:D/2],0x6a4d35,{from:[0,3,0]})}
  cap(W+1.4,5.9,.55,0,{base:(x,z)=>4.02-Math.abs(z)*.546,hang:.12,sag:.2,step:1.1});icicles(-3.2,3.2,2.45,2.95,18,.55);
  block(0x7a5145,1.5,4.2,-.5,.6,1.7,.6);cap(.6,.6,.22,5.03,{x:1.5,z:-.5,hang:.04,sag:.03,step:.5});smoke(1.5,5.1,-.5,.95,14);
  plate('door',-1.5,1.25,2.36,.95,1.95);block(0x4a3a2c,-1.5,1.25,2.3,1.15,2.1,.08);plate('hut',.9,1.55,2.42,1.15,1.05);block(0xc9c2ae,.9,1.55,2.33,1.35,1.25,.1);plate('hut',2.96,1.6,.2,.95,.95,Math.PI/2);
  light(.9,1.55,2.7,2.6,'#ffb050');light(3.2,1.6,.2,2,'#ffb050');light(1.1,.16,5,4.6,'#ff9a3e',5);light(-2.3,2.1,2.75,1.3,'#ffcf7a');block(0x2a2d32,-2.3,2.1,2.5,.14,.26,.14);
  block(0x7a6048,-1.5,.2,2.9,1.6,.22,.9);wall(0,0,W+.4,D+.5,4);wall(-6.2,2.6,3,1.1,1.5,.5);const stack=walls.at(-1);
  // лыжи у стены
  for(const x of [2.3,2.45])block(0xa8432f,x,1.25,2.5,.08,2,.04,-.14,0,.04);for(const x of [2.2,2.62])pole(0x5b636b,x,1.05,2.62,.015,1.6,5,1,-.16);
  heap(-3.6,.8,1.6,2.6,.8);heap(3.8,-1.4,1.7,2,.9);heap(.9,3.1,1.7,.7,.4);
  const walkway=local([-1.5,3.5],[-1.2,7],[2.2,11],[5.4,15.4],[7,19.4]);mark(walkway,1.3,1,-.07);mark(walkway,.62,0,-.06);mark(local([-1,3.6],[-3.4,5.2],[-5.6,4.6]),.62,0,-.06);
  inside(-6.2,2.6,.5,()=>woodpile(stack,ox,oz,Math.atan2(M.elements[8],M.elements[0]),3,1.2));
  // санки с дровами
  inside(3.9,5,-.7,()=>{
   for(const s of [-1,1]){block(0x8a6a4a,s*.3,.12,0,.06,.05,1.9);bar(0x8a6a4a,[s*.3,.12,-.95],[s*.3,.42,-1.25],.05);for(const z of [-.6,.1,.8])block(0x8a6a4a,s*.3,.25,z,.05,.24,.05)}
   for(let k=0;k<4;k++)block(0x9a7850,-.27+k*.18,.4,0,.14,.04,1.8);for(let k=0;k<5;k++)pole(0x8b6a4a,-.2+(k%3)*.2,.5+(k>2?.14:0),0,.08,1.2,6,1,Math.PI/2)})
 },260);
 // 3. Просека с опорами ЛЭП
 site('power',262,i=>{
  const p=loop[i],n=curveFrame(loop,i,true),a=Math.atan2(n.z,n.x)-.3,dx=Math.cos(a),dz=Math.sin(a);
  treeOff((x,z)=>{const t=(x-p.x)*dx+(z-p.z)*dz,o=Math.abs((x-p.x)*-dz+(z-p.z)*dx);return Math.abs(t)<240&&o<9.5+1.5*wave(x*.2,z*.2)});
  for(const [k,o,r] of [[-7,-17,8],[-15,-14,7],[-23,-11,5],[-8,16,7],[-16,13,5]])clearing(i+k,o,r);
  const steel=0x6f7a86,rows=[],H=24,W=y=>y<16?2.1-1.55*y/16:.55,legs=[[1,1],[1,-1],[-1,-1],[-1,1]];
  for(const t of [-228,-160,-92,-27,34,98,162,226]){
   go(p.x+dx*t,p.z+dz*t,-a,-.12);const far=Math.abs(t)>130,Y=far?[0,8,16,H]:[0,4.6,8.6,12.2,16,20,H];
   for(let k=0;k<Y.length-1;k++){const a=Y[k],b=Y[k+1];legs.forEach(([x,z],j)=>{const [X,Z]=legs[(j+1)%4];bar(steel,[x*W(a),a,z*W(a)],[x*W(b),b,z*W(b)],.15);bar(steel,[x*W(a),a,z*W(a)],[X*W(b),b,Z*W(b)],.075);if(!far)bar(steel,[X*W(a),a,Z*W(a)],[x*W(b),b,z*W(b)],.075);bar(steel,[x*W(b),b,z*W(b)],[X*W(b),b,Z*W(b)],.075)})}
   const row=[];
   for(const [y,l] of [[16,3.4],[19.4,4.6],[22.6,3.2]])for(const s of [-1,1]){bar(steel,[0,y,s*.5],[0,y+.1,s*l],.12);bar(steel,[0,y+1.3,s*.5],[0,y+.1,s*l],.09);pole(0x8fb7ac,0,y-.55,s*l,.1,1.1,6);block(WHITE,0,y+.2,s*l*.6,.2,.09,l*.8);row.push(world3(0,y-1.1,s*l))}
   rows.push(row);for(const [x,z] of legs)block(0x8f8c86,x*2.1,.2,z*2.1,.6,.6,.6);wall(0,0,4.7,4.7,24);heap(0,0,3,2.6,.45)
  }
  const seg=[];for(let k=1;k<rows.length;k++)for(let j=0;j<6;j++){const c=u=>{const w=rows[k-1][j].clone().lerp(rows[k][j],u);w.y-=4*u*(1-u)*2.6;return w};for(let h=0;h<9;h++)seg.push(c(h/9),c((h+1)/9))}
  const m=new G.LineSegments(new G.BufferGeometry().setFromPoints(seg),cableMat);scene.add(m);sites.at(-1).wire=m
 },250);
 // 4. Мостик через ручей
 site('bridge',392,i=>{
  const p=loop[i],n=curveFrame(loop,i,true);
  for(const s of [-1,1]){
   openBank(i,s,5.4,.16,-.17);const at=t=>{const w=2.6*Math.sin(t*.085+s)+.05*t*s;return [p.x+n.x*s*t-n.z*w,p.z+n.z*s*t+n.x*w]};
   treeOff((x,z)=>{for(let t=9;t<78;t+=4){const p=at(t);if(Math.hypot(x-p[0],z-p[1])<5.4)return true}return false});
   const mid=[];for(let t=7.2;t<78;t+=1.6)mid.push(at(t));
   const shift=(k,o)=>{const [nx,nz]=across(mid,k);return [mid[k][0]+nx*o,mid[k][1]+nz*o]};
   // лёд, посередине чёрная вода
   go(mid[0][0],mid[0][1]);
   sheet(6,mid.length-1,(a,k)=>{const o=[-2.7,-1.6,-.9,0,.9,1.6,2.7][a],p=shift(k,o+.4*wave(k*.5,a)),open=1-Math.min(1,Math.abs(o)/1.5)-.35*wave(k*.33,1);return [p[0]-ox,-.075+(Math.abs(o)>2?.05:0),p[1]-oz,open>.35?.12:Math.abs(o)>1.5?1.15:.62]},0x9fb6cc);
   for(const k of [-1,1])bank(mid.map((_,j)=>shift(j,k*3.7)),3.3,1,{dirt:0,rough:.45,y:-.1});
   // камыш у воды
   for(let c=0;c<7;c++){const k=2+Math.floor(rnd()*mid.length*.5),o=(rnd()<.5?-1:1)*2.5,p=shift(k,o);go(p[0],p[1]);for(let j=0;j<6;j++){const x=rnd()*.9,z=rnd()*.9,h=range(1,1.7);pole(0x9a8258,x,h/2,z,.012,h,4,1,range(-.12,.12),0,range(-.12,.12));if(j%2)pole(0x5b3f2a,x,h,z,.035,.2,6)}}
   // перила и бордюр
   beside(i,s*7.9);const len=15;wall(0,0,len+.4,.4,1.5);
   block(0x9b9a94,0,.16,0,len,.42,.5);cap(len,.5,.16,.37,{hang:.02,sag:.04,step:1.5});
   for(let k=0;k<=8;k++){const x=-len/2+len*k/8;for(let j=0;j<4;j++)block(j%2?0xe9ece8:0xb5342a,x,.5+j*.25,0,.1,.25,.1)}
   for(const y of [.78,1.36])block(0xe9ece8,0,y,0,len,.075,.08);cap(len,.08,.11,1.4,{hang:.035,sag:.03,step:1});
   for(const e of [-1,1]){block(0x8f8c86,e*len/2,.75,0,.42,1.5,.42);cap(.42,.42,.24,1.5,{x:e*len/2,hang:.05,sag:.04,step:.4})}
   // название реки повёрнуто к едущему по кругу
   if(s>0)inside(9.8,-.9,.9,()=>{for(const x of [-.75,.75])pole(0x8d949a,x,1.3,0,.04,2.8,7);plate('river',0,2.35,.06,2.4,.84);block(0x7c848b,0,2.35,.02,2.44,.88,.03);cap(2.4,.06,.13,2.8,{z:.02,hang:.03,sag:.02})})
  }
 });
 // 5. Лесовозная площадка
 site('timber',533,i=>{
  openBank(i,-1,11);clearing(i,-24,17);clearing(i-9,-18,9);clearing(i+9,-18,9);glade(i-23,i-4,-22,4.2);
  const pile=(n,len)=>{
   for(let k=0;k<n;k++)for(let a=0;a<n-k;a++){const R=range(.19,.25),X=(a-(n-k-1)/2)*.47,y=.28+k*.4,c=pick([0x7d5b41,0x8a6a4c,0xb9b4aa,0x6c4e38]);pole(c,X,y,rnd()*.4,R,len,8,.92,Math.PI/2);for(const s of [-1,1])pole(0xd9ae76,X,y,s*(len/2+.01)+rnd()*.3,R*.88,.03,8,1,Math.PI/2)}
   for(const s of [-1,1])for(const e of [-1,1])pole(0x5d4a38,s*(n*.235+.12),.75,e*len*.32,.07,1.7,6);
   sheet(8,6,(a,j)=>{const u=a/4-1,x=u*n*.235;return [x*1.02,.65+(n-1)*.4*(1-Math.abs(u))+(Math.abs(u)>.99||j===0||j===6?-.02:.24+.1*wave(a+j,x*3)),(j/6-.5)*(len-.3)]},WHITE);
   heap(0,0,n*.36,len*.55,.35,{flat:3})};
  beside(i,-22);
  inside(-9,-1,.12,()=>pile(7,6.2));inside(-3.6,-2.2,.05,()=>pile(6,6));inside(3.2,-3,-.16,()=>pile(7,6.4));
  wall(-9,-1,3.5,6.4,3,.12);wall(-3.6,-2.2,3,6.2,3,.05);wall(3.2,-3,3.5,6.6,3,-.16);wall(8.6,1.6,1.9,3.4,2.4,.6);wall(11.6,-3.5,4.8,2.5,2.7);wall(-12.4,3,.3,.3,7.4,0,'post');wall(-12.9,9.6,1.7,.2,2);
  for(let k=0;k<9;k++)pole(0x8a6a4c,range(5,12),.12,range(-8,-3),.16,range(.5,2.4),7,1,Math.PI/2,0,rnd()*3);
  // накатанная площадка
  sheet(8,5,(a,j)=>[(a/8-.5)*25+wave(j,a)*1.1,.055+.03*wave(a*2,j*2),-6+j/5*18.4+wave(a,j*2)*.6,.86+.05*wave(a*3,j)],0xc3ccd9);
  for(const x of [-3.4,1.2,4.6])mark(local([x,13],[x+1.2,6],[x+3,1]),2.2,1,.1);
  inside(8.6,1.6,.6,()=>tractor(ox,oz,Math.atan2(M.elements[8],M.elements[0]),0xb8612a));
  // прожектор и бытовка
  pole(0x5d4a38,-12.4,3.6,3,.11,7.4,8);block(0x2a2f35,-12.2,7.1,3.2,.6,.4,.3,.5);light(-12.2,7.05,3.5,3.4,'#ffdca0');light(-8.5,.2,4.5,9,'#ffb869',5);
  block(0x4f6f63,11.6,1.45,-3.5,4.6,2.3,2.3);block(0x2c3338,11.6,.22,-3.5,4.8,.25,2);cap(4.6,2.3,.36,2.6,{x:11.6,z:-3.5});plate('hut',10.7,1.6,-2.33,.9,.8);plate('door',12.6,1.35,-2.33,.8,1.8);light(10.7,1.6,-2.1,1.7,'#ffb862');pole(0x3a4046,13.2,3.1,-3.9,.06,1.2,7);smoke(13.2,3.8,-3.9,.5,9);
  for(const x of [-13.6,-12.2])pole(0x7a6048,x,.95,9.6,.05,1.9,6);plate('timber',-12.9,1.7,9.68,2.3,.6);block(0x7a6048,-12.9,1.7,9.64,2.34,.64,.04);cap(2.34,.05,.12,2.02,{x:-12.9,z:9.64,hang:.03,sag:.02});
  heap(-11,1,2,2.6,.9);heap(12,3,2,1.6,.8);heap(14,9,2.4,1.6,1)
 },260);
 // 6. Грузовик с аварийкой
 site('truck',702,i=>{
  openBank(i,1,8.5,.42,.05);const p=loop[i],n=curveFrame(loop,i,true),X=p.x+n.x*10.7,Z=p.z+n.z*10.7;clearing(i,13,5);
  go(X,Z,n.yaw+.035,.04);wall(0,.08,2.56,7.7,3.4);
  // тот же рабочий грузовик, только другого цвета
  freight10.updateMatrixWorld(true);
  freight10.traverse(m=>{if(!m.isMesh||m.material.map)return;const c=m.material.color.getHex();L.copy(m.matrixWorld);emit(m.geometry,c===0xb83829?0x2c6a86:c===0xef8929||c===0xff9439?0xd8d3c4:c===0x324760?0x7f3b2c:c)});
  cap(2.49,5.25,.34,3.44,{z:1.19,hang:.03,sag:.08,step:1.2});cap(2.3,1.9,.2,2.9,{z:-2.6,hang:.02,sag:.03,step:1});
  for(const s of [-1,1]){light(s*1.05,1.18,-3.85,1.5,'#ff9a20',2);light(s*1.02,.8,3.95,1.7,'#ff9a20',2)}
  heap(1.6,.4,.8,4,.35);heap(.2,-4.6,1.4,.8,.3);
  // следы водителя и знак аварийной остановки
  go(X,Z,n.yaw);mark(local([-1.7,-2.4],[-1.8,1],[-1.75,4.6],[-1.9,8],[-2,13.4]),.62,0,.1);
  inside(-2,14,0,()=>{M.elements[13]=.2;for(const [a,b] of [[[-.32,0,0],[.32,0,0]],[[-.32,0,0],[0,.56,0]],[[.32,0,0],[0,.56,0]]])bar(0xd2281e,a,b,.075,.03)})
 });
 // 7. Пожарная вышка
 site('tower',812,i=>{
  clearing(i,-23,8);clearing(i-9,-14,7);clearing(i-15,-10,5);beside(i,-23,.2);
  wall(0,.2,4.8,5.2,17);
  const H=17,W=y=>2.3-1.15*y/H,c=0x6b5240,legs=[[1,1],[1,-1],[-1,-1],[-1,1]];
  for(const [a,b] of [[0,4.4],[4.4,8.6],[8.6,12.8],[12.8,H]])legs.forEach(([x,z],j)=>{const [X,Z]=legs[(j+1)%4];bar(c,[x*W(a),a,z*W(a)],[x*W(b),b,z*W(b)],.24);bar(c,[x*W(a),a,z*W(a)],[X*W(b),b,Z*W(b)],.11);bar(c,[X*W(a),a,Z*W(a)],[x*W(b),b,z*W(b)],.11);bar(c,[x*W(b),b,z*W(b)],[X*W(b),b,Z*W(b)],.15);bar(WHITE,[x*W(b),b+.12,z*W(b)],[X*W(b),b+.12,Z*W(b)],.16,.09)});
  block(c,0,H,0,3.6,.16,3.6);for(const [x,z] of legs)block(c,x*1.55,H+1.5,z*1.55,.14,3,.14);
  for(const y of [.55,1.05])for(const s of [-1,1]){block(c,0,H+y,s*1.6,3.3,.1,.07);block(c,s*1.6,H+y,0,.07,.1,3.3)}
  block(0x7d6048,0,H+1.35,0,2.3,2.5,2.3);for(const s of [-1,1]){block(0x1d2730,0,H+1.75,s*1.16,1.7,.8,.03);block(0x1d2730,s*1.16,H+1.75,0,.03,.8,1.7)}
  sheet(12,4,(k,j)=>{const t=(k/3+.5)*Math.PI/2,r=[2.6,3,2.95,1.6,.05][j],o=r*.7071/Math.max(Math.abs(Math.cos(t)),Math.abs(Math.sin(t)));return [Math.cos(t)*o,H+[2.7,2.82,3.2,3.95,4.75][j],Math.sin(t)*o]},WHITE,{wrap:true});
  for(const s of [-.24,.24])bar(c,[s,0,2.75],[s,H,1.5],.07);for(let y=.5;y<H;y+=.6)bar(c,[-.24,y,2.75-1.25*y/H],[.24,y,2.75-1.25*y/H],.05);
  heap(0,0,3.4,3.2,.6);heap(3,1.4,1.6,1.6,.8);light(0,H+1.8,1.3,1.5,'#ffb862')
 },300);
 // 8. Поворот с видом на посёлок: просвет в лесу до самой трубы
 site('view',1096,()=>{
  const ax=122,az=-352,l=Math.hypot(33.6-ax,-169-az),dx=(33.6-ax)/l,dz=(-169-az)/l;
  treeOff((x,z)=>{const t=(x-ax)*dx+(z-az)*dz,o=(x-ax)*-dz+(z-az)*dx;return t>12&&t<206&&z<-176&&o>-9-.1*t&&o<11+.13*t});
  // щиты от заносов на поляне
  for(let k=0;k<6;k++){go(66-k*9.5,-246+k*3.2,-.33,-.1);wall(0,0,7.5,.3,1.45);
   const span=spans(2,3.75,1.875,.15,1.45,walls.at(-1)),bit=(i,draw)=>{let b;fragile20.more(span[i],()=>b=fragile20.piece(draw));return b};
   for(let j=0;j<5;j++){const shade=.9+.1*rnd();for(let i=0;i<4;i++)bit(i>>1,()=>block(0x7a6a58,-2.775+i*1.85,.3+j*.27,0,1.85,.13,.05,0,0,0,shade))}
   for(const x of [-3.4,0,3.4])bit(x<0?0:1,()=>block(0x5d5348,x,.75,.08,.1,1.6,.1));
   heap(0,1.5,4.6,1.9,.8,{flat:1.6});cap(7.4,.05,.1,1.44,{hang:.03,sag:.02,step:1.85,cut:[0,0,1,1].map(i=>bit(i,()=>{}))})}
  // огни посёлка: сквозь дымку их видно раньше самих домов
  for(let k=0;k<46;k++){go(range(-105,110),pick([-143.6,-156.4,-88,-38]));light(0,range(1.4,3)+(oz>-100?range(0,10):0),0,range(.5,.9),pick(['#ffb259','#ffc67d','#ff9f45','#e8efff']),4)}
  for(const x of [-86,-56,-30,10,30,64,90]){go(x,-130);light(0,7.2,0,1.5,'#ffa552',4)}
 },300);
 // 9. Брошенный автобус
 site('bus',1296,i=>{
  openBank(i,-1,3);clearing(i,-17,8);glade(i-26,i-2,-17,3.4);beside(i,-17,.32,-.35);
  const Z=[[-1.2,.6],[-1.24,1],[-1.24,1.62],[-1.2,2.4],[-1.02,2.82],[-.5,3],[.5,3],[1.02,2.82],[1.2,2.4],[1.24,1.62],[1.24,1],[1.2,.6]],X=[[-4.15,.86],[-4.05,.97],[-3.7,1],[0,1],[3.7,1],[4.05,.97],[4.15,.86]];
  const body=(a,b,c)=>sheet(b-a,6,(k,j)=>{const [z,y]=Z[a+k],[x,s]=X[j];return [x,.6+(y-.6)*s,z*s]},c,{from:[0,1.7,0]});
  body(0,2,0x9a4a34);body(9,11,0x9a4a34);body(2,9,0xc9bb94);
  for(const s of [-1,1]){
   sheet(3,3,(a,j)=>[s*4.16,.62+j*.72,(a/3-.5)*2.06*(1-.1*(j>2))],0xc9bb94,{from:[0,1.5,0]});block(0x9a4a34,s*4.165,.95,0,.03,.7,2.04);for(const z of [-.52,.52])block(0x1a222b,s*4.17,2.05,z,.03,.84,.92);
   for(let k=-3;k<=3;k++){if(s>0&&k===3)continue;block(k===1&&s>0?0xbfcbd8:0x1a222b,k*1.06,2.02,s*1.235,.86,.74,.05,s*-.04);block(0xb0a27d,k*1.06,1.62,s*1.25,.9,.05,.05)}
   for(const x of [-2.6,2.3])pole(0x23262b,x,.62,s*1.16,.52,.24,14,1,Math.PI/2);
   block(0x7a5538,s*1.4-.4,1.2,s*1.255,.9,.34,.01);block(0x7a5538,-s*2.1,.95,s*1.25,1.3,.24,.01)
  }
  block(0x1a222b,3.2,1.55,1.24,.74,1.9,.06);for(const z of [-.8,.8])pole(0xb9b39f,4.18,1.02,z,.15,.05,10,1,0,0,Math.PI/2);
  cap(8,2.2,.52,2.95,{hang:.04,sag:.16,step:1.2});
  wall(0,0,8.4,2.6,3);
  heap(0,0,5.4,2.5,1.1,{flat:3,n:24,m:7});heap(-3.4,1.5,2.4,1.5,1.35);heap(4.6,-.5,1.6,2.2,1.5);heap(3.4,2,1.5,1,.7,{y:.2})
 });
 // Развилка у посёлка: указатель и стела
 site('gate',1163,()=>{
  beside(1138,9.6,.5);wall(0,-.08,3,.2,3.7);for(const x of [-1.4,1.4])pole(0x8d949a,x,1.7,-.08,.06,3.6,8);plate('route',0,2.75,.03,3.7,1.95);block(0x7c848b,0,2.75,-.02,3.74,1.98,.05);cap(3.74,.08,.18,3.74,{hang:.04,sag:.03});heap(0,0,2.4,1.2,.5);
  for(const p of snowPatches){const P=p.g.attributes.position;for(let k=0;k<P.count;k++){const x=P.getX(k),z=P.getZ(k);if(x>7.6&&x<18&&z>-272&&z<-250)P.setY(k,mix(P.getY(k),Math.min(P.getY(k),.05),1-ease(Math.abs(z+262),4,9)))}}
  treeOff((x,z)=>Math.hypot(x-11,z+264)<9);
  go(10.8,-262,-.25+Math.PI,-.05);wall(0,0,4.6,1.5,4.6);
  block(0x8f8c86,0,.2,0,4.6,.6,1.5);cap(4.6,1.5,.2,.5,{hang:.04,sag:.1,step:1.2});
  // наклонный пилон и табличка
  for(const f of [1,-1])sheet(1,1,(a,j)=>[-1.9+(a?.55:0)+(j?.25:0),j?4.6:.3,f*.2],0xb8b4aa,{from:[-1.5,2,-f*9]});
  for(const [x,f] of [[-1.9,1],[-1.35,-1]])sheet(1,1,(a,j)=>[x+(j?.25:0),j?4.6:.3,a?.2:-.2],0xa8a49a,{from:[x+f*9,2,0]});cap(.55,.4,.22,4.6,{x:-1.37,hang:.05,sag:.04,step:.5});
  for(const f of [1,-1]){block(0xb23227,-1.42,3.6,f*.215,.4,.12,.02);block(0xe9e6df,-1.46,3.35,f*.215,.4,.12,.02);block(0x35507a,-1.5,3.1,f*.215,.4,.12,.02);plate('town',.75,2,f*.07,3.9,1.36,f>0?0:Math.PI)}
  block(0x8d949a,.75,2,0,4,1.44,.08);block(0x7c848b,2.5,1,0,.12,1.6,.12);cap(4,.1,.2,2.72,{x:.75,hang:.04,sag:.03});
  light(.75,.75,.9,1.4,'#ffd9a0');heap(0,.9,2.8,.8,.35)
 },260)
}

// ── Окна: у каждой комнаты свой свет, ночью большинство гаснет
function windows(){
 for(const [key,m] of wallMaps){
  const [cols,levels,,,shop]=key.split('/'),old=m.onBeforeCompile;m.customProgramCacheKey=()=>cols+'-'+levels+shop;
  m.onBeforeCompile=(s,r)=>{
   old.call(m,s,r);s.uniforms.lampsOn=lamps;s.uniforms.clock=fx.t;
   s.vertexShader='varying vec3 house;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nhouse=vec3(0.);\n#ifdef USE_INSTANCING\nhouse=instanceMatrix[3].xyz;\n#endif');
   s.fragmentShader='uniform float lampsOn,clock;varying vec3 house;\n'+s.fragmentShader
    .replace(/float light=win\*[^;]+;/,`
 vec3 room=vec3(floor(vMapUv*vec2(${cols}.0,${levels}.0)),floor(house.x*1.7+house.z*2.9));
 vec3 dieRoom=fract(sin(vec3(dot(room,vec3(12.99,78.23,3.17)),dot(room,vec3(39.35,11.14,7.31)),dot(room,vec3(73.16,52.24,1.93))))*43758.55);
 float lum=dot(diffuseColor.rgb,vec3(.3,.5,.2)),warmth=diffuseColor.r-diffuseColor.b,on=step(dieRoom.x,lampsOn);
 // внизу посередине дверь, окна там нет; витрины светят как раньше
 float store=${shop==='true'?'step(room.y,.5)':'0.'},hole=1.-step(abs(room.x-${cols>>1}.),.5)*step(room.y,.5);
 float bright=win*hole*smoothstep(.14,.28,warmth),cold=win*hole*(1.-smoothstep(.38,.5,lum))*(1.-smoothstep(.02,.1,warmth));
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.2,.29,.4)*(.3+lum),bright*(1.-on));
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.95,.62,.33)*(.42+1.5*lum),cold*on);
 float light=mix(max(bright,cold)*on*mix(.45,1.05,dieRoom.y*dieRoom.y),win*smoothstep(.14,.28,warmth),store);
 vec3 glowTone=dieRoom.z<.62?vec3(1.12,.6,.22):dieRoom.z<.8?vec3(1.05,.78,.42):dieRoom.z<.94?vec3(.72,.86,.98):vec3(.3,.45,.95)*(.75+.25*sin(clock*3.+dieRoom.x*50.)*sin(clock*7.3));`)
    .replace('vec3(1.12,.62,.24)','glowTone')
  }
 }
}

// ── Следы игрока
const steps={max:260,next:0,x:NaN,z:NaN,side:1};
let prints;
function surface(x,z){
 const away=Math.hypot(x-state.x,z-state.z),near=1-ease(away,11,18),cover=mix(.105,driftDepth(x,z),1-ease(away,24,64)),pressed=ease(snowSample(x,z),.015,.87),town=Math.max(Math.abs(x),Math.abs(z))<130;
 if(town&&inRoad(x,z)&&!heaps22.top(x,z))return .004+cover-Math.max(0,cover-.012)*pressed*near;
 const r=projectRoad(x,z).dist;if(town)return heaps22.top(x,z)||-.01;
 const h=terrain46(x,z);return cover*(1-ease(r,5.1,7.2))*(1-pressed*near)+h-Math.max(0,h)*.46*pressed*near
}
function walkPrints(){
 if(!active||!walking||isShopPoint(walk.x,walk.z)||indoors10()){steps.x=NaN;return}
 const dx=walk.x-steps.x,dz=walk.z-steps.z,d=Math.hypot(dx,dz);
 if(!(d<4)){steps.x=walk.x;steps.z=walk.z;return}
 if(d<.7)return;
 const yaw=Math.atan2(-dx,-dz);steps.side*=-1;steps.x=walk.x;steps.z=walk.z;
 const x=walk.x+Math.cos(yaw)*.115*steps.side,z=walk.z-Math.sin(yaw)*.115*steps.side,y=surface(x,z),h=.16;
 v.set(surface(x-h,z)-surface(x+h,z),2*h,surface(x,z-h)-surface(x,z+h)).normalize();
 q.setFromUnitVectors(v2.set(0,1,0),v).multiply(new G.Quaternion().setFromAxisAngle(v2,yaw-steps.side*.09));
 L.compose(v.set(x,y+.012,z),q,s3.set(1,1,1));
 const max=economy?120:steps.max,k=steps.next++%max;prints.setMatrixAt(k,L);prints.count=Math.min(max,Math.max(prints.count,k+1));prints.instanceMatrix.needsUpdate=true
}

let signsMat,nextLook=0;
function finish(){
 // Труба меньше тонет в тумане, иначе её не видно с кольца.
 const tall=paint36.clone();tall.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <fog_fragment>',G.ShaderChunk.fog_fragment.replaceAll('airAmount(vFogRay)','airAmount(vFogRay*.5)'))};tall.customProgramCacheKey=()=>'tall';
 for(const [id,b] of bins){
  const g=new G.BufferGeometry();for(const [k,a] of [['position',b.p],['normal',b.n],['color',b.c]])g.setAttribute(k,new G.BufferAttribute(new Float32Array(a),3));
  g.setIndex(b.i);g.computeBoundingSphere();
  const m=new G.Mesh(g,id==='boiler'?tall:paint36),s=sites.find(s=>s.name===id),c=g.boundingSphere.center;m.castShadow=m.receiveShadow=true;m.name='village '+id;m.userData.pieces=b.pieces;
  (id.includes(':')?world:scene).add(m);
  if(s)s.mesh=m;else sites.push({mesh:m,x:c.x,z:c.z,reach:id==='boiler'?420:0})
 }
 bins.clear();
 const flat=(b,m,order=0)=>{const g=new G.BufferGeometry();for(const [k,a,n] of [['position',b.p,3],['normal',b.n,3],['uv',b.uv,2]])g.setAttribute(k,new G.Float32BufferAttribute(a,n));g.setIndex(b.i);const o=new G.Mesh(g,m);o.userData.pieces=b.pieces;o.receiveShadow=true;o.renderOrder=order;scene.add(o)};
 const map=tex(1024,1024,g=>paintPlates(g)),glowMap=tex(1024,1024,g=>paintPlates(g,true));map.anisotropy=glowMap.anisotropy=4;
 russo.then(()=>{for(const [t,f] of [[map,false],[glowMap,true]]){paintPlates(t.image.getContext('2d'),f);t.needsUpdate=true}});
 signsMat=new G.MeshLambertMaterial({map,emissiveMap:glowMap,emissive:0xffffff});flat(plates,signsMat);
 const ground=tex(512,512,g=>{
  for(let i=0;i<4;i++)shoe(g,128+(i%2?34:-34),64+i*128,44,60);
  for(let y=0;y<512;y+=4)for(let x=256;x<512;x+=4){const t=Math.abs(x-384)/128,a=(1-t**3)*(.2+.07*Math.sin(y*PI2/512*3+x*.05)*Math.sin(x*.09)+.06*rnd());g.fillStyle='rgba(86,104,140,'+Math.max(0,a).toFixed(3)+')';g.fillRect(x,y,4,4)}
  g.globalAlpha=.42;for(let i=0;i<16;i++)shoe(g,384+range(-66,66),(i*61)%512,28,56)
 });ground.wrapT=G.RepeatWrapping;ground.anisotropy=8;
 const soft=m=>new G.MeshLambertMaterial({map:m,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-8});
 flat(marks,soft(ground),2);
 const one=new G.PlaneGeometry(.17,.35);one.rotateX(-Math.PI/2);
 prints=new G.InstancedMesh(one,soft(tex(64,128,g=>shoe(g,32,62,46,112))),steps.max);prints.count=0;prints.frustumCulled=false;prints.renderOrder=3;prints.receiveShadow=true;scene.add(prints);
 buildFX()
}
function build(){roofs();crossroads();square();yards();homesteads();boiler();streets();forestStops();windows();finish();buildHills()}
function frame(dt,now){
 const d=day12.value,f=1-Math.exp(-dt*.6),w=fx.wind.value;
 fx.t.value=now/1000%5000;fx.day.value=d;fx.gold.value=gold12.value;fx.haze.value.copy(scene.fog.color);fx.thick.value=scene.fog.density;
 w.x+=(weather.wind.x-w.x)*f;w.y+=(weather.wind.z-w.y)*f;
 walkPrints();frameHills(now);
 if(now<nextLook)return;nextLook=now+350;
 // Далёкое прячем там, где туман уже съел его целиком.
 const x=cam.position.x,z=cam.position.z,far=Math.min(economy?125:240,1.8/scene.fog.density);
 for(const s of sites){const on=Math.hypot(x-s.x,z-s.z)<(s.reach>400?s.reach:s.reach?Math.min(economy?s.reach:Math.max(s.reach,265),far*1.2):far+30);if(s.mesh)s.mesh.visible=on;if(s.wire)s.wire.visible=on}
 smokeMesh.geometry.instanceCount=Math.ceil(puffs.length*(economy?.5:1));
 signsMat.emissiveIntensity=1-.72*d;
 // Сколько окон горит: днём мало, вечером половина, глубокой ночью одно из десяти. Час московский, как у всей игры.
 const h=mskHour(),late=h>12?.5*ease(h,22,24):h<5?.5+.5*ease(h,0,1.5):1-ease(h,5,7);
 lamps.value=mix(mix(.56,.1,late),.14,d)
}
// Огонёк фонаря, который виден с кольца сквозь дымку.
function lamp(x,z,out){
 const a=lightMesh.geometry.attributes.at;
 lights.forEach((l,i)=>{const w=out?0:l[3];if(l[4]==='#ffa552'&&Math.hypot(l[0]-x,l[2]-z)<5&&a.getW(i)!==w){a.setW(i,w);a.needsUpdate=true}})
}
return {build,frame,sites,walls,hills,blocks,lower,surface,lamp}
})();

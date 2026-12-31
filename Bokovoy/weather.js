// Погода: мороз, тихий снег, позёмка, метель и переходы между ними.
// Файл подключён раньше game.js и пользуется его переменными, поэтому работает только после запуска игры.
'use strict';
const weather=(()=>{
const T=THREE;
// ---------- Какая бывает погода ----------
// fog — множитель густоты воздуха, dim — насколько темнее день, snow — сколько снега падает, drift — позёмка по дороге,
// wind — ветер в м/с, fall — как быстро падает снег, frost — ясный мороз: звёзды, столбы света, блеск,
// fill — во сколько раз быстрее обычного заносит следы (0 — как в тихую погоду).
const KIND={
 frost:{fog:.72,dim:0,  snow:0,  drift:0,  wind:.7,  fall:.14,frost:1,  fill:0},
 snow: {fog:1.12,dim:.32,snow:1, drift:0,  wind:1.4, fall:.62,frost:0,  fill:.6},
 blow: {fog:.95,dim:.08,snow:.12,drift:.8, wind:8,   fall:.6, frost:.3, fill:1},
 storm:{fog:2.5,dim:.74,snow:2.4,drift:1,  wind:10.5,fall:1.5,frost:0,  fill:3.5}
};
const KEYS=Object.keys(KIND.frost);
// Что бывает после чего и как часто. Метель чаще всего приходит из позёмки: сначала поднимается ветер.
const NEXT={frost:{snow:7,blow:3},snow:{frost:7,blow:2.2,storm:.6},blow:{frost:4,snow:3.5,storm:3},storm:{snow:5,frost:2.5,blow:2.5}};

// ---------- Расписание ----------
// Считается только из московской даты, поэтому у всех игроков погода одна и та же без сообщений по сети.
const DAY=864e5,MSK=108e5;
const random=seed=>()=>{seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const morning=day=>random(day*7919+13)()<.55?'frost':'snow';
const days=new Map();
// Смены погоды за московские сутки: с какой минуты, что и сколько минут длится переход.
function plan(day){
 let list=days.get(day);if(list)return list;
 const r=random(day*104729+7),tomorrow=morning(day+1);let at=0,name=morning(day);
 list=[];
 for(;;){
  const rest=1440-at;list.push({at,name,fade:2+2*r()});
  if(rest<=50)break;
  // Последний отрезок суток не короче 20 минут, метель короткая.
  at+=name==='storm'?15+5*r():rest<70?rest/2:20+30*r();
  const left=1440-at,can=Object.entries(NEXT[name]).filter(([k])=>k==='storm'?left>=70:left>50||k!==tomorrow);
  let pick=r()*can.reduce((sum,[,w])=>sum+w,0);
  name=can.find(([,w])=>(pick-=w)<0)?.[0]||can[0][0]
 }
 if(days.size>4)days.clear();
 days.set(day,list);return list
}
const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)};
// Погода в любой момент: миллисекунды как в Date.now(). Для проверки можно подставить любое время.
function at(ms){
 const day=Math.floor((ms+MSK)/DAY),minute=(ms+MSK-day*DAY)/6e4,list=plan(day);
 let i=list.length-1;while(list[i].at>minute)i--;
 const now=list[i],old=i?list[i-1]:plan(day-1).at(-1),A=KIND[old.name],B=KIND[now.name],f=(minute-now.at)/now.fade,up=B.wind>A.wind;
 // Ветер и позёмка приходят раньше снежной стены, а стихают позже неё.
 const first=smooth(f/.7),later=smooth((f-.3)/.7),w={name:now.name,from:old.name,part:smooth(f),end:(list[i+1]?.at??1440)-minute};
 for(const k of KEYS)w[k]=A[k]+(B[k]-A[k])*((k==='wind'||k==='drift')===up?first:later);
 // Сила ветра немного гуляет, направление медленно поворачивает.
 const h=ms/36e5;
 w.wind*=1+.07*Math.sin(h*47)+.04*Math.sin(h*101+2);
 w.turn=2.1*Math.sin(h*1.13)+1.1*Math.sin(h*2.9+1.7);
 return w
}

// ---------- Общие числа для шейдеров ----------
const v3=()=>({value:new T.Vector3()});
const U={
 gem:{value:0},                      // ясный мороз
 blow:{value:new T.Vector4(1,0,0,0)}, // позёмка: куда дует, сколько метров пронесло, сила
 lots:v3(),                          // хлопья по порядку: падают, несёт над дорогой, алмазная пыль
 gone:v3(),goneG:v3(),               // сколько пролетел снег: общая часть и добавка крупных хлопьев
 vel:v3(),velG:v3(),eyeV:v3(),large:{value:1},blur:{value:.01}
};
const FLAKES=29500;
// В лесу ветер у дороги слабее.
const open='float open12(vec2 p){return 1.-.5*smoothstep(150.,230.,-p.y);}\n';

// Вставка в шейдер дороги. n() — шум оттуда же.
const ground=open+`uniform vec4 blow;uniform float gem;
float gale12(vec2 p,float depth){
 vec2 q=vec2(dot(p,blow.xy),dot(p,vec2(-blow.y,blow.x)));
 float big=n(vec2((q.x-blow.z)*.0625,q.y*.21)),sheet=smoothstep(-.24,.22,big);
 q.y+=big*2.6+.35*sin(q.x*.21+big*5.);
 // Струйки — тонкие линии там, где растянутый по ветру шум проходит через ноль.
 float a=n(vec2((q.x-blow.z*1.5)*.1875,q.y*1.7)),b=n(vec2((q.x-blow.z*1.25)*.375,q.y*4.1+7.));
 float thin=.16+.75*(1.-smoothstep(.0,.085,abs(a)))+.5*(1.-smoothstep(.0,.1,abs(b)));
 return blow.w*open12(p)*sheet*mix(thin,.42,smoothstep(16.,60.,depth));
}
`;

// Снегопад, позёмка над дорогой и алмазная пыль — одни и те же точки.
function flakes(common){
 return new T.ShaderMaterial({uniforms:{...common,...U},transparent:true,depthWrite:false,vertexShader:air.glsl+open+`
 uniform float tm,screenH,gem,large,blur;uniform vec3 flake,lots,gone,goneG,vel,velG,eyeV;uniform vec4 blow;
 varying float alpha,body;varying vec2 axis;varying vec3 tint;
 void main(){
  float id=float(gl_VertexID),g=floor(fract(position.x*.27+position.y)*16.)/16.;
  bool low=id>=lots.x&&id<lots.y,dust=id>=lots.y;
  vec3 v=vel+velG*g,p=position+gone+goneG*g;
  p.x+=sin(position.z+tm*1.4)*.31;p.z+=sin(tm*.67+position.x)*.24;
  // Часть хлопьев держится ближе к глазам: у машины снег гуще.
  float box=fract(position.z*5.3)<.42&&!dust?10.:20.;
  p=mod(p-cameraPosition+box,box*2.)-box;
  vec3 wp=p+cameraPosition;
  if(low){float h=fract(position.y*.31);wp.y=.06+.85*h*h*h+.05*sin(tm*3.+position.x);v=vec3(v.x,0.,v.z)*1.1;}
  p=wp-cameraPosition;
  vec4 view=viewMatrix*vec4(wp,1.);gl_Position=projectionMatrix*view;
  // Быстрый хлопок растягивается в штрих вдоль своего пути по экрану.
  vec4 tail=projectionMatrix*viewMatrix*vec4(wp-(v-eyeV)*(low?.019:blur),1.);
  vec2 s=(gl_Position.xy/max(gl_Position.w,.3)-tail.xy/max(tail.w,.3))*.5*screenH*vec2(projectionMatrix[1][1]/projectionMatrix[0][0],1.);
  float far=max(1.,-view.z),size=clamp(screenH*(.025+.076*g*g)*large/far,1.,30.),l=length(s);
  if(low)size=clamp(screenH*(.007+.017*g)/far,1.,7.);
  if(dust)size=clamp(screenH*(.016+.018*g)/far,2.,6.);
  axis=l>.01?s/l:vec2(0.,1.);l=dust?min(l*.3,4.):min(l,low?60.:38.);
  gl_PointSize=size+l;body=size/(size+l);
  alpha=(.61+.36*g)*mix(1.,body,.45)*smoothstep(.85,3.8,-view.z)*(1.-smoothstep(box*.6,box,length(p)))*smoothstep(0.,.26,wp.y+(low?.2:0.));
  if(low)alpha*=.8*min(1.,blow.w*1.3)*open12(wp.xz);
  if(wp.x>-11.&&wp.x<7.&&wp.z>23.4&&wp.z<37.5&&wp.y<5.)alpha=0.;
  vec3 lamp=airLight(wp,vec3(0.));
  // Хлопок светлеет в луче фар и под фонарём, в темноте почти гаснет.
  tint=sqrt(flake*flake+lamp*3.);alpha*=min(1.,.22+.85*max(tint.r,tint.b));
  if(dust){
   // Льдинка вспыхивает, когда поворачивается к солнцу, луне или лампе.
   float turn=pow(.5+.5*sin(tm*(1.3+4.*g)+position.z*17.),10.),sun=pow(max(dot(normalize(p),airG[2].xyz),0.),3.)*airG[2].w;
   tint=sqrt(airG[1].rgb*airG[1].rgb*(.5+1.5*sun)+lamp*5.);
   alpha=gem*turn*min(1.,.5*airG[2].w+2.*sun+6.*lamp.r)*smoothstep(.85,3.,-view.z)*(1.-smoothstep(11.,19.,length(p)))*(alpha>0.?1.:0.);
  }
  tint=min(tint,1.);
 }`,fragmentShader:air.glsl+air.out+`
 varying float alpha,body;varying vec2 axis;varying vec3 tint;
 void main(){
  vec2 p=vec2(gl_PointCoord.x-.5,.5-gl_PointCoord.y);
  float half1=.5*(1.-body),d=length(p-axis*clamp(dot(p,axis),-half1,half1))/body;
  gl_FragColor=vec4(airOut(tint),alpha*(1.-smoothstep(.093,.5,d)));
 }`})
}

// Световые столбы: ледяные пластинки в морозном воздухе отражают фонарь полосой над ним. Один вызов отрисовки.
let pillars=null;
function build(){
 const g=new T.PlaneGeometry(1,1);g.translate(0,.5,0);
 pillars=new T.InstancedMesh(g,new T.ShaderMaterial({uniforms:{airG:{value:air.G},gem:U.gem},transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,vertexShader:`
varying vec2 k;varying vec3 ray;
void main(){
 vec3 base=instanceMatrix[3].xyz,to=base-cameraPosition;float L=length(to.xz);
 vec3 side=vec3(-to.z,0.,to.x)/max(L,.1);
 k=vec2(position.x*2.,position.y);
 vec3 wp=base+side*position.x*(1.1+.010*L)+vec3(0.,position.y*(9.+.05*L),0.);ray=wp-cameraPosition;
 gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
}`,fragmentShader:air.glsl+air.out+`
uniform float gem;varying vec2 k;varying vec3 ray;
void main(){
 float a=exp(-k.x*k.x*7.)*(1.-k.x*k.x)*pow(1.-k.y,1.7)*smoothstep(0.,.05,k.y)*smoothstep(12.,60.,length(ray.xz))*(1.-.75*airAmount(ray));
 gl_FragColor=vec4(airOut(sqrt(airG[4].rgb)*a*.34*gem),1.);
}`}),bulbs12.length);
 const m=new T.Matrix4();
 bulbs12.forEach((b,i)=>{m.setPosition(b.position.x,7.2,b.position.z);pillars.setMatrixAt(i,m)});
 pillars.frustumCulled=false;pillars.renderOrder=96;scene.add(pillars)
}
// Фонарь i погас или сдвинулся: столб света стоит над лампой.
function lamp(i,[x,y,z],out){
 if(!pillars)return;
 const m=new T.Matrix4();m.setPosition(x,out?-999:y+.1,z);pillars.setMatrixAt(i,m);pillars.instanceMatrix.needsUpdate=true
}

// ---------- Снег на лобовом стекле ----------
// Видно только из салона. Щётки (клавиша P) чистят два сектора, вокруг них снег остаётся.
// У S13 стекло своё, у остальных машин общий салон: там щётки стоят дальше стекла, поэтому сектор считается вдоль взгляда.
const S={airG:{value:air.G},flake:air.flake,eyeW:v3(),cover:{value:new T.Vector3()}}; // cover: вокруг, под щётками, докуда дошла щётка
function screen(geometry,iris){
 const m=new T.Mesh(geometry,new T.ShaderMaterial({uniforms:S,defines:iris?{S13:''}:{},transparent:true,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-4,vertexShader:air.glsl+`
uniform vec3 flake,eyeW;varying vec3 at,eye,tint;
void main(){
 at=position;eye=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;
 tint=min(sqrt(flake*flake*.62+airLight(eyeW,vec3(0.))*1.5),1.);
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`,fragmentShader:air.out+`
uniform vec3 cover;varying vec3 at,eye,tint;
vec3 rnd(vec2 p){vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));q+=dot(q,q.yxz+33.33);return fract((q.xxy+q.yzz)*q.zyx);}
float spots(vec2 g,float n){
 // Хлопья лежат кучками и неровные, иначе видна сетка.
 n*=1.+.75*sin(g.x*.31+2.*sin(g.y*.23))*sin(g.y*.37+1.7*sin(g.x*.19));
 vec2 c=floor(g),f=g-c-.5;vec3 r=rnd(c);float R=.10+.34*r.y*r.y+.06*r.z;
 f+=.09*sin(g.yx*7.+r.zy*6.);
 return smoothstep(r.x,r.x+.1,n)*(1.-smoothstep(R*.3,R,length(f-(r.zx-.5)*(.86-1.7*R))));
}
float wiped(vec2 d){
 float r=length(d),a=atan(d.y,d.x);
 return smoothstep(.10,.13,r)*(1.-smoothstep(.55,.57,r))*smoothstep(-.06,0.,a)*(1.-smoothstep(1.3,1.36,a))*(a<cover.z?2.:1.);
}
void main(){
#ifdef S13
 vec2 g=vec2(at.x,(at.y-.79)*.55+(at.z+.72)*.835);
 float w=max(wiped(g-vec2(-.49,0.)),wiped(g-vec2(.06,0.)));
#else
 vec2 g=vec2(at.x,at.y*1.35),q=eye.xy+(at.xy-eye.xy)*(-1.121-eye.z)/(at.z-eye.z);
 float w=max(wiped(vec2(.018-q.x,q.y+.169)),wiped(vec2(.661-q.x,q.y+.169)));
#endif
 float n=mix(cover.x,cover.y,min(w,1.));if(w>1.)n=0.;
 float a=max(spots(g*56.,n),.8*spots(mat2(.8,.6,-.6,.8)*g*117.+7.,n*1.3));
 gl_FragColor=vec4(airOut(tint),a*.8);
}`}));
 m.renderOrder=97;m.frustumCulled=false;m.visible=false;return m
}
let glassA=null,glassB=null;
function glass(dt){
 const inCar=active&&!walking&&!truckMode&&view===1,c=S.cover.value,dry=isShopPoint(state.x,state.z);
 // Больше половины стекла снег не закрывает: ехать можно и без щёток.
 const most=dry?0:Math.min(.62,.4*weather.snow+.1*weather.drift),k=1-Math.exp(-dt/(dry?4:16));
 c.x+=(most-c.x)*k;c.y+=(most-c.y)*k;c.z=0;
 if(wiper>0){if(wiper<Math.PI)c.z=(1-Math.cos(wiper))*.68;else c.y=0}
 const on=inCar&&c.x>.01;
 if(on&&!glassA){
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([-.84,-.25,-1.19,.84,-.25,-1.19,.72,.31,-.7,-.72,.31,-.7],3));g.setIndex([0,1,2,0,2,3]);
  cabinRoot05.add(glassA=screen(g,false));glassB=screen(irisGeo('snowy',irisRows.filter(r=>r[0]==='Screen'&&r[3][2]<0)),true)
 }
 if(!glassA)return;
 glassA.visible=on&&!auto.iris;glassB.visible=on&&!!auto.iris;
 if(glassB.visible&&glassB.parent!==auto.body)auto.body.add(glassB);
 S.eyeW.value.copy(cam.position)
}

const seen=new T.Vector3(),step=new T.Vector3(),wrap=(v,n)=>{v.x%=n;v.y%=n;v.z%=n};
return{
fog:1,dim:0,snow:1,drift:0,wind:{x:1.2,z:.4},frost:0,
at,U,ground,flakes,FLAKES,lamp,
// Время погоды. Проверка подменяет его, игра всегда берёт настоящее.
clock:()=>Date.now(),
frame(dt,now){
 if(!pillars)build();
 const w=at(weather.clock()),t=now/1000;
 for(const k of ['fog','dim','snow','drift','frost'])weather[k]=w[k];
 // Порывы те же, что в sound.js. Там они накладываются ещё раз, поэтому здесь слабее: звук подобран под ветер до 12–13 м/с.
 const puff=.24*Math.sin(t*.37)+.16*Math.sin(t*.83+1.3)+.1*Math.sin(t*1.9+4),c=Math.cos(w.turn),s=Math.sin(w.turn),blow=w.wind*(1+.3*puff);
 weather.wind.x=blow*c;weather.wind.z=blow*s;
 U.gem.value=w.frost;
 U.blow.value.set(c,s,(U.blow.value.z+dt*blow*.9)%8192,w.drift*Math.max(0,1+.7*puff));
 U.vel.value.set(blow*c*.8,-w.fall,blow*s*.8);U.velG.value.set(blow*c*.45,-w.fall*1.5,blow*s*.45);
 wrap(U.gone.value.addScaledVector(U.vel.value,dt),40);wrap(U.goneG.value.addScaledVector(U.velG.value,dt),640);
 // Скорость глаз: на ходу снег летит навстречу штрихами.
 step.copy(cam.position).sub(seen).divideScalar(Math.max(dt,.004));seen.copy(cam.position);
 if(step.lengthSq()>3600)step.set(0,0,0);
 U.eyeV.value.lerp(step,1-Math.exp(-dt*10));
 const few=economy?.45:1,fall=Math.round(9000*w.snow*few),low=Math.round(7500*Math.min(1,w.drift*1.2)*few),dust=Math.round(4500*w.frost*few);
 U.lots.value.set(fall,fall+low,fall+low+dust);
 // Тихий снег идёт крупными хлопьями.
 U.large.value=1.2-.45*Math.min(1,w.drift);U.blur.value=.01+.007*Math.min(1,w.drift);
 pillars.visible=w.frost>.02&&air.G[19]>.05;
 snowRush+=dt*1000*w.fill;glass(dt)
}
};
})();

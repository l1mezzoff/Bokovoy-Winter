// Общий свет улицы: туман, небо, фары и фонари для всех материалов.
// Файл подключён раньше game.js: шейдеры three.js меняются сразу, остальное работает после запуска игры.
'use strict';
const air=(()=>{
const T=THREE,C=T.ShaderChunk;

// ---------- Цвета ----------
// Всё в цветах экрана (sRGB): день, закат, синий час, ночь. Меняй цвет здесь, шейдеры возьмут его сами.
const LOOK={
 top:   ['5f8bbd','4b5e8c','2a4474','0f1a33'], // небо над головой
 mid:   ['9dbad8','b58e9e','5f77aa','1a2744'], // пояс над дымкой
 haze:  ['d8e2ec','9599ba','7f97c3','2c3e62'], // горизонт и воздух
 glow:  ['f4e7d3','f6b081','d9ab98','43598a'], // воздух в стороне солнца или луны
 cloud: ['eef2f7','c79a97','56699a','1c2740'], // облака
 snow:  ['f7f2e9','fac2b2','8299c6','6079a4'], // снег под солнцем или луной
 shade: ['abbcd5','8c83a9','7f96c4','2f4269'], // снег в тени
 storm: ['c8d1da','a59ba8','7686a3','3e3f4b'], // воздух в метель
 flake: ['fffcf5','ffdcc4','a9bcdf','5a6b90']  // снежинки
};
// Свет на обычные материалы, линейный. ambient и side — для Basic с меткой AIR_LIT и деревьев, остальное для Lambert и машин.
const LIGHT={
 ambient:[[.86,.90,.97],[.36,.36,.50],[.115,.185,.37],[.022,.038,.085]],
 side:   [[.32,.24,.12],[.95,.46,.20],[0,0,0],[.030,.046,.085]],
 env:    [[1,1,1],[.80,.62,.56],[.30,.38,.55],[.10,.14,.24]], // отражения на краске
 sky:    [[.71,.81,1],[.40,.46,.78],[.26,.40,.80],[.24,.41,.96]],
 earth:  [[.29,.32,.45],[.26,.20,.26],[.10,.14,.26],[.05,.08,.18]],
 sun:    [[1,.73,.46],[1,.36,.10],[1,.36,.10],[.30,.46,.95]]
};
//            день  закат синий ночь
const POWER={
 sky:      [1.62, 1.35, .95,  .42],  // свет неба
 sun:      [2.75, 3.3,  0,    .55],  // солнце или луна
 narrow:   [14,   2.6,  7,    26],   // насколько узко светится воздух у солнца
 density:  [.0082,.0086,.0092,.0092],
 night:    [0,    .10,  .55,  1],    // насколько заметны фары, фонари и стопы
 lamp:     [0,    0,    .6,   1],
 town:     [0,    0,    .30,  1],    // зарево над посёлком
 depth:    [1,    .72,  1,    .85]   // глубина теней на снегу
};
for(const k in LOOK)LOOK[k]=LOOK[k].map(s=>[0,2,4].map(i=>parseInt(s.slice(i,i+2),16)/255));
// Московская зима: час суток и доля каждого времени, между точками плавный переход. Рассвет в 9, закат в 16.
const DAY=[[0,3],[7.2,3],[8,2],[8.5,2],[9,1],[9.5,1],[10.4,0],[14.4,0],[15.3,1],[15.9,1],[16.4,2],[17,2],[17.9,3],[24,3]];
// Высота солнца в градусах. Днём оно стоит на месте, чтобы тени не ползли.
const SUN=[[0,-9],[8.5,-6],[9,0],[9.3,5],[9.6,10],[10.4,16],[14.4,16],[15.3,11],[15.75,5],[16.05,0],[16.5,-6],[24,-9]];
const smooth=(x,a,b)=>{const f=Math.max(0,Math.min(1,(x-a)/(b-a)));return f*f*(3-2*f)};
const step=(list,h)=>{let i=1;while(i<list.length-1&&h>list[i][0])i++;return [list[i-1][1],list[i][1],smooth(h,list[i-1][0],list[i][0])]};
const toLinear=v=>v<.04045?v/12.92:((v+.055)/1.055)**2.4;

// ---------- Общий массив для шейдеров ----------
// 0 дымка, густота        1 дымка у солнца, ширина    2 откуда светит, сила прямого света
// 3 зарево посёлка, сила  4 цвет фонарей, есть ли они 5 рассеянный свет   6 прямой свет
// 7 фары: место и сила    8 куда светят, полширины    9 цвет фар          10–12 то же у ближайшей чужой машины
// 13 где посёлок: направление, внутри ли, глубина теней           14 отражения        15 ближайший фонарь вне посёлка
// 16 погасшие фонари посёлка: три числа по 14 бит, считает lamp(). Свет там рисует сетка, поэтому погасить один можно только так.
// Эта строка есть в каждом шейдере игры: чем она длиннее, тем дольше первый запуск.
const G=new Float32Array(68);G[8]=1;G[1]=.8;
for(const k of ['basic','lambert','phong','standard','physical','sprite','points','dashed','toon','matcap'])T.ShaderLib[k].uniforms.airG={value:G};
const glsl=`
uniform vec4 airG[17];
// Снег и хвоя светятся и с обратной стороны, кузова и стены почти нет.
#if defined(STANDARD)||defined(LAMBERT)
#define AIR_WRAP .08
#else
#define AIR_WRAP .36
#endif
vec3 airHaze(vec3 rd){return mix(airG[0].rgb,airG[1].rgb,pow(clamp(.5+.5*dot(rd,airG[2].xyz),0.,1.),airG[1].w));}
// Зарево: в посёлке кругом над крышами, из леса — купол в его стороне.
vec3 airTown(vec3 rd,vec3 c){
 float az=dot(rd.xz,airG[13].xy)/max(length(rd.xz),.01);
 return mix(c,airG[3].rgb,airG[3].w*exp(-max(rd.y,0.)*mix(2.6,5.,airG[13].z))*mix(pow(max(.5+.5*az,0.),11.),.8,airG[13].z));
}
vec3 airColor(vec3 rd){return airTown(rd,airHaze(rd));}
// Сколько воздуха между глазом и точкой. Вверху он реже, дальше 330 м не видно ничего.
float airAmount(vec3 ray){
 float L=length(ray),t=.05*ray.y,k=abs(t)>1e-3?(1.-exp(-t))/t:1.,q=airG[0].w*L;
 return max(1.-exp(-q*q*exp(-.05*max(cameraPosition.y-1.,0.))*min(k,3.)*1.25),smoothstep(140.,330.,L));
}
// Свет одной лампы ближнего света: яркое пятно ниже границы и слабый свет вокруг. Справа граница поднимается к обочине.
float airBeam(vec3 o,vec2 f,vec3 wp,vec3 n){
 vec3 d=wp-o;float r2=dot(d,d);d*=inversesqrt(r2+.05);
 float c=dot(d,vec3(f.x,-.02,f.y)),up=d.y-.13*max(dot(d.xz,vec2(-f.y,f.x)),0.);
 return (smoothstep(.62,.99,c)*.15+smoothstep(.90,.998,c)*(1.-smoothstep(-.02,.045,up)))/(1.+.0052*r2)*(AIR_WRAP+(1.-AIR_WRAP)*max(0.,dot(n,-d)));
}
vec3 airCar(vec4 p,vec4 d,vec3 tint,vec3 wp,vec3 n){
 if(p.w<.004)return vec3(0.);
#ifdef AIR_PAIR
 vec3 side=vec3(-d.y,0.,d.x)*d.z;
 return tint*p.w*.5*(airBeam(p.xyz-side,d.xy,wp,n)+airBeam(p.xyz+side,d.xy,wp,n));
#else
 return tint*p.w*airBeam(p.xyz,d.xy,wp,n);
#endif
}
float airLamp(vec3 l,vec3 n){float d2=dot(l,l);l*=inversesqrt(d2);return smoothstep(.30,.80,l.y)*88./(d2+14.)*(AIR_WRAP+(1.-AIR_WRAP)*max(0.,dot(n,l)));}
// Фары и фонари вместе, линейный свет. В гараже свои лампы.
vec3 airLight(vec3 wp,vec3 n){
 if(airG[4].w+airG[7].w+airG[10].w<.004||abs(wp.x+2.)<9.2&&abs(wp.z-30.4)<7.2&&wp.y<4.9)return vec3(0.);
 vec3 sum=airCar(airG[7],airG[8],airG[9].rgb,wp,n)+airCar(airG[10],airG[11],airG[12].rgb,wp,n);
 if(airG[4].w>.004){
  float lum=0.;vec2 p=wp.xz;
  if(max(abs(p.x),abs(p.y))<165.){
   vec2 k=clamp(floor(p/30.+.5),-3.,3.),pole=clamp(floor((p-vec2(10.,-10.))/120.+.5),-1.,1.)*120.+vec2(10.,-10.);
   vec2 on=abs(sign(k.yx))*step(fract(vec2(airG[16][int(pole.x/120.+1.45)],airG[16][int(pole.y/120.+1.6)])*exp2(-k.yx-vec2(4.,11.))),vec2(.5));
   lum=on.x*airLamp(vec3(pole.x-p.x,7.1-wp.y,k.y*30.-p.y),n)+on.y*airLamp(vec3(k.x*30.+(abs(k.x)==2.?4.:0.)-p.x,7.1-wp.y,pole.y-p.y),n);
  }
  if(airG[15].w>0.)lum+=airLamp(airG[15].xyz-wp,n);
  sum+=airG[4].rgb*lum;
 }
 return sum;
}
`;
// Свои шейдеры считают в цветах экрана. В текстуру (зеркала, HDR) three.js ждёт линейный цвет, поэтому выход через airOut.
const out=`
#define airLinear (linearToOutputTexel(vec4(.5)).r<.6)
vec3 airOut(vec3 c){return airLinear?pow(max(c,0.)*.94787+.05213,vec3(2.4)):c;}
vec3 airScreen(vec3 c){return airLinear?sRGBTransferOETF(vec4(max(c,0.),1.)).rgb:c;}
`;
// Метки в material.defines: AIR_LIT — Basic, который темнеет ночью; AIR_BACK — во сколько раз ярче отвечает фарам; AIR_ADD — само светится.
C.fog_pars_vertex='#ifdef USE_FOG\nvarying vec3 vFogRay;\n#endif';
C.fog_vertex='#ifdef USE_FOG\nvFogRay=mvPosition.xyz*mat3(viewMatrix);\n#endif';
C.fog_pars_fragment='#ifdef USE_FOG\nvarying vec3 vFogRay;\n'+glsl+out+'#endif';
C.fog_fragment=`#ifdef USE_FOG
#ifdef AIR_ADD
gl_FragColor.rgb*=1.-.85*airAmount(vFogRay);
#else
gl_FragColor.rgb=airOut(mix(airScreen(gl_FragColor.rgb),airColor(normalize(vFogRay)),airAmount(vFogRay)));
#endif
#endif`;
C.opaque_fragment=`#if defined(USE_FOG)&&!defined(AIR_ADD)
{
#if defined(LAMBERT)||defined(STANDARD)||defined(PHONG)
vec3 airN=normal*mat3(viewMatrix);
#else
vec3 airN=cross(dFdx(vFogRay),dFdy(vFogRay));airN*=inversesqrt(max(dot(airN,airN),1e-24));
#endif
#ifdef AIR_LIT
outgoingLight*=airG[5].rgb+airG[6].rgb*max(0.,dot(airN,airG[2].xyz));
#endif
#ifndef AIR_BACK
#define AIR_BACK 1.
#endif
outgoingLight+=diffuseColor.rgb*airLight(vFogRay+cameraPosition,airN)*AIR_BACK;
}
#endif
`+C.opaque_fragment;
// У края карты тень на домах и машинах гаснет плавно, а не обрывается линией.
C.shadowmap_pars_fragment=C.shadowmap_pars_fragment.replace('return shadow;','vec2 rim=abs(shadowCoord.xy-.5);return mix(shadow,1.,smoothstep(.38,.495,max(rim.x,rim.y)));');
// Краска отражает дневное небо. На улице приглушаем его по времени суток, в гараже (shopK из game.js) всё как было.
C.lights_fragment_end=C.lights_fragment_end.replace('#if defined( RE_IndirectSpecular )',`$&
#ifdef USE_FOG
{vec3 k=mix(airG[14].rgb,vec3(1.),shopK);iblIrradiance*=k;radiance*=k;clearcoatRadiance*=k;}
#endif`);

// ---------- Состояние ----------
const vec=()=>({value:new T.Vector3()}),w=[1,0,0,0],dir=new T.Vector3(.4159,.2773,-.8665),moon=new T.Vector3(-.44,.36,-1).normalize(),tone=new T.Color();
const right=new T.Vector3(),up=new T.Vector3(),ahead=new T.Vector3(),UP=new T.Vector3(0,1,0);
const sky={top:vec(),mid:vec(),cloudC:vec(),sunAt:vec(),sunC:vec(),clear:{value:1},dark:{value:0}},ground={lit:vec(),dim:vec(),tail:{value:0}},flake=vec();
let hour=12,power=1,forest=[],cones=null,beamK=1,red=1;
const mixed=(list,i)=>w[0]*list[0][i]+w[1]*list[1][i]+w[2]*list[2][i]+w[3]*list[3][i],one=list=>w[0]*list[0]+w[1]*list[1]+w[2]*list[2]+w[3]*list[3];
const put=(at,f,last)=>{for(let i=0;i<3;i++)G[at*4+i]=f(i);if(last!==undefined)G[at*4+3]=last};
const set=(v,f)=>v.set(f(0),f(1),f(2));

// Конусы света под фонарями одним вызовом отрисовки. Ставятся по списку ламп, когда посёлок уже построен.
function build(){
 forest=bulbs12.filter(b=>Math.max(Math.abs(b.position.x),Math.abs(b.position.z))>165);
 const g=new T.CylinderGeometry(.2,4.9,7,28,1,true);g.translate(0,-3.5,0);
 cones=new T.InstancedMesh(g,new T.ShaderMaterial({uniforms:{airG:{value:G},snowy:{value:1}},transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,vertexShader:`
varying vec3 at,side;varying float h;
void main(){vec4 p=modelMatrix*instanceMatrix*vec4(position,1.);at=p.xyz;side=normal;h=-position.y/7.;gl_Position=projectionMatrix*viewMatrix*p;}`,fragmentShader:glsl+out+`
uniform float snowy;varying vec3 at,side;varying float h;
void main(){
 if(abs(at.x+2.)<9.2&&abs(at.z-30.4)<7.2)discard;
 vec3 ray=at-cameraPosition;float L=length(ray),face=abs(dot(ray/L,normalize(side)));
 float k=face*face*(1.-h)*(.24+.40*exp(-h*5.))*smoothstep(.5,6.,L)*(1.-.8*airAmount(ray));
 gl_FragColor=vec4(airOut(sqrt(airG[4].rgb)*k*snowy),1.);
}`}),bulbs12.length);
 const m=new T.Matrix4();
 bulbs12.forEach((b,i)=>{m.setPosition(b.position.x,7.25,b.position.z);cones.setMatrixAt(i,m)});
 cones.frustumCulled=false;cones.renderOrder=95;scene.add(cones)
}

// Фонарь i из bulbs12 сбит, согнулся или снова стоит: p — где теперь лампа, out — погасла.
const dark=[0,0,0],mark=new T.Matrix4();
function lamp(i,[px,py,pz],out){
 if(cones){if(out)mark.makeScale(0,0,0);else mark.identity();cones.setMatrixAt(i,mark.setPosition(px,py+.15,pz));cones.instanceMatrix.needsUpdate=true}
 const {x,z}=bulbs12[i].position;
 for(let j=0;j<3;j++){
  const a=j*120-110,b=j*120-130,set=n=>{const bit=2**n;dark[j]=dark[j]&~bit|(out?bit:0)},k=Math.round(x/30);
  if(x===a&&z%30===0)set(z/30+3);
  if(z===b&&x===k*30+(Math.abs(k)===2?4:0))set(k+10)
 }
 // Четверть сверху — запас, чтобы ошибка округления не погасила соседний.
 for(let j=0;j<3;j++)G[64+j]=dark[j]+.25
}

return{
lamp,G,glsl,out,sky,ground,flake,dir,phase:w,
// Обычный Basic-материал, который должен темнеть ночью. back — насколько ярче он отвечает фарам (знаки, отражатели).
lit(m,back=1){m.defines={...m.defines,AIR_LIT:'',AIR_BACK:back.toFixed(1)};return m},
clock(h){hour=h},
frame(dt,now){
 if(!cones)build();
 // Доли времени суток и высота солнца.
 const [a,b,f]=step(DAY,hour);w.fill(0);w[a]+=1-f;w[b]+=f;
 const [e0,e1,k]=step(SUN,hour),el=e0+(e1-e0)*k,byMoon=hour>17.05||hour<7.95;
 const over=smooth(weather.dim,0,.7),clear=1-over,dull=1-.12*weather.dim;
 power=(byMoon?hour>12?smooth(hour,17.2,17.9):1-smooth(hour,7.1,7.8):smooth(el,-.6,3))*clear;
 if(byMoon)dir.copy(moon);else{const y=Math.max(el,3)*Math.PI/180;dir.set(.4327*Math.cos(y),Math.sin(y),-.9015*Math.cos(y))}
 // В посёлке ночь теплее и темнее, чтобы работали фонари и окна.
 const at=cam.position,far=Math.hypot(at.x,at.z),town=1-smooth(far,170,420),night=w[3],lamp=one(POWER.lamp);
 const L=(key,i)=>mixed(LOOK[key],i),storm=(v,i,s=1)=>(v+(L('storm',i)*s-v)*over)*dull;
 day12.value=w[0]+.55*w[1]+.2*w[2];gold12.value=w[1];
 put(0,i=>storm(L('haze',i),i),one(POWER.density)*weather.fog);
 // Свечение переезжает от солнца к луне, пока его не видно.
 const seen=smooth(Math.abs(hour-(hour>12?17.05:7.95)),0,.45);
 put(1,i=>storm(L('haze',i)+(L('glow',i)-L('haze',i))*seen*clear,i),one(POWER.narrow));
 put(2,i=>dir.getComponent(i),power);
 put(3,i=>[.62,.43,.31][i]+([.46,.345,.29][i]-[.62,.43,.31][i])*town,one(POWER.town)*(.62+.26*(1-town)));
 put(4,i=>[1.05,.56,.235][i]*lamp,lamp);
 put(5,i=>mixed(LIGHT.ambient,i)*(1-.2*weather.dim));
 put(6,i=>mixed(LIGHT.side,i)*power);
 put(14,i=>mixed(LIGHT.env,i)*(1-.25*weather.dim));
 G[52]=-at.x/Math.max(far,1);G[53]=-at.z/Math.max(far,1);G[54]=town;G[55]=one(POWER.depth);
 beamK=one(POWER.night);red=beamK;
 // Снег: среднее значение узора на дороге .77 .80 .83, поэтому множитель — нужный цвет, делённый на него.
 const base=[.77,.80,.83],dark=1-.22*night*town;
 set(ground.lit.value,i=>storm(L('snow',i)*dark,i,1.07)/base[i]);
 set(ground.dim.value,i=>storm(L('shade',i)*dark,i,1.02)/base[i]);
 set(flake.value,i=>L('flake',i)*dull);
 set(sky.top.value,i=>storm(L('top',i),i,.92));
 set(sky.mid.value,i=>storm(L('mid',i),i,.96));
 set(sky.cloudC.value,i=>storm(L('cloud',i),i,.95));
 {const y=el*Math.PI/180;sky.sunAt.value.set(.4327*Math.cos(y),Math.sin(y),-.9015*Math.cos(y))}
 set(sky.sunC.value,i=>(w[0]*[.89,.84,.71][i]+w[1]*[1,.62,.30][i])*clear);
 sky.clear.value=clear;sky.dark.value=(night+.12*w[2])*clear;
 // Источники three.js для домов, машин и людей.
 ambient12.color.setRGB(...[0,1,2].map(i=>mixed(LIGHT.sky,i)));ambient12.groundColor.setRGB(...[0,1,2].map(i=>mixed(LIGHT.earth,i)));
 ambient12.intensity=one(POWER.sky)*(1+.15*over*w[0]);
 sun.color.setRGB(...[0,1,2].map(i=>mixed(LIGHT.sun,i)));sun.intensity=(byMoon?POWER.sun[3]:w[0]*POWER.sun[0]+(1-w[0])*POWER.sun[1])*power;
 // Без прямого света тени не видны, карту можно не рисовать.
 ren.shadowMap.autoUpdate=power>.01;
 fog12.value.set(G[0],G[1],G[2]);
 scene.fog.color.setRGB(G[0],G[1],G[2],T.SRGBColorSpace);scene.background.copy(scene.fog.color);scene.fog.density=G[3];
 // Мелочи, которые светятся сами.
 const d=day12.value;
 shopGlow36.opacity=.53-.47*d;
 for(const b of bulbs12){b.material.opacity=.93-.65*d;b.scale.setScalar(6.7-3*d)}
 paneLight.color.setHex(0x16213f).lerp(tone.setHex(0x86a7ba),d).lerp(tone.setHex(0xd08a5c),gold12.value*.5);
 sunIn.intensity=.19+1.12*d;dash12.intensity=.47+1.43*d;bonnetColor.envMapIntensity=.74*(.18+.82*d);
 cones.visible=!economy&&lamp>.01;cones.material.uniforms.snowy.value=Math.min(1.5,.55+.45*weather.snow);
},
// Солнце или луна над точкой x, z, а окно теней сдвинуто от неё вперёд по взгляду: позади его никто не видит.
// Карта теней сдвигается целыми текселями, поэтому края теней не дрожат.
aim(x,z,cam){
 cam.getWorldDirection(ahead).setY(0).normalize();x+=ahead.x*22;z+=ahead.z*22;
 right.crossVectors(UP,dir).normalize();up.crossVectors(dir,right);
 const texel=92/2048,u=x*right.x+z*right.z,v=x*up.x+z*up.z,du=Math.round(u/texel)*texel-u,dv=Math.round(v/texel)*texel-v;
 sun.target.position.set(x,0,z).addScaledVector(right,du).addScaledVector(up,dv);
 sun.position.copy(sun.target.position).addScaledVector(dir,115.4)
},
// Фары и фонарь у дороги. Зовётся перед самой отрисовкой, когда машины уже на своих местах.
// В режиме «Быстро» нет света чужих фар и конусов под фонарями.
lights(){
 const beam=(at,x,y,z,yaw,nose,half,lift,tint)=>{
  const s=Math.sin(yaw),c=Math.cos(yaw),k=isShopPoint(x,z)?0:lift*beamK*4.6;
  put(at,i=>[x-s*nose,y,z-c*nose][i],k);
  G[at*4+4]=-s;G[at*4+5]=-c;G[at*4+6]=half;
  G[at*4+8]=tint.r;G[at*4+9]=tint.g;G[at*4+10]=tint.b
 };
 // Без одной фары свет остаётся с её стороны: пара сходится к той, что цела. Задние фонари гаснут так же.
 const pair=(at,x,y,z,yaw,lift,tint,q,nose=2.12,half=.6)=>{const {L,R}=q||{L:1,R:1},k=L+R,one=(R-L)/(k||1)*half;beam(at,x+Math.cos(yaw)*one,y,z-Math.sin(yaw)*one,yaw,nose,half-Math.abs(one),lift*k/2,tint)};
 const big=big73(),o=mine73(),here=truckMode||project||!active,lift=here?o.lift:0,back=o.lamps?(o.lamps.tailL+o.lamps.tailR)/2:1;
 if(big)pair(7,state.x,1.19+snowH,state.z,state.yaw,lift,snowU.headTint.value,o.lamps,3.75,.98);else pair(7,state.x,.66+snowH,state.z,state.yaw,lift,snowU.headTint.value,o.lamps);
 ground.tail.value=(.2*lift+.6*snowU.braking.value)*(.05+.95*red)*(here?back:0);
 let best=null,d=1/0;
 for(const p of guests.values()){const q=(p.x-cam.position.x)**2+(p.z-cam.position.z)**2;if(p.auto.lift>.02&&q<d){d=q;best=p}}
 if(best&&!economy)pair(10,best.x,.66,best.z,best.yaw,best.auto.lift,best.auto.effects.head,best.auto.lamps);else G[43]=0;
 G[63]=0;let near=8100;
 for(const b of forest){if(!b.visible)continue;const q=(b.position.x-cam.position.x)**2+(b.position.z-cam.position.z)**2;if(q<near){near=q;G[60]=b.position.x;G[61]=b.position.y;G[62]=b.position.z;G[63]=1}}
}
};
})();

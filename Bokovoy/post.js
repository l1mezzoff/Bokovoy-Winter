// Последний шаг кадра: улица рисуется в буфер с запасом яркости, оттуда одним проходом попадает на экран.
// По дороге добавляются свечение ярких мест, мягкое сжатие света, цвет по времени суток, виньетка и мелкий шум от полос.
// Файл подключён раньше game.js и пользуется его переменными, поэтому работает только после запуска игры.
'use strict';
const post=(()=>{
const T=THREE;
// Яркость здесь в цветах экрана: 1 — белый, больше — запас, который раньше обрезался. Последний столбец — гараж и магазины.
//          день  закат синий ночь  внутри
const LOOK={
 from:     [1.08, 1,    .84,  .80,  .92], // ярче этого светится
 glow:     [.30,  1,    1,    1.3,  .50], // сила свечения
 knee:     [.92,  .88,  .81,  .78,  .95], // отсюда начинается сжатие
 white:    [1.18, 1.40, 1.65, 1.70, 1.25],// эта яркость становится белой
 bleach:   [.3,   .4,   .5,   .5,   0],   // насколько белеет то, что ярче белого
 hue:      [.1,   .1,   .5,   .65,  .1],  // 1 — сжимается только яркость, 0 — каждый канал отдельно, как при обрезании
 lamp:     [1,    1.2,  1.8,  2.2,  1],   // во сколько раз лампы фонарей ярче своего цвета
 sat:      [1.02, 1.03, 1.02, 1.03, 1],   // насыщенность
 contrast: [.10,  .10,  .08,  .08,  0],   // контраст вокруг pivot
 pivot:    [.62,  .50,  .42,  .30,  .5],
 edge:     [.05,  .06,  .08,  .10,  .05], // виньетка, в углу вдвое меньше
 noise:    [1,    1,    1.3,  1.5,  1]    // шум в ступенях цвета из 256
};
// Оттенок теней и светов по времени суток, множители около единицы.
const LOW= [[.995,1,1.01],[1,.99,1.015],[.99,1,1.015],[.985,1,1.02],[1,1,1]];
const HIGH=[[1.005,1,.995],[1.012,1,.985],[1.005,1,1],[1.012,1,.985],[1,1,1]];
const LEVELS=5,SPREAD=.85;
// На краю тонкой ветки цвет бывает чуть меньше нуля, и перевод в цвет экрана даёт «не число». Холст превращал его в чёрный сам,
// а в буфере оно портит при сглаживании весь пиксель.
T.ShaderChunk.colorspace_fragment='gl_FragColor.rgb=max(gl_FragColor.rgb,0.);\n'+T.ShaderChunk.colorspace_fragment;

const vertexShader='varying vec2 uv0;void main(){uv0=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}';
const pass=(uniforms,body,more)=>new T.ShaderMaterial({uniforms,vertexShader,depthTest:false,depthWrite:false,fog:false,toneMapped:false,...more,fragmentShader:'varying vec2 uv0;uniform sampler2D tex;uniform vec2 px;\n'+body});
const tap=()=>({tex:{value:null},px:{value:new T.Vector2()}});
// Берём только яркое. Одиночные искры и снежинки получают меньший вес, поэтому свечение не мерцает.
const pick=pass({...tap(),from:{value:1}},`uniform float from;
vec4 bright(vec2 o){
 vec3 c=clamp(texture2D(tex,uv0+o*px).rgb,0.,4.);float m=max(c.r,max(c.g,c.b)),s=clamp(m-from+.08,0.,.16);
 c*=c*max(m-from,s*s*3.125)/max(m,.01);return vec4(c,1.)/(1.+max(c.r,max(c.g,c.b)));
}
void main(){vec4 s=bright(vec2(-1.))+bright(vec2(1.,-1.))+bright(vec2(-1.,1.))+bright(vec2(1.));gl_FragColor=vec4(s.rgb/s.a,1.);}`);
const down=pass(tap(),`vec3 at(float x,float y){return texture2D(tex,uv0+vec2(x,y)*px).rgb;}
void main(){
 vec3 c=at(0.,0.)*.125+(at(-1.,-1.)+at(1.,-1.)+at(-1.,1.)+at(1.,1.))*.125;
 c+=(at(-2.,0.)+at(2.,0.)+at(0.,-2.)+at(0.,2.))*.0625+(at(-2.,-2.)+at(2.,-2.)+at(-2.,2.)+at(2.,2.))*.03125;
 gl_FragColor=vec4(c,1.);}`);
const up=pass(tap(),`vec3 at(float x,float y){return texture2D(tex,uv0+vec2(x,y)*px).rgb;}
void main(){
 vec3 c=at(0.,0.)*4.+(at(-1.,0.)+at(1.,0.)+at(0.,-1.)+at(0.,1.))*2.+at(-1.,-1.)+at(1.,-1.)+at(-1.,1.)+at(1.,1.);
 gl_FragColor=vec4(c/16.,${SPREAD});}`,{transparent:true,blending:T.AdditiveBlending});
const last=pass({...tap(),halo:{value:null},glow:{value:0},knee:{value:.9},white:{value:1.3},bleach:{value:0},hue:{value:.65},grade:{value:new T.Vector4()},low:{value:new T.Vector3()},high:{value:new T.Vector3()},noise:{value:1},tick:{value:0}},`
uniform sampler2D halo;uniform float glow,knee,white,bleach,hue,noise,tick;uniform vec4 grade;uniform vec3 low,high;
void main(){
 vec3 c=max(texture2D(tex,uv0).rgb,0.);
 // Квадрат и корень заменяют перевод из цвета экрана в линейный и обратно.
 // Ореол виден на тёмном рядом, а само светлое место не заливает.
 c=sqrt(c*c+texture2D(halo,uv0).rgb*glow*max(1.-c*c,0.));
 // До knee цвет не меняется, выше плавно подходит к белому. Сжимаем больше по самому яркому каналу, чтобы не уходил оттенок.
 float m=max(c.r,max(c.g,c.b)),over=max(m-1.,0.);vec4 t=max(vec4(c,m)-knee,0.)/(1.-knee);float w=(white-knee)/(1.-knee);
 t=min(vec4(c,m),knee)+(1.-knee)*min(t*(1.+t/(w*w))/(1.+t),1.);
 c=mix(t.rgb,c*t.w/max(m,.001),hue);
 // Очень яркое белеет: у лампы светлая середина и цветной ореол.
 c=mix(c,t.www,bleach*over/(over+.6));
 float l=dot(c,vec3(.2126,.7152,.0722));
 c=mix(vec3(l),c,grade.x)*mix(low,high,l);
 c+=grade.y*c*(1.-c)*(c-grade.z);
 vec2 q=uv0-.5;c*=1.-grade.w*dot(q,q);
 float r=fract(52.9829*fract(dot(gl_FragCoord.xy+tick*5.588,vec2(.06711056,.00583715))))*2.-1.;
 gl_FragColor=vec4(c+sign(r)*(1.-sqrt(1.-abs(r)))*noise/255.,1.);
}`);

const eye=new T.Camera(),shape=new T.BufferGeometry(),bounds=new T.Vector2(),back=new T.Color(),plain=new T.Color();
shape.setAttribute('position',new T.BufferAttribute(new Float32Array([-1,-1,0,3,-1,0,-1,3,0]),3));
const sheet=new T.Mesh(shape,last);sheet.frustumCulled=false;
let main=null,halo=[],broken=false,inner=0,before=0,tick=0,lamp=1,watched=false;

function free(){main?.dispose();for(const h of halo)h.dispose();main=null;halo=[]}
// Буфер по размеру холста. Если видеокарта его не даёт, остаётся прежний путь.
function ready(W,H){
 if(main&&main.width===W&&main.height===H)return true;
 free();
 const gl=ren.getContext();
 if(!watched){watched=true;ren.domElement.addEventListener('webglcontextlost',()=>{broken=true;main=null;halo=[]})}
 if(!ren.capabilities.isWebGL2||!gl.getExtension('EXT_color_buffer_float')){broken=true;return false}
 for(let i=0;i<8&&gl.getError();i++);
 main=new T.WebGLRenderTarget(W,H,{type:T.HalfFloatType,samples:Math.min(4,ren.capabilities.maxSamples),colorSpace:T.SRGBColorSpace,generateMipmaps:false});
 // С этой меткой three.js пишет в буфер цвета экрана, как на холст: дымка, прозрачность и сложение света не меняются,
 // шейдеры не собираются второй раз, а края сглаживаются как раньше.
 main.isXRRenderTarget=true;
 for(let i=0;i<LEVELS;i++)halo.push(new T.WebGLRenderTarget(Math.max(1,W>>i+1),Math.max(1,H>>i+1),{type:T.HalfFloatType,depthBuffer:false,generateMipmaps:false}));
 for(const target of [main,...halo]){
  ren.setRenderTarget(target);
  if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)broken=true
 }
 ren.setRenderTarget(null);
 if(gl.getError())broken=true;
 if(broken){free();return false}
 // Глубина нужна только при рисовании, сводить её не надо.
 ren.properties.get(main).__ignoreDepthValues=true;
 return true
}
function draw(mat,from,to){
 mat.uniforms.tex.value=from.texture;mat.uniforms.px.value.set(1/from.width,1/from.height);
 sheet.material=mat;ren.setRenderTarget(to);ren.render(sheet,eye)
}
function settings(){
 const now=performance.now(),p=cam.position,inside=isShopPoint(p.x,p.z)&&p.y<5||indoors10()?1:0;
 inner=now-before>400?inside:inner+(inside-inner)*(1-Math.exp((before-now)/180));before=now;
 const w=air.phase,mixed=list=>(w[0]*list[0]+w[1]*list[1]+w[2]*list[2]+w[3]*list[3])*(1-inner)+list[4]*inner,u=last.uniforms;
 pick.uniforms.from.value=mixed(LOOK.from);
 let sum=0;for(let i=0;i<LEVELS;i++)sum+=SPREAD**i;
 u.glow.value=mixed(LOOK.glow)/sum;u.knee.value=mixed(LOOK.knee);u.white.value=mixed(LOOK.white);u.bleach.value=mixed(LOOK.bleach);u.hue.value=mixed(LOOK.hue);lamp=mixed(LOOK.lamp);u.noise.value=mixed(LOOK.noise);
 u.grade.value.set(mixed(LOOK.sat),mixed(LOOK.contrast),mixed(LOOK.pivot),mixed(LOOK.edge));
 u.low.value.set(...[0,1,2].map(i=>mixed(LOW.map(c=>c[i]))));u.high.value.set(...[0,1,2].map(i=>mixed(HIGH.map(c=>c[i]))));
 u.tick.value=tick=(tick+1)%64
}
return{
LOOK,
// Рисует ли сейчас через буфер.
get on(){return !!main},
render(scene,cam){
 // «Быстро», Bokovoy-Fast и неудача с буфером: сразу на экран, как раньше.
 if(economy||window.fastMode||broken){if(main)free();ren.render(scene,cam);return}
 ren.getDrawingBufferSize(bounds);
 if(bounds.x<2||bounds.y<2||!ready(bounds.x,bounds.y)){ren.render(scene,cam);return}
 const sky=scene.background,clear=ren.autoClear,reset=ren.info.autoReset;
 // Цвет фона three.js переводит в линейный сам, поэтому отдаём его уже в цветах экрана.
 if(sky?.isColor)scene.background=back.copy(sky).convertLinearToSRGB();
 settings();
 // Пока рисуем в буфер, снег на дороге и лампы могут быть ярче белого.
 snowU.crest.value=0;plain.copy(cream.color);cream.color.multiplyScalar(lamp);
 try{ren.setRenderTarget(main);ren.render(scene,cam)}
 finally{scene.background=sky;snowU.crest.value=5;cream.color.copy(plain)}
 ren.autoClear=false;ren.info.autoReset=false;
 draw(pick,main,halo[0]);
 for(let i=1;i<LEVELS;i++)draw(down,halo[i-1],halo[i]);
 for(let i=LEVELS-1;i>0;i--)draw(up,halo[i],halo[i-1]);
 last.uniforms.halo.value=halo[0].texture;
 draw(last,main,null);
 ren.autoClear=clear;ren.info.autoReset=reset
}
};
})();

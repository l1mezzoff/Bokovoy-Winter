// Дальний вид: плоские картинки деревьев вдали и тени на снегу за краем карты теней.
// Файл подключён раньше game.js и пользуется его переменными, поэтому работает только после запуска игры.
'use strict';
const far=(()=>{
const T=THREE;
const eye=new T.Camera(),shape=new T.BufferGeometry();
shape.setAttribute('position',new T.BufferAttribute(new Float32Array([-1,-1,0,3,-1,0,-1,3,0]),3));

// Рисование в текстуру между кадрами: всё, что меняем у рендерера, возвращаем на место.
const paper=new T.Color();
function aside(draw){
 const old=ren.getRenderTarget(),clear=ren.autoClear,alpha=ren.getClearAlpha();ren.getClearColor(paper);
 ren.autoClear=false;ren.setClearColor(0,0);
 try{draw()}finally{ren.setRenderTarget(old);ren.autoClear=clear;ren.setClearColor(paper,alpha)}
}

// ---------- Деревья вдали ----------
// Картинки снимаются с самих моделей с шести сторон, поэтому вдали дерево той же формы, что и вблизи.
// В картинке не цвет, а то, из чего он считается: R яркость, G иней, B насколько ветка ближе к глазам, A силуэт.
// Свет считается на лету по той же формуле, что у моделей, и сторона от солнца такая же тёмная.
// sRGB здесь только ради точности тёмных тонов: видеокарта сама переводит туда и обратно, а уменьшает уже линейный свет.
const VIEWS=6,CELL=[256,512],WIDE=10.4,TALL=15.6,LOW=.3,DEEP=6;
const atlas=new T.WebGLRenderTarget(CELL[0]*8,CELL[1]*VIEWS,{colorSpace:T.SRGBColorSpace,depthBuffer:false,minFilter:T.LinearMipmapLinearFilter,generateMipmaps:true,anisotropy:4});
let again=null;
function shootTrees(species,leaves){
 // Сброс видеокарты стирает нарисованное нами: деревья и тени снимаем заново.
 if(!again)ren.domElement.addEventListener('webglcontextrestored',()=>{again();done.x=1e9;next=null});
 again=()=>shootTrees(species,leaves);aside(()=>{
 const shot=new T.WebGLRenderTarget(CELL[0]*2,CELL[1]*2,{samples:4,colorSpace:T.SRGBColorSpace}),turn={value:new T.Vector2()},stage=new T.Scene(),sheet=new T.Scene();
 // Цвет хвои берём из уменьшенной текстуры, какой её видно с 70–80 м: у неё светлые края, и вблизи она темнее.
 const mats=[0,1].map(leaf=>new T.ShaderMaterial({vertexColors:true,side:T.DoubleSide,uniforms:{map:{value:leaves},turn},vertexShader:`
uniform vec2 turn;varying vec3 k;varying vec2 st;varying float z;
void main(){k=color;st=uv;z=dot(position.xz,turn);gl_Position=vec4(dot(position.xz,vec2(turn.y,-turn.x))/${(WIDE/2).toFixed(2)},(position.y+${LOW})/${(TALL/2).toFixed(2)}-1.,-z/9.,1.);}`,fragmentShader:`
uniform sampler2D map;varying vec3 k;varying vec2 st;varying float z;
void main(){float c=k.g;${leaf?'vec4 t=texture2D(map,st);if(t.a<.39)discard;c*=texture2D(map,st,2.).g;':''}
 gl_FragColor=vec4(c,smoothstep(.06,.68,k.r),z/${(DEEP*2).toFixed(1)}+.5,1.);}`}));
 const copy=new T.Mesh(shape,new T.ShaderMaterial({depthTest:false,depthWrite:false,uniforms:{map:{value:shot.texture}},vertexShader:'varying vec2 st;void main(){st=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:'uniform sampler2D map;varying vec2 st;void main(){gl_FragColor=texture2D(map,st);}'}));
 copy.frustumCulled=false;sheet.add(copy);
 species.forEach((parts,i)=>{
  stage.clear();parts.forEach((g,j)=>{if(g){const m=new T.Mesh(g,mats[j]);m.frustumCulled=false;stage.add(m)}});
  for(let v=0;v<VIEWS;v++){
   const a=v/VIEWS*Math.PI*2;turn.value.set(Math.sin(a),Math.cos(a));
   ren.setRenderTarget(shot);ren.clear();ren.render(stage,eye);
   atlas.viewport.set(i*CELL[0],v*CELL[1],...CELL);atlas.texture.generateMipmaps=i===species.length-1&&v===VIEWS-1;
   ren.setRenderTarget(atlas);ren.render(sheet,eye)
  }
 });
 atlas.texture.generateMipmaps=true;shot.dispose();for(const m of [...mats,copy.material])m.dispose()
})}
// Вставки в материал дальних деревьев. Поворот дерева к камере передаётся длиной третьего столбца матрицы: 1…2 — один оборот.
const treeVertex=`
 float turn=(length(instanceMatrix[2].xyz)-1.)*${VIEWS}.;view=vec3(floor(turn),mod(floor(turn)+1.,${VIEWS}.),fract(turn));
 vec2 sun=normalize(airG[2].xz);float wide=length(instanceMatrix[0].xyz);
 side=vec2(dot(instanceMatrix[0].xz,sun)*position.x,dot(normalize(instanceMatrix[2].xz),sun)*wide*${(DEEP*2/WIDE).toFixed(4)});`;
const treeFragment=`
 // Видна одна сторона, у границы между двумя они плавно смешиваются.
 vec2 dx=dFdx(vMapUv)*vec2(1.,${(1/VIEWS).toFixed(5)}),dy=dFdy(vMapUv)*vec2(1.,${(1/VIEWS).toFixed(5)});
 vec4 shot=textureGrad(map,vec2(vMapUv.x,(vMapUv.y+floor((view.z<.5?view.x:view.y)+.5))/${VIEWS}.),dx,dy);
 if(abs(view.z-.5)<.2)shot=mix(shot,textureGrad(map,vec2(vMapUv.x,(vMapUv.y+floor((view.z<.5?view.y:view.x)+.5))/${VIEWS}.),dx,dy),.5-2.5*abs(view.z-.5));
 shot.rgb/=max(shot.a,.02);
 float lit=smoothstep(-1.6,2.4,side.x+(shot.b-.5)*side.y),frost=shot.g;
 diffuseColor=vec4(shot.r*vec3(.70,.86,.97)*(1.+vec3(.1,.06,.03)*frost*lit),min(1.,shot.a*1.2));
 vec3 treeLight=(airG[5].rgb*mix(vec3(.75,.87,1.),vec3(.95),lit)+airG[6].rgb*2.25*lit)*(.83+.31*frost);`;

// ---------- Тени на снегу ----------
// Карта теней three.js накрывает только место у машины, и в неё попадают деревья ближе 40 м, а тень зимой длиннее самого дерева.
// Поэтому всё неподвижное ещё раз рисуется сверху в большую карту: каждая точка сдвинута по лучу света туда, куда падает её тень.
// Карта перерисовывается по частям за несколько кадров в запасную текстуру и подменяется целиком, когда готова.
const SIZE=4096,HALF=200,STEP=32,FADE=[140,172],PART=160000;
const lean={value:new T.Vector2()},spot={value:new T.Vector3(0,0,1/HALF)};
const U={farShade:{value:null},farSpot:{value:new T.Vector4(0,0,1/(2*HALF),0)},farLean:{value:new T.Vector2()}};
let sheets=null,crowd=null,still=[],jobs=[],done={x:1e9,z:1e9,lean:new T.Vector2(1e9,0)},next=null;
const caster=(leaf,map)=>new T.ShaderMaterial({side:T.DoubleSide,depthTest:false,depthWrite:false,uniforms:{lean,spot,map:{value:map}},vertexShader:`
uniform vec2 lean;uniform vec3 spot;varying vec2 st;
void main(){vec4 p=vec4(position,1.);st=uv;
#ifdef USE_INSTANCING
 p=instanceMatrix*p;
#endif
 p=modelMatrix*p;gl_Position=vec4((p.xz-lean*max(p.y,0.)-spot.xy)*spot.z,0.,1.);}`,fragmentShader:`
uniform sampler2D map;varying vec2 st;void main(){${leaf?'if(texture2D(map,st).a<.39)discard;':''}gl_FragColor=vec4(1.);}`});
const stage=new T.Scene();stage.matrixWorldAutoUpdate=false;
// Неподвижное сдвинулось: дерево упало, конус улетел, сбитое вернулось. list — сетки, в которых что-то сменилось. Карта
// перерисуется за несколько кадров, как при переезде. Без list — в любом случае.
let stale=false;
const redraw=list=>{if(!list||still.some(s=>list.includes(s.m.geometry)))stale=true};
function start(leaves){
 sheets=[0,1].map(()=>new T.WebGLRenderTarget(SIZE,SIZE,{format:T.RedFormat,depthBuffer:false,minFilter:T.LinearMipmapLinearFilter,generateMipmaps:true,anisotropy:8}));
 const mats=[caster(0),caster(1,leaves)],add=m=>{m.frustumCulled=false;m.matrixAutoUpdate=m.matrixWorldAutoUpdate=false;return m};
 crowd=midTrees.map(parts=>parts.map((m,j)=>m&&add(new T.InstancedMesh(m.geometry,mats[j],1200))));
 // Дома, заборы и прочее неподвижное берём с теми же сетками.
 const seen=o=>{if(!o.isMesh||!o.castShadow)return;const m=add(o.isInstancedMesh?new T.InstancedMesh(o.geometry,mats[0],o.count):new T.Mesh(o.geometry,mats[0]));
  if(o.isInstancedMesh)m.instanceMatrix=o.instanceMatrix;m.matrixWorld.copy(o.matrixWorld);
  const ball=o.isInstancedMesh?(o.computeBoundingSphere(),o.boundingSphere):(o.geometry.boundingSphere||o.geometry.computeBoundingSphere(),o.geometry.boundingSphere);
  still.push({m,ball:ball.clone().applyMatrix4(o.matrixWorld),cost:o.geometry.index?o.geometry.index.count/3*(o.count||1):500})};
 world.traverse(seen);for(const s of village.sites)if(s.mesh?.parent===scene)seen(s.mesh)
}
const place=new T.Matrix4(),size=new T.Vector3();
// Что рисовать для места next: деревья по видам и предметы, чья тень достаёт до карты.
function plan(){
 const {x,z}=next,l=next.lean,near=(X,Z,h,r)=>{const a=X-x,b=Z-z,c=a-l.x*h,d=b-l.y*h;return Math.min(a,c)<HALF+r&&Math.max(a,c)>-HALF-r&&Math.min(b,d)<HALF+r&&Math.max(b,d)>-HALF-r};
 jobs=[];
 for(const s of still)if(near(s.ball.center.x,s.ball.center.z,s.ball.center.y+s.ball.radius,s.ball.radius))jobs.push({cost:s.cost,list:()=>[s.m]});
 crowd.forEach((parts,type)=>{
  const list=trees.filter(t=>t.type===type&&near(t.x,t.z,t.height,5)),weight=parts.reduce((n,m)=>n+(m?m.geometry.index.count/3:0),0),n=Math.max(1,Math.floor(PART/weight));
  for(let i=0;i<list.length;i+=n)jobs.push({cost:PART/2,list(){
   const some=list.slice(i,i+n);
   some.forEach((t,k)=>{const s=t.size*t.height/15;place.makeRotationY(t.turn).scale(size.set(s,t.height/15,s)).setPosition(t.x,-.14,t.z);for(const m of parts)if(m)m.setMatrixAt(k,place)});
   return parts.filter(m=>m&&(m.count=some.length,m.instanceMatrix.needsUpdate=true))}})
 });
 next.fresh=true
}
// Зовётся каждый кадр. Готовит карту вокруг точки (x,z). После прыжка на новое место рисует её сразу всю.
function shade(x,z,leaves){
 const on=!economy&&air.G[11]>.01,d=air.dir,lx=d.x/d.y,lz=d.z/d.y;
 U.farSpot.value.w=0;if(!on)return;
 if(!sheets){if(!leaves.image)return;start(leaves)}
 const turned=(a,x,z)=>Math.hypot(a.x-x,a.y-z)>.02,away=Math.max(Math.abs(done.x-x),Math.abs(done.z-z)),now=away>HALF*.6;
 if(now&&next)next=null;
 if(!next&&(stale||away>STEP*.75||turned(done.lean,lx,lz))){stale=false;next={x:Math.round(x/STEP)*STEP,z:Math.round(z/STEP)*STEP,lean:new T.Vector2(lx,lz)};plan()}
 if(next)aside(()=>{
  ren.setRenderTarget(sheets[1]);const map=sheets[1].texture;map.generateMipmaps=false;
  if(next.fresh){ren.clear();next.fresh=false}
  lean.value.copy(next.lean);spot.value.set(next.x,next.z,1/HALF);
  for(let cost=0;jobs.length&&(now||cost<PART);){
   const job=jobs.shift();cost+=job.cost;if(!jobs.length)map.generateMipmaps=true;
   stage.clear();for(const m of job.list())stage.add(m);ren.render(stage,eye)
  }
  if(!jobs.length){sheets.reverse();done=next;next=null}
 });
 U.farShade.value=sheets[0].texture;U.farSpot.value.set(done.x,done.z,1/(2*HALF),air.G[11]>.01?1:0);U.farLean.value.copy(done.lean)
}
// Вставка в шейдер снега: доля тени в точке p.
const shadeGLSL=`
uniform sampler2D farShade;uniform vec4 farSpot;uniform vec2 farLean;
float shadeFar(vec3 p){
 if(farSpot.w<.5)return 0.;
 float away=distance(p.xz,cameraPosition.xz);
 // Меньше 30 см не смотрим даже вблизи: тень далёкого дерева и в жизни размыта, а тонкие ветки в карте рвутся на точки.
 vec2 q=(p.xz-farLean*p.y-farSpot.xy)*farSpot.z+.5,dx=dFdx(q),dy=dFdy(q);
 dx*=max(1.,.3*farSpot.z/max(length(dx),1e-7));dy*=max(1.,.3*farSpot.z/max(length(dy),1e-7));
 return textureGrad(farShade,q,dx,dy).r*(1.-smoothstep(${FADE[0].toFixed(1)},${FADE[1].toFixed(1)},away));
}
`;

return{
atlas,shootTrees,treeVertex,treeFragment,shade,redraw,shadeGLSL,U,
// Плоскость картинки: ширина и низ в долях высоты дерева.
tree:{wide:WIDE/15,tall:TALL/15,low:LOW/15}
}
})();

'use strict';
const $=id=>document.getElementById(id),T=THREE,pi=Math.PI,clamp=(n,a,b)=>Math.max(a,Math.min(n,b)),mix=(a,b,t)=>a+(b-a)*t,V=(...a)=>new T.Vector3(...a);
let seed=233,rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
const scene=new T.Scene(),cam=new T.PerspectiveCamera(65,1,.045,540),ren=new T.WebGLRenderer({antialias:!window.fastMode,powerPreference:'high-performance'});
let economy=false,clean=false,showFPS=!!window.fastMode,fps=0,lastFPS=0,framesShown=0;
try{economy=localStorage.bokLight==='1'}catch{}
// Чувствительность мыши в процентах, меняется ползунком в меню «Гараж».
let mouseSense=100;try{mouseSense=clamp(+localStorage.bokMouse||100,20,200)}catch{}
document.body.prepend(ren.domElement);function size(){cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix();ren.setPixelRatio(economy?Math.min(1,1120/innerWidth):Math.min(1.3,devicePixelRatio));ren.setSize(innerWidth,innerHeight)}size();onresize=size;
// Winter sky and snow material. Packed noise keeps the surface to a single pass.
const day12={value:1},gold12={value:0},fog12={value:V(.76,.8,.855)},bulbs12=[],lamps12=[];
let hourText12='',next12=-1;
function clock12(now){
 if(now<next12)return;next12=now+800;
 const date=new Date(),hour=date.getHours(),min=date.getMinutes(),h=hour+(min+date.getSeconds()/60)/60;
 hourText12=String(hour).padStart(2,'0')+':'+String(min).padStart(2,'0');
 const smooth=(x,a,b)=>{let f=clamp((x-a)/(b-a),0,1);return f*f*(3-2*f)};
 const d=smooth(h,7,9)*(1-smooth(h,14.5,16.33)),gold=4*d*(1-d);
 day12.value=d;gold12.value=gold;
 fog12.value.set(.092+.672*d+.226*gold,.144+.674*d+.096*gold,.237+.646*d-.017*gold);
 const f=fog12.value;scene.fog.color.setRGB(f.x,f.y,f.z,T.SRGBColorSpace);scene.background.copy(scene.fog.color);
 scene.fog.density=.0096-.0014*d;
 ambient12.intensity=.235+1.16*d;
 ambient12.color.setHex(0x87acfa).lerp(new T.Color(0xdce9ff),d);
 sun.intensity=.23+2.18*d;
 sun.color.setHex(0x789bea).lerp(new T.Color(0xffdeb4),d).lerp(new T.Color(0xff8e47),gold*.83);
 for(let m of [barkMat,twigMat,farMat])m.color.setRGB(.026+.974*d,.059+.941*d,.136+.864*d);
 shopGlow36.opacity=.53-.47*d;
 for(let b of bulbs12){b.material.opacity=.93-.65*d;b.scale.setScalar(6.7-3*d)}
 sunIn.intensity=.19+1.12*d;dash12.intensity=.47+1.43*d;
}

const fogRGB=0xc2ccda;
scene.background=new T.Color(fogRGB);scene.fog=new T.FogExp2(fogRGB,.0082);
const sky=new T.Mesh(new T.SphereGeometry(380,30,18),new T.ShaderMaterial({uniforms:{day:day12,gold:gold12,haze:fog12},side:T.BackSide,depthWrite:false,vertexShader:'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`
uniform float day,gold;uniform vec3 haze;
varying vec3 v;
float h(vec2 p){return fract(sin(dot(mod(p,300.),vec2(34.15,59.23)))*3498.73);}
float n(vec2 p){vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);return mix(mix(h(i),h(i+vec2(1.,0.)),u.x),mix(h(i+vec2(0.,1.)),h(i+1.),u.x),u.y);}
void main(){
vec3 d=normalize(v);float a=smoothstep(-.02,.58,d.y);
vec2 p=3.*d.xz/(.25+abs(d.y));float f=.54*n(p)+.31*n(2.4*p)+.15*n(6.6*p);
vec3 sun=normalize(vec3(.48,.32,-1.));
float halo=max(0.,dot(d,sun)),r=length(d-sun);
float cloud=smoothstep(.35,.76,f+.054*n(p*14.));
vec3 c=mix(vec3(.76,.80,.855),vec3(.245,.46,.686),pow(a,.68));
c=mix(c,mix(vec3(.99,.859,.76),vec3(.883,.916,.961),a),cloud*a*.83);
c+=vec3(.31,.168,.044)*pow(halo,6.)+vec3(.59,.43,.24)*exp(-r*13.)+vec3(.89,.84,.71)*(1.-smoothstep(.013,.023,r));
vec3 night=mix(haze,vec3(.019,.035,.092)+cloud*.071,a);
 float moon=length(d-normalize(vec3(-.44,.36,-1.)));
 night+=vec3(.68,.81,1.)*(.23*exp(-moon*10.)+.87*(1.-smoothstep(.017,.021,moon)))*(1.-cloud*.68);
 vec2 star=d.xz/(.36+max(d.y,0.))*270.;
 night+=smoothstep(.996,1.,h(floor(star)))*(1.-smoothstep(.0,.28,length(fract(star)-.5)))*a*(1.-cloud)*.67;
 float cirrus=smoothstep(.41,.78,n(p*vec2(1.7,8.))+f*.25);
 c=mix(c,vec3(.97,.949,.94),cirrus*a*.12);
 night+=vec3(.124,.058,.024)*exp(-a*7.)*(.44+cloud*.56);
 c=mix(night,c,day)+vec3(.43,.139,-.04)*gold*pow(1.-a,1.4)*(.65+.45*halo);
 gl_FragColor=vec4(c,1.);}`}));
sky.renderOrder=90;scene.add(sky);
const ambient12=new T.HemisphereLight(0xdce9ff,0x929ab2,1.43),room12=new T.PointLight(0xffe6be,0,13,1.4);scene.add(ambient12,room12);const sun=new T.DirectionalLight(0xffdeb4,2.38);sun.position.set(45,55,-65);scene.add(sun);scene.add(sun.target);
ren.shadowMap.type=T.PCFSoftShadowMap;sun.castShadow=true;
Object.assign(sun.shadow.camera,{left:-46,right:46,bottom:-46,top:46,near:1,far:240});sun.shadow.camera.updateProjectionMatrix();
sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-.00032;sun.shadow.normalBias=.036;
ren.shadowMap.enabled=!economy;
const mats=new Map(),unit=new T.BoxGeometry(),cyl=new T.CylinderGeometry(1,1,1,16),cone=new T.ConeGeometry(1,1,7);
function mat(c){if(c.isMaterial)return c;if(!mats.has(c))mats.set(c,new T.MeshLambertMaterial({color:c}));return mats.get(c)}
const lit=c=>new T.MeshBasicMaterial({color:c}),black=0x171c27,rubber=0x131521,metal=0xaeb4c2,snow=0xdee8fb,glass=0x22334b,cream=lit(0xffedb5),red=lit(0xff3237);
function group(p,x=0,y=0,z=0){let m=new T.Group();p.add(m);m.position.set(x,y,z);return m}
function shape(p,g,c,x,y,z,w,h,d){let m=new T.Mesh(g,mat(c));p.add(m);m.position.set(x,y,z);m.scale.set(w,h,d);return m}
function box(p,c,...a){return shape(p,unit,c,...a)}
function tube(p,c,x,y,z,r,h,g=cyl){return shape(p,g,c,x,y,z,r,h,r)}
function tex(w,h,draw){let a=document.createElement('canvas');a.width=w;a.height=h;draw(a.getContext('2d'),w,h);let t=new T.CanvasTexture(a);t.colorSpace=T.SRGBColorSpace;return t}
// Inset the faces of a box and round over the edges with a constant radius.
function curvedBox(p,col,x,y,z,w,h,d,r=.015){
 r=Math.min(w*.49,h*.49,d*.49,r);
 let g=new T.BoxGeometry(w,h,d,5,5,5),pos=g.attributes.position,norm=g.attributes.normal;
 let dim=[w,h,d],v=V(),core=V(),delta=V();
 for(let k=0;k<pos.count;k++){
  v.fromBufferAttribute(pos,k);
  for(let j=0;j<3;j++){
   let f=v.getComponent(j),m=dim[j]/2,band=Math.round((1-Math.abs(f)/m)*2.5);
   v.setComponent(j,Math.sign(f)*(m-r*band*.5));
   core.setComponent(j,clamp(v.getComponent(j),-m+r,m-r))
  }
  delta.copy(v).sub(core).normalize();v.copy(core).addScaledVector(delta,r);
  pos.setXYZ(k,v.x,v.y,v.z);norm.setXYZ(k,delta.x,delta.y,delta.z)
 }
 return shape(p,g,col,x,y,z,1,1,1)
}
function beam(p,c,from,to,w,h){
 let d=to.clone().sub(from),v=from.clone().lerp(to,.5);
 let m=box(p,c,v.x,v.y,v.z,w,h,d.length());
 m.quaternion.setFromUnitVectors(V(0,0,1),d.normalize());return m
}
function castSoft(p,x,y,z,w,d,a=.9){
 let m=shape(p,new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map:glowTex,color:0x030711,transparent:true,opacity:a,depthWrite:false}),x,y,z,w,1,d);
 m.rotation.x=-pi/2;m.scale.set(w,d,1);return m
}
function sign(p,str,x,y,z,w,h,bg='#152139',fg='#ffd596',ry=0){
let map=tex(512,128,(a,W,H)=>{a.fillStyle=bg;a.fillRect(0,0,W,H);a.textAlign='center';a.textBaseline='middle';a.font='bold 82px Arial';a.fillStyle=fg;a.fillText(str,256,69,485)});
let m=shape(p,new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map}),x,y,z,w,h,1);m.rotation.y=ry;return m}
const glowTex=tex(96,96,a=>{let g=a.createRadialGradient(48,48,1,48,48,48);g.addColorStop(0,'white');g.addColorStop(.24,'#ffffff6a');g.addColorStop(1,'#ffffff00');a.fillStyle=g;a.fillRect(0,0,96,96)});
function glow(p,x,y,z,w,color){let s=new T.Sprite(new T.SpriteMaterial({map:glowTex,color,transparent:true,opacity:.6,depthWrite:false,blending:T.AdditiveBlending}));s.position.set(x,y,z);s.scale.set(w,w,1);p.add(s);return s}
function bake(p){p.updateMatrixWorld(true);let data=new Map(),kill=[];p.traverse(m=>{if(!m.isMesh||m.material.map)return;
let a=data.get(m.material);if(!a){a={p:[],n:[],i:[]};data.set(m.material,a)}
let g=m.geometry,v=V(),N=new T.Matrix3().getNormalMatrix(m.matrixWorld),offset=a.p.length/3;
for(let i=0;i<g.attributes.position.count;i++){v.fromBufferAttribute(g.attributes.position,i).applyMatrix4(m.matrixWorld);a.p.push(v.x,v.y,v.z);v.fromBufferAttribute(g.attributes.normal,i).applyMatrix3(N).normalize();a.n.push(v.x,v.y,v.z)}
for(let i of g.index.array)a.i.push(i+offset);kill.push(m)});
kill.forEach(m=>m.removeFromParent());for(let [material,a] of data){let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(a.p,3));g.setAttribute('normal',new T.Float32BufferAttribute(a.n,3));g.setIndex(a.i);p.add(new T.Mesh(g,material))}}
// The close tree meshes have explicit trunks and boughs, with creased, drooping needle fans.
const art=new T.TextureLoader();
function treeMap(file){let t=art.load(file);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t}
const boughMap=treeMap('bough.png'),pineMap=treeMap('taiga.png');
const twigMat=new T.MeshBasicMaterial({map:boughMap,vertexColors:true,side:T.DoubleSide,alphaTest:.39,alphaToCoverage:true});
const barkMat=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
function buffer(){return {p:[],uv:[],rgb:[],idx:[]}}
function geometry(b){
 let g=new T.BufferGeometry();
 for(let [name,v,n] of [['position',b.p,3],['uv',b.uv,2],['color',b.rgb,3]])g.setAttribute(name,new T.Float32BufferAttribute(v,n));
 g.setIndex(b.idx);g.computeBoundingSphere();return g
}
function bark(b,a,end,r,s,shade,n=5,ice=false){
 let along=end.clone().sub(a).normalize(),right=V(0,0,1).cross(along).normalize(),up=right.clone().cross(along).normalize(),start=b.p.length/3;
 for(let j=0;j<=n;j++){
 let t=2*pi*j/n,offset=right.clone().multiplyScalar(Math.cos(t)).addScaledVector(up,Math.sin(t));
 let C=ice&&offset.y>.38?.61:shade*(1+.47*offset.x+.26*offset.y);
 if(r>.068){const grain=Math.sin(j*23+Math.floor(a.y*1.6)*.41);C*=.9+.3*grain;
 if(shade>.1&&grain<-.67)C*=.26;
 if(offset.x-offset.z>1.14)C+=.094;
 C*=.58+.42*Math.min(a.y/2,1)}
 for(let k=0;k<2;k++){
 b.p.push(...(k?end:a).clone().addScaledVector(offset,k?s:r).toArray());b.uv.push(0,0);b.rgb.push(C*.89,C*.97,C*1.07)}
 let f=start+2*j;if(j<n)b.idx.push(f,f+1,f+2,f+1,f+3,f+2)
 }}
function makeTree(type,lite=false){
 let wood=buffer(),tips=buffer(),size=15,birch=type>5,pine=type===5;
 let radius=birch?.133:pine?.184:.155;
 for(let j=0;j<20;j++){
 let from=j*.75,to=from+.75;bark(wood,V(0,from,0),V(0,to,0),radius*(1-from/16),radius*(1-to/16),birch?(rand()>.21?.414:.105):.029,7)}
 if(birch){
 function fork(o,v,r,depth){
 let end=o.clone().add(v);bark(wood,o,end,r,r*.44,depth===3?.091:.036,depth>1?4:3,true);
 if(depth===0&&!lite&&v.y>.1){
 let twig=v.clone().multiplyScalar(.64);twig.y+=.1;
 bark(wood,end,end.clone().add(twig),.005,.0015,.049,3);
 twig.x+=.125;twig.z-=.09;
 bark(wood,end,end.clone().add(twig),.004,.001,.04,3)
 }
 if(depth>0)for(let k=0;k<3;k++){
 let w=v.clone().multiplyScalar(.62).add(V(rand()-.5,rand()-.38,rand()-.5).multiplyScalar(v.length()*.78));fork(o.clone().lerp(end,.5+.25*k),w,r*.54,depth-1)}
 }
 for(let j=0;j<29;j+=lite?2:1){
 let a=j*2.39,y=3.1+j*.39,r=(1+rand()*1.1)*(1-(y/16)**3);
 fork(V(0,y,0),V(Math.cos(a)*r,r*(.3+rand()*.65),Math.sin(a)*r),.045*r,lite?1:3)}
 }else{
 function fan(o,ang,L,dip,W,tilt,light,parts){
 let base=tips.p.length/3,dx=Math.sin(ang),dz=Math.cos(ang);
 for(let k=0;k<=parts;k++){
 let t=k/parts,fall=L*t*(dip+.39*(1-t));
 for(let edge=-1;edge<=1;edge++){
 let q=edge*W*(1-.36*t)*(.95+.13*Math.cos(ang*4+k*2)),h=tilt*q-Math.abs(q)*.69+.043*Math.sin(ang*6+k);
 tips.p.push(o.x+dx*t*L+dz*q,o.y-fall+h,o.z+dz*t*L-dx*q);
 tips.uv.push(.008+.983*t,.5+.483*edge);
 let c=light*(.41+.66*t)*(edge===0?1.46:.77)*(1+.12*Math.sin(ang*3.1+t*7.));
 tips.rgb.push(.81*c,.969*c,1.04*c);
 if(k&&edge>-1){let l=base+3*k+edge;tips.idx.push(l-3,l,l-2,l-2,l,l+1)}
 }}}
 let rows=lite?(pine?7:11):pine?12:19,low=pine?6.6:1.72+rand()*1.93,spread=[2.6,3.55,3.88,4.2,3.22,3.6][type];
 for(let j=0;j<rows;j++){
 let t=j/rows,y=mix(14.98,low,t);
 let count=lite?5:4+Math.floor(rand()*3);
 for(let k=0;k<count;k++){
 let a=j*2.4+(k+rand()*.24)*pi*2/count,L=(.31+spread*Math.pow(t,.68))*(.62+rand()*.46),dip=pine?rand()*.33-.12:.14+.25*rand(),W=.31*L+.08;
 let o=V(0,y-.31*rand(),0),dir=V(Math.sin(a),0,Math.cos(a));
 let P=o.clone().addScaledVector(dir,.52*L);P.y-=L*.52*(dip+.187);
 let Q=o.clone().addScaledVector(dir,.93*L);Q.y-=L*.93*(dip+.028);
 if(!lite){bark(wood,o,P,.019+L*.01,.017,.03,4,true);bark(wood,P,Q,.017,.005,.038,3,true)}else bark(wood,o,Q,.032,.006,.04,3);
 let light=(.83+rand()*.52)*(1.17-t*.33)*(.86+.24*Math.cos(a+1.11));
 if(!lite&&L>1.03&&(j+k)%3!==0){
  // Low snow pillows follow the droop of the upper branch surface.
  const base=wood.p.length/3,across=V(dir.z,0,-dir.x);
  for(let m=0;m<=5;m++){
   const u=m/5,f=.19+.652*u,span=Math.sin(pi*u),q=.72+.27*Math.sin(11*a+4*m);
   for(let v=-1;v<=1;v++){
    const p=o.clone().addScaledVector(dir,f*L).addScaledVector(across,v*W*.39*span*q);
    p.y+=.023-L*f*(dip+.39*(1-f))+span*(v===0?.139*q:-.067);
    wood.p.push(p.x,p.y,p.z);wood.uv.push(0,0);
    const c=light*(v===0?.79:.37)*(.68+.33*f);
    wood.rgb.push(.82*c,.94*c,c);
    if(m&&v>-1){const ix=base+m*3+v+1;wood.idx.push(ix-4,ix-1,ix-3,ix-3,ix-1,ix)}
   }
  }
 }
 if(!lite&&L>1.15){
  for(let side of [-1,1]){
   const limb=P.clone().lerp(Q,.21);limb.y+=.041;
   fan(limb,a+side*.54,L*.36,dip+.045,W*.47,side*.38,light*1.32,2)
  }
  bark(wood,o.clone().add(V(0,.026,0)),P.clone().add(V(0,.028,0)),.038,.023,.47,4,true)
 }
 fan(o,a,L,dip,W*(lite?1.32:1),rand()*.62-.31,light,lite?2:4);if(lite)continue;
 for(let s of [-1,1]){
 let start=o.clone().lerp(P,.42);let sub=a+s*(.36+rand()*.33);
 let end=start.clone().add(V(Math.sin(sub)*L*.5,-L*(dip+.23)*.57,Math.cos(sub)*L*.5));
 bark(wood,start,end,.016,.005,.035,3);
 fan(start,sub,L*.65,dip+.21,W*.72,s*.86,.8*light,2)}
 }}
 }
 return [geometry(wood),birch?null:geometry(tips)]
}
const species=Array.from({length:8},(_,i)=>makeTree(i));
const treeGroups=species.map(([wood,fan])=>[wood,fan].map((g,j)=>{
 if(!g)return null;
 let m=new T.InstancedMesh(g,j?twigMat:barkMat,180);m.count=0;m.frustumCulled=false;m.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(m);return m
}));
let oldSeed=seed;
const midTrees=species.map((_,i)=>makeTree(i,true).map((g,j)=>{
 if(!g)return null;let m=new T.InstancedMesh(g,j?twigMat:barkMat,300);m.frustumCulled=false;m.count=0;scene.add(m);return m
}));seed=oldSeed;
const allTrees=treeGroups.concat(midTrees);
for(let group of treeGroups)for(let m of group)if(m)m.castShadow=true;
let farPlane=new T.PlaneGeometry(1,1);farPlane.translate(0,.5,0);
let farMat=new T.MeshBasicMaterial({map:pineMap,alphaTest:.28,alphaToCoverage:true});
const distant=species.map((_,i)=>{
 let g=farPlane.clone(),uv=g.attributes.uv;
 for(let n=0;n<4;n++)uv.setXY(n,(i%4+uv.getX(n)*.994+.003)/4,(1-Math.floor(i/4)+uv.getY(n)*.994+.003)/2);
 let m=new T.InstancedMesh(g,farMat,800);m.count=0;m.frustumCulled=false;m.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(m);return m
});
// Cross-fade mesh trees into the atlas over a band. Complementary screen-door masks avoid transparent sorting.
const treeFade={value:64},resizeScale=V();
for(let m of [barkMat,twigMat,farMat]){
 const far=m===farMat;
 m.customProgramCacheKey=()=>far?'atlas':'near';
 m.onBeforeCompile=shader=>{
  shader.uniforms.treeEdge=treeFade;
  shader.vertexShader='uniform float treeEdge; varying float treeWeight;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
  ${far?'':`
  vec3 branch11=mat3(instanceMatrix)*position;
  float side11=dot(branch11.xz,vec2(.433,-.902));
  float lit11=smoothstep(-1.6,2.4,side11);
  float frost11=smoothstep(.06,.68,color.r);
  vColor.rgb*=mix(vec3(.64,.78,.97),vec3(1.53,1.31,1.12),lit11)*(.83+.31*frost11);
  vColor.rgb+=vec3(.035,.027,.014)*frost11*lit11;
  `}
  treeWeight=smoothstep(treeEdge-9.,treeEdge+8.,distance(instanceMatrix[3].xz,cameraPosition.xz));`);
  shader.fragmentShader='varying float treeWeight;\n'+shader.fragmentShader.replace('#include <alphatest_fragment>',`#include <alphatest_fragment>
  float pixel=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  if(${far?'pixel>=treeWeight':'pixel<treeWeight'}) discard;`)
 }
}
const shadowPlane=new T.PlaneGeometry(1,1);shadowPlane.rotateX(-pi/2);
const treeShade=new T.InstancedMesh(shadowPlane,new T.MeshBasicMaterial({map:glowTex,transparent:true,opacity:.61,color:0x1d2534,depthWrite:false}),620);
treeShade.frustumCulled=false;treeShade.count=0;scene.add(treeShade);
let trees=[],forestGrid=new Map(),hardGrid=new Map();
const keyAt=(x,z)=>Math.floor(x/32)*1000+Math.floor(z/32);
function pine(x,z,height,type=Math.floor(rand()*8),solid=true){
 let a={x,z,height,type,turn:rand()*6.28,size:.8+rand()*.35},id=keyAt(x,z);
 trees.push(a);if(!forestGrid.has(id))forestGrid.set(id,[]);forestGrid.get(id).push(a);
 if(solid){for(let dx of [-1,1])for(let dz of [-1,1]){
 let b=keyAt(x+dx*3,z+dz*3);if(!hardGrid.has(b))hardGrid.set(b,new Set());hardGrid.get(b).add(a)}}
}
function hitsTree(x,z,r){
 let nearby=hardGrid.get(keyAt(x,z));if(!nearby)return false;
 for(let t of nearby)if((x-t.x)**2+(z-t.z)**2<(r+.15)**2)return true;return false
}
let viewFrustum=new T.Frustum(),tempM=new T.Matrix4(),ball=new T.Sphere();
let treeTick=-100,cacheX=0,cacheZ=0,cacheY=-10;function drawTrees(t){if(t-treeTick<.025&&Math.abs(cam.position.x-cacheX)+Math.abs(cam.position.z-cacheZ)<.9&&Math.abs(cam.rotation.y-cacheY)<.025)return;treeTick=t;cacheX=cam.position.x;cacheZ=cam.position.z;cacheY=cam.rotation.y;
 const x=cam.position.x,z=cam.position.z,base=keyAt(x,z);
 cam.updateMatrixWorld();viewFrustum.setFromProjectionMatrix(tempM.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
 for(let group of allTrees)for(let m of group)if(m)m.count=0;
 for(let m of distant)m.count=0;treeShade.count=0;treeFade.value=economy?56:102;
 let cells=economy?5:7;for(let a=-cells;a<=cells;a++)for(let b=-cells;b<=cells;b++){
 let cell=forestGrid.get(base+a*1000+b);if(!cell)continue;
 for(let t of cell){
 let dx=x-t.x,dz=z-t.z,d=dx*dx+dz*dz,h=t.height;
 if(d>(economy?24500:44900)||d<5)continue;
 ball.center.set(t.x,h*.5,t.z);ball.radius=h*.62;
 if(!viewFrustum.intersectsSphere(ball)&&(economy||d>1550||dx*.48-dz>12))continue;
 let radius=treeFade.value+8;
 if(d<9100&&treeShade.count<620){
 tempM.makeScale(h*.675,1,h*.675);tempM.setPosition(t.x,-.032,t.z);
 treeShade.setMatrixAt(treeShade.count++,tempM)
 }
 if(d<radius*radius){
 tempM.makeRotationY(t.turn);tempM.scale(resizeScale.set(t.size*h/15,h/15,t.size*h/15));tempM.setPosition(t.x,-.14,t.z);
 for(let m of (d<(economy?400:1590)?treeGroups:midTrees)[t.type])if(m&&m.count<m.instanceMatrix.count)m.setMatrixAt(m.count++,tempM)
 }if(d>(treeFade.value-9)**2){
 let m=distant[t.type];if(m.count>=800)continue;
 tempM.makeRotationY(Math.atan2(dx,dz));tempM.scale(resizeScale.set(t.size*h*.62,h,1));tempM.setPosition(t.x,-.19,t.z);m.setMatrixAt(m.count++,tempM)
 }}}
 for(let group of allTrees)for(let m of group)if(m){m.visible=m.count>0;if(m.visible)m.instanceMatrix.needsUpdate=true}
 treeShade.instanceMatrix.needsUpdate=true;for(let m of distant){m.visible=m.count>0;m.renderOrder=8;if(m.visible)m.instanceMatrix.needsUpdate=true}
}
const world=group(scene),obstacles=[],roads=[],spots=[[0,0,'Гаражи'],[120,-120,'Площадь'],[-120,-120,'Магазин'],[120,120,'Лесопилка'],[-120,120,'Заправка']];
const solid=(x,z,w,d)=>obstacles.push({x,z,w:w/2,d:d/2});
// Snowpack • 5 m tiles at 64 samples per side, 40 m GPU window.
// R compaction, G displaced snow. Keep recently driven tiles when crossing the window.
const snowPatches=[],origin=new T.Vector2(-320,-420),snowData=new Uint8Array(512*512*4);
const relief=new T.DataTexture(snowData,512,512,T.RGBAFormat);
relief.minFilter=relief.magFilter=T.LinearFilter;relief.needsUpdate=true;
const snowTiles=new Map(),snowStep=12.8;
const snowLife13=300000;
let nextSnow13=0;
function thaw13(time){
 if(time<nextSnow13)return;
 nextSnow13=time+250;
 let dirty=false;
 for(const [id,d] of snowTiles){
  if(time<d.next)continue;
  const a=Math.round(id/65536),b=id-a*65536,x=(a-origin.x/5)*64,z=(b-origin.y/5)*64,here=x>=0&&x<512&&z>=0&&z<512;
  d.next=Infinity;
  for(let i=0;i<4096;i++){
   const end=d.until[i];if(!end)continue;
   if(time<end){d.next=Math.min(end,d.next);continue}
   d.until[i]=0;d[i*2]=d[i*2+1]=0;
   if(here){const k=((z+(i>>6))*512+x+(i&63))*4;snowData[k]=snowData[k+1]=0;dirty=true}
  }
  if(d.next===Infinity)snowTiles.delete(id)
 }
 if(dirty)relief.needsUpdate=true
}
let last=null,stampTime=-1,snowFresh=0,snowGrip=1,snowDrag=0,snowRoll=0,snowPitch=0,snowH=0,snowYaw=0;
function tileAt(x,z,make){
 const id=(x>>6)*65536+(z>>6);
 let d=snowTiles.get(id);
 if(make&&!d){
  d=new Uint8Array(8192);d.until=new Uint32Array(4096);d.next=Infinity;snowTiles.set(id,d)
 }
 return d
}
function snowSample(x,z){
 let u=Math.floor(x*snowStep),v=Math.floor(z*snowStep),a=tileAt(u,v,false);
 if(!a)return 0;let idx=((v&63)*64+(u&63))*2;return (a[idx]-.4*a[idx+1])/255
}
function shiftSnow(x,z){
 origin.set(Math.floor(x/5)*5-20,Math.floor(z/5)*5-20);snowData.fill(0);
 for(let [id,d] of snowTiles){
  let a=Math.round(id/65536),b=id-a*65536,u=(a-origin.x/5)*64,v=(b-origin.y/5)*64;
  if(u<0||u>=512||v<0||v>=512)continue;
  for(let j=0;j<64;j++){
   let k=((v+j)*512+u)*4;
   for(let i=0;i<64;i++,k+=4){snowData[k]=d[j*128+i*2];snowData[k+1]=d[j*128+i*2+1]}
  }
 }
 relief.needsUpdate=true
}
// Same world-space drifts as the displacement shader. Depth in metres.
function driftDepth(x,z){
 const a=Math.sin(1.47*x+.92*z)+.61*Math.cos(2.23*z-1.09*x)+.44*Math.sin(3.83*x+1.86*z);
 const h=clamp((a-.08)*.53,0,1);
 return .097+.012*Math.sin(x*1.72+z*.43)+.009*Math.cos(z*2.7-x*.81)+.126*h*h*(3-2*h)
}
function packSnow(x,z,load,time=performance.now()){
 const end=Math.ceil(time+snowLife13);
 let X=x*snowStep-.5,Z=z*snowStep-.5;
 for(let v=Math.floor(Z)-3;v<=Math.ceil(Z)+3;v++)for(let u=Math.floor(X)-3;u<=Math.ceil(X)+3;u++){
  let r=Math.sqrt((X-u)**2+(Z-v)**2)/snowStep;if(r>.275)continue;
  const tile=tileAt(u,v,true),idx=((v&63)*64+(u&63))*2;
  let p=tile[idx],bank=tile[idx+1];if(r>=.184&&p>=30)continue;
  tile.until[idx>>1]=end;tile.next=Math.min(tile.next,end);
  if(r<.184){
   const f=Math.min(1,(.184-r)*12);
   tile[idx]=Math.max(Math.round(255*f),p);
   tile[idx+1]=Math.round(bank*(1-f))
  }else if(p<30)tile[idx+1]=Math.max(bank,Math.round(166*Math.max(0,1-Math.abs(r-.217)*14)));
  let k=((v-origin.y*snowStep)*512+u-origin.x*snowStep)*4;
  snowData[k]=tile[idx];snowData[k+1]=tile[idx+1]
 }
}
function pressSnow(time){
 if(!active||walking||!project&&!truckMode)return;
 let {x,z,yaw,side,v}=state;
 if(Math.abs(x-origin.x-20)>10||Math.abs(z-origin.y-20)>10)shiftSnow(x,z);
 if(isShopPoint(x,z)){last=null;return}
 let len=last?Math.hypot(last.x-x,last.z-z)+1.5*Math.abs(yaw-last.yaw):Infinity;
 if(len<.054||time-stampTime<(economy?24:12))return;
 stampTime=time;
 if(len>5){last={x,z,yaw};len=0}
 const n=Math.max(1,Math.ceil(len/.052)),load=.245+Math.min(.13,Math.abs(side)*.012);
 for(let i=1;i<=n;i++){
  const t=i/n,s=Math.sin(mix(last.yaw,yaw,t)),c=Math.cos(mix(last.yaw,yaw,t));
  for(let w of truckMode?tires10:auto.wheels){
   const p=w.mount.position;
   packSnow(mix(last.x,x,t)+c*p.x+s*p.z,mix(last.z,z,t)+c*p.z-s*p.x,load,time)
  }
 }
 last={x,z,yaw};relief.needsUpdate=true
}
function snowForces(a,dt,street){
 const s=Math.sin(a.yaw),c=Math.cos(a.yaw),dir=a.v<0?-1:1,wet=street&&!isShopPoint(a.x,a.z);
 let plow=0,loose=0,compact=0,bank=0,lr=0,fb=0,h=0,asym=0;
 for(let wheel of truckMode?tires10:auto.wheels){
  const p=wheel.mount.position,x=a.x+p.x*c+p.z*s,z=a.z+p.z*c-p.x*s;
  const lead=.22*dir,pack=wet?snowSample(x-s*lead,z-c*lead):0;
  let thick=driftDepth(x-s*lead,z-c*lead);
  let layer=wet?thick*(1-Math.max(0,pack))+.04*Math.max(0,-pack):0;
  // Powder resists the leading tread, then yields beneath the tyre.
  const sink=clamp((layer-.105)/.111,0,1);
  plow+=sink*sink;
  const height=wet?.012+.011*layer/.22-.012*sink:0;
  loose+=layer;compact+=Math.max(0,pack);bank+=Math.max(0,-pack);
  lr+=Math.sign(p.x)*height;fb+=wheel.a*height;h+=height;asym+=Math.sign(p.x)*layer;
 }
 if(truckMode){plow*=.5;loose*=2/3;compact*=2/3;bank*=2/3;h*=2/3;lr*=2/3}
 const blend=1-Math.exp(-dt*12);
 snowFresh=mix(snowFresh,clamp(loose/.40,0,1.35),blend);
 snowGrip=mix(snowGrip,wet?clamp(.895-.055*compact+.038*bank,.61,1):1,blend);
 const resistance=plow*(.54+.28/(1+.24*Math.abs(a.v)));
 snowDrag=wet?snowFresh*(.51+.029*Math.abs(a.v))+.22*bank+resistance:0;
 snowYaw=wet?clamp(asym*.52,-.052,.052)*dir:0;
 snowH=mix(snowH,h*.25,blend);snowRoll=mix(snowRoll,lr*.31,blend);snowPitch=mix(snowPitch,-fb*.2,blend)
}

// Split the ribbon into small replaceable chunks. Only close triangles are subdivided.
function tiledRoad(data,N,mat){
 const chunk=8;
 for(let r=0;r<data.p.length/3/N-1;r+=chunk){
 let rows=Math.min(chunk,data.p.length/3/N-1-r);
 let d=buffer(),o=r*N;d.p=data.p.slice(o*3,(o+(rows+1)*N)*3);d.uv=data.uv.slice(o*2,(o+(rows+1)*N)*2);
 for(let y=1;y<=rows;y++)for(let x=1;x<N;x++){let k=y*N+x;d.idx.push(k-N-1,k-N,k,k,k-1,k-N-1)}
 let g=geometry(d);g.deleteAttribute('color');let m=new T.Mesh(g,mat);m.renderOrder=12;
 scene.add(m);let mid=g.boundingSphere.center;
 snowPatches.push({m,g,rows,N,mid,detail:null})
 }}
const subdivisionCache=new Map();
function fineRoad({g,N,rows}){
 const n=economy?15:24,div=economy?34:58,cols=N+4*(div-1),lines=rows*n+1;
 let mesh=new T.BufferGeometry(),used=lines*cols,ps=new Float32Array(used*3),uv=new Float32Array(used*2);
 let key=cols*10000+lines,idx=subdivisionCache.get(key);
 if(!idx){
 let next=0;idx=new (lines*cols>65535?Uint32Array:Uint16Array)((cols-1)*(lines-1)*6);
 for(let y=1;y<lines;y++)for(let x=1;x<cols;x++){
 let t=y*cols+x;idx[next++]=t-cols-1;idx[next++]=t-cols;idx[next++]=t;idx[next++]=t;idx[next++]=t-1;idx[next++]=t-cols-1
 }
 subdivisionCache.set(key,idx)
 }
 let P=g.attributes.position.array,U=g.attributes.uv.array,p=0,q=0;
 function fill(A,B,stride,source,target,du,dv){
 let l=source*stride,h=l+(source%N===N-1?0:stride),r=stride*N;
 for(let j=0;j<stride;j++)B[target+j]=mix(mix(A[l+j],A[h+j],du),mix(A[l+r+j],A[h+r+j],du),dv)
 }
 for(let j=0;j<lines;j++){
 let a=Math.min(rows-1,Math.floor(j/n)),v=j/n-a; if(j===0)v=-.025;else if(j===lines-1)v=1.025;
 for(let k=0;k<N;k++){
 let pieces=k>=N/2-2.5&&k<N/2+1.5?div:1;
 for(let i=0;i<pieces;i++){
 fill(P,ps,3,a*N+k,p,i/pieces,v);fill(U,uv,2,a*N+k,q,i/pieces,v);p+=3;q+=2
 }}}
 mesh.setIndex(new T.BufferAttribute(idx,1));mesh.setAttribute('position',new T.BufferAttribute(ps,3));mesh.setAttribute('uv',new T.BufferAttribute(uv,2));mesh.boundingSphere=g.boundingSphere;return mesh
}
let patchFrame=0;
function updatePatches(now){
 if(now-patchFrame<74)return;patchFrame=now;for(let m of townSurfaces){
 const a=m.userData.road,d=m.position.distanceToSquared(cam.position);
 m.visible=state.z>-365&&d<49000;
 if(!a)continue;
 if(d<820&&m.geometry===a.g){
  const step=economy?.11:.071;
  m.geometry=new T.PlaneGeometry(a.w,a.d,Math.ceil(a.w/step),Math.ceil(a.d/step));m.geometry.rotateX(-pi/2);townUV(m,m.geometry)
 }else if(d>1190&&m.geometry!==a.g){m.geometry.dispose();m.geometry=a.g}
}
 for(let p of snowPatches){
 let d=(p.mid.x-state.x)**2+(p.mid.z-state.z)**2;
 p.m.visible=d<(economy?28500:46900);if(d<640){
 if(!p.detail)p.detail=fineRoad(p);
 p.m.geometry=p.detail
 }else if(d>925&&p.detail){p.m.geometry=p.g;p.detail.dispose();p.detail=null}
 }}
function ground(x,z,w,d,c,y){box(world,c,x,y-.06,z,w,.12,d)}
const noiseBytes=new Uint8Array(512*512*4);for(let i=0;i<noiseBytes.length;i++)noiseBytes[i]=rand()*256;
const grain=new T.DataTexture(noiseBytes,512,512,T.RGBAFormat);
grain.wrapS=grain.wrapT=T.RepeatWrapping;grain.magFilter=T.LinearFilter;grain.minFilter=T.LinearMipmapLinearFilter;grain.generateMipmaps=true;grain.needsUpdate=true;
const snowU={day:day12,gold:gold12,haze:fog12,sunMap:{value:null},shadowMx:{value:sun.shadow.matrix},detailed:{value:0},underTint:{value:new T.Color(0)},pressed:{value:relief},gridMin:{value:origin},t:{value:grain},loc:{value:new T.Vector4()},braking:{value:0},beam:{value:1},headTint:{value:new T.Color(0xffefd0)}};
const roadMat=new T.ShaderMaterial({side:T.DoubleSide,uniforms:snowU,vertexShader:`

uniform vec4 loc; uniform sampler2D pressed;
uniform vec2 gridMin;
float wheel(vec2 xz){
 vec2 p=(xz-gridMin)/40.;
 vec2 f=abs(p-.5);
 return texture2D(pressed,clamp(p,.0,1.)).r*(1.-smoothstep(.42,.50,max(f.x,f.y)));
}
varying vec3 worldPos;varying vec2 lane;varying float depth;
void main(){
 vec4 world=modelMatrix*vec4(position,1.);
 vec2 q=world.xz;
 float soft=1.-smoothstep(5.1,7.2,abs(uv.x));
 
 float a=sin(1.47*q.x+.92*q.y)+.61*cos(2.23*q.y-1.09*q.x)+.44*sin(3.83*q.x+1.86*q.y);
 float h=clamp((a-.08)*.53,0.,1.);
 float cover=.097+.012*sin(q.x*1.72+q.y*.43)+.009*cos(q.y*2.7-q.x*.81)+.126*h*h*(3.-2.*h);
 if(world.y<-.08)soft=0.;if(q.x> -11.2 && q.x<7.2 && q.y>22.45 && q.y<37.8)soft=0.;
 float high=1.-smoothstep(10.,16.,distance(q,loc.xy));world.y+=soft*mix(.105,cover,high);
 if(max(abs(world.x-gridMin.x-20.),abs(world.z-gridMin.y-20.))<20.){float d=wheel(world.xz);
 float mound=wheel(world.xz+vec2(.129,.0))+wheel(world.xz-vec2(.129,.0))+wheel(world.xz+vec2(.0,.129))+wheel(world.xz-vec2(.0,.129));
 vec2 st=(world.xz-gridMin)/40.;
 float ridge=texture2D(pressed,st).g*(1.-smoothstep(.42,.50,max(abs(st.x-.5),abs(st.y-.5))));
 float busy=clamp(.36*(mound-1.6),0.,1.);
 d=smoothstep(.015,.87,.82*d+.045*mound);
 world.y+=high*soft*((.002*mound+.031*ridge)*(1.-busy)*(1.-d)-max(cover-.012,0.)*max(d,busy*.93));}
 worldPos=world.xyz;lane=uv;
 vec4 v=viewMatrix*world;depth=-v.z;gl_Position=projectionMatrix*v;
}`,fragmentShader:`
uniform sampler2D t;
uniform vec4 loc;

uniform sampler2D pressed;
uniform vec2 gridMin;
float wheel(vec2 xz){
 vec2 p=(xz-gridMin)/40.;
 vec2 f=abs(p-.5);
 return texture2D(pressed,clamp(p,.0,1.)).r*(1.-smoothstep(.42,.50,max(f.x,f.y)));
}
uniform float day,gold;uniform vec3 haze;uniform sampler2D sunMap;
uniform mat4 shadowMx;
uniform float detailed;
float shadow11(vec3 p){
 if(detailed<.5)return 0.;
 vec3 proj=(shadowMx*vec4(p,1.)).xyz;
 float edge=max(abs(proj.x-.5),abs(proj.y-.5));
 if(edge>.498)return 0.;
 float v=0.;
 for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
  vec4 tap=texture2D(sunMap,proj.xy+vec2(float(i),float(j))*.00079);
  v+=step(dot(tap,vec4(.00000005937,.000015199,.00389105,.99609375)),proj.z-.00059);
 }
 return v*(1.-smoothstep(.39,.496,edge))/9.;
}
uniform float braking,beam;uniform vec3 headTint, underTint;
varying vec3 worldPos;varying vec2 lane;varying float depth;
float n(vec2 p){return texture2D(t,p/512.).r-.5;}
float bell(float f){return exp(-f*f);}
void main(){
 vec2 p=worldPos.xz;
 if(depth>152.){
 gl_FragColor=vec4(haze,1.);return;}
 float macro=n(p*.36)+n(p*.74)*.53+n(p*2.7)*.34+n(p*6.4)*.23;
 float fine=n(p*25.)+n(p*57.)*.76;
 float x=lane.x+.12*macro+.075*n(p*.22);
 float s=lane.y;
 float u=abs(x);
 float e=abs(u-2.42);
 float bark=abs(e-.81);
 float seam=n(vec2(x*19.,s*.41))*.56+n(vec2(x*61.,s*.78))*.28+n(vec2(x*7.,s*.27))*.72;
 float icy=1.-smoothstep(4.0,6.1,u+macro*.52);
 float rut=bell(bark*2.2)+.55*bell(bark*7.)+.39*bell(abs(u-.79)*3.);
 float tracks=clamp(rut+.22*seam,0.,1.4);
 float edge=smoothstep(4.9,6.7,u+macro*.36);
 float snow=.828+.074*macro+.044*fine;
 float ice=.729-.141*tracks+.091*macro+.076*seam+.046*fine;
 float rail=bell((u-5.31+macro*.31)*3.)*.085;
 float rim=clamp(worldPos.y,0.,1.);
 vec3 col=vec3(.929,.97,1.01)*(mix(ice,snow,1.-icy)-rail+.055*rim);
 col-=.152*smoothstep(7.,11.,u)*(1.-rim*.66);
 col+=vec3(.102,.118,.123)*icy*smoothstep(.04,.53,macro+seam*.33)*smoothstep(1.,9.,depth);
 vec2 d=p-loc.xy;
 float lat=dot(d,vec2(loc.w,-loc.z)),lng=dot(d,loc.zw);
 if(max(abs(p.x-gridMin.x-20.),abs(p.y-gridMin.y-20.))<20.){float pressedDepth=smoothstep(.015,.87,wheel(p));
 float slope=wheel(p+vec2(.061,.053))-wheel(p-vec2(.061,.053));
 vec3 normal=cross(dFdx(worldPos),dFdy(worldPos)); normal*=inversesqrt(max(1.e-13,dot(normal,normal)));
 normal*=sign(normal.y);
 vec2 st=(p-gridMin)/40.;
 float berm=texture2D(pressed,st).g*(1.-smoothstep(.42,.5,max(abs(st.x-.5),abs(st.y-.5))));
 col+=vec3(.86,.95,1.)*(dot(normal.xz,vec2(.17,.13))+.08*berm+.066*smoothstep(.077,.16,worldPos.y)*(1.-pressedDepth)+slope*.086-pressedDepth*(.116+.032*fine));}
 vec3 eye=normalize(cameraPosition-worldPos);
 vec3 light=normalize(vec3(.48,.32,-1.));
 float shade=shadow11(worldPos);
 vec3 bankNormal=normalize(cross(dFdx(worldPos),dFdy(worldPos)));
 bankNormal*=sign(bankNormal.y);
 float relief11=dot(bankNormal,light)-light.y;
 col+=edge*(relief11*.152-.054+.036*macro+.018*fine);
 float facing=dot(eye.xz,-light.xz);
 float fres=pow(max(0.,1.-max(0.,eye.y)),4.);
 float slick=clamp(icy*(.28+tracks*.54+.24*seam),0.,1.);
 float sunpath=pow(max(0.,facing+.016*seam),25.);
 col*=mix(vec3(1.075,1.027,.968),vec3(.658,.773,.921),shade);
 col+=vec3(.123,.164,.211)*fres*slick;
 float crust36=smoothstep(.17,.61,macro+.16*seam+.09*fine);
 col+=vec3(.074,.077,.081)*crust36*icy*(1.-shade*.6);
 col+=vec3(.13,.144,.158)*slick*smoothstep(.38,.94,fres+.16*seam)*(.52+.3*macro);
 col+=vec3(1.,.724,.4)*sunpath*(.57+macro*.57)*(.1+slick*.8)*(1.-shade);
 if(detailed>.5&&depth<32.){
  vec4 flake=texture2D(t,p*.14);
  float glint=smoothstep(.785,.957,flake.g)*smoothstep(.35,.86,flake.b+eye.x*.17+eye.z*.19);
  col+=vec3(1.,.95,.81)*glint*(1.-shade)*.62;
  col+=vec3(.056,.067,.088)*(flake.a-.5)*(1.-smoothstep(3.,16.,depth));
 }
 float ao=bell(pow(abs(lat)*.846,2.))*bell(pow(abs(lng)*.396,2.));
 col*=1.-.83*ao;col*=1.-.5*bell((abs(lat)-.83)*4.3)*bell((abs(lng)-1.316)*2.8);
 col*=mix(vec3(.155,.233,.357),vec3(1.),day)+gold*vec3(.23,.05,-.045);
 if(day<.997&&max(abs(p.x),abs(p.y))<155.){
   vec2 k=clamp(floor(p/30.+.5),-3.,3.);
   vec2 pole=clamp(floor((p-vec2(10.,-10.))/120.+.5),-1.,1.)*120.+vec2(10.,-10.);
   vec2 a=p-vec2(pole.x,k.y*30.),b=p-vec2(k.x*30.+(abs(k.x)==2.?4.:0.),pole.y);
   float lum=exp(-dot(a,a)*.015)*abs(sign(k.y))+exp(-dot(b,b)*.015)*abs(sign(k.x));
   col+=vec3(.58,.368,.163)*lum*(1.-day);
 }
 float edgeGlow=exp(-3.9*pow(max(abs(lat)-.79,0.),2.)-3.1*pow(max(abs(lng)-1.96,0.),2.));
 col+=.68*sqrt(underTint)*edgeGlow;
 float tail=lng-2.;
 float shine=bell((abs(lat)-.59+.098*macro)/(.36+abs(tail)*.32))*exp(-abs(tail)*.41);
 col+=vec3(1.,-.092,-.088)*(.32+braking*.57)*shine*smoothstep(-.4,.51,tail)*(.9+.56*macro+.24*seam);
 float front=max(-lng-1.6,0.);
 col+=beam*(.305+.48*(1.-day))*sqrt(headTint)*bell((abs(lat)-.69)/(.41+front*.285))*exp(-front*(.047+.031*day))*smoothstep(.0,1.8,front);
 vec3 top11=max(col-.83,vec3(0.));
 col= min(col,vec3(.83))+top11/(1.+top11*4.85);
 gl_FragColor=vec4(mix(col,haze,1.-exp(-mix(.00009216,.00006724,day)*depth*depth)),1.);
}`});
roadMat.onBeforeRender=()=>{
 snowU.sunMap.value=sun.shadow.map?.texture||null;
 snowU.detailed.value=!economy&&sun.shadow.map?1:0
};
function townUV(m,g){
 let {h,dx,dz}=m.userData.road;let p=g.attributes.position;
 for(let i=0;i<p.count;i++){
  let x=p.getX(i)+dx,z=p.getZ(i)+dz;
  g.attributes.uv.setXY(i,clamp(h?x:z,-5,5),h?z:x)
 }
}
const townSurfaces=[];function flatSnow(x,z,w,d,y,empty=false){
 let g=new T.PlaneGeometry(w,d,empty?1:Math.ceil(w/.24),empty?1:Math.ceil(d/.24));g.rotateX(-pi/2);
 let pos=g.attributes.position;
 for(let j=0;j<pos.count;j++)g.attributes.uv.setXY(j,empty?7:w<d?pos.getX(j):pos.getZ(j),w<d?pos.getZ(j):pos.getX(j));
 let m=new T.Mesh(g,roadMat);scene.add(m);if(!empty)townSurfaces.push(m);else m.renderOrder=70;m.position.set(x,y,z)
}
flatSnow(0,0,3200,3200,-.106,true);flatSnow(0,0,354,354,-.012,true);
function road(x,z,w,d){
 let nx=Math.ceil(w/12),nz=Math.ceil(d/12);
 for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){
  const xx=x+w*((i+.5)/nx-.5),zz=z+d*((j+.5)/nz-.5);
  const g=new T.PlaneGeometry(w/nx,d/nz,10,10);g.rotateX(-pi/2);
  const m=new T.Mesh(g,roadMat);scene.add(m);m.position.set(xx,.003+roads.length*.0005,zz);
  m.userData.road={w:w/nx,d:d/nz,g,dx:xx-x,dz:zz-z,h:w<d};townUV(m,g);townSurfaces.push(m)
 }roads.push({x,z,w:w/2,d:d/2})}
for(let i of [-120,0,120]){road(i,0,16,260);road(0,i,260,16)}
road(0,0,50,45);road(120,-120,76,76);road(-120,120,56,52);road(-120,-120,48,50);road(120,120,60,55);
const loopCurve=new T.CatmullRomCurve3([[-300,-400],[-300,-438],[-283,-505],[-330,-597],[-310,-709],[-186,-768],[-116,-694],[-39,-720],[42,-804],[196,-794],[290,-704],[279,-590],[373,-491],[336,-369],[235,-316],[156,-375],[62,-280],[0,-280],[-58,-280],[-188,-261],[-279,-305],[-300,-361]].map(([x,z])=>V(x,0,z)),true);
loopCurve.arcLengthDivisions=3200;
const loopLength=loopCurve.getLength(),loop=loopCurve.getSpacedPoints(Math.ceil(loopLength/1.6));
const access=Array.from({length:101},(_,i)=>V(0,0,-122-i*1.58));
let asphaltGrid=new Map();
function projectRoad(x,z){
 let segs=asphaltGrid.get(keyAt(x,z)),best=Infinity,X,Z,Y;if(!segs)return {dist:best};
 for(let edge of segs){
 let {a,dx,dz,inv}=edge,p=clamp(((x-a.x)*dx+(z-a.z)*dz)*inv,0,1),ax=a.x+dx*p,az=a.z+dz*p,d=(ax-x)**2+(az-z)**2;
 if(d<best){X=ax;Z=az;Y=edge.yaw;best=d}}
 return {dist:Math.sqrt(best),x:X,z:Z,yaw:Y}
}
const verge=group(scene);
function curveFrame(points,i,closed){
 let a=points[i>0?i-1:closed?points.length-2:0],b=points[i<points.length-1?i+1:closed?1:i];
 let v=b.clone().sub(a).normalize();return {x:-v.z,z:v.x,yaw:Math.atan2(-v.x,-v.z)}
}
function strip(points,closed){
 const offsets=[-15,-12,-10,-8.7,-8,-7.3,-6.8,-6.36,-6,-5.7,-5.4,-5.1,-4,0,4,5.1,5.4,5.7,6,6.36,6.8,7.3,8,8.7,10,12,15];
 const data=buffer(),N=offsets.length;
 let s=0;
 for(let i=0;i<points.length;i++){
 let {x,z}=points[i],ortho=curveFrame(points,i,closed);
 if(i){
 let a=points[i-1],dx=x-a.x,dz=z-a.z;s+=Math.hypot(dx,dz);
 let edge={a,dx,dz,inv:1/(dx*dx+dz*dz),yaw:Math.atan2(-dx,-dz)};
 for(let X=Math.floor((x-21)/32);X<=Math.floor((x+21)/32);X++)for(let Z=Math.floor((z-21)/32);Z<=Math.floor((z+21)/32);Z++){
 let k=X*1000+Z;if(!asphaltGrid.has(k))asphaltGrid.set(k,[]);asphaltGrid.get(k).push(edge)}
 }
 for(let j=0;j<N;j++){
 let q=offsets[j],t=Math.abs(q),r=Math.sign(q);
 let amount=closed?(q>0&&z>-305?clamp((Math.abs(x)-8)/7,0,1):1):clamp((-z-129)/10,0,1)*clamp((z+280)/11,0,1);
 let bank=clamp((t-5.3)/1.98,0,1)*clamp((14-t)/6,0,1)*amount;
 let slope=.9+.24*Math.sin(.28*s+2*r)+.154*Math.sin(.74*s*r+2.2)+.146*Math.cos(1.34*t+s*.185)+rand()*.062;
 bank=bank*bank*(3-2*bank);let h=bank*1.25*slope-(t>13?.13:0)+(closed?.001:-.003);
 let off=q+bank*(.43*Math.sin(.42*s+r)+rand()*.19);
 data.p.push(x+ortho.x*off,h,z+ortho.z*off);data.uv.push(q,s);
 if(i&&j){let k=i*N+j;data.idx.push(k-N-1,k-N,k,k,k-1,k-N-1)}
 }}
 tiledRoad(data,N,roadMat)
}
strip(loop,true);strip(access,false);
function plant(x,z,h,i){
 if(projectRoad(x,z).dist<8.95||Math.max(Math.abs(x),Math.abs(z))<180)return;
 pine(x,z,h,i,false)
}
for(let s of [-1,1])for(let i=0;i<630;i++){
 let n=s*(182+rand()*74),f=rand()*385-192;plant(n,f,7+rand()*14);plant(f,n,7+rand()*14)
}
for(let pts of [loop,access]){
 for(let side of [-1,1])for(let j=0;j<10;j++){
 for(let i=Math.floor(rand()*3);i<pts.length-1;i+=2+Math.floor(rand()*4)){
 let a=pts[i],n=curveFrame(pts,i,pts===loop),offset=side*(10.25+j*5.7+rand()*4);
 let t=Math.floor(rand()*8);if(j===0&&i%7<3)t=6+i%2;
 plant(a.x+n.x*offset,a.z+n.z*offset,10+rand()*14,t);
 if(!j&&rand()>.42)plant(a.x+n.x*offset*.96+rand()*3,a.z+n.z*offset*.96+rand()*3,2.1+rand()*6.2,Math.floor(rand()*5))
 }}}
function warning(root,turn){
 box(root,0x62676e,0,1.42,0,.057,2.84,.057);
 const plate=tex(256,256,(c,w,h)=>{
 c.lineJoin='round';c.beginPath();c.moveTo(128,18);c.lineTo(244,222);c.lineTo(12,222);c.closePath();c.fillStyle='#fffcf2';c.fill();
 for(let [w,col] of [[22,'#fff'],[16,'#bd2c24']]){c.lineWidth=w;c.strokeStyle=col;c.stroke()}
 if(turn<0){c.translate(256,0);c.scale(-1,1)}
 c.lineWidth=19;c.strokeStyle='#1b1b1e';c.beginPath();c.moveTo(98,194);c.lineTo(98,158);c.quadraticCurveTo(98,114,148,114);c.stroke();
 c.fillStyle=c.strokeStyle;c.beginPath();c.moveTo(171,114);c.lineTo(137,86);c.lineTo(137,142);c.fill()
 });
 shape(root,new T.PlaneGeometry(1.17,1.17),new T.MeshBasicMaterial({map:plate,alphaTest:.55,side:T.DoubleSide}),0,2.72,.05,1,1,1)
}
for(let [i,d] of [[14,1],[57,-1],[112,1],[276,-1],[464,1],[720,1],[915,-1]]){
 let p=loop[i],n=curveFrame(loop,i,true),g=group(verge,p.x+n.x*6.79,0,p.z+n.z*6.79);g.rotation.y=n.yaw-.22;warning(g,d)
}
const cableMat=new T.LineBasicMaterial({color:0x272731,transparent:true,opacity:.8});
let sections=[];
for(let pts of [loop,access]){
 let poles=[],side=pts===loop?1:-1;
 for(let i=pts===loop?23:14;i<pts.length;i+=23){
 let p=pts[i],n=curveFrame(pts,i,pts===loop),x=p.x+n.x*side*8.15,z=p.z+n.z*side*8.15;if(projectRoad(x,z).dist<7.7)continue;
 let g=group(verge,x,0,z);g.rotation.y=n.yaw;
 box(g,0x47454a,0,4.52,0,.2,9.04,.2);box(g,0x38323a,0,8.54,0,3.54,.15,.13);box(g,snow,0,8.637,0,3.5,.052,.13);
 let row=[];for(let t of [-1.52,-.65,.65,1.52]){
 tube(g,0x1d2129,t,8.72,0,.077,.27);tube(g,snow,t,8.86,0,.085,.043);row.push(V(x+n.x*t,8.81,z+n.z*t))}
 poles.push(row)
 }
 if(pts===loop)poles.push(poles[0]);
 for(let i=1;i<poles.length;i++)for(let j=0;j<4;j++)for(let step=0;step<7;step++)for(let h=step;h<=step+1;h++){
 let u=h/7,v=poles[i-1][j].clone().lerp(poles[i][j],u);v.y-=4*u*(1-u)*.92;sections.push(v)
 }
 for(let i=3;i<pts.length-1;i+=15)for(let k of [-1,1]){
 let a=pts[i],n=curveFrame(pts,i,pts===loop),x=a.x+n.x*6.08*k,z=a.z+n.z*6.08*k;if(projectRoad(x,z).dist<5.9)continue;
 let g=group(verge,x,0,z);g.rotation.y=n.yaw;
 box(g,0xdedede,0,.58,0,.106,1.15,.095);box(g,0x1a232a,0,1.02,0,.111,.197,.101);box(g,k>0?red:cream,0,1.017,.055,.07,.092,.008)
 }}
scene.add(new T.LineSegments(new T.BufferGeometry().setFromPoints(sections),cableMat));bake(verge);
function lamp(x,z){box(world,0x415067,x,3.8,z,.16,7.6,.16);box(world,black,x,7.6,z,.74,.16,.74);box(world,cream,x,7.35,z,.49,.42,.49);bulbs12.push(glow(world,x,7.1,z,4,0xffb05e));solid(x,z,.3,.3)}
// Berezovka • dimensions in metres. Bake static trim, batch repeated facade panels.
const stores10=[];
const shopGlass36=new T.MeshBasicMaterial({transparent:true,opacity:.43,depthWrite:false,side:T.DoubleSide,map:tex(512,256,(c,w,h)=>{
 let g=c.createLinearGradient(0,0,0,h);g.addColorStop(0,'#aecbd7');g.addColorStop(.4,'#486083');g.addColorStop(1,'#243047');c.fillStyle=g;c.fillRect(0,0,w,h);
 for(let i=0;i<4;i++){c.fillStyle='#cedfee47';c.beginPath();let x=74+i*156;c.moveTo(x,0);c.lineTo(x+36,0);c.lineTo(x-71,h);c.lineTo(x-113,h);c.fill()}
 c.fillStyle='#ffecc5';c.fillRect(0,164,w,3);c.fillRect(0,171,w,1);
 for(let k=0;k<1100;k++){let x=k*211%512,y=(k*k*13%81)*.61;c.fillStyle='#d5efff65';c.fillRect(x,h-y,2,2)}
})});
const shelf36=new T.MeshBasicMaterial({map:tex(768,384,(c,w,h)=>{
 c.fillStyle='#513329';c.fillRect(0,0,w,h);
 const hues=['#dc5233','#ffe8aa','#63948c','#e29c3e','#724934','#ede5cd','#bf3739'];
 for(let j=0;j<4;j++){
  const y=95*j;
  const g=c.createLinearGradient(0,y,0,y+89);g.addColorStop(0,'#40281c');g.addColorStop(1,'#b67a49');c.fillStyle=g;c.fillRect(0,y,w,89);
  for(let i=0;i<24;i++){let x=i*32,H=43+Math.floor((i/3+j*2)%4)*8;
   c.fillStyle=hues[(Math.floor(i/3)+j*3)%7];c.fillRect(x+2,y+86-H,27,H);c.fillRect(x+8,y+80-H,15,6);
   c.fillStyle='#fff7e2bb';c.fillRect(x+4,y+59,23,10);c.fillRect(x+4,y+86-H,2,H-3);
   c.fillStyle='#43291c61';c.fillRect(x+22,y+86-H,7,H);c.fillRect(x+8,y+63,13,3);
  }
  c.fillStyle='#ecd2ab';c.fillRect(0,y+86,w,6);for(let i=0;i<8;i++){c.fillStyle='#fff7dc';c.fillRect(i*96+37,y+84,23,9)}
 }
})});
const bread36=new T.MeshBasicMaterial({map:tex(768,384,(c,w,h)=>{
 c.fillStyle='#522d20';c.fillRect(0,0,w,h);
 for(let row=0;row<3;row++){
  const y=row*128,g=c.createLinearGradient(0,y,0,y+128);g.addColorStop(0,'#5e2c16');g.addColorStop(.8,'#de9149');c.fillStyle=g;c.fillRect(0,y,w,116);
  for(let j=0;j<7;j++){
   c.save();c.translate(55+110*j,y+77);c.rotate(.14*Math.sin(j*13+row*3));c.scale(.93+.055*Math.sin(j),.93+.069*Math.cos(j*2));
   const b=c.createLinearGradient(0,-38,0,38);b.addColorStop(0,'#fff1b7');b.addColorStop(.37,'#e49337');b.addColorStop(1,'#812f13');
   c.fillStyle=b;
   if(row===1){
    for(let n=-1;n<=1;n++){c.beginPath();c.arc(n*29,1,23,0,pi*2);c.fill();c.strokeStyle='#ad5728';c.lineWidth=3;c.stroke();c.beginPath();c.arc(n*29,1,12,0,pi*1.6);c.stroke()}
   }else{c.beginPath();c.ellipse(0,0,51,26+7*row,0,0,Math.PI*2);c.fill()}
   c.strokeStyle='#ffdc87';c.lineWidth=6;
   if(row!==1)for(let k=-1;k<=1;k++){c.beginPath();c.moveTo(k*22-6,5);c.lineTo(k*22+7,-20);c.stroke()}c.restore()
  }
  c.fillStyle='#ffcf79';c.fillRect(0,y+115,w,5);
  for(let k=0;k<4;k++){c.fillStyle='#fff9e0';c.fillRect(81+k*193,y+109,41,17);c.fillStyle='#4b2720';c.font='bold 14px Arial';c.fillText((35+k*10+row*5)+' ₽',86+k*193,y+122)}
 }
})});
const shopGlow36=new T.MeshBasicMaterial({map:glowTex,color:0xffa550,transparent:true,blending:T.AdditiveBlending,opacity:.36,depthWrite:false});
const retailMats36=new Map();
function retail36(c){
 if(c.isMaterial)return c;
 if(!retailMats36.has(c))retailMats36.set(c,new T.MeshLambertMaterial({color:c,emissive:new T.Color(c).multiply(new T.Color(0xffc186)).multiplyScalar(.52)}));
 return retailMats36.get(c)
}
function lightPool36(x,z,w,d){
 let a=new T.Object3D();a.rotation.x=-pi/2;a.position.set(x,.083,z);a.scale.set(w,d,1);a.updateMatrix();
 if(!wallBatch.has(shopGlow36))wallBatch.set(shopGlow36,[]);wallBatch.get(shopGlow36).push(a.matrix)
}
function store10(x,z,w,d,h,side,name,col,accent){
 const front=z+side*d/2,Z=q=>front+side*q,ang=side>0?0:pi,wood=0xb0784c,iron=0x293848;
 function block(c,X,Y,q,W,H,D,hit=false){box(world,q<-.23&&Y<3.6?retail36(c):c,x+X,Y,Z(q),W,H,D);if(hit)solid(x+X,Z(q),W,D)}
 block(0xbab5a5,0,.135,-d/2,w,.26,d);
 block(0xece3cf,0,3.54,-d/2,w,.16,d);
 block(col,0,1.88,-d+.12,w,3.76,.24,true);
 for(let s of [-1,1]){
  block(col,s*(w/2-.12),1.87,-d/2,.24,3.74,d,true);
  const cx=s*(w/4+.48),span=w/2-.96;
  solid(x+cx,Z(-.105),span,.21);
  block(iron,cx,.27,-.105,span,.54,.24);
  block(iron,cx,2.745,-.105,span,.32,.24);
  block(iron,s*(w/2-.106),1.58,0,.235,2.51,.27);
  block(metal,cx,.555,.025,span,.088,.32);
  block(snow,cx,.62,.122,span,.055,.16);
  block(cream,cx,2.614,.04,span-.13,.042,.063);
  block(iron,cx,2.14,.042,span,.065,.105);
  facade08(x+cx,1.58,Z(.018),span-.1,2.09,ang,shopGlass36);
  for(let j=0;j<2;j++){
   const sx=cx+s*(j?1:-1)*span*.229;
   facade08(x+sx,1.34,Z(-1.27),span*.43,1.67,ang,name==='ПЕКАРНЯ'?bread36:shelf36);
   block(wood,sx,.433,-1.47,span*.44,.34,.51);
   block(iron,sx,2.21,-1.45,span*.44,.091,.5);
   block(cream,sx,2.164,-1.25,span*.42,.023,.052);
   for(const a of [-1,1])block(iron,sx+a*span*.217,1.36,-1.29,.061,1.81,.1);
   solid(x+sx,Z(-1.47),span*.44,.51)
  }
  for(let l=0;l<4;l++){
   let bx=s*(1.72+(span-1.35)*l/3);
   block(black,bx,2.995,1.44,.115,.15,.111);block(cream,bx,2.868,1.44,.083,.108,.086)
  }
  lightPool36(x+cx,Z(1.43),span*1.85,8.5);
  facade08(x+cx,1.76,Z(.141),span*1.13,3.8,ang,shopGlow36);
  for(let j=1.2;j<w/2;j+=1.75)block(iron,j*s,1.54,.065,.09,2.22,.11);
  block(accent,s*.96,1.49,0,.13,2.98,.28);
  block(wood,s*(w/2-.45),1.1,-d/2,.51,1.85,d-2,true);
  block(0xffedcc,s*2.7,3.41,-d/2,.28,.075,d-2);
  for(let j=2.3;j<w/2-1.6;j+=3.8){
   block(iron,s*j,1.04,-3.6,.97,1.59,3.3,true);
   const stock=name==='ПЕКАРНЯ'&&s===1?bread36:shelf36;
   for(let k of [-1,1])facade08(x+s*j+k*.535,1.35,Z(-3.59),3.29,1.23,k*pi/2,stock);
   for(let l=0;l<3;l++){
    block(wood,s*j,.73+l*.43,-3.6,1.12,.07,3.35);
    for(let k=0;k<8;k++)block([accent,0xdfc280,0xe3e6dc,0x547b87][(k+l)%4],s*j,.932+l*.43,-2.26-k*.38,1.018,.32,.326)
   }
  }
  block(iron,s*2,3.405,-d*.5,.34,.075,d*.57);
  block(windowLit08,s*2,3.357,-d*.5,.276,.022,d*.54)
 }
 block(retail36(accent),0,3.36,.015,w,.98,.44);
 block(cream,0,3.815,.26,w-.25,.024,.041);
 block(iron,0,3.858,.25,w+.14,.051,.23);
 for(let s of [-1,1])for(let i=0;i<5;i++)block(cream,s*(w*.5-.45-i*.162),3.409,.255,.049,.52,.034);
 lightPool36(x,Z(.5),5.2,6.6);
 block(iron,0,2.855,.64,w+.36,.13,1.52);
 block(snow,0,2.976,.64,w+.41,.133,1.56);
 if(h>4){
  box(world,col,x,(h+3.68)/2,z,w,h-3.68,d);
  facade08(x,(h+4)/2,Z(.03),w,h-4,ang,cladding08(7,h/4-1,col,false,false))
 }
 box(world,iron,x,h,z,w+.45,.26,d+.46);box(world,snow,x,h+.19,z,w+.5,.18,d+.5);
 const bg='#'+accent.toString(16).padStart(6,'0');
 sign(world,name,x,3.46,Z(.252),Math.max(4.5,name.length*.69),.76,bg,'#fff5db',ang);
 block(wood,0,.74,-5.7,3.09,1,.85,true);block(iron,0,1.27,-5.7,3.2,.073,.95);
 block(iron,-side*.82,1.527,-5.7,.54,.408,.16);block(0xd0995e,.59*side,1.501,-5.7,.64,.38,.48);block(0xedd3a2,.59*side,1.698,-5.7,.094,.015,.48);
 block(0x293345,0,1.3,-d+.14,w-.5,2.25,.04);
 for(let a of [-1,1]){
  facade08(x+a*4.8,1.49,Z(-d+.18),4.8,1.93,ang,shelf36);
  block(black,a*2.35,3.142,-d+1.12,.025,.635,.025);
  block(iron,a*2.35,2.83,-d+1.12,.59,.14,.56);
  block(cream,a*2.35,2.748,-d+1.12,.54,.028,.53);
  for(let k=0;k<8;k++)block(wood,a*(2.03+k*.178),1.322,-5.24,.082,.752,.104)
 }
 for(let k=1;k<7;k++)block(iron,0,3.407,-k*1.08,w-.55,.036,.031);
 block(cream,0,1.217,-5.247,3,.029,.012);
 block(wood,0,1.825,-d+.285,3.54,.07,.37);
 for(let k=-5;k<=5;k++){
  block([0x55798d,0xe3aa52,accent,0xe6dbbb][(k+5)%4],k*.29,2.005,-d+.32,.225,.29,.198);
  block(0xf7e5cd,k*.29,2.024,-d+.427,.151,.093,.017)
 }
 block(0x435268,-side*.82,1.555,-5.606,.5,.303,.036);
 sign(world,'КАССА   01',x-side*.82,1.55,Z(-5.583),.421,.11,'#172634','#99efca',ang);
 block(iron,-side*.305,1.35,-5.54,.204,.082,.256);
 for(let k=-1;k<=1;k++)for(let j=0;j<3;j++)block(j===2?accent:0xb8bec3,side*(-.304+k*.051),1.396,-5.607+.056*j,.037,.013,.04);
 block(0xffefd7,.59*side,1.52,-5.453,.281,.154,.018);
 for(let j=0;j<8;j++)block(iron,side*(.483+j*.028),1.531,-5.441,j%2?.008:.017,.083,.01);
 sign(world,'ВЫДАЧА',x,2.63,Z(-d+.27),3.12,.66,bg,'#fff5db',ang);
 sign(world,'КУРЬЕР  /  J',x,.849,Z(-5.256),1.95,.36,'#223142','#ffd991',ang);
 for(let j=-4;j<=4;j++)block(0x8c867e,j*1.6,.268,-d/2,.015,.006,d);
 for(let j=1;j<d;j++)block(0x8c867e,0,.268,-j,w,.006,.018);
 const door=group(scene,x-.89,0,front);
 for(let a of [.07,1.71])box(door,iron,a,1.49,0,.14,2.77,.089);
 box(door,iron,.89,.394,0,1.78,.53,.089);box(door,iron,.89,2.756,0,1.78,.232,.089);
 box(door,iron,.89,.99,0,1.78,.099,.085);
 shape(door,pane08,shopGlass36,.89,1.65,0,1.53,2.03,1);
 for(let s of [-1,1]){

  box(door,metal,1.574,1.38,.105*s,.047,.51,.06);
  for(let y of [1.16,1.6])box(door,metal,1.574,y,.071*s,.05,.05,.087)
 }
 sign(door,'ОТКРЫТО',.89,1.79,side*.063,.91,.233,bg,'#fff5db',ang);
 const doorFrame36=new T.Group();
 for(const child of [...door.children])if(!child.material.map)doorFrame36.add(child);
 bake(doorFrame36);
 for(const child of [...doorFrame36.children])door.add(child);
 stores10.push({x,z,side,front,w,d,name,door,open:false,t:0})
}
function closeDoor10(){return stores10.find(b=>Math.abs(walk.x-b.x)<1.53&&Math.abs(walk.z-b.front)<2.33)}
function indoors10(){return walking&&stores10.find(b=>Math.abs(walk.x-b.x)<b.w/2&&Math.abs(walk.z-b.z)<b.d/2)}
function hitsDoor10(x,z,r){
 return stores10.some(b=>{
 if(Math.abs(x-b.x)>2+r||Math.abs(z-b.front)>2+r)return false;
 const a=b.door.rotation.y,c=Math.cos(a),s=Math.sin(a),dx=x-b.x+.89,dz=z-b.front;
 return Math.abs(dx*c-dz*s-.89)<.89+r&&Math.abs(dx*s+dz*c)<r+.06
 })
}
function doorTick10(dt){
 for(const obj of signs36){
  const pos=obj.position;
  obj.visible=(pos.x-cam.position.x)**2+(pos.z-cam.position.z)**2<obj.userData.distance36
 }
 for(let b of stores10){
  b.door.visible=Math.hypot(cam.position.x-b.x,cam.position.z-b.front)<86;
  const t=clamp(b.t+(b.open?1:-1)*dt*2.1,0,1);
  if(t===b.t)continue;
  const old=b.door.rotation.y;b.door.rotation.y=b.side*1.57*t*t*(3-2*t);
  if(walking&&hitsDoor10(walk.x,walk.z,.249)){b.door.rotation.y=old;b.open=!b.open;notice('Отойди на шаг от двери')}else b.t=t
 }
}

const buildings08=[],yards08=[],shopfronts08=[],wallMaps=new Map(),wallBatch=new Map();
const homes=[0xc9a48d,0xc0c1b6,0x9caebd,0xcbb792,0x94aea5];
const contact08=new T.MeshBasicMaterial({map:glowTex,color:0x142039,opacity:.59,transparent:true,depthWrite:false});
const shade08=[];
function soft08(x,z,w,d){
 let a=new T.Object3D();a.rotation.x=-Math.PI*.5;a.position.set(x,.004,z);a.scale.set(w,d,1);a.updateMatrix();shade08.push(a.matrix)
}
const pane08=new T.PlaneGeometry(1,1);
function facade08(x,y,z,w,h,ang,m){
 if(!wallBatch.has(m))wallBatch.set(m,[]);
 const a=new T.Object3D();a.position.set(x,y,z);a.rotation.y=ang;a.scale.set(w,h,1);a.updateMatrix();
 wallBatch.get(m).push(a.matrix)
}
function cladding08(cols,levels,paint,cabin,shop){
 const key=[cols,levels,paint,cabin,shop].join('/');
 if(wallMaps.has(key))return wallMaps.get(key);
 const W=cols*144,H=levels*144;
 let r=cols*31+levels*213+paint;
 const next=()=>((r=Math.imul(r,1664525)+1013904223>>>0)/4294967296);
 const map=tex(W,H,(c,w,h)=>{
 const fill=(color,x,y,a,b)=>{c.fillStyle=color;c.fillRect(x,y,a,b)};
 const tone='#'+paint.toString(16).padStart(6,'0');
 fill(tone,0,0,w,h);
 if(cabin){
  for(let y=0;y<h;y+=9){fill('#131a2449',0,y,w,1.8);fill('#ffedd938',0,y+2,w,1)}
 }else if(paint===homes[0]||paint===homes[3]){
  for(let j=0;j<h/5;j++){fill('#efe1d455',0,j*5,w,1);
   for(let i=0;i<w;i+=13){let x=i+(j%2)*6;fill('#eddbce55',x,j*5,1,5);if(next()<.34)fill('#5729231a',x+1,j*5+1,12,4)}}
 }else for(let i=0;i<cols;i++)for(let j=0;j<levels;j++){
  fill('#343b464d',144*i,144*j,2,144);fill('#fffeed75',144*i+2,144*j,1,144);
  fill('#282e3940',144*i,144*j,144,2);fill('#ffffff1e',144*i,144*j,144,3+next()*4)
 }
 for(let i=0;i<w*h/31;i++)fill(next()>.5?'#20233015':'#fff9ed22',next()*w,next()*h,next()*3,next()*3);
 for(let j=0;j<levels;j++)for(let i=0;i<cols;i++){
  const retail=shop&&j===levels-1;
  if(i===Math.floor(cols/2)&&j===levels-1&&!retail)continue;
  const X=i*144+(retail?7:35),Y=j*144+(retail?42:36),A=retail?130:74,B=retail?89:68;
  fill('#161f3054',X-5,Y-4,A+10,B+12);fill('#333a43',X-3,Y-3,A+6,B+6);
  fill(retail?'#364759':'#e0e0d9',X,Y,A,B);
  const lit=retail||next()<.36;
  const grad=c.createLinearGradient(0,Y,0,Y+B);
  grad.addColorStop(0,lit?'#fff5cd':'#7491ad');grad.addColorStop(1,lit?'#d38b55':'#233141');
  fill(grad,X+4,Y+4,A-8,B-8);
  const over=c.createLinearGradient(0,Y-9,0,Y+B+17);
  over.addColorStop(0,'#10213300');over.addColorStop(.82,'#11243800');over.addColorStop(.91,'#15253858');over.addColorStop(1,'#0c172300');fill(over,X-7,Y-9,A+14,B+26);
  if(lit&&!retail){
   const variant=(i*17+j*31+paint)%5;
   if(variant<3){
    fill('#472b2177',X+9,Y+41,A-18,20);fill('#ffedbf88',X+12,Y+43,14,9);
    fill('#4b3225a6',X+22,Y+18,2,11);fill('#fff6d5',X+16,Y+28,15,4)
   }
   if(variant===4)for(let l=0;l<10;l++)fill('#51392c61',X+4,Y+6+l*5,A-8,2);
  }
  if(retail){
   for(let row=0;row<3;row++){
    const b=Y+42+row*18;
    fill('#453e37',X+8,b,A-16,3);
    for(let p=10;p<A-15;p+=9){let s=6+next()*9;fill(['#c45137','#b9934e','#477787','#f5e1b4','#48644e'][Math.floor(next()*5)],X+p,b-s,7,s)}
   }
   fill('#7ba0be41',X+4,Y+4,A-8,B-8);
  }else{
   if(next()<.8)for(let k=0;k<7;k++){
    const col=lit?'#994b343e':'#c3d6e53f';fill(col,X+4+k*2,Y+4,1.6,B-8);fill(col,X+A-5-k*2,Y+4,1.6,B-8)
   }
   if(next()<.45){fill('#34455280',X+5,Y+5,A-10,15+next()*29)}
  }
  fill(retail?'#2c4151':'#dedfd9',X+A*.57,Y,3.8,B);
  fill(retail?'#2c4151':'#dedfd9',X,Y+16,A,3.5);
  fill('#14182344',X+4,Y+4,A-8,4);fill('#ebf4ff',X-5,Y+B,A+10,4);
 }
 const fade36=c.createLinearGradient(0,0,0,h);fade36.addColorStop(0,'#19212f86');fade36.addColorStop(.07,'#39495d00');fade36.addColorStop(.78,'#24354500');fade36.addColorStop(1,'#171c2254');fill(fade36,0,0,w,h);
 fill('#20273753',0,0,w,5);fill('#222d3a26',0,h-8,w,8)
 });
 map.anisotropy=4;
 const m=new T.MeshBasicMaterial({map,color:0xe1e6f4});m.onBeforeCompile=shader=>{
 shader.uniforms.day12=day12;
 shader.fragmentShader='uniform float day12;\n'+shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
 vec2 pane=fract(vMapUv*vec2(${cols}.0,${levels}.0));
 float win=step(.251,pane.x)*step(pane.x,.749)*step(.29,pane.y)*step(pane.y,.748);
 float light=win*smoothstep(.14,.28,diffuseColor.r-diffuseColor.b);
 diffuseColor.rgb*=mix(vec3(.034,.061,.118),vec3(1.),day12);
 diffuseColor.rgb+=vec3(1.12,.62,.24)*clamp(diffuseColor.r*25.,.19,1.)*(1.-day12)*light;
 `)
 };m.customProgramCacheKey=()=>cols+'-'+levels;wallMaps.set(key,m);return m
}
const shopColors=[0x9f4335,0x176659,0x254972,0xbb5c2a,0x543a61,0x31535a];
function building(x,z,w,d,n,col,store='',face=1,cabin=false){
 const step=store?4:3.3,h=n*step,roof=0x465668,stone=0x677583;
 const accent=store?shopColors[shopfronts08.length%6]:[0x476073,0x824e42,0x31615b][buildings08.length%3];
 buildings08.push({x,z,w,d,n,h,store});if(store)shopfronts08.push(store);
 if(store)return store10(x,z,w,d,h,face,store,col,accent);
 solid(x,z,w,d);
 soft08(x,z,w*1.72,d*2.35);
 for(let v of [-1,1]){
  const X=x+v*w*.33;
  pile08(X,z+d*.5+.26,w*.128,.75,.32);
  pile08(X,z-d*.5-.26,w*.128,.75,.32)
 }
 box(world,col,x,h/2,z,w,h,d);
 box(world,stone,x,.24,z,w+.14,.7,d+.14);
 box(world,roof,x,h+.035,z,w+.44,.2,d+.44);
 box(world,snow,x,h+.23,z,w+.53,.24,d+.53);
 if(cabin){
  const pitch=Math.atan(3.2/d);
  for(let s of [-1,1]){
   const zz=z+s*d*.25;
   for(let [m,Y,l] of [[roof,h+.85,.26],[snow,h+1.07,.2]])box(world,m,x,Y,zz,w+.84,l,(d/2+.5)/Math.cos(pitch)).rotation.x=s*pitch;
   if(s===1)box(world,col,x,h+.43,z,w,.53,d*.66)
  }
  box(world,col,x,h+.92,z,w,.5,d*.37);
  box(world,roof,x,h+1.34,z,w,.38,d*.18)
 }
 box(world,stone,x+w*.29,h+(cabin?1.52:.69),z-.55,.74,cabin?2.54:1.04,.81);
 box(world,snow,x+w*.29,h+(cabin?2.8:1.24),z-.55,.9,.13,.98);
 for(let side of [-1,1]){
  const cols=Math.max(3,2*Math.floor(w/6)+1),front=z+side*d*.5,ang=side>0?0:pi,retail=!!store&&side===face;
  facade08(x,h/2+.18,front+side*.022,w,h-.36,ang,cladding08(cols,n,col,cabin,retail));
  facade08(x+side*(w*.5+.022),h/2+.18,z,d,h-.36,side*pi/2,cladding08(Math.max(2,Math.round(d/3.5)),n,col,cabin,false));
  const level36=(h-.36)/n;
  for(let f=0;f<n;f++)for(let j=0;j<cols;j++){
   if(!f&&j===(cols>>1))continue;
   const wx=x+(j+.5-cols/2)*w/cols,y=.36+(f+.28)*level36,ww=w/cols*.578;
   box(world,stone,wx,y,front+side*.104,ww,.093,.259);
   box(world,snow,wx,y+.063,front+side*.14,ww+.033,.055,.225);
   if(cabin){
    for(let k of [-1,1])box(world,accent,wx+k*ww*.553,y+.79,front+side*.095,.187,1.66,.141);
    box(world,cream,wx,y+1.63,front+side*.112,ww+.28,.08,.134)
   }
  }
  if(!cabin){
   for(let k of [-1,1]){
    box(world,metal,x+k*(w/2-.48),h*.5,front+side*.109,.105,h,.124);
    for(let j=1;j<n;j++)box(world,roof,x+k*(w/2-.48),j*step,front+side*.115,.15,.092,.159)
   }
   for(let j=0;j<2;j++)box(world,stone,x+(j?1:-1)*1.01,1.54,front+side*.19,.22,2.52,.46)
  }
  lightPool36(x,front+side*1.35,5,5);
  box(world,roof,x+side*(w*.5-.24),h*.5,front+side*.126,.116,h,.128);
  const Z=q=>front+side*q;
  for(let j=0;j<3;j++)box(world,stone,x,.09+j*.12,Z(.83-j*.18),2.68-j*.14,.16,1.53-j*.36);
  box(world,accent,x,1.5,Z(.125),1.74,2.38,.22);
  box(world,black,x,1.48,Z(.26),1.48,2.23,.09);
  for(let k of [-1,1]){
   box(world,retail?windowLit08:0x496074,x+k*.353,1.75,Z(.32),.59,1.45,.046);
   box(world,metal,x+k*.102,1.39,Z(.37),.042,.4,.055)
  }
  box(world,roof,x,2.77,Z(.61),retail?w+.2:2.99,.16,1.43);
  box(world,snow,x,2.913,Z(.61),retail?w+.26:3.04,.15,1.48);
  box(world,cream,x,2.654,Z(.65),1,.045,.22);
  for(let k of [-1,1]){
   const X=x+k*1.19;
   box(world,metal,X,.856,Z(.8),.048,.78,.048);
   box(world,metal,X,.662,Z(1.405),.048,.81,.048);
   box(world,roof,X,1.14,Z(.93),.073,.068,1.06).rotation.x=.32*side
  }
  facade08(x,2.17,Z(.41),3.6,2.34,ang,shopGlow36);
  if(retail){
   sign(world,store,x,3.444,Z(.19),Math.min(w-.9,Math.max(4.2,store.length*.716)),.878,'#'+accent.toString(16).padStart(6,'0'),'#fff2d6',ang);
   box(world,accent,x,3.44,Z(.084),w+.08,1.02,.16);
   box(world,accent,x,2.72,Z(1.33),w+.22,.24,.1);
   for(let k of [-1,1])box(world,accent,x+k*(w*.5-.13),1.5,Z(.19),.29,3,.32)
  }else if(n>=3){
   sign(world,String(buildings08.length),x-side*1.42,2.2,Z(.102),.62,.39,'#204764','#f1f3ea',ang);
   for(let k of [-1,1])for(let f=1;f<n;f++){
    const bx=x+k*Math.max(1,Math.floor(cols/3))*w/cols,y=f*step+.35;
    box(world,stone,bx,y,Z(.58),2.72,.17,1.2);
    box(world,accent,bx,y+.525,Z(1.12),2.67,.9,.088);
    for(let b of [-1,1])box(world,accent,bx+b*1.286,y+.53,Z(.61),.106,.93,1.09);
    box(world,snow,bx,y+1.02,Z(1.12),2.76,.11,.21);
    for(let r=-2;r<=2;r++)box(world,metal,bx+r*.5,y+.52,Z(1.182),.032,.83,.035)
   }
  }
 }
}
const windowLit08=lit(0xffdf98),driftGeo08=new T.SphereGeometry(1,12,7);
function pile08(x,z,w,d,h){
 shape(world,driftGeo08,0xd3dfed,x,-.03,z,w,h,d);
 for(let k of [-1,1])shape(world,driftGeo08,snow,x+w*.58*k,-.05,z+d*.24*k,w*.63,h*(.58+rand()*.28),d*.9)
}
function bench08(x,z,s){
 solid(x,z,2.35,.61);
 soft08(x,z,4.9,1.98);pile08(x,z+s*.48,1.36,.42,.29);
 for(let k of [-1,1])box(world,0x394551,x+k*.87,.32,z,.11,.64,.5);
 for(let j=0;j<3;j++)box(world,0x926547,x,.565,z+(j-1)*.177,2.34,.075,.153);
 for(let j=0;j<2;j++)box(world,0x87563a,x,.817+.197*j,z+s*.257,2.35,.164,.08);
 box(world,snow,x,1.136,z+s*.257,2.38,.084,.12);box(world,snow,x,.64,z,2.37,.078,.54)
}
function yard08(x,z,id){
 yards08.push({x,z});
 // Two open through lanes, connected around a pedestrian island.
 for(let s of [-1,1]){
  road(x,z+s*17.6,107,7.6);road(x+s*21,z,7,36);
  bench08(x-9,z+s*8.6,s);bench08(x+8,z+s*8.6,s);
  for(let k of [-1,1]){
   const X=x+k*14,Z=z+s*9.4;
   soft08(X,Z,10,9);
   pine(X,Z,8+rand()*5);pine(X+k*2,Z-s*3.4,6);
   pile08(X,Z,2.5,1.6,.59);
   lamp(x+k*16,z+s*12);
   pile08(x+k*10,z+s*12.6,5.3,.96,.53);
   pile08(x+k*28,z+s*12.9,3.7,1,.6)
  }
 }
 for(let a of [-1,1]){
  for(let b of [-1,1]){
   pile08(x+a*11.4,z+b*5.4,1.9,.95,.46);
   pile08(x+a*4.6,z+b*11.7,1.61,.71,.35);
   pile08(x+a*30,z+b*22.65,4.95,1.15,.84);
   pile08(x+a*10.4,z+b*22.9,5.74,1.23,.65)
  }
  for(let i=0;i<5;i++){
   const X=x+a*16.36,Z=z-4.9+i*2.5;
   pile08(X,Z,.61,1.28,.31+rand()*.28)
  }
 }
 if(id%2===0){
  soft08(x,z,28,18);
  // Fenced rink with an entry at each end.
  box(world,0xb3cad7,x,.03,z,19,.14,11);
  for(let s of [-1,1]){
   box(world,0xe3e6e9,x,.56,z+s*5.5,19,1.06,.14);solid(x,z+s*5.5,19,.14);
   box(world,0x9f3934,x,1.116,z+s*5.5,19.1,.105,.17);
   box(world,0x245592,x,.24,z+s*5.5,19.1,.24,.17);
   for(let k of [-1,1]){
    box(world,0xe3e6e9,x+s*9.5,.57,z+k*3.4,.15,1.04,4.23);solid(x+s*9.5,z+k*3.4,.15,4.23);
    box(world,0x9f3934,x+s*9.5,1.11,z+k*3.4,.18,.1,4.23);
    box(world,0xbc4432,x+s*7, .69,z+k*.95,.075,1.21,.075)
   }
   box(world,0xbc4432,x+s*7,1.29,z,.078,.076,1.97);solid(x+s*7,z,.14,1.95)
  }
  box(world,0xac5e60,x,.109,z,.1,.01,10.96)
 }else{
  const c=0xb44a35,st=0x385c72;
  soft08(x-4,z,10,6);soft08(x+3,z+1,4,8);
  pile08(x+3,z+3.68,1.55,1.08,.33);
  for(let k of [-1,1])for(let s of [-1,1])beam(world,st,V(x-4+k*2.7,.03,z+s*1.3),V(x-4+k*2.7,3.15,z),.126,.135);
  box(world,c,x-4,3.15,z,5.8,.145,.16);
  for(let u of [-5.25,-2.75]){
   for(let v of [-1,1])box(world,st,x+u+v*.39,1.91,z,.029,2.48,.029);
   box(world,c,x+u,.695,z,.91,.086,.4)
  }
  solid(x-4,z,5.5,2.5);
  for(let k of [-1,1]){
   box(world,st,x+3+k*.64,1.2,z,.088,2.4,.088);
   beam(world,c,V(x+3+k*.6,2.28,z),V(x+3+k*.6,.41,z+3.46),.107,.22)
  }
  beam(world,0xafbdc6,V(x+3,2.18,z),V(x+3,.31,z+3.46),1.16,.11);
  for(let j=1;j<=7;j++)box(world,0xca8b3e,x+3,.306*j,z,1.3,.09,.19);
  solid(x+3,z+1.68,1.35,3.8)
 }
}
const markets08=['ПЕКАРНЯ','АВТОЗАПЧАСТИ','АПТЕКА','СЕВЕР • МАРКЕТ','КОФЕЙНЯ','ШИНОМОНТАЖ','ЦВЕТЫ','ГАСТРОНОМ'];
for(let x of [-60,60])for(let z of [-60,60]){
 const id=yards08.length;
 for(let s of [-1,1]){
  building(x,z+s*31,34,13,5,homes[(id+(s>0?1:0))%5]);
  building(x+s*36,z,13,23,3,homes[(id+3)%5]);
  for(let k of [-1,1])building(x+k*29,z+s*31,10,9,1+(id%2),homes[(id+(k>0?1:3))%5],'',1,true);
  building(x,z+s*45,19,8,1,0xc0c1b6,markets08[id*2+(s>0?1:0)],s);
  for(let k of [-1,1]){
   pile08(x+k*14,z+s*44,3.7,1.2,.75);
   pine(x+k*16,z+s*43,7.6)
  }
 }
 yard08(x,z,id)
}
for(let i=-90;i<=90;i+=30){
 for(let j of [-120,0,120]){if(Math.abs(i)<29)continue;lamp(j+10,i);lamp(Math.abs(i)===60?i+4:i,j-10)}
 if(i!==0)building(i,-150,22,12,2,homes[1],'',1,true);
 building(i,150,22,12,1,homes[2],'',1,true)
}
for(let s of [-1,1])for(let i=-76;i<=76;i+=38)building(s*153,i,17,24,3,homes[0]);
building(-120,-153,23,11,2,0xdfc9a6,'ПРОДУКТЫ');
building(120,-169,32,14,3,0xba9986,'ДК  «СЕВЕР»');
building(120,158,30,15,2,0x966d50,'ЛЕСОПИЛКА',-1);
building(-120,156,22,12,1,0x6a9da0,'АЗС • 92',-1);
wallBatch.set(contact08,shade08);
for(const [m,transforms] of wallBatch){
 const batched=new T.InstancedMesh(pane08,m,transforms.length);
 transforms.forEach((v,i)=>batched.setMatrixAt(i,v));
 world.add(batched)
}


// A drive-through opening on the north side of the actual town garage.
const shopDisk=new T.CylinderGeometry(1,1,1,24);const bayRoom=group(scene),garageCarX=-5.41,garageZ=30.55,jigX=1.69,jigZ=30.74,jigHeight=.45;
const isShopPoint=(x,z)=>x>-11&&x<7&&z>23.26&&z<37.5;
const inBay=()=>isShopPoint(walking?walk.x:state.x,walking?walk.z:state.z);
const baySteel=0x303e48,bayMetal=0x74828a,brick=0x8e5146,slate=0x26373e,coral=0xcf4427,straw=0xe9952b,stripLight=lit(0xfff5dc);
const floorArt=tex(1024,1024,(ctx,w,h)=>{
 ctx.fillStyle='#717778';ctx.fillRect(0,0,w,h);let s=419,roll=()=>((s=Math.imul(s,16807)>>>0)/4294967296);
 for(let i=0;i<98000;i++){ctx.fillStyle=i%2?'#171a2326':'#f1f1ec16';let a=roll()*2.2;ctx.fillRect(roll()*w,roll()*h,a,a)}
 for(let i=0;i<44;i++){let x=roll()*w,y=roll()*h,r=roll()*53,g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,'#1c181b45');g.addColorStop(1,'#14131e00');ctx.fillStyle=g;ctx.fillRect(x-r,y-r,2*r,2*r)}
 ctx.strokeStyle='#35383b';ctx.lineWidth=2;for(let i=0;i<4;i++){ctx.strokeRect(i*256,0,256,1024);ctx.strokeRect(0,i*256,1024,256)}
});
floorArt.wrapS=floorArt.wrapT=T.RepeatWrapping;floorArt.repeat.set(2,1.63);floorArt.anisotropy=4;
let floorMesh=shape(bayRoom,new T.PlaneGeometry(18.14,14.18),new T.MeshLambertMaterial({map:floorArt}),-2,.016,30.4,1,1,1);floorMesh.rotation.x=-pi/2;
function bayBox(c,...a){return box(bayRoom,c,...a)}
function wall(x,z,w,d){
 solid(x,z,w,d);
 bayBox(0xb4bab6,x,2.4,z,w,4.8,d);bayBox(0x285161,x,.844,z,w+.021,1.688,d+.021);
 bayBox(straw,x,1.712,z,w+.032,.068,d+.032);bayBox(slate,x,.128,z,w+.038,.25,d+.038)
}
wall(-11,30.45,.26,14.14);wall(7,30.45,.26,14.14);wall(-2,37.5,18.1,.24);
for(let [x,w] of [[-9.83,2.34],[-1.95,.8],[5.98,2.04]])wall(x,23.42,w,.28);
bayBox(slate,-2,4.324,23.43,18.06,1.07,.31);bayBox(baySteel,-2,4.92,30.4,18.78,.24,14.84);
bayBox(snow,-2,5.15,30.4,18.78,.24,14.84);bayBox(0xced0ce,-2,4.776,30.4,18,.07,14);
sign(bayRoom,'БОКОВОЙ    /    07',-1.95,4.318,23.213,5.1,.85,'#182630','#fff3db',pi);
for(let x of [-14,10]){
 solid(x,28,5.91,9);bayBox(brick,x,2.1,28,5.98,4.2,9);
 bayBox(baySteel,x,1.86,23.45,5.48,3.72,.14);bayBox(snow,x,4.3,28,6,.22,9.3);
 for(let i=0;i<13;i++)bayBox(0x51616d,x,.22+i*.262,23.36,5.42,.037,.03)
}
for(let x of [-10.65,6.65])for(let n=0;n<5;n++){
 let z=24.3+n*3.13;
 bayBox(baySteel,x,2.36,z,.203,4.72,.22);bayBox(0x9ca5a5,x,2.16,z,.222,.087,.247);
 if(n<4){
 let y=3.07;
 bayBox(0x30414d,x,y,z+1.53,.1,1.46,2.54);
 for(let j=0;j<4;j++)for(let k=0;k<2;k++)bayBox(lit(0xb4ccd6),x,y-.342+k*.686,z+.598+j*.619,.114,.63,.567)
 }}
for(let z of [24,27.18,30.36,33.54,36.72]){
 bayBox(baySteel,-2,4.54,z,17.74,.22,.134);bayBox(0x48515a,-2,4.393,z,17.74,.043,.19);
 for(let x of [-6.4,2.4]){
 bayBox(0x9aa2a4,x,4.23,z,3.28,.181,.41);
 for(let u of [-.106,.106])bayBox(stripLight,x,4.127,z+u,3.18,.05,.083);
 for(let s of [-1,1])bayBox(bayMetal,x+1.25*s,4.46,z,.028,.53,.028)
 }}
for(let [X,name] of [[garageCarX,'02   /   СБОРКА'],[jigX,'01   /   СБОРКА']]){
 for(let s of [-1,1]){
 bayBox(0xe4c069,X+s*1.72,.021,garageZ,.086,.006,6.61);
 bayBox(0xe4c069,X, .022,garageZ+s*3.26,3.43,.006,.081);
 }
 sign(bayRoom,name,X,3.576,37.29,4.97,.59,'#14283a','#ffe2ab',pi);
 for(let i=-1;i<=1;i++)bayBox(0x394147,X+i*1.872,3.845,37.15,.053,.76,.06)
}
castSoft(bayRoom,jigX,.029,jigZ,4.9,8.7,.96);
castSoft(bayRoom,garageCarX,.026,garageZ,4.5,8.4,.85);

for(let [x,z,r] of [[-5.31,35.87,0],[1.68,35.87,0],[5.68,30.21,pi/2]]){
 let g=group(bayRoom,x,0,z);
 if(r)solid(x,z,.92,9.12);else solid(x,z,6.52,.88);
 for(let xx of [-3.23,-1.62,0,1.62,3.23]){box(g,coral,xx,1.255,0,.063,2.51,.75);
 box(g,0x151f28,xx,.092,0,.121,.18,.79)}
 for(let y of [.22,.77,1.32,1.87,2.421]){
 box(g,bayMetal,0,y,0,6.54,.063,.78);box(g,slate,0,y-.043,-.387,6.53,.056,.031)
 }
 g.rotation.y=r;
 castSoft(bayRoom,x,.023,z,r?2.8:9.51,r?9.51:2.8,.85)
}
castSoft(bayRoom,-9.65,.025,30.06,2.77,10.43,.8);
for(let s of [0,1])for(let j=0;j<4;j++){
 tube(bayRoom,rubber,-9.6,.144+j*.219,34.87+s*.864,.368,.206,shopDisk);
 tube(bayRoom,0x0d1116,-9.6,.248+j*.219,34.87+s*.864,.237,.008,shopDisk)}
for(let i=0;i<6;i++)bayBox(0xd0cec5,-2,4.15,24.3+i*.497,16,.049,.446);
bake(bayRoom);poolBay();
function poolBay(){bayRoom.updateMatrixWorld(true);bayRoom.traverse(m=>{m.matrixAutoUpdate=false;m.matrixWorldAutoUpdate=false})}
for(let [x,z,name] of spots.slice(1)){for(let j=0;j<10;j++){let a=j*.628;let X=x+Math.sin(a)*6,Z=z+Math.cos(a)*6;tube(world,0xef562b,X,.34,Z,.32,.72,cone);tube(world,snow,X,.33,Z,.19,.12)}}
pine(120,-120,17);solid(120,-120,3,3);
for(let j=0;j<36;j++){let a=j*2.4,r=4-j*.1;box(world,j%2?red:cream,120+Math.sin(a)*r,2+j*.37,-120+Math.cos(a)*r,.32,.32,.32)}
for(let i of [-1,1]){
for(let j of [-85,-50,50,85]){
for(let side of [-1,1]){
let x=i*12,z=j+side*7;
box(world,0x6a7281,x,4.2,z,.17,8.4,.17);box(world,black,x,7.65,z,2.4,.11,.14);
}
for(let n of [-1,1])box(world,black,i*12+n,7.74,j,.023,.023,14);
}
for(let k of [-1,1]){
let x=i*11,z=k*24;
box(world,0x738999,x,1.4,z,.08,2.8,.08);
let b=tube(world,0xbd2820,x,2.72,z,.57,.07,cyl);b.rotation.x=pi/2;
let a=tube(world,snow,x,2.72,z,.475,.09,cyl);a.rotation.x=pi/2;
sign(world,'40',x,2.72,z-k*.055,.64,.48,'#ecf0fa','#122032',k===1?pi:0)
}}
// Group static opaque architecture by district; keep storefront glass and emissive surfaces separate.
const blocks36=new Map(),paint36=new T.MeshLambertMaterial({vertexColors:true});
for(const mesh of [...world.children]){
 const m=mesh.material;
 if(!mesh.isMesh||!m.isMeshLambertMaterial||m.transparent||m.map||m.emissive.getHex()!==0||m.vertexColors||!mesh.geometry.index)continue;
 const key=Math.floor((mesh.position.x+30)/60)+':'+Math.floor((mesh.position.z+30)/60);
 if(!blocks36.has(key))blocks36.set(key,new T.Group());
 blocks36.get(key).add(mesh)
}
bake(world);
for(const chunk of blocks36.values()){
 bake(chunk);
 const batches=[],colors=[],norms=[],indices=[];
 for(const m of chunk.children){
  const g=m.geometry,base=batches.length/3,attr=g.attributes,c=m.material.color;
  for(let i=0;i<attr.position.array.length;i+=3){
   batches.push(attr.position.array[i],attr.position.array[i+1],attr.position.array[i+2]);
   norms.push(attr.normal.array[i],attr.normal.array[i+1],attr.normal.array[i+2]);colors.push(c.r,c.g,c.b)
  }
  for(const k of g.index.array)indices.push(k+base);
  g.dispose()
 }
 const geo=new T.BufferGeometry();
 for(const [k,v] of [['position',batches],['normal',norms],['color',colors]])geo.setAttribute(k,new T.Float32BufferAttribute(v,3));
 geo.setIndex(indices);geo.computeBoundingSphere();world.add(new T.Mesh(geo,paint36))
}
blocks36.clear();
const signs36=world.children.filter(m=>m.isMesh&&!m.isInstancedMesh&&m.material.map&&m.geometry.type==='PlaneGeometry'&&m.position.y>.36&&m.scale.x<9);
for(const m of signs36)m.userData.distance36=m.scale.x<1?1300:m.scale.x<4?4100:15400;
world.traverse(m=>{if(m.isMesh&&!m.material.map){m.castShadow=true;m.receiveShadow=true}});
const particles=new T.BufferGeometry(),flakeArray=new Float32Array(13500*3);
for(let i=0;i<flakeArray.length;i++)flakeArray[i]=rand()*40;
particles.setAttribute('position',new T.BufferAttribute(flakeArray,3));
const snowTime={day:day12,tm:{value:0},screenH:{value:768}};
const snowfall=new T.Points(particles,new T.ShaderMaterial({uniforms:snowTime,transparent:true,depthWrite:false,vertexShader:`
 uniform float tm,screenH,day;
 varying float alpha;varying float slope;
 void main(){
  float g=fract(position.x*.27+position.y);
  vec3 p=position+vec3(1.08+g*.7,-.76-g*1.48,.24+sin(tm*.67+position.z)*.18)*tm;
  p.x+=sin(position.z+tm*1.4)*.31;
  p=mod(p-cameraPosition+20.,40.)-20.;
  vec4 v=viewMatrix*vec4(p+cameraPosition,1.);
  gl_Position=projectionMatrix*v;
  gl_PointSize=clamp(screenH*(.025+.076*g*g)/max(1.,-v.z),1.,35.);
  alpha=(.45+.55*day)*(.61+.36*g)*smoothstep(.85,3.8,-v.z)*(1.-smoothstep(12.,20.,length(p)))*smoothstep(0.,.26,p.y+cameraPosition.y);
  vec3 wp=p+cameraPosition;if(wp.x>-11.&&wp.x<7.&&wp.z>23.4&&wp.z<37.5&&wp.y<5.)alpha=0.;slope=viewMatrix[0].x*(.09+g*.31);
 }`, fragmentShader:`
 varying float alpha;varying float slope;
 void main(){
  vec2 p=gl_PointCoord-.5;
  float a=length(vec2((p.x-p.y*slope)*1.31,p.y));
  gl_FragColor=vec4(1.,.987,.961,alpha*(1.-smoothstep(.093,.5,a)));
 }`}));
snowfall.frustumCulled=false;snowfall.renderOrder=8;scene.add(snowfall);
const cloudG=new T.BufferGeometry(),dustN=160,dustPos=new Float32Array(dustN*3),dustF=new Float32Array(dustN),dust=Array.from({length:dustN},()=>({ttl:0}));
cloudG.setAttribute('position',new T.BufferAttribute(dustPos,3));cloudG.setAttribute('life',new T.BufferAttribute(dustF,1));
const plume=new T.Points(cloudG,new T.ShaderMaterial({uniforms:snowTime,transparent:true,depthWrite:false,vertexShader:`
 attribute float life;varying float a;uniform float screenH;
 void main(){
 vec4 v=viewMatrix*vec4(position,1.);gl_Position=projectionMatrix*v;
 gl_PointSize=clamp(screenH*(1.54-life)/max(.4,-v.z),1.,195.);
 a=life*.36*smoothstep(1.,3.,-v.z);
 }`,fragmentShader:`varying float a;void main(){float v=length(gl_PointCoord-.5);
 gl_FragColor=vec4(.845,.884,.934,a*(1.-smoothstep(.0,.5,v)));}`}));
plume.frustumCulled=false;plume.renderOrder=6;scene.add(plume);
let dustCursor=0,sprayClock=0;
// Fast faceted crystals pin depth close to the camera. Distant flakes use streaks.
const crystals=new T.InstancedMesh(new T.OctahedronGeometry(1,0),new T.MeshBasicMaterial({color:0xf5f9ff}),435);
crystals.frustumCulled=false;scene.add(crystals);
let crystalTime=-1;
function flutter(t){
 if(t-crystalTime<1/80)return;crystalTime=t;
 let n=economy?145:391;
 crystals.count=0;
 for(let j=0;j<n;j++){
 let a=j*3,r=.005+.015*(flakeArray[a]%1),c=cam.position;
 let x=(flakeArray[a]*.41+.56*t-c.x+100006)%10+c.x-5;
 let y=(flakeArray[a+1]*.29-t*(1.55+r*35)-c.y+100005)%10+c.y-5;
 let z=(flakeArray[a+2]*.306+.17*t-c.z+100005)%10+c.z-5;
 if(y<.075||(isShopPoint(x,z)&&y<5)||(x-c.x)**2+(y-c.y)**2+(z-c.z)**2<1.6)continue;
 tempM.makeRotationZ(t*1.83+a);tempM.scale(resizeScale.set(r*.56,r,r*.49));tempM.setPosition(x,y,z);crystals.setMatrixAt(crystals.count++,tempM)
 }crystals.instanceMatrix.needsUpdate=true
}
function winterFX(t,dt){flutter(t);
 let a=state,c=Math.cos(a.yaw),s=Math.sin(a.yaw);
 snowTime.tm.value=t;snowTime.screenH.value=ren.domElement.height;
 particles.setDrawRange(0,economy?6500:13500);
 snowU.underTint.value.copy(auto.effects.neon).multiplyScalar(auto.effects.enabled?1:0);snowU.headTint.value.copy(auto.effects.head);snowU.beam.value=auto.lift;snowU.loc.value.set(a.x,a.z,s,c);snowU.braking.value=active&&!walking&&(held.KeyS||held.ArrowDown||held.Space)?1:0;
 if(active&&!walking&&Math.abs(a.v)>3){
 sprayClock+=dt*(.24+.96*snowFresh)*(17+Math.min(94,Math.abs(a.v)*.84+Math.abs(a.side)*9));
 while(sprayClock>1){
 sprayClock--;
 for(let r of [-1,1]){
 let i=dustCursor++%dustN,f=dust[i],w=rand()*.45+.59;
 dustPos[i*3]=a.x+s*1.71+c*r*w;dustPos[i*3+1]=.093;dustPos[i*3+2]=a.z+c*1.71-s*r*w;
 f.ttl=1;f.k=Math.min(1,.18+Math.abs(a.side)*.115+Math.abs(a.v)*.007);
 const eject=Math.sign(a.v)*(1.65+rand()*2.5),lateral=r*rand()*2.9+a.side*.31;f.x=s*eject+c*lateral;f.z=c*eject-s*lateral;f.y=(rand()*1.7+.51)*(.5+snowFresh*.61)
 }}}
 for(let i=0;i<dustN;i++){
 let f=dust[i];if(f.ttl<=0)continue;
 f.ttl=Math.max(0,f.ttl-dt*1.23);f.y-=dt*4.4;dustF[i]=f.ttl*f.k;
 dustPos[i*3]+=f.x*dt;dustPos[i*3+2]+=f.z*dt;dustPos[i*3+1]=Math.max(.07,dustPos[i*3+1]+dt*f.y*f.k);
 }
 cloudG.attributes.life.needsUpdate=cloudG.attributes.position.needsUpdate=true;
}
// Blender-packed meshes. Coordinates in metres, +X right, -Z forward.
const [irisMats,irisRows,encodedIris]=irisPack;
const irisBytes=Uint8Array.from(atob(encodedIris),v=>v.charCodeAt(0)).buffer;
const irisList=irisRows.filter(r=>r[1]).sort((a,b)=>a[1][2]-b[1][2]);
const irisSame=(r,k)=>k.split('|').includes(r[0]);
const irisNear=(r,a)=>a.reduce((best,p)=>p[3].reduce((d,v,i)=>d+(v-r[3][i])**2,0)<best[0]?[p[3].reduce((d,v,i)=>d+(v-r[3][i])**2,0),p]:best,[Infinity,null])[1];
const irisNames={'Mirror surround':'Mirror','Door shut':'Sculpted shoulder','Waist return':'Sculpted shoulder','Flare reveal':'Radius return','Door lower shut':'Sculpted shoulder','Rocker crease':'Side blade','Tub back':'Tub','Deck seam':'Deck','Cant rail':'Roof gutter','Seal':'Side glass','Weatherstrip':'Screen','Pillar seal':'Pillar','Fresnel':'Reflector','Cut':'Reflector','Turn flute':'Turn','Turn return':'Turn','Core':'Exhaust','Silvia':'Centre garnish','Type':'Plate','Duct floor':'Intake','Duct side':'Intake','Vent tab':'Vent','Vent slat':'Vent','Dial number':'Dial','Unit':'Dial','Pivot':'Dial','Graduation':'Dial','Index':'HVAC dial','Frequency':'Display','Harness opening':'Harness eye','Harness label':'Shoulder harness','Belt logo':'Shoulder harness','Quilt':'Seat base','Lumbar pad':'Reclined shell','Embroidery':'Head pad','Speaker mesh':'Door woofer','12 o clock':'Nappa rim','Socket':'Brushed spoke','Gear':'Pattern plate'};
for(const r of irisRows){
 let [k,part,m,[x,y,z],w]=r;
 if(!part){
  let near=irisList.filter(a=>a[8]===r[8]&&(!w||a[4]===w));
  let cand=near.filter(a=>a[0]===irisNames[k]);
  r.host=irisNear(r,cand.length?cand:near)||irisList[0]
 }else r.host=r;
 r.kind=w?'wheel'+w:k==='Deck'&&z<0||k==='Deck seam'&&z<0?'hood':
 k==='Wing glass'?(x>0?'mr':'ml'):k==='Mirror glass'?'mid':
 k==='Pedal'?'p'+part[1]:k==='Needle'&&Math.abs(x-.36)<.1?(x>.36?'tach':'speed'):
 irisSame(r,'Nappa rim|Grips|12 o clock|Brushed spoke|Socket|Quick release|Boss|Horn|Bolt')||k==='Detail'&&m==='Lilac thread'&&z<0&&z>-.205&&x>.17&&y>.43||k==='Recess'&&x>.17&&x<.55&&z<-.06||k==='Lettering'&&x>.29?'steer':
 irisSame(r,'Shift stalk|Anodised shifter|Gear|Pattern plate')?'shift':k==='Wiper'?(x>0?'wipeR':'wipeL'):
 irisSame(r,'Wing|Wing tip|Pedestal|Spoiler base')?'wing':r[8].startsWith('04')?'cab':'body';
 if(k==='Detail'&&x>.17&&y<.38&&z<-.52)r.kind='p'+(x>.36?'Газ':x>.26?'Тормоз':'Сцепление');
 if(k==='Detail'&&Math.abs(x)<.03&&y>.59&&z>-.12)r.kind='shift';
 r.material=k==='Reflector'?'head':k==='Tail lens'&&m==='Cherry lens'?'tail':m;
}
const irisCache=new Map();
function irisGeo(key,rows){
 if(irisCache.has(key))return irisCache.get(key);
 let nv=0,ni=0;for(let r of rows){nv+=r[5];ni+=r[6]}
 const v=new Float32Array(nv*3),n=new Float32Array(nv*3),ix=nv>65535?new Uint32Array(ni):new Uint16Array(ni);
 let base=0,j=0;
 for(let r of rows){
  const [, , , , ,cnt,len,off]=r,p=new Int16Array(irisBytes,off,3*cnt),nn=new Int8Array(irisBytes,off+cnt*6,3*cnt),ids=new Uint16Array(irisBytes,(off+cnt*9+1)&~1,len);
  for(let i=0;i<cnt*3;i++){v[base*3+i]=p[i]*.0001;n[base*3+i]=nn[i]/127}
  if(r[0]==='Tail lens'||r[0]==='Tail return'||(r[0]==='Inlay'&&r[3][2]>1.8))for(let i=0;i<cnt;i++)v[(base+i)*3+2]+=.001;
  for(let i=0;i<len;i++)ix[j++]=base+ids[i];base+=cnt
 }
 let g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(v,3));g.setAttribute('normal',new T.BufferAttribute(n,3));g.setIndex(new T.BufferAttribute(ix,1));g.userData.iris=true;irisCache.set(key,g);return g
}
function irisMaterials(c){
 let ms={head:lit(0xffefd0),tail:lit(0xe32b2c)};
 ms.tail.side=ms.head.side=T.DoubleSide;
 for(let [name,[rgb,metal,rough,em]] of Object.entries(irisMats)){
  let color=new T.Color(...rgb);
  if(name.startsWith('01 |'))color.set(c.color);
  if(name.startsWith('JDM')&&c.rimPaint)color.set(c.rimPaint);
  let glass=name.startsWith('Solar'),cover=name==='Optical cover';
  if(glass)color.setHex(0x698192);
  let mat=em?new T.MeshBasicMaterial({color:color.multiplyScalar(1.13)}):new T.MeshStandardMaterial({color,roughness:rough,metalness:glass?.15:metal,envMap:ibl,envMapIntensity:.65,transparent:glass||cover,opacity:glass?.5:cover?.09:1,depthWrite:!(glass||cover)});
  mat.side=T.DoubleSide;mat.forceSinglePass=true;ms[name]=mat
 }
 return ms
}
function irisAdd(parent,prefix,rows,ms,origin=V()){
 if(rows.some(row=>row[0]==='Mirror stem')){
  const mount=group(parent,...origin.clone().negate().toArray()),trim=ms['Obsidian trim'];
  const foot=group(mount,0,1.158,-.163);foot.rotation.x=-.444;
  curvedBox(foot,trim,0,0,0,.066,.021,.078,.008);
  curvedBox(foot,trim,0,-.013,.003,.042,.022,.049,.008);
  beam(mount,trim,V(0,1.144,-.159),V(0,1.096,-.05),.021,.02);
  curvedBox(mount,trim,0,1.098,-.052,.027,.026,.027,.011);
 }
 const by=new Map();
 for(let r of rows){if(!by.has(r.material))by.set(r.material,[]);by.get(r.material).push(r)}
 for(let [k,set] of by){
  let m=new T.Mesh(irisGeo(prefix+'-'+k,set),ms[k]);m.position.copy(origin).negate();parent.add(m);m.castShadow=!m.material.transparent&&prefix==='body';m.name=k;if(k==='tail'||k==='Brake prism'||k==='Cherry lens'){m.material.polygonOffset=true;m.material.polygonOffsetFactor=-1;m.material.polygonOffsetUnits=-3}
 }
}
function irisCar(c,bare){
 const ms=irisMaterials(c),root=group(scene),body=group(root,0,.032-.006*c.lower,0),cab=group(body);
 cab.scale.x=c.right?1:-1;
 let paint=ms['01 | Iris violet satin'],rimcol=ms['JDM • Bronze'],driver=group(body),wheels=[],joints={},surfaces=[];
 if(bare){root.removeFromParent();return {root,body,paint,rimcol,iris:true,panels:[],ms}}
 const origins={hood:[0,.79,-.755],steer:[.36,.628,-.134],shift:[0,.466,-.082],speed:[.288,.799,-.27],tach:[.425,.799,-.27],wipeL:[-.49,.798,-.674],wipeR:[.06,.798,-.674]};
 for(let kind of new Set(irisRows.map(r=>r.kind))){
  const rows=irisRows.filter(r=>r.kind===kind);
  if(kind.startsWith('wheel')){
   let w=+kind.slice(5),s=w>2?1:-1,a=w%2?-1:1,origin=V(s*.789,.317,a*1.2375);
   if(c.rim)continue;
   let mount=group(root,...origin.toArray()),wheel=group(mount);wheels.push({wheel,mount,a,radius33:.323});
   // S13 stock meshes already contain camber. Keep the hub tilted and spin
   // the uncambered mesh around its axle. The brake caliper only steers.
   const camber=-s*.079;
   mount.rotation.order='YXZ';mount.rotation.z=-camber;
   const stock=group(wheel),brake=group(mount);
   stock.rotation.z=brake.rotation.z=-camber;
   stock.rotation.order='XYZ';stock.rotation.x=pi;
   irisAdd(stock,kind,rows.filter(r=>r[0]!=='Caliper'),ms,origin);
   irisAdd(brake,kind+'cal',rows.filter(r=>r[0]==='Caliper'),ms,origin);continue
  }
  let pivot=V(...(origins[kind]||[0,0,0]));
  if(kind.startsWith('p'))pivot.set(rows.find(r=>r[0]==='Pedal')[3][0],.46,-.58);
  const local=!['body','hood','wing','ml','mr','wipeR','wipeL'].includes(kind);
  let g=group(local?cab:body,...pivot.toArray());if(kind.startsWith('p'))box(g,0x535761,0,-.074,-.021,.014,.15,.014).rotation.x=.28;joints[kind]=g;
  irisAdd(g,kind,rows,ms,pivot);
  if(['ml','mr','mid'].includes(kind)){
   const s=kind==='ml'?-1:kind==='mr'?1:0,[x,y,z]=rows[0][3];
   const p=new T.Mesh(new T.PlaneGeometry(s?.134:.202,s?.054:.05),new T.MeshBasicMaterial({color:0xbacada}));
   p.position.set(x,y,z+(s?.007:.005));p.rotation.y=-s*.27;
   const uv=p.geometry.attributes.uv;for(let i=0;i<4;i++)uv.setX(i,1-uv.getX(i));
   g.add(p);surfaces.push({p,s})
  }
 }
 if(c.rim){
  let donor=car(2,c,false,true);wheels=donor.wheels;rimcol=donor.rimcol;
  for(let w of wheels){root.add(w.mount);w.mount.position.x=Math.sign(w.mount.position.x)*.78}
  disposeCar(donor)
 }
 const shade=shape(root,new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map:glowTex,color:0x060b16,opacity:.94,transparent:true,depthWrite:false}),0,.043,0,3.8,8,1);shade.rotation.x=-pi/2;
 joints.wing.visible=!!c.wing;
 if(c.wing===1){joints.wing.scale.y=.35;joints.wing.position.y=.534}
 if(c.wing===2){joints.wing.scale.y=.68;joints.wing.position.y=.26}
 const kitLight=ambientKit(cab,true);
 const lock=group(cab,.521,.627,-.318);
 box(lock,0x151821,0,0,-.04,.086,.092,.098);
 box(lock,0x171820,-.06,0,-.044,.113,.048,.075);
 const socket=tube(lock,0x93949c,0,0,0,.025,.031,disk);socket.rotation.x=pi/2;
 const key=group(lock,0,0,.016);
 box(key,0xd7d5cb,0,0,.022,.009,.005,.051);
 const fob=box(key,0x382050,0,0,.063,.046,.017,.05);
 box(key,0xc0a1ec,0,.009,.063,.023,.002,.006);
 const loop=new T.Mesh(new T.TorusGeometry(.015,.002,6,18),ms['Diamond cut alloy']);key.add(loop);loop.position.z=.096;
 const tag=group(lock,0,0,.111);box(tag,0x7130ca,0,-.038,0,.026,.076,.008);box(tag,0xefe6ff,0,-.026,.005,.019,.005,.002);
 const glow=lit(0xffac45);let lamp=tube(lock,glow,0,.033,.014,.005,.006,disk);lamp.rotation.x=pi/2;
 const hit=new T.Mesh(new T.BoxGeometry(.091,.165,.14),new T.MeshBasicMaterial({visible:false}));hit.position.set(0,-.02,.067);lock.add(hit);
 const lights=c.lightsOn??true;
 return {root,body,wheels,tail:ms.tail,hood:joints.hood,bay:group(body),hinges:[],halos:[],driver,lens:ms.head,paint,rimcol,effects:groundLights(root,2.24,c),headlights:lights,lift:+lights,iris:true,kitLight,joints,cab,surfaces,key,tag,glow,hit,ms}
}

// Porsche 911 Carrera 4S (991). Mesh by Karol Miklas, CC BY-SA 4.0. Metres, -Z forward, road at zero.
// Rows: [panel 0-16, 17 wheel, 18 caliper], material, vertices, indices, offset, has uv.
const [flatRows,flatArt,encodedFlat]=porschePack,flatSix=4,flatAxle=1.2225;
const flatBytes=Uint8Array.from(atob(encodedFlat),v=>v.charCodeAt(0)).buffer,flatCache=new Map();
function flatMap(key,color=true){
 const t=art.load(flatArt[key]);t.flipY=false;t.anisotropy=8;t.wrapS=t.wrapT=T.RepeatWrapping;t.userData.keep=true;
 if(color)t.colorSpace=T.SRGBColorSpace;return t
}
const flatMaps={lamp:flatMap('lamp'),glow:flatMap('glow'),logo:flatMap('logo'),tread:flatMap('tread',false)};
function flatGeo(key,rows){
 if(flatCache.has(key))return flatCache.get(key);
 let nv=0,ni=0;for(let r of rows){nv+=r[2];ni+=r[3]}
 const v=new Float32Array(nv*3),n=new Float32Array(nv*3),uv=new Float32Array(nv*2),ix=nv>65535?new Uint32Array(ni):new Uint16Array(ni);
 let base=0,j=0;
 for(let [,,cnt,len,off,mapped] of rows){
  const p=new Int16Array(flatBytes,off,cnt*3);off+=p.byteLength;
  const u=new Int16Array(flatBytes,off,mapped?cnt*2:0);off+=u.byteLength;
  const q=new Int8Array(flatBytes,off,cnt*3);off+=cnt*3+(cnt&1);
  const ids=new Uint16Array(flatBytes,off,len);
  for(let i=0;i<cnt*3;i++){v[base*3+i]=p[i]*.0001;n[base*3+i]=q[i]/127}
  for(let i=0;i<u.length;i++)uv[base*2+i]=u[i]/8192;
  for(let i=0;i<len;i++)ix[j++]=base+ids[i];base+=cnt
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.BufferAttribute(v,3));g.setAttribute('normal',new T.BufferAttribute(n,3));
 if(rows[0][5])g.setAttribute('uv',new T.BufferAttribute(uv,2));
 g.setIndex(new T.BufferAttribute(ix,1));g.userData.iris=true;flatCache.set(key,g);return g
}
function flatMaterials(c){
 const std=(color,metalness,roughness,envMapIntensity=.8,extra)=>new T.MeshStandardMaterial({color,metalness,roughness,envMap:ibl,envMapIntensity,side:T.DoubleSide,...extra});
 const film={transparent:true,depthWrite:false,forceSinglePass:true};
 const ms={
  // Metallic base under a separate glossy lacquer, as on the real car.
  paint:new T.MeshPhysicalMaterial({color:c.color,metalness:.38,roughness:.4,clearcoat:1,clearcoatRoughness:.045,envMap:ibl,envMapIntensity:.86,side:T.DoubleSide}),
  black:std(0x07080a,0,.92,.2),plastic:std(0x14161a,.18,.52,.55),silver:std(0xc3c8cd,.92,.2,1.05),
  rim:std(c.rimPaint||0xcfd4d8,.82,.2,1.05),rimBody:std(c.rimPaint||0x23272c,.66,.33,.9),disc:std(0x92989d,.85,.37,.9),
  caliper:std(0xf4b400,.2,.33,.7),rubber:std(0x131417,0,.86,.35,{normalMap:flatMaps.tread,normalScale:new T.Vector2(1.5,1.5)}),
  mirror:std(0xdfe7ee,1,.03,1.15),glass:std(0x0c1216,.25,.05,1.15,{...film,opacity:.7}),clear:std(0xeaf4fa,0,.02,1.5,{...film,opacity:.15}),
  lens:lit(0xffefd0),lamp:std(0xffffff,.1,.2,.75,{map:flatMaps.lamp,emissiveMap:flatMaps.glow}),
  badge:std(0xffffff,.55,.3,1,{map:flatMaps.lamp,transparent:true,alphaTest:.03}),logo:std(0xffffff,.45,.35,.9,{map:flatMaps.logo,transparent:true,alphaTest:.03})
 };
 for(let k of ['badge','logo'])Object.assign(ms[k],{polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4});
 return ms
}
function flatAdd(parent,key,rows,ms,origin=V()){
 for(let name of new Set(rows.map(r=>r[1]))){
  const m=new T.Mesh(flatGeo(key+'-'+name,rows.filter(r=>r[1]===name)),ms[name]);
  m.position.copy(origin).negate();m.name=name;m.castShadow=!ms[name].transparent;
  if(name==='clear')m.renderOrder=1;parent.add(m)
 }
}
// A lofted surface: fn(u,v) returns a point, both parameters run from 0 to 1.
function flatLoft(p,col,n,m,fn){
 const v=[],idx=[];
 for(let j=0;j<=m;j++)for(let k=0;k<=n;k++){v.push(...fn(k/n,j/m));if(k<n&&j<m){const t=j*(n+1)+k;idx.push(t,t+1,t+n+1,t+1,t+n+2,t+n+1)}}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setIndex(idx);g.computeVertexNormals();
 const mesh=new T.Mesh(g,col);mesh.castShadow=true;p.add(mesh);return mesh
}
const flatRing=(points,v)=>points[Math.min(points.length-1,Math.round(v*(points.length-1)))];
function flatAero(front,sills,tail,ms){
 const edge=x=>-2.217+.35*x*x+.33*x**6,low=x=>.166-.052*x*x;
 // Front blade follows the measured lower outline of the bumper.
 const blade=[[-.07,.012],[.036,.004],[.043,-.003],[.036,-.011],[-.07,-.012]];
 flatLoft(front,ms.plastic,56,blade.length-1,(u,v)=>{const x=(u*2-1)*.845,[o,y]=flatRing(blade,v),k=1+o*.42;return [x*k,low(x)+y,edge(x)-o]});
 for(let s of [-1,1]){
  const fin=group(front,s*.836,.176,-1.8);fin.rotation.set(-.16,s*.31,0,'YXZ');curvedBox(fin,ms.plastic,0,0,0,.01,.045,.19,.004);
  const skirt=[[-.03,.176],[.028,.168],[.05,.15],[.047,.137],[-.03,.139]];
  flatLoft(sills[s<0?0:1],ms.plastic,40,skirt.length-1,(u,v)=>{const z=mix(-.79,.79,u),[o,y]=flatRing(skirt,v),e=Math.abs(u*2-1);return [s*(.838+.034*e**5+o),y+.012*u,z]});
  const wing=group(sills[s<0?0:1],s*.896,.178,.74);wing.rotation.x=-.3;curvedBox(wing,ms.plastic,0,0,0,.01,.06,.13,.004)
 }
 for(let x of [-.36,-.12,.12,.36]){const fin=curvedBox(tail,ms.plastic,x,.213,2.05-.13*x*x,.01,.062,.19,.004);fin.rotation.x=-.17}
}
function flatWing(p,kind,ms){
 const edge=x=>2.064-.3*x*x;
 if(kind===1){
  // Low lip along the trailing edge of the lid.
  const lip=[[-.12,.812],[-.05,.803],[.004,.815],[.03,.823],[.034,.814],[.006,.77],[-.03,.752]];
  flatLoft(p,ms.paint,48,lip.length-1,(u,v)=>{const x=(u*2-1)*.545,[o,y]=flatRing(lip,v);return [x,y-.05*x*x-.03*Math.abs(u*2-1)**9,edge(x)+o]})
 }else if(kind===2){
  const tail=[[-.31,.878],[-.24,.888],[-.16,.89],[-.08,.902],[-.02,.922],[.034,.948],[.047,.95],[.052,.94],[.03,.89],[.004,.81],[-.02,.748]];
  flatLoft(p,ms.paint,56,tail.length-1,(u,v)=>{const x=(u*2-1)*.56,[o,y]=flatRing(tail,v),e=Math.abs(u*2-1);return [x,y-.11*x*x-.055*e**8,edge(x)+o*(1-.1*e**4)]});
  for(let s of [-1,1])flatLoft(p,ms.paint,10,8,(u,v)=>{const [o,y]=flatRing(tail,u*.5),q=flatRing(tail,1-u*.42);return [s*.56,mix(y,q[1],v)-.0895,edge(.56)+mix(o,q[0],v)*.9]});
  flatLoft(p,ms.plastic,40,2,(u,v)=>{const x=(u*2-1)*.5;return [x,mix(.955,.946,v)-.11*x*x-.055*Math.abs(u*2-1)**8,edge(x)+mix(.03,.052,v)]})
 }else if(kind===3){
  const h=1.15,z=2.08,span=.78;
  for(let s of [-1,1]){
   // Swan-neck stands reach over the aerofoil.
   const curve=new T.CatmullRomCurve3([[.36,.8,1.88],[.36,.98,1.95],[.36,1.16,1.96],[.36,1.225,2.01],[.36,1.21,2.07]].map(([x,y,q])=>V(s*x,y,q)));
   const neck=new T.Mesh(new T.TubeGeometry(curve,22,.017,8),ms.plastic);neck.scale.x=1;neck.castShadow=true;p.add(neck);
   curvedBox(p,ms.plastic,s*.36,.832,1.87,.07,.03,.17,.01).rotation.x=.27;
   const end=group(p,s*span,h+.02,z+.02);end.rotation.x=-.1;
   curvedBox(end,ms.plastic,0,0,0,.012,.135,.31,.006);box(end,ms.paint,s*.0072,-.042,0,.002,.01,.27)
  }
  flatLoft(p,ms.plastic,44,24,(u,v)=>{const x=u*2-1,a=v*2*pi,q=Math.cos(a);return [x*span,h+.022*Math.sin(a)*(1-.55*q)+.028*q+.012*(1-x*x),z+q*.142]});
  flatLoft(p,ms.paint,44,2,(u,v)=>{const x=u*2-1;return [x*span,h+.047+.012*(1-x*x)+.012*v,z+.136+.018*v]});
  const lip=[[-.07,.8],[0,.81],[.022,.812],[.004,.77]];
  flatLoft(p,ms.paint,40,lip.length-1,(u,v)=>{const x=(u*2-1)*.54,[o,y]=flatRing(lip,v);return [x,y-.05*x*x,edge(x)+o]})
 }
}
// Trim visible through the glass, the front luggage tub and the engine bay walls.
function flatCabin(p,c){
 const g=new T.Group(),trim=0x15171b,seat=0x25282d,side=c.right?1:-1,ball=(col,x,y,z,a,b,d)=>shape(g,new T.SphereGeometry(1,14,9),col,x,y,z,a,b,d);
 box(g,0x0e1013,0,.6,.13,1.44,.03,1.82);
 box(g,trim,0,.8,.93,1.1,.13,.62);box(g,trim,0,.7,.55,1.12,.3,.1);
 curvedBox(g,trim,0,.815,-.61,1.38,.115,.42,.045);curvedBox(g,0x1d2025,side*.36,.878,-.55,.4,.06,.24,.028);
 box(g,0x7b8288,0,.79,-.396,1.3,.014,.012);
 const dial=tube(g,0x23272d,0,.9,-.6,.036,.05,disk);dial.rotation.x=pi/2;
 curvedBox(g,0x1a1d22,0,.66,-.2,.24,.12,.75,.03).rotation.x=-.12;
 for(let s of [-1,1]){
  box(g,trim,s*.735,.76,-.05,.05,.17,1.05);
  curvedBox(g,seat,s*.36,.8,.29,.45,.42,.13,.05).rotation.x=.24;
  curvedBox(g,0x31353b,s*.36,.83,.238,.27,.34,.05,.02).rotation.x=.24;
  for(let k of [-1,1])ball(seat,s*.36+k*.2,.78,.23,.05,.19,.1);
  curvedBox(g,seat,s*.36,1.035,.355,.25,.15,.09,.04).rotation.x=.16;
  box(g,0xb0232a,s*.36-s*.14,.86,.208,.034,.3,.006).rotation.x=.24
 }
 const rim=new T.Mesh(new T.TorusGeometry(.172,.016,8,32),mat(0x0d0e10));rim.position.set(side*.36,.81,-.33);rim.rotation.x=-.36;g.add(rim);
 const hub=group(g,side*.36,.81,-.33);hub.rotation.x=-.36;
 for(let a of [0,pi,-pi/2]){const arm=group(hub);arm.rotation.z=a;box(arm,0x8b9197,.09,0,0,.15,.024,.012)}
 tube(hub,0x111316,0,0,.006,.052,.03,disk).rotation.x=pi/2;
 // Luggage tub under the bonnet.
 const felt=0x202328;
 box(g,felt,0,.45,-1.325,.9,.02,.91);
 // Side walls stay under the falling line of the bonnet.
 for(let s of [-1,1])flatLoft(g,mat(felt),12,1,(u,v)=>[s*.45,mix(.45,.62+.34*u-.145*u*u,v),mix(-1.78,-.87,u)]).material.side=T.DoubleSide;
 box(g,felt,0,.63,-.87,.9,.36,.02);box(g,felt,0,.53,-1.78,.9,.17,.02);
 curvedBox(g,0x101215,0,.7,-.93,.92,.1,.14,.03);curvedBox(g,0x2c3036,-.24,.5,-1.45,.34,.1,.42,.03);
 box(g,0xb5313a,-.24,.553,-1.45,.05,.004,.42);
 // Rear bulkhead and side walls around the engine.
 box(g,0x0b0c0e,0,.55,1.3,1.1,.42,.02);for(let s of [-1,1])box(g,0x0b0c0e,s*.57,.5,1.62,.02,.42,.66);
 bake(g);poolMeshes(g);pruneEmpty(g);p.add(g)
}
function flatCar(c,bare){
 const ms=flatMaterials(c),root=group(scene),body=group(root,0,.024-.006*c.lower,0),driver=group(body,c.right?.36:-.36,-.105,.13),wheels=[],halos=[];
 const panels=bare?Array.from({length:17},()=>group(body)):null,rows=(...ids)=>flatRows.filter(r=>ids.includes(r[0]));
 const bonnetAt=V(0,.862,-.8),lidAt=V(0,.948,1.57),hood=bare?panels[16]:group(body,...bonnetAt.toArray()),lid=bare?panels[13]:group(body,...lidAt.toArray());
 const onLid=bare?lid:group(lid,...lidAt.clone().negate().toArray()),shell=n=>bare?panels[n]:body;
 if(bare)for(let n=0;n<17;n++)flatAdd(panels[n],'panel'+n,rows(n),ms);
 else{
  flatAdd(body,'shell',flatRows.filter(r=>r[0]<16&&r[0]!==13),ms);
  flatAdd(hood,'hood',rows(16),ms,bonnetAt);flatAdd(lid,'lid',rows(13),ms,lidAt)
 }
 flatCabin(shell(0),c);
 for(let [n,z,y,tilt] of [[15,-2.196,.372,0],[14,2.139,.457,.06]]){
  const a=n===15?pi:0,plate=group(shell(n),0,y,z);plate.rotation.set(n===15?.05:-tilt,a,0,'YXZ');
  curvedBox(plate,ms.plastic,0,0,-.004,.53,.123,.012,.004);sign(plate,'Р 911 ВК  72',0,0,.0032,.512,.108,'#f5f4e8','#151922')
 }
 if(c.kit)flatAero(shell(15),[shell(5),shell(6)],shell(14),ms);
 if(c.wing)flatWing(onLid,c.wing,ms);
 // Seated figure for parked traffic and friends. The player uses the articulated one.
 {
  const man=new T.Group(),jacket=0x1b2532,cloth=0x202932;
  const cap=(p,col,x,y,z,rx,ry,rz)=>shape(p,new T.SphereGeometry(1,14,9),col,x,y,z,rx,ry,rz);
  const line=(p,col,r,points)=>p.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points.map(t=>V(...t))),10,r,7),mat(col)));
  cap(man,jacket,0,.86,.01,.185,.235,.13);cap(man,jacket,0,.97,.05,.165,.1,.11);
  cap(man,0x977867,0,1.092,-.03,.092,.12,.1);cap(man,0x322b29,0,1.115,.022,.1,.1,.09);
  cap(man,cloth,0,1.164,-.026,.1,.068,.108);cap(man,cloth,0,1.148,-.116,.094,.011,.08);cap(man,0xa48a77,0,1.08,-.128,.015,.022,.018);
  for(let s of [-1,1]){
   cap(man,0x241e1c,.036*s,1.1,-.126,.021,.006,.005);
   line(man,jacket,.054,[[s*.142,.965,-.01],[s*.2,.84,-.2],[s*.15,.915,-.42]]);cap(man,cloth,s*.147,.93,-.445,.042,.044,.052)
  }
  bake(man);poolMeshes(man);driver.add(man)
 }
 const tail=lit(0xe32b2c);ms.lamp.emissive=tail.color;
 if(bare){root.removeFromParent();return {root,body,panels,paint:ms.paint,rimcol:ms.rim,wheels,driver}}
 for(let s of [-1,1])for(let x of [.69,.6])halos.push(glow(body,s*x,x>.65?.7:.45,x>.65?-1.79:-2.06,x>.65?.56:.24,0xffefd6));
 if(c.rim){
  const donor=car(2,c,false,true);wheels.push(...donor.wheels);ms.rim=donor.rimcol;
  for(let w of wheels){root.add(w.mount);const p=w.mount.position;p.set(Math.sign(p.x)*(w.a>0?.765:.775),p.y,w.a*flatAxle);w.mount.scale.x=w.a>0?1.24:1.04}
  disposeCar(donor)
 }else for(let s of [-1,1])for(let a of [-1,1]){
  // One packed wheel serves all four corners. The front pair is narrower.
  const width=a<0?.84:1,mount=group(root,s*(a<0?.763:.75),.3283,a*flatAxle),wheel=group(mount);
  mount.rotation.z=s*.005*c.lower;
  for(let [parent,n] of [[wheel,17],[mount,18]]){const half=group(parent);half.scale.x=-s*width;flatAdd(half,'wheel'+n,rows(n),ms)}
  wheels.push({wheel,mount,a,radius33:.3283})
 }
 const shade=shape(root,new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map:glowTex,color:0x060b16,opacity:.95,transparent:true,depthWrite:false}),0,.043,0,3.9,8,1);shade.rotation.x=-pi/2;
 const lights=c.lightsOn??true;
 return {root,body,wheels,tail,lamp:ms.lamp,hood,lid,bay:group(body),hinges:[],halos,driver,lens:ms.lens,paint:ms.paint,rimcol:ms.rim,effects:groundLights(root,2.17,c),headlights:lights,lift:+lights}
}

const models=['Mark II • JZX100','Chaser • JZX100','Silvia • S13','Trueno • AE86','Porsche 911 • 991'],colors=['#f4f3ef','#bbc5ce','#7638ab','#eff1f1','#c1121c'],fresh=i=>({color:colors[i],turbo:i===flatSix?0:1,gear:3.9,grip:62,lower:4,rim:0,wing:0,kit:i!==flatSix,right:i!==flatSix,rimPaint:'',headColor:'#fff1d2',neon:'#25caff',under:false,owned:{},cans:{}});
let save={index:0,cars:models.map((_,i)=>fresh(i)),cash:10000,best:0,jobs:0};
try{let q=JSON.parse(localStorage.bok3);if(q&&q.cars.length>=3&&q.cars.length<=models.length){if(q.cars.length===3)q.index=0;while(q.cars.length<models.length)q.cars.push(fresh(q.cars.length));save=q}}catch{}
if(!save.series04){
 if(save.cars[0].color==='#872b45')save.cars[0].color=colors[0];save.series04=1;save.index=0;
}
// Migrate the old standard wing once. Leave the project and the balance untouched.
for(let [n,c] of save.cars.entries()){
 if(!save.catalog05)c.wing=0;
 c.cabinOn??=false;c.cabinColor??='#9654ff';c.brightness??=75;c.right??=true;c.rimPaint??='';c.headColor??='#fff1d2';c.neon??='#25caff';c.under??=false;
 c.owned??={};c.cans??={};
 if(c.rim)c.owned['rim'+c.rim]=true;
 if(c.wing)c.owned['wing'+c.wing]=true
}
save.catalog05=1;
if(!save.irisRoad){let c=save.cars[2];if(c.color==='#316c83')c.color=colors[2];save.irisRoad=1}
// Garage 01 is the free starter. Paid projects rotate through garage 02.
const prices06=[27000,36000,18000,0,60000],sale06=[2,0,1,flatSix];
save.garage06=Array.isArray(save.garage06)?sale06.filter(i=>save.garage06.includes(i)):[];
const hasCar06=i=>i===3||save.garage06.includes(i);
if(!save.garage06.includes(save.right05))save.right05=save.garage06[0]??null;
if(save.index!==save.right05||!hasCar06(save.index))save.index=3;
let cfg=()=>save.cars[save.index];function persist(){try{localStorage.bok3=JSON.stringify(save);return true}catch{return false}}
function hp(i,c){return [235,263,205,186,400][i]+[0,65,142,232][c.turbo]}
const disk=new T.CylinderGeometry(1,1,1,28),lamps=lit(0xfff9d1),amber=lit(0xff8726);
const envPic=tex(1024,512,(a,w,h)=>{
let g=a.createLinearGradient(0,0,0,h);
for(let [n,color] of [[0,'#616e80'],[.31,'#afbeca'],[.46,'#f3f6f7'],[.52,'#909eaa'],[.53,'#242b32'],[.64,'#c6cfd4'],[1,'#575e68']])g.addColorStop(n,color);
a.fillStyle=g;a.fillRect(0,0,w,h);
for(let i=0;i<190;i++){let b=32+rand()*99,x=rand()*w;a.fillStyle=['#202835','#3d4854','#677580'][i%3];a.fillRect(x,263-b,1.4,b+15);
 for(let j=0;j<18;j++){let v=rand(),r=v*rand()*23;a.fillRect(x-r,263-b+b*v,2*r,3+rand()*5)}}
});envPic.mapping=T.EquirectangularReflectionMapping;
const ibl=new T.PMREMGenerator(ren).fromEquirectangular(envPic).texture;
// Wheel hubs, fasteners, rubber and interior plastics can share a vertex-coloured draw.
const plastic=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
function poolMeshes(root){
 let P=[],N=[],C=[],I=[],removed=[];
 for(let m of root.children){
 if(!m.isMesh||!m.material.isMeshLambertMaterial||m.material.map||m.material.transparent||m.material.vertexColors)continue;
 let g=m.geometry,v=g.attributes.position.array,n=g.attributes.normal.array,c=m.material.color,base=P.length/3;
 for(let j=0;j<v.length;j+=3){P.push(v[j],v[j+1],v[j+2]);N.push(n[j],n[j+1],n[j+2]);C.push(c.r,c.g,c.b)}
 for(let i of g.index.array)I.push(i+base);
 removed.push(m)
 }
 if(!removed.length)return;
 for(let m of removed){root.remove(m);m.geometry.dispose()}
 let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('normal',new T.Float32BufferAttribute(N,3));g.setAttribute('color',new T.Float32BufferAttribute(C,3));g.setIndex(I);root.add(new T.Mesh(g,plastic));
}
function pruneEmpty(root){
 for(let m of [...root.children]){
 if(!m.isGroup)continue;pruneEmpty(m);if(!m.children.length)root.remove(m)
 }}
function car(i,c,bare=false,donor=false){if(i===2&&!donor)return irisCar(c,bare);if(i===flatSix)return flatCar(c,bare);
const steel05=0x65727a;
let root=group(scene),body=group(root,0,.045-.008*c.lower,0);
const trim=0x11151e,slv=0x8997a9,hachi=i===3,coupe=i>=2,ch=i===1,L=[2.38,2.355,2.235,2.154][i],w=[.894,.895,.854,.872][i],H=[1.371,1.375,1.278,1.36][i],Z=coupe?1.237:1.365;
const shiny=(color,metalness,roughness,envMapIntensity)=>new T.MeshStandardMaterial({color,roughness,metalness,envMap:ibl,envMapIntensity,side:T.DoubleSide});
const paint=shiny(c.color,.43,.224,.78),dark=shiny(0x0b1626,.63,.18,.36),silver=shiny(0xb9c2c9,.86,.21,1.08),rimcol=shiny(c.rimPaint||[0xc8d1d7,0xc89046,0x444b58,0xb7bdc8,0xdad7d0,0xaba8a2][c.rim],c.rimPaint?.5:.72,.23,1.05);
const tail=lit(0xff342a),lens=lit(0xffefd0),blackline=new T.MeshBasicMaterial({color:0x141826,side:T.DoubleSide});
function skin(p,col,n,m,fn){
let v=[],idx=[];for(let j=0;j<=m;j++)for(let k=0;k<=n;k++){v.push(...fn(k/n,j/m));if(k<n&&j<m){let t=j*(n+1)+k;idx.push(t,t+1,t+n+1,t+1,t+n+2,t+n+1)}}
let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setIndex(idx);g.computeVertexNormals();let material=mat(col);material.side=T.DoubleSide;let mesh=new T.Mesh(g,material);p.add(mesh);return mesh}
function line(p,col,r,points){
let curve=new T.CatmullRomCurve3(points.map(t=>V(...t)));
let m=new T.Mesh(new T.TubeGeometry(curve,Math.max(4,points.length*2),r,5,false),mat(col));p.add(m);return m}
function path(p,col,r,n,fn){return line(p,col,r,Array.from({length:n+1},(_,j)=>fn(j/n)))}
function cap(p,col,x,y,z,rx,ry,rz){let m=shape(p,new T.SphereGeometry(1,14,9),col,x,y,z,rx,ry,rz);return m}
let shadow=shape(root,new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map:glowTex,color:0x060b16,opacity:.97,transparent:true,depthWrite:false}),0,.043,0,3.8,8,1);shadow.rotation.x=-pi/2;
let wheels=[],hinges=[],halos=[];
if(!bare)for(let s of [-1,1])for(let a of [-1,1]){
let mount=group(root,s*(w-.116),.339,a*Z),wheel=group(mount);mount.rotation.z=s*.013*c.lower;wheels.push({wheel,mount,a});
function roll(col,r,d,x){let k=tube(wheel,col,x*s,0,0,r,d,disk);k.rotation.z=pi/2;return k}
roll(rubber,.334,.21,0);
function ring(col,r,t,x){let m=new T.Mesh(new T.TorusGeometry(r,t,8,32),mat(col));m.rotation.y=pi/2;m.position.x=s*x;wheel.add(m)}
ring(0x1d1e23,.301,.035,.086);ring(0x2d3037,.282,.005,.12);
roll(0x141822,.264,.217,0);roll(slv,.196,.016,.111);ring(rimcol,.25,.012,.123);ring(0x373a42,.173,.006,.12);
box(mount,0x901713,.099*s,.054,.141,.02,.128,.057);
let count=c.rim===0?[5,7,5,8][i]:[5,10,6,9,15,5][c.rim];
roll(0x474e51,.21,.012,.104);roll(0x767a80,.173,.013,.112);
ring(0x34383b,.225,.01,.111);ring(rimcol,.24,.007,.13);ring(silver,.255,.005,.135);
if(c.rim===4){
 roll(rimcol,.232,.023,.14);ring(rimcol,.201,.011,.147);ring(silver,.084,.005,.157);
}
for(let f=0;f<count;f++){
 let k=group(wheel);k.rotation.x=2*pi*f/count;
 let twin=c.rim===0&&(i===1||i===2)||c.rim===3;
 if(c.rim===4){
  let slot=curvedBox(k,0x15191f,s*.154,.175,.001,.012,.069,.032,.006);slot.rotation.x=.29;
  curvedBox(k,rimcol,s*.158,.164,-.019,.014,.128,.012,.005).rotation.x=.268;
  cap(k,silver,s*.156,.221,.01,.005,.006,.006)
 }else for(let t of twin?[-1,1]:[0]){
  skin(k,rimcol,14,12,(u,v)=>{
   let a=u*2*pi,b=mix(.036,.246,v),j=Math.sin(a),q=Math.cos(a);
   let wid=twin?(c.rim===3?.011:.015):c.rim===0&&i===0?.033+.016*(v-.62)**2:c.rim===1?.018:c.rim===5?.048-.018*v:.025;
   let sweep=c.rim===3?t*(.013+.089*v):c.rim===5?-.055*Math.sin(v*2):t*(.014+.037*v)+.012*v*(i===0?0:1);
   return [s*(.154-(c.rim===5?.026:.034)*Math.sin(v*pi*.82)+.017*j+.016*v**6),b,wid*Math.sign(q)*Math.abs(q)**.41+sweep]})
 }
 if(c.rim!==4)for(let r of [.151,.18])for(let q=0;q<2;q++)cap(k,0x353639,.12*s,r,.025*q,.002,.005,.005)
}
if(c.rim===3||c.rim===5)for(let i=0;i<24;i++)cap(wheel,silver,s*.144,.232*Math.cos(pi*i/12),.232*Math.sin(pi*i/12),.007,.006,.006);
roll(rimcol,.076,.031,.148);roll(trim,.034,.02,.165);ring(silver,.033,.004,.176);roll(silver,.018,.009,.176);
for(let f=0;f<5;f++){
 let a=f*pi*.4,y=.052*Math.sin(a),z=.052*Math.cos(a);
 cap(wheel,trim,.163*s,y,z,.005,.014,.014);cap(wheel,silver,.169*s,y,z,.01,.009,.009)
}
}
let y0=.339-body.position.y;
const width=z=>w-.096*Math.pow(Math.abs(z/L),7)+.032*Math.exp(-Math.pow((Math.abs(z)-Z)/.49,2));
const top=z=>.918+(coupe?-.042:0)+.034*Math.tanh(z*2)-.134*Math.pow(Math.max(0,-z/L),4)-.041*Math.pow(Math.max(0,z/L),6);
const low=z=>{let d=Math.abs(Math.abs(z)-Z);return d<.398?y0+Math.sqrt(.398*.398-d*d):.175};
let f0=coupe?-1.07:-1.125,f1=coupe?-.304:-.442,r0=coupe?1.515:1.56,r1=coupe?.605:.9;
const windows=shiny(0x18202a,.44,.17,.477);
windows.transparent=true;windows.opacity=i===0?.84:.646;windows.depthWrite=false;
if(!bare){let uphol=0x1e222b;
box(body,trim,0,.81,.1,1.43,.123,2.38);
box(body,uphol,0,.897,.87,1.37,.196,.351);
box(body,0x151b21,0,.881,-.77,1.41,.138,.42);
for(let s of [-1,1]){
 let seat=group(body,s*.374,0,.139);
 cap(seat,trim,0,1.016,.138,.25,.212,.109);
 cap(seat,uphol,0,1.184,.176,.148,.118,.074);
 box(seat,0x151821,0,1.151,.17,.252,.129,.114);
 for(let k of [-1,1])box(seat,slv,.072*k,1.099,.16,.012,.08,.012);
 cap(body,uphol,s*.395,1.047,.929,.145,.081,.094)
}
for(let side of [-1,1]){
 let seat=group(body,side*.37,0,.141);
 for(let dir of [-1,1]){
 cap(seat,0x23252b,.184*dir,.997,.078,.073,.18,.115);
 line(seat,0x12141a,.006,[[.158*dir,.939,-.011],[.14*dir,1.072,.013],[.122*dir,1.146,.092]])
 }}
 let sw=new T.Mesh(new T.TorusGeometry(.164,.019,7,30),mat(0x0d0e10));sw.position.set(c.right?.387:-.387,1,-.507);sw.rotation.x=-.42;body.add(sw);
box(body,trim,0,H-.146,f1-.022,.269,.079,.047);box(body,trim,0,H-.092,f1-.022,.02,.08,.04);
}
if(i===0){f0=-1.145;f1=-.481;r1=.836;r0=1.557}if(hachi){r0=1.64;r1=.76;f0=-1.108;f1=-.43}
let driver=group(body,c.right?.378:-.378,0,.149);
let jacket=0x1b2532,cloth=0x202932;
cap(driver,jacket,0,.935,.004,.192,.245,.134);
cap(driver,jacket,0,1.043,.061,.17,.104,.116);
cap(driver,0x977867,0,1.159,-.041,.097,.129,.105);
cap(driver,0x322b29,0,1.182,.019,.106,.11,.096);
cap(driver,cloth,0,1.239,-.038,.106,.077,.115);
cap(driver,cloth,0,1.219,-.132,.099,.011,.085);
cap(driver,0xa48a77,0,1.146,-.144,.016,.023,.019);
for(let s of [-1,1]){
 cap(driver,0x241e1c,.037*s,1.168,-.142,.022,.006,.005);
 cap(driver,0x45342a,.037*s,1.184,-.138,.027,.006,.005);
 line(driver,jacket,.057,[[s*.147,1.038,-.014],[s*.21,.908,-.249],[s*.145,1.03,-.601]]);
 cap(driver,cloth,s*.143,1.049,-.62,.043,.045,.054)
}
cap(driver,0x4a3730,0,1.106,-.139,.026,.004,.005);
let hood=group(body,0,top(f0),f0),bay=group(body,0,.658,-1.05);
function hoodY(z,x){let k=i===0?clamp((L-Math.abs(z)-.055)/.34,0,1):1;return top(z)+.017-.022*x*x+.012*k*Math.exp(-Math.pow((Math.abs(x)-.54)/.081,2))}
skin(hood,paint,26,12,(u,v)=>{let z=mix(f0,-L+.035,v),x=(u*2-1)*width(z)*.808;return [x,hoodY(z,x)-top(f0),z-f0]});
box(bay,trim,0,-.045,-.55,1.52,.04,1.07);box(bay,slv,0,.056,-.57,.56,.08,.92);box(bay,0xc5332a,0,.11,-.57,.38,.07,.87);
for(let f=0;f<6;f++){tube(bay,black,0,.16,-.25-f*.13,.043,.036);box(bay,slv,.338,.095,-.25-f*.13,.24,.046,.054)}
box(bay,black,-.55,.09,-.34,.31,.16,.37);box(bay,0xcaa52e,-.55,.174,-.34,.25,.02,.2);
tube(bay,silver,.57,.118,-.75,.181,.14);tube(bay,black,.57,.198,-.75,.107,.04);
for(let i=0;i<8;i++){let b=box(bay,slv,.57,.23,-.75,.027,.02,.176);b.rotation.y=i*pi/8}
bay.visible=false;
const outer=body,panels=bare?Array.from({length:17},()=>group(outer)):null;
function panel(n){if(bare)body=panels[n]}
if(bare){panels[16].add(hood);panel(0)}
if(!bare)box(body,trim,0,.308,0,1.48,.21,2*L-.31);else{box(body,steel05,0,.526,f0+.13,1.523,.567,.064);box(body,steel05,0,.417,r0-.275,1.545,.302,.058)}
panel(13);skin(body,paint,22,25,(u,v)=>{let z=mix(bare?r0:f0,L,v),x=(u*2-1)*width(z)*.812;return [x,hoodY(z,x),z]});
const flank=(z,v)=>width(z)-.056*Math.pow(1-v,4)+.007*Math.sin(v*pi)-.012*Math.pow(v,6);
for(let s of [-1,1]){
// Build each rolled wheel opening from a continuous section. The ends turn down
// into the sill, while the inner edge returns towards the wheel tub.
const R=.367,skirtY=c.kit?.125:.173;
const archX=(z,alt)=>width(z)+.014+.009*Math.sin(alt*4);
for(let ax of [-1,1]){
 panel((ax<0?1:3)+(s>0?1:0));let centre=ax*Z;
 // Full rounded arch with vertical legs and a dark inner liner.
 function border(t,r){
  if(t<0)return [centre-r,mix(y0,skirtY,-t)];
  if(t>1)return [centre+r,mix(y0,skirtY,t-1)];
  return [centre-r*Math.cos(pi*t),y0+r*Math.sin(pi*t)]
 }
 for(let [left,right,N] of [[-1,0,4],[0,1,44],[1,2,4]]){
  const A=[[.003,-.045],[0,-.013],[.003,-.004],[.009,.002],[.018,.003],[.028,-.001],[.039,-.012],[.051,-.02]];
  skin(body,paint,N,A.length-1,(u,v)=>{
   let [offset,x]=A[Math.round(v*(A.length-1))],[z,y]=border(mix(left,right,u),R+offset);
   return[s*(archX(z,y)+x),y,z]});
  skin(body,0x0c1015,N,3,(u,v)=>{
   let [z,y]=border(mix(left,right,u),R+.002);
   return[s*(archX(z,y)-.031-.282*v),y,z]});
 }
 skin(body,paint,44,7,(u,v)=>{
   let [z,b]=border(u,R+.05);
   return [s*mix(archX(z,b)-.019,width(z)-.012,v),mix(b,top(z)-.057,v),z]
 });
}
for(let [a,b] of [[-L,-Z-R-.049],[-Z+R+.049,Z-R-.049],[Z+R+.049,L]]){
 let outer=Math.abs((a+b)*.5)>Z;panel((outer?(a<0?1:3):5)+(s>0?1:0));
 skin(body,paint,outer?22:47,16,(u,v)=>{
 let z=mix(a,b,u),y=mix(skirtY,top(z)-.057,v),t=Math.abs(Math.abs(z)-Z);
 let x=flank(z,v);
 let end=clamp((t-R-.05)/.077,0,1);end=end*end*(3-2*end);
 x=mix(y<=y0?archX(z,y)-.019:mix(archX(z,y0)-.019,width(z)-.012,(y-y0)/(top(z)-.057-y0)),x,end);
 if(outer){
 let fade=clamp(((z<0?.542:.567)-y)*41,0,1)*end;
 x-=fade*.092; x-=.059*clamp((Math.abs(z)-L+.131)/.131,0,1)**2*clamp((top(z)-.049-y)/.072,0,1);
 }
 return [s*x,y,z]});
}
panel(0);
// The painted sill continues under the doors and rises into both wheel returns.
if(c.kit)skin(body,paint,36,13,(u,v)=>{
 let z=(2*u-1)*(Z-R-.018),t=Math.cos(v*2*pi),y=.196+.081*Math.sin(v*2*pi)+.029*(2*u-1)**8;
 return [s*(width(z)-.017+.054*t+.024*(.23-y)),y,z]});
skin(body,paint,64,7,(u,v)=>{let z=mix(-L,L,u),x=s*mix(width(z)-.012,width(z)*.811,1-Math.cos(v*pi/2));return[x,mix(top(z)-.057,hoodY(z,x),Math.sin(v*pi/2)),z]});
path(body,blackline,.005,12,u=>{let z=mix(f0,-L+.03,u),x=s*width(z)*.81;return[x,hoodY(z,x)+.004,z]});
path(body,paint,.011,24,u=>{let z=mix(-L+.04,L-.04,u);return[s*(width(z)-.008),top(z)-.07,z]});
panel(s<0?5:6);for(let pos of coupe?[-.82,.64]:[-.884,.091,.901]){
path(body,blackline,.0034,10,u=>{let z=pos-u*u*.056;return [s*(flank(z,u)+.004),mix(.21,top(z)-.056,u),z]});
if(pos>0){cap(body,trim,s*(w+.007),.747,pos-.175,.014,.026,.107);cap(body,paint,s*(w+.023),.749,pos-.175,.015,.017,.089)}}
if(hachi){
 for(let [a,b] of [[-L+.07,-Z-.371],[-Z+.372,Z-.372],[Z+.371,L-.018]]){
 panel((a< -Z?1:b>Z?3:5)+(s>0?1:0));skin(body,trim,21,2,(u,v)=>{let z=mix(a,b,u);return [s*(width(z)+.014),.394+v*.106,z]});
 path(body,trim,.008,20,t=>{let z=mix(a,b,t);return [s*(width(z)+.014),.358,z]})}
 panel(0);box(body,trim,s*(w+.025),.283,0,.041,.045,2*Z-.76);
 if(c.kit)box(body,paint,s*(w+.054),.164,0,.085,.077,2*Z-.748)
}
if(!coupe){
 for(let q of [-1,1])path(body,silver,.007,18,u=>{let z=mix(-.925,.929,u);return [s*(width(z)+.014),.47+q*.015,z]});
 path(body,i===0?paint:trim,.015,18,u=>{let z=mix(-.923,.926,u);return [s*(width(z)+.016),.47,z]});
 cap(body,amber,s*(width(-1.891)+.012),.581,-1.891,.012,.021,.071);
 
 if(s===1)path(body,trim,.0027,40,u=>{let z=1.846+.10*Math.cos(2*pi*u);return [s*(width(z)+.007),.691+.084*Math.sin(2*pi*u),z]})
 }
let side=(u,v)=>[s*(w-.072-.154*v-(.038-.026*v)*(u*2-1)**4+.026*Math.sin(pi*v)),mix(top(mix(f0,r0,u))+.012,H-.035,v),mix(mix(f0,f1,v),mix(r0,r1,v),u)];
panel(s<0?9:10);skin(body,windows,22,8,side);panel(0);if(!coupe)path(body,silver,.007,24,t=>side(t,.046));
for(let t of [0,1]){path(body,paint,t?.041:.026,10,v=>side(t,v));path(body,t?paint:silver,t?.022:.012,18,u=>side(u,t))}
path(body,blackline,.012,17,t=>side(t,.025));
 path(body,trim,.012,17,t=>side(t,.947));
 let p=coupe?.65:.47;
path(body,trim,.042,9,v=>side(p,v));
if(i===0)path(body,paint,.032,11,v=>{let b=side(p,v);b[0]+=s*.022;return b});
for(let q of [-1,1])path(body,trim,.006,12,v=>side(p+q*(.016+.011*v),v));
skin(body,paint,6,6,(u,v)=>side(1-u*(i===0?.122+.081*v:.087+.055*v),v).map((n,j)=>j===0?n+s*.006:n));
for(let end of [0,1]){
 let a=end?r0:f0,b=end?r1:f1;
 skin(body,paint,4,14,(u,v)=>{
 let start=side(end,v),finish=[s*(w-.11-.154*v),mix(top(a)+.012,H-.035,v),mix(a,b,v)];
 return start.map((p,j)=>mix(p,finish[j],u)+(j===0?s*.012:j===1?.013:end?.014:-.014)*Math.sin(u*pi))
 });
 path(body,trim,.014,14,v=>[s*(w-.11-.154*v),mix(top(a)+.012,H-.035,v),mix(a,b,v)]);
 cap(body,paint,s*(w-.24),H-.036,b,.033,.024,.044);
 cap(body,paint,s*(w-.10),top(a),a,.055,.026,.057);
 }
 path(body,paint,.029,22,u=>[s*(w-.228),H-.035,mix(f1,r1,u)]);
 if(!coupe)path(body,trim,.011,8,v=>side(.815+.04*v,v));
panel(s<0?11:12);line(body,trim,.033,[[s*.771,.951,-.826],[s*.921,.96,-.792],[s*(w+.098),.981,-.754]]);
let shell=group(body,s*(w+.093),.993,-.777);shell.rotation.y=-s*.24;
curvedBox(shell,paint,0,0,0,.231,.131,.153,.045);
curvedBox(shell,trim,0,.001,.056,.214,.116,.058,.027);
curvedBox(shell,silver,0,.002,.073,.193,.094,.035,.017)
}
panel(7);for(let s of [-1,1]){let wiper=box(body,trim,s*.334,top(f0)+.079,f0-.014,.537,.013,.027);wiper.rotation.y=-.065}
for(let [a,b,back] of [[f0,f1,false],[r0,r1,true]]){
let screen=(u,v)=>{let l=u*2-1;return[l*(w-.11-.154*v),mix(top(a)+.012,H-.035,v)+.041*(1-l*l),mix(a,b,v)+(back?1:-1)*.095*(1-l*l)]};
panel(back?8:7);skin(body,windows,22,9,screen);
for(let h of [0,1])path(body,trim,.016,24,u=>screen(u,h));
 for(let edge of [0,1])path(body,trim,.014,16,t=>screen(edge,t));
 path(body,paint,.019,24,u=>{let p=screen(u,1);p[1]+=.011;p[2]+=back?-.009:.009;return p});
if(back){for(let t=1;t<9;t++)path(body,0x263039,.0013,10,u=>screen(u,t/10))}
else for(let t of [.12,.51])path(body,trim,.009,9,u=>screen(t+u*.36,.058+.034*u))
}
panel(0);skin(body,paint,24,16,(u,v)=>{let x=2*u-1;return [x*(w-.24),H-.036+.053*(1-x*x)+.03*Math.sin(v*pi),mix(f1-.1*(1-x*x),r1+.1*(1-x*x),v)]});
for(let a of [-1,1]){
panel(a<0?15:14);
if(i!==0||a===1)skin(body,paint,36,4,(u,v)=>{let x=(u*2-1)*(width(L)-.005),z=a*(L+.055-.081*(x/.85)**4-.076);return[x,mix(top(a*L)+.008,hoodY(a*(L-.04),x),v),mix(z,a*(L-.04),v)]});
for(let s of [-1,1]){
if(i!==0||a===1)skin(body,paint,12,8,(u,v)=>{let x=(width(L)-.052+.02*Math.sin(v*pi)),z=L+.055-.081*(x/.85)**4-.038-.038*Math.pow(2*v-1,4);return [s*mix(x,flank(a*L,v)-.025,u),mix(a<0?.487:.51,top(a*L)-.055,v),a*mix(z,L-.041,u)]});

}
let end=(x,y,b=0)=>[x,y,a*(L+.055-.081*(x/.85)**4+b)];
let face=(col,x1,x2,y1,y2,b=0,r=0)=>skin(body,col,18,4,(u,v)=>{let x=mix(x1,x2,u);return end(x,mix(y1,y2,v)+r*(Math.abs(x)-.38),b)});
let base=a===1?top(L):top(-L);
if(i!==0||a===1)skin(body,paint,32,12,(u,v)=>{let x=(u*2-1)*(width(L)-.012+.009*Math.sin(v*pi));return end(x,mix(a<0?.487:.51,base+.008,v),-.038-.038*Math.pow(2*v-1,4))});
if(i===0&&a<0){
 // One continuous cross-section for the complete front, parametrised by the
 // distance around the wing. All height datums are independent of this curve.
 const joint=.548,lowBeam=.567,highBeam=.731,bend=.713,returnAt=1.066;
 function nose(k,t,y,d=0){
  let x=t,z=L+.064-.009*(t/bend)**2,nx=0,nz=1;
  if(t>bend){
   let u=clamp((t-bend)/(returnAt-bend),0,1),v=1-u;
   let A=width(L-.225)+.014,B=A-.022;
   x=bend*v**3+3*(bend+.127)*u*v*v+3*B*u*u*v+A*u**3;
   z=L+.055*v**3+3*.052*u*v*v-3*.067*u*u*v-.225*u**3;
   let angle=Math.atan2(.003*v*v+2*.119*u*v+.158*u*u,.127*v*v+2*(B-bend-.127)*u*v+.022*u*u);
   nx=Math.sin(angle);nz=Math.cos(angle);
   if(t>returnAt){
    let h=clamp((t-returnAt)/.361,0,1);
    z=mix(L-.225,Z+.413,h);x=width(z)+.014-.011*h*h;
    nx=1;nz=0;d*=1-h*h
   }
  }
  return[k*(x+d*nx),y,-z-d*nz]
 }
 const profile=c.kit?[[.121,-.044],[.119,.022],[.126,.034],[.139,.034],[.16,.024],[.221,.009],[.307,.009],[.376,.015],[.422,.018],[.493,.014],[.521,.01],[.536,.005],[.543,-.002],[joint,-.009],[joint,-.021]]:
 [[.17,-.045],[.172,-.008],[.195,.006],[.329,.01],[.421,.016],[.495,.014],[.526,.01],[.543,-.001],[joint,-.01],[joint,-.021]];
 let glazing=tex(768,192,(ctx,W,H)=>{
 let grad=ctx.createLinearGradient(0,0,0,H);
 for(let [t,col] of [[0,'#67737a'],[.084,'#dbe6ea'],[.179,'#bbc7ce'],[.43,'#a4aeb6'],[.51,'#8e98a2'],[.62,'#d7e2e8'],[.88,'#f5f8f6'],[1,'#778690']])grad.addColorStop(t,col);
 ctx.fillStyle=grad;ctx.fillRect(0,0,W,H);
 for(let x of [115,365]){
 let g=ctx.createRadialGradient(x,97,5,x,97,105);
 g.addColorStop(0,'#ffffffe6');g.addColorStop(.4,'#e3eaeba3');g.addColorStop(.65,'#2435452b');g.addColorStop(.91,'#faffff60');g.addColorStop(1,'#dddddd00');
 ctx.fillStyle=g;ctx.fillRect(x-110,0,220,H)
 }
 for(let x=0;x<W;x+=x<475?17:8){ctx.fillStyle='#13223034';ctx.fillRect(x,0,2,H);ctx.fillStyle='#ffffff82';ctx.fillRect(x+3,0,2,H)}
 for(let y=8;y<H;y+=13){ctx.fillStyle='#2334403b';ctx.fillRect(0,y,W,1.8);ctx.fillStyle='#ffffff78';ctx.fillRect(0,y+2,W,1)}
 for(let x of [231,488]){ctx.fillStyle='#223137a3';ctx.fillRect(x,0,6,H);ctx.fillStyle='#f0f3f5';ctx.fillRect(x+6,0,3,H)}
 });
 const glassLight=new T.MeshBasicMaterial({map:glazing,side:T.DoubleSide});lens.userData.glassLight=glassLight;
 let rounded=(h,r)=>r-Math.sqrt(Math.max(0,r*r-Math.max(0,r-h)**2));
 for(let k of [-1,1]){
  skin(body,paint,88,profile.length-1,(u,v)=>{let [y,d]=profile[Math.round(v*(profile.length-1))];return nose(k,u*1.427,y,d)});
  path(body,0x35393e,.0028,80,t=>nose(k,t*1.427,joint,-.009));
  skin(body,paint,77,5,(u,v)=>nose(k,u*1.072,mix(joint+.001,highBeam+.006,v),-.014+.008*Math.sin(pi*v)));
  skin(body,paint,74,8,(u,v)=>{
   let t=u*1.072,p=nose(k,t,highBeam+.004,-.01),f=clamp((t-bend)/.359,0,1);
   let X=p[0]*(1-.032*f),Z=p[2]+.106-.072*f;
   return [mix(p[0],X,v),mix(p[1],hoodY(Z,X)-.003,v)+.004*Math.sin(pi*v),mix(p[2],Z,v*v)]});
  function panelFace(color,start,end,bot,top,d,rad,taper=0,n=40){
   return skin(body,color,n,16,(u,v)=>{
    let y=mix(bot,top,.5-.5*Math.cos(pi*v)),edge=rounded(Math.min(y-bot,top-y),rad);
    return nose(k,mix(start+(start?edge:0)+taper*(y-bot)/(top-bot),end-edge,u),y,d)
   })
  }
  panelFace(silver,0,.334,lowBeam,highBeam,.002,.014);
  panelFace(trim,0,.323,lowBeam+.009,highBeam-.009,.005,.01);
  for(let n=0;n<4;n++){
   let y=lowBeam+.029+n*.035;
   panelFace(silver,0,.32,y,y+.0052,.008,.001,0,14)
  }
  panelFace(trim,.337,1.041,lowBeam,highBeam,.005,.019,.016);
  panelFace(silver,.343,1.033,lowBeam+.005,highBeam-.005,.008,.016,.016);
  let glassMesh=panelFace(glassLight,.351,1.024,lowBeam+.012,highBeam-.012,.012,.013,.016);
  let coords=[];for(let j=0;j<=16;j++)for(let q=0;q<=40;q++)coords.push(q/40,.5-.5*Math.cos(pi*j/16));
  glassMesh.geometry.setAttribute('uv',new T.Float32BufferAttribute(coords,2));
  for(let x of [.455,.651])halos.push(glow(body,k*x,.646,-L-.102,.611,0xffefd6));
  panelFace(trim,0,.497,.204,.369,.021,.022,0,19);
  for(let j=0;j<9;j++)panelFace(j%2?0x858d93:0x535f68,0,.429,.222+.015*j,.229+.015*j,.022,.002,0,12);
  panelFace(0x282e33,.529,.797,.234,.361,.02,.018);
  panelFace(silver,.536,.789,.241,.354,.022,.014);
  panelFace(lens,.546,.671,.251,.344,.024,.009);
  panelFace(amber,.674,.78,.251,.344,.025,.009);
  for(let j=0;j<5;j++)panelFace(0xd98836,.688+.019*j,.691+.019*j,.258,.337,.026,.001,0,2);
  if(c.kit){
   // Continuous front lip, rolled outer edge and the two upswept returns.
   const lipSection=[[.146,.018],[.139,.046],[.124,.069],[.113,.079],[.096,.083],[.085,.076],[.082,-.013],[.122,-.031],[.146,.018]];
   skin(body,paint,88,lipSection.length-1,(u,v)=>{
    let t=u*1.418,[y,d]=lipSection[Math.round(v*(lipSection.length-1))];
    let corner=Math.exp(-((t-.815)**2)/.093);
    return nose(k,t,y+.034*Math.pow(u,7)-.011*corner,d+.02*corner)
   });
   path(body,trim,.006,55,u=>nose(k,u*1.388,.092+.03*u**7-.011*Math.exp(-((u*1.388-.815)**2)/.093),.084+.018*Math.exp(-((u*1.388-.815)**2)/.093)));
   skin(body,paint,52,10,(u,v)=>{
    let t=.496+u*.927,h=.16+.063*Math.sin(pi*u)**.52+.051*Math.sin(pi*u)**5;
    return nose(k,t,mix(.104+.021*u**5,h,v),.018+(.063-.028*v)*Math.sin(pi*u)**.62+.016*Math.sin(pi*v))
   });
   panelFace(blackline,.566,.755,.14,.196,.091,.012);
   panelFace(0x48515e,.579,.743,.144,.151,.093,.003);
   path(body,paint,.011,21,u=>nose(k,mix(.521,.853,u),.21+.028*u**3,.067+.018*u))
  }

 }
 continue
}
// A continuous half bumper wraps the corner and becomes the wheel return.
let bh=a<0?.524:.548;
let outline=c.kit?[[.126,-.035],[.119,.024],[.124,.033],[.139,.034],[.166,.021],[.214,.008],[.295,.006],[.35,.007],[.39,.015],[.418,.018],[.449,.015],[bh-.031,.004],[bh-.006,-.009],[bh,-.016],[bh+.009,-.052]]:[[.18,-.045],[.172,-.016],[.196,-.003],[.261,.004],[.353,.009],[.391,.012],[.429,.019],[bh,-.016],[bh+.008,-.052]];
function bumperPoint(k,t,height,bulge){
 let x=.762,z=L+.055-.081*(x/.85)**4+bulge;
 let z2=L-.205,x2=width(z2)+.018+bulge*.55;
 if(t<0)return end(k*x*(1+t),height,bulge);
 if(t>1){
 let u=t-1,Zb=mix(z2,Z+.409,u),w=width(Zb);
 let a0=w+.018+bulge*.55;
 let a1=w+.006-.015*clamp((height-y0)/.59,0,1);
 return [k*mix(a0,a1,u*u),height,a*Zb]
 }
 let r=1-t;
 return [k*(x*r*r+2*r*t*(x2-.019)+x2*t*t),height,a*(r*r*z+2*r*t*(z-.022)+z2*t*t)]
}
for(let k of [-1,1]){
 skin(body,paint,66,outline.length-1,(u,v)=>{let [y,b]=outline[Math.round(v*(outline.length-1))];return bumperPoint(k,3*u-1,y,b)});
 path(body,0x44484c,.003,48,t=>bumperPoint(k,3*t-1,bh,-.01));
 if(c.kit)path(body,paint,.008,48,t=>bumperPoint(k,3*t-1,.136,.035));
 if(hachi){
 skin(body,trim,55,7,(u,v)=>bumperPoint(k,3*u-1,mix(.32,.454,v),.036));
 }
}
// A single curved lens from the grille to the side indicator. Its return and
// the painted eyebrow use the same spline, including the tangent at the join.
function optic(sign,rear){
 const mark=i===0,entry=rear?(hachi?.32:ch?.294:.226):mark?.304:ch?.271:.157;
 const roof=rear?(mark?.784:ch?.827:.795):base-.012;
 const floor=rear?(mark?.663:ch?.594:.609):roof-(mark?.167:ch?.151:.128);
 const join=.66,cut=(join-entry)/(.734+join*.22),run=rear?.358:mark?.235:.277;
 function pt(u,v,d){
  let x,z,linear=Math.min(1,u/cut),e=Math.max(0,(u-cut)/(1-cut)),q=1-e;
  let left=entry+(rear?.018:mark?.052:ch?.022:.025)*v;
  let apex=L+.055-.081*(join/.85)**4,side=width(L-run)+.016;
  if(u<cut){x=mix(left,join,linear);z=L+.055-.081*(x/.85)**4}
  else{
   x=join*q**3+3*q*q*e*(join+.173)+3*q*e*e*(side-.011)+side*e**3;
   z=apex*q**3+3*q*q*e*(apex-.026)+3*q*e*e*(L-run+(rear?.232:.172))+(L-run)*e**3
  }
  let f1=clamp(e*1.49,0,1)*pi/2;
  let y=mix(floor,roof,v)+(rear?.024:(ch?.041:.013))*linear+e*e*(rear?.018:.036)+.006*Math.sin(pi*u);
  y+=(1-2*v)*(.016*((1-u)**24+u**22)+.008*e);
  return [sign*(x+Math.sin(f1)*d),y,a*(z+Math.cos(f1)*d)]
 }
 let cover=(c,u0,u1,v0,v1,d,nu=36)=>skin(body,c,nu,6,(U,W)=>{
 let v=mix(v0,v1,W),u=mix(u0,u1,U),k=(v-.5)*2;
 u+=.012*(1-2*u)*k**6;
 return pt(u,v,d+.005*(1-k*k))});
 cover(trim,0,1,0,1,.012);
 cover(rear?0x790d1a:silver,.006,.994,.044,.952,.014);
 if(rear){
  skin(body,paint,36,8,(u,v)=>{
   let [X,Y,Z]=pt(u,1,.01-.009*v),e=clamp((u-cut)/(1-cut),0,1);
   let shift=clamp((u-cut+.09)/.4,0,1);
   return [X*(1-(.035+.067*shift)*v*v),mix(Y,hoodY(clamp(Z-.073,L-.44,L),X)-.023*e,v)+.008*Math.sin(pi*v),Z-.073*v]});
  skin(body,paint,36,6,(u,v)=>{
   let [X,Y,Z]=pt(u,0,.01-.009*v);
   return [X,mix(Y,bh-.009,v),Z-.018*v]});
  cover(tail,.015,.986,.119,.872,.02);
  for(let j=0;j<4;j++)cover(0x9e1521,.015,.985,.18+.194*j,.204+.194*j,.022);
  cover(0xff847e,.034,.966,.79,.819,.023);
  cover(0x6a1016,.372,.379,.043,.953,.026,3);
  if(!mark&&!hachi)cover(0xffd695,.024,.18,.184,.433,.026,10);
  glow(body,sign*.55,.722,L+.102,.53,0xe01219);return
 }
 cover(dark,.016,.983,.098,.897,.018);
 cover(lens,.031,.708,.156,.863,.021);
 cover(silver,.714,.974,.116,.901,.021);
 cover(0xc9d1d2,.751,.958,.179,.825,.023);
 cover(mark?0xb7bfc6:amber,.805,.946,.33,.655,.026);
 for(let j=0;j<5;j++)cover(j<2?0x89949d:0xc2cbcd,.031,.972,.162+j*.146,.184+j*.146,.025);
 for(let j=0;j<13;j++)cover(0x9ca5ac,.043+j*.051,.048+j*.051,.152,.868,.026,3);
 for(let u of [.316,.71])cover(0x6b7479,u,u+.011,.081,.919,.027,3);
 cover(silver,.035,.969,.874,.917,.029);
 for(let j=0;j<2;j++){
 let [x,y,z]=pt(.153+j*.225,.514,.035);
 if(!mark){
  let r=(ch?.059:.048)*(j?.92:1);
  cap(body,silver,x,y,z,.073,r+.003,.013);
  cap(body,trim,x,y,z-.007,.061,r-.005,.014);
  cap(body,lens,x,y,z-.012,.048,r-.016,.014)
 }
 halos.push(glow(body,x,y,z-.037,.431,0xffefd6))
 }
 // Rounded bonnet edge, lower lip and wing continue up to the glazing.
 skin(body,paint,38,7,(u,v)=>{
 let [X,Y,Z]=pt(u,1,.009-.041*v),r=clamp((u-cut)/(1-cut),0,1);
 return [X*(1-.016*v*r),mix(Y,hoodY(clamp(Z+.035,-L,-L+.31),X),v)+.007*Math.sin(pi*v),Z+.029*v]});
 skin(body,paint,38,7,(u,v)=>{
 let [X,Y,Z]=pt(u,0,.009-.027*v);
 return [X,mix(Y,bh-.003,v),Z+.015*v]});
}
if(i===0&&a===1){
 // A continuous satin garnish below each narrow stop light, with a white centre.
 face(paint,-.754,.754,.553,.596,.008);
 face(0x5f666e,-.755,.755,.591,.658,.014,.017);
 face(silver,-.755,.755,.609,.652,.022,.017);
 face(paint,-.251,.251,.654,.81,.006);
 path(body,0x44484a,.003,32,t=>end(mix(-.757,.757,t),.567,.014));
 for(let s of [-1,1]){
 optic(s,true);
 path(body,0x50535b,.003,10,t=>end(s*(.574+.019*t),.806+.092*t,.008-.077*t));

 
 }
 if(c.kit)face(paint,-.763,.763,.12,.146,.029);
 let x=.573;
 tube(body,silver,x,.181,L-.004,.073,.281,disk).rotation.x=pi/2;
 tube(body,0x101217,x,.181,L+.138,.062,.003,disk).rotation.x=pi/2;
 let lip=new T.Mesh(new T.TorusGeometry(.067,.006,8,36),silver);lip.position.set(x,.181,L+.14);body.add(lip);
 continue
}
if(a<0&&hachi){
 face(blackline,-.804,.804,.421,.569,.013);
 face(trim,-.819,.819,.288,.464,.033);
 face(0x080b10,-.814,.814,.470,.495,.032);
 face(0x101419,-.714,.714,.196,.305,.045);
 face(blackline,-.515,.515,.214,.39,.057);
 face(0x0d1117,-.362,.362,.49,.559,.046);
 for(let j=0;j<5;j++)face(0x37414c,-.497,.497,.226+j*.032,.231+j*.032,.06);
 for(let s of [-1,1]){
 face(0x11151c,s*.598,s*.794,.188,.291,.051);
 face(trim,s*.529,s*.807,.324,.434,.038);
 face(0xb34728,s*.56,s*.786,.341,.406,.047);
 face(amber,s*.581,s*.772,.369,.403,.049);
 face(0xffc690,s*.554,s*.594,.347,.402,.052);
 box(body,trim,s*.811,.384,-L+.192,.044,.177,.49);
 box(body,0xe06a30,s*.835,.52,-L+.196,.012,.054,.143);
 box(body,blackline,s*.806,.519,-L+.152,.035,.078,.306);
 box(body,trim,s*.789,.21,-L+.087,.124,.144,.264);
 let x=s*.568,z=-L+.437,y=hoodY(z,x);
 for(let [a,b,c,d] of [[-.17,0,.17,0],[-.17,-.354,.17,-.354],[-.17,0,-.17,-.354],[.17,0,.17,-.354]])
 path(hood,blackline,.004,9,t=>{let X=x+mix(a,c,t),Z=z+mix(b,d,t);return [X,hoodY(Z,X)-top(f0)+.002,Z-f0]});
 let hinge=group(body,x,y+.009,z);hinges.push(hinge);
 // The top of each lifting pod follows the contour of the bonnet when folded.
 let pod=group(hinge,0,.097,-.185);pod.rotation.x=.482;
 box(pod,0x0b1016,0,-.105,0,.336,.207,.403);
 box(pod,trim,0,-.01,0,.346,.023,.421);
 box(pod,paint,0,.003,0,.34,.016,.411);
 let f=group(hinge,0,.103,-.384);f.rotation.x=-.014;
 box(f,0x070b0e,0,0,.03,.337,.222,.08);
 box(f,trim,0,-.028,.012,.308,.215,.067);
 box(f,silver,0,-.012,-.022,.24,.167,.019);
 box(f,blackline,0,-.012,-.036,.227,.157,.012);
 box(f,lens,0,-.012,-.044,.201,.135,.009);
 let proj=tube(f,silver,0,-.011,-.049,.063,.01,disk);proj.rotation.x=pi/2;
 let beam=tube(f,lens,0,-.011,-.055,.052,.009,disk);beam.rotation.x=pi/2;
 let circle=new T.Mesh(new T.TorusGeometry(.051,.008,6,24),mat(0xc9d2d6));circle.rotation.y=pi;circle.position.set(0,-.011,-.059);f.add(circle);
 for(let k of [-1,1])box(f,0xe7eeed,k*.084,-.011,-.052,.006,.13,.004);
 halos.push(glow(f,0,-.01,-.109,.87,0xfff8ec));
 }
 sign(body,'TRUENO',0,.52,-L-.11,.243,.045,'#11151a','#dadee2',pi);
 sign(body,'А 086 БК   72',0,.313,-L-.131,.469,.109,'#f5f4e8','#151922',pi);
 continue
}
if(a<0){
face(blackline,-.47,.47,.216,.373,.02);
for(let k=0;k<4;k++)face(0x475161,-.458,.458,.239+.034*k,.243+.034*k,.026);
let B=ch?.269:coupe?.18:.338,Y=base-(ch?.166:.195);
face(trim,-B,B,Y,base-.009,.003);
if(!coupe)for(let k=0;k<5;k++)face(ch?0x394251:silver,-B+.018,B-.018,Y+.023+k*.031,Y+.03+k*.031,.018);
cap(body,silver,0,Y+.084,-L-.081,.03,.047,.009);
for(let s of [-1,1]){
optic(s,false);
face(trim,s*.512,s*.767,.229,.351,.024);face(silver,s*.524,s*.761,.238,.342,.03);
face(blackline,s*.535,s*.753,.249,.331,.033);face(lens,s*.551,s*.713,.255,.319,.035);
face(amber,s*.714,s*.743,.254,.32,.037)
}
}else if(hachi){
 face(blackline,-.804,.804,.481,.837,.013);
 face(trim,-.81,.81,.503,.806,.017);
 face(0x080b0f,-.814,.814,.448,.509,.025);
 face(paint,-.816,.816,.332,.447,.027);
 face(trim,-.822,.822,.29,.326,.032);
 face(paint,-.82,.82,.194,.287,.019);
 face(blackline,-.59,.59,.131,.239,.038);
 face(0x3e424b,-.31,.31,.663,.673,.026);
 for(let s of [-1,1]){
 face(0x601221,s*.313,s*.819,.555,.79,.028);
 face(tail,s*.322,s*.809,.573,.775,.034);
 face(0x981920,s*.327,s*.802,.564,.585,.04);
 face(0x811522,s*.704,s*.709,.572,.777,.042);
 face(0x641723,s*.324,s*.809,.676,.685,.043);
 face(0xff9f58,s*.752,s*.804,.587,.671,.045);
 face(0xe5e5e2,s*.333,s*.394,.585,.654,.044);
 for(let l=0;l<10;l++)face(0xaf222a,s*(.415+l*.028),s*(.419+l*.028),.59,.774,.041);
 face(0x71212a,s*.604,s*.772,.328,.351,.041);
 box(body,trim,s*.794,.44,L-.224,.048,.108,.491);
 box(body,paint,s*.793,.232,L-.219,.081,.197,.492);
 box(body,trim,s*.792,.688,L-.082,.047,.246,.21);
 optic(s,true);

 }
 sign(body,'T R U E N O',.137,.717,L+.087,.233,.038,'#151921','#d3d4d7');
 sign(body,'GT  APEX',-.182,.603,L+.087,.167,.031,'#151921','#bfc1c8');
 box(body,trim,0,.335,L+.092,.411,.242,.051);
 const num=tex(400,224,(a,w,h)=>{
 a.fillStyle='#f8f6ee';a.fillRect(0,0,w,h);a.strokeStyle='#161a24';a.lineWidth=7;a.strokeRect(7,7,w-14,h-14);
 a.textAlign='center';a.fillStyle=a.strokeStyle;a.font='bold 119px Arial';a.fillText('А 086',200,117,344);a.font='bold 83px Arial';a.fillText('Б К   72',198,202,353);
 for(let x of [23,377])for(let y of [26,196]){a.beginPath();a.arc(x,y,6,0,2*pi);a.fill()}
 });
 shape(body,new T.PlaneGeometry(.384,.216),new T.MeshBasicMaterial({map:num}),0,.342,L+.123,1,1,1);
 for(let j=0;j<2;j++){let x=-.642+.128*j;
 tube(body,silver,x,.184,L+.052,.063,.291,disk).rotation.x=pi/2;
 tube(body,trim,x,.184,L+.197,.052,.008,disk).rotation.x=pi/2;
 cap(body,0x08090a,x,.184,L+.203,.047,.047,.003)}
 continue
}else{
face(dark,-.287,.287,.555,.79,.003);
if(i===0)face(0x7f1218,-.726,.726,.758,.838,.02);
for(let s of [-1,1]){
optic(s,true);
if(ch){
 for(let j=0;j<2;j++){
 let x=s*(.408+.191*j),z=end(x,.71,.038)[2];
 cap(body,0x450f18,x,.716,z,.094,.096,.019);
 cap(body,tail,x,.716,z+.009,.081,.082,.021);
 cap(body,0x921625,x,.716,z+.021,.055,.055,.016);
 cap(body,tail,x,.716,z+.026,.036,.035,.017);
 for(let k=0;k<16;k++)cap(body,0xcc3b44,x+.068*Math.cos(k*pi/8),.716+.068*Math.sin(k*pi/8),z+.025,.006,.006,.004)
 }
}else{
 for(let k=0;k<3;k++)face(0x45121d,s*.302,s*.697,.622+k*.059,.636+k*.059,.039,.036);
}
face(0x92202d,s*.523,s*.702,.275,.304,.018)
}
for(let j=0;j<2;j++){let pipe=tube(body,silver,-.687+.122*j,.162,L+.087,.059,.21);pipe.rotation.x=pi/2;tube(body,trim,pipe.position.x,.162,L+.2,.047,.016).rotation.x=pi/2}
}
sign(body,'Р 0'+(77+i*11)+' ВК  72',0,a<0?.414:.65,a*(L+.083),.49,.119,'#f5f4e8','#151922',a<0?pi:0)
}
panel(13);if(c.wing){
 const z=L-.171,deck=hoodY(z,.62);
 if(c.wing===1){
  // A low, body-colour bridge on two integrated feet.
  for(let k of [-1,1]){
   let g=curvedBox(body,paint,k*.676,deck+.032,z,.094,.115,.167,.037);g.rotation.x=.175;
   cap(body,paint,k*.817,deck+.106,z-.025,.035,.034,.127)
  }
  skin(body,paint,42,18,(u,v)=>{
   let x=u*2-1,q=Math.cos(v*pi*2);
   return[x*.825,deck+.116-.018*x**4+.026*Math.sin(v*pi*2)+.021*q,z+.043+q*.134-.072*x**4]});
  curvedBox(body,tail,0,deck+.117,z+.171,.368,.018,.02,.006)
 }else if(c.wing===2){
  // Flared ducktail, flush to the trailing edge of the boot.
  let edge=[[.24,-.018],[.18,.013],[.11,.042],[.03,.089],[-.006,.108],[-.041,.103],[-.016,.031],[.021,-.021],[.24,-.018]];
  skin(body,paint,46,edge.length-1,(u,v)=>{
    let x=2*u-1,[a,b]=edge[Math.round(v*(edge.length-1))],Z=L-a-.092*x**4;
    return [x*(w-.094),hoodY(Z,x*.79)+b*(1-.66*x**8),Z]
  });
  for(let k of [-1,1])cap(body,paint,k*(w-.099),deck+.015,L-.18,.022,.04,.119);
  path(body,trim,.007,38,u=>{let x=2*u-1,Z=L+.038-.092*x**4;return [x*(w-.096),hoodY(Z,x*.79)+.098*(1-.66*x**8),Z]})
 }else{
  let h=deck+.378,span=w+.123;
  for(let k of [-1,1]){
   let x=k*.585;
   curvedBox(body,trim,x,deck+.014,z-.073,.122,.042,.324,.015);
   for(let q of [-1,1]){
    let start=z-.073+q*.108;
    beam(body,trim,V(x,deck+.025,start),V(x,h,z+q*.062),.033,.036);
    cap(body,silver,x+k*.047,deck+.035,start,.009,.008,.01)
   }
   let end=group(body,k*span,h+.026,z);end.rotation.x=-.138;
   curvedBox(end,trim,0,0,0,.026,.153,.332,.012);
   for(let j of [-1,1])cap(end,slv,.015*k,.008,.086*j,.005,.006,.006)
   box(end,paint,.014*k,-.045,0,.004,.013,.302)
  }
  skin(body,trim,40,20,(u,v)=>{let x=2*u-1,q=Math.cos(v*pi*2);
   return[x*span,h+.03*x*x+.019*Math.sin(v*pi*2)+.018*q,z+q*.14]});
  path(body,trim,.012,21,t=>[(t*2-1)*span,h+.036+.03*(t*2-1)**2,z+.137])
 }
}
function bundle(parent,skip=[]){
 const holder=new T.Group();
 for(let m of [...parent.children])if(!skip.includes(m))holder.add(m);
 bake(holder);poolMeshes(holder);pruneEmpty(holder);for(let m of [...holder.children])parent.add(m)
}
if(bare){
 body=outer;
 for(let h of halos)h.removeFromParent();
 for(let p of panels)bundle(p);
 root.removeFromParent();
 return {root,body,panels,paint,wheels,driver}
}
bundle(body,[bay,hood,driver,...hinges]);bundle(driver);for(let h of hinges)bundle(h);bundle(bay);for(let pair of wheels)bundle(pair.wheel);
root.traverse(m=>{if(m.isMesh&&!m.material.transparent&&!m.material.map)m.castShadow=true});let lights=c.lightsOn??(i!==0);
const effects=groundLights(root,L,c);
return {root,body,wheels,tail,hood,bay,hinges,halos,driver,lens,paint,rimcol,effects,headlights:lights,lift:+lights}
}
// Projected light pools follow the vehicle, including remote players.
function groundLights(parent,length,c){
 const head=new T.Color(c.headColor??0xfff1d2),neon=new T.Color(c.neon??0x25caff);
 const mat=new T.ShaderMaterial({
  uniforms:{paintLight:{value:neon},headShade:{value:head},power:{value:0},beamOn:{value:0},extent:{value:length}},
  transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,
  vertexShader:'varying vec2 p;void main(){p=vec2(position.x,-position.y-1.6);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`varying vec2 p; uniform vec3 paintLight,headShade; uniform float power,beamOn,extent;
   void main(){
    vec2 d=abs(p)-vec2(.79,extent-.18);
    float r=length(max(d,vec2(0.)));
    float halo=.75*exp(-r*r*5.2)+.55*exp(-r*r*31.);
    float f=-p.y-extent;
    float q=(abs(p.x)-.59)/(.36+max(f,0.)*.29);
    float cone=smoothstep(-.31,.1,f)*exp(-q*q)*exp(-abs(f)*.57)*(1.-smoothstep(2.4,4.,f));
    gl_FragColor=vec4(sqrt(paintLight)*power*halo+sqrt(headShade)*beamOn*cone*.45,1.);
   }`});
 let mesh=shape(parent,new T.PlaneGeometry(5.8,10.22),mat,0,.063,-1.6,1,1,1);
 mesh.rotation.x=-pi/2;mesh.renderOrder=2;
 let bars=group(parent);let strip=lit(neon);
 for(let k of [-1,1]){
  box(bars,strip,k*.86,.115,0,.025,.02,1.73);
  box(bars,strip,0,.107,k*(length-.064),1.473,.02,.026)
 }
 return {mesh,head,neon,bars,strip,enabled:!!c.under}
}
function setLights(o,c){
 let e=o.effects;e.head.set(c.headColor??0xfff1d2);e.neon.set(c.neon??0x25caff);e.enabled=!!c.under;
 if(typeof c.lightsOn==='boolean')o.headlights=c.lightsOn;
 o.lift=+o.headlights;illuminate(o)
}
function illuminate(o){
 let e=o.effects,up=o.lift>.76;
 e.bars.visible=e.enabled;e.strip.color.copy(e.neon).multiplyScalar(1.6);
 e.mesh.visible=e.enabled||o.lift>.02;
 e.mesh.material.uniforms.power.value=e.enabled?.95:0;
 e.mesh.material.uniforms.beamOn.value=o.lift;
 if(up)o.lens.color.copy(e.head).multiplyScalar(1.4);else o.lens.color.setHex(0xacb4ba);
 const m=o.lens.userData.glassLight;
 if(m){if(up)m.color.copy(e.head).multiplyScalar(2.24);else m.color.setScalar(.864)}
 for(let halo of o.halos){halo.material.color.copy(e.head);halo.material.opacity=.83}
}
let auto=car(save.index,cfg()),state={x:0,z:0,yaw:0,v:0,side:0,spin:0,steer:0},view=0,walking=false,active=false,section=0,held={},msgTime=0,chain=0,grace=0,bank=0,job=1;
let walk=V(),heading=0,pitch=0,look=0,drag=false,jobActive=false;
const spawn=(town=false)=>{Object.assign(state,{x:town?0:-300,z:town?0:-400,yaw:0,v:0,side:0,spin:0,steer:0});walking=false;chain=0;look=0;view=0;held={};last=null;snowRoll=snowPitch=snowH=0;work=0;document.exitPointerLock?.()};
function rebuild(){let old=auto;auto=car(save.index,cfg());disposeCar(old);if(project)installKit();arrange05();persist()}
function disposeCar(obj){obj.root.removeFromParent();obj.root.traverse(m=>{if(m.isMesh&&!m.geometry.userData.iris&&![unit,disk,cyl,cone].includes(m.geometry))m.geometry.dispose();if(m.material&&![...mats.values(),cream,red,lamps,amber,plastic].includes(m.material)){if(m.material.map&&m.material.map!==glowTex&&!m.material.map.isRenderTargetTexture&&!m.material.map.userData.keep)m.material.map.dispose();m.material.dispose();mats.delete(m.material)}})}
function notice(s){$('notice').textContent=s;msgTime=3.4}
function display(o,x,z,yaw,steer,roll,brake,dt){
 o.driver.visible=o!==auto||!walking;
 const to=o.headlights&&!(o===auto&&(hoodOpen||walking&&pending!==cfg().turbo))?1:0;
 o.lift=clamp(o.lift+clamp(to-o.lift,-dt*2.7,dt*2.7),0,1);
 for(let h of o.hinges){h.rotation.x=(o.lift*o.lift*(3-2*o.lift)-1)*.69;h.visible=o.lift>.12}
 for(let h of o.halos)h.visible=o.lift>.76;
 illuminate(o);o.root.position.set(x,0,z);o.root.rotation.y=yaw;o.body.rotation.z=clamp(roll,-.055,.055);o.tail.color.setHex(brake?0xff6b50:0xe32b2c);if(o.lamp)o.lamp.emissiveIntensity=brake?2.5:o.lift>.5?1.1:.25;for(let t of o.wheels){t.mount.rotation.order='YXZ';t.mount.rotation.y=steering33(t,steer)}}
let engine,audio,gain,filter,hiss;
function startSound(){
if(audio){audio.resume();return}audio=new AudioContext();engine=audio.createOscillator();engine.type='sawtooth';gain=audio.createGain();gain.gain.value=0;filter=audio.createBiquadFilter();filter.frequency.value=270;
engine.connect(filter).connect(gain).connect(audio.destination);engine.start();
let src=audio.createBufferSource(),buf=audio.createBuffer(1,audio.sampleRate,audio.sampleRate),d=buf.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
src.buffer=buf;src.loop=true;hiss=audio.createGain();hiss.gain.value=0;let hi=audio.createBiquadFilter();hi.type='highpass';hi.frequency.value=2400;src.connect(hi).connect(hiss).connect(audio.destination);src.start()}
function collision(x,z,r){if(Math.max(Math.abs(x),Math.abs(z))>176)return projectRoad(x,z).dist>6.36-r*.7;return hitsDoor10(x,z,r)||blocked05(x,z,r)||hitsTree(x,z,r)||obstacles.some(b=>Math.abs(x-b.x)<b.w+r&&Math.abs(z-b.z)<b.d+r)}
const freight10=group(scene),tires10=[],coal10=0x202935;
function truck10(){
 let b=(...a)=>box(freight10,...a),red=0xb83829;
 b(coal10,0,.68,0,2.25,.4,7.27);
 curvedBox(freight10,red,0,1.79,-2.62,2.42,2.25,2.16,.14);
 curvedBox(freight10,0x293d4b,0,2.2,-2.64,2.44,1,2.17,.094);
 b(0x151f26,0,1.27,-3.713,1.54,.59,.09);
 for(let i=0;i<5;i++)b(0x8e9fa8,0,1.04+i*.115,-3.767,1.49,.033,.02);
 b(0xced6db,0,2.12,1.19,2.49,2.63,5.25);
 b(0x324760,0,2,3.825,2.45,2.42,.09);
 b(0xff9439,0,1.29,3.884,2.45,.086,.04);
 b(0x151e2a,0,.55,3.79,2.46,.17,.22);
 b(0x151e2a,0,.57,-3.63,2.44,.27,.25);
 for(let s of [-1,1]){
  b(0xf6f2de,s*.98,1.19,-3.724,.36,.25,.06);
  b(coal10,s*1.35,2.44,-3.38,.38,.062,.07);b(coal10,s*1.5,2.21,-3.39,.14,.48,.21);
  b(red,s*1.19,2.12,-3.58,.08,1.15,.095);
  b(0x374963,s*1.25,2.07,1.19,.03,1.06,5.24);
  b(0xef8929,s*1.25,1.44,1.19,.038,.12,5.24);
  b(lit(0xff3420),s*.918,.779,3.847,.51,.19,.09);
  for(let k of [.075,1.118])b(0x96a3b2,k*s,1.99,3.914,.037,2.32,.036);
  for(let z of [-2.49,1.72,2.84]){
   const g=group(freight10,s*1.066,.495,z),wheel=group(g);
   for(let [r,c,w] of [[.498,0x171b21,.408],[.321,0x818e9a,.425],[.18,coal10,.446],[.113,0x99a6ae,.46]])tube(wheel,c,0,0,0,r,w,disk).rotation.z=pi/2;
   tires10.push({mount:g,wheel,a:z<0?-1:.5})
  }
 }
 sign(freight10,'СЕВЕР',0,2.48,3.949,1.97,.545,'#30445b','#fff5dc');
 sign(freight10,'ГРУЗОВЫЕ ЛИНИИ',0,2.02,3.948,1.78,.245,'#30445b','#ffad54');
 sign(freight10,'Т 500 КА',0,.78,3.914,.63,.163,'#ece8dc','#1c2933');
 for(let s of [-1,1])sign(freight10,'СЕВЕР',s*1.278,2.05,1.21,3.3,.855,'#324760','#fff6df',s*pi/2);
 freight10.visible=false
}
truck10();freight10.traverse(m=>{if(m.isMesh)m.castShadow=true});
let truckMode=false,stage10=0,stops10=[],parcel10=[],wait10=0;
const jobs10=document.createElement('div');
jobs10.hidden=true;document.body.appendChild(jobs10);
jobs10.style.cssText='position:fixed;z-index:140;left:50%;top:46%;transform:translate(-50%,-50%);background:#101b28f7;color:white;width:min(410px,84vw);padding:24px;border-radius:17px;border:1px solid #6c8499;font:15px Segoe UI;box-shadow:0 12px 65px #0007';
function board10(show){
 held={};drag=false;jobs10.hidden=!show;if(!show)return;
 document.exitPointerLock?.();lighting.hidden=true;
 jobs10.innerHTML='<small style="letter-spacing:3px;color:#ffaf62">БЕРЁЗОВКА &nbsp; / &nbsp; ДИСПЕТЧЕР</small><h2 style="margin:10px 0 16px">'+(jobActive?'Заказ в работе':'Выбери работу')+'</h2>';
 function option(n,label,tip,fn){
 let btn=document.createElement('button');btn.style.cssText='display:block;width:100%;margin:8px 0;background:#233348;color:white;text-align:left;padding:14px;border:1px solid #425570;border-radius:9px;white-space:normal;cursor:pointer;font:bold 16px Segoe UI';
 btn.innerHTML='<b style="color:#ffb869">'+n+'　</b>'+label+'<div style="font:14px Segoe UI;color:#bdcfe1;margin-top:6px">'+tip+'</div>';btn.onclick=()=>{board10(false);fn()};btn.dataset.n=n;jobs10.appendChild(btn)
 }
 if(!jobActive){
 option('1','Дальнобойщик　·　5 000 ₽','Рабочий грузовик · круг через лес и обратно. После разгрузки вернёшься в гараж.',()=>start10(true));
 option('2','Курьер　·　1 500 ₽','Забери посылку у кассы и отнеси в другой магазин. Можно пешком или на своей машине.',()=>start10(false))
 }else option('0','Отказаться от заказа','Без оплаты'+(truckMode?' · вернуться в гараж':''),()=>end10(false));
 option('J','Закрыть','Вернуться в игру',()=>{})
}
function aim10(){
 const b=parcel10[stage10];
 spots[5]=truckMode?stops10[stage10]:[b.x,b.front-b.side*5.7,b.name];
 job=5;lastUI=0
}
function start10(truck){
 if(jobActive||Math.hypot(state.v,state.side)>1||carry>=0||inHand05||liveTurn||pending!==cfg().turbo)return notice('Остановись, освободи руки и закончи установку');
 if(truck&&!(inBay()||Math.hypot((walking?walk:state).x,(walking?walk:state).z)<18))return notice('Грузовик у гаража  ·  H вернуться');
 jobActive=true;truckMode=truck;stage10=wait10=0;
 if(truck){
  spawn(true);motor=true;manual=false;hoodOpen=false;chosen=0;
  stops10=[[0,-120,'Северный выезд'],[0,-279,'На кольцо • налево']];
  const start=loop.findIndex(p=>Math.abs(p.x)<1.5&&p.z< -275&&p.z> -285);
  for(let i=85;i<loop.length-25;i+=85){
   const p=loop[(start+i)%loop.length];stops10.push([p.x,p.z,'Лесное кольцо'])
  }
  stops10.push([0,-280,'В посёлок'],[0,-120,'К складу'],[0,0,'Разгрузка']);
  notice('Грузовик заведён  ·  W газ   S тормоз   C камера')
 }else{
  let i=[1,4,0,7,3,5,6,2][(save.jobs||0)%8];parcel10=[stores10[i],stores10[i^4]];
  notice('Курьер  ·  E открыть дверь и забрать у кассы')
 }
 aim10()
}
function end10(paid){
 if(!jobActive)return;
 const reward=truckMode?5000:1500,t=truckMode;
 truckMode=jobActive=false;job=1;freight10.visible=false;
 if(t){motor=false;enterGarage()}
 if(paid){save.cash+=reward;save.jobs=(save.jobs||0)+1;persist()}
 notice(paid?'Заказ выполнен   +'+reward.toLocaleString('ru')+' ₽':'Заказ отменён')
}
function step10(dt){
 if(!truckMode)return;
 let [x,z]=spots[5],dist=Math.hypot(state.x-x,state.z-z);
 if(stage10<stops10.length-1){if(dist<17){stage10++;aim10()}return}
 wait10=dist<9&&Math.hypot(state.v,state.side)<.55?wait10+dt:0;
 if(wait10>=2)end10(true)
}
function counter10(){
 const b=indoors10();return b&&Math.hypot(walk.x-b.x,walk.z-b.front+b.side*5.7)<2.33?b:null
}
function use10(act){
 let b=closeDoor10();
 if(b){if(act)b.open=!b.open;return 'E  ·  '+(b.open?'Закрыть':'Открыть')+' дверь   /   '+b.name}
 b=counter10();if(!b)return '';
 if(!jobActive){if(act)board10(true);return 'E  ·  Заказы курьера'}
 if(parcel10[stage10]!==b)return 'Заказ в магазине «'+spots[5][2]+'»';
 let label=stage10?'Передать посылку':'Забрать посылку';
 if(act){if(stage10)end10(true);else{stage10=1;aim10();notice('Посылка получена  ·  '+spots[5][2])}}
 return 'E  ·  '+label
}
function task10(){
 let [x,z,name]=spots[5],p=walking?walk:state,dist=Math.round(Math.hypot(x-p.x,z-p.z));
 let text=truckMode?(stage10===stops10.length-1?'Остановись на 2 с  ·  '+Math.floor(wait10*50)+'%':'Метка '+(stage10+1)+' / '+stops10.length):(stage10?'Передай посылку':'Забери посылку')+'  ·  E у кассы';
 return '<small>'+(truckMode?'ДАЛЬНОБОЙ  ·  5 000 ₽':'КУРЬЕР  ·  1 500 ₽')+'</small><h3>'+name+' · '+dist+' м</h3>'+text
}

// Задевает ли препятствие машина (или грузовик), если поставить её в эту точку.
function bump(x,z,q){return (truckMode?[-1.95,-.65,.65,1.95]:[-1,1]).some(k=>collision(x+k*1.38*Math.sin(q),z+k*1.38*Math.cos(q),truckMode?1.26:.88))}
function nearest(){let a=state,best=Infinity,p;
for(let b of roads){let x=clamp(a.x,b.x-b.w+3,b.x+b.w-3),z=clamp(a.z,b.z-b.d+3,b.z+b.d-3),d=Math.hypot(a.x-x,a.z-z);if(d<best&&!isShopPoint(x,z)&&!bump(x,z,a.yaw)){best=d;p={x,z}}}
let near=projectRoad(a.x,a.z);if(near.dist<best){
 p={x:near.x,z:near.z,yaw:near.yaw+(Math.cos(near.yaw-a.yaw)<0?pi:0)}
}
last=null;Object.assign(a,p,{v:0,side:0,spin:0});walking=false;chain=0}
let manual=false,chosen=0,motor=false,wipe=false,shiftRelease=0,wiper=0;
function selectGear(n){
 if(n<0&&state.v>1||n>0&&state.v<-1)return notice('Сначала остановись');
 let limit=[0,15,28,41,54,76][Math.abs(n)]*3.9/cfg().gear;
 if(n&&Math.abs(state.v)>limit*1.1)return notice('Высокие обороты • сбрось скорость');
 manual=true;chosen=n;shiftRelease=.145;notice('МКПП  ·  '+(n<0?'R':n===0?'Нейтраль':n))
}
function control(cmd){
 if(cmd==='KeyY'&&!walking&&!truckMode){state.steer=0;notice('Колёса прямо');return}
 if(!active||walking)return;
 if(cmd==='KeyI')turnKey()
 if(cmd==='KeyM'){manual=!manual;chosen=manual?gear:0;notice(manual?'МКПП   ·   Q / E   или   1–5, 0, 6':'Автоматическая коробка')}
 if(cmd==='KeyQ'||cmd==='KeyE')selectGear(clamp((manual?chosen:gear)+(cmd==='KeyQ'?-1:1),-1,5));
 if(/^Digit[0-6]$/.test(cmd))selectGear(cmd==='Digit6'?-1:+cmd.slice(-1));
 if(cmd==='KeyP'){wipe=!wipe;notice(wipe?'Дворники включены':'Дворники выключены')}
 if(cmd==='KeyU'){cfg().under=!cfg().under;setLights(auto,cfg());if(!lighting.hidden)drawLights();persist();notice(cfg().under?'Подсветка включена':'Подсветка выключена')}
 if(cmd==='KeyL'){auto.headlights=!auto.headlights;cfg().lightsOn=auto.headlights;persist();notice(auto.headlights?'Ближний свет':'Свет выключен')}
}
function gearName(){return gear<0?'R':gear===0?'N':(manual?'':'D')+gear}
function powertrain(dt,a,c,u,b,e,ratio){
 let v=a.v,abs=Math.abs(v),power=truckMode?.61:hp(save.index,c)/305;
 shiftRelease=Math.max(0,shiftRelease-dt);
 const disengaged=manual&&(held.ShiftLeft||shiftRelease>0||chosen===0);
 gear=manual?chosen:v<-.4||b&&v<=0?-1:Math.min(5,1+Math.floor(abs*ratio/12));
 const factor=[0,485,264,180,136,110][Math.abs(gear)];
 let target=disengaged?900+u*6410:900+abs*factor*ratio+Math.abs(a.side)*89+u*415;
 rpm=mix(rpm,motor?clamp(target,900,7820):0,1-Math.exp(-dt*12));
 let force=0;
 if(manual){
 if(motor&&!disengaged){
 let g=Math.abs(gear),cap=[0,14,26,38,51,70][g]/ratio;
 let torque=clamp(.19+abs/Math.max(1,(g-1)*7.4),.14,1);
 if(u&&abs<cap&&rpm<7660)force=Math.sign(gear)*power*ratio*(gear<0?6:9.6)*torque/(1+abs*.017);
 if(!u||abs>cap)force-=v*.105;
 }
 if(b)v=Math.sign(v)*Math.max(0,abs-16*dt)
 }else if(motor)force=(u?(v<-.3?13:9.6*power*ratio/(1+abs*.017)):0)-(b?(v>.3?16:6):0);
 else if(b)v=Math.sign(v)*Math.max(0,abs-16*dt);
 return v+dt*(force*(u&&save.index===flatSix&&!truckMode?mix(snowGrip,1,.5):snowGrip)-.0024*v*abs)
}
// Separate first-person pass with a fixed focal distance for the panel and live instruments.
const interior=new T.Scene(),eye=new T.PerspectiveCamera(69,1,.025,5);
const wheelHouse=group(interior),panel=group(interior),buttons=[],ray=new T.Raycaster(),wipers=[];
const dash12=new T.HemisphereLight(0xe4eeff,0xaac0d2,1.9);interior.add(dash12);
let sunIn=new T.DirectionalLight(0xfff0d7,1.31);sunIn.position.set(-4,7,3);interior.add(sunIn);
let leather=0x20242a,steel=0x6a737c;
function clickable(mesh,cmd){buttons.push(mesh);mesh.userData.cmd=cmd;return mesh}
const faceTex=tex(1024,352,()=>{});faceTex.generateMipmaps=false;faceTex.minFilter=T.LinearFilter;
function inst(p,col,x,y,z,w,h){return shape(p,new T.PlaneGeometry(w,h),col,x,y,z,1,1,1)}
function sticker(p,str,x,y,z,w,h,bg,fg){
 let t=tex(Math.round(100*w/h),100,(c,W,H)=>{c.fillStyle=bg;c.fillRect(0,0,W,H);c.font='bold 64px Segoe UI';c.fillStyle=fg;c.textAlign='center';c.textBaseline='middle';c.fillText(str,W/2,H/2,W-16)});
 return inst(p,new T.MeshBasicMaterial({map:t}),x,y,z,w,h)
}
const graphite04=0x262b30,edge04=0x454a52,rim04=0x0d1116,seat04=0x303339;
let rimDash=(...a)=>curvedBox(panel,...a);
rimDash(leather,0,-.485,-.86,1.71,.56,.58,.103);
rimDash(rim04,0,-.234,-.897,1.68,.083,.46,.042);
rimDash(graphite04,0,-.369,-.685,1.682,.239,.253,.039);
rimDash(0x17191f,-.351,-.274,-.708,.625,.257,.311,.071);
rimDash(edge04,-.351,-.175,-.69,.648,.042,.306,.022);
rimDash(rim04,-.351,-.284,-.587,.603,.211,.116,.039);
inst(panel,new T.MeshBasicMaterial({map:faceTex}),-.351,-.277,-.526,.538,.185);
rimDash(steel,.409,-.404,-.551,.799,.009,.009);
rimDash(0x1a2026,.461,-.49,-.632,.632,.149,.136,.021);
rimDash(edge04,.43,-.455,-.552,.129,.023,.022);
for(let s of [-1,1]){
 // Windscreen and door seals meet at the ends of the roof rails.
 for(let [size,col,x] of [[.102,leather,.8],[.024,0x080a0c,.744],[.009,edge04,.723]]){
 beam(panel,col,V(s*x,-.237,-1.03),V(s*(x-.151),.31,-.541),size,.099)
 }
 beam(panel,leather,V(s*.658,.269,-.592),V(s*.658,.269,.954),.111,.12);
 beam(panel,rim04,V(s*.675,.21,-.59),V(s*.675,.21,1.04),.048,.026);
 beam(panel,graphite04,V(s*.812,-.224,.325),V(s*.665,.273,.324),.078,.11);
 rimDash(rim04,s*.818,-.507,.099,.141,.56,2.351,.055);
 rimDash(graphite04,s*.796,-.403,.105,.119,.292,2.29,.047);
 box(panel,edge04,s*.775,-.245,.138,.103,.015,2.18);
 for(let d of [0,1]){
  let z=-.257+.93*d;
  rimDash(0x36393f,s*.724,-.502,z+.151,.129,.066,.551,.028);
  rimDash(rim04,s*.735,-.344,z,.054,.072,.237,.026);
  rimDash(steel,s*.701,-.339,z,.021,.027,.175,.012);
  rimDash(0x12171a,s*.739,-.415,z+.01,.013,.008,.814);
  for(let k=0;k<2;k++)box(panel,rim04,s*.695,-.465,z+.083*k,.043,.012,.061);
 }
 beam(panel,leather,V(s*.805,-.271,1.465),V(s*.646,.305,.863),.17,.235);
 beam(panel,rim04,V(s*.715,-.264,1.55),V(s*.576,.288,.95),.038,.046);
 beam(panel,steel,V(s*.663,-.112,1.165),V(s*.59,.128,1.031),.038,.07);
 beam(panel,rim04,V(s*.59,.11,1.014),V(s*.171,-.654,.815),.052,.019);
 rimDash(seat04,s*.422,-.32,1.102,.584,.592,.217,.086).rotation.x=.138;
 for(let k of [-1,1])tube(panel,steel,s*.42+.071*k,-.004,1.11,.009,.151);
 rimDash(0x1f2429,s*.42,.015,1.114,.286,.149,.111,.049);
 rimDash(seat04,s*.42,.003,1.069,.249,.12,.038,.019);
 for(let k=-2;k<3;k++)rimDash(0x22262b,s*.42+k*.062,-.344,.985,.008,.392,.009);
}
rimDash(0x1b2025,0,.36,.175,1.403,.139,1.605,.053);
rimDash(leather,0,.296,-.593,1.369,.102,.127,.039);
rimDash(seat04,0,.294,.911,1.369,.095,.154,.039);
rimDash(0x1c2026,0,-.575,.867,1.449,.179,.632,.068);
rimDash(0x242931,0,-.333,1.132,1.413,.519,.198,.047);
rimDash(rim04,0,-.231,1.38,1.514,.067,.49,.032);
rimDash(0x373c43,0,-.165,1.446,.308,.085,.131,.037);
for(let i=0;i<9;i++){
 let t=i/9;
 box(panel,0x584d44,0,-.156+t*.365,1.549-t*.437,1.413-t*.213,.0016,.0016)
}
rimDash(0x171d24,.381,-.329,.377,.5,.602,.149,.071).rotation.x=.16;
rimDash(seat04,.381,-.607,.058,.512,.138,.697,.065);
for(let k of [-1,1]){
 tube(panel,steel,.381+.071*k,-.017,.394,.012,.183);
 rimDash(graphite04,.381+.209*k,-.312,.293,.123,.515,.178,.06).rotation.x=.16;
}
rimDash(0x22272d,.381,.037,.411,.293,.189,.159,.066);
rimDash(seat04,.381,.036,.342,.248,.14,.044,.019);
for(let x of [-.718,.052,.223,.703]){
 let w=x<0?.105:.147;
 rimDash(rim04,x,-.296,-.555,w+.014,.102,.065,.016);
 for(let i=0;i<6;i++)box(panel,edge04,x,-.331+.014*i,-.517,w,.006,.02);
 rimDash(steel,x,-.297,-.506,.039,.009,.015)
}
rimDash(rim04,.166,-.463,-.581,.416,.211,.144,.017);
rimDash(graphite04,.114,-.632,-.381,.357,.19,.593,.038);
for(let [x,key,name,c] of [[.032,'KeyL','ФАРЫ L','#c2e8ff'],[.136,'KeyP','ЩЁТКИ P','#e2f2ff'],[.24,'KeyM','КПП M','#ffc173'],[.373,'KeyI','ПУСК I','#ff8045']]){
 rimDash(0x12161a,x,-.379,-.528,.103,.058,.061,.01);
 clickable(sticker(panel,name,x,-.379,-.493,.093,.037,'#242b32',c),key)
}
for(let j of [1,2,3,4,5,6]){
 let u=.187+Math.floor((j-1)/2)*.068,v=j%2?-.445:-.501;
 clickable(sticker(panel,' '+(j===6?'R':j)+' ',u,v,-.503,.065,.05,'#0c1118','#fbd091'),'Digit'+j)
}
clickable(sticker(panel,' N ',.118,-.474,-.503,.05,.058,'#151c25','#cce6ff'),'Digit0');
rimDash(rim04,0,-.871,.111,1.66,.102,2.597);
// Bolsters, seat pan, headrest and buckle around the driver's eye.
rimDash(0x171b23,-.369,-.618,.128,.535,.129,.563,.062);
rimDash(0x313640,-.369,-.559,.093,.373,.068,.497,.034);
rimDash(0x151a21,-.369,-.327,.398,.504,.58,.119,.06).rotation.x=.125;
rimDash(0x343b44,-.369,-.32,.361,.371,.523,.104,.045).rotation.x=.116;
for(let k of [-1,1]){
 let x=-.369+k*.211;
 rimDash(0x202730,x,-.526,.077,.111,.14,.561,.05).rotation.z=k*.087;
 rimDash(0x242a34,x,-.316,.343,.122,.47,.194,.058).rotation.x=.144;
 rimDash(0x954538,x-k*.048,-.471,.064,.006,.007,.47,.002);
 beam(panel,0xa54e3f,V(x-k*.047,-.481,.216),V(x-k*.047,-.138,.274),.007,.006);
 tube(panel,steel,-.369+k*.071,-.004,.429,.012,.16)
}
rimDash(0x181e24,-.369,.062,.436,.282,.164,.132,.052);
rimDash(0x272d34,-.369,.052,.377,.228,.129,.039,.018);
for(let z=0;z<6;z++)rimDash(0x1d232c,-.369,-.524,-.085+z*.067,.292,.004,.006);
rimDash(0x151a20,-.083,-.478,.194,.052,.126,.071,.016);
rimDash(0xb63829,-.084,-.414,.192,.042,.016,.045,.006);
beam(panel,0x15181d,V(-.689,.133,.328),V(-.638,-.564,.228),.052,.016);
const cockpitBonnet=group(interior,0,-.213,-1.041),nose05=group(cockpitBonnet),nose911=group(cockpitBonnet);
const bonnetColor=new T.MeshStandardMaterial({color:0xffffff,metalness:.42,roughness:.296,envMap:ibl,envMapIntensity:.74,side:T.DoubleSide});
function hoodPoint05(t,v){
 let x=t*(.822-.036*v**3),y=.045*Math.sin(pi*v*.849)-.035*v-.023*x*x+.014*Math.exp(-((Math.abs(t)-.719)**2)/.0038);
 return V(x,y,-1.368*v+.076*t**4*v)
}
{
 let verts=[],idx=[];
 for(let j=0;j<=18;j++)for(let k=0;k<=54;k++){
  let a=j*55+k;
  verts.push(...hoodPoint05(k/27-1,j/18).toArray());
  if(k<54&&j<18)idx.push(a,a+1,a+55,a+1,a+56,a+55)
 }
 let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(verts,3));g.setIndex(idx);g.computeVertexNormals();
 nose05.add(new T.Mesh(g,bonnetColor));
 for(let k of [-1,1]){
  let curve=new T.CatmullRomCurve3(Array.from({length:14},(_,j)=>hoodPoint05(.815*k,j/13).add(V(0,.001,0))));
  nose05.add(new T.Mesh(new T.TubeGeometry(curve,24,.003,6),mat(0x23252b)));
  curvedBox(nose05,0x262b30,k*.389,.024,-.272,.047,.015,.037,.006)
 }
}
// The 911 bonnet falls away between two raised wings.
const nosePoint911=(t,v)=>{const x=t*(.87-.09*v*v),q=Math.abs(t);return V(x,.012-.05*v-.2*v**2.6-.03*x*x+.098*Math.exp(-(((q-.86)/.185)**2))*(1-.5*v**3),-1.22*v+.2*t**4*v)};
{
 const skin911=flatLoft(nose911,bonnetColor,72,22,(u,v)=>nosePoint911(u*2-1,v).toArray());skin911.castShadow=false;
 for(let k of [-1,1])nose911.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(Array.from({length:14},(_,j)=>nosePoint911(k*(.7-.2*(j/13)**2),j/13).add(V(0,.001,0)))),26,.0026,6),mat(0x17191d)))
}
const shiftLever=group(interior,.015,-.539,-.348);
tube(shiftLever,steel,0,.046,0,.013,.092);
const knob=shape(shiftLever,new T.SphereGeometry(1,28,14),0x11151c,0,.099,0,.042,.038,.042);
clickable(knob,'KeyM');
let stick=clickable(sticker(shiftLever,'1 3 5',0,.111,.043,.059,.02,'#1b2024','#e4dfd1'),'KeyE');
clickable(sticker(shiftLever,'2 4 R',0,.091,.043,.059,.02,'#1b2024','#e4dfd1'),'KeyQ');
for(let i=0;i<4;i++){let b=tube(panel,leather,.015,-.536+i*.011,-.348,.081-i*.009,.019);b.scale.z*=.84}
let rim=new T.Mesh(new T.TorusGeometry(.237,.013,12,64),mat(0x12171d));wheelHouse.add(rim);
for(let i of [0,pi,-pi/2]){
 let arm=group(wheelHouse);arm.rotation.z=i;
 box(arm,0x181b20,.133,0,-.009,.202,.044,.022);box(arm,steel,.137,0,.004,.163,.024,.004);
 for(let j=0;j<3;j++)tube(arm,0x11151b,.087+j*.041,0,.009,.009-j*.001,.008).rotation.x=pi/2
}
tube(wheelHouse,leather,0,0,.008,.063,.071,disk).rotation.x=pi/2;
tube(wheelHouse,steel,0,0,.046,.045,.009,disk).rotation.x=pi/2;
tube(wheelHouse,black,0,0,.054,.037,.01,disk).rotation.x=pi/2;
sticker(wheelHouse,'BKV',0,0,.061,.05,.025,'#171c27','#f5b578');
for(let x of [.018,.661]){
 let m=group(interior,x,-.169,-1.121);box(m,0x141519,-.142,0,0,.284,.012,.013);
 box(m,0x0d1116,-.358,.009,0,.421,.014,.017);wipers.push(m)
}
bake(panel);poolMeshes(panel);bake(wheelHouse);poolMeshes(wheelHouse);wheelHouse.position.set(-.351,-.297,-.394);wheelHouse.scale.setScalar(.853);
const mirrors04=[];
for(let s of [0,-1,1]){
 let target=new T.WebGLRenderTarget(s?192:448,s?112:112);
 let mirror=group(interior,s?s*.922:.037,s?-.107:.189,s?(s===1?-.896:-.811):-.743);
 mirror.rotation.y=-s*.51;
 if(!s){beam(mirror,0x15191e,V(0,.026,0),V(0,.078,.139),.027,.023);curvedBox(mirror,0x171b22,0,.08,.137,.073,.043,.071,.009)}
 else beam(mirror,leather,V(-s*.141,-.108,-.07),V(0,-.045,0),.044,.043);
 let w=s?.199:.338,h=s?.111:.0845;
 curvedBox(mirror,0x11151c,0,0,0,w+.022,h+.022,.049,.019);
 let frame=inst(mirror,new T.MeshBasicMaterial({map:target.texture,color:0xdfedfa}),0,0,.026,w,h);
 let uv=frame.geometry.attributes.uv;
 for(let j=0;j<4;j++)uv.setX(j,1-uv.getX(j));
 mirrors04.push({s,target,mirror})
}
let mirrorMS=-200,mirrorIndex=0;
const irisAxis=V(0,.265,.964).normalize();
let cranking=0,pedalMouse='',crankCar=null;
function turnKey(){
 if(!project||walking||!active)return;
 if(motor||cranking){motor=false;cranking=0;notice('Зажигание выключено');return}
 if(manual&&chosen!==0&&!held.ShiftLeft){notice('Выжми сцепление • Shift или выбери нейтраль • 0');return}
 startSound();cranking=.69;crankCar=auto;notice('Стартер…')
}
function irisTick(dt){
 if(cranking){
  if(walking||crankCar!==auto||!project||manual&&chosen!==0&&!held.ShiftLeft)cranking=0;
  else if(active){cranking=Math.max(0,cranking-dt);if(!cranking){motor=true;notice('Двигатель запущен • '+(manual?'1 — первая':'АКПП'))}}
 }
 if(!auto.iris)return;
 const j=auto.joints,t=1-Math.exp(-dt*21);
 for(let [k,u] of [['pГаз',held.KeyW||held.ArrowUp],['pТормоз',held.KeyS||held.ArrowDown],['pСцепление',manual&&(held.ShiftLeft||shiftRelease>0)]]){
  let g=j[k];g.rotation.x=mix(g.rotation.x,!walking&&u?.35:0,t)
 }
 auto.key.rotation.z=mix(auto.key.rotation.z,cranking?-1.28:motor?-.72:0,t);
 auto.tag.rotation.z=clamp(state.side*.028,-.4,.4);
 auto.glow.color.setHex(motor?0x51ffae:cranking?0xffb610:0xf54432);
 j.steer.quaternion.setFromAxisAngle(irisAxis,(cfg().right?1:-1)*state.steer*2.35);
 let g=manual?chosen:gear;
 j.shift.rotation.x=mix(j.shift.rotation.x,g?(g>0&&g%2?-.21:.21):0,t);
 j.shift.rotation.z=mix(j.shift.rotation.z,!g?0:g===5||g<0?-.24:g<=2?.24:0,t);
 j.tach.rotation.z=4.46*(.12-rpm/8000);
 j.speed.rotation.z=-4.46*clamp(Math.abs(state.v)*3.6/160,0,1);
 if(wipe||wiper>0){wiper+=dt*5.6;if(wiper>=2*pi)wiper=wipe?wiper-2*pi:0}
 for(let m of [j.wipeL,j.wipeR]){m.rotation.z=-(1-Math.cos(wiper))*.39;m.rotation.y=-m.rotation.z*1.35}
}
function irisPose(a,r,dt){
 if(!drag)lookY*=Math.exp(-dt*5);
 const d=cfg().right?1:-1,foot=held.KeyZ,back=held.KeyX;
 let glance=clamp((Math.abs(look)-.63)/1.13,0,1);
 let x=(foot?.318:back?.015:mix(.343,.086,glance))*d,z=foot?-.243:back?.4:mix(.151,.14,glance);
 cam.position.set(a.x+Math.cos(r)*x+Math.sin(r)*z,(foot?.46:back?.977:1.04)+auto.body.position.y,a.z-Math.sin(r)*x+Math.cos(r)*z);
 cam.rotation.set(back?.03:foot?-.43:clamp(lookY-.454,-1.48,.91),r+(back?pi:foot?0:look+.098*d),0,'YXZ');
 cam.fov=foot?56:back?76:86
}
function irisClick(e){
 ray.setFromCamera(new T.Vector2(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2),cam);
 if(ray.intersectObject(auto.hit,false).length){turnKey();return true}
 const j=auto.joints;
 for(const [p,key] of [['pГаз','KeyW'],['pТормоз','KeyS'],['pСцепление','ShiftLeft']]){
  if(held.KeyZ&&ray.intersectObject(j[p],true).length){pedalMouse=key;held[key]=1;return true}
 }
 if(ray.intersectObject(j.shift,true).length){control('KeyM');return true}
 return false
}
function irisMirrors(now){
 if(held.KeyX||held.KeyZ||mirrorIndex&&now-mirrorMS<(economy?32:15))return;
 mirrorMS=now;mirrorIndex++;
 let old=cam.position.clone(),q=cam.quaternion.clone(),f=cam.fov,asp=cam.aspect,far=cam.far,shadow=ren.shadowMap.autoUpdate;
 const r=state.yaw,vis=auto.root.visible;
 ren.shadowMap.autoUpdate=false;auto.root.visible=false;cam.far=360;
 try{
  for(const entry of mirrors04){
   const {target}=entry,s=entry.s*(auto.iris?1:cabinRoot05.scale.x);
   const dx=s*.927,dz=s?-.32:.05;
   cam.position.set(state.x+dz*Math.sin(r)+dx*Math.cos(r),s?.925:1.06,state.z+dz*Math.cos(r)-dx*Math.sin(r));
   cam.rotation.set(s?-.079:-.044,r+pi+s*.255,0,'YXZ');
   cam.aspect=s?192/112:4;cam.fov=s?39:28;cam.updateProjectionMatrix();
   if(!s){treeTick=-1;drawTrees(now/1000)}
   ren.setRenderTarget(target);ren.render(scene,cam)
  }
 }finally{
  ren.setRenderTarget(null);auto.root.visible=vis;ren.shadowMap.autoUpdate=shadow;
  cam.far=far;cam.aspect=asp;cam.fov=f;cam.position.copy(old);cam.quaternion.copy(q);cam.updateProjectionMatrix();treeTick=-1;drawTrees(now/1000)
 }
 if(auto.iris)for(let {p,s} of auto.surfaces){
  const map=mirrors04.find(t=>t.s===s).target.texture;
  if(p.material.map!==map){p.material.map=map;p.material.needsUpdate=true}
 }
}


// The wheel, steering column, seat and controls share a switchable driving position.
const cabinRoot05=group(interior),flatMaps05=[];
for(let m of [...interior.children])if(m!==cabinRoot05&&!m.isLight)cabinRoot05.add(m);
cabinRoot05.traverse(m=>{
 if(m.isMesh&&m.material.map&&m.geometry.type==='PlaneGeometry'){
  let uv=m.geometry.attributes.uv;
  if(uv&&!flatMaps05.includes(uv))flatMaps05.push(uv)
 }
});
// Local light strips follow the selected vehicle, without affecting the studio or headlights.
function ambientKit(parent,iris){
 const g=group(parent),led=new T.MeshBasicMaterial({color:0xffffff}),spill=new T.MeshBasicMaterial({map:glowTex,transparent:true,blending:T.AdditiveBlending,opacity:.48,depthWrite:false,side:T.DoubleSide});
 function ribbon(x,y,z,w,along=false){
  const line=box(g,led,x,y,z,w,.005,.005);
  const haze=shape(g,new T.PlaneGeometry(1,1),spill,x,y,z,w*1.35,.124,1);
  if(along){line.rotation.y=haze.rotation.y=pi/2}
 }
 if(iris){
  ribbon(-.361,.679,-.326,.416);
  ribbon(.008,.668,-.273,.228);
  for(let s of [-1,1]){
   ribbon(s*.632,.521,.048,.899,true);
   ribbon(s*.105,.441,.047,.485,true)
  }
 }else{
  ribbon(.41,-.398,-.541,.785);
  for(let s of [-1,1])ribbon(s*.729,-.409,.141,1.59,true)
 }
 for(let s of [-1,1]){
  const m=shape(g,new T.PlaneGeometry(1,1),spill,s*.35,iris?.263:-.865,iris?-.365:-.37,.54,.73,1);m.rotation.x=-pi/2
 }
 g.visible=false;return {g,led,spill}
}
const stdGlow=ambientKit(cabinRoot05,false);
const themes09=[['#c9ffe1','#214439','#509079'],['#dcf6ff','#152d46','#3278ac'],null,['#ffdc97','#442719','#915029'],['#f1f4f6','#15181c','#3a4046']];
const cabins09=themes09.map((theme,i)=>{
 if(!theme)return null;
 const g=group(cabinRoot05),hands=[],labels=[],accent=[0x72402a,0x353c47,0,0x732f29,0x8d9499][i],trim=0x141820;
 g.visible=false;
 function part(c,x,y,z,w,h,d,r=.004){return curvedBox(g,c,x,y,z,w,h,d,r)}
 function badge(name,x,y,z,w,h){labels.push(sticker(g,name,x,y,z,w,h,'#10151b',theme[0]))}
 function dial(x,y,z,r,clock){
  for(const [col,depth,size] of [[trim,0,1.14],[0x82858a,.018,1],[0x10141b,.022,.92]]){
   tube(g,col,x,y,z+depth,r*size,depth?.006:.036,disk).rotation.x=pi/2
  }
  for(let n=0;n<12;n++){
   let a=n*pi/6;
   box(g,0xe5e3d8,x+Math.sin(a)*r*.77,y+Math.cos(a)*r*.77,z+.026,.0016,r*.17,.002).rotation.z=-a
  }
  for(let k=0;k<(clock?2:1);k++){
   const h=group(g,x,y,z+.028+.002*k),len=r*(k?.44:.68);
   box(h,clock?0xf9eed6:0xff5524,0,len*.41,0,.0026,len,.002);hands.push(h)
  }
 }
 for(const s of [-1,1]){
  part(accent,s*.732,-.384,.024,.021,.039,1.116);
  part(0x9ca1a5,s*.721,-.366,.024,.004,.003,1.1,.001)
 }
 if(i===0){
  part(accent,.512,-.374,-.549,.547,.048,.03,.009);
  for(let j=0;j<5;j++)box(g,j%2?0x573021:0x895238,.605,-.391+j*.008,-.533,.332,.0017,.002);
  dial(.469,-.297,-.534,.044,true);
  badge('MARK  II',.642,-.374,-.53,.129,.026);
  part(0x252328,-.352,-.15,-.702,.622,.038,.29,.017)
 }else if(i===1){
  for(let x of [.025,.127,.229])dial(x,-.157,-.723,.045,false);
  part(trim,.537,-.377,-.544,.488,.047,.029);
  for(let j=0;j<12;j++)box(g,j<3?0xcf3438:0x495563,.45+.013*j,-.376,-.528,.007,.023,.002).rotation.z=-.42;
  badge('CHASER',.692,-.376,-.527,.125,.024)
 }else if(i===flatSix){
  // Clock on the dash, brushed strip and the rising centre console.
  part(trim,.03,-.183,-.7,.13,.05,.12,.02);dial(.03,-.146,-.652,.043,true);
  part(0xaab0b5,.51,-.352,-.547,.55,.012,.012);
  part(0x1a1d22,.114,-.548,-.36,.285,.05,.52,.02).rotation.x=.16;
  for(let s of [-1,1])for(let j=0;j<5;j++)part(0x2b3036,.114+s*.112,-.512+.016*(3-j),-.47+j*.058,.034,.012,.04,.004);
  for(let s of [-1,1])part(0xaab0b5,.114+s*.146,-.516,-.36,.006,.012,.5,.002).rotation.x=.16;
  badge('PORSCHE',.625,-.378,-.53,.17,.025)
 }else{
  part(0x242224,-.35,-.151,-.69,.67,.052,.341);
  for(let x of [-.67,-.03])part(0x232326,x,-.231,-.64,.032,.17,.24);
  part(accent,.543,-.375,-.545,.453,.039,.028);
  badge('TRUENO  •  86',.626,-.375,-.529,.176,.025);
  for(let j=0;j<7;j++)box(g,trim,.394+j*.011,-.375,-.529,.005,.028,.004)
 }
 for(let j=-3;j<=3;j++)part(accent,.381+j*.044,-.303,.288,.026,.376,.018,.006).rotation.x=.16;
 return {g,hands,labels}
});
function cabin09(){
 const i=save.index;
 for(const [j,obj] of cabins09.entries())if(obj)obj.g.visible=i===j;
 const {hands,labels}=cabins09[i];
 for(let label of labels)label.scale.x=Math.abs(label.scale.x)*cabinRoot05.scale.x;
 if(i===0){const t=new Date(),m=t.getMinutes()+t.getSeconds()/60;hands[0].rotation.z=-m*pi/30;hands[1].rotation.z=-(t.getHours()+m/60)*pi/6}
 if(i===1)[rpm/8000,Math.hypot(state.v,state.side)*3.6/240,motor?Math.abs(state.steer):0].forEach((v,n)=>hands[n].rotation.z=2.3-4.6*clamp(v,0,1))
}
const lighting=document.createElement('div');lighting.id='irisLights';lighting.hidden=true;
const style09=document.createElement('style');style09.textContent=`
#irisLights{position:fixed;z-index:101;top:14%;right:2%;width:min(300px,38vw);max-height:80vh;overflow:auto;background:#101823f5;border:1px solid #495867;color:#eff4fc;border-radius:14px;padding:18px;font:14px 'Segoe UI',sans-serif;box-shadow:0 12px 44px #05091155}
#irisLights[hidden]{display:none}
#irisLights b{font-size:19px} #irisLights small{color:#b4c8dd;display:block;margin:6px 0}
#irisLights label{display:flex;align-items:center;justify-content:space-between;font-size:15px;margin-top:14px;font-weight:600}
#irisLights input{accent-color:#ff854d;cursor:pointer} #irisLights input[type=range]{width:100%;margin:7px 0}
#irisLights button{border:1px solid #596778;padding:0;box-shadow:none;background:#223042;color:white;font:600 14px 'Segoe UI';border-radius:8px;cursor:pointer;height:34px}
#irisLights .palette09{display:grid;grid-template-columns:repeat(7,1fr);gap:7px;margin:10px 0}
#irisLights .palette09 button{min-width:0;width:100%;height:25px;border:0;border-radius:6px;margin:0}
#irisLights button[aria-pressed=true]{outline:2px solid white;outline-offset:2px}
#irisLights #lampSave{margin-top:9px;width:100%;background:#ff854d;color:#181720;border:0}
#irisLights input[type=color]{height:25px;width:100%;padding:0;border:1px solid #647080;background:none}
#irisLights .pair09{display:flex;align-items:center;justify-content:space-between}
#irisLights .pair09 span{font-size:12px;color:#c1d3e6}
`;document.head.appendChild(style09);document.body.appendChild(lighting);
const presets09=['#ff343f','#ff932d','#ffeccc','#43ff9e','#25caff','#9654ff'];
function applyAmbient(){ambientFor27(auto,cfg())}
function ambientFor27(vehicle,c){
 const kit=vehicle.iris?vehicle.kitLight:stdGlow;
 const val=c.cabinOn?c.brightness/100:0;
 kit.g.visible=val>0;
 kit.led.color.set(c.cabinColor).multiplyScalar(1.65*val);
 kit.spill.color.set(c.cabinColor);kit.spill.opacity=val*.87;
 if(vehicle.iris){
  const trim=vehicle.ms['Violet light guide'];trim.color.set(val?c.cabinColor:0x24222b).multiplyScalar(val||1)
 }
}
function drawLights(){
 const c=cfg();
 let html='<div class="pair09"><b>Подсветка</b><span>K  /  закрыть</span></div><small>'+models[save.index]+'</small>';
 for(let [key,on,name] of [['cabinColor','cabinOn','Салон'],['neon','under','Днище']]){
  html+='<label>'+name+'<input type="checkbox" data-light="'+on+'" '+(c[on]?'checked':'')+'></label><div class="palette09">';
  for(let hex of presets09)html+='<button title="'+hex+'" aria-pressed="'+(c[on]&&c[key]===hex)+'" style="background:'+hex+'" data-key="'+key+'" data-hex="'+hex+'"></button>';
  html+='<input data-light="'+key+'" type="color" title="Свой цвет" value="'+c[key]+'"></div>'
 }
 lighting.innerHTML=html+'<label>Яркость салона <span id="level09">'+c.brightness+'%</span></label><input type="range" min="5" max="100" step="5" value="'+c.brightness+'" data-light="brightness"><small>C — камера · U — днище</small><button id="lampSave">Готово</button>';
}
function setLight09(k,v){
 const c=cfg();c[k]=v;
 if(k==='neon')c.under=true;
 if(k==='brightness'||k==='cabinColor')c.cabinOn=true;
 setLights(auto,c);applyAmbient();persist()
}
function toggleLights(){
 lighting.hidden=!lighting.hidden;
 if(!lighting.hidden){document.exitPointerLock?.();drag=false;drawLights()}
}
lighting.onclick=e=>{
 const b=e.target;
 if(b.id==='lampSave')return toggleLights();
 if(b.dataset.key){setLight09(b.dataset.key,b.dataset.hex);drawLights()}
};
lighting.oninput=e=>{
 const t=e.target,k=t.dataset.light;if(!k)return;
 setLight09(k,t.type==='checkbox'?t.checked:t.type==='range'?+t.value:t.value);
 $('level09').textContent=cfg().brightness+'%';
 for(let a of lighting.querySelectorAll('input[type=checkbox]'))a.checked=cfg()[a.dataset.light];
 for(let a of lighting.querySelectorAll('[data-key]'))a.setAttribute('aria-pressed',String(cfg()[a.dataset.key]===a.dataset.hex&&cfg()[a.dataset.key==='neon'?'under':'cabinOn']))
};


function seatSide05(){
 let side=cfg().right?-1:1;
 if(cabinRoot05.scale.x!==side){
  cabinRoot05.scale.x=side;
  for(let b of buttons){
   let cmd=b.userData.cmd;
   if(/^Digit[1-6]$/.test(cmd)){
    let col=Math.floor((+cmd.slice(-1)-1)/2);
    b.position.x=.187+(side<0?2-col:col)*.068
   }
  }
  for(let uv of flatMaps05){
   for(let k=0;k<uv.count;k++)uv.setX(k,1-uv.getX(k));
   uv.needsUpdate=true
  }
  mirrorIndex=0;mirrorMS=-200;
 }
 return side
}
const gloves05=[];
for(let k of [-1,1]){
 const hand=group(cabinRoot05),shell=new T.Group();
 let leather=0x1e252d,cuff=0x10161f;
 function pad(c,x,y,z,w,h,d){
  return shape(shell,new T.SphereGeometry(1,14,9),c,x,y,z,w,h,d)
 }
 pad(leather,k*.009,-.005,.014,.032,.049,.026);
 for(let j=0;j<4;j++){
  let y=.031-j*.019;
  pad(0x161b22,.006*k,y,-.012,.025,.011,.014);
  pad(0x252d35,.027*k,y,.002,.013,.012,.02)
 }
 pad(0x202932,-k*.016,.009,.016,.018,.033,.016).rotation.z=k*.63;
 pad(0x13181e,-k*.023,.029,.006,.012,.016,.015);
 pad(cuff,k*.018,-.033,.032,.032,.033,.028);
 let w=curvedBox(shell,0x444a52,k*.011,-.014,.038,.029,.024,.004,.002);
 w.rotation.z=-k*.17;
 let stripe=box(shell,0xbd5f33,k*.011,-.014,.041,.018,.004,.001);stripe.rotation.z=-k*.17;
 bake(shell);poolMeshes(shell);hand.add(shell);
 let arm=group(cabinRoot05);
 let sleeve=shape(arm,new T.CylinderGeometry(.037,.063,1,16),0x1b2531,0,0,0,1,1,1);
 let cuffRing=tube(arm,cuff,0,.446,0,.041,.092);
 let seam=tube(arm,0x313942,0,.393,0,.042,.016);
 gloves05.push({k,hand,arm,elbow:V(-.351+k*.264,-.541,.035)})
}
const armAxis05=V(0,1,0),joint05=V(),armVector05=V();
function driveHands05(sign){
 let turn=1.04*Math.tanh(state.steer*1.72)*sign;
 for(let {hand,k,arm,elbow} of gloves05){
  arm.visible=hand.visible=false;
  let a=turn-k*.086;
  hand.position.set(-.351+k*.202*Math.cos(a),-.297+k*.2*Math.sin(a),-.394-k*.019*Math.sin(a));
  hand.rotation.z=turn*.68;
  joint05.set(k*.016,-.025,.028).applyQuaternion(hand.quaternion).add(hand.position);
  arm.position.copy(elbow).lerp(joint05,.5);
  armVector05.subVectors(joint05,elbow);
  arm.scale.y=armVector05.length();
  arm.quaternion.setFromUnitVectors(armAxis05,armVector05.normalize())
 }
}
let lookY=0;
function driverPose(a,r,dt){
 let side=seatSide05();if(!drag)lookY*=Math.exp(-dt*5);
 let rot=held.KeyX?pi:held.KeyZ?-.163*side:look-.168*side,h=held.KeyX?.104:held.KeyZ?-1.32:clamp(lookY-.132,-1.538,1.22);
 let reverse=Math.max(0,-Math.cos(rot)),dx=side*mix(-.351,-.064,reverse),dz=mix(.167+Math.max(0,1.61-cam.aspect)*.22,.522,reverse);
 if(held.KeyZ&&!held.KeyX)dz=.191;eye.position.set(dx,0,dz);eye.rotation.set(h,rot,0,'YXZ');
 cam.position.set(a.x+Math.cos(r)*dx+Math.sin(r)*dz,1.199,a.z-Math.sin(r)*dx+Math.cos(r)*dz);
 cam.rotation.set(h,r+rot,0,'YXZ');eye.aspect=cam.aspect;eye.fov=cam.fov=held.KeyX?73:71;eye.updateProjectionMatrix()
}
let dashTime=-100;
function drawGauge(ms){
 let c=faceTex.image.getContext('2d');if(save.index===flatSix)return gauge911(c);c.fillStyle='#0c1015';c.fillRect(0,0,1024,352);
 c.textAlign='center';c.textBaseline='middle';
 function meter(x,v,end,step,div,label){
 c.save();c.translate(x,164);c.scale(.848,.848);
 c.fillStyle='#30373b';c.beginPath();c.arc(0,0,162,0,2*pi);c.fill();
 let tint=c.createRadialGradient(0,0,91,0,0,162);
 tint.addColorStop(0,'#0d161a');tint.addColorStop(.82,motor?themes09[save.index]?.[1]||'#17342e':'#10151a');tint.addColorStop(1,motor?themes09[save.index]?.[2]||'#407560':'#15191b');
 c.fillStyle=tint;c.beginPath();c.arc(0,0,155,0,2*pi);c.fill();
 for(let i=0;i<=div;i++){
 let a=pi*(.76+1.48*i/div),cs=Math.cos(a),sn=Math.sin(a);
 c.fillStyle=c.strokeStyle=end===8&&i>=div*.847?'#ff633a':motor?themes09[save.index]?.[0]||'#c3ffc0':'#898b89';
 let big=i%step===0;c.lineWidth=big?4:2;c.beginPath();c.moveTo(146*cs,146*sn);c.lineTo((big?123:134)*cs,(big?123:134)*sn);c.stroke();
 if(big){c.font='bold 23px Arial';c.fillText(Math.round(end*i/div),103*cs,103*sn)}}
 c.font='18px Arial';c.fillText(label,0,62);
 c.rotate(pi*(.76+1.48*clamp(v/end,0,1)));c.fillStyle='#fb572c';c.fillRect(-21,-3,161,6);c.fillStyle='#50535b';c.beginPath();c.arc(0,0,14,0,2*pi);c.fill();c.restore()
 }
 meter(272,rpm*.001,8,5,40,'× 1000');meter(752,Math.hypot(state.v,state.side)*3.6,240,4,48,'км/ч');
 c.fillStyle='#080b10';c.fillRect(416,67,192,198);
 c.fillStyle=motor?'#c6ffba':'#cc4c32';c.font='bold 58px Consolas';c.fillText(motor?Math.round(Math.hypot(state.v,state.side)*3.6):'OFF',512,116);
 c.font='bold 33px Consolas';c.fillText(motor?gearName():'',512,167);c.font='bold 16px Consolas';c.fillText(manual?'МЕХАНИКА':'АВТОМАТ',512,198);
 c.fillStyle=auto.headlights?'#78d2fe':'#535963';c.fillText('СВЕТ',461,239);c.fillStyle=held.Space?'#ff7643':'#535963';c.fillText('РУЧНИК',551,239);
 faceTex.needsUpdate=true
}
// Five overlapping dials, tachometer in the centre.
function gauge911(c){
 const speed=Math.hypot(state.v,state.side)*3.6,on=motor,ink=on?'#f3f6f8':'#80858b';
 function dial(x,y,r,end,step,div,v,label,red=Infinity){
  c.save();c.translate(x,y);
  c.fillStyle='#050608';c.beginPath();c.arc(0,0,r+9,0,2*pi);c.fill();
  const ring=c.createLinearGradient(0,-r,0,r);ring.addColorStop(0,'#d5dadf');ring.addColorStop(.5,'#5b6168');ring.addColorStop(1,'#aeb4ba');
  c.strokeStyle=ring;c.lineWidth=4;c.beginPath();c.arc(0,0,r+3,0,2*pi);c.stroke();
  const face=c.createRadialGradient(0,0,r*.2,0,0,r);face.addColorStop(0,'#1a1d21');face.addColorStop(1,'#0a0b0d');c.fillStyle=face;c.beginPath();c.arc(0,0,r,0,2*pi);c.fill();
  for(let i=0;i<=div;i++){
   const a=pi*(.75+1.5*i/div),cs=Math.cos(a),sn=Math.sin(a),big=i%step===0,hot=end*i/div>=red;
   c.strokeStyle=c.fillStyle=hot?'#ff3b2c':ink;c.lineWidth=big?r*.03:r*.014;c.beginPath();c.moveTo(cs*r*.95,sn*r*.95);c.lineTo(cs*r*(big?.8:.87),sn*r*(big?.8:.87));c.stroke();
   if(big&&r>70){c.font='bold '+Math.round(r*.19)+'px Arial';c.fillText(Math.round(end*i/div),cs*r*.62,sn*r*.62)}
  }
  c.fillStyle='#9aa1a8';c.font=Math.round(r*(r>120?.12:.19))+'px Arial';c.fillText(label,0,r>120?-r*.3:r*.38);
  if(v!==null){c.rotate(pi*(.75+1.5*clamp(v/end,0,1)));c.fillStyle='#ff4a2b';c.fillRect(-r*.14,-r*.016,r*.98,r*.032);c.fillStyle='#22262b';c.beginPath();c.arc(0,0,r*.1,0,2*pi);c.fill()}
  c.restore()
 }
 c.fillStyle='#07080a';c.fillRect(0,0,1024,352);c.textAlign='center';c.textBaseline='middle';
 // The wheel rim hides the far edges, so the dials sit close together.
 dial(180,170,72,150,3,6,on?92:40,'МАСЛО');dial(844,170,72,4,2,8,on?2.9:0,'БАК');
 dial(320,158,104,330,6,33,on?speed:0,'км/ч');dial(704,158,104,1,2,1,null,'');
 dial(512,150,136,8,5,40,on?rpm*.001:0,'1/мин × 1000',7.4);
 c.fillStyle=on?'#ffffff':'#ff4a2b';c.font='bold 46px Arial';c.fillText(on?Math.round(speed):'OFF',512,232);
 c.fillStyle='#0b0d10';c.beginPath();c.arc(704,158,99,0,2*pi);c.fill();
 c.fillStyle=ink;c.font='bold 68px Arial';c.fillText(on?gearName():'–',724,134);
 c.font='bold 18px Arial';c.fillStyle='#b9c0c7';c.fillText(manual?'МЕХАНИКА':'АВТОМАТ',726,184);
 c.fillStyle=auto.headlights?'#7ad47e':'#4a4f55';c.fillText('СВЕТ',686,214);c.fillStyle=held.Space?'#ff4a2b':'#4a4f55';c.fillText('РУЧНИК',752,214);
 faceTex.needsUpdate=true
}
function inside(ms,dt){
 cabin09();bonnetColor.color.copy(auto.paint.color);
 cockpitBonnet.rotation.x=auto.hood.rotation.x;
 cockpitBonnet.scale.z=[1,.98,.916,.872,1][save.index];
 nose911.visible=save.index===flatSix;nose05.visible=!nose911.visible;
 let sign=cabinRoot05.scale.x;driveHands05(sign);wheelHouse.rotation.z=sign*state.steer*2.35;wheelHouse.rotation.x=-.099;
 let at=manual?gear:gear<0?-1:0;
 shiftLever.rotation.z=mix(shiftLever.rotation.z,(at<0||at===5?-.29:at===1||at===2?.29:0)*sign,1-Math.exp(-dt*15));
 shiftLever.rotation.x=mix(shiftLever.rotation.x,at===0?0:at>0&&at%2?-.22:.22,1-Math.exp(-dt*15));
 if(wipe||wiper>0){wiper+=dt*5.6;if(wiper>=2*pi)wiper=wipe?wiper-2*pi:0}
 for(let m of wipers)m.rotation.z=-(1-Math.cos(wiper))*.68;
 if(ms-dashTime>38){drawGauge(ms);dashTime=ms}
 ren.autoClear=false;ren.clearDepth();ren.render(interior,eye);ren.autoClear=true
}
function touchCab(e){
 if(!active||view!==1||walking||held.KeyX)return false;
 if(auto.iris)return irisClick(e);ray.setFromCamera(new T.Vector2(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2),eye);
 const hit=ray.intersectObjects(buttons,false)[0];if(hit){control(hit.object.userData.cmd);return true}
 return false
}
// The project has its own persistent inventory, independent of the four road cars.
const shopScene=new T.Scene(),shopCam=new T.PerspectiveCamera(38,1,.015,40),rack=group(shopScene);let modules=[],parts=[];
shopScene.background=new T.Color(0x121c27);shopScene.add(new T.HemisphereLight(0xf0f6ff,0xaabbd2,1.96));
for(let [x,z,c] of [[4,4,0xffeee0],[-4,-3,0x9ac4ff]]){
 let l=new T.DirectionalLight(c,1.75);l.position.set(x,5,z);shopScene.add(l)
}
let grid=new T.GridHelper(16,80,0x667587,0x33404d);grid.position.y=-.065;shopScene.add(grid);
const alloy=0x9aabba,iron=0x424e5b,graphite=0x232934,verm=0xc44126,bronze=0xb88a59,blue=0x41788f;
let chapter;
function moduleOf(name,tip,cam,depends=[]){
 chapter={name,tip,cam,depends,items:[]};modules.push(chapter);return chapter
}
function item(name,x,y,z,fast,draw){
 const g=group(rack,x,y,z),id=parts.length,arr=chapter.items;
 const deps=arr.length?[arr[arr.length-1].id]:chapter.depends.map(m=>m.items[m.items.length-1].id);
 const p={name,g,fast,deps,id,chapter,xyz:V(x,y,z)};
 parts.push(p);arr.push(p);
 const b=(c,w,h,d,x=0,y=0,z=0)=>box(g,c,x,y,z,w,h,d);
 const round=(c,r,h,dir='y',x=0,y=0,z=0)=>{
 let a=tube(g,c,x,y,z,r,h,disk);if(dir==='x')a.rotation.z=pi/2;if(dir==='z')a.rotation.x=pi/2;return a};
 draw(b,round,g);return p
}
function block(n,x,y,z,c,w,h,d,f=2){return item(n,x,y,z,f,(b)=>{b(c,w,h,d);if(h>.09)b(iron,w*1.03,.012,d*1.02,0,h*.23,0)})}
function shaft(n,x,y,z,c,r,d,dir,f=2){return item(n,x,y,z,f,(_,t)=>t(c,r,d,dir))}
function bend(n,points,r,c,f=2){
 let [x,y,z]=points[0];return item(n,x,y,z,f,(b,t,g)=>{
 let path=new T.CatmullRomCurve3(points.map(([X,Y,Z])=>V(X-x,Y-y,Z-z)));
 g.add(new T.Mesh(new T.TubeGeometry(path,24,r,8),mat(c)))
 })}
let chassis=moduleOf('Основа','Начни с лонжеронов. Золотой контур показывает посадочное место. Нажми E для установки, затем удерживай E до конца затяжки.',[3,.56,6.45]);
for(let s of [-1,1])block(s<0?'Левый лонжерон':'Правый лонжерон',s*.463,.3,0,iron,.105,.121,3.98,4);
for(let [z,n] of [[-1.88,'Балка радиатора'],[-1.21,'Передний подрамник'],[-.53,'Поперечина коробки'],[1.23,'Задний подрамник'],[1.89,'Усилитель бампера']])block(n,0,.264,z,alloy,1.224,.106,.13,4);
for(let s of [-1,1])block('Подушка ДВС '+(s<0?'Л':'П'),s*.214,.353,-1.233,graphite,.132,.093,.162);
let eng=moduleOf('Низ двигателя','Собери рядную четвёрку. Внутренние детали удобнее ставить до головки блока. ЛКМ вращает узел, колесо мыши меняет масштаб.',[2.62,.55,1.72],[chassis]);
item('Блок цилиндров',0,.495,-1.309,6,(b,t)=>{
 for(let s of [-1,1])b(iron,.041,.262,.588,s*.145);
 for(let z of [-.277,.277])b(iron,.32,.271,.039,0,0,z);
 for(let i=0;i<5;i++)b(alloy,.336,.014,.61,0,i*.049-.115)
});
shaft('Коленвал',0,.435,-1.31,alloy,.041,.78,'z',5);
for(let i=0;i<4;i++){
 let z=-1.52+i*.14,y=.572+(i===1||i===2?.014:-.022);
 shaft('Шейка вала №'+(i+1),0,.449,z,iron,.074,.061,'z',2);
 block('Шатун №'+(i+1),0,.502,z,bronze,.058,.137,.04);
 item('Поршень №'+(i+1),0,y,z,1,(_,t)=>{t(alloy,.062,.07);for(let l=0;l<2;l++)t(graphite,.063,.005,'y',0,l*.016,0)});
 shaft('Палец поршня №'+(i+1),0,y-.017,z,steel,.013,.126,'x',2)
}
block('Масляный поддон',0,.322,-1.38,iron,.294,.093,.423,6);
shaft('Масляный фильтр',-.19,.439,-1.516,blue,.048,.095,'x',1);
let head=moduleOf('Головка и ГРМ','Уложи прокладку, головку и клапаны. После распредвалов поставь шестерни и ремень. Зажигание подключается на последнем этапе.',[2.9,.62,1.53],[eng]);
block('Прокладка ГБЦ',0,.627,-1.31,graphite,.36,.011,.59,0);
block('Головка блока',0,.66,-1.31,alloy,.37,.056,.607,6);
for(let i=0;i<4;i++)for(let s of [-1,1]){
 let z=-1.52+i*.14;
 item((s<0?'Впускной':'Выпускной')+' клапан №'+(i+1),s*.081,.682,z,1,(b,t)=>{t(steel,.009,.087);t(bronze,.039,.009,'y',0,-.038);t(iron,.021,.036,'y',0,.019)})
}
for(let s of [-1,1]){
 item('Распредвал '+(s<0?'впуска':'выпуска'),s*.081,.731,-1.32,4,(b,t)=>{t(alloy,.018,.667,'z');for(let i=0;i<4;i++)t(iron,.036,.048,'z',0,.008,-.207+i*.14)});
 shaft('Шестерня ГРМ '+(s<0?'Л':'П'),s*.081,.73,-1.666,bronze,.074,.034,'z',1)
}
shaft('Шкив коленвала',0,.435,-1.666,alloy,.071,.044,'z',1);
bend('Ремень ГРМ',[[-.154,.73,-1.666],[-.086,.81,-1.666],[.086,.81,-1.666],[.154,.73,-1.666],[.068,.43,-1.666],[0,.36,-1.666],[-.068,.43,-1.666],[-.154,.73,-1.666]],.01,graphite,1);
item('Клапанная крышка',0,.775,-1.31,6,(b,t)=>{
 b(verm,.36,.046,.621);for(let s of [-1,1])b(verm,.112,.049,.6,s*.102,.032);
 for(let j=0;j<4;j++)b(alloy,.007,.008,.406,.074+j*.017,.059,0)
});
shaft('Маслозаливная пробка',-.103,.842,-1.539,black,.039,.027,'y',1);
let driveLine=moduleOf('Трансмиссия','Маховик крепится к коленвалу. Затем установи сцепление, коробку, кардан и задний редуктор. В заезде M переключает тип КПП.',[2.17,.54,4.7],[eng]);
for(let [n,z,r,d,c,f] of [['Маховик',-.978,.167,.035,alloy,6],['Диск сцепления',-.949,.145,.019,iron,0],['Корзина сцепления',-.922,.155,.029,bronze,4],['Выжимной подшипник',-.893,.049,.041,iron,1],['Колокол КПП',-.811,.18,.144,alloy,4],['Первичный вал',-.661,.036,.212,steel,1],['Корпус КПП',-.521,.119,.424,iron,4],['Выходная муфта',-.246,.084,.144,alloy,2],['Карданный вал',.422,.043,1.26,graphite,4],['Фланец хвостовика',1.064,.073,.04,steel,4]])shaft(n,0,.409,z,c,r,d,'z',f);
block('Редуктор',0,.372,1.237,iron,.32,.207,.336,4);
for(let s of [-1,1])shaft('Полуось '+(s<0?'левая':'правая'),s*.408,.352,1.237,alloy,.031,.541,'x',2);

let aux=moduleOf('Впуск и охлаждение','Поставь коллекторы и фильтр, закрепи радиатор. Патрубки соединяют его с двигателем. Вращай камеру, чтобы видеть выпуск под днищем.',[2.62,.49,2.81],[head]);
for(let j=0;j<4;j++)bend('Впускной канал №'+(j+1),[[-.15,.664,-1.526+j*.14],[-.256,.727,-1.526+j*.14],[-.364,.647,-1.526+j*.14]],.034,alloy);
block('Впускной ресивер',-.385,.587,-1.331,alloy,.137,.148,.577,4);
shaft('Дроссельный узел',-.385,.61,-1.675,bronze,.066,.132,'z',2);
block('Корпус воздушного фильтра',-.543,.552,-1.702,graphite,.163,.208,.218,2);
for(let j=0;j<4;j++)bend('Выпускная труба №'+(j+1),[[.155,.651,-1.522+j*.14],[.326,.62,-1.522+j*.14],[.314,.434,-1.321+j*.078],[.289,.233,-1.013+j*.044]],.029,bronze);
bend('Приёмная труба',[[.29,.226,-.937],[.266,.193,-.51],[.254,.166,.35],[.301,.165,1.18],[-.56,.199,1.675]],.043,iron,4);
shaft('Глушитель',-.566,.195,1.875,steel,.094,.405,'z');
block('Радиатор',0,.55,-1.865,iron,.856,.415,.052,4);
item('Вентилятор',0,.563,-1.806,3,(b,t)=>{t(graphite,.06,.052,'z');for(let j=0;j<4;j++){let v=b(steel,.023,.34,.02);v.rotation.z=j*pi/4}});
for(let k of [-1,1])bend(k===1?'Верхний патрубок':'Нижний патрубок',[[k*.32,.56+k*.16,-1.842],[k*.284,.55+k*.132,-1.678],[k*.174,.55+k*.118,-1.568]],.022,black);
block('Расширительный бачок',.543,.596,-1.571,0xd1d2c4,.131,.224,.165);
let susp=[];
for(let z of [-1.237,1.237])for(let s of [-1,1]){
 let n=(z<0?'Переднее':'Заднее')+(s<0?' левое':' правое');
 susp.push(moduleOf(n,'Рычаг держит ступицу. Стойка и пружина гасят удары. Тормозной диск и суппорт ставятся под колесо. Диск колеса и покрышка идут отдельно.',[s*1.71,.31,2.25],[z<0?chassis:driveLine]));
 block('Нижний рычаг',s*.576,.254,z,iron,.341,.052,.131);
 shaft('Шаровая опора',s*.673,.302,z,alloy,.044,.078,'y');
 block('Поворотный кулак',s*.663,.352,z,alloy,.072,.191,.09);
 shaft('Амортизатор',s*.592,.519,z,bronze,.041,.448,'y',3);
 item('Пружина',s*.591,.582,z,0,(b,t,g)=>{
 let p=Array.from({length:78},(_,i)=>V(.071*Math.cos(i*.476),i*.0031-.12,.071*Math.sin(i*.476)));
 g.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(p),86,.012,6),mat(verm)))});
 shaft('Опора стойки',s*.591,.736,z,graphite,.088,.035,'y',3);
 shaft('Ступица',s*.69,.337,z,iron,.075,.102,'x',1);
 shaft('Тормозной диск',s*.731,.337,z,steel,.189,.025,'x',2);
 block('Суппорт',s*.741,.369,z+.139,verm,.071,.149,.063,2);
 item('Литой диск',s*.77,.337,z,4,(b,t,g)=>{
 let r=new T.Mesh(new T.TorusGeometry(.244,.019,8,36),mat(alloy));r.rotation.y=pi/2;g.add(r);
 t(iron,.069,.086,'x');for(let k=0;k<5;k++){let a=b(alloy,.062,.025,.486);a.rotation.x=k*pi/5}
 });
 item('Зимняя шина',s*.77,.337,z,1,(b,t,g)=>{
 let r=new T.Mesh(new T.TorusGeometry(.291,.048,10,40),mat(0x16181d));r.rotation.y=pi/2;r.scale.z=2.06;g.add(r)
 })
}
let electric=moduleOf('Электрика и салон','Подключи зажигание, поставь органы управления и сиденья. Затем перейди к кузову и оптике.',[.81,.71,4.35],[head,driveLine,aux,...susp]);
block('Топливный бак',0,.486,1.64,iron,.69,.204,.41,4);
bend('Топливопровод',[[0,.481,1.618],[-.32,.37,.681],[-.336,.364,-.746],[-.337,.532,-1.218]],.013,bronze,3);
block('Аккумулятор',.46,.557,-1.082,graphite,.204,.226,.312);
shaft('Стартер',.23,.453,-.904,steel,.068,.216,'z');
shaft('Генератор',.28,.53,-1.537,alloy,.089,.133,'z',3);
for(let j=0;j<4;j++)shaft('Свеча №'+(j+1),0,.794,-1.508+j*.134,0xe3e4da,.019,.053,'y',1);
for(let j=0;j<4;j++)bend('Провод №'+(j+1),[[0,.818,-1.508+j*.134],[.16,.862,-1.468+j*.124],[.35,.677,-1.07+j*.03]],.008,black,1);
block('Пол салона',0,.394,.279,graphite,1.31,.026,1.382,6);
for(let s of [-1,1])item(s<0?'Водительское сиденье':'Пассажирское сиденье',s*.351,.565,.078,4,b=>{b(graphite,.47,.128,.449);b(iron,.455,.472,.119,0,.191,.178).rotation.x=.14;b(graphite,.239,.147,.106,0,.483,.209)});
block('Торпедо',0,.804,-.633,graphite,1.33,.183,.291,4);
shaft('Рулевая колонка',-.363,.862,-.443,iron,.044,.279,'z');
item('Руль',-.363,.874,-.285,1,(b,t,g)=>{let r=new T.Mesh(new T.TorusGeometry(.144,.018,8,36),mat(black));g.add(r);b(steel,.26,.027,.014)});
shaft('Рычаг переключения',0,.579,-.126,alloy,.02,.231,'y');
shaft('Рукоятка КПП',0,.718,-.126,graphite,.043,.07,'y',1);
// The same seventeen parts are used for the book, the physical shelves and both lifts.
const firstBody06=parts.length;
const outer06=moduleOf('Кузов и оптика','Стойки и крышу ставь на собранное шасси. Крылья и двери установи до стёкол и зеркал. На последнем этапе поставь оба бампера и капот.',[2.62,.45,6.41],[electric]);
for(let [n,f] of [
 ['Каркас и крыша',8],['Левое переднее крыло',4],['Правое переднее крыло',4],['Левое заднее крыло',4],['Правое заднее крыло',4],
 ['Двери слева',4],['Двери справа',4],['Лобовое стекло и дворники',2],['Заднее стекло',2],['Боковые стёкла слева',2],['Боковые стёкла справа',2],
 ['Левое зеркало',2],['Правое зеркало',2],['Крышка багажника',4],['Задний бампер и фонари',6],['Передний бампер и фары',6],['Капот',4]
])item(n,0,0,0,f,()=>{});
const normalParts=parts,normalModules=modules,irisBase=firstBody06-8;
const irisShop=irisMaterials(save.cars[2]);
const irisElectric={...electric,items:electric.items.slice(0,-8)};
parts=parts.slice(0,irisBase);modules=modules.slice(0,-2).concat(irisElectric);
for(let p of irisElectric.items){let cp={...p,chapter:irisElectric};parts[p.id]=cp;irisElectric.items[irisElectric.items.indexOf(p)]=cp}
let prevIris=irisElectric;
const irisCounts={};
for(let r of irisList){
 let [k,[ch,name],m,[x,y,z],w]=r;
 if(ch!==prevIris.name)prevIris=moduleOf(ch,'S13 • Следующая деталь взамен установленной поступит на тот же стеллаж у стены. T включает подсказки.',[x<0?-1.97:1.97,.41,3.8],[prevIris]);
 let copies=irisList.filter(a=>a[1][1]===name);
 if(copies.length>1){
  let base=name+(w?' '+(z<0?'перед.':'задн.'):'')+(Math.abs(x)>.04?(x<0?' Л':' П'):'');
  irisCounts[base]=(irisCounts[base]||0)+1;
  name=base+' · '+irisCounts[base]
 }
 let rows=irisRows.filter(a=>a.host===r);
 let p=item(name,0,0,0,/Стекло|Свет|Ремни/.test(ch)?1:2,(b,t,g)=>irisAdd(g,'part'+irisList.indexOf(r),rows,irisShop));
 p.irisRow=r
}
moduleOf('Замок зажигания','Установи личинку и вставь ключ. В салоне нажми I или щёлкни по ключу.',[.46,.17,1.3],[prevIris]);
item('Замок зажигания',.521,.627,-.318,2,(b,t)=>{b(0x151821,.086,.092,.098,0,0,-.04);t(0x93949c,.025,.031,'z')});
item('Ключ с брелоком',.521,.627,-.302,0,(b,t)=>{b(0xd7d5cb,.009,.005,.051,0,0,.022);b(0x382050,.046,.017,.05,0,0,.063);b(0x7130ca,.026,.076,.008,0,-.038,.095)});
for(let p of parts.slice(-2))p.irisRow={8:'04C'};
const irisParts=parts,irisModules=modules,flatShop=flatMaterials(save.cars[flatSix]);
// The 911 has its own 160 parts: a flat six behind the rear axle and a shaft to the front wheels.
parts=[];modules=[];
{
 const rearView=[.62,.5,2.5],base9=moduleOf('Силовая основа','911 • Мотор стоит за задней осью. Начни с лонжеронов, затем закрепи обе балки и опоры двигателя.',[2.6,.56,6.3]);
 for(let s of [-1,1])block(s<0?'Левый лонжерон':'Правый лонжерон',s*.463,.27,0,iron,.105,.121,3.6,4);
 for(let [z,n,w=1.224,y=.236] of [[-1.88,'Усилитель переднего бампера',1.16],[-1.2225,'Передний подрамник'],[-.2,'Поперечина тоннеля'],[1.05,'Задний подрамник'],[1.95,'Балка двигателя',1.03,.265]])block(n,0,y,z,alloy,w,.09,.12,4);
 for(let s of [-1,1])block('Опора двигателя '+(s<0?'Л':'П'),s*.3,.3,1.93,graphite,.11,.07,.11);
 const six9=moduleOf('Оппозитный мотор','Шесть цилиндров лежат друг против друга. Опусти коленвал в картер, затем поставь шатуны и поршни на обе стороны.',rearView,[base9]);
 item('Картер, левая половина',-.066,.415,1.62,6,(b,t)=>{b(alloy,.128,.23,.5);for(let i=0;i<4;i++)b(iron,.134,.2,.016,0,0,-.21+i*.14)});
 shaft('Коленвал',0,.415,1.6,steel,.036,.62,'z',5);
 item('Картер, правая половина',.066,.415,1.62,6,(b,t)=>{b(alloy,.128,.23,.5);for(let i=0;i<4;i++)b(iron,.134,.2,.016,0,0,-.21+i*.14)});
 const bore=(s,i)=>1.462+i*.146+(s>0?.026:0);
 for(let i=0;i<6;i++){
  const s=i<3?-1:1,z=bore(s,i%3);
  item('Шатун №'+(i+1),s*.13,.415,z,2,(b,t)=>{b(bronze,.12,.036,.028);t(bronze,.037,.03,'z',-s*.06);t(bronze,.022,.03,'z',s*.06)});
  item('Поршень №'+(i+1),s*.205,.415,z,1,(b,t)=>{t(alloy,.055,.066,'x');for(let l=0;l<3;l++)t(graphite,.0558,.005,'x',s*(.006+l*.011))})
 }
 block('Поддон картера',0,.281,1.62,alloy,.25,.04,.48,6);
 shaft('Масляный фильтр',.12,.31,1.92,blue,.042,.1,'z',1);
 block('Маслоохладитель',-.2,.585,1.87,alloy,.15,.08,.13,3);
 const head9=moduleOf('Головки и ГРМ','У оппозитного мотора две головки. Поставь прокладки, головки и клапаны слева и справа, затем закрой их крышками.',rearView,[six9]);
 for(let s of [-1,1]){
  const S9=s<0?'Л':'П',mid=bore(s,1);
  block('Прокладка головки '+S9,s*.252,.415,mid,graphite,.008,.17,.45,0);
  block('Головка блока '+S9,s*.292,.415,mid,alloy,.072,.19,.46,6);
  for(let i=0;i<3;i++)for(let q of [1,-1]){
   const n=(s<0?0:3)+i+1;
   item((q>0?'Впускной':'Выпускной')+' клапан №'+n,s*.302,.415+q*.052,bore(s,i),1,(b,t)=>{t(steel,.008,.09,'x');t(bronze,.032,.008,'x',-s*.042);t(iron,.018,.03,'x',s*.022)})
  }
  for(let q of [1,-1])item('Распредвал '+(q>0?'впуска ':'выпуска ')+S9,s*.356,.415+q*.052,mid,3,(b,t)=>{t(alloy,.016,.47,'z');for(let i=0;i<3;i++)t(iron,.031,.036,'z',s*.006,0,-.146+i*.146)});
  bend('Цепь ГРМ '+S9,[[0,.455,1.352],[s*.18,.5,1.352],[s*.37,.49,1.352],[s*.392,.415,1.352],[s*.37,.345,1.352],[s*.18,.335,1.352],[0,.375,1.352]],.009,graphite,1);
  item('Крышка головки '+S9,s*.404,.415,mid,6,(b,t)=>{b(verm,.05,.196,.48);for(let i=0;i<5;i++)b(alloy,.008,.012,.42,s*.026,-.066+i*.033)})
 }
 shaft('Шкив коленвала',0,.415,1.94,graphite,.076,.036,'z',1);
 item('Маслозаливная горловина',.15,.6,1.93,1,(b,t)=>{t(graphite,.019,.13);t(0xe0b22c,.03,.026,'y',0,.07)});
 const drive9=moduleOf('Трансмиссия 4S','Полный привод: коробка стоит перед мотором, вал в тоннеле ведёт к переднему редуктору. Полуоси ставь после дифференциала.',[2.35,.6,4.9],[six9]);
 for(let [n,z,r,d,c,f] of [['Маховик',1.318,.152,.03,alloy,6],['Диск сцепления',1.292,.128,.014,iron,0],['Корзина сцепления',1.268,.142,.026,bronze,4],['Выжимной подшипник',1.24,.045,.034,iron,1]])shaft(n,0,.4,z,c,r,d,'z',f);
 item('Картер с дифференциалом',0,.37,1.12,6,(b,t)=>{t(alloy,.165,.2,'z',0,.02);t(alloy,.105,.3,'x',0,-.02,.1);for(let i=0;i<6;i++){const a=i*pi/3;b(iron,.02,.02,.21,.158*Math.cos(a),.02+.158*Math.sin(a))}});
 item('Корпус коробки',0,.38,.78,6,(b,t)=>{b(alloy,.25,.23,.46);for(let i=0;i<5;i++)b(iron,.262,.24,.014,0,0,-.19+i*.095)});
 shaft('Муфта полного привода',0,.34,.49,graphite,.082,.12,'z',4);
 for(let s of [-1,1])item('Полуось '+(s<0?'задняя левая':'задняя правая'),s*.41,.335,flatAxle,2,(b,t)=>{t(alloy,.024,.5,'x');for(let k of [-1,1])t(graphite,.052,.09,'x',k*.2)});
 shaft('Карданный вал в тоннеле',0,.315,-.33,steel,.034,1.5,'z',4);
 item('Передний редуктор',0,.31,-1.2,4,(b,t)=>{t(alloy,.092,.2,'z');t(alloy,.074,.26,'x',0,0,-.03)});
 for(let s of [-1,1])item('Полуось '+(s<0?'передняя левая':'передняя правая'),s*.4,.325,-flatAxle,2,(b,t)=>{t(alloy,.02,.52,'x');for(let k of [-1,1])t(graphite,.044,.08,'x',k*.2)});
 const air9=moduleOf('Впуск, выпуск, охлаждение','Коллекторы впуска идут сверху, выпуск — снизу. Радиаторы стоят спереди за бампером, трубки проходят под полом.',[.7,.52,3.1],[head9]);
 for(let s of [-1,1])item('Впускной коллектор '+(s<0?'Л':'П'),s*.23,.565,bore(s,1),3,(b,t,g)=>{
  t(graphite,.052,.45,'z',-s*.05,.045);
  for(let i=0;i<3;i++){const z=(i-1)*.146;g.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3([V(-s*.04,.045,z),V(s*.03,.03,z),V(s*.062,-.055,z)]),12,.027,8),mat(alloy)))}
 });
 item('Распределитель впуска',0,.625,1.62,3,(b,t)=>{t(graphite,.05,.3,'x');b(alloy,.13,.07,.11);t(alloy,.046,.13,'z',0,0,.1)});
 shaft('Дроссельная заслонка',0,.625,1.81,bronze,.052,.07,'z',2);
 item('Корпус воздушного фильтра',0,.665,1.93,3,(b,t)=>{b(graphite,.42,.09,.15);for(let i=0;i<7;i++)b(iron,.4,.006,.008,0,.047,-.054+i*.018)});
 for(let s of [-1,1])item('Выпускной коллектор '+(s<0?'Л':'П'),s*.33,.26,bore(s,1),3,(b,t,g)=>{for(let i=0;i<3;i++){const z=(i-1)*.146;g.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3([V(-s*.02,.07,z),V(s*.05,.02,z),V(s*.085,-.012,z*.55+.05),V(s*.095,-.02,.24)]),16,.021,8),mat(bronze)))}});
 for(let s of [-1,1])shaft('Катализатор '+(s<0?'Л':'П'),s*.47,.4,1.86,steel,.05,.16,'z',2);
 for(let s of [-1,1])item('Глушитель '+(s<0?'Л':'П'),s*.51,.3,1.8,3,(b,t)=>{t(steel,.072,.28,'z');t(iron,.075,.02,'z',0,0,.1);t(iron,.075,.02,'z',0,0,-.1)});
 for(let s of [-1,1])item('Патрубки выпуска '+(s<0?'Л':'П'),s*.475,.255,1.92,2,(b,t)=>{for(let k of [-1,1])t(0xc6ccd2,.034,.17,'z',k*.045)});
 for(let s of [-1,1])item('Радиатор '+(s<0?'левый':'правый'),s*.6,.36,-1.8,3,(b,t,g)=>{const a=b(iron,.34,.22,.045);a.rotation.y=-s*.42;for(let i=0;i<4;i++){const e=b(alloy,.33,.006,.05,0,-.08+i*.052);e.rotation.y=-s*.42}});
 for(let s of [-1,1])bend('Трубка охлаждения '+(s<0?'Л':'П'),[[s*.5,.32,-1.76],[s*.36,.24,-1.45],[s*.34,.215,-.6],[s*.34,.215,.7],[s*.24,.3,1.34]],.019,alloy,3);
 block('Бачок охлаждающей жидкости',-.38,.6,1.9,0xd1d2c4,.13,.15,.12);
 const corners9=[];
 for(let z of [-flatAxle,flatAxle])for(let s of [-1,1]){
  const front=z<0,m=moduleOf((front?'Переднее':'Заднее')+(s<0?' левое':' правое'),front?'Спереди стойка McPherson. После ступицы поставь перфорированный диск, жёлтый суппорт и колесо.':'Сзади многорычажная подвеска. После ступицы поставь перфорированный диск, жёлтый суппорт и колесо.',[s*1.71,.31,2.25],[front?base9:drive9]);
  corners9.push(m);susp.push(m);
  item('Нижний рычаг',s*.57,.232,z,2,(b,t)=>{const a=b(alloy,.33,.032,.055,0,0,-.05),q=b(alloy,.33,.032,.055,0,0,.05);a.rotation.y=.22;q.rotation.y=-.22});
  item('Поворотный кулак',s*.655,.32,z,2,(b,t)=>{b(alloy,.06,.19,.09);t(steel,.028,.05,'y',0,-.08)});
  shaft('Амортизатор',s*.585,.5,z,0xd9a51f,.032,.4,'y',3);
  item('Пружина',s*.585,.55,z,0,(b,t,g)=>{const p=Array.from({length:70},(_,i)=>V(.058*Math.cos(i*.476),i*.0032-.11,.058*Math.sin(i*.476)));g.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(p),86,.009,6),mat(verm)))});
  shaft('Опора стойки',s*.585,.69,z,graphite,.075,.03,'y',3);
  shaft('Ступица',s*.69,.3283,z,iron,.07,.09,'x',1);
  const width=front?.84:1,at=s*(front?.763:.75),wheel9=(name,fast,pick,row)=>item(name,at,.3283,z,fast,(b,t,g)=>{const half=group(g);half.scale.x=-s*width;flatAdd(half,'part-'+name,flatRows.filter(r=>r[0]===row&&pick.includes(r[1])),flatShop)});
  wheel9('Перфорированный диск',2,['disc'],17);wheel9('Шестипоршневой суппорт',2,['caliper'],18);
  wheel9('Диск Carrera S',5,['rim','rimBody','silver','plastic'],17);wheel9('Шина N0',1,['rubber'],17)
 }
 const wire9=moduleOf('Электрика и салон 911','Подключи катушки зажигания, затем собери салон. Руль слева, его сторону можно поменять в тюнинге.',[.81,.71,4.35],[head9,drive9,air9,...corners9]);
 item('Топливный бак',0,.325,-.93,4,(b,t)=>{b(graphite,.8,.18,.36);t(steel,.07,.02,'y',.2,.1)});
 bend('Топливопровод',[[.2,.3,-.76],[.24,.22,-.4],[.24,.22,.8],[.17,.45,1.4],[.16,.55,1.52]],.011,bronze,3);
 block('Аккумулятор',0,.62,-.97,graphite,.27,.17,.17);
 shaft('Стартер',-.19,.5,1.25,steel,.048,.17,'z');
 shaft('Генератор',.2,.55,1.93,alloy,.066,.11,'z',3);
 for(let i=0;i<6;i++){const s=i<3?-1:1;item('Катушка зажигания №'+(i+1),s*.442,.415,bore(s,i%3),1,(b,t)=>{b(graphite,.05,.034,.05);t(steel,.012,.07,'x',-s*.03)})}
 block('Пол салона',0,.27,-.1,graphite,1.31,.026,1.5,6);
 for(let s of [-1,1])item(s<0?'Водительское сиденье':'Пассажирское сиденье',s*.36,.42,.08,4,b=>{b(graphite,.47,.12,.449);b(iron,.44,.46,.11,0,.24,.2).rotation.x=.2;b(0x31353b,.27,.4,.03,0,.24,.14).rotation.x=.2;b(graphite,.24,.14,.09,0,.53,.27)});
 item('Торпедо',0,.8,-.6,4,(b,t)=>{b(graphite,1.33,.13,.34);b(alloy,1.28,.014,.012,0,-.02,.174);for(let i=0;i<5;i++)t(0x0c0e11,[.036,.05,.062,.05,.036][i],.03,'z',-.36+(i-2)*.082,.045,.17)});
 shaft('Рулевая колонка',-.36,.8,-.42,iron,.034,.24,'z');
 item('Руль',-.36,.84,-.31,1,(b,t,g)=>{let r=new T.Mesh(new T.TorusGeometry(.165,.016,8,36),mat(black));g.add(r);b(steel,.3,.024,.014);b(steel,.024,.15,.014,0,-.075);t(graphite,.048,.03,'z')});
 shaft('Рычаг переключения',0,.52,-.16,alloy,.014,.2,'y');
 shaft('Рукоятка КПП',0,.635,-.16,graphite,.03,.05,'y',1);
 const outer9=moduleOf('Кузов и оптика 911','Панели настоящей 991. Крышка мотора сзади, багажник спереди. Капот ставится последним.',[2.62,.45,6.41],[wire9]);
 for(let [n,f] of [
  ['Каркас, крыша и пол',8],['Левое переднее крыло',4],['Правое переднее крыло',4],['Левое заднее крыло и порог',4],['Правое заднее крыло и порог',4],
  ['Левая дверь',4],['Правая дверь',4],['Лобовое стекло и дворники',2],['Заднее стекло',2],['Стёкла слева',2],['Стёкла справа',2],
  ['Левое зеркало',2],['Правое зеркало',2],['Крышка моторного отсека',4],['Задний бампер и фонари',6],['Передний бампер и фары',6],['Капот с гербом',4]
 ])item(n,0,0,0,f,()=>{})
}
const flatParts=parts,flatModules=modules;
parts=normalParts;modules=normalModules;
const setList=i=>{parts=i===2?irisParts:i===flatSix?flatParts:normalParts;modules=i===2?irisModules:i===flatSix?flatModules:normalModules};
const listFor=i=>i===2?irisParts:i===flatSix?flatParts:normalParts;


const book=document.createElement('div');book.id='book';book.hidden=true;document.body.appendChild(book);
let shop=false,returnDrive=false,project=false,hoodOpen=false,projectKit=null;
// The first bay keeps the original build. The second takes the selected sedan or coupe.
// Separate save slots keep the original parts lists available in case of a rollback.
const garageKey05=i=>i===2?'bokIrisRoad1':'bokAssembly06_'+i;
const builds05=models.map((_,i)=>{
 let slots=[];
 try{
  let done=JSON.parse(localStorage.getItem(garageKey05(i)));
  if(i===2&&done==null){
   let legacy=JSON.parse(localStorage.getItem('bokAssembly06_2'));
   if(Array.isArray(legacy))done=normalParts.every(p=>legacy.includes(p.id))?irisParts.map(p=>p.id):legacy.filter(id=>id<irisBase)
  }
  if(Array.isArray(done))for(let p of listFor(i))if(done.includes(p.id)&&p.deps.every(id=>slots[id]))slots[p.id]=true
 }catch{}
 return slots
});
let ready=builds05[save.index],pick=0,seated=-1,tight=0,heldTool=false,focus=V(),theta=2.5,elevation=.54,zoom=4,spinStart=null,bookNote='',lesson=0,manualPage=false;

const bayID05=(i=save.index)=>i===3?'01':'02',stationX=()=>save.index===3?jigX:garageCarX,stationZ=()=>save.index===3?jigZ:garageZ;
const carName05=(i=save.index)=>models[i].split(' • ')[0];
const other05=()=>save.index===3?save.right05:3;
const completed05=i=>listFor(i).reduce((sum,p)=>sum+Number(!!builds05[i][p.id]),0);
const done05=i=>completed05(i)===listFor(i).length;
project=done05(save.index);
const countDone=()=>parts.reduce((sum,p)=>sum+Number(!!ready[p.id]),0),needed=p=>p.deps.find(id=>!ready[id]);
const guided061=()=>cfg().tutorial061===true;
const ghost=new T.MeshBasicMaterial({color:0xff9f40,transparent:true,opacity:.76,depthWrite:false,depthTest:false});
let guide=new T.Group();shopScene.add(guide);
const boltIcons=group(shopScene);
let outLine=new T.Box3Helper(new T.Box3(),0xff9a41);shopScene.add(outLine);
const lessons=[
 ['Работа в гараже','В свободной сборке наведи точку на деталь и нажми E. У подъёмника своего бокса удерживай E. Клавиша T включает подсветку следующей детали и места установки. Клавиша Q возвращает деталь на место. Начни с Trueno AE86. Поставь 160 деталей и нажми F. Заработай на дрифте или доставках по J. Другие машины заказываются по N во вкладке «Авто». Tab переключает занятые боксы. Пока машина разобрана, её готовый вид можно посмотреть в магазине по N.'],
 ['Первая сборка','Выбери главу и деталь. С выключенными подсказками можно рассмотреть её отдельно. Включи T, чтобы увидеть оранжевый силуэт в месте установки. Нажми E или щёлкни по силуэту, затем удерживай E для крепежа. Кнопка «К следующей» найдёт доступную деталь. Q отменяет установку или снимает деталь без зависимых узлов.'],
 ['Осмотр и разборка','Потяни мышью по модели, прокрути колесо для приближения. Стрелки ← и → листают детали. Если сборка закрыта, нажми на название требуемой детали. Установленные детали помечены галочкой. Сборка сохраняется после затяжки.'],
 ['Первый пуск','После установки всех деталей нажми «Тест проекта». Кузовные детали лежат на длинном стеллаже у правой стены. Капот ставится последним. На месте V открывает капот. Закрой его, заведи мотор клавишей I и нажми C для вида из салона. Кнопки на панели нажимаются мышью.'],
 ['Коробка передач','M меняет автомат на МКПП. Клавиши 1–5 включают передачу, 0 — нейтраль, 6 — задний ход. Q и E переключают по одной ступени. Левый Shift выжимает сцепление, при смене ступени оно срабатывает и автоматически. В ручном режиме S тормозит, W даёт газ в выбранном направлении.'],
 ['Зимний занос','Разгонись на второй передаче до 45–60 км/ч. Поверни и ненадолго зажми пробел. Дай немного газа и поверни руль в сторону заноса. Выпрями колёса, чтобы засчитать серию. R возвращает на дорогу, B переносит в посёлок и обратно.'],
 ['Камера и свет','K открывает выбор подсветки салона и днища. I поворачивает ключ в замке. На Silvia зажми Z в салоне для обзора педалей. W — газ, S — тормоз, левый Shift — сцепление в МКПП. C меняет камеру, X удерживает вид спереди. L управляет светом и подъёмными фарами Trueno, P включает дворники. F1 скрывает интерфейс, F2 меняет графику, F3 показывает частоту кадров, F11 включает полный экран. G открывает журнал.']
];
function syncParts(){
 const inspect=!guided061()&&!ready[pick]&&seated!==pick;
 for(let p of parts)p.g.visible=inspect?p.id===pick:!!ready[p.id]||seated===p.id;
 guide.clear();for(let bolt of boltIcons.children)bolt.material.dispose();boltIcons.clear();
 let p=parts[pick],box3=new T.Box3().setFromObject(p.g),bounds=box3.getSize(V());
 outLine.box.copy(box3).expandByScalar(.012);outLine.visible=!!ready[pick]||seated===pick;
 focus.copy(box3.getCenter(V()));
 if(guided061()&&!ready[pick]&&seated!==pick){
 let ghostPart=p.g.clone();ghostPart.visible=true;ghostPart.traverse(m=>{if(m.isMesh){m.material=ghost;m.renderOrder=10}});guide.add(ghostPart)
 }
 if(seated===pick)for(let i=0;i<p.fast;i++){
 let ang=pi*2*i/p.fast+.45;
 let x=focus.x+Math.max(.049,bounds.x*.4)*Math.cos(ang),z=focus.z+Math.max(.049,bounds.z*.4)*Math.sin(ang);
 let m=tube(boltIcons,lit(0xf6a039),x,box3.max.y+.021,z,clamp(bounds.length()*.027,.008,.024),.017);
 m.material.depthTest=false;m.renderOrder=12
 }}
function choose(id,refit=true){
 if(!parts[id])return;
 heldTool=false;tight=0;seated=-1;pick=id;bookNote='';manualPage=false;
 const p=parts[id],v=p.chapter.cam;
 syncParts();if(refit){
 theta=v[0];elevation=v[1];zoom=v[2];
 if(!guided061()&&!ready[pick]){
  zoom=clamp(outLine.box.getSize(V()).length()*1.68,.37,9.3);
 }else if(v[2]>3.7)focus.lerp(V(0,.41,0),.55)
 }
 showBook()
}
function firstOpen(){
 let p=parts.find(p=>!ready[p.id]&&needed(p)===undefined);return p?p.id:pick
}
function showBook(){
 const p=parts[pick],chapter=p.chapter,index=modules.indexOf(chapter),done=countDone(),bad=needed(p),full=done===parts.length;
 let pages=modules.map((m,i)=>'<option value="'+i+'" '+(m===chapter?'selected':'')+'>'+String(i+1).padStart(2,'0')+'  '+m.name+'   ·   '+m.items.filter(x=>ready[x.id]).length+'/'+m.items.length+'</option>').join('');
 let rows=chapter.items.map(q=>'<button data-part="'+q.id+'" class="'+(q===p?'sel':'')+'">'+(ready[q.id]?'✓':needed(q)!==undefined?'·':'○')+' &nbsp; '+q.name+'</button>').join('');
 let action=ready[pick]?'Снять  ·  Q':bad!==undefined?(guided061()?'Сначала  ·  '+parts[bad].name:'Нет крепления'):seated===pick?'Держи E  ·  Затянуть':'Поставить  ·  E';
 book.innerHTML='<aside><small>БОКС '+bayID05()+' &nbsp; '+carName05()+' &nbsp; / &nbsp; '+done+' ИЗ '+parts.length+'</small><h2>Бортовой журнал</h2><button id="guide061" aria-pressed="'+guided061()+'"><b>T</b> Подсказки <span>'+(guided061()?'Включены':'Выключены')+'</span></button><progress max="'+parts.length+'" value="'+done+'"></progress><nav><button id="partsBtn" class="'+(manualPage?'':'sel')+'">Сборка</button><button id="lessonBtn" class="'+(manualPage?'sel':'')+'">Обучение</button></nav>'+(manualPage?
 '<div class="lessons">'+lessons.map(([title],i)=>'<button data-lesson="'+i+'" class="'+(i===lesson?'sel':'')+'">'+(i+1)+' &nbsp; '+title+'</button>').join('')+'</div><h3>'+lessons[lesson][0]+'</h3><p>'+lessons[lesson][1]+'</p><button id="cont">Вернуться к деталям →</button>':
 '<select id="chapter">'+pages+'</select><div id="rows">'+rows+'</div>'+(guided061()?'<p>'+chapter.tip+'</p><button id="next">К следующей →</button>':''))+
 '<button id="back">Закрыть  ·  G</button></aside><div id="label"><small>'+chapter.name.toUpperCase()+' &nbsp; / &nbsp; '+String(p.id+1).padStart(3,'0')+'</small><h2>'+p.name+'</h2><div>'+(bookNote||(ready[pick]?'Установлено':bad!==undefined?(guided061()?'Нужна предыдущая деталь':'Деталь на полке'):seated===pick?'Затяжка крепежа':'Креплений  ·  '+p.fast))+'</div><progress id="tight" max="'+Math.max(1,p.fast)+'" value="'+tight+'"></progress><button id="fitPart" class="sel">'+action+'</button>'+(full?'<button id="testProject">Тест проекта →</button>':'')+'</div><div id="orbitTip">ЛКМ  Обзор &nbsp; • &nbsp; Колесо  Масштаб &nbsp; • &nbsp; ← →  Деталь</div>';
 $('guide061').onclick=toggle061;
 $('fitPart').disabled=bad!==undefined&&!guided061()&&!ready[pick];
 $('back').onclick=closeBook;$('partsBtn').onclick=()=>{manualPage=false;showBook()};
 $('lessonBtn').onclick=()=>{manualPage=true;showBook()};
 for(let b of book.querySelectorAll('[data-lesson]'))b.onclick=()=>{lesson=+b.dataset.lesson;showBook()};
 if(manualPage)$('cont').onclick=()=>{manualPage=false;showBook()};
 else{
 $('chapter').onchange=e=>{let m=modules[+e.target.value];choose((m.items.find(q=>!ready[q.id])||m.items[0]).id)};
 for(let b of book.querySelectorAll('[data-part]'))b.onclick=()=>choose(+b.dataset.part);
 let row=$('rows').querySelector('.sel');$('rows').scrollTop=Math.max(0,row.offsetTop-$('rows').clientHeight/2);
 if($('next'))$('next').onclick=()=>choose(firstOpen())
 }
 $('fitPart').onpointerdown=e=>{e.preventDefault();if(ready[pick])removePart();else if(bad!==undefined)choose(bad);else engage()};
 if(full)$('testProject').onclick=roadTest
}
function storeBuild(){
 try{localStorage.setItem(garageKey05(save.index),JSON.stringify(parts.filter(p=>ready[p.id]).map(p=>p.id)))}catch{bookNote='Не удалось сохранить сборку'}
}
function engage(){
 let p=parts[pick];
 if(ready[pick])return guided061()?choose(firstOpen()):undefined;
 if(needed(p)!==undefined)return guided061()?choose(needed(p)):undefined;
 heldTool=true;
 if(seated!==pick){seated=pick;tight=0;syncParts();if(!guided061())zoom=p.chapter.cam[2];showBook()}
 if(p.fast===0)completePart()
}
function completePart(){
 let q=parts[pick];ready[pick]=true;heldTool=false;tight=0;seated=-1;storeBuild();
 let id=guided061()?firstOpen():pick;choose(id,true);
 if(countDone()===parts.length){bookNote='Сборка готова • проверь машину на трассе';showBook()}
}
function removePart(){
 heldTool=false;tight=0;
 if(seated===pick)return choose(pick);
 let blocking=parts.find(q=>ready[q.id]&&q.deps.includes(pick));
 if(blocking){bookNote=guided061()?'Сначала сними «'+blocking.name+'»':'На детали есть крепления';showBook();return}
 ready[pick]=false;storeBuild();choose(pick)
}
function openBook(){
 if(shop)return;
 putAway05();carry=-1;liveTurn=0;returnDrive=active;shop=true;active=false;held={};document.exitPointerLock?.();drag=false;
 $('hud').hidden=$('menu').hidden=true;book.hidden=false;
 if(gain){gain.gain.setTargetAtTime(0,audio.currentTime,.03);hiss.gain.setTargetAtTime(0,audio.currentTime,.03)}
 choose(guided061()?firstOpen():pick)
}
function closeBook(){
 shop=false;heldTool=false;spinStart=null;book.hidden=true;active=returnDrive;$('menu').hidden=active;$('hud').hidden=!active||clean;
 if(project&&!garageComplete()){project=false;hoodOpen=false;rebuild();enterGarage();notice('Машина снова на подъёмнике')}
 else if(!project&&garageComplete()){project=true;rebuild()}
 refreshBay();if(!active)page()
}
function bookKey(e){
 if(e.code==='KeyT'){e.preventDefault();if(!e.repeat)toggle061();return}
 if(e.target?.tagName==='SELECT'&&e.code!=='Escape'&&e.code!=='KeyG'&&e.code!=='KeyE')return;
 e.preventDefault();if(e.repeat)return;
 if(e.code==='Escape'||e.code==='KeyG')closeBook();
 if(e.code==='KeyE')engage();if(e.code==='KeyQ')removePart();
 if(e.code==='ArrowRight')choose(pick+1);if(e.code==='ArrowLeft')choose(pick-1)
}
window.addEventListener('pointerup',()=>{heldTool=false;spinStart=null});
window.addEventListener('pointercancel',()=>{heldTool=false;spinStart=null});
window.addEventListener('blur',()=>{heldTool=false;spinStart=null});
window.addEventListener('keyup',e=>{if(e.code==='KeyE')heldTool=false});
book.onwheel=e=>{if(!e.target.closest('aside,#label'))zoom=clamp(zoom*Math.exp(e.deltaY*.001),.27,10)};
book.onpointerdown=e=>{
 if(e.target.closest('aside,#label'))return;
 ray.setFromCamera(new T.Vector2(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2),shopCam);
 if(ray.intersectObject(guide,true).length){engage();return}
 spinStart=true;book.setPointerCapture(e.pointerId)
};
book.onpointermove=e=>{if(spinStart){theta-=e.movementX*.01;elevation=clamp(elevation+e.movementY*.01,-1.47,1.47)}};
function workshopFrame(now,dt){
 if(heldTool&&seated===pick){
 tight+=dt*6.2;$('tight').value=tight;
 for(let [i,m] of boltIcons.children.entries()){m.material.color.setHex(i<tight?0x68ffbb:0xff9842);m.rotation.y=now*.01}
 if(tight>=parts[pick].fast)completePart()
 }
 ghost.opacity=.57+Math.sin(now*.004)*.19;
 const side=book.querySelector('aside').offsetWidth;
 shopCam.aspect=innerWidth/innerHeight;shopCam.setViewOffset(innerWidth,innerHeight,-side*.5,0,innerWidth,innerHeight);
 shopCam.position.set(Math.sin(theta)*Math.cos(elevation),Math.sin(elevation),Math.cos(theta)*Math.cos(elevation)).multiplyScalar(zoom).add(focus);
 shopCam.lookAt(focus);ren.render(shopScene,shopCam)
}
function installKit(){
 let kit=group(auto.root);
 for(let m of save.index===flatSix?flatModules.slice(0,-1):normalModules)if(m!==outer06&&!susp.includes(m)){
 for(let q of m.items){
 if(q.name==='Пол салона')break;
 let piece=q.g.clone();piece.scale.y=1;piece.position.y=q.xyz.y;piece.visible=true;kit.add(piece)
 }}
 bake(kit);if(auto.iris){kit.scale.y=.718;kit.position.y=-.026}projectKit=kit
}
function roadTest(){
 if(countDone()!==parts.length)return;
 returnDrive=false;project=true;pending=cfg().turbo;closeBook();rebuild();parkCar();play();hoodOpen=false;motor=false;manual=true;chosen=0;
 notice(carName05()+'   ·   I — запустить   ·   1 — первая   ·   V — капот')
}
// The same part IDs and dependency graph are used on the shelves and in the book.
const racks=group(scene),onLift=group(scene,jigX,jigHeight,jigZ);let stock,liftParts;
// Long rails have their own low two-level rack. Large panels use the right wall.
const plinth=group(scene),trayX=.51,trayZ=27.29;
for(let x of [-1.57,2.59])for(let s of [-1,1]){
 box(plinth,coral,x,.54,trayZ+s*.284,.07,1.08,.063);
 box(plinth,baySteel,x,.056,trayZ+s*.284,.14,.106,.133)
}
for(let y of [.301,.872]){
 box(plinth,bayMetal,trayX,y,trayZ,4.27,.064,.651);
 box(plinth,slate,trayX,y-.029,trayZ-.323,4.27,.094,.035)
}
sign(plinth,'ОСНОВА   /   ЛОНЖЕРОНЫ',trayX,.838,trayZ-.346,1.18,.179,'#131e2e','#ffd795',pi);
castSoft(plinth,trayX,.027,trayZ,6,2.2);bake(plinth);poolMeshes(plinth);
const panelShelf06=group(racks),rackX06=-9.65;
for(let j=0;j<=6;j++){
 for(let k of [-1,1])box(panelShelf06,coral,rackX06+k*.48,1.26,26.01+1.35*j,.051,2.52,.052)
}
for(let j=0;j<4;j++){
 let y=.208+j*.765;
 box(panelShelf06,bayMetal,rackX06,y,30.06,1.015,.057,8.19);
 box(panelShelf06,slate,rackX06+.5,y-.029,30.06,.04,.097,8.19)
}
solid(rackX06,30.06,1.033,8.22);
sign(panelShelf06,'КУЗОВ   /   ОПТИКА',rackX06+.53,2.736,30.06,2.421,.453,'#111a2b','#ffe3bd',pi/2);
bake(panelShelf06);poolMeshes(panelShelf06);
function shelve(list){
 const stock=[],lift=[];
 for(let p of list){
 let show=p.g.clone(),place=p.g.clone();place.visible=false;onLift.add(place);lift.push(place);
 if(p.id>=firstBody06){stock.push(group(racks));continue}
 let a=new T.Box3().setFromObject(show),v=a.getSize(V()),mid=a.getCenter(V());
 show.position.sub(mid);let pose=group(racks),z,x,y;
 let t=p.id-2,m=Math.floor(t/48),j=(t%12-5.5)*.527,l=Math.floor(t%48/12);
 if(p.id<2){x=trayX;y=(p.id===0?.872:.301)+.093;z=trayZ;pose.rotation.y=pi/2}
 else{
 x=m===2?5.68:(m===0?-5.31:1.68)+j;z=m===2?30.21-j:35.87;y=.251+l*.55;
 pose.rotation.y=(m===2?pi/2:0)+(v.z>v.x?pi/2:0);
 let factor=Math.min(.46/Math.max(.001,v.x,v.z),.472/Math.max(v.y,.001),Math.max(1,.136/Math.max(.01,v.x,v.y,v.z)));
 y+=factor*v.y*.5;pose.scale.setScalar(factor)
 }
 pose.position.set(x,y,z);pose.add(show);show.visible=true;stock.push(pose)
 }
 return [stock,lift]
}
[stock,liftParts]=shelve(parts);
const [flatStock,flatLift]=shelve(flatParts);
let carry=-1,liveID=0,liveTurn=0,liveTime=0;
const highlightMat=new T.MeshBasicMaterial({color:0xffae44,transparent:true,opacity:.67,depthWrite:false,depthTest:false});
const activePiece=group(scene),handPiece=group(scene);
const marker=document.createElement('div');marker.id='partAim';$('hud').appendChild(marker);
let garageComplete=()=>countDone()===parts.length;
const parked05=group(scene),spares05=group(parked05);
let spareParts05=parts.map(p=>{let m=p.g.clone();spares05.add(m);return m});
const normalStock=stock,normalLift=liftParts,normalSpare=spareParts05,flatSpare=flatParts.map(p=>{const m=p.g.clone();spares05.add(m);return m});
const irisStock=stock.slice(0,irisBase),irisLift=liftParts.slice(0,irisBase),irisSpare=spareParts05.slice(0,irisBase);
for(let p of irisParts.slice(irisBase)){
 let sample=p.g.clone(),place=p.g.clone(),spare=p.g.clone();
 onLift.add(place);spares05.add(spare);irisLift.push(place);irisSpare.push(spare);
 let pose=group(racks),bounds=new T.Box3().setFromObject(sample),v=bounds.getSize(V()),mid=bounds.getCenter(V());
 sample.position.sub(mid);pose.add(sample);
 let f=Math.min(1.15/Math.max(v.x,v.z),.86/Math.min(v.x,v.z),.62/v.y,Math.max(1,.27/Math.max(v.x,v.y,v.z)));
 pose.rotation.y=v.x>v.z?pi/2:0;pose.scale.setScalar(f);
 const n=(p.id-irisBase)%18;
 pose.position.set(rackX06,.242+Math.floor(n/6)*.765+.5*f*v.y,26.685+1.35*(n%6));irisStock.push(pose)
}
function irisSwitch(i,other){
 // Refresh shows the parts of the two cars in the garage again.
 for(let arr of [normalStock,normalLift,normalSpare,irisStock,irisLift,irisSpare,flatStock,flatLift,flatSpare])for(let o of arr)o.visible=false;
 for(let p of [...normalParts,...irisParts,...flatParts])p.g.visible=false;
 setList(i);stock=i===2?irisStock:i===flatSix?flatStock:normalStock;liftParts=i===2?irisLift:i===flatSix?flatLift:normalLift;spareParts05=other===2?irisSpare:other===flatSix?flatSpare:normalSpare;
 tintShop()
}
// Цвет и сторона руля у деталей на полках и подъёмнике, как в настройках машины.
function tintShop(){
 flatShop.rim.color.set(save.cars[flatSix].rimPaint||0xcfd4d8);flatShop.rimBody.color.set(save.cars[flatSix].rimPaint||0x23272c);
 const c=save.cars[2];irisShop['01 | Iris violet satin'].color.set(c.color);irisShop['JDM • Bronze'].color.set(c.rimPaint||'#855f39');
 for(let p of irisParts.slice(irisBase)){
  let g=p.g,s=p.irisRow[8].startsWith('04')&&!c.right?-1:1;
  if(p.id>=irisParts.length-2){g.position.x=irisLift[p.id].position.x=irisSpare[p.id].position.x=p.xyz.x*s}
  g.scale.x=irisLift[p.id].scale.x=irisSpare[p.id].scale.x=s
 }
}


const jacks05=[group(scene,jigX,0,jigZ),group(scene,garageCarX,0,garageZ)];
for(let lift of jacks05){
 const g=new T.Group();
 for(let k of [-1,1]){
  box(g,0x152129,k*.544,.119,0,.345,.195,4.11);
  box(g,0xb94929,k*.544,.276,0,.317,.15,4.18);box(g,0x292f33,k*.544,.369,0,.281,.05,4.25);
  for(let j=0;j<11;j++)box(g,0xe1b55c,k*.544,.303,-1.91+j*.376,.323,.063,.193).rotation.x=-.19;
  for(let v of [-1,1]){
   tube(g,0x343f47,k*.544,.492,v*.864,.071,.213);
   tube(g,0x191f24,k*.544,.601,v*.864,.115,.036)
  }
 }
 bake(g);poolMeshes(g);lift.add(g)
}
// Cache each generated body until its vehicle or paint changes. Clones share mesh data.
let bare05=null,stationary05=null,lastStation05='',lastPark05='';
const bayLabels06=[group(scene,jigX,3.588,37.185),group(scene,garageCarX,3.588,37.185)];
function writeBay06(j,i){
 let node=bayLabels06[j],name=i==null?'СВОБОДНО   /   N   АВТО':models[i].replace(' • ','    ');
 if(node.name===name)return;
 for(let old of node.children){old.geometry.dispose();old.material.map.dispose();old.material.dispose()}
 node.clear();node.name=name;
 sign(node,name,0,-.479,0,4.332,.435,'#14283a',i==null?'#a1bbce':'#f8f6df',pi)
}
function attachPanels06(source,targets,activeSide){
 const zScale=activeSide?onLift.scale.z:spares05.scale.z;
 for(let [n,panel] of source.panels.entries()){
  let id=firstBody06+n,p=parts[id],target=targets[id];
  target.clear();target.add(panel.clone());target.position.y=source.body.position.y;
  target.scale.z=1/zScale;
  if(!activeSide)continue;
  p.g.clear();p.g.add(panel.clone());p.g.position.y=target.position.y;
  let sample=panel.clone(),box=new T.Box3().setFromObject(sample),v=box.getSize(V()),mid=box.getCenter(V());
  sample.position.sub(mid);let pose=stock[id];pose.clear();pose.add(sample);
  let largest=Math.max(v.x,v.z),smallest=Math.min(v.x,v.z);
  let f=Math.min(1,1.211/largest,.917/smallest,.649/v.y);
  pose.scale.setScalar(f);pose.rotation.y=v.x>v.z?pi/2:0;
  pose.position.set(rackX06,.242+Math.floor(n/6)*.765+.5*f*v.y,26.685+1.35*(n%6))
 }
}
function arrange05(){
 tintShop();
 const i=save.index,other=other05(),owned=other!==null,oppositeReady=owned&&done05(other);
 const seats05=p=>['Водительское сиденье','Пассажирское сиденье','Рулевая колонка','Руль'].includes(p.name);
 for(let p of parts.filter(seats05))p.g.position.x=liftParts[p.id].position.x=p.xyz.x*(cfg().right?-1:1);
 if(owned&&other!==2)for(let p of listFor(other).filter(seats05))spareParts05[p.id].position.x=p.xyz.x*(save.cars[other].right?-1:1);
 parked05.position.set(i===3?garageCarX:jigX,0,i===3?garageZ:jigZ);
 spares05.position.y=jigHeight;spares05.visible=owned&&!oppositeReady;
 onLift.position.set(stationX(),jigHeight,stationZ());
 onLift.scale.z=i<2?1.365/1.237:1;spares05.scale.z=owned&&other<2?1.365/1.237:1;
 let spec=JSON.stringify([i,cfg().color,cfg().kit,cfg().lower,cfg().wing,cfg().right]);
 if(lastStation05!==spec){
   if(i!==flatSix)for(let p of normalParts.slice(0,irisBase)){
    if(susp.includes(p.chapter))continue;
    for(let o of [p.g,liftParts[p.id]]){o.scale.y=i===2?.718:1;o.position.y=i===2?p.xyz.y*.718-.026:p.xyz.y}
   }
  if(bare05)disposeCar(bare05);
  bare05=car(i,cfg(),true);attachPanels06(bare05,liftParts,true);
  lastStation05=spec
 }
 let alt=JSON.stringify([other,oppositeReady,save.cars[other]]);
 if(lastPark05!==alt){
   if(other!==flatSix)for(let p of normalParts.slice(0,irisBase)){
    if(susp.includes(p.chapter))continue;
    let o=spareParts05[p.id];o.scale.y=other===2?.718:1;o.position.y=other===2?p.xyz.y*.718-.026:p.xyz.y
   }
  if(stationary05)disposeCar(stationary05);
  stationary05=null;
  if(owned){
   stationary05=car(other,save.cars[other],!oppositeReady);
   if(oppositeReady){
    parked05.add(stationary05.root);stationary05.driver.visible=false;
    setLights(stationary05,save.cars[other])
   }else attachPanels06(stationary05,spareParts05,false)
  }
  lastPark05=alt;
 }
 for(let p of listFor(other))spareParts05[p.id].visible=owned&&!!builds05[other][p.id];
 project=garageComplete();
 writeBay06(0,3);writeBay06(1,save.right05)
}
function changeBay05(index,fromMenu=false){
 if(!hasCar06(index)){notice('Бокс 02 свободен   ·   N → Авто');return}
 if(!fromMenu&&(!walking||!inBay()))return;
 putAway05();carry=-1;liveTurn=0;liveTime=0;
 seated=-1;heldTool=false;manualPage=false;tight=0;pick=0;hoodOpen=false;jobActive=false;
 save.index=index;if(index!==3)save.right05=index;irisSwitch(index,other05());motor=false;cranking=0;
 ready=builds05[index];project=garageComplete();pending=cfg().turbo;
 let here=walk.clone();parkCar();walking=true;
 if(fromMenu){walk.set(-2.01,1.646,24.51);heading=pi;pitch=-.128}else walk.copy(here);
 rebuild();refreshBay();lastUI=0;
 if(fromMenu)page();else notice('Бокс '+bayID05()+'   ·   '+carName05()+'   ·   '+countDone()+' / '+parts.length)
}
function blocked05(x,z,r){
 if(z<24||z>35||Math.abs(x)>11)return false;
 if(walking&&Math.abs(z-trayZ)<.41+r&&Math.abs(x-trayX)<2.145+r)return true;
 return Math.abs(x-parked05.position.x)<.926+r&&Math.abs(z-parked05.position.z)<2.3+r
}
function needBuild05(){
 if(garageComplete())return false;
 notice(carName05()+'   ·   Сначала собери машину   /   G журнал');return true
}
// The shelves are static until the active car or its parts change. Intersect
// the sights with cached part bounds, not hundreds of individual meshes.
const shelfRay061=new T.Ray(),hit061=V(),bounds061=irisParts.map(()=>({box:new T.Box3(),pad:new T.Box3()}));
const lastAim061=V(Infinity,0,0);
let lastYaw061,lastPitch061,aimed061=-1;
function cacheShelves061(){
 lastAim061.x=Infinity;
 for(let p of parts){
  let m=stock[p.id];if(!m.visible)continue;
  let {box,pad}=bounds061[p.id];
  box.setFromObject(m);pad.copy(box).expandByScalar(p.id<2?.085:.064)
 }
}
function shelfTarget061(){
 const from=follow13?cam.position:walk;
 if(from.equals(lastAim061)&&lastYaw061===heading&&lastPitch061===pitch)return aimed061;
 lastAim061.copy(from);lastYaw061=heading;lastPitch061=pitch;
 const c=Math.cos(pitch);
 shelfRay061.origin.copy(from);shelfRay061.direction.set(-Math.sin(heading)*c,Math.sin(pitch),-Math.cos(heading)*c);
 let winner=-1,best=Infinity;
 for(let id=0;id<stock.length;id++){
  let m=stock[id];if(!m.visible||ready[id])continue;
  let {box,pad}=bounds061[id],limit=id<2?4.05:2.55;
  if(Math.abs(walk.x-m.position.x)>limit||Math.abs(walk.z-m.position.z)>limit)continue;
  if(!shelfRay061.intersectBox(pad,hit061))continue;
  let d=walk.distanceToSquared(hit061);
  if(d>limit*limit)continue;
  let score=d+(shelfRay061.intersectBox(box,hit061)?0:20);
  if(score<best){best=score;winner=id}
 }
 return aimed061=winner
}
function partName061(id){
 const p=parts[id];
 return susp.includes(p.chapter)?p.name+' · '+p.chapter.name.toLowerCase():p.name
}
function missing061(id){
 let dep=needed(parts[id]);
 if(dep===undefined)return '';
 if(!guided061())return 'Нет крепления   ·   T подсказки';
 return 'Сначала установи   ·   '+partName061(dep)
}
function toggle061(){
 const on=!guided061();cfg().tutorial061=on;
 const saved=persist()!==false;
 if(shop){
  let keep=seated>=0||heldTool;
  manualPage=false;bookNote='';
  if(keep){syncParts();showBook()}else choose(on?firstOpen():pick);
  if(!saved){bookNote='Настройка действует до выхода';showBook()}
 }else{
  let t=liveTime,turn=liveTurn;
  refreshBay();liveTime=t;liveTurn=turn;
  lastUI=-100;
  notice((on?'Подсказки включены':'Свободная сборка')+(saved?'':'   ·   до выхода'))
 }
}
function refreshBay(){
 arrange05();
 if(carry>=0&&ready[carry])carry=-1;
 liveID=carry>=0?carry:firstOpen();liveTime=0;liveTurn=0;
 for(let p of parts){stock[p.id].visible=!ready[p.id]&&p.id!==carry;liftParts[p.id].visible=!!ready[p.id]}
 if(save.index===2){
  let used=new Set();
  for(let p of parts.slice(irisBase)){
   const n=(p.id-irisBase)%18;
   if(ready[p.id])continue;
   if(used.has(n))stock[p.id].visible=false;
   used.add(n)
  }
 }
 cacheShelves061();activePiece.clear();handPiece.clear();
 if(garageComplete())return;
 if(carry<0&&!guided061())return;
 let at=carry>=0?liftParts[liveID]:stock[liveID];
 let sample=at.clone();sample.visible=true;sample.traverse(m=>{if(m.isMesh){m.material=highlightMat;m.renderOrder=10}});
 if(carry>=0){
 activePiece.position.set(stationX(),jigHeight,stationZ());activePiece.scale.z=onLift.scale.z;
 let carried=stock[carry].clone();carried.position.set(0,0,0);carried.visible=true;
 carried.scale.multiplyScalar(carry<2?.13:carry>=firstBody06?.28:.68);handPiece.add(carried)
 }else{activePiece.position.set(0,0,0);activePiece.scale.z=1}
 if(guided061())activePiece.add(sample);
 marker.textContent=carry>=0?'УСТАНОВИТЬ':parts[liveID].name
}
function bayAction(){
 if(!walking||!inBay()||garageComplete())return;
 if(carry!==-1){
  if(Math.hypot(walk.x-stationX(),walk.z-stationZ())>3.89)return notice('Подойди к подъёмнику '+bayID05());
  if(needed(parts[carry])!==undefined)return notice(missing061(carry));
  liveTurn=1;return
 }
 let id=guided061()?liveID:shelfTarget061();
 if(id<0)return;
 let t=stock[id].position;
 if(guided061()&&Math.hypot(t.x-walk.x,t.z-walk.z)>(id<2?4.05:2.55))return notice('Подойди к подсвеченной детали');
 carry=id;refreshBay();notice('В руках   ·   '+partName061(carry))
}
function tickInstall(dt){
 if(!liveTurn)return;
 if(!held.KeyE||carry<0||!walking||!inBay()||Math.hypot(walk.x-stationX(),walk.z-stationZ())>3.89){liveTurn=0;liveTime=0;return}
 let p=parts[liveID];
 liveTime=Math.min(1,liveTime+dt/(.34+.141*p.fast));
 if(liveTime>=1&&needed(p)===undefined&&!ready[p.id]){
 ready[p.id]=true;carry=-1;storeBuild();refreshBay();if(project)rebuild();notice(garageComplete()?'Готово! Нажми F у подъёмника':p.name+' • установлено')
 }}
function garageFrame(t){
 let vis=cam.position.z>6&&cam.position.z<54&&Math.abs(cam.position.x)<29;
 bayRoom.visible=cam.position.z>-176&&Math.abs(cam.position.x)<205;
 racks.visible=vis;plinth.visible=vis&&active&&walking;onLift.visible=vis&&active&&!project;
 parked05.visible=vis;for(let m of bayLabels06)m.visible=vis;
 for(let j=0;j<2;j++){
  const id=j===0?3:save.right05;
  jacks05[j].visible=vis&&(id===null||(!done05(id)&&(active||save.index!==id)))
 }
 stock[0].visible=plinth.visible&&!ready[0]&&carry!==0;stock[1].visible=plinth.visible&&!ready[1]&&carry!==1;
 let show=active&&walking&&inBay();marker.hidden=true;activePiece.visible=show&&guided061()&&!garageComplete();handPiece.visible=show&&carry>=0;
 if(!show)return;
 let nextToCar=Math.hypot(walk.x-state.x,walk.z-state.z)<3.25&&carry<0;
 if(garageComplete()){
 if(pending===cfg().turbo)$('hint').textContent=Math.hypot(walk.x-state.x,walk.z-state.z)<3.8?'F   •   Сесть в '+carName05():'Готово   /   Бокс '+bayID05()+'   ·   F у машины';
 return
 }
 if(pending!==cfg().turbo)return;
 let at=Math.hypot(walk.x-stationX(),walk.z-stationZ());
 let p=parts[liveID],guided=guided061();
 if(carry>=0){
  handPiece.quaternion.copy(cam.quaternion);handPiece.position.copy(V(.24,-.26,-.64).applyQuaternion(cam.quaternion).add(cam.position));
  if(needed(p)!==undefined){
   activePiece.visible=false;
   $('hint').textContent=guided||at<3.89?missing061(carry)+'   /   Q вернуть':partName061(carry);
   return
  }
  $('hint').textContent=liveTurn?'Крепёж   •   '+Math.floor(liveTime*100)+' %':at<3.89?'Удерживай E   •   '+p.name:guided?'К подъёмнику '+bayID05()+'   •   '+at.toFixed(1)+' м':partName061(carry);
 }else if(!guided){
  const id=shelfTarget061();
  $('hint').textContent=id<0?'':'E   Взять   •   '+partName061(id);
  return
 }else{
  const v=stock[liveID].position,d=Math.hypot(v.x-walk.x,v.z-walk.z);
  $('hint').textContent=d<(liveID<2?4.05:2.55)?'E   Взять   •   '+p.name:nextToCar?'G  •  Сборка '+carName05():'Деталь на полке   •   '+d.toFixed(1)+' м'
 }
 if(!guided||clean)return;
 highlightMat.opacity=.47+Math.sin(t*4)*.21;
 let v=stock[liveID].position;
 let target=carry<0?v.clone().add(V(liveID<2?-.77:0,liveID<2?.14:.27,0)):V(stationX(),2.13,stationZ()),where=target.project(cam);
 let behind=where.z>1||where.z<0;
 if(behind){where.x=where.x>0?-1:1;where.y=-.05}
 let u=clamp(where.x*.5+.5,.123,.87),y=clamp(.5-where.y*.5,.205,.74);
 marker.hidden=false;marker.style.left=(u*100)+'%';marker.style.top=(y*100)+'%';
 marker.textContent=(u<=.123?'◀  ':'')+(carry<0?p.name:'Подъёмник '+bayID05())+(u>=.87?'  ▶':'')
}
function parkCar(){
 putAway05();carry=-1;liveTurn=0;spawn(true);state.x=stationX();state.z=stationZ();state.yaw=0;hoodOpen=false;drag=false;
}
function enterGarage(){
 parkCar();walking=true;walk.set(-2.01,1.646,24.51);heading=pi;pitch=-.128;work=0;msgTime=0;liveTurn=0;carry=-1;
 $('notice').textContent='';refreshBay()
}
function startInGarage(){
 enterGarage();active=true;started=true;$('hud').hidden=false;$('menu').hidden=true
}
const deskX=-3.148,deskZ=28.88;
const desk=group(scene);
const deskNear=()=>walking&&Math.hypot(walk.x-deskX,walk.z-deskZ)<1.72&&((walk.x-deskX)*Math.sin(heading)+(walk.z-deskZ)*Math.cos(heading)>.21);
{
 const d=group(desk,deskX,0,deskZ);
 solid(deskX,deskZ,1.36,.74);
 castSoft(d,0,.026,0,2.7,1.98,.93);
 for(let x of [-.54,.54])for(let z of [-.279,.279]){
  tube(d,rubber,x,.09,z,.065,.044).rotation.z=pi/2;
  box(d,slate,x,.53,z,.066,.813,.066)
 }
 box(d,0x26373e,0,.56,0,1.185,.715,.583);
 for(let i=0;i<4;i++){
  box(d,0xa63c26,0,.332+i*.155,-.309,1.087,.131,.035);
  box(d,bayMetal,0,.366+i*.155,-.339,.595,.027,.039)
 }
 curvedBox(d,0x9b7756,0,.968,0,1.352,.097,.777,.018);
 const pc=group(d,0,1.038,-.015);
 curvedBox(pc,0x253339,0,0,0,.714,.042,.486,.017);
 for(let j=0;j<5;j++)for(let k=0;k<14;k++)box(pc,0x09101b,(k-6.5)*.045,.025,.166-j*.044,.039,.009,.035);
 box(pc,0x576a78,0,.024,-.151,.184,.003,.108);
 let lid=group(pc,0,.234,.261);lid.rotation.x=.154;
 curvedBox(lid,0x101b23,0,0,0,.718,.458,.034,.016);
 const screen=tex(640,384,(g,W,H)=>{
  g.fillStyle='#182437';g.fillRect(0,0,W,H);g.fillStyle='#ff653c';g.fillRect(0,0,W,13);
  g.font='italic 1000 67px Arial';g.fillStyle='#fff';g.fillText('БОКОВОЙ',39,101);
  g.fillStyle='#fff0cd';g.font='600 39px Segoe UI';g.fillText('Авто и тюнинг',42,161);
  g.fillStyle='#ff6839';g.fillRect(40,225,554,97);
  g.fillStyle='#111b2b';g.font='bold 54px Arial';g.fillText('N    ОТКРЫТЬ',105,293)
 });
 let m=shape(lid,new T.PlaneGeometry(.678,.405),new T.MeshBasicMaterial({map:screen}),0,.01,-.018,1,1,1);m.rotation.y=pi;
 for(let k=0;k<3;k++){
  let x=.521,z=-.161+k*.175;
  tube(d,0x29303b,x,1.153,z,.061,.274);
  tube(d,[0xefa033,0x23a2cc,0xd73138][k],x,1.266,z,.062,.093);
  tube(d,0xced1d2,x,1.061,z,.062,.019)
 }
 curvedBox(d,0x13181f,-.49,1.054,-.082,.082,.065,.141,.029);
 let plate=sign(d,'N   /   НОУТБУК',0,.66,-.369,1.017,.226,'#101a23','#ffe6ab',pi);
 bake(desk);poolMeshes(desk);
}
const consoleHUD=document.createElement('div');consoleHUD.id='pcHint';$('hud').appendChild(consoleHUD);
consoleHUD.innerHTML='<b>N</b> Ноутбук';
function markDesk(){
 consoleHUD.hidden=true;
 if(clean||!walking||!active||!inBay()||inHand05||carry>=0||pending!==cfg().turbo)return;
 if(deskNear())$('hint').textContent='E   /   Ноутбук     ·     Авто и тюнинг';
 let pos=V(deskX,1.684,deskZ).project(cam);
 if(pos.z>1||pos.z<0||Math.abs(pos.x)>.86||Math.abs(pos.y)>.73)return;
 consoleHUD.hidden=false;consoleHUD.style.left=(pos.x*.5+.5)*100+'%';consoleHUD.style.top=(.5-pos.y*.5)*100+'%'
}
// The notebook uses the same parametric models as driving. The sample lives
// in a separate scene and never changes the car on the road or the save.
const styles05={
 lights:{title:'Свет'},
 cars:{title:'Авто'},
 color:{title:'Кузов',caption:'Эмаль для кузова',price:650},
 rim:{title:'Диски',caption:'Комплекты дисков',options:[['Заводские','Стандарт',0],['Bronze 10','10 спиц',2100],['Graphite 6','6 спиц',1950],['Mesh 18','Плетёные',2950],['Rally Aero','Турбо',2600],['Rotor 5','5 лопастей',2450]]},
 rimPaint:{title:'Цвет дисков',caption:'Эмаль для дисков',price:350},
 wing:{title:'Спойлеры',caption:'Задний спойлер',options:[['Без спойлера','Снять',0],['Street','Низкий',1200],['Ducktail','Утиный хвост',1700],['GT Wide','Высокий',2900]]}
};
const paints05=[['Снежный','#f4f3ef'],['Серебро','#b0bdc9'],['Асфальт','#454c56'],['Ночь','#13151b'],['Алый','#d92b2b'],['Вишня','#922440'],['Апельсин','#fc641f'],['Лимон','#ffcb2b'],['Бирюза','#00a6a4'],['Лесной','#216455'],['Мята','#8fe4bd'],['Лайм','#a3e136'],['Лазурь','#32a2ea'],['Кобальт','#2453d2'],['Ирис','#8042b7'],['Сакура','#ee71a4']];
const rub05=v=>v.toLocaleString('ru-RU')+' ₽';
const label05=(key,value)=>styles05[key].options?styles05[key].options[value][0]:paints05.find(([_,hex])=>hex===value)?.[0]||value.toUpperCase();
function partIcon05(key,n){
 let svg='';
 if(key==='rim'){
  let count=[5,10,6,9,15,5][n],col=['#d7e2ee','#dfa352','#97a4b2','#c9d6de','#e9ede9','#bfc4d0'][n];
  svg='<circle cx="40" cy="32" r="31" fill="#060a0e"/><circle cx="40" cy="32" r="25" fill="'+(n===4?col:'#202a34')+'" stroke="'+col+'" stroke-width="2"/>';
  for(let i=0;i<count;i++)svg+='<g transform="rotate('+i*360/count+' 40 32)" fill="'+col+'">'+(n===3?'<path d="M39 32L29 10H31L41 32M39 32L48 10H50L41 32"/>':n===4?'<rect x="38.7" y="12" width="2.6" height="6" rx="1" fill="#101620"/>':n===5?'<path d="M37 33Q31 22 35 8L43 8Q39 18 44 31Z"/>':'<path d="M37 32L38 8H42L43 32Z"/>')+'</g>';
  svg+='<circle cx="40" cy="32" r="6" fill="'+col+'"/><circle cx="40" cy="32" r="3" fill="#22303d"/>'
 }else{
  svg='<path d="M6 48L19 37 29 32 71 32 75 38 73 49 69 51H6Z" fill="#536679"/><path d="M28 34H71L74 38H24Z" fill="#a8bac9"/><rect x="59" y="39" width="15" height="4" fill="#fd6444"/>';
  if(n===1)svg+='<path d="M31 32L31 24 68 23 73 26 68 27H43V32Z" fill="#dbe9f5"/>';
  if(n===2)svg+='<path d="M24 33L52 28 72 22 73 32Z" fill="#e1eaf2"/>';
  if(n===3)svg+='<path d="M40 32L49 14H53L45 32M63 32L55 13H59L67 32" fill="#99aab7"/><path d="M17 8L74 5 76 16 31 16Z" fill="#d7e2ed"/><path d="M24 11H71" stroke="#394a56" stroke-width="2"/>'
 }
 return '<svg viewBox="0 0 80 64" aria-hidden="true">'+svg+'</svg>'
}
let notebook=false,sample05=null,browse05='color',choice05='',inHand05=null,fitTime05=0,applying05=false;
const catalog=document.createElement('section');catalog.id='notebook';catalog.hidden=true;document.body.appendChild(catalog);
catalog.innerHTML=`
<header><strong>БОКОВОЙ<span>.</span></strong><em>АВТО И ТЮНИНГ</em><div id="pcCash"></div><button id="leavePC">Esc &nbsp; ✕</button></header>
<div id="showcase"><div class="sampleLabel"><small>ПРИМЕРКА</small><h2 id="sampleCar"></h2></div>
<div class="sampleTools"><button id="pcReset" title="Исходный ракурс">↻ Ракурс</button><span>ЛКМ &nbsp; Вращать &nbsp; · &nbsp; Колесо &nbsp; Приблизить</span></div></div>
<aside id="catalogPanel"><nav id="categories"></nav><div id="shelf05"></div><footer><div id="buyInfo"></div><button id="buy05"></button><div id="buyTip"></div></footer></aside>`;
const studio05=new T.Scene(),lens05=new T.PerspectiveCamera(36,1,.04,110);
let yaw05=2.3,pitch05=.254,zoom05=1,spin05=false;
studio05.background=new T.Color(0x263344);studio05.fog=new T.FogExp2(0x263344,.076);
studio05.add(new T.HemisphereLight(0xebf3ff,0xa9b8cb,1.58));
for(let [x,z,c,a] of [[-5,-3,0xfff0e2,1.44],[4,2,0xb3deff,1.42],[3,-5,0xffffff,.53]]){
 let key=new T.DirectionalLight(c,a);key.position.set(x,5,z);studio05.add(key)
}
{
 let floor=tex(1024,1024,(ctx,w,h)=>{
 let g=ctx.createRadialGradient(512,512,0,512,512,504);
 for(let [t,col] of [[0,'#556673'],[.46,'#3a4855'],[1,'#0e1722']])g.addColorStop(t,col);
 ctx.fillStyle=g;ctx.fillRect(0,0,w,h);ctx.strokeStyle='#cbe5fd13';ctx.lineWidth=1;
 for(let i=0;i<=w;i+=64){ctx.beginPath();ctx.moveTo(i,0);ctx.lineTo(i,w);ctx.moveTo(0,i);ctx.lineTo(w,i);ctx.stroke()}
 for(let r of [318,323]){ctx.beginPath();ctx.strokeStyle='#ccdcec43';ctx.arc(512,512,r,0,pi*2);ctx.stroke()}
 for(let i=0;i<60;i++){let a=pi*i/30;ctx.beginPath();ctx.strokeStyle=i%5?'#b1bccb33':'#ebefe899';ctx.arc(512,512,328,a,a+.022);ctx.stroke()}
 });
 floor.anisotropy=4;
 let plane=shape(studio05,new T.PlaneGeometry(10,10),new T.MeshBasicMaterial({map:floor}),0,-.004,0,1,1,1);plane.rotation.x=-pi/2;
 let base=shape(studio05,new T.PlaneGeometry(60,60),new T.MeshBasicMaterial({color:0x0e1722}),0,-.02,0,1,1,1);base.rotation.x=-pi/2;
 castSoft(studio05,0,.022,0,5.08,9.3,.94)
}
function samplePose05(){
 yaw05=browse05==='lights'?2.37:browse05==='wing'?.76:(browse05==='color'||browse05==='cars')?2.29:1.955;
 pitch05=browse05==='wing'?.251:.193;zoom05=1
}
function drawStudio05(now,dt){
 let rect=$('showcase').getBoundingClientRect(),w=rect.width,h=rect.height;
 if(!sample05||!w||!h)return;
 let dist=Math.max(5.88,9.62/(w/h))*zoom05;
 lens05.aspect=w/h;lens05.updateProjectionMatrix();
 let center=browse05==='wing'?.52:0;
 lens05.position.set(Math.sin(yaw05)*dist*Math.cos(pitch05),.712+Math.sin(pitch05)*dist,center+Math.cos(yaw05)*dist*Math.cos(pitch05));
 lens05.lookAt(0,.71,center);
 display(sample05,0,0,0,0,0,false,dt);sample05.driver.visible=false;
 ren.setViewport(rect.left,innerHeight-rect.bottom,w,h);
 ren.render(studio05,lens05);
 ren.setViewport(0,0,innerWidth,innerHeight)
}
function preview05(){
 let i=browse05==='cars'?choice05:save.index;let c=browse05==='cars'?save.cars[i]:browse05==='lights'?{...cfg(),...draft27}:{...cfg(),[browse05]:choice05};
 if(sample05)disposeCar(sample05);
 sample05=car(i,c);studio05.add(sample05.root);
 setLights(sample05,c)
}
function owned05(key,val){
 let c=cfg();return styles05[key].options?val===0||!!c.owned[key+val]:c.cans[key+val]>0
}
function vehicles06(){
 const list=sale06.map(i=>{
  let c=save.cars[i],owned=hasCar06(i),name=models[i].split(' • ');
  return '<button data-pick="'+i+'" style="--finish:'+c.color+'"><div><b>'+name[0]+'</b> <span>'+name[1]+'</span><small>'+hp(i,c)+' л.с.  ·  '+(i===flatSix?'Полный':'Задний')+' привод</small></div><strong>'+(owned?(save.right05===i?'В боксе':'Куплено'):rub05(prices06[i]))+'</strong></button>'
 }).join('');
 $('shelf05').innerHTML='<h2>Автомобили</h2><p>В комплекте все детали для сборки. Готовая машина показана для примера.</p><div id="autos06">'+list+'</div>';
 $('shelf05').scrollTop=0;samplePose05();
 select05(sale06.find(i=>!hasCar06(i))??save.right05)
}
function updateCar06(){
 let i=choice05,owned=hasCar06(i),cost=owned?0:prices06[i],low=save.cash<cost,here=i===save.index,btn=$('buy05');
 $('sampleCar').textContent=models[i].split(' • ')[0];
 $('pcCash').textContent=rub05(save.cash);
 $('buyInfo').innerHTML='<b>'+models[i]+'</b><b>'+(owned?completed05(i)+' / '+listFor(i).length:rub05(cost))+'</b>';
 btn.disabled=low||here;
 btn.textContent=here?'Уже в работе':low?'Не хватает '+rub05(cost-save.cash):owned?'Перейти к машине в боксе 02':'Купить за '+rub05(cost);
 $('buyTip').textContent=low?'J • Дальнобой 5 000 ₽, курьер 1 500 ₽. Дрифт тоже приносит деньги.':here?'Tab переключает боксы в гараже.':owned?'Сборка предыдущей машины сохранится.':'Детали появятся на полках. Сборка начнётся с нуля.';
 for(let el of $('shelf05').querySelectorAll('[data-pick]'))el.classList.toggle('picked',Number(el.dataset.pick)===i)
}
function purchase06(){
 const i=choice05;
 if(!sale06.includes(i)||i===save.index)return;
 const cost=hasCar06(i)?0:prices06[i];
 if(!Number.isFinite(save.cash)||save.cash<cost)return;
 if(cost){
  save.cash-=cost;save.garage06.push(i);
  if(persist()===false){save.cash+=cost;save.garage06.pop();$('buyTip').textContent='Не удалось сохранить покупку. Деньги остались у тебя.';return}
 }
 closePC05();changeBay05(i,true);clean=false;$('hud').hidden=false;
 notice(carName05(i)+(cost?'   ·   Куплено за '+rub05(cost):'')+'   ·   Бокс 02   /   '+parts.length+' деталей')
}
function updateOrder05(){
 if(browse05==='cars')return updateCar06();
 const key=browse05,kind=styles05[key],val=choice05,c=cfg();
 let paint=!kind.options,installed=val===c[key],owned=owned05(key,val);
 const price=owned?0:paint?kind.price:kind.options[val][2];
 let buy=$('buy05'),desc=paint?(key==='color'?'Кузов':'Диски')+' · '+val.toUpperCase():kind.options[val][1];
 $('buyInfo').innerHTML='<div><b>'+label05(key,val)+'</b><br><span>'+desc+'</span></div><b>'+(installed?'Установлено':price?rub05(price):'В наличии')+'</b>';
 buy.disabled=installed||price>save.cash;
 buy.textContent=installed?(paint?'Уже окрашено':'Уже установлено'):price>save.cash?'Не хватает '+rub05(price-save.cash):price?'Заказать за '+rub05(price):key==='wing'&&val===0?'Снять у машины':paint?'Взять баллончик':'Взять со склада';
 $('buyTip').textContent=installed?'Выбери другой вариант для примерки.':price>save.cash?'Заработай на дрифте или выполни доставку по J.':'После заказа подойди к своему подъёмнику и удерживай E.';
 $('pcCash').textContent=rub05(save.cash);
 $('shelf05').querySelectorAll('[data-pick]').forEach(b=>b.classList.toggle('picked',String(val)===b.dataset.pick));
 $('sampleCar').textContent=models[save.index].split(' • ')[0]
}
function select05(value){choice05=value;preview05();updateOrder05()}
let draft27;
const zones27=[['headColor','lightsOn','Фары'],['neon','under','Днище'],['cabinColor','cabinOn','Салон']];
const css27=document.createElement('style');css27.textContent=`
#notebook #categories{flex-wrap:wrap;column-gap:7px;row-gap:0;padding:0 4%}
#shelf05 .zone27{padding:10px 0;border-bottom:1px solid #334458}
.zone27 label{display:flex;align-items:center;justify-content:space-between;font-size:15px;font-weight:600}
.zone27 input[type=checkbox]{width:19px;height:19px;accent-color:#ff794b}
.zone27>div{display:flex;gap:8px;margin-top:8px;align-items:center}
#shelf05 .zone27 button{padding:0;width:clamp(22px,2.1vw,34px);aspect-ratio:1;border:2px solid #ffffff22;border-radius:50%}
#shelf05 .zone27 button[aria-pressed=true]{outline:2px solid white;outline-offset:2px}
.zone27 input[type=color]{margin-left:auto;background:#243446;border:1px solid #617088;width:44px;height:30px}
#bright27{width:100%;accent-color:#ff794b}
`;document.head.appendChild(css27);
function lightsPC27(){
 const c=cfg();draft27={lightsOn:c.lightsOn??auto.headlights,headColor:c.headColor||'#fff1d2',neon:c.neon||'#25caff',under:!!c.under,cabinOn:!!c.cabinOn,cabinColor:c.cabinColor||'#9654ff',brightness:c.brightness??75};
 $('sampleCar').textContent=models[save.index];$('pcCash').textContent=rub05(save.cash);
 $('shelf05').innerHTML='<h2>Свет и подсветка</h2>'+zones27.map(([color,on,name])=>'<div class="zone27"><label>'+name+'<input type="checkbox" id="pc27'+on+'"></label><div>'+['#fff1d2',...presets09].map(hex=>'<button title="'+name+' · '+hex+'" style="background:'+hex+'" data-zone="'+color+'" data-tone="'+hex+'"></button>').join('')+'<input type="color" title="Свой цвет · '+name+'" id="pc27'+color+'"></div></div>').join('')+'<div class="zone27"><label for="bright27">Яркость салона <span id="level27"></span></label><input id="bright27" type="range" min="5" max="100" step="5"></div>';
 $('shelf05').scrollTop=0;choice05=null;preview05();samplePose05();
 const lamp=new T.PointLight(0xffffff,0,1.65,2);lamp.position.set(0,.91,-.12);sample05.body.add(lamp);
 function refresh(){
  for(const [color,on] of zones27){
   $('pc27'+on).checked=draft27[on];$('pc27'+color).value=draft27[color];
  }
  for(const b of $('shelf05').querySelectorAll('[data-zone]'))b.setAttribute('aria-pressed',String(draft27[b.dataset.zone]===b.dataset.tone));
  $('level27').textContent=draft27.brightness+'%';$('bright27').value=draft27.brightness;
  setLights(sample05,draft27);
  const v=draft27.cabinOn?draft27.brightness/100:0;
  lamp.color.set(draft27.cabinColor);lamp.intensity=v*2.7;
  if(sample05.iris)ambientFor27(sample05,draft27);
  const dirty=Object.keys(draft27).some(k=>draft27[k]!== (k==='lightsOn'?(cfg().lightsOn??auto.headlights):cfg()[k]));
  $('buyInfo').innerHTML='<b>'+models[save.index].split(' • ')[0]+'</b><b>Бесплатно</b>';
  $('buy05').disabled=!dirty;$('buy05').textContent=dirty?'Применить свет':'Установлено';
  $('buyTip').textContent='Выбор цвета включает свет. Изменения действуют только для этой машины.';
 }
 for(const [color,on] of zones27){
  $('pc27'+on).onchange=e=>{draft27[on]=e.target.checked;refresh()};
  $('pc27'+color).oninput=e=>{draft27[color]=e.target.value;draft27[on]=true;refresh()};
  for(const b of $('shelf05').querySelectorAll('[data-zone="'+color+'"]'))b.onclick=()=>{draft27[color]=b.dataset.tone;draft27[on]=true;refresh()};
 }
 $('bright27').oninput=e=>{draft27.brightness=+e.target.value;draft27.cabinOn=true;refresh()};refresh()
}
function saveLight27(){
 const c=cfg(),old={...c};Object.assign(c,draft27);
 if(!persist()){Object.assign(c,old);$('buyTip').textContent='Не удалось сохранить. Попробуй ещё раз.';return}
 setLights(auto,c);applyAmbient();if(!lighting.hidden)drawLights();
 $('buy05').disabled=true;$('buy05').textContent='Установлено';$('buyTip').textContent='Свет сохранён для '+models[save.index];
}
function category05(key){
 browse05=key;let kind=styles05[key],c=cfg();
 $('categories').innerHTML=Object.entries(styles05).map(([k,v])=>'<button data-kind="'+k+'" class="'+(k===key?'picked':'')+'">'+v.title+'</button>').join('');
 document.querySelector('.sampleLabel small').textContent=key==='cars'?'АВТОМОБИЛИ   /   БОКС 02':'ПРИМЕРКА';
 if(key==='lights')return lightsPC27();
 if(key==='cars')return vehicles06();
 let html='<h2>'+kind.caption+'</h2>';
 if(kind.options){
  html+='<p>'+(key==='rim'?'Четыре диска в комплекте. Цвет меняется отдельно.':'Можно снять и поставить снова бесплатно.')+'</p><div class="products05">';
  for(let [i,[name,desc,price]] of kind.options.entries()){
   let text=c[key]===i?'На машине':owned05(key,i)?i?'На складе':'Бесплатно':rub05(price);
   html+='<button data-pick="'+i+'">'+partIcon05(key,i)+'<b>'+name+'</b><span>'+text+'</span></button>'
  }
  html+='</div>';
  if(key==='rim'&&c.rimPaint)html+='<p>На дисках сохранится краска '+label05('rimPaint',c.rimPaint)+'.</p>'
 }else{
  html+='<p>Баллончик · 400 мл &nbsp; / &nbsp; '+rub05(kind.price)+' за '+(key==='color'?'весь кузов':'четыре диска')+'</p><div class="paints05">';
  const saved=Object.keys(c.cans).filter(k=>k.startsWith(key+'#')&&c.cans[k]).map(k=>k.slice(key.length)).filter(k=>/^#[0-9a-f]{6}$/.test(k)&&!paints05.some(a=>a[1]===k));
  for(let [name,v] of [...paints05,...saved.map(v=>[v.toUpperCase(),v])]){
   html+='<button data-pick="'+v+'" title="'+name+'" style="--enamel:'+v+'"><i></i>'+name+(owned05(key,v)?' ✓':'')+'</button>'
  }
  html+='</div><label class="custom05">Свой цвет <input id="mix05" type="color" value="'+(c[key]||'#b7bdc8')+'"></label>'
 }
 $('shelf05').innerHTML=html;$('shelf05').scrollTop=0;samplePose05();
 if($('mix05'))$('mix05').oninput=e=>{let v=e.target.value;if(key==='color')sample05.paint.color.set(v);else sample05.rimcol.color.set(v);choice05=v;updateOrder05()};
 select05(c[key]||(kind.options?0:'#b7bdc8'))
}

function openPC05(key='color'){
 if(shop||notebook)return;
 if(jobActive){play();notice('J  ·  Сначала заверши заказ или откажись');return}
 if(Math.abs(state.v)>.62&&active&&!walking){notice('Остановись у гаража');return}
 if(!inBay()||!isShopPoint(state.x,state.z))enterGarage();
 if(pending!==cfg().turbo){pending=cfg().turbo;work=0}
 putAway05();carry=-1;liveTurn=0;refreshBay();drag=false;held={};
 lighting.hidden=true;notebook=true;active=false;document.exitPointerLock?.();$('notice').textContent='';
 $('menu').hidden=$('hud').hidden=true;catalog.hidden=false;category05(key);
 if(gain){gain.gain.setTargetAtTime(0,audio.currentTime,.03);hiss.gain.setTargetAtTime(0,audio.currentTime,.03)}
}
function closePC05(){
 if(!notebook)return;
 if(sample05){disposeCar(sample05);sample05=null}
 notebook=false;spin05=false;catalog.hidden=true;active=true;held={};drag=false;$('hud').hidden=clean;
 ren.setViewport(0,0,innerWidth,innerHeight);lastUI=-100
}
function takeOrder05(){
 if(!notebook||$('buy05').disabled)return;
 if(browse05==='lights')return saveLight27();
 if(browse05==='cars')return purchase06();
 const key=browse05,val=choice05,c=cfg(),kind=styles05[key],id=key+val;
 if(c[key]===val)return;
 let due=owned05(key,val)?0:kind.options?kind.options[val][2]:kind.price;
 if(due>save.cash)return;
 save.cash-=due;
 if(kind.options)c.owned[id]=true;else c.cans[id]=1;
 persist();closePC05();clean=false;$('hud').hidden=false;
 if(!walking)outside(false);
 inHand05={key,val,index:save.index,id};showPackage05();
 notice((due?'Заказ получен   ·   ':'В руках   ·   ')+label05(key,val)+'    /    Q вернуть на склад')
}
$('leavePC').onclick=closePC05;$('pcReset').onclick=samplePose05;$('buy05').onclick=takeOrder05;
$('categories').onclick=e=>{let b=e.target.closest('button');if(b)category05(b.dataset.kind)};
$('shelf05').onclick=e=>{let b=e.target.closest('[data-pick]');if(!b)return;
 let v=b.dataset.pick;if($('mix05'))$('mix05').value=v;select05(v.startsWith('#')?v:Number(v))};
const touch05=$('showcase');
touch05.onpointerdown=e=>{if(e.target.closest('button'))return;spin05=true;touch05.setPointerCapture(e.pointerId)};
touch05.onpointermove=e=>{if(spin05){yaw05-=e.movementX*.009;pitch05=clamp(pitch05+e.movementY*.006,.025,1.22)}};
touch05.onlostpointercapture=touch05.onpointerup=()=>spin05=false;
touch05.onwheel=e=>{e.preventDefault();zoom05=clamp(zoom05*Math.exp(e.deltaY*.0011),.47,1.6)};
const package05=group(scene),can05=group(package05),packet05=group(package05);
const canFinish05=new T.MeshStandardMaterial({roughness:.27,metalness:.39,envMap:ibl});
const spray05=new T.MeshBasicMaterial({transparent:true,opacity:.46,depthWrite:false,color:0xffffff});
const sprayPuffs05=[];
{
 tube(can05,0x151d27,0,0,0,.043,.19,disk);
 tube(can05,canFinish05,0,.004,0,.044,.138,disk);
 tube(can05,0x858f99,0,.096,0,.043,.015,disk);
 tube(can05,0xb6c1ca,0,-.093,0,.044,.009,disk);
 tube(can05,0x9ca5b0,0,.106,0,.028,.012,disk);
 tube(can05,0x141923,0,.121,0,.013,.021,disk);
 sign(can05,'BKV',0,.007,.044,.068,.025,'#131822','#f4f4f4');
 for(let i=0;i<41;i++){
  let m=shape(can05,new T.OctahedronGeometry(1,0),spray05,0,0,0,1,1,1);
  sprayPuffs05.push(m)
 }
 curvedBox(packet05,0x97683f,0,0,0,.353,.145,.228,.009);
 box(packet05,0xc0986d,0,.073,0,.081,.003,.226);
 box(packet05,0xc0986d,0,0,.115,.081,.145,.003);
 sign(packet05,'БОКОВОЙ',.032,0,.118,.218,.068,'#151e25','#ffceb2');
 package05.visible=false
}
function showPackage05(){
 let p=inHand05;
 can05.visible=!styles05[p.key].options;packet05.visible=!can05.visible;
 if(can05.visible){canFinish05.color.set(p.val);spray05.color.set(p.val)}
}
function restoreFinish05(){
 if(!inHand05||inHand05.index!==save.index)return;
 let c=cfg();
 if(inHand05.key==='color'){auto.paint.color.set(c.color);bare05.paint.color.set(c.color)}
 if(inHand05.key==='rimPaint')auto.rimcol.color.set(c.rimPaint||[save.index===2?0x856244:save.index===flatSix?0xcfd4d8:0xc8d1d7,0xc89046,0x444b58,0xb7bdc8,0xdad7d0,0xaba8a2][c.rim])
}
function putAway05(){
 restoreFinish05();inHand05=null;applying05=false;package05.visible=false;fitTime05=0
}
function atCar05(){return isShopPoint(state.x,state.z)&&Math.hypot(walk.x-state.x,walk.z-state.z)<3.62}
function installOrder05(dt,t){
 const p=inHand05;
 package05.visible=!!(p&&walking&&active);
 if(!p||!active||!walking)return;
 if(p.index!==save.index){putAway05();return}
 marker.hidden=true;activePiece.visible=handPiece.visible=false;
 let paint=can05.visible,near=atCar05(),fitting=near&&applying05&&held.KeyE;
 if(!fitting){if(fitTime05)restoreFinish05();fitTime05=0;applying05=false}
 else fitTime05=Math.min(1,fitTime05+dt/(paint?1.64:1.04));
 let f=fitTime05,osc=fitting?.095*Math.sin(f*12):0;
 package05.quaternion.copy(cam.quaternion);
 package05.position.copy(V((paint?.227:.218)+osc,paint?-.202:-.251,-.537).applyQuaternion(cam.quaternion).add(cam.position));
 can05.rotation.z=.21-osc*2;packet05.rotation.y=-.23;
 if(paint){
  for(let i=0;i<sprayPuffs05.length;i++){
   let m=sprayPuffs05[i];m.visible=!!fitting;
   if(fitting){
    let u=(t*2.7+i*.139)%1,ang=i*2.39;
    m.position.set(-u*.26+u*.14*Math.cos(ang),.12+u*.164*Math.sin(ang),-.013-u*.723);m.scale.setScalar(.002+u*.013)
   }
  }
  if(fitting){
   restoreFinish05();
   (p.key==='color'?auto.paint:auto.rimcol).color.lerp(canFinish05.color,f);if(p.key==='color')bare05.paint.color.copy(auto.paint.color)
  }
 }
 let cmd=paint?'Покрасить':p.key==='wing'&&!p.val?'Снять спойлер':'Установить';
 $('hint').textContent=fitting?(paint?'Покраска':'Монтаж')+'   ·   '+Math.floor(f*100)+' %':near?'Удерживай E   ·   '+cmd+'    /    Q на склад':'Подойди к подъёмнику '+bayID05()+'   ·   '+Math.hypot(walk.x-state.x,walk.z-state.z).toFixed(1)+' м';
 if(f>=1){
  let c=cfg();c[p.key]=p.val;if(paint)delete c.cans[p.id];
  putAway05();rebuild();notice('Готово   ·   '+label05(p.key,p.val));lastUI=-100
 }
}
let angle=0,gear=1,rpm=900;
// Wheel planes use local -Z as forward. Positive yaw turns towards -X.
function steering33(t,angle){
 if(t.a>=0)return 0;
 const p=t.mount.position,base=2*Math.abs(p.z),slope=Math.tan(angle);
 return Math.atan2(base*slope,base+p.x*slope)
}
function roll33(o,travel,lateral,turn,angle,locked){
 for(const t of o.wheels){
  const steer=steering33(t,angle),p=t.mount.position;
  t.mount.rotation.order='YXZ';
  t.mount.rotation.y=steer;
  if(locked&&t.a>0)continue;
  const ds=(travel+turn*p.x)*Math.cos(steer)-(lateral+turn*p.z)*Math.sin(steer);
  const radius=t.radius33??(p.y<.33?.323:.334);
  t.wheel.rotation.x=(t.wheel.rotation.x-ds/radius)%(2*pi)
 }
}
// Выплата за серию заноса: когда занос закончился или игрок вышел из машины.
function payDrift(){if(chain>0){let n=Math.floor(chain);bank+=n;save.best=Math.max(save.best,n);save.cash+=n;chain=0;persist();if(n>5)notice('Занос   +'+n+' ₽')}}
function drive(dt){
if(!project&&!truckMode){enterGarage();return}if(held.KeyW||held.ArrowUp)hoodOpen=false;let a=state,c=cfg(),u=+(held.KeyW||held.ArrowUp||0),b=+(held.KeyS||held.ArrowDown||0),s=+(held.KeyA||held.ArrowLeft||0)- +(held.KeyD||held.ArrowRight||0),e=!!held.Space,v=a.v,abs=Math.abs(v),ratio=truckMode?1:c.gear/3.9;
let street=isShopPoint(a.x,a.z)||projectRoad(a.x,a.z).dist<5.64||roads.some(r=>Math.abs(a.x-r.x)<r.w&&Math.abs(a.z-r.z)<r.d);
let power=motor?hp(save.index,c)/305:0;
snowForces(a,dt,street);
 v=powertrain(dt,a,c,u,b,e,ratio);
 v=Math.sign(v)*Math.max(0,Math.abs(v)-dt*snowDrag);
v*=Math.exp(-dt*((street?.035:.56)+(e?.8:0)));v=truckMode?clamp(v,-6,25):clamp(v,-10,66/ratio);if(!u&&!b)v=Math.sign(v)*Math.max(0,Math.abs(v)-dt*.85);
let slide=e?1:clamp((abs*.033+Math.abs(a.side)*.053+u*.16*power-.5)*Math.abs(a.steer),0,1);
if(truckMode)a.steer=mix(a.steer,s,1-Math.exp(-dt*6.8));
else if(held.KeyY||((held.KeyA||held.ArrowLeft)&&(held.KeyD||held.ArrowRight)))a.steer=0;
else if(s)a.steer=clamp(a.steer+s*dt*3.35,-1,1);
let target=a.steer*clamp(v/6,-1,1)*(1.46/(1+.023*abs)+slide*.68)*(1+c.lower*.008);
a.spin=mix(a.spin,target*(truckMode?.57:1)*(.78+.22*snowGrip)+snowYaw*Math.min(1,abs/4),1-Math.exp(-dt*(e?3.7:5.7)));
let d=a.spin*dt,sv=a.side;
a.side=(sv*Math.cos(d)+v*Math.sin(d))*Math.exp(-dt*(street?snowGrip*(e?.54:(1.35+c.grip*.043)*(1-.69*slide)):3.35));
a.v=v*Math.cos(d)-sv*Math.sin(d);a.yaw+=d;
let X=a.x+dt*(-Math.sin(a.yaw)*a.v+Math.cos(a.yaw)*a.side),Z2=a.z+dt*(-Math.cos(a.yaw)*a.v-Math.sin(a.yaw)*a.side);
let hit=bump(X,Z2,a.yaw);
if(hit){a.yaw-=d;a.v*=-.23;a.side*=-.24;a.spin=0;if(chain>5)notice('Касание! Серия сброшена');chain=0}else{a.x=X;a.z=Z2}
angle=Math.atan2(Math.abs(a.side),Math.max(.5,abs))*180/pi;
if(!truckMode&&angle>11&&angle<82&&abs>4&&street&&!hit){
chain+=dt*abs*angle*.32;grace=1.35;
}else{grace-=dt;if(grace<0)payDrift()}

if(!truckMode)roll33(auto,hit?0:dt*a.v,hit?0:dt*a.side,d,a.steer*.53,e)
}
let peer=null,links=new Set(),guests=new Map(),host=false,room='',sendAt=0,netStatus='',connecting=0;
function info(s){netStatus=s;$('netmsg').textContent=s}
function drop(id){let p=guests.get(id);if(p){disposeCar(p.auto);guests.delete(id)}}
function leave(){let old=peer;peer=null;room='';connecting=0;links.clear();if(old)old.destroy();for(let key of [...guests.keys()])drop(key);info('');if(section===2)page()}
function receive(id,data){
if(typeof id!='string'||id.length>64||!Array.isArray(data)||![12,15,16].includes(data.length)||!data.every(Number.isFinite))return;
let [x,z,yaw,steer,i,color,rim,lower,wing,kit,drift,lights,rimRGB=-1,headRGB=0xfff1d2,underglow=-1,right=0]=data;if(right!==0&&right!==1)return;
if(![rimRGB,headRGB,underglow].every(x=>Number.isInteger(x)&&x>=-1&&x<=0xffffff)||headRGB<0||!Number.isInteger(wing)||wing<0||wing>3)return;
if(Math.abs(x)>1250||Math.abs(z)>1250||Math.abs(yaw)>1e6||!Number.isInteger(i)||i<0||i>=models.length||!Number.isInteger(rim)||rim<0||rim>5||color<0||color>16777215||lower<0||lower>11)return;
let p=guests.get(id),key=data.slice(4,10).concat(data.slice(12)).join(',');
if(!p&&guests.size>=7)return;
if(!p||key!==p.key&&performance.now()-p.built>450){
drop(id);p={auto:car(i,{color,rim,lower,wing,kit,right:!!right,rimPaint:rimRGB<0?'':'#'+rimRGB.toString(16).padStart(6,'0'),headColor:headRGB,under:underglow>=0,neon:Math.max(0,underglow)}),x,z,yaw,key,built:performance.now()};guests.set(id,p)}
p.auto.headlights=!!lights;Object.assign(p,{tx:x,tz:z,ty:yaw,steer,drift,last:performance.now()});return true
}
function link(c,owner){
if(peer!==owner||links.size>=7){c.close();return}
let then=0;
c.on('open',()=>{if(peer!==owner||links.size>=7){c.close();return}links.add(c);connecting=0;info(host?'Комната '+room+' · Подключено '+links.size:'В комнате '+room);notice('Подключение установлено')});
c.on('data',msg=>{if(peer!==owner||performance.now()-then<18)return;then=performance.now();
if(host){if(receive(c.peer,msg))guests.get(c.peer).msg=msg}
else if(Array.isArray(msg)&&msg.length<=8){for(let row of msg)if(Array.isArray(row)&&row.length===2)receive(row[0],row[1])}});
c.on('close',()=>{if(peer!==owner)return;links.delete(c);drop(c.peer);info(host?'Комната '+room+' · Подключено '+links.size:'Связь прервана. Выйди и подключись снова.')});
c.on('error',()=>{if(peer===owner)info('Ошибка соединения. Проверьте сеть и код.')})}
function connect(code){
host=!code;room=code||Array.from(crypto.getRandomValues(new Uint8Array(8)),n=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[n%32]).join('');
let p=peer=new Peer(host?'bok4-'+room:undefined,{secure:true,debug:0});connecting=performance.now();page();info('Соединение…');
p.on('open',()=>{if(peer!==p)return;if(host){connecting=0;info('Код комнаты  '+room+'  ·  Ждём друзей')}else link(p.connect('bok4-'+room,{serialization:'json'}),p)});
p.on('connection',c=>{if(host)link(c,p);else c.close()});
p.on('error',e=>{if(peer!==p)return;let s=e.type==='peer-unavailable'?'Комната не найдена. Проверь код и попробуй снова.':'Связь недоступна · '+e.type;if(connecting)failed(s);else info(s)})}
// Вход не удался: закрываем попытку, чтобы в меню снова появилось поле с кодом.
function failed(s){let code=host?'':room;leave();info(s);if($('code'))$('code').value=code}
function networking(now,dt){
if(connecting&&now-connecting>18000)failed('Нет ответа. Проверьте код и доступ к сети.')
if(links.size&&(project||host)&&now>sendAt){
let c=cfg(),a=state,data=[a.x,a.z,a.yaw,a.steer,save.index,parseInt(c.color.slice(1),16),c.rim,c.lower,+c.wing,+c.kit,Math.floor(chain),+auto.headlights,c.rimPaint?parseInt(c.rimPaint.slice(1),16):-1,parseInt(c.headColor.slice(1),16),c.under?parseInt(c.neon.slice(1),16):-1,+c.right];
sendAt=now+50;
for(let conn of links)if(conn.open&&conn.bufferSize<3){
let packet=data;if(host){packet=project?[['host',data]]:[];for(let link of links)if(link!==conn&&guests.get(link.peer)?.msg)packet.push([link.peer,guests.get(link.peer).msg])}
try{conn.send(packet)}catch{}}
}
for(let [id,p] of guests){if(now-p.last>5000){drop(id);continue}
const k=1-Math.exp(-dt*13),dx=(p.tx-p.x)*k,dz=(p.tz-p.z)*k;
 const dy=Math.atan2(Math.sin(p.ty-p.yaw),Math.cos(p.ty-p.yaw))*k,h=p.yaw+.5*dy;
 const ang=clamp(p.steer,-1,1)*.53;
 if(Math.hypot(dx,dz)<Math.max(4,dt*100))roll33(p.auto,-dx*Math.sin(h)-dz*Math.cos(h),dx*Math.cos(h)-dz*Math.sin(h),dy,ang,false);
 p.x+=dx;p.z+=dz;p.yaw+=dy;
 display(p.auto,p.x,p.z,p.yaw,ang,0,false,dt)}}
const cost=()=>Math.max(0,pending-cfg().turbo)*2800;let pending=cfg().turbo,work=0,muted=false;
function page(){
$('tabs').innerHTML=['Гараж','Тюнинг','Друзья'].map((s,i)=>'<button class="'+(i===section?'active':'')+'" data-tab="'+i+'">'+s+'</button>').join('');
$('tabs').querySelectorAll('button').forEach((b,i)=>b.onclick=()=>{section=i;page()});
let c=cfg(),p=$('page');
if(section===0){
p.innerHTML='<small>БОКС '+bayID05()+' &nbsp; / &nbsp; '+rub05(save.cash)+'</small><div class="progress06"><b>'+models[save.index]+'</b><span>'+countDone()+' / '+parts.length+'</span></div><progress max="'+parts.length+'" value="'+countDone()+'"></progress><p>'+(project?'J — дальнобой за 5 000 ₽ или курьер за 1 500 ₽. За дрифт начисляются очки и деньги.':guided061()?'Следующая деталь — '+parts[firstOpen()].name.toLowerCase()+'. В журнале G можно собрать машину по шагам.':'Свободная сборка. Подсказки можно включить клавишей T в гараже или в журнале.')+'</p><button id="forSale06" class="pcTune">Ноутбук • автомобили <span> N &nbsp; ↗</span></button><p>'+(save.right05===null?'Бокс 02 свободен. Купи второй комплект в ноутбуке.':'Tab в гараже переключает боксы. Купленные машины хранятся в разделе «Авто».')+'</p><p>Рекорд серии &nbsp; '+save.best+' &nbsp; / &nbsp; Доставки &nbsp; '+save.jobs+'</p><label>Обзор мышью <b id="vsense">'+mouseSense+'%</b><input type="range" id="sense" min="20" max="200" step="10" value="'+mouseSense+'"></label><button id="mute">'+(muted?'Включить звук':'Выключить звук')+'</button><button id="grab" title="Захват мыши при ходьбе. Если выключен, осматривайся с зажатой кнопкой.">Захват: '+(grab40?'вкл':'выкл')+'</button> <button id="exit">Выход</button>';
$('forSale06').onclick=()=>openPC05('cars');
$('sense').oninput=e=>{mouseSense=+e.target.value;$('vsense').textContent=mouseSense+'%';try{localStorage.bokMouse=mouseSense}catch{}};
$('grab').onclick=()=>{grab40=!grab40;try{localStorage.bokGrab=grab40?'1':'0'}catch{}page()};
$('mute').onclick=()=>{muted=!muted;page()};$('exit').onclick=()=>{leave();window.chrome?.webview?.postMessage('quit')}}
if(section===1){
let range=(name,key,min,max,step,v)=>'<label>'+name+' <b id="v'+key+'">'+v+'</b><input type="range" id="'+key+'" min="'+min+'" max="'+max+'" step="'+step+'" value="'+v+'"></label>';
p.innerHTML='<button id="toDesk05" class="pcTune">Ноутбук • магазин <span>N &nbsp; ↗</span></button><div class="light05"><label>Руль<select id="right" style="font-size:14px;padding:4px 12px"><option value="1" '+(c.right?'selected':'')+'>Справа</option><option value="0" '+(!c.right?'selected':'')+'>Слева</option></select></label><label>Цвет фар &nbsp; L <span><input id="lightsOn" type="checkbox" '+(auto.headlights?'checked':'')+'> <input type="color" id="headColor" value="'+c.headColor+'"></span></label><label>Подсветка днища &nbsp; U <span><input type="checkbox" id="under" '+(c.under?'checked':'')+'> <input id="neon" type="color" value="'+c.neon+'"></span></label></div><label>Обвес и губа бампера <input id="kit" type="checkbox" '+(c.kit?'checked':'')+'></label>'+range('Посадка, −см','lower',0,10,1,c.lower)+range('Главная пара','gear',3.2,4.8,.1,c.gear)+range('Зацеп, %','grip',15,95,1,c.grip)+range('Турбо, ст.','turbo',0,3,1,pending)+'<div id="fit"></div><button id="stock">Сбросить настройки</button> <button id="ice">Для дрифта</button>';
$('toDesk05').onclick=()=>openPC05();
function fit(){$('fit').textContent=pending===c.turbo?'Турбина установлена. Больше зацепа — меньше скольжение.':'Монтаж за '+cost()+' ₽ · '+hp(save.index,{turbo:pending})+' л.с. Удерживай E рядом с мотором.';$('start').textContent=pending!==c.turbo?'К мотору →':'На трассу →'}
p.oninput=e=>{let el=e.target,k=el.id;if(k==='turbo'){pending=+el.value;$('vturbo').textContent=pending;fit();return}
if(['lightsOn','headColor','under','neon'].includes(k)){
 c[k]=el.type==='checkbox'?el.checked:el.value;
 if(k==='headColor')c.lightsOn=$('lightsOn').checked=true;
 if(k==='neon')c.under=$('under').checked=true;
 setLights(auto,c);persist();return
}
c[k]=k==='right'?el.value==='1':el.type==='checkbox'?el.checked:+el.value;if($('v'+k))$('v'+k).textContent=c[k];rebuild()};
$('stock').onclick=()=>{Object.assign(c,{gear:3.9,grip:62,lower:0,wing:0,kit:false,rim:0,under:false,cabinOn:false,cabinColor:'#9654ff',brightness:75,right:save.index!==flatSix,lightsOn:save.index!==0,headColor:'#fff1d2'});pending=c.turbo;rebuild();page()};
$('ice').onclick=()=>{Object.assign(c,{grip:35,gear:4.4,lower:7,kit:true});rebuild();page()};fit()
}else p.oninput=null;
if(section===2){
p.innerHTML='<small>СЕТЕВОЙ ЗАЕЗД &nbsp; / &nbsp; ДО 8 МАШИН</small><p>Один игрок создаёт комнату и сообщает друзьям код. Остальные вводят его здесь. Организатор остаётся в игре.</p>'+(peer?'<button id="leave">Выйти из комнаты</button>':'<button id="host">Создать комнату</button><input id="code" type="text" maxlength="8" placeholder="Код из 8 символов"><button id="join">Подключиться</button>')+'<p style="font-size:13px">Для связи используется PeerJS Cloud и WebRTC. Участники могут видеть сетевые адреса друг друга. Передавай код только друзьям.</p>';
if(peer)$('leave').onclick=leave;else{$('host').onclick=()=>connect('');$('join').onclick=()=>{let code=$('code').value.trim().toUpperCase();if(/^[A-Z2-9]{8}$/.test(code))connect(code);else info('Проверь код комнаты')}}}
$('start').textContent=pending!==c.turbo?'К мотору →':started?'Продолжить →':'На трассу →';
}
let started=false,orbit=0,rotating=false,autoOrbit=true;
$('menu').addEventListener('pointerdown',e=>{if(e.target.closest('section'))return;rotating=true;autoOrbit=false;$('menu').setPointerCapture(e.pointerId)});
$('menu').addEventListener('pointermove',e=>{if(rotating)orbit-=e.movementX*.01});
$('menu').addEventListener('lostpointercapture',()=>rotating=false);
$('menu').addEventListener('pointerup',()=>rotating=false);
const engineEnd=()=>save.index===flatSix?-1:1;
function outside(front){let {x,z,yaw}=state,exitSign=cfg().right?-1:1,end=2.67*engineEnd();walk.set(x-(front?end*Math.sin(yaw):exitSign*1.8*Math.cos(yaw)),1.63,z+(front?-end*Math.cos(yaw):exitSign*1.8*Math.sin(yaw)));heading=yaw+(front?(end>0?pi:0):-exitSign*pi/2);pitch=front?-.52:-.24;walking=true;work=0;
 if(!front)for(let [s,b] of [[1.8,0],[-1.8,0],[0,3.4],[0,-3.4]]){let X=-exitSign*s*Math.cos(yaw)+b*Math.sin(yaw),Z=exitSign*s*Math.sin(yaw)+b*Math.cos(yaw);if([.3,.55,.8,1].every(k=>!collision(x+X*k,z+Z*k,.25))){walk.x=x+X;walk.z=z+Z;break}}}
function play(){
if(cost()>save.cash){if(section!==1){section=1;page()}$('fit').textContent='Не хватает '+(cost()-save.cash)+' ₽. Снизь ступень и выполни заказы.';return}startSound();started=true;active=true;$('hud').hidden=clean;$('menu').hidden=true;held={};look=0;
if(pending!==cfg().turbo){parkCar();outside(true);refreshBay();notice(engineEnd()<0?'Мотор сзади   ·   Подойди к нему и удерживай E':'Подойди к капоту и удерживай E')}
else if(!project&&!walking)enterGarage();else if(!walking){msgTime=0;$('notice').textContent=''}
}
$('start').onclick=play;
function pause(){lighting.hidden=true;if(inHand05){restoreFinish05();applying05=false;fitTime05=0}active=false;held={};drag=false;$('hud').hidden=true;$('menu').hidden=false;document.exitPointerLock?.();page()}
$('journalBtn').onclick=openBook;
onkeydown=e=>{
 if(editing13){if(e.code==='Escape'){e.preventDefault();close13(false)}else if(e.code==='KeyO'&&!e.repeat)close13(true);return}
 if(active&&!shop&&!notebook){
  if(!jobs10.hidden){e.preventDefault();if(!e.repeat){if(e.code==='Escape'||e.code==='KeyJ')board10(false);else if(/^Digit[012]$/.test(e.code))jobs10.querySelector('[data-n="'+e.code.slice(-1)+'"]')?.click()}return}
  if(e.code==='KeyO'&&!truckMode){if(!e.repeat)open13();return}
  if(walking&&e.code==='KeyC'){if(!e.repeat){third13=!third13;save.third13=third13;persist();notice(third13?'Вид от третьего лица':'Вид от первого лица')}return}
  if(e.code==='KeyJ'||truckMode&&e.code==='Escape'){e.preventDefault();if(!e.repeat)board10(true);return}
  if(truckMode&&e.code==='KeyC'){if(!e.repeat)view=view===0?2:0;return}
  if(truckMode&&!['KeyW','KeyS','KeyA','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space','KeyR','KeyX','F1','F2','F3','F11'].includes(e.code))return;
  if(walking&&e.code==='KeyE'&&use10(false)){if(!e.repeat)use10(true);return}
  if(jobActive&&['KeyB','KeyH','Tab','KeyN'].includes(e.code))return notice('J  ·  Сначала заверши заказ или откажись')
 }
 if(!lighting.hidden&&e.code==='Escape'){e.preventDefault();toggleLights();return}
 if(e.code==='KeyK'&&active&&!shop&&!notebook){e.preventDefault();if(!e.repeat)toggleLights();return}
 if(!lighting.hidden&&['KeyN','KeyG','Tab','KeyH','KeyF'].includes(e.code))lighting.hidden=true;
 if(notebook){
  if(e.code==='Escape'||e.code==='KeyN'){e.preventDefault();if(!e.repeat)closePC05()}
  return
 }
 if(shop){bookKey(e);return}
 if(e.code==='KeyG'&&(active||e.target?.id!=='code')){e.preventDefault();if(!e.repeat)openBook();return}
 if(active&&project&&e.code==='KeyV'&&!e.repeat&&Math.abs(state.v)<.6){hoodOpen=!hoodOpen;notice(hoodOpen?(auto.lid?'Багажник спереди, мотор сзади':'Капот открыт')+'   ·   V — закрыть':'Капот закрыт')}

if(e.code==='F11'){e.preventDefault();window.chrome?.webview?.postMessage('full');return}
if(e.code==='Escape'&&active){pause();return}
if(!active)return;if(!muted&&(!audio||audio.state==='suspended'))startSound();e.preventDefault();held[e.code]=1;if(e.repeat)return;control(e.code);
if(e.code==='KeyT'&&walking&&inBay()){toggle061();return}
if(e.code==='Tab'&&walking&&inBay()){if(other05()===null)notice('Бокс 02 свободен   ·   N → Авто');else changeBay05(other05());return}
 if(!project&&!truckMode&&['KeyB','KeyR','KeyF','KeyJ','KeyV'].includes(e.code)){needBuild05();return}
 if(e.code==='KeyN'){
  if(inBay())openPC05();else notice('Ноутбук в гараже  ·  H вернуться');
  return
 }
 if(inHand05&&e.code==='KeyQ'){putAway05();notice('Заказ на складе  ·  N забрать');return}
 if(inHand05&&e.code==='KeyE'){
  if(!atCar05())notice('Подойди к подъёмнику '+bayID05());else applying05=true;
  return
 }
 if(inHand05&&['KeyB','KeyR','KeyF','KeyH'].includes(e.code))putAway05();
 if(!jobActive&&walking&&deskNear()&&carry===-1&&pending===cfg().turbo&&e.code==='KeyE'){openPC05();return}
 if(e.code==='F1'){clean=!clean;$('hud').hidden=clean}
if(e.code==='F2'){economy=!economy;try{localStorage.bokLight=economy?'1':'0'}catch{}size();notice(economy?'Графика • Производительность':'Графика • Детализация')}
if(e.code==='F3')showFPS=!showFPS;
if(walking&&inBay()&&pending===cfg().turbo){
 if(e.code==='KeyE'){bayAction();return}
 if(e.code==='KeyQ'&&carry!==-1){carry=-1;refreshBay();notice('Деталь возвращена');return}
 if(e.code==='KeyF'&&project&&Math.hypot(walk.x-state.x,walk.z-state.z)<3.8&&pending===cfg().turbo){walking=false;motor=false;manual=true;chosen=0;document.exitPointerLock?.();notice('I — ключ  ·  1 — первая  ·  C — салон'+(auto.iris?'  ·  Z — педали S13':''));return}
}
if(carry!==-1&&['KeyB','KeyR','KeyF','KeyH'].includes(e.code)){carry=-1;refreshBay()}
if(e.code==='KeyR'){nearest();notice('Возврат на дорогу')}
if(e.code==='KeyB'){spawn(state.z<-176);notice(state.z<-176?'Лесное кольцо':'Берёзовка • Гаражи')}
if(e.code==='KeyH'){if(inBay()){section=1;pause()}else enterGarage()}
if(e.code==='KeyC')view=(view+1)%4;

if(e.code==='KeyF'){
if(walking){if(Math.hypot(walk.x-state.x,walk.z-state.z)<3.8){walking=false;document.exitPointerLock?.()}else notice('Подойди к машине')}
else if(Math.abs(state.v)<1.5){state.v=state.side=state.spin=0;payDrift();outside(false)}else notice('Сначала остановись')}
};
onkeyup=e=>delete held[e.code];onblur=()=>{if(active&&!editing13){if(truckMode)board10(true);else{board10(false);pause()}}};onmouseup=()=>{drag=false;if(pedalMouse){delete held[pedalMouse];pedalMouse=''}};
ren.domElement.onmousedown=e=>{if(editing13)return;if(touchCab(e))return;if(active){drag=true;if(lock40()&&!document.pointerLockElement)ren.domElement.requestPointerLock?.({unadjustedMovement:true})?.catch(()=>{})}};
// Обзор мышью. Фильтр копит движение до кадра, не пускает скачки курсора и сообщает, если скачки идут подряд.
function filter40(){
 let x=0,y=0,last,held,skip=true,bad=0,seen=0,lost=0,top=0;
 // q идёт следом за p: пауза меньше 100 мс, направление почти то же.
 const along=(p,q)=>p&&q.t-p.t<100&&p.x*q.x+p.y*q.y>=.7*p.d*q.d;
 const pass=e=>{x+=e.x;y+=e.y;last=e};
 return{
  // Для строки F3: сколько скачков отброшено и какой был самый большой.
  info:()=>lost?'СКАЧКОВ '+lost+' (ДО '+Math.round(top)+')':'СКАЧКОВ 0',
  reset(){x=y=0;last=held=null;skip=true},
  take(){const sum=[x,y];x=y=0;return sum},
  // Резкий рывок ждёт следующего события: настоящий взмах продолжится, скачок — нет или повторится копией.
  add(dx,dy,t){
   const e={x:dx,y:dy,t,d:Math.hypot(dx,dy)},h=held;
   if(!e.d)return false;if(skip){skip=false;return false}
   held=null;
   if(h){
    if(along(h,e)&&e.d*4>=h.d&&Math.hypot(e.x-h.x,e.y-h.y)>h.d*.1){pass(h);pass(e);return false}
    bad=bad*Math.exp((seen-t)/500)+1;seen=t;lost++;top=Math.max(top,h.d)
   }
   // Сразу после отброшенного скачка на прежнее направление не полагаемся: скачки часто идут парами.
   if(e.d<200||!h&&along(last,e)&&last.d*4>=e.d)pass(e);else held=e;
   return !!h&&bad>3
  }
 }
}
// Захват только «сырой»: при обычном браузер сам возвращает курсор в центр окна, отсюда ложные скачки.
// Без захвата обзор работает с зажатой кнопкой, по координатам курсора.
let grab40=true,at40=[0,0],mode40='';try{grab40=localStorage.bokGrab!=='0'}catch{}
const aim40=filter40(),free40=()=>active&&!editing13&&jobs10.hidden,lock40=()=>grab40&&walking&&lighting.hidden&&free40();
document.addEventListener('pointerlockchange',()=>{aim40.reset();if(document.pointerLockElement&&!lock40())document.exitPointerLock()});
onpointermove=e=>{
 const lock=document.pointerLockElement;let all=e.getCoalescedEvents?.()||[];
 if(!all.length||lock&&!all.some(p=>p.movementX||p.movementY))all=[e];
 if(!lock&&!e.buttons)drag=false;
 // Кадр склеивает десяток отчётов мыши в один. Разбираем их по отдельности, иначе быстрый взмах похож на скачок.
 for(const p of all){
  const [x,y]=at40;at40=[p.clientX,p.clientY];
  if(free40()&&(drag||lock)&&aim40.add(lock?p.movementX:p.clientX-x,lock?p.movementY:p.clientY-y,p.timeStamp)&&lock&&grab40){
   grab40=false;notice('Захват мыши сбоит  ·  Осматривайся с зажатой кнопкой')
  }
 }
};
function turn40(){
 const mode=free40()?walking?'foot':truckMode?'truck':'car'+view:'';
 if(mode!==mode40){mode40=mode;aim40.reset()}
 if(document.pointerLockElement&&!lock40())document.exitPointerLock();
 const [x,y]=aim40.take(),m=mouseSense/100;
 if(walking){heading-=x*.0015*m;pitch=clamp(pitch-y*.0015*m,-1.35,1.3)}
 else{look-=x*.0025*m;if(view===1)lookY=clamp(lookY-y*.002*m,-1.42,1.35)}
}
function foot(dt){
let f=(held.KeyW||0)-(held.KeyS||0),s=(held.KeyD||0)-(held.KeyA||0),k=dt*(held.ShiftLeft?7:4);
let x=walk.x+k*(s*Math.cos(heading)-f*Math.sin(heading)),z=walk.z-k*(s*Math.sin(heading)+f*Math.cos(heading)),q=state.yaw;
let dx=x-state.x,dz=z-state.z;
// Кто уже оказался внутри препятствия, может из него выйти.
const shut=(x,z)=>{const dx=x-state.x,dz=z-state.z;return collision(x,z,.25)||Math.abs(dx*Math.cos(q)-dz*Math.sin(q))<=1.1&&Math.abs(dx*Math.sin(q)+dz*Math.cos(q))<=2.55};
if(!shut(x,z)||shut(walk.x,walk.z)){walk.x=x;walk.z=z}
const end=1.89*engineEnd();
let near=Math.hypot(walk.x-state.x+end*Math.sin(q),walk.z-state.z+end*Math.cos(q))<2;
$('hint').textContent=near&&pending!==cfg().turbo?'E  •  Установить турбину   '+Math.floor(100*work/3)+'%':near?'H  •  Настроить машину':Math.hypot(dx,dz)<3.8?'F  •  Сесть за руль':'';
if(near&&pending!==cfg().turbo&&held.KeyE){work+=dt;if(work>=3){save.cash-=cost();cfg().turbo=pending;work=0;rebuild();notice('Установлено • '+hp(save.index,cfg())+' л.с.')}}else work=0
}
// Камера за машиной не заходит внутрь домов: ищем ближайшую стену по пути и встаём перед ней.
let reach04=99;
function room04(x,z,q,D,y,dt){let t=1.5;while(t<D&&!buildings08.some(b=>b.h+.5>y&&Math.abs(x+Math.sin(q)*t-b.x)<b.w/2+.35&&Math.abs(z+Math.cos(q)*t-b.z)<b.d/2+.35))t+=.2;return reach04=Math.min(D,t,reach04+dt*9)}
function camera(dt,t){
let a=state,r=a.yaw;cam.rotation.order='YXZ';
if(!active){
let q=r+(isShopPoint(a.x,a.z)?2.48:.66)+orbit+(autoOrbit?Math.sin(t*.23)*.16:0);
let dist=(isShopPoint(a.x,a.z)?5.73:save.index<2?6.96:6.42)*Math.max(1,1.72/cam.aspect);
 cam.position.set(a.x+Math.sin(q)*dist,1.67,a.z+Math.cos(q)*dist);cam.lookAt(a.x,.83,a.z);cam.rotateY(Math.min(.233,cam.aspect*.128));cam.fov=isShopPoint(a.x,a.z)?52:43
}else if(walking){cam.position.copy(walk);cam.rotation.set(pitch,heading,0,'YXZ');cam.fov=inBay()?79:74;followCam13(dt)}
else{
if(!drag)look*=Math.exp(-dt*5);
let q=r+look+.208*Math.exp(-Math.abs(a.v)*.157)-clamp(Math.atan2(a.side,Math.max(a.v,4)),-.8,.8)*.72;
if(view===3||(held.KeyX&&view!==1)){
 let angle=r+look+pi+.139-clamp(Math.atan2(a.side,Math.max(a.v,4)),-.5,.5)*.49;
 let D=room04(a.x,a.z,angle,7.34,1.42,dt);cam.position.set(a.x+Math.sin(angle)*D,1.42,a.z+Math.cos(angle)*D);
 cam.lookAt(a.x,.873,a.z);cam.fov=43+Math.min(11,Math.abs(a.v)*.35)
}
else if(view===1){if(auto.iris)irisPose(a,r,dt);else driverPose(a,r,dt)}
else{let garageCam=isShopPoint(a.x,a.z),D=garageCam?4.97:room04(a.x,a.z,q,view===0?7.04:11,view===0?2.09:7,dt);
cam.position.set(a.x+Math.sin(q)*D,garageCam?2.01:view===0?2.09:7,a.z+Math.cos(q)*D);cam.lookAt(a.x-Math.sin(q)*(garageCam?.5:3),garageCam?.495:.875,a.z-Math.cos(q)*(garageCam?.5:3));cam.fov=(garageCam?66:view===0?48:61)+Math.min(13,Math.abs(a.v)*.32)}
}
if(truckMode){let q=r+look+(held.KeyX?pi:0),dist=view===2?16:12;cam.position.set(a.x+Math.sin(q)*dist,view===2?10:5.74,a.z+Math.cos(q)*dist);cam.lookAt(a.x-4*Math.sin(q),1.69,a.z-4*Math.cos(q));cam.fov=57}
cam.updateProjectionMatrix();sky.position.copy(cam.position);world.visible=Math.abs(cam.position.x)<392&&cam.position.z>-395;drawTrees(t);pressSnow(t*1000);updatePatches(t*1000);winterFX(t,dt)
}
let route=$('map').getContext('2d'),forestMap=new Path2D();
for(let pts of [loop,access]){
 forestMap.moveTo(pts[0].x,pts[0].z);for(let p of pts)forestMap.lineTo(p.x,p.z)
}
function minimap(){
 const pos=walking?walk:state;let g=route;
 g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,172,172);
 g.translate(86,86);g.rotate(walking?heading:state.yaw);let sc=pos.z<-176?.69:.64;
 g.scale(sc,sc);g.translate(-pos.x,-pos.z);
 g.strokeStyle='#e7f2faad';g.lineWidth=12;g.lineJoin='round';g.stroke(forestMap);
 g.fillStyle='#e1ecf5ac';for(let r of roads)g.fillRect(r.x-r.w,r.z-r.d,r.w*2,r.d*2);
 g.fillStyle='#c1ccd634';for(let b of obstacles)g.fillRect(b.x-b.w,b.z-b.d,b.w*2,b.d*2);
 function dot(x,z,c,r){
 let d=Math.max(1,sc*Math.hypot(x-pos.x,z-pos.z)/74);
 g.fillStyle=c;g.beginPath();g.arc(pos.x+(x-pos.x)/d,pos.z+(z-pos.z)/d,r,0,2*pi);g.fill()}
 if(pos.z>-195)dot(0,0,'white',5);else if(!jobActive)dot(0,-280,'#ffd191',6);
 if(jobActive)dot(spots[job][0],spots[job][1],'#ff7645',10);
 for(let p of guests.values())dot(p.x,p.z,'#5fffee',8);
 g.setTransform(1,0,0,1,86,86);g.fillStyle='#fd693c';g.strokeStyle='white';g.lineWidth=2;g.beginPath();g.moveTo(0,-12);g.lineTo(9,9);g.lineTo(0,5);g.lineTo(-9,9);g.closePath();g.fill();g.stroke()
}
let beacon=tube(scene,new T.MeshBasicMaterial({color:0xff6a28,transparent:true,opacity:.36,depthWrite:false}),0,9,0,1.4,18);
let lastUI=0;
function ui(){
let a=state,c=cfg();if(!active){$('card').innerHTML=(project?'':'Примерка · ')+models[save.index]+'<br><small>'+hp(save.index,c)+' Л.С. &nbsp; / &nbsp; '+(save.index===flatSix?'AWD':'RWD')+' &nbsp; / &nbsp; '+(manual?'5 MT':'5 AT')+'</small>';return}
$('map').hidden=view===1&&!walking||walking&&inBay();$('dot').hidden=!walking;$('speed').hidden=walking||view===1;if(!walking)$('hint').textContent='';
let dist=Math.round(Math.hypot(a.x-spots[job][0],a.z-spots[job][1]));
let forest=a.z<-176;
$('task').innerHTML=jobActive?task10():'<small>−14 °C &nbsp; / &nbsp; '+(forest?'ЛЕСНОЕ КОЛЬЦО':'БЕРЁЗОВКА')+'</small><h3>'+models[save.index]+'</h3>';
$('status').innerHTML='<small>'+hourText12+'　</small>'+save.cash.toLocaleString('ru')+' ₽<br><small>'+(room?room+' · '+(guests.size+1)+' ИГР.':showFPS?fps+' FPS'+(economy?'  ·  ЭКО':'')+'  ·  '+aim40.info():'РЕКОРД  '+save.best)+'</small>';
let km=Math.round(Math.hypot(a.v,a.side)*3.6),value=String(km);
$('speed').innerHTML='<div class="tach"><div id="rpm" style="width:'+rpm/80+'%"></div></div><i>'+ gearName()+'</i><span>'+'0'.repeat(Math.max(0,3-value.length))+'</span>'+value+'<small> КМ/Ч</small>';
$('score').textContent=chain>1?Math.floor(chain)+' × '+Math.round(angle)+'°':'';
$('keys').textContent=view===1&&!walking?'Y  Колёса прямо    M  КПП    Q / E  Передача    I  Ключ    L  Свет    P  Щётки    K  Подсветка    X  Назад    Z  '+(auto.iris?'Педали':'Сиденье'):walking?'WASD шаг · ЛКМ обзор · F сесть · H гараж':'B  '+(forest?'В посёлок':'На кольцо')+'     C  Камера     X  Спереди     G  Журнал     F1  Интерфейс';
if(walking&&inBay()&&pending===cfg().turbo){
 $('task').innerHTML='<small>БОКС '+bayID05()+' &nbsp; / &nbsp; '+models[save.index].replace(' • ',' ').toUpperCase()+'</small><h3>'+countDone()+' из '+parts.length+' деталей</h3>'+(garageComplete()?'Сборка завершена':guided061()?parts[liveID].chapter.name:'Свободная сборка')+'<div id="assist061" class="'+(guided061()?'on':'')+'"><b>T</b> Подсказки '+(guided061()?'вкл.':'выкл.')+'</div>';
 $('keys').textContent='WASD  Шаг    ЛКМ  Обзор    E  Деталь    '+(carry>=0?'Q  Вернуть    ':'')+(save.right05===null?'N  Магазин и авто':'Tab  Сменить бокс    N  Ноутбук')+'    G  Журнал    F  За руль    H  Тюнинг    Esc  Меню';
 if(inHand05){
  $('task').innerHTML='<small>ЗАКАЗ &nbsp; / &nbsp; '+styles05[inHand05.key].title.toUpperCase()+'</small><h3>'+label05(inHand05.key,inHand05.val)+'</h3>'+models[save.index];
  $('keys').textContent='WASD  Шаг    ЛКМ  Обзор    E  Применить    Q  На склад    N  Ноутбук'
 }
}else minimap();
if(jobActive){$('task').innerHTML=task10();$('map').hidden=false;if(walking&&inBay())minimap()}
if(truckMode)$('keys').textContent='W газ    S тормоз / назад    R на дорогу    C камера    X обзор';
$('keys').textContent+=(walking?'    C  Камера':'')+(truckMode?'':'    O  Персонаж')+'    J  Работа'
}
let prev=0;
// Winter driver, local wardrobe and articulated walking rig.
const wardrobe13=new T.Scene(),lens13=new T.PerspectiveCamera(33,1,.04,20);
wardrobe13.background=new T.Color(0x1b2b40);
wardrobe13.add(new T.HemisphereLight(0xfff7ee,0x829dc6,1.85));
for(let [x,z,c] of [[-3,4,0xffe6ca],[3,-2,0xa9d9ff]]){
 const l=new T.DirectionalLight(c,2.4);l.position.set(x,3,z);wardrobe13.add(l)
}
const coat13=new T.MeshStandardMaterial({roughness:.72}),pants13=new T.MeshStandardMaterial({roughness:.82}),trim13=new T.MeshStandardMaterial({roughness:.48}),skin13=new T.MeshLambertMaterial(),hair13=new T.MeshLambertMaterial();
const base13={hands:0,iris:'#597969',shoes:0,neck:0,scarf:'#303748',coat:'#ca4927',pants:'#243145',trim:'#f9e3b2',skin:'#bd8162',hair:'#392521',jeanColor:'#69696c',curls18:true,fit:0,cut:0,hat:0,glasses:0,style:0};
if(save.outfit13?.jeanColor==='#6282ac')save.outfit13.jeanColor='#69696c';
if(save.outfit13?.cut===4&&!save.outfit13.curls18)save.outfit13.cut=0;
if(save.outfit13)save.outfit13.fit=Number(save.outfit13.fit)===1?1:0;
let outfit13={...base13,...save.outfit13},editing13=false,third13=save.third13??true,spin13=pi-.36,phase13=0,speed13=0;
const man13=group(scene),body13=group(man13),head13=group(body13,0,1.671,0),limbs13=[],hats13=[group(head13),group(head13),group(head13)],spec13=group(head13),stripe13=group(body13);

 const sphere=new T.SphereGeometry(1,20,14);
 function cap(p,col,x,y,z,rx,ry,rz){return shape(p,sphere,col,x,y,z,rx,ry,rz)}
 function line(p,col,r,points){const curve=new T.CatmullRomCurve3(points.map(t=>V(...t)));const m=new T.Mesh(new T.TubeGeometry(curve,8,r,6,false),mat(col));p.add(m);return m}
const winter18=group(body13),tops18=[],jeans18=[],classic18=[],sport18=[],fabric18=new T.MeshStandardMaterial({color:0xffffff,roughness:.93,side:T.DoubleSide}),denim18=new T.MeshStandardMaterial({roughness:.92,side:T.DoubleSide});
function stitch18(parent,mat,rings){
 const v=[],uv=[],ix=[],N=40;
 for(let j=0;j<rings.length;j++){
  const [y,w,d,r=0,dx=0,dz=0]=rings[j];
  for(let i=0;i<=N;i++){
   let a=2*pi*i/N,c=Math.cos(a),s=Math.sin(a),q=1+r*(.55*Math.cos(a*4+j*.61)+.45*Math.sin(a*7+j*.32)),k=v.length/3;
   v.push(w*s*q+dx,y+r*.096*Math.sin(2*a+j),d*c*q+dz);
   uv.push(i/N,(y-rings[0][0])/(rings.at(-1)[0]-rings[0][0]));
   if(j&&i)ix.push(k-N-2,k-N-1,k,k-N-2,k,k-1)
  }
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals();
 const m=new T.Mesh(g,mat);parent.add(m);return m
}
function sportMap18(arm){
 return tex(1024,512,(c,w,h)=>{
 c.fillStyle='#11151c';c.fillRect(0,0,w,h);
 function path(col,pts){c.beginPath();for(let [x,y] of pts)c.lineTo(x,y);c.closePath();c.fillStyle=col;c.fill()}
 if(arm){
  c.fillStyle='#f8f8f6';c.fillRect(0,0,w,288);
  for(let i=0;i<4;i++)path(i%2?'#fbfaf8':'#161a20',[[0,190+i*30],[512,300+i*30],[1024,190+i*30],[1024,213+i*30],[512,323+i*30],[0,213+i*30]])
 }else{
  for(let x of [0,512,1024])for(let s of [-1,1]){
   const stripe=(col,y,b)=>path(col,[[x,y],[x+s*180,y-98],[x+s*256,y-188],[x+s*256,y-188+b],[x+s*177,y-98+b],[x,y+b]]);
   stripe('#f6f7fa',216,46);stripe('#f6f7fa',276,7);
   path('#f7f8fb',[[x+125*s,0],[x+s*256,0],[x+s*256,90],[x+192*s,113]]);
   path('#eeeeef',[[x+s*219,215],[x+s*183,365],[x+s*179,512],[x+s*256,512],[x+s*256,236]])
  }
  c.save();c.translate(512,0);c.fillStyle='#ffffff';c.textAlign='center';c.font='italic 900 29px Arial';c.fillText('BKV',-71,132);c.restore();
  c.fillStyle='#eee';c.textAlign='center';c.font='italic 900 60px Arial';for(let x of [0,1024])c.fillText('07',x,186)
 }
 for(let y=0;y<h;y+=4){c.fillStyle='#737c8c20';c.fillRect(0,y,w,1)}
 })
}
fabric18.map=sportMap18(false);
const raglan18=fabric18.clone();raglan18.map=sportMap18(true);
denim18.map=tex(512,512,(c,w,h)=>{
 c.fillStyle='#d5d6da';c.fillRect(0,0,w,h);
 for(let j=0;j<6000;j++){c.fillStyle=j%2?'#ffffff28':'#1c1c242c';c.fillRect((j*137)%512,(j*j*17+j*31)%509,4,1)}
 for(let i=-512;i<512;i+=6){c.strokeStyle='#10101266';c.beginPath();c.moveTo(i,0);c.lineTo(i+512,512);c.stroke()}
 for(let x of [0,256,512]){
  const g=c.createRadialGradient(x,240,12,x,240,165);g.addColorStop(0,'#ffffff84');g.addColorStop(1,'#ffffff00');c.fillStyle=g;c.fillRect(x-160,0,320,h)
 }
 for(let x of [128,384]){
  c.fillStyle='#070709bd';c.fillRect(x-6,0,12,h);c.fillStyle='#b2b2b66e';c.fillRect(x-4,0,1.8,h);c.fillRect(x+3,0,1.8,h)
 }
});
 const dark=0x141b27,sole=0x10151d,grey=0x788797;
const cuffs26=[],neck24=[group(body13),group(body13),group(body13)],foot24=[],laces24=[],hood24=group(body13),varsity24=group(body13);
const knit24=new T.MeshStandardMaterial({roughness:.96,side:T.DoubleSide}),cream24=new T.MeshStandardMaterial({color:0xf6f1e6,roughness:.86,side:T.DoubleSide});
const white24=new T.MeshStandardMaterial({color:0xf5f6f7,roughness:.78,side:T.DoubleSide});
for(let i=1;i<=2;i++){
 const g=neck24[i];
 for(let j=0;j<(i===1?4:3);j++){
  const y=1.458+j*.025,w=.166-j*.012;
  const band=stitch18(g,knit24,[[y-.024,w-.013,w*.87,.034],[y-.01,w,w*.93,.04],[y+.011,w+.003,w*.94,.04],[y+.024,w-.015,w*.86,.04],[y+.026,.074,.07]]);
  band.rotation.z=(j%2?1:-1)*.056;band.position.x=y*Math.sin(band.rotation.z);
 }
}
curvedBox(neck24[2],knit24,.059,1.278,-.18,.107,.391,.046,.017).rotation.z=.085;
for(let i=0;i<2;i++)box(neck24[2],trim13,.071,1.112+i*.023,-.204,.105,.01,.004);
for(let i=0;i<9;i++)tube(neck24[2],knit24,.029+i*.011,1.069,-.184,.004,.046);
cap(hood24,coat13,0,1.433,.118,.24,.122,.128);
cap(hood24,dark,0,1.49,.129,.19,.076,.124);
curvedBox(hood24,coat13,0,1.074,-.163,.298,.155,.05,.024);
for(const s of [-1,1]){
 line(hood24,cream24,.005,[[s*.069,1.478,-.108],[s*.073,1.399,-.164],[s*.059,1.268+s*.017,-.169]]);
 line(hood24,dark,.004,[[s*.147,1.033,-.187],[s*.095,1.136,-.188]]);
 line(varsity24,cream24,.007,[[s*.114,1.044,-.164],[s*.178,1.129,-.131]]);
}
box(varsity24,dark,0,1.224,-.165,.028,.461,.024);
for(let i=0;i<6;i++)cap(varsity24,cream24,0,1.033+i*.077,-.18,.009,.009,.005);
for(const s of [-1,1])box(varsity24,cream24,.105+s*.022,1.363,-.149,.018,.08,.019).rotation.z=-s*.51;
for(let i=0;i<2;i++)stitch18(varsity24,cream24,[[.919+i*.024,.267,.191],[.931+i*.024,.267,.191]]);
const eyeCanvas24=document.createElement('canvas');eyeCanvas24.width=384;eyeCanvas24.height=192;
const eyeTex24=new T.CanvasTexture(eyeCanvas24);eyeTex24.colorSpace=T.SRGBColorSpace;
const eyeMat24=new T.MeshBasicMaterial({map:eyeTex24,transparent:true,side:T.DoubleSide,depthWrite:false});
let lastEye24;
function paintEye24(color){
 if(color===lastEye24)return;lastEye24=color;
 const c=eyeCanvas24.getContext('2d');c.clearRect(0,0,384,192);c.save();
 c.beginPath();c.moveTo(24,111);c.bezierCurveTo(94,24,238,17,362,70);c.bezierCurveTo(275,158,129,161,24,111);c.closePath();
 c.fillStyle='#efeae3';c.fill();c.strokeStyle='#4b3127';c.lineWidth=7;c.stroke();c.clip();
 const disc=(x,y,r,v)=>{c.fillStyle=v;c.beginPath();c.arc(x,y,r,0,pi*2);c.fill()};
 disc(181,84,69,'#211d21');disc(181,84,60,color);
 for(let i=0;i<42;i++){let a=i*2*pi/42;c.strokeStyle=i%2?'#ffffff44':'#00000044';c.lineWidth=3;c.beginPath();c.moveTo(181+31*Math.cos(a),84+31*Math.sin(a));c.lineTo(181+58*Math.cos(a),84+58*Math.sin(a));c.stroke()}
 disc(181,84,31,'#10151c');
 const shade=c.createLinearGradient(0,31,0,116);shade.addColorStop(0,'#1c1120cb');shade.addColorStop(1,'#231d2900');c.fillStyle=shade;c.fillRect(0,0,384,192);
 disc(158,68,13,'#fff');disc(202,109,6,'#ffffffaa');c.restore();
 c.beginPath();c.moveTo(23,112);c.bezierCurveTo(94,24,238,17,367,70);c.strokeStyle='#392621';c.lineWidth=13;c.stroke();eyeTex24.needsUpdate=true
}
function eye24(s){
 const g=new T.PlaneGeometry(.061,.0305,24,6),v=g.attributes.position;
 for(let i=0;i<v.count;i++){
 const x=.049+v.getX(i),y=.002+v.getY(i);
 v.setXYZ(i,s*x,y,-.1235*Math.sqrt(1-(x/.124)**2)-.003*Math.exp(-((x-.049)**2)/.00035));
 }
 head13.add(new T.Mesh(g,eyeMat24))
}
function runner24(boot,s){
 const old=group(boot),g=group(boot);foot24.push([old,g]);
 curvedBox(old,dark,0,.032,-.046,.191,.178,.311,.063);curvedBox(old,sole,0,-.064,-.048,.204,.059,.322,.024);
 for(let k=0;k<3;k++)box(old,trim13,0,.123-k*.009,-.058-k*.031,.115,.008,.013);
 const ash=0xbbc5d0,ice=0xe0e5e9;
 curvedBox(g,0x69717d,0,-.081,-.065,.194,.026,.356,.012);
 curvedBox(g,white24,0,-.054,-.065,.202,.049,.364,.022);
 curvedBox(g,ash,0,-.028,.04,.204,.033,.146,.014);
 curvedBox(g,ice,0,.008,-.071,.188,.105,.335,.049);
 cap(g,white24,0,.022,-.164,.09,.047,.085);
 cap(g,white24,0,.06,.008,.095,.09,.114);
 const laces=group(g);laces24.push(laces);
 curvedBox(laces,ice,0,.093,-.074,.133,.05,.169,.022).rotation.x=.45;
 for(let j=0;j<5;j++)line(laces,white24,.005,[[-.054,.129-j*.012,-.048-j*.023],[0,.137-j*.012,-.056-j*.023],[.054,.129-j*.012,-.048-j*.023]]);
 for(let a of [-1,1]){
 const X=.095*a;
 line(g,ash,.008,[[X,.003,-.139],[X,.043,-.104],[X,.069,-.066],[X,.041,.046],[X,0,.079]]);
 for(let [r,col] of [[.013,0x8795a7],[.008,0xffffff]])line(g,col,r,[[X,.004,-.084],[X,.061,-.062],[X,.004,-.019],[X,.062,.003]]);
 line(g,ash,.005,[[X,-.048,-.18],[X,-.047,-.103],[X,-.042,-.067]]);
 }
}
 const hips18=cap(body13,pants13,0,.924,0,.207,.142,.135);
 const shirt=group(body13);sport18.push(shirt);
 stitch18(shirt,fabric18,[[.883,.254,.181],[.914,.254,.182,.014],[.955,.247,.179,.015],[1.016,.229,.163,.024],[1.123,.199,.14,.016],[1.28,.217,.151],[1.393,.236,.149],[1.449,.23,.123],[1.483,.136,.099],[1.491,.089,.079]]);
 tube(shirt,dark,0,1.485,0,.113,.034);tube(shirt,0xe7ebed,0,1.501,0,.106,.007);
 
 for(let j=0;j<6;j++)cap(winter18,coat13,0,1.005+j*.084,0,.222+.018*Math.sin(j*.6),.097,.154+.012*Math.sin(j*.62));
 cap(winter18,dark,0,.955,0,.219,.054,.148);
 cap(winter18,coat13,0,1.437,.098,.253,.114,.139);
 cap(winter18,dark,0,1.49,.114,.186,.06,.113);
 const neck25=cap(body13,skin13,0,1.544,0,.076,.124,.076);
 tube(winter18,dark,0,1.493,0,.139,.084);
 for(let s of [-1,1]){
  line(winter18,dark,.009,[[.079*s,1.511,-.109],[.089*s,1.429,-.144],[.104*s,1.29,-.163]]);
  line(winter18,dark,.009,[[s*.127,1.038,-.131],[s*.185,1.157,-.102]]);
  line(stripe13,trim13,.015,[[0,1.28,s*.168],[.122,1.316,s*.145],[.207,1.363,s*.093]]);
  line(stripe13,trim13,.015,[[0,1.28,s*.168],[-.122,1.316,s*.145],[-.207,1.363,s*.093]]);
 }
 box(winter18,dark,0,1.219,-.168,.021,.517,.011);box(winter18,grey,0,1.423,-.18,.012,.048,.008);
 curvedBox(winter18,dark,.13,1.395,-.142,.092,.046,.017,.007);
 for(let i=0;i<3;i++)box(winter18,trim13,.107+i*.022,1.394,-.152,.012,.027,.005).rotation.z=.34;
 // Horizontal facial sections in mm: height, half-width, front, back, jaw squareness, nasal relief and spread.
 {
 const sections23=[
 [163,1,1,1,1],[142,67,65,68,1],[92,107,105,107,1],[49,119,119,120,1],
 [31,122,124,124,1,3,23],[16,123,123,126,1,7,17],[2,124,122,126,1,11,14],
 [-16,123,124,125,1,17,14],[-30,122,125,122,1,24,15],[-39,119,126,117,1,29,16],
 [-45,117,126,114,.99,28,17],[-50,115,126,110,.97,23,15],[-55,114,126,106,.95,13,11],
 [-62,113,126,101,.93,3,9],[-72,111,128,92,.88],[-83,110,129,79,.82],
 [-94,108,128,61,.76],[-105,106,125,37,.69],[-115,97,125,12,.66],
 [-125,81,132,-18,.65],[-137,61,136,-48,.66],[-145,48,132,-72,.65],
 [-149,39,120,-91,.7],[-151,27,110,-100,.8],[-152,1,105,-104,1]];
 const pos=[],faces=[],N=128;
 sections23.forEach(([y,w,f,b,e,l=0,r=1],i)=>{
 for(let j=0;j<N;j++){
 const a=j*2*pi/N,c=Math.cos(a),s=Math.sin(a),x=w*Math.sign(s)*Math.pow(Math.abs(s),e);
 let z=(b-f)/2-(b+f)/2*Math.sign(c)*Math.pow(Math.abs(c),e);
 if(c>0){
 const bell=(u,v)=>Math.exp(-u*u/(v*v));
 z-=l*bell(x,r)+10*bell(Math.abs(x)-17,7)*bell(y+46,7);
 z-=5*bell(Math.abs(x)-64,29)*bell(y+28,20);
 z+=2.6*bell(x,7)*bell(y+138,10);
 }
 pos.push(x*.001,y*.001,z*.001);
 if(i){const k=i*N+j,m=i*N+(j+1)%N;faces.push(k-N,m-N,k,k,m-N,m)}
 }});
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(faces);g.computeVertexNormals();
 const face=new T.Mesh(g,skin13);face.castShadow=true;head13.add(face);
 }
 cap(head13,hair13,0,.027,.047,.132,.155,.107);
 const crown22=cap(head13,hair13,0,.108,-.011,.133,.084,.137);
 for(const side of [-1,1])cap(head13,0x603a30,side*.013,-.051,-.138,.004,.0019,.003).rotation.z=side*.19;
 line(head13,0x753e33,.0028,[[-.034,-.085,-.125],[-.012,-.086,-.13],[0,-.087,-.131],[.012,-.086,-.13],[.034,-.085,-.125]]);
 for(let s of [-1,1]){
  cap(head13,skin13,.121*s,-.013,.003,.022,.037,.021);
  cap(head13,hair13,.112*s,.041,-.015,.018,.065,.044);
  eye24(s);
  cap(head13,hair13,s*.05,.029,-.117,.032,.006,.006).rotation.z=s*.12;
  curvedBox(spec13,dark,s*.058,.002,-.125,.11,.068,.035,.016).rotation.y=-s*.19;
  curvedBox(spec13,0x36536c,s*.058,.007,-.142,.092,.045,.009,.004).rotation.y=-s*.19;
  box(spec13,dark,s*.112,.009,-.058,.01,.013,.126)
 }
 box(spec13,dark,0,.009,-.14,.033,.014,.017);
 for(let j=1;j<=2;j++){
  const g=hats13[j];cap(g,j===1?coat13:dark,0,.114,0,.148,j===1?.121:.093,.15);
  tube(g,dark,0,.085,0,.149,.061);
  if(j===1){for(let k=0;k<36;k++)tube(g,0x293443,.148*Math.sin(k*pi/18),.085,.148*Math.cos(k*pi/18),.003,.057)}
  else cap(g,dark,0,.061,-.15,.133,.012,.103);
  box(g,trim13,0,.091,-.151,.06,.033,.009);
  for(let k=-1;k<=1;k++)box(g,dark,.013*k,.091,-.157,.006,.021,.004).rotation.z=.3
 }
 for(let s of [-1,1]){
  const arm=group(body13,.242*s,1.404,0),fore=group(arm,0,-.304,0),leg=group(body13,s*.111,.92,0),shin=group(leg,0,-.425,0),boot=group(shin,0,-.398,0);
  limbs13.push({s,arm,fore,leg,shin,boot});
  const outer=group(arm),lower=group(fore),upper18=group(arm),wrist=group(fore);
  tops18.push(outer,lower);sport18.push(upper18,wrist);
  stitch18(upper18,raglan18,[[-.354,.051,.056],[-.306,.075,.078,.028],[-.19,.079,.088],[-.07,.083,.093],[.012,.092,.096],[.049,.076,.073,0,-.018*s],[.075,.029,.035,0,-.05*s],[.077,0,0,0,-.054*s]]);
  stitch18(wrist,raglan18,[[-.301,.056,.06],[-.247,.061,.061,.042],[-.196,.068,.071,.036],[-.11,.07,.081],[-.022,.074,.077,.034],[.049,.067,.068]]);
  const cuff26=tube(wrist,dark,0,-.278,0,.063,.061);
  const stripes26=group(wrist);
  for(const yy of [-.29,-.265])tube(stripes26,cream24,0,yy,0,.064,.007);
  const jacket26=group(lower);tube(jacket26,trim13,0,-.261,0,.074,.013);
  cuffs26.push({cuff26,stripes26,jacket26});
  const thigh=group(leg),calf=group(shin),tr=group(leg),fl=group(shin);
  classic18.push(thigh,calf);jeans18.push(tr,fl);cap(fl,denim18,0,0,0,.112,.119,.122);
  stitch18(tr,denim18,[[-.481,.101,.103],[-.416,.11,.123,.039],[-.32,.116,.13,.024],[-.19,.121,.147,.024],[-.076,.125,.151],[.026,.111,.139],[.055,.084,.104]]);
  stitch18(fl,denim18,[[-.364,.135,.194,.026,0,-.062],[-.328,.141,.19,.041,0,-.056],[-.292,.135,.163,.042,0,-.033],[-.253,.138,.141,.04],[-.191,.12,.134,.02],[-.105,.107,.116,.029],[-.055,.113,.125,.056],[.012,.105,.118,.027],[.071,.103,.112]]);
  line(tr,0x454549,.002,[[.105*s,-.067,-.079],[.084*s,-.117,-.114],[.047*s,-.139,-.143]]);
  for(let k=0;k<4;k++)cap(outer,coat13,0,-k*.084,0,.098-k*.003,.108,.107-k*.004);
  tube(outer,trim13,0,-.153,0,.091,.036);
  cap(lower,coat13,0,-.104,0,.086,.206,.091);tube(lower,dark,0,-.266,0,.073,.065);
  const limb=limbs13.at(-1),free=group(fore,0,-.362,0),grip=group(body13);
  Object.assign(limb,{free,grip,hands:[]});
  for(const root of [free,grip]){
   const bent=root===grip,variants=[group(root),group(root),group(root)];
   limb.hands.push(variants);
   for(let i=0;i<3;i++){
    const g=variants[i],fabric=i===1?skin13:dark;
    if(!bent)tube(g,fabric,0,.064,0,.043,.06);
    cap(g,fabric,bent?s*.021:0,bent?0:.013,bent?.019:0,.041,bent?.063:.06,bent?.03:.054);
    if(!i)cap(g,dark,0,bent?0:-.041,bent?-.012:0,.046,bent?.066:.057,bent?.037:.057);
    else for(let j=0;j<4;j++){
     const off=(j-1.5)*.026,len=[.044,.05,.046,.036][j];
     if(bent){
      cap(g,fabric,s*.033,off,-.005,.014,.014,.038);
      cap(g,fabric,s*.006,off,-.031,.032,.013,.014);
     }else{
      cap(g,fabric,0,-.033-len*.38,off,.016,len,.014).rotation.z=-s*.12;
      cap(g,fabric,-s*.01,-.025-len,off,.014,.023,.013).rotation.z=-s*.4;
     }
    }
    cap(g,fabric,-s*.023,bent?.017:.005,bent?.023:-.05,.021,.043,.022).rotation.z=-s*.51;
    if(i===2){
     if(bent){
      cap(g,cream24,s*.023,0,.046,.033,.052,.014);
      cap(g,dark,s*.023,0,.05,.029,.048,.014);
      for(let j=0;j<3;j++)box(g,trim13,s*.024,.018-j*.017,.066,.032,.006,.003).rotation.z=s*.24;
     }
     const patch=curvedBox(g,0x414951,bent?s*.028:s*.038,.012,bent?.045:0,bent?.054:.012,.064,bent?.012:.078,.005);
     if(!bent)for(let q=-1;q<=1;q++)box(g,q?cream24:trim13,bent?s*.03:s*.047,.01+q*.015,bent?.053:0,bent?.043:.006,.007,bent?.006:.056).rotation.z=bent?s*.25:0;
     if(!bent)tube(g,trim13,0,.063,0,.046,.013);
    }
   }
  }
  for(const [Y,W,D,Z] of [[-.347,.139,.194,-.06],[-.335,.14,.192,-.057]])stitch18(fl,denim18,[[Y,W,D,0,0,Z],[Y+.005,W+.002,D+.003,0,0,Z]]);
  line(tr,0x383841,.003,[[s*.113,-.025,0],[s*.124,-.18,0],[s*.117,-.32,0],[s*.109,-.413,0]]);
  line(fl,0x383841,.003,[[s*.112,0,0],[s*.122,-.188,0],[s*.14,-.27,-.036],[s*.139,-.349,-.06]]);
  cap(thigh,pants13,0,-.189,0,.117,.301,.127);curvedBox(thigh,pants13,s*.095,-.245,.011,.052,.164,.179,.023);
  box(thigh,dark,s*.121,-.207,.011,.013,.022,.155);cap(calf,pants13,0,-.131,0,.101,.257,.107);
  tube(calf,dark,0,-.293,0,.098,.109);
  runner24(boot,s);
  limb.ankle26=group(boot);
  limb.ankle26.visible=false;
  limb.hem26=tube(limb.ankle26,denim18,0,.146,0,.094,.15);
  limb.hemEdge26=tube(limb.ankle26,denim18,0,.083,0,.096,.017);
 }
 body13.traverse(o=>{if(o.isMesh)o.castShadow=true})
const cuts14=['Короткая','Шторы','Кроп','Зачёс назад','Кудри'],styles14=[],fiber14=new T.MeshStandardMaterial({roughness:.65,vertexColors:true,side:T.DoubleSide});
let zoom14=false;
function makeCut14(style){
 const group14=group(head13),v=[],colors=[],idx=[];
 let seed=5821;const rand=()=>((seed=Math.imul(seed,16807)>>>0)/4294967296);
 function lock(points,width,tone=1){
  const curve=new T.CatmullRomCurve3(points.map(([x,y,z])=>V(x,y,z).multiplyScalar(.001)));
  let prev=null,base=v.length/3,brightness=tone*(.74+.55*rand());
  for(let i=0;i<=(style===4?32:9);i++){
   const t=i/(style===4?32:9),p=curve.getPoint(t),a=curve.getTangent(t),rad=p.clone().sub(V(0,.034,0)).normalize();
   let u=a.clone().cross(rad).normalize();if(prev&&u.dot(prev)<0)u.negate();
   if(prev)u.lerp(prev,.42).normalize();prev=u;
   const b=u.clone().cross(a).normalize(),w=width*.001*(.59+.49*Math.sin(t*3.6))*Math.pow(1.002-t,.42);
   for(let j=0;j<8;j++){
    const angle=j*pi/4,s=Math.sin(angle),c=Math.cos(angle),k=v.length/3;
    v.push(...p.clone().addScaledVector(u,w*c).addScaledVector(b,w*.47*s).toArray());
    const l=brightness*(.79+.25*s+.15*Math.sin(t*3));colors.push(l,l,l);
    if(i){let n=j===7?k-7:k+1;idx.push(k-8,n-8,k,n-8,n,k)}
   }
  }
 }
 if(style===4){
 // Layer loose curl clusters over a tapered nape.
 for(let i=0;i<32;i++){
  const a=(i/31-.5)*3.2,x=Math.sin(a),z=Math.cos(a);
  lock([[90*x,97,96*z],[135*x,68,143*z],[145*x,16,150*z],[126*x+13*Math.sin(i),-37*z,142*z],[111*x,-110*z+rand()*22,109*z+20]],32,.84);
 }
 for(let r=0;r<5;r++){
  const count=[26,24,20,15,9][r];
  for(let i=0;i<count;i++){
   const a=(i+rand()*.65)*2*pi/count+r*.46,x=Math.sin(a),z=Math.cos(a),front=Math.max(0,-z),back=Math.max(0,z);
   const phi=r*.30,phase=rand()*6.28,turn=(rand()>.5?1:-1)*(5+rand()*3.5),bend=rand()*48-24;
   const tip=18+rand()*32-32*front**4-59*back**3+41*r;
   const amp=15+rand()*14,base=134*Math.cos(phi),height=103+92*Math.sin(phi),pts=[];
   for(let j=0;j<=20;j++){
    const u=j/20,t=phase+turn*u,m=Math.sin(u*2.36),w=amp*Math.sin(u*2.12);
    const rad=base+(159+front*20-r*r*6.7-base)*m+w*.64*Math.sin(t);
    const side=bend*u+w*Math.cos(t);
    const y=height+(tip-height)*u+Math.sin(pi*u)*(42-r*4)+w*Math.sin(t);
    let X=x*rad+side*z,Z=z*rad-side*x;
    if(Z<0){
     const f=Math.min(1,-Z/68),gap=16+Math.max(0,156-y)*.51;
     X+=(x<0?-1:1)*f*Math.max(0,gap-Math.abs(X));
     if(f>.6)X=(x<0?-1:1)*Math.max(Math.abs(X),gap*f);
    }
    pts.push([X,y,Z])
   }
   lock(pts,24+rand()*12,1.04);
   for(let s of [-1,1])lock(pts.map(([X,Y,Z],j)=>[X+s*13*z+x*11,Y+8+4*Math.sin(j*.5),Z-s*13*x+z*11]),6+rand()*6,1.44)
  }
 }
 for(const s of [-1,1])for(let i=0;i<5;i++){
  const x=33+i*22+rand()*11,y=29-i*10+rand()*37,z=-202+2*i*i+rand()*11;
  const wave=rand()*22-9, twist=rand()*22-11;
  const pts=[[10,166,-80],[25+i*14,183,-130],[x+13+wave,132+twist,z+9],[x-8,94+wave,z],[x-14+twist,y+17,z+1],[x+5,y,z-4],[x+21+wave,y+15+twist,z-5],[x+10,y+30+twist,z-4],[x+twist,y+21,z]].map(([X,Y,Z])=>[s*X,Y,Z]);
  lock(pts,9+rand()*7,1.25);lock(pts.map(([X,Y,Z])=>[X+5*s,Y+2,Z-6]),4,1.53)
 }
 // Curly curtains: paired lifted roots and outward swept ends.
 for(const s of [-1,1])for(let i=0;i<10;i++){
  const t=i/9,d=rand()*18,y=11-36*t+rand()*44,z=-175+57*t*t-d,x=43+78*t+rand()*18;
  const drift=rand()*24-12, flip=rand()*28-14;
  const pts=[[10+16*t,174,-42+68*t],[17+23*t,192+d,-96+63*t],[34+t*44,181+d,z+34],[x-11+drift,137+d,z],[x-23+10*Math.sin(i*2),99+d,z-4],[x-9+flip,y+29,z-8],[x+15+drift,y,z],[x+32,y+9+flip,z+11],[x+34+flip,y+29,z+14],[x+21,y+35+drift,z+9]].map(([X,Y,Z])=>[X*s,Y,Z]);
  lock(pts,16+rand()*9,1.14);
  if(i%2===0)lock(pts.map(([X,Y,Z],j)=>[X+s*17*Math.sin(j+flip),Y+17*Math.cos(j+drift),Z-12]),3.3,1.65);
  for(const a of [-1,1])lock(pts.map(([X,Y,Z],j)=>[X+s*a*8,Y+5*Math.sin(j+a),Z-9]),4+rand()*3,1.48)
 }
}
const long=style===1;
 for(let j=0;j<(style===4?0:48);j++){
  const a=j*2*pi/48,x=Math.sin(a),z=Math.cos(a);
  if(z<-.47)continue;
  const fall=(long?86:44)+rand()*47+z*28;
  lock([[x*37,174,z*48],[x*119,129,z*127],[x*142,46,z*144+13],[x*133,-fall*.51,z*135+19],[x*(119+rand()*14),-fall,z*107+34]],22)
 }
 if(style===1)for(let s of [-1,1])for(let i=0;i<18;i++){
  const t=i/17;lock([[s*6,174,25-t*89],[s*(72-t*32),186,-112+t*101],[s*(98+t*41),116,-124+t*92],[s*(104+t*40),37,-112+t*107],[s*(76+t*62),-21-t*49,-125+t*116]],24)
 }
 if(style===2)for(let j=-15;j<=15;j++){
  const t=j/15;lock([[t*48,163,61],[t*106,173,-28],[t*129,112,-114+54*t*t],[t*126+7,49+rand()*22,-135+52*t*t]],19)
 }
 if(style===3)for(let j=-14;j<=14;j++){
  let t=j/14;lock([[t*114,89,-99+31*t*t],[t*118,171-46*t*t,-96+45*t*t],[t*97+21,207-68*t*t,13],[t*94+24,123,111-25*t*t]],24)
 }
 if(style===1||style===3)for(let j=-15;j<=15;j++){
   const t=j/15,s=j<0?-1:1;
   lock([[t*55,174,42],[t*97,197-21*t*t,-64],[t*111,149-15*t*t,-131+t*t*57],[s*22+t*108,92+rand()*13,-149+63*t*t],[s*33+t*96,style===3?84+rand()*16:27+rand()*26,-144+62*t*t]],15)
 }
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(v,3));geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.setIndex(idx);geo.computeVertexNormals();
 const hairMesh=new T.Mesh(geo,fiber14);hairMesh.castShadow=true;group14.add(hairMesh);styles14.push(group14)
}
for(let i=0;i<cuts14.length;i++)makeCut14(i);
function dress13(){
 const curtains22=outfit13.cut===4&&!outfit13.hat;
 crown22.position.set(0,curtains22?.135:.108,curtains22?.035:-.011);
 crown22.scale.set(.133,curtains22?.057:.084,curtains22?.116:.137);
 fiber14.color.set(outfit13.hair);styles14.forEach((g,i)=>g.visible=!outfit13.hat&&i===outfit13.cut);
 for(let [m,key] of [[coat13,'coat'],[pants13,'pants'],[trim13,'trim'],[skin13,'skin'],[hair13,'hair']])m.color.set(outfit13[key]);
 hats13.forEach((g,i)=>g.visible=i===outfit13.hat);spec13.visible=!!outfit13.glasses;stripe13.visible=!outfit13.style;
 const sporty=outfit13.style>=2,jeans=outfit13.fit===1;
 for(let o of [winter18,...tops18])o.visible=!sporty;
 for(let o of sport18)o.visible=sporty;
 for(let m of limbs13)for(let variants of m.hands)variants.forEach((v,i)=>v.visible=i===outfit13.hands);
 paintEye24(outfit13.iris);
 knit24.color.set(outfit13.scarf);
 neck24.forEach((g,i)=>g.visible=i===outfit13.neck);
 for(let l of laces24)l.scale.y=jeans?.74:1;
 for(let pair of foot24)pair.forEach((g,i)=>g.visible=i===outfit13.shoes);
 hood24.visible=outfit13.style===3;varsity24.visible=outfit13.style===4;
 sport18.forEach((g,i)=>{
 const loose=hood24.visible||varsity24.visible;
 g.children[0].material=loose?(i&&varsity24.visible?cream24:coat13):(i?raglan18:fabric18);
 g.scale.set(loose?1.07:1,1,loose?1.07:1);
 });
 for(let o of classic18)o.visible=!jeans;
 for(let o of jeans18)o.visible=jeans;
 for(let a of limbs13)a.leg.position.x=a.s*(jeans?.119:.111);
 for(let [key,show] of [['pants',!jeans],['jeanColor',jeans],['coat',outfit13.style!==2||outfit13.hat===1],['scarf',!!outfit13.neck]])closet13.querySelector('[data-part='+key+']').parentNode.style.display=show?'flex':'none';
 denim18.color.set(outfit13.jeanColor||'#69696c');
 hips18.material=jeans?denim18:pants13;
 for(const {cuff26,stripes26,jacket26} of cuffs26){
  cuff26.material=outfit13.style===2?raglan18:coat13;
  stripes26.visible=varsity24.visible;
  jacket26.visible=outfit13.style===0;
 }
 for(const m of limbs13){
  const mitten=outfit13.hands===0;
  m.free.scale.setScalar(mitten?1:1.04);
  m.grip.scale.setScalar(mitten?1:1.06);
 }
}
function pose13(v,seat=false){
 neck25.visible=head13.visible=true;body13.rotation.x=0;body13.position.z=0;
 for(let m of limbs13){
   if(m.ankle26.visible){
    m.ankle26.visible=false;m.boot.scale.setScalar(1);
    for(const obj of m.shin.children)if(obj!==m.boot)obj.visible=jeans18.includes(obj)?outfit13.fit===1:!outfit13.fit;
   }
   m.free.visible=!seat;m.grip.visible=seat;m.leg.visible=true;m.leg.position.z=0;m.boot.position.set(0,-.398,0);m.fore.scale.y=1;m.fore.rotation.set(0,0,0);m.arm.rotation.set(0,0,0);m.leg.rotation.set(0,0,0)}
 const step=Math.sin(phase13)*v;
 body13.position.y=seat?0:Math.abs(step)*.034;
 body13.rotation.y=step*.071;
 head13.rotation.y=-step*.05;
 for(let {s,arm,fore,leg,shin,boot} of limbs13){
  arm.rotation.z=seat?-.13*s:s*.109;
  arm.rotation.x=seat?.63:-s*step*.55+.05;fore.rotation.x=seat?1.06:.21+v*.39;
  leg.rotation.x=seat?1.39:s*step*.677+.08*v;
  shin.rotation.x=seat?-1.18:-Math.max(0,-s*Math.cos(phase13))*.88*v;
  boot.rotation.x=-(leg.rotation.x+shin.rotation.x)*.68
 }
}
const closet13=document.createElement('section');
closet13.hidden=true;document.body.appendChild(closet13);
closet13.style.cssText='position:fixed;z-index:210;top:50%;left:4%;transform:translateY(-50%);width:min(355px,42vw);max-height:96vh;overflow:auto;scrollbar-color:#50687e #101e2d;scrollbar-width:thin;background:#0d1623ed;border:1px solid #53677d;border-radius:20px;padding:20px;color:#f1f5fb;font:15px Segoe UI;box-sizing:border-box';
closet13.innerHTML='<small style="letter-spacing:3px;color:#ffad6a">БОКОВОЙ　 /　 ГАРАЖ</small><h2 style="margin:4px 0 8px">Мой персонаж</h2>';
for(let [k,name,values] of [['cut','Причёска',cuts14],['hat','Головной убор',['Без шапки','Шапка','Кепка']],['glasses','Очки',['Без очков','Спортивные']],['iris','Цвет глаз'],['neck','На шею',['Без аксессуара','Снуд','Шарф']],['scarf','Цвет шарфа / снуда'],['style','Верх',['Куртка с полосами','Куртка','Лонгслив','Худи','Бомбер']],['fit','Низ',['Карго','Джинсы клёш']],['hands','Руки',['Варежки','Без перчаток','Спортивные']],['shoes','Обувь',['Ботинки','Белые NB']],['coat','Цвет верха'],['pants','Цвет карго'],['jeanColor','Деним'],['trim','Акценты'],['hair','Цвет волос'],['skin','Тон кожи']]){
 const row=document.createElement('label');row.style.cssText='display:flex;align-items:center;justify-content:space-between;margin:4px 0;gap:4px';row.textContent=name;
 const field=document.createElement(values?'select':'input');field.dataset.part=k;field.style.cssText='background:#25364a;border:1px solid #475970;color:white;border-radius:7px;margin:0;padding:0 3px;width:47%;height:clamp(23px,3.3vh,31px);font:14px Segoe UI';
 if(values)values.forEach((v,i)=>field.add(new Option(v,i)));else field.type='color';
 field.oninput=()=>{outfit13[k]=values?+field.value:field.value;if(k==='cut'){outfit13.hat=0;closet13.querySelector('[data-part=hat]').value='0'}if(['cut','hair','hat','glasses','skin','iris','neck','scarf'].includes(k))focus14(true);else focus14(false);dress13()};row.appendChild(field);closet13.appendChild(row)
}
dress13();const zoomBtn14=document.createElement('button');zoomBtn14.style.cssText='display:block;width:100%;margin:7px 0;background:#314962;color:white;font:14px Segoe UI;border-radius:8px;padding:7px';closet13.appendChild(zoomBtn14);
function focus14(v){zoom14=v;zoomBtn14.textContent=v?'Показать в полный рост':'Приблизить лицо'}
zoomBtn14.onclick=()=>focus14(!zoom14);
const turn13=document.createElement('input');turn13.type='range';turn13.min=-180;turn13.max=180;turn13.style.cssText='width:100%;accent-color:#ff9754';turn13.oninput=()=>spin13=pi+turn13.value*pi/180;
closet13.append('↻  Повернуть модель',turn13);
function close13(ok){
 if(ok){save.outfit13={...outfit13};persist()}else{outfit13={...base13,...save.outfit13};dress13()}
 editing13=false;closet13.hidden=true;scene.add(man13);$('hud').hidden=clean;held={};lastUI=0
}
for(let ok of [true,false]){
 const btn=document.createElement('button');btn.textContent=ok?'Сохранить':'Отмена';btn.style.cssText='width:47%;margin:12px 3% 0 0;padding:10px 0;border-radius:9px;font:bold 14px Segoe UI;background:'+(ok?'#ff9b59;color:#172131':'#263649;color:white');btn.onclick=()=>close13(ok);closet13.appendChild(btn)
}
function open13(){
 if(!walking&&Math.hypot(state.v,state.side)>.5)return notice('Сначала остановись');
 document.exitPointerLock?.();drag=false;held={};lighting.hidden=true;editing13=true;closet13.hidden=false;$('hud').hidden=true;
 for(let el of closet13.querySelectorAll('[data-part]'))el.value=outfit13[el.dataset.part];
 for(let m of [coat13,pants13,trim13,skin13,fabric18,raglan18,denim18])m.emissive.set(0);
 focus14(true);turn13.value=-16;turn13.oninput();wardrobe13.add(man13);man13.scale.setScalar(1);man13.visible=true;for(let m of limbs13)m.leg.visible=true;pose13(0);
}
function render13(){
 lens13.aspect=innerWidth/innerHeight;lens13.position.set(0,zoom14?1.64:1.02,zoom14?1.21:3.55);lens13.lookAt(0,zoom14?1.624:.92,0);lens13.updateProjectionMatrix();
 man13.rotation.y=spin13;man13.position.set(Math.min(.97,lens13.aspect*.46)*(zoom14?.326:1),0,0);ren.render(wardrobe13,lens13)
}
let follow13=false,reach13=1.12,near13=0;
// Взгляд всегда совпадает с наклоном мыши. Стены, пол и потолок меняют только расстояние до персонажа.
function followCam13(dt){
 follow13=false;
 if(!third13||carry>=0||inHand05||liveTurn){reach13=1.12;return}
 const s=Math.sin(heading),c=Math.cos(heading),k=Math.cos(pitch),v=Math.sin(pitch);
 const top=walk.y+.35,ceiling=indoors10()?3:inBay()?3.5:4.7;
 let room=0;
 for(let t=.18;t<3.36;t+=.14){
  let x=walk.x+t*s,z=walk.z+t*c;
  if(collision(x,z,.17)||Math.hypot(x-state.x,z-state.z)<1.32)break;
  room=t
 }
 // У края стеллажа место за спиной то есть, то нет. Возвращаемся за спину, только когда там свободно почти полсекунды.
 near13=room<1.12?.45:Math.max(0,near13-dt);
 if(near13){reach13=1.12;return}
 let dist=Math.min(3.26,room/k);
 if(v>0)dist=Math.min(dist,(top-.47)/v);
 if(v<0)dist=Math.min(dist,(top-ceiling)/v);
 reach13=Math.min(dist,mix(reach13,dist,1-Math.exp(-dt*7)));
 follow13=true;cam.position.set(walk.x+s*k*reach13,top-v*reach13,walk.z+c*k*reach13);cam.fov=65
}
const pedalLamp26=new T.PointLight(0xfff7ed,.32,.78,1.6);scene.add(pedalLamp26);
function actor13(dt){
 pedalLamp26.visible=!!(active&&!walking&&!truckMode&&view===1&&auto.iris&&held.KeyZ&&!held.KeyX);
 if(pedalLamp26.visible)pedalLamp26.position.copy(cam.position).add(V(0,.044,0));
 const fp=active&&!walking&&!truckMode&&view===1,overlay=fp&&!auto.iris;
 const parent=overlay?interior:scene;
 if(man13.parent!==parent)parent.add(man13);
 const seat=fp||active&&!walking&&!truckMode&&project;
 man13.visible=seat||active&&walking&&follow13;
 if(!man13.visible)return;
 for(let m of [coat13,pants13,trim13,skin13,fabric18,raglan18,denim18])m.emissive.copy(m.color).multiplyScalar((1-day12.value)*(m===denim18?.33:.13));
 if(seat){
  auto.driver.visible=false;
  const flat=!fp&&save.index===flatSix,pick=(iris,nine,other)=>auto.iris?iris:flat?nine:other;
  const size=pick(.736,.74,.842),dx=(cfg().right?1:-1)*pick(.36,.36,.378);
  man13.scale.setScalar(size);man13.rotation.y=overlay?0:state.yaw;
  man13.position.copy(auto.body.localToWorld(V(dx,pick(-.231,-.19,-.237),pick(.12,.1,.153))));
  pose13(0,true);
  if(overlay)man13.position.set(cfg().right?.351:-.351,-1.34,.213);
  neck25.visible=head13.visible=!fp;
  const lean=pick(.36,.3,.17);
  body13.rotation.x=lean;body13.position.z=pick(.17,.16,.09)-Math.sin(lean)*.92;
  body13.position.y=.92*(1-Math.cos(lean));
  if(fp&&held.KeyX)man13.visible=false;
  const radius=pick(.175,.172,.202),turn=clamp(state.steer*2.35,-1.19,1.19);
  for(const m of limbs13){
   const {s,arm,fore,grip,leg,shin,boot}=m;
   const a=turn+s*.30,tilt=pick(-.268,-.36,-.099);
   grip.position.set(s*radius*Math.cos(a),pick(.628+.231,.81+.19,.297*-1+1.34)+s*radius*Math.sin(a)*Math.cos(tilt),pick(-.134-.12,-.33-.1,-.394-.213)+s*radius*Math.sin(a)*Math.sin(tilt)).divideScalar(size);
   grip.position.sub(body13.position).applyAxisAngle(V(1,0,0),-lean);
   grip.rotation.set(tilt-lean,0,turn,'XYZ');
   const wrist=V(.018*s,-.035,.051).applyQuaternion(grip.quaternion).add(grip.position);
   const elbow=arm.position.clone().lerp(wrist,.46).add(V(s*.051,-.173,.05));
   const down=V(0,-1,0);
   arm.quaternion.setFromUnitVectors(down,elbow.sub(arm.position).normalize());
   const reach=wrist.sub(arm.position).applyQuaternion(arm.quaternion.clone().invert()).sub(fore.position);
   fore.scale.y=reach.length()/(outfit13.hands===0?.31:outfit13.hands===1?.343:.335);fore.quaternion.setFromUnitVectors(down,reach.normalize());
   const right=s>0,brake=held.KeyS||held.ArrowDown,press=right?brake||held.KeyW||held.ArrowUp:manual&&(held.ShiftLeft||shiftRelease>0);
   leg.position.z=pick(-.113,-.1,0);
   leg.rotation.x=1.55-lean-(press?.07:0);
   leg.rotation.z=s*.014-(right&&brake?.19:0);
   shin.rotation.x=pick(-.64,-.7,-.93)+(press?.19:0);
   boot.rotation.x=-(leg.rotation.x+shin.rotation.x+lean)-(outfit13.shoes?.53:.47)+(press?.32:0);
   if(fp&&auto.iris&&held.KeyZ){
    // Position each toe just short of its pedal for the inspection camera.
    const pedal=auto.joints[right?(brake?'pТормоз':'pГаз'):'pСцепление'];
    if(pedal){
     for(const obj of shin.children)if(obj!==boot)obj.visible=false;
     m.ankle26.visible=true;boot.scale.setScalar(.68);
     m.hem26.material=m.hemEdge26.material=outfit13.fit?denim18:pants13;
     m.ankle26.scale.setScalar(outfit13.fit?.91:.79);
     m.ankle26.rotation.x=1.12;m.ankle26.position.set(0,.033,-.006);
     boot.rotation.x=-(leg.rotation.x+shin.rotation.x+lean)+.04+(press?.07:0);
     const pad=pedal.localToWorld(V(0,press?-.181:-.213,-.035));
     const local=shin.worldToLocal(pad);
     const soleOffset=V(0,.01,outfit13.shoes?-.157:-.13).applyQuaternion(boot.quaternion);
     boot.position.copy(local).sub(soleOffset);
     boot.position.z+=press?.008:.018;
    }
   }
  }
 }else{
  man13.scale.setScalar(1);man13.position.set(walk.x,indoors10()?.273:inBay()?.025:.095,walk.z);man13.rotation.y=heading;
  phase13+=dt*speed13*(held.KeyS?-1:1)*(held.ShiftLeft?13:9);pose13(speed13);
  for(let m of limbs13)m.leg.visible=true
 }
}
function animate(now){
framesShown++;if(now-lastFPS>750){fps=Math.round(framesShown*1000/(now-lastFPS));lastFPS=now;framesShown=0}
let dt=Math.min(.06,(now-prev)/1000);prev=now;turn40();clock12(now);thaw13(now);if(editing13){networking(now,dt);render13();requestAnimationFrame(animate);return}
if(notebook){networking(now,dt);drawStudio05(now,dt);requestAnimationFrame(animate);return}
if(shop){networking(now,dt);workshopFrame(now,dt);requestAnimationFrame(animate);return}
if(active&&jobs10.hidden){if(walking){const x13=walk.x,z13=walk.z;foot(dt);speed13=mix(speed13,Math.hypot(walk.x-x13,walk.z-z13)>.0001?1:0,1-Math.exp(-dt*17));tickInstall(dt)}else{let steps=Math.max(1,Math.ceil(dt*120));for(let i=0;i<steps;i++)drive(dt/steps)}step10(dt);msgTime-=dt;if(msgTime<0)$('notice').textContent=''}
let a=state;display(auto,a.x,a.z,a.yaw,a.steer*.53,-a.spin*a.v*.0015,held.Space||held.KeyS||held.ArrowDown,dt);
if(active&&(project||truckMode)&&!walking){auto.root.position.y=snowH;auto.root.rotation.x=snowPitch;auto.body.rotation.z+=snowRoll}else auto.root.rotation.x=0;
let opened=active&&(walking&&pending!==cfg().turbo||hoodOpen);
auto.hood.rotation.x=mix(auto.hood.rotation.x,opened?1.12:0,1-Math.exp(-dt*9));if(auto.lid)auto.lid.rotation.x=-.86*auto.hood.rotation.x;auto.bay.visible=!project&&auto.hood.rotation.x>.035;
const center11=walking?walk:a;
let sx=center11.x,sz=center11.z;
const lightU=(sx+.48*sz)/1.109234,lightV=(-.13352*sx+.27799*sz),texel11=92/2048;
const du=Math.round(lightU/texel11)*texel11-lightU,dv=Math.round(lightV/texel11)*texel11-lightV;
sx+=.90152*du-1.403*dv;sz+=.43273*du+2.921*dv;
sun.position.set(sx+48,32,sz-100);sun.target.position.set(sx,0,sz);ren.shadowMap.enabled=!economy;
beacon.visible=active&&jobActive&&(truckMode||!indoors10()&&Math.hypot(walk.x-spots[job][0],walk.z-spots[job][1])>10);beacon.position.set(spots[job][0],9,spots[job][1]);
if(audio){let hear=(motor||cranking>0)&&active&&!walking&&!muted,t=audio.currentTime;gain.gain.setTargetAtTime(hear?.046:0,t,.045);const six=save.index===flatSix&&!truckMode;engine.frequency.setTargetAtTime(cranking?18+Math.sin(now*.043)*4:rpm/(six?25:34),t,.06);filter.frequency.setTargetAtTime(six?190+rpm/6.5:130+rpm/10,t,.05);hiss.gain.setTargetAtTime(hear&&Math.abs(a.v)>4?Math.min(.062,angle*.0016):0,t,.06)}
networking(now,dt);camera(dt,now/1000);if(now-lastUI>80){ui();lastUI=now}cam.updateMatrixWorld();garageFrame(now/1000);desk.visible=bayRoom.visible&&active;markDesk();installOrder05(dt,now/1000);const cockpit=active&&!walking&&view===1;
irisTick(dt);applyAmbient();auto.root.visible=(!cockpit||!!auto.iris)&&(!active||project);
doorTick10(dt);
const shopInside=indoors10();
const inGarage12=isShopPoint(cam.position.x,cam.position.z);
room12.intensity=(1-day12.value)*(shopInside?12:inGarage12?22:0);
room12.position.set(cam.position.x,shopInside?3.15:4.7,cam.position.z);
snowfall.visible=crystals.visible=!shopInside;
if(walking&&active){let hint=use10(false);if(hint)$('hint').textContent=hint;if(shopInside)cam.position.y+=.255*clamp((shopInside.front-walk.z)*shopInside.side*2,0,1)}
if(!jobs10.hidden)$('hint').textContent='';
freight10.visible=truckMode;
if(truckMode){
 snowU.underTint.value.set(0);snowU.beam.value=1;snowU.headTint.value.setHex(0xffecd4);auto.root.visible=false;freight10.position.set(a.x,snowH,a.z);freight10.rotation.y=a.yaw;
 for(let t of tires10){t.mount.rotation.y=t.mount.position.z<0?a.steer*.44:0;t.wheel.rotation.x-=a.v*dt/.5}
}
actor13(dt);if(cockpit)irisMirrors(now);
ren.render(scene,cam);if(cockpit&&!auto.iris)inside(now,dt);requestAnimationFrame(animate)}
spawn();for(let g of [world,verge,...townSurfaces,...snowPatches.map(p=>p.m),...distant,...allTrees.flat().filter(Boolean)]){
 g.updateMatrixWorld(true);g.traverse(m=>{m.matrixAutoUpdate=false;m.matrixWorldAutoUpdate=false})
}
irisSwitch(save.index,other05());if(project)installKit();page();startInGarage();requestAnimationFrame(animate);

// Обломки и осколки: что отлетело от машин и лежит в мире. Что, где и с какой скоростью отлетело, решает carCrash.hit(),
// сюда деталь приходит уже готовой сеткой из parts.js. Полёт — в одной функции fall(), без three.js: её и меняют, когда меняют движение.
//   debris.add({part,m,event,body,meshes})   деталь оторвалась: event — событие расчёта, body — где кузов, meshes — её сетки
//   debris.shatter(kind,event,body)          стекло или фара осыпались крошкой
//   debris.frame(dt,height)                  раз в кадр; height(x,z) — на что всё падает
//   debris.items                             обломки: {part, m — масса, кг, p, q, v, w — место, поворот, скорость и вращение в мире, box — половины размеров, still — сколько лежит, с, bang — с какой скоростью ударился в этом кадре, м/с, g — группа на экране}
'use strict';
const debris=(()=>{
const clamp=(v,a,b)=>v<a?a:v>b?b:v,MOST=40,CHIPS=900,T=globalThis.THREE;

// ---------- Падение ----------
const turn=([x,y,z,w],[a,b,c])=>{const u=2*(y*c-z*b),v=2*(z*a-x*c),t=2*(x*b-y*a);return[a+w*u+y*t-z*v,b+w*v+z*u-x*t,c+w*t+x*v-y*u]};
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const spin=(q,w,h)=>{const [x,y,z,s]=q,[a,b,c]=w.map(v=>v*h/2);q[0]+=a*s+b*z-c*y;q[1]+=b*s+c*x-a*z;q[2]+=c*s+a*y-b*x;q[3]-=a*x+b*y+c*z;const l=1/Math.hypot(...q);for(let i=0;i<4;i++)q[i]*=l};
// Деталь падает на снег, катится, ложится и засыпает. Углы её коробки упираются в землю, каждый толкает и крутит.
function fall(o,dt,height){
 o.bang=0;if(o.still>.5)return;const n=Math.max(1,Math.ceil(dt/.006)),h=dt/n,{p,q,v,w,box}=o,I=Math.max(.004,(box[0]**2+box[1]**2+box[2]**2)*.3);
 for(let k=0;k<n;k++){
  v[1]-=9.8*h;for(let e=0;e<3;e++)p[e]+=v[e]*h;spin(q,w,h);
  const floor=height(p[0],p[2]);let low=0,hits=0;
  for(let c=0;c<8;c++){
   const r=turn(q,[c&1?box[0]:-box[0],c&2?box[1]:-box[1],c&4?box[2]:-box[2]]),d=floor-p[1]-r[1];if(d<=0)continue;hits++;low=Math.max(low,d);
   const u=cross(w,r).map((x,e)=>x+v[e]),push=n=>{const t=cross(r,n);return 1+(t[0]*t[0]+t[1]*t[1]+t[2]*t[2])/I},kick=(n,j)=>{const t=cross(r,n);for(let e=0;e<3;e++){v[e]+=n[e]*j;w[e]+=t[e]*j/I}};
   let j=0;if(u[1]<0){o.bang=Math.max(o.bang,-u[1]);j=-u[1]*(u[1]<-1?1.18:1)/push([0,1,0])*.6;kick([0,1,0],j)}
   const s=Math.hypot(u[0],u[2]);if(s>.01){const n=[-u[0]/s,0,-u[2]/s];kick(n,Math.min(s/push(n)*.5,.4*(j+9.8*h*.5)))}
  }
  if(hits){p[1]+=low*.5;const a=Math.exp(-2.6*h),b=Math.exp(-5*h);v[0]*=a;v[2]*=a;for(let e=0;e<3;e++)w[e]*=b}
  const l=Math.hypot(...w);if(l>25)for(let e=0;e<3;e++)w[e]*=25/l;
  if(hits>1&&Math.hypot(...v)+l*.3<.22)o.still+=h;else o.still=0
 }
}
if(!T)return{fall};

// ---------- Обломки ----------
const items=[],mx=new T.Matrix4(),inv=new T.Matrix4(),v3=new T.Vector3(),q4=new T.Quaternion(),q5=new T.Quaternion(),one=new T.Vector3(1,1,1);
// Свои копии только нужных точек: кузов мнётся дальше, а обломок остаётся каким был.
function slim(g){
 const ix=g.index.array,ids=[],map=new Int32Array(g.attributes.position.count).fill(-1),F=new Uint32Array(ix.length),o=new T.BufferGeometry();
 for(let q=0;q<ix.length;q++){const v=ix[q];if(map[v]<0){map[v]=ids.length;ids.push(v)}F[q]=map[v]}
 for(const [k,a] of Object.entries(g.attributes)){const w=a.itemSize,A=new Float32Array(ids.length*w);for(let i=0;i<ids.length;i++)for(let e=0;e<w;e++)A[i*w+e]=a.array[ids[i]*w+e];o.setAttribute(k,new T.BufferAttribute(A,w))}
 o.setIndex(new T.BufferAttribute(ids.length>65535?F:Uint16Array.from(F),1));return o
}
const flat=(a,m)=>v3.set(...a).applyQuaternion(q4.setFromRotationMatrix(m)).toArray();
function add({part,m,event:e,body,meshes}){
 // Габарит в осях кузова: по нему середина и коробка.
 const lo=[9,9,9],hi=[-9,-9,-9],list=meshes.map(o=>({...o,geometry:slim(o.geometry)}));inv.copy(body).invert();
 for(const o of list){mx.multiplyMatrices(inv,o.matrix);const P=o.geometry.attributes.position.array;for(let i=0;i<P.length;i+=3){v3.set(P[i],P[i+1],P[i+2]).applyMatrix4(mx);for(let c=0;c<3;c++){const x=v3.getComponent(c);if(x<lo[c])lo[c]=x;if(x>hi[c])hi[c]=x}}}
 const g=new T.Group(),mid=lo.map((v,i)=>(v+hi[i])/2),o={part,m,still:0,age:0,said:0,heard:0,g,box:lo.map((v,i)=>Math.max(.015,(hi[i]-v)/2)),p:v3.set(...mid).applyMatrix4(body).toArray(),q:q5.setFromRotationMatrix(body).toArray(),v:flat(e.v,body),w:flat(e.w,body)};
 mx.compose(v3.set(...o.p),q5,one).invert();
 for(const q of list){const s=new T.Mesh(q.geometry,q.material);s.name=q.name;s.castShadow=q.castShadow;s.renderOrder=q.renderOrder;s.matrixAutoUpdate=false;s.matrix.multiplyMatrices(mx,q.matrix);q.geometry.computeBoundingSphere();g.add(s)}
 g.name='debris';g.position.set(...o.p);g.quaternion.set(...o.q);scene.add(g);items.push(o);while(items.length>MOST)drop(items.shift());return o
}
const drop=o=>{o.g.removeFromParent();for(const m of o.g.children)m.geometry.dispose()};

// ---------- Крошка ----------
// Одна сетка на всё стекло и пластик. Место в ней занимают по кругу, упавшее лежит, пока его не сменит новое.
// Она скрыта, пока dents.js не дождётся её шейдера: иначе кадр, где она появилась, стоит полсекунды.
const TINT={glass:[0xcfe6df,0xb9d6d0,0xe6f3f0],clear:[0xf2f7f8,0xdfeaee,0xf2f7f8,0xf07a14],red:[0xa5141c,0x7d0b10]},SIZE={glass:[150,.42],clear:[60,.2],red:[60,.2]};
const chips=[],tone=new T.Color();let grain=null,at=0;
function models(){
 if(!grain){grain=new T.InstancedMesh(new T.TetrahedronGeometry(.0105),new T.MeshStandardMaterial({color:0xffffff,roughness:.22,metalness:.05,envMap:ibl,envMapIntensity:1.1}),CHIPS);grain.name='chips';grain.frustumCulled=grain.visible=false;grain.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mx.makeScale(0,0,0);for(let i=0;i<CHIPS;i++){grain.setMatrixAt(i,mx);grain.setColorAt(i,tone.set(0xffffff))}scene.add(grain)}
 return[grain]
}
function shatter(kind,e,body){
 const m=models()[0],[n,wide]=SIZE[kind],set=TINT[kind],R=Math.random,v=flat(e.v,body),side=Math.abs(e.p[0])>.6&&kind==='glass';
 for(let i=0;i<n;i++){
  const id=at++%CHIPS,s=.6+R()*(kind==='glass'?.8:1.5),a=R()*6.283,u=R()*1.5;v3.set(e.p[0]+(R()-.5)*wide*(side?.3:kind==='glass'?2.4:1.6),e.p[1]+(R()-.5)*wide*(side?.8:.5),e.p[2]+(R()-.5)*wide*(side?2:.8)).applyMatrix4(body);
  chips[id]={id,p:v3.toArray(),v:[v[0]*(.6+R()*.7)+Math.cos(a)*u,v[1]+(.1+R())*1.3,v[2]*(.6+R()*.7)+Math.sin(a)*u],q:[R(),R(),R(),1],w:[R()-.5,R()-.5,R()-.5].map(x=>x*30),s:[s,s*(kind==='glass'?1:.35),s],on:true};m.setColorAt(id,tone.set(set[i%set.length]))
 }
 m.instanceColor.needsUpdate=true
}
function crumbs(dt,height){
 const air=Math.exp(-1.7*dt);let any=false;
 for(const o of chips){if(!o?.on)continue;any=true;for(let e=0;e<3;e++){o.v[e]*=air;o.p[e]+=o.v[e]*dt}o.v[1]-=9.8*dt;spin(o.q,o.w,dt);
  const y=height(o.p[0],o.p[2])+.004;if(o.p[1]<y){o.p[1]=y;if(o.v[1]<-1.4&&Math.random()<.5){o.v[1]*=-.22;o.v[0]*=.5;o.v[2]*=.5}else o.on=false}
  grain.setMatrixAt(o.id,mx.compose(v3.set(...o.p),q5.set(...o.q),one.set(...o.s)))}
 one.set(1,1,1);if(any)grain.instanceMatrix.needsUpdate=true
}
function frame(dt,height){
 for(const o of items){o.age+=dt;if(o.still>.5)continue;fall(o,dt,height);
  // Слышно первые касания, потом деталь уже только катится.
  if(o.bang>1.1&&o.age-o.said>.14){if(o.heard++<(o.m>2?4:2))crashSound.part(o.part,o.bang,o.p);o.said=o.age}
  o.g.position.set(...o.p);o.g.quaternion.set(...o.q)}
 if(grain)crumbs(dt,height)
}
return{add,shatter,frame,models,items,fall,clear(){for(const o of items)drop(o);items.length=0;chips.length=0;if(grain){mx.makeScale(0,0,0);for(let i=0;i<CHIPS;i++)grain.setMatrixAt(i,mx);grain.instanceMatrix.needsUpdate=true}}}
})();
if(typeof module==='object')module.exports=debris;

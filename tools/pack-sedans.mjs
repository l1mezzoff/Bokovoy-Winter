// Собирает Bokovoy/sedans-data.js из моделей в source/cars.
// Запуск из корня репозитория: node tools/pack-sedans.mjs
// Координаты игры: метры, +X вправо, -Z вперёд, дорога на нуле.
import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),srcDir=path.join(root,'source/cars');

// ---------- glTF ----------
const typed={5120:['getInt8',1],5121:['getUint8',1],5122:['getInt16',2],5123:['getUint16',2],5125:['getUint32',4],5126:['getFloat32',4]},width={SCALAR:1,VEC2:2,VEC3:3,VEC4:4};
function openGlb(file){
 const b=fs.readFileSync(file);if(b.toString('latin1',0,4)!=='glTF')throw Error(file+': не GLB');
 const n=b.readUInt32LE(12),j=JSON.parse(b.toString('utf8',20,20+n)),bin=b.subarray(28+n),view=new DataView(bin.buffer,bin.byteOffset);
 const read=i=>{const a=j.accessors[i],v=j.bufferViews[a.bufferView],[get,size]=typed[a.componentType],w=width[a.type],step=v.byteStride||w*size,at=(v.byteOffset||0)+(a.byteOffset||0),out=new Float64Array(a.count*w);
  for(let k=0;k<a.count;k++)for(let c=0;c<w;c++)out[k*w+c]=view[get](at+k*step+c*size,true);return out};
 return {j,read}
}
const times=(a,b)=>{const o=Array(16).fill(0);for(let c=0;c<4;c++)for(let r=0;r<4;r++)for(let k=0;k<4;k++)o[c*4+r]+=a[k*4+r]*b[c*4+k];return o};
function local(n){
 if(n.matrix)return n.matrix;const [x,y,z,w]=n.rotation||[0,0,0,1],[a,b,c]=n.scale||[1,1,1],[p,q,r]=n.translation||[0,0,0];
 return [(1-2*(y*y+z*z))*a,2*(x*y+z*w)*a,2*(x*z-y*w)*a,0,2*(x*y-z*w)*b,(1-2*(x*x+z*z))*b,2*(y*z+x*w)*b,0,2*(x*z+y*w)*c,2*(y*z-x*w)*c,(1-2*(x*x+y*y))*c,0,p,q,r,1]
}
// Every triangle: {o: object, m: material, p: [3 points]}.
function soup(file,place){
 const {j,read}=openGlb(path.join(srcDir,file)),out=[];
 const walk=(i,parent,trail)=>{
  const n=j.nodes[i],w=times(parent,local(n)),names=[...trail,n.name||''];
  if(n.mesh!=null)for(const q of j.meshes[n.mesh].primitives){
   const v=read(q.attributes.POSITION),ids=q.indices!=null?read(q.indices):[...Array(v.length/3).keys()],o=names.slice(-3).join('/'),m=j.materials[q.material].name;
   const at=k=>{const [x,y,z]=[v[k*3],v[k*3+1],v[k*3+2]];return place([0,1,2].map(c=>w[c]*x+w[4+c]*y+w[8+c]*z+w[12+c]))};
   for(let k=0;k<ids.length;k+=3)out.push({o,m,p:[at(ids[k]),at(ids[k+1]),at(ids[k+2])]})
  }
  for(const c of n.children||[])walk(c,w,names)
 };
 for(const r of j.scenes[j.scene||0].nodes)walk(r,[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],[]);
 return out
}

// ---------- geometry helpers ----------
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=a=>{const l=Math.hypot(...a)||1;return a.map(v=>v/l)},lerp=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
const spot=(p,s=2000)=>Math.round(p[0]*s)+','+Math.round(p[1]*s)+','+Math.round(p[2]*s);
function bounds(list){const a=[9e9,9e9,9e9],b=[-9e9,-9e9,-9e9];for(const t of list)for(const p of t.p)for(let c=0;c<3;c++){a[c]=Math.min(a[c],p[c]);b[c]=Math.max(b[c],p[c])}return {a,b,mid:a.map((v,i)=>(v+b[i])/2)}}
const by=(list,fn)=>{const m=new Map();for(const t of list){const k=fn(t);if(!m.has(k))m.set(k,[]);m.get(k).push(t)}return m};
// Smooth normals with a crease limit. Works across separate objects of one finish.
function normals(list,limit=40){
 const edge=Math.cos(limit*Math.PI/180);
 for(const group of by(list,t=>t.k).values()){
  const at=new Map();
  for(const t of group){t.f=cross(sub(t.p[1],t.p[0]),sub(t.p[2],t.p[0]));t.u=unit(t.f);for(const p of t.p){const k=spot(p);if(!at.has(k))at.set(k,[]);at.get(k).push(t)}}
  for(const t of group)t.n=t.p.map(p=>{let s=[0,0,0];for(const q of at.get(spot(p))){const d=dot(t.u,q.u);if(Math.abs(d)<edge)continue;for(let c=0;c<3;c++)s[c]+=q.f[c]*Math.sign(d)}return Math.hypot(...s)>1e-12?unit(s):t.u})
 }
 return list
}
// Connected pieces of a list.
function pieces(list){
 const up=list.map((_,i)=>i),find=i=>{while(up[i]!==i)i=up[i]=up[up[i]];return i},seen=new Map();
 list.forEach((t,i)=>{for(const p of t.p){const k=spot(p,1e5);if(seen.has(k))up[find(i)]=find(seen.get(k));else seen.set(k,i)}});
 return [...by(list.map((t,i)=>({t,r:find(i)})),v=>v.r).values()].map(v=>v.map(x=>x.t))
}
let seams=[];
// Split by dist(p)<0. Returns [inside, outside]; the cut line can become a panel gap.
function cut(list,dist,panel=null){
 const inside=[],outside=[];
 for(const t of list){
  const d=t.p.map(dist);
  if(d.every(v=>v<=1e-7)){inside.push(t);continue}if(d.every(v=>v>=-1e-7)){outside.push(t);continue}
  const near=[],far=[],mark=[];
  for(let i=0;i<3;i++){
   const j=(i+1)%3,a={p:t.p[i],n:t.n[i]},b={p:t.p[j],n:t.n[j]};
   (d[i]<0?near:far).push(a);
   if(d[i]<0!==d[j]<0){const f=d[i]/(d[i]-d[j]),q={p:lerp(a.p,b.p,f),n:unit(lerp(a.n,b.n,f))};near.push(q);far.push(q);mark.push(q)}
  }
  for(const [poly,to] of [[near,inside],[far,outside]])for(let i=1;i+1<poly.length;i++)to.push({...t,p:[poly[0].p,poly[i].p,poly[i+1].p],n:[poly[0].n,poly[i].n,poly[i+1].n]});
  if(panel!=null&&t.k==='paint'&&mark.length===2)seams.push({panel,a:mark[0],b:mark[1]})
 }
 return [inside,outside]
}
// Split by a broken line: value(p) against a function of along(p) given by points [along, value].
function cutLine(list,value,along,points,panel=null){
 const inside=[],outside=[];let rest=list;
 for(let i=0;i<points.length-1;i++){
  let part=rest;const [a0,v0]=points[i],[a1,v1]=points[i+1];
  if(i<points.length-2)[part,rest]=cut(rest,p=>along(p)-a1);
  const [x,y]=cut(part,p=>value(p)-(v0+(v1-v0)*(along(p)-a0)/(a1-a0)),panel);inside.push(...x);outside.push(...y)
 }
 return [inside,outside]
}
const X=p=>p[0],Y=p=>p[1],Z=p=>p[2],AX=p=>Math.abs(p[0]);
const put=(list,panel)=>{for(const t of list)t.panel=typeof panel==='function'?panel(t):panel;return list};
const middle=t=>[0,1,2].map(c=>(t.p[0][c]+t.p[1][c]+t.p[2][c])/3);
const side=(left,right)=>t=>middle(t)[0]<0?left:right;
// Open edges of a separate panel become a thin dark gap.
function rimSeams(list,panel,keep=()=>true){
 const count=new Map();
 for(const t of list)for(let i=0;i<3;i++){const j=(i+1)%3,k=[spot(t.p[i]),spot(t.p[j])].sort().join('|');if(!count.has(k))count.set(k,[]);count.get(k).push({a:{p:t.p[i],n:t.n[i]},b:{p:t.p[j],n:t.n[j]}})}
 for(const v of count.values())if(v.length===1&&keep(v[0].a.p,v[0].b.p))seams.push({panel:typeof panel==='function'?panel({p:[v[0].a.p,v[0].b.p,v[0].a.p]}):panel,...v[0]})
}
function seamStrips(half=.0026,lift=.0012){
 const out=[];
 for(const {panel,a,b} of seams){
  if(Math.hypot(...sub(a.p,b.p))<1e-4)continue;
  const n=unit(a.n.map((v,i)=>v+b.n[i])),w=unit(cross(sub(b.p,a.p),n)).map(v=>v*half),e=(q,s)=>q.p.map((v,i)=>v+n[i]*lift+s*w[i]);
  const [p,q,r,s]=[e(a,-1),e(b,-1),e(b,1),e(a,1)];
  for(const t of [[p,q,r],[p,r,s]])out.push({k:'gap',panel,p:t,n:[n,n,n]})
 }
 seams=[];return out
}
// Rays against the finished body. Used to seat spoilers and the body kit.
function ray(list,from,dir){
 let best=Infinity;
 for(const {p} of list){
  const e=sub(p[1],p[0]),f=sub(p[2],p[0]),h=cross(dir,f),a=dot(e,h);if(Math.abs(a)<1e-12)continue;
  const s=sub(from,p[0]),u=dot(s,h)/a;if(u<-1e-6||u>1+1e-6)continue;const q=cross(s,e),v=dot(dir,q)/a;if(v<-1e-6||u+v>1+1e-6)continue;
  const t=dot(f,q)/a;if(t>1e-6&&t<best)best=t
 }
 return best
}
const r4=v=>+v.toFixed(4);
// Seat a 530x123 number plate on whatever stands out furthest behind it: [y, z, tilt].
function plate(list,dir,y){
 const skin=list.filter(t=>t.panel<17&&!['clear','glass'].includes(t.k)&&bounds([t]).b[1]>y-.1&&bounds([t]).a[1]<y+.1&&bounds([t]).a[0]<.3&&bounds([t]).b[0]>-.3&&middle(t)[2]*dir>1),rows=[];
 for(let k=-6;k<=6;k++){let best=9;for(let i=-13;i<=13;i++)best=Math.min(best,ray(skin,[i*.0205+.0007,y+k*.0103,dir*4],[0,0,-dir]));if(best<9)rows.push([k*.0103,4-best])}
 // The front plate stands upright, the rear one follows the panel.
 const mean=c=>rows.reduce((a,r)=>a+r[c],0)/rows.length,my=mean(0),mz=mean(1),fit=rows.reduce((a,r)=>a+(r[0]-my)*(r[1]-mz),0)/rows.reduce((a,r)=>a+(r[0]-my)**2,0),tilt=dir<0?0:Math.max(-.3,Math.min(.3,fit));
 const at=Math.max(...rows.map(([d,z])=>z-tilt*d));return [r4(y),r4(dir*(at+.011)),r4(Math.atan(tilt))]
}
// Round lamps that glow, seated between the reflector and the glass.
function lamps(list,spots){
 const out=[],glass=list.filter(t=>t.k==='clear'&&t.panel===15),back=list.filter(t=>['chrome','silver','grey','black'].includes(t.k)&&t.panel===15);
 for(const [x,y,rx,ry=rx] of spots)for(const s of [-1,1]){
  const front=ray(glass,[s*x,y,-4],[0,0,1])-4;let z=9;
  for(let i=0;i<9;i++){const a=i*Math.PI/4,k=i<8?.9:0,h=ray(back,[s*x+Math.cos(a)*rx*k,y+Math.sin(a)*ry*k,Math.max(-4,front)],[0,0,1])+Math.max(-4,front);z=Math.min(z,h)}
  z=Math.max(z-.003,front+.004);const n=[0,0,-1],rim=i=>[s*x+Math.cos(i*Math.PI/12)*rx,y+Math.sin(i*Math.PI/12)*ry,z];
  for(let i=0;i<24;i++)out.push({k:'lens',panel:15,p:[[s*x,y,z-.002],rim(i+1),rim(i)],n:[n,n,n]});console.log('   фара',s*x,y,'z',r4(z),'стекло',r4(front))
 }
 return out
}
function measure(list,axle,plates,skin=t=>t.k==='paint'){
 const paint=list.filter(t=>t.k==='paint'&&t.panel<17),box=bounds(paint),deck=[],lip={};
 // Boot lid: trailing edge and height at eight distances in front of it.
 for(let i=0;i<=8;i++){
  const x=i*.09,rows=[],top=3-ray(paint,[x+.0013,3,box.b[2]-.24],[0,-1,0]);let edge=-9;
  for(let z=box.b[2]+.05;z>1.2;z-=.004){const h=ray(paint,[x+.0013,3,z],[0,-1,0]);if(3-h>top-.05){edge=z;break}}
  for(let k=0;k<=8;k++){const h=ray(paint,[x+.0013,3,edge-.012-k*.045],[0,-1,0]);rows.push(r4(3-h))}
  deck.push([r4(edge),...rows])
 }
 // Lower outline of both bumpers: the furthest point of the skin for each direction.
 for(const [name,dir] of [['front',-1],['rear',1]]){
  const face=list.filter(t=>t.panel===(dir<0?15:14)&&skin(t)),from=dir*(axle+.3),span=1.25,bins=Array.from({length:41},()=>[]);
  for(const t of face){
   const n=Math.ceil(Math.max(...[0,1,2].map(i=>Math.hypot(...sub(t.p[i],t.p[(i+1)%3]))))/.012);
   for(let i=0;i<=n;i++)for(let j=0;j<=n-i;j++){
    const p=[0,1,2].map(c=>t.p[0][c]+(t.p[1][c]-t.p[0][c])*i/n+(t.p[2][c]-t.p[0][c])*j/n),z=(p[2]-from)*dir,k=Math.round((Math.atan2(p[0],z)/span+1)*20);
    if(z>0&&k>=0&&k<=40)bins[k].push([p[1],Math.hypot(p[0],z)])
   }
  }
  // Lowest height in each direction, then the furthest skin right above it.
  const edge=bins.map(b=>{if(!b.length)return null;const y=Math.min(...b.map(v=>v[0]));return [y,Math.max(...b.filter(v=>v[0]<y+.045).map(v=>v[1]))]});
  lip[name]=edge.map((e,k)=>{if(!e)return null;const near=[-1,0,1].map(d=>edge[k+d]).filter(Boolean),avg=c=>near.reduce((a,v)=>a+v[c],0)/near.length,a=(k/20-1)*span,r=avg(1);return [r4(Math.sin(a)*r),r4(avg(0)),r4(from+dir*Math.cos(a)*r)]}).filter(Boolean)
 }
 // Sills between the wheels.
 const flank=[];const low=bounds(paint.filter(t=>t.panel===5||t.panel===6||t.panel===0)).a[1];
 for(let i=0;i<=12;i++){const z=-.82+i*.137;let x=0;for(const y of [low+.03,low+.06,low+.09]){const h=ray(paint,[2,y,z],[-1,0,0]);if(Number.isFinite(h))x=Math.max(x,2-h)}flank.push([r4(z),r4(x)])}
 return {plates:{front:plate(list,-1,plates.front),rear:plate(list,1,plates.rear)},deck,front:lip.front,rear:lip.rear,sill:{y:r4(low),at:flank},top:r4(box.b[1]),ends:[r4(box.a[2]),r4(box.b[2])]}
}

// ---------- packing ----------
function encode(list){
 const rows=[],chunks=[];let off=0;
 for(const [key,set] of [...by(list,t=>t.panel+'|'+t.k)].sort((a,b)=>a[0].localeCompare(b[0],'en',{numeric:true}))){
  const [panel,kind]=key.split('|'),seen=new Map(),v=[],n=[],ids=[];
  for(const t of set){
   const tri=t.p.map((p,i)=>{const q=p.map(x=>Math.round(x*1e4)),m=t.n[i].map(x=>Math.round(x*127)),k=q+'|'+m;if(!seen.has(k)){seen.set(k,v.length/3);v.push(...q);n.push(...m)}return seen.get(k)});
   if(new Set(tri).size===3)ids.push(...tri)
  }
  const cnt=v.length/3;if(cnt>65535)throw Error('Слишком много вершин: '+key);if(!ids.length)continue;
  const size=cnt*6+cnt*3+(cnt&1)+ids.length*2,b=Buffer.alloc(size);let at=0;
  for(const x of v)at=b.writeInt16LE(x,at);for(const x of n)at=b.writeInt8(x,at);if(cnt&1)at++;for(const x of ids)at=b.writeUInt16LE(x,at);
  rows.push([+panel,kind,cnt,ids.length,off]);chunks.push(b);off+=size
 }
 return {rows,data:Buffer.concat(chunks).toString('base64')}
}
// Put the wheel into its own space: axle at the origin, outer face towards -X.
function hub(list,tyre){const c=bounds(tyre).mid;for(const t of list)t.p=t.p.map(p=>sub(p,c));return c}
const finish=list=>list.filter(t=>t.k&&t.panel!=null);

// ---------- Mark II ----------
function mark(){
 const s=.1744,list=soup('toyota_mark_ii_jzx100.glb',p=>[-p[2]*s,(p[1]+3.67)*s,p[0]*s]);
 const rims=pieces(list.filter(t=>t.m==='material_13')).map(bounds),ax=v=>v.reduce((a,b)=>a+b.mid[2],0)/v.length,front=ax(rims.filter(b=>b.mid[2]<0)),rear=ax(rims.filter(b=>b.mid[2]>0)),shift=(front+rear)/2,axle=(rear-front)/2;
 for(const t of list)t.p=t.p.map(p=>[p[0],p[1],p[2]-shift]);
 const kinds={standard:'paint',glass:'glass',rezina:'black',black:'black',chrome:'chrome',chrome2:'silver',metall:'silver',orange:'amber',plastic:'black',material:'lamp',red1:'lamp',red2:'lamp',material_13:'rim',inrteer:'trim'};
 for(const t of list)t.k=kinds[t.m];
 const out=[],take=(m,fn)=>{for(const set of pieces(list.filter(t=>t.m===m)))fn(set,bounds(set))};
 const body=[],add=(set,panel,k)=>{if(k)for(const t of set)t.k=k;put(set,panel);out.push(...set)};
 normals(list);
 take('standard',(set,{a,b})=>{if(Math.min(Math.abs(a[0]),Math.abs(b[0]))>.7&&a[1]>.9&&b[2]<0)add(set,side(11,12));else body.push(...set)});
 take('glass',(set,{a,b,mid})=>{if(mid[2]<-1.7)add(set,15,'clear');else add(set,mid[0]<-.3?9:mid[0]>.3?10:mid[2]<0?7:8)});
 const wheel=[];
 take('rezina',(set,{mid})=>{if(mid[1]<.5){if(mid[0]<0&&mid[2]>0){for(const t of set)t.k='rubber';wheel.push(...set)}}else add(set,mid[2]<0?7:8)});
 take('material_13',(set,{mid})=>{if(mid[0]<0&&mid[2]>0)wheel.push(...set)});
 const discs=[];
 take('black',(set,{a,b,mid})=>{
  if((a[2]<-2.17||b[2]>2.38)&&b[2]-a[2]<.03&&Math.abs(mid[0])<.17&&mid[1]<.6)return; // japanese number plate
  if(set.length===168){if(mid[0]<0&&mid[2]>0)discs.push(...set);return}
  if(b[0]-a[0]>1&&b[2]-a[2]>3)return add(set,0);
  if(mid[2]<-1.7)return add(set,15);if(mid[2]>1.9)return add(set,14);
  if(Math.abs(mid[0])>.7&&b[1]<1.05)return add(set,side(11,12));
  add(set,Math.abs(mid[0])<.3?7:side(9,10))
 });
 take('chrome',(set,{mid,a})=>add(set,mid[2]<-1.95?15:mid[2]<-1.5?side(1,2):mid[2]>2?13:Math.min(Math.abs(a[0]),Math.abs(mid[0]))>.75?side(11,12):side(9,10),Math.abs(mid[0])>.75&&mid[2]>-1&&mid[2]<0?'mirror':undefined));
 take('metall',(set,{mid})=>{if(Math.abs(mid[0])>.8){if(mid[0]<0&&mid[2]>0){for(const t of set)t.k='rim';wheel.push(...set)}}else add(set,14)});
 for(const m of ['chrome2','orange','plastic','material','red1','red2'])take(m,(set,{mid})=>add(set,mid[2]<0?15:14));
 // Cabin: the upper trim stays with this body, the rest also fits the Chaser.
 take('inrteer',(set,{a,b})=>{
  const seat=set.length===114||set.length===32;for(const t of set)t.k=seat||set.length>600?'seat':'trim';
  if(set.length<600)return add(set,19);const [low,high]=cut(set,p=>p[1]-.9);add(low,19);add(high,20)
 });
 // Panels.
 const door=-.845,belt=p=>p[1]-(.93+.012*p[2]);
 let [nose,rest]=cut(body,p=>p[2]-door,1);
 {
  let [bump,up]=cut(nose,p=>Math.max(p[1]-.57,p[2]+1.72)<0?-1:1);bump=[];
  let [low,high]=cut(nose,p=>p[1]-.568);let [b,f]=cut(low,p=>p[2]+1.735,15);add(b,15);
  let [ahead,back]=cut(high,p=>p[2]+1.735);
  for(const [set,floor] of [[ahead,.752],[back,.66]]){
   const [under,over]=cut(set,p=>p[1]-floor);add(under,side(1,2));
   const [inner,outer]=cutLine(over,AX,Z,[[-2.3,.6],[-1.95,.66],[-1.4,.695],[-.8,.72]],16);
   const [lid,cowl]=cutLine(inner,Z,AX,[[0,-1.045],[.42,-1.005],[.75,-.86]],16);add(lid,16);add(cowl,0);
   const [wing,pillar]=cut(outer,p=>Math.min(p[1]-.945,p[2]+1.0));add(wing,side(1,2));add(pillar,0)
  }
  add(f,side(1,2))
 }
 const [doors,tail]=cutLine(rest,Z,Y,[[0,.9],[.53,.9],[.78,1.13],[1,1.2],[1.5,1.28]],3);
 {
  const [low,high]=cut(doors,belt);add(high,0);
  const [f,r]=cut(low,p=>p[2]-.262,5);add(f,side(5,6));add(r,side(5,6))
 }
 {
  const [low,high]=cut(tail,p=>p[1]-.604);const [q,b]=cut(low,p=>1.7-p[2],14);add(q,14);add(b,side(3,4));
  const [ahead,back]=cut(high,p=>p[2]-1.86,13);
  const [flank,pillar]=cut(ahead,p=>p[1]-1.0);add(flank,side(3,4));add(pillar,0);
  const [lid,edge]=cut(back,p=>Math.abs(p[0])-.665,13);add(lid,13);add(edge,side(3,4))
 }
 for(const s of seams)if(s.panel===5||s.panel===1||s.panel===3)s.panel=s.a.p[0]<0?s.panel:s.panel+1;
 out.push(...seamStrips());
 const tyre=wheel.filter(t=>t.k==='rubber'),c=bounds(tyre).mid,box=bounds(tyre);
 for(const t of [...wheel,...discs]){t.p=t.p.map(p=>sub(p,c))}
 for(const t of discs)t.k='disc';put(wheel,17);put(discs,18);
 out.push(...lamps(out,[[.655,.69,.04],[.475,.69,.044]]));
 return pack([...out,...wheel,...discs],{plates:{front:.455,rear:.47},axle:r4(axle),track:r4(-c[0]),radius:r4((box.b[1]-box.a[1])/2)})
}

// ---------- Chaser ----------
function chaser(){
 const s=1.448,h=1.045,list=soup('toyota_chaser.glb',p=>[-p[0]*s,p[1]*s,-p[2]*s]);
 const hubs=list.filter(t=>t.m==='tyre'),fr=bounds(hubs.filter(t=>middle(t)[2]<0)).mid[2],re=bounds(hubs.filter(t=>middle(t)[2]>0)).mid[2],shift=(fr+re)/2,axle=(re-fr)/2;
 const round=['tyre','rims','brake_caliper','brake'];
 for(const t of list)t.p=t.p.map(p=>[p[0],round.includes(t.m)?p[1]:p[1]*h,p[2]-shift]);
 const kinds={lights_covers:'clear',headlighst2:'plastic',orange:'amber',black:'black','black.001':'black',headlights:'lens',material:'lamp',paint:'paint',chrome:'chrome',plastic_matte:'black',dummy_black:'black',exhaust:'silver',windows:'glass',tyre:'rubber',rims:'rim',brake_caliper:'caliper',brake:'disc'};
 for(const t of list){t.k=kinds[t.m];t.q=t.o.split('/')[1].replace(/_\d+$/,'')}
 normals(list);
 const out=[],obj=(q,fn)=>fn(list.filter(t=>t.q===q)),add=(set,panel,k)=>{if(k)for(const t of set)t.k=k;put(set,panel);out.push(...set)};
 const zone=t=>{const [x,,z]=middle(t);return Math.abs(x)>.5&&z>-.72&&z<1.2?(x<0?9:10):z<0?7:8};
 obj('lights covers',set=>{for(const t of set){const z=middle(t)[2];t.k=z<0?'clear':'smoke';t.panel=z<0?15:14}out.push(...set)});
 obj('headlights',set=>add(set,15));
 obj('rear lights',set=>{for(const t of set)if(t.k==='lens')t.k='white';add(set,14)});
 for(const q of ['doors back','doors front'])obj(q,set=>{add(set,side(5,6));rimSeams(set,side(5,6))});
 obj('sideskirts',set=>add(set,side(5,6)));
 obj('hood',set=>{add(set,16);rimSeams(set,16)});
 obj('bumper',set=>{add(set,15);rimSeams(set,15,(a,b)=>Math.min(a[1],b[1])>.49)});
 obj('rear bumper',set=>{add(set,14);rimSeams(set,14,(a,b)=>Math.min(a[1],b[1])>.45)});
 obj('body.003',set=>add(set,14));
 obj('trunk',set=>{for(const part of pieces(set)){const b=bounds(part);if(b.a[1]>.9&&b.b[1]>1.1)add(part,21);else{add(part,13);rimSeams(part,13)}}});
 obj('logos',set=>add(set,13));
 obj('hood.002',set=>add(set,15));obj('Circle.005',set=>add(set,15));
 obj('Plane.009',set=>{for(const part of pieces(set)){const {mid,b}=bounds(part);add(part,part[0].k==='black'?7:mid[2]>1.4?side(3,4):Math.abs(mid[0])>.78&&mid[1]>.9?side(11,12):side(5,6),part[0].k==='chrome'?'mirror':undefined)}});
 obj('windows',set=>add(set,zone));
 obj('body.002',set=>{const pipe=set.filter(t=>t.m==='exhaust');add(pipe,14);const [f,r]=cut(set.filter(t=>t.m!=='exhaust'),p=>p[2]+1.75);add(f,15);const [m,b]=cut(r,p=>p[2]-1.8);add(m,0);add(b,14)});
 obj('body',set=>{
  const [f,rest]=cut(set,p=>p[2]+.72);const [low,up]=cut(f,p=>Math.min(p[1]-.93,p[2]+1.02));add(low,side(1,2));add(up,0);
  const [m,r]=cut(rest,p=>p[2]-.8);add(m,0);const [q,roof]=cut(r,p=>p[1]-.985);
  add(q,side(3,4));const [deck,edge]=cut(roof,p=>1.7-p[2]);add(deck,side(3,4));add(edge,0)
 });
 out.push(...seamStrips());
 const own=list.filter(t=>round.includes(t.m)&&middle(t)[0]<0&&middle(t)[2]>0),tyre=own.filter(t=>t.k==='rubber'),box=bounds(tyre);
 for(const t of own){t.p=t.p.map(p=>sub(p,box.mid));t.panel=t.k==='caliper'||t.k==='disc'?18:17}
 return pack([...out,...own],{plates:{front:.415,rear:.7},axle:r4(axle),track:r4(-box.mid[0]),radius:r4((box.b[1]-box.a[1])/2)})
}

// ---------- VAZ 2107 ----------
function lada(){
 const s=.2567,list=soup('vaz_2107.glb',p=>[p[0]*s,p[1]*s,p[2]*s]);
 for(const t of list){t.g=t.o.match(/VAZ_([0-9_]+?)_1 skp/)?.[1]??'';if(!t.g&&/VAZ_2107_1 skp/.test(t.o))t.g='2107';t.id=+(t.o.match(/Mesh(\d+)/)?.[1]??0);t.c=+(t.m.match(/(\d+)$/)?.[1]??0)}
 // The front wheels of the source are turned, so only the rear one is used.
 const wheels=list.filter(t=>t.g==='2107_7'),fr=bounds(wheels.filter(t=>t.c===61&&middle(t)[2]<0)).mid[2],re=bounds(wheels.filter(t=>t.c===61&&middle(t)[2]>0)).mid[2];
 const shift=(fr+re)/2,axle=(re-fr)/2;for(const t of list)t.p=t.p.map(p=>[p[0],p[1],p[2]-shift]);
 const finishOf={60:'paint',28:'glass',23:'clear',7:'chrome',27:'silver',39:'amber',13:'silver',5:'silver',3:'silver',57:'lamp',37:'white',59:'rubber',61:'rubber',8:'grey',4:'black',51:'black',1:'plastic',2:'black',12:'plastic',68:'silver',9:'seat',10:'seat',14:'seat',34:'trim',33:'trim',21:'trim'};
 for(const t of list)t.k=finishOf[t.c]??'trim';
 normals(list,32);
 const out=[],add=(set,panel,k)=>{if(k)for(const t of set)t.k=k;put(set,panel);out.push(...set)};
 const group=g=>by(list.filter(t=>t.g===g),t=>t.id);
 for(const [g,panel,mirror] of [['2107_0',5,11],['2107_9',5,11],['2107_8',6,12],['2107',6,12]])for(const [,set] of group(g)){
  const {a,b}=bounds(set),out2=Math.min(Math.abs(a[0]),Math.abs(b[0]))>.7&&a[1]>.9;add(set,out2?mirror:panel)
 }
 for(const [,set] of group('2107_6')){const {mid}=bounds(set);add(set,Math.abs(mid[0])>.3?side(9,10):mid[2]<0?7:8)}
 for(const [g,panel] of [['210712',16],['210710',13]])for(const [,set] of group(g))add(set,panel);
 for(const [g,panel] of [['210711',14],['210713',15]])for(const [,set] of group(g)){for(const t of set)if(t.c===1)t.k='silver';add(set,panel)}
 for(const [,set] of group('2107_4'))add(set,14);
 for(const [,set] of group('2107_3'))add(set,19);
 add(list.filter(t=>!t.g),15,'black');
 // Front wings, nose panel, lamps and grille. The engine of the source is not used.
 for(const [,set] of group('2107_2')){
  const {a,b,mid}=bounds(set),shell=set.filter(t=>t.k==='paint');
  if(set.length>=300&&shell.length>200){
   const [nose,rest]=cut(set,p=>p[2]+1.68);add(nose,15);const [low,cowl]=cut(rest,p=>Math.min(p[1]-.9,Math.min(p[2]+.93,.72-Math.abs(p[0]))));add(low,side(1,2));add(cowl,0);continue
  }
  if(b[2]<-1.6&&a[1]>.5)add(set,15);
  else if(Math.min(Math.abs(a[0]),Math.abs(b[0]))>.6&&a[1]>.55)add(set,side(1,2));
  else if(a[1]>.86&&a[2]>-1.1)add(set,7)
 }
 // Rear body: wings, back panel, pillars and lamps.
 for(const [id,set] of group('2107_1')){
  const {a,b,mid}=bounds(set);
  if(id===1902){const [f,back]=cut(set,p=>p[2]-2.06);add(back,14);const [low,up]=cut(f,p=>p[1]-.93);const [q,deck]=cut(low,p=>.6-Math.abs(p[0]));add(q,side(3,4));add(deck,0);add(up,0)}
  else if(id===1899||id===1900||id===1901)add(set,side(3,4),'rubber');
  else if(a[2]>1.95)add(set,14);
  else if(a[2]>1.4&&Math.min(Math.abs(a[0]),Math.abs(b[0]))>.7)add(set,side(3,4));
  else if([1801,1821,1822,1823,1828,1829,1830].includes(id))add(set,0)
 }
 // Tail lamp cover: amber outside, red in the middle, white reversing window.
 {
  const cover=out.filter(t=>t.k==='lamp'&&t.panel===14),others=out.filter(t=>!(t.k==='lamp'&&t.panel===14));
  const [inner,outer]=cut(cover,p=>Math.abs(p[0])-.575);for(const t of outer)t.k='amber';
  const [near,mid]=cut(inner,p=>Math.abs(p[0])-.435);const [low,high]=cut(near,p=>p[1]-.705);for(const t of high)t.k='white';
  out.length=0;out.push(...others,...outer,...mid,...low,...high)
 }
 for(const [id,set] of group('2107_5')){
  const {a,b}=bounds(set);
  if(id===422||id===498&&false)add(set,0);
  else if(b[1]<.46)continue;
  else add(set,19,[495,496,498,499,536,537].includes(id)?'seat':undefined)
 }
 const own=[];for(const [,set] of group('2107_7')){const {a,b,mid}=bounds(set);if(b[0]<-.56&&mid[2]>.8*axle&&mid[2]<1.2*axle&&Math.abs(mid[1]-.318)<.05)own.push(...set)}
 const tyre=own.filter(t=>t.c===61),box=bounds(tyre);
 for(const t of own){t.p=t.p.map(p=>sub(p,box.mid));t.k=t.c===61?'rubber':t.c===4?'black':'rim';t.panel=17}
 out.push(...lamps(out,[[.475,.66,.1,.062]]));
 return pack([...out,...own],{plates:{front:.37,rear:.67},skin:t=>['210711','210713'].includes(t.g),axle:r4(axle),track:r4(-box.mid[0]),radius:r4((box.b[1]-box.a[1])/2)})
}
// ---------- Supra ----------
function supra(){
 const list=soup('toyota_supra.glb',p=>[-p[0],p[1],-p[2]]),tyres=pieces(list.filter(t=>t.m==='Tire')).map(bounds);
 // The front wheels of the source are turned in opposite phase, so the axle is the mean of both.
 const mean=sign=>{const v=tyres.filter(b=>b.mid[2]*sign>0);return v.reduce((a,b)=>a+b.mid[2],0)/v.length},shift=(mean(-1)+mean(1))/2,axle=(mean(1)-mean(-1))/2,lift=-Math.min(...tyres.map(b=>b.a[1]));
 const kinds={Main_Color_Body:'paint',Glass:'glass',Bottom:'black',Dark_For_Glass:'black',Dark_Car:'black',Light_Metall:'chrome',Dark_Grey:'plastic',Brake:'caliper',Disc:'rim',Chrome:'chrome',Grey:'grey',Brake_disk:'disc',Tire:'rubber',Orange_Light:'amber','Glass.001':'clear','Light_Metall.001':'silver','Dark_Car.002':'black',Red_Black_Lights_Dop:'lamp',Dark_Chrome:'grey',Red_Lights:'lamp',Reverse_Lights:'white',Main_Lights_D:'lens',Main_Lights_Base:'lens',Main_Lights_Another:'lens',Metall:'silver',Mirror:'mirror'};
 for(const t of list){t.p=t.p.map(p=>[p[0],p[1]+lift,p[2]-shift]);t.k=kinds[t.m];t.q=t.o.split('/')[1]}
 normals(list);
 const out=[],add=(set,panel,k)=>{if(k)for(const t of set)t.k=k;put(set,panel);out.push(...set)},obj=(q,panel,k)=>add(list.filter(t=>t.q===q),panel,k),main=m=>list.filter(t=>t.q==='Plane'&&t.m===m);
 for(const m of ['Glass','Dark_For_Glass'])for(const set of pieces(main(m))){const {mid}=bounds(set);add(set,mid[0]<-.3?9:mid[0]>.3?10:mid[2]<0?7:8)}
 for(const set of pieces(main('Dark_Car'))){const {a,mid}=bounds(set);add(set,a[1]>.75&&mid[2]<0?7:0)}
 add(main('Bottom'),0);
 for(const q of ['Plane.018','Plane.019'])obj(q,side(5,6));
 obj('Cube.003',side(11,12));
 for(const q of ['Cylinder.006','Plane.028','Cylinder.002','Plane.029'])obj(q,7);
 for(const q of ['Cylinder.004','Plane.030'])obj(q,8);
 obj('Plane.020',side(1,2));
 // Nose: lamps, turn signals, intercooler and badge.
 for(const q of ['Plane.001','Plane.002','Plane.003','Cylinder','Plane.022','Plane.023','Cube.001','Cube.002','Circle.018'])obj(q,15);
 // Tail: lamps stay with the bumper, badges and the upper stop lamp with the lid.
 for(const q of ['Plane.008','Plane.009','Plane.011','Plane.021','Circle.021'])obj(q,14);
 for(const q of ['Plane.007','Plane.010','Plane.025','Curve','Circle.020'])obj(q,13);
 obj('Plane.026',21);
 // Only the visible end of the exhaust. The rest is on the assembly list.
 add(cut(list.filter(t=>t.q==='Cylinder.001'),p=>1.5-p[2])[0],14);
 // Panels.
 const [nose,rest]=cut(main('Main_Color_Body'),p=>p[2]+.553,1);
 {
  const [ahead,back]=cut(nose,p=>p[2]+1.28),[low,high]=cut(ahead,p=>p[1]-.55,15);add(low,15);
  const [front,over]=cut(high,p=>p[2]+2.017,16);add(front,15);
  const [lid,wing]=cutLine([...over,...back],AX,Z,[[-2.1,.335],[-1.99,.335],[-1.907,.385],[-1.827,.6],[-1.657,.655],[-.857,.722],[-.5,.735]],16);add(lid,16);add(wing,side(1,2))
 }
 const [doors,tail]=cut(rest,p=>p[2]-.72,3);
 {
  const [low,high]=cut(doors,p=>p[1]-.9);add(high,0);
  const [sill,door]=cut(low,p=>p[1]-.3,5);add(sill,0);add(door,side(5,6))
 }
 {
  const [bump,up]=cutLine(tail,Y,Z,[[.7,.1],[1.55,.1],[1.6,.5],[1.8,.57],[2.03,.737],[2.5,.737]],14);add(bump,14);
  const [back,ahead]=cut(up,p=>1.54-p[2]);const [lid,edge]=cutLine(back,AX,Z,[[1.5,.6],[1.7,.655],[2,.672],[2.4,.672]],13);
  const [middle,sides]=cut(lid,p=>AX(p)-.165);add(middle,13);const [round,top]=cut(sides,p=>p[1]-.872,13);add(round,14);add(top,13);
  const [flank,pillar]=cutLine([...ahead,...edge],Y,Z,[[.7,.9],[1.05,.95],[1.54,1.02],[2.4,1.02]]);add(flank,side(3,4));add(pillar,0)
 }
 // Door gaps run only between the sill and the window line, the bumper gap stops at the lamps.
 seams=seams.filter(s=>s.panel===15?AX(s.a.p)>.335||AX(s.b.p)>.335:!(s.panel===1||s.panel===3)||s.a.p[1]>.3&&s.a.p[1]<.9);
 for(const s of seams)if(s.panel===5||s.panel===1||s.panel===3)s.panel=s.a.p[0]<0?s.panel:s.panel+1;
 out.push(...seamStrips());
 const own=list.filter(t=>['Tire','Disc','Chrome','Brake','Brake_disk'].includes(t.m)||/^Circle\.0(01|06|10|11)$/.test(t.q)).filter(t=>middle(t)[0]<0&&middle(t)[2]>.5),box=bounds(own.filter(t=>t.k==='rubber'));
 for(const t of own){t.p=t.p.map(p=>sub(p,box.mid));t.panel=t.k==='caliper'||t.k==='disc'?18:17}
 return pack([...out,...own],{plates:{front:.3,rear:.6},axle:r4(axle),track:r4(-box.mid[0]),radius:r4((box.b[1]-box.a[1])/2)})
}
function pack(list,spec){
 const all=finish(list),{rows,data}=encode(all);
 const tris=n=>all.filter(n).length;console.log('  треугольников',all.length,'· салон',tris(t=>t.panel>=19&&t.panel<21),'· колесо',tris(t=>t.panel===17),'· панели',[...Array(17).keys()].map(p=>tris(t=>t.panel===p)).join(' '));
 const {plates,skin,...rest}=spec;return {spec:{...rest,...measure(all,spec.axle,plates,skin)},rows,data}
}
const cars={};
for(const [i,name,build] of [[0,'Mark II',mark],[1,'Chaser',chaser],[3,'ВАЗ-2107',lada],[6,'Supra',supra]]){console.log(name);cars[i]=build();console.log('  ',JSON.stringify({axle:cars[i].spec.axle,track:cars[i].spec.track,radius:cars[i].spec.radius,top:cars[i].spec.top,ends:cars[i].spec.ends,front:cars[i].spec.front.length,rear:cars[i].spec.rear.length,plates:cars[i].spec.plates}))}
const note='// Mark II: "Toyota Mark II Jzx100" by own.guest. Chaser: "Toyota Chaser" by Blue3D. VAZ 2107: "Vaz 2107" by mamont nikita (tnikita). Supra: "Toyota Supra" by Ilya (delovoy_ilyxa). All CC BY 4.0, see CARS-LICENSE.txt.\n// Built by tools/pack-sedans.mjs. Rows: [panel 0-16, 17 wheel, 18 brakes, 19 cabin, 20 upper trim, 21 factory spoiler], finish, vertices, indices, offset.\n';
const file=path.join(root,'Bokovoy/sedans-data.js');fs.writeFileSync(file,note+'const sedanPacks='+JSON.stringify(cars)+';\n');
console.log(path.relative(root,file),(fs.statSync(file).size/1e6).toFixed(2)+' МБ');

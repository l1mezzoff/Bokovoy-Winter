// Silvia S13 записана в iris-data.js по именам деталей, а вмятины считаются по номерам панелей, как у седанов. Здесь одно переводится в другое.
// Борт у неё один лист от носа до кормы: дверь и крылья на нём только нарисованы, поэтому своих панелей у них нет.
//   silviaShape.pack(irisPack)  сетка без салона, дисков и дворников: {rows, bytes}, строка — [панель, отделка, точек, номеров, откуда в bytes]
//   silviaShape.MATS            отделка → материал из irisMaterials(). Остальные отделки названы своим материалом
// Панели: 0 крыша, стойки и днище, 1 нос с фарами, 2 корма с фонарями, 3 и 4 борта, 7 и 8 лобовое и заднее стекло, 9 и 10 боковые,
// 11 и 12 зеркала, 13 крышка багажника, 14 и 15 задний и передний бампер, 16 капот. Без three.js, поэтому форму можно проверить в Node.
'use strict';
const silviaShape=(()=>{
const SATIN='01 | Iris violet satin',GAP='Panel gaps';
// paint — только листы, которые мнутся сами. coat — та же краска на мелочи, которая на них держится.
const MATS={paint:SATIN,coat:SATIN,glass:'Solar • midnight',clear:'Optical cover',lens:'head',lamp:'tail',gap:GAP,black:GAP};
const list=s=>new Set(s.split('|'));
// Нарисовано на борту или приклеено к нему.
const SIDE=list('Sculpted shoulder|Waist return|Radius return|Wing return|Lift handle|Blade|Flare reveal|Rocker crease|Side blade|Side splitter|Door shut|Door lower shut|Kit reveal|Bumper swage|Rear line|Door handle socket|Brake duct|Barrel lock'),
 SHEET=list('Sculpted shoulder|Waist return|Radius return|Wing return|Roof skin|Roof gutter|Deck|Upper bridge|Bumper beam|Splitter|Duct pillar'),
 LAMP=list('Lamp pocket|Reflector|Fresnel|Cut|Cover|Turn|Turn return|Turn flute|Centre garnish|Silvia'),TAIL=list('Tail garnish|Rear emblem|Tail lens|Tail return'),
 BUMPER=list('Bumper beam|Splitter|Underbite|Duct pillar|Intake|Duct side|Duct floor|Tank|Side indicator'),PLATE=list('Plate bracket|Plate|Type'),
 UNDER=list('Tub|Tub back|Floor|Rocker underside|Belly'),ROOF=list('Roof skin|Roof gutter|Cant rail'),MIRROR=list('Mirror|Mirror stalk|Wing glass|Mirror surround'),PILLAR=list('Pillar|Pillar seal|Seal');
// Номер панели и отделка одной строки модели. null — салон, колесо, дворник, спойлер: они не отсюда.
function place([name,,mat,[x,,z],wheel,,,,set]){
 if(wheel||set.startsWith('04')||/^(Wiper|Wing|Wing tip|Pedestal|Spoiler base)$/.test(name))return null;
 const front=z<0,right=x>0?1:0,finish=mat===SATIN?SHEET.has(name)?'paint':'coat':mat===GAP?'gap':mat;
 if(SIDE.has(name))return[3+right,finish];
 if(ROOF.has(name)||name==='Pillar'&&mat===SATIN)return[0,finish];
 if(UNDER.has(name))return[0,'black'];
 if(PLATE.has(name))return[front?15:14,(front?'plateF':'plateR')+({'Plate bracket':'bracket',Type:'type'}[name]||'')];
 if(MIRROR.has(name))return[11+right,finish];
 if(name==='Screen')return[front?7:8,'glass'];if(name==='Weatherstrip')return[front?7:8,finish];
 if(name==='Side glass')return[9+right,'glass'];if(PILLAR.has(name))return[9+right,finish];
 if(name==='Deck'||name==='Deck seam')return[front?16:13,finish];
 if(name==='Upper bridge')return[front?1:2,finish];
 if(BUMPER.has(name))return[front?15:14,finish];
 if(LAMP.has(name))return[1,{Cover:'clear',Reflector:'lens','Lamp pocket':'bowl',Turn:'turn','Turn return':'turnback'}[name]||finish];
 // Планки: в бампере решётка и черта, в фонарях призмы.
 if(name==='Inlay')return[front?15:mat==='Obsidian trim'?14:2,finish];
 if(TAIL.has(name))return[2,name==='Tail lens'&&mat==='Cherry lens'?'lamp':finish];
 return[0,name==='Exhaust'||name==='Core'?'exhaust'+name:finish]
}
Object.assign(MATS,{plateF:'Cut crystal',plateR:'Cut crystal',plateFbracket:'Obsidian trim',plateRbracket:'Obsidian trim',plateFtype:GAP,plateRtype:GAP,bowl:GAP,turn:'Cut crystal',turnback:'Vented iron',exhaustExhaust:'Diamond cut alloy',exhaustCore:GAP});
// Днище и подкрылки — ленты с частыми поперечинами, по 83–181 на полметра, а балки под ним — прутья на всю машину. Если резать такие узкие полоски
// для вмятин, точек выйдет больше, чем во всём кузове. Поэтому они перекладываются ровной сеткой с клеткой CELL, десятые доли миллиметра.
const CELL=900;
function regrid(v,n,ix){
 const count=v.length/3,P=[],N=[],F=[],pt=(l,k)=>[l[k*3],l[k*3+1],l[k*3+2]],away=(a,b)=>Math.hypot(...a.map((x,e)=>x-b[e])),off=(a,b,p)=>{const d=b.map((x,e)=>x-a[e]),r=p.map((x,e)=>x-a[e]),t=(d[0]*r[0]+d[1]*r[1]+d[2]*r[2])/(d[0]*d[0]+d[1]*d[1]+d[2]*d[2]||1);return Math.hypot(...r.map((q,e)=>q-d[e]*t))};
 // rungs — поперечины: [точка, точка, нормаль, нормаль]. Между соседними ложатся ровные клетки.
 const lay=rungs=>{const m=Math.max(1,Math.ceil(Math.max(...rungs.map(([a,b])=>away(a,b)))/CELL)),base=P.length/3;for(const [a,b,c,d] of rungs)for(let i=0;i<=m;i++){const t=i/m;P.push(...a.map((x,e)=>Math.round(x+(b[e]-x)*t)));N.push(...c.map((x,e)=>Math.round(x+(d[e]-x)*t)))}
  for(let k=0;k+1<rungs.length;k++)for(let i=0;i<m;i++){const a=base+k*(m+1)+i,b=a+m+1;F.push(a,b,b+1,a,b+1,a+1)}};
 if(count>=100&&ix.length===(count-2)*3){
  // Поперечина остаётся, только если без неё край ушёл бы больше чем на миллиметр или до соседней стало бы дальше клетки.
  const rung=k=>[pt(v,k*2),pt(v,k*2+1),pt(n,k*2),pt(n,k*2+1)],R=Array.from({length:count/2},(_,k)=>rung(k)),keep=[R[0]];
  for(let a=0,b;a+1<R.length;a=b){for(b=a+1;b+1<R.length;b++){let bad=false;for(const s of [0,1]){if(away(R[a][s],R[b+1][s])>CELL)bad=true;for(let k=a+1;k<=b&&!bad;k++)bad=off(R[a][s],R[b+1][s],R[k][s])>10}if(bad)break}keep.push(R[b])}
  lay(keep);return{P,N,F}
 }
 if(ix.length===324&&count===56){
  // Две балки, у каждой четыре угла: скругления в миллиметр под машиной не видно.
  for(const s of [1,-1]){const own=[...Array(count).keys()].map(k=>pt(v,k)).filter(p=>p[0]*s>0),z=own.map(p=>p[2]),mid=(Math.min(...z)+Math.max(...z))/2,end=t=>{const l=own.filter(p=>(p[2]-mid)*t>0),lo=[0,1,2].map(e=>Math.min(...l.map(p=>p[e]))),hi=[0,1,2].map(e=>Math.max(...l.map(p=>p[e]))),Z=t<0?lo[2]:hi[2];return[[lo[0],lo[1],Z],[hi[0],lo[1],Z],[hi[0],hi[1],Z],[lo[0],hi[1],Z]]},A=end(-1),B=end(1),out=[[0,-127,0],[127,0,0],[0,127,0],[-127,0,0]];
   for(let k=0;k<4;k++){const j=(k+1)%4;lay([[A[k],B[k],out[k],out[k]],[A[j],B[j],out[k],out[k]]])}}
  return{P,N,F}
 }
 return null
}
let packed=null;
function pack([,rows,text]){
 if(packed)return packed;
 // В игре запись уже раскрыта, нужна только своя копия: фонари в ней сдвинутся.
 const b=typeof irisBytes==='object'?new Uint8Array(irisBytes.slice(0)):Uint8Array.from(atob(text),v=>v.charCodeAt(0)),out=[],more=[];
 for(const r of rows){
  const at=place(r);if(!at)continue;const [name,,,[,,z],,n,len,off]=r,grid=at[1]==='black'&&regrid(new Int16Array(b.buffer,off,n*3),new Int8Array(b.buffer,off+n*6,n*3),new Uint16Array(b.buffer,off+n*9+1&~1,len));
  if(grid){more.push([at,grid]);continue}out.push([...at,n,len,off,0]);
  // Фонари на миллиметр выступают из рамки, так же как в irisGeo().
  if(name==='Tail lens'||name==='Tail return'||name==='Inlay'&&z>1.8){const v=new Int16Array(b.buffer,off,n*3);for(let i=2;i<v.length;i+=3)v[i]+=10}
 }
 // Новые сетки ложатся в запись следом за остальным.
 let size=b.length+1&~1;for(const [at,{P,F}] of more){const n=P.length/3;out.push([...at,n,F.length,size,0]);size+=(n*9+1&~1)+F.length*2}
 const all=new Uint8Array(size);all.set(b);out.slice(out.length-more.length).forEach(([,,n,len,off],i)=>{const {P,N,F}=more[i][1];new Int16Array(all.buffer,off,n*3).set(P);new Int8Array(all.buffer,off+n*6,n*3).set(N);new Uint16Array(all.buffer,off+n*9+1&~1,len).set(F)});
 return packed={rows:out,bytes:all.buffer}
}
return{pack,place,MATS}
})();
if(typeof module==='object')module.exports=silviaShape;

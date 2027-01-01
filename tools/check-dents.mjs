// Вмятины из Bokovoy/dents.js: форма кузова по списку ударов в Node и настоящая машина в скрытом окне.
// Запуск: node tools/check-dents.mjs — все готовые машины, около двух минут; с номером машины (4) — только она, около минуты.
// С ключом --shape — только форма, без окна. Грузовик проверяется вместе с Mark II (0). Новая машина — новая строка в CARS, правила у всех одни.
import {createRequire} from 'node:module';import fs from 'node:fs';import vm from 'node:vm';import {withGame} from './game.mjs';
const need=createRequire(import.meta.url),D=need('../Bokovoy/dents.js'),C=need('../Bokovoy/crash.js'),I=need('../Bokovoy/impact.js');let bad=0;
const ok=(name,pass,info='')=>{if(!pass)bad++;console.log((pass?'  да  ':'  НЕТ ')+name.padEnd(56)+(info?' '+info:''))},cm=v=>Math.round(v*100);

const data=(file,name)=>vm.runInNewContext(fs.readFileSync(new URL('../Bokovoy/'+file,import.meta.url),'utf8')+';'+name),bytes=s=>new Uint8Array(Buffer.from(s,'base64')).buffer,sedan=i=>{const p=data('sedans-data.js','sedanPacks')[i];return{rows:p.rows,bytes:bytes(p.data)}};
// Сетка McLaren лежит в самой игре, второй строкой.
const data720=()=>vm.runInNewContext(fs.readFileSync(new URL('../Bokovoy/game.js',import.meta.url),'utf8').split('\n').find(l=>l.startsWith('const mclarenPack='))+';mclarenPack');
// till — докуда от носа доходит вмятина от дерева на 55, если не до −0,6 м. sheets — сколько у кузова листов, roll — на каких скоростях боком на вал машина переворачивается, doors — середины дверей вдоль борта.
// whole — листы, которые обязаны остаться одним куском без дыр: [имя, сколько у него краёв — наружный и арки колёс]. cabin — салон настоящий: из-за руля видна сама машина, а не отдельный капот.
const CARS={
 0:{name:'Mark II',source:()=>sedan(0),sheets:14,doors:[-.3,.7],roll:[80,110,130],at:{nose:-2.25,tail:2.51,roof:1.33,side:-.89},kit:8},
 1:{name:'Chaser',source:()=>sedan(1),sheets:13,doors:[-.3,.7],roll:[80,110,140],at:{nose:-2.17,tail:2.49,roof:1.33,side:-.89},kit:8},
 2:{name:'Silvia S13',source:()=>need('../Bokovoy/silvia.js').pack(data('iris-data.js','irisPack')),sheets:9,doors:[-.1,.95],roll:[90,110,130],at:{nose:-2.23,tail:2.31,roof:1.2,side:-.84},kit:3,whole:[['3',1],['4',1]],cabin:true},
 3:{name:'ВАЗ-2107',source:()=>sedan(3),sheets:13,doors:[-.22,.68],roll:[80,95,110],at:{nose:-1.86,tail:2.26,roof:1.37,side:-.83},kit:8,till:-.21},
 4:{name:'Porsche 911',source:()=>{const p=data('porsche-data.js','porschePack');return{rows:p[0],bytes:bytes(p[2])}},sheets:11,doors:[-.3,.7],roll:[90,110,130],at:{nose:-2.2,tail:2.17,roof:1.24,side:-.9},kit:7},
 5:{name:'McLaren 720S',source:()=>D.packed(data720(),D.cars[5].panel),sheets:11,doors:[-.2,.9],roll:[130,145,160],at:{nose:-2.27,tail:2.26,roof:1.16,side:-.93},kit:0},
 6:{name:'Supra',source:()=>sedan(6),sheets:11,doors:[-.1,1],roll:[90,110,130],at:{nose:-2.19,tail:2.27,roof:1.25,side:-.9},kit:8}
},spoilt={},only=process.argv.slice(2).filter(a=>/^\d$/.test(a)).map(Number),picked=Object.keys(CARS).map(Number).filter(i=>!only.length||only.includes(i));
if(!only.length)ok('проверены все легковые, которые мнутся',String(Object.keys(D.cars).filter(i=>i<I.TRUCK))===String(Object.keys(CARS)),Object.values(CARS).map(o=>o.name).join(', '));
for(const i of picked){
 const {name,source,sheets,doors:[front,rear],roll:speeds,till=-.6,whole=[]}=CARS[i],{hw,hl,off}=I.bodies[i],{top:high}=C.SHELL[i],nose=off-hl;console.log('\nФорма кузова: '+name);
 const M=D.build(i,source()),R=M.f.R;
 const tree=(x,kmh)=>({p:[x,.5,nose],dir:[0,0,1],kind:'tree',r:.15,speed:kmh/3.6}),wall=kmh=>({p:[0,.5,nose],dir:[0,0,1],kind:'wall',r:3,speed:kmh/3.6}),door=(z,kmh)=>({p:[hw,.5,z],dir:[-1,0,0],kind:'tree',r:.15,speed:kmh/3.6}),roof=kmh=>({p:[.35,high-.04,.1],dir:[0,-1,0],kind:'ground',r:.45,speed:kmh/3.6});
 const list=(...hits)=>{const c=C.car(i);for(const h of hits)C.hit(c,h);return c},metal=l=>{const m=D.metal(M);D.finish(m.hit(l));return m},shape=(...hits)=>metal(list(...hits).hits);
 // Насколько сдвинулся металл: самое большое и среднее по кузову.
 const gap=(A,B)=>{let top=0,sum=0;for(let i=0;i<A.length;i+=3){const d=Math.hypot(A[i]-B[i],A[i+1]-B[i+1],A[i+2]-B[i+2]);top=Math.max(top,d);sum+=d}return{top,mean:sum/A.length*3}},same=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
 ok('кузов собран из листов',M.f.n>9000&&M.f.parts.length===sheets&&R.every(Number.isFinite),M.f.n+' точек, '+M.f.parts.length+' листов');
 for(const [id,rims] of whole){
  // Кусков считаем по общим рёбрам, дыры — по замкнутым краям: лишний край и есть дыра или разрыв.
  const p=M.f.parts.find(p=>p.name===id),up=new Map(),find=v=>{while(up.has(v)&&up.get(v)!==v)v=up.get(v);return v},E=new Map(),join=(a,b)=>{a=find(a);b=find(b);if(a!==b)up.set(a,b)};
  for(let t=p.from*3;t<(p.from+p.m)*3;t+=3)for(let e=0;e<3;e++){const a=M.f.tri[t+e],b=M.f.tri[t+(e+1)%3],k=Math.min(a,b)+'_'+Math.max(a,b);join(a,b);E.set(k,(E.get(k)||0)+1)}
  const bodies=new Set(Array.from({length:p.n},(_,v)=>find(p.base+v))).size;up.clear();const rim=[...E].filter(([,n])=>n===1).map(([k])=>k.split('_').map(Number));for(const [a,b] of rim)join(a,b);const edges=new Set(rim.map(([a])=>find(a))).size;
  ok('лист '+id+' — один кусок без дыр',bodies===1&&edges===rims&&[...E.values()].every(n=>n<3),'кусков '+bodies+', краёв '+edges)
 }
 const soft=[4,9,14.5].map(v=>shape(tree(0,v)));ok('до 15 км/ч только царапины',soft.every(m=>same(m.S.X,R)&&m.scar.some(a=>a.some(v=>v>.3))));
 const grow=[20,32,50,70].map(v=>gap(shape(tree(0,v)).S.X,R).top);ok('дальше вмятина растёт со ступенью',grow[0]>.005&&grow.every((v,i)=>!i||v>grow[i-1]+.02),grow.map(cm).join(' → ')+' см');
 {
  const kinds={'дерево в середину':tree(0,55),'дерево в угол':tree(.65,55),'дерево наискось':{...tree(.3,55),dir:[-.5,0,.866]},'стена':wall(55),'дерево в дверь':door(front,55),'дерево в борт за дверью':door(rear,55),'крыша':roof(35)},l=Object.entries(kinds).map(([n,h])=>[n,shape(h).S.X]);let near=9,who='';
  for(const [i,[a,A]] of l.entries())for(const [b,B] of l.slice(0,i)){const m=gap(A,B).top;if(m<near){near=m;who=a+' и '+b}}ok('место, угол и предмет дают разную форму',near>.12,'ближе всего '+who+': до '+cm(near)+' см');
  const deep=(X,ok)=>{let top=0;for(let i=0;i<X.length;i+=3){const d=Math.hypot(X[i]-R[i],X[i+1]-R[i+1],X[i+2]-R[i+2]);if(d>top&&!ok(R[i],R[i+1],R[i+2]))top=d}return top};
  ok('мнётся там, куда ударили',deep(l[0][1],(x,y,z)=>z<till)<.02&&deep(l[4][1],(x,y,z)=>x>0||y>high-.27)<.03&&deep(l[6][1],(x,y)=>y>.88)<.02)
 }
 const twice=[55,56].map(v=>shape(tree(0,v)).S.X);ok('почти такой же удар рисует другие складки',!same(...twice)&&gap(...twice).top>.01,'до '+cm(gap(...twice).top)+' см');
 const many=list(tree(0,45),door(front,40),{...tree(.6,8)},roof(30),tree(.1,50),wall(40)),one=metal(many.hits);
 {
  const again=metal(JSON.parse(JSON.stringify(many.hits))),steps=D.metal(M);for(const h of many.hits)D.finish(steps.hit([h]));const clean=metal(many.hits.filter(h=>h.depth));
  const look=(a,b)=>same(a.S.X,b.S.X)&&['P','N','wear','cave'].every(k=>a.K[k].every((v,q)=>same(v,b.K[k][q])));
  ok('один список — одна и та же форма',look(one,again)&&one.scar.every((v,q)=>same(v,again.scar[q])));ok('удары по одному и все сразу — одно и то же',look(one,steps));ok('царапины форму не меняют',same(one.S.X,clean.S.X));
  one.reset();ok('список опустел — кузов цел',same(one.S.X,R)&&one.K.P.every((v,q)=>same(v,M.base.P[q]))&&one.scar.every(a=>a.every(v=>!v)));
 }
 {
  const a=D.metal(M),b=D.metal(M);D.finish(a.hit(list(tree(0,60)).hits));const was=a.S.X.slice();ok('две одинаковые машины мнутся независимо',same(b.S.X,R)&&!same(a.S.X,R));D.finish(b.hit(list(door(front,60)).hits));ok('вторая первую не трогает',same(a.S.X,was)&&gap(a.S.X,b.S.X).top>.2)
 }
 // Углепластик: складок нет, есть осколки, а капсула салона со стёклами и крышей стоит. Сдвиг капсулы — по всему, что в ней нарисовано.
 const tub=C.SHELL[i].carbon,frame=hits=>{
  const m=metal(hits);let top=0,n=0;
  for(const b of [...M.small,...M.trim]){const t=m.tail(b.key,b,false);t.update(m.fields);for(let v=0;v<b.n;v++){const p=[0,1,2].map(e=>b.R[v*3+e]);if(!tub.cell.some(([c,half])=>p.every((x,e)=>Math.abs(x-c[e])<half[e]-.02)))continue;n++;top=Math.max(top,Math.hypot(...p.map((x,e)=>t.X[v*3+e]-x)))}}
  return{top,n}
 };
 if(tub){
  const blows={'крыша':[roof(38),roof(90)],'нос':[tree(.2,110),wall(110)],'дверь':[door(front,90),{...door(front,110),kind:'wall',r:.8}],'корма':[{p:[0,.5,off+hl],dir:[0,0,-1],kind:'wall',r:2,speed:30}]},l=Object.entries(blows).map(([n,h])=>[n,frame(list(...h).hits)]);
  ok('крыша, стойки и салон держат форму',l.every(([,r])=>r.n>3000&&r.top<.005),l.map(([n,r])=>n+' '+(r.top*1e3).toFixed(1)).join(', ')+' мм, точек '+l[0][1].n);
  const E=M.f.E,at=new Map();for(let v=0;v<R.length/3;v++){const k=[0,1,2].map(e=>Math.round(R[v*3+e]*2e4)).join();at.has(k)?at.get(k).push(v):at.set(k,[v])}const twins=[...at.values()].filter(l=>l.length>1);
  const r=Object.entries(blows).filter(([n])=>n!=='крыша').map(([name,h])=>{const {X}=shape(...h).S,far=(a,b)=>Math.hypot(X[a*3]-X[b*3],X[a*3+1]-X[b*3+1],X[a*3+2]-X[b*3+2]);let bent=0,dust=0;for(let e=0;e<E.n;e++){const l=far(E.id[e*2],E.id[e*2+1]);if(l<1e-6)dust++;else bent=Math.max(bent,Math.abs(l-E.len[e]))}return{name,bent,dust:dust/E.n,gaps:twins.filter(([a,b])=>far(a,b)>.005).length/twins.length}});
  ok('осколки не гнутся: ни одной складки',r.every(q=>q.bent<.001),r.map(q=>q.name+' '+(q.bent*1e3).toFixed(2)).join(', ')+' мм');
  ok('лист расходится по трещинам, часть крошится',r.every(q=>q.gaps>.03&&q.dust>.002&&q.dust<.25),r.map(q=>q.name+': разошлось '+(q.gaps*100).toFixed(0)+' %, раскрошилось '+(q.dust*100).toFixed(1)+' %').join('; '))
 }else{
  const X=shape(roof(38)).S.X;let low=0,door=0;for(let i=0;i<R.length;i+=3){if(R[i+1]>high-.12&&Math.abs(R[i]-.35)<.25&&Math.abs(R[i+2]-.1)<.3)low=Math.max(low,R[i+1]-X[i+1]);if(R[i+1]<.8)door=Math.max(door,Math.abs(R[i+1]-X[i+1]))}
  ok('крыша проседает, двери ниже стекла стоят',low>.12&&door<.02,cm(low)+' см');
 }
 {
  // Настоящий кувырок: машину несёт боком на снежный вал у дороги, дальше всё решает расчёт аварии.
  const DT=C.DT,val=x=>{const u=Math.max(0,Math.min(1,(Math.abs(x)-5.3)/2.8,(11.5-Math.abs(x))/3.4));return .3*u*u*(3-2*u)};
  const roll=kmh=>{
   const c=C.car(i),m=C.motion(),w=C.world({height:val}),V=kmh/3.6,b=1.4,a={x:3,z:0,yaw:b-.7,v:V*Math.cos(b),side:V*Math.sin(b),spin:0};let up=1,low=0;
   for(let t=0;t<8;t+=DT){C.move(c,m,a,DT,w);if(m.run)up=Math.min(up,m.pose.up);else for(const k of ['v','side','spin'])a[k]*=Math.exp(-DT*.35)}
   if(tub)return{up,low:frame(c.hits).top,hits:c.hits.length};
   const X=metal(c.hits).S.X;for(let i=0;i<R.length;i+=3)if(R[i+1]>high-.12)low=Math.max(low,R[i+1]-X[i+1]);return{up,low}
  },l=speeds.map(roll);
  if(tub)ok('после переворота крыша и стойки те же',l.every(r=>r.up<-.8&&r.hits>1&&r.low<.005),l.map(r=>(r.low*1e3).toFixed(1)).join(', ')+' мм, ударов '+l.map(r=>r.hits).join(', ')+' на '+speeds.join(', ')+' км/ч');
  else ok('после переворота крыша просела',l.every(r=>r.up<-.8&&r.low>.1&&r.low<.45),l.map(r=>cm(r.low)).join(', ')+' см на '+speeds.join(', ')+' км/ч')
 }
 {
  // Глубина у расчёта и у вида одна, счёт от металла: повторный удар мнёт дальше у обоих. Габарит в расчёте прямой, а кузов скруглён, отсюда допуск.
  // Железный бампер стоит впереди листов и касается препятствия первым, он тоже металл.
  const full=({X,beam})=>beam?Float32Array.from([...X,...beam]):X,F0=full({X:R,beam:M.beam?.R}),at=(X,p)=>{let s=9;for(let i=0;i<X.length;i+=3)if(Math.abs(X[i]-p[0])<.05&&Math.abs(X[i+1]-p[1])<.2)s=Math.min(s,X[i+2]-p[2]);return s},rows=[[tree(0,40)],[tree(0,60)],[wall(60)],[tree(0,45),tree(0,45)],[tree(0,45),wall(50)]].map(hits=>{const c=list(...hits),h=c.hits.at(-1),X=full(metal(c.hits).S);return[C.dented(c,h.p)[2]-h.p[2],at(X,h.p)-at(F0,h.p)]});
  ok('глубина у физики и у вида одна',rows.every(([a,b])=>Math.abs(a-b)<.07),rows.map(r=>r.map(cm).join('/')).join(', ')+' см');
  const c=list(tree(0,70)),X=full(metal(c.hits).S),h=c.hits[0],z=h.p[2]+h.depth-h.r;let in1=0;for(let i=0;i<X.length;i+=3)in1=Math.max(in1,h.r-Math.hypot(X[i]-h.p[0],X[i+2]-z));ok('внутри ствола металла не остаётся',in1<.02,cm(Math.max(0,in1))+' см')
 }
 {
  let seed=11,worst=0,far=0,n=0;const rnd=(a,b)=>a+(b-a)*((seed=seed*16807%2147483647)/2147483647),E=M.f.E,lim=[hw,.7,hl];
  for(let k=0;k<12;k++){const c=C.car(i);for(let j=0;j<9;j++){const side=Math.floor(rnd(0,5)),t=rnd(-1,1),kind=side===4?'ground':['tree','post','wall','car'][Math.floor(rnd(0,4))],a=rnd(-.5,.5),S=Math.sin(a),K=Math.cos(a);
    C.hit(c,{kind,r:kind==='tree'?.18:kind==='post'?.13:side===4?.45:rnd(.3,.9),speed:rnd(3,32),p:[[t*.8,.5,nose],[t*.8,.5,off+hl],[-hw,.5,t*2],[hw,.5,t*2],[t*.5,high-.04,t*.4]][side],dir:[[S,0,K],[S,0,-K],[K,0,S],[-K,0,S],[0,-1,0]][side]})}
   const {X}=metal(c.hits).S;n+=c.hits.length;for(let i=0;i<X.length;i++){if(!Number.isFinite(X[i]))worst=99;far=Math.max(far,Math.abs(X[i]-(i%3===1?.7:i%3===2?off:0))-lim[i%3===0?0:i%3===1?1:2])}
   for(let e=0;e<E.n;e++){const i=E.id[e*2]*3,j=E.id[e*2+1]*3;worst=Math.max(worst,Math.hypot(X[i]-X[j],X[i+1]-X[j+1],X[i+2]-X[j+2])-E.len[e])}}
  ok('случайные серии: лист не рвётся и не улетает',worst<.3&&far<.3,n+' ударов, ребро длиннее на '+cm(worst)+' см, за габарит '+cm(far)+' см')
 }
 // Сколько металла помято одним и тем же ударом: самое глубокое место, м, и доля точек, которые сдвинулись дальше 3 см.
 spoilt[i]=Object.fromEntries(Object.entries({'дерево в середину':tree(0,40),'дерево в угол':tree(hw*.7,40),'стена':wall(40),'дерево в дверь':door(front,35),'крыша':roof(30)}).map(([n,h])=>{const {X}=shape(h).S;let k=0;for(let q=0;q<X.length;q+=3)if(Math.hypot(X[q]-R[q],X[q+1]-R[q+1],X[q+2]-R[q+2])>.03)k++;return[n,[gap(X,R).top,k/X.length*3]]}))
}
if(spoilt[0]&&spoilt[3]){
 const l=Object.entries(spoilt[0]).map(([n,a])=>[n,a,spoilt[3][n]]);console.log('\nСлабый кузов');
 ok('ВАЗ от того же удара каждый раз помят глубже, а всего шире',l.every(([,a,b])=>b[0]>a[0]*1.2)&&l.reduce((s,[,,b])=>s+b[1],0)>l.reduce((s,[,a])=>s+a[1],0)*1.15,l.map(([n,a,b])=>n+' '+cm(a[0])+'→'+cm(b[0])+' см, '+cm(a[1])+'→'+cm(b[1])+' %').join('; '))
}
console.log('\nТот же удар по разным машинам');
{
 // Каждой точке одной машины находится такое же место на другой: кузов растянут до её длины и ширины. Сравнивается, куда ушёл металл.
 // Складки у каждого удара случайные, поэтому форма — среднее по восьми почти одинаковым ударам. Мерка — сама машина: две такие
 // четвёрки её собственных ударов тоже не совпадают, а чужая машина должна отличаться заметно больше. Выбранная машина сравнивается со всеми.
 const list=Object.keys(CARS).map(Number),models=Object.fromEntries(list.map(i=>[i,D.build(i,CARS[i].source())])),spots=Object.fromEntries(list.map(i=>{const {at}=CARS[i],[a,b]=C.SHELL[i].roof;return[i,{nose:at.nose,tail:at.tail,side:-at.side,roof:[.35,at.roof,a+(b-a)/4]}]}));
 const HITS={'дерево в середину на 55':(B,v=55)=>({p:[0,.5,B.nose],dir:[0,0,1],kind:'tree',r:.15,speed:v/3.6}),'дерево в угол на 55':(B,v=55)=>({p:[.62,.5,B.nose+.1],dir:[0,0,1],kind:'tree',r:.15,speed:v/3.6}),'стена спереди на 50':(B,v=50)=>({p:[0,.5,B.nose],dir:[0,0,1],kind:'wall',r:3,speed:v/3.6}),
  'дерево в борт на 45':(B,v=45)=>({p:[B.side,.5,0],dir:[-1,0,0],kind:'tree',r:.15,speed:v/3.6}),'дерево сзади на 55':(B,v=55)=>({p:[.1,.5,B.tail],dir:[0,0,-1],kind:'tree',r:.15,speed:v/3.6}),'крыша о снег на 35':(B,v=35)=>({p:B.roof,dir:[0,-1,0],kind:'snow',r:.45,speed:v/3.6})};
 const moved=(i,hits)=>{const M=models[i],out=new Float32Array(M.f.R.length);for(const h of hits){const c=C.car(i);C.hit(c,h);const m=D.metal(M);D.finish(m.hit(c.hits));for(let k=0;k<out.length;k++)out[k]+=(m.S.X[k]-M.f.R[k])/hits.length}return out};
 // Место точки в долях кузова и ближайшая к нему точка другой машины, по ячейкам 6 см.
 const pairs=(a,b)=>{const {n}=models[b].f,top=i=>models[i].f.R.reduce((m,y,k)=>k%3===1&&y>m?y:m,0),at=(i,t)=>v=>{const {nose,tail,side}=spots[i],R=models[i].f.R;return[R[v*3]/side*.89,R[v*3+1]/t*1.37,(R[v*3+2]-nose)/(tail-nose)*4.76]},A=at(a,top(a)),Q=at(b,top(b)),grid=new Map(),key=(x,y,z)=>Math.floor(x/.06)+','+Math.floor(y/.06)+','+Math.floor(z/.06);
  for(let v=0;v<n;v++){const k=key(...Q(v));grid.has(k)?grid.get(k).push(v):grid.set(k,[v])}const out=new Int32Array(models[a].f.n).fill(-1);
  for(let v=0;v<out.length;v++){const p=A(v);let best=.1;for(let x=-1;x<2;x++)for(let y=-1;y<2;y++)for(let z=-1;z<2;z++)for(const u of grid.get(key(p[0]+x*.06,p[1]+y*.06,p[2]+z*.06))||[]){const d=Math.hypot(...Q(u).map((q,e)=>q-p[e]));if(d<best){best=d;out[v]=u}}}return out};
 // Насколько разошёлся металл там, где он помят хоть у одной, в среднем и больше всего, м.
 const apart=(A,B,to)=>{let sum=0,n=0,top=0;for(let v=0;v<A.length/3;v++){const u=to?to[v]:v;if(u<0)continue;const a=A.subarray(v*3,v*3+3),b=B.subarray(u*3,u*3+3);if(Math.hypot(...a)<.03&&Math.hypot(...b)<.03)continue;const d=Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);sum+=d;n++;top=Math.max(top,d)}return{mean:n?sum/n:0,top}};
 const to={};for(const a of list)for(const b of list)if(a<b&&(picked.includes(a)||picked.includes(b)))to[a+'-'+b]=pairs(a,b);
 for(const [name,h] of Object.entries(HITS)){
  const v=+name.match(/\d+$/)[0],half=(i,n)=>moved(i,[0,2,4,6].map(k=>h(spots[i],v-1+(k+n)*.25))),two=Object.fromEntries(list.map(i=>[i,[half(i,0),half(i,1)]])),X=Object.fromEntries(list.map(i=>[i,two[i][0].map((q,k)=>(q+two[i][1][k])/2)])),self=Object.fromEntries(list.map(i=>[i,apart(...two[i]).mean]));
  const rows=Object.entries(to).map(([k,t])=>{const [a,b]=k.split('-');return{k:CARS[a].name+' и '+CARS[b].name,self:Math.max(self[a],self[b]),...apart(X[a],X[b],t)}});
  ok(name+': у каждой своя форма',rows.every(r=>r.mean>.015&&r.mean>r.self*1.5&&r.top>.08),rows.map(r=>r.k+' '+(r.mean*100).toFixed(1)+' (до '+cm(r.top)+')').join(', ')+' см, у самой себя до '+(Math.max(...rows.map(r=>r.self))*100).toFixed(1))
 }
}
if(!only.length||!only[0]){
console.log('\nКабина грузовика');
 // Форма из lorry.js, удары те же, что у легковых, по настоящим местам грузовика: перёд на −3,7 м, борт на 1,21 м, крыша кабины на 2,92 м.
 const M=D.build(8,need('../Bokovoy/lorry.js').pack()),R=M.f.R,hit=(kind,r,p,dir)=>kmh=>({kind,r,p,dir,speed:kmh/3.6});
 const tree=x=>hit('tree',.15,[x,1,-3.75],[0,0,1]),wall=hit('wall',3,[0,1.25,-3.75],[0,0,1]),side=hit('tree',.15,[-1.25,1,-2.4],[1,0,0]),roof=hit('ground',.45,[.35,3.3,-2.4],[0,-1,0]);
 const list=(...hits)=>{const c=C.car(8);for(const h of hits)C.hit(c,h);return c},metal=l=>{const m=D.metal(M);D.finish(m.hit(l));return m},shape=(...hits)=>metal(list(...hits).hits).S.X;
 const gap=(A,B,on=()=>true)=>{let top=0;for(let i=0;i<A.length;i+=3)if(on(R[i],R[i+1],R[i+2]))top=Math.max(top,Math.hypot(A[i]-B[i],A[i+1]-B[i+1],A[i+2]-B[i+2]));return top},same=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
 const lo=[9,9,9],hi=[-9,-9,-9];for(let i=0;i<R.length;i++){lo[i%3]=Math.min(lo[i%3],R[i]);hi[i%3]=Math.max(hi[i%3],R[i])}
 ok('кабина собрана из листов нужного размера',R.every(Number.isFinite)&&[[lo,[-1.21,.66,-3.7]],[hi,[1.21,2.92,-1.54]]].every(([a,b])=>a.every((v,i)=>Math.abs(v-b[i])<.06)),M.f.n+' точек, '+lo.map(v=>v.toFixed(2))+' … '+hi.map(v=>v.toFixed(2)));
 ok('до 15 км/ч только царапины',[5,14].every(v=>same(shape(tree(0)(v)),R)));
 const grow=[20,32,50,70].map(v=>gap(shape(tree(.9)(v)),R));ok('дальше вмятина растёт со ступенью',grow[0]>.005&&grow.every((v,i)=>!i||v>grow[i-1]+.02),grow.map(cm).join(' → ')+' см');
 const front=shape(tree(.9)(60)),left=shape(side(60)),top=shape(roof(40));
 ok('мнётся там, куда ударили',gap(front,R,(x,y,z)=>x<-.5)<.06&&gap(left,R,x=>x>.6)<.04&&gap(top,R,(x,y)=>y<1.9)<.03&&[front,left,top].every(X=>gap(X,R)>.12),[front,left,top].map(X=>cm(gap(X,R))).join(', ')+' см');
 {
  // Глубина у расчёта и у вида одна: иначе кабина остановится в воздухе или в стволе.
  const at=(X,p)=>{let s=9;for(let i=0;i<X.length;i+=3)if(Math.abs(X[i]-p[0])<.07&&Math.abs(X[i+1]-p[1])<.25)s=Math.min(s,X[i+2]-p[2]);return s},rows=[[tree(.9)(40)],[tree(.9)(60)],[tree(.9)(45),tree(.9)(45)],[wall(60)]].map(l=>{const c=list(...l),h={...c.hits.at(-1)};if(h.kind==='wall')h.p=[.85,1,-3.75];return[C.dented(c,h.p)[2]-h.p[2],at(metal(c.hits).S.X,h.p)-at(R,h.p)]});
  ok('глубина у физики и у вида одна',rows.every(([a,b])=>a>.1&&Math.abs(a-b)<.08),rows.map(r=>r.map(cm).join('/')).join(', ')+' см')
 }
 const many=list(tree(.9)(45),side(40),wall(50),roof(30)).hits,one=metal(many);ok('один список — одна и та же форма',same(one.S.X,metal(JSON.parse(JSON.stringify(many))).S.X));one.reset();ok('новый рейс — кабина цела',same(one.S.X,R));
 // Всё, что не листы кабины: бампер, решётка, стёкла, фары, зеркала, фургон, надписей здесь нет.
 const c=list(wall(60)),m=metal(c.hits),way=M.trim.map(b=>{const t=m.tail(b.key,b,false);t.update(m.fields);let d=0;for(let i=0;i<b.R.length;i++)d=Math.max(d,Math.abs(t.X[i]-b.R[i]));return[b.finish,d,t.X.every(Number.isFinite)]});
 ok('с кабиной уходят бампер, решётка, фары и стекло',way.every(w=>w[2])&&['bumper','grille','strip','clear','lens','glass'].every(k=>way.some(w=>w[0]===k&&w[1]>.1)),way.map(w=>w[0]+' '+cm(w[1])).join(', '));
 const back=list(hit('wall',3,[0,1.25,3.9],[0,0,-1])(60)),q=metal(back.hits),door=M.trim.find(b=>b.finish==='door'),t=q.tail(door.key,door,false);t.update(q.fields);ok('удар сзади мнёт ворота фургона, а кабина цела',gap(q.S.X,R)<.02&&t.X.some((v,i)=>Math.abs(v-door.R[i])>.05));
 const DT=C.DT,val=x=>{const u=Math.max(0,Math.min(1,(Math.abs(x)-5.3)/2.8,(11.5-Math.abs(x))/3.4));return .3*u*u*(3-2*u)},fall=[70,90].map(kmh=>{
  const c=C.car(8),m=C.motion(),w=C.world({height:val}),V=kmh/3.6,b=1.4,a={x:3,z:0,yaw:b-.7,v:V*Math.cos(b),side:V*Math.sin(b),spin:0};let up=1;for(let t=0;t<9;t+=DT){C.move(c,m,a,DT,w);if(m.run)up=Math.min(up,m.pose.up);else for(const k of ['v','side','spin'])a[k]*=Math.exp(-DT*.35)}
  return{up,d:gap(metal(c.hits).S.X,R)}});ok('лёг на бок — кабина помята, но не сплющена',fall.every(r=>r.up<.35&&r.d>.03&&r.d<.5),fall.map(r=>cm(r.d)+' см').join(', '));
 let seed=5,worst=0;const rnd=(a,b)=>a+(b-a)*((seed=seed*16807%2147483647)/2147483647),E=M.f.E;
 for(let k=0;k<8;k++){const c=C.car(8);for(let j=0;j<9;j++){const n=Math.floor(rnd(0,5)),t=rnd(-1,1),a=rnd(-.5,.5),S=Math.sin(a),K=Math.cos(a);C.hit(c,{kind:n===4?'ground':['tree','post','wall','car'][Math.floor(rnd(0,4))],r:n===4?.45:rnd(.13,.9),speed:rnd(3,30),p:[[t,1,-3.75],[t,1,3.9],[-1.25,1,t*3],[1.25,1,t*3],[t,3.3,t*3]][n],dir:[[S,0,K],[S,0,-K],[K,0,S],[-K,0,S],[0,-1,0]][n]})}
  const {X}=metal(c.hits).S;for(const v of X)if(!Number.isFinite(v)||Math.abs(v)>4.3)worst=99;for(let e=0;e<E.n;e++){const i=E.id[e*2]*3,j=E.id[e*2+1]*3;worst=Math.max(worst,Math.hypot(X[i]-X[j],X[i+1]-X[j+1],X[i+2]-X[j+2])-E.len[e])}}
 ok('случайные серии: лист не рвётся и не улетает',worst<.35,'ребро длиннее на '+cm(worst)+' см')
}
if(process.argv.includes('--shape')){console.log(bad?'\nНе прошло: '+bad:'\nВсё в порядке');process.exit(bad?1:0)}

// Настоящее дерево, к которому можно разогнаться с юга: вокруг и по дороге к нему ничего твёрдого, снег ровный.
const lonely=()=>{
 for(const t of new Set([...hardGrid.values()].flatMap(s=>[...s]))){
  if(t.kind!=='tree'||t.r<.12||t.r>.25)continue;let free=true;
  for(let d=-6;d<26&&free;d+=1.5)for(const s of [-2,0,2])if(Math.abs(terrain46(t.x+s,t.z+d))>.35||solidsNear(t.x+s,t.z+d,3).some(o=>o.id!==t.id))free=false;
  if(free)return{x:t.x,z:t.z}
 }
};
const tick=n=>new Promise(ok=>{const f=()=>n-->0?requestAnimationFrame(f):ok();f()}),ready=async()=>{const from=performance.now();while(!dents.ready(auto)&&performance.now()-from<60000)await new Promise(requestAnimationFrame);return performance.now()-from};
for(const i of picked){
const {name:title,at:spot,kit,cabin=false,whole=[],doors}=CARS[i];
console.log('\nУдар сразу после входа в игру: '+title);
// Шейдеры мятой машины собираются в фоне до двух секунд. Кадр удара не должен их ждать, даже если ударили раньше.
// Обе страницы получают один и тот же удар, но машина стоит по-разному: вся помятая копия должна совпасть до последнего знака.
const forms=[];
for(const [name,early] of [['едва кузов готов',false],['кузов ещё готовится',true]])await withGame({w:960,h:540},async game=>{
 await game.seat(i,{x:-300,z:-400,yaw:early?1:0,speed:0});if(early)await game.wait(3);else await game.run(ready,{limit:90});
 const r=await game.run(nose=>new Promise(done=>{
  const old=animate,c=carDamage(),from=performance.now();let slow=0,shown=0,n=0,first=0;
  // Насколько номер стоит впереди: он держится на бампере и должен уйти вместе с ним.
  const plate=()=>{let z=9;auto.body.traverse(m=>{if(m.userData.common&&m.name==='plateF'){const a=m.geometry.attributes.position.array;for(let i=2;i<a.length;i+=3)z=Math.min(z,a[i])}});return z};const seen=()=>{let v=false;auto.body.traverse(m=>{if(m.userData.common&&m.parent.visible)v=true});return v};
  carCrash.hit(c,{kind:'tree',r:.15,p:[0,.5,nose],dir:[0,0,1],speed:16,panel:-1});
  // Считаются только кадры, где копия уже на экране: до неё мир ещё подгружается сам.
  // Следующий кадр игра заказывает внутри old, поэтому после конца замера обёртку позовут ещё раз.
  let over=false;animate=now=>{if(over)return old(now);const t=performance.now();old(now);const ms=performance.now()-t;if(seen()){if(!shown){shown=t-from;first=plate()}slow=Math.max(slow,ms);n++}if(n>40||t-from>40000){over=true;animate=old;done({slow,shown,n,lag:Math.abs(first-plate())})}}
 }),spot.nose,{limit:60});
 ok(name+': кадр не ждёт шейдеры',r.n>40&&r.slow<100,'самый долгий '+r.slow.toFixed(0)+' мс, вмятина видна через '+(r.shown/1000).toFixed(1)+' с');
 if(early)ok('опоздавшая вмятина появляется сразу целиком',r.lag<.01,'номер отстал на '+cm(r.lag)+' см');
 forms.push(await game.run(()=>{const n=[],h=[];auto.body.traverse(m=>{if(!m.userData.common)return;const a=m.geometry.attributes.position.array;let v=a.length;for(const e of new Uint32Array(a.buffer,a.byteOffset,a.length))v=Math.imul(v,31)+e|0;n.push(m.name);h.push(v)});return{n,h}}))
});
{const [a,b]=forms,odd=a.n.filter((k,i)=>a.h[i]!==b.h[i]);ok('после перезагрузки тот же удар даёт ту же форму',a.h.length>60&&a.h.length===b.h.length&&!odd.length,a.h.length+' сеток'+(odd.length?', разошлись '+[...new Set(odd)].join(', '):''))}
await withGame({w:960,h:540},async game=>{
 // На странице: photo() снимает одну машину без мира вокруг, меняя только ракурс; copy() — мятая копия машины, null — пока видна обычная.
 await game.run(at=>{
  window.spot=at;
  window.photo=(o,at=[-2.6,1.7,-4.4])=>{
   const seen=scene.children.map(c=>c.visible),p=cam.position.clone(),q=cam.quaternion.clone(),c=document.createElement('canvas');for(const c of scene.children)if(!c.isLight)c.visible=c===o.root;
   o.root.updateMatrixWorld(true);cam.position.set(...at).applyMatrix4(o.root.matrixWorld);cam.lookAt(V(0,.6,0).applyMatrix4(o.root.matrixWorld));cam.updateMatrixWorld();ren.render(scene,cam);
   c.width=480;c.height=270;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(ren.domElement,0,0,480,270);scene.children.forEach((c,i)=>c.visible=seen[i]);cam.position.copy(p);cam.quaternion.copy(q);cam.updateMatrixWorld();return x.getImageData(0,0,480,270).data
  };
  // Доля точек, которые заметно отличаются, %.
  window.differ=(a,b)=>{let n=0;for(let i=0;i<a.length;i+=4)if(Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2])>60)n++;return n/a.length*400};
  window.copy=o=>{let g=null;o.body.traverse(m=>{if(m.userData.common&&m.parent.parent===o.body)g=m.parent});return g?.visible?g:null};
  // Точки листов. Вырезанные детали (part) берут их из тех же массивов, поэтому второй раз не считаются. Железный бампер мнётся первым, он тоже тут.
  window.skin=o=>{const out=[];o.body.traverse(m=>{if(m.userData.common&&!m.userData.part&&(m.name==='paint'||/beam$/.test(m.userData.key)))out.push(...m.geometry.attributes.position.array)});return out};
  window.blow=(c,h)=>carCrash.hit(c,{kind:'tree',r:.15,p:[0,.5,spot.nose],dir:[0,0,1],panel:-1,...h});
  window.whole=c=>carCrash.mend(c);
 },spot);
 await game.run('mskHour=()=>12');const tree=await game.run(lonely);

 console.log('\nДо первого удара: '+title);
 await game.seat(i,{x:tree.x+3,z:tree.z+14,yaw:0,speed:0});const wait=await game.run(ready,{limit:90});await game.wait(1.5);// На свободном компьютере 7 с. Запас — на соседние программы: подготовка берёт по нескольку миллисекунд кадра.
 ok('кузов готов заранее',wait<45000,(wait/1000).toFixed(1)+' с');
 ok('видна обычная машина',await game.run(()=>!copy(auto)));
 const views=[[-2.6,1.7,-4.4],[4.3,1.5,-1.6],[2.6,1.9,4.6]];
 const pair=await game.run(async(views,tick)=>{
  tick=eval(tick);const a=views.map(v=>photo(auto,v)),b=views.map(v=>photo(auto,v));carDamage().hits.push({p:[60,0,60],dir:[0,0,1],speed:1,kind:'wall',r:.5,seed:1,depth:0,from:0});await tick(4);
  const on=!!copy(auto),c=views.map(v=>photo(auto,v));whole(carDamage());await tick(3);return{on,noise:Math.max(...a.map((v,i)=>differ(v,b[i]))),diff:a.map((v,i)=>+differ(v,c[i]).toFixed(2)),back:!copy(auto)}
 },views,String(tick));
 ok('копия неотличима от обычной машины',pair.on&&pair.back&&Math.max(...pair.diff)<1.5,'отличаются '+pair.diff.join(', ')+' % точек');

 console.log('\nУдар на ходу: '+title);
 for(const kmh of [60,90]){
  await game.run(()=>{whole(carDamage());calm03()});await game.seat(i,{x:tree.x+.2,z:tree.z+30,yaw:0,speed:0});await game.run(ready,{limit:90});await game.wait(.6);
  const r=await game.run((x,z,v)=>new Promise(done=>{
   Object.assign(state,{x,z,v,side:0,spin:0});calm03();settle46();const c=carDamage(),log=[],gl=ren.getContext(),ask=gl.getProgramInfoLog;let at=-1,n=0,was=skin(auto),first=null,fresh=0;const old=animate;
   // Об ошибках сборки three.js спрашивает один раз, когда шейдер рисует впервые.
   gl.getProgramInfoLog=function(q){fresh++;return ask.call(this,q)};
   let over=false;animate=now=>{if(over)return old(now);const from=performance.now();old(now);const ms=performance.now()-from;log.push(ms);if(at<0&&!c.hits.length)fresh=0;if(at<0&&c.hits.length){at=log.length-1;if(copy(auto))first=log.length-1}else if(at>=0&&first===null&&copy(auto))first=log.length-1;
    if(at>=0&&++n>70){over=true;animate=old;gl.getProgramInfoLog=ask;const X=skin(auto);let top=0;for(let i=0;i<X.length;i+=3)top=Math.max(top,Math.hypot(X[i]-was[i],X[i+1]-was[i+1],X[i+2]-was[i+2]));done({slow:Math.max(...log.slice(at,at+30)),usual:[...log].sort((a,b)=>a-b)[log.length>>1],late:first-at,top,fresh,depth:c.hits[0].depth})}}
  }),tree.x+.2,tree.z+9,kmh/3.6);
  ok(kmh+' км/ч: кадр удара не дольше 50 мс',r.slow<50,r.slow.toFixed(0)+' мс, обычный '+r.usual.toFixed(0));ok(kmh+' км/ч: металл мнётся сразу и на свою глубину',r.late<=1&&r.top>r.depth*.8&&r.top<r.depth+.25,'через '+r.late+' кадр, '+cm(r.top)+' из '+cm(r.depth)+' см')
  ok(kmh+' км/ч: всё, что открылось, видеокарта уже рисовала',!r.fresh,'новых шейдеров '+r.fresh)
 }
 await game.press('KeyR');await game.wait(.4);ok('после R вмятина на месте',await game.run(()=>!!copy(auto)));

 console.log('\nТюнинг на помятой машине: '+title);
 const tuned=await game.run(async(ready,tick)=>{
  ready=eval(ready);tick=eval(tick);const c=carDamage();whole(c);calm03();Object.assign(cfg(),{color:'#1c5fb0',kit:true,wing:3,lower:4,rim:2,under:false});rebuild();await ready();await tick(2);const low=auto.sit.body;
  // Крышка мотора висит на своей оси, поэтому копия ищется по всему кузову.
  const parts=()=>{const n={};auto.body.traverse(m=>{if(!m.isMesh||!m.userData.common)return;if(['kitF','kitR','sillL','sillR','wing','plateF','plateR','fins'].includes(m.name))n[m.name]=1});return n};
  blow(c,{speed:16});blow(c,{speed:12,kind:'wall',r:.9,p:[.2,.5,spot.tail],dir:[0,0,-1]});await tick(60);const on=copy(auto),color=()=>{let v;copy(auto)?.traverse(m=>{if(m.name==='paint')v=m.material.color.getHexString()});return v},blue=color(),wheels=auto.wheels.every(w=>{let n=0;w.mount.traverseVisible(m=>{if(m.isMesh)n++});return n>0}),X=skin(auto).length,names=Object.keys(parts());
  const shape=skin(auto);let hidden=true;auto.body.traverseVisible(m=>{if(m.isMesh&&!m.userData.common){for(let p=m;p;p=p.parent)if(p===auto.driver||p===auto.bay||auto.alive?.includes(p)||auto.jacks?.includes(p))return;hidden=false}});
  cfg().color='#a01818';rebuild();await tick(1);const now=skin(auto),same=now.length===shape.length&&now.every((v,i)=>v===shape[i]);const shown=!!copy(auto),red=color();
  return{on:!!on,blue,red,names,wheels,low:auto.sit.body===low&&Math.abs(low-(save.index===2?.032:sedanFit[save.index]?.sit??.024)+.024)<1e-9,same,shown,hidden}
 },String(ready),String(tick),{limit:90});
 ok('обвес, спойлер и номера на месте',tuned.on&&tuned.names.length===kit,tuned.names.join(', '));ok('диски и низкая посадка те же',tuned.wheels&&tuned.low);ok('двойных деталей нет',tuned.hidden);
 ok('цвет тот же',tuned.blue==='1c5fb0',tuned.blue);ok('перекрасили — вмятина та же, цвет новый',tuned.shown&&tuned.same&&tuned.red==='a01818',tuned.red);

 console.log('\nКрыша, салон и вторая машина: '+title);
 const roof=await game.run(async(tick,cabin)=>{
  tick=eval(tick);const c=carDamage();whole(c);await tick(3);view=0;const was=man13.position.y;blow(c,{kind:'ground',r:.45,p:[.35,spot.roof,.1],dir:[0,-1,0],speed:9});await tick(40);const X=skin(auto);let hole=0;const head=man13.position.y;
  const bent=!!dents.duck(auto);
  // В настоящем салоне крыша просела бы ниже глаз: взгляд должен остаться под ней и над щитком. Щиток — до 0,87 м.
  let eye=null;if(cabin){view=1;await tick(20);const y=cam.position.y-auto.body.position.y,p=auto.seat,X=skin(auto);let top=9;for(let q=0;q<X.length;q+=3)if(Math.hypot(X[q]-p.x,X[q+2]-p.z)<.12&&X[q+1]>.8)top=Math.min(top,X[q+1]);eye={y,top,seen:auto.root.visible&&!!copy(auto)};view=0}
  whole(c);blow(c,{speed:17});await tick(40);view=1;await tick(3);if(cabin){const on=()=>auto.root.visible&&!!copy(auto),hood=on();whole(c);await tick(4);const old=auto.root.visible&&!copy(auto);view=0;return{bent,down:was-head,hood,old,eye}}
  const hood=cockpitBonnet.children.some(g=>g.visible&&g!==nose05&&g!==nose911);whole(c);await tick(4);const own=save.index===flatSix?nose911:nose05,old=own.visible&&!cockpitBonnet.children.some(g=>g.visible&&g!==own);view=0;return{bent,down:was-head,hood,old}
 },String(tick),cabin);
 // Капсула из углепластика не проседает, поэтому и пригибаться не от чего.
 if(C.SHELL[i].carbon)ok('крыша цела, водитель сидит как сидел',!roof.bent&&Math.abs(roof.down)<.01,cm(roof.down)+' см');
 else ok('под смятой крышей водитель пригибается',roof.bent&&roof.down>.03,cm(roof.down)+' см');ok('из-за руля виден мятый капот, после ремонта обычный',roof.hood&&roof.old);if(cabin)ok('взгляд из-за руля — под просевшей крышей и над щитком',roof.eye.seen&&roof.eye.y<roof.eye.top-.01&&roof.eye.y>.85,cm(roof.eye.y)+' см, крыша '+cm(roof.eye.top)+' см');
 if(whole.length){
  // Взгляд снаружи упирается в краску борта и в то, что на ней нарисовано. Салон, подкладка и пустота за ней — просвет.
  const gaps=await game.run(async(doors,tick)=>{
   tick=eval(tick);const c=carDamage(),ray=new T.Raycaster(),out=[],skip=new Set(['cabin','black','guts','inner','driver']);
   for(const [name,...l] of [['дерево в дверь',{p:[spot.side,.5,doors[0]],dir:[1,0,0],speed:15}],['дерево за дверью',{p:[spot.side,.5,doors[1]],dir:[1,0,0],speed:15}],['стена и дерево',{kind:'wall',r:3,p:[spot.side,.5,.2],dir:[1,0,0],speed:13},{p:[spot.side,.5,doors[0]],dir:[1,0,0],speed:15}],['в угол',{p:[-.65,.5,spot.nose+.05],speed:16}]]){
    whole(c);await tick(3);for(const h of l)blow(c,h);await tick(50);auto.root.updateMatrixWorld(true);const list=[];auto.root.traverseVisible(m=>{if(m.isMesh&&!m.material.transparent)list.push(m)});let n=0;const bad=[];
    for(let y=.3;y<.76;y+=.05)for(let z=-.7;z<=.72;z+=.06){ray.set(V(-2.5,y,z).applyMatrix4(auto.body.matrixWorld),V(1,0,0).transformDirection(auto.body.matrixWorld));const h=ray.intersectObjects(list,false)[0];n++;if(!h||skip.has(h.object.name))bad.push((h?h.object.name:'пусто')+' '+y.toFixed(2)+' '+z.toFixed(2))}
    out.push([name,n,bad])}
   whole(c);await tick(3);return out
  },doors,String(tick),{limit:90});
  for(const [name,n,bad] of gaps)ok('борт без просветов: '+name,!bad.length,(n-bad.length)+' взглядов из '+n+(bad.length?': '+bad.slice(0,4).join(', '):''))
 }
 const two=await game.run(async tick=>{
  tick=eval(tick);const b=car(save.index,{...cfg(),color:'#2a7a3c'}),d=carCrash.car(save.index),c=carDamage(),own=dents03;b.root.position.set(state.x-3,0,state.z);dents03=(...a)=>{dents.show(b,d);own(...a)};const from=performance.now();while(!dents.ready(b)&&performance.now()-from<30000)await tick(1);
  const a0=skin(auto),b0=skin(b),top=(p,q)=>{let t=0;for(let i=0;i<p.length;i++)t=Math.max(t,Math.abs(p[i]-q[i]));return t};
  blow(d,{speed:16,p:[spot.side,.5,-.2],dir:[1,0,0]});await tick(40);const b1=skin(b),first={own:top(skin(auto),a0),other:top(b1,b0),alone:!copy(auto)&&!!copy(b)};
  blow(c,{speed:17});await tick(40);const second={own:top(skin(auto),a0),other:top(skin(b),b1)};dents03=own;disposeCar(b);await tick(5);return{first,second,after:!!copy(auto)}
 },String(tick),{limit:90});
 ok('две одинаковые мнутся независимо',two.first.own===0&&two.first.other>.1&&two.first.alone&&two.second.own>.1&&two.second.other===0&&two.after,cm(two.first.other)+' и '+cm(two.second.own)+' см');

 // Грузовик проверяется один раз, в окне Mark II.
 if(!i){
 console.log('\nГрузовик');
 await game.run(()=>{whole(carDamage());calm03();view=0});await game.seat('truck',{x:tree.x+3,z:tree.z+14,yaw:0,speed:0});
 const lorry=await game.run(async()=>{const from=performance.now();while(!dents.ready(lorry10)&&performance.now()-from<60000)await new Promise(requestAnimationFrame);return performance.now()-from},{limit:90});ok('кабина готова заранее',lorry<45000,(lorry/1000).toFixed(1)+' с');await game.wait(1.5);
 const far=[[-4.2,2.6,-8.5],[6,2.4,-5],[-5.5,3.2,7.5]],same=await game.run(async(views,tick)=>{
  tick=eval(tick);const o=lorry10,a=views.map(v=>photo(o,v)),hidden=!copy(o);truckDamage.hits.push({p:[60,0,60],dir:[0,0,1],speed:1,kind:'wall',r:.5,seed:1,depth:0,from:0});await tick(4);const on=!!copy(o),c=views.map(v=>photo(o,v));whole(truckDamage);await tick(3);return{hidden,on,diff:a.map((v,i)=>+differ(v,c[i]).toFixed(2)),back:!copy(o)}
 },far,String(tick));
 ok('до удара копия неотличима от обычного грузовика',same.hidden&&same.on&&same.back&&Math.max(...same.diff)<1.5,'отличаются '+same.diff.join(', ')+' % точек');
 const ram=await game.run((x,z,v)=>new Promise(done=>{
  Object.assign(state,{x,z,yaw:0,v,side:0,spin:0});calm03();settle46();const c=carDamage(),log=[],gl=ren.getContext(),ask=gl.getProgramInfoLog,was=skin(lorry10),old=animate;let at=-1,n=0,first=null,fresh=0,over=false;gl.getProgramInfoLog=function(q){fresh++;return ask.call(this,q)};
  animate=now=>{if(over)return old(now);const from=performance.now();old(now);log.push(performance.now()-from);if(at<0&&!c.hits.length)fresh=0;if(at<0&&c.hits.length)at=log.length-1;if(at>=0&&first===null&&copy(lorry10))first=log.length-1;
   if(at>=0&&++n>70||log.length>400){over=true;animate=old;gl.getProgramInfoLog=ask;const X=skin(lorry10);let top=0;for(let i=0;i<X.length;i+=3)top=Math.max(top,Math.hypot(X[i]-was[i],X[i+1]-was[i+1],X[i+2]-was[i+2]));done({hit:at>=0,slow:at<0?0:Math.max(...log.slice(at,at+30)),usual:[...log].sort((a,b)=>a-b)[log.length>>1],late:first-at,top,fresh,depth:c.hits[0]?.depth,i:c.i})}}
 }),tree.x+.6,tree.z+15,60/3.6,{limit:60});
 ok('60 км/ч в дерево: кадр удара не дольше 50 мс',ram.hit&&ram.slow<50,ram.slow.toFixed(0)+' мс, обычный '+ram.usual.toFixed(0));ok('  кабина мнётся сразу и на свою глубину',ram.i===8&&ram.late<=1&&ram.top>ram.depth*.8&&ram.top<ram.depth+.3,'через '+ram.late+' кадр, '+cm(ram.top)+' из '+cm(ram.depth)+' см');ok('  новых шейдеров нет',!ram.fresh,ram.fresh);
 await game.press('KeyR');await game.wait(.5);ok('после R вмятина на месте',await game.run(()=>!!copy(lorry10)&&!moves.run));
 // Каждая деталь по шагам: целая, сорвана или разбита, отлетела.
 const parts=await game.run(async tick=>{
  tick=eval(tick);const out={},wall=v=>({kind:'wall',r:3,p:[0,1.25,-3.75],dir:[0,0,1],speed:v/3.6}),post=(x,v)=>({kind:'post',r:.15,p:[x,1.2,-3.75],dir:[0,0,1],speed:v/3.6});
  const hitting=async(name,...l)=>{whole(truckDamage);debris.clear();await tick(4);for(const h of l){for(const e of carCrash.hit(truckDamage,{panel:-1,...h}).events)torn07(lorry10,e);await tick(45)}const seen={};hull10.updateMatrixWorld(true);hull10.traverseVisible(m=>{if(!m.isMesh)return;const k=m.geometry.index,a=m.geometry.attributes.position;if(m.userData.common&&k)for(const i of k.array){const x=a.getX(i),S=x<0?'L':'R';seen[m.name+(['clear','bowl','mirror','lamp','glass'].includes(m.name)?S:m.name==='bumper'?a.getZ(i)<0?'F':'R':'')]=1}});
   out[name]={lost:[...truckDamage.lost].sort(),loose:Object.keys(carCrash.parts(truckDamage).loose),bits:debris.items.map(o=>o.part).sort(),seen,halo:lamps10.map(h=>h.visible?+h.material.opacity.toFixed(2):0),on:auto.lift>.5}};
  auto.headlights=true;await tick(90);await hitting('царапина',wall(10));await hitting('левая фара',post(-.98,35));await hitting('в стену',wall(75));await hitting('сзади',{kind:'wall',r:3,p:[0,1.2,3.9],dir:[0,0,-1],speed:18});await hitting('борт',{kind:'tree',r:.17,p:[-1.25,1,-2.4],dir:[1,0,0],speed:17});
  auto.headlights=false;return out
 },String(tick),{limit:90});
 {const a=parts['царапина'],b=parts['левая фара'],c=parts['в стену'],d=parts['сзади'],e=parts['борт'],has=(o,...l)=>l.every(k=>o.includes(k));
  ok('на 10 км/ч всё цело, обе фары светят',!a.lost.length&&a.halo.every(v=>v===.6)&&a.on);ok('столб в левую фару: она не светит, правая светит',has(b.lost,'lampL')&&!b.lost.includes('lampR')&&!b.seen.clearL&&b.seen.clearR&&b.seen.bowlL&&b.halo[0]===0&&b.halo[1]===.6,b.halo.join(' и '));
  ok('75 км/ч в стену: бампер, решётка и зеркала отлетели',has(c.lost,'bumperF','grille','mirrorL','mirrorR','lampL','lampR')&&['bumperF','grille','mirrorL','mirrorR'].every(k=>c.bits.includes(k))&&!c.seen.bumperF&&c.seen.bumperR&&!c.seen.grille&&!c.seen.mirrorL&&!c.seen.clearR,c.lost.join(', '));
  ok('сзади: фонари разбиты, задний бампер сорван',has(d.lost,'tailL','tailR')&&(d.loose.includes('bumperR')||d.lost.includes('bumperR'))&&!d.lost.includes('bumperF'),[...d.lost,...d.loose].join(', '));ok('дерево в борт: боковое стекло высыпалось, другое цело',has(e.lost,'glassL')&&!e.lost.includes('glassR')&&e.seen.glassR===1,e.lost.join(', '))}
 // Конец рейса: следующий грузовик цел и на экране.
 await game.run('end10(false)');await game.seat('truck',{x:tree.x+3,z:tree.z+14,yaw:0,speed:0});await game.wait(.5);ok('новый рейс — грузовик цел и на вид',await game.run(()=>!copy(lorry10)&&freight10.visible&&!truckDamage.hits.length));
 }
 ok('ошибок страницы нет',!game.errors.length,game.errors.slice(0,3).join(' | '))
})
}
console.log(bad?'\nНе прошло: '+bad:'\nВсё в порядке');process.exit(bad?1:0);

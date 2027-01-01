// Вмятины из Bokovoy/dents.js: форма кузова по списку ударов в Node и настоящая машина в скрытом окне.
// Запуск: node tools/check-dents.mjs — все готовые машины, около двух минут; с номером машины (4) — только она, около минуты.
// С ключом --shape — только форма, без окна. Новая машина — новая строка в CARS, правила у всех одни.
import {createRequire} from 'node:module';import fs from 'node:fs';import vm from 'node:vm';import {withGame} from './game.mjs';
const need=createRequire(import.meta.url),D=need('../Bokovoy/dents.js'),C=need('../Bokovoy/crash.js'),I=need('../Bokovoy/impact.js');let bad=0;
const ok=(name,pass,info='')=>{if(!pass)bad++;console.log((pass?'  да  ':'  НЕТ ')+name.padEnd(56)+(info?' '+info:''))},cm=v=>Math.round(v*100);

const data=(file,name)=>vm.runInNewContext(fs.readFileSync(new URL('../Bokovoy/'+file,import.meta.url),'utf8')+';'+name),bytes=s=>new Uint8Array(Buffer.from(s,'base64')).buffer,sedan=i=>{const p=data('sedans-data.js','sedanPacks')[i];return{rows:p.rows,bytes:bytes(p.data)}};
// Сетка McLaren лежит в самой игре, второй строкой.
const data720=()=>vm.runInNewContext(fs.readFileSync(new URL('../Bokovoy/game.js',import.meta.url),'utf8').split('\n').find(l=>l.startsWith('const mclarenPack='))+';mclarenPack');
// till — докуда от носа доходит вмятина от дерева на 55, если не до −0,6 м. sheets — сколько у кузова листов, roll — на каких скоростях боком на вал машина переворачивается, doors — середины дверей вдоль борта.
const CARS={
 0:{name:'Mark II',source:()=>sedan(0),sheets:14,doors:[-.3,.7],roll:[80,110,130],at:{nose:-2.25,tail:2.51,roof:1.33,side:-.89},kit:8},
 3:{name:'ВАЗ-2107',source:()=>sedan(3),sheets:13,doors:[-.22,.68],roll:[80,95,110],at:{nose:-1.86,tail:2.26,roof:1.37,side:-.83},kit:8,till:-.21},
 4:{name:'Porsche 911',source:()=>{const p=data('porsche-data.js','porschePack');return{rows:p[0],bytes:bytes(p[2])}},sheets:11,doors:[-.3,.7],roll:[90,110,130],at:{nose:-2.2,tail:2.17,roof:1.24,side:-.9},kit:7},
 5:{name:'McLaren 720S',source:()=>D.packed(data720(),D.cars[5].panel),sheets:11,doors:[-.2,.9],roll:[130,145,160],at:{nose:-2.27,tail:2.26,roof:1.16,side:-.93},kit:0}
},spoilt={},only=process.argv.slice(2).filter(a=>/^\d$/.test(a)).map(Number),picked=Object.keys(CARS).map(Number).filter(i=>!only.length||only.includes(i));
if(!only.length)ok('проверены все легковые, которые мнутся',String(Object.keys(D.cars).filter(i=>i<I.TRUCK))===String(Object.keys(CARS)),Object.values(CARS).map(o=>o.name).join(', '));
for(const i of picked){
 const {name,source,sheets,doors:[front,rear],roll:speeds,till=-.6}=CARS[i],{hw,hl,off}=I.bodies[i],{top:high}=C.SHELL[i],nose=off-hl;console.log('\nФорма кузова: '+name);
 const M=D.build(i,source()),R=M.f.R;
 const tree=(x,kmh)=>({p:[x,.5,nose],dir:[0,0,1],kind:'tree',r:.15,speed:kmh/3.6}),wall=kmh=>({p:[0,.5,nose],dir:[0,0,1],kind:'wall',r:3,speed:kmh/3.6}),door=(z,kmh)=>({p:[hw,.5,z],dir:[-1,0,0],kind:'tree',r:.15,speed:kmh/3.6}),roof=kmh=>({p:[.35,high-.04,.1],dir:[0,-1,0],kind:'ground',r:.45,speed:kmh/3.6});
 const list=(...hits)=>{const c=C.car(i);for(const h of hits)C.hit(c,h);return c},metal=l=>{const m=D.metal(M);D.finish(m.hit(l));return m},shape=(...hits)=>metal(list(...hits).hits);
 // Насколько сдвинулся металл: самое большое и среднее по кузову.
 const gap=(A,B)=>{let top=0,sum=0;for(let i=0;i<A.length;i+=3){const d=Math.hypot(A[i]-B[i],A[i+1]-B[i+1],A[i+2]-B[i+2]);top=Math.max(top,d);sum+=d}return{top,mean:sum/A.length*3}},same=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
 ok('кузов собран из листов',M.f.n>9000&&M.f.parts.length===sheets&&R.every(Number.isFinite),M.f.n+' точек, '+M.f.parts.length+' листов');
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
const {name:title,at:spot,kit}=CARS[i];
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
  const shape=skin(auto);let hidden=true;auto.body.traverseVisible(m=>{if(m.isMesh&&!m.userData.common){for(let p=m;p;p=p.parent)if(p===auto.driver||p===auto.bay||auto.jacks?.includes(p))return;hidden=false}});
  cfg().color='#a01818';rebuild();await tick(1);const now=skin(auto),same=now.length===shape.length&&now.every((v,i)=>v===shape[i]);const shown=!!copy(auto),red=color();
  return{on:!!on,blue,red,names,wheels,low:auto.sit.body===low&&Math.abs(low-(sedanFit[save.index]?.sit??.024)+.024)<1e-9,same,shown,hidden}
 },String(ready),String(tick),{limit:90});
 ok('обвес, спойлер и номера на месте',tuned.on&&tuned.names.length===kit,tuned.names.join(', '));ok('диски и низкая посадка те же',tuned.wheels&&tuned.low);ok('двойных деталей нет',tuned.hidden);
 ok('цвет тот же',tuned.blue==='1c5fb0',tuned.blue);ok('перекрасили — вмятина та же, цвет новый',tuned.shown&&tuned.same&&tuned.red==='a01818',tuned.red);

 console.log('\nКрыша, салон и вторая машина: '+title);
 const roof=await game.run(async tick=>{
  tick=eval(tick);const c=carDamage();whole(c);await tick(3);view=0;const was=man13.position.y;blow(c,{kind:'ground',r:.45,p:[.35,spot.roof,.1],dir:[0,-1,0],speed:9});await tick(40);const X=skin(auto);let hole=0;const head=man13.position.y;
  const bent=!!dents.duck(auto);whole(c);blow(c,{speed:17});await tick(40);view=1;await tick(3);const hood=cockpitBonnet.children.some(g=>g.visible&&g!==nose05&&g!==nose911);whole(c);await tick(4);const own=save.index===flatSix?nose911:nose05,old=own.visible&&!cockpitBonnet.children.some(g=>g.visible&&g!==own);view=0;return{bent,down:was-head,hood,old}
 },String(tick));
 // Капсула из углепластика не проседает, поэтому и пригибаться не от чего.
 if(C.SHELL[i].carbon)ok('крыша цела, водитель сидит как сидел',!roof.bent&&Math.abs(roof.down)<.01,cm(roof.down)+' см');
 else ok('под смятой крышей водитель пригибается',roof.bent&&roof.down>.03,cm(roof.down)+' см');ok('из-за руля виден мятый капот, после ремонта обычный',roof.hood&&roof.old);
 const two=await game.run(async tick=>{
  tick=eval(tick);const b=car(save.index,{...cfg(),color:'#2a7a3c'}),d=carCrash.car(save.index),c=carDamage(),own=dents03;b.root.position.set(state.x-3,0,state.z);dents03=(...a)=>{dents.show(b,d);own(...a)};const from=performance.now();while(!dents.ready(b)&&performance.now()-from<30000)await tick(1);
  const a0=skin(auto),b0=skin(b),top=(p,q)=>{let t=0;for(let i=0;i<p.length;i++)t=Math.max(t,Math.abs(p[i]-q[i]));return t};
  blow(d,{speed:16,p:[spot.side,.5,-.2],dir:[1,0,0]});await tick(40);const b1=skin(b),first={own:top(skin(auto),a0),other:top(b1,b0),alone:!copy(auto)&&!!copy(b)};
  blow(c,{speed:17});await tick(40);const second={own:top(skin(auto),a0),other:top(skin(b),b1)};dents03=own;disposeCar(b);await tick(5);return{first,second,after:!!copy(auto)}
 },String(tick),{limit:90});
 ok('две одинаковые мнутся независимо',two.first.own===0&&two.first.other>.1&&two.first.alone&&two.second.own>.1&&two.second.other===0&&two.after,cm(two.first.other)+' и '+cm(two.second.own)+' см');
 ok('ошибок страницы нет',!game.errors.length,game.errors.slice(0,3).join(' | '))
})
}
console.log(bad?'\nНе прошло: '+bad:'\nВсё в порядке');process.exit(bad?1:0);

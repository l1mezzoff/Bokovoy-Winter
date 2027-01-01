// Проверка сцены аварии без браузера: node tools/check-shot.mjs. Занимает меньше минуты.
// Машина бьётся через тот же расчёт, что и в игре, а сцена считает время и ракурс. Смотрим на то, что заметит игрок:
// сколько длится сцена, когда возвращается руль, что закрывает машину. Сцена в настоящей игре: node tools/check-scene.mjs.
import {createRequire} from 'node:module';
const load=createRequire(import.meta.url),C=load('../Bokovoy/crash.js'),I=load('../Bokovoy/impact.js'),S=load('../Bokovoy/scene.js');
const NAMES=['Mark II','Chaser','Silvia S13','ВАЗ-2107','Porsche 911','McLaren 720S','Supra Mk4','Maserati MC20'],DT=1/120;
// Ракурс ищется по кусочку за кадр, пока не вышло время. Чтобы проверка не зависела от занятости компьютера, часы свои:
// за каждый взгляд на них проходит lag мс. 0 — быстрый компьютер, .5 — медленный: поиск не успевает к смене камеры.
const clock=performance.now.bind(performance);let lag=0,ticks=0;performance.now=()=>ticks+=lag;
let bad=0;const ok=(name,good,text='')=>{if(!good)bad++;console.log((good?'  да  ':'  НЕТ ')+name.padEnd(58)+text)};

// Обочина лесной дороги с валом справа, профиль из shoulder46() в game.js.
const VAL=x=>{if(x<5.3)return 0;if(x>15)return-.106;const u=Math.min(1,(x-5.3)/2.8)*Math.max(0,Math.min(1,(14-x)/5.9));return u*u*(3-2*u)*.3-.106*Math.max(0,Math.min(1,(x-12)/3))};
const trunk=(id,x,z,o={})=>({id,kind:'tree',top:15,r:.15,x,z,...o}),house=(id,x,z,hw,hl,o={})=>({id,kind:'wall',top:3.2,x,z,hw,hl,yaw:0,...o});
const around=list=>(x,z,R)=>list.filter(o=>Math.hypot(o.x-x,o.z-z)<R+(o.r||Math.hypot(o.hw,o.hl)));

// Одна авария от разгона до конца сцены, кадр за кадром, как в игре. a — откуда и как едет, solids — твёрдое рядом.
// alone(t) — один ли игрок, press — на какой секунде сцены нажата клавиша, off — «Сцена аварии» выключена, blow(q) — вмешаться в кадр.
function film(i,a,{solids=[],height=()=>0,fps=60,alone=()=>true,press=[],off=false,sec=9,trees,blow}={}){
 let hit=null;const c=C.car(i),m=C.motion(),down=new Map(),near=(x,z,R)=>around(solids)(x,z,R).filter(o=>!down.has(o.id)),rivals=[],w=C.world({height,solids:near,rivals:()=>rivals}),s=S.make({solids:near,ground:height,trees});
 a={yaw:0,v:0,side:0,spin:0,...a};const log=[],zones=()=>JSON.stringify(c.zones);let from=-1,clock=0;
 const step=dt=>{
  // Без записи машина на колёсах сама тормозит: руль и мотор здесь не нужны.
  if(!m.run){const k=Math.exp(-dt*.35);a.v*=k;a.side*=k}
  clock+=dt;const was=m.stage,r=C.move(c,m,a,dt,w);for(const h of r.hits){if(h.broke)down.set(h.id,clock);if(!hit||h.speed>hit.speed)hit=h}if(m.stage!==was&&!off){if(m.stage==='crash')s.begin(m.run,{eye:[a.x+7*Math.sin(a.yaw),2.1,a.z+7*Math.cos(a.yaw)],sun:.9});else if(!m.stage)s.end()}
  return r
 };
 for(let f=0,t=0;t<sec;f++,t+=1/fps){
  const p=press[0]!==undefined&&s.on&&s.real>=press[0],took=p&&(press.shift(),s.skip());
  if(took&&alone(t)){const before=m.run?m.run.tau:0;while(m.run&&!m.lying&&m.run.tau<m.run.n*DT)step(DT)}
  const live=s.step(1/fps,alone(t)),n=Math.max(1,Math.ceil(live*120-1e-6));for(let k=0;k<n;k++)step(live/n);
  if(from<0&&m.stage==='crash')from=t;
  const q={t:from<0?-1:t-from,live,on:s.on,rate:s.rate,run:!!m.run,stage:m.stage,x:a.x,z:a.z,v:Math.hypot(a.v,a.side),took,clock,press:p,view:s.view(1/fps,t),pose:m.run?structuredClone(m.pose):null,zones:zones(),tau:m.run?m.run.tau:-1};
  log.push(q);blow?.(q,{rivals,a,m,s});
  if(from>=0&&t-from>1&&!m.run&&!s.on||m.lying&&!s.on)break
 }
 const seen=log.filter(q=>q.on);return{log,seen,long:seen.length/fps,slow:Math.min(1,...seen.map(q=>q.rate)),end:log.at(-1),hit,down,c,m,a,s}
}
const TREE=[trunk(1,0,-8)],into=(kmh,o={})=>({x:0,z:4,v:kmh/3.6,...o});
// Боком на вал: машину несёт по дороге к лесу и кладёт.
const roll=(kmh=110)=>{const V=kmh/3.6,b=1.4;return[{x:3,z:0,yaw:-.7+b,v:V*Math.cos(b),side:V*Math.sin(b)},{height:VAL}]};

console.log('Время');
for(let i=0;i<NAMES.length;i++){
 const {long,slow,log,end}=film(i,into(90),{solids:TREE}),back=log.find(q=>q.t>0&&!q.run);
 ok(NAMES[i]+', в дерево на 90: сцена 2–2,5 с',long>=2&&long<=2.55&&slow<.4&&end.v<1,long.toFixed(2)+' с, самое медленное время ×'+slow.toFixed(2));
 ok('  руль возвращается вместе с концом сцены',back&&Math.abs(back.t-long)<.06,back?.t.toFixed(2)+' с')
}
{
 // Перевороты разной силы: сцена начинается, когда уже ясно, что машина ляжет.
 const list=[0,3,5].flatMap(i=>[95,110,125].map(kmh=>[i,film(i,...roll(kmh))])),lay=list.filter(([,q])=>q.seen.length);
 ok('переворот: 2,6–4 с',lay.length>=7&&lay.every(([,q])=>q.long>=2.58&&q.long<=4.03),lay.map(([,q])=>q.long.toFixed(1)).join(' '));
 ok('  если за 4 с она не замерла, то хотя бы почти доехала',lay.every(([,q])=>q.seen.at(-1).v<2||q.long>3.9&&q.seen.at(-1).v<7),lay.map(([,q])=>(q.seen.at(-1).v*3.6).toFixed(0)).join(' ')+' км/ч');
 ok('  замедлен миг, когда ложится',lay.filter(([,q])=>q.seen.some(p=>p.rate<.6&&p.pose&&p.pose.up<.75)).length>=lay.length-1);
 ok('  лежит и ждёт R',lay.filter(([,q])=>q.end.stage==='lying').length>=5,lay.map(([,q])=>q.end.stage||'на колёсах').join(', '))
}
{
 const slowly=film(0,into(90),{solids:TREE}),{long,slow,seen,end}=film(0,into(90),{solids:TREE,alone:()=>false});
 ok('с друзьями время обычное, длина та же',slow===1&&long>=2&&long<=2.52&&Math.abs(seen.reduce((a,q)=>a+q.live,0)-long)<.03,long.toFixed(2)+' с');
 ok('  и машина кончает там же и такой же',Math.hypot(end.x-slowly.end.x,end.z-slowly.end.z)<.15&&end.zones===slowly.end.zones,Math.hypot(end.x-slowly.end.x,end.z-slowly.end.z).toFixed(2)+' м');
 // Кадры разной длины, как в жизни. Звук и обломки сравнивают скорость времени с единицей, поэтому она ровно 1.
 const odd=[23.7,31.3,47,59.94,75,100,144].flatMap(fps=>film(0,into(90),{solids:TREE,fps,alone:()=>false}).log);ok('  скорость времени с друзьями — ровно 1',odd.every(q=>q.rate===1),odd.filter(q=>q.rate!==1).length+' кадров из '+odd.length+' не ровно 1');
 const joined=film(0,into(90),{solids:TREE,alone:t=>t<.75});
 ok('друг вошёл посреди замедления: время сразу обычное',joined.seen.some(q=>q.rate<.5)&&joined.seen.at(-1).rate===1&&joined.log.every(q=>q.t<.75||q.rate===1||q.t<0||q.rate<=1)&&joined.long<=2.52)
}
{
 // Без сцены: та же авария, то же место, те же повреждения.
 const rows=[[0,into(90),{solids:TREE}],[4,into(70,{x:.6}),{solids:TREE}],[3,...roll(110)]].map(([i,a,w])=>[film(i,a,w),film(i,a,{...w,off:true})]);
 ok('без сцены время обычное, удар и повреждения те же',rows.every(([a,b])=>!b.seen.length&&b.log.every(q=>Math.abs(q.live-1/60)<1e-9)&&a.end.zones===b.end.zones&&a.end.stage===b.end.stage),rows.map(([a,b])=>Math.hypot(a.end.x-b.end.x,a.end.z-b.end.z).toFixed(1)+' м').join(', ')+' между местами')
}
{
 // Компьютер то быстрый, то медленный.
 const at=[24,60,144].map(fps=>film(0,into(90),{solids:TREE,fps}));
 ok('длина не зависит от частоты кадров',at.every(q=>q.long>=1.98&&q.long<=2.54),at.map(q=>q.long.toFixed(2)).join(' '))
}

console.log('\nПропуск');
{
 const early=film(0,into(90),{solids:TREE,press:[.3]}),full=film(0,into(90),{solids:TREE}),p=film(0,into(90),{solids:TREE,press:[1.02]});
 ok('в первую секунду не пропускается',!early.log.some(q=>q.took)&&Math.abs(early.long-full.long)<.03,early.long.toFixed(2)+' с');
 ok('после первой секунды сцена кончается сразу',p.long<1.1&&p.log.some(q=>q.took),p.long.toFixed(2)+' с');
 ok('  машина стоит там же и с теми же повреждениями',Math.hypot(p.end.x-full.end.x,p.end.z-full.end.z)<.05&&p.end.zones===full.end.zones&&!p.end.run,Math.hypot(p.end.x-full.end.x,p.end.z-full.end.z).toFixed(2)+' м');
 const [a,w]=roll(110),r=film(0,a,{...w,press:[1.05]}),rf=film(0,a,w);
 ok('  переворот: сразу видно, чем кончилось',r.long<1.15&&r.end.stage==='lying'&&r.end.zones===rf.end.zones&&Math.hypot(r.end.x-rf.end.x,r.end.z-rf.end.z)<.3);
 const f=film(0,a,{...w,press:[1.05],alone:()=>false}),jump=Math.max(...f.log.map((q,k)=>k?Math.hypot(q.x-f.log[k-1].x,q.z-f.log[k-1].z):0));
 ok('  с друзьями камера сразу обычная, а машина докатывается без скачка',f.long<1.15&&jump<.7&&f.end.stage===rf.end.stage,'до '+jump.toFixed(2)+' м за кадр')
}

console.log('\nРакурс');
// Луч из камеры в точку машины, мелкими шагами: дошёл ли он мимо стволов, стен и снега. Своя проверка, код сцены в ней не участвует.
const mat=([x,y,z,w])=>[1-2*(y*y+z*z),2*(x*y-w*z),2*(x*z+w*y),2*(x*y+w*z),1-2*(x*x+z*z),2*(y*z-w*x),2*(x*z-w*y),2*(y*z+w*x),1-2*(x*x+y*y)];
const place=(pose,p)=>{const m=mat(pose.q);return[pose.x+m[0]*p[0]+m[1]*p[1]+m[2]*p[2],pose.y+m[3]*p[0]+m[4]*p[1]+m[5]*p[2],pose.z+m[6]*p[0]+m[7]*p[1]+m[8]*p[2]]};
const inside=(o,x,y,z,more=0)=>{if(y>o.top)return false;const X=x-o.x,Z=z-o.z;if(o.r)return Math.hypot(X,Z)<o.r+more;const S=Math.sin(o.yaw||0),K=Math.cos(o.yaw||0);return Math.abs(X*K-Z*S)<o.hw+more&&Math.abs(X*S+Z*K)<o.hl+more};
const free=(a,b,list,height)=>{
 const X=b[0]-a[0],Z=b[2]-a[2],L=X*X+Z*Z,l=Math.hypot(L**.5,b[1]-a[1]),n=Math.ceil(l/.04),near=list.filter(o=>{const u=Math.max(0,Math.min(1,((o.x-a[0])*X+(o.z-a[2])*Z)/L));return Math.hypot(a[0]+X*u-o.x,a[2]+Z*u-o.z)<(o.r||Math.hypot(o.hw,o.hl))+.1});
 for(let k=0;k<n*(1-.12/l);k++){const u=k/n,x=a[0]+X*u,y=a[1]+(b[1]-a[1])*u,z=a[2]+Z*u;if(y<height(x,z)||near.some(o=>inside(o,x,y,z)))return false}return true
};
// Что видно за всю сцену: доля точек кузова, доля кадров, где видно место удара, не залезла ли камера в предмет или в снег.
// Сбитое мешает, пока стоит и падает, — полсекунды после удара. cut — сколько времени закрыто больше половины кузова,
// stands — то же, если считать только то, что ещё стоит: сквозь забор, который машина проламывает, её на миг не видно и так.
function judge(q,all,height=()=>0){
 // Место удара видно, если оно повёрнуто к камере и до него доходит луч. Точка чуть снаружи кузова, сбоку от ствола.
 const hurt=q.hit&&[-.45,.45].map(k=>q.hit.p.map((v,i)=>v-q.hit.dir[i]*.1+(i===0?k*q.hit.dir[2]:i===2?-k*q.hit.dir[0]:0)));let wound=0;
 const o=C.SHELL[q.c.i],pts=o.at.flatMap(([x,y,z])=>x?[[x,y,z],[-x,y,z]]:[[x,y,z]]),shots=q.seen.filter(f=>f.view),hit=q.log.flatMap(()=>[]);let least=1,sum=0,close=99,far=0,buried=0,cut=0,stands=0;
 for(const f of shots){
  const list=all.filter(o=>!(f.clock>q.down.get(o.id)+.5)),{eye}=f.view,pose=f.pose||{x:f.x,y:0,z:f.z,q:[0,0,0,1]};let n=0;for(const p of pts)if(free(eye,place(pose,p),list,height))n++;
  if(hurt?.some(p=>{const e=place(pose,p),m=mat(pose.q),n=q.hit.dir,N=[0,3,6].map(k=>-(m[k]*n[0]+m[k+1]*n[1]+m[k+2]*n[2]));return N.reduce((a,v,k)=>a+v*(eye[k]-e[k]),0)>-.3&&free(eye,e,list,height)}))wound+=1/shots.length;
  const d=Math.hypot(eye[0]-pose.x,eye[2]-pose.z);n/=pts.length;least=Math.min(least,n);sum+=n/shots.length;close=Math.min(close,d);far=Math.max(far,d);
  if(eye[1]<height(eye[0],eye[2])+.3||list.some(o=>inside(o,...eye,.3)))buried++;if(n<.5){cut++;const up=list.filter(o=>!(f.clock>q.down.get(o.id)));if(up.length===list.length||pts.filter(p=>free(eye,place(pose,p),up,height)).length<pts.length/2)stands++}
 }
 return{wound,cut:cut/shots.length,stands:stands/shots.length,shots:shots.length,least,mean:sum,close,far,buried,from:q.seen.findIndex(f=>f.view)/60}
}
// Какая доля точек кузова помещается в кадр 16:9, в среднем за сцену. Машине нужен воздух: край кадра, последние 18 %, не в счёт.
function framed(q){
 const pts=C.SHELL[q.c.i].at.flatMap(([x,y,z])=>x?[[x,y,z],[-x,y,z]]:[[x,y,z]]),shots=q.seen.filter(f=>f.view),unit=v=>v.map(x=>x/Math.hypot(...v)),dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];let sum=0;
 for(const f of shots){const {eye,at,fov}=f.view,pose=f.pose||{x:f.x,y:0,z:f.z,q:[0,0,0,1]},d=unit(at.map((v,k)=>v-eye[k])),r=unit([-d[2],0,d[0]]),u=[r[1]*d[2]-r[2]*d[1],r[2]*d[0]-r[0]*d[2],r[0]*d[1]-r[1]*d[0]],t=Math.tan(fov*Math.PI/360)*.82;
  for(const p of pts){const e=place(pose,p).map((v,k)=>v-eye[k]),w=dot(e,d);if(w>0&&Math.abs(dot(e,u))<w*t&&Math.abs(dot(e,r))<w*t*16/9)sum+=1/pts.length/shots.length}}
 return sum
}
const pct=v=>Math.round(v*100),says=j=>'видно '+pct(j.mean)+' % кузова, хуже всего '+pct(j.least)+' %';
const clearShot=(name,q,list,height,mean=.75)=>{const j=judge(q,list,height);ok(name,q.seen.length&&j.shots>q.seen.length*.6&&j.mean>=mean&&j.cut<=.04&&!j.buried&&j.close>2.6&&j.far<13,q.seen.length?says(j)+', '+j.close.toFixed(1)+'–'+j.far.toFixed(1)+' м':'сцены нет');return j};
for(const [name,ms] of [['быстрый компьютер',0],['медленный компьютер',.5]]){
lag=ms;console.log(' '+name);
{
 const j=clearShot('одно дерево',film(0,into(90),{solids:TREE}),TREE);ok('  место удара видно почти всё время',j.wound>.85,pct(j.wound)+' %');ok('камера меняется через треть секунды',j.from>=.28&&j.from<=(lag?.7:.45),j.from.toFixed(2)+' с')
}
{
 const car=framed(film(0,into(90),{solids:TREE}));ok('легковая помещается в кадр',car>.95,pct(car)+' %');
 // Грузовик длиннее и вдвое выше легковой: камера отходит дальше, но место удара и кузов видно не хуже.
 const far=(name,q,list,height)=>{const j=judge(q,list,height),fov=Math.max(...q.seen.filter(f=>f.view).map(f=>f.view.fov));ok(name,q.seen.length&&j.shots>q.seen.length*.6&&j.mean>=.7&&j.cut<=.04&&!j.buried&&j.close>5&&j.far<21&&fov<=62&&framed(q)>.95,q.seen.length?says(j)+', в кадре '+pct(framed(q))+' %, '+j.close.toFixed(1)+'–'+j.far.toFixed(1)+' м':'сцены нет');return j};
 const q=film(I.TRUCK,into(80),{solids:TREE}),j=far('грузовик в дерево',q,TREE);ok('  место удара видно почти всё время, сцена 2–2,5 с',j.wound>.85&&q.long>=2&&q.long<=2.55,pct(j.wound)+' %, '+q.long.toFixed(2)+' с');
 const r=film(I.TRUCK,...roll(70));far('грузовик ложится на валу',r,[],VAL);ok('  сцена 2,6–4 с, потом лежит и ждёт R',r.long>=2.58&&r.long<=4.03&&r.end.stage==='lying',r.long.toFixed(2)+' с, '+(r.end.stage||'на колёсах'))
}
{
 // Посаженное вплотную: второй ствол, дом сразу за деревом, забор и фонарь рядом.
 const post=(id,x,z)=>({id,kind:'post',top:7.6,r:.11,x,z}),two=[...TREE,trunk(2,.55,-8.2),trunk(3,-1.6,-7.4)];clearShot('ещё два ствола вплотную',film(0,into(90),{solids:two}),two);
 const yard=[...TREE,house(2,0,-12,8,3.2),house(3,4.6,-4,.08,5,{top:2}),post(4,-2.2,-6.5),post(5,-2.6,-1)];clearShot('дерево у дома, рядом забор и столбы',film(0,into(90),{solids:yard}),yard);
 const wall=[house(1,0,-12,9,4.2)];clearShot('в стену дома',film(1,into(80),{solids:wall}),wall);
 const lane=[house(1,-7.4,-8,4.5,14),house(2,7.4,-8,4.5,14),...TREE];clearShot('в проезде между домами',film(0,into(90),{solids:lane}),lane);
 const tight=[house(1,-6.2,-8,4,14,{top:6}),house(2,6.2,-8,4,14,{top:6}),house(3,0,-9.5,3,1.2,{top:6})];clearShot('в тупике между высокими стенами',film(0,into(75),{solids:tight}),tight,undefined,.7);
 const corner=[...TREE,trunk(2,.9,-5.2),trunk(3,2.9,-6),trunk(4,-3,-9)];clearShot('углом в дерево',film(0,into(72,{x:.62}),{solids:corner}),corner);
}
{
 // Лес у дороги: стволы через два-четыре метра, каждый раз по-другому.
 let seed=11;const rnd=()=>(seed=seed*16807%2147483647)/2147483647,rows=[];
 for(let k=0;k<24;k++){
  const wood=[...TREE];for(let i=0,n=2;i<400&&n<90;i++){const x=(rnd()-.5)*44,z=-34+rnd()*44;if((Math.abs(x)>2||z<-9.2)&&wood.every(o=>Math.hypot(o.x-x,o.z-z)>1.9))wood.push(trunk(n++,x,z,{r:.1+rnd()*.1}))}
  const q=film(k%NAMES.length,into(65+k*1.5,{x:(rnd()-.5)*1.2}),{solids:wood});if(q.seen.length)rows.push(judge(q,wood))
 }
 const m=k=>rows.map(q=>q[k]).sort((a,b)=>a-b);ok('в густом лесу, '+rows.length+' аварий: ствол не закрывает машину',rows.length>=15&&rows.every(q=>q.mean>.75&&q.cut<=.04&&!q.buried),'у худших видно '+m('mean').slice(0,4).map(pct).join(', ')+' % кузова, хуже всего '+m('least').slice(0,4).map(pct).join(', ')+' %')
 ok('  и место удара видно',rows.filter(q=>q.wound>.6).length>=rows.length*.8,rows.map(q=>pct(q.wound)).join(' ')+' % времени');
}
{
 // Переворот через вал в лес.
 let seed=5;const rnd=()=>(seed=seed*16807%2147483647)/2147483647,rows=[];
 for(let k=0;k<8;k++){
  const wood=[];for(let i=0,n=2;i<400&&n<120;i++){const x=11+rnd()*24,z=-50+rnd()*64;if(wood.every(o=>Math.hypot(o.x-x,o.z-z)>2.1))wood.push(trunk(n++,x,z,{r:.1+rnd()*.1}))}
  const [a,w]=roll(95+k*4),q=film(k%NAMES.length,a,{...w,solids:wood});if(q.seen.length)rows.push(judge(q,wood,VAL))
 }
 // Быстрая машина может на миг пройти за стволом: это не страшно.
 ok('переворот через вал в лес',rows.length>=5&&rows.every(q=>q.mean>.8&&q.cut<=.04&&!q.buried&&q.close>3),rows.length+' сцен, видно '+rows.map(q=>pct(q.mean)).join(' ')+' % кузова, меньше половины — '+rows.map(q=>pct(q.cut)).join(' ')+' % времени, до машины не ближе '+Math.min(...rows.map(q=>q.close)).toFixed(1)+' м, в предметах '+rows.map(q=>q.buried).join(' '))
}
{
 // Забор на пути кувыркающейся машины: она его снесёт, но до этого он стоит и может загородить кадр.
 const rows=[];
 for(let k=0;k<6;k++){
  const [a,w]=roll(100+k*4),free=film(k%NAMES.length,a,w);if(!free.seen.length)continue;
  // Ряд поперёк пути, в последней трети сцены.
  const at=free.seen[Math.floor(free.seen.length*.55)],to=free.seen.at(-1),yaw=Math.atan2(to.x-at.x,to.z-at.z),fence=Array.from({length:8},(_,i)=>({id:500+i,kind:'wall',row:1,top:1.45,hw:1.875,hl:.15,yaw,x:at.x+Math.cos(yaw)*(i-3.5)*3.75,z:at.z-Math.sin(yaw)*(i-3.5)*3.75,breaks:(v,mass)=>({lost:Math.min(1.1*1300/mass,v/2),turn:.4})}));
  const q=film(k%NAMES.length,a,{...w,solids:fence});if(q.seen.length&&q.down.size)rows.push(judge(q,fence,VAL))
 }
 ok('забор, который машина снесёт в кувырке, её не закрывает',rows.length>=3&&rows.every(q=>q.mean>.8&&q.stands<=.04&&q.cut<=.06&&!q.buried),rows.length+' сцен, видно '+rows.map(q=>pct(q.mean)).join(' ')+' % кузова, меньше половины — '+rows.map(q=>pct(q.cut)).join(' ')+' % времени, пока забор стоит — '+rows.map(q=>pct(q.stands)).join(' ')+' %')
}
{
 // Сбитое в этой же аварии и уже лежащее не мешает: столб стоит там, где без него был бы лучший ракурс.
 const free=film(0,into(90),{solids:TREE}),{eye}=free.seen.findLast(q=>q.view).view,p=free.end,row=[1.6,2.2,2.8,3.4].map((k,i)=>({id:10+i,kind:'post',top:3,r:.09,x:p.x+(eye[0]-p.x)*k/7.6,z:p.z+(eye[2]-p.z)*k/7.6}));
 const stands=film(0,into(90),{solids:[...TREE,...row]}),moved=stands.seen.findLast(q=>q.view).view.eye;
 ok('столбы в ракурсе — камера встаёт в другое место',Math.hypot(moved[0]-eye[0],moved[2]-eye[2])>1.5,Math.hypot(moved[0]-eye[0],moved[2]-eye[2]).toFixed(1)+' м');clearShot('  и машину они не закрывают',stands,[...TREE,...row])
}
}
{
 // Кадр удара и так самый долгий: в нём мнётся металл. Поиск ракурса начинается после него.
 let looked=0;const w=C.world({height:()=>0,solids:around(TREE)}),s=S.make({solids:(...a)=>{looked++;return around(TREE)(...a)},ground:()=>{looked++;return 0}}),c=C.car(0),m=C.motion(),a={yaw:0,side:0,spin:0,...into(90)};
 while(m.stage!=='crash')C.move(c,m,a,DT,w);const had=m.run.n;s.begin(m.run,{eye:[0,2,8]});let first=0;while(!looked&&m.run.n===had&&first<60){s.step(1/60);first++}
 ok('в первые кадры удара сцена ничего не считает',first>=5&&first<=8,'начала с кадра '+first)
}
{
 // Сколько считается выбор ракурса: не больше трёх миллисекунд за кадр, и к третьей доле секунды он готов.
 let seed=3;const rnd=()=>(seed=seed*16807%2147483647)/2147483647,wood=[...TREE];for(let i=0,n=2;i<600&&n<160;i++){const x=(rnd()-.5)*60,z=-40+rnd()*56;if((Math.abs(x)>2||z<-9.2)&&wood.every(o=>Math.hypot(o.x-x,o.z-z)>1.9))wood.push(trunk(n++,x,z))}
 performance.now=clock;const at=[0,1,2].map(()=>judge(film(0,into(90),{solids:wood}),wood).from).sort((a,b)=>a-b)[0];ok('в густом лесу ракурс готов вовремя',at<=.62,at.toFixed(2)+' с')
}
{
 // Друг въезжает в разбитую машину посреди сцены: запись начинается заново, а камера не скачет.
 const q=film(0,into(90),{solids:TREE,alone:()=>false,blow(f,{rivals,a}){if(f.t>.8&&!rivals.length)rivals.push(Object.assign(I.body(0),{apart:true,x:a.x-6,z:a.z+.5,yaw:-Math.PI/2,vx:13}));for(const b of rivals)b.vx*=.97}}),eyes=q.seen.filter(f=>f.view).map(f=>f.view),
  jump=Math.max(...eyes.map((v,k)=>k?Math.hypot(...v.eye.map((x,i)=>x-eyes[k-1].eye[i])):0)),moved=Math.hypot(q.end.x-film(0,into(90),{solids:TREE}).end.x,0);
 ok('друг бьёт машину посреди сцены: камера не скачет',moved>.5&&jump<.08&&q.long<=2.55&&eyes.every(v=>[...v.eye,...v.at,v.fov].every(Number.isFinite)),'машину сдвинуло на '+moved.toFixed(1)+' м, камера до '+(jump*100).toFixed(0)+' см за кадр');
 // Толчок может прийтись и на последний шаг кадра: в новой записи ещё ничего нет, а камере уже надо куда-то смотреть.
 const odd=[0,1,2,3,4,5,6,7].filter(k=>film(0,into(90),{solids:TREE,alone:()=>false,blow(f,{rivals,a}){if(f.t>.8&&!rivals.length)rivals.push(Object.assign(I.body(0),{apart:true,x:a.x-6-k*.05,z:a.z+.5,yaw:-Math.PI/2,vx:13}))}}).seen.some(f=>f.view&&![...f.view.eye,...f.view.at,f.view.fov].every(Number.isFinite)));
 ok('на какой бы шаг кадра ни пришёлся толчок, камера видит машину',!odd.length,odd.length+' раз из 8 смотрит в никуда');
 const own=film(0,into(90),{solids:TREE}).seen.filter(f=>f.view).map(f=>f.view),far=Math.max(...own.map((v,k)=>k?Math.hypot(...v.at.map((x,i)=>x-own[k-1].at[i])):0));
 ok('взгляд идёт плавно',far<.25,'до '+(far*100).toFixed(0)+' см за кадр')
}
console.log(bad?'\nНе прошло: '+bad:'\nВсё в порядке');process.exitCode=bad?1:0;

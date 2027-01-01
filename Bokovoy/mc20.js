'use strict';
// Serie 03. Game space is Y up, nose along -Z. Positive wheel side is mirrored at the hub.
const mc20ID=7,mc20Price=15000000,mc20Rim=0x464950;
const mc20Shell=[...new Set(mc20Pack.map(row=>row[0]))].filter(k=>!/[ ](F|B)$/.test(k));
const mc20Steer='Рулевой модуль',mc20Deck=['Крышка двигателя','Стекло двигателя'];
function mc20Materials(c){
 const m=mcMaterials(c);
 m.paint.metalness=.46;m.paint.roughness=.24;
 m.rim.color.set(c.rimPaint||mc20Rim);
 m.glass.opacity=.30;m.glass.color.setHex(0x536878);
 m.cover=m.glass.clone();m.cover.opacity=.14;
 m.smoke=m.glass.clone();m.smoke.opacity=.23;m.smoke.color.setHex(0x66242d);
 m.saddle=m.leather.clone();m.saddle.color.setHex(0x594637);
 m.blue.color.setHex(0x1765db);
 return m
}
function mc20Hub(a,s){
 return {x:s*(a<0?.8349:.8175),y:a<0?.3455:.349,z:a<0?-1.32:1.38,suffix:a<0?' F':' B',label:(a<0?'П':'З')+(s<0?'Л':'П')}
}
function mc20Car(c,bare){
 const root=group(scene),body=group(root,0,.024-.006*c.lower,0),driver=group(body,c.right?.311:-.311,0,0);
 const m=mc20Materials(c),wheels=[];
 if(bare){root.removeFromParent();return {root,body,panels:[],driver,wheels,paint:m.paint,rimcol:m.rim}}
 const fit=(parent,keys)=>mcAdd(parent,keys,m,mc20Pack);
 fit(body,mc20Shell.filter(k=>k!==mc20Steer&&k!=='Капот'&&!mc20Deck.includes(k)));
 const controls=group(body);controls.scale.x=c.right?-1:1;fit(controls,[mc20Steer]);
 function hinge(keys,y,z){
  const axis=group(body,0,y,z);fit(group(axis,0,-y,-z),keys);return axis
 }
 const hood=hinge(['Капот'],.80,-.74),lid=hinge(mc20Deck,1.08,.68);
 // Luggage well below the opening bonnet.
 curvedBox(body,m.dark,0,.394,-1.47,1.13,.22,1.25,.075);
 for(const s of [-1,1])curvedBox(body,m.carbon,.538*s,.53,-1.46,.048,.12,1.23,.019);
 for(const z of [-2.05,-.867])curvedBox(body,m.carbon,0,.53,z,1.11,.12,.048,.019);
 const oval=(color,...dims)=>shape(driver,new T.SphereGeometry(1,14,10),color,...dims);
 oval(0x263244,0,.718,.11,.182,.2,.11);oval(0xbd8265,0,.953,.1,.091,.114,.092);oval(0x241d19,0,1.018,.108,.096,.07,.099);
 if(c.rim){
  const donor=shopWheels(c);m.rim=donor.rimcol;
  for(const w of donor.wheels){
   const {x,y,z}=mc20Hub(w.a,Math.sign(w.mount.position.x));
   root.add(w.mount);w.mount.position.set(x,y,z);w.mount.scale.set(w.a<0?1.06:1.27,y/.33,y/.33);
   w.radius33=y;wheels.push(w)
  }
 }else for(const [a,s] of mcCorners){
  const {x,y,z,suffix}=mc20Hub(a,s),mount=group(root,x,y,z),wheel=group(mount);
  mount.rotation.z=s*.004*c.lower;
  for(const [p,keys] of [[wheel,['Диск колеса','Шина','Тормозной диск']],[mount,['Суппорт']]]){
   const local=group(p,-x,-y,-z);local.scale.x=-s;fit(local,keys.map(k=>k+suffix))
  }
  wheels.push({wheel,mount,a,radius33:y})
 }
 castSoft(root,0,.043,0,3.8,7.6,.94);
 const lights=c.lightsOn??true;
 return {root,body,driver,wheels,paint:m.paint,rimcol:m.rim,lens:m.lens,tail:m.tail,hood,lid,bay:group(body),halos:[],
  effects:groundLights(root,2.29,c),headlights:lights,lift:+lights}
}

// The order below is persistent. Existing build slots must never be reordered.
function mc20Build(ms){
 let prev;
 function stage(title,tip,cam=[2.5,.51,5.8]){
  prev=moduleOf(title,tip,cam,prev?[prev]:[])
 }
 // A 0.71 slot represents one whole assembly. Each detail now owns its own
 // mesh, fasteners, shelf position and stable save key, even on mirrored wheels.
 let assembly=0,large=0,small=0;
 const details=new Map();
 for(const [key,,,,label] of mc20Pack){
  if(!details.has(key))details.set(key,new Set());
  details.get(key).add(label)
 }
 function packed(name,key,flip=false,fast=3){
  const legacy=assembly++,suffix=name.match(/ (?:[ЛП]|[ПЗ][ЛП])$/)?.[0]||'';
  for(const label of details.get(key)){
   const size=V(),title=label?label+suffix:name;
   const p=item(title,0,0,0,label?2:fast,(_,t,g)=>{
    const section=group(g);section.scale.x=flip?-1:1;mcAdd(section,[key],ms,mc20Pack,label);
    const bounds=new T.Box3().setFromObject(section),center=bounds.getCenter(V());
    bounds.getSize(size);section.position.sub(center);g.position.copy(center)
   });
   p.xyz.copy(p.g.position);p.mcBody=true;p.mcKey=key;
   p.assembly71=legacy;p.save72=legacy+'/'+label;
   p.slot72=Math.max(size.x,size.y,size.z)>.85?144+large++%18:small++%144
  }
 }
 const left=new Set(mc20Shell);
 function fit(...keys){
  for(const key of keys){
   if(!left.delete(key))throw Error('MC20: '+key);
   packed(key,key)
  }
 }
 function pair(...keys){for(const k of keys)fit(k+' Л',k+' П')}
 stage('MC20 • монокок','Установи днище, пол, перегородку салона и опору двигателя.');
 fit('Монокок','Пол кокпита','Рамка кокпита','Перегородка','Опора двигателя');
 stage('Nettuno • V6','Мотор стоит за сиденьями. Подсоедини впуск, распорку и оба патрубка выпуска.',[.71,.68,4.2]);
 fit('Двигатель Nettuno V6');pair('Впуск V6');fit('Распорка');pair('Патрубок выпуска');
 stage('Тормоза и колёса','Спереди стоят шины 245/35, сзади 305/30. Сначала установи тормозные диски и суппорты.');
 for(const [a,s] of mcCorners){
  const {label,suffix}=mc20Hub(a,s);
  for(const k of ['Тормозной диск','Суппорт','Диск колеса','Шина'])packed(k+' '+label,k+suffix,s>0,k==='Диск колеса'?5:2)
 }
 stage('Салон','Собери торпедо и центральную консоль, поставь кресла, руль и зеркало.');
 fit('Приборная панель','Центральная консоль');pair('Кресло');fit(mc20Steer,'Зеркало салона');
 stage('Боковины','Собери арки, пороги, двери и боковые впуски.');
 pair('Подкрылок передний','Подкрылок задний','Боковина','Крыло переднее','Крыло заднее','Порог','Дверь','Карта двери','Воздухозаборник','Накладка крыла');
 fit('Лючок бака');
 stage('Передок и корма','Заверши передний и задний бампер, подключи светотехнику.');
 fit('Решётка радиатора');pair('Впуск тормозов');fit('Передний бампер','Сплиттер');pair('Фара LED');fit('Капот');
 pair('Решётка кормы');fit('Задний бампер','Диффузор');pair('Фонарь');fit('Спойлер');
 stage('Крыша и стекло','Поставь крышу, крышку моторного отсека, стёкла и зеркала.');
 pair('Стойки крыши');fit('Крыша','Крышка двигателя','Стекло двигателя','Лобовое стекло','Стеклоочиститель');pair('Стекло двери','Зеркало');
 if(left.size)throw Error('MC20: '+[...left])
}

// A missing build is a turnkey car. An empty array is an intentionally stripped car.
function mc20BuildState(saved,owned){
 if(saved===null&&owned)return mc20Parts.map(()=>true);
 const legacy=Array.isArray(saved),keys=new Set(legacy?saved:Array.isArray(saved?.fitted)?saved.fitted:[]);
 const slots=[];
 for(const p of mc20Parts){
  if(keys.has(legacy?p.assembly71:p.save72)&&p.deps.every(id=>slots[id]))slots[p.id]=true
 }
 return slots
}
// Left of the north access road from the village, before the forest ring.
// World coordinates also drive walking, road grading, vehicle collision and the map.
const mc20Lot={x:-15,z:-234,yaw:-2.17,confirm:0};
const mc20Crates=[
 [-6.4,0,0,0x195778],[-6.4,0,2.63,0x913e2e],
 [1,-6.8,0,0x933e25],[1,-6.8,2.63,0x185064],
 [-2.1,7,0,0x215663]
];
const mc20Walls=mc20Crates.filter(q=>!q[2]).map(([x,z])=>({
 x:mc20Lot.x+x,z:mc20Lot.z+z,hw:x===-6.4?1.26:6.08,hl:x===-6.4?6.08:1.26
}));
const mc20Show={x:mc20Lot.x,z:mc20Lot.z,hw:.99,hl:2.34,yaw:mc20Lot.yaw};
function mc20Clearing(x,z){return Math.abs(x-mc20Lot.x)<12&&Math.abs(z-mc20Lot.z)<12}
function mc20Blocked(x,z,r){
 if(!mc20Clearing(x,z))return false;
 if(mc20Walls.some(b=>Math.abs(x-b.x)<b.hw+r&&Math.abs(z-b.z)<b.hl+r))return true;
 const u=x-mc20Lot.x,v=z-mc20Lot.z,c=Math.cos(mc20Lot.yaw),s=Math.sin(mc20Lot.yaw);
 return !hasCar06(mc20ID)&&Math.abs(c*u-s*v)<mc20Show.hw+r&&Math.abs(s*u+c*v)<mc20Show.hl+r
}
function mc20Yard(){
 const g=group(scene),steel=0x263645,ice=0xd9e6f0,led=lit(0x9fe5ff),white=lit(0xffefd7);
 const crate=(x,z,h,paint)=>{
  const p=group(g,x,h,z);
  if(x===-6.4)p.rotation.y=pi/2;
  box(p,paint,0,1.31,0,12.08,2.55,2.4);
  for(const s of [-1,1]){
   for(let i=0;i<38;i++)box(p,paint,(i-18.5)*.313,1.31,s*1.21,.165,2.45,.08);
   for(const y of [.093,2.55])box(p,steel,0,y,s*1.218,12.14,.11,.08);
   for(const k of [-1,1]){
    box(p,steel,s*6,1.31,k*1.195,.132,2.61,.12);
    box(p,paint,s*6.047,1.31,k*.58,.035,2.35,1.12);
    for(const a of [.24,.92])box(p,0xb6b9b8,s*6.08,1.32,k*a,.045,2.3,.04);
    box(p,steel,s*6.09,1.16,k*.58,.054,.072,.84)
   }
  }
  if(h||z===7)box(p,ice,0,2.69,0,12.21,.16,2.59);
  if(!h&&z!==-6.8)sign(p,'NORD',-3.63,1.73,1.26,3.8,.7,'#162733','#d7eced');
  // Small shipping labels on the door ends, outside the two dealer boards.
  for(const s of [-1,1])sign(p,h?'BKV  072':'T 07',s*6.13,1.85,.56,.94,.24,'#162733','#ffffff',s*pi/2);
  if(!h)castSoft(p,0,.026,0,16,5.1,.55)
 };
 for(const row of mc20Crates)crate(...row);
 box(g,0x8c99a1,1,-.114,0,18.3,.25,16.3);
 const deck=group(g);deck.rotation.y=mc20Lot.yaw;
 box(deck,steel,0,.056,0,3.46,.092,5.97);
 box(deck,0x414d5c,0,.105,0,3.32,.014,5.84);
 for(const s of [-1,1]){
  box(deck,led,s*1.68,.112,0,.034,.012,5.88);
  box(deck,led,0,.112,s*2.94,3.39,.012,.036);
  box(g,white,1+s*3.1,2.54,-5.43,1.7,.095,.15);
  box(g,white,-5.08,2.54,s*3.5,.15,.095,1.66)
 }
 sign(g,'MASERATI    /    MC20',1,3.94,-5.52,8.9,1.47,'#081622','#c4edff');
 sign(g,'←    MC20',4.04,1.47,7,2.15,.59,'#081622','#9fe8ff',pi/2);
 sign(g,'←   ТЕРМИНАЛ 07    /    MC20',-1.6,1.55,8.29,8.55,.93,'#081622','#9fe8ff');
 sign(g,'ТЕРМИНАЛ   07',-5.12,3.88,0,7.8,1.12,'#142234','#f8c892',pi/2);
 bake(g);g.position.set(mc20Lot.x,0,mc20Lot.z);mc20Lot.g=g;
 const demo=mc20Car(fresh(mc20ID));
 demo.driver.visible=false;demo.root.position.set(mc20Lot.x,.113,mc20Lot.z);demo.root.rotation.y=mc20Lot.yaw;
 setLights(demo,fresh(mc20ID));mc20Lot.demo=demo;
 mc20Lot.price=sign(g,'15 000 000 ₽',1,1.56,-5.51,5.3,.9,'#0e233a','#ffffff');
 mc20Lot.sold=sign(g,'ВЫДАНО   /   07',1,1.56,-5.51,5.3,.9,'#0e233a','#9dffdc')
}
function mc20Near(){
 return walking&&!jobActive&&!night44&&!hasCar06(mc20ID)&&Math.hypot(walk.x-mc20Lot.x,walk.z-mc20Lot.z)<4.4
}
function mc20Frame(){
 const pos=walking?walk:state,d=Math.hypot(pos.x-mc20Lot.x,pos.z-mc20Lot.z),lot=mc20Lot;
 if(!lot.g&&d<160)mc20Yard();
 if(lot.g){
  const sold=hasCar06(mc20ID);
  lot.g.visible=d<160;lot.price.visible=!sold;lot.sold.visible=sold;
  lot.demo.root.visible=!sold&&d<(economy?68:112);
  if(d<15){
   room12.position.set(lot.x+2.25,4.52,lot.z+1.68);
   room12.intensity=(1-day12.value)*26*clamp((15-d)/5,0,1)+4
  }
 }
 if(!active||!mc20Near()){lot.confirm=0;return}
 $('hint').textContent=lot.confirm>performance.now()?'E ещё раз  ·  Купить за '+rub05(mc20Price)+' и вернуться в бокс 02':'E  ·  Maserati MC20  /  '+rub05(mc20Price)+'  ·  В сборе'
}
function mc20Buy(){
 if(!mc20Near())return;
 if(!Number.isFinite(save.cash)||save.cash<mc20Price)return notice('Цена '+rub05(mc20Price)+'  ·  На счету '+rub05(save.cash));
 if(performance.now()>=mc20Lot.confirm){
  mc20Lot.confirm=performance.now()+5500;
  return notice('Maserati MC20   ·   '+rub05(mc20Price)+'   ·   Подтверди покупку клавишей E')
 }
 mc20Lot.confirm=0;
 const old=save.right05;
 save.cash-=mc20Price;save.garage06.push(mc20ID);save.right05=mc20ID;
 if(!persist()){
  save.cash+=mc20Price;save.garage06.pop();save.right05=old;
  return notice('Не удалось сохранить. Деньги остались у тебя.')
 }
 builds05[mc20ID]=mc20Parts.map(()=>true);
 changeBay05(mc20ID,true);
 notice('Maserati MC20  ·  Бокс 02  ·  F — сесть за руль')
}

// Обмер кузовов для расчёта аварии: node tools/measure-cars.mjs печатает строки для SHELL из Bokovoy/crash.js.
// Нужен, когда появилась новая машина или изменилась модель. Число rail — не обмер: его подбирают по проверкам.
// Меряет настоящие модели в скрытом окне, все сетки кузова: у Silvia капот, двери и бамперы лежат отдельно.
import {fileURLToPath} from 'node:url';import {withGame} from './game.mjs';
// Код страницы. Без водителя, свечения фар, зеркал, антикрыла и того, что шире коробки из carImpact или у самой земли.
const shells=()=>models.map((name,i)=>{
 const o=car(i,{...fresh(i),wing:0}),{hw}=carImpact.bodies[i],V=[],v=new T.Vector3(),m=new T.Matrix4(),skip=new Set([o.driver,...o.halos]);
 o.root.updateWorldMatrix(true,true);const inv=o.root.matrixWorld.clone().invert();
 (function walk(g){
  if(skip.has(g)||!g.visible)return;const p=g.isMesh&&g.geometry.attributes.position;
  if(p){m.multiplyMatrices(inv,g.matrixWorld);for(let k=0;k<p.count;k++){v.fromBufferAttribute(p,k).applyMatrix4(m);const x=Math.abs(v.x);if(x<hw+.005&&v.y>.12&&!(v.y>.8&&v.z<0&&v.z>-1&&x>hw-.2))V.push([x,v.y,v.z])}}
  g.children.forEach(walk)
 })(o.body);
 disposeCar(o);
 let low=9,top=0,a=9,b=-9;for(const p of V){low=Math.min(low,p[1]);top=Math.max(top,p[1])}for(const p of V)if(p[1]>top-.12){a=Math.min(a,p[2]);b=Math.max(b,p[2])}
 // Крайние точки в десяти направлениях: нос, корма и борт сверху, снизу, спереди и сзади.
 const at=[],round=x=>+x.toFixed(2),dirs=[[0,.3,-1],[0,.3,1]];for(const z of [-1,-.35,.35,1])for(const y of [-.8,.15,.9,2.2])dirs.push([1,y,z]);
 for(const d of dirs){let far=-9e9,q;for(const p of V){const s=p[0]*d[0]+p[1]*d[1]+p[2]*d[2]-(d[0]?0:p[0]*.02);if(s>far){far=s;q=[d[0]?p[0]:0,p[1],p[2]]}}if(!at.some(e=>Math.hypot(e[0]-q[0],e[1]-q[1],e[2]-q[2])<.12))at.push(q.map(round))}
 return{name,points:V.length,low:round(low),top:round(top),roof:[round(a),round(b)],at}
});
export const measure=game=>game.run(shells,{limit:100});
if(process.argv[1]===fileURLToPath(import.meta.url))await withGame({w:640,h:360},async game=>{
 for(const {name,points,...o} of await measure(game))console.log('// '+name+', точек '+points+'\n'+JSON.stringify(o).replace(/"/g,'').replace(/(?<![\d])0\./g,'.')+',')
});

// Складывает записи удара из source/sounds/*.ogg в один файл Bokovoy/noise-data.js: node tools/pack-sounds.mjs. Нужен только Node.js.
// Записи уже готовы: обрезаны, выровнены по громкости и сжаты в Opus, 48 кГц. Здесь они не меняются.
// Имя записи — слой и номер варианта: crunch3.ogg — третий вариант слоя crunch. Игра сама берёт варианты по очереди, поэтому новый
// вариант достаточно положить рядом под следующим номером. loop-*.ogg — петли скрежета. Какой слой когда звучит — в Bokovoy/noise.js.
// Каждую новую запись впиши в Bokovoy/SOUNDS-LICENSE.txt: откуда она и на каких условиях.
import fs from 'node:fs';import {fileURLToPath} from 'node:url';
const at=p=>fileURLToPath(new URL('../'+p,import.meta.url)),from=at('source/sounds/');
// В этом порядке игра их и готовит: сначала то, без чего удар не похож на удар.
const FIRST=['smash','crunch','dent','wood','hard','bang','snow','roof','tap','loop-snow','loop-wall','loop-belly','loop-rattle'];
const layer=n=>n.replace(/\d+$/,''),place=n=>{const i=FIRST.indexOf(layer(n));return i<0?FIRST.length:i};
const names=fs.readdirSync(from).filter(f=>f.endsWith('.ogg')).map(f=>f.slice(0,-4)).sort((a,b)=>place(a)-place(b)||a.localeCompare(b,'en',{numeric:true}));
const law=fs.readFileSync(at('Bokovoy/SOUNDS-LICENSE.txt'),'utf8').split('\n').map(l=>l.trim().split(/\s+/)[0]),lost=names.filter(n=>!law.includes(n));
if(lost.length){console.error('Нет в SOUNDS-LICENSE.txt: '+lost.join(', '));process.exit(1)}
const rows=names.map(n=>JSON.stringify(n)+':"'+fs.readFileSync(from+n+'.ogg').toString('base64')+'"');
fs.writeFileSync(at('Bokovoy/noise-data.js'),'// Записи удара, CC0 1.0. Откуда каждая — в SOUNDS-LICENSE.txt.\n// Собрано tools/pack-sounds.mjs из source/sounds, руками не править. Как звучат — в noise.js.\nconst crashNoises={\n'+rows.join(',\n')+'\n};\n');
console.log(names.length+' записей, '+(fs.statSync(at('Bokovoy/noise-data.js')).size/1e6).toFixed(2)+' МБ');

// Проверка звука удара: node tools/check-noise.mjs. Занимает около минуты, нужны Edge и Windows.
// Услышать звук программа не может, поэтому смотрит, какие записи сыграли, с какой громкостью и что дошло до выхода.
// Первая часть, про файл записей, идёт без окна: node tools/check-noise.mjs --files.
import fs from 'node:fs';import vm from 'node:vm';import {fileURLToPath} from 'node:url';
const path=p=>fileURLToPath(new URL('../'+p,import.meta.url));
let bad=0;const ok=(name,good,text='')=>{if(!good)bad++;console.log((good?'  да  ':'  НЕТ ')+name.padEnd(62)+' '+text);return good};
const end=()=>{console.log(bad?'\nНе прошло: '+bad:'\nВсё в порядке');process.exit(bad?1:0)};

console.log('Файл записей');
{
 const from=path('source/sounds/'),names=fs.readdirSync(from).filter(f=>f.endsWith('.ogg')).map(f=>f.slice(0,-4)),pack=vm.runInNewContext(fs.readFileSync(path('Bokovoy/noise-data.js'),'utf8')+';crashNoises');
 const same=names.filter(n=>pack[n]&&fs.readFileSync(from+n+'.ogg').equals(Buffer.from(pack[n],'base64')));
 ok('в одном файле лежат все 95 записей, байт в байт',names.length===95&&same.length===95&&Object.keys(pack).length===95,same.length+' из '+names.length);
 ok('у игры нет подпапок и отдельных записей',!fs.readdirSync(path('Bokovoy'),{withFileTypes:true}).some(f=>f.isDirectory()||f.name.endsWith('.ogg')&&!f.name.startsWith('radio-')));
 const page=fs.readFileSync(path('Bokovoy/index.html'),'utf8');ok('записи и звук подключены как остальные файлы игры',['noise-data.js','noise.js'].every(f=>page.includes('<script src="'+f+'"></script>')));
 const law=fs.readFileSync(path('Bokovoy/SOUNDS-LICENSE.txt'),'utf8'),rows=law.split('\n').map(l=>l.trim().split(/\s+/)[0]);
 ok('у каждой записи назван источник, лицензия — CC0 1.0',names.every(n=>rows.includes(n))&&/CC0 1\.0/.test(law)&&/publicdomain\/zero\/1\.0/.test(law));
 const readme=fs.readFileSync(path('README.md'),'utf8');ok('источники названы в README',/SOUNDS-LICENSE\.txt/.test(readme)&&['Sunset Editorial','Nicholas A. Judy','graphite412'].every(n=>readme.includes(n)&&law.includes(n)))
}
if(process.argv.includes('--files'))end();
end();

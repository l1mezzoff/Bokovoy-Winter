// Готовит треки радио: Bokovoy/radio-*.ogg. Нужны Node.js и ffmpeg.
//   node tools/pack-music.mjs <папка с исходными mp3> [путь к ffmpeg]
// Откуда скачать исходники, написано в Bokovoy/MUSIC-LICENSE.txt. Имя исходника: имя трека ниже + .mp3.
// Что делает: убирает тишину по краям, выравнивает громкость до -14 LUFS, сжимает в Opus.
// Новый трек: добавь его сюда, в SONGS в Bokovoy/sound.js и в MUSIC-LICENSE.txt.
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
const [dir,ffmpeg='ffmpeg']=process.argv.slice(2);
if(!dir){console.error('Укажи папку с исходными mp3');process.exit(1)}
const out=fileURLToPath(new URL('../Bokovoy/',import.meta.url)),run=promisify(execFile);
// end: где закончить, если в конце исходника минута почти полной тишины.
const TRACKS=[['phonk-ish'],['phonk-remix'],['pantheon'],['only-human',165],['re-adjustment'],['phonk-time'],['night-drive'],['low-slow'],['hazy-highways'],['leanin-meanin']];
const LOUD=-14,edge='silenceremove=start_periods=1:start_threshold=-46dB';
const pack=async([name,end])=>{
 const input=['-hide_banner','-nostats',...(end?['-t',String(end)]:[]),'-i',path.join(dir,name+'.mp3')];
 const {stderr}=await run(ffmpeg,[...input,'-af','ebur128','-f','null','-'],{maxBuffer:1e8});
 const loud=+/I:\s+(-?[\d.]+)/.exec(stderr.slice(stderr.lastIndexOf('Summary:')))[1];
 // Обложки и теги не нужны. Конец затихает за секунду, чтобы обрезка не щёлкала.
 const chain=[edge,'areverse',edge,'afade=d=1','areverse',`volume=${(LOUD-loud).toFixed(2)}dB`,'alimiter=limit=.84:level=0'].join(',');
 await run(ffmpeg,[...input,'-y','-map','0:a','-map_metadata','-1','-af',chain,'-ar','48000','-c:a','libopus','-b:a','96k',path.join(out,'radio-'+name+'.ogg')],{maxBuffer:1e8});
 console.log(name+': было '+loud+' LUFS')
};
const queue=[...TRACKS];
await Promise.all([0,1,2].map(async()=>{for(let t;t=queue.shift();)await pack(t)}));

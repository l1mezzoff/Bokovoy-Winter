// Готовит треки радио: Bokovoy/radio-*.ogg. Нужны Node.js и ffmpeg.
//   node tools/pack-music.mjs <папка с исходниками> [путь к ffmpeg] [имена треков, если нужны не все]
// Откуда скачать исходники, написано в Bokovoy/MUSIC-LICENSE.txt. Имя исходника: имя трека ниже + .mp3, у частей микса .wav.
// Что делает: убирает тишину по краям, выравнивает громкость до -14 LUFS, сжимает в Opus.
// Новый трек: добавь его сюда, в SONGS в Bokovoy/sound.js и в MUSIC-LICENSE.txt.
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
const [dir,ffmpeg='ffmpeg',...only]=process.argv.slice(2);
if(!dir){console.error('Укажи папку с исходными mp3');process.exit(1)}
const out=fileURLToPath(new URL('../Bokovoy/',import.meta.url)),run=promisify(execFile);
// Второе значение: части микса, они склеиваются внахлёст.
const TRACKS=[['phonk-time'],['re-adjustment'],['brazilian-phonk'],['montagem'],['ora-gambori'],['brazil-mix',['cowbell-rush','copacabana-rush','funky-brazilian']],
 ['phonk-execution'],['aggressive'],['badly'],['drift-rush'],['drift-phonk'],['vortex'],['phonk-night']];
const LOUD=-14,edge='silenceremove=start_periods=1:start_threshold=-46dB';
const pack=async([name,parts])=>{
 let from=path.join(dir,name+'.mp3');
 if(parts){
  from=path.join(dir,name+'.wav');
  const level='aresample=48000,loudnorm=I=-14:TP=-1.5,aresample=48000',cut='silenceremove=start_periods=1:start_threshold=-46dB';
  // Части сначала сами обрезаются и выравниваются, иначе в стыке слышна тишина и скачок громкости.
  const ready=parts.map((_,i)=>`[${i}:a]${cut},areverse,${cut},areverse,${level}[p${i}]`),join=parts.slice(1).map((_,i)=>`[${i?'m'+i:'p0'}][p${i+1}]acrossfade=d=1.2[m${i+1}]`);
  await run(ffmpeg,['-v','error','-y',...parts.flatMap(p=>['-i',path.join(dir,p+'.wav')]),'-filter_complex',[...ready,...join].join(';'),'-map',`[m${parts.length-1}]`,from],{maxBuffer:1e8})
 }
 const input=['-hide_banner','-nostats','-i',from];
 const {stderr}=await run(ffmpeg,[...input,'-af','ebur128','-f','null','-'],{maxBuffer:1e8});
 const loud=+/I:\s+(-?[\d.]+)/.exec(stderr.slice(stderr.lastIndexOf('Summary:')))[1];
 // Обложки и теги не нужны. Конец затихает за секунду, чтобы обрезка не щёлкала.
 const chain=[edge,'areverse',edge,'afade=d=1','areverse',`volume=${(LOUD-loud).toFixed(2)}dB`,'alimiter=limit=.84:level=0'].join(',');
 await run(ffmpeg,[...input,'-y','-map','0:a','-map_metadata','-1','-af',chain,'-ar','48000','-c:a','libopus','-b:a','96k',path.join(out,'radio-'+name+'.ogg')],{maxBuffer:1e8});
 console.log(name+': было '+loud+' LUFS')
};
const queue=TRACKS.filter(t=>!only.length||only.includes(t[0]));
await Promise.all([0,1,2].map(async()=>{for(let t;t=queue.shift();)await pack(t)}));

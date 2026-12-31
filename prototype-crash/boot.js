// ПРОТОТИП АВАРИИ, потом выбросить. Сразу сажает игрока в собранный Mark II на лесном кольце и ничего не сохраняет.
'use strict';
persist=()=>true;storeBuild=()=>{};
window.protoBoot=()=>{
 save.garage06=[0];save.cash=100000;save.index===0||changeBay05(0,true);
 project=true;hoodOpen=false;rebuild();
 play();spawn(false);motor=true;cranking=0;manual=false;chosen=0;view=0;carPhysics.reset(state);settle46()
};
protoBoot();

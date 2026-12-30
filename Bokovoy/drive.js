// Модель езды: оси, шины, мотор, привод и помощники для клавиатуры. Без three.js и без переменных игры,
// поэтому её можно проверять в Node.js. Игра вызывает её из carForces() в game.js.
'use strict';
const carPhysics={};
if(typeof module==='object')module.exports=carPhysics;

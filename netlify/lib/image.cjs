'use strict';
const {createCanvas,GlobalFonts,loadImage}=require('@napi-rs/canvas');
const path=require('node:path'),fs=require('node:fs');
const Poster=require('../../js/poster.js');const {site}=require('./cloud.cjs');
let img;
async function makePoster(it){
 if(!img){for(const family of ['Inter','Jakarta','Devanagari'])GlobalFonts.registerFromPath(path.join(process.cwd(),'netlify/lib/fonts/'+family+'.ttf'),family);
  const logo=fs.readFileSync(path.join(process.cwd(),'assets/emblem.svg'),'utf8').replace('width="96" height="104"','width="576" height="624"');img=await loadImage(Buffer.from(logo));}
 const canvas=createCanvas(1080,1080);Poster.draw(canvas,img,it,site());return canvas.encode('jpeg',93);
}
module.exports={makePoster};

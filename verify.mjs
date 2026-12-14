import puppeteer from '../game-visual-test/node_modules/puppeteer-core/lib/puppeteer/puppeteer-core.js';
const EXE='/home/hatch/.cache/puppeteer/chrome/linux-158.0.8127.88/chrome-linux64/chrome';
const browser=await puppeteer.launch({executablePath:EXE,headless:'new',args:['--no-sandbox','--disable-dev-shm-usage']});
const page=await browser.newPage();await page.setViewport({width:1280,height:480});
const errors=[];page.on('pageerror',e=>errors.push(e.message));
page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
const dir='/home/hatch/workspace/learning/spotdiff-practice/';
const wait=ms=>new Promise(r=>setTimeout(r,ms));
// 4 staged busy frames: different world, MODE, pose AND state numbers each
const shots=[
 ['shot-1-scene41.png','?shot=1&level=41&found=3&pose=celebrate&score=9240&combo=3&time=41&light=74&strikes=0&hints=3&best=15000'],
 ['shot-2-scene82.png','?shot=1&level=82&found=4&pose=search&hint=1&score=21375&combo=7&time=88&light=63&strikes=1&hints=2&best=26000'],
 ['shot-3-scene123.png','?shot=1&level=123&found=2&pose=hurt&wrong=1&score=5120&combo=1&time=97&light=38&strikes=1&hints=3&best=9800'],
 ['shot-4-scene168.png','?shot=1&level=168&found=5&pose=hint&score=33780&combo=9&time=52&light=57&strikes=0&hints=1&best=41000']];
const frameStates=[];
for(const [name,q] of shots){
 await page.goto('file://'+dir+'index.html'+q,{waitUntil:'load'});await wait(500);
 await page.screenshot({path:dir+name});
 const st=await page.evaluate(()=>{const G=window.__game.G;return{world:G.world.n,mode:G.mode.id,
  pose:G.pose,score:G.score,combo:G.combo,time:G.time,light:G.light,strikes:G.strikes,hints:G.hints,
  found:G.diffs.filter(d=>d.found).length+'/'+G.diffs.length}});
 frameStates.push(st);
 console.log(name,await page.evaluate(()=>JSON.stringify(window.__game.counts())),JSON.stringify(st));}
const uniq=k=>new Set(frameStates.map(f=>f[k])).size;
console.log('frame distinctness modes/scores/combos/times/poses:',
 uniq('mode'),uniq('score'),uniq('combo'),uniq('time'),uniq('pose'),'(all should be 4)');
// honesty audit: every family is a distinct silhouette (pixel hash), counts from code
const audit=await page.evaluate(()=>{const g=window.__game;
 const sigs=g.FAMILIES.map(t=>g.propSignature(t));
 return{families:g.FAMILIES.length,uniqueSilhouettes:new Set(sigs).size,
  worlds:g.WORLDS.length,minPropsPerWorld:Math.min(...g.WORLDS.map(w=>new Set(w.props).size)),
  allPropsKnown:g.WORLDS.every(w=>w.props.every(t=>g.FAMILIES.includes(t))),
  scenes:g.TOTAL_SCENES,kinds:g.DIFF_KINDS.length,modes:g.MODES.length,
  postcards:g.POSTCARDS.length,postcardIcons:new Set(g.POSTCARDS.map(p=>p.world+':'+p.prop)).size};});
console.log('honesty audit',JSON.stringify(audit));
// real-input gameplay: correct click, wrong click, hint, finish level
await page.goto('file://'+dir+'index.html?level=5',{waitUntil:'load'});await wait(400);
const box=await (await page.$('canvas')).boundingBox();
const click=async p=>{await page.mouse.click(box.x+p.x*box.width/1280,box.y+p.y*box.height/480);await wait(250);};
let s0=await page.evaluate(()=>({score:window.__game.G.score,found:window.__game.G.diffs.filter(d=>d.found).length}));
await click(await page.evaluate(()=>window.__game.diffScreen(0,1)));
let s1=await page.evaluate(()=>({score:window.__game.G.score,found:window.__game.G.diffs.filter(d=>d.found).length,pose:window.__game.G.pose}));
console.log('correct click',JSON.stringify(s0),'->',JSON.stringify(s1));
// wrong click: far corner of left panel, verify no diff nearby first
const wrongPt=await page.evaluate(()=>{const G=window.__game.G;
 for(let yy=30;yy<330;yy+=20)for(let xx=30;xx<570;xx+=20)
  if(G.diffs.every(d=>d.found||Math.hypot(d.x-xx,d.y-8-yy)>55))return{x:14+xx,y:60+yy};return null;});
await click(wrongPt);
let s2=await page.evaluate(()=>({strikes:window.__game.G.strikes,combo:window.__game.G.combo,pose:window.__game.G.pose}));
console.log('wrong click at',JSON.stringify(wrongPt),'->',JSON.stringify(s2));
await page.keyboard.press('KeyH');await wait(300);
let s3=await page.evaluate(()=>({hints:window.__game.G.hints,hintT:+window.__game.G.hintT.toFixed(2),pose:window.__game.G.pose}));
console.log('hint ->',JSON.stringify(s3));
// click remaining diffs -> level clear -> next level
for(let i=1;i<12;i++){const p=await page.evaluate(()=>{const g=window.__game;
 const idx=g.G.diffs.findIndex(d=>!d.found);return idx<0?null:g.diffScreen(idx,0);});
 if(!p)break;await click(p);}
await wait(2000);
let s4=await page.evaluate(()=>({level:window.__game.G.level,score:window.__game.G.score,state:window.__game.G.state}));
console.log('after finishing ->',JSON.stringify(s4));
// mirror mode: clicking the flipped right panel must still find the diff
await page.goto('file://'+dir+'index.html?level=2',{waitUntil:'load'});await wait(400);
console.log('level2 mode',await page.evaluate(()=>window.__game.G.mode.id));
await click(await page.evaluate(()=>window.__game.diffScreen(0,1)));
console.log('mirror click ->',await page.evaluate(()=>
 JSON.stringify({found:window.__game.G.diffs.filter(d=>d.found).length,strikes:window.__game.G.strikes})));
console.log('errors',JSON.stringify(errors));
await browser.close();

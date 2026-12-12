/* Exact v3.47 seasonal-animation reversal: retain every immutable v3.46 byte. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{createHash}=require('node:crypto');
const BASE_SHA="1a873d6c84087edc2af038efcd60ddf2828e391d0e7bbe848ad3b14343cc10ba";
const hooks=[
  [
    "const APP_VERSION = \"3.47\";",
    "const APP_VERSION = \"3.46\";",
    1
  ],
  [
    "      'v3.47 — <b style=\"color:var(--ink)\">Screenshot-inspired winter snowfall</b>: 38 opt-in seasonal/festival Canvas effects with a quiet starry snowfall, a softly drifting snow ridge and a Hide snow control, plus 10-second automatic rotation by default, manual preview, fresh-effect rotation and reduced-motion/visibility guards. Settings remain device-local; weather/location requests stay disabled. No business-data/cloud/JSON changes.<br>'+",
    "      'v3.46 — <b style=\"color:var(--ink)\">37 opt-in seasonal & festival animations</b>: Device-local Canvas effects with automatic rotation every 10 seconds by default, a manual preview and a larger seasonal/festival effect palette. Recent effects are avoided; one short effect at a time, with visibility/reduced-motion/performance guards. Live weather remains disabled: no weather API or location request. No business-data/cloud/JSON changes.<br>'+",
    1
  ]
];
const modules=[
  [
    "/* v3.47 SEASONAL ANIMATION STYLE BEGIN */",
    "/* v3.47 SEASONAL ANIMATION STYLE END */",
    "d386790c6bbda8edcc4d583246e3749001d5c14bbdfd9e419a530b6ee53a3d6a"
  ],
  [
    "/* v3.47 SEASONAL ANIMATION ENGINE BEGIN",
    "/* v3.47 SEASONAL ANIMATION ENGINE END */",
    "d0d308efacb3434992218114a5ce5857c58264452732e3d0282356ab8bcecc51"
  ]
];
const replacedModules=[
  [
    "style",
    "scripts/seasonal-animation/styles-v3.46.css",
    "fdeb3d465f3ce1b264b76f643fe28c1e02993b122a16d5eaacca3b63e30cc5b3"
  ],
  [
    "engine",
    "scripts/seasonal-animation/engine-v3.46.js",
    "307d112229bd6d1069c0c4ebe3a39fe859f2f8c528f301ffb141457a9a9dba5d"
  ]
];
const digest=text=>createHash('sha256').update(text).digest('hex');
function section(source,start,end){
 assert.equal(source.split(start).length-1,1,'bounded module start: '+start);
 assert.equal(source.split(end).length-1,1,'bounded module end: '+end);
 const from=source.indexOf(start),to=source.indexOf(end,from)+end.length;
 let finish=to;if(source[finish]==='\n')finish++;
 return {from,to:finish,text:source.slice(from,finish)};
}
function withoutSeasonalAnimations(source){
 if(!source.includes('/* v3.47 SEASONAL ANIMATION ENGINE BEGIN'))return source;
 const baseline=fs.readFileSync(path.join(__dirname,'..','Hisaab-Pro-v3.46.html'),'utf8');
 assert.equal(digest(baseline),BASE_SHA,'immutable v3.46 archive');
 for(const[start,end,sha]of [...modules].reverse()){
  const part=section(source,start,end);assert.equal(digest(part.text),sha,'exact bounded v3.47 animation module');
  if(start.includes('STYLE')){
   assert.equal(source[part.from-1],'\n','animation CSS leading newline');
   source=source.slice(0,part.from-1)+source.slice(part.to);
  }else{
   assert.equal(source[part.to],'\n','animation JS module gap');
   source=source.slice(0,part.from)+source.slice(part.to+1);
  }
 }
 for(const[kind,file,sha]of replacedModules){
  const old=fs.readFileSync(path.join(__dirname,'..',file),'utf8');assert.equal(digest(old),sha,'immutable v3.46 replacement module: '+file);
  if(kind==='style'){
   assert.equal(source.split('</style>').length-1,1);source=source.replace('</style>','\n'+old+'</style>');
  }else{
   const marker='/* ----------------------------- 17. BOOTSTRAP ---------------------------- */';
   assert.equal(source.split(marker).length-1,1);source=source.replace(marker,old.replace(/\s+$/,'')+'\n\n'+marker);
  }
 }
 for(const[from,to,count]of [...hooks].reverse()){
  assert.equal(source.split(from).length-1,count,'exact v3.47 version hook: '+from.slice(0,100));
  source=source.split(from).join(to);
 }
 assert.equal(digest(source),BASE_SHA,'EVERY immutable v3.46 business-data, finance, Stock, sync, PDF, font and UI byte');
 return source;
}
module.exports={withoutSeasonalAnimations,hooks,modules};

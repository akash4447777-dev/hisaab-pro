/* Exact v3.46 seasonal-animation reversal: retain every immutable v3.45 byte. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{createHash}=require('node:crypto');
const BASE_SHA="77a7596e35a94cad7d1465b47852fc2f30c42cc4407e3da16a7cb20cbdcd8fa4";
const hooks=[
  [
    "const APP_VERSION = \"3.46\";",
    "const APP_VERSION = \"3.45\";",
    1
  ],
  [
    "      'v3.46 — <b style=\"color:var(--ink)\">37 opt-in seasonal & festival animations</b>: Device-local Canvas effects with automatic rotation every 10 seconds by default, a manual preview and a larger seasonal/festival effect palette. Recent effects are avoided; one short effect at a time, with visibility/reduced-motion/performance guards. Live weather remains disabled: no weather API or location request. No business-data/cloud/JSON changes.<br>'+",
    "      'v3.45 — <b style=\"color:var(--ink)\">Smart seasonal & festival animation layer</b>: Opt-in, device-local, pointer-transparent Canvas effects; curated Indian festival calendar and seasons, automatic/manual mode, interval/duration and preview. One short effect at a time, recent-effect avoidance, visibility/reduced-motion/performance guards. Live weather is disabled pending a commercially licensed provider; no weather API or location request. No redesign or business-data/cloud/JSON changes.<br>'+",
    1
  ]
];
const modules=[
  [
    "/* v3.46 SEASONAL ANIMATION STYLE BEGIN */",
    "/* v3.46 SEASONAL ANIMATION STYLE END */",
    "fdeb3d465f3ce1b264b76f643fe28c1e02993b122a16d5eaacca3b63e30cc5b3"
  ],
  [
    "/* v3.46 SEASONAL ANIMATION ENGINE BEGIN",
    "/* v3.46 SEASONAL ANIMATION ENGINE END */",
    "307d112229bd6d1069c0c4ebe3a39fe859f2f8c528f301ffb141457a9a9dba5d"
  ]
];
const replacedModules=[
  [
    "style",
    "scripts/seasonal-animation/styles.css",
    "d5607d7138e6f4f88357362dd6056edddd15b95b388de2e83a8dc1212668d0de"
  ],
  [
    "engine",
    "scripts/seasonal-animation/engine.js",
    "2a3d8c3c3e7effd8e264d57ce56457ff1f40ecc8846bb6ae95bc038148e3cce8"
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
 if(!source.includes('/* v3.46 SEASONAL ANIMATION ENGINE BEGIN'))return source;
 const baseline=fs.readFileSync(path.join(__dirname,'..','Hisaab-Pro-v3.45.html'),'utf8');
 assert.equal(digest(baseline),BASE_SHA,'immutable v3.45 archive');
 for(const[start,end,sha]of [...modules].reverse()){
  const part=section(source,start,end);assert.equal(digest(part.text),sha,'exact bounded v3.46 animation module');
  if(start.includes('STYLE')){
   assert.equal(source[part.from-1],'\n','animation CSS leading newline');
   source=source.slice(0,part.from-1)+source.slice(part.to);
  }else{
   assert.equal(source[part.to],'\n','animation JS module gap');
   source=source.slice(0,part.from)+source.slice(part.to+1);
  }
 }
 for(const[kind,file,sha]of replacedModules){
  const old=fs.readFileSync(path.join(__dirname,'..',file),'utf8');assert.equal(digest(old),sha,'immutable v3.45 replacement module: '+file);
  if(kind==='style'){
   assert.equal(source.split('</style>').length-1,1);source=source.replace('</style>','\n'+old+'</style>');
  }else{
   const marker='/* ----------------------------- 17. BOOTSTRAP ---------------------------- */';
   assert.equal(source.split(marker).length-1,1);source=source.replace(marker,old.replace(/\s+$/,'')+'\n\n'+marker);
  }
 }
 for(const[from,to,count]of [...hooks].reverse()){
  assert.equal(source.split(from).length-1,count,'exact v3.46 version hook: '+from.slice(0,100));
  source=source.split(from).join(to);
 }
 assert.equal(digest(source),BASE_SHA,'EVERY immutable v3.45 business-data, finance, Stock, sync, PDF, font and UI byte');
 return source;
}
module.exports={withoutSeasonalAnimations,hooks,modules};

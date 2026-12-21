/* Exact v3.45 seasonal-animation reversal: retain every immutable v3.44 byte. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{createHash}=require('node:crypto');
const BASE_SHA="29ef661ae950d7d8b086ede22e8f3ca2eec469a8d95400cdee9f56375b72e1f2";
const hooks=[
  [
    "const APP_VERSION = \"3.45\";",
    "const APP_VERSION = \"3.44\";",
    1
  ],
  [
    "      'v3.45 — <b style=\"color:var(--ink)\">Smart seasonal & festival animation layer</b>: Opt-in, device-local, pointer-transparent Canvas effects; curated Indian festival calendar and seasons, automatic/manual mode, interval/duration and preview. One short effect at a time, recent-effect avoidance, visibility/reduced-motion/performance guards. Live weather is disabled pending a commercially licensed provider; no weather API or location request. No redesign or business-data/cloud/JSON changes.<br>'+\n      'v3.44 — <b style=\"color:var(--ink)\">Intelligent Smart Paste + Bulk Item Add via Paste</b>: Incoming-only bulk surface, optional common actual date/unit, flexible headed/headerless copied columns and whitelisted spelling/cell-order repairs. Saved-product stock ADD through the same dated audited writer; safe same-paste fuzzy new-name grouping prevents duplicate catalogue items, without transitive / unit / variant guesses. Invalid rows held with editable per-row corrections and same-source continuation; visible before + In - Out = available, saved/recorded/unresolved report and premium saved-only PDF. Original sources, exact units, opening/dated ledger/dedup/account/cancel/rollback guards retained. No migration, second ledger, external AI upload or finance change.<br>'+",
    "      'v3.44 — <b style=\"color:var(--ink)\">Intelligent Smart Paste + Bulk Item Add via Paste</b>: Incoming-only bulk surface, optional common actual date/unit, flexible headed/headerless copied columns and whitelisted spelling/cell-order repairs. Saved-product stock ADD through the same dated audited writer; safe same-paste fuzzy new-name grouping prevents duplicate catalogue items, without transitive / unit / variant guesses. Invalid rows held with editable per-row corrections and same-source continuation; visible before + In - Out = available, saved/recorded/unresolved report and premium saved-only PDF. Original sources, exact units, opening/dated ledger/dedup/account/cancel/rollback guards retained. No migration, second ledger, external AI upload or finance change.<br>'+",
    1
  ],
  [
    "companyLogoCard()+ctSettingsCard()+attSettingsCard()+haeSettingsCard()+",
    "companyLogoCard()+ctSettingsCard()+attSettingsCard()+",
    1
  ],
  [
    "Store.load();\ninitTheme();\nSeasonalAnimations.boot();",
    "Store.load();\ninitTheme();",
    1
  ],
  [
    "window.Hisaab = { Store, calc, monthMeta, PdfDoc, inWords, UI, render, seasonalAnimations: SeasonalAnimations, go, Cloud, Recovery,",
    "window.Hisaab = { Store, calc, monthMeta, PdfDoc, inWords, UI, render, go, Cloud, Recovery,",
    1
  ]
];
const modules=[
  [
    "/* v3.45 SEASONAL ANIMATION STYLE BEGIN */",
    "/* v3.45 SEASONAL ANIMATION STYLE END */",
    "d5607d7138e6f4f88357362dd6056edddd15b95b388de2e83a8dc1212668d0de"
  ],
  [
    "/* v3.45 SEASONAL ANIMATION ENGINE BEGIN",
    "/* v3.45 SEASONAL ANIMATION ENGINE END */",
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
 if(source.includes('const APP_VERSION = "3.49";'))source=require('./cloud-recovery-v3.49-compat').withoutCloudRecovery(source);
 if(source.includes('const APP_VERSION = "3.48";'))source=require('./attendance-recovery-v3.48-compat').withoutAttendanceRecovery(source);
 if(source.includes('/* v3.47 SEASONAL ANIMATION ENGINE BEGIN'))source=require('./seasonal-animation-v3.47-compat').withoutSeasonalAnimations(source);
 if(source.includes('/* v3.46 SEASONAL ANIMATION ENGINE BEGIN'))source=require('./seasonal-animation-v3.46-compat').withoutSeasonalAnimations(source);
 if(!source.includes('/* v3.45 SEASONAL ANIMATION ENGINE BEGIN'))return source;
 const baseline=fs.readFileSync(path.join(__dirname,'..','Hisaab-Pro-v3.44.html'),'utf8');
 assert.equal(digest(baseline),BASE_SHA,'immutable v3.44 archive');
 for(const[start,end,sha]of [...modules].reverse()){
  const part=section(source,start,end);assert.equal(digest(part.text),sha,'exact bounded v3.45 animation module');
  if(start.includes('STYLE')){
   assert.equal(source[part.from-1],'\n','animation CSS leading newline');
   source=source.slice(0,part.from-1)+source.slice(part.to);
  }else{
   assert.equal(source[part.to],'\n','animation JS module gap');
   source=source.slice(0,part.from)+source.slice(part.to+1);
  }
 }
 for(const[from,to,count]of [...hooks].reverse()){
  assert.equal(source.split(from).length-1,count,'exact animation integration hook: '+from.slice(0,100));
  source=source.split(from).join(to);
 }
 assert.equal(digest(source),BASE_SHA,'EVERY immutable v3.44 business-data, financial, Stock, sync, PDF, font and UI byte');
 return source;
}
module.exports={withoutSeasonalAnimations,hooks,modules};

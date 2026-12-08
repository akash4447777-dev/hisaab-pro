#!/usr/bin/env python3
"""Build v3.45 as a tiny, bounded animation layer on immutable v3.44.
Only this current builder may touch the canonical HTML; old archives stay immutable.
"""
from pathlib import Path
import hashlib
import json

ROOT = Path(__file__).resolve().parent.parent
BASE_SHA = "29ef661ae950d7d8b086ede22e8f3ca2eec469a8d95400cdee9f56375b72e1f2"
BASE = ROOT / "Hisaab-Pro-v3.44.html"
source = BASE.read_bytes()
assert hashlib.sha256(source).hexdigest() == BASE_SHA, "immutable v3.44 base changed"
s = source.decode("utf-8")
hooks = []
modules = []


def change(old, new, count=1):
    global s
    found = s.count(old)
    assert found == count, (old[:180], found, count)
    s = s.replace(old, new)
    hooks.append([new, old, count])


change('const APP_VERSION = "3.44";', 'const APP_VERSION = "3.45";')
old = next(line for line in s.splitlines() if 'v3.44 — <b style="color:var(--ink)">Intelligent Smart Paste' in line)
intro = (
    "      'v3.45 — <b style=\"color:var(--ink)\">Smart seasonal & festival animation layer</b>: "
    "Opt-in, device-local, pointer-transparent Canvas effects; curated Indian festival calendar and seasons, "
    "automatic/manual mode, interval/duration and preview. One short effect at a time, recent-effect avoidance, "
    "visibility/reduced-motion/performance guards. Live weather is disabled pending a commercially licensed provider; "
    "no weather API or location request. No redesign or business-data/cloud/JSON changes.<br>'+"
)
change(old, intro + "\n" + old)
change(
    "companyLogoCard()+ctSettingsCard()+attSettingsCard()+",
    "companyLogoCard()+ctSettingsCard()+attSettingsCard()+haeSettingsCard()+",
)
change("Store.load();\ninitTheme();", "Store.load();\ninitTheme();\nSeasonalAnimations.boot();")
change(
    "window.Hisaab = { Store, calc, monthMeta, PdfDoc, inWords, UI, render, go, Cloud, Recovery,",
    "window.Hisaab = { Store, calc, monthMeta, PdfDoc, inWords, UI, render, seasonalAnimations: SeasonalAnimations, go, Cloud, Recovery,",
)

css = (ROOT / "scripts/seasonal-animation/styles.css").read_text(encoding="utf-8")
assert css.startswith("/* v3.45 SEASONAL ANIMATION STYLE BEGIN */\n")
assert css.endswith("/* v3.45 SEASONAL ANIMATION STYLE END */\n")
old_style_end = "</style>"
new_style_end = "\n" + css + "</style>"
assert s.count(old_style_end) == 1
s = s.replace(old_style_end, new_style_end)
modules.append([
    "/* v3.45 SEASONAL ANIMATION STYLE BEGIN */",
    "/* v3.45 SEASONAL ANIMATION STYLE END */",
    hashlib.sha256(css.encode()).hexdigest(),
])

js = (ROOT / "scripts/seasonal-animation/engine.js").read_text(encoding="utf-8")
assert js.startswith("/* v3.45 SEASONAL ANIMATION ENGINE BEGIN\n")
assert js.endswith("/* v3.45 SEASONAL ANIMATION ENGINE END */\n")
marker = "/* ----------------------------- 17. BOOTSTRAP ---------------------------- */"
assert s.count(marker) == 1 and "/* v3.45 SEASONAL ANIMATION ENGINE BEGIN" not in s
module_text = js.rstrip() + "\n\n"
s = s.replace(marker, module_text + marker)
modules.append([
    "/* v3.45 SEASONAL ANIMATION ENGINE BEGIN",
    "/* v3.45 SEASONAL ANIMATION ENGINE END */",
    hashlib.sha256(js.encode()).hexdigest(),
])

for name in ["hisaab_v3.html", "Hisaab-Pro-v3.45.html"]:
    (ROOT / name).write_text(s, encoding="utf-8")

compat = """/* Exact v3.45 seasonal-animation reversal: retain every immutable v3.44 byte. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{createHash}=require('node:crypto');
const BASE_SHA=""" + json.dumps(BASE_SHA) + """;
const hooks=""" + json.dumps(hooks, ensure_ascii=False, indent=2) + """;
const modules=""" + json.dumps(modules, ensure_ascii=False, indent=2) + """;
const digest=text=>createHash('sha256').update(text).digest('hex');
function section(source,start,end){
 assert.equal(source.split(start).length-1,1,'bounded module start: '+start);
 assert.equal(source.split(end).length-1,1,'bounded module end: '+end);
 const from=source.indexOf(start),to=source.indexOf(end,from)+end.length;
 let finish=to;if(source[finish]==='\\n')finish++;
 return {from,to:finish,text:source.slice(from,finish)};
}
function withoutSeasonalAnimations(source){
 if(!source.includes('/* v3.45 SEASONAL ANIMATION ENGINE BEGIN'))return source;
 const baseline=fs.readFileSync(path.join(__dirname,'..','Hisaab-Pro-v3.44.html'),'utf8');
 assert.equal(digest(baseline),BASE_SHA,'immutable v3.44 archive');
 for(const[start,end,sha]of [...modules].reverse()){
  const part=section(source,start,end);assert.equal(digest(part.text),sha,'exact bounded v3.45 animation module');
  if(start.includes('STYLE')){
   assert.equal(source[part.from-1],'\\n','animation CSS leading newline');
   source=source.slice(0,part.from-1)+source.slice(part.to);
  }else{
   assert.equal(source[part.to],'\\n','animation JS module gap');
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
"""
(ROOT / "tests/seasonal-animation-compat.js").write_text(compat, encoding="utf-8")
print("v3.45:", len(hooks), "counted hooks +", len(modules), "hashed bounded modules;",
      len(s.encode("utf-8")), "bytes; SHA256", hashlib.sha256(s.encode()).hexdigest())

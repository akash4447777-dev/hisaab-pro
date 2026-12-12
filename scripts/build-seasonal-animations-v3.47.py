#!/usr/bin/env python3
"""Build v3.47 from immutable v3.46 with an exact reversible animation layer."""
from pathlib import Path
import hashlib
import json

ROOT = Path(__file__).resolve().parent.parent
BASE_SHA = "1a873d6c84087edc2af038efcd60ddf2828e391d0e7bbe848ad3b14343cc10ba"
BASE = ROOT / "Hisaab-Pro-v3.46.html"
source = BASE.read_bytes()
assert hashlib.sha256(source).hexdigest() == BASE_SHA, "immutable v3.46 base changed"
s = source.decode("utf-8")
hooks = []
modules = []


def change(old, new, count=1):
    global s
    found = s.count(old)
    assert found == count, (old[:180], found, count)
    s = s.replace(old, new)
    hooks.append([new, old, count])


def remove_module(start, end, expected_sha, kind):
    global s
    assert s.count(start) == s.count(end) == 1, (start, end)
    a = s.index(start)
    b = s.index(end, a) + len(end)
    finish = b
    if finish < len(s) and s[finish] == "\n":
        finish += 1
    text = s[a:finish]
    assert hashlib.sha256(text.encode()).hexdigest() == expected_sha, "bounded v3.46 " + kind + " changed"
    if kind == "style":
        assert a > 0 and s[a - 1] == "\n"
        s = s[:a - 1] + s[finish:]
    else:
        assert s[finish:finish + 1] == "\n", "animation JS module gap"
        s = s[:a] + s[finish + 1:]


change('const APP_VERSION = "3.46";', 'const APP_VERSION = "3.47";')
old = next(line for line in s.splitlines() if 'v3.46 — <b style="color:var(--ink)">' in line)
intro = (
    "      'v3.47 — <b style=\"color:var(--ink)\">Screenshot-inspired winter snowfall</b>: "
    "38 opt-in seasonal/festival Canvas effects with a quiet starry snowfall, a softly drifting snow ridge and a Hide snow control, "
    "plus 10-second automatic rotation by default, manual preview, fresh-effect rotation and reduced-motion/visibility guards. "
    "Settings remain device-local; weather/location requests stay disabled. No business-data/cloud/JSON changes.<br>'+"
)
change(old, intro)

old_css = (ROOT / "scripts/seasonal-animation/styles-v3.46.css").read_text(encoding="utf-8")
old_css_sha = hashlib.sha256(old_css.encode()).hexdigest()
old_js = (ROOT / "scripts/seasonal-animation/engine-v3.46.js").read_text(encoding="utf-8")
old_js_sha = hashlib.sha256(old_js.encode()).hexdigest()
replaced_modules = [
    ["style", "scripts/seasonal-animation/styles-v3.46.css", old_css_sha],
    ["engine", "scripts/seasonal-animation/engine-v3.46.js", old_js_sha],
]
remove_module("/* v3.46 SEASONAL ANIMATION STYLE BEGIN */", "/* v3.46 SEASONAL ANIMATION STYLE END */", old_css_sha, "style")
remove_module("/* v3.46 SEASONAL ANIMATION ENGINE BEGIN", "/* v3.46 SEASONAL ANIMATION ENGINE END */", old_js_sha, "engine")

css = (ROOT / "scripts/seasonal-animation/styles-v3.47.css").read_text(encoding="utf-8")
assert css.startswith("/* v3.47 SEASONAL ANIMATION STYLE BEGIN */\n")
assert css.endswith("/* v3.47 SEASONAL ANIMATION STYLE END */\n")
assert s.count("</style>") == 1
s = s.replace("</style>", "\n" + css + "</style>")
modules.append([
    "/* v3.47 SEASONAL ANIMATION STYLE BEGIN */",
    "/* v3.47 SEASONAL ANIMATION STYLE END */",
    hashlib.sha256(css.encode()).hexdigest(),
])

js = (ROOT / "scripts/seasonal-animation/engine-v3.47.js").read_text(encoding="utf-8")
assert js.startswith("/* v3.47 SEASONAL ANIMATION ENGINE BEGIN\n")
assert js.endswith("/* v3.47 SEASONAL ANIMATION ENGINE END */\n")
marker = "/* ----------------------------- 17. BOOTSTRAP ---------------------------- */"
assert s.count(marker) == 1 and "/* v3.47 SEASONAL ANIMATION ENGINE BEGIN" not in s
s = s.replace(marker, js.rstrip() + "\n\n" + marker)
modules.append([
    "/* v3.47 SEASONAL ANIMATION ENGINE BEGIN",
    "/* v3.47 SEASONAL ANIMATION ENGINE END */",
    hashlib.sha256(js.encode()).hexdigest(),
])

for name in ["hisaab_v3.html", "Hisaab-Pro-v3.47.html"]:
    (ROOT / name).write_text(s, encoding="utf-8")

compat = """/* Exact v3.47 seasonal-animation reversal: retain every immutable v3.46 byte. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{createHash}=require('node:crypto');
const BASE_SHA=""" + json.dumps(BASE_SHA) + """;
const hooks=""" + json.dumps(hooks, ensure_ascii=False, indent=2) + """;
const modules=""" + json.dumps(modules, ensure_ascii=False, indent=2) + """;
const replacedModules=""" + json.dumps(replaced_modules, ensure_ascii=False, indent=2) + """;
const digest=text=>createHash('sha256').update(text).digest('hex');
function section(source,start,end){
 assert.equal(source.split(start).length-1,1,'bounded module start: '+start);
 assert.equal(source.split(end).length-1,1,'bounded module end: '+end);
 const from=source.indexOf(start),to=source.indexOf(end,from)+end.length;
 let finish=to;if(source[finish]==='\\n')finish++;
 return {from,to:finish,text:source.slice(from,finish)};
}
function withoutSeasonalAnimations(source){
 if(!source.includes('/* v3.47 SEASONAL ANIMATION ENGINE BEGIN'))return source;
 const baseline=fs.readFileSync(path.join(__dirname,'..','Hisaab-Pro-v3.46.html'),'utf8');
 assert.equal(digest(baseline),BASE_SHA,'immutable v3.46 archive');
 for(const[start,end,sha]of [...modules].reverse()){
  const part=section(source,start,end);assert.equal(digest(part.text),sha,'exact bounded v3.47 animation module');
  if(start.includes('STYLE')){
   assert.equal(source[part.from-1],'\\n','animation CSS leading newline');
   source=source.slice(0,part.from-1)+source.slice(part.to);
  }else{
   assert.equal(source[part.to],'\\n','animation JS module gap');
   source=source.slice(0,part.from)+source.slice(part.to+1);
  }
 }
 for(const[kind,file,sha]of replacedModules){
  const old=fs.readFileSync(path.join(__dirname,'..',file),'utf8');assert.equal(digest(old),sha,'immutable v3.46 replacement module: '+file);
  if(kind==='style'){
   assert.equal(source.split('</style>').length-1,1);source=source.replace('</style>','\\n'+old+'</style>');
  }else{
   const marker='/* ----------------------------- 17. BOOTSTRAP ---------------------------- */';
   assert.equal(source.split(marker).length-1,1);source=source.replace(marker,old.replace(/\\s+$/,'')+'\\n\\n'+marker);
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
"""
(ROOT / "tests/seasonal-animation-v3.47-compat.js").write_text(compat, encoding="utf-8")
print("v3.47:", len(hooks), "counted version hooks +", len(modules), "hashed bounded modules;",
      len(s.encode("utf-8")), "bytes; SHA256", hashlib.sha256(s.encode()).hexdigest())

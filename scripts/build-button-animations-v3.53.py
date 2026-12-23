#!/usr/bin/env python3
"""Build v3.53 from immutable v3.52 with more visible CSS-only motion."""
from pathlib import Path
import hashlib
import json

ROOT = Path(__file__).resolve().parent.parent
BASE = ROOT / "Hisaab-Pro-v3.52.html"
BASE_SHA = "05819fb4816c5fb79a3bd0240a38e8578fe82310d449bca788e6e154de30fa91"
source = BASE.read_bytes()
assert hashlib.sha256(source).hexdigest() == BASE_SHA, "immutable v3.52 archive changed"
s = source.decode("utf-8")
hooks = []


def change(old, new, count=1):
    global s
    found = s.count(old)
    assert found == count, (old[:180], found, count)
    s = s.replace(old, new)
    hooks.append([new, old, count])


change('const APP_VERSION = "3.52";', 'const APP_VERSION = "3.53";')

OLD_START = "/* v3.52 additive interaction motion · no new controls or state logic */"
OLD_END = "/* v3.52 additive interaction motion END */"
NEW_CSS = r'''/* v3.53 more visible interaction motion · same controls and actions */
@keyframes hsa-primary-sheen {
  from { background-position: 145% 0, 0 0; }
  to   { background-position: -45% 0, 0 0; }
}
@keyframes hsa-toggle-morph {
  0%   { transform: scale(.84); border-radius: 999px; }
  64%  { transform: scale(1.10); border-radius: 5px; }
  100% { transform: scale(1); border-radius: var(--hsa-toggle-radius,8px); }
}
@keyframes hsa-checkbox-pop {
  0%   { transform: scale(.68); }
  58%  { transform: scale(1.32); }
  100% { transform: scale(1); }
}
@keyframes hsa-search-expand {
  0%   { transform: scale(.95); }
  64%  { transform: scale(1.045); }
  100% { transform: scale(1); }
}
@keyframes hsa-search-glow {
  0%   { box-shadow: 0 0 0 0 color-mix(in srgb,var(--primary) 0%,transparent); }
  55%  { box-shadow: 0 0 0 5px color-mix(in srgb,var(--primary) 28%,transparent), 0 0 20px color-mix(in srgb,var(--primary) 24%,transparent); }
  100% { box-shadow: 0 0 0 3px color-mix(in srgb,var(--primary) 16%,transparent); }
}
@keyframes hsa-menu-origin {
  0%   { opacity: 0; transform: translateY(-22px) scale(.88); }
  66%  { opacity: 1; transform: translateY(4px) scale(1.035); }
  100% { opacity: 1; transform: translateY(0) scale(1); }
}
@keyframes hsa-modal-spring {
  0%   { opacity: 0; transform: translateY(22px) scale(.91); }
  68%  { opacity: 1; transform: translateY(-4px) scale(1.03); }
  100% { opacity: 1; transform: translateY(0) scale(1); }
}
@keyframes hsa-toast-pop {
  0%   { opacity: 0; transform: translate(-50%, 16px) scale(.82); }
  68%  { opacity: 1; transform: translate(-50%, -3px) scale(1.055); }
  100% { opacity: 1; transform: translate(-50%, 0) scale(1); }
}

/* More readable hover/press feedback, without changing button dimensions. */
.btn, .iconbtn {
  transform-origin: center;
  transition-timing-function: cubic-bezier(.18,.76,.28,1.34);
}
@media (hover:hover) {
  .btn:not(:disabled):hover {
    transform: translateY(-2px) scale(1.035);
    box-shadow: 0 10px 22px -12px color-mix(in srgb,var(--primary) 70%,transparent),var(--shadow-1);
  }
  .btn.primary:not(:disabled):hover { filter: brightness(1.10) saturate(1.08); }
  .iconbtn:not(:disabled):hover { transform: translateY(-2px) scale(1.10) rotate(-2deg); }
  .nav button { transition: transform .28s cubic-bezier(.18,.76,.28,1.3); }
  .nav button:hover { transform: translateX(4px); }
  .nav button .ico { transition: transform .28s cubic-bezier(.18,.76,.28,1.3); }
  .nav button:hover .ico { transform: scale(1.16) rotate(-6deg); }
}
.btn:not(:disabled):active {
  transform: perspective(260px) translateY(2px) rotateX(-3deg) scale(.91);
  transition-duration: .08s;
}
.btn.danger:not(:disabled):active {
  box-shadow: 0 0 0 4px color-mix(in srgb,var(--bad) 24%,transparent),var(--shadow-1);
}
.iconbtn:not(:disabled):active { transform: rotate(7deg) scale(.84); transition-duration: .08s; }
.btn:disabled, .iconbtn:disabled { animation: none; }
.btn.primary:not(:disabled):hover, .btn.primary:focus-visible:not(:disabled) {
  background-image: linear-gradient(110deg,transparent 27%,rgba(255,255,255,.42) 47%,transparent 65%),var(--grad);
  background-size: 260% 100%,100% 100%;
  animation: hsa-primary-sheen .95s cubic-bezier(.2,.7,.2,1) both;
}

/* Existing selectors get a clearer elastic settle; active-state geometry stays put. */
.seg button { --hsa-toggle-radius: 8px; transition: color .18s ease,background-color .22s ease,box-shadow .22s ease,transform .38s cubic-bezier(.18,.76,.28,1.3); }
.seg button.on, .att-tap button.on { animation: hsa-toggle-morph .42s cubic-bezier(.18,.76,.28,1.3) both; }
.seg button.on { box-shadow: 0 4px 13px -7px color-mix(in srgb,var(--primary) 55%,transparent),var(--shadow-1); }
.att-tap button { --hsa-toggle-radius: 7px; transition: color .18s ease,background-color .22s ease,border-color .22s ease,transform .36s cubic-bezier(.18,.76,.28,1.3); }
.att-tap button.on { box-shadow: 0 0 0 2px color-mix(in srgb,var(--primary) 20%,transparent); }
.att-tap button:active { transform: scale(.90); }
input[type="checkbox"] { transition: transform .2s cubic-bezier(.18,.76,.28,1.3); }
input[type="checkbox"]:active { transform: scale(.82); }
input[type="checkbox"]:checked { animation: hsa-checkbox-pop .36s cubic-bezier(.18,.76,.28,1.3); }

/* Search grows visually in place; width and surrounding layout do not change. */
.gsearch:focus-within {
  transform-origin: center;
  animation: hsa-search-expand .42s cubic-bezier(.18,.76,.28,1.3), hsa-search-glow .48s ease-out;
}
.gsearch > span:first-child { transform-origin: center; transition: transform .28s cubic-bezier(.18,.76,.28,1.3); }
.gsearch:focus-within > span:first-child { transform: scale(1.28) rotate(-10deg); }

/* Existing palette, dialogs and toasts enter with a readable spring. */
.cmdk-box { transform-origin: 50% 0; animation: hsa-menu-origin .42s cubic-bezier(.18,.76,.28,1.3) both; }
.cmdk-item { transform-origin: left center; transition: background-color .18s ease,color .18s ease,transform .24s cubic-bezier(.18,.76,.28,1.3),box-shadow .18s ease; }
.cmdk-item.on, .cmdk-item:hover { transform: translateX(4px) scale(1.015); box-shadow: inset 3px 0 0 color-mix(in srgb,var(--primary) 70%,transparent); }
.modal { transform-origin: 50% 82%; animation: hsa-modal-spring .42s cubic-bezier(.18,.76,.28,1.3) both; }
.toast.show { animation: hsa-toast-pop .38s cubic-bezier(.18,.76,.28,1.3) both; }

/* Keep every animation opt-in to motion; reduced-motion users get static states. */
@media (prefers-reduced-motion: reduce) {
  .btn, .iconbtn, .nav button, .nav button .ico, .seg button, .att-tap button,
  .gsearch, .gsearch > span:first-child, input[type="checkbox"], .cmdk-box,
  .cmdk-item, .modal, .toast.show {
    animation: none !important;
    transition: none !important;
  }
  .btn:hover, .btn:active, .iconbtn:hover, .iconbtn:active, .nav button:hover,
  .nav button:hover .ico, .seg button.on, .att-tap button.on,
  .gsearch:focus-within, .gsearch:focus-within > span:first-child,
  input[type="checkbox"]:active, input[type="checkbox"]:checked, .cmdk-item.on,
  .cmdk-item:hover, .cmdk-box, .modal, .toast.show {
    transform: none !important;
  }
  .btn.primary:hover, .btn.primary:focus-visible {
    background-image: var(--grad);
    background-size: auto;
  }
}
/* v3.53 more visible interaction motion END */'''

start = s.index(OLD_START)
end_marker = s.index(OLD_END, start) + len(OLD_END)
old_css = s[start:end_marker]
change(old_css, NEW_CSS)

for name in ["hisaab_v3.html", "Hisaab-Pro-v3.53.html"]:
    (ROOT / name).write_text(s, encoding="utf-8")

compat = """/* Exact v3.53 motion-strengthening reversal to immutable v3.52. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{createHash}=require('node:crypto');
const BASE_SHA=""" + json.dumps(BASE_SHA) + """;
const hooks=""" + json.dumps(hooks, ensure_ascii=False, indent=2) + """;
const digest=text=>createHash('sha256').update(text).digest('hex');
function withoutUiAnimations(source){
 if(!source.includes('const APP_VERSION = "3.53";'))return source;
 const baseline=fs.readFileSync(path.join(__dirname,'..','Hisaab-Pro-v3.52.html'),'utf8');
 assert.equal(digest(baseline),BASE_SHA,'immutable v3.52 archive');
 for(const[from,to,count]of [...hooks].reverse()){
  assert.equal(source.split(from).length-1,count,'exact v3.53 motion hook: '+from.slice(0,100));
  source=source.split(from).join(to);
 }
 assert.equal(digest(source),BASE_SHA,'every v3.52 app byte');
 return source;
}
module.exports={withoutUiAnimations,hooks,BASE_SHA};
"""
(ROOT / "tests/ui-animations-v3.53-compat.js").write_text(compat, encoding="utf-8")
print("v3.53:", len(hooks), "counted animation-only hooks;", len(s.encode("utf-8")),
      "bytes; SHA256", hashlib.sha256(s.encode()).hexdigest())

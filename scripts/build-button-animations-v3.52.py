#!/usr/bin/env python3
"""Build v3.52 from immutable v3.51 with additive, CSS-only interaction motion."""
from pathlib import Path
import hashlib
import json

ROOT = Path(__file__).resolve().parent.parent
BASE = ROOT / "Hisaab-Pro-v3.51.html"
BASE_SHA = "895ab562550de5840fddae0ee80b88c72fc39d14356b22a2cf8b2a72a97ff3b5"
source = BASE.read_bytes()
assert hashlib.sha256(source).hexdigest() == BASE_SHA, "immutable v3.51 archive changed"
s = source.decode("utf-8")
hooks = []


def change(old, new, count=1):
    global s
    found = s.count(old)
    assert found == count, (old[:180], found, count)
    s = s.replace(old, new)
    hooks.append([new, old, count])


change('const APP_VERSION = "3.51";', 'const APP_VERSION = "3.52";')

# Reference-inspired effects are intentionally additive CSS only: no DOM,
# interaction, confirmation, data, or layout changes. Reduced-motion users get
# the same static controls and all existing action semantics.
ANIMATION_CSS = r'''
/* v3.52 additive interaction motion · no new controls or state logic */
@keyframes hsa-primary-sheen {
  from { background-position: 132% 0, 0 0; }
  to   { background-position: -32% 0, 0 0; }
}
@keyframes hsa-toggle-morph {
  0%   { transform: scale(.93); border-radius: 999px; }
  62%  { transform: scale(1.055); border-radius: 10px; }
  100% { transform: scale(1); border-radius: 8px; }
}
@keyframes hsa-checkbox-pop {
  0%   { transform: scale(.78); }
  58%  { transform: scale(1.22); }
  100% { transform: scale(1); }
}
@keyframes hsa-search-expand {
  0%   { transform: scale(.985); }
  68%  { transform: scale(1.012); }
  100% { transform: scale(1); }
}
@keyframes hsa-menu-origin {
  0%   { opacity: 0; transform: translateY(-8px) scale(.965); }
  72%  { opacity: 1; transform: translateY(1px) scale(1.008); }
  100% { opacity: 1; transform: translateY(0) scale(1); }
}
@keyframes hsa-modal-spring {
  0%   { opacity: 0; transform: translateY(12px) scale(.975); }
  72%  { opacity: 1; transform: translateY(-2px) scale(1.006); }
  100% { opacity: 1; transform: translateY(0) scale(1); }
}
@keyframes hsa-toast-pop {
  0%   { opacity: 0; transform: translate(-50%, 8px) scale(.96); }
  72%  { opacity: 1; transform: translate(-50%, -1px) scale(1.015); }
  100% { opacity: 1; transform: translate(-50%, 0) scale(1); }
}

/* Elastic press / release and a brief light sweep—only the existing controls. */
.btn, .iconbtn {
  transform-origin: center;
  transition-timing-function: cubic-bezier(.2,.78,.25,1.22);
}
@media (hover:hover) {
  .btn:not(:disabled):hover { transform: translateY(-1px) scale(1.012); }
  .iconbtn:hover { transform: translateY(-1px) scale(1.045); }
  .nav button:hover { transform: translateX(2px); }
  .nav button:hover .ico { transform: scale(1.07) rotate(-4deg); }
}
.btn:not(:disabled):active {
  transform: perspective(260px) translateY(1px) rotateX(-3deg) scale(.965);
  transition-duration: .075s;
}
.btn.danger:not(:disabled):active {
  box-shadow: 0 0 0 3px color-mix(in srgb,var(--bad) 14%,transparent), var(--shadow-1);
}
.iconbtn:active { transform: rotate(7deg) scale(.93); transition-duration: .075s; }
.btn:disabled, .iconbtn:disabled { animation: none; }
.btn.primary:hover, .btn.primary:focus-visible {
  background-image: linear-gradient(110deg,transparent 32%,rgba(255,255,255,.25) 48%,transparent 64%),var(--grad);
  background-size: 220% 100%,100% 100%;
  animation: hsa-primary-sheen .72s cubic-bezier(.2,.7,.2,1) both;
}

/* Existing segmented controls become elastic; selection state/action is untouched. */
.seg button { transition: color .16s ease,background-color .18s ease,box-shadow .18s ease,transform .22s cubic-bezier(.2,.8,.25,1.25); }
.seg button.on, .att-tap button.on { animation: hsa-toggle-morph .28s cubic-bezier(.2,.8,.25,1.25) both; }
.att-tap button { transition: color .16s ease,background-color .18s ease,border-color .18s ease,transform .2s cubic-bezier(.2,.8,.25,1.2); }
.att-tap button:active { transform: scale(.96); }
input[type="checkbox"] { transition: transform .15s cubic-bezier(.2,.8,.25,1.2); }
input[type="checkbox"]:active { transform: scale(.88); }
input[type="checkbox"]:checked { animation: hsa-checkbox-pop .22s cubic-bezier(.2,.8,.25,1.25); }

/* Search focuses in place: no width or layout reflow. */
.gsearch:focus-within { animation: hsa-search-expand .25s cubic-bezier(.2,.8,.25,1.18); }
.gsearch > span:first-child { transform-origin: center; transition: transform .22s cubic-bezier(.2,.8,.25,1.25); }
.gsearch:focus-within > span:first-child { transform: scale(1.12) rotate(-7deg); }

/* Command palette unfolds from its top edge; modal keeps its centered footprint. */
.cmdk-box { transform-origin: 50% 0; animation: hsa-menu-origin .27s cubic-bezier(.2,.8,.25,1.2) both; }
.cmdk-item { transform-origin: left center; transition: background-color .16s ease,color .16s ease,transform .18s cubic-bezier(.2,.8,.25,1.2); }
.cmdk-item.on, .cmdk-item:hover { transform: translateX(2px); }
.modal { transform-origin: 50% 82%; animation: hsa-modal-spring .27s cubic-bezier(.2,.8,.25,1.18) both; }
.toast.show { animation: hsa-toast-pop .24s cubic-bezier(.2,.8,.25,1.2) both; }

/* OS accessibility preference: preserve the exact final state without motion. */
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
/* v3.52 additive interaction motion END */
'''
change("</style>", ANIMATION_CSS + "</style>")

for name in ["hisaab_v3.html", "Hisaab-Pro-v3.52.html"]:
    (ROOT / name).write_text(s, encoding="utf-8")

compat = """/* Exact v3.52 animation-only reversal: retain every immutable v3.51 byte. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{createHash}=require('node:crypto');
const BASE_SHA=""" + json.dumps(BASE_SHA) + """;
const hooks=""" + json.dumps(hooks, ensure_ascii=False, indent=2) + """;
const digest=text=>createHash('sha256').update(text).digest('hex');
function withoutUiAnimations(source){
 if(!source.includes('const APP_VERSION = "3.52";'))return source;
 const baseline=fs.readFileSync(path.join(__dirname,'..','Hisaab-Pro-v3.51.html'),'utf8');
 assert.equal(digest(baseline),BASE_SHA,'immutable v3.51 archive');
 for(const[from,to,count]of [...hooks].reverse()){
  assert.equal(source.split(from).length-1,count,'exact v3.52 animation hook: '+from.slice(0,100));
  source=source.split(from).join(to);
 }
 assert.equal(digest(source),BASE_SHA,'every v3.51 backup, data, cloud, finance, Attendance, Stock, PDF and UI byte');
 return source;
}
module.exports={withoutUiAnimations,hooks,BASE_SHA};
"""
(ROOT / "tests/ui-animations-v3.52-compat.js").write_text(compat, encoding="utf-8")
print("v3.52:", len(hooks), "counted animation-only hooks;", len(s.encode("utf-8")),
      "bytes; SHA256", hashlib.sha256(s.encode()).hexdigest())

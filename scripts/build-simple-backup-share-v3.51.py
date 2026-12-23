#!/usr/bin/env python3
"""Build v3.51 from immutable v3.50 with a no-OAuth share/download backup action."""
from pathlib import Path
import hashlib
import json

ROOT = Path(__file__).resolve().parent.parent
BASE = ROOT / "Hisaab-Pro-v3.50.html"
BASE_SHA = "a104e296d621d84f75f66a288ab3320f4a3a7b4be3035bdffeb8d555663e18d3"
source = BASE.read_bytes()
assert hashlib.sha256(source).hexdigest() == BASE_SHA, "immutable v3.50 archive changed"
s = source.decode("utf-8")
hooks = []


def change(old, new, count=1):
    global s
    found = s.count(old)
    assert found == count, (old[:180], found, count)
    s = s.replace(old, new)
    hooks.append([new, old, count])


change('const APP_VERSION = "3.50";', 'const APP_VERSION = "3.51";')

# Put the no-OAuth, user-controlled option first in Settings so a first-time
# user does not need Google Cloud credentials just to save a backup.
change('''        '<button class="btn" data-act="exportData">⤓ Backup (JSON)</button>'+
        '<button class="btn" data-act="importData">⤒ Restore</button>'+''', '''        '<button class="btn primary" data-act="shareBackup">↗ Share / save backup</button>'+
        '<button class="btn" data-act="exportData">⤓ Download JSON</button>'+
        '<button class="btn" data-act="importData">⤒ Restore</button>'+''', count=2)
change('''        '<button class="btn danger" data-act="wipeData">🗑 Erase all data</button>'+
      '</div></div>'+''', '''        '<button class="btn danger" data-act="wipeData">🗑 Erase all data</button>'+
        '<div class="banner info" style="margin:5px 0 0;width:100%"><span>📤</span><div style="font-size:12px">Supported phone par Share sheet khulegi: Google Drive chunein aur Save confirm karein; har Google account ke liye repeat. Share unavailable ho to JSON download karke Drive me manually upload karein. Hisaab me free, no OAuth; Drive storage limits apply. JSON encrypted nahi hai—Drive account secure rakhein. Sirf is browser ka saved Hisaab data (inline photos/logo samet)—separate reports/downloads/device files nahi. Manual snapshot, automatic nahi.</div></div>'+
      '</div></div>'+''', count=2)

# Add a native share-sheet path for phones, with a regular JSON download fallback.
change('''function exportData() {
  const blob = new Blob([JSON.stringify(Store.data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = "hisaab-backup-" + new Date().toISOString().slice(0, 10) + ".json";
  document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 1500);
  toast("Backup downloaded", "ok");
}
function importData() {''', '''function exportData() {
  const blob = new Blob([JSON.stringify(Store.data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = "hisaab-backup-" + new Date().toISOString().slice(0, 10) + ".json";
  document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 1500);
  toast("JSON backup downloaded — Drive me manually upload karein", "ok");
}
async function shareBackup() {
  let file = null;
  try {
    if (typeof File === "function") {
      const stamp = new Date().toISOString().replace(/[:.]/g, "-");
      file = new File([JSON.stringify(Store.data, null, 2)], "hisaab-backup-" + stamp + ".json", { type: "application/json" });
    }
    if (file && navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title: "Hisaab data backup", text: "Hisaab JSON backup — choose Drive and confirm saving." });
      toast("Share done — chosen app me file save confirm kar lein", "ok");
      return true;
    }
  } catch (error) {
    if (error && error.name === "AbortError") {
      toast("Share cancel hua — koi backup share nahi hua", "warn");
      return false;
    }
  }
  exportData();
  return false;
}
function importData() {''')

# Add explicit action dispatch and expose the function for focused offline tests.
change('''    case "exportData": exportData(); break;''', '''    case "shareBackup": shareBackup(); break;
    case "exportData": exportData(); break;''')
change('''window.Hisaab = { Store, calc, monthMeta, PdfDoc, inWords, UI, render, seasonalAnimations: SeasonalAnimations, go, Cloud, Recovery, DriveMirror,''', '''window.Hisaab = { Store, calc, monthMeta, PdfDoc, inWords, UI, render, seasonalAnimations: SeasonalAnimations, go, Cloud, Recovery, DriveMirror, shareBackup,''')

# Explain that this release's easy option is intentionally manual and needs no OAuth.
old_release_note = '''      'v3.50 — <b style="color:var(--ink)">Automatic Google Drive backup</b>: Link multiple Google accounts to this Hisaab login.'''
new_release_note = '''      'v3.51 — <b style="color:var(--ink)">Simple free manual backup</b>: Settings me Share / save backup dabayein. Supported phone browsers open a file share sheet: choose Google Drive and confirm save; repeat for each Google account. Unsupported browsers/desktops download JSON for manual Drive upload. No Hisaab OAuth or paid backup service; Google storage limits still apply. The JSON file is unencrypted, so secure the chosen Drive account. Snapshot has the Hisaab data currently saved in this browser, including inline logos/photos and locally saved unsynced changes. Files/data stored outside that saved Hisaab data, separate reports/downloads and recovery copies are not included; this is not automatic.<br>'+\n      'v3.50 — <b style="color:var(--ink)">Automatic Google Drive backup</b>: Link multiple Google accounts to this Hisaab login.'''
change(old_release_note, new_release_note)

for name in ["hisaab_v3.html", "Hisaab-Pro-v3.51.html"]:
    (ROOT / name).write_text(s, encoding="utf-8")

compat = """/* Exact v3.51 share-backup reversal: retain every immutable v3.50 byte. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{createHash}=require('node:crypto');
const BASE_SHA=""" + json.dumps(BASE_SHA) + """;
const hooks=""" + json.dumps(hooks, ensure_ascii=False, indent=2) + """;
const digest=text=>createHash('sha256').update(text).digest('hex');
function withoutShareBackup(source){
 if(!source.includes('const APP_VERSION = "3.51";'))return source;
 const baseline=fs.readFileSync(path.join(__dirname,'..','Hisaab-Pro-v3.50.html'),'utf8');
 assert.equal(digest(baseline),BASE_SHA,'immutable v3.50 archive');
 for(const[from,to,count]of [...hooks].reverse()){
  assert.equal(source.split(from).length-1,count,'exact v3.51 share-backup hook: '+from.slice(0,100));
  source=source.split(from).join(to);
 }
 assert.equal(digest(source),BASE_SHA,'every prior v3.50 data, cloud, Drive, finance, Attendance, Stock, PDF and UI byte');
 return source;
}
module.exports={withoutShareBackup,hooks,BASE_SHA};
"""
(ROOT / "tests/share-backup-v3.51-compat.js").write_text(compat, encoding="utf-8")
print("v3.51:", len(hooks), "counted share-backup hooks;", len(s.encode("utf-8")),
      "bytes; SHA256", hashlib.sha256(s.encode()).hexdigest())

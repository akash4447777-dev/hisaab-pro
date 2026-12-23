/* Exact v3.51 share-backup reversal: retain every immutable v3.50 byte. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{createHash}=require('node:crypto');
const BASE_SHA="a104e296d621d84f75f66a288ab3320f4a3a7b4be3035bdffeb8d555663e18d3";
const hooks=[
  [
    "const APP_VERSION = \"3.51\";",
    "const APP_VERSION = \"3.50\";",
    1
  ],
  [
    "        '<button class=\"btn primary\" data-act=\"shareBackup\">↗ Share / save backup</button>'+\n        '<button class=\"btn\" data-act=\"exportData\">⤓ Download JSON</button>'+\n        '<button class=\"btn\" data-act=\"importData\">⤒ Restore</button>'+",
    "        '<button class=\"btn\" data-act=\"exportData\">⤓ Backup (JSON)</button>'+\n        '<button class=\"btn\" data-act=\"importData\">⤒ Restore</button>'+",
    2
  ],
  [
    "        '<button class=\"btn danger\" data-act=\"wipeData\">🗑 Erase all data</button>'+\n        '<div class=\"banner info\" style=\"margin:5px 0 0;width:100%\"><span>📤</span><div style=\"font-size:12px\">Supported phone par Share sheet khulegi: Google Drive chunein aur Save confirm karein; har Google account ke liye repeat. Share unavailable ho to JSON download karke Drive me manually upload karein. Hisaab me free, no OAuth; Drive storage limits apply. JSON encrypted nahi hai—Drive account secure rakhein. Sirf is browser ka saved Hisaab data (inline photos/logo samet)—separate reports/downloads/device files nahi. Manual snapshot, automatic nahi.</div></div>'+\n      '</div></div>'+",
    "        '<button class=\"btn danger\" data-act=\"wipeData\">🗑 Erase all data</button>'+\n      '</div></div>'+",
    2
  ],
  [
    "function exportData() {\n  const blob = new Blob([JSON.stringify(Store.data, null, 2)], { type: \"application/json\" });\n  const url = URL.createObjectURL(blob);\n  const a = document.createElement(\"a\");\n  a.href = url; a.download = \"hisaab-backup-\" + new Date().toISOString().slice(0, 10) + \".json\";\n  document.body.appendChild(a); a.click();\n  setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 1500);\n  toast(\"JSON backup downloaded — Drive me manually upload karein\", \"ok\");\n}\nasync function shareBackup() {\n  let file = null;\n  try {\n    if (typeof File === \"function\") {\n      const stamp = new Date().toISOString().replace(/[:.]/g, \"-\");\n      file = new File([JSON.stringify(Store.data, null, 2)], \"hisaab-backup-\" + stamp + \".json\", { type: \"application/json\" });\n    }\n    if (file && navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {\n      await navigator.share({ files: [file], title: \"Hisaab data backup\", text: \"Hisaab JSON backup — choose Drive and confirm saving.\" });\n      toast(\"Share done — chosen app me file save confirm kar lein\", \"ok\");\n      return true;\n    }\n  } catch (error) {\n    if (error && error.name === \"AbortError\") {\n      toast(\"Share cancel hua — koi backup share nahi hua\", \"warn\");\n      return false;\n    }\n  }\n  exportData();\n  return false;\n}\nfunction importData() {",
    "function exportData() {\n  const blob = new Blob([JSON.stringify(Store.data, null, 2)], { type: \"application/json\" });\n  const url = URL.createObjectURL(blob);\n  const a = document.createElement(\"a\");\n  a.href = url; a.download = \"hisaab-backup-\" + new Date().toISOString().slice(0, 10) + \".json\";\n  document.body.appendChild(a); a.click();\n  setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 1500);\n  toast(\"Backup downloaded\", \"ok\");\n}\nfunction importData() {",
    1
  ],
  [
    "    case \"shareBackup\": shareBackup(); break;\n    case \"exportData\": exportData(); break;",
    "    case \"exportData\": exportData(); break;",
    1
  ],
  [
    "window.Hisaab = { Store, calc, monthMeta, PdfDoc, inWords, UI, render, seasonalAnimations: SeasonalAnimations, go, Cloud, Recovery, DriveMirror, shareBackup,",
    "window.Hisaab = { Store, calc, monthMeta, PdfDoc, inWords, UI, render, seasonalAnimations: SeasonalAnimations, go, Cloud, Recovery, DriveMirror,",
    1
  ],
  [
    "      'v3.51 — <b style=\"color:var(--ink)\">Simple free manual backup</b>: Settings me Share / save backup dabayein. Supported phone browsers open a file share sheet: choose Google Drive and confirm save; repeat for each Google account. Unsupported browsers/desktops download JSON for manual Drive upload. No Hisaab OAuth or paid backup service; Google storage limits still apply. The JSON file is unencrypted, so secure the chosen Drive account. Snapshot has the Hisaab data currently saved in this browser, including inline logos/photos and locally saved unsynced changes. Files/data stored outside that saved Hisaab data, separate reports/downloads and recovery copies are not included; this is not automatic.<br>'+\n      'v3.50 — <b style=\"color:var(--ink)\">Automatic Google Drive backup</b>: Link multiple Google accounts to this Hisaab login.",
    "      'v3.50 — <b style=\"color:var(--ink)\">Automatic Google Drive backup</b>: Link multiple Google accounts to this Hisaab login.",
    1
  ]
];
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

/* Exact v3.48 Attendance-recovery reversal: retain every immutable v3.47 byte. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{createHash}=require('node:crypto');
const BASE_SHA="a29470e45c5eda6ef740f818fc280768e128a1e858e259603fd21428e90a6b5b";
const hooks=[
  [
    "const APP_VERSION = \"3.48\";",
    "const APP_VERSION = \"3.47\";",
    1
  ],
  [
    "      'v3.48 — <b style=\"color:var(--ink)\">Attendance-safe storage checkpoints</b>: Attendance changes now save a compact, mergeable Attendance-only safety copy instead of duplicating large unrelated data/photos; downloads remain complete JSON backups. Atomic save/history protections stay on. All 38 seasonal effects, including screenshot-inspired snowdrift, remain opt-in with manual preview and 10-second default rotation. No weather/location requests or schema change.<br>'+",
    "      'v3.47 — <b style=\"color:var(--ink)\">Screenshot-inspired winter snowfall</b>: 38 opt-in seasonal/festival Canvas effects with a quiet starry snowfall, a softly drifting snow ridge and a Hide snow control, plus 10-second automatic rotation by default, manual preview, fresh-effect rotation and reduced-motion/visibility guards. Settings remain device-local; weather/location requests stay disabled. No business-data/cloud/JSON changes.<br>'+",
    1
  ],
  [
    "  captureAttendance(data, reason, scope) {\n    if (!data || Store.pristineDemo(data)) return true;\n    const attendance = syncClone(data.attendance || blankAttendance());\n    const hasAttendance = attendance.managers.length || attendance.records.length || attendance.history.length ||\n      syncStable(attendance.settings) !== syncStable(attDefaults());\n    if (!hasAttendance) return true;\n    const owner = scope === undefined ? Cloud.scope : scope, copies = this.list(owner);\n    if (copies.some((x) => x.scope === \"attendance\" && syncStable(x.payload && x.payload.attendance) === syncStable(attendance))) return true;\n    const copy = { id: uid(), at: Date.now(), reason, scope: \"attendance\", payload: { attendance } };\n    let next = [copy, ...copies].slice(0, 3);\n    while (next.length) {\n      try { localStorage.setItem(recoveryKey(owner), packLocal(next)); return true; }\n      catch (e) { if (next.length === 1) break; next.pop(); }\n    }\n    return false;\n  },\n  download(id) {\n",
    "  download(id) {\n",
    1
  ],
  [
    "  download(id) {\n    const copy = this.list().find((x) => x.id === id);\n    if (copy) {\n      const payload = copy.scope === \"attendance\" ? { ...syncClone(Store.data), attendance: syncClone(copy.payload.attendance) } : copy.payload;\n      const prefix = copy.scope === \"attendance\" ? \"hisaab-attendance-safety-copy-\" : \"hisaab-safety-copy-\";\n      downloadJson(payload, prefix + new Date(copy.at).toISOString().slice(0, 10) + \".json\");\n    }\n  },",
    "  download(id) {\n    const copy = this.list().find((x) => x.id === id);\n    if (copy) downloadJson(copy.payload, \"hisaab-safety-copy-\" + new Date(copy.at).toISOString().slice(0, 10) + \".json\");\n  },",
    1
  ],
  [
    "      const before = syncClone(Store.data);\n      const backedUp = copy.scope === \"attendance\" ? this.captureAttendance(before, \"Attendance recovery merge se pehle\") : this.capture(before, \"Safety copy jodne se pehle\");\n      if (!backedUp) return toast(\"Safety backup ke liye storage nahi — JSON download karein\", \"bad\");\n      const recovered = mergeSyncData(syncView(blankData()), syncView(Store.data), syncView(copy.payload), \"local\").data;\n      try { attValidate(recovered.attendance); if (copy.scope !== \"attendance\") stkRecoveryCheck(recovered, before, copy.payload); } catch (e) { toast(e.message, \"bad\"); return; }",
    "      const before = syncClone(Store.data);\n      if (!this.capture(before, \"Safety copy jodne se pehle\")) return toast(\"Safety backup ke liye storage nahi — JSON download karein\", \"bad\");\n      const recovered = mergeSyncData(syncView(blankData()), syncView(Store.data), syncView(copy.payload), \"local\").data;\n      try { attValidate(recovered.attendance); stkRecoveryCheck(recovered, before, copy.payload); } catch (e) { toast(e.message, \"bad\"); return; }",
    1
  ],
  [
    "      '<b>' + esc(copy.reason) + (copy.scope === \"attendance\" ? ' · Attendance-only copy' : '') + '</b><div class=\"muted\" style=\"font-size:12px\">' + esc(new Date(copy.at).toLocaleString(\"en-IN\")) + '<br>' +\n        esc(dataCountText(copy.payload)) + (copy.scope === \"attendance\" ? '<br>Other app data stays as currently saved; this copy can restore missing Attendance only.' : '') + '</div><div style=\"display:flex;gap:8px;margin-top:10px;flex-wrap:wrap\">' +",
    "      '<b>' + esc(copy.reason) + '</b><div class=\"muted\" style=\"font-size:12px\">' + esc(new Date(copy.at).toLocaleString(\"en-IN\")) + '<br>' +\n        esc(dataCountText(copy.payload)) + '</div><div style=\"display:flex;gap:8px;margin-top:10px;flex-wrap:wrap\">' +",
    1
  ],
  [
    "    if (!options.bootstrap && !options.attendanceSafetyCaptured && changed && previous && (options.checkpoint || removedRows(previous, this.data)) && !Recovery.capture(previous, \"Local restore/delete se pehle\")) {",
    "    if (!options.bootstrap && changed && previous && (options.checkpoint || removedRows(previous, this.data)) && !Recovery.capture(previous, \"Local restore/delete se pehle\")) {",
    1
  ],
  [
    "  if ((attBackupScope !== scope || checkpoint) && !Recovery.captureAttendance(before, \"Attendance automatic safety copy\")) throw new Error(\"Attendance safety copy could not be saved. Download JSON and free browser storage first.\");\n  try {\n    const value = fn(); attValidate(att());\n    if (!Store.save(false, { checkpoint: !!checkpoint, attendanceSafetyCaptured: true })) throw new Error(Cloud.lastError || \"Local save failed. Keep this page open and download a backup.\");",
    "  if ((attBackupScope !== scope || checkpoint) && !Recovery.capture(before, \"Attendance automatic safety copy\")) throw new Error(\"Safety copy could not be saved. Download JSON and free browser storage first.\");\n  try {\n    const value = fn(); attValidate(att());\n    if (!Store.save(false, { checkpoint: !!checkpoint })) throw new Error(Cloud.lastError || \"Local save failed. Keep this page open and download a backup.\");",
    1
  ]
];
const digest=text=>createHash('sha256').update(text).digest('hex');
function withoutAttendanceRecovery(source){
 if(!source.includes('const APP_VERSION = "3.48";'))return source;
 const baseline=fs.readFileSync(path.join(__dirname,'..','Hisaab-Pro-v3.47.html'),'utf8');
 assert.equal(digest(baseline),BASE_SHA,'immutable v3.47 archive');
 for(const[from,to,count]of [...hooks].reverse()){
  assert.equal(source.split(from).length-1,count,'exact v3.48 Attendance safety hook: '+from.slice(0,100));
  source=source.split(from).join(to);
 }
 assert.equal(digest(source),BASE_SHA,'EVERY immutable v3.47 business-data, finance, Stock, sync, PDF, animation, font and UI byte');
 return source;
}
module.exports={withoutAttendanceRecovery,hooks,BASE_SHA};

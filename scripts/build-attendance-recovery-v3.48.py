#!/usr/bin/env python3
"""Build v3.48 from immutable v3.47 with compact, Attendance-scoped safety copies."""
from pathlib import Path
import hashlib
import json

ROOT = Path(__file__).resolve().parent.parent
BASE = ROOT / "Hisaab-Pro-v3.47.html"
BASE_SHA = "a29470e45c5eda6ef740f818fc280768e128a1e858e259603fd21428e90a6b5b"
source = BASE.read_bytes()
assert hashlib.sha256(source).hexdigest() == BASE_SHA, "immutable v3.47 base changed"
s = source.decode("utf-8")
hooks = []


def change(old, new, count=1):
    global s
    found = s.count(old)
    assert found == count, (old[:180], found, count)
    s = s.replace(old, new)
    hooks.append([new, old, count])


change('const APP_VERSION = "3.47";', 'const APP_VERSION = "3.48";')
old_intro = next(line for line in s.splitlines() if 'v3.47 — <b style="color:var(--ink)">' in line)
new_intro = (
    "      'v3.48 — <b style=\"color:var(--ink)\">Attendance-safe storage checkpoints</b>: Attendance changes now save a compact, mergeable Attendance-only safety copy instead of duplicating large unrelated data/photos; downloads remain complete JSON backups. Atomic save/history protections stay on. All 38 seasonal effects, including screenshot-inspired snowdrift, remain opt-in with manual preview and 10-second default rotation. No weather/location requests or schema change.<br>'+"
)
change(old_intro, new_intro)

old = '  download(id) {\n'
new = '''  captureAttendance(data, reason, scope) {
    if (!data || Store.pristineDemo(data)) return true;
    const attendance = syncClone(data.attendance || blankAttendance());
    const hasAttendance = attendance.managers.length || attendance.records.length || attendance.history.length ||
      syncStable(attendance.settings) !== syncStable(attDefaults());
    if (!hasAttendance) return true;
    const owner = scope === undefined ? Cloud.scope : scope, copies = this.list(owner);
    if (copies.some((x) => x.scope === "attendance" && syncStable(x.payload && x.payload.attendance) === syncStable(attendance))) return true;
    const copy = { id: uid(), at: Date.now(), reason, scope: "attendance", payload: { attendance } };
    let next = [copy, ...copies].slice(0, 3);
    while (next.length) {
      try { localStorage.setItem(recoveryKey(owner), packLocal(next)); return true; }
      catch (e) { if (next.length === 1) break; next.pop(); }
    }
    return false;
  },
  download(id) {
'''
change(old, new)

old = '''  download(id) {
    const copy = this.list().find((x) => x.id === id);
    if (copy) downloadJson(copy.payload, "hisaab-safety-copy-" + new Date(copy.at).toISOString().slice(0, 10) + ".json");
  },'''
new = '''  download(id) {
    const copy = this.list().find((x) => x.id === id);
    if (copy) {
      const payload = copy.scope === "attendance" ? { ...syncClone(Store.data), attendance: syncClone(copy.payload.attendance) } : copy.payload;
      const prefix = copy.scope === "attendance" ? "hisaab-attendance-safety-copy-" : "hisaab-safety-copy-";
      downloadJson(payload, prefix + new Date(copy.at).toISOString().slice(0, 10) + ".json");
    }
  },'''
change(old, new)

old = '''      const before = syncClone(Store.data);
      if (!this.capture(before, "Safety copy jodne se pehle")) return toast("Safety backup ke liye storage nahi — JSON download karein", "bad");
      const recovered = mergeSyncData(syncView(blankData()), syncView(Store.data), syncView(copy.payload), "local").data;
      try { attValidate(recovered.attendance); stkRecoveryCheck(recovered, before, copy.payload); } catch (e) { toast(e.message, "bad"); return; }'''
new = '''      const before = syncClone(Store.data);
      const backedUp = copy.scope === "attendance" ? this.captureAttendance(before, "Attendance recovery merge se pehle") : this.capture(before, "Safety copy jodne se pehle");
      if (!backedUp) return toast("Safety backup ke liye storage nahi — JSON download karein", "bad");
      const recovered = mergeSyncData(syncView(blankData()), syncView(Store.data), syncView(copy.payload), "local").data;
      try { attValidate(recovered.attendance); if (copy.scope !== "attendance") stkRecoveryCheck(recovered, before, copy.payload); } catch (e) { toast(e.message, "bad"); return; }'''
change(old, new)

old = '''      '<b>' + esc(copy.reason) + '</b><div class="muted" style="font-size:12px">' + esc(new Date(copy.at).toLocaleString("en-IN")) + '<br>' +
        esc(dataCountText(copy.payload)) + '</div><div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap">' +'''
new = '''      '<b>' + esc(copy.reason) + (copy.scope === "attendance" ? ' · Attendance-only copy' : '') + '</b><div class="muted" style="font-size:12px">' + esc(new Date(copy.at).toLocaleString("en-IN")) + '<br>' +
        esc(dataCountText(copy.payload)) + (copy.scope === "attendance" ? '<br>Other app data stays as currently saved; this copy can restore missing Attendance only.' : '') + '</div><div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap">' +'''
change(old, new)

old = '    if (!options.bootstrap && changed && previous && (options.checkpoint || removedRows(previous, this.data)) && !Recovery.capture(previous, "Local restore/delete se pehle")) {'
new = '    if (!options.bootstrap && !options.attendanceSafetyCaptured && changed && previous && (options.checkpoint || removedRows(previous, this.data)) && !Recovery.capture(previous, "Local restore/delete se pehle")) {'
change(old, new)

old = '''  if ((attBackupScope !== scope || checkpoint) && !Recovery.capture(before, "Attendance automatic safety copy")) throw new Error("Safety copy could not be saved. Download JSON and free browser storage first.");
  try {
    const value = fn(); attValidate(att());
    if (!Store.save(false, { checkpoint: !!checkpoint })) throw new Error(Cloud.lastError || "Local save failed. Keep this page open and download a backup.");'''
new = '''  if ((attBackupScope !== scope || checkpoint) && !Recovery.captureAttendance(before, "Attendance automatic safety copy")) throw new Error("Attendance safety copy could not be saved. Download JSON and free browser storage first.");
  try {
    const value = fn(); attValidate(att());
    if (!Store.save(false, { checkpoint: !!checkpoint, attendanceSafetyCaptured: true })) throw new Error(Cloud.lastError || "Local save failed. Keep this page open and download a backup.");'''
change(old, new)

for name in ["hisaab_v3.html", "Hisaab-Pro-v3.48.html"]:
    (ROOT / name).write_text(s, encoding="utf-8")

compat = """/* Exact v3.48 Attendance-recovery reversal: retain every immutable v3.47 byte. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{createHash}=require('node:crypto');
const BASE_SHA=""" + json.dumps(BASE_SHA) + """;
const hooks=""" + json.dumps(hooks, ensure_ascii=False, indent=2) + """;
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
"""
(ROOT / "tests/attendance-recovery-v3.48-compat.js").write_text(compat, encoding="utf-8")
print("v3.48:", len(hooks), "counted safety/version hooks;", len(s.encode("utf-8")),
      "bytes; SHA256", hashlib.sha256(s.encode()).hexdigest())

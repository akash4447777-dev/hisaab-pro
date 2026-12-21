#!/usr/bin/env python3
"""Build v3.49 from immutable v3.48 with IndexedDB-backed cloud recovery fallback."""
from pathlib import Path
import hashlib
import json

ROOT = Path(__file__).resolve().parent.parent
BASE = ROOT / "Hisaab-Pro-v3.48.html"
BASE_SHA = "87520f7dbe39654cac50ea93c4679ddb60adb14c2b47b5b6e6d14aff214f8601"
source = BASE.read_bytes()
assert hashlib.sha256(source).hexdigest() == BASE_SHA, "immutable v3.48 base changed"
s = source.decode("utf-8")
hooks = []


def change(old, new, count=1):
    global s
    found = s.count(old)
    assert found == count, (old[:180], found, count)
    s = s.replace(old, new)
    hooks.append([new, old, count])


change('const APP_VERSION = "3.48";', 'const APP_VERSION = "3.49";')
old_intro = next(line for line in s.splitlines() if 'v3.48 — <b style="color:var(--ink)">' in line)
new_intro = (
    "      'v3.49 — <b style=\"color:var(--ink)\">Cloud recovery storage fallback</b>: If localStorage is too full for a required pre-write safety copy, keep the copy in this browser’s IndexedDB and continue only after that durable write succeeds. Recovery copies remain private to this browser/account and visible/downloadable; cloud writes still stop if the backup cannot be saved. No Google/Supabase credentials or schema changes.<br>'+"
)
change(old_intro, new_intro)

idb_helpers = r'''const RECOVERY_DB_NAME = "hisaabPro.recovery.v1";
const RECOVERY_DB_STORE = "copies";
function recoveryErrorText(error, fallback) {
  if (!error) return fallback;
  const detail = error && error.message ? error.message : fallback;
  return (error.name && error.name !== "Error" ? error.name + ": " : "") + detail;
}
function recoveryDbOpen() {
  return new Promise((resolve, reject) => {
    if (!window.indexedDB) return reject(new Error("Browser IndexedDB available nahi — external JSON backup banayein."));
    let request;
    try { request = window.indexedDB.open(RECOVERY_DB_NAME, 1); }
    catch (e) { reject(e); return; }
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(RECOVERY_DB_STORE)) db.createObjectStore(RECOVERY_DB_STORE, { keyPath: "id" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("Expanded browser recovery storage open nahi hua."));
    request.onblocked = () => reject(new Error("Browser recovery storage doosre tab me busy hai — tab refresh karke retry karein."));
  });
}
function recoveryDbList(owner) {
  const account = owner || "local";
  return recoveryDbOpen().then((db) => new Promise((resolve, reject) => {
    let tx, result = [];
    try { tx = db.transaction(RECOVERY_DB_STORE, "readonly"); }
    catch (e) { db.close(); reject(e); return; }
    const req = tx.objectStore(RECOVERY_DB_STORE).getAll();
    req.onsuccess = () => {
      result = (req.result || []).filter((copy) => copy.owner === account).map((copy) => {
        const clean = { ...copy, backend: "indexeddb" }; delete clean.owner; return clean;
      });
    };
    req.onerror = () => reject(req.error || new Error("Expanded recovery copy read nahi hui."));
    tx.oncomplete = () => { db.close(); resolve(result); };
    tx.onerror = () => { db.close(); reject(tx.error || new Error("Expanded recovery list read nahi hui.")); };
    tx.onabort = () => { db.close(); reject(tx.error || new Error("Expanded recovery list abort ho gayi.")); };
  }));
}
function recoveryDbReplace(owner, copies) {
  const account = owner || "local";
  return recoveryDbOpen().then((db) => new Promise((resolve, reject) => {
    let tx, failure = null;
    try { tx = db.transaction(RECOVERY_DB_STORE, "readwrite"); }
    catch (e) { db.close(); reject(e); return; }
    const store = tx.objectStore(RECOVERY_DB_STORE), req = store.getAll();
    req.onsuccess = () => {
      try {
        (req.result || []).filter((copy) => copy.owner === account).forEach((copy) => store.delete(copy.id));
        copies.forEach((copy) => {
          const saved = syncClone(copy); delete saved.owner; delete saved.backend;
          store.put({ ...saved, owner: account, backend: "indexeddb" });
        });
      } catch (e) { failure = e; try { tx.abort(); } catch (ignored) {} }
    };
    req.onerror = () => { failure = req.error; try { tx.abort(); } catch (ignored) {} };
    tx.oncomplete = () => { db.close(); resolve(true); };
    tx.onerror = () => { db.close(); reject(failure || tx.error || new Error("Expanded recovery copy save nahi hui.")); };
    tx.onabort = () => { db.close(); reject(failure || tx.error || new Error("Expanded recovery copy save abort ho gayi.")); };
  }));
}
'''
change('function syncCollections(d) {', idb_helpers + '\nfunction syncCollections(d) {')

old_capture_full = '''  capture(data, reason, scope) {
    if (!data || !hasUserData(data) || Store.pristineDemo(data)) return true;
    const owner = scope === undefined ? Cloud.scope : scope, copies = this.list(owner);
    if (copies.some((x) => samePayload(x.payload, data))) return true;
    const copy = { id: uid(), at: Date.now(), reason, payload: syncClone(data) };
    let next = [copy, ...copies].slice(0, 3);
    while (next.length) {
      try { localStorage.setItem(recoveryKey(owner), packLocal(next)); return true; }
      catch (e) { if (next.length === 1) break; next.pop(); }
    }
    return false;
  },'''
new_capture_full = '''  capture(data, reason, scope) {
    this.lastError = "";
    if (!data || !hasUserData(data) || Store.pristineDemo(data)) return true;
    const owner = scope === undefined ? Cloud.scope : scope, copies = this.list(owner);
    if (copies.some((x) => x.scope !== "attendance" && samePayload(x.payload, data))) return true;
    const copy = { id: uid(), at: Date.now(), reason, payload: syncClone(data) };
    let next = [copy, ...copies].slice(0, 3);
    while (next.length) {
      try { localStorage.setItem(recoveryKey(owner), packLocal(next)); this.lastError = ""; return true; }
      catch (e) { this.lastError = recoveryErrorText(e, "Browser local recovery copy save nahi hui."); if (next.length === 1) break; next.pop(); }
    }
    return false;
  },'''
change(old_capture_full, new_capture_full)

old_capture_att = '''  captureAttendance(data, reason, scope) {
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
new_capture_att = '''  captureAttendance(data, reason, scope) {
    this.lastError = "";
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
      try { localStorage.setItem(recoveryKey(owner), packLocal(next)); this.lastError = ""; return true; }
      catch (e) { this.lastError = recoveryErrorText(e, "Attendance local recovery copy save nahi hui."); if (next.length === 1) break; next.pop(); }
    }
    return false;
  },
  async listAll(scope) {
    const owner = scope === undefined ? Cloud.scope : scope, local = this.list(owner);
    this.lastError = "";
    if (!window.indexedDB) return local;
    try {
      const expanded = await recoveryDbList(owner), byId = new Map();
      [...local, ...expanded].forEach((copy) => { if (copy && copy.id) byId.set(copy.id, copy); });
      return [...byId.values()].sort((a, b) => Number(b.at) - Number(a.at)).slice(0, 3);
    } catch (e) {
      this.lastError = recoveryErrorText(e, "Expanded recovery copies read nahi hui.");
      return local;
    }
  },
  async captureAsync(data, reason, scope) {
    if (!data || !hasUserData(data) || Store.pristineDemo(data)) { this.lastError = ""; return true; }
    if (this.capture(data, reason, scope)) return true;
    const owner = scope === undefined ? Cloud.scope : scope, localError = this.lastError;
    let localRaw = null;
    try { localRaw = localStorage.getItem(recoveryKey(owner)); } catch (ignored) {}
    try {
      const [local, expanded] = await Promise.all([Promise.resolve(this.list(owner)), recoveryDbList(owner)]);
      const existing = [...expanded, ...local].find((copy) => copy.scope !== "attendance" && samePayload(copy.payload, data));
      const backup = existing
        ? { ...existing, at: Date.now(), reason }
        : { id: uid(), at: Date.now(), reason, payload: syncClone(data) };
      const others = new Map();
      [...expanded, ...local].forEach((copy) => { if (copy && copy.id && copy.id !== backup.id) others.set(copy.id, copy); });
      const next = [backup, ...[...others.values()].sort((a, b) => Number(b.at) - Number(a.at))].slice(0, 3);
      await recoveryDbReplace(owner, next);
      try { if (localRaw !== null && localStorage.getItem(recoveryKey(owner)) === localRaw) localStorage.removeItem(recoveryKey(owner)); } catch (ignored) {}
      this.lastError = "";
      return true;
    } catch (e) {
      this.lastError = "local recovery save failed (" + (localError || "localStorage write refused") + "); IndexedDB fallback failed (" + recoveryErrorText(e, "Expanded browser recovery storage save nahi hui.") + ")";
      return false;
    }
  },
  async captureAttendanceAsync(data, reason, scope) {
    if (this.captureAttendance(data, reason, scope)) return true;
    if (!data || Store.pristineDemo(data)) return true;
    const owner = scope === undefined ? Cloud.scope : scope, localError = this.lastError;
    const attendance = syncClone(data.attendance || blankAttendance());
    let localRaw = null;
    try { localRaw = localStorage.getItem(recoveryKey(owner)); } catch (ignored) {}
    try {
      const [local, expanded] = await Promise.all([Promise.resolve(this.list(owner)), recoveryDbList(owner)]);
      const existing = [...expanded, ...local].find((copy) => copy.scope === "attendance" && syncStable(copy.payload && copy.payload.attendance) === syncStable(attendance));
      const backup = existing
        ? { ...existing, at: Date.now(), reason, scope: "attendance", payload: { attendance } }
        : { id: uid(), at: Date.now(), reason, scope: "attendance", payload: { attendance } };
      const others = new Map();
      [...expanded, ...local].forEach((copy) => { if (copy && copy.id && copy.id !== backup.id) others.set(copy.id, copy); });
      const next = [backup, ...[...others.values()].sort((a, b) => Number(b.at) - Number(a.at))].slice(0, 3);
      await recoveryDbReplace(owner, next);
      try { if (localRaw !== null && localStorage.getItem(recoveryKey(owner)) === localRaw) localStorage.removeItem(recoveryKey(owner)); } catch (ignored) {}
      this.lastError = "";
      return true;
    } catch (e) {
      this.lastError = "local Attendance recovery save failed (" + (localError || "localStorage write refused") + "); IndexedDB fallback failed (" + recoveryErrorText(e, "Expanded browser recovery storage save nahi hui.") + ")";
      return false;
    }
  },
  download(id) {
'''
change(old_capture_att, new_capture_att)

old_download = '''  download(id) {
    const copy = this.list().find((x) => x.id === id);
    if (copy) {
      const payload = copy.scope === "attendance" ? { ...syncClone(Store.data), attendance: syncClone(copy.payload.attendance) } : copy.payload;
      const prefix = copy.scope === "attendance" ? "hisaab-attendance-safety-copy-" : "hisaab-safety-copy-";
      downloadJson(payload, prefix + new Date(copy.at).toISOString().slice(0, 10) + ".json");
    }
  },'''
new_download = '''  async download(id) {
    const owner = Cloud.scope;
    try {
      const copy = (await this.listAll(owner)).find((x) => x.id === id);
      if (owner !== Cloud.scope) return toast("Account badal gaya — backup download cancel hai", "bad");
      if (!copy) return toast("Safety copy nahi mili — current JSON backup download karein", "bad");
      const payload = copy.scope === "attendance" ? { ...syncClone(Store.data), attendance: syncClone(copy.payload.attendance) } : copy.payload;
      const prefix = copy.scope === "attendance" ? "hisaab-attendance-safety-copy-" : "hisaab-safety-copy-";
      downloadJson(payload, prefix + new Date(copy.at).toISOString().slice(0, 10) + ".json");
    } catch (e) { toast(e && e.message || "Safety copy download nahi hui", "bad"); }
  },'''
change(old_download, new_download)

old_merge = '''  merge(id) {
    const copy = this.list().find((x) => x.id === id), owner = Cloud.scope;
    if (!copy) return;
    confirmDialog("Safety copy se data jodein?", "Is copy ki missing entries wapas judengi. Maujooda matching entries ke values nahi badlenge. Sync me conflict hua to alag choice aayegi.", "Data jodo", () => {
      if (owner !== Cloud.scope) return toast("Account badal gaya — purani recovery choice cancel hai", "bad");
      const before = syncClone(Store.data);
      const backedUp = copy.scope === "attendance" ? this.captureAttendance(before, "Attendance recovery merge se pehle") : this.capture(before, "Safety copy jodne se pehle");
      if (!backedUp) return toast("Safety backup ke liye storage nahi — JSON download karein", "bad");
      const recovered = mergeSyncData(syncView(blankData()), syncView(Store.data), syncView(copy.payload), "local").data;
      try { attValidate(recovered.attendance); if (copy.scope !== "attendance") stkRecoveryCheck(recovered, before, copy.payload); } catch (e) { toast(e.message, "bad"); return; }
      Store.data = normalizeData(recovered);
      if (!Store.save()) { Store.data = before; return; }
      render(); toast("Safety copy ka data jod diya — cloud status check karein", "ok");
    });
  },'''
new_merge = '''  merge(id) {
    const owner = Cloud.scope;
    const show = (copy) => {
      if (owner !== Cloud.scope) return toast("Account badal gaya — purani recovery choice cancel hai", "bad");
      if (!copy) return toast("Safety copy nahi mili — current JSON backup download karein", "bad");
      confirmDialog("Safety copy se data jodein?", "Is copy ki missing entries wapas judengi. Maujooda matching entries ke values nahi badlenge. Sync me conflict hua to alag choice aayegi.", "Data jodo", () => {
        if (owner !== Cloud.scope) return toast("Account badal gaya — purani recovery choice cancel hai", "bad");
        const beforeRef = Store.data, before = syncClone(Store.data), beforeRaw = JSON.stringify(Store.data), version = Cloud.editVersion;
        const applyRecovery = () => {
          if (owner !== Cloud.scope || Store.data !== beforeRef || Cloud.editVersion !== version || JSON.stringify(Store.data) !== beforeRaw)
            return toast("Backup ke dauran account/data badla — recovery merge cancel hai; dobara try karein", "bad");
          const recovered = mergeSyncData(syncView(blankData()), syncView(Store.data), syncView(copy.payload), "local").data;
          try { attValidate(recovered.attendance); if (copy.scope !== "attendance") stkRecoveryCheck(recovered, before, copy.payload); } catch (e) { toast(e.message, "bad"); return; }
          Store.data = normalizeData(recovered);
          if (!Store.save()) { Store.data = before; return; }
          render(); toast("Safety copy ka data jod diya — cloud status check karein", "ok");
        };
        const backedUp = copy.scope === "attendance" ? this.captureAttendance(before, "Attendance recovery merge se pehle") : this.capture(before, "Safety copy jodne se pehle");
        if (backedUp) return applyRecovery();
        const fallback = copy.scope === "attendance" ? this.captureAttendanceAsync(before, "Attendance recovery merge se pehle") : this.captureAsync(before, "Safety copy jodne se pehle");
        fallback.then((ok) => {
          if (!ok) return toast("Safety backup nahi ban paayi: " + this.lastError + " — pehle JSON backup download karein", "bad");
          applyRecovery();
        }).catch((e) => toast(e && e.message || "Recovery merge nahi hua", "bad"));
      });
    };
    const local = this.list(owner).find((x) => x.id === id);
    if (local) return show(local);
    if (!window.indexedDB) return show(null);
    this.listAll(owner).then((copies) => show(copies.find((x) => x.id === id))).catch((e) => {
      if (owner === Cloud.scope) toast(e && e.message || "Safety copy read nahi hui", "bad");
    });
  },'''
change(old_merge, new_merge)

old_open = '''  open() {
    const copies = this.list();
    openModal('<div class="modal" style="max-width:620px"><div class="modal-h"><div><h3>🛟 Data safety copies</h3>' +
      '<p>Sirf is browser/account ki copies. Pehle se har jagah delete ho chuka data inke bina wapas nahi aa sakta.</p></div><button class="x" data-act="closeModal">✕</button></div>' +
      '<div class="modal-b">' + (copies.length ? copies.map((copy) => '<div class="card" style="padding:12px;margin-bottom:10px">' +
        '<b>' + esc(copy.reason) + (copy.scope === "attendance" ? ' · Attendance-only copy' : '') + '</b><div class="muted" style="font-size:12px">' + esc(new Date(copy.at).toLocaleString("en-IN")) + '<br>' +
        esc(dataCountText(copy.payload)) + (copy.scope === "attendance" ? '<br>Other app data stays as currently saved; this copy can restore missing Attendance only.' : '') + '</div><div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap">' +
        '<button class="btn sm" data-act="recoveryDownload" data-id="' + esc(copy.id) + '">⤓ JSON backup</button>' +
        '<button class="btn sm primary" data-act="recoveryMerge" data-id="' + esc(copy.id) + '">Missing data jodo</button></div></div>').join("") :
        '<p>Abhi koi safety copy nahi. Naye cloud/import/delete changes se pehle copy automatically banegi. Purana JSON backup ho to Restore se khol sakte hain.</p>') +
      '</div><div class="modal-f"><button class="btn" data-act="exportData">⤓ Current data backup</button><button class="btn" data-act="closeModal">Band karo</button></div></div>');
  }
};'''
new_open = '''  copyCards(copies) {
    const warning = this.lastError ? '<div class="banner warn" style="font-size:12px;margin-bottom:10px">Expanded recovery storage list nahi padh paayi: ' + esc(this.lastError) + '</div>' : "";
    return warning + (copies.length ? copies.map((copy) => '<div class="card" style="padding:12px;margin-bottom:10px">' +
      '<b>' + esc(copy.reason) + (copy.scope === "attendance" ? ' · Attendance-only copy' : '') + '</b><div class="muted" style="font-size:12px">' + esc(new Date(copy.at).toLocaleString("en-IN")) + '<br>' +
      esc(dataCountText(copy.payload)) + (copy.scope === "attendance" ? '<br>Other app data stays as currently saved; this copy can restore missing Attendance only.' : '') +
      (copy.backend === "indexeddb" ? '<br>Saved in expanded browser recovery storage (IndexedDB).' : '') + '</div><div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap">' +
      '<button class="btn sm" data-act="recoveryDownload" data-id="' + esc(copy.id) + '">⤓ JSON backup</button>' +
      '<button class="btn sm primary" data-act="recoveryMerge" data-id="' + esc(copy.id) + '">Missing data jodo</button></div></div>').join("") :
      '<p>Abhi koi safety copy nahi. Naye cloud/import/delete changes se pehle copy automatically banegi. Purana JSON backup ho to Restore se khol sakte hain.</p>');
  },
  open() {
    const owner = Cloud.scope, token = uid(); this.openToken = token; this.lastError = "";
    openModal('<div class="modal" style="max-width:620px"><div class="modal-h"><div><h3>🛟 Data safety copies</h3>' +
      '<p>Sirf is browser/account ki copies. Pehle se har jagah delete ho chuka data inke bina wapas nahi aa sakta.</p></div><button class="x" data-act="closeModal">✕</button></div>' +
      '<div class="modal-b"><div id="recoveryCopies">' + this.copyCards(this.list(owner)) + '</div></div>' +
      '<div class="modal-f"><button class="btn" data-act="exportData">⤓ Current data backup</button><button class="btn" data-act="closeModal">Band karo</button></div></div>');
    if (!window.indexedDB) return;
    this.listAll(owner).then((copies) => {
      if (owner !== Cloud.scope || this.openToken !== token) return;
      const list = typeof document !== "undefined" && document.getElementById("recoveryCopies");
      if (list) list.innerHTML = this.copyCards(copies);
    }).catch((e) => {
      if (owner !== Cloud.scope || this.openToken !== token) return;
      this.lastError = recoveryErrorText(e, "Recovery list load nahi hui.");
      const list = typeof document !== "undefined" && document.getElementById("recoveryCopies");
      if (list) list.innerHTML = this.copyCards(this.list(owner));
    });
  }
};'''
change(old_open, new_open)

# Cloud account adoption and sync work are async, so use the durable fallback there.
change('const current = syncClone(Store.data), cached = this.readCache(nextScope);',
       'const currentRef = Store.data, currentRaw = JSON.stringify(Store.data), currentVersion = this.editVersion;\n    const current = syncClone(Store.data), cached = this.readCache(nextScope);')
change('if (oldScope !== nextScope && !Recovery.capture(current, "Account login se pehle", oldScope)) throw new Error("Account badalne se pehle backup nahi ban paya. JSON download karein.");',
       'if (oldScope !== nextScope && !await Recovery.captureAsync(current, "Account login se pehle", oldScope)) throw new Error("Account badalne se pehle backup nahi ban paya: " + Recovery.lastError + ". JSON download karein.");\n    if (Store.data !== currentRef || this.editVersion !== currentVersion || JSON.stringify(Store.data) !== currentRaw) throw new Error("Backup ke dauran local data badla — account switch cancel hai; dobara try karein.");')

old_apply = '''  applyMerged(data, base, stamp, dirty, ctx) {
    if (!this.current(ctx)) return false;
    const before = syncClone(Store.data), old = { base: this.base, stamp: this.stamp, dirty: this.dirty, lastSync: this.lastSync };
    attValidate(data.attendance); stkValidate(stkData(data));
    const next = normalizeData(data);
    if (before.settings && before.settings.theme) next.settings.theme = before.settings.theme;
    if (($("#overlay") || ssaHasDraft()) && !samePayload(before, next)) {
      const error = new Error("Editor/dialog khula hai — uske stale draft par cloud changes apply nahi kiye. Close/Save ke baad sync retry hoga.");
      error.code = "EDITOR_OPEN"; throw error;
    }
    if (!samePayload(before, next) && !Recovery.capture(before, "Cloud sync se pehle")) throw new Error("Safety backup ke liye storage nahi. Current JSON backup lekar jagah khaali karein.");
    this.base = syncClone(base); this.stamp = stamp; this.dirty = dirty;
    if (!dirty) this.lastSync = Date.parse(stamp) || Date.now();
    Store.data = next;
    if (!this.persist(Store.data, true)) { Store.data = before; Object.assign(this, old); throw new Error("Cloud data browser me save nahi hua — purana data safe rakha hai"); }
    Store.remember();
    if (!samePayload(before, next)) render();
    return true;
  },'''
new_apply = '''  async applyMerged(data, base, stamp, dirty, ctx) {
    if (!this.current(ctx)) return false;
    const beforeRef = Store.data, before = syncClone(Store.data), beforeRaw = JSON.stringify(Store.data), version = this.editVersion;
    const old = { base: this.base, stamp: this.stamp, dirty: this.dirty, lastSync: this.lastSync };
    attValidate(data.attendance); stkValidate(stkData(data));
    const next = normalizeData(data);
    if (before.settings && before.settings.theme) next.settings.theme = before.settings.theme;
    if (($("#overlay") || ssaHasDraft()) && !samePayload(before, next)) {
      const error = new Error("Editor/dialog khula hai — uske stale draft par cloud changes apply nahi kiye. Close/Save ke baad sync retry hoga.");
      error.code = "EDITOR_OPEN"; throw error;
    }
    if (!samePayload(before, next) && !await Recovery.captureAsync(before, "Cloud sync se pehle")) {
      const error = new Error("Cloud sync se pehle local safety copy nahi ban paayi: " + Recovery.lastError + ". Current JSON backup download karein.");
      error.code = "RECOVERY_STORAGE"; throw error;
    }
    if (!this.current(ctx)) return false;
    if (Store.data !== beforeRef || this.editVersion !== version || JSON.stringify(Store.data) !== beforeRaw) {
      const error = new Error("Local data backup ke dauran badla — cloud update abhi apply nahi hua; sync dobara try hoga.");
      error.code = "LOCAL_CHANGED"; throw error;
    }
    if (($("#overlay") || ssaHasDraft()) && !samePayload(before, next)) {
      const error = new Error("Editor/dialog khula hai — uske stale draft par cloud changes apply nahi kiye. Close/Save ke baad sync retry hoga.");
      error.code = "EDITOR_OPEN"; throw error;
    }
    this.base = syncClone(base); this.stamp = stamp; this.dirty = dirty;
    if (!dirty) this.lastSync = Date.parse(stamp) || Date.now();
    Store.data = next;
    if (!this.persist(Store.data, true)) { Store.data = before; Object.assign(this, old); throw new Error("Cloud data browser me save nahi hua — purana data safe rakha hai"); }
    Store.remember();
    if (!samePayload(before, next)) render();
    return true;
  },'''
change(old_apply, new_apply)

change('if (result.conflicts.length && !Recovery.capture(rdata, "Cloud values — conflict se pehle")) throw new Error("Conflict backup save nahi hua — overwrite roka gaya");',
       'if (result.conflicts.length && !await Recovery.captureAsync(rdata, "Cloud values — conflict se pehle")) { const error = new Error("Cloud conflict backup nahi ban paayi: " + Recovery.lastError + " — overwrite roka gaya"); error.code = "RECOVERY_STORAGE"; throw error; }')
change('''          this.applyMerged(result.data, rdata, remote && remote.updated_at || null, false, ctx);
          this._pending = null; this.retryDelay = 2000; this.setStatus("synced"); return true;''',
       '''          if (!await this.applyMerged(result.data, rdata, remote && remote.updated_at || null, false, ctx)) return false;
          this._pending = null; this.retryDelay = 2000; this.setStatus("synced"); return true;''')
change('''          this.applyMerged(result.data, rdata, null, false, ctx);
          this._pending = null; this.setStatus("synced"); return true;''',
       '''          if (!await this.applyMerged(result.data, rdata, null, false, ctx)) return false;
          this._pending = null; this.setStatus("synced"); return true;''')
change('''        if (remote && !Recovery.capture(rdata, "Cloud write se pehle")) throw new Error("Cloud pre-write backup save nahi hui — overwrite roka gaya");
        this.applyMerged(result.data, rdata, remote && remote.updated_at || null, true, ctx);''',
       '''        if (remote && !await Recovery.captureAsync(rdata, "Cloud write se pehle")) { const error = new Error("Cloud pre-write backup save nahi hui: " + Recovery.lastError + " — overwrite roka gaya"); error.code = "RECOVERY_STORAGE"; throw error; }
        if (!await this.applyMerged(result.data, rdata, remote && remote.updated_at || null, true, ctx)) return false;''')
change('''        this.applyMerged(Store.data, sent, data.updated_at || updatedAt, dirty, ctx);
        this._pending = null;''',
       '''        if (!await this.applyMerged(Store.data, sent, data.updated_at || updatedAt, dirty, ctx)) return false;
        this._pending = null;''')

old_catch = '''      const code = e && e.code;
      const msg = code === "42501" || code === "PGRST301" ? "Cloud permission/session error — Supabase RLS/setup check karein; local data safe hai." :
        e && e.message || "Cloud sync fail — local data safe, retry pending";
      this.setStatus(this.status === "storage" ? "storage" : code === "EDITOR_OPEN" ? "pending" : "offline", msg);'''
new_catch = '''      const code = e && e.code;
      const msg = code === "42501" || code === "PGRST301" ? "Cloud permission/session error — Supabase RLS/setup check karein; local data safe hai." :
        e && e.message || "Cloud sync fail — local data safe, retry pending";
      const backupBlocked = code === "RECOVERY_STORAGE" || code === "QuotaExceededError";
      this.setStatus(this.status === "storage" || backupBlocked ? "storage" : code === "EDITOR_OPEN" || code === "LOCAL_CHANGED" ? "pending" : "offline", msg);'''
change(old_catch, new_catch)

for name in ["hisaab_v3.html", "Hisaab-Pro-v3.49.html"]:
    (ROOT / name).write_text(s, encoding="utf-8")

compat = """/* Exact v3.49 Cloud-recovery reversal: retain every immutable v3.48 byte. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{createHash}=require('node:crypto');
const BASE_SHA=""" + json.dumps(BASE_SHA) + """;
const hooks=""" + json.dumps(hooks, ensure_ascii=False, indent=2) + """;
const digest=text=>createHash('sha256').update(text).digest('hex');
function withoutCloudRecovery(source){
 if(!source.includes('const APP_VERSION = "3.49";'))return source;
 const baseline=fs.readFileSync(path.join(__dirname,'..','Hisaab-Pro-v3.48.html'),'utf8');
 assert.equal(digest(baseline),BASE_SHA,'immutable v3.48 archive');
 for(const[from,to,count]of [...hooks].reverse()){
  assert.equal(source.split(from).length-1,count,'exact v3.49 cloud recovery hook: '+from.slice(0,100));
  source=source.split(from).join(to);
 }
 assert.equal(digest(source),BASE_SHA,'EVERY immutable v3.48 business-data, finance, Attendance, Stock, sync, PDF, animation, font and UI byte');
 return source;
}
module.exports={withoutCloudRecovery,hooks,BASE_SHA};
"""
(ROOT / "tests/cloud-recovery-v3.49-compat.js").write_text(compat, encoding="utf-8")
print("v3.49:", len(hooks), "counted cloud-recovery hooks;", len(s.encode("utf-8")),
      "bytes; SHA256", hashlib.sha256(s.encode()).hexdigest())

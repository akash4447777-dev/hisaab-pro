#!/usr/bin/env python3
"""Build v3.50 from immutable v3.49 with optional private Google Drive mirrors."""
from pathlib import Path
import hashlib
import json

ROOT = Path(__file__).resolve().parent.parent
BASE = ROOT / "Hisaab-Pro-v3.49.html"
BASE_SHA = "4ae72c6d0663e1bbff182b190756c2092ed5aa8ccd055d00441f776d4dde7a5d"
source = BASE.read_bytes()
assert hashlib.sha256(source).hexdigest() == BASE_SHA, "immutable v3.49 base changed"
s = source.decode("utf-8")
hooks = []


def change(old, new, count=1):
    global s
    found = s.count(old)
    assert found == count, (old[:180], found, count)
    s = s.replace(old, new)
    hooks.append([new, old, count])


change('const APP_VERSION = "3.49";', 'const APP_VERSION = "3.50";')
old_intro = next(line for line in s.splitlines() if 'v3.49 — <b style="color:var(--ink)">' in line)
new_intro = (
    "      'v3.50 — <b style=\"color:var(--ink)\">Automatic Google Drive backup</b>: Link multiple Google accounts to this Hisaab login. Each gets one private, app-created JSON copy of the latest Supabase-merged business data, including the saved company logo, Canteen bill photos and Stock photos. Every confirmed Hisaab cloud sync automatically queues each Drive copy within about 100 ms after the safe cloud-save debounce; actual upload still depends on internet and Google response times. Offline or unresolved changes wait until Hisaab confirms the merged cloud data; each Drive account reports its own status and can retry independently. Drive is a one-way mirror: existing Drive files are never scanned or deleted, Drive edits never replace Hisaab, and Hisaab overwrites edits to its own backup on the next mirror. Local theme/seasonal settings and downloaded reports are not mirrored. OAuth refresh tokens stay encrypted in Supabase server storage, not the browser. Setup requires Google OAuth and the included Supabase migration/functions; no credentials or live accounts are changed by this build.<br>'+\n"
    "      'v3.49 — <b style=\"color:var(--ink)\">Cloud recovery storage fallback</b>: If localStorage is too full for a required pre-write safety copy, keep the copy in this browser’s IndexedDB and continue only after that durable write succeeds. Recovery copies remain private to this browser/account and visible/downloadable; cloud writes still stop if the backup cannot be saved. No Google/Supabase credentials or schema changes.<br>'+"
)
change(old_intro, new_intro)

# Add a separate Drive status/control card beneath the existing Supabase sync card.
old_cloud_return = '''  return '<div class="card" style="margin-top:14px"><div class="card-h"><div><h3>Cloud login &amp; device sync</h3>' +
    '<div class="sub">Same data har device par — phone, laptop, tablet</div></div>' +
    '<div data-cloud-badge></div></div><div class="card-b">' + inner +
    '<div style="margin-top:12px"><button class="btn sm" data-act="recoveryOpen">🛟 Data safety copies</button></div></div></div>';
}'''
new_cloud_return = '''  return '<div class="card" style="margin-top:14px"><div class="card-h"><div><h3>Cloud login &amp; device sync</h3>' +
    '<div class="sub">Same data har device par — phone, laptop, tablet</div></div>' +
    '<div data-cloud-badge></div></div><div class="card-b">' + inner +
    '<div style="margin-top:12px"><button class="btn sm" data-act="recoveryOpen">🛟 Data safety copies</button></div></div></div>' + googleDriveSettingsCard();
}'''
change(old_cloud_return, new_cloud_return)

# Keep Drive progress independent of the Supabase save/ACK state.
change('''  resetSession() {
    this.epoch++; clearTimeout(this.pushTimer); this.pushTimer = null;
    this.ready = false; this.busy = false; this.task = null; this._pending = null; this.retryDelay = 2000;
  },''', '''  resetSession() {
    this.epoch++; clearTimeout(this.pushTimer); this.pushTimer = null;
    DriveMirror.reset();
    this.ready = false; this.busy = false; this.task = null; this._pending = null; this.retryDelay = 2000;
  },''')
change('''      if (session && session.user) { await this.beginAccount(session.user); showLogin(false); return await this.syncNow(); }''', '''      if (session && session.user) {
        await this.beginAccount(session.user); showLogin(false);
        const ok = await this.syncNow();
        DriveMirror.bootstrap();
        return ok;
      }''')
change('''  async afterLogin() {
    showLogin(false);
    const ok = await this.syncNow();
    render();''', '''  async afterLogin() {
    showLogin(false);
    const ok = await this.syncNow();
    DriveMirror.bootstrap();
    render();''')
change('''          this._pending = null; this.retryDelay = 2000; this.setStatus("synced"); return true;''', '''          this._pending = null; this.retryDelay = 2000; this.setStatus("synced"); DriveMirror.schedule(100); return true;''')
change('''        if (!dirty) { this.retryDelay = 2000; this.setStatus("synced"); return true; }''', '''        if (!dirty) { this.retryDelay = 2000; this.setStatus("synced"); DriveMirror.schedule(100); return true; }''')

# Insert the browser-side coordinator: OAuth is initiated only from Settings;
# it never stores access/refresh tokens and never calls Drive directly.
drive_module = r'''const DRIVE_APP_ORIGIN = "https://akash4447777-dev.github.io";
const DRIVE_FUNCTION = "hisaab-drive";
let driveOAuthReturn = "";
try {
  const callbackUrl = new URL(window.location.href), callbackResult = callbackUrl.searchParams.get("hisaab_drive");
  if (callbackResult === "connected" || callbackResult === "error") {
    driveOAuthReturn = callbackResult;
    callbackUrl.searchParams.delete("hisaab_drive");
    window.history.replaceState(window.history.state, "", callbackUrl.pathname + callbackUrl.search + callbackUrl.hash);
  }
} catch (ignored) {}

const DriveMirror = {
  connections: [], available: null, status: "idle", lastError: "", busy: false,
  epoch: 0, timer: null, task: null, retryDelay: 2000, retryCount: 0, returnToastShown: false,
  reset() {
    this.epoch++; clearTimeout(this.timer); this.timer = null; this.task = null;
    this.connections = []; this.available = null; this.status = "idle"; this.lastError = "";
    this.busy = false; this.retryDelay = 2000; this.retryCount = 0;
  },
  publish() {
    updateCloudBadge();
    if (UI && UI.view === "settings" && !$("#overlay")) render();
  },
  async request(action, extra) {
    const client = Cloud.client, scope = Cloud.scope;
    if (!Cloud.user || !client || !client.functions || typeof client.functions.invoke !== "function")
      throw new Error("Google Drive mirroring needs a signed-in Hisaab account and the deployed Drive Edge Function.");
    const result = await client.functions.invoke(DRIVE_FUNCTION, { body: { action, ...(extra || {}) } });
    if (scope !== Cloud.scope || client !== Cloud.client) return null;
    if (result && result.error) throw new Error(result.error.message || "Hisaab Drive function is unavailable");
    if (!result || !result.data) throw new Error("Hisaab Drive service returned no status");
    return result.data;
  },
  async bootstrap() {
    if (!Cloud.user || !Cloud.client || !Cloud.client.functions || typeof Cloud.client.functions.invoke !== "function") return false;
    if (this.task) return this.task;
    const scope = Cloud.scope, epoch = this.epoch;
    this.status = "checking"; this.lastError = ""; this.publish();
    const task = (async () => {
      try {
        const data = await this.request("connections");
        if (!data || scope !== Cloud.scope || epoch !== this.epoch) return false;
        this.available = true; this.connections = Array.isArray(data.connections) ? data.connections : [];
        this.status = this.connections.length ? "ready" : "none"; this.lastError = "";
        this.publish();
        if (driveOAuthReturn && !this.returnToastShown) {
          this.returnToastShown = true;
          toast(driveOAuthReturn === "connected" ? "Google Drive account linked · Hisaab mirror checking" : "Google Drive link could not be completed · retry from Settings", driveOAuthReturn === "connected" ? "ok" : "bad");
          driveOAuthReturn = "";
        }
        if (this.connections.length && Cloud.status === "synced" && !Cloud.dirty && !Cloud._pending) this.schedule(100);
        return true;
      } catch (error) {
        if (scope !== Cloud.scope || epoch !== this.epoch) return false;
        this.available = false; this.status = "unavailable";
        this.lastError = error && error.message ? error.message : "Google Drive service is not configured for this Supabase project";
        this.publish();
        if (driveOAuthReturn && !this.returnToastShown) {
          this.returnToastShown = true;
          toast("Google Drive authorization returned, but the Hisaab Drive service is unavailable · check setup", "bad");
          driveOAuthReturn = "";
        }
        return false;
      } finally { if (this.task === task) this.task = null; }
    })();
    this.task = task;
    return task;
  },
  schedule(delay) {
    if (!Cloud.user || Cloud.status !== "synced" || Cloud.dirty || Cloud._pending || !this.connections.length || this.busy) return;
    clearTimeout(this.timer);
    this.status = "pending"; this.publish();
    this.timer = setTimeout(() => { this.timer = null; this.syncNow(false); }, Math.max(100, Number(delay) || 150));
  },
  async syncNow(manual) {
    if (this.task && this.busy) return this.task;
    if (!Cloud.user || !this.connections.length) return this.bootstrap();
    if (Cloud.status !== "synced" || Cloud.dirty || Cloud._pending) {
      this.status = "waiting"; this.lastError = "First confirm the Hisaab Supabase sync; Drive mirrors only the resolved cloud snapshot."; this.publish();
      return false;
    }
    clearTimeout(this.timer); this.timer = null;
    const scope = Cloud.scope, epoch = this.epoch, cloudSyncAtStart = Cloud.lastSync;
    this.busy = true; this.status = "syncing"; this.lastError = ""; this.publish();
    const task = (async () => {
      try {
        const data = await this.request("mirror");
        if (!data || scope !== Cloud.scope || epoch !== this.epoch) return false;
        if (Array.isArray(data.accounts)) this.connections = data.accounts;
        const failed = this.connections.filter((account) => account.status === "error");
        const waiting = this.connections.filter((account) => account.status === "waiting");
        this.status = failed.length ? "error" : waiting.length ? "waiting" : "synced";
        this.lastError = failed.length ? failed[0].error || "One or more Google accounts need attention." : "";
        if (!failed.length) { this.retryCount = 0; this.retryDelay = 2000; }
        this.publish();
        if (failed.length && !manual && this.retryCount < 5) {
          const wait = this.retryDelay; this.retryDelay = Math.min(this.retryDelay * 2, 60000); this.retryCount++;
          this.timer = setTimeout(() => { this.timer = null; this.syncNow(false); }, wait);
        }
        if (manual) toast(failed.length ? "Google Drive mirror incomplete · check each account; Supabase data is safe" : waiting.length ? "Drive linked · waiting for the first Hisaab cloud snapshot" : "All connected Google Drive mirrors are current ✔", failed.length ? "bad" : "ok");
        return failed.length === 0;
      } catch (error) {
        if (scope !== Cloud.scope || epoch !== this.epoch) return false;
        this.status = "error"; this.lastError = error && error.message ? error.message : "Google Drive mirror failed; Supabase data is unchanged.";
        this.publish();
        if (!manual && this.retryCount < 5) {
          const wait = this.retryDelay; this.retryDelay = Math.min(this.retryDelay * 2, 60000); this.retryCount++;
          this.timer = setTimeout(() => { this.timer = null; this.syncNow(false); }, wait);
        }
        if (manual) toast("Drive mirror failed · Supabase data is unchanged; retry from Settings", "bad");
        return false;
      } finally {
        if (scope === Cloud.scope && epoch === this.epoch) {
          this.busy = false;
          if (this.task === task) this.task = null;
          this.publish();
          // A cloud push can complete while a Drive upload is in flight. Its
          // schedule() is ignored while busy; queue exactly one fresh mirror
          // after the confirmed Hisaab revision changes, never an idle loop.
          if (Cloud.lastSync !== cloudSyncAtStart && Cloud.status === "synced" && !Cloud.dirty && !Cloud._pending)
            this.schedule(100);
        }
      }
    })();
    this.task = task;
    return task;
  },
  async connect() {
    if (!Cloud.user) { toast("Pehle Hisaab account me sign in karein", "bad"); return false; }
    if (window.location.protocol !== "https:" || window.location.origin !== DRIVE_APP_ORIGIN || !window.location.pathname.startsWith("/hisaab-pro/")) {
      toast("Google Drive linking ke liye Hisaab ko official HTTPS GitHub Pages release par kholein; local file mode supported nahi", "bad");
      return false;
    }
    if (!Cloud.ready || Cloud.status !== "synced" || Cloud.dirty || Cloud._pending) {
      const ok = await Cloud.syncNow();
      if (!ok || !Cloud.user || Cloud.status !== "synced" || Cloud.dirty || Cloud._pending) {
        toast("Pehle Hisaab cloud sync confirm karein; unresolved local/cloud data Drive par upload nahi hua", "bad");
        return false;
      }
    }
    const scope = Cloud.scope, epoch = this.epoch;
    this.busy = true; this.publish();
    try {
      const returnUrl = window.location.origin + window.location.pathname;
      const data = await this.request("connect", { returnUrl });
      if (!data || scope !== Cloud.scope || epoch !== this.epoch) return false;
      const authorization = new URL(data.authorizationUrl);
      if (authorization.origin !== "https://accounts.google.com") throw new Error("Google authorization URL is invalid");
      window.location.assign(authorization.toString());
      return true;
    } catch (error) {
      if (scope === Cloud.scope && epoch === this.epoch) {
        this.available = false; this.status = "unavailable";
        this.lastError = error && error.message ? error.message : "Google Drive could not be connected";
        this.publish(); toast("Google Drive connection setup failed · check the setup guide and Supabase function deployment", "bad");
      }
      return false;
    } finally { if (scope === Cloud.scope && epoch === this.epoch) { this.busy = false; this.publish(); } }
  },
  async disconnect(connectionId) {
    if (!Cloud.user || !connectionId) return false;
    const scope = Cloud.scope, epoch = this.epoch;
    this.busy = true; this.publish();
    try {
      await this.request("unlink", { connectionId });
      if (scope !== Cloud.scope || epoch !== this.epoch) return false;
      this.connections = this.connections.filter((account) => account.id !== connectionId);
      this.status = this.connections.length ? "ready" : "none";
      this.publish(); toast("Google account disconnected · its existing Hisaab JSON file remains in Drive", "ok");
      if (this.connections.length) this.schedule(100);
      return true;
    } catch (error) {
      if (scope === Cloud.scope && epoch === this.epoch) {
        this.lastError = error && error.message ? error.message : "Google account could not be disconnected";
        this.status = "error"; this.publish(); toast("Google account disconnect failed · retry while online", "bad");
      }
      return false;
    } finally { if (scope === Cloud.scope && epoch === this.epoch) { this.busy = false; this.publish(); } }
  }
};

function googleDriveSettingsCard() {
  let body = "";
  if (!Cloud.configured()) {
    body = '<div class="banner info" style="margin:0"><span>🔒</span><div>Google Drive mirror Supabase Hisaab login se linked hai. Pehle Cloud login configure karein.</div></div>';
  } else if (!Cloud.user) {
    body = '<div class="banner info" style="margin:0"><span>🔑</span><div>Google account ko is Hisaab login se jodne ke liye pehle Hisaab me sign in karein.</div></div>';
  } else {
    const status = DriveMirror.available === false ? '<div class="banner warn" style="margin:0 0 10px">Drive backend setup complete nahi hai: ' + esc(DriveMirror.lastError || "Edge Function missing") + '</div>' :
      DriveMirror.status === "checking" ? '<div class="muted" style="font-size:12px;margin-bottom:9px">Checking private Drive connections…</div>' : "";
    const rows = DriveMirror.connections.map((account) => {
      let detail = "Waiting for first Hisaab cloud snapshot";
      if (account.status === "error") detail = account.lastError || account.error || "Needs attention · retry from Drive mirror";
      else if (DriveMirror.status === "syncing") detail = "Automatically uploading latest Hisaab data…";
      else if (DriveMirror.status === "pending") detail = "Automatic Drive backup queued…";
      else if (account.status === "synced" && account.lastSyncedAt) detail = "Synced " + new Date(account.lastSyncedAt).toLocaleString("en-IN");
      else if (account.status === "waiting" && account.lastError) detail = account.lastError;
      return '<div style="display:flex;gap:10px;align-items:center;justify-content:space-between;flex-wrap:wrap;border:1px solid var(--line);border-radius:10px;padding:10px;margin-top:8px">' +
        '<div style="min-width:0;overflow-wrap:anywhere"><b>' + esc(account.email || "Google account") + '</b><div class="muted" style="font-size:11.5px;margin-top:3px">' + esc(detail) + '</div></div>' +
        '<button class="btn sm danger" data-act="driveDisconnect" data-id="' + esc(account.id) + '"' + (DriveMirror.busy ? ' disabled' : '') + '>Disconnect</button></div>';
    }).join("");
    const controls = DriveMirror.available === false
      ? '<button class="btn sm" data-act="driveCheck">↻ Check setup</button>'
      : '<button class="btn sm primary" data-act="driveConnect"' + (DriveMirror.busy ? ' disabled' : '') + '>＋ Connect Google account</button>' +
        '<button class="btn sm" data-act="driveRefresh"' + (DriveMirror.busy || !DriveMirror.connections.length ? ' disabled' : '') + '>↻ Mirror now</button>';
    body = status + (rows || '<div class="muted" style="font-size:12px;margin:0 0 10px">No Google accounts connected yet.</div>') +
      '<div style="display:flex;gap:7px;flex-wrap:wrap;margin-top:10px">' + controls + '</div>' +
      '<div class="banner info" style="margin:12px 0 0"><span>🛡️</span><div style="font-size:12px">Every linked Google account is automatically updated within seconds after each confirmed Hisaab cloud sync. This includes the full business payload, saved logos, embedded Canteen / Stock photos, and new fields stored in that payload. The normal cloud-save debounce and network/Google response still apply; offline or conflicted changes wait for a safe Hisaab sync. Hisaab checks each account separately. Drive is backup-only and is not scanned; disconnect stops future updates but leaves its file. Manual Drive edits are overwritten by the next mirror; restore through Hisaab JSON Restore. Device-only preferences and temporary downloaded reports are not included.</div></div>';
  }
  return '<div class="card" style="margin-top:14px"><div class="card-h"><div><h3>Google Drive mirrors</h3><div class="sub">Automatic private backup · one per connected Google account</div></div>' +
    '<a class="muted" style="font-size:11.5px" href="https://github.com/akash4447777-dev/hisaab-pro/blob/main/GOOGLE-DRIVE-MIRROR.md" target="_blank" rel="noopener">Setup guide</a></div><div class="card-b">' + body + '</div></div>';
}

'''
change('function conflictRows(pending) {', drive_module + 'function conflictRows(pending) {')

# Recheck Drive automatically after connectivity or app-resume if bootstrap previously failed.
change('''window.addEventListener("online", () => { if (Cloud.user && !Cloud._pending) Cloud.syncNow(); });''', '''window.addEventListener("online", () => {
  if (Cloud.user && !Cloud._pending) {
    Cloud.syncNow();
    if (DriveMirror.available !== true) DriveMirror.bootstrap();
  }
});''')
change('''window.addEventListener("focus", () => { Cloud.maybePull(); });''', '''window.addEventListener("focus", () => {
  Cloud.maybePull();
  if (Cloud.user && DriveMirror.available !== true) DriveMirror.bootstrap();
});''')
change('''document.addEventListener("visibilitychange", () => { if (!document.hidden) { try { Cloud.maybePull(); } catch (e) {} } });''', '''document.addEventListener("visibilitychange", () => {
  if (!document.hidden) {
    try { Cloud.maybePull(); } catch (e) {}
    if (Cloud.user && DriveMirror.available !== true) DriveMirror.bootstrap();
  }
});''')

# Add user-facing settings actions without tying them to the Supabase ACK.
change('''    case "lcMode": Cloud.mode = btn.dataset.mode; showLogin(true); break;''', '''    case "driveConnect": DriveMirror.connect(); break;
    case "driveCheck": DriveMirror.bootstrap(); break;
    case "driveRefresh": DriveMirror.syncNow(true); break;
    case "driveDisconnect": {
      const connectionId = btn.dataset.id;
      confirmDialog("Disconnect Google Drive account?", "Future Hisaab mirrors to this Google account will stop and its authorization token will be revoked. The existing private Hisaab JSON file stays in that Google Drive and is not deleted.", "Disconnect account", () => DriveMirror.disconnect(connectionId), true);
      break;
    }
    case "lcMode": Cloud.mode = btn.dataset.mode; showLogin(true); break;''')

# Expose only non-secret coordinator state for deterministic offline tests.
change('''window.Hisaab = { Store, calc, monthMeta, PdfDoc, inWords, UI, render, seasonalAnimations: SeasonalAnimations, go, Cloud, Recovery,''',
       '''window.Hisaab = { Store, calc, monthMeta, PdfDoc, inWords, UI, render, seasonalAnimations: SeasonalAnimations, go, Cloud, Recovery, DriveMirror,''')

for name in ["hisaab_v3.html", "Hisaab-Pro-v3.50.html"]:
    (ROOT / name).write_text(s, encoding="utf-8")

compat = """/* Exact v3.50 Drive-mirror reversal: retain every immutable v3.49 byte. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{createHash}=require('node:crypto');
const BASE_SHA=""" + json.dumps(BASE_SHA) + """;
const hooks=""" + json.dumps(hooks, ensure_ascii=False, indent=2) + """;
const digest=text=>createHash('sha256').update(text).digest('hex');
function withoutDriveMirror(source){
 if(!source.includes('const APP_VERSION = "3.50";'))return source;
 const baseline=fs.readFileSync(path.join(__dirname,'..','Hisaab-Pro-v3.49.html'),'utf8');
 assert.equal(digest(baseline),BASE_SHA,'immutable v3.49 archive');
 for(const[from,to,count]of [...hooks].reverse()){
  assert.equal(source.split(from).length-1,count,'exact v3.50 Drive mirror hook: '+from.slice(0,100));
  source=source.split(from).join(to);
 }
 assert.equal(digest(source),BASE_SHA,'EVERY immutable v3.49 business-data, finance, Attendance, Stock, sync, PDF, animation, font and UI byte');
 return source;
}
module.exports={withoutDriveMirror,hooks,BASE_SHA};
"""
(ROOT / "tests/drive-mirror-v3.50-compat.js").write_text(compat, encoding="utf-8")
print("v3.50:", len(hooks), "counted Drive-mirror hooks;", len(s.encode("utf-8")),
      "bytes; SHA256", hashlib.sha256(s.encode()).hexdigest())

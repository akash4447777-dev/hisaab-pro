/* v3.50 private Drive mirror: offline crypto/origin/state plus browser coordinator tests.
   No Google account, Supabase project, credential, or network request is used. */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { JSDOM, VirtualConsole } = require("jsdom");
const { withoutDriveMirror, hooks, BASE_SHA } = require("./drive-mirror-v3.50-compat");
const ROOT = path.join(__dirname, "..");
const RELEASE = fs.readFileSync(path.join(ROOT, "Hisaab-Pro-v3.50.html"), "utf8");
const ARCHIVE = fs.readFileSync(path.join(ROOT, "Hisaab-Pro-v3.50.html"), "utf8");
const BASELINE = fs.readFileSync(path.join(ROOT, "Hisaab-Pro-v3.49.html"), "utf8");
const TOKEN_KEY = Buffer.alloc(32, 0x31).toString("base64url");
const APP_ORIGIN = "https://akash4447777-dev.github.io";
const APP_URL = APP_ORIGIN + "/hisaab-pro/Hisaab-Pro-v3.50.html";

let core;
const delay = (ms = 0) => new Promise((resolve) => setTimeout(resolve, ms));
let passed = 0, failed = 0;
async function test(name, run) {
  try { await run(); passed++; console.log("  ✅ " + name); }
  catch (error) { failed++; console.error("  ❌ " + name + "\n     " + (error.stack || error.message)); }
}
function deferred() {
  let resolve, reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}

async function browser(options = {}) {
  const errors = [], calls = [], vc = new VirtualConsole();
  vc.on("jsdomError", (error) => { if (!/Not implemented: navigation/.test(error.message)) errors.push(error.message); });
  const dom = new JSDOM(RELEASE, {
    runScripts: "dangerously", pretendToBeVisual: true,
    url: options.url || APP_URL, virtualConsole: vc,
    beforeParse(window) {
      window.scrollTo = () => {};
      window.print = () => {};
      window.supabase = { createClient: () => ({}) };
    }
  });
  await delay(5);
  const H = dom.window.Hisaab;
  assert.ok(H, "Hisaab v3.50 must boot");
  const d = { dom, w: dom.window, H, errors, calls, response: options.response || {}, invoke: options.invoke,
    close() {
      clearTimeout(this.H.Cloud.pushTimer);
      this.H.DriveMirror.reset();
      this.dom.window.close();
    },
    account() {
      const client = {
        functions: {
          invoke: async (name, request) => {
            calls.push({ name, body: JSON.parse(JSON.stringify(request.body || {})) });
            if (options.invoke) return await options.invoke(name, request);
            const action = request.body.action;
            const value = typeof d.response[action] === "function" ? await d.response[action](request.body) : d.response[action];
            if (value instanceof Error) return { data: null, error: value };
            return { data: value || {}, error: null };
          }
        }
      };
      H.Cloud.cfg = { url: "https://example.supabase.co", key: "test-public-anon-key-not-a-secret" };
      H.Cloud.client = client; H.Cloud.user = { id: "hisaab-user-test", email: "owner@example.test" };
      H.Cloud.scope = "cloud-scope-test"; H.Cloud.ready = true;
      H.Cloud.status = "synced"; H.Cloud.dirty = false; H.Cloud._pending = null;
      H.Cloud.lastSync = 10; H.Cloud.offlineMode = false;
      return client;
    }
  };
  return d;
}

(async () => {
  core = await import("../supabase/functions/_shared/drive-core.mjs");
  console.log("\n▸ v3.50 private Google Drive mirror — local-only tests, no OAuth or Drive writes");

  await test("v3.50 build is reproducible against the immutable v3.49 archive", () => {
    assert.equal(crypto.createHash("sha256").update(BASELINE).digest("hex"), BASE_SHA);
    assert.equal(hooks.length, 14);
    assert.equal(withoutDriveMirror(RELEASE), BASELINE);
    assert.equal(RELEASE, ARCHIVE);
    assert.match(RELEASE, /const APP_VERSION = "3\.50";/);
    assert.match(RELEASE, /Google Drive mirrors/);
    assert.match(RELEASE, /this\.setStatus\("synced"\); DriveMirror\.schedule\(100\); return true;/,
      "confirmed Hisaab cloud-sync branches automatically queue a near-immediate Drive mirror");
  });

  await test("PKCE verifier/challenge and SHA-256 use the RFC 7636 S256 construction", async () => {
    const pair = await core.createPkcePair();
    assert.match(pair.verifier, /^[A-Za-z0-9_-]{43}$/);
    const expected = new Uint8Array(await crypto.webcrypto.subtle.digest("SHA-256", Buffer.from(pair.verifier)));
    assert.equal(pair.challenge, core.base64UrlEncode(expected));
    assert.equal(await core.sha256Hex("abc"), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
    assert.notEqual((await core.createPkcePair()).verifier, pair.verifier);
  });

  await test("refresh tokens are AES-256-GCM encrypted, versioned, randomized, and tamper/key sensitive", async () => {
    const a = await core.encryptRefreshToken("refresh-token-private-test", TOKEN_KEY);
    const b = await core.encryptRefreshToken("refresh-token-private-test", TOKEN_KEY);
    assert.match(a, /^v1\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/);
    assert.notEqual(a, b, "fresh nonce per encryption");
    assert.ok(!a.includes("refresh-token-private-test"));
    assert.equal(await core.decryptRefreshToken(a, TOKEN_KEY), "refresh-token-private-test");
    const bound = await core.encryptRefreshToken("bound-token", TOKEN_KEY, "hisaab-user:google-subject");
    assert.equal(await core.decryptRefreshToken(bound, TOKEN_KEY, "hisaab-user:google-subject"), "bound-token");
    await assert.rejects(() => core.decryptRefreshToken(bound, TOKEN_KEY, "another-hisaab-user:google-subject"));
    assert.equal(await core.decryptRefreshToken(await core.encryptRefreshToken("hex-key-test", "31".repeat(32)), "31".repeat(32)), "hex-key-test");
    await assert.rejects(() => core.decryptRefreshToken(a, Buffer.alloc(32, 0x32).toString("base64url")));
    const parts = a.split("."), last = parts[2];
    parts[2] = last.slice(0, -1) + (last.endsWith("A") ? "B" : "A");
    await assert.rejects(() => core.decryptRefreshToken(parts.join("."), TOKEN_KEY));
    await assert.rejects(() => core.encryptRefreshToken("x", Buffer.alloc(31).toString("base64url")), /32 bytes/);
    await assert.rejects(() => core.encryptRefreshToken("", TOKEN_KEY), /empty/);
  });

  await test("only the fixed HTTPS Hisaab release origin and known panel filenames can receive OAuth return", () => {
    assert.equal(core.safeHisaabReturnUrl(APP_URL, APP_ORIGIN), APP_URL);
    assert.equal(core.safeHisaabReturnUrl(APP_ORIGIN + "/hisaab-pro/hisaab_v3.html", APP_ORIGIN), APP_ORIGIN + "/hisaab-pro/hisaab_v3.html");
    assert.equal(core.safeHisaabReturnUrl(APP_ORIGIN + "/hisaab-pro/Hisaab-Pro-v3.50%20(1).html", APP_ORIGIN), APP_ORIGIN + "/hisaab-pro/Hisaab-Pro-v3.50%20(1).html");
    for (const bad of [
      "https://evil.example/hisaab-pro/Hisaab-Pro-v3.50.html",
      "http://akash4447777-dev.github.io/hisaab-pro/Hisaab-Pro-v3.50.html",
      APP_URL + "?next=https://evil.example",
      APP_URL + "#evil",
      APP_ORIGIN + "/hisaab-pro/other.html",
      APP_ORIGIN + "/hisaab-pro/%2e%2e/other.html",
      APP_ORIGIN + "/hisaab-pro/Hisaab-Pro-v3.50.html/extra",
      "https://user@akash4447777-dev.github.io/hisaab-pro/Hisaab-Pro-v3.50.html"
    ]) assert.throws(() => core.safeHisaabReturnUrl(bad, APP_ORIGIN), undefined, bad);
    assert.throws(() => core.safeHisaabReturnUrl(APP_URL, "http://akash4447777-dev.github.io"));
  });

  await test("Google authorization is exact-scope offline PKCE and appends no implicit Drive-wide scope", () => {
    const auth = new URL(core.googleAuthorizationUrl({
      clientId: "test-client-id.apps.googleusercontent.com",
      redirectUri: "https://example.supabase.co/functions/v1/hisaab-drive-callback",
      state: "one-time-random-state",
      challenge: "pkce-challenge"
    }));
    assert.equal(auth.origin, "https://accounts.google.com");
    assert.equal(auth.searchParams.get("scope"), "openid email https://www.googleapis.com/auth/drive.file");
    assert.equal(auth.searchParams.get("access_type"), "offline");
    assert.equal(auth.searchParams.get("code_challenge_method"), "S256");
    assert.equal(auth.searchParams.get("code_challenge"), "pkce-challenge");
    assert.equal(auth.searchParams.get("state"), "one-time-random-state");
    assert.equal(auth.searchParams.has("prompt"), true);
    assert.throws(() => core.googleAuthorizationUrl({}), /incomplete/);
  });

  await test("one Drive snapshot retains business modules and embedded images without mutating cloud state", () => {
    const payload = {
      settings: { theme: "dark", demo: true, companyLogo: "data:image/png;base64,logo", stockInventory: {
        products: [{ id: "product-1", photoId: "stock-photo-1" }], transactions: [{ id: "stock-1" }], history: [],
        images: [{ id: "stock-photo-1", data: "data:image/jpeg;base64,stock" }]
      } },
      workers: [{ id: "w1", name: "Employee" }], records: [{ id: "salary-1" }],
      canteen: { demo: true, entries: [{ id: "bill-1", photo: "data:image/jpeg;base64,bill" }], rates: [{ id: "r1" }], log: [{ id: "l1" }], parties: [{ id: "p1" }] },
      attendance: { managers: [{ id: "manager-1" }], records: [{ id: "attendance-1" }], rules: { late: 7 } },
      futureFeature: { files: [{ name: "next-module-attachment.bin", content: "data:application/octet-stream;base64,ZXhhbXBsZQ==" }] },
      _sync: { revision: "server-only-revision", cleared: false }
    };
    const before = JSON.stringify(payload), result = JSON.parse(core.driveSnapshotJson(payload));
    assert.equal(JSON.stringify(payload), before);
    assert.equal("_sync" in result, false);
    assert.equal(result.settings.theme, undefined);
    assert.equal(result.settings.demo, undefined);
    assert.equal(result.canteen.demo, undefined);
    assert.equal(result.settings.companyLogo, "data:image/png;base64,logo");
    assert.equal(result.canteen.entries[0].photo, "data:image/jpeg;base64,bill");
    assert.equal(result.settings.stockInventory.images[0].data, "data:image/jpeg;base64,stock");
    assert.equal(result.attendance.records[0].id, "attendance-1");
    assert.equal(result.canteen.parties[0].id, "p1");
    assert.equal(result.workers[0].id, "w1");
    assert.equal(result.records[0].id, "salary-1");
    assert.equal(result.futureFeature.files[0].content, "data:application/octet-stream;base64,ZXhhbXBsZQ==",
      "future app fields and inline file data remain in the whole-payload mirror");
    assert.throws(() => core.driveSnapshotJson({ workers: {}, records: [] }), /invalid/);
    assert.throws(() => core.driveSnapshotJson([]), /invalid/);
  });

  await test("OAuth return flag is allowlisted and public errors never echo provider text", () => {
    assert.equal(core.appendDriveResult(APP_URL, "connected"), APP_URL + "?hisaab_drive=connected");
    assert.equal(core.appendDriveResult(APP_URL, "anything"), APP_URL + "?hisaab_drive=error");
    assert.doesNotMatch(core.publicError("SECRET-provider-description"), /SECRET|provider-description/);
    assert.match(core.publicError("REAUTH_REQUIRED"), /Reconnect/);
  });

  await test("browser Drive section is separate from Supabase login and documents exclusions", async () => {
    const d = await browser();
    try {
      d.H.Cloud.cfg = { url: "https://example.supabase.co", key: "test-public-anon-key-not-a-secret" };
      d.H.go("settings");
      const root = d.w.document.getElementById("viewRoot").innerHTML;
      assert.match(root, /Google Drive mirrors/);
      assert.match(root, /first sign in|sign in/i);
      d.H.Cloud.user = { id: "hisaab-user-test", email: "owner@example.test" };
      d.H.go("settings");
      const signedInRoot = d.w.document.getElementById("viewRoot").innerHTML;
      assert.match(signedInRoot, /Automatic private backup/);
      assert.match(signedInRoot, /automatically updated within seconds after each confirmed Hisaab cloud sync/i);
      assert.match(signedInRoot, /Device-only preferences and temporary downloaded reports are not included/i);
      assert.match(signedInRoot, /GOOGLE-DRIVE-MIRROR\.md/);
      assert.equal(d.errors.length, 0);
    } finally { d.close(); }
  });

  await test("connection bootstrap only keeps safe account metadata in memory, never in browser storage", async () => {
    const d = await browser({ response: { connections: { connections: [
      { id: "connection-1", email: "one@example.test", status: "synced", lastSyncedAt: "2026-11-14T00:00:00Z" },
      { id: "connection-2", email: "two@example.test", status: "waiting", lastSyncedAt: null }
    ] } } });
    try {
      d.account();
      assert.equal(await d.H.DriveMirror.bootstrap(), true);
      assert.equal(d.calls[0].name, "hisaab-drive");
      assert.deepEqual(d.calls[0].body, { action: "connections" });
      assert.equal(d.H.DriveMirror.connections.length, 2);
      const storage = Object.keys(d.w.localStorage).join(" ");
      assert.doesNotMatch(storage, /refresh_token|access_token|google_subject|one@example|two@example/i);
      assert.equal(d.errors.length, 0);
    } finally { d.close(); }
  });

  await test("Drive cannot upload until the existing Hisaab cloud sync is confirmed", async () => {
    const d = await browser({ response: { mirror: { accounts: [] } } });
    try {
      d.account(); d.H.DriveMirror.connections = [{ id: "connection-1", status: "waiting" }];
      d.H.Cloud.status = "pending"; d.H.Cloud.dirty = true;
      assert.equal(await d.H.DriveMirror.syncNow(true), false);
      assert.equal(d.calls.length, 0);
      assert.match(d.H.DriveMirror.lastError, /confirm the Hisaab Supabase sync/i);
      assert.equal(d.errors.length, 0);
    } finally { d.close(); }
  });

  await test("each linked account keeps its own result and a failed Drive mirror leaves Supabase status untouched", async () => {
    const d = await browser({ response: {
      connections: { connections: [
        { id: "connection-1", email: "one@example.test", status: "waiting" },
        { id: "connection-2", email: "two@example.test", status: "waiting" }
      ] },
      mirror: { accounts: [
        { id: "connection-1", email: "one@example.test", status: "synced", lastSyncedAt: "2026-11-14T00:00:00Z" },
        { id: "connection-2", email: "two@example.test", status: "error", error: "Google Drive rejected the Hisaab backup." }
      ], ok: false }
    } });
    try {
      d.account(); await d.H.DriveMirror.bootstrap();
      assert.equal(await d.H.DriveMirror.syncNow(true), false);
      assert.equal(d.H.DriveMirror.status, "error");
      assert.equal(d.H.DriveMirror.connections[0].status, "synced");
      assert.equal(d.H.DriveMirror.connections[1].status, "error");
      assert.equal(d.H.Cloud.status, "synced");
      assert.equal(d.H.Cloud.dirty, false);
      assert.deepEqual(d.calls.map((call) => call.body.action), ["connections", "mirror"]);
      assert.equal(d.errors.length, 0);
    } finally { d.close(); }
  });

  await test("a confirmed Hisaab cloud snapshot automatically queues its Drive backup without a manual click", async () => {
    const d = await browser({ response: { mirror: { accounts: [
      { id: "connection-1", email: "one@example.test", status: "synced", lastSyncedAt: "2026-11-14T00:00:00Z" }
    ], ok: true } } });
    try {
      d.account();
      d.H.DriveMirror.connections = [{ id: "connection-1", email: "one@example.test", status: "waiting" }];
      d.H.DriveMirror.schedule();
      assert.equal(d.H.DriveMirror.status, "pending");
      await delay(250);
      assert.deepEqual(d.calls.map((call) => call.body.action), ["mirror"]);
      assert.equal(d.H.DriveMirror.status, "synced");
      assert.equal(d.errors.length, 0);
    } finally { d.close(); }
  });

  await test("cloud revision committed during a Drive upload queues one fresh mirror after it finishes", async () => {
    const request = deferred();
    const d = await browser({ response: {
      connections: { connections: [{ id: "connection-1", email: "one@example.test", status: "waiting" }] },
      mirror: () => request.promise
    } });
    try {
      d.account(); await d.H.DriveMirror.bootstrap();
      const mirror = d.H.DriveMirror.syncNow(false);
      await delay();
      assert.equal(d.H.DriveMirror.busy, true);
      d.H.DriveMirror.schedule(100);
      assert.equal(d.H.DriveMirror.timer, null, "busy mirror should not start a parallel upload");
      d.H.Cloud.lastSync = 11;
      d.H.Cloud.status = "synced"; d.H.Cloud.dirty = false; d.H.Cloud._pending = null;
      request.resolve({ accounts: [{ id: "connection-1", status: "synced" }], ok: true });
      assert.equal(await mirror, true);
      assert.ok(d.H.DriveMirror.timer, "new cloud revision is queued once after current Drive request");
      assert.equal(d.H.DriveMirror.status, "pending");
    } finally { d.close(); }
  });

  await test("OAuth link rejects preview/local origins and rejects a non-Google authorization URL", async () => {
    const preview = await browser({ url: "https://preview-3000-sandbox.e2b.app/hisaab-pro/Hisaab-Pro-v3.50.html" });
    try {
      preview.account();
      assert.equal(await preview.H.DriveMirror.connect(), false);
      assert.equal(preview.calls.length, 0);
    } finally { preview.close(); }

    const badGoogleUrl = await browser({ response: { connect: { authorizationUrl: "https://evil.example/authorize" } } });
    try {
      badGoogleUrl.account();
      assert.equal(await badGoogleUrl.H.DriveMirror.connect(), false);
      assert.deepEqual(badGoogleUrl.calls.map((call) => call.body.action), ["connect"]);
      assert.equal(badGoogleUrl.H.DriveMirror.available, false);
      assert.equal(badGoogleUrl.errors.length, 0);
    } finally { badGoogleUrl.close(); }
  });

  await test("unlink is per connection and the app explicitly keeps the existing Drive file", async () => {
    const d = await browser({ response: { unlink: { ok: true, fileKept: true } } });
    try {
      d.account();
      d.H.DriveMirror.connections = [
        { id: "connection-1", email: "one@example.test", status: "synced" },
        { id: "connection-2", email: "two@example.test", status: "synced" }
      ];
      assert.equal(await d.H.DriveMirror.disconnect("connection-1"), true);
      assert.deepEqual(d.calls[0].body, { action: "unlink", connectionId: "connection-1" });
      assert.deepEqual(d.H.DriveMirror.connections.map((item) => item.id), ["connection-2"]);
      assert.equal(d.H.DriveMirror.status, "ready");
      assert.equal(d.errors.length, 0);
    } finally { d.close(); }
  });

  await test("backend config keeps normal JWT verification and exposes only the OAuth callback", () => {
    const config = fs.readFileSync(path.join(ROOT, "supabase/config.toml"), "utf8");
    assert.match(config, /\[functions\.hisaab-drive\]\s*verify_jwt\s*=\s*true/);
    assert.match(config, /\[functions\.hisaab-drive-callback\]\s*verify_jwt\s*=\s*false/);
    const migration = fs.readFileSync(path.join(ROOT, "supabase/migrations/20261114000000_hisaab_drive_mirror.sql"), "utf8");
    assert.match(migration, /alter table public\.hisaab_drive_connections enable row level security/i);
    assert.match(migration, /alter table public\.hisaab_drive_oauth_states enable row level security/i);
    assert.match(migration, /revoke all on table public\.hisaab_drive_connections from public, anon, authenticated/i);
    assert.match(migration, /revoke all on table public\.hisaab_drive_oauth_states from public, anon, authenticated/i);
    assert.doesNotMatch(migration, /create policy/i);
    const callback = fs.readFileSync(path.join(ROOT, "supabase/functions/hisaab-drive-callback/index.ts"), "utf8");
    assert.match(callback, /state_sha256/);
    assert.match(callback, /\.is\("consumed_at", null\)/);
    assert.match(callback, /safeHisaabReturnUrl/);
    assert.match(callback, /encryptRefreshToken/);
  });

  console.log("\n" + (failed ? `❌ ${failed} FAIL · ${passed} pass` : `✅ ${passed} Drive mirror tests pass`));
  process.exitCode = failed ? 1 : 0;
})().catch((error) => { console.error("DRIVE TEST HARNESS ERROR", error); process.exitCode = 2; });

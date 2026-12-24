/* v3.51 user-started JSON backup sharing/download fallback — offline browser tests only. */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { JSDOM, VirtualConsole } = require("jsdom");
const { withoutShareBackup, hooks, BASE_SHA } = require("./share-backup-v3.51-compat");
const { withoutUiAnimations: withoutV352Animations } = require("./ui-animations-v3.52-compat");
const { withoutUiAnimations: withoutV353Animations } = require("./ui-animations-v3.53-compat");

const ROOT = path.join(__dirname, "..");
const RELEASE = fs.readFileSync(path.join(ROOT, "Hisaab-Pro-v3.51.html"), "utf8");
const CURRENT = fs.readFileSync(path.join(ROOT, "Hisaab-Pro-v3.53.html"), "utf8");
const BASELINE = fs.readFileSync(path.join(ROOT, "Hisaab-Pro-v3.50.html"), "utf8");
const APP_URL = "https://akash4447777-dev.github.io/hisaab-pro/Hisaab-Pro-v3.51.html";
const delay = (ms = 0) => new Promise((resolve) => setTimeout(resolve, ms));
let passed = 0, failed = 0;

async function test(name, run) {
  try { await run(); passed++; console.log("  ✅ " + name); }
  catch (error) { failed++; console.error("  ❌ " + name + "\n     " + (error.stack || error.message)); }
}

async function browser(options = {}) {
  const errors = [], shareCalls = [], canShareCalls = [], downloads = [], blobs = [];
  const virtualConsole = new VirtualConsole();
  virtualConsole.on("jsdomError", (error) => {
    if (!/Not implemented: navigation/.test(error.message)) errors.push(error.message);
  });
  const dom = new JSDOM(RELEASE, {
    runScripts: "dangerously", pretendToBeVisual: true, url: APP_URL, virtualConsole,
    beforeParse(window) {
      window.scrollTo = () => {};
      window.print = () => {};
      window.supabase = { createClient: () => ({}) };
      class TestFile {
        constructor(parts, name, init = {}) { this.parts = parts; this.name = name; this.type = init.type || ""; }
        async text() { return this.parts.map(String).join(""); }
      }
      Object.defineProperty(window, "File", { configurable: true, value: TestFile });
      window.URL.createObjectURL = (blob) => { blobs.push(blob); return "blob:hisaab-test/" + blobs.length; };
      window.URL.revokeObjectURL = () => {};
      window.HTMLAnchorElement.prototype.click = function () {
        downloads.push({ href: this.href, filename: this.download, blob: blobs[blobs.length - 1] });
      };
      if (options.canShare) {
        Object.defineProperty(window.navigator, "canShare", {
          configurable: true, value: (data) => { canShareCalls.push(data); return options.canShare(data, window); }
        });
      }
      if (options.share) {
        Object.defineProperty(window.navigator, "share", {
          configurable: true, value: async (data) => { shareCalls.push(data); return options.share(data, window); }
        });
      }
    }
  });
  await delay(10);
  const H = dom.window.Hisaab;
  assert.ok(H, "v3.51 Hisaab app must boot");
  const d = {
    dom, w: dom.window, H, errors, shareCalls, canShareCalls, downloads, blobs,
    close() {
      clearTimeout(this.H.Cloud.pushTimer);
      this.H.DriveMirror.reset();
      this.dom.window.close();
    }
  };
  return d;
}

function setSampleData(d) {
  d.H.Store.data = {
    settings: { companyLogo: "data:image/png;base64,bG9nbw==", theme: "dark" },
    workers: [{ id: "employee-1", name: "Test employee" }],
    records: [{ id: "salary-1", amount: 1250 }],
    canteen: { entries: [{ id: "bill-1", photo: "data:image/jpeg;base64,YmlsbA==" }] },
    attendance: { records: [{ id: "attendance-1" }] },
    settingsFuture: { newField: "preserved", files: [{ data: "data:application/octet-stream;base64,ZXhhbXBsZQ==" }] }
  };
  return JSON.stringify(d.H.Store.data, null, 2);
}

async function readBlob(window, blob) {
  return new Promise((resolve, reject) => {
    const reader = new window.FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error || new Error("FileReader failed"));
    reader.readAsText(blob);
  });
}

(async () => {
  console.log("\n▸ v3.51 simple backup sharing — offline-only tests, no OAuth or Drive access");

  await test("archived v3.51 backup is reproducible and retained in the immutable v3.53 archive through both animation reversals", () => {
    assert.equal(crypto.createHash("sha256").update(BASELINE).digest("hex"), BASE_SHA);
    assert.equal(hooks.length, 7);
    assert.equal(withoutShareBackup(RELEASE), BASELINE);
    assert.equal(withoutV352Animations(withoutV353Animations(CURRENT)), RELEASE);
    assert.match(RELEASE, /const APP_VERSION = "3\.51";/);
    assert.equal((RELEASE.match(/data-act="shareBackup"/g) || []).length, 2);
    assert.match(RELEASE, /Share \/ save backup/);
    assert.match(RELEASE, /Google storage limits still apply/);
    assert.match(RELEASE, /JSON file is unencrypted/);
    assert.match(RELEASE, /Files\/data stored outside that saved Hisaab data, separate reports\/downloads and recovery copies are not included/);
    assert.match(RELEASE, /this is not automatic/);
  });

  await test("Settings shows the manual share action and clearly explains account repeats and download fallback", async () => {
    const d = await browser();
    try {
      d.H.go("settings");
      const root = d.w.document.getElementById("viewRoot").innerHTML;
      assert.equal(d.w.document.querySelectorAll('#viewRoot [data-act="shareBackup"]').length, 1);
      assert.match(root, /Google Drive chunein aur Save confirm karein/);
      assert.match(root, /har Google account ke liye repeat/);
      assert.match(root, /JSON download karke Drive me manually upload karein/);
      assert.match(root, /Manual snapshot, automatic nahi/);
      assert.equal(d.errors.length, 0);
    } finally { d.close(); }
  });

  await test("supported file-sharing path passes the full current saved JSON as an application\/json file", async () => {
    let sharedText = "";
    const d = await browser({
      canShare: ({ files }) => files.length === 1 && files[0].type === "application/json",
      share: async ({ files }) => { sharedText = await files[0].text(); }
    });
    try {
      const expected = setSampleData(d);
      const result = await d.H.shareBackup();
      assert.equal(result, true);
      assert.equal(d.canShareCalls.length, 1);
      assert.equal(d.shareCalls.length, 1);
      assert.equal(d.shareCalls[0].title, "Hisaab data backup");
      assert.equal(d.shareCalls[0].files.length, 1);
      assert.match(d.shareCalls[0].files[0].name, /^hisaab-backup-.*\.json$/);
      assert.equal(d.shareCalls[0].files[0].type, "application/json");
      assert.equal(sharedText, expected);
      assert.equal(d.downloads.length, 0, "successful native sharing must not also trigger a download");
      assert.equal(JSON.stringify(d.H.Store.data, null, 2), expected, "snapshot does not mutate app data");
      assert.equal(d.errors.length, 0);
    } finally { d.close(); }
  });

  await test("unsupported file sharing downloads a valid JSON backup and clearly names the manual Drive step", async () => {
    const d = await browser();
    try {
      const expected = setSampleData(d);
      assert.equal(typeof d.w.navigator.share, "undefined");
      const result = await d.H.shareBackup();
      assert.equal(result, false);
      assert.equal(d.downloads.length, 1);
      assert.match(d.downloads[0].filename, /^hisaab-backup-\d{4}-\d{2}-\d{2}\.json$/);
      assert.equal(await readBlob(d.w, d.downloads[0].blob), expected);
      assert.equal(d.errors.length, 0);
    } finally { d.close(); }
  });

  await test("tapping the Settings button invokes the native share sheet through the real action dispatcher", async () => {
    const d = await browser({ canShare: () => true, share: async () => {} });
    try {
      d.H.go("settings");
      setSampleData(d);
      const button = d.w.document.querySelector('#viewRoot [data-act="shareBackup"]');
      assert.ok(button);
      button.click();
      await delay(5);
      assert.equal(d.canShareCalls.length, 1);
      assert.equal(d.shareCalls.length, 1);
      assert.equal(d.downloads.length, 0);
      assert.equal(d.errors.length, 0);
    } finally { d.close(); }
  });

  await test("user-cancelled share does not silently create a download", async () => {
    const d = await browser({
      canShare: () => true,
      share: async () => { throw Object.assign(new Error("User cancelled"), { name: "AbortError" }); }
    });
    try {
      setSampleData(d);
      assert.equal(await d.H.shareBackup(), false);
      assert.equal(d.shareCalls.length, 1);
      assert.equal(d.downloads.length, 0);
      assert.equal(d.errors.length, 0);
    } finally { d.close(); }
  });

  await test("unexpected share-sheet failure safely falls back to an ordinary JSON download", async () => {
    const d = await browser({ canShare: () => true, share: async () => { throw new Error("share unavailable"); } });
    try {
      const expected = setSampleData(d);
      assert.equal(await d.H.shareBackup(), false);
      assert.equal(d.shareCalls.length, 1);
      assert.equal(d.downloads.length, 1);
      assert.equal(await readBlob(d.w, d.downloads[0].blob), expected);
      assert.equal(d.errors.length, 0);
    } finally { d.close(); }
  });

  console.log("\n" + (failed ? `❌ ${failed} FAIL · ${passed} pass` : `✅ ${passed} simple-backup tests pass`));
  process.exitCode = failed ? 1 : 0;
})().catch((error) => { console.error("SIMPLE BACKUP TEST HARNESS ERROR", error); process.exitCode = 2; });

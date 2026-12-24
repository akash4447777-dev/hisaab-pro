/* v3.54: local destructive saves fall back to IndexedDB only after local recovery fails. */
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { JSDOM, VirtualConsole } = require("jsdom");
const { IDBFactory, IDBKeyRange } = require("fake-indexeddb");

const ROOT = path.join(__dirname, "..");
const BASE = fs.readFileSync(path.join(ROOT, "Hisaab-Pro-v3.53.html"));
const RELEASE = fs.readFileSync(path.join(ROOT, "Hisaab-Pro-v3.54.html"), "utf8");
const CANONICAL = fs.readFileSync(path.join(ROOT, "hisaab_v3.html"), "utf8");
const BASE_SHA = "a6fbd517992fcf4186b29c8b5e13c722247809c189230b28e4deaf062903334f";
const KEY = "hisaabPro.v1";
const RECOVERY_PREFIX = "hisaabPro.recovery.v1.";
let passed = 0, failed = 0;

async function test(name, run) {
  try { await run(); passed++; console.log("  ✅ " + name); }
  catch (error) { failed++; console.error("  ❌ " + name + "\n     " + (error.stack || error.message)); }
}
function clone(value) { return JSON.parse(JSON.stringify(value)); }
function waitFor(predicate, label, tries = 100) {
  return new Promise((resolve, reject) => {
    const check = (left) => {
      try { if (predicate()) return resolve(); }
      catch (error) { return reject(error); }
      if (left <= 0) return reject(new Error("Timed out waiting for " + label));
      setTimeout(() => check(left - 1), 5);
    };
    check(tries);
  });
}
function boot({ indexedDB = true } = {}) {
  const runtimeErrors = [], virtualConsole = new VirtualConsole();
  virtualConsole.on("jsdomError", (error) => {
    if (!/Not implemented: navigation/.test(error.message)) runtimeErrors.push(error.message);
  });
  const dom = new JSDOM(RELEASE, {
    runScripts: "dangerously", pretendToBeVisual: true, url: "https://storage-test.example/", virtualConsole,
    beforeParse(window) {
      window.scrollTo = () => {};
      window.print = () => {};
      if (indexedDB) { window.indexedDB = new IDBFactory(); window.IDBKeyRange = IDBKeyRange; }
      window.supabase = { createClient: () => ({}) };
    }
  });
  const H = dom.window.Hisaab;
  assert.ok(H, "application boots and exposes its API");
  return {
    dom, window: dom.window, H, runtimeErrors,
    close() {
      clearTimeout(H.Cloud.pushTimer);
      H.DriveMirror.reset();
      dom.window.close();
    }
  };
}
function seedEmployee(device, id = "qa-saved-worker") {
  const { Store: S } = device.H;
  assert.equal(S.data.workers.some((worker) => worker.id === id), false);
  S.data.settings.demo = false;
  S.data.canteen.demo = false;
  S.data.workers.push({ id, name: "QA Saved Employee", role: "", phone: "", type: "monthly", rate: 18000, active: true, note: "" });
  assert.equal(S.save(true), true, "fixture is confirmed in canonical local storage");
  return id;
}
function rejectLocalRecoveryWrites(device) {
  const prototype = device.window.Storage.prototype, original = prototype.setItem;
  prototype.setItem = function (key, value) {
    if (String(key).startsWith(RECOVERY_PREFIX)) throw new device.window.DOMException("Synthetic local recovery quota", "QuotaExceededError");
    return original.call(this, key, value);
  };
  return () => { prototype.setItem = original; };
}
async function verifyNestedRemoval(label, prepare, remove) {
  const d = boot({ indexedDB: true });
  try {
    await new Promise((resolve) => setTimeout(resolve, 0));
    seedEmployee(d);
    if (prepare) prepare(d.H.Store);
    const before = clone(d.H.Store.data), oldRaw = d.window.localStorage.getItem(KEY);
    remove(d.H.Store.data);
    assert.notEqual(JSON.stringify(d.H.Store.data), JSON.stringify(before), label + " fixture changes the saved payload");
    const restoreStorage = rejectLocalRecoveryWrites(d);
    try {
      const save = d.H.Store.save(true);
      assert.equal(typeof save.then, "function", "direct Store.save detects " + label + " removal and awaits its safety copy");
      assert.equal(d.window.localStorage.getItem(KEY), oldRaw, "canonical data is not overwritten before the nested-row backup commits");
      assert.equal(await save, true);
      const copy = (await d.H.Recovery.listAll()).find((entry) => entry.backend === "indexeddb" &&
        JSON.stringify(entry.payload) === JSON.stringify(before));
      assert.ok(copy, label + " is present in the full prior-payload checkpoint");
    } finally { restoreStorage(); }
    assert.deepEqual(d.runtimeErrors, []);
  } finally { d.close(); }
}

(async () => {
  console.log("\n▸ v3.54 local checkpoint fallback — IndexedDB, fail-closed ordering and UI coverage");

  await test("v3.54 is a deterministic release from the immutable v3.53 baseline", () => {
    assert.equal(crypto.createHash("sha256").update(BASE).digest("hex"), BASE_SHA);
    assert.equal(RELEASE, CANONICAL, "release archive and canonical app are byte-identical");
    assert.match(RELEASE, /const APP_VERSION = "3\.54";/);
    const result = spawnSync("python3", [path.join(ROOT, "scripts", "build-storage-recovery-v3.54.py"), "--check"], {
      cwd: ROOT, encoding: "utf8"
    });
    assert.equal(result.status, 0, result.stderr || result.stdout || "release builder check failed");
  });

  await test("a destructive Store.saveChange waits for an IndexedDB safety copy when localStorage quota is hit", async () => {
    const d = boot({ indexedDB: true });
    try {
      await new Promise((resolve) => setTimeout(resolve, 0));
      const id = seedEmployee(d), before = clone(d.H.Store.data), oldRaw = d.window.localStorage.getItem(KEY);
      d.H.Store.data.workers = d.H.Store.data.workers.filter((worker) => worker.id !== id);
      const restoreStorage = rejectLocalRecoveryWrites(d);
      try {
        const save = d.H.Store.saveChange();
        assert.equal(typeof save.then, "function", "quota fallback is explicitly asynchronous");
        assert.equal(d.window.localStorage.getItem(KEY), oldRaw, "canonical data is not overwritten before the safety copy commits");
        assert.equal(await save, true, "change completes after IndexedDB confirms the backup");
        assert.equal(d.H.Store.unsaved, false);
        assert.equal(d.H.Store.data.workers.some((worker) => worker.id === id), false);
        assert.equal(JSON.parse(d.window.localStorage.getItem(KEY)).workers.some((worker) => worker.id === id), false);
        const copies = await d.H.Recovery.listAll();
        const backup = copies.find((copy) => copy.backend === "indexeddb" && copy.payload.workers.some((worker) => worker.id === id));
        assert.ok(backup, "prior full business snapshot is visible in the expanded recovery list");
        assert.deepEqual(backup.payload.workers, before.workers);
        assert.equal(d.H.Cloud.status, "local", "successful fallback is not reported as a storage failure");
      } finally { restoreStorage(); }
      assert.deepEqual(d.runtimeErrors, []);
    } finally { d.close(); }
  });

  await test("explicit import/restore-style checkpoints use the same fallback before saving", async () => {
    const d = boot({ indexedDB: true });
    try {
      await new Promise((resolve) => setTimeout(resolve, 0));
      const id = seedEmployee(d), before = clone(d.H.Store.data);
      d.H.Store.data.settings.shopName = "After checkpoint";
      const restoreStorage = rejectLocalRecoveryWrites(d);
      try {
        const save = d.H.Store.saveWithRecovery(false, { checkpoint: true });
        assert.equal(typeof save.then, "function");
        assert.equal(await save, true);
        assert.equal(JSON.parse(d.window.localStorage.getItem(KEY)).settings.shopName, "After checkpoint");
        const copy = (await d.H.Recovery.listAll()).find((entry) => entry.backend === "indexeddb" && entry.payload.workers.some((worker) => worker.id === id));
        assert.ok(copy, "the pre-restore version remains recoverable");
        assert.equal(copy.payload.settings.shopName, before.settings.shopName);
      } finally { restoreStorage(); }
    } finally { d.close(); }
  });

  await test("direct Store.save checkpoints deletion of a nested salary advance", () => verifyNestedRemoval(
    "salary advance", null,
    (data) => { const record = data.records.find((row) => row.advances.length); assert.ok(record); record.advances.splice(0, 1); }
  ));
  await test("direct Store.save checkpoints deletion of a nested salary deduction", () => verifyNestedRemoval(
    "salary deduction",
    (store) => { store.data.records[0].deductions.push({ id: "qa-deduction", label: "QA deduction", amount: 125 }); assert.equal(store.save(true), true); },
    (data) => { const record = data.records[0]; assert.equal(record.deductions.length, 1); record.deductions.splice(0, 1); }
  ));
  await test("direct Store.save checkpoints deletion of a Canteen entry item", () => verifyNestedRemoval(
    "Canteen item", null,
    (data) => { const entry = data.canteen.entries.find((row) => row.items.length); assert.ok(entry); entry.items.splice(0, 1); }
  ));
  await test("direct Store.save checkpoints deletion of a Canteen activity log row", () => verifyNestedRemoval(
    "Canteen log", null,
    (data) => { assert.ok(data.canteen.log.length); data.canteen.log.splice(0, 1); }
  ));

  await test("when localStorage and IndexedDB are both unavailable, the destructive change rolls back without overwriting canonical data", async () => {
    const d = boot({ indexedDB: false });
    try {
      await new Promise((resolve) => setTimeout(resolve, 0));
      const id = seedEmployee(d), before = clone(d.H.Store.data), raw = d.window.localStorage.getItem(KEY),
        dirty = d.H.Cloud.dirty, restoreStorage = rejectLocalRecoveryWrites(d);
      d.H.Store.data.workers = d.H.Store.data.workers.filter((worker) => worker.id !== id);
      try {
        const save = d.H.Store.saveChange();
        assert.equal(typeof save.then, "function");
        assert.equal(await save, false, "fail-closed result is not mistaken for success");
        assert.deepEqual(clone(d.H.Store.data), before, "in-memory delete is rolled back");
        assert.equal(d.window.localStorage.getItem(KEY), raw, "last confirmed canonical copy stays untouched");
        assert.equal(d.H.Cloud.dirty, dirty);
        assert.equal(d.H.Store.unsaved, true);
        assert.equal(d.H.Cloud.status, "storage");
        assert.match(d.H.Cloud.lastError, /IndexedDB fallback failed/i);
      } finally { restoreStorage(); }
    } finally { d.close(); }
  });

  await test("the employee-delete UI awaits the fallback and only then announces success", async () => {
    const d = boot({ indexedDB: true });
    try {
      await new Promise((resolve) => setTimeout(resolve, 0));
      const id = seedEmployee(d);
      d.H.go("workers");
      const button = [...d.window.document.querySelectorAll('[data-act="delWorker"]')]
        .find((element) => element.dataset.wid === id);
      assert.ok(button, "employee delete action is rendered");
      const restoreStorage = rejectLocalRecoveryWrites(d);
      try {
        button.click();
        d.window.document.querySelector("#cfmOk").click();
        await waitFor(() => !d.H.Store.data.workers.some((worker) => worker.id === id) &&
          !JSON.parse(d.window.localStorage.getItem(KEY)).workers.some((worker) => worker.id === id), "employee delete commit");
        const copy = (await d.H.Recovery.listAll()).find((entry) => entry.backend === "indexeddb" && entry.payload.workers.some((worker) => worker.id === id));
        assert.ok(copy, "delete checkpoint is recoverable");
        assert.match(d.window.document.getElementById("toast").textContent, /Employee deleted/);
        assert.doesNotMatch(d.window.document.getElementById("toast").textContent, /Safety copy save nahi hui/);
        assert.equal(d.H.Store.unsaved, false);
      } finally { restoreStorage(); }
      assert.deepEqual(d.runtimeErrors, []);
    } finally { d.close(); }
  });

  console.log("\n" + (failed ? `❌ ${failed} FAIL · ${passed} pass` : `✅ ${passed} storage-recovery tests pass`));
  process.exitCode = failed ? 1 : 0;
})().catch((error) => { console.error("V3.54 STORAGE-RECOVERY HARNESS ERROR", error); process.exitCode = 2; });

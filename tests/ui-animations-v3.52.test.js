/* v3.52 UI interaction animations: static CSS additions only, no behavior changes. */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { JSDOM, VirtualConsole } = require("jsdom");
const { withoutUiAnimations, hooks, BASE_SHA } = require("./ui-animations-v3.52-compat");

const ROOT = path.join(__dirname, "..");
const RELEASE = fs.readFileSync(path.join(ROOT, "hisaab_v3.html"), "utf8");
const ARCHIVE = fs.readFileSync(path.join(ROOT, "Hisaab-Pro-v3.52.html"), "utf8");
const BASELINE = fs.readFileSync(path.join(ROOT, "Hisaab-Pro-v3.51.html"), "utf8");
const APP_URL = "https://akash4447777-dev.github.io/hisaab-pro/Hisaab-Pro-v3.52.html";
let passed = 0, failed = 0;

async function test(name, run) {
  try { await run(); passed++; console.log("  ✅ " + name); }
  catch (error) { failed++; console.error("  ❌ " + name + "\n     " + (error.stack || error.message)); }
}

function inlineScripts(html) {
  return [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)].map((match) => match[1]).join("\n");
}

(async () => {
  console.log("\n▸ v3.52 button/UI animations — offline-only tests, existing behavior preserved");

  await test("v3.52 build reverses byte-for-byte to immutable v3.51 and release copies match", () => {
    assert.equal(crypto.createHash("sha256").update(BASELINE).digest("hex"), BASE_SHA);
    assert.equal(hooks.length, 2);
    assert.equal(withoutUiAnimations(RELEASE), BASELINE);
    assert.equal(RELEASE, ARCHIVE);
    assert.match(RELEASE, /const APP_VERSION = "3\.52";/);
  });

  await test("the only script change is the release version; all data and action logic stays byte-identical", () => {
    const current = inlineScripts(RELEASE);
    assert.equal(current.split('const APP_VERSION = "3.52";').length - 1, 1);
    assert.equal(current.replace('const APP_VERSION = "3.52";', 'const APP_VERSION = "3.51";'), inlineScripts(BASELINE));
  });

  await test("button spring/sheens, toggle morph, search focus, menu/modal origins and reduced-motion rules exist", () => {
    const css = RELEASE.match(/<style>([\s\S]*?)<\/style>/i)?.[1] || "";
    const start = css.indexOf("/* v3.52 additive interaction motion");
    const end = css.indexOf("/* v3.52 additive interaction motion END */");
    assert.ok(start >= 0 && end > start, "one bounded v3.52 animation block");
    const block = css.slice(start, end);
    for (const selector of [
      "hsa-primary-sheen", ".btn:not(:disabled):active", ".btn.danger:not(:disabled):active",
      ".seg button.on", ".att-tap button.on", "input[type=\"checkbox\"]:checked",
      ".gsearch:focus-within", ".cmdk-box", ".cmdk-item.on", ".modal", ".toast.show",
      "prefers-reduced-motion: reduce"
    ]) assert.ok(block.includes(selector), "missing animation selector: " + selector);
    assert.doesNotMatch(block, /(?:^|[;{])\s*(?:width|height|min-width|max-width|margin|padding|display|position|grid-template-columns|flex-direction)\s*:/m,
      "animation layer must not alter layout geometry");
    assert.doesNotMatch(block, /pointerdown|addEventListener|setTimeout|hold-to-confirm/i,
      "no new event handling, delay, or hold-to-confirm behavior");
  });

  await test("v3.52 boots normally and retains the existing backup/settings action", async () => {
    const errors = [], vc = new VirtualConsole();
    vc.on("jsdomError", (error) => { if (!/Not implemented: navigation/.test(error.message)) errors.push(error.message); });
    const dom = new JSDOM(RELEASE, {
      runScripts: "dangerously", pretendToBeVisual: true, url: APP_URL, virtualConsole: vc,
      beforeParse(window) {
        window.scrollTo = () => {};
        window.print = () => {};
        window.supabase = { createClient: () => ({}) };
      }
    });
    try {
      await new Promise((resolve) => setTimeout(resolve, 10));
      const H = dom.window.Hisaab;
      assert.ok(H, "app API is still exposed");
      assert.ok([...dom.window.document.querySelectorAll("[data-ver]")].some((element) => element.textContent === "3.52"));
      H.go("settings");
      assert.ok(dom.window.document.querySelector('#viewRoot [data-act="shareBackup"]'), "v3.51 backup action remains available");
      assert.equal(errors.length, 0);
    } finally {
      if (dom.window.Hisaab) {
        clearTimeout(dom.window.Hisaab.Cloud.pushTimer);
        dom.window.Hisaab.DriveMirror.reset();
      }
      dom.window.close();
    }
  });

  console.log("\n" + (failed ? `❌ ${failed} FAIL · ${passed} pass` : `✅ ${passed} UI animation tests pass`));
  process.exitCode = failed ? 1 : 0;
})().catch((error) => { console.error("UI ANIMATION TEST HARNESS ERROR", error); process.exitCode = 2; });

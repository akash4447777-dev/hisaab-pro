/* v3.53 makes the existing CSS interaction motion more visible without behavior changes. */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { JSDOM, VirtualConsole } = require("jsdom");
const { withoutUiAnimations, hooks, BASE_SHA } = require("./ui-animations-v3.53-compat");

const ROOT = path.join(__dirname, "..");
const RELEASE = fs.readFileSync(path.join(ROOT, "hisaab_v3.html"), "utf8");
const ARCHIVE = fs.readFileSync(path.join(ROOT, "Hisaab-Pro-v3.53.html"), "utf8");
const BASELINE = fs.readFileSync(path.join(ROOT, "Hisaab-Pro-v3.52.html"), "utf8");
const APP_URL = "https://akash4447777-dev.github.io/hisaab-pro/Hisaab-Pro-v3.53.html";
let passed = 0, failed = 0;

async function test(name, run) {
  try { await run(); passed++; console.log("  ✅ " + name); }
  catch (error) { failed++; console.error("  ❌ " + name + "\n     " + (error.stack || error.message)); }
}

function inlineScripts(html) {
  return [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)].map((match) => match[1]).join("\n");
}

(async () => {
  console.log("\n▸ v3.53 stronger UI interaction motion — CSS-only offline tests");

  await test("v3.53 reproducibly reverses byte-for-byte to immutable v3.52", () => {
    assert.equal(crypto.createHash("sha256").update(BASELINE).digest("hex"), BASE_SHA);
    assert.equal(hooks.length, 2);
    assert.equal(withoutUiAnimations(RELEASE), BASELINE);
    assert.equal(RELEASE, ARCHIVE);
    assert.match(RELEASE, /const APP_VERSION = "3\.53";/);
  });

  await test("no app script change beyond the release version", () => {
    const current = inlineScripts(RELEASE);
    assert.equal(current.split('const APP_VERSION = "3.53";').length - 1, 1);
    assert.equal(current.replace('const APP_VERSION = "3.53";', 'const APP_VERSION = "3.52";'), inlineScripts(BASELINE));
  });

  await test("interaction motion is deliberately stronger, theme-aware and still layout-neutral", () => {
    const css = RELEASE.match(/<style>([\s\S]*?)<\/style>/i)?.[1] || "";
    const start = css.indexOf("/* v3.53 more visible interaction motion");
    const end = css.indexOf("/* v3.53 more visible interaction motion END */");
    assert.ok(start >= 0 && end > start, "one bounded v3.53 animation block");
    const block = css.slice(start, end);
    for (const cue of [
      "scale(1.035)", "scale(1.10)", "scale(.91)", "hsa-primary-sheen",
      "scale(1.32)", "hsa-search-glow", "scale(1.045)", "translateY(-22px)",
      "scale(.91)", "scale(.82)", ".cmdk-item:hover", ".modal", ".toast.show",
      "prefers-reduced-motion: reduce", "var(--primary)"
    ]) assert.ok(block.includes(cue), "missing stronger visual cue: " + cue);
    assert.doesNotMatch(block, /(?:^|[;{])\s*(?:width|height|min-width|max-width|margin|padding|display|position|grid-template-columns|flex-direction)\s*:/m,
      "animation refinement must not change layout geometry");
    assert.doesNotMatch(block, /pointerdown|addEventListener|setTimeout|hold-to-confirm/i,
      "no new event handling, delay, hold action, or business behavior");
  });

  await test("v3.53 boots normally and preserves the existing Settings backup action", async () => {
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
      assert.ok([...dom.window.document.querySelectorAll("[data-ver]")].some((element) => element.textContent === "3.53"));
      H.go("settings");
      assert.ok(dom.window.document.querySelector('#viewRoot [data-act="shareBackup"]'), "manual backup action is retained");
      assert.equal(errors.length, 0);
    } finally {
      if (dom.window.Hisaab) {
        clearTimeout(dom.window.Hisaab.Cloud.pushTimer);
        dom.window.Hisaab.DriveMirror.reset();
      }
      dom.window.close();
    }
  });

  console.log("\n" + (failed ? `❌ ${failed} FAIL · ${passed} pass` : `✅ ${passed} stronger-motion tests pass`));
  process.exitCode = failed ? 1 : 0;
})().catch((error) => { console.error("V3.53 UI ANIMATION TEST HARNESS ERROR", error); process.exitCode = 2; });

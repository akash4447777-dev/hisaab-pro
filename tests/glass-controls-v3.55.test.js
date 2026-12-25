/* v3.55 glassmorphism: CSS-only, theme-aware styling for existing controls and menus. */
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { JSDOM, VirtualConsole } = require("jsdom");
const { withoutGlassControls, BASE_SHA, START, END } = require("./glass-controls-v3.55-compat");

const ROOT = path.join(__dirname, "..");
const RELEASE = fs.readFileSync(path.join(ROOT, "Hisaab-Pro-v3.55.html"), "utf8");
const BASELINE = fs.readFileSync(path.join(ROOT, "Hisaab-Pro-v3.54.html"), "utf8");
const CANONICAL = fs.readFileSync(path.join(ROOT, "hisaab_v3.html"), "utf8");
const APP_URL = "https://akash4447777-dev.github.io/hisaab-pro/Hisaab-Pro-v3.55.html";
let passed = 0, failed = 0;

async function test(name, run) {
  try { await run(); passed++; console.log("  ✅ " + name); }
  catch (error) { failed++; console.error("  ❌ " + name + "\n     " + (error.stack || error.message)); }
}

function inlineScripts(html) {
  return [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)].map((match) => match[1]).join("\n");
}

(async () => {
  console.log("\n▸ v3.55 theme-aware glass styling — CSS-only release checks");

  await test("v3.55 deterministically extends immutable v3.54 and reverses byte-for-byte", () => {
    assert.equal(crypto.createHash("sha256").update(BASELINE).digest("hex"), BASE_SHA);
    assert.equal(RELEASE, CANONICAL, "release archive and canonical app are byte-identical");
    assert.equal(withoutGlassControls(RELEASE), BASELINE);
    assert.match(RELEASE, /const APP_VERSION = "3\.55";/);
    const result = spawnSync("python3", [path.join(ROOT, "scripts", "build-glass-controls-v3.55.py"), "--check"], {
      cwd: ROOT, encoding: "utf8"
    });
    assert.equal(result.status, 0, result.stderr || result.stdout || "release builder check failed");
  });

  await test("no app logic, markup or layout structure changes beyond the release version", () => {
    const currentScripts = inlineScripts(RELEASE);
    assert.equal(currentScripts.split('const APP_VERSION = "3.55";').length - 1, 1);
    assert.equal(currentScripts.replace('const APP_VERSION = "3.55";', 'const APP_VERSION = "3.54";'), inlineScripts(BASELINE));
    const stripGlass = (html) => {
      const css = html.match(/<style>([\s\S]*?)<\/style>/i)?.[1] || "";
      const marker = css.indexOf(START), start = marker - 2, end = css.indexOf(END, marker) + END.length;
      assert.ok(marker >= 2 && end > marker);
      return html.replace(css.slice(start, end), "");
    };
    const normalizeVersion = (html) => html.replace('const APP_VERSION = "3.55";', 'const APP_VERSION = "3.54";');
    assert.equal(normalizeVersion(stripGlass(RELEASE)), BASELINE);
  });

  await test("bars, standard/special buttons, segmented controls and menus receive glass treatment", () => {
    const css = RELEASE.match(/<style>([\s\S]*?)<\/style>/i)?.[1] || "";
    const start = css.indexOf(START), end = css.indexOf(END, start);
    assert.ok(start >= 0 && end > start, "one bounded v3.55 CSS block");
    const block = css.slice(start, end);
    for (const cue of [
      "--glass-bar:", "--glass-panel:", "--glass-control:", "--glass-rail:", "--glass-edge:",
      'html[data-theme="dark"]', ".sidebar", ".topbar", ".card-h", ".att-panel-head", ".att-filterbar",
      ".modal-f", ".drawer", ".modal", ".cmdk-box", ".cmdk-item.on", ".btn:not(.primary)",
      ".btn.primary", ".btn.danger", ".btn.ok", ".btn.ghost", ".iconbtn", ".nav button.active",
      ".mp", ".gsearch", ".seg", ".att-tabs", ".att-mode", ".att-period", ".att-tap button",
      ".ct-tplCard", ".att-cal-cell", "backdrop-filter: blur(18px) saturate(150%)",
      "-webkit-backdrop-filter", "@supports not (backdrop-filter", "prefers-reduced-transparency: reduce"
    ]) assert.ok(block.includes(cue), "missing glass treatment cue: " + cue);
    assert.doesNotMatch(block, /(?:^|[;{])\s*(?:width|height|min-width|max-width|margin|padding|display|position|grid-template-columns|flex-direction)\s*:/m,
      "glass styling must not alter layout geometry");
    assert.doesNotMatch(block, /@keyframes|\banimation\s*:|\btransition\s*:|addEventListener|setTimeout|fetch\s*\(/i,
      "glass styling adds no motion system, event handling or external calls");
  });

  await test("v3.55 boots normally and retains the existing Settings actions in both themes", async () => {
    const errors = [], virtualConsole = new VirtualConsole();
    virtualConsole.on("jsdomError", (error) => {
      if (!/Not implemented: navigation/.test(error.message)) errors.push(error.message);
    });
    const dom = new JSDOM(RELEASE, {
      runScripts: "dangerously", pretendToBeVisual: true, url: APP_URL, virtualConsole,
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
      H.go("settings");
      assert.ok([...dom.window.document.querySelectorAll("[data-ver]")].some((element) => element.textContent === "3.55"));
      assert.ok(dom.window.document.querySelector('#viewRoot [data-act="shareBackup"]'), "existing backup action remains present");
      dom.window.document.documentElement.setAttribute("data-theme", "dark");
      assert.equal(dom.window.document.documentElement.getAttribute("data-theme"), "dark");
      dom.window.document.documentElement.setAttribute("data-theme", "light");
      assert.equal(dom.window.document.documentElement.getAttribute("data-theme"), "light");
      assert.deepEqual(errors, []);
    } finally {
      if (dom.window.Hisaab) {
        clearTimeout(dom.window.Hisaab.Cloud.pushTimer);
        dom.window.Hisaab.DriveMirror.reset();
      }
      dom.window.close();
    }
  });

  console.log("\n" + (failed ? `❌ ${failed} FAIL · ${passed} pass` : `✅ ${passed} glass-style tests pass`));
  process.exitCode = failed ? 1 : 0;
})().catch((error) => { console.error("V3.55 GLASS-STYLE HARNESS ERROR", error); process.exitCode = 2; });

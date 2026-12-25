/* v3.56 refines the glass material to match the supplied frosted-menu reference. */
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { JSDOM, VirtualConsole } = require("jsdom");
const { withoutGlassRefinement, BASE_SHA, START, END } = require("./glass-refinement-v3.56-compat");

const ROOT = path.join(__dirname, "..");
const RELEASE = fs.readFileSync(path.join(ROOT, "Hisaab-Pro-v3.56.html"), "utf8");
const BASELINE = fs.readFileSync(path.join(ROOT, "Hisaab-Pro-v3.55.html"), "utf8");
const CANONICAL = fs.readFileSync(path.join(ROOT, "hisaab_v3.html"), "utf8");
const APP_URL = "https://akash4447777-dev.github.io/hisaab-pro/Hisaab-Pro-v3.56.html";
let passed = 0, failed = 0;

async function test(name, run) {
  try { await run(); passed++; console.log("  ✅ " + name); }
  catch (error) { failed++; console.error("  ❌ " + name + "\n     " + (error.stack || error.message)); }
}

function inlineScripts(html) {
  return [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)].map((match) => match[1]).join("\n");
}

(async () => {
  console.log("\n▸ v3.56 frosted glass refinement — screenshot-led CSS checks");

  await test("v3.56 deterministically extends immutable v3.55 and reverses byte-for-byte", () => {
    assert.equal(crypto.createHash("sha256").update(BASELINE).digest("hex"), BASE_SHA);
    assert.equal(RELEASE, CANONICAL, "release archive and canonical app are byte-identical");
    assert.equal(withoutGlassRefinement(RELEASE), BASELINE);
    assert.match(RELEASE, /const APP_VERSION = "3\.56";/);
    const result = spawnSync("python3", [path.join(ROOT, "scripts", "build-glass-refinement-v3.56.py"), "--check"], {
      cwd: ROOT, encoding: "utf8"
    });
    assert.equal(result.status, 0, result.stderr || result.stdout || "release builder check failed");
  });

  await test("application scripts, markup and layout remain unchanged", () => {
    const currentScripts = inlineScripts(RELEASE);
    assert.equal(currentScripts.split('const APP_VERSION = "3.56";').length - 1, 1);
    assert.equal(currentScripts.replace('const APP_VERSION = "3.56";', 'const APP_VERSION = "3.55";'), inlineScripts(BASELINE));
    const css = RELEASE.match(/<style>([\s\S]*?)<\/style>/i)?.[1] || "";
    const marker = css.indexOf(START), start = marker - 2, end = css.indexOf(END, marker) + END.length;
    assert.ok(marker >= 2 && end > marker);
    assert.equal(RELEASE.replace(css.slice(start, end), "").replace('const APP_VERSION = "3.56";', 'const APP_VERSION = "3.55";'), BASELINE);
  });

  await test("strong frosted glass is focused on chrome, controls and floating menus; passive cards stay crisp", () => {
    const css = RELEASE.match(/<style>([\s\S]*?)<\/style>/i)?.[1] || "";
    const start = css.indexOf(START), end = css.indexOf(END, start);
    assert.ok(start >= 0 && end > start, "one bounded v3.56 CSS block");
    const block = css.slice(start, end);
    for (const cue of [
      "--glass-menu:", "--glass-rim:", "--glass-glint:", 'html[data-theme="dark"]',
      ".sidebar", ".topbar", ".drawer", ".modal", ".cmdk-box", ".modal-f", ".att-filterbar",
      ".btn:not(.primary)", ".btn.primary", ".btn.danger", ".btn.ok", ".btn.ghost", ".iconbtn",
      ".nav button.active", ".mp", ".gsearch", ".seg", ".att-tabs", ".att-mode", ".att-period",
      ".cmdk-item.on", "blur(24px) saturate(180%)", "blur(28px) saturate(185%)",
      "background-image: none", ".ct-dayhead", ".att-cal-cell.out", ".ct-tplCard.on",
      "@supports not (backdrop-filter", "prefers-reduced-transparency: reduce"
    ]) assert.ok(block.includes(cue), "missing frosted-glass/refinement cue: " + cue);
    assert.doesNotMatch(block, /(?:^|[;{])\s*(?:width|height|min-width|max-width|margin|padding|display|position|grid-template-columns|flex-direction)\s*:/m,
      "refinement must not change geometry");
    assert.doesNotMatch(block, /@keyframes|\banimation\s*:|\btransition\s*:|addEventListener|setTimeout|fetch\s*\(/i,
      "no new motion system, event handling or network calls");
  });

  await test("v3.56 boots normally and keeps existing Settings actions in both themes", async () => {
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
      assert.ok([...dom.window.document.querySelectorAll("[data-ver]")].some((element) => element.textContent === "3.56"));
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

  console.log("\n" + (failed ? `❌ ${failed} FAIL · ${passed} pass` : `✅ ${passed} frosted-glass tests pass`));
  process.exitCode = failed ? 1 : 0;
})().catch((error) => { console.error("V3.56 GLASS-REFINEMENT HARNESS ERROR", error); process.exitCode = 2; });

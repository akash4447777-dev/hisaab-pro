/* Focused v3.57 tests: screenshot material, reversible build, and bounded Chromium refraction. */
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { JSDOM, VirtualConsole } = require("jsdom");

const ROOT = path.join(__dirname, "..");
const ARCHIVE = fs.readFileSync(path.join(ROOT, "Hisaab-Pro-v3.57.html"));
const RELEASE = ARCHIVE.toString("utf8");
const CANONICAL = fs.readFileSync(path.join(ROOT, "hisaab_v3.html"));
const BASE = fs.readFileSync(path.join(ROOT, "Hisaab-Pro-v3.56.html"), "utf8");
const BASE_SHA = "e92c4c9d471c7d953535a65f537b6aaec2092fb41f82bd5be704d1d9dbbdaa3a";
const CSS_ANCHOR = "/* v3.56 screenshot-led frosted glass END */";
const CSS_START = "/* v3.57 liquid-glass material · preserves each control's existing geometry */";
const CSS_END = "/* v3.57 liquid-glass material END */";
const SCRIPT_START = "<!-- v3.57 liquid-glass edge-refraction runtime BEGIN -->";
const SCRIPT_END = "<!-- v3.57 liquid-glass edge-refraction runtime END -->";

function between(source, start, end) {
  const from = source.indexOf(start);
  const to = source.indexOf(end, from);
  assert.ok(from >= 0 && to >= 0, `missing bounded block: ${start}`);
  return source.slice(from, to + end.length);
}

function stripV357(source) {
  const css = between(source, CSS_START, CSS_END);
  const runtime = between(source, SCRIPT_START, SCRIPT_END);
  assert.equal(source.split(CSS_START).length - 1, 1);
  assert.equal(source.split(SCRIPT_START).length - 1, 1);
  let html = source.replace(`${CSS_ANCHOR}\n\n${css}`, CSS_ANCHOR);
  assert.ok(html.includes(`\n\n${runtime}\n\n</body>`), "runtime was inserted only before the closing body tag");
  html = html.replace(`\n\n${runtime}\n\n</body>`, "</body>");
  html = html.replace('const APP_VERSION = "3.57";', 'const APP_VERSION = "3.56";');
  return html;
}

function runRuntimeOnly({ chromium = false, reducedTransparency = false } = {}) {
  const runtime = between(RELEASE, SCRIPT_START, SCRIPT_END);
  const nodes = `
    <aside class="sidebar"></aside>
    <button class="btn" id="first" data-w="100" data-h="32"></button>
    <button class="btn" id="second" data-w="100" data-h="32"></button>
    <button class="btn" id="too-large" data-w="1000" data-h="1000"></button>
  `;
  const html = `<!doctype html><html><body>${nodes}${runtime}</body></html>`;
  const observed = [];
  const unobserved = [];
  const observers = [];
  const canvasCalls = [];
  const glassStyles = new WeakMap();
  const virtualConsole = new VirtualConsole();
  const jsdomErrors = [];
  virtualConsole.on("jsdomError", (error) => jsdomErrors.push(error.message));

  const dom = new JSDOM(html, {
    runScripts: "dangerously",
    pretendToBeVisual: true,
    virtualConsole,
    beforeParse(window) {
      if (reducedTransparency) window.matchMedia = () => ({ matches: true });
      if (chromium) {
        const setProperty = window.CSSStyleDeclaration.prototype.setProperty;
        const removeProperty = window.CSSStyleDeclaration.prototype.removeProperty;
        window.CSSStyleDeclaration.prototype.setProperty = function setPropertyWithGlassTracking(name, value, priority) {
          if (name === "backdrop-filter" || name === "-webkit-backdrop-filter") {
            let values = glassStyles.get(this);
            if (!values) { values = new Map(); glassStyles.set(this, values); }
            values.set(name, String(value));
          }
          return setProperty.call(this, name, value, priority);
        };
        window.CSSStyleDeclaration.prototype.removeProperty = function removePropertyWithGlassTracking(name) {
          const values = glassStyles.get(this);
          if (values) values.delete(name);
          return removeProperty.call(this, name);
        };
        Object.defineProperty(window.navigator, "userAgentData", {
          configurable: true,
          value: { brands: [{ brand: "Chromium" }] }
        });
        window.ResizeObserver = class FakeResizeObserver {
          constructor(callback) { this.callback = callback; observers.push(this); }
          observe(element) { observed.push(element); }
          unobserve(element) { unobserved.push(element); }
        };
        window.HTMLElement.prototype.getBoundingClientRect = function getBoundingClientRect() {
          return {
            width: Number(this.dataset.w || 100),
            height: Number(this.dataset.h || 32),
            top: 0, right: 0, bottom: Number(this.dataset.h || 32), left: 0,
            x: 0, y: 0, toJSON() { return this; }
          };
        };
        window.HTMLCanvasElement.prototype.getContext = function getContext() {
          return {
            createImageData(width, height) {
              return { data: new Uint8ClampedArray(width * height * 4) };
            },
            putImageData() {}
          };
        };
        window.HTMLCanvasElement.prototype.toDataURL = function toDataURL() {
          const id = canvasCalls.length + 1;
          canvasCalls.push(id);
          return `data:image/png;base64,MAP${id}`;
        };
      }
    }
  });

  return {
    dom, observed, unobserved, observers, canvasCalls, jsdomErrors,
    glassStyle(element, name) { return glassStyles.get(element.style)?.get(name) || ""; }
  };
}

async function waitForMutations() {
  await new Promise((resolve) => setTimeout(resolve, 0));
}

async function main() {
  let passed = 0;
  const test = async (name, fn) => {
    try {
      await fn();
      passed++;
      console.log(`  ✅ ${name}`);
    } catch (error) {
      console.error(`  ❌ ${name}\n     ${error.stack || error.message}`);
      process.exitCode = 1;
    }
  };

  console.log("\n▸ v3.57 Liquid Glass — visual reference and edge-refraction checks");

  await test("deterministic v3.57 archive starts from immutable v3.56 and reverses byte-for-byte", () => {
    assert.equal(crypto.createHash("sha256").update(BASE).digest("hex"), BASE_SHA);
    assert.equal(stripV357(RELEASE), BASE);
    assert.deepEqual(ARCHIVE, CANONICAL, "release archive and canonical app are byte-identical");
    assert.match(RELEASE, /const APP_VERSION = "3\.57";/);
    const result = spawnSync("python3", [path.join(ROOT, "scripts/build-liquid-glass-v3.57.py"), "--check"], {
      cwd: ROOT, encoding: "utf8"
    });
    assert.equal(result.status, 0, result.stderr || result.stdout || "release builder check failed");
    assert.match(result.stdout, /v3\.57 archive and canonical app match immutable v3\.56 \+ liquid glass/);
  });

  await test("matches the supplied material values without changing control geometry", () => {
    const css = between(RELEASE, CSS_START, CSS_END);
    const runtime = between(RELEASE, SCRIPT_START, SCRIPT_END);
    for (const cue of [
      "background: rgba(255,255,255,.12)",
      "blur(8px) saturate(160%)",
      "inset 1px 1px 1px rgba(255,255,255,.9)",
      "inset -1px -1px 1px rgba(255,255,255,.6)",
      "inset 0 0 14px rgba(255,255,255,.35)",
      "0 10px 30px rgba(0,0,0,.22)",
      ".liquid", ".drawer.liquid", ".liquid.btn.primary", ".liquid.btn.danger",
      ".liquid.btn:not(.primary):not(.danger):not(.ok):not(.ghost)",
      ".liquid.iconbtn", ".att-tap button.liquid", ".nav button.active.liquid", ".liquid.cmdk-item.on"
    ]) assert.ok(css.includes(cue), `missing Liquid Glass reference cue: ${cue}`);
    for (const target of [
      ".sidebar", ".topbar", ".drawer", ".modal", ".cmdk-box", ".modal-f",
      ".att-filterbar", ".att-pager", ".mp", ".gsearch", ".seg", ".att-tabs",
      ".att-mode", ".att-period", ".btn", ".iconbtn", ".nav button",
      ".att-tap button", ".cmdk-item"
    ]) assert.ok(runtime.includes(`"${target}"`), `missing existing control target: ${target}`);
    assert.doesNotMatch(css, /(?:^|[;{])\s*(?:width|height|min-width|max-width|min-height|max-height|margin|padding|border-radius|display|position|grid-template-columns|flex-direction)\s*:/m,
      "visual refinement must not alter control geometry or layout");
    assert.doesNotMatch(css, /(?:^|[;{])\s*border(?:-color|-width|-style)?\s*:/m,
      "existing borders and corner radii remain untouched");
    assert.match(RELEASE, /const APP_VERSION = "3\.57";/);
  });

  await test("preserves the existing reduced-transparency fallback", () => {
    const runtime = runRuntimeOnly({ chromium: true, reducedTransparency: true });
    try {
      assert.equal(runtime.dom.window.document.querySelector(".liquid"), null);
      assert.equal(runtime.dom.window.document.querySelector("svg"), null);
      assert.equal(runtime.observers.length, 0);
      assert.deepEqual(runtime.jsdomErrors, []);
    } finally {
      runtime.dom.window.close();
    }
  });

  await test("adds glass to existing and dynamically mounted controls without Chromium APIs", async () => {
    const runtime = runRuntimeOnly();
    const { dom, jsdomErrors } = runtime;
    try {
      const { document } = dom.window;
      assert.ok(document.querySelector(".sidebar").classList.contains("liquid"));
      assert.ok(document.querySelector("#first").classList.contains("liquid"));
      assert.equal(document.querySelector("svg"), null, "non-Chromium browsers keep CSS-only blur");
      const drawer = document.createElement("section");
      drawer.className = "drawer";
      const button = document.createElement("button");
      button.className = "btn";
      drawer.appendChild(button);
      document.body.appendChild(drawer);
      await waitForMutations();
      assert.ok(drawer.classList.contains("liquid"));
      assert.ok(button.classList.contains("liquid"));
      drawer.remove();
      await waitForMutations();
      assert.deepEqual(jsdomErrors, []);
    } finally {
      dom.window.close();
    }
  });

  await test("Chromium shares one observer and one cached SVG filter for matching controls", async () => {
    const runtime = runRuntimeOnly({ chromium: true });
    const { dom, observed, observers, canvasCalls, jsdomErrors, glassStyle } = runtime;
    try {
      const { document } = dom.window;
      assert.equal(observers.length, 1, "one ResizeObserver is shared across all controls");
      const observer = observers[0];
      const first = document.querySelector("#first");
      const second = document.querySelector("#second");
      assert.ok(observed.includes(first) && observed.includes(second));
      observer.callback([{ target: first }, { target: second }]);
      assert.equal(canvasCalls.length, 1, "same dimensions and radius reuse one map");
      const filters = [...document.querySelectorAll("svg filter")];
      assert.equal(filters.length, 1, "equal-size controls share one bounded SVG filter");
      const [image, displacement] = [...filters[0].children];
      assert.equal(image.localName, "feImage");
      assert.match(image.getAttribute("href"), /^data:image\/png;base64,/);
      assert.equal(displacement.getAttribute("scale"), "60");
      assert.equal(displacement.getAttribute("xChannelSelector"), "R");
      assert.equal(displacement.getAttribute("yChannelSelector"), "G");
      assert.match(glassStyle(first, "-webkit-backdrop-filter"), /url\(#hisaab-liquid-1\).*blur\(2px\) saturate\(160%\)/);
      assert.match(glassStyle(second, "-webkit-backdrop-filter"), /url\(#hisaab-liquid-1\)/);
      observer.callback([{ target: first }, { target: second }]);
      assert.equal(canvasCalls.length, 1, "unchanged controls keep their cached filter");
      assert.deepEqual(jsdomErrors, []);
    } finally {
      dom.window.close();
    }
  });

  await test("caps edge-map work, falls back for oversized controls, and releases removed menus", async () => {
    const runtime = runRuntimeOnly({ chromium: true });
    const { dom, observed, unobserved, observers, glassStyle } = runtime;
    try {
      const { document } = dom.window;
      const observer = observers[0];
      const first = document.querySelector("#first");
      const tooLarge = document.querySelector("#too-large");
      observer.callback([{ target: first }, { target: tooLarge }]);
      assert.ok(glassStyle(first, "-webkit-backdrop-filter").includes("hisaab-liquid-"));
      assert.equal(glassStyle(tooLarge, "-webkit-backdrop-filter"), "", "oversized controls retain the CSS blur without a displacement map");

      const drawer = document.createElement("section");
      drawer.className = "drawer";
      const button = document.createElement("button");
      button.className = "btn";
      button.id = "dynamic";
      drawer.appendChild(button);
      document.body.appendChild(drawer);
      await waitForMutations();
      assert.ok(observed.includes(drawer) && observed.includes(button));
      observer.callback([{ target: button }]);
      assert.ok(glassStyle(button, "-webkit-backdrop-filter").includes("hisaab-liquid-"));
      drawer.remove();
      await waitForMutations();
      assert.ok(unobserved.includes(drawer) && unobserved.includes(button));
      assert.equal(glassStyle(button, "-webkit-backdrop-filter"), "", "removed elements have the temporary filter style restored");

      const script = between(RELEASE, SCRIPT_START, SCRIPT_END);
      assert.match(script, /const BEZEL = 24;/);
      assert.match(script, /const STRENGTH = 60;/);
      assert.match(script, /const MAX_PIXELS = 650000;/);
      assert.match(script, /const MAX_CACHE_PIXELS = 1500000;/);
      assert.match(script, /const MAX_MAPS = 48;/);
      assert.match(script, /cachedPixels \+ pixels > MAX_CACHE_PIXELS/);
      assert.deepEqual(runtime.jsdomErrors, []);
    } finally {
      dom.window.close();
    }
  });

  await test("full application boots normally with existing Settings actions and app version", async () => {
    const errors = [];
    const virtualConsole = new VirtualConsole();
    virtualConsole.on("jsdomError", (error) => {
      if (!/Not implemented: navigation/.test(error.message)) errors.push(error.message);
    });
    const dom = new JSDOM(RELEASE, {
      runScripts: "dangerously", pretendToBeVisual: true,
      url: "https://akash4447777-dev.github.io/hisaab-pro/Hisaab-Pro-v3.57.html",
      virtualConsole,
      beforeParse(window) {
        window.scrollTo = () => {};
        window.print = () => {};
        window.supabase = { createClient: () => ({}) };
      }
    });
    try {
      await new Promise((resolve) => setTimeout(resolve, 15));
      const H = dom.window.Hisaab;
      assert.ok(H, "existing app API remains available");
      H.go("settings");
      assert.ok([...dom.window.document.querySelectorAll("[data-ver]")].some((el) => el.textContent === "3.57"));
      assert.ok(dom.window.document.querySelector('#viewRoot [data-act="shareBackup"]'), "existing backup action remains available");
      assert.ok(dom.window.document.querySelector(".sidebar.liquid"));
      assert.deepEqual(errors, []);
    } finally {
      if (dom.window.Hisaab) {
        clearTimeout(dom.window.Hisaab.Cloud.pushTimer);
        dom.window.Hisaab.DriveMirror.reset();
      }
      dom.window.close();
    }
  });

  console.log(`\n${process.exitCode ? `❌ ${passed} checks passed; see failures above` : `✅ ${passed} Liquid Glass checks pass`}`);
}

main().catch((error) => {
  console.error("LIQUID GLASS HARNESS ERROR", error);
  process.exitCode = 2;
});

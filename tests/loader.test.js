/* index.html loader — jsdom tests */
const fs = require("fs");
const path = require("path");
const { JSDOM, VirtualConsole } = require("jsdom");

const FILE = path.join(__dirname, "..", "index.html");
const html = fs.readFileSync(FILE, "utf8");

let fails = 0;
function ok(c, l, e) {
  if (c) console.log("  \u2705 " + l);
  else { fails++; console.log("  \u274C " + l + (e !== undefined ? " \u2192 " + JSON.stringify(e) : "")); }
}

function makeDom({ files, apiStatus = 200, cache, url = "https://akash4447777-dev.github.io/hisaab-pro/" }) {
  const vc = new VirtualConsole();
  const calls = [];
  let redirected = null;
  const dom = new JSDOM(html, {
    runScripts: "dangerously", pretendToBeVisual: true, url, virtualConsole: vc,
    beforeParse(w) {
      if (cache) w.localStorage.setItem("hisaabPro.loader.v1", cache);
      w.fetch = (u, opts) => {
        calls.push(String(u) + " " + ((opts && opts.method) || "GET"));
        if (String(u).indexOf("api.github.com") === 0) {
          if (apiStatus !== 200) return Promise.resolve({ ok: false, status: apiStatus, json: () => Promise.resolve({}) });
          return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(files) });
        }
        // HEAD probe of a panel file
        const name = decodeURIComponent(String(u).split("/").pop());
        const hit = (files || []).some((f) => f.name === name);
        return Promise.resolve({ ok: hit, status: hit ? 200 : 404 });
      };
      w.__getRedirect = () => redirected;
      w.__calls = calls;
      w.__setRedirect = (u) => { redirected = u; };
    }
  });
  /* boot() ka navigation async hai — constructor ke turant baad nav stub karo */
  dom.window.__loader._nav = (u) => { redirected = u; };
  return dom;
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

(async function () {
  console.log("\n\u25b8 version picking logic");
  {
    /* ek valid file do taaki boot redirect kar de, probe chain na chale */
    const dom = makeDom({ files: [{ name: "Hisaab-Pro-v3.1.html", type: "file", size: 1 }] });
    const L = dom.window.__loader;
    ok(L.verOf("Hisaab-Pro-v3.1.html").major === 3 && L.verOf("Hisaab-Pro-v3.1.html").minor === 1, "verOf v3.1");
    ok(L.verOf("Hisaab-Pro-v2.0.html").major === 2, "verOf v2.0");
    ok(L.verOf("Hisaab-Pro-v3.1 (1).html").copy === 1, "verOf '(1)' suffix");
    ok(L.verOf("hisaab_v3.html") === null, "verOf rejects unversioned");
    ok(L.verOf("index.html") === null, "verOf rejects index");
    ok(L.pickFromList([
      { name: "Hisaab-Pro-v2.0.html", size: 1 },
      { name: "Hisaab-Pro-v3.1.html", size: 2 },
      { name: "Hisaab-Pro-v2.9.html", size: 9 },
      { name: "index.html", size: 99 },
      { name: "README.md", size: 5 }
    ]) === "Hisaab-Pro-v3.1.html", "sabse naya version chuna (v3.1, size ignore)");
    ok(L.pickFromList([
      { name: "Hisaab-Pro-v3.1.html", size: 1 },
      { name: "Hisaab-Pro-v3.1 (2).html", size: 1 }
    ]) === "Hisaab-Pro-v3.1 (2).html", "copy-number (2) > plain");
    ok(L.pickFromList([
      { name: "index.html", size: 9 },
      { name: "index (2).html", size: 139020 },
      { name: "hisaab_v3.html", size: 319379 },
      { name: "hisaab_v2.html", size: 142403 }
    ]) === "hisaab_v3.html", "version-naam na mile to sabse badi HTML (index exclude)");
    ok(L.pickFromList([{ name: "README.md" }]) === null, "kuch na mile to null");
    ok(L.base() === "/hisaab-pro/", "base path", L.base());
    ok(L.ownerRepo()[0] === "akash4447777-dev" && L.ownerRepo()[1] === "hisaab-pro", "owner/repo parse", L.ownerRepo());
    ok(L.urlFor("Hisaab-Pro-v3.1 (1).html") === "/hisaab-pro/Hisaab-Pro-v3.1%20(1).html", "space encode", L.urlFor("Hisaab-Pro-v3.1 (1).html"));
    await wait(150);
    dom.window.close();
  }

  console.log("\n\u25b8 boot: API se list \u2192 redirect");
  {
    const files = [
      { name: "index.html", type: "file", size: 9000 },
      { name: "Hisaab-Pro-v2.0.html", type: "file", size: 143224 },
      { name: "Hisaab-Pro-v3.1.html", type: "file", size: 319379 },
      { name: "hisaab_v3.html", type: "file", size: 319379 },
      { name: "VERSIONS.md", type: "file", size: 2000 }
    ];
    const dom = makeDom({ files });
    await wait(120);
    ok(dom.window.__getRedirect() === "/hisaab-pro/Hisaab-Pro-v3.1.html",
       "Hisaab-Pro-v3.1.html par redirect", dom.window.__getRedirect());
    ok(dom.window.__calls.some((c) => c.indexOf("https://api.github.com/repos/akash4447777-dev/hisaab-pro/contents/") === 0),
       "GitHub contents API use hui", dom.window.__calls);
    ok(dom.window.localStorage.getItem("hisaabPro.loader.v1") === "Hisaab-Pro-v3.1.html", "choice cache hua");
    await wait(80);
    dom.window.close();
  }

  console.log("\n\u25b8 boot: purane + v3.53 sab ho \u2192 v3.53 khule");
  {
    const files = [
      { name: "index.html", type: "file", size: 9000 },
      { name: "Hisaab-Pro-v3.1.html", type: "file", size: 319379 },
      { name: "Hisaab-Pro-v3.2.html", type: "file", size: 326000 },
      { name: "Hisaab-Pro-v3.3.html", type: "file", size: 327000 },
      { name: "Hisaab-Pro-v3.4.html", type: "file", size: 335000 },
      { name: "Hisaab-Pro-v3.5.html", type: "file", size: 342000 },
      { name: "Hisaab-Pro-v3.6.html", type: "file", size: 350000 },
      { name: "Hisaab-Pro-v3.7.html", type: "file", size: 356000 },
      { name: "Hisaab-Pro-v3.8.html", type: "file", size: 362000 },
      { name: "Hisaab-Pro-v3.9.html", type: "file", size: 370000 },
      { name: "Hisaab-Pro-v3.10.html", type: "file", size: 374000 },
      { name: "Hisaab-Pro-v3.11.html", type: "file", size: 376000 },
      { name: "Hisaab-Pro-v3.12.html", type: "file", size: 378000 },
      { name: "Hisaab-Pro-v3.13.html", type: "file", size: 380000 },
      { name: "Hisaab-Pro-v3.14.html", type: "file", size: 382000 },
      { name: "Hisaab-Pro-v3.15.html", type: "file", size: 384000 },
      { name: "Hisaab-Pro-v3.16.html", type: "file", size: 610729 },
      { name: "Hisaab-Pro-v3.17.html", type: "file", size: 650000 },
      { name: "Hisaab-Pro-v3.18.html", type: "file", size: 650000 },
      { name: "Hisaab-Pro-v3.19.html", type: "file", size: 946087 },
      { name: "Hisaab-Pro-v3.20.html", type: "file", size: 955984 },
      { name: "Hisaab-Pro-v3.21.html", type: "file", size: 957430 },
      { name: "Hisaab-Pro-v3.22.html", type: "file", size: 957993 },
      { name: "Hisaab-Pro-v3.23.html", type: "file", size: 975634 },
      { name: "Hisaab-Pro-v3.24.html", type: "file", size: 985726 },
      { name: "Hisaab-Pro-v3.25.html", type: "file", size: 987989 },
      { name: "Hisaab-Pro-v3.26.html", type: "file", size: 994644 },
      { name: "Hisaab-Pro-v3.27.html", type: "file", size: 995318 },
      { name: "Hisaab-Pro-v3.28.html", type: "file", size: 997149 },
      { name: "Hisaab-Pro-v3.29.html", type: "file", size: 1010970 },
      { name: "Hisaab-Pro-v3.30.html", type: "file", size: 1010921 },
      { name: "Hisaab-Pro-v3.31.html", type: "file", size: fs.statSync(path.join(__dirname, "..", "Hisaab-Pro-v3.31.html")).size },
      { name: "Hisaab-Pro-v3.32.html", type: "file", size: fs.statSync(path.join(__dirname, "..", "Hisaab-Pro-v3.32.html")).size },
      { name: "Hisaab-Pro-v3.33.html", type: "file", size: fs.statSync(path.join(__dirname, "..", "Hisaab-Pro-v3.33.html")).size },
      { name: "Hisaab-Pro-v3.34.html", type: "file", size: fs.statSync(path.join(__dirname, "..", "Hisaab-Pro-v3.34.html")).size },
      { name: "Hisaab-Pro-v3.35.html", type: "file", size: fs.statSync(path.join(__dirname, "..", "Hisaab-Pro-v3.35.html")).size },
      { name: "Hisaab-Pro-v3.36.html", type: "file", size: fs.statSync(path.join(__dirname, "..", "Hisaab-Pro-v3.36.html")).size },
      { name: "Hisaab-Pro-v3.37.html", type: "file", size: fs.statSync(path.join(__dirname, "..", "Hisaab-Pro-v3.37.html")).size },
      { name: "Hisaab-Pro-v3.38.html", type: "file", size: fs.statSync(path.join(__dirname, "..", "Hisaab-Pro-v3.38.html")).size },
      { name: "Hisaab-Pro-v3.39.html", type: "file", size: fs.statSync(path.join(__dirname, "..", "Hisaab-Pro-v3.39.html")).size },
      { name: "Hisaab-Pro-v3.48.html", type: "file", size: fs.statSync(path.join(__dirname, "..", "Hisaab-Pro-v3.48.html")).size },
      { name: "Hisaab-Pro-v3.53.html", type: "file", size: fs.statSync(path.join(__dirname, "..", "Hisaab-Pro-v3.53.html")).size },
      { name: "Hisaab-Pro-v3.52.html", type: "file", size: fs.statSync(path.join(__dirname, "..", "Hisaab-Pro-v3.52.html")).size },
      { name: "Hisaab-Pro-v3.51.html", type: "file", size: fs.statSync(path.join(__dirname, "..", "Hisaab-Pro-v3.51.html")).size },
      { name: "Hisaab-Pro-v3.50.html", type: "file", size: fs.statSync(path.join(__dirname, "..", "Hisaab-Pro-v3.50.html")).size },
      { name: "Hisaab-Pro-v3.49.html", type: "file", size: fs.statSync(path.join(__dirname, "..", "Hisaab-Pro-v3.49.html")).size },
      { name: "Hisaab-Pro-v3.44.html", type: "file", size: fs.statSync(path.join(__dirname, "..", "Hisaab-Pro-v3.44.html")).size },
      { name: "Hisaab-Pro-v2.0.html", type: "file", size: 143224 }
    ];
    const dom = makeDom({ files });
    await wait(200);
    ok(dom.window.__getRedirect() === "/hisaab-pro/Hisaab-Pro-v3.53.html",
       "sabse naya version v3.53 chuna", dom.window.__getRedirect());
    ok(dom.window.localStorage.getItem("hisaabPro.loader.v1") === "Hisaab-Pro-v3.53.html", "v3.53 cache hua");
    await wait(80);
    dom.window.close();
  }

  console.log("\n\u25b8 boot: API fail \u2192 HEAD probe fallback");
  {
    const files = [
      { name: "Hisaab-Pro-v3.1.html", type: "file", size: 319379 },
      { name: "Hisaab-Pro-v2.0.html", type: "file", size: 143224 }
    ];
    const dom = makeDom({ files, apiStatus: 403 });
    await wait(300);
    ok(dom.window.__getRedirect() === "/hisaab-pro/Hisaab-Pro-v3.1.html",
       "API band ho to probe se v3.1 mila", dom.window.__getRedirect());
    await wait(80);
    dom.window.close();
  }

  console.log("\n▸ API fail: cached old release cannot outrank the data-safety fix");
  {
    const files = [{ name: "Hisaab-Pro-v3.16.html", type: "file" }, { name: "Hisaab-Pro-v3.17.html", type: "file" }, { name: "Hisaab-Pro-v3.29.html", type: "file" }, { name: "Hisaab-Pro-v3.30.html", type: "file" }, { name: "Hisaab-Pro-v3.44.html", type: "file" }, { name: "Hisaab-Pro-v3.48.html", type: "file" }, { name: "Hisaab-Pro-v3.49.html", type: "file" }, { name: "Hisaab-Pro-v3.50.html", type: "file" }, { name: "Hisaab-Pro-v3.51.html", type: "file" }, { name: "Hisaab-Pro-v3.52.html", type: "file" }, { name: "Hisaab-Pro-v3.53.html", type: "file" }];
    const dom = makeDom({ files, apiStatus: 403, cache: "Hisaab-Pro-v3.16.html" });
    await wait(200);
    ok(dom.window.__getRedirect() === "/hisaab-pro/Hisaab-Pro-v3.53.html", "cached v3.16 ke badle latest v3.53");
    ok(dom.window.__calls.find((c) => c.endsWith(" HEAD")).includes("v3.53"), "HEAD probe bhi naya release pehle");
    dom.window.close();
  }
  {
    const files = [{ name: "Hisaab-Pro-v3.54.html", type: "file" }, { name: "Hisaab-Pro-v3.53.html", type: "file" }, { name: "Hisaab-Pro-v3.52.html", type: "file" }, { name: "Hisaab-Pro-v3.51.html", type: "file" }, { name: "Hisaab-Pro-v3.50.html", type: "file" }];
    const dom = makeDom({ files, apiStatus: 403, cache: "Hisaab-Pro-v3.54.html" });
    await wait(200);
    ok(dom.window.__getRedirect() === "/hisaab-pro/Hisaab-Pro-v3.54.html", "future cached version known candidates se naya ho to wahi");
    dom.window.close();
  }
  {
    const files = [{ name: "Hisaab-Pro-v3.17.html", type: "file" }];
    const dom = makeDom({ files, apiStatus: 403, cache: "Hisaab-Pro-v99.0.html" });
    await wait(200);
    ok(dom.window.__getRedirect() === "/hisaab-pro/Hisaab-Pro-v3.17.html", "missing future cache par known latest fallback");
    dom.window.close();
  }

  console.log("\n\u25b8 boot: API fail + sirf purana version maujood");
  {
    const files = [{ name: "Hisaab-Pro-v2.0.html", type: "file", size: 143224 }];
    const dom = makeDom({ files, apiStatus: 500 });
    await wait(400);
    ok(dom.window.__getRedirect() === "/hisaab-pro/Hisaab-Pro-v2.0.html",
       "candidate list me se jo mila wahi khula", dom.window.__getRedirect());
    await wait(80);
    dom.window.close();
  }

  console.log("\n\u25b8 boot: kuch nahi mila \u2192 error card");
  {
    const dom = makeDom({ files: [], apiStatus: 500 });
    await wait(500);
    ok(dom.window.__getRedirect() === null, "koi redirect nahi");
    ok(dom.window.document.getElementById("err").hidden === false, "error card dikha");
    ok(dom.window.document.getElementById("errBtns").children.length >= 6, "direct links + retry mile");
    await wait(80);
    dom.window.close();
  }

  console.log("\n\u25b8 file:// mode");
  {
    const dom = makeDom({ files: [], url: "file:///sdcard/Download/index.html" });
    await wait(100);
    ok(dom.window.document.getElementById("err").hidden === false, "file mode me chooser dikha");
    const btns = dom.window.document.getElementById("errBtns").textContent;
    ok(btns.indexOf("Hisaab-Pro-v3.53.html") >= 0, "file mode me v3.53 link bhi hai");
    ok(btns.indexOf("Hisaab-Pro-v3.53.html") < btns.indexOf("Hisaab-Pro-v3.52.html") && btns.indexOf("Hisaab-Pro-v3.52.html") < btns.indexOf("Hisaab-Pro-v3.51.html") && btns.indexOf("Hisaab-Pro-v3.51.html") < btns.indexOf("Hisaab-Pro-v3.50.html") && btns.indexOf("Hisaab-Pro-v3.50.html") < btns.indexOf("Hisaab-Pro-v3.49.html") && btns.indexOf("Hisaab-Pro-v3.49.html") < btns.indexOf("Hisaab-Pro-v3.48.html") && btns.indexOf("Hisaab-Pro-v3.48.html") < btns.indexOf("Hisaab-Pro-v3.44.html"), "file mode me releases latest-first hain");
    ok(btns.indexOf("Hisaab-Pro-v3.44.html") < btns.indexOf("Hisaab-Pro-v3.42.html") && btns.indexOf("Hisaab-Pro-v3.42.html") < btns.indexOf("Hisaab-Pro-v3.41.html") && btns.indexOf("Hisaab-Pro-v3.41.html") < btns.indexOf("Hisaab-Pro-v3.40.html") && btns.indexOf("Hisaab-Pro-v3.40.html") < btns.indexOf("Hisaab-Pro-v3.39.html") && btns.indexOf("Hisaab-Pro-v3.39.html") < btns.indexOf("Hisaab-Pro-v3.38.html") && btns.indexOf("Hisaab-Pro-v3.38.html") < btns.indexOf("Hisaab-Pro-v3.37.html") && btns.indexOf("Hisaab-Pro-v3.37.html") < btns.indexOf("Hisaab-Pro-v3.36.html") && btns.indexOf("Hisaab-Pro-v3.36.html") < btns.indexOf("Hisaab-Pro-v3.35.html") && btns.indexOf("Hisaab-Pro-v3.35.html") < btns.indexOf("Hisaab-Pro-v3.34.html") && btns.indexOf("Hisaab-Pro-v3.34.html") < btns.indexOf("Hisaab-Pro-v3.33.html") && btns.indexOf("Hisaab-Pro-v3.33.html") < btns.indexOf("Hisaab-Pro-v3.32.html") && btns.indexOf("Hisaab-Pro-v3.32.html") < btns.indexOf("Hisaab-Pro-v3.31.html") && btns.indexOf("Hisaab-Pro-v3.31.html") < btns.indexOf("Hisaab-Pro-v3.30.html") && btns.indexOf("Hisaab-Pro-v3.30.html") < btns.indexOf("Hisaab-Pro-v3.29.html") &&
       btns.indexOf("Hisaab-Pro-v3.29.html") < btns.indexOf("Hisaab-Pro-v3.22.html") &&
       btns.indexOf("Hisaab-Pro-v3.22.html") < btns.indexOf("Hisaab-Pro-v3.21.html") &&
       btns.indexOf("Hisaab-Pro-v3.21.html") < btns.indexOf("Hisaab-Pro-v3.20.html") &&
       btns.indexOf("Hisaab-Pro-v3.20.html") < btns.indexOf("Hisaab-Pro-v3.19.html") &&
       btns.indexOf("Hisaab-Pro-v3.19.html") < btns.indexOf("Hisaab-Pro-v3.18.html") &&
       btns.indexOf("Hisaab-Pro-v3.18.html") < btns.indexOf("Hisaab-Pro-v3.17.html") &&
       btns.indexOf("Hisaab-Pro-v3.17.html") < btns.indexOf("Hisaab-Pro-v3.14.html") &&
       btns.indexOf("Hisaab-Pro-v3.14.html") < btns.indexOf("Hisaab-Pro-v3.13.html") &&
       btns.indexOf("Hisaab-Pro-v3.13.html") < btns.indexOf("Hisaab-Pro-v3.12.html") &&
       btns.indexOf("Hisaab-Pro-v3.12.html") < btns.indexOf("Hisaab-Pro-v3.11.html") &&
       btns.indexOf("Hisaab-Pro-v3.11.html") < btns.indexOf("Hisaab-Pro-v3.10.html") &&
       btns.indexOf("Hisaab-Pro-v3.10.html") < btns.indexOf("Hisaab-Pro-v3.9.html") &&
       btns.indexOf("Hisaab-Pro-v3.9.html") < btns.indexOf("Hisaab-Pro-v3.8.html") &&
       btns.indexOf("Hisaab-Pro-v3.8.html") < btns.indexOf("Hisaab-Pro-v3.7.html") &&
       btns.indexOf("Hisaab-Pro-v3.7.html") < btns.indexOf("Hisaab-Pro-v3.6.html") &&
       btns.indexOf("Hisaab-Pro-v3.6.html") < btns.indexOf("Hisaab-Pro-v3.5.html") &&
       btns.indexOf("Hisaab-Pro-v3.5.html") < btns.indexOf("Hisaab-Pro-v3.4.html") &&
       btns.indexOf("Hisaab-Pro-v3.4.html") < btns.indexOf("Hisaab-Pro-v3.3.html") &&
       btns.indexOf("Hisaab-Pro-v3.3.html") < btns.indexOf("Hisaab-Pro-v3.2.html") &&
       btns.indexOf("Hisaab-Pro-v3.2.html") < btns.indexOf("Hisaab-Pro-v3.1.html"), "naya version pehle");
    await wait(80);
    dom.window.close();
  }

  console.log("\n" + (fails ? "\u274C " + fails + " FAIL" : "\u2705 LOADER SAB TESTS PASS"));
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error("HARNESS ERROR", e); process.exit(2); });

/* Exact v3.56 screenshot-led glass refinement reversal to immutable v3.55. */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { createHash } = require("node:crypto");

const BASE_SHA = "e920a9a0d9c14391eb65162adeaa4f00c9d08727be916554e0b87b131c1eb9ec";
const START = "/* v3.56 screenshot-led frosted glass · clear material, restrained surfaces */";
const END = "/* v3.56 screenshot-led frosted glass END */";
const digest = (text) => createHash("sha256").update(text).digest("hex");

function withoutGlassRefinement(source) {
  if (!source.includes('const APP_VERSION = "3.56";')) return source;
  assert.equal(source.split(START).length - 1, 1, "one v3.56 glass block start");
  assert.equal(source.split(END).length - 1, 1, "one v3.56 glass block end");
  const marker = source.indexOf(START);
  const start = marker - 2;
  const end = source.indexOf(END, marker) + END.length;
  assert.ok(start >= 0 && end > marker, "bounded v3.56 glass block");
  source = source.slice(0, start) + source.slice(end);
  assert.equal(source.split('const APP_VERSION = "3.56";').length - 1, 1, "one v3.56 version hook");
  source = source.replace('const APP_VERSION = "3.56";', 'const APP_VERSION = "3.55";');
  const baseline = fs.readFileSync(path.join(__dirname, "..", "Hisaab-Pro-v3.55.html"), "utf8");
  assert.equal(digest(baseline), BASE_SHA, "immutable v3.55 archive");
  assert.equal(digest(source), BASE_SHA, "every v3.55 app byte");
  return source;
}

module.exports = { withoutGlassRefinement, BASE_SHA, START, END };

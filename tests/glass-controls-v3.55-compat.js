/* Exact glass-style reversal to the immutable v3.54 release. */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { createHash } = require("node:crypto");

const BASE_SHA = "f3526514588bc7b1693346d3c2f91d9226e91b3e3043876fb863faaa328329d1";
const START = "/* v3.55 theme-aware glass surfaces · same controls, layout and actions */";
const END = "/* v3.55 theme-aware glass surfaces END */";
const digest = (text) => createHash("sha256").update(text).digest("hex");

function withoutGlassControls(source) {
  if (!source.includes('const APP_VERSION = "3.55";')) return source;
  assert.equal(source.split(START).length - 1, 1, "one v3.55 glass block start");
  assert.equal(source.split(END).length - 1, 1, "one v3.55 glass block end");
  const marker = source.indexOf(START);
  const start = marker - 2;
  const end = source.indexOf(END, marker) + END.length;
  assert.ok(end > marker, "bounded v3.55 glass block");
  source = source.slice(0, start) + source.slice(end);
  assert.equal(source.split('const APP_VERSION = "3.55";').length - 1, 1, "one v3.55 version hook");
  source = source.replace('const APP_VERSION = "3.55";', 'const APP_VERSION = "3.54";');
  const baseline = fs.readFileSync(path.join(__dirname, "..", "Hisaab-Pro-v3.54.html"), "utf8");
  assert.equal(digest(baseline), BASE_SHA, "immutable v3.54 archive");
  assert.equal(digest(source), BASE_SHA, "every v3.54 app byte");
  return source;
}

module.exports = { withoutGlassControls, BASE_SHA, START, END };

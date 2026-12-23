/*
 * Existing feature suites remain pinned to the immutable v3.49 release so
 * their historical assertions stay meaningful. The v3.50 Drive and v3.51
 * backup suites use immutable archives; the v3.52 UI-animation suite checks
 * the current build and its exact reversal to v3.51. Set HISAAB_HTML to select
 * another historical release for legacy suites.
 */
const { spawnSync } = require("node:child_process");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const baseline = process.env.HISAAB_HTML || path.join(root, "Hisaab-Pro-v3.49.html");
const legacySuites = [
  "seasonal-animation.test.js", "canteen.test.js", "loader.test.js", "pdf.test.js", "cloud.test.js",
  "attendance.test.js", "employees.test.js", "canteen-lines.test.js", "company-logo.test.js",
  "canteen-pdf.test.js", "canteen-filters.test.js", "stock.test.js", "stock-cloud.test.js",
  "stock-import.test.js", "stock-link.test.js", "stock-message.test.js", "stock-easy.test.js",
  "stock-combo.test.js", "stock-match.test.js", "stock-units.test.js", "stock-receipt.test.js",
  "stock-pdf.test.js", "stock-smart.test.js", "stock-sale.test.js", "stock-suggestions.test.js",
  "stock-bulk.test.js"
];

for (const suite of legacySuites) {
  console.log(`\n▶ ${suite} (v3.49 baseline)`);
  const result = spawnSync(process.execPath, [path.join(__dirname, suite)], {
    cwd: __dirname,
    env: { ...process.env, HISAAB_HTML: baseline },
    stdio: "inherit"
  });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status === null ? 1 : result.status);
}

console.log("\n▶ drive-mirror.test.js (immutable v3.50 archive)");
const drive = spawnSync(process.execPath, [path.join(__dirname, "drive-mirror.test.js")], {
  cwd: __dirname, env: { ...process.env, HISAAB_HTML: "" }, stdio: "inherit"
});
if (drive.error) throw drive.error;
if (drive.status !== 0) process.exit(drive.status === null ? 1 : drive.status);

console.log("\n▶ share-backup-v3.51.test.js (immutable v3.51 archive)");
const backup = spawnSync(process.execPath, [path.join(__dirname, "share-backup-v3.51.test.js")], {
  cwd: __dirname, stdio: "inherit"
});
if (backup.error) throw backup.error;
if (backup.status !== 0) process.exit(backup.status === null ? 1 : backup.status);

console.log("\n▶ ui-animations-v3.52.test.js (current v3.52 build)");
const animations = spawnSync(process.execPath, [path.join(__dirname, "ui-animations-v3.52.test.js")], {
  cwd: __dirname, stdio: "inherit"
});
if (animations.error) throw animations.error;
process.exit(animations.status === 0 ? 0 : animations.status === null ? 1 : animations.status);

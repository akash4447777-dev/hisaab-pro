/*
 * Existing feature suites remain pinned to the immutable v3.49 release so
 * their historical assertions stay meaningful. The v3.50 Drive, v3.51
 * backup, v3.52–v3.56 archived suites and v3.54 recovery checks stay pinned;
 * v3.56 glass checks validate its archive and v3.57 validates the current app.
 * Set HISAAB_HTML to select another historical release for legacy suites.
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

console.log("\n▶ ui-animations-v3.52.test.js (immutable v3.52 archive)");
const animationsV352 = spawnSync(process.execPath, [path.join(__dirname, "ui-animations-v3.52.test.js")], {
  cwd: __dirname, stdio: "inherit"
});
if (animationsV352.error) throw animationsV352.error;
if (animationsV352.status !== 0) process.exit(animationsV352.status === null ? 1 : animationsV352.status);

console.log("\n▶ ui-animations-v3.53.test.js (immutable v3.53 archive)");
const animationsV353 = spawnSync(process.execPath, [path.join(__dirname, "ui-animations-v3.53.test.js")], {
  cwd: __dirname, stdio: "inherit"
});
if (animationsV353.error) throw animationsV353.error;
if (animationsV353.status !== 0) process.exit(animationsV353.status === null ? 1 : animationsV353.status);

console.log("\n▶ storage-recovery-v3.54.test.js (generated v3.54 release)");
const recoveryV354 = spawnSync(process.execPath, [path.join(__dirname, "storage-recovery-v3.54.test.js")], {
  cwd: __dirname, stdio: "inherit"
});
if (recoveryV354.error) throw recoveryV354.error;
if (recoveryV354.status !== 0) process.exit(recoveryV354.status === null ? 1 : recoveryV354.status);

console.log("\n▶ glass-controls-v3.55.test.js (immutable v3.55 archive)");
const glassV355 = spawnSync(process.execPath, [path.join(__dirname, "glass-controls-v3.55.test.js")], {
  cwd: __dirname, stdio: "inherit"
});
if (glassV355.error) throw glassV355.error;
if (glassV355.status !== 0) process.exit(glassV355.status === null ? 1 : glassV355.status);

console.log("\n▶ glass-refinement-v3.56.test.js (immutable v3.56 archive)");
const glassV356 = spawnSync(process.execPath, [path.join(__dirname, "glass-refinement-v3.56.test.js")], {
  cwd: __dirname, stdio: "inherit"
});
if (glassV356.error) throw glassV356.error;
if (glassV356.status !== 0) process.exit(glassV356.status === null ? 1 : glassV356.status);

console.log("\n▶ liquid-glass-v3.57.test.js (current v3.57 release)");
const liquidGlassV357 = spawnSync(process.execPath, [path.join(__dirname, "liquid-glass-v3.57.test.js")], {
  cwd: __dirname, stdio: "inherit"
});
if (liquidGlassV357.error) throw liquidGlassV357.error;
process.exitCode = liquidGlassV357.status === 0 ? 0 : liquidGlassV357.status === null ? 1 : liquidGlassV357.status;

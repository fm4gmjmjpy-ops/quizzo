// Draait alle end-to-end-tests na elkaar tegen een draaiende server (E2E_BASE, standaard http://localhost:3100).
// De herstarttest (traditional.mjs) herstart de server zelf en draait daarom alleen met E2E_RESTART=1.
import { spawnSync } from "node:child_process";

const suites = ["flow.mjs", "mechanics.mjs", "load.mjs", ...(process.env.E2E_RESTART ? ["traditional.mjs"] : []), ...(process.env.E2E_BROWSER === "0" ? [] : ["ui.mjs", "psmr.mjs", "show.mjs", "dual.mjs"])];
const summary = [];
for (const s of suites) {
  console.log(`\n▶ ${s}`);
  const r = spawnSync(process.execPath, [new URL(s, import.meta.url).pathname], { stdio: "inherit", env: process.env });
  summary.push([s, r.status === 0]);
}
console.log("\nSamenvatting");
for (const [s, ok] of summary) console.log(`  ${ok ? "✓" : "✗"} ${s}`);
process.exit(summary.every(([, ok]) => ok) ? 0 : 1);

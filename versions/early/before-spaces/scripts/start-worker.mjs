import { spawn } from "node:child_process";
import { openSync, writeFileSync, readFileSync } from "node:fs";
const f = ".tools/worker.pid";
try {
  const pid = Number(readFileSync(f, "utf8"));
  process.kill(pid, 0);
  process.exit(0);
} catch {}
const log = openSync(".tools/worker.log", "a");
const child = spawn(process.execPath, ["scripts/worker.mjs"], {
  stdio: ["ignore", log, log],
  detached: true,
});
writeFileSync(f, String(child.pid));
child.unref();

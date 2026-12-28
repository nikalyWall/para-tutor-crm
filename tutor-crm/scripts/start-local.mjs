import { spawn } from "node:child_process";
import { openSync, writeFileSync } from "node:fs";
for (const port of process.argv.slice(2)) {
  const log = openSync(".tools/" + port + ".log", "a");
  const child = spawn(
    process.execPath,
    ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", port],
    {
      detached: true,
      env: {
        ...process.env,
        ...(port === "8766"
          ? { SITE_URL: "http://127.0.0.1:8766", CRM_TEST: "1" }
          : {}),
      },
      stdio: ["ignore", log, log],
    },
  );
  writeFileSync(".tools/" + port + ".pid", String(child.pid));
  child.unref();
}

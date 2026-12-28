// Explicit single probe, or run with --watch. Only local output.
import { setTimeout as delay } from "node:timers/promises";
const live = process.argv.includes("--cloud");
async function run() {
  const origin = live
    ? "https://para-tutor-demo.vercel.app"
    : "http://127.0.0.1:8865";
  const probes = [
    ["hub", origin + "/account"],
    ["session", origin + "/api"],
    ...["student", "teacher", "site"].map((z) => [
      z,
      live
        ? "https://para-tutor-" + z + ".vercel.app/"
        : "http://" + z + ".localhost:8865/",
    ]),
  ];
  const results = await Promise.all(
    probes.map(async ([target, url]) => {
      const start = performance.now();
      let status = 0,
        ok = false;
      try {
        const api = target === "session";
        const response = await fetch(url, {
          signal: AbortSignal.timeout(12000),
          redirect: "error",
          ...(api
            ? {
                method: "POST",
                headers: { origin, "Content-Type": "application/json" },
                body: JSON.stringify({ action: "state" }),
              }
            : {}),
        });
        status = response.status;
        ok =
          response.ok &&
          (api
            ? (await response.json()).demo === true &&
              response.headers.get("cache-control")?.includes("no-store")
            : (await response.text()).includes("<html"));
      } catch {}
      const ms = Math.round(performance.now() - start);
      return {
        target,
        status,
        ms,
        level: !ok ? "error" : ms > 3000 ? "slow" : "ok",
      };
    }),
  );
  console.log(
    JSON.stringify({
      at: new Date(),
      environment: live ? "demo" : "local",
      results,
    }),
  );
  return results.every((r) => r.level !== "error");
}
do {
  process.exitCode = (await run()) ? 0 : 1;
  if (!process.argv.includes("--watch")) break;
  await delay(300000);
} while (true);

import pg from "pg";
import fs from "node:fs";
import { createHash } from "node:crypto";
if (fs.existsSync(".env.local")) process.loadEnvFile(".env.local");
const url = process.env.PARA_MIGRATE_URL || process.env.PARA_DATABASE_URL;
if (!url) throw new Error("Укажите отдельную базу PARA_DATABASE_URL");
const c = new pg.Client({
  connectionString: url,
  connectionTimeoutMillis: 5000,
});
await c.connect();
try {
  await c.query("begin");
  await c.query("select pg_advisory_xact_lock(8965001)");
  await c.query("create extension if not exists btree_gist");
  await c.query("create schema if not exists para_studio");
  await c.query("set local search_path = para_studio, public");
  await c.query(
    "create table if not exists para_studio.migrations(file text primary key, checksum text not null, applied_at timestamptz default now())",
  );
  for (const file of fs
    .readdirSync("database")
    .filter((f) => f.endsWith(".sql"))
    .sort()) {
    const s = fs.readFileSync("database/" + file, "utf8");
    const checksum = createHash("sha256").update(s).digest("hex");
    const found = await c.query(
      "select checksum from para_studio.migrations where file=$1",
      [file],
    );
    if (found.rows[0]) {
      if (found.rows[0].checksum !== checksum)
        throw new Error("Изменена уже применённая миграция " + file);
      continue;
    }
    await c.query(s);
    await c.query(
      "insert into para_studio.migrations(file,checksum) values($1,$2)",
      [file, checksum],
    );
    console.log("Применена схема", file);
  }
  if (process.env.PARA_LOCAL_DB === "yes" && process.env.PARA_MIGRATE_URL) {
    await c.query("grant usage on schema para_studio to para_app");
    await c.query(
      "grant select,insert,update,delete on all tables in schema para_studio to para_app",
    );
    await c.query(
      "grant usage,select on all sequences in schema para_studio to para_app",
    );
    await c.query("revoke all on para_studio.migrations from para_app");
  }
  await c.query("commit");
} catch (e) {
  await c.query("rollback");
  throw e;
} finally {
  await c.end();
}

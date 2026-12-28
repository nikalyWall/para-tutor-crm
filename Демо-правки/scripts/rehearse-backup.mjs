// Local demo cluster only. Never restore over the running database.
import { spawnSync } from "node:child_process";
import { randomBytes, createCipheriv, createDecipheriv } from "node:crypto";
import {
  mkdirSync,
  writeFileSync,
  readFileSync,
  existsSync,
  statSync,
} from "node:fs";
import { homedir } from "node:os";
import assert from "node:assert/strict";
const start = Date.now(),
  folder = ".tools/backups",
  keyDir = homedir() + "/.local/share/para-demo-keys",
  keyPath = keyDir + "/local-v1",
  db = "para_check_" + randomBytes(8).toString("hex");
assert(
  process.env.DOCKER_HOST?.startsWith("unix://") &&
    process.env.DOCKER_HOST.endsWith("/tutor-docker/default/docker.sock"),
);
let isolated = false;
function raw(args) {
  const r = spawnSync("docker", args, { encoding: "utf8", timeout: 30000 });
  if (r.status !== 0) throw Error(r.stderr.slice(0, 320));
  return r.stdout.trim();
}
function docker(args, input) {
  const r = spawnSync(
    "docker",
    [
      "exec",
      "-i",
      ...(isolated ? ["-e", "PGHOST=/tmp", db] : ["supabase_db_para-demo-edits"]),
      ...args,
    ],
    { input, maxBuffer: 128 * 1024 * 1024 },
  );
  if (r.status !== 0)
    throw Error(args[0] + " " + r.stderr.toString().slice(0, 240));
  return r.stdout;
}
function sql(name, q) {
  return docker(
    [
      "psql",
      "-X",
      "-U",
      "postgres",
      "-Atq",
      "-v",
      "ON_ERROR_STOP=1",
      "-d",
      name,
    ],
    q,
  )
    .toString()
    .trim();
}
const metrics = `select schemaname,tablename,rowsecurity from pg_tables where schemaname in ('public','para_samples') order by 1,2;
select schemaname,tablename,policyname from pg_policies where schemaname in ('public','para_samples') order by 1,2,3;
select format('select %L,count(*),coalesce(sum(hashtextextended(to_jsonb(t)::text,0)::numeric),0) from %I.%I t;',schemaname||'.'||tablename,schemaname,tablename) from pg_tables where schemaname in ('public','para_samples') and tablename not in ('tokens','challenges','limits','processed','join_requests') order by 1
\\gexec
select sum(amount) from para_samples.payments;
select sum(amount) from public.payments;
select has_schema_privilege('anon','para_samples','usage'),has_table_privilege('para_sample_app','para_samples.activity','delete');`;
mkdirSync(folder, { recursive: true, mode: 0o700 });
mkdirSync(keyDir, { recursive: true, mode: 0o700 });
const input = process.argv[2];
if (!input && !existsSync(keyPath))
  writeFileSync(keyPath, randomBytes(32), { mode: 0o600, flag: "wx" });
assert.equal(statSync(keyPath).mode & 0o077, 0);
const key = readFileSync(keyPath);
const file = input || folder + "/" + Date.now() + ".gcm";
if (!input) {
  const expected = sql("postgres", metrics);
  const dump = docker([
    "pg_dump",
    "-U",
    "postgres",
    "-Fc",
    "-n",
    "public",
    "-n",
    "para_samples",
    "--exclude-table-data=*.tokens",
    "--exclude-table-data=*.challenges",
    "--exclude-table-data=*.join_requests",
    "--exclude-table-data=*.processed",
    "--exclude-table-data=*.limits",
    "postgres",
  ]);
  assert.equal(
    sql("postgres", metrics),
    expected,
    "Данные изменились во время копирования. Повторите в тихое окно.",
  );
  const iv = randomBytes(12),
    cipher = createCipheriv("aes-256-gcm", key, iv);
  const data = Buffer.concat([
    cipher.update(
      Buffer.from(
        JSON.stringify({
          expected,
          authUid: sql(
            "postgres",
            "select pg_get_functiondef('auth.uid()'::regprocedure)",
          ),
          dump: dump.toString("base64"),
        }),
      ),
    ),
    cipher.final(),
  ]);
  writeFileSync(file, Buffer.concat([iv, cipher.getAuthTag(), data]), {
    mode: 0o600,
    flag: "wx",
  });
}
const bytes = readFileSync(file),
  dec = createDecipheriv("aes-256-gcm", key, bytes.subarray(0, 12));
dec.setAuthTag(bytes.subarray(12, 28));
const { expected, dump, authUid } = JSON.parse(
  Buffer.concat([dec.update(bytes.subarray(28)), dec.final()]).toString(),
);
const uid =
  authUid ||
  sql("postgres", "select pg_get_functiondef('auth.uid()'::regprocedure)");
const image = raw(["inspect", "-f", "{{.Image}}", "supabase_db_para-demo-edits"]);
assert(/^sha256:[a-f0-9]{64}$/.test(image));
const cid = raw([
  "run",
  "-d",
  "--pull=never",
  "--network=none",
  "--name",
  db,
  "--read-only",
  "--tmpfs",
  "/tmp:rw,size=256m,mode=1777",
  "--user",
  "postgres",
  "--entrypoint",
  "sh",
  image,
  "-c",
  "sleep 240",
]);
assert(/^[a-f0-9]{64}$/.test(cid));
isolated = true;
try {
  docker([
    "initdb",
    "-D",
    "/tmp/pg",
    "-U",
    "postgres",
    "--no-sync",
    "--no-locale",
    "--encoding=UTF8",
    "--auth-local=trust",
    "--auth-host=reject",
  ]);
  docker([
    "pg_ctl",
    "-D",
    "/tmp/pg",
    "-l",
    "/tmp/postgres.log",
    "-o",
    "-k /tmp -h ''",
    "-w",
    "start",
  ]);
  docker(["createdb", "-U", "postgres", "-T", "template0", db]);
  sql(
    db,
    "create role supabase_admin login superuser; create role anon; create role authenticated; create role service_role; create role para_sample_app; create role authenticator;create role dashboard_user;create role supabase_auth_admin;create role supabase_storage_admin;create role supabase_functions_admin;create role supabase_read_only_user;",
  );

  sql(
    db,
    "drop schema public; create schema if not exists extensions; create extension if not exists btree_gist with schema extensions; create extension if not exists pgcrypto with schema extensions;",
  );
  sql(db, "create schema auth;" + uid);
  docker(
    ["pg_restore", "-U", "supabase_admin", "--exit-on-error", "-d", db],
    Buffer.from(dump, "base64"),
  );
  assert.equal(sql(db, metrics), expected);
  assert.equal(
    sql(
      db,
      "select (select count(*) from para_samples.tokens)+(select count(*) from public.tokens)+(select count(*) from para_samples.challenges)",
    ),
    "0",
  );
  assert.equal(
    sql(
      db,
      "begin;set local role para_sample_app;select count(*) from para_samples.people;rollback;",
    ),
    "0",
  );
  const target = sql(
    db,
    "select id from para_samples.spaces where revoked limit 1",
  );
  if (target) {
    assert(/^[a-f0-9-]{36}$/.test(target));
    const cleanup = readFileSync("scripts/erase-rehearsal.sql", "utf8");
    sql(
      db,
      "begin;set local para.erase='" + target + "';" + cleanup + ";commit;",
    );
    assert.equal(
      sql(
        db,
        "select count(*) from para_samples.spaces where id='" + target + "'",
      ),
      "0",
    );
  }
  console.log(
    JSON.stringify({
      file,
      bytes: bytes.length,
      elapsedMs: Date.now() - start,
      source: "local",
      isolated: true,
      network: false,
      restored: true,
      metricsMatch: true,
      credentialsExcluded: true,
      erasureInClone: !!target,
    }),
  );
} finally {
  raw(["rm", "-f", "-v", cid]);
}

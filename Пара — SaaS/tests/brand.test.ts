import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
test("Все 56 файлов исходного лендинга, демо и ролика сохранены", () => {
  const expected = JSON.parse(readFileSync("tests/promo.sha256.json", "utf8"));
  assert.equal(Object.keys(expected).length, 56);
  const original = new Set(
    readdirSync("tests/fixtures/promo").filter((name) => !name.startsWith(".")),
  );
  assert.equal(original.size, 14);
  for (const file of original) assert.ok(Object.hasOwn(expected, file), file);
  for (const [path, sha] of Object.entries(expected)) {
    const root = original.has(path) ? "tests/fixtures/promo/" : "public/";
    assert.equal(
      createHash("sha256")
        .update(readFileSync(root + path))
        .digest("hex"),
      sha,
      path,
    );
  }
});

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
test("Главная, демо и обновлённый ролик совпадают с исходной сборкой", () => {
  const expected = JSON.parse(readFileSync("tests/promo.sha256.json", "utf8"));
  assert.equal(Object.keys(expected).length, 56);
  for (const [path, sha] of Object.entries(expected))
    assert.equal(
      createHash("sha256")
        .update(readFileSync("public/" + path))
        .digest("hex"),
      sha,
      path,
    );
});

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
test("Контрольная версия лендинга, 53 общих ресурса, демо и ролик сохранены", () => {
  const expected = JSON.parse(readFileSync("tests/promo.sha256.json", "utf8"));
  assert.equal(Object.keys(expected).length, 56);
  const original = new Set(["index.html", "page.css", "page.js"]);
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

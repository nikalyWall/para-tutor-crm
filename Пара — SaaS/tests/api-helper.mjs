import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { legalEdition } from "../lib/legal.ts";
import { request } from "playwright";
export const base = process.env.QA_URL;
assert.equal(base, "http://127.0.0.1:8967");
assert.match(
  new URL(process.env.PARA_DATABASE_URL).pathname,
  /^\/para_qa_[a-f0-9]{20}$/,
);
export const random = () => randomBytes(10).toString("hex");
export const owner = async () => {
  const ctx = await request.newContext({
    baseURL: base,
    extraHTTPHeaders: { origin: base },
  });
  async function api(action, data = {}, status = 200, as = "owner") {
    const result = await ctx.post("/api", { data: { ...data, action, as } });
    const json = await result.json();
    assert.equal(
      result.status(),
      status,
      action + ": " + (json?.error || result.status()),
    );
    return json;
  }
  async function access(path, status = 200) {
    const r = await ctx.get(path, { maxRedirects: 0 });
    assert.equal(r.status(), status, path);
    return r;
  }
  const email = random() + "@example.invalid",
    password = random();
  return {
    ctx,
    api,
    access,
    email,
    password,
    async register(plan = "site") {
      await api("register", {
        terms: true,
        processing: true,
        edition: legalEdition,
        name: "Дарья Соколова",
        subject: "Французский",
        email,
        password,
        plan,
      });
      return await api("space");
    },
    async publish(w) {
      return api("publish", {
        distribute: true,
        edition: legalEdition,
        revision: w.revision,
        workspace: w.teacher,
      });
    },
    async store(w, draft) {
      const obj = await api("save", {
        draft,
        revision: w.revision,
        workspace: w.teacher,
      });
      return { ...w, revision: obj.revision, draft };
    },
    close: () => ctx.dispose(),
  };
};
